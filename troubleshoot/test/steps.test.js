import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { part } from '../../lib/learn.js';
import { learnerTextFaults } from '../../lib/learner-text.js';
import { advance, ANALYZER_BOTTOM_DBM, ANALYZER_TOP_DBM, analyzerLevels, buildReport, CHECK_IDS, CHECK_NAMES, LEARN_REPORT, LEARN_SIGNALS, LEARN_START, modemState, REPORT_FIELDS, UNPOWERED_DROP_DB } from '../src/model.js';
import { ALWAYS, eventsOf, fixed, fullSetup, IDS, learnView, MODEM_ROWS, NEVER_IN_LEARN, shownRows, STEPS, valueOf } from '../src/steps.js';
import { stripNames, t1 } from '../pins.js';

const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const html = read('../index.html');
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
// What's happening and Do at arrival, What happened after the changes.
const textOf = (s, changes) => [part(s.what, arrive(s)), part(s.do, arrive(s)), part(s.after, moved(s, changes))].join(' ');

const SETUPS = [{}];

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
  assert.deepEqual(ALWAYS, ['modemNote']); assert.deepEqual(NEVER_IN_LEARN, ['lessonBox', 'restart', 'hint', 'inverted', 'fillExample', 'clearReport', 'copyReport', 'copyNote']);
});
test('MODEM_ROWS is every row in the modem view, and nothing in the report view', () => {
  const at = (from, to) => [...new Set([...html.slice(html.indexOf(from), html.indexOf(to)).matchAll(/data-row="([^"]+)"/g)].map((m) => m[1]))].sort();
  assert.deepEqual([...MODEM_ROWS].sort(), at('id="modemView"', 'id="reportView"'));
  for (const r of ALWAYS) assert.ok(MODEM_ROWS.includes(r), r);
});
// The named section that holds each row, read from index.html by hand.
const BOX = {
  modemState: 'modemBox', lnbPower: 'modemBox', freqMHz: 'modemBox', rsMsps: 'modemBox', diagnosis: 'modemBox', requestBox: 'modemBox', requestNote: 'requestBox', requestModcod: 'requestBox', sendRequest: 'requestBox',
  sRf: 'siteBox', sLo: 'siteBox', siteNote: 'siteBox', legendSignal: 'specBox', legendSearch: 'specBox', specNote: 'specBox',
  useNow: 'reportFields', reportNote: 'reportFields', reportMissing: 'reportText',
};
const rowBox = (r) => BOX[r] ?? (/^m[A-Z]/.test(r) ? 'measureBox' : r.startsWith('f-') ? 'reportFields' : undefined);
const onPage = (r) => (r.startsWith('f-') ? REPORT_FIELDS.some(([id]) => `f-${id}` === r) : html.includes(`data-row="${r}"`)); // the field rows are built by main.js
test('every row a step shows exists, sits in a section the step shows, and no step shows a never-row', () => {
  assert.deepEqual([rowBox('mCenter'), rowBox('f-start'), rowBox('modemNote')], ['measureBox', 'reportFields', undefined]);
  STEPS.forEach((s, i) => {
    const shown = shownRows(STEPS, i);
    for (const r of [...s.show, ...(s.hide ?? [])]) { assert.ok(onPage(r), `${s.id}: ${r}`); assert.ok(!NEVER_IN_LEARN.includes(r), `${s.id} shows ${r}`); }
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
  assert.equal(part(s.what, arrive(s)).length, 595);
});
test('fixed notes a moved control and a Do undone', () => {
  const start = learnView(fullSetup()), at = (f, setup) => f.after(learnView(fullSetup(setup), start, new Set()));
  const f = fixed(['diagnosis'], 'Done.', (v) => v.diagnosis === 'power'), note = 'Done. These readings are from the step’s setup with the Do done. Restart step and do the step again to see them.';
  assert.equal(at(f, { diagnosis: 'power' }), 'Done.');
  assert.equal(at(f, { diagnosis: 'frequency' }), note); // the Do left the pass
  assert.equal(at(f, { diagnosis: 'power', cfg: { freqMHz: 1500 } }), note); // a control outside the step's own moved
  assert.equal(fixed(['diagnosis'], (v) => `Reads ${v.diagnosis}.`, () => true).after(learnView(fullSetup({ diagnosis: 'power' }), start)), 'Reads power.');
});

// The changes that pass each step, and the branches whose texts the numbers test also reads.
const PASS = { symptom: [{ diagnosis: 'power' }] };
const BRANCHES = { symptom: CHECK_IDS.map((d) => [{ diagnosis: d }]) };
const PINNED = { symptom: [] };
test('every number a step states is pinned to the model', () => {
  for (const s of STEPS) {
    let t = [textOf(s, PASS[s.id]), ...(BRANCHES[s.id] ?? []).flatMap((c) => [part(s.do, moved(s, c)), part(s.after, moved(s, c))])].join(' ');
    for (const n of PINNED[s.id]) assert.ok(t.includes(n), `${s.id} says ${n}`);
    for (const n of [...PINNED[s.id]].sort((a, b) => b.length - a.length)) t = t.split(n).join('');
    assert.doesNotMatch(stripNames(t), /\d/, `${s.id}: ${t}`);
  }
});
test('stripNames removes the names and step references, and leaves every reading', () => {
  assert.equal(stripNames('Step 3 and step 12, Part 1, Ticket 7, lab 1, Es/N0 on 8PSK 2/3, a Ku-band LNB and the −3 dB width.').replace(/\D/g, ''), '');
  assert.equal(stripNames('Total carrier power reads −49.2 dBm at 1500 MHz.').replace(/\D/g, ''), '4921500');
});
// A wrapper without a row name stays on screen in Learn even when every row inside the wrapper hides (browser check of e282d64: the request box at step 1).
test('every named wrapper in the modem view, other than a column, has a row name', () => {
  const view = html.slice(html.indexOf('id="modemView"'), html.indexOf('id="reportView"')), wrappers = [...view.matchAll(/<div(?![^>]*class="col")[^>]*id="[^"]*"[^>]*>/g)].map((m) => m[0]);
  assert.ok(wrappers.some((w) => w.includes('id="requestBox"')));
  for (const w of wrappers) assert.match(w, /data-row="/, w);
});
