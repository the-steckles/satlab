import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MODCODS, throughputMbps } from '../../lib/modcods.js';
import { CONTROLS, stepOf } from '../src/controls.js';
import { backoffCurve, bestModcod, budget, DEFAULTS, pointingToleranceDeg, rainMarginDb } from '../src/model.js';
import { budgetRows, linkState, num, resultValues, ROW_KEYS } from '../src/readouts.js';
import { backoffNote, ladderPoints } from '../src/plots.js';
import { part } from '../../lib/learn.js';
import { fullSetup, GT_COLD, learnView, near, NEVER_IN_LEARN, noteChange, shownRows, STEPS, VIRTUAL } from '../src/steps.js';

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
// What's happening and Do at arrival, What you’ll see once the learner made the change.
const textOf = (step, change) => [part(step.what, arrive(step)), part(step.do, arrive(step)), part(step.after, moved(step, change))].join(' ');

const SETUPS = [{}, {}, {}, {}, {}, {}, {}, {}, {}, {}, { rxDishM: 0.6, rsMsps: 15 }, {}, {}, {}, {}, { otherCarriers: 1, txPowerW: 120 }, { otherCarriers: 1, downRainDb: 8 }];

test('every setup is the base plus the step\'s own changes', () => {
  for (const s of STEPS) assert.deepEqual(fullSetup(s.setup), { ...DEFAULTS, otherCarriers: 0, ...s.setup }, s.id);
  assert.deepEqual(STEPS.map((s) => s.setup), SETUPS);
});
test('no step passes on arrival', () => { for (const s of STEPS) assert.equal(s.done(arrive(s), new Set(s.events?.(arrive(s)) ?? [])), false, s.id); });
test('shownRows adds each step to the ones before and drops the step\'s own hide list', () => {
  const steps = [{ show: ['a', 'b'] }, { show: ['c'], hide: ['a'] }, { show: ['d'] }];
  assert.deepEqual([...shownRows(steps, 1)], ['b', 'c']); assert.deepEqual([...shownRows(steps, 2)], ['a', 'b', 'c', 'd']);
  // The Ringed legend shows only on a step that rings a point.
  const ringed = [{ show: ['legend:ringed', 'stage:HPA'] }, { show: ['x'] }, { show: ['stage:At dish'] }];
  assert.deepEqual([0, 1, 2].map((i) => shownRows(ringed, i).has('legend:ringed')), [true, false, true]);
  assert.deepEqual(STEPS.filter((s, i) => shownRows(STEPS, i).has('legend:ringed')).map((s) => s.id), ['arrive', 'eirp', 'path', 'transponder', 'downlink']);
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
  esn0: { rxDishM: 2.4 }, modcod: { modcod: '8PSK 3/4' }, quality: { modcod: 'QPSK 1/2' }, rain: { downRainDb: 6.5 }, pointing: { rxPointDeg: 0.4 },
  sharing: { otherCarriers: 1 }, backoff: { txPowerW: 28 }, close: { rxDishM: 1.8 },
};
const PINNED = {
  arrive: ['20 W', '13.0 dBW', '10 W', '10.0 dBW', '3 dB', '0 dBW', '1 W', '30 dBm'],
  eirp: ['3.8 m', '7.6 m', '13.0 dBW', '53.0 dBi', '58.7 dBi', '5.7 dB', '6 dB', '13.0 − 1.0 + 53.0 = 65.0 dBW', '1.0 dB'],
  path: ['35°', '10°', '38,181 km', '40,586 km', '2,400 km', '207.2 dB', '207.7 dB', '0.2 dB', '0.7 dB'],
  transponder: ['−88.0 dBW/m²', '50.0 dBW', '40 W', '9.8 dB', '6.8 dB', '3.0 dB', '4.6 dB', '2.4 dB', '45.4 dBW', '47.6 dBW', '2.2 dB'],
  downlink: ['1.2 m', '0.6 m', '42.2 dBi', '206.0 dB', '−118.7 dBW', '−124.7 dBW', '6.0 dB', '−125 dBW', '−95 dBm', '14.25 GHz', '12.5 GHz', '1.2 dB'],
  noise: ['110 K', '220 K', '5 MHz', '5 Msym/s', '−141.2 dBW', '−138.2 dBW', '3.0 dB', '22.5 dB'],
  gt: ['55 K', '110 K', '1.2 m', '42.2 dBi', '10·log10(110) = 20.4 dB', '21.8 dB/K', '24.8 dB/K', '1.7 m', '24.7 dB/K', '1.4 times'],
  cn0: ['5.0 Msym/s', '10.0 Msym/s', '89.5 dB-Hz', '3.0 dB', '−141.2 dBW', '−138.2 dBW'],
  uplinknoise: ['3.0 dB/K', '−3.0 dB/K', '89.3 dB-Hz', '83.3 dB-Hz', '6.0 dB'],
  // Slider settings as their readouts show them: 5.0 Msym/s, 15.0 Msym/s and 8.0 dB (the brief's 5, 15 and 8).
  esn0: ['2.4 m', '67.0 dB', '5 MHz', '1 Hz', '22.3 dB', '22.5 dB', '86.2 dB-Hz', '19.2 dB', '28.4 dB', '5.9 dB', '21.0 dB', '1.8 dB'],
  modcod: ['3/4 of the bits', 'QPSK carries 2 bits per symbol, 8PSK 3, 16APSK 4 and 32APSK 5', '10.7 dB', '0.5 dB', '1 dB', '10.2 dB', '7.9 dB', '2.8 dB', '45.0 Mbit/s', '33.8 Mbit/s'],
  quality: ['1.2 m', '5.0 Msym/s', '2 × 1/2 = 1 data bit', '18.4 dB', '0.8 dB', '19.3 dB', '18.8 dB', '18.5 dB'],
  rain: ['110 K', '323 K', '21.8 dB/K', '17.1 dB/K', '1 dB', '7.2 dB'],
  pointing: ['0.40°', '1.1 dB', '1 dB', '0.38°', '1.19°', '0.01°'],
  sharing: ['Other carriers to 1', 'With 1 other carrier', '20 W', '6.8 dB', '2.4 dB', '24.6 dB', '5 MHz', '17.4 dB', '44.6 dBW'],
  backoff: ['120 W', '1.3 dB', '0.3 dB', '6.0 dB', '17.7 dB'],
  close: ['8.0 dB', '16APSK 3/4', '−1.8 dB', '11.0 dB', '11.2 dB', '10.2 dB', '1 dB'],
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
  // "13.0 − 1.0 + 53.0 = 65.0 dBW", each term as the budget box's rows show it
  assert.deepEqual([t(a.txPowerDbw), t(a.p.txLossDb), t(a.txGainDbi), t(+t(a.txPowerDbw) - +t(a.p.txLossDb) + +t(a.txGainDbi))], ['13.0', '1.0', '53.0', '65.0']);
  [a, b] = ab('path');
  assert.deepEqual([a.p.txElDeg, km(a.upRangeKm), km(b.upRangeKm), km(Math.round((b.upRangeKm - a.upRangeKm) / 100) * 100), t(a.upPathDb), t(b.upPathDb), t(a.upAtmDb), t(b.upAtmDb)],
    [35, '38,181', '40,586', '2,400', '207.2', '207.7', '0.2', '0.7']);
  [a, b] = ab('transponder');
  assert.deepEqual([out('sfdDbWm2', a.p.sfdDbWm2), out('satEirpDbw', a.p.satEirpDbw), t(a.iboDb), t(b.iboDb), diff(a.iboDb, b.iboDb), t(a.oboDb), t(b.oboDb), diff(a.oboDb, b.oboDb), t(a.eirpDownDbw), t(b.eirpDownDbw), diff(b.eirpDownDbw, a.eirpDownDbw)],
    ['−88.0 dBW/m²', '50.0 dBW', '9.8', '6.8', '3.0', '4.6', '2.4', '2.2', '45.4', '47.6', '2.2']);
  // "The carrier arrives 9.8 dB below the SFD, shown as Input backoff in The budget box"
  assert.deepEqual([t(a.p.sfdDbWm2 - a.fluxDbWm2), t(a.iboDb)], ['9.8', '9.8']);
  assert.ok(shownRows(STEPS, STEPS.indexOf(by('transponder'))).has('row:ibo'));
  [a, b] = ab('downlink');
  assert.deepEqual([a.p.rxDishM, t(a.rxGainDbi), t(a.downPathDb), t(a.rxCarrierDbw), t(b.rxCarrierDbw), diff(a.rxCarrierDbw, b.rxCarrierDbw), Math.round(b.rxCarrierDbw), Math.round(b.rxCarrierDbw + 30), a.p.upMHz, a.p.downMHz, diff(a.upPathDb, a.downPathDb), a.p.txElDeg === a.p.rxElDeg],
    [1.2, '42.2', '206.0', '−118.7', '−124.7', '6.0', -125, -95, 14250, 12500, '1.2', true]);
  // "The 42.2 dBi rise from the At dish point to the After antenna point", as the two points print
  const pts = Object.fromEntries(ladderPoints(a));
  assert.equal(diff(pts['After antenna'], pts['At dish']), '42.2');
  [a, b] = ab('noise');
  assert.equal(out('rsMsps', a.p.rsMsps), '5.0 Msym/s'); // "the symbol rate, 5 Msym/s"
  assert.deepEqual([a.p.rxTempK, a.p.rsMsps, t(a.noiseInRsDbw), t(b.noiseInRsDbw), diff(b.noiseInRsDbw, a.noiseInRsDbw), diff(a.rxCarrierDbw, a.noiseInRsDbw)], [110, 5, '−141.2', '−138.2', '3.0', '22.5']);
  // "the downlink C/N shrank by the same 3.0 dB"
  assert.equal(t(+diff(a.rxCarrierDbw, a.noiseInRsDbw) - +diff(b.rxCarrierDbw, b.noiseInRsDbw)), '3.0');
  [a, b] = ab('gt');
  const cold = budget(fullSetup({ rxTempK: 55 }));
  assert.deepEqual([a.p.rxDishM, t(a.gtDbK), t(cold.gtDbK), cold.gtDbK, t(b.gtDbK), t(b.p.rxDishM / a.p.rxDishM)], [1.2, '21.8', '24.8', GT_COLD, '24.7', '1.4']);
  // "Receive G/T reads 21.8 dB/K, the 1.2 m dish’s 42.2 dBi from step 5 minus 110 K written in dB, 10·log10(110) = 20.4 dB"
  assert.deepEqual([t(a.rxGainDbi), t(10 * Math.log10(a.p.rxTempK)), diff(a.rxGainDbi, 10 * Math.log10(a.p.rxTempK))], ['42.2', '20.4', '21.8']);
  [a, b] = ab('cn0');
  assert.deepEqual([out('rsMsps', a.p.rsMsps), out('rsMsps', b.p.rsMsps), t(a.cn0DownDbHz), t(b.cn0DownDbHz), diff(b.noiseInRsDbw, a.noiseInRsDbw), t(a.noiseInRsDbw), t(b.noiseInRsDbw)], ['5.0 Msym/s', '10.0 Msym/s', '89.5', '89.5', '3.0', '−141.2', '−138.2']);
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
  // On narrow canvases (1280×800 and phones) the line's label is the level alone, so no step quotes the "noise in" words.
  for (const s of STEPS) assert.doesNotMatch(textOf(s, PASS[s.id] ?? {}), /“noise in|label on the pink/, s.id);
});
test('steps 1 and 14 say how to land on the slider\'s exact value, and steps 2, 3, 4, 6, 7, 10 and 16 in short', () => {
  for (const [id, key, unit] of [['arrive', 'txPowerW', ' W'], ['pointing', 'rxPointDeg', '°']]) {
    assert.match(part(by(id).do, arrive(by(id))), new RegExp(`Drag close, then use the arrow keys, which move ${stepOf(key)}${unit} per press\\.$`), id);
  }
  for (const id of ['eirp', 'path', 'transponder', 'noise', 'gt', 'esn0', 'backoff']) assert.match(part(by(id).do, arrive(by(id))), / Arrow keys fine-tune\.$/, id);
});

const rsDb = (b) => 10 * Math.log10(b.p.rsMsps * 1e6); // a per-hertz figure less this is the figure in the symbol bandwidth
test('steps 10 to 17 state what the model gives', () => {
  let [a, b] = ab('esn0');
  assert.deepEqual([out('rxDishM', b.p.rxDishM), t(rsDb(a)), a.p.rsMsps, t(a.cn0UpDbHz - rsDb(a)), t(a.cn0DownDbHz - rsDb(a)), t(a.esN0Db), t(b.cn0DownDbHz - rsDb(b)), diff(b.cn0DownDbHz - rsDb(b), a.cn0DownDbHz - rsDb(a)), t(b.esN0Db), diff(b.esN0Db, a.esN0Db)],
    ['2.4 m', '67.0', 5, '22.3', '22.5', '19.2', '28.4', '5.9', '21.0', '1.8']);
  // "A row minus 67.0 dB gives that noise's C/N", each per-hertz row as the budget box shows it
  assert.deepEqual([a.cn0UpDbHz, a.cn0DownDbHz].map((x) => t(+t(x) - 67)), ['22.3', '22.5']);
  // "However big the dish, Es/N0 cannot pass the uplink's 22.3 dB"
  assert.ok(budget({ ...a.p, rxDishM: 1000 }).esN0Db < a.cn0UpDbHz - rsDb(a));
  // "Largest noise source in the Result panel reads Uplink, by a hair" at arrival: 22.3 against 22.5 dB
  assert.equal(a.limitedBy, 'Uplink'); assert.equal(diff(a.cn0DownDbHz, a.cn0UpDbHz), '0.2');
  assert.equal(b.limitedBy, 'Uplink'); // "the uplink now sets most of the noise"
  // "Total C/N0 in The budget box, 86.2 dB-Hz, is lower than any one row"
  assert.equal(t(a.cn0DbHz), '86.2');
  for (const row of [a.cn0UpDbHz, a.cn0DownDbHz, a.distortion0DbHz]) assert.ok(+t(a.cn0DbHz) < +t(row));
  [a, b] = ab('modcod');
  assert.deepEqual([out('rxDishM', a.p.rxDishM), out('rsMsps', a.p.rsMsps), a.p.modcod, t(a.esN0Db), t(a.needDb), t(a.marginDb), linkState(a), t(b.needDb), t(b.marginDb), t(a.mbps), t(b.mbps), bestModcod(b.p)],
    ['0.6 m', '15.0 Msym/s', '16APSK 3/4', '10.7', '10.2', '0.5', 'Marginal', '7.9', '2.8', '45.0', '33.8', '8PSK 3/4']);
  assert.equal(diff(a.esN0Db, a.needDb), t(a.marginDb)); // "Margin, Es/N0 minus Needed, reads 0.5 dB"
  // "QPSK carries 2 bits per symbol, 8PSK 3, 16APSK 4 and 32APSK 5", and "The list runs from slowest to fastest"
  assert.deepEqual(['QPSK', '8PSK', '16APSK', '32APSK'].map((m) => throughputMbps(`${m} 1/1`, 1)), [2, 3, 4, 5]);
  const speeds = Object.keys(MODCODS).map((m) => throughputMbps(m, 1));
  assert.deepEqual(speeds, [...speeds].sort((x, y) => x - y));
  // "16APSK 3/4, where 3/4 of the bits carry data", so 15 × 4 × 3/4 = 45
  assert.equal(throughputMbps('16APSK 3/4', 15), 15 * 4 * 3 / 4);
  [a, b] = ab('quality');
  assert.equal(t(a.cnOccupiedDb), '18.4'); // "C/N, occupied bandwidth reads 18.4 dB" at arrival
  // "The setup is back to the 1.2 m dish, 5.0 Msym/s and 16APSK 3/4", and "On a clean link MER sits just under Es/N0"
  assert.deepEqual([out('rxDishM', a.p.rxDishM), out('rsMsps', a.p.rsMsps), a.p.modcod], ['1.2 m', '5.0 Msym/s', '16APSK 3/4']);
  assert.ok(a.merDb < a.esN0Db && b.merDb < b.esN0Db && a.esN0Db - a.merDb < 1);
  assert.deepEqual([diff(a.esN0Db, a.cnOccupiedDb), diff(b.esN0Db, b.cnOccupiedDb), t(b.esN0Db), t(b.ebN0Db), t(b.cnOccupiedDb), t(b.merDb)], ['0.8', '0.8', '19.3', '19.3', '18.5', '18.8']);
  assert.ok(b.distortionDb > a.distortionDb); // QPSK 1/2 suffers less distortion than 16APSK 3/4
  assert.equal(throughputMbps('QPSK 1/2', 1), 2 * (1 / 2)); // "2 × 1/2 = 1 data bit per symbol"
  [a, b] = ab('rain');
  assert.deepEqual([Math.round(a.tsysK), Math.round(b.tsysK), t(rainMarginDb(a.p)), linkState(b), t(a.gtDbK), t(b.gtDbK)], [110, 323, '7.2', 'Marginal', '21.8', '17.1']);
  // The Do's way back from an overshoot: arrow keys down until Marginal, which 7.0 dB reads and 7.5 dB does not
  assert.deepEqual([7, 7.5].map((r) => linkState(budget(fullSetup({ ...by('rain').setup, downRainDb: r })))), ['Marginal', 'Link does not close']);
  assert.match(by('rain').do, /lower Downlink rain with the arrow keys or the slider until the state line reads Marginal\.$/);
  assert.match(by('modcod').what, /At first, Es\/N0 reads 10\.7 dB/); // the readings are the arrival's
  [a, b] = ab('pointing');
  const pt = pointingToleranceDeg(b.p);
  assert.deepEqual([b.p.rxPointDeg.toFixed(2), t(b.rxPointLossDb), resultValues(a).rPoint, pt.oneDbDeg.toFixed(2), pt.closesPastBeam, pt.closesDeg.toFixed(2)], ['0.40', '1.1', '0.38°', '0.38', false, '1.19']);
  // "Pointing error for 1 dB loss reads 0.38° for the receive dish", and "The state line reads Link does not close past 1.19° off"
  assert.notEqual(pointingToleranceDeg({ ...a.p, rxDishM: 0.6 }).oneDbDeg.toFixed(2), '0.38');
  assert.equal(linkState(budget({ ...b.p, rxPointDeg: 1.2 })), 'Link does not close');
  assert.match(part(by('pointing').after, moved(by('pointing'), PASS.pointing)), /The state line reads Link does not close past 1\.19° off\./);
  [a, b] = ab('sharing');
  assert.deepEqual([a.p.txPowerW, t(b.iboDb), t(b.oboDb), t(b.cimDb), t(b.esN0Db), t(b.eirpDownDbw), t(b.neighborEirpDbw)], [20, '6.8', '2.4', '24.6', '17.4', '44.6', '44.6']);
  [a, b] = ab('backoff');
  const c = backoffCurve(a.p);
  assert.deepEqual([a.p.txPowerW, t(a.iboDb), t(a.esN0Db), t(c.best.iboDb), t(c.best.esN0), t(b.iboDb), t(b.esN0Db), c.bestAtEdge, c.rows.at(-1).iboDb < 21.5], [120, '1.3', '12.6', '6.0', '17.7', '6.0', '17.7', false, true]);
  [a, b] = ab('close');
  assert.deepEqual([out('downRainDb', a.p.downRainDb), a.p.modcod, t(a.marginDb), linkState(a), linkState(b)], ['8.0 dB', '16APSK 3/4', '−1.8', 'Link does not close', 'Link closes']);
  // "The note under the Choosing a backoff plot shows the best Es/N0 that a change of HPA power alone can reach, 11.0 dB, short of 11.2 dB, Needed’s 10.2 dB plus the 1 dB to spare."
  assert.match(backoffNote(a, backoffCurve(a.p)), /^Best Es\/N0 is 11\.0 dB /);
  assert.deepEqual([t(a.needDb), t(+t(a.needDb) + 1)], ['10.2', '11.2']);
});

// One slider step short of the PASS value and one past (step 15's 0 is the arrival).
const MISSES_2 = { esn0: [2.3, 2.5], pointing: [0.39, 0.41], sharing: [0, 2] };
test('steps 10, 14 and 15 pass at the value the text names, and not one slider step short or past', () => {
  for (const [id, misses] of Object.entries(MISSES_2)) {
    const s = by(id), [key] = Object.keys(PASS[id]);
    assert.equal(s.done(moved(s, PASS[id]), new Set()), true, id);
    for (const m of misses) assert.equal(s.done(moved(s, { [key]: m }), new Set()), false, `${id} ${m}`);
  }
});
test('step 12 passes on QPSK 1/2 and on no other MODCOD', () => {
  for (const m of Object.keys(MODCODS)) assert.equal(by('quality').done(moved(by('quality'), { modcod: m }), new Set(['modcod'])), m === 'QPSK 1/2', m);
});
test('step 11 waits for a MODCOD change and checks the live best', () => {
  const s = by('modcod'), on = (change, seen) => s.done(moved(s, change), new Set(seen));
  assert.equal(on({ rxDishM: 0.7 }, []), false); // the setup's MODCOD becomes the best, but nothing was chosen
  assert.equal(on({ modcod: '8PSK 3/4' }, ['modcod']), true); assert.equal(on({ modcod: '16APSK 3/4' }, ['modcod']), false);
  assert.equal(on({ rxDishM: 0.7, modcod: '16APSK 3/4' }, ['modcod']), true);
});
test('step 13 names the clear-sky slider and the live Receive G/T, and no step names Overdriven, a state the steps never show', () => {
  const s = by('rain');
  for (const r of [6.5, 7]) {
    const v = moved(s, { downRainDb: r }), clear = t(budget({ ...v.p, downRainDb: 0 }).gtDbK);
    assert.ok(part(s.after, v).includes(`from 110 K, the clear-sky System temperature in the Receive site box, to ${Math.round(v.b.tsysK)} K, a value the page shows only as the drop in Receive G/T. Receive G/T in The budget box fell from ${clear} dB/K to ${t(v.b.gtDbK)} dB/K to match, so the link lost on both counts: less carrier and more noise.`), r);
  }
  for (const s of STEPS) assert.doesNotMatch(textOf(s, PASS[s.id]), /Overdriven/, s.id);
  assert.match(part(by('backoff').what, arrive(by('backoff'))), /The Total Es\/N0 line combines all four noises and sits lowest, with a dot at the peak\./);
  assert.ok(backoffCurve(arrive(by('backoff')).p).rows.every((r) => r.esN0 <= Math.min(r.up, r.down, r.im, r.dist) + 1e-9)); // "sits lowest"
});
test('step 13 passes on Marginal from rain only', () => {
  for (const [r, ok] of [[6, false], [6.5, true], [7, true], [7.5, false]]) assert.equal(by('rain').done(moved(by('rain'), { downRainDb: r }), new Set()), ok, r);
  assert.equal(by('rain').done(moved(by('rain'), { rxDishM: 0.6, rsMsps: 15 }), new Set()), false); // Marginal (0.5 dB) with no rain: Review Focus 5
});
test('step 16 passes from 25 to 31 W and not at 24 or 32 W', () => {
  for (let w = 20; w <= 36; w++) assert.equal(by('backoff').done(moved(by('backoff'), { txPowerW: w }), new Set()), w >= 25 && w <= 31, w);
});
test('step 16 checks the backoffs as the note prints them, to 0.1 dB', () => {
  const at = (ibo, best) => by('backoff').done({ b: { iboDb: ibo }, curve: { best: { iboDb: best }, bestAtEdge: false } }, new Set());
  // 6.34 prints as 6.3, 0.3 dB from 6.0. 6.36 prints as 6.4.
  assert.deepEqual([at(6.34, 6), at(5.66, 6), at(6.36, 6), at(5.64, 6), at(6.3, 6), at(5.7, 6)], [true, true, false, false, true, true]);
});
test('step 16\'s curve-shape sentences match the backoff curve at the setup', () => {
  const { rows, best } = backoffCurve(fullSetup(by('backoff').setup)), col = (k) => rows.map((r) => r[k]);
  const falls = (xs) => xs.every((x, i) => !i || x < xs[i - 1]), rises = (xs) => xs.every((x, i) => !i || x >= xs[i - 1]) && xs.at(-1) > xs[0];
  assert.ok(falls(col('up')) && falls(col('down')), 'The Uplink and Downlink lines fall');
  assert.ok(rises(col('dist')), 'the Nonlinear distortion line rises');
  // "The Intermodulation line rises right of zero, then drops near the shaded area", which starts at the last row.
  const right = rows.filter((r) => r.iboDb >= 0), peak = right.reduce((a, c) => (c.im > a.im ? c : a));
  assert.ok(rises(right.filter((r) => r.iboDb <= peak.iboDb).map((r) => r.im)), 'Intermodulation rises from zero to the peak');
  assert.ok(falls(right.filter((r) => r.iboDb >= peak.iboDb).map((r) => r.im)), 'then drops');
  assert.ok(rows.at(-1).iboDb - peak.iboDb <= 1.5, `the drop starts near the shaded area, at ${peak.iboDb}`);
  assert.equal(best.esN0, Math.max(...col('esN0')), 'the Total Es/N0 dot is the maximum');
});
test('step 15 names the new Downlink EIRP, each other carrier row with the live readings', () => {
  const s = by('sharing');
  assert.match(part(s.after, moved(s, PASS.sharing)), /The new row Downlink EIRP, each other carrier in The budget box reads 44\.6 dBW, the same as this carrier\./);
  // At 21 W the two differ, and the sharing sentence quotes no figure. At 40 W the sharing sentence quotes the other carrier's, once.
  for (const [w, row] of [[21, true], [40, false]]) {
    const v = moved(s, { otherCarriers: 1, txPowerW: w }), other = num(v.b.neighborEirpDbw, 'dBW'), text = part(s.after, v);
    assert.notEqual(num(v.b.eirpDownDbw, 'dBW'), other, w);
    assert.equal(text.includes(`The new row Downlink EIRP, each other carrier reads ${other}. `), row, w);
    assert.equal(text.split(other).length, 2, `${w}: ${text}`);
  }
  // "this carrier" and "this station" throughout, at every sharing() branch.
  for (const w of [1, 20, 21, 40, 400]) assert.doesNotMatch(part(s.after, moved(s, { otherCarriers: 1, txPowerW: w })), /\byour\b/i, w);
});
test('step 10\'s Do watches only what changes, and step 12 says what MER compares', () => {
  assert.doesNotMatch(part(by('esn0').do, arrive(by('esn0'))), /Largest noise source/);
  assert.match(part(by('quality').what, arrive(by('quality'))), /Expected MER, modulation error ratio, compares/);
});
test('step 17 passes on the station\'s own fixes and on nothing else', () => {
  const ok = (c) => by('close').done(moved(by('close'), c), new Set());
  for (const c of [{ rxDishM: 1.8 }, { rsMsps: 2.5 }, { txPowerW: 40, rxDishM: 1.5 }]) assert.equal(ok(c), true, JSON.stringify(c));
  for (const c of [{ rxDishM: 1.7 }, { rsMsps: 3 }, { downRainDb: 0 }, { rxDishM: 2.4, modcod: '8PSK 3/4' }, { rxDishM: 2.4, txPowerW: 400 }]) assert.equal(ok(c), false, JSON.stringify(c));
  for (let w = 1; w <= 400; w++) assert.equal(ok({ txPowerW: w }), false, `${w} W`);
  // The Do names what the check holds fixed, and both controls stay on screen.
  assert.match(part(by('close').do, arrive(by('close'))), /Keep MODCOD at 16APSK 3\/4 and Downlink rain at 8\.0 dB\./);
  assert.equal(ok({ rxDishM: 1.8, downRainDb: 7.5 }), false);
  for (const r of ['modcod', 'downRainDb']) assert.ok(!by('close').hide.includes(r), r);
});
test('step 17 shows exactly the seven controls a station uses', () => {
  const i = STEPS.findIndex((s) => s.id === 'close'), controls = [...shownRows(STEPS, i)].filter((r) => r === 'modcod' || CONTROLS.some((c) => c[0] === r));
  assert.deepEqual(controls.sort(), ['downRainDb', 'modcod', 'rsMsps', 'rxDishM', 'rxTempK', 'txDishM', 'txPowerW']);
});
test('the Satellite box slider is Satellite G/T, so Receive G/T is only the ground receiver', () => {
  assert.equal(CONTROLS.find((c) => c[0] === 'satGtDb')[1], 'Satellite G/T');
  assert.ok(!CONTROLS.some((c) => c[1] === 'Receive G/T'));
  assert.match(part(by('uplinknoise').do, arrive(by('uplinknoise'))), /^In the Satellite box, set Satellite G\/T to −3\.0 dB\/K/);
});
test('there are 17 steps in the spec order', () => assert.deepEqual(STEPS.map((s) => s.id),
  ['arrive', 'eirp', 'path', 'transponder', 'downlink', 'noise', 'gt', 'cn0', 'uplinknoise', 'esn0', 'modcod', 'quality', 'rain', 'pointing', 'sharing', 'backoff', 'close']));
test('the links and the closing button', () => {
  assert.equal(by('pointing').see.href, '/peaker/'); assert.equal(by('backoff').see.href, '/mixers/?scene=satTx&lesson=3'); assert.equal(STEPS.at(-1).tab, 'calculator');
  assert.deepEqual([by('pointing').see.text, by('backoff').see.text], ['Practice peaking: Peaker', 'See the tube saturate: Mixer Lab']);
  assert.deepEqual(STEPS.filter((s) => s.tab).map((s) => s.id), ['close']);
  for (const s of STEPS) assert.doesNotMatch(s.see?.href ?? '', /interference|dvbs2|troubleshoot/);
});
const PLAN_2 = {
  esn0: [['rEs', 'rLimit', 'row:dist0', 'row:cn0'], ['es-n0', 'nonlinear-distortion'], ['cn0', 'compression']],
  modcod: [['modcod', 'rNeed', 'rMargin', 'rState', 'rRate'], ['modcod', 'fec', 'throughput'], ['link-margin', 'c-n-i', 'es-n0']],
  quality: [['rCn', 'rEb', 'rMer'], ['eb-n0', 'mer'], ['roll-off', 'occupied-bandwidth', 'channel-power', 'es-n0', 'modcod']],
  rain: [['downRainDb', 'rRain'], ['rain-fade'], ['tsys', 'link-margin', 'es-n0']],
  pointing: [['rxPointDeg', 'row:rxPoint', 'row:txPoint', 'rPoint'], [], ['pointing-loss', 'beamwidth', 'peaking']],
  sharing: [['otherCarriers', 'row:eirpOther', 'row:cim0'], ['shared-transponder'], ['intermodulation', 'backoff', 'transponder', 'es-n0']],
  backoff: [['backoffBox', 'legend:bo-up', 'legend:bo-down', 'legend:bo-im', 'legend:bo-dist', 'legend:bo-total', 'legend:bo-dashed', 'backoffNote'], [], ['backoff', 'intermodulation', 'nonlinear-distortion', 'es-n0', 'shared-transponder']],
  close: [[], [], ['link-margin', 'rain-fade', 'modcod', 'shared-transponder', 'hpa']],
};
test('steps 10 to 17 show the rows and carry the tags from the plan table', () => {
  assert.deepEqual(STEPS.slice(9).map((s) => s.id), Object.keys(PLAN_2));
  for (const [id, [show, introduces, uses]] of Object.entries(PLAN_2)) assert.deepEqual([by(id).show, by(id).introduces, by(id).uses], [show, introduces, uses], id);
  assert.deepEqual(by('close').hide, ['txLossDb', 'txElDeg', 'satGtDb', 'otherCarriers', 'rxPointDeg']);
  for (const s of STEPS.slice(0, -1)) assert.equal(s.hide, undefined, s.id);
});
test('steps 10 to 17 repeat the noun, and step 10 leaves the MODCOD to step 12', () => {
  // "Downlink rain it survives" is a Result row's own name.
  for (const s of STEPS.slice(9)) assert.doesNotMatch(textOf(s, PASS[s.id]).split('Downlink rain it survives').join(''), /\b(it|its)\b|;/i, s.id);
  assert.doesNotMatch(textOf(by('esn0'), PASS.esn0), /MODCOD|16APSK/);
  assert.match(textOf(by('quality'), PASS.quality), /depends on the MODCOD/);
});
test('step 11 names the live best, and says so when no MODCOD fits', () => {
  const s = by('modcod'), after = (change) => part(s.after, moved(s, change));
  assert.match(after({ modcod: '8PSK 3/4' }), /8PSK 3\/4/);
  assert.match(after({ rxDishM: 0.7, modcod: '16APSK 3/4' }), /16APSK 3\/4 needs 10\.2 dB/);
  assert.equal(bestModcod(fullSetup({ ...s.setup, txPowerW: 1 })), null);
  assert.match(after({ txPowerW: 1 }), /No MODCOD/);
});

test('step 11 does not pass on a MODCOD made best by another control', () => {
  const s = by('modcod');
  // Each change in turn, noted as the page notes it, then the check on the final state.
  const go = (...changes) => { const seen = new Set(); let p = fullSetup(s.setup); for (const c of changes) { p = { ...p, ...c }; for (const k of Object.keys(c)) noteChange(seen, k); } return s.done(learnView(p, arrive(s)), seen); };
  assert.equal(bestModcod(fullSetup({ ...s.setup, rsMsps: 25 })), '8PSK 2/3');
  assert.equal(go({ modcod: '8PSK 2/3' }, { rsMsps: 25 }), false); // picked first, made best by the symbol rate
  assert.equal(go({ rsMsps: 25 }, { modcod: '8PSK 2/3' }), true); // the choice came last
  assert.equal(go({ modcod: '8PSK 3/4' }), true);
  assert.equal(go({ rxDishM: 0.7 }, { modcod: '8PSK 3/4' }, { modcod: '16APSK 3/4' }), true);
});
// A fixed What you’ll see quotes the setup's readings. Once a control outside the step's own list has moved, the text says so.
const SETUP_NOTE = 'These readings are from the step’s setup with the Do done. Press Restart and do the step again to see them.';
const FIXED = ['arrive', 'eirp', 'path', 'transponder', 'downlink', 'noise', 'cn0', 'uplinknoise', 'esn0', 'quality'];
const endsOf = (id) => (id === 'modcod' ? [Object.keys(MODCODS)[0], Object.keys(MODCODS).at(-1)] : CONTROLS.find((c) => c[0] === id).slice(2, 4));
test('a fixed What you’ll see says the readings are the setup\'s once another shown control has moved', () => {
  assert.deepEqual(STEPS.filter((s) => s.own).map((s) => s.id), FIXED);
  for (const id of FIXED) {
    const s = by(id), start = fullSetup(s.setup), after = (v) => part(s.after, v);
    assert.ok(!after(moved(s, PASS[id])).includes(SETUP_NOTE), id);
    const others = [...shownRows(STEPS, STEPS.indexOf(s))].filter((r) => (r === 'modcod' || CONTROLS.some((c) => c[0] === r)) && !s.own.includes(r));
    let passes = 0;
    for (const o of others) for (const end of endsOf(o)) {
      if (end === start[o]) continue;
      const v = moved(s, { [o]: end, ...PASS[id] }), t = after(v), at = `${id} ${o}=${end}`;
      if (!s.done(v, new Set())) continue;
      passes++;
      assert.ok(t.endsWith(SETUP_NOTE), `${at}: ${t}`);
      assert.ok(t.length <= 600, at);
      // The one live reading a fixed text names: step 10's Largest noise source.
      if (/Largest noise source/.test(t)) assert.equal(v.b.limitedBy, 'Uplink', at);
    }
    assert.ok(passes > 0 || !others.length, id); // step 1 shows only Power at the HPA
  }
  // The review's case: 400 W, then the 2.4 m dish, leaves the downlink-overdriven tube as the largest source.
  const v = moved(by('esn0'), { txPowerW: 400, rxDishM: 2.4 });
  assert.notEqual(v.b.limitedBy, 'Uplink');
  assert.doesNotMatch(part(by('esn0').after, v), /Largest noise source/);
});
test('a fixed What you’ll see notes the setup\'s readings once the step\'s own control leaves the pass', () => {
  for (const id of FIXED) {
    const s = by(id);
    for (const o of s.own) for (const end of endsOf(o)) {
      const v = moved(s, { ...PASS[id], [o]: end }), t = part(s.after, v), at = `${id} ${o}=${end}`;
      if (s.done(v, new Set())) assert.ok(!t.includes(SETUP_NOTE), at); else assert.ok(t.endsWith(SETUP_NOTE), `${at}: ${t}`);
      assert.ok(t.length <= 600, at);
    }
  }
  // The review's case: step 10 passes at 2.4 m, then the dish goes back to 0.6 m.
  assert.ok(part(by('esn0').after, moved(by('esn0'), { rxDishM: 0.6 })).endsWith(SETUP_NOTE));
});
test('step 17 says the link closes only while the state line says so', () => {
  const s = by('close'), after = (c) => part(s.after, moved(s, c));
  assert.match(after({ rxDishM: 1.8 }), /^The link closes in the rain with 16APSK 3\/4\./);
  for (const c of [{ rxDishM: 1.2 }, { rxDishM: 1.8, modcod: '32APSK 9/10' }]) {
    assert.notEqual(moved(s, c).state, 'Link closes');
    assert.doesNotMatch(after(c), /The link closes/, JSON.stringify(c));
  }
});
test('step 14 never names a 0.00° angle', () => {
  const s = by('pointing'), after = (c) => part(s.after, moved(s, { rxPointDeg: 0.4, ...c }));
  for (const c of [{ modcod: '32APSK 9/10' }, { downRainDb: 15 }]) {
    assert.equal(pointingToleranceDeg(fullSetup(c)).closesDeg, 0, JSON.stringify(c));
    assert.doesNotMatch(after(c), /0\.00°/); assert.match(after(c), /At these settings the link does not close even with the dish peaked\./);
  }
  assert.doesNotMatch(after({ rxPointDeg: 0 }), /0\.00°/);
});
test('angles are written with no space before the degree sign, as the Result row writes them', () => {
  assert.equal(resultValues(budget(fullSetup({}))).rPoint, '0.38°');
  for (const s of STEPS) assert.doesNotMatch(textOf(s, PASS[s.id]), /\d °/, s.id);
});

// Confirmed in the browser at 1280×800 on 2026-12-05: steps 10 to 17 (longest 684 characters) had no panel overflow
// and every Result row they name in view below the Learn panel.
const FIT_CAP = 700;
test('every step fits What\'s happening and Do above the Result rows the step names', () => {
  for (const s of STEPS) {
    const length = part(s.what, arrive(s)).length + part(s.do, arrive(s)).length;
    assert.ok(length <= FIT_CAP, `${s.id}: ${length} characters`);
  }
});

// How a step's text names each budget row. "Atmosphere and rain" is the uplink's, the first of the two.
const ROW_NAMES = [[/Transmit power/, 'txPower'], [/Waveguide loss/, 'txLoss'], [/Transmit antenna gain/, 'txGain'], [/Transmit pointing loss/, 'txPoint'], [/Uplink EIRP/, 'eirpUp'],
  [/Uplink path loss/, 'upPath'], [/Atmosphere and rain/, 'upAtm'], [/Satellite G\/T/, 'satGt'], [/Uplink C\/N0/, 'cn0Up'], [/Input backoff/, 'ibo'], [/Output backoff/, 'obo'],
  [/Downlink EIRP/, 'eirpDown'], [/Downlink EIRP, each other carrier/, 'eirpOther'], [/Downlink path loss/, 'downPath'], [/Receive pointing loss/, 'rxPoint'], [/Receive G\/T/, 'rxGt'], [/Downlink C\/N0/, 'cn0Down'], [/C\/IM0/, 'cim0'], [/C\/D0/, 'dist0'], [/Total C\/N0/, 'cn0']];
// QA round 1 measured at 1280×800 on cfa32b4, page at the top: with a 320 px ladder and 3 px cell padding, the budget table's rows
// started at 518 px and each row was 21 px tall (14 px of text, the padding and a 1 px border). A row's bottom is then 518 + 21 × its place.
const FIT_WINDOW = 800;
// From step 16 the backoff box sits above the ladder. The controller measured step 16's Input backoff (10th row) at 998 px on 929462a,
// 370 px below the model's 628 without the box: the 270 px canvas plus 100 px of heading, legend, note, padding and gap.
// The 518 px base, the backoff term (100 + canvas), the ladder shrink and the 17 px row are fitted to browser measurements,
// not derived from the CSS box model. A layout change near the ladder, the table or the backoff plot needs a browser recheck.
const BACKOFF_CANVAS = Number(html.match(/#backoff \{ height:(\d+)px; \}/)[1]);
const tableBottom = (place, ladder, pad, backoff = false) => 518 - (320 - ladder) + place * (15 + 2 * pad) + (backoff ? 100 + BACKOFF_CANVAS : 0);
// Learn's own ladder height and cell padding, or the shared ones when Learn sets none.
const LEARN_LADDER = +(html.match(/body\[data-tab=learn\] #ladder \{ height:(\d+)px; \}/)?.[1] ?? 320);
const LEARN_PAD = +(html.match(/body\[data-tab=learn\] td \{ padding:(\d+)px 4px; \}/)?.[1] ?? 3);
test('at 1280×800, every budget row a step names is shown and above the window\'s bottom', () => {
  // The model gives back QA's three measurements: step 10's C/D0 (16th row), step 14's Receive pointing loss (15th), step 15's C/IM0 (18th).
  assert.deepEqual([16, 15, 18].map((k) => tableBottom(k, 320, 3)), [854, 833, 896]);
  assert.equal(tableBottom(10, 260, 1, true), 998); // step 16's Input backoff on 929462a
  STEPS.forEach((s, i) => {
    const shown = shownRows(STEPS, i);
    for (const v of [arrive(s), moved(s, PASS[s.id])]) {
      const t = ['what', 'do', 'after'].map((k) => part(s[k], v)).join(' ');
      const rows = budgetRows(v.b).map((r) => r.key).filter((k) => shown.has(`row:${k}`));
      for (const [name, key] of ROW_NAMES) {
        if (!name.test(t)) continue;
        assert.ok(rows.includes(key), `${s.id} names ${key}`);
        const bottom = tableBottom(rows.indexOf(key) + 1, LEARN_LADDER, LEARN_PAD, shown.has('backoffBox'));
        assert.ok(bottom <= FIT_WINDOW, `${s.id}: row:${key} ends at ${bottom} px`);
      }
    }
  });
});
