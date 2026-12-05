// The Calculator's 12 experiments, rendered on their own setups. The 600-character and clean-text sweep lives in sweep.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONCEPTS } from '../../lib/concepts.js';
import { MODCODS } from '../../lib/modcods.js';
import { LESSONS } from '../src/lessons.js';
import { backoffCurve, bestModcod, budget, DEFAULTS, pointingToleranceDeg, rainMarginDb } from '../src/model.js';
import { backoffNote } from '../src/plots.js';
import { STEPS } from '../src/steps.js';

const setup = (k, change = {}) => ({ ...DEFAULTS, ...LESSONS[k].set, ...change });
const rendered = (k, change = {}) => LESSONS[k].text({ b: budget(setup(k, change)) });

test('every experiment repeats the noun, names boxes, and introduces nothing', () => {
  // Screen names are quoted as the screen shows them.
  LESSONS.forEach((l, k) => { assert.doesNotMatch(rendered(k).replace('Downlink rain it survives', ''), /\b(it|its)\b|on the (left|right)/i, `experiment ${k + 1}`); assert.deepEqual(l.introduces, []); assert.ok(l.uses.length > 0); });
});
test('variants name their Learn step', () => {
  for (const [k, n] of [[1, 2], [2, 3], [3, 7], [4, 4], [5, 5], [6, 10], [7, 12], [8, 13], [9, 14], [10, 16], [11, 11]]) assert.match(rendered(k), new RegExp(`Learn step ${n}\\b`), `experiment ${k + 1}`);
  assert.equal(STEPS[9].id, 'esn0'); assert.equal(STEPS[11].id, 'quality'); assert.equal(STEPS[15].id, 'backoff'); // the numbers follow Learn's order
});
test('the experiment count, order and outbound links stay', () => {
  assert.equal(LESSONS.length, 12); assert.equal(LESSONS[9].see.href, '/peaker/'); assert.equal(LESSONS[10].see.href, '/mixers/?scene=satTx&lesson=3');
  assert.doesNotMatch(rendered(1), /adds 6 dB/); assert.match(rendered(0), /simplified versions of SatLab-1/);
  assert.equal(LESSONS.filter((l) => l.see).length, 2);
});

// The plan table's minimum tags and spotlight additions.
const MIN_USES = [['link-budget', 'eirp', 'es-n0', 'modcod', 'link-margin'], ['eirp', 'antenna-gain', 'hpa', 'dbw'], ['free-space-path-loss', 'atmospheric-loss'], ['g-t', 'tsys', 'antenna-gain'],
  ['sfd', 'transponder', 'backoff', 'shared-transponder'], ['free-space-path-loss', 'thermal-noise', 'eirp'], ['es-n0', 'intermodulation', 'nonlinear-distortion'], ['cn0', 'cn', 'es-n0', 'eb-n0', 'mer', 'channel-power'],
  ['rain-fade', 'tsys', 'link-margin'], ['pointing-loss', 'beamwidth', 'peaking'], ['backoff', 'intermodulation', 'nonlinear-distortion', 'es-n0', 'shared-transponder'], ['modcod', 'throughput', 'link-margin', 'rain-fade']];
test('every experiment carries at least the plan table’s tags and spotlights', () => {
  MIN_USES.forEach((ids, k) => { for (const id of ids) assert.ok(LESSONS[k].uses.includes(id), `experiment ${k + 1} uses ${id}`); });
  for (const [k, id] of [[0, 'backoffBox'], [0, 'budgetBox'], [4, 'sfdDbWm2'], [4, 'satEirpDbw'], [8, 'upRainDb'], [9, 'txPointDeg'], [9, 'row:txPoint']]) assert.ok(LESSONS[k].show.includes(id), `experiment ${k + 1} shows ${id}`);
  assert.ok(!LESSONS.some((l) => l.show.includes('ladder:noise')), 'ladder:noise is not a spotlight id');
});
test('the texts name what the plan asks them to name', () => {
  assert.match(rendered(4), /Saturated flux density/); assert.match(rendered(4), /Saturated EIRP/);
  assert.match(rendered(5), /the pink dashed line, named Noise at the receiver in the legend/); assert.doesNotMatch(rendered(5), /the noise in/);
  assert.match(rendered(7), /the noise floor/); assert.doesNotMatch(rendered(7), /several views of quality/);
  // The two C/N readings differ, and the text says why.
  assert.match(rendered(7), /occupied bandwidth reads 16\.6 dB[^]*gives 17\.9 dB, higher because the marker leaves out the roll-off and the tube’s warp\./);
  // One other carrier is singular.
  assert.match(rendered(10), /as the other carrier alone drives the tube that hard/); assert.match(rendered(10, { otherCarriers: 3 }), /as the other carriers alone drive the tube that hard/);
 assert.match(rendered(7), /the constellation, the plot of received symbols in amplitude and phase/); assert.match(rendered(7), /\(C\+N\)\/N/);
  assert.match(rendered(8), /Uplink rain, in the Transmit site box/);
  assert.match(rendered(9), /Pointing error in the Transmit site box/);
  assert.match(rendered(11), /Fastest MODCOD with 1 dB spare/); assert.match(rendered(11), /have the modem step down to a slower MODCOD during a fade/);
  assert.match(rendered(6), /intermodulation/); assert.match(rendered(6), /nonlinear distortion/);
});

// Each Try ends in one question, and the question keeps the setup's numbers once the learner makes the change.
test('each Try ends in one question that the Calculator answers, frozen at the setup', () => {
  for (const k of [1, 2, 4]) { const t = rendered(k); assert.match(t, /Try this yourself: [^?]*\?/, `experiment ${k + 1}`); assert.equal(t.split('?').length, 2, `experiment ${k + 1}`); }
  for (const k of [1, 4]) assert.match(rendered(k), /\?$/, `experiment ${k + 1}`); // experiment 3 names the frequencies after the question
  // Experiment 2: some Power at the HPA on the 3.8 m dish reads the 7.6 m dish's Uplink EIRP.
  const q2 = /what Power at the HPA gives the 7\.6 m dish’s 70\.7 dBW of Uplink EIRP\?$/;
  assert.match(rendered(1), q2); assert.match(rendered(1, { txPowerW: 74 }), q2);
  assert.equal(budget(setup(1, { txDishM: 7.6 })).eirpUpDbw.toFixed(1), '70.7');
  assert.deepEqual([72, 73, 74, 75].map((w) => budget(setup(1, { txPowerW: w })).eirpUpDbw.toFixed(1)), ['70.6', '70.7', '70.7', '70.8']);
  // Experiment 3: at the setup both paths are the same length, and even straight overhead the uplink loses more than the downlink did.
  const same = budget(setup(2)); assert.equal(same.upRangeKm, same.downRangeKm);
  const q3 = /at 35° on both Elevation sliders, the paths are the same length, yet Uplink path loss reads 1\.2 dB more\. Raise the Transmit site’s Elevation to 90°, the shortest path\. Will Uplink path loss come down to −206\.0 dB\? The reason is frequency: 14\.25 GHz up, 12\.5 GHz down\.$/;
  assert.match(rendered(2), q3); assert.match(rendered(2, { txElDeg: 90 }), q3);
  const top = budget(setup(2, { txElDeg: 90 })); assert.equal(top.upPathDb.toFixed(1), '206.6'); assert.match(rendered(2, { txElDeg: 90 }), /Uplink path loss in The budget box reads −206\.6 dB at 90°/);
  // Experiment 5: 3 dB less SFD is 3 dB less input backoff.
  const q5 = /at −88\.0 dBW\/m², Input backoff reads 6\.8 dB\. Lower Saturated flux density by 3 dB, to −91\.0 dBW\/m²\. What will Input backoff read\?$/;
  assert.match(rendered(4), q5); assert.match(rendered(4, { sfdDbWm2: -91 }), q5);
  assert.equal(budget(setup(4, { sfdDbWm2: -91 })).iboDb.toFixed(1), '3.8');
});

test('values the screen does not show are framed as the model’s, and the rest say where they show', () => {
  for (const k of [3, 5, 9]) assert.match(rendered(k), /the model gives the/i, `experiment ${k + 1}`);
  assert.match(rendered(5), /the model puts the pink dashed line/); assert.match(rendered(5), /In the model, that leaves a downlink C\/N of/);
  assert.doesNotMatch(rendered(2), /km/);
  const b = budget(setup(10)); assert.ok(backoffNote(b, backoffCurve(b.p)).startsWith('Best Es/N0 is 17.7 dB at 6.0 dB input backoff.'));
  assert.match(rendered(10), /the note under the plot reads Best Es\/N0 is 17\.7 dB at 6\.0 dB input backoff\./);
  assert.match(rendered(6), /Each spotlit C\/N0 row in The budget box, less 67\.0 dB for the 5\.0 Msym\/s symbol rate/);
  for (const id of ['row:cn0Up', 'row:cn0Down', 'row:cim0', 'row:dist0']) assert.ok(LESSONS[6].show.includes(id), id);
  // Concept words Task 6 will look for.
  assert.match(rendered(0), /EIRP/); for (const k of [0, 8, 11]) assert.match(rendered(k), /link margin/i, `experiment ${k + 1}`);
  assert.ok(!LESSONS[9].uses.includes('link-margin'), 'experiment 10 no longer talks about margin');
});

test('the live branches read right once the learner strays', () => {
  assert.match(rendered(4, { otherCarriers: 0 }), /this carrier drives the tube alone/); assert.doesNotMatch(rendered(4, { otherCarriers: 0 }), /each other carrier/);
  assert.match(rendered(4, { txPowerW: 400 }), /past saturation/);
  assert.match(rendered(6, { otherCarriers: 0 }), /no other carrier, so no intermodulation/); assert.doesNotMatch(rendered(6, { otherCarriers: 0 }), /intermodulation \d/);
  assert.match(rendered(8, { downRainDb: 0 }), /Tsys stays at 110 K/); assert.match(rendered(8, { upRainDb: 4 }), /here 4\.0 dB, and Uplink C\/N0 reads 85\.3 dB-Hz/);
  assert.match(rendered(10, { otherCarriers: 5, sfdDbWm2: -100 }), /no reachable point/);
  assert.match(rendered(11, { downRainDb: 15 }), /reads none/);
  assert.match(rendered(9, { txDishM: 0.6 }), /costs less per degree/); assert.match(rendered(9), /costs more per degree/);
});

// The setup and each stray the live-branch test reads, plus the backoff peak at the plot's edge.
const BRANCHES = [{}, { otherCarriers: 0 }, { txPowerW: 400 }, { downRainDb: 0 }, { upRainDb: 4 }, { otherCarriers: 5, sfdDbWm2: -100 }, { rxPointDeg: 1.5, downRainDb: 15 }, { downRainDb: 15 }, { txDishM: 0.6 }];
// With no other carrier, nothing shares the transponder and nothing intermodulates, so the text need not name either.
const ABSENT = (change) => (change.otherCarriers === 0 ? ['shared-transponder', 'intermodulation'] : []);
test('every concept an experiment uses appears in the experiment text, in every branch', () => {
  assert.match(rendered(10, BRANCHES[6]), /at the edge of the Choosing a backoff box/);
  for (const k of [4, 10]) assert.doesNotMatch(rendered(k, { otherCarriers: 0 }), /shared transponder|intermodulation/, `experiment ${k + 1} alone`);
  assert.match(rendered(10, { otherCarriers: 0 }), /Toward saturation, nonlinear distortion outgrows the uplink’s gain./);
  const named = (name) => new RegExp(`(?<!\\w)${name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}s?(?!\\w)`, 'i'); // by CONCEPTS[id].name, case-insensitive
  LESSONS.forEach((l, k) => { for (const change of BRANCHES) for (const id of l.uses.filter((x) => !ABSENT(change).includes(x))) { assert.ok(CONCEPTS[id], `unknown concept ${id}`); assert.match(rendered(k, change), named(CONCEPTS[id].name), `experiment ${k + 1} ${JSON.stringify(change)} uses ${id}`); } });
});

// Every number an experiment states, each checked against the model under that experiment's own setup.
const t = (v, d = 1) => v.toFixed(d).replace('-', '−'), r1 = (v) => +v.toFixed(1), dt = (a, b) => t(r1(a) - r1(b)), dbm = (v) => t(r1(v) + 30);
const PINS = [
  (b) => [`${b.p.otherCarriers} other carrier shares`, `Es/N0 reads ${t(b.esN0Db)} dB`, `${b.p.modcod}, the Carrier box’s MODCOD`, `needs ${t(b.needDb)} dB`, `the link margin, reads ${t(b.marginDb)} dB`, 'SatLab-1'],
  (b) => { const big = budget({ ...b.p, txDishM: 7.6 });
    assert.equal(b.p.txDishM, 3.8); assert.equal(b.p.txPowerW, 20);
    return ['Learn step 2', `${b.p.txPowerW} W at the HPA is ${t(b.txPowerDbw)} dBW`, `reads −${t(b.p.txLossDb)} dB`, `the ${t(b.p.txDishM)} m dish adds ${t(b.txGainDbi)} dBi`, `reads ${t(b.eirpUpDbw)} dBW`,
      `The 7.6 m dish gives ${t(big.txGainDbi)} dBi against the 3.8 m dish’s ${t(b.txGainDbi)} dBi, ${dt(big.txGainDbi, b.txGainDbi)} dB more`, '6 dB', 'at 3.8 m', `7.6 m dish’s ${t(big.eirpUpDbw)} dBW`]; },
  (b) => { assert.equal(b.p.upMHz, 14250); assert.equal(b.p.downMHz, 12500);
    assert.equal(b.p.txElDeg, b.p.rxElDeg);
    return ['Learn step 3', `reads −${t(b.upPathDb)} dB at ${b.p.txElDeg}°`, `Atmosphere and rain −${t(b.upAtmDb)} dB`, `reads −${t(b.downPathDb)} dB at ${b.p.rxElDeg}°`, `at ${b.p.txElDeg}° on both`, `reads ${dt(b.upPathDb, b.downPathDb)} dB more`, '90°', `down to −${t(b.downPathDb)} dB`, '14.25 GHz', '12.5 GHz']; },
  (b) => ['Learn step 7', `reads ${t(b.gtDbK)} dB/K`, `the model gives the ${t(b.p.rxDishM)} m dish`, `${t(b.rxGainDbi)} dBi`, `${Math.round(b.tsysK)} K`, `Satellite box, reads ${t(b.p.satGtDb)} dB/K, ${dt(b.gtDbK, b.p.satGtDb)} dB below`, 'Learn step 9',
    `Uplink C/N0 reads ${t(b.cn0UpDbHz)} dB-Hz`, `Downlink C/N0 ${t(b.cn0DownDbHz)} dB-Hz`],
  (b) => { const low = budget({ ...b.p, sfdDbWm2: b.p.sfdDbWm2 - 3 });
    assert.equal(dt(b.iboDb, low.iboDb), '3.0');
    return ['Learn step 4', `${t(b.p.sfdDbWm2)} dBW/m² in the Satellite box`, `Saturated EIRP, ${t(b.p.satEirpDbw)} dBW`, 'Learn step 15', `${b.p.otherCarriers} other carrier`, `${t(b.neighborEirpDbw)} dBW for each other carrier`,
      `Input backoff reads ${t(b.iboDb)} dB and Output backoff ${t(b.oboDb)} dB`, `reads ${t(b.eirpDownDbw)} dBW for this carrier`, `at ${t(b.p.sfdDbWm2)} dBW/m², Input backoff reads ${t(b.iboDb)} dB`, 'by 3 dB', `to ${t(low.p.sfdDbWm2)} dBW/m²`]; },
  (b) => ['Learn step 5', 'Learn step 6', `${t(b.eirpDownDbw)} dBW of Downlink EIRP`, `Downlink path loss in The budget box reads −${t(b.downPathDb)} dB`, `Atmosphere and rain −${t(b.downAtmDb)} dB`, `The model gives the ${t(b.p.rxDishM)} m dish ${t(b.rxGainDbi)} dBi`,
    `reads ${t(b.rxCarrierDbw)} dBW, about ${dbm(b.rxCarrierDbw)} dBm`, `at ${t(b.noiseInRsDbw)} dBW, about ${dbm(b.noiseInRsDbw)} dBm`, `Tsys ${Math.round(b.tsysK)} K`, `${t(b.p.rsMsps)} Msym/s`, `downlink C/N of ${t(b.cn0DownDbHz - 10 * Math.log10(b.p.rsMsps * 1e6))} dB`],
  (b) => { const rs = 10 * Math.log10(b.p.rsMsps * 1e6), [up, down, im, dist] = [b.cn0UpDbHz, b.cn0DownDbHz, b.cim0DbHz, b.distortion0DbHz].map((v) => r1(v) - r1(rs)); // the C/N0 row reading less the symbol rate's dB
    assert.equal(b.limitedBy, 'Downlink'); assert.ok(r1(up) - r1(down) < 3, 'the uplink and downlink are within 3 dB');
    return ['Learn step 10', `${b.p.otherCarriers} other carrier`, `less ${t(rs)} dB`, `${t(b.p.rsMsps)} Msym/s`, `the uplink ${t(up)} dB`, `downlink ${t(down)} dB`, `intermodulation ${t(im)} dB`, `nonlinear distortion ${t(dist)} dB`, `reads ${t(b.esN0Db)} dB`, '3 dB']; },
  (b) => { assert.ok(b.analyzerCnDb > b.cnOccupiedDb); // the text says the analyzer's C/N reads higher
    return ['As in Learn step 12', `C/N0 reads ${t(b.cn0DbHz)} dB-Hz`, `occupied bandwidth reads ${t(b.cnOccupiedDb)} dB`, `about ${t(b.analyzerDeltaDb)} dB`, '10·log10(10^(reading/10) − 1)', `gives ${t(b.analyzerCnDb)} dB`,
      `Es/N0 reads ${t(b.esN0Db)} dB`, `Eb/N0 ${t(b.ebN0Db)} dB`, `Expected MER ${t(b.merDb)} dB`]; },
  (b) => ['Learn step 13', `${t(b.p.downRainDb)} dB of Downlink rain`, `from ${b.p.rxTempK} K to ${Math.round(b.tsysK)} K`, `Margin in the Result panel reads ${t(b.marginDb)} dB`, `survives reads ${t(rainMarginDb(b.p))} dB`],
  (b) => { const pt = pointingToleranceDeg(b.p), tx = budget({ ...b.p, txPointDeg: 0.1 });
    assert.ok(tx.txPointLossDb > 0.05);
    return ['Learn step 14', `the model gives the ${t(b.p.rxDishM)} m receive dish`, `${t(b.rxBeamDeg, 2)}° beamwidth`, `At ${t(b.p.rxPointDeg, 2)}°`, `reads −${t(b.rxPointLossDb)} dB`, '1 dB loss', `reads ${t(pt.oneDbDeg, 2)}°`, `The model gives the ${t(b.p.txDishM)} m transmit dish`, `${t(b.txBeamDeg, 2)}° beamwidth`, 'to 0.10°']; },
  (b) => { const c = backoffCurve(b.p);
    assert.ok(c.best && !c.bestAtEdge); assert.ok(c.rows.at(-1).iboDb < 21.5, 'the other carrier alone caps the plot, so the shaded area shows');
    return ['Learn step 16', `${b.p.txPowerW} W`, `${b.p.otherCarriers} other carrier`, `Input backoff reads ${t(b.iboDb)} dB`, `Es/N0 ${t(b.esN0Db)} dB`, `reads Best Es/N0 is ${t(c.best.esN0)} dB at ${t(c.best.iboDb)} dB input backoff`]; },
  (b) => { const pick = bestModcod(b.p);
    assert.equal(pick, '32APSK 3/4'); assert.ok(MODCODS[pick] > MODCODS[b.p.modcod]);
    return ['Learn step 11', `${b.p.modcod} in the Carrier box`, `needs ${t(b.needDb)} dB`, `leaves a link margin of ${t(b.marginDb)} dB`, `carries ${t(b.mbps)} Mbit/s`, '1 dB spare', `reads ${pick}`, `carry ${t(budget({ ...b.p, modcod: pick }).mbps)} Mbit/s`, 'only 1 dB']; },
];
test('every number an experiment states is pinned to the model', () => {
  LESSONS.forEach((_, k) => {
    let text = rendered(k);
    const pins = PINS[k](budget(setup(k)));
    for (const p of pins) assert.ok(text.includes(p), `experiment ${k + 1} says ${p}\n${text}`);
    for (const p of [...pins].sort((a, b) => b.length - a.length)) text = text.split(p).join('');
    assert.doesNotMatch(text.replace(/\b(Es|Eb|C)\/N0\b|C\/IM0|C\/D0|Ku-band/g, ''), /\d/, `experiment ${k + 1}: ${text}`);
  });
});
