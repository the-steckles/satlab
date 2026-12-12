import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { part } from '../../lib/learn.js';
import { learnerTextFaults } from '../../lib/learner-text.js';
import { MODCODS } from '../../lib/modcods.js';
import { BITS, framedThroughputMbps, throughputMbps } from '../../lib/modcods.js';
import { MARGINAL_DB } from '../../lib/receiver.js';
import { advance, ALL_FILLED, reportProblems, ANALYZER_BOTTOM_DBM, ANALYZER_TOP_DBM, analyzerLevels, analyzerSpan, bestModcod, buildReport, captureRangeMHz, CHECK_IDS, CHECK_NAMES, CHECKS, lBandMHz, LEARN_REPORT, LEARN_SIGNALS, LEARN_START, MIN_LEVEL_DBM, modemState, REPORT_FIELDS, SITE_FLOOR_DBM, UNPOWERED_DROP_DB } from '../src/model.js';
import { ALWAYS, eventsOf, fixed, fullSetup, IDS, learnView, MODEM_ROWS, NEVER_IN_LEARN, shownRows, STEPS, valueOf } from '../src/steps.js';
import { REPORTS, stripNames, t1 } from '../pins.js';
import { ROW_NAMES as NAMES_OF } from '../src/rownames.js';

const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const html = read('../index.html');
// The rows of the report: the view's, the ones under the card in index.html and the field rows main.js builds.
const REPORT_ROWS = [...new Set([...(html.slice(html.indexOf('id="reportView"'), html.indexOf('id="rightCol"')) + html.slice(html.indexOf('id="fieldsBox"'))).matchAll(/data-row="([^"]+)"/g)].map((m) => m[1]))]
  .concat(REPORT_FIELDS.map(([id]) => `f-${id}`));
const by = (id) => STEPS.find((s) => s.id === id);
// The step as the learner first sees it.
const arrive = (s) => learnView(fullSetup(s.setup));
// Each change in turn, as the page applies it: { cfg } and { diagnosis } through advance, collecting the events, and { report } merged into the report values.
function play(s, changes) {
  const seen = new Set();
  let L = fullSetup(s.setup);
  for (const x of changes) {
    if ('report' in x) { L = { ...L, report: { ...L.report, ...x.report } }; continue; }
    const { st, check } = advance(L, LEARN_SIGNALS[L.sig], x);
    L = st;
    for (const e of eventsOf(check, L.diagnosis)) seen.add(e);
  }
  return { L, seen };
}
const moved = (s, changes) => { const { L, seen } = play(s, changes); return learnView(L, arrive(s), seen); };
// What's happening and Do at arrival, What you’ll see after the changes.
const textOf = (s, changes) => [part(s.what, arrive(s)), part(s.do, arrive(s)), part(s.after, moved(s, changes))].join(' ');

const SETUPS = [{}, { diagnosis: 'power' }, { cfg: { lnbPower: true } }, { cfg: { lnbPower: true, freqMHz: 1500 } }, { sig: 'rain', cfg: { lnbPower: true, freqMHz: 1500, rsMsps: 6 } }, {}];

test('every setup is the base plus the step\'s own changes and sets the whole Learn state', () => {
  for (const s of STEPS) { const L = fullSetup(s.setup); assert.deepEqual([L.diagnosisFrozen, L.cleared, L.report.location], [false, {}, 'Training Site L'], s.id); assert.equal(L.failing, modemState(L.cfg, LEARN_SIGNALS[L.sig]).failing, s.id); }
  assert.deepEqual(STEPS.map((s) => s.setup), SETUPS); // grows with each task
  assert.deepEqual(fullSetup().cfg, LEARN_START); assert.equal(LEARN_START.lnbPower, false); // setups copy, never write through
  const L = fullSetup({ sig: 'rain', cfg: { lnbPower: true }, diagnosis: 'quality', report: { frequency: '12100' } });
  assert.deepEqual([L.sig, L.cfg.lnbPower, L.cfg.freqMHz, L.diagnosis, L.report.frequency, L.report.location, LEARN_START.lnbPower, LEARN_REPORT.frequency], ['rain', true, 1350, 'quality', '12100', 'Training Site L', false, '1500']);
});
test('no step passes on arrival', () => { for (const s of STEPS) assert.equal(s.done(arrive(s), new Set()), false, s.id); });
test('a view copies the Learn state', () => { const L = fullSetup(), v = learnView(L); L.cfg.freqMHz = 1500; L.report.frequency = '12100'; assert.equal(v.cfg.freqMHz, 1350); assert.equal(v.values.frequency, '1500'); });
test('the Learn data is the scenario table', () => {
  const c = LEARN_SIGNALS.clear, r = LEARN_SIGNALS.rain;
  assert.deepEqual([c.rfMHz, c.loMHz, c.freqMHz, c.rsMsps, c.esN0Db, t1(c.levelDbm), t1(r.levelDbm), analyzerLevels(r).floorDbm], [12100, 10600, 1500, 6, 12, '−49.2', '−54.2', -78]);
  const a = buildReport(LEARN_REPORT); assert.deepEqual([a.missing, a.invalid, /L-band/.test(a.warning)], [[], ['Interference start time (UTC)'], true]);
  for (const s of [c, r]) { const l = analyzerLevels(s); assert.ok(l.peakDbm + 1.1 <= ANALYZER_TOP_DBM - 5 && l.floorDbm - UNPOWERED_DROP_DB - 1.1 >= ANALYZER_BOTTOM_DBM + 5); } // the spec's scale test covers Learn too
});
test('eventsOf records a clear under its own diagnosis, and a miss under any other', () => {
  assert.deepEqual(eventsOf(null, 'power'), []);
  assert.deepEqual(eventsOf('frequency', 'frequency'), ['cleared:frequency']);
  assert.deepEqual(eventsOf('frequency', ''), ['missed:frequency']); assert.deepEqual(eventsOf('frequency', 'power'), ['missed:frequency']);
  assert.deepEqual([valueOf(arrive(STEPS[0]), 'diagnosis'), valueOf(arrive(STEPS[0]), 'freqMHz')], ['', 1350]);
  assert.deepEqual(IDS, ['lnbPower', 'freqMHz', 'rsMsps', 'inverted', 'modcod', 'diagnosis']);
});
test('shownRows adds each step to the ones before, keeps the always rows, and drops the step\'s own hide list', () => {
  const steps = [{ show: ['a', 'b'] }, { show: ['c'], hide: ['a'] }, { show: ['d'] }];
  assert.deepEqual([...shownRows(steps, 1)].sort(), ['b', 'c', ...ALWAYS].sort()); assert.deepEqual([...shownRows(steps, 2)].sort(), ['a', 'b', 'c', 'd', ...ALWAYS].sort());
  assert.deepEqual(ALWAYS, ['modemNote']); assert.deepEqual(NEVER_IN_LEARN, ['lessonBox', 'hint', 'inverted', 'fillExample', 'clearReport', 'copyReport', 'copyNote', 'useNow']);
});
test('MODEM_ROWS is every row in the modem view, the ticket\'s card and the checklist, and nothing of the report', () => {
  const at = (from, to) => [...html.slice(html.indexOf(from), html.indexOf(to)).matchAll(/data-row="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...MODEM_ROWS].sort(), [...new Set([...at('id="modemView"', 'id="reportView"'), ...at('id="lessonBox"', 'id="fieldsBox"')])].sort());
  for (const r of ALWAYS) assert.ok(MODEM_ROWS.includes(r), r);
});
// The named section that holds each row, read from index.html by hand.
const BOX = {
  modemState: 'modemBox', lnbPower: 'modemBox', freqMHz: 'modemBox', rsMsps: 'modemBox', diagnosis: 'modemBox', requestBox: 'modemBox', requestNote: 'requestBox', requestModcod: 'requestBox', sendRequest: 'requestBox',
  sRf: 'siteBox', sLo: 'siteBox', siteNote: 'siteBox', searchBand: 'specBox', tunedLine: 'specBox', legendSignal: 'specBox', legendSearch: 'specBox', specNote: 'specBox',
  useNow: 'reportFields', reportNote: 'reportFields', reportMissing: 'reportText',
};
const rowBox = (r) => BOX[r] ?? (/^m[A-Z]/.test(r) ? 'measureBox' : r.startsWith('f-') ? 'reportFields' : undefined);
const onPage = (r) => (r.startsWith('f-') ? REPORT_FIELDS.some(([id]) => `f-${id}` === r) : html.includes(`data-row="${r}"`)); // the field rows are built by main.js
test('every row a step shows exists, sits in a section the step shows, and no step shows a never-row', () => {
  assert.deepEqual([rowBox('mCenter'), rowBox('f-start'), rowBox('modemNote')], ['measureBox', 'reportFields', undefined]);
  STEPS.forEach((s, i) => {
    const shown = shownRows(STEPS, i);
    for (const r of [...s.show, ...(s.hide ?? [])]) assert.ok(onPage(r), `${s.id}: ${r}`);
    for (const r of shown) assert.ok(!NEVER_IN_LEARN.includes(r), `${s.id} shows ${r}`);
    for (const r of shown) if (rowBox(r)) assert.ok(shown.has(rowBox(r)), `${s.id}: ${r} needs ${rowBox(r)}`);
  });
});
test('step 1 passes on LNB power and signal level and on nothing else, in any order of wrong picks', () => {
  for (const d of CHECK_IDS) assert.equal(by('symptom').done(moved(by('symptom'), [{ diagnosis: d }]), new Set()), d === 'power', d);
  assert.equal(by('symptom').done(moved(by('symptom'), CHECK_IDS.slice().reverse().map((d) => ({ diagnosis: d }))), new Set()), true);
});
test('step 1 gives each wrong pick its own Do line, under 106 characters', () => {
  const s = by('symptom'), doOf = (d) => part(s.do, moved(s, [{ diagnosis: d }]));
  assert.equal(doOf(''), 'In Your diagnosis, in the Modem box, choose the check that No signal points to.'); assert.equal(doOf('power'), doOf(''));
  const lines = CHECK_IDS.filter((d) => d !== 'power').map((d) => [d, doOf(d)]);
  assert.equal(new Set(lines.map(([, t]) => t)).size, 4);
  for (const [d, t] of lines) { assert.ok(t.startsWith(CHECK_NAMES[d]) && t.length < 106, t); assert.deepEqual(learnerTextFaults(t), [], t); assert.ok(part(s.what, arrive(s)).length + t.length <= 700, t); }
  assert.equal(part(s.what, arrive(s)).length, 573); // 595 less “, under the Modem box,”
});
test('fixed notes a moved control and a Do undone', () => {
  const start = learnView(fullSetup()), at = (f, setup) => f.after(learnView(fullSetup(setup), start, new Set()));
  const f = fixed(['diagnosis'], 'Done.', (v) => v.diagnosis === 'power'), note = 'Done. These readings are from the step’s setup with the Do done. Press Restart and do the step again to see them.';
  assert.equal(at(f, { diagnosis: 'power' }), 'Done.');
  assert.equal(at(f, { diagnosis: 'frequency' }), note); // the Do left the pass
  assert.equal(at(f, { diagnosis: 'power', cfg: { freqMHz: 1500 } }), note); // a control outside the step's own moved
  assert.equal(fixed(['diagnosis'], (v) => `Reads ${v.diagnosis}.`, () => true).after(learnView(fullSetup({ diagnosis: 'power' }), start)), 'Reads power.');
});

// The changes that pass each step, and the branches whose texts the numbers test also reads.
const PASS = {
  symptom: [{ diagnosis: 'power' }], power: [{ cfg: { lnbPower: true } }],
  frequency: [{ diagnosis: 'frequency' }, { cfg: { freqMHz: 1500 } }], symbolrate: [{ diagnosis: 'symbolRate' }, { cfg: { rsMsps: 6 } }],
  quality: [{ diagnosis: 'quality' }, { cfg: { modcod: 'QPSK 3/4' } }], report: [{ report: { start: '2026-03-14 09:20', frequency: '12100' } }],
};
// Each way past the pass that gives its own Do line, in the order the step's Do tests them.
const BRANCHES = {
  symptom: CHECK_IDS.map((d) => [{ diagnosis: d }]),
  power: [
    [{ diagnosis: 'frequency' }], [{ diagnosis: '' }], // switched before the tick
    [{ diagnosis: 'frequency' }, { cfg: { lnbPower: true } }], [{ diagnosis: '' }, { cfg: { lnbPower: true } }], // ticked under another check, or none
    [{ diagnosis: 'frequency' }, { cfg: { lnbPower: true } }, { diagnosis: 'power' }], // chosen after the tick
  ],
  frequency: [
    [{ diagnosis: 'symbolRate' }], // another check while Frequency fails. LNB power is hidden at step 3 (HIDE), so no power path
    [{ cfg: { freqMHz: 1500 } }], [{ diagnosis: 'symbolRate' }, { cfg: { freqMHz: 1500 } }], [{ cfg: { freqMHz: 1500 } }, { diagnosis: 'frequency' }], // missed:frequency
  ],
  symbolrate: [
    [{ cfg: { lnbPower: false } }], [{ cfg: { freqMHz: 1350 } }], [{ diagnosis: 'frequency' }], // power off, off the band, another check
    [{ cfg: { rsMsps: 6 } }], [{ diagnosis: 'frequency' }, { cfg: { rsMsps: 6 } }], // locked with the list frozen empty, or on another check
    [{ diagnosis: 'symbolRate' }, { cfg: { lnbPower: false } }, { cfg: { rsMsps: 6 } }, { cfg: { lnbPower: true } }], // the power detour
    [{ diagnosis: 'symbolRate' }, { cfg: { freqMHz: 1350 } }, { cfg: { rsMsps: 6 } }, { cfg: { freqMHz: 1500 } }], // the frequency detour
  ],
  quality: [
    [{ cfg: { lnbPower: false } }], [{ cfg: { freqMHz: 1350 } }], [{ cfg: { rsMsps: 4 } }], // power off, off the band, the symbol rate moved
    [{ cfg: { modcod: 'QPSK 3/4' } }], [{ diagnosis: 'frequency' }, { cfg: { modcod: 'QPSK 3/4' } }], // sent with the list empty (so the list froze empty), or under another check
    [{ diagnosis: 'quality' }, { cfg: { lnbPower: false } }, { cfg: { modcod: 'QPSK 3/4' } }, { cfg: { lnbPower: true } }], // the power detour
    [{ diagnosis: 'frequency' }], // another check while Demod and FEC fails
    [{ diagnosis: 'quality' }, { cfg: { modcod: 'QPSK 1/2' } }], [{ diagnosis: 'quality' }, { cfg: { modcod: '8PSK 3/4' } }], // locked but slower, still failing
    [{ cfg: { modcod: '8PSK 3/4' } }], // a failing MODCOD sent with the list empty, not locked
  ],
  report: [[{ report: { start: '2026-03-14 09:20', frequency: '12101' } }]], // a valid but wrong RF
};
const PINNED = {
  symptom: [],
  power: ['8 dB', '−87', '−79 dBm', '6 MHz', '−49.2 dBm', '−75 dBm'],
  frequency: ['12100 MHz', '10600 MHz', '4 Msym/s', '±1.0 MHz', '12100 − 10600 = 1500 MHz', '1350 MHz', '10750 MHz'],
  symbolrate: ['4 Msym/s', '6.0 MHz', '12.0 dB', '6.6 dB', '5.4 dB', '±1.5 MHz', '1500 MHz', '10600 MHz', '12100 MHz'],
  quality: ['−54.2 dBm', '5.0 dB', '−75', 'about 1 dB', '6.0 dB', '6.6 dB', '1 dB', '4.0 dB', '2.0 dB', '11.9', '8.9 Mbit/s', '6 Msym/s', '2 bits', '9.0 Mbit/s', '1%', '5.9 Mbit/s',
    '3/4', '7.9 dB', '1500 MHz', '12.0'],
  report: ['2026-03-14 09:20', '1500', '12100 MHz', '12101', '12100'],
};
test('every number a step states is pinned to the model', () => {
  for (const s of STEPS) {
    let t = [textOf(s, PASS[s.id]), ...(BRANCHES[s.id] ?? []).flatMap((c) => [part(s.do, moved(s, c)), part(s.after, moved(s, c))])].join(' ');
    for (const n of PINNED[s.id]) assert.ok(t.includes(n), `${s.id} says ${n}`);
    t = stripNames(t); // names first, so a pinned 3/4 cannot cut 8PSK 3/4 down to a stray 8
    for (const n of [...PINNED[s.id]].sort((a, b) => b.length - a.length)) t = t.split(n).join('');
    assert.doesNotMatch(t, /\d/, `${s.id}: ${t}`);
  }
});
// Clarity review 1 (Learn): the stand-in owner's picks, by their distinctive wording.
test('the Learn texts carry the clarity-learn-1 picks', () => {
  const what = (id) => part(by(id).what, arrive(by(id))), after = (id) => part(by(id).after, moved(by(id), PASS[id])), doAt = (id) => part(by(id).do, arrive(by(id)));
  assert.ok(what('symbolrate').startsWith('The Modem box still reads Searching, and Symbol rate is the next check.'));
  assert.ok(what('symbolrate').endsWith('read “needs demod lock” until the modem locks. A lock freezes Your diagnosis, to record the cause the fix tested, so choose the cause first.'));
  assert.match(what('symbolrate'), /the Spectrum Analyzer Lab showed/);
  assert.ok(after('symbolrate').startsWith('The Modem box reads Locked, so Spectral sense, check 4, passed too: the LNB LO, 10600 MHz, is below the Carrier RF, 12100 MHz.'));
  assert.ok(after('symbolrate').endsWith('Confirm the rate with the transmit side, and fix the work order.'));
  assert.match(what('frequency'), /The dashed line on the analyzer is the tuned frequency, 1350 MHz\. The modem searches only the shaded band around the dashed line, the search range, ±1\.0 MHz, a quarter of the 4 Msym\/s the modem was told, in this model\./);
  assert.doesNotMatch(doAt('frequency'), /while the Modem box reads Searching/);
  assert.match(what('report'), /^A week later, this carrier fails in clear sky.*a signal that hurts both sites is probably interference on the satellite.*Reports give times in UTC, one clock for every time zone\./);
  assert.match(what('power'), /the LNA on the Station tab of the Spectrum Analyzer Lab took DC up the LNA’s receive cable\..*A real analyzer on this line needs a DC block/);
  assert.match(after('power'), /above the analyzer’s noise, the sign the LNB has power\. A carrier appeared\. Total carrier power, in the What you can measure box, sums the whole 6 MHz carrier, like channel power in the Spectrum Analyzer Lab/);
  assert.ok(after('power').endsWith('The level check passes, and the Modem box reads Searching, the next fault.'));
  assert.match(what('quality'), /Rain absorbed 5\.0 dB of the carrier and wet air lifted the noise floor on the analyzer about 1 dB, so Es\/N0, in the same box, fell from 12\.0 to 6\.0 dB, under 8PSK 2\/3’s 6\.6 dB\. Only the transmit side can change the MODCOD\.$/);
  assert.match(after('quality'), /is 9\.0 Mbit\/s\. The PLHEADER, the BCH check bits and a short header on each frame’s data take about 1%, so the data rate fell to about 8\.9 Mbit\/s, from about 11\.9 Mbit\/s\./);
  for (const id of ['power', 'symbolrate']) assert.doesNotMatch(what(id), /lab 1/);
});
// Clarity review 2 (Learn): the stand-in owner's picks.
test('the Learn texts carry the clarity-learn-2 picks', () => {
  const what = (id) => part(by(id).what, arrive(by(id))), after = (id) => part(by(id).after, moved(by(id), PASS[id])), doAt = (id) => part(by(id).do, arrive(by(id)));
  assert.ok(what('frequency').startsWith('The Modem box reads Searching. Frequency is the next check.'));
  assert.ok(what('frequency').endsWith('At this span the band is a thin strip.'));
  assert.ok(doAt('frequency').endsWith('Type the answer into Receive frequency, in the Modem box, and press Enter.'));
  assert.ok(doAt('symbolrate').endsWith('the symbol rate the −3 dB width shows, and press Enter.'));
  assert.match(after('frequency'), /When the answer and Carrier center disagree, as when a new LNB’s LO sits off the LO on the LNB’s label, tune to Carrier center: the measurement wins\./);
  assert.match(after('power'), /from about −87 to −79 dBm:.*sits above the trace’s peak and the checklist’s −75 dBm minimum\./);
  assert.match(what('report'), /finds a second site failing too\./);
  assert.ok(read('../src/main.js').includes('new Option(`${name} (needs ${v.toFixed(1)} dB)`, name)'));
  assert.ok(!read('../pins.js').includes("'TP 7'"));
});
// Clarity review 3 (Learn): the stand-in owner's picks.
test('the Learn texts carry the clarity-learn-3 picks', () => {
  const what = (id) => part(by(id).what, arrive(by(id))), after = (id) => part(by(id).after, moved(by(id), PASS[id]));
  assert.match(after('frequency'), /The carrier’s center sits inside the shaded band, yet/);
  assert.match(after('frequency'), /The old 1350 MHz was copied from a site whose LNB LO is 10750 MHz\.$/);
  assert.match(what('frequency'), /the search range, ±1\.0 MHz/);
  assert.match(after('symbolrate'), /Ideal threshold, the Link Budget Lab’s Needed, reads 6\.6 dB/);
  assert.match(what('symbolrate'), /A lock freezes Your diagnosis, to record the cause the fix tested/);
  assert.match(what('quality'), /the carrier’s center sits in the shaded band\..*fell from 12\.0 to 6\.0 dB/);
  assert.match(what('report'), /The Report details box holds what the site’s captures and the NOC found\./);
  assert.equal(CHECKS.find(([id]) => id === 'frequency')[2], 'Is the carrier’s center in the shaded band? Is Receive frequency the difference of the RF and the LNB LO?');
});
// Clarity review 4 (Learn): the stand-in owner's picks.
test('the Learn texts carry the clarity-learn-4 picks', () => {
  const what = (id) => part(by(id).what, arrive(by(id))), after = (id) => part(by(id).after, moved(by(id), PASS[id])), doAt = (id) => part(by(id).do, arrive(by(id)));
  assert.match(what('symbolrate'), /A lock freezes Your diagnosis, to record the cause the fix tested/);
  assert.match(after('quality'), /Detected MODCOD reads QPSK 3\/4/); assert.match(after('quality'), /from about 11\.9 Mbit\/s/);
  assert.match(doAt('quality'), /so the link is not Marginal/);
  assert.match(what('report'), /a signal that hurts both sites/);
  assert.match(after('frequency'), /tune to Carrier center: the measurement wins/);
  assert.match(doAt('report'), /a UTC date and time/);
});
test('stripNames removes the names and step references, and leaves every reading', () => {
  assert.equal(stripNames('Step 3 and step 12, Part 1, Ticket 7, lab 1, check 4, Es/N0 on 8PSK 2/3, a Ku-band LNB and the −3 dB width.').replace(/\D/g, ''), '');
  assert.equal(stripNames('check 75 dBm').replace(/\D/g, ''), '75');
  assert.equal(stripNames('Total carrier power reads −49.2 dBm at 1500 MHz.').replace(/\D/g, ''), '4921500');
});
// A wrapper without a row name stays on screen in Learn even when every row inside the wrapper hides (browser check of e282d64: the request box at step 1).
test('every named wrapper in the modem view, other than a column, has a row name', () => {
  const view = html.slice(html.indexOf('id="modemView"'), html.indexOf('id="reportView"')), wrappers = [...view.matchAll(/<div(?![^>]*class="col")[^>]*id="[^"]*"[^>]*>/g)].map((m) => m[0]);
  assert.ok(wrappers.some((w) => w.includes('id="requestBox"')));
  for (const w of wrappers) assert.match(w, /data-row="/, w);
  assert.match(html, /<div class="buttons" data-row="copyReport"><button id="copyReport"/); // at step 6 the row would leave an empty 8 px gap
});

test('steps 2 to 4 quote the model', () => {
  const sig = LEARN_SIGNALS.clear, after = (id) => moved(by(id), PASS[id]);
  assert.deepEqual([UNPOWERED_DROP_DB, SITE_FLOOR_DBM, SITE_FLOOR_DBM - UNPOWERED_DROP_DB, t1(sig.levelDbm), MIN_LEVEL_DBM, after('power').r.failing], [8, -79, -87, '−49.2', -75, 'frequency']);
  assert.equal(CHECKS[0][2], 'Is the LNB powered, and is the input above the modem’s −75 dBm minimum in this model?'); // F10: the minimum step 2 quotes
  const span = (cfg) => { const s = analyzerSpan(sig, cfg); return [t1(s.lo), t1(s.hi)]; };
  assert.deepEqual([t1(captureRangeMHz(LEARN_START.rsMsps)), sig.rfMHz - LEARN_START.freqMHz, lBandMHz(sig.rfMHz, sig.loMHz), sig.freqMHz], ['1.0', 10750, 1500, 1500]);
  assert.deepEqual([span(arrive(by('frequency')).cfg), span(after('frequency').cfg), after('frequency').r.failing], [['1346.0', '1509.6'], ['1490.4', '1509.6'], 'symbolRate']);
  const v = after('symbolrate');
  assert.deepEqual([t1(sig.rsMsps), t1(sig.esN0Db), t1(MODCODS['8PSK 2/3']), t1(v.r.margin), v.r.state, t1(captureRangeMHz(5.94)), t1(captureRangeMHz(6.06))], ['6.0', '12.0', '6.6', '5.4', 'locked', '1.5', '1.5']);
});
const ok = (id, cs) => { const v = moved(by(id), cs); return by(id).done(v, v.seen); };
test('step 2 passes on LNB power on under LNB power and signal level only (Correction 4)', () => {
  assert.equal(ok('power', PASS.power), true);
  for (const d of CHECK_IDS.slice(1)) assert.equal(ok('power', [{ diagnosis: d }, { cfg: { lnbPower: true } }]), false, d);
  assert.equal(ok('power', [{ diagnosis: 'frequency' }, { diagnosis: 'power' }, { cfg: { lnbPower: true } }]), true);
});
test('step 3 passes from 1499.0 to 1501.0 MHz after the choice, and not otherwise', () => {
  for (const [f, want] of [[1499, true], [1500, true], [1501, true], [1498.9, false], [1501.1, false], [900, false], [2200, false]]) assert.equal(ok('frequency', [{ diagnosis: 'frequency' }, { cfg: { freqMHz: f } }]), want, f);
  assert.equal(ok('frequency', [{ cfg: { freqMHz: 1500 } }, { diagnosis: 'frequency' }]), false); // fix first
  assert.equal(ok('frequency', [{ diagnosis: 'frequency' }, { diagnosis: 'symbolRate' }, { cfg: { freqMHz: 1500 } }]), false); // switched
  assert.equal(ok('frequency', [{ diagnosis: 'frequency' }, { cfg: { lnbPower: false } }, { cfg: { freqMHz: 1500 } }, { cfg: { lnbPower: true } }]), false); // the power detour
  assert.equal(ok('frequency', [{ cfg: { freqMHz: 1500 } }, { cfg: { freqMHz: 1350 } }, { diagnosis: 'frequency' }, { cfg: { freqMHz: 1500 } }]), true); // undo, choose, redo
});
test('step 4 passes from 5.94 to 6.06 Msym/s after the choice, and not otherwise', () => {
  for (const [r, want] of [[5.94, true], [6, true], [6.06, true], [5.93, false], [6.07, false], [0.1, false], [60, false]]) assert.equal(ok('symbolrate', [{ diagnosis: 'symbolRate' }, { cfg: { rsMsps: r } }]), want, r);
  assert.equal(ok('symbolrate', [{ cfg: { rsMsps: 6 } }, { diagnosis: 'symbolRate' }]), false); // locked first, so the list froze empty
  assert.equal(moved(by('symbolrate'), [{ cfg: { rsMsps: 6 } }, { diagnosis: 'symbolRate' }]).diagnosis, '');
  assert.equal(ok('symbolrate', [{ diagnosis: 'symbolRate' }, { diagnosis: 'frequency' }, { cfg: { rsMsps: 6 } }]), false); // switched
  assert.equal(ok('symbolrate', [{ diagnosis: 'symbolRate' }, { cfg: { lnbPower: false } }, { cfg: { rsMsps: 6 } }, { cfg: { lnbPower: true } }]), false); // the power detour
});
test('steps 3 and 4 record no event for the step\'s own check when LNB power goes off and on while that check fails', () => {
  for (const [id, check] of [['frequency', 'frequency'], ['symbolrate', 'symbolRate']]) assert.deepEqual([...moved(by(id), [{ diagnosis: check }, { cfg: { lnbPower: false } }, { cfg: { lnbPower: true } }]).seen], ['missed:power'], id);
});
test('steps 2 to 4 give a Do line for each way past the pass', () => {
  for (const id of ['power', 'frequency', 'symbolrate']) {
    const s = by(id), base = part(s.do, arrive(s)), dos = BRANCHES[id].map((c) => part(s.do, moved(s, c)));
    const same = id === 'symbolrate' ? 1 : 0; // step 4's two detours share the one "another check" line
    assert.equal(new Set([base, ...dos]).size, dos.length + 1 - same, id);
    BRANCHES[id].forEach((c) => assert.equal(ok(id, c), false, `${id} ${JSON.stringify(c)}`));
    assert.equal(part(s.do, moved(s, PASS[id])), base, id); // passed, the Do stays as written
  }
  const doOf = (id, k) => part(by(id).do, moved(by(id), BRANCHES[id][k]));
  // Every Do for a fix that tested no cause asks for Restart.
  for (const [id, ks] of [['power', [2, 3, 4]], ['frequency', [1, 2, 3]], ['symbolrate', [3, 4, 5, 6]]]) for (const k of ks) assert.match(doOf(id, k), /Press Restart/, `${id} ${k}`);
  assert.ok(doOf('power', 0).startsWith('Frequency') && doOf('power', 2).includes('Your diagnosis reads Frequency'));
  // True whether Your diagnosis stayed empty or a wrong check was chosen, the retune made, and the list emptied again.
  const noFrequency = 'The carrier’s center now sits inside the shaded band, but Your diagnosis did not read Frequency then. Press Restart, choose Frequency, then retune.';
  assert.equal(doOf('frequency', 1), noFrequency); assert.equal(part(by('frequency').do, moved(by('frequency'), [{ diagnosis: 'symbolRate' }, { cfg: { freqMHz: 1500 } }, { diagnosis: '' }])), noFrequency);
  assert.ok(noFrequency.length <= 152);
  assert.match(doOf('frequency', 2), /Your diagnosis reads Symbol rate/);
  assert.match(doOf('symbolrate', 1), /back to 1500 MHz/);
  assert.match(doOf('symbolrate', 4), /Your diagnosis read Frequency/);
  assert.equal(doOf('symbolrate', 5), doOf('symbolrate', 6));
  // clarity-tickets-1, I1: the Modem box shows a state, so the detour lines name no check the box "reports"
  assert.equal(doOf('symbolrate', 5), 'Symbol rate was set while an earlier check was still failing, so the fix tested no cause. Press Restart, choose Symbol rate in Your diagnosis, then set Symbol rate.');
  assert.equal(part(by('quality').do, moved(by('quality'), BRANCHES.quality[5])), 'The request was sent while an earlier check was still failing, so the request tested no cause. Press Restart, choose Demod and FEC in Your diagnosis, then send the request.');
  // clarity-tickets-1, M8: the problems note quotes each label and gives the formats
  // clarity-learn-5, M4: each format hint shows only while a field the hint covers fails
  const note = (v) => reportProblems(buildReport({ ...LEARN_REPORT, ...v })), good = { start: '2026-03-14 09:20', frequency: '12100' };
  assert.equal(note({}), `Check the format of: “Interference start time (UTC)”. The start time takes a UTC date and time, such as 2026-03-14 09:20. ${buildReport({ frequency: '1500' }).warning}`);
  assert.ok(!note({}).includes('MHz fields') && !note({}).includes('CW'));
  assert.equal(note({ ...good, bandwidth: 'abc' }), 'Check the format of: “Interfering signal bandwidth (MHz)”. MHz fields take a number only, such as 12500.0. For a single tone, Interfering signal bandwidth (MHz) also takes CW.');
  assert.equal(note({ ...good, frequency: 'x' }), 'Check the format of: “Carrier downlink RF (MHz)”. MHz fields take a number only, such as 12500.0.');
  assert.equal(note({ ...good, contact: '' }), 'Still needed: “Your name and 24-hour contact”.');
  assert.equal(note(good), '');
  assert.ok(read('../src/main.js').includes('const problems = reportProblems(r);'));
  // clarity-tickets-4, M7: the heading says what the list holds, and step 6 names the heading
  assert.ok(read('../index.html').includes('<h3 class="tcard-title">What to do, in order</h3>') && !read('../index.html').includes('Who to call'));
  assert.ok(by('report').what.includes('What to do, in order, is the escalation.'));
  assert.equal(part(by('frequency').do, arrive(by('frequency'))).length, 307); // the spec's sample, less the while clause (clarity-learn-1, M5)
  assert.ok(part(by('frequency').what, arrive(by('frequency'))).length <= 393);
  for (const id of ['power', 'frequency', 'symbolrate']) assert.ok(part(by(id).after, moved(by(id), PASS[id])).length <= 493, id); // room for the Restart note
});
// The 1280×800 fit, measured by the controller with each step passed and What you’ll see open, before the checklist and the report form moved under the text card:
// step 1: every named element ends at 629 px or less.
// step 2: modemState 196, lnbPower 221, diagnosis 296, specNote 490, specBox 501, mLevel 577, checklist last item 651 (checkBox 670). No entry.
// step 3, on 85d7ec6: freqMHz 278, diagnosis 352, specBox 501, mCenter 560, checklist last item 708, sRf 785, sLo 802 (17 px over).
//   Step 3 never names LNB power, and the LNB power row (about 24 px) sits above the Site record, so step 3 hides the row. The setup keeps LNB power on.
// step 4: rsMsps 334, diagnosis 409, specBox 501, mWidth 577, mEs 611, mModcod 628, mNeed 645, checklist last item 764 (checkBox 783). No entry, but tight.
// step 5, on a451d46: modemState 196, diagnosis 409, specBox 501, requestModcod 550, sendRequest 592 (requestBox 599), mLevel 594, mEs 611, mModcod 628, mNeed 645.
//   checkBox 966 and siteBox 1143 are unnamed. No entry, and siteBox stays (F8 hides siteBox only if needed).
// step 6, on a451d46, with only the modem view hidden: f-start 222, f-frequency 505, reportText 567, reportMissing 589, the #reportFields div 1184, useNow 1226 (MISS),
//   reportNote 1265, the last item of What to do 1771 (MISS).
//   Step 6 hides the 15 field rows the texts never name, at about 57 px each. The texts name f-start and f-frequency, and the What you’ll see names
//   f-captureSettings ("the capture span and RBW"), so those three stay. Measured by the controller with the 15 rows hidden: the #reportFields div 335, useNow 377,
//   reportText 567, reportMissing 589, the last item of What to do 922, still a MISS.
//   Nothing else in the left column is unnamed except reportNote, which stays (F13). FIT cannot help, because the Learn panel is a separate grid column.
//   Ruling: step 6 scrolls at 1280×800, about 140 px, as the design's last resort.
// No FIT entry: no step's text was cut to fit.
// Step 6 hides the whole modem view, so the report view shows alone.
const HIDE = { frequency: ['lnbPower'], report: [...MODEM_ROWS, ...['end', 'satellite', 'carrier', 'location', 'polarization', 'bandwidth', 'type', 'level', 'pattern', 'sites', 'beacon', 'checks', 'impact', 'capture', 'contact'].map((id) => `f-${id}`)] };
test('steps 2 to 4 show the rows and carry the tags from the plan table', () => {
  const TABLE = [
    ['power', ['lnbPower', 'specNote', 'mLevel'], ['lnb-power'], ['lnb', 'lna', 'dc-block', 'gain', 'noise-floor', 'channel-power', 'power-db'], HIDE.power],
    ['frequency', ['freqMHz', 'siteBox', 'sRf', 'sLo', 'siteNote'], ['search-range'], ['l-band', 'lo', 'sum-difference', 'frequency-conversion', 'symbol-rate', 'center-frequency'], HIDE.frequency],
    ['symbolrate', ['rsMsps', 'mWidth', 'mEs', 'mModcod', 'mNeed'], [], ['symbol-rate', '3db-bandwidth', 'roll-off', 'es-n0', 'modcod', 'link-margin', 'plheader', 'spectral-inversion'], HIDE.symbolrate],
  ];
  assert.deepEqual(STEPS.slice(1, 4).map((s) => s.id), TABLE.map((r) => r[0]));
  for (const [id, show, introduces, uses, hide] of TABLE) assert.deepEqual([by(id).show, by(id).introduces, by(id).uses, by(id).hide], [show, introduces, uses, hide], id);
});
test('the Restart note shows on a moved outside control and on a Do undone, never on a live part', () => {
  const note = /Press Restart and do the step again to see them\.$/, after = (id, cs) => part(by(id).after, moved(by(id), cs));
  for (const id of ['power', 'frequency', 'symbolrate']) assert.doesNotMatch(after(id, PASS[id]), note, id);
  assert.match(after('frequency', [...PASS.frequency, { cfg: { rsMsps: 5 } }]), note); // a control outside the step's own list
  assert.match(after('power', [...PASS.power, { cfg: { lnbPower: false } }]), note); // the Do undone
  assert.match(after('symbolrate', [...PASS.symbolrate, { cfg: { freqMHz: 1501 } }]), note);
  for (const id of ['power', 'frequency', 'symbolrate']) for (const c of [PASS[id], ...BRANCHES[id]]) assert.doesNotMatch(part(by(id).do, moved(by(id), c)), /do the step again to see them/, id);
});
const PAST = { report: ['siteBox', 'sRf', 'siteNote'] }; // step 6's Do quotes the Carrier RF the Site record box gave at step 3 (Correction 8)
// (?<!\w), not \b, so a name that starts with a sign, as −3 dB width does, matches after a space.
// The words for each row a step hides, in any case: wider than ROW_NAMES, so a step does not talk about a hidden row in other words either.
const HIDDEN_WORDS = { ...NAMES_OF, modemState: 'No signal|Searching|Demod locked|FEC failing|Locked|state at the top', rsMsps: 'Symbol rate, in the Modem box', requestBox: 'Request to the transmit side', requestNote: 'Request to the transmit side',
  siteBox: 'Site record', siteNote: 'Site record', modemNote: 'simplified modem|fictional sites', specBox: 'analyzer|noise floor', specNote: 'DC block|Teaching view', legendSignal: 'Received signal', legendSearch: 'Where the modem is searching',
  measureBox: 'What you can measure', mWidth: '−3 dB width', sLo: 'LNB LO', checkBox: 'Work the checks in this order|checklist|next check' };
const names = (t, r) => new RegExp(`(?<!\\w)(?:${HIDDEN_WORDS[r]})(?![\\w/])`, 'i').test(t);
test('steps with a hide list hide only rows their texts never name', () => {
  assert.ok(names('The Modem box reads Searching.', 'modemState')); assert.ok(!names('Symbol rate comes later.', 'rsMsps')); assert.ok(names('the dashed line', 'tunedLine'));
  assert.ok(names('The −3 dB width reads 6.0 MHz.', 'mWidth')); assert.ok(!names('BLOCKED', 'modemState')); assert.ok(names('LNB power is off. Tick LNB power on again.', 'lnbPower'));
  assert.deepEqual(Object.keys(HIDE).sort(), STEPS.filter((s) => s.hide).map((s) => s.id).sort());
  for (const [id, hide] of Object.entries(HIDE)) {
    const s = by(id), i = STEPS.indexOf(s);
    const all = [textOf(s, PASS[id]), ...(BRANCHES[id] ?? []).flatMap((c) => [part(s.do, moved(s, c)), part(s.after, moved(s, c))])].join(' ');
    for (const r of hide.filter((x) => !NEVER_IN_LEARN.includes(x))) { // a never-row is hidden anyway
      assert.ok(r in HIDDEN_WORDS, r); assert.ok(!names(all, r) || PAST[id]?.includes(r), `${id} names ${r}`);
      // Step 6 shows every field row and hides the unnamed ones, as the plan table says, so the step's own show list counts.
      assert.ok(ALWAYS.includes(r) || STEPS.slice(0, i + 1).some((x) => x.show.includes(r)), `${id} hides ${r}, which no step up to this one shows`);
    }
  }
  // The field rows step 6 keeps are exactly the ones the step's texts name.
  const s = by('report'), all = textOf(s, PASS.report), kept = REPORT_FIELDS.map(([id]) => `f-${id}`).filter((r) => shownRows(STEPS, STEPS.indexOf(s)).has(r));
  assert.deepEqual(kept, ['f-start', 'f-frequency', 'f-captureSettings']); for (const r of kept) assert.ok(names(all, r), r);
  assert.ok(names('Interference start time (UTC)', 'f-start') && !names('Interference start time', 'f-start'));
});

test('step 5 passes on QPSK 3/4 after the choice only', () => {
  for (const m of Object.keys(MODCODS)) assert.equal(ok('quality', [{ diagnosis: 'quality' }, { cfg: { modcod: m } }]), m === 'QPSK 3/4', m);
  assert.equal(ok('quality', [{ diagnosis: 'quality' }, { cfg: { modcod: 'QPSK 1/2' } }, { cfg: { modcod: 'QPSK 3/4' } }]), true);
  assert.equal(ok('quality', [{ cfg: { modcod: 'QPSK 3/4' } }, { diagnosis: 'quality' }]), false); // sent first: the list froze empty
  assert.equal(ok('quality', [{ diagnosis: 'quality' }, { diagnosis: 'symbolRate' }, { cfg: { modcod: 'QPSK 3/4' } }]), false);
  assert.equal(ok('quality', [{ diagnosis: 'quality' }, { cfg: { lnbPower: false } }, { cfg: { modcod: 'QPSK 3/4' } }, { cfg: { lnbPower: true } }]), false); // the power detour
});
test('step 5 quotes the rain readings for every MODCOD the model gives', () => {
  assert.deepEqual(Object.keys(MODCODS).map((m) => [modemState({ ...fullSetup(by('quality').setup).cfg, modcod: m }, LEARN_SIGNALS.rain).state, t1(6 - Number(MODCODS[m].toFixed(1)))]),
    [['locked', '5.0'], ['locked', '2.0'], ['fecFail', '−0.6'], ['fecFail', '−1.9'], ['fecFail', '−4.2'], ['fecFail', '−6.7']]);
  const c = LEARN_SIGNALS.clear, r = LEARN_SIGNALS.rain, v = arrive(by('quality')), after = moved(by('quality'), PASS.quality);
  assert.deepEqual([v.r.state, v.cfg.modcod, t1(r.levelDbm), t1(c.levelDbm - r.levelDbm), analyzerLevels(r).floorDbm, analyzerLevels(c).floorDbm, t1(r.esN0Db)], ['fecFail', '8PSK 2/3', '−54.2', '5.0', -78, -79, '6.0']);
  assert.deepEqual([t1(MODCODS['8PSK 2/3']), t1(MODCODS['QPSK 3/4']), t1(MODCODS['8PSK 3/4']), after.r.state, t1(after.r.margin), bestModcod(r.esN0Db, r.rsMsps)], ['6.6', '4.0', '7.9', 'locked', '2.0', 'QPSK 3/4']);
  assert.deepEqual(['8PSK 2/3', 'QPSK 3/4', 'QPSK 1/2'].map((m) => t1(framedThroughputMbps(m, 6))), ['11.9', '8.9', '5.9']);
  assert.equal(t1(throughputMbps('QPSK 3/4', 6)), '9.0'); assert.equal(6 * 2 * 3 / 4, 9);
  // The margin, the bits per symbol and the code rate come from the model, not typed into steps.js.
  const [mod, rate] = bestModcod(r.esN0Db, r.rsMsps).split(' '), q = by('quality'), src = read('../src/steps.js');
  assert.ok(part(q.after, after).includes(`${r.rsMsps} Msym/s × ${BITS[mod]} bits × ${rate} is`)); assert.equal(MARGINAL_DB, 1);
  assert.ok(part(q.do, arrive(q)).includes(`at least ${MARGINAL_DB} dB of margin`));
  assert.doesNotMatch(src, /\d bits ×|\d dB of margin/);
  assert.equal(src.split('in Ask for MODCOD, in Request to the transmit side, in the Modem box').length, 2); // ponytail-7 Nice 1: the Do tail is one const
  for (const m of Object.keys(MODCODS)) assert.equal(Math.round(100 * (1 - framedThroughputMbps(m, 6) / throughputMbps(m, 6))), 1, m); // 0.84 to 1.25%
});
test('step 5 gives a Do line for each way past the pass', () => {
  const s = by('quality'), base = part(s.do, arrive(s)), dos = BRANCHES.quality.map((c) => part(s.do, moved(s, c)));
  assert.equal(new Set([base, ...dos]).size, dos.length + 1);
  BRANCHES.quality.forEach((c) => assert.equal(ok('quality', c), false, JSON.stringify(c)));
  assert.equal(part(s.do, moved(s, PASS.quality)), base); // passed, the Do stays as written
  const doOf = (k) => dos[k];
  for (const k of [3, 4, 5]) assert.match(doOf(k), /Press Restart/, `${k}`);
  assert.match(doOf(0), /Tick LNB power on again/); assert.match(doOf(1), /back to 1500 MHz/); assert.match(doOf(2), /back to 6 Msym\/s/);
  assert.match(doOf(3), /still empty when the modem locked/); assert.match(doOf(4), /Your diagnosis read Frequency/);
  assert.match(doOf(7), /^QPSK 1\/2 locks, but QPSK 1\/2 is not the fastest MODCOD that keeps 1 dB/); assert.match(doOf(8), /^8PSK 3\/4 needs 7\.9 dB, above the Es\/N0 of 6\.0 dB/);
  assert.match(doOf(8), /Ask for MODCOD, in Request to the transmit side, in the Modem box, .*press Send request\.$/); // the box-naming rule
  assert.match(doOf(9), /^Choose Demod and FEC in Your diagnosis, in the Modem box\./); assert.match(doOf(9), /Ask for MODCOD, in Request to the transmit side, in the Modem box, .*press Send request\.$/);
  assert.match(base, /^Part 1: choose Demod and FEC in Your diagnosis/);
  assert.equal(part(s.after, moved(s, PASS.quality)).length, 453); // the spec's sample, so 561 with the Restart note
});
test('step 6 passes on a valid UTC time and 12100 MHz only', () => {
  const at = (report) => ok('report', [{ report }]);
  assert.equal(at({ start: '2026-03-14 09:20', frequency: '12100' }), true); assert.equal(at({ start: '2026-03-14 09:20 UTC', frequency: '12100.04' }), true);
  for (const bad of [{}, { start: 'this morning', frequency: '12100' }, { start: '2026-03-14 09:20' }, { start: '2026-03-14 09:20', frequency: '12101' }]) assert.equal(at(bad), false, JSON.stringify(bad));
  for (const [id, , required] of REPORT_FIELDS) if (required) assert.equal(at({ start: '2026-03-14 09:20', frequency: '12100', [id]: '' }), false, id);
  const a = buildReport({ ...LEARN_REPORT, ...PASS.report[0].report }); assert.deepEqual([a.missing, a.invalid, a.warning], [[], [], '']);
  assert.equal(LEARN_SIGNALS.clear.rfMHz, 12100);
});
test('step 6 What you’ll see reads the note live', () => {
  const s = by('report'), after = (report) => part(s.after, moved(s, [{ report }])), FILLED = ALL_FILLED;
  assert.equal(FILLED, 'All required fields are filled in.');
  assert.match(read('../src/main.js'), /problems \|\| ALL_FILLED/); // the note main.js writes comes from the one source
  assert.ok(after(PASS.report[0].report).endsWith(`The note under the Report box now reads “${FILLED}”`));
  for (const [id, label, required] of REPORT_FIELDS) if (required) {
    const t = after({ ...PASS.report[0].report, [id]: '' }); // emptied after the pass
    assert.ok(t.endsWith(`fix ${label}, in the Report details box.`), t); assert.ok(!t.includes(FILLED), t);
  }
  assert.match(after({ start: '2026-03-14 09:20', frequency: '1500' }), /fix Carrier downlink RF \(MHz\), in the Report details box\.$/); // F7: the L-band warning alone
  for (const frequency of ['12101', '12100.06', '12345678901234567890']) { // QA 2, M2: a valid but wrong RF names the RF too
    const t = after({ ...PASS.report[0].report, frequency }); assert.ok(t.endsWith('The note under the Report box shows no problem, but Carrier downlink RF (MHz), in the Report details box, no longer reads the Carrier RF, 12100 MHz.'), t); assert.ok(!t.includes(FILLED), t);
  }
  assert.ok(after({ ...PASS.report[0].report, frequency: '12100.05' }).endsWith(`now reads “${FILLED}”`));
  assert.match(after({ frequency: '12100' }), /fix Interference start time \(UTC\), in the Report details box\.$/); // this morning is invalid
  for (const r of REPORTS) assert.doesNotMatch(after(r), /do the step again/, JSON.stringify(r));
  assert.match(textOf(s, PASS.report), /Unauthorized transmission to a satellite is illegal\./);
});
test('step 6 What\'s happening and Do fit the plan\'s caps', () => {
  const s = by('report'), v = arrive(s);
  assert.equal(part(s.do, v), 'Part 1: in the Report details box, replace “this morning” in Interference start time (UTC) with a UTC date and time, such as 2026-03-14 09:20. Part 2: replace 1500 in Carrier downlink RF (MHz) with the number 12100, the Carrier RF in MHz.');
  assert.equal(part(s.do, v).length, 238); assert.ok(part(s.what, v).length <= 462, `${part(s.what, v).length}`);
  // ponytail-13, Should 1: each part reads its own field, in all four combinations, plus the both-done line
  const doOf = (report) => part(s.do, moved(s, [{ report }])), start = '2026-03-14 09:20';
  const ONE = 'Part 1 is done: Interference start time (UTC), in the Report details box, reads a UTC date and time.', TWO = 'Part 2 is done: Carrier downlink RF (MHz) reads the Carrier RF, 12100 MHz.';
  assert.equal(doOf({ start, frequency: '12100' }), `${ONE} ${TWO}`);
  assert.equal(doOf({ start }), `${ONE} Part 2: replace 1500 in Carrier downlink RF (MHz) with the number 12100, the Carrier RF in MHz.`);
  assert.equal(doOf({ frequency: '12100' }), `Part 1: in the Report details box, replace “this morning” in Interference start time (UTC) with a UTC date and time, such as 2026-03-14 09:20. ${TWO}`);
  assert.equal(doOf({ start: '2026-03-14 9:20', frequency: '' }), 'Part 1: in the Report details box, type a UTC date and time, such as 2026-03-14 09:20, into Interference start time (UTC). Part 2: type the number 12100, the Carrier RF in MHz, into Carrier downlink RF (MHz).');
  for (const frequency of ['1.21e4', '+12100', '0x2F44']) { // the format check rejects these, so Part 2 is not done and the pass check stays false
    const t = doOf({ start, frequency }); assert.ok(!t.includes('Part 2 is done') && !t.includes('Parts 1 and 2'), `${frequency}: ${t}`);
    assert.equal(ok('report', [{ report: { start, frequency } }]), false, frequency);
  }
  assert.equal(doOf({ start, frequency: '12100', captureSettings: '' }), 'Parts 1 and 2 are done, but the note under the Report box still lists a problem: fix Capture span and RBW, in the Report details box.');
});
// QA 1, M2: when the note shows no problem but the RF is wrong, the Do names the field and the typed value, trimmed and capped.
test('step 6 names a valid but wrong Carrier downlink RF when the note shows no problem', () => {
  const s = by('report'), doOf = (report) => part(s.do, moved(s, [{ report }])), base = part(s.do, arrive(s)), start = '2026-03-14 09:20';
  assert.equal(doOf({ start, frequency: ' 12101 ' }), 'The note under the Report box shows no problem, but Carrier downlink RF (MHz), in the Report details box, reads 12101. The Carrier RF from the Site record is 12100 MHz. Replace 12101 with 12100.');
  const noted = /^The note under the Report box shows no problem/; // the note still shows a problem, or the RF is right
  for (const frequency of ['12100', '12100.04', '1500', 'banana', '']) assert.doesNotMatch(doOf({ start, frequency }), noted, frequency);
  assert.doesNotMatch(doOf({ start: 'this morning', frequency: '12101' }), noted);
  const long = doOf({ start, frequency: '1'.repeat(700) });
  assert.ok(long.includes(`reads ${'1'.repeat(20)}…. The Carrier RF`) && long.length <= 600 && part(s.what, arrive(s)).length + long.length <= 700, long);
});
test('step 6 shows no modem-view row, and steps 1 to 5 no report-view row', () => {
  assert.ok(REPORT_ROWS.includes('reportFields') && REPORT_ROWS.includes('f-start') && !REPORT_ROWS.some((r) => MODEM_ROWS.includes(r)));
  STEPS.forEach((s, i) => {
    const shown = [...shownRows(STEPS, i)];
    if (s.id === 'report') assert.deepEqual(shown.filter((r) => MODEM_ROWS.includes(r)), []);
    else assert.deepEqual(shown.filter((r) => REPORT_ROWS.includes(r)), [], s.id);
  });
});
test('there are 6 steps in the spec order, and the last opens the Tickets tab', () => {
  assert.deepEqual(STEPS.map((s) => s.id), ['symptom', 'power', 'frequency', 'symbolrate', 'quality', 'report']);
  assert.equal(STEPS.at(-1).tab, 'tickets'); assert.ok(STEPS.every((s) => !s.see)); assert.match(textOf(by('report'), PASS.report), /Unauthorized transmission to a satellite is illegal\./);
  assert.ok(STEPS.slice(0, -1).every((s) => !s.tab));
});
test('steps 5 and 6 show the rows and carry the tags from the plan table', () => {
  const TABLE = [
    ['quality', ['requestBox', 'requestNote', 'requestModcod', 'sendRequest'], [], ['rain-fade', 'es-n0', 'modcod', 'fec', 'plheader', 'link-margin', 'throughput', 'lock-state', 'noise-floor', 'bch'], HIDE.quality],
    ['report', ['reportFields', ...REPORT_FIELDS.map(([id]) => `f-${id}`), 'reportNote', 'reportText', 'reportMissing', 'escalation'], ['noc', 'escalation'],
      ['interference-path', 'geolocation', 'polarization', 'c-i', 'rbw', 'span', 'beacon', 'transponder', 'l-band'], HIDE.report],
  ];
  for (const [id, show, introduces, uses, hide] of TABLE) assert.deepEqual([by(id).show, by(id).introduces, by(id).uses, by(id).hide], [show, introduces, uses, hide], id);
});
test('the cross-step references point at the steps they name', () => {
  const REFS = Object.fromEntries(STEPS.map((s) => [s.id, [...new Set([...textOf(s, PASS[s.id]).matchAll(/\b[Ss]tep (\d)/g)].map((m) => +m[1]))]]));
  assert.deepEqual(REFS, { symptom: [3], power: [1], frequency: [], symbolrate: [], quality: [], report: [] });
  assert.match(by('frequency').what, /shaded band/); // step 1 → step 3's band
  assert.equal(by('symptom').done(learnView(fullSetup(by('power').setup)), new Set()), true); // step 2 → the cause step 1 chose
});
test('the Restart note shows at step 5 on a moved outside control, never at step 6', () => {
  const after = (id, cs) => part(by(id).after, moved(by(id), cs)), note = /Press Restart and do the step again to see them\.$/;
  assert.doesNotMatch(after('quality', PASS.quality), note);
  assert.match(after('quality', [...PASS.quality, { cfg: { freqMHz: 1501 } }]), note);
  assert.match(after('quality', [...PASS.quality, { cfg: { modcod: 'QPSK 1/2' } }]), note); // the Do undone
  assert.equal(after('quality', [...PASS.quality, { cfg: { freqMHz: 1501 } }]).length, 561);
  for (const c of [PASS.quality, ...BRANCHES.quality]) assert.doesNotMatch(part(by('quality').do, moved(by('quality'), c)), /do the step again to see them/);
});
