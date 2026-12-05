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
  for (const [k, n] of [[1, 2], [2, 3], [3, 7], [4, 4], [5, 5], [6, 10], [8, 13], [9, 14], [10, 16], [11, 11]]) assert.match(rendered(k), new RegExp(`Learn step ${n}\\b`), `experiment ${k + 1}`);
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
  assert.match(rendered(5), /the pink dashed line, Noise at the receiver, reads −141\.2 dBW/); assert.doesNotMatch(rendered(5), /the noise in/);
  assert.match(rendered(7), /the noise floor/); assert.doesNotMatch(rendered(7), /several views of quality/);
  // The two C/N readings differ, and the text says why.
  assert.match(rendered(7), /occupied bandwidth 16\.6 dB[^]*gives 17\.9 dB\. 17\.9 dB is higher than C\/N, occupied bandwidth, because the marker sees only the carrier’s top, not the roll-off, the carrier’s power spread over the occupied bandwidth, nor the tube’s warp\./);
  assert.match(rendered(10), /spectral regrowth rises beside the carrier, as in the Mixer Lab/); assert.match(rendered(0), /1 other carrier shares the transponder/);
 assert.match(rendered(7), /MER, measured from the received symbols, sees the warp\./); assert.match(rendered(7), /\(C\+N\)\/N/);
  assert.match(rendered(8), /Uplink rain, in the Transmit site box/);
  assert.match(rendered(9), /Pointing error in the Transmit site box/);
  assert.match(rendered(11), /Fastest MODCOD with 1 dB spare/); assert.match(rendered(11), /have the modem step down to a slower MODCOD during a fade/);
  assert.match(rendered(6), /intermodulation/); assert.match(rendered(6), /nonlinear distortion/i);
});

// Each Try ends in one question, and the question keeps the setup's numbers once the learner makes the change.
test('each Try ends in one question that the Calculator answers, frozen at the setup', () => {
  for (const k of [1, 2, 3, 4, 8, 9, 10]) { const t = rendered(k); assert.match(t, /Try this yourself: [^?]*\?/, `experiment ${k + 1}`); assert.equal(t.split('?').length, 2, `experiment ${k + 1}`); }
  for (const k of [1, 3, 4, 8]) assert.match(rendered(k), /\?$/, `experiment ${k + 1}`); // experiment 3 names the frequencies after the question
  // Experiment 2: some Power at the HPA on the 3.8 m dish reads the 7.6 m dish's Uplink EIRP.
  const q2 = /what is the lowest Power at the HPA that gives the 7\.6 m dish’s 70\.7 dBW of Uplink EIRP\?$/; // 73 W, as 72 W reads 70.6 dBW
  assert.match(rendered(1), q2); assert.match(rendered(1, { txPowerW: 74 }), q2);
  assert.equal(budget(setup(1, { txDishM: 7.6 })).eirpUpDbw.toFixed(1), '70.7');
  assert.deepEqual([72, 73, 74, 75].map((w) => budget(setup(1, { txPowerW: w })).eirpUpDbw.toFixed(1)), ['70.6', '70.7', '70.7', '70.8']);
  // Experiment 3: at the setup both paths are the same length, and even straight overhead the uplink loses more than the downlink did.
  const same = budget(setup(2)); assert.equal(same.upRangeKm, same.downRangeKm);
  const q3 = /at 35° on both Elevation sliders, the paths are the same length, yet Uplink path loss reads 1\.2 dB more\. Raise Transmit site Elevation to 90°\. Will Uplink path loss come down to −206\.0 dB\? Then compare the frequencies: 14\.25 GHz up, 12\.5 GHz down\.$/;
  assert.match(rendered(2), q3); assert.match(rendered(2, { txElDeg: 90 }), q3);
  const top = budget(setup(2, { txElDeg: 90 })); assert.equal(top.upPathDb.toFixed(1), '206.6'); assert.match(rendered(2, { txElDeg: 90 }), /Uplink path loss in The budget box reads −206\.6 dB at 90°/);
  // Experiment 5: 3 dB less SFD is 3 dB less input backoff.
  const q5 = /press Reset this step, so Input backoff reads 6\.8 dB\. Lower Saturated flux density by 3 dB, to −91\.0 dBW\/m²\. What will Input backoff read\?$/;
  assert.match(rendered(4), q5); assert.match(rendered(4, { sfdDbWm2: -91 }), q5); assert.match(rendered(4, { otherCarriers: 5, txPowerW: 400 }), q5);
  assert.equal(budget(setup(4, { sfdDbWm2: -91 })).iboDb.toFixed(1), '3.8');
  // Experiment 4: the C/N0 rows come closest at 2.5 dB/K of Satellite G/T, 88.8 against 88.7 dB-Hz.
  const q4 = /Try this yourself: Uplink C\/N0 reads 89\.3 dB-Hz, 0\.6 dB above Downlink C\/N0’s 88\.7 dB-Hz\. Lower Satellite G\/T in the Satellite box until the two C\/N0 rows come closest\. What will Satellite G\/T read\?$/;
  assert.match(rendered(3), q4); assert.match(rendered(3, { satGtDb: 2.5 }), q4); assert.doesNotMatch(rendered(3), /Receive G\/T slider|Satellite box’s Receive G\/T/);
  const gap = (g) => { const x = budget(setup(3, { satGtDb: g })); return Math.abs(+x.cn0UpDbHz.toFixed(1) - +x.cn0DownDbHz.toFixed(1)); };
  assert.equal([...Array(31)].map((_, i) => -5 + i / 2).reduce((a, g) => (gap(g) < gap(a) ? g : a)), 2.5);
  // Experiment 9: 3 dB of uplink rain takes Margin from 2.5 dB to 0.1 dB and leaves Receive G/T at 17.8 dB/K.
  const q9 = /Try this yourself: at 0\.0 dB of Uplink rain, Margin, the link margin, reads 2\.5 dB\. Set Uplink rain to 3\.0 dB\. Will Margin fall, and will Receive G\/T move\?$/;
  assert.match(rendered(8), q9); assert.match(rendered(8, { upRainDb: 3 }), q9);
  const wet = budget(setup(8, { upRainDb: 3 })); assert.equal(wet.marginDb.toFixed(1), '0.1'); assert.equal(wet.gtDbK.toFixed(1), budget(setup(8)).gtDbK.toFixed(1));
  // Experiment 10: 0.10° on the transmit dish costs 0.9 dB, less than the receive dish's 1.1 dB at 0.40°.
  const q10 = /Try this yourself: which costs more, 0\.10° on the transmit dish or 0\.40° on the receive dish\? Set the transmit Pointing error to 0\.10° and read Transmit pointing loss\.$/;
  assert.match(rendered(9), q10); assert.match(rendered(9, { txPointDeg: 0.1 }), q10);
  assert.equal(budget(setup(9, { txPointDeg: 0.1 })).txPointLossDb.toFixed(1), '0.9'); assert.equal(budget(setup(9)).rxPointLossDb.toFixed(1), '1.1');
  // Experiment 11: with 3 other carriers the dot moves left to 3.0 dB and Best Es/N0 falls to 14.5 dB, and about 35 W puts the dashed line on the dot.
  const q11 = /Try this yourself: the dot in the Choosing a backoff box sits at 6\.0 dB input backoff and Best Es\/N0 is 17\.7 dB\. Set Other carriers, in the Satellite box, to 3\. Will the dot move left or right, and Best Es\/N0 rise or fall\? Then lower Power at the HPA to put the dashed line on the dot\.$/;
  for (const change of [{}, { otherCarriers: 3 }, { otherCarriers: 3, txPowerW: 35 }]) assert.match(rendered(10, change), q11);
  const three = backoffCurve(setup(10, { otherCarriers: 3 })).best; assert.deepEqual([three.iboDb.toFixed(1), three.esN0.toFixed(1)], ['3.0', '14.5']);
  assert.equal(budget(setup(10, { otherCarriers: 3, txPowerW: 35 })).iboDb.toFixed(1), '3.0');
});

test('values the screen does not show are framed as the model’s, and the rest say where they show', () => {
  for (const k of [3, 9]) assert.match(rendered(k), /the model gives the/i, `experiment ${k + 1}`);
  assert.doesNotMatch(rendered(5), /the model|In the model/); assert.match(rendered(5), /the 42\.2 dBi rise from the At dish point to the After antenna point is the 1\.2 m dish’s antenna gain/);
  assert.doesNotMatch(rendered(2), /km/);
  const b = budget(setup(10)); assert.ok(backoffNote(b, backoffCurve(b.p)).startsWith('Best Es/N0 is 17.7 dB at 6.0 dB input backoff.'));
  assert.match(rendered(10), /sits at 6\.0 dB input backoff and Best Es\/N0 is 17\.7 dB\./);
  assert.match(rendered(6), /Each spotlit per-hertz row in The budget box, less 67\.0 dB, the 5\.0 Msym\/s symbol rate in dB-Hz as in Learn step 10, gives that source’s C\/N alone: Uplink C\/N0 22\.3 dB, Downlink C\/N0 21\.7 dB, Intermodulation C\/IM0 24\.6 dB and Nonlinear distortion C\/D0 26\.6 dB\./);
  assert.match(rendered(6, { otherCarriers: 0 }), /Uplink C\/N0 [\d.]+ dB, Downlink C\/N0 [\d.]+ dB and Nonlinear distortion C\/D0/); assert.match(rendered(6), /This is Learn step 10’s sum with 1 other carrier added, which adds intermodulation\./);
  assert.match(rendered(11), /At 32APSK 3\/4, Margin would read 4\.1 dB, and Downlink rain it survives 3\.8 dB, against 6\.3 dB at 16APSK 3\/4\. The faster the MODCOD, the less rain the link rides out\./);
  assert.match(rendered(11, { modcod: '32APSK 3/4' }), /At 32APSK 3\/4, Margin reads 4\.1 dB, and Downlink rain it survives reads 3\.8 dB, against 6\.3 dB at 16APSK 3\/4\./);
  assert.doesNotMatch(rendered(11, { downRainDb: 15 }), /At |rides out/); assert.ok(LESSONS[11].show.includes('rRain')); assert.ok(LESSONS[8].show.includes('row:rxGt'));
  assert.match(rendered(8), /falls from 21\.8 dB\/K to 17\.8 dB\/K/); assert.ok(LESSONS[10].show.includes('otherCarriers') && !LESSONS[10].show.includes('row:eirpOther'));
  for (const id of ['row:cn0Up', 'row:cn0Down', 'row:cim0', 'row:dist0']) assert.ok(LESSONS[6].show.includes(id), id);
  // Concept words Task 6 will look for.
  assert.match(rendered(0), /EIRP/); for (const k of [0, 8, 11]) assert.match(rendered(k), /link margin/i, `experiment ${k + 1}`);
  assert.ok(!LESSONS[9].uses.includes('link-margin'), 'experiment 10 no longer talks about margin');
});

test('the live branches read right once the learner strays', () => {
  assert.match(rendered(4, { otherCarriers: 0 }), /this carrier drives the tube alone/); assert.doesNotMatch(rendered(4, { otherCarriers: 0 }), /each other carrier/);
  assert.match(rendered(4, { txPowerW: 400 }), /past saturation/);
  assert.match(rendered(6, { otherCarriers: 0 }), /no other carrier, so no intermodulation/); assert.doesNotMatch(rendered(6, { otherCarriers: 0 }), /intermodulation \d/);
  assert.match(rendered(8, { downRainDb: 0 }), /Tsys stays at 110 K/); assert.match(rendered(8, { upRainDb: 4 }), /lowers Uplink C\/N0, here to 85\.3 dB-Hz, but/);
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
  assert.match(rendered(10, { otherCarriers: 0 }), /Toward saturation, nonlinear distortion grows faster than the uplink improves\./);
  const named = (name) => new RegExp(`(?<!\\w)${name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}s?(?!\\w)`, 'i'); // by CONCEPTS[id].name, case-insensitive
  LESSONS.forEach((l, k) => { for (const change of BRANCHES) for (const id of l.uses.filter((x) => !ABSENT(change).includes(x))) { assert.ok(CONCEPTS[id], `unknown concept ${id}`); assert.match(rendered(k, change), named(CONCEPTS[id].name), `experiment ${k + 1} ${JSON.stringify(change)} uses ${id}`); } });
});

// Every number an experiment states, each checked against the model under that experiment's own setup.
const t = (v, d = 1) => v.toFixed(d).replace('-', '−'), r1 = (v) => +v.toFixed(1), dt = (a, b) => t(r1(a) - r1(b)), dbm = (v) => t(r1(v) + 30);
const PINS = [
  (b) => [`${b.p.otherCarriers} other carrier shares`, `Es/N0 reads ${t(b.esN0Db)} dB`, `${b.p.modcod}, the Carrier box’s MODCOD`, `Needed reads ${t(b.needDb)} dB`, `the link margin, reads ${t(b.marginDb)} dB`, 'SatLab-1'],
  (b) => { const big = budget({ ...b.p, txDishM: 7.6 });
    assert.equal(b.p.txDishM, 3.8); assert.equal(b.p.txPowerW, 20);
    return ['Learn step 2', `${b.p.txPowerW} W at the HPA is ${t(b.txPowerDbw)} dBW`, `reads −${t(b.p.txLossDb)} dB`, `the ${t(b.p.txDishM)} m dish adds ${t(b.txGainDbi)} dBi`, `reads ${t(b.eirpUpDbw)} dBW`,
      `The 7.6 m dish gives ${t(big.txGainDbi)} dBi against the 3.8 m dish’s ${t(b.txGainDbi)} dBi, ${dt(big.txGainDbi, b.txGainDbi)} dB more`, '6 dB', 'at 3.8 m', `7.6 m dish’s ${t(big.eirpUpDbw)} dBW`]; },
  (b) => { assert.equal(b.p.upMHz, 14250); assert.equal(b.p.downMHz, 12500);
    assert.equal(b.p.txElDeg, b.p.rxElDeg);
    return ['Learn step 3', `reads −${t(b.upPathDb)} dB at ${b.p.txElDeg}°`, `Atmosphere and rain −${t(b.upAtmDb)} dB`, `reads −${t(b.downPathDb)} dB at ${b.p.rxElDeg}°`, `at ${b.p.txElDeg}° on both`, `reads ${dt(b.upPathDb, b.downPathDb)} dB more`, '90°', `down to −${t(b.downPathDb)} dB`, '14.25 GHz', '12.5 GHz']; },
  (b) => ['Learn step 7', `reads ${t(b.gtDbK)} dB/K`, `the model gives the ${t(b.p.rxDishM)} m dish`, `${t(b.rxGainDbi)} dBi`, `Tsys of ${Math.round(b.tsysK)} K`, `Satellite G/T in The budget box, ${t(b.p.satGtDb)} dB/K`, 'Learn step 9',
    `Uplink C/N0 reads ${t(b.cn0UpDbHz)} dB-Hz, ${dt(b.cn0UpDbHz, b.cn0DownDbHz)} dB above Downlink C/N0’s ${t(b.cn0DownDbHz)} dB-Hz`],
  (b) => { const low = budget({ ...b.p, sfdDbWm2: b.p.sfdDbWm2 - 3 });
    assert.equal(dt(b.iboDb, low.iboDb), '3.0');
    return ['Learn step 4', `${t(b.p.sfdDbWm2)} dBW/m² in the Satellite box`, `Saturated EIRP, ${t(b.p.satEirpDbw)} dBW`, 'Learn step 15', `${b.p.otherCarriers} other carrier`, `${t(b.neighborEirpDbw)} dBW for each other carrier`,
      `Input backoff reads ${t(b.iboDb)} dB and Output backoff ${t(b.oboDb)} dB`, `reads ${t(b.eirpDownDbw)} dBW for this carrier`, `so Input backoff reads ${t(b.iboDb)} dB`, 'by 3 dB', `to ${t(low.p.sfdDbWm2)} dBW/m²`]; },
  (b) => ['Learn step 5', 'Learn step 6', `${t(b.eirpDownDbw)} dBW of Downlink EIRP`, `Downlink path loss in The budget box reads −${t(b.downPathDb)} dB`, `Atmosphere and rain −${t(b.downAtmDb)} dB`, `the ${t(b.rxGainDbi)} dBi rise`, `the ${t(b.p.rxDishM)} m dish’s antenna gain`,
    `reads ${t(b.rxCarrierDbw)} dBW, about ${dbm(b.rxCarrierDbw)} dBm`, `reads ${t(b.noiseInRsDbw)} dBW, about ${dbm(b.noiseInRsDbw)} dBm`, `Tsys ${Math.round(b.tsysK)} K`, `${t(b.p.rsMsps)} Msym/s`, `downlink C/N of ${t(b.cn0DownDbHz - 10 * Math.log10(b.p.rsMsps * 1e6))} dB`],
  (b) => { const rs = 10 * Math.log10(b.p.rsMsps * 1e6), [up, down, im, dist] = [b.cn0UpDbHz, b.cn0DownDbHz, b.cim0DbHz, b.distortion0DbHz].map((v) => r1(v) - r1(rs)); // the C/N0 row reading less the symbol rate's dB
    assert.equal(b.limitedBy, 'Downlink'); assert.ok(r1(up) - r1(down) < 3, 'the uplink and downlink are within 3 dB');
    return ['Learn step 10', `${b.p.otherCarriers} other carrier`, `less ${t(rs)} dB`, `${t(b.p.rsMsps)} Msym/s`, `Uplink C/N0 ${t(up)} dB`, `Downlink C/N0 ${t(down)} dB`, `Intermodulation C/IM0 ${t(im)} dB`, `Nonlinear distortion C/D0 ${t(dist)} dB`, `reads ${t(b.esN0Db)} dB`, '3 dB']; },
  (b) => { assert.ok(b.analyzerCnDb > b.cnOccupiedDb); // the text says the analyzer's C/N reads higher
    return [`C/N0 reads ${t(b.cn0DbHz)} dB-Hz`, `occupied bandwidth ${t(b.cnOccupiedDb)} dB`, 'Lab 1', `about ${t(b.analyzerDeltaDb)} dB`, '10·log10(10^(reading/10) − 1)', `gives ${t(b.analyzerCnDb)} dB. ${t(b.analyzerCnDb)} dB is higher`,
      `Es/N0 reads ${t(b.esN0Db)} dB`, `Eb/N0 ${t(b.ebN0Db)} dB`, `Expected MER ${t(b.merDb)} dB`]; },
  (b) => ['Learn step 13', `${t(b.p.downRainDb)} dB of Downlink rain`, `from ${b.p.rxTempK} K, the clear-sky System temperature, to ${Math.round(b.tsysK)} K`, `falls from ${t(budget({ ...b.p, downRainDb: 0 }).gtDbK)} dB/K to ${t(b.gtDbK)} dB/K`,
    `survives, in the Result panel, reads ${t(rainMarginDb(b.p))} dB`, `at ${t(b.p.upRainDb)} dB of Uplink rain, Margin, the link margin, reads ${t(b.marginDb)} dB`, 'to 3.0 dB'],
  (b) => { const pt = pointingToleranceDeg(b.p), tx = budget({ ...b.p, txPointDeg: 0.1 });
    assert.ok(tx.txPointLossDb > 0.05);
    return ['Learn step 14', `the model gives the ${t(b.p.rxDishM)} m receive dish`, `${t(b.rxBeamDeg, 2)}° beamwidth`, `At ${t(b.p.rxPointDeg, 2)}°`, `reads −${t(b.rxPointLossDb)} dB`, '1 dB loss', `reads ${t(pt.oneDbDeg, 2)}° for the receive dish`, `The model gives the ${t(b.p.txDishM)} m transmit dish`, `${t(b.txBeamDeg, 2)}° beamwidth`, '0.10°', `${t(b.p.rxPointDeg, 2)}° on the receive dish`]; },
  (b) => { const c = backoffCurve(b.p);
    assert.ok(c.best && !c.bestAtEdge); assert.ok(c.rows.at(-1).iboDb < 21.5, 'the other carrier alone caps the plot, so the shaded area shows');
    return ['Learn step 16', `${b.p.txPowerW} W`, `${b.p.otherCarriers} other carrier`, `sits at ${t(c.best.iboDb)} dB input backoff and Best Es/N0 is ${t(c.best.esN0)} dB`, 'to 3']; },
  (b) => { const pick = bestModcod(b.p), pb = budget({ ...b.p, modcod: pick });
    assert.equal(pick, '32APSK 3/4'); assert.ok(MODCODS[pick] > MODCODS[b.p.modcod]);
    return ['Learn step 11', `${b.p.modcod} in the Carrier box`, `needs ${t(b.needDb)} dB`, `leaves a link margin of ${t(b.marginDb)} dB`, `carries ${t(b.mbps)} Mbit/s`, '1 dB spare', `reads ${pick}`, `carry ${t(pb.mbps)} Mbit/s`, `At ${pick}, Margin would read ${t(pb.marginDb)} dB`, `survives ${t(rainMarginDb(pb.p))} dB, against ${t(rainMarginDb(b.p))} dB at ${b.p.modcod}`]; },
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
