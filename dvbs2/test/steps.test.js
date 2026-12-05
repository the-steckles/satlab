import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { part } from '../../lib/learn.js';
import { DEFAULTS, NORMAL_MER_DB, settle } from '../src/model.js';
import { lessonParams, lessonRx, LESSONS } from '../src/lessons.js';
import { BLOCKS } from '../src/readouts.js';
import { run, stripNames } from '../pins.js';
import { ALWAYS, cnLine, fixed, fullSetup, LEARN_BASE, learnView, mergeState, NEVER_IN_LEARN, O, shownRows, STEPS } from '../src/steps.js';

const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const html = read('../index.html');
const by = (id) => STEPS.find((s) => s.id === id);
// The step as the learner first sees it.
const arrive = (s) => learnView(fullSetup(s.setup));
// Each change in turn, as the page renders after each: { p, block } merges, { frames: seconds } runs 80 ms frames. Events are collected after each change and every frame.
function play(s, changes) {
  const seen = new Set(), start = arrive(s), note = (L) => { for (const e of s.events?.(learnView(L, start, seen)) ?? []) seen.add(e); };
  let L = fullSetup(s.setup);
  for (const x of changes) {
    if ('frames' in x) for (let k = Math.round(x.frames / 0.08); k > 0; k--) { L = run(L, 0.08); note(L); }
    else { L = mergeState(L, x); note(L); }
  }
  return { L, seen };
}
const moved = (s, changes) => { const { L, seen } = play(s, changes); return learnView(L, arrive(s), seen); };
// What's happening and Do at arrival, What happened after the changes.
const textOf = (s, changes) => [part(s.what, arrive(s)), part(s.do, arrive(s)), part(s.after, moved(s, changes))].join(' ');

const SETUPS = [{ block: 'source' }];

test('every setup is the base plus the step\'s own changes, settled, unpaused, at t = 0', () => {
  for (const s of STEPS) { const L = fullSetup(s.setup); assert.deepEqual([L.paused, L.t, L.history, L.merBase], [false, 0, [], 16], s.id); assert.deepEqual(L.rx, settle(L.p), s.id); }
  assert.deepEqual(STEPS.map((s) => s.setup), SETUPS); // grows with each task
  assert.deepEqual(fullSetup().p, { ...DEFAULTS, overlayOn: false }); assert.equal(DEFAULTS.overlayOn, true); // setups copy, never write through
  assert.deepEqual([fullSetup().block, fullSetup({ block: 'source' }).block, NORMAL_MER_DB], ['demod', 'source', 16]);
  const L = fullSetup(O(-10, { cnDb: 12 }));
  assert.deepEqual([L.p.overlayOn, L.p.ratioDb, L.p.cnDb, LEARN_BASE.cnDb, LEARN_BASE.overlayOn], [true, -10, 12, 16, false]);
  const M = mergeState(L, { p: { ratioDb: 5 }, block: 'framing' });
  assert.deepEqual([M.p.ratioDb, M.p.cnDb, M.block, M.rx, L.p.ratioDb], [5, 12, 'framing', L.rx, -10]); // the receiver moves only through frames
});
test('no step passes on arrival', () => { for (const s of STEPS) { const v = arrive(s); assert.equal(s.done(v, new Set(s.events?.(v) ?? [])), false, s.id); } });
test('a view copies the Learn state', () => {
  const L = fullSetup(O(-10)), v = learnView(L); L.p.ratioDb = 5; L.rx.state = 'lost';
  assert.equal(v.p.ratioDb, -10); assert.equal(v.rx.state, 'locked');
  assert.deepEqual([v.video.mode, v.m.serviceId, v.l.need.toFixed(1), v.block, v.paused, v.t, v.merBase], ['carrier', 'SATLAB-1 / CH 1', '6.6', 'demod', false, 0, 16]);
});
test('shownRows adds each step to the ones before, keeps the always rows, and drops the step\'s own hide list', () => {
  const steps = [{ show: ['a', 'b'] }, { show: ['c'], hide: ['a'] }, { show: ['d'] }];
  assert.deepEqual([...shownRows(steps, 1)].sort(), ['b', 'c', ...ALWAYS].sort()); assert.deepEqual([...shownRows(steps, 2)].sort(), ['a', 'b', 'c', 'd', ...ALWAYS].sort());
  assert.deepEqual(ALWAYS, ['sourcesBox', 'safetyNote']); assert.deepEqual(NEVER_IN_LEARN, ['lessonBox', 'overlayOn', 'ramp', 'rampDown', 'restart']);
});
// The named section that holds each row, read from index.html by hand (ruling F4: controlBox is unnamed). Monitoring and truth rows sit in unnamed sections.
const BOX = { rxState: 'decoded', rxSource: 'decoded', mer: 'decoded', blockNote: 'chainBox', chainTx: 'chainBox', chainRx: 'chainBox', 'key:*': 'chainBox' };
test('every row a step shows exists, sits in a section the step shows, and no step shows a never-row', () => {
  STEPS.forEach((s, i) => {
    const shown = shownRows(STEPS, i), rowBox = (r) => BOX[r] ?? BOX[`${r.split(':')[0]}:*`];
    for (const r of [...s.show, ...(s.hide ?? [])]) { assert.ok(html.includes(`data-row="${r}"`), `${s.id}: ${r}`); assert.ok(!NEVER_IN_LEARN.includes(r), `${s.id} shows ${r}`); }
    for (const r of shown) if (rowBox(r)) assert.ok(shown.has(rowBox(r)), `${s.id}: ${r} needs ${rowBox(r)}`);
  });
});
test('step 1 passes on PL framing and on nothing else', () => {
  for (const id of BLOCKS.map((b) => b[0])) assert.equal(by('channel').done(moved(by('channel'), [{ block: id }]), new Set()), id === 'framing', id);
});
test('fixed notes a moved control, a Do undone, and a moved Link C/N', () => {
  const start = learnView(fullSetup(O(-10))), at = (f, p) => f.after(learnView(fullSetup(O(-10, p)), start));
  const f = fixed(['ratioDb'], 'Done.', (v) => v.p.ratioDb === 0), note = 'Done. These readings are from the step’s setup with the Do done. Restart step and do the step again to see them.';
  assert.equal(at(f, { ratioDb: 0 }), 'Done.');
  assert.equal(at(f, { ratioDb: 1 }), note); // the Do left the pass
  assert.equal(at(f, { ratioDb: 0, authOn: true }), note); // a control outside the step's own moved
  const g = fixed(['ratioDb', 'cnDb'], 'Done.', (v) => v.p.ratioDb === 0, { cn: true });
  assert.equal(at(g, { ratioDb: 0 }), 'Done.');
  const off = learnView(fullSetup(O(0, { cnDb: 15.5 })), start);
  assert.equal(g.after(off), cnLine(off));
  for (const cnDb of [6, 15.5, 24]) {
    const t = cnLine(learnView(fullSetup({ p: { cnDb } })));
    assert.ok(t.length <= 160 && t.includes('Link C/N, in the Simulation box,') && t.includes('16 dB'), t);
  }
  assert.match(cnLine(off), /15\.5 dB/);
});

// The change each step's Do asks for, and every number string the step states. Model values are checked below.
const PASS = { channel: [{ block: 'framing' }] };
// Steps whose What happened has more branches than PASS reaches: each change list adds that branch's What happened.
const BRANCHES = {};
const PINNED = { channel: ['20%'] };
test('every number a step states is pinned to the model', () => {
  for (const s of STEPS) {
    let t = [textOf(s, PASS[s.id]), ...(BRANCHES[s.id] ?? []).map((c) => part(s.after, moved(s, c)))].join(' ');
    for (const n of PINNED[s.id]) assert.ok(t.includes(n), `${s.id} says ${n}`);
    for (const n of [...PINNED[s.id]].sort((a, b) => b.length - a.length)) t = t.split(n).join('');
    assert.doesNotMatch(stripNames(t), /\d/, `${s.id}: ${t}`);
  }
});
test('step 1 quotes the model', () => {
  const rolloff = Number(read('../src/model.js').match(/const ROLLOFF = ([\d.]+);/)[1]); // not exported
  assert.equal(`${rolloff * 100}%`, '20%');
});
test('lessonParams and lessonRx are what applyLesson reaches with no learner input', () => {
  assert.deepEqual(lessonParams(0), { ...DEFAULTS, overlayOn: false, ratioDb: -25, authOn: false });
  assert.deepEqual(lessonParams(7), { ...DEFAULTS, overlayOn: true, ratioDb: 10, authOn: false });
  assert.deepEqual(lessonParams(8), { ...DEFAULTS, overlayOn: true, ratioDb: -2.5, authOn: false, modcod: '8PSK 2/3', cnDb: 16 });
  assert.deepEqual(lessonParams(10).authOn, true);
  assert.deepEqual(lessonRx(8), settle(lessonParams(8), LESSONS[8].peakDb));
  assert.equal(lessonRx(8).source, 'overlay'); assert.equal(lessonRx(7).source, 'overlay');
});
