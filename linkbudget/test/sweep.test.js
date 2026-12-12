// The one shared sweep over the states the page can reach: the Calculator's texts, every Learn part and every experiment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MODCODS } from '../../lib/modcods.js';
import { learnerTextFaults } from '../../lib/learner-text.js';
import { CONTROLS } from '../src/controls.js';
import { backoffCurve, budget, DEFAULTS } from '../src/model.js';
import { backoffNote } from '../src/plots.js';
import { LESSONS } from '../src/lessons.js';
import { budgetRows, resultValues } from '../src/readouts.js';
import { part } from '../../lib/learn.js';
import { fullSetup, learnView, shownRows, STEPS } from '../src/steps.js';

// Values the steps and experiments name, beyond each control's ends and default.
const NAMED = { txPowerW: [10, 25, 31, 40, 68, 73, 74, 120], txDishM: [7.6], txElDeg: [10], txPointDeg: [0.1], upRainDb: [4], sfdDbWm2: [-91], rxDishM: [0.6, 0.7, 1.5, 1.7, 1.8, 2.4], rxTempK: [55, 220], rsMsps: [2.5, 3, 10, 15, 21.5, 24], satGtDb: [-3], downRainDb: [6, 6.5, 7, 7.5, 8], rxPointDeg: [0.38, 0.4], otherCarriers: [0, 1, 2, 3, 4, 5] };

function values(id) {
  if (id === 'modcod') return Object.keys(MODCODS);
  const [, , min, max] = CONTROLS.find((c) => c[0] === id);
  return [...new Set([min, max, DEFAULTS[id], ...(NAMED[id] ?? [])])];
}

// base, each id at each of its values, and, when pairs, every pair of two different ids at their values.
function grid(base, ids, pairs = true) {
  const out = [base];
  ids.forEach((a, i) => {
    for (const va of values(a)) {
      out.push({ ...base, [a]: va });
      if (pairs) for (const b of ids.slice(i + 1)) for (const vb of values(b)) out.push({ ...base, [a]: va, [b]: vb });
    }
  });
  return out;
}

// Every part an experiment shows in one state, and the two together that the card holds to 700.
const textsOf = (l, p) => { const b = budget(p); return ['what', 'do', 'after'].map((k) => l[k]?.({ b }) ?? ''); };
function cleanParts(l, p, at) {
  const parts = textsOf(l, p);
  parts.forEach((t, i) => clean(t, `${at} part ${i + 1}`));
  assert.ok(parts[0].length + parts[1].length <= 700, `${at}: What's happening plus Do`);
}
function clean(t, at) {
  assert.equal(typeof t, 'string', at);
  assert.deepEqual(learnerTextFaults(t), [], `${at}: ${t}`);
  assert.ok(t.length <= 600, `${at}: ${t.length} characters`);
  assert.doesNotMatch(t, /NaN|undefined|Infinity|–/, at);}

test('the page texts read clean in every state the Calculator reaches', () => {
  for (const p of grid(DEFAULTS, [...CONTROLS.map((c) => c[0]), 'modcod'], false)) {
    const b = budget(p), at = JSON.stringify(p);
    assert.doesNotMatch(backoffNote(b, backoffCurve(p)), /NaN|undefined|Infinity/, at);
    for (const v of Object.values(resultValues(b))) assert.doesNotMatch(v, /NaN|undefined|Infinity/, at);
    for (const r of budgetRows(b)) assert.doesNotMatch(r.value, /NaN|undefined|Infinity/, at);
  }
});

test('the sweep helpers cover what they promise', () => {
  assert.deepEqual(values('rxTempK'), [50, 300, 110, 55, 220]);
  assert.deepEqual(values('modcod'), Object.keys(MODCODS));
  const ids = ['rxTempK', 'satGtDb'], one = grid(DEFAULTS, ids, false), two = grid(DEFAULTS, ids);
  assert.equal(one.length, 1 + values('rxTempK').length + values('satGtDb').length);
  assert.equal(two.length, one.length + values('rxTempK').length * values('satGtDb').length);
  assert.ok(two.some((p) => p.rxTempK === 55 && p.satGtDb === -3));
  clean('A clean sentence.', 'sample');
  assert.throws(() => clean('A semicolon; here.', 'sample'));
  assert.throws(() => clean('Margin –', 'sample'));});

test('every Learn part reads clean in every state its shown controls reach', () => {
  STEPS.forEach((s, i) => {
    const ids = [...shownRows(STEPS, i)].filter((r) => r === 'modcod' || CONTROLS.some((c) => c[0] === r));
    const start = learnView(fullSetup(s.setup));
    for (const p of grid(fullSetup(s.setup), ids)) for (const key of ['what', 'do', 'after']) {
      const t = part(s[key], learnView(p, start)), at = `${s.id}.${key} ${JSON.stringify(p)}`;
      clean(t, at);
      assert.doesNotMatch(t, /\b0\.00°/, at); // a Learn angle of zero is the peak or no tolerance, said in words
    }
  });
});

test('every experiment reads clean with each control at each of its values', () => {
  LESSONS.forEach((l, k) => { for (const p of grid({ ...DEFAULTS, ...l.set }, [...CONTROLS.map((c) => c[0]), 'modcod'], false)) cleanParts(l, p, `experiment ${k + 1} ${JSON.stringify(p)}`); });
});

// Any two controls at once, each at its ends or default (every MODCOD), on each experiment's own setup.
test('every experiment reads clean with any two controls at their ends or default', () => {
  const ends = (id) => { if (id === 'modcod') return Object.keys(MODCODS); const [, , min, max] = CONTROLS.find((c) => c[0] === id); return [...new Set([min, max, DEFAULTS[id]])]; };
  const ids = [...CONTROLS.map((c) => c[0]), 'modcod'];
  LESSONS.forEach((l, k) => {
    const base = { ...DEFAULTS, ...l.set };
    ids.forEach((a, i) => { for (const c of ids.slice(i + 1)) for (const va of ends(a)) for (const vc of ends(c)) cleanParts(l, { ...base, [a]: va, [c]: vc }, `experiment ${k + 1} ${a}=${va} ${c}=${vc}`); });
  });
});

// Seeded, so a failure repeats: from 1 control to all of them, on slider steps, and a random MODCOD half the time.
function randomStates(base, count, seed = 1) {
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32), names = Object.keys(MODCODS), out = [];
  for (let i = 0; i < count; i++) {
    const p = { ...base }, pool = [...CONTROLS];
    for (let m = 1 + Math.floor(rnd() * pool.length); m > 0; m--) { const [id, , min, max, step] = pool.splice(Math.floor(rnd() * pool.length), 1)[0]; p[id] = +(min + Math.round((rnd() * (max - min)) / step) * step).toFixed(2); }
    if (rnd() < 0.5) p.modcod = names[Math.floor(rnd() * names.length)];
    out.push(p);
  }
  return out;
}

test('every experiment reads clean in random states with any number of controls moved', () => {
  const ps = randomStates(DEFAULTS, 40), moved = (p) => CONTROLS.filter(([id]) => p[id] !== DEFAULTS[id]).length;
  assert.ok(ps.every((p) => moved(p) > 0), 'each state moves a control');
  assert.ok(ps.some((p) => moved(p) === 3) && ps.some((p) => moved(p) > 10), 'three controls at once, and most of them'); // the two-control sweep missed a 601 on three
  assert.deepEqual(randomStates(DEFAULTS, 40), ps, 'the same seed gives the same states');
  LESSONS.forEach((l, k) => { for (const p of randomStates({ ...DEFAULTS, ...l.set }, 1500, k + 1)) cleanParts(l, p, `experiment ${k + 1} ${JSON.stringify(p)}`); });
});

// The longest experiment 7 states a hill-climb over every control found, with many controls moved, which the grids above do not reach.
const LONGEST = [
  { txPowerW: 60, txDishM: 11.4, txLossDb: 2.4, upRainDb: 11.5, satGtDb: -3.5, otherCarriers: 2, rxDishM: 5, rxTempK: 230, downRainDb: 13, rsMsps: 21.5, modcod: 'QPSK 1/2' },
  { txPowerW: 161, txDishM: 10.4, txLossDb: 2.6, txPointDeg: 0.36, txElDeg: 73, upRainDb: 15, satGtDb: -5, sfdDbWm2: -87, satEirpDbw: 55, otherCarriers: 5, rxDishM: 6.6, rxTempK: 260, rxPointDeg: 0.2, rxElDeg: 82, downRainDb: 11.5, rsMsps: 6, modcod: 'QPSK 3/4' },
  { txPowerW: 373, txDishM: 7.8, txPointDeg: 0.23, txElDeg: 15, upRainDb: 14.5, satGtDb: -4.5, sfdDbWm2: -89.5, satEirpDbw: 58, otherCarriers: 5, rxDishM: 1.5, rxTempK: 235, rxPointDeg: 0.87, rxElDeg: 27, downRainDb: 4, rsMsps: 30, modcod: 'QPSK 3/4' },
];
test('every experiment reads clean in the longest states a search found', () => {
  LESSONS.forEach((l, k) => { for (const p of LONGEST) cleanParts(l, { ...DEFAULTS, ...l.set, ...p }, `experiment ${k + 1} ${JSON.stringify(p)}`); });
  assert.ok(textsOf(LESSONS[6], { ...DEFAULTS, ...LESSONS[6].set, ...LONGEST[2] }).every((t) => t.length <= 595), 'experiment 7 keeps headroom under 600');
});

// The longest experiment 2 and 4 states a search over the controls each text reads found.
test('experiments 2 and 4 keep headroom in their longest states', () => {
  const len = (k, p) => Math.max(...textsOf(LESSONS[k], { ...DEFAULTS, ...LESSONS[k].set, ...p }).map((t) => t.length));
  assert.ok(len(1, { txPowerW: 100, txDishM: 10, txLossDb: 0.2, txPointDeg: 0 }) <= 595, 'experiment 2 keeps headroom under 600');
  assert.ok(len(3, { rxDishM: 0.6, rxTempK: 110, downRainDb: 0, upRainDb: 0, satGtDb: -5, rxPointDeg: 0, rxElDeg: 5 }) <= 595, 'experiment 4 keeps headroom under 600');
});
