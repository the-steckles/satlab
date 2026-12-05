import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MODCODS } from '../../lib/modcods.js';
import { CONTROLS } from '../src/controls.js';
import { budget, DEFAULTS } from '../src/model.js';
import { ROW_KEYS } from '../src/readouts.js';
import { fullSetup, learnView, near, NEVER_IN_LEARN, part, shownRows, STEPS, VIRTUAL } from '../src/steps.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const by = (id) => STEPS.find((s) => s.id === id);
// The step as the learner first sees it, and after the learner made a change, against that arrival.
const arrive = (step) => learnView(fullSetup(step.setup));
const moved = (step, change) => learnView({ ...fullSetup(step.setup), ...change }, arrive(step));
// Applies each change in turn, as the page renders after each, and collects what the step's events report.
function seenAlong(step, changes) {
  const seen = new Set(), start = arrive(step);
  let p = fullSetup(step.setup);
  for (const change of changes) { p = { ...p, ...change }; for (const e of step.events?.(learnView(p, start)) ?? []) seen.add(e); }
  return seen;
}
// What's happening and Do at arrival, What happened once the learner made the change.
const textOf = (step, change) => [part(step, 'what', arrive(step)), part(step, 'do', arrive(step)), part(step, 'after', moved(step, change))].join(' ');

const SETUPS = [{}]; // grows with each task, from the table in Task 4

test('every setup is the base plus the step\'s own changes', () => {
  for (const s of STEPS) assert.deepEqual(fullSetup(s.setup), { ...DEFAULTS, otherCarriers: 0, ...s.setup }, s.id);
  assert.deepEqual(STEPS.map((s) => s.setup), SETUPS);
});
test('no step passes on arrival', () => { for (const s of STEPS) assert.equal(s.done(arrive(s), new Set(s.events?.(arrive(s)) ?? [])), false, s.id); });
test('shownRows adds each step to the ones before and drops the step\'s own hide list', () => {
  const steps = [{ show: ['a', 'b'] }, { show: ['c'], hide: ['a'] }, { show: ['d'] }];
  assert.deepEqual([...shownRows(steps, 1)], ['b', 'c']); assert.deepEqual([...shownRows(steps, 2)], ['a', 'b', 'c', 'd']);
});
test('every row a step shows exists, and no step shows a never-row', () => {
  const exists = (r) => VIRTUAL.test(r) || CONTROLS.some((c) => c[0] === r) || r === 'modcod' || (r.startsWith('row:') && ROW_KEYS.includes(r.slice(4))) || html.includes(`data-row="${r}"`);
  assert.ok(!exists('row:nope') && !exists('nope'));
  for (const s of STEPS) for (const r of [...s.show, ...(s.hide ?? [])]) { assert.ok(exists(r), `${s.id}: ${r}`); assert.ok(!NEVER_IN_LEARN.includes(r), `${s.id} shows ${r}`); }
});
test('every shown row sits in a shown section', () => {
  const box = (r) => (/^(stage|ladder):|^legend:(carrier|noise|ringed)$/.test(r) ? 'ladderBox' : /^legend:bo-|^backoffNote$/.test(r) ? 'backoffBox' : null);
  STEPS.forEach((s, i) => { const shown = shownRows(STEPS, i); for (const r of shown) if (box(r)) assert.ok(shown.has(box(r)), `${s.id}: ${r} needs ${box(r)}`); });
});
test('step 1 passes at 10 W, not one slider step either side', () => {
  assert.equal(by('arrive').done(moved(by('arrive'), { txPowerW: 10 }), new Set()), true);
  for (const w of [9, 11]) assert.equal(by('arrive').done(moved(by('arrive'), { txPowerW: w }), new Set()), false, w);
});
test('near holds within half a slider step', () => {
  assert.ok(near({ txDishM: 7.64 }, 'txDishM', 7.6)); assert.ok(!near({ txDishM: 7.7 }, 'txDishM', 7.6));
});
test('learnView reads the budget once and the rest only when asked', () => {
  const v = learnView(fullSetup({}));
  assert.equal(v.b.txPowerDbw, budget(fullSetup({})).txPowerDbw); assert.equal(v.state, 'Link closes'); assert.equal(v.start, null);
  assert.ok(v.best in MODCODS); assert.ok(v.curve.rows.length > 0);
  assert.ok(Number.isFinite(v.rain)); assert.ok(Number.isFinite(v.point.oneDbDeg));
  assert.equal(seenAlong(by('arrive'), [{ txPowerW: 10 }]).size, 0);
});

// The change each step's Do asks for, and every number string the step states. Model values are checked below.
const PASS = { arrive: { txPowerW: 10 } };
const PINNED = { arrive: ['20 W', '13.0 dBW', '10 W', '10.0 dBW', '3 dB', '0 dBW', '1 W', '30 dBm'] };
const NAMES = ['Es/N0', 'Eb/N0', 'C/N0', 'C/IM0', 'C/D0', 'N0', 'DVB-S2', 'SatLab-1', '3 dB bandwidth', ...Object.keys(MODCODS)].sort((a, b) => b.length - a.length);
test('every number a step states is pinned to the model', () => {
  const dbw = (w) => budget(fullSetup({ txPowerW: w })).txPowerDbw.toFixed(1);
  assert.deepEqual([dbw(20), dbw(10)], ['13.0', '10.0']);
  for (const s of STEPS) {
    let t = textOf(s, PASS[s.id]);
    for (const n of PINNED[s.id]) assert.ok(t.includes(n), `${s.id} says ${n}`);
    // Longest first, so '0 dBW' cannot eat the middle of '10.0 dBW' and leave a stray digit.
    for (const n of [...PINNED[s.id]].sort((a, b) => b.length - a.length)) t = t.split(n).join('');
    t = t.replace(/\b(step|steps|Part|lab) \d+/gi, '');
    for (const n of NAMES) t = t.split(n).join('');
    assert.doesNotMatch(t, /\d/, s.id);
  }
});
