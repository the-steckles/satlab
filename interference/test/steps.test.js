import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { part } from '../../lib/learn.js';
import { DEFAULTS, evaluate, MODCODS, TP_HALF_MHZ } from '../src/model.js';
import { ALWAYS, fixed, fullSetup, learnView, mergeState, NEVER_IN_LEARN, shownRows, STEPS } from '../src/steps.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const by = (id) => STEPS.find((s) => s.id === id);
// The step as the learner first sees it, and after the learner made a change, against that arrival.
const arrive = (s) => learnView(fullSetup(s.setup));
const moved = (s, change, seen = new Set()) => learnView(mergeState(fullSetup(s.setup), change), arrive(s), seen);
// Applies each change in turn, as the page renders after each, and collects what the step's events report.
function seenAlong(s, changes) {
  const seen = new Set(), start = arrive(s);
  let L = fullSetup(s.setup);
  for (const change of changes) { L = mergeState(L, change); for (const e of s.events?.(learnView(L, start, seen)) ?? []) seen.add(e); }
  return seen;
}
// What's happening and Do at arrival, What happened once the learner made the change.
const textOf = (s, change) => [part(s.what, arrive(s)), part(s.do, arrive(s)), part(s.after, moved(s, change, seenAlong(s, [change])))].join(' ');

const SETUPS = [{}];

test('every setup is the base plus the step\'s own changes, at Yours, unpaused, at t = 0', () => {
  for (const s of STEPS) { const L = fullSetup(s.setup); assert.equal(L.pol, 'co', s.id); assert.equal(L.paused, false, s.id); assert.equal(L.t, 0, s.id); assert.ok(s.setup, s.id); }
  assert.deepEqual(STEPS.map((s) => s.setup), SETUPS);
  assert.deepEqual(fullSetup().p, DEFAULTS); assert.equal(fullSetup().p.interferer.on, false); assert.equal(fullSetup().view, 'A');
  const L = fullSetup({ p: { iboDb: 3, interferer: { icDb: 5 } }, view: 'B' });
  assert.deepEqual([L.p.iboDb, L.p.interferer.icDb, L.p.interferer.kind, L.view], [3, 5, 'cw', 'B']);
  assert.equal(DEFAULTS.interferer.icDb, -10); // setups copy, never write through
});
test('no step passes on arrival', () => { for (const s of STEPS) { const v = arrive(s); assert.equal(s.done(v, new Set(s.events?.(v) ?? [])), false, s.id); } });
test('a view copies the Learn state', () => {
  const L = fullSetup(STEPS[0].setup), v = learnView(L); L.p.interferer.icDb = 5; L.p.modcod = 'QPSK 1/2'; L.view = 'B';
  assert.equal(v.p.interferer.icDb, DEFAULTS.interferer.icDb); assert.equal(v.p.modcod, DEFAULTS.modcod); assert.equal(v.view, 'A');
  assert.equal(v.A, v.r.sites.A); assert.equal(v.liveA, 'Locked'); assert.equal(v.lock, 1); assert.equal(v.usable, 1);
});
test('shownRows adds each step to the ones before, keeps the always rows, and drops the step\'s own hide list', () => {
  const steps = [{ show: ['a', 'b'] }, { show: ['c'], hide: ['a'] }, { show: ['d'] }];
  assert.deepEqual([...shownRows(steps, 1)].sort(), ['b', 'c', ...ALWAYS].sort()); assert.deepEqual([...shownRows(steps, 2)].sort(), ['a', 'b', 'c', 'd', ...ALWAYS].sort());
});
test('every row a step shows exists, and no step shows a never-row', () => {
  for (const s of STEPS) for (const r of [...s.show, ...(s.hide ?? [])]) {
    assert.ok(html.includes(`data-row="${r}"`) || /^(site|view):/.test(r), `${s.id}: ${r}`); assert.ok(!NEVER_IN_LEARN.includes(r), `${s.id} shows ${r}`);
  }
});
// The section that holds each row, read from index.html by hand.
const BOX = {
  carrierMHz: 'carrierBox', modcod: 'carrierBox', rateNote: 'carrierBox', iboDb: 'carrierBox', trimDb: 'txBox', alc: 'txBox',
  iKind: 'interfererBox', iPath: 'interfererBox', icDb: 'interfererBox', offsetMHz: 'interfererBox', cwNote: 'interfererBox', narrowMHz: 'interfererBox', wideMHz: 'interfererBox',
  rainDb: 'conditionsBox', mispointDb: 'conditionsBox', 'site:*': 'siteBox', tpNote: 'siteBox', 'view:*': 'specBox', pol: 'specBox', pause: 'specBox', waterfall: 'specBox', iqNote: 'iqBox',
};
test('every shown row sits in a shown section, and no shown control section is empty', () => {
  STEPS.forEach((s, i) => {
    const shown = shownRows(STEPS, i), rowBox = (r) => BOX[r] ?? BOX[r.split(':')[0] + ':*'];
    for (const r of shown) if (rowBox(r)) assert.ok(shown.has(rowBox(r)), `${s.id}: ${r} needs ${rowBox(r)}`);
    for (const box of ['carrierBox', 'txBox', 'interfererBox', 'conditionsBox']) if (shown.has(box)) assert.ok([...shown].some((r) => rowBox(r) === box), `${s.id}: ${box} is empty`);
  });
});
test('step 1 passes on Site B receiver and on nothing else', () => {
  for (const [view, ok] of [['B', true], ['A', false], ['input', false], ['output', false]]) assert.equal(by('sites').done(moved(by('sites'), { view }), new Set()), ok, view);
});
test('fixed notes a moved control, a Do undone, and a Type the step did not choose', () => {
  const f = fixed(['icDb'], 'Done.', (v) => v.p.interferer.icDb === 0, { kinds: ['cw'], back: 'cw', why: 'to see the tone' });
  const start = learnView(fullSetup({ p: { interferer: { on: true } } }));
  const at = (p) => f.after(learnView(fullSetup({ p: { ...p, interferer: { on: true, ...p.interferer } } }), start));
  const note = 'Done. These readings are from the step’s setup with the Do done. Restart step and do the step again to see them.';
  assert.equal(at({ interferer: { icDb: 0 } }), 'Done.');
  assert.equal(at({ interferer: { icDb: 1 } }), note); // the Do left the pass
  assert.equal(at({ rainDb: 3, interferer: { icDb: 0 } }), note); // a control outside the step's own moved
  assert.equal(at({ interferer: { icDb: 0, kind: 'swept' } }), 'Type now reads Swept. Set Type back to CW (single tone) to see the tone.');
});

// The change each step's Do asks for, and every number string the step states. Model values are checked below.
const PASS = { sites: { view: 'B' } };
const PINNED = { sites: ['36 MHz', '−8 MHz', '+8 MHz', '100 kHz', '150 K', '16.7 dB', '22.0 dB', '20.0 dB', '22.8 dB', '10.2 dB', '6.5 dB'] };
const NAMES = ['C/(N+I)', 'N+I', 'Es/N0', 'C/IM', 'C/N', 'C/I', 'SatLab-1', 'DVB-S2', ...Object.keys(MODCODS)].sort((a, b) => b.length - a.length);
const t1 = (x) => x.toFixed(1).replace('-', '−');
test('every number a step states is pinned to the model', () => {
  for (const s of STEPS) {
    let t = textOf(s, PASS[s.id]);
    for (const n of PINNED[s.id]) assert.ok(t.includes(n), `${s.id} says ${n}`);
    // Longest first, so a short pin cannot eat the middle of a longer one.
    for (const n of [...PINNED[s.id]].sort((a, b) => b.length - a.length)) t = t.split(n).join('');
    t = t.replace(/\b(step|steps|Part) \d+|\blab 1\b/g, '');
    for (const n of NAMES) t = t.split(n).join('');
    assert.doesNotMatch(t, /\d/, `${s.id}: ${t}`);
  }
  const r = evaluate({}), { A, B } = r.sites;
  assert.deepEqual([t1(A.esn0), t1(A.cnUp), t1(A.cnDown), t1(A.cim), t1(r.need), t1(A.margin), t1(B.margin)], ['16.7', '22.0', '20.0', '22.8', '10.2', '6.5', '6.5']);
  assert.deepEqual([2 * TP_HALF_MHZ, DEFAULTS.carrierMHz, DEFAULTS.neighborMHz, A.state, B.state], [36, -8, 8, 'Locked', 'Locked']);
});
