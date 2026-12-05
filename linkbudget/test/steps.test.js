import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MODCODS } from '../../lib/modcods.js';
import { CONTROLS } from '../src/controls.js';
import { budget, DEFAULTS } from '../src/model.js';
import { ROW_KEYS } from '../src/readouts.js';
import { fullSetup, GT_COLD, learnView, near, NEVER_IN_LEARN, part, shownRows, STEPS, VIRTUAL } from '../src/steps.js';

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

const SETUPS = [{}, {}, {}, {}, {}, {}, {}, {}, {}]; // grows with each task, from the table in Task 4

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
const PASS = {
  arrive: { txPowerW: 10 }, eirp: { txDishM: 7.6 }, path: { txElDeg: 10 }, transponder: { txPowerW: 40 }, downlink: { rxDishM: 0.6 },
  noise: { rxTempK: 220 }, gt: { rxTempK: 110, rxDishM: 1.7 }, cn0: { rsMsps: 10 }, uplinknoise: { satGtDb: -3 },
};
const PINNED = {
  arrive: ['20 W', '13.0 dBW', '10 W', '10.0 dBW', '3 dB', '0 dBW', '1 W', '30 dBm'],
  eirp: ['3.8 m', '7.6 m', '53.0 dBi', '58.7 dBi', '5.7 dB', '6 dB', '65.0 dBW', '1.0 dB'],
  path: ['35°', '10°', '38,181 km', '40,586 km', '2,400 km', '207.2 dB', '207.7 dB', '0.2 dB', '0.7 dB'],
  transponder: ['−88.0 dBW/m²', '50.0 dBW', '40 W', '9.8 dB', '6.8 dB', '3.0 dB', '4.6 dB', '2.4 dB', '45.4 dBW', '47.6 dBW', '2.2 dB'],
  downlink: ['1.2 m', '0.6 m', '42.2 dBi', '206.0 dB', '−118.7 dBW', '−124.7 dBW', '6.0 dB', '−125 dBW', '−95 dBm', '14.25 GHz', '12.5 GHz', '1.2 dB'],
  noise: ['110 K', '220 K', '5 MHz', '−141.2 dBW', '−138.2 dBW', '3.0 dB', '22.5 dB'],
  gt: ['55 K', '110 K', '1.2 m', '21.8 dB/K', '24.8 dB/K', '1.7 m', '24.7 dB/K'],
  cn0: ['5.0 Msym/s', '10.0 Msym/s', '89.5 dB-Hz', '3.0 dB'],
  uplinknoise: ['3.0 dB/K', '−3.0 dB/K', '89.3 dB-Hz', '83.3 dB-Hz', '6.0 dB'],
};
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

// The model values behind each step's pins, at arrival (a) and at the PASS change (b), as the screen shows them.
const t = (v) => v.toFixed(1).replace('-', '−');
const diff = (x, y) => t(+x.toFixed(1) - +y.toFixed(1)); // a difference of two one-decimal readings
const km = (v) => Math.round(v).toLocaleString('en-US');
// A slider setting as the slider's readout shows it (main.js syncs the readouts this way).
const out = (id, v) => { const [, , , , , unit, d] = CONTROLS.find((c) => c[0] === id); return `${v.toFixed(d).replace('-', '−')}${unit ? ` ${unit}` : ''}`; };
const ab = (id) => [budget(fullSetup(by(id).setup)), budget({ ...fullSetup(by(id).setup), ...PASS[id] })];
test('steps 2 to 9 state what the model gives', () => {
  let [a, b] = ab('eirp');
  assert.deepEqual([a.p.txDishM, t(a.txGainDbi), t(b.txGainDbi), diff(b.txGainDbi, a.txGainDbi), t(a.eirpUpDbw), out('txLossDb', a.p.txLossDb), Math.round(20 * Math.log10(2))], [3.8, '53.0', '58.7', '5.7', '65.0', '1.0 dB', 6]);
  assert.equal(diff(b.eirpUpDbw, a.eirpUpDbw), diff(b.txGainDbi, a.txGainDbi)); // "Uplink EIRP rose by the same amount"
  [a, b] = ab('path');
  assert.deepEqual([a.p.txElDeg, km(a.upRangeKm), km(b.upRangeKm), km(Math.round((b.upRangeKm - a.upRangeKm) / 100) * 100), t(a.upPathDb), t(b.upPathDb), t(a.upAtmDb), t(b.upAtmDb)],
    [35, '38,181', '40,586', '2,400', '207.2', '207.7', '0.2', '0.7']);
  [a, b] = ab('transponder');
  assert.deepEqual([out('sfdDbWm2', a.p.sfdDbWm2), out('satEirpDbw', a.p.satEirpDbw), t(a.iboDb), t(b.iboDb), diff(a.iboDb, b.iboDb), t(a.oboDb), t(b.oboDb), diff(a.oboDb, b.oboDb), t(a.eirpDownDbw), t(b.eirpDownDbw), diff(b.eirpDownDbw, a.eirpDownDbw)],
    ['−88.0 dBW/m²', '50.0 dBW', '9.8', '6.8', '3.0', '4.6', '2.4', '2.2', '45.4', '47.6', '2.2']);
  [a, b] = ab('downlink');
  assert.deepEqual([a.p.rxDishM, t(a.rxGainDbi), t(a.downPathDb), t(a.rxCarrierDbw), t(b.rxCarrierDbw), diff(a.rxCarrierDbw, b.rxCarrierDbw), Math.round(b.rxCarrierDbw), Math.round(b.rxCarrierDbw + 30), a.p.upMHz, a.p.downMHz, diff(a.upPathDb, a.downPathDb), a.p.txElDeg === a.p.rxElDeg],
    [1.2, '42.2', '206.0', '−118.7', '−124.7', '6.0', -125, -95, 14250, 12500, '1.2', true]);
  [a, b] = ab('noise');
  assert.deepEqual([a.p.rxTempK, a.p.rsMsps, t(a.noiseInRsDbw), t(b.noiseInRsDbw), diff(b.noiseInRsDbw, a.noiseInRsDbw), diff(a.rxCarrierDbw, a.noiseInRsDbw)], [110, 5, '−141.2', '−138.2', '3.0', '22.5']);
  // "the downlink C/N shrank by the same 3.0 dB"
  assert.equal(t(+diff(a.rxCarrierDbw, a.noiseInRsDbw) - +diff(b.rxCarrierDbw, b.noiseInRsDbw)), '3.0');
  [a, b] = ab('gt');
  const cold = budget(fullSetup({ rxTempK: 55 }));
  assert.deepEqual([a.p.rxDishM, t(a.gtDbK), t(cold.gtDbK), cold.gtDbK, t(b.gtDbK)], [1.2, '21.8', '24.8', GT_COLD, '24.7']);
  [a, b] = ab('cn0');
  assert.deepEqual([out('rsMsps', a.p.rsMsps), out('rsMsps', b.p.rsMsps), t(a.cn0DownDbHz), t(b.cn0DownDbHz), diff(b.noiseInRsDbw, a.noiseInRsDbw)], ['5.0 Msym/s', '10.0 Msym/s', '89.5', '89.5', '3.0']);
  [a, b] = ab('uplinknoise');
  assert.deepEqual([out('satGtDb', a.p.satGtDb), out('satGtDb', b.p.satGtDb), t(a.cn0UpDbHz), t(b.cn0UpDbHz), diff(a.cn0UpDbHz, b.cn0UpDbHz)], ['3.0 dB/K', '−3.0 dB/K', '89.3', '83.3', '6.0']);
  assert.equal(t(a.noiseInRsDbw), t(b.noiseInRsDbw)); // "the pink dashed line did not move"
});

// Each single-value step passes at the PASS value and not one slider step short of it or past it (0.6 m is the slider's end).
const MISSES = { eirp: [7.5, 7.7], path: [11, 9], transponder: [39, 41], downlink: [0.7], noise: [215, 225], cn0: [9.5, 10.5], uplinknoise: [-2.5, -3.5] };
test('steps 2 to 9, except 7, pass at the value the text names, and not one slider step short or past', () => {
  for (const [id, misses] of Object.entries(MISSES)) {
    const s = by(id), [key] = Object.keys(PASS[id]);
    assert.equal(s.done(moved(s, PASS[id]), new Set()), true, id);
    for (const m of misses) assert.equal(s.done(moved(s, { [key]: m }), new Set()), false, `${id} ${m}`);
  }
});
test('step 7 passes in either order, and not one dish step either side', () => {
  const s = by('gt'), go = (...changes) => s.done(moved(s, changes.at(-1)), seenAlong(s, changes));
  assert.equal(go({ rxTempK: 55 }, { rxTempK: 110, rxDishM: 1.7 }), true);
  assert.equal(go({ rxTempK: 55 }, { rxTempK: 110 }, { rxDishM: 1.7 }), true);
  // Part 1 compares the setup's 1.2 m dish, so 55 K at a bigger dish does not count.
  assert.equal(go({ rxDishM: 1.7 }, { rxTempK: 55 }), false);
  assert.equal(go({ rxDishM: 1.7 }, { rxTempK: 55 }, { rxTempK: 110 }), false);
  for (const d of [1.6, 1.8]) assert.equal(go({ rxTempK: 55 }, { rxTempK: 110, rxDishM: d }), false, d);
  assert.equal(go({ rxTempK: 110, rxDishM: 1.7 }), false); // Part 1 not done
  assert.equal(go({ rxTempK: 55 }, { rxTempK: 60 }), false); // Part 2 not done
});
const PLAN = {
  eirp: [['txLossDb', 'txDishM', 'stage:Uplink EIRP', 'row:txPower', 'row:txLoss', 'row:txGain', 'row:eirpUp'], ['eirp'], ['antenna-gain', 'cable-loss']],
  path: [['txElDeg', 'stage:At satellite', 'row:upPath', 'row:upAtm'], ['free-space-path-loss', 'atmospheric-loss'], ['geostationary-orbit', 'look-angles']],
  transponder: [['stage:Downlink EIRP', 'row:ibo', 'row:obo', 'row:eirpDown'], ['sfd'], ['transponder', 'twta', 'backoff', 'saturation', 'compression', 'dbw', 'eirp']],
  downlink: [['rxDishM', 'stage:At dish', 'stage:After antenna', 'row:downPath', 'row:downAtm'], [], ['eirp', 'free-space-path-loss', 'antenna-gain']],
  noise: [['rxTempK', 'ladder:noise', 'legend:noise'], ['thermal-noise'], ['tsys', 'cn', '3db-bandwidth', 'symbol-rate', 'noise']],
  gt: [['row:rxGt'], ['g-t'], ['antenna-gain', 'tsys']],
  cn0: [['rsMsps', 'row:cn0Down'], ['cn0'], ['noise-marker', 'thermal-noise']],
  uplinknoise: [['satGtDb', 'row:satGt', 'row:cn0Up'], [], ['g-t', 'cn0']],
};
test('steps 2 to 9 show the rows and carry the tags from the plan table', () => {
  assert.deepEqual(STEPS.slice(1, 9).map((s) => s.id), Object.keys(PLAN));
  for (const [id, [show, introduces, uses]] of Object.entries(PLAN)) assert.deepEqual([by(id).show, by(id).introduces, by(id).uses], [show, introduces, uses], id);
});
test('the steps name the noise line by its legend name', () => {
  for (const s of STEPS) assert.doesNotMatch(textOf(s, PASS[s.id] ?? {}), /the noise line|the noise in\b/, s.id);
  assert.match(textOf(by('noise'), PASS.noise), /the pink dashed line, named Noise at the receiver in the legend/);
});
