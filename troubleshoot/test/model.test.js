import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { advance, ANALYZER_BOTTOM_DBM, ANALYZER_DB_PER_DIV, ANALYZER_TOP_DBM, analyzerLevels, analyzerSpan, bestModcod, buildReport, captureRangeMHz, CHECK_NAMES, CHECKS, clearedCheck, ESCALATION, faultsOf, firstFault, fixFor, isInverted, lBandMHz, LEARN_REPORT, LEARN_SIGNALS, LEARN_START, modemState, parseEntry, recordClear, REPORT_EXAMPLE, REPORT_FIELDS, REPORT_TAGS, SITE_FLOOR_DBM, ticketVerdict, TICKETS, UNPOWERED_DROP_DB } from '../src/model.js';
import { framedThroughputMbps, MODCODS, throughputMbps } from '../../lib/modcods.js';
import { CONCEPTS } from '../../lib/concepts.js';
import { STEPS } from '../src/steps.js';
import { stripNames, t1 } from '../pins.js';
import { MARGINAL_DB, receiverState } from '../../lib/receiver.js';

const good = { lnbPower: true, freqMHz: 1750, rsMsps: 5, inverted: false, modcod: '8PSK 2/3' };
const sig = { rfMHz: 12500, loMHz: 10750, freqMHz: 1750, rsMsps: 5, esN0Db: 14, levelDbm: -48 };

test('L-band and spectral sense follow the LNB plan', () => {
  assert.equal(lBandMHz(12500, 10750), 1750);
  assert.equal(lBandMHz(12500, 14250), 1750);
  assert.equal(isInverted(12500, 10750), false);
  assert.equal(isInverted(12500, 14250), true);
});

test('the modem locks only when every check passes, reporting the first failure', () => {
  assert.equal(modemState(good, sig).state, 'locked');
  assert.equal(modemState({ ...good, lnbPower: false }, sig).failing, 'power');
  assert.equal(modemState(good, { ...sig, levelDbm: -90 }).failing, 'power');
  assert.equal(modemState({ ...good, freqMHz: 1760 }, sig).failing, 'frequency');
  assert.equal(modemState({ ...good, rsMsps: 5.1 }, sig).failing, 'symbolRate');
  assert.equal(modemState({ ...good, inverted: true }, sig).failing, 'inversion');
  assert.equal(modemState({ ...good, freqMHz: 1760, rsMsps: 7 }, sig).failing, 'frequency', 'the earlier check wins');
});

test('a small frequency error inside the search range still locks', () => {
  assert.equal(modemState({ ...good, freqMHz: 1750 + captureRangeMHz(5) * 0.9 }, sig).state, 'locked');
});

test('demod lock survives just below the FEC threshold', () => {
  const near = modemState({ ...good, modcod: '16APSK 3/4' }, { ...sig, esN0Db: 9.5 });
  assert.equal(near.state, 'fecFail');
  assert.equal(near.failing, 'quality');
  assert.equal(modemState({ ...good, modcod: '32APSK 3/4' }, { ...sig, esN0Db: 6 }).state, 'fecFail', 'the PLHEADER still locks');
  assert.equal(modemState({ ...good, modcod: '16APSK 3/4' }, { ...sig, esN0Db: -4 }).state, 'searching');
});

test('every ticket starts broken on a known check and can be fixed', () => {
  const ids = CHECKS.map(([id]) => id);
  const seen = new Set();
  for (const t of TICKETS) {
    const start = modemState(t.start, t.signal);
    assert.notEqual(start.state, 'locked', t.title);
    assert.ok(ids.includes(start.failing), t.title);
    seen.add(start.failing);
    const fixed = { ...t.start, lnbPower: true, freqMHz: t.signal.freqMHz, rsMsps: t.signal.rsMsps, inverted: isInverted(t.signal.rfMHz, t.signal.loMHz), modcod: start.failing === 'quality' ? bestModcod(t.signal.esN0Db, t.signal.rsMsps) : t.start.modcod };
    assert.equal(modemState(fixed, t.signal).state, 'locked', t.title);
  }
  assert.deepEqual([...seen].sort(), [...ids].sort(), 'every check is practiced');
});

test('the report lists all fields and what is still required', () => {
  const empty = buildReport({});
  assert.equal(empty.missing.length, REPORT_FIELDS.filter((f) => f[2]).length);
  assert.match(empty.text, /Carrier downlink RF \(MHz\): not provided/);
  const full = buildReport(Object.fromEntries(REPORT_FIELDS.map(([id]) => [id, `value-${id}`])));
  assert.deepEqual(full.missing, []);
  assert.match(full.text, /Polarization: value-polarization/);
  assert.equal(buildReport({ start: '   ' }).missing.includes('Interference start time (UTC)'), true);
  assert.deepEqual(buildReport({ frequency: 'banana', bandwidth: '6' }).invalid, ['Carrier downlink RF (MHz)']);
  assert.deepEqual(buildReport(REPORT_EXAMPLE).missing, []);
  assert.deepEqual(buildReport(REPORT_EXAMPLE).invalid, []);
  // Clarity tickets 1, I4 and M9: the field is the affected carrier's RF, and the interferer's offset goes in Interfering signal type.
  assert.deepEqual([REPORT_EXAMPLE.frequency, REPORT_EXAMPLE.type, REPORT_EXAMPLE.satellite], ['12500.0', 'Modulated raised block, 6 MHz wide, centered about 12499 MHz, covering most of the carrier', 'SatLab-1 (fictional), transponder 7']);
  assert.deepEqual(REPORT_FIELDS.find(([id]) => id === 'satellite')[3], 'SatLab-1, transponder 7');
  assert.equal(REPORT_FIELDS.find(([id]) => id === 'frequency')[3], '12500.0, not L-band');
  // Clarity tickets 2, I2 and M1: the interferer sits on the carrier, and the placeholders match the example.
  const center = (r) => Number(r.type.match(/about (\d+) MHz/)[1]);
  assert.ok(Math.abs(center(REPORT_EXAMPLE) - Number(REPORT_EXAMPLE.frequency)) <= 1);
  assert.ok(Math.abs(center(LEARN_REPORT) - LEARN_SIGNALS.clear.rfMHz) <= 1);
  assert.deepEqual([LEARN_REPORT.type, REPORT_EXAMPLE.level, LEARN_REPORT.level], ['Modulated raised block, 6 MHz wide, centered about 12099 MHz, covering most of the carrier', 'C/I about 6 dB', 'C/I about 6 dB']);
  assert.deepEqual(['type', 'level'].map((k) => REPORT_FIELDS.find(([id]) => id === k)[3]), ['Modulated, centered 12499 MHz', 'C/I 6 dB']);
  // Clarity tickets 3, M5 and M6: the letters are spelled out, the sites placeholder shows an unaffected site, and the type field asks for the center.
  const fld = (k) => REPORT_FIELDS.find(([id]) => id === k);
  assert.deepEqual([fld('polarization')[3], REPORT_EXAMPLE.polarization, LEARN_REPORT.polarization], ['H (horizontal) or V (vertical)', 'H (horizontal)', 'H (horizontal)']);
  assert.deepEqual([fld('sites')[3], fld('type')[1]], ['Site A yes, Site B no', 'Interfering signal type and center RF']);
  assert.match(buildReport({}).text, /Interfering signal type and center RF: not provided/);
  // Clarity tickets 4, M2 and M3: the type placeholder fits at 390 px, and the bandwidth placeholder offers CW.
  assert.deepEqual([fld('type')[3].length <= 37, fld('bandwidth')[3]], [true, '6, or CW for a tone']);
});

// Clarity tickets 2, I2: noise and interference add as powers, as the Interference Lab's carrierAt adds them, and lib/receiver.js
// then gives Demod locked, FEC failing at the example's C/I for both the tickets' carrier and Learn's.
test('the report example\'s C/I fails FEC with demod held, on both carriers', () => {
  const ci = Number(REPORT_EXAMPLE.level.match(/C\/I about (\d+) dB/)[1]);
  const withI = (es) => -10 * Math.log10(10 ** (-es / 10) + 10 ** (-ci / 10));
  const rows = [[TICKETS[0].signal.esN0Db, TICKETS[0].start.modcod], [LEARN_SIGNALS.clear.esN0Db, LEARN_START.modcod]];
  assert.deepEqual(rows.map(([es]) => withI(es).toFixed(2)), ['5.36', '5.03']);
  for (const [es, modcod] of rows) assert.equal(receiverState(withI(es), MODCODS[modcod]), 'fecFail', `${es} dB, ${modcod}`);
});

test('the search band uses the configured symbol rate', () => {
  const s = { ...sig, freqMHz: 1751.6 };
  assert.equal(modemState({ ...good, rsMsps: 5 }, s).failing, 'frequency', 'outside the drawn 1.25 MHz band');
  assert.equal(modemState({ ...good, rsMsps: 10 }, s).failing, 'symbolRate', 'inside the drawn 2.5 MHz band');
});

test('the analyzer floor belongs to the site, and rain does not lower it', () => {
  const narrow = analyzerLevels({ ...sig, rsMsps: 2.4 }), wide = analyzerLevels({ ...sig, rsMsps: 9 });
  assert.equal(narrow.floorDbm, wide.floorDbm);
  assert.equal(narrow.peakDbm, wide.peakDbm);
  assert.ok(Math.abs(wide.totalDbm - narrow.totalDbm - 5.74) < 0.01, 'a wider carrier at equal density has more total power');
  assert.ok(analyzerLevels(TICKETS[5].signal).floorDbm > analyzerLevels(TICKETS[0].signal).floorDbm);
  assert.ok(Math.abs(TICKETS[0].signal.levelDbm + 48) < 0.02);
});

test('report checks formats and flags an L-band frequency', () => {
  for (const frequency of ['Infinity', '0x10', '1e9']) assert.deepEqual(buildReport({ frequency }).invalid, ['Carrier downlink RF (MHz)'], frequency);
  assert.deepEqual(buildReport({ start: 'yesterday-ish' }).invalid, ['Interference start time (UTC)']);
  for (const start of ['2026-99-99 99:99', '2026-03-14 09:20 garbage', '2026-02-30 09:20']) assert.equal(buildReport({ start }).invalid.length, 1, start);
  for (const start of ['2026-03-14 09:20', '2026-03-14 09:20 UTC', '2026-03-14T09:20:30Z']) assert.deepEqual(buildReport({ start }).invalid, [], start);
  assert.deepEqual(buildReport({ bandwidth: '.5', frequency: '12500.' }).invalid, []);
  // Clarity tickets 4, M3: a tone is reported as CW, in any case, and only in the bandwidth field. 0 stays invalid.
  for (const bandwidth of ['CW', 'cw', ' Cw ', 'cW']) assert.deepEqual(buildReport({ bandwidth }).invalid, [], bandwidth);
  for (const bandwidth of ['0', '0.0', 'CW 6', 'C W', '-6']) assert.deepEqual(buildReport({ bandwidth }).invalid, ['Interfering signal bandwidth (MHz)'], bandwidth);
  assert.deepEqual(buildReport({ frequency: 'CW' }).invalid, ['Carrier downlink RF (MHz)']);
  // Every bandwidth accepted before CW is still accepted.
  for (const bandwidth of ['6', '6.', '.5', '0.1', '36', '12500.0', '007']) assert.deepEqual(buildReport({ bandwidth }).invalid, [], bandwidth);
  assert.equal(buildReport({ frequency: '1750' }).warning, 'That frequency looks like L-band, the frequency between the LNB and the modem. Report the carrier’s downlink RF, the RF the work order gives.');
  assert.equal(buildReport({ frequency: '12500' }).warning, '');
  // Clarity tickets 5, M6: a value under 100 MHz looks like GHz. The warning blocks nothing, so the value stays valid.
  assert.equal(buildReport({ frequency: '12.5' }).warning, 'That frequency looks like GHz. Carrier downlink RF (MHz) takes MHz, such as 12500.0 for 12.5 GHz.');
  assert.deepEqual(buildReport({ frequency: '12.5' }).invalid, []);
  for (const frequency of ['500', '949.9', '12500', '']) assert.equal(buildReport({ frequency }).warning, '', frequency);
});

test('the best MODCOD keeps 1 dB of margin', () => {
  assert.equal(bestModcod(9.5, 5), '8PSK 3/4');
  assert.equal(bestModcod(0, 5), null);
});

test('the two-fault ticket reveals its second fault after the first is fixed', () => {
  const t = TICKETS.at(-1);
  assert.equal(firstFault(t), 'frequency');
  assert.equal(modemState({ ...t.start, freqMHz: t.signal.freqMHz }, t.signal).failing, 'inversion');
});

// bestModcod for each ticket, computed with throughputMbps before framedThroughputMbps replaced it.
const TODAY_BEST = ['32APSK 3/4', '32APSK 3/4', '32APSK 3/4', '32APSK 3/4', '32APSK 3/4', '8PSK 3/4', '32APSK 3/4'];

test('framed rates pin the six efficiencies and leave the plain formula alone', () => {
  assert.deepEqual(Object.keys(MODCODS).map((m) => framedThroughputMbps(m, 1).toFixed(3)), ['0.989', '1.487', '1.981', '2.228', '2.967', '3.703']);
  assert.deepEqual(['QPSK 1/2', 'QPSK 3/4', '8PSK 2/3'].map((m) => t1(framedThroughputMbps(m, 6))), ['5.9', '8.9', '11.9']);
  assert.deepEqual(['8PSK 3/4', '8PSK 2/3', 'QPSK 3/4', 'QPSK 1/2'].map((m) => t1(framedThroughputMbps(m, 5))), ['11.1', '9.9', '7.4', '4.9']);
  assert.equal(throughputMbps('8PSK 2/3', 6), 12); // Link Budget's formula is untouched
  assert.deepEqual(TICKETS.map((t) => bestModcod(t.signal.esN0Db, t.signal.rsMsps)), TODAY_BEST);
});
test('the analyzer scale is fixed and every ticket sits at least 5 dB inside', () => {
  assert.deepEqual([ANALYZER_TOP_DBM, ANALYZER_BOTTOM_DBM, ANALYZER_DB_PER_DIV, UNPOWERED_DROP_DB], [-50, -100, 10, 8]);
  for (const t of TICKETS) { const a = analyzerLevels(t.signal); assert.ok(a.peakDbm + 1.1 <= ANALYZER_TOP_DBM - 5 && a.floorDbm - UNPOWERED_DROP_DB - 1.1 >= ANALYZER_BOTTOM_DBM + 5, t.title); }
});
test('the span is today\'s on every ticket', () => {
  assert.deepEqual(TICKETS.map((t) => { const s = analyzerSpan(t.signal, t.start); return [+s.lo.toFixed(2), +s.hi.toFixed(2)]; }),
    [[1742, 1758], [1245, 1758], [1748, 1754.7], [1738, 1762], [1192, 1208], [1742, 1758], [1095, 1208]]);
});
test('faultsOf follows the fix path', () => {
  assert.deepEqual(TICKETS.map(faultsOf), [['power'], ['frequency'], ['frequency'], ['symbolRate'], ['inversion'], ['quality'], ['frequency', 'inversion']]);
});
test('faultsOf stops when a fix cannot clear the check', () => {
  const weak = { ...TICKETS[0], signal: { ...TICKETS[0].signal, levelDbm: -90 } }; // below the minimum level, so LNB power on still fails power
  assert.deepEqual(faultsOf(weak), ['power']);
});
test('a check clears only on a move to a later check or to Locked', () => {
  assert.equal(clearedCheck('frequency', 'symbolRate'), 'frequency'); assert.equal(clearedCheck('quality', null), 'quality');
  assert.equal(clearedCheck('symbolRate', 'power'), null); assert.equal(clearedCheck('frequency', 'frequency'), null); assert.equal(clearedCheck(null, 'power'), null);
  assert.deepEqual(recordClear({ frequency: 'frequency' }, 'frequency', 'power'), { frequency: 'frequency' });
});

const D = (diagnosis) => ({ diagnosis }), C = (cfg) => ({ cfg }), POWER_OFF = C({ lnbPower: false }), POWER_ON = C({ lnbPower: true });
const play = (t, changes) => changes.reduce((st, change) => advance(st, t.signal, change).st, { cfg: t.start, diagnosis: '', diagnosisFrozen: false, failing: firstFault(t), cleared: {} });
const verdict = (t, changes) => { const st = play(t, changes); return ticketVerdict(t, st.cfg, st.cleared); };
const none = (fault) => `Locked, but ${fault} was fixed while Your diagnosis was empty. Press Restart and choose Your diagnosis before each fix.`;
const other = (fault, diagnosis) => `Locked, but ${fault} was fixed while Your diagnosis read ${diagnosis}. Before each fix, choose the first check that fails in the Work the checks in this order box. Press Restart and work the checks again.`;
const unreported = (fault) => `Locked, but ${fault} was set right while an earlier check was still failing, so no diagnosis tested that fix. Press Restart and fix the checks one at a time, in order.`;

test('tickets 1 to 6 solve with the first fault chosen, and name a missing or wrong diagnosis', () => {
  TICKETS.slice(0, 6).forEach((t) => {
    const f = firstFault(t), wrong = f === 'power' ? 'frequency' : 'power';
    assert.deepEqual(verdict(t, [D(f), C(fixFor(f, t.signal))]), { solved: true, text: `Solved. ${t.fixed}` }, t.title);
    assert.deepEqual(verdict(t, [C(fixFor(f, t.signal))]), { solved: false, text: none(CHECK_NAMES[f]) }, t.title);
    assert.deepEqual(verdict(t, [D(wrong), C(fixFor(f, t.signal))]), { solved: false, text: other(CHECK_NAMES[f], CHECK_NAMES[wrong]) }, t.title);
    assert.deepEqual(verdict(t, [D(f)]), { solved: false, text: null }, t.title);
  });
});
test('ticket 6 names a slower MODCOD with framed rates', () => {
  const t = TICKETS[5];
  for (const [m, rate] of [['8PSK 2/3', '9.9'], ['QPSK 3/4', '7.4'], ['QPSK 1/2', '4.9']]) {
    const v = verdict(t, [D('quality'), C({ modcod: m })]);
    assert.equal(v.solved, false, m);
    assert.equal(v.text, `Locked, but this gives up throughput. 8PSK 3/4 is the fastest MODCOD that keeps 1 dB of margin, at 11.1 Mbit/s, against ${rate} Mbit/s for ${m}. Ask for 8PSK 3/4 in the Request to the transmit side box, in the Modem box, and press Send request.`, m);
  }
});
test('tickets 2 to 6: a fix made while LNB power is off was never reported', () => {
  TICKETS.slice(1, 6).forEach((t) => {
    const f = firstFault(t), want = { solved: false, text: unreported(CHECK_NAMES[f]) };
    assert.deepEqual(verdict(t, [D(f), POWER_OFF, C(fixFor(f, t.signal)), POWER_ON]), want, t.title);
    assert.deepEqual(verdict(t, [POWER_OFF, C(fixFor(f, t.signal)), D(f), POWER_ON]), want, t.title);
  });
});
test('ticket 7 needs each fault diagnosed in the order the checks fail', () => {
  const t = TICKETS[6], freq = C(fixFor('frequency', t.signal)), sense = C(fixFor('inversion', t.signal));
  assert.deepEqual(verdict(t, [D('frequency'), freq, D('inversion'), sense]), { solved: true, text: `Solved. ${t.fixed}` });
  assert.deepEqual(verdict(t, [freq, D('frequency'), D('inversion'), sense]), { solved: false, text: none('Frequency') }, 'Frequency cleared under no diagnosis');
  assert.deepEqual(verdict(t, [D('frequency'), freq, D(''), sense]), { solved: false, text: none('Spectral sense') }, 'Your diagnosis emptied between the fixes');
  assert.deepEqual(verdict(t, [sense, D('frequency'), freq]), { solved: false, text: unreported('Spectral sense') });
  assert.deepEqual(verdict(t, [D('frequency'), POWER_OFF, POWER_ON, D('inversion'), freq, sense]), { solved: false, text: other('Frequency', 'Spectral sense') });
});
test('the diagnosis freezes at lock, and undoing the fix does not reopen it', () => {
  const t = TICKETS[1], locked = play(t, [D('frequency'), C(fixFor('frequency', t.signal))]);
  assert.equal(locked.diagnosisFrozen, true);
  assert.equal(advance(locked, t.signal, D('power')).st.diagnosis, 'frequency');
  const undone = play(t, [D('frequency'), C(fixFor('frequency', t.signal)), C({ freqMHz: 1250 }), D('power')]);
  assert.equal(undone.diagnosisFrozen, true);
  assert.equal(undone.diagnosis, 'frequency');
  assert.equal(undone.failing, 'frequency');
});
test('advance keeps every other key of the state', () => {
  const t = TICKETS[0], st = { cfg: t.start, diagnosis: '', diagnosisFrozen: false, failing: 'power', cleared: {}, ticket: 3, hint: true };
  const r = advance(st, t.signal, C({ freqMHz: 1752 }));
  assert.equal(r.check, null);
  assert.equal(r.st.ticket, 3); assert.equal(r.st.hint, true);
  assert.equal(r.st.cfg.freqMHz, 1752); assert.equal(t.start.freqMHz, 1750, 'the ticket start is not changed');
});
test('parseEntry takes only a finite number inside the control\'s range', () => {
  for (const raw of ['', 'abc', '899', '2201']) assert.equal(parseEntry(raw, 900, 2200), null, raw);
  assert.equal(parseEntry('1500.0', 900, 2200), 1500);
  for (const raw of ['0.05', '61']) assert.equal(parseEntry(raw, 0.1, 60), null, raw);
});

// Each ticket as today's model.js gave it: the title (ticket 3's new one), the carrier's own changes and the start's.
const TODAY = [
  ['New site, nothing on the modem', {}, { lnbPower: false }],
  ['Carrier is on the analyzer, modem is searching', {}, { freqMHz: 1250 }],
  ['The modem worked until the LNB was replaced', { freqMHz: 1751.5, rsMsps: 2 }, { rsMsps: 2 }],
  ['Right frequency, still searching', { rsMsps: 7.5 }, {}],
  ['A C-band site that will not lock', { rfMHz: 3950, loMHz: 5150, freqMHz: 1200 }, { freqMHz: 1200 }],
  ['No data during a storm', { esN0Db: 9.5, floorDbm: SITE_FLOOR_DBM + 1 }, { modcod: '16APSK 3/4' }],
  ['Two things wrong', { rfMHz: 3950, loMHz: 5150, freqMHz: 1200 }, { freqMHz: 1100 }],
];
test('the tickets keep their order, signals and starts, and every check is practised', () => {
  assert.equal(TICKETS.length, TODAY.length);
  TICKETS.forEach((t, k) => {
    const [title, over, start] = TODAY[k], s = { rfMHz: 12500, loMHz: 10750, freqMHz: 1750, rsMsps: 5, esN0Db: 14, ...over };
    assert.deepEqual([t.title, t.signal, t.start], [title, { ...s, levelDbm: analyzerLevels(s).totalDbm }, { ...good, ...start }], title);
    for (const key of ['title', 'what', 'do', 'fixed']) if (key in t) assert.doesNotMatch(t[key], /\bTry\b/, `${title} ${key}`);
  });
  assert.deepEqual([...new Set(TICKETS.flatMap(faultsOf))].sort(), CHECKS.map(([id]) => id).sort());
});

const USES = [
  ['lnb-power', 'lnb', 'noise-floor', 'dc-block', 'troubleshooting-method'],
  ['l-band', 'lo', 'sum-difference', 'search-range'],
  ['lo', 'lnb', 'search-range', 'symbol-rate'],
  ['symbol-rate', '3db-bandwidth', 'roll-off', 'occupied-bandwidth', 'search-range'],
  ['spectral-inversion', 'high-side-lo', 'l-band', 'lnb'],
  ['rain-fade', 'es-n0', 'modcod', 'fec', 'plheader', 'link-margin', 'throughput', 'lock-state', 'overlay', 'service-identity', 'noise-floor', 'channel-power'],
  ['lo', 'l-band', 'spectral-inversion', 'high-side-lo', 'troubleshooting-method'],
];
test('every ticket introduces nothing and uses the concepts from the plan table', () => {
  TICKETS.forEach((t, k) => { assert.deepEqual(t.introduces, []); assert.deepEqual(t.uses, USES[k]); });
  assert.deepEqual(REPORT_TAGS, { introduces: [], uses: ['interference-path', 'geolocation', 'polarization', 'c-i', 'rbw', 'span', 'beacon', 'transponder', 'l-band', 'noc', 'escalation', 'cw'] });
  for (const id of [...USES.flat(), ...REPORT_TAGS.uses]) assert.ok(id in CONCEPTS || STEPS.some((s) => s.introduces.includes(id)), id); // Learn's own concepts are introduced by its steps
});

// The plan's "Text experts see" table: [old, new, the new string's length, or null where the table quotes part of the text].
// Old strings stay here on purpose (ruling F9), so the check below skips this file.
const EXPERT = [
  ['Carrier won’t lock', 'Tickets', 7],
  ['Your diagnosis, before you fix it: which check failed first?', 'Your diagnosis, before each fix: which check fails?', 51],
  ['Only the transmit side can change it.', 'A DVB-S2 receiver detects the MODCOD from the PLHEADER. Only the transmit side can change the MODCOD.', 101],
  ['You configure frequency, symbol rate, LNB supply and spectral sense when it is not automatic. Some links also need a stream or scrambling setting. The receiver detects MODCOD, frame size and pilots.',
    'You set the frequency, the symbol rate, LNB power, and the spectral sense when the modem does not detect the spectral sense. The receiver reads the MODCOD from each frame’s PLHEADER.', 182],
  ['Also confirm the satellite, polarization, any 10 MHz reference and the carrier identity, because a modem can lock to the wrong carrier.',
    'Teaching view with automatic span. On a real line that carries LNB power, put a DC block before the analyzer. Also confirm the satellite, the polarization and the service identity once FEC locks, because a modem can lock to the wrong carrier.', 242],
  ['Is the LNB powered, and is the input above the modem’s minimum level?', 'Is the LNB powered, and is the input above the modem’s −75 dBm minimum in this model?', 85],
  // The three below were cut back to the ef8ce29 checklist height after QA 1 measured the 1280×800 fit.
  ['Its −3 dB width is about the symbol rate at any roll-off.', 'Does the set rate match the carrier? The −3 dB width equals the symbol rate at any roll-off. Confirm the rate with whoever transmits the carrier.', 145],
  ['Is the LNB LO above the RF? If so, the spectrum is inverted.', 'Is the LNB LO above the RF? Then the spectrum is inverted (spectral inversion).', 79],
  ['the MODCOD it detected?', 'Once locked, is Es/N0 above the threshold for the MODCOD read from the PLHEADER?', 80],
  ['It is not saved or sent anywhere.', 'Fields marked * are required. What you type stays in this browser tab. The text is not saved or sent anywhere.', 110],
  ['They can confirm your carrier’s status', 'The NOC can confirm your carrier’s status and whether other customers are affected.', 83],
  ['If every site is affected, it is probably on the satellite.', 'If every site is affected, the cause is probably interference on the satellite, from an uplink.', null],
  ['the cause is probably on the satellite.', null, null], // clarity tickets 5, M5
  ['Do not transmit anything to counter it.', 'Do not transmit anything to counter the interference.', null],
  ['the operator or the licensee', 'For persistent or intentional interference, the operator or the company licensed to transmit the carrier works with the national regulator. Do not transmit anything to counter the interference.', 193],
  ['An installer finished a new site and reports that the dish is peaked. The modem has never locked.',
    'An installer finished a new site and reports that the dish is peaked. The modem has never locked. Start from the state at the top of the Modem box.', 147],
  ['The LNB draws its power up the coax from the modem. With DC off, nothing arrives, so nothing else can be judged yet. Check LNB power first, because it is quick and common.',
    'The LNB draws power up the coax from the modem. With LNB power off, nothing arrives, so nothing else can be judged yet. With LNB power on, the noise floor on the analyzer rose about 8 dB, the sign that the LNB has power. Check LNB power first, because the check is quick and the fault is common.', 295],
  ['The work order gives the carrier’s RF frequency. The modem was set up from a template used at another site.',
    'The work order gives the Carrier RF, in the Site record box. The modem was set up from a template used at another site.', 119],
  ['the carrier’s RF frequency', null, null], // clarity tickets 5, M3
  ['It worked until the LNB was replaced', 'The modem worked until the LNB was replaced', 43],
  ['A narrow carrier locked for months, then dropped the day a technician swapped the LNB.',
    'A narrow carrier locked for months, then dropped the day a technician swapped the LNB. Compare the carrier on the analyzer with the shaded search band.', 151],
  ['An LNB’s LO can be off by a megahertz or more, and a narrow carrier has a narrow search range. Retune to the true center on the analyzer, then watch it for a while. A drifting LO needs a better LNB or a locked reference.',
    'A new LNB’s LO can sit a megahertz or more from the LO printed on the LNB’s label, here the 10750 MHz in the Site record box. The carrier then moves by the same amount at L-band. Carrier center, in the What you can measure box, sat 1.5 MHz from the 1750 MHz in Receive frequency, in the Modem box. At 2 Msym/s the search range is only ±0.5 MHz in this model, so the modem could not find the carrier. Retuning to within ±0.5 MHz of Carrier center fixed the fault. If the carrier wanders later, the LO is drifting and the LNB needs replacing.', 540],
  ['from the label, which moves', null, null], // clarity tickets 2, M5
  ['A value copied from another site’s LO is one of the most common reasons a carrier will not lock.',
    'L-band is RF minus LO: 12500 − 10750 = 1750 MHz. An L-band value worked out for another site’s LO, here 1250 MHz, is one of the most common reasons a carrier will not lock.', 172],
  ['which moves the carrier as much at L-band', null, null],
  ['The modem matches the work order, and the carrier sits inside the search band.', 'The modem matches the work order, and the carrier sits inside the shaded search band on the analyzer.', 101],
  ['The −3 dB width equals the symbol rate at any roll-off, here about 7.5 MHz. Occupied width depends on roll-off, so it is a weaker estimate. Confirm the value with whoever transmits the carrier.',
    'The −3 dB width, in the What you can measure box, equals the symbol rate at any roll-off, here 7.5 MHz. Occupied bandwidth, the full width of the carrier on the analyzer, depends on roll-off, so occupied bandwidth is a weaker estimate. Confirm the value with whoever transmits the carrier.', 289],
  ['Frequency and symbol rate match the work order for this C-band carrier, and the level is healthy.',
    'Frequency and symbol rate match the work order for this C-band carrier, and Total carrier power, in the What you can measure box, is healthy. The Site record box gives the RF and the LNB LO. Spectrum inverted, in the Modem box, sets the spectral sense.', 252],
  ['Many modems detect this automatically, but one set manually must match.',
    'When the LO is above the RF, L-band equals LO minus RF, so higher RF becomes lower L-band and the spectrum is flipped. C-band LNBs commonly use a 5150 MHz LO. Many modems detect the flip automatically, but a modem set by hand must match.', 237],
  ['It is raining hard at this site, and customers report no data. Find what the modem can still tell you.',
    'Rain is falling hard at this site, and customers report no data. Find what the Modem box and the What you can measure box can still tell you.', 141],
  ['so you do not set it here', 'The modem reads the MODCOD from the PLHEADER, so only the transmit side can change the MODCOD. Es/N0 fell below the threshold of 16APSK 3/4, so FEC failed. Rain lowers Total carrier power, here −51.5 dBm against −48.0 dBm in clear sky in ticket 2, and adds noise, so Es/N0 falls. A second signal on the same frequency also lowers Es/N0, but Total carrier power barely moves, so the fall in Total carrier power here points to rain. You asked for 8PSK 3/4, the fastest MODCOD that keeps 1 dB of margin. When the rain passes, ask for 16APSK 3/4 again.', 548],
  ['The demodulator reads the MODCOD from the PLHEADER, so the modem does not set the MODCOD.', null, null], // clarity tickets 2, M2
  ['A second signal under the carrier', null, null], // clarity tickets 2, M3
  ['a more robust MODCOD', null, null],
  ['suspect a stream or scrambling mismatch instead', null, null],
  ['so verify its identity too', null, null],
  ['A C-band site was rebuilt from an old Ku-band configuration. Fix one problem at a time and watch which check fails next.',
    'A C-band site was rebuilt from an old Ku-band configuration. Follow the Work the checks in this order box from the top, and choose Your diagnosis before each fix.', 162],
  ['The modem can only report the first thing stopping it.',
    'After the frequency fix, the carrier sat inside the shaded band, but the Modem box still read Searching, so a later check failed: Spectral sense. The Modem box shows Searching for several checks, so you work the checks in order.', 228],
  ['in the order the Work the checks in this order box gives', null, null],
  ['Modem box report', null, null],
  // Clarity tickets 3, M5 and M6: the Polarization and Sites affected placeholders.
  ["'H or V'", null, null],
  ["'Site A yes, Site B yes'", null, null],
  ['Downlink RF center', null, null],
  ['Locked, but no diagnosis was recorded first. Restart this ticket and choose your diagnosis before you fix it.', none('Frequency'), 120],
  ['Locked, but no diagnosis was chosen before the fix.', null, null], // clarity tickets 2, I1
  // Clarity tickets 2, M6 and M7: the escalation's plain words and the L-band warning.
  ['Make non-invasive local checks', 'Make local checks that change nothing', 37],
  ['local terrestrial interference', 'If only you are affected, suspect your site, pointing or interference from a transmitter on the ground near you.', null],
  ['Operators can characterize and geolocate an uplink signal.', 'Operators can measure and geolocate an uplink signal.', 53],
  ['Report the downlink RF unless this really is an L-band satellite.', null, null],
  ['centered about 12492 MHz', null, null], // clarity tickets 2, I2
  ['Locked, but that diagnosis is not what stopped this modem first. Restart the ticket and watch which check fails.', other('Spectral sense', 'Frequency'), 207],
  [null, unreported('Spectral sense'), 173],
  [null, 'Locked, but this gives up throughput. 8PSK 3/4 is the fastest MODCOD that keeps 1 dB of margin, at 11.1 Mbit/s, against 9.9 Mbit/s for 8PSK 2/3. Ask for 8PSK 3/4 in the Request to the transmit side box, in the Modem box, and press Send request.', null],
];
// What's happening and Do joined: a ticket's whole text before the answer.
const storyOf = (t) => [t.what, t.do].filter(Boolean).join(' ');
test('the text experts see is the approved table', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const t6 = TICKETS[5], t7 = TICKETS[6], freq = C(fixFor('frequency', t7.signal)), sense = C(fixFor('inversion', t7.signal));
  const verdicts = [[t7, [freq, D('frequency'), D('inversion'), sense]], [t7, [D('frequency'), freq, sense]], [t7, [sense, D('frequency'), freq]], [t6, [D('quality'), C({ modcod: '8PSK 2/3' })]]].map(([t, cs]) => verdict(t, cs).text);
  const given = [html, ...TICKETS.flatMap((t) => [t.title, storyOf(t), t.fixed]), ...CHECKS.map(([, , q]) => q), ...ESCALATION.flat(), ...verdicts];
  for (const [, now, n] of EXPERT) if (now !== null) {
    assert.ok(given.some((g) => g.includes(now)), now);
    if (n !== null) assert.equal(now.length, n, now);
  }
  // No old string is left in troubleshoot/src or index.html, once each new string that contains the old one is taken out.
  const src = new URL('../src/', import.meta.url);
  let rest = [html, ...readdirSync(src).map((f) => readFileSync(new URL(f, src), 'utf8'))].join('\n');
  for (const [, now] of EXPERT) if (now !== null) rest = rest.split(now).join('');
  for (const part of TICKETS.flatMap((t) => [t.what, t.do])) if (part) rest = rest.split(part).join(''); // the source holds a story in its two parts
  for (const [old] of EXPERT) if (old !== null) assert.ok(!rest.includes(old), old);
});
test('ticket 6 tells rain from a second signal by the level, as the model gives', () => {
  assert.ok(TICKETS[5].signal.levelDbm < TICKETS[0].signal.levelDbm - 3); assert.ok(analyzerLevels(TICKETS[5].signal).floorDbm > analyzerLevels(TICKETS[0].signal).floorDbm);
  assert.match(TICKETS[5].fixed, /Total carrier power barely moves/);
  // Clarity tickets 4, M5 and M6: the note ends on the MODCOD.
  assert.ok(TICKETS[5].fixed.endsWith('When the rain passes, ask for 16APSK 3/4 again.'));
  assert.ok(TICKETS[5].fixed.includes(`here ${t1(analyzerLevels(TICKETS[5].signal).totalDbm)} dBm against ${t1(analyzerLevels(TICKETS[1].signal).totalDbm)} dBm in clear sky in ticket 2`)); assert.doesNotMatch(TICKETS[5].fixed, /stream|scrambling/);
});
test('the numbers the tickets state are the model\'s', () => {
  const [a, b, c, d, e] = TICKETS.map((t) => t.signal);
  const PINS = [
    [`about ${UNPOWERED_DROP_DB} dB`],
    [`${b.rfMHz} − ${b.loMHz} = ${lBandMHz(b.rfMHz, b.loMHz)} MHz`, `here ${TICKETS[1].start.freqMHz} MHz`],
    [`the ${c.loMHz} MHz in the Site record box`, `the ${TICKETS[2].start.freqMHz} MHz in Receive frequency`, `${c.rsMsps} Msym/s`, `±${captureRangeMHz(c.rsMsps)} MHz`, `${c.freqMHz - TICKETS[2].start.freqMHz} MHz`],
    [`here ${t1(d.rsMsps)} MHz`],
    [`${e.loMHz} MHz LO`],
    [`keeps ${MARGINAL_DB} dB of margin`, `here ${t1(analyzerLevels(TICKETS[5].signal).totalDbm)} dBm against ${t1(analyzerLevels(TICKETS[1].signal).totalDbm)} dBm in clear sky in ticket 2`], [],
  ];
  assert.deepEqual([UNPOWERED_DROP_DB, a.levelDbm < -47, captureRangeMHz(2), 1751.5 - 1750, t1(7.5), e.loMHz], [8, true, 0.5, 1.5, '7.5', 5150]);
  TICKETS.forEach((t, k) => {
    let text = [t.title, storyOf(t), t.fixed].join(' ');
    for (const p of PINS[k]) { assert.ok(text.includes(p), `ticket ${k + 1}: ${p}`); text = text.split(p).join(''); }
    assert.equal(stripNames(text).replace(/\D/g, ''), '', `ticket ${k + 1}: ${text}`);
  });
});
