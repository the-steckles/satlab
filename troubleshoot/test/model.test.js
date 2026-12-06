import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, ANALYZER_BOTTOM_DBM, ANALYZER_DB_PER_DIV, ANALYZER_TOP_DBM, analyzerLevels, analyzerSpan, bestModcod, buildReport, captureRangeMHz, CHECK_NAMES, CHECKS, clearedCheck, faultsOf, firstFault, isInverted, lBandMHz, modemState, parseEntry, recordClear, REPORT_EXAMPLE, REPORT_FIELDS, ticketVerdict, TICKETS, UNPOWERED_DROP_DB } from '../src/model.js';
import { framedThroughputMbps, MODCODS, throughputMbps } from '../../lib/modcods.js';
import { t1 } from '../pins.js';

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
  assert.match(empty.text, /Downlink RF center \(MHz\): not provided/);
  const full = buildReport(Object.fromEntries(REPORT_FIELDS.map(([id]) => [id, `value-${id}`])));
  assert.deepEqual(full.missing, []);
  assert.match(full.text, /Polarization: value-polarization/);
  assert.equal(buildReport({ start: '   ' }).missing.includes('Interference start time (UTC)'), true);
  assert.deepEqual(buildReport({ frequency: 'banana', bandwidth: '6' }).invalid, ['Downlink RF center (MHz)']);
  assert.deepEqual(buildReport(REPORT_EXAMPLE).missing, []);
  assert.deepEqual(buildReport(REPORT_EXAMPLE).invalid, []);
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
  for (const frequency of ['Infinity', '0x10', '1e9']) assert.deepEqual(buildReport({ frequency }).invalid, ['Downlink RF center (MHz)'], frequency);
  assert.deepEqual(buildReport({ start: 'yesterday-ish' }).invalid, ['Interference start time (UTC)']);
  for (const start of ['2026-99-99 99:99', '2026-03-14 09:20 garbage', '2026-02-30 09:20']) assert.equal(buildReport({ start }).invalid.length, 1, start);
  for (const start of ['2026-03-14 09:20', '2026-03-14 09:20 UTC', '2026-03-14T09:20:30Z']) assert.deepEqual(buildReport({ start }).invalid, [], start);
  assert.deepEqual(buildReport({ bandwidth: '.5', frequency: '12500.' }).invalid, []);
  assert.match(buildReport({ frequency: '1750' }).warning, /L-band/);
  assert.equal(buildReport({ frequency: '12500' }).warning, '');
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
test('a check clears only on a move to a later check or to Locked', () => {
  assert.equal(clearedCheck('frequency', 'symbolRate'), 'frequency'); assert.equal(clearedCheck('quality', null), 'quality');
  assert.equal(clearedCheck('symbolRate', 'power'), null); assert.equal(clearedCheck('frequency', 'frequency'), null); assert.equal(clearedCheck(null, 'power'), null);
  assert.deepEqual(recordClear({ frequency: 'frequency' }, 'frequency', 'power'), { frequency: 'frequency' });
});

// The cfg change that fixes one check on a ticket, as a learner would make it.
const fix = (t, check) => ({
  power: { lnbPower: true }, frequency: { freqMHz: t.signal.freqMHz }, symbolRate: { rsMsps: t.signal.rsMsps },
  inversion: { inverted: isInverted(t.signal.rfMHz, t.signal.loMHz) }, quality: { modcod: bestModcod(t.signal.esN0Db, t.signal.rsMsps) },
})[check];
const D = (diagnosis) => ({ diagnosis }), C = (cfg) => ({ cfg }), POWER_OFF = C({ lnbPower: false }), POWER_ON = C({ lnbPower: true });
const play = (t, changes) => changes.reduce((st, change) => advance(st, t.signal, change).st, { cfg: t.start, diagnosis: '', diagnosisFrozen: false, failing: firstFault(t), cleared: {} });
const verdict = (t, changes) => { const st = play(t, changes); return ticketVerdict(t, st.cfg, st.cleared); };
const NONE = 'Locked, but no diagnosis was chosen before the fix. Press Restart this ticket, in the Modem box, and choose Your diagnosis before you fix the fault.';
const other = (fault, diagnosis) => `Locked, but ${fault} was fixed while Your diagnosis read ${diagnosis}. Choose the check the Modem box reports before each fix. Press Restart this ticket, in the Modem box, and work the checks again.`;
const unreported = (fault) => `Locked, but ${fault} was set right while the Modem box reported another check, so no diagnosis tested that fix. Press Restart this ticket, in the Modem box, and fix one reported check at a time.`;

test('tickets 1 to 6 solve with the first fault chosen, and name a missing or wrong diagnosis', () => {
  TICKETS.slice(0, 6).forEach((t) => {
    const f = firstFault(t), wrong = f === 'power' ? 'frequency' : 'power';
    assert.deepEqual(verdict(t, [D(f), C(fix(t, f))]), { solved: true, text: `Solved. ${t.fixed}` }, t.title);
    assert.deepEqual(verdict(t, [C(fix(t, f))]), { solved: false, text: NONE }, t.title);
    assert.deepEqual(verdict(t, [D(wrong), C(fix(t, f))]), { solved: false, text: other(CHECK_NAMES[f], CHECK_NAMES[wrong]) }, t.title);
    assert.deepEqual(verdict(t, [D(f)]), { solved: false, text: null }, t.title);
  });
});
test('ticket 6 names a slower MODCOD with framed rates', () => {
  const t = TICKETS[5];
  for (const [m, rate] of [['8PSK 2/3', '9.9'], ['QPSK 3/4', '7.4'], ['QPSK 1/2', '4.9']]) {
    const v = verdict(t, [D('quality'), C({ modcod: m })]);
    assert.equal(v.solved, false, m);
    assert.equal(v.text, `Locked, but this gives up throughput. 8PSK 3/4 is the fastest MODCOD that keeps 1 dB of margin, at 11.1 Mbit/s against ${rate}.`, m);
  }
});
test('tickets 2 to 6: a fix made while LNB power is off was never reported', () => {
  TICKETS.slice(1, 6).forEach((t) => {
    const f = firstFault(t), want = { solved: false, text: unreported(CHECK_NAMES[f]) };
    assert.deepEqual(verdict(t, [D(f), POWER_OFF, C(fix(t, f)), POWER_ON]), want, t.title);
    assert.deepEqual(verdict(t, [POWER_OFF, C(fix(t, f)), D(f), POWER_ON]), want, t.title);
  });
});
test('ticket 7 needs each fault diagnosed as the Modem box reports the fault', () => {
  const t = TICKETS[6], freq = C(fix(t, 'frequency')), sense = C(fix(t, 'inversion'));
  assert.deepEqual(verdict(t, [D('frequency'), freq, D('inversion'), sense]), { solved: true, text: `Solved. ${t.fixed}` });
  assert.deepEqual(verdict(t, [freq, D('frequency'), D('inversion'), sense]), { solved: false, text: NONE }, 'Frequency cleared under no diagnosis');
  assert.deepEqual(verdict(t, [sense, D('frequency'), freq]), { solved: false, text: unreported('Spectral sense') });
  assert.deepEqual(verdict(t, [D('frequency'), POWER_OFF, POWER_ON, D('inversion'), freq, sense]), { solved: false, text: other('Frequency', 'Spectral sense') });
});
test('the diagnosis freezes at lock, and undoing the fix does not reopen it', () => {
  const t = TICKETS[1], locked = play(t, [D('frequency'), C(fix(t, 'frequency'))]);
  assert.equal(locked.diagnosisFrozen, true);
  assert.equal(advance(locked, t.signal, D('power')).st.diagnosis, 'frequency');
  const undone = play(t, [D('frequency'), C(fix(t, 'frequency')), C({ freqMHz: 1250 }), D('power')]);
  assert.equal(undone.diagnosisFrozen, true);
  assert.equal(undone.diagnosis, 'frequency');
  assert.equal(undone.failing, 'frequency');
});
test('advance keeps every other key of the state', () => {
  const t = TICKETS[0], st = { cfg: t.start, diagnosis: '', diagnosisFrozen: false, failing: 'power', cleared: {}, ticket: 3, hint: true };
  const r = advance(st, t.signal, C({ freqMHz: 1752 }));
  assert.equal(r.check, null);
  assert.equal(r.st.ticket, 3); assert.equal(r.st.hint, true);
  assert.equal(r.st.cfg.freqMHz, 1752); assert.equal(t.start.freqMHz, 1751, 'the ticket start is not changed');
});
test('parseEntry takes only a finite number inside the control\'s range', () => {
  for (const raw of ['', 'abc', '899', '2201']) assert.equal(parseEntry(raw, 900, 2200), null, raw);
  assert.equal(parseEntry('1500.0', 900, 2200), 1500);
  for (const raw of ['0.05', '61']) assert.equal(parseEntry(raw, 0.1, 60), null, raw);
});
