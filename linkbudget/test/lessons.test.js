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
// The card's parts as one text: What's happening, Do, then What you'll see.
const rendered = (k, change = {}) => { const b = budget(setup(k, change)); return ['what', 'do', 'after'].map((p) => LESSONS[k][p]?.({ b })).filter(Boolean).join(' '); };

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
  assert.doesNotMatch(rendered(1), /adds 6 dB/); assert.match(rendered(0), /Learn had no other carrier, so the numbers differ\. Other labs use simpler models of SatLab-1\.$/);
  assert.match(rendered(0, { otherCarriers: 0 }), /reads 9\.0 dB, Es\/N0 less Needed before rounding\. Other labs use simpler models of SatLab-1, so their numbers differ\.$/);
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
  assert.match(rendered(5), /^[^]*Thermal noise, the pink dashed line named Noise at the receiver in the legend, reads −141\.2 dBW, about −111\.2 dBm, from Tsys 110 K in 5\.0 MHz, the symbol rate\./); assert.doesNotMatch(rendered(5), /the noise in|symbol bandwidth/);
  assert.ok(!LESSONS[5].show.includes('row:rxGt'), 'experiment 6 does not ring Receive G/T, which experiment 4 teaches');
  assert.doesNotMatch(rendered(7), /the noise floor|several views of quality/); // the noise floor is the analyzer screen's, not this page's
  // One reason per C/N: Es/N0 is the C/N in the symbol rate, occupied bandwidth adds the roll-off's noise, and the analyzer counts the warp as carrier.
  assert.equal(rendered(7), 'The Result panel’s C/N0, 84.3 dB-Hz, matches Total C/N0 in The budget box. Es/N0 reads 17.4 dB, the C/N in 5.0 MHz, as in Learn step 10. C/N, occupied bandwidth reads 16.6 dB, lower because channel power also counts noise in the roll-off. The Lab 1 analyzer, not on this page, would find a C/N of 17.9 dB, above Es/N0 because the analyzer counts the tube’s warp, which sits under the carrier, as carrier, not noise. Eb/N0 reads 12.6 dB, per data bit, as 16APSK 3/4 carries 3 data bits per symbol. Expected MER reads 17.0 dB, below Es/N0 because every real modem adds a little noise.');
  assert.match(rendered(7, { modcod: 'QPSK 1/2' }), /as QPSK 1\/2 carries 1 data bit per symbol\./);
  assert.match(rendered(10), /Past saturation, output stops rising, MER falls, and spectral regrowth rises, as the Mixer Lab shows\. /); assert.doesNotMatch(rendered(10), /Signs of overdrive|as in the Mixer Lab/); assert.match(rendered(0), /One other carrier shares the transponder/);
  assert.doesNotMatch(rendered(7), /\(C\+N\)\/N|log10/);
  // Deep in rain the warp and the modem's own noise vanish at one decimal, so the analyzer's C/N and MER read the same as Es/N0.
  const deep = budget(setup(7, { downRainDb: 15 })); assert.deepEqual([deep.analyzerCnDb, deep.esN0Db, deep.merDb].map((v) => v.toFixed(1)), ['1.3', '1.3', '1.3']);
  assert.match(rendered(7, { downRainDb: 15 }), /Es\/N0 reads 1\.3 dB[^]*a C\/N of 1\.3 dB, equal to Es\/N0 as the tube’s warp is too small to show\.[^]*Expected MER reads 1\.3 dB, the same as Es\/N0, as the modem’s small noise barely shows\.$/);
  assert.match(rendered(8), /Uplink rain, in the Transmit site box/);
  assert.match(rendered(9), /Pointing error in the Transmit site box/);
  assert.match(rendered(11), /Fastest MODCOD with 1 dB spare/); assert.match(rendered(11), /have the modem step down to a slower MODCOD\. Try this yourself/);
  assert.match(rendered(6), /intermodulation/); assert.match(rendered(6), /nonlinear distortion/i);
});

// Each Try ends in one question, and the question keeps the setup's numbers once the learner makes the change.
test('each Try ends in one question that the Calculator answers, frozen at the setup', () => {
  for (const k of [1, 2, 3, 4, 8, 9, 10, 11]) { const t = rendered(k); assert.match(t, /Try this yourself: [^?]*\?/, `experiment ${k + 1}`); assert.equal(t.split('?').length, 2, `experiment ${k + 1}`); }
  for (const k of [1, 3, 4, 8, 9, 11]) assert.match(rendered(k), /\?$/, `experiment ${k + 1}`); // experiment 3 names the frequencies after the question
  // Experiment 2: some Power at the HPA on the 3.8 m dish reads the 7.6 m dish's Uplink EIRP.
  const q2 = /at 3\.8 m, Waveguide loss at 1\.0 dB and Pointing error at 0\.00°, about what Power at the HPA gives the 7\.6 m dish’s 70\.7 dBW of Uplink EIRP\?$/; // 73 W on screen, 74 W by the dB sum: both read 70.7 dBW
  assert.match(rendered(1), q2); assert.match(rendered(1, { txPowerW: 74 }), q2); assert.match(rendered(1, { txPointDeg: 0.2 }), q2);
  assert.equal(budget(setup(1, { txDishM: 7.6 })).eirpUpDbw.toFixed(1), '70.7');
  assert.deepEqual([72, 73, 74, 75].map((w) => budget(setup(1, { txPowerW: w })).eirpUpDbw.toFixed(1)), ['70.6', '70.7', '70.7', '70.8']);
  // Experiment 3: at the setup both paths are the same length. With both at 90° the gap stays, 1.1 dB, so frequency causes the gap.
  const same = budget(setup(2)); assert.equal(same.upRangeKm, same.downRangeKm);
  const q3 = /with both sites at 35° elevation, the paths are the same length, yet Uplink path loss shows 1\.2 dB more loss\. Set Elevation in the Transmit site box and Elevation in the Receive site box to 90°\. Will the gap stay about the same\? Uplink runs at 14\.25 GHz and downlink at 12\.5 GHz\.$/;
  const top = { txElDeg: 90, rxElDeg: 90 }; assert.match(rendered(2), q3); assert.match(rendered(2, top), q3);
  const t90 = budget(setup(2, top)); assert.deepEqual([t90.upPathDb, t90.downPathDb].map((v) => v.toFixed(1)), ['206.6', '205.5']);
  assert.match(rendered(2, top), /Uplink path loss in The budget box reads −206\.6 dB at 90°[^]*Downlink path loss reads −205\.5 dB at 90°/);
  // Experiment 5: 3 dB less SFD is 3 dB less input backoff.
  const q5 = /press Reset experiment, under the Carrier box, so Input backoff reads 6\.8 dB\. Lower Saturated flux density to −91\.0 dBW\/m²\. What will Input backoff read\?$/;
  assert.match(rendered(4), q5); assert.match(rendered(4, { sfdDbWm2: -91 }), q5); assert.match(rendered(4, { otherCarriers: 5, txPowerW: 400 }), q5);
  assert.equal(budget(setup(4, { sfdDbWm2: -91 })).iboDb.toFixed(1), '3.8');
  // Experiment 4: the C/N0 rows come closest at 2.5 dB/K of Satellite G/T, 88.8 against 88.7 dB-Hz.
  const q4 = /Try this yourself: press Reset experiment, under the Carrier box\. Uplink C\/N0 then reads 89\.3 dB-Hz, 0\.6 dB above Downlink C\/N0’s 88\.7\. Lower Satellite G\/T in the Satellite box until the two C\/N0 rows come closest\. What will Satellite G\/T read\?$/;
  assert.match(rendered(3), q4); assert.match(rendered(3, { satGtDb: 2.5 }), q4); assert.doesNotMatch(rendered(3), /Receive G\/T slider|Satellite box’s Receive G\/T/);
  const gap = (g) => { const x = budget(setup(3, { satGtDb: g })); return Math.abs(+x.cn0UpDbHz.toFixed(1) - +x.cn0DownDbHz.toFixed(1)); };
  assert.equal([...Array(31)].map((_, i) => -5 + i / 2).reduce((a, g) => (gap(g) < gap(a) ? g : a)), 2.5);
  // Experiment 9: 3 dB of uplink rain takes Margin from 2.5 dB to 0.1 dB. Uplink C/N0 falls 3.0 dB, this carrier's Downlink EIRP 2.6 dB, so Uplink C/N0 falls more.
  const q9 = /Try this yourself: set Uplink rain to 3\.0 dB and watch Uplink C\/N0 and Downlink EIRP for this carrier\. Which falls more\?$/;
  assert.match(rendered(8), q9); assert.match(rendered(8, { upRainDb: 3 }), q9);
  const dry9 = budget(setup(8)), wet = budget(setup(8, { upRainDb: 3 })); assert.equal(wet.marginDb.toFixed(1), '0.1');
  assert.deepEqual([dt(dry9.cn0UpDbHz, wet.cn0UpDbHz), dt(dry9.eirpDownDbw, wet.eirpDownDbw)], ['3.0', '2.6']);
  // Experiment 10: 0.10° on the transmit dish costs 0.9 dB, less than the receive dish's 1.1 dB at 0.40°.
  const q10 = /Try this yourself: with the 1\.2 m receive dish still at 0\.40°, set the transmit Pointing error to 0\.10°\. Which pointing loss in The budget box reads larger\?$/;
  assert.match(rendered(9), q10); assert.match(rendered(9, { txPointDeg: 0.1 }), q10);
  assert.equal(budget(setup(9, { txPointDeg: 0.1 })).txPointLossDb.toFixed(1), '0.9'); assert.equal(budget(setup(9)).rxPointLossDb.toFixed(1), '1.1');
  // Experiment 11: with 3 other carriers the dot moves left to 3.0 dB and Best Es/N0 falls to 14.5 dB, and about 35 W puts the dashed line on the dot.
  const q11 = /Try this yourself: the Choosing a backoff box’s dot started at 6\.0 dB input backoff and Best Es\/N0 at 17\.7 dB\. Set Other carriers, in the Satellite box, to 3\. Which way will the dot and Best Es\/N0 move\? Lower Power at the HPA to put the dashed line on the dot\. Es\/N0 then reads about Best Es\/N0\.$/;
  for (const change of [{}, { otherCarriers: 3 }, { otherCarriers: 3, txPowerW: 35 }]) assert.match(rendered(10, change), q11);
  const three = backoffCurve(setup(10, { otherCarriers: 3 })).best; assert.deepEqual([three.iboDb.toFixed(1), three.esN0.toFixed(1)], ['3.0', '14.5']);
  assert.equal(budget(setup(10, { otherCarriers: 3, txPowerW: 35 })).iboDb.toFixed(1), '3.0');
  // The plot samples every 0.5 dB, so on the dot Es/N0 reads within 0.1 dB of Best Es/N0, above or below.
  for (let w = 33; w <= 37; w++) assert.ok(Math.abs(budget(setup(10, { otherCarriers: 3, txPowerW: w })).esN0Db - three.esN0) < 0.1, `${w} W`);
  // Experiment 12: from the setup, Fastest MODCOD with 1 dB spare changes at 3.0 dB of Downlink rain, to 16APSK 3/4. With no pick there is no Try.
  assert.deepEqual([2.5, 3].map((r) => bestModcod(setup(11, { downRainDb: r }))), ['32APSK 3/4', '16APSK 3/4']);
  assert.equal(bestModcod(setup(11, { modcod: '32APSK 3/4', downRainDb: 3 })), '16APSK 3/4');
  assert.match(rendered(11), /Try this yourself: raise Downlink rain, in the Receive site box, until Fastest MODCOD with 1 dB spare changes, before 3\.8 dB\. Which comes next\?$/);
  assert.doesNotMatch(rendered(11, { downRainDb: 15 }), /Try this yourself/);
});

test('values the screen does not show are framed as the model’s, and the rest say where they show', () => {
  assert.match(rendered(9), /the model gives the/i);
  assert.match(rendered(3), /the 1\.2 m dish in the Receive site box has 42\.2 dBi of antenna gain over a Tsys of 110 K, the System temperature\. Satellite G\/T, 3\.0 dB\/K in the Satellite box, rates the satellite’s own receiver, which Learn step 9 shows is usually low\./);
  // Satellite G/T can read above Receive G/T, so the text does not call the satellite's G/T low outright.
  const corner = { satGtDb: 10, rxDishM: 0.6, rxTempK: 300, downRainDb: 15 }; assert.ok(budget(setup(3, corner)).gtDbK < 10);
  assert.match(rendered(3, corner), /Receive G\/T in The budget box reads 8\.7 dB\/K[^]*Satellite G\/T, 10\.0 dB\/K in the Satellite box, rates the satellite’s own receiver, which Learn step 9 shows is usually low\./); assert.doesNotMatch(rendered(3, corner), /and is low/);
  assert.match(rendered(3, { downRainDb: 4 }), /Tsys of 276 K\. /); // rain, not the slider, raised Tsys
  assert.doesNotMatch(rendered(5), /the model|In the model/); assert.match(rendered(5), /the 42\.2 dBi rise from the At dish point to the After antenna point is the 1\.2 m dish’s antenna gain/);
  assert.doesNotMatch(rendered(2), /km/);
  const b = budget(setup(10)); assert.ok(backoffNote(b, backoffCurve(b.p)).startsWith('Best Es/N0 is 17.7 dB at 6.0 dB input backoff.'));
  assert.match(rendered(10), /dot started at 6\.0 dB input backoff and Best Es\/N0 at 17\.7 dB\./);
  assert.match(rendered(6), /Take 67\.0 dB, the symbol rate in dB-Hz, off Uplink C\/N0, Downlink C\/N0, Intermodulation C\/IM0 and Nonlinear distortion C\/D0 in The budget box\. That gives each source’s C\/N: uplink 22\.3 dB, downlink 21\.7 dB, intermodulation 24\.6 dB and nonlinear distortion 26\.6 dB\./);
  assert.match(rendered(6, { otherCarriers: 0 }), /C\/N: uplink [\d.]+ dB, downlink [\d.]+ dB and nonlinear distortion/); assert.match(rendered(6), /^This is Learn step 10’s sum plus intermodulation from 1 other carrier\./);
  assert.doesNotMatch(rendered(6), /spotlit|Uplink C\/N0 22/); assert.match(rendered(6), /are within 3 dB, so fixing only one buys little\.$/); assert.match(rendered(6, { txPowerW: 400 }), /Nonlinear distortion’s C\/N is over 3 dB below the rest, so reducing nonlinear distortion helps most\.$/);
  // At 291 W the two lowest read 8.7 and 11.7 dB, exactly 3.0 dB apart, so within 3 dB.
  assert.match(rendered(6, { txPowerW: 291 }), /intermodulation 11\.7 dB and nonlinear distortion 8\.7 dB\.[^]*Nonlinear distortion and intermodulation are within 3 dB, so fixing only one buys little\.$/);
  // Why the downlink leads here: the other carriers share the tube's output, so this carrier's Downlink EIRP is lower than alone. Alone, the uplink leads, as in Learn.
  assert.match(rendered(6), /Largest noise source reads Downlink, as the other carrier shares the tube’s output, lowering this carrier’s Downlink EIRP\./);
  assert.match(rendered(6, { otherCarriers: 2 }), /reads Downlink, as the other carriers share the tube’s output, lowering this carrier’s Downlink EIRP\./);
  for (const k of [1, 2, 5]) assert.ok(budget(setup(6, { otherCarriers: k })).eirpDownDbw < budget(setup(6, { otherCarriers: 0 })).eirpDownDbw, `${k} carriers`);
  assert.match(rendered(6, { otherCarriers: 0 }), /Largest noise source reads Uplink\. /);
  // A small receive dish makes the downlink lead with no other carrier too, so the carriers are not the cause.
  assert.equal(budget(setup(6, { rxDishM: 0.6, otherCarriers: 0 })).limitedBy, 'Downlink');
  assert.match(rendered(6, { rxDishM: 0.6 }), /Largest noise source reads Downlink\. /); assert.doesNotMatch(rendered(6, { rxDishM: 0.6 }), /shares? the tube/);
  assert.match(rendered(11), /At 32APSK 3\/4, Downlink rain it survives would read 3\.8 dB, against 6\.3 dB at 16APSK 3\/4\. To ride out rain fade, keep margin to spare,/);
  assert.match(rendered(11, { modcod: '32APSK 3/4' }), /At 32APSK 3\/4, Downlink rain it survives reads 3\.8 dB, against 6\.3 dB at 16APSK 3\/4\./);
  assert.doesNotMatch(rendered(11, { downRainDb: 15 }), /At |rides out/); assert.ok(LESSONS[11].show.includes('rRain')); assert.ok(LESSONS[8].show.includes('row:rxGt'));
  for (const [k, id] of [[7, 'row:cn0'], [8, 'row:cn0Up'], [8, 'row:eirpDown']]) assert.ok(LESSONS[k].show.includes(id), `experiment ${k + 1} rings ${id}`); // the rows the text names
  assert.match(rendered(8), /falls from 21\.8 to 17\.8 dB\/K/);
  assert.match(rendered(11), /reads 32APSK 3\/4, which would carry 18\.8 Mbit\/s\./); assert.match(rendered(11, { modcod: '32APSK 3/4' }), /in the same panel, reads 32APSK 3\/4, the MODCOD now in the Carrier box\./); assert.equal(rendered(11, { modcod: '32APSK 3/4' }).split('18.8 Mbit/s').length, 2); assert.ok(LESSONS[10].show.includes('otherCarriers') && !LESSONS[10].show.includes('row:eirpOther'));
  for (const id of ['row:cn0Up', 'row:cn0Down', 'row:cim0', 'row:dist0']) assert.ok(LESSONS[6].show.includes(id), id);
  // Concept words Task 6 will look for.
  assert.match(rendered(0), /EIRP/); for (const k of [0, 8, 11]) assert.match(rendered(k), /link margin/i, `experiment ${k + 1}`);
  assert.ok(!LESSONS[9].uses.includes('link-margin'), 'experiment 10 no longer talks about margin');
});

test('the live branches read right once the learner strays', () => {
  assert.match(rendered(4, { otherCarriers: 0 }), /this carrier drives the tube alone/); assert.doesNotMatch(rendered(4, { otherCarriers: 0 }), /each other carrier/);
  assert.match(rendered(4, { txPowerW: 400 }), /past saturation/);
  assert.match(rendered(6, { otherCarriers: 0 }), /no other carrier, so no intermodulation/); assert.doesNotMatch(rendered(6, { otherCarriers: 0 }), /intermodulation \d/);
  assert.match(rendered(8, { downRainDb: 0 }), /Tsys stays at 110 K and Receive G\/T at 21\.8 dB\/K\./);
  // Uplink rain lowers this carrier's Downlink EIRP unless the tube sits at or near saturation. Past saturation with another carrier, the carrier's share of the output still falls.
  const falls = 'The carrier also reaches the tube weaker, so Downlink EIRP for this carrier falls.', flat = 'The carrier also reaches the tube weaker, but near saturation Downlink EIRP for this carrier barely moves.';
  const drop = (change) => { const p = setup(8, change); return budget(p).eirpDownDbw - budget({ ...p, upRainDb: p.upRainDb + 1 }).eirpDownDbw; }; // per dB of uplink rain
  for (const [change, text, over] of [[{}, falls, false], [{ upRainDb: 4 }, falls, false], [{ txPowerW: 400 }, flat, true], [{ txPowerW: 400, otherCarriers: 0 }, flat, true], [{ sfdDbWm2: -100 }, falls, true]]) {
    assert.ok(rendered(8, change).includes(text), JSON.stringify(change)); assert.equal(budget(setup(8, change)).overdriven, over, JSON.stringify(change));
    assert.ok(text === flat ? drop(change) < 0.1 : drop(change) > 0.4, `${JSON.stringify(change)} drops ${drop(change)} dB`);
  }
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
  assert.match(rendered(10, { otherCarriers: 0 }), /^As in Learn step 16, the HPA starts at 120 W, with no other carrier\. Toward saturation, nonlinear distortion grows faster than uplink and downlink improve\./);
  assert.match(rendered(10, { txPowerW: 35 }), /^As in Learn step 16, the HPA starts at 120 W, with 1 other carrier on the shared transponder\./);
  const named = (name) => new RegExp(`(?<!\\w)${name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}s?(?!\\w)`, 'i'); // by CONCEPTS[id].name, case-insensitive
  LESSONS.forEach((l, k) => { for (const change of BRANCHES) for (const id of l.uses.filter((x) => !ABSENT(change).includes(x))) { assert.ok(CONCEPTS[id], `unknown concept ${id}`); assert.match(rendered(k, change), named(CONCEPTS[id].name), `experiment ${k + 1} ${JSON.stringify(change)} uses ${id}`); } });
});

// Every number an experiment states, each checked against the model under that experiment's own setup.
const t = (v, d = 1) => v.toFixed(d).replace('-', '−'), r1 = (v) => +v.toFixed(1), dt = (a, b) => t(r1(a) - r1(b)), dbm = (v) => t(r1(v) + 30);
const PINS = [
  (b) => [`${['No', 'One', 'Two', 'Three', 'Four', 'Five'][b.p.otherCarriers]} other carrier shares`, `Es/N0 reads ${t(b.esN0Db)} dB`, `${b.p.modcod}, the Carrier box’s MODCOD`, `Needed reads ${t(b.needDb)} dB`, `the link margin, reads ${t(b.marginDb)} dB`, 'SatLab-1'],
  (b) => { const big = budget({ ...b.p, txDishM: 7.6 });
    assert.equal(b.p.txDishM, 3.8); assert.equal(b.p.txPowerW, 20); assert.equal(b.p.txPointDeg, 0);
    return ['Learn step 2', `${b.p.txPowerW} W at the HPA is ${t(b.txPowerDbw)} dBW`, `reads −${t(b.p.txLossDb)} dB`, `the ${t(b.p.txDishM)} m dish adds ${t(b.txGainDbi)} dBi`, `reads ${t(b.eirpUpDbw)} dBW`,
      `The 7.6 m dish gives ${t(big.txGainDbi)} dBi against the 3.8 m dish’s ${t(b.txGainDbi)} dBi, ${dt(big.txGainDbi, b.txGainDbi)} dB more`, '6 dB', `at 3.8 m, Waveguide loss at ${t(b.p.txLossDb)} dB and Pointing error at ${t(b.p.txPointDeg, 2)}°`, `7.6 m dish’s ${t(big.eirpUpDbw)} dBW`]; },
  (b) => { assert.equal(b.p.upMHz, 14250); assert.equal(b.p.downMHz, 12500);
    assert.equal(b.p.txElDeg, b.p.rxElDeg);
    return ['Learn step 3', `reads −${t(b.upPathDb)} dB at ${b.p.txElDeg}°`, `Atmosphere and rain −${t(b.upAtmDb)} dB`, `reads −${t(b.downPathDb)} dB at ${b.p.rxElDeg}°`, `both sites at ${b.p.txElDeg}° elevation`, `shows ${dt(b.upPathDb, b.downPathDb)} dB more loss`, '90°', '14.25 GHz', '12.5 GHz']; },
  (b) => { assert.equal(Math.round(b.tsysK), b.p.rxTempK); // clear sky, so Tsys is the System temperature
    return ['Learn step 7', `reads ${t(b.gtDbK)} dB/K`, `the ${t(b.p.rxDishM)} m dish in the Receive site box has`, `${t(b.rxGainDbi)} dBi`, `Tsys of ${Math.round(b.tsysK)} K`, `Satellite G/T, ${t(b.p.satGtDb)} dB/K in the Satellite box`, 'Learn step 9',
      `Uplink C/N0 then reads ${t(b.cn0UpDbHz)} dB-Hz, ${dt(b.cn0UpDbHz, b.cn0DownDbHz)} dB above Downlink C/N0’s ${t(b.cn0DownDbHz)}.`]; },
  (b) => { const low = budget({ ...b.p, sfdDbWm2: b.p.sfdDbWm2 - 3 });
    assert.equal(dt(b.iboDb, low.iboDb), '3.0');
    return ['Learn step 4', `${t(b.p.sfdDbWm2)} dBW/m² in the Satellite box`, `Saturated EIRP, ${t(b.p.satEirpDbw)} dBW`, 'Learn step 15', `${b.p.otherCarriers} other carrier`, `${t(b.neighborEirpDbw)} dBW for each other carrier`,
      `Input backoff reads ${t(b.iboDb)} dB and Output backoff ${t(b.oboDb)} dB`, `reads ${t(b.eirpDownDbw)} dBW for this carrier`, `so Input backoff reads ${t(b.iboDb)} dB`, `to ${t(low.p.sfdDbWm2)} dBW/m²`]; },
  (b) => ['Learn step 5', 'Learn step 6', `${t(b.eirpDownDbw)} dBW of Downlink EIRP`, `Downlink path loss in The budget box reads −${t(b.downPathDb)} dB`, `Atmosphere and rain −${t(b.downAtmDb)} dB`, `the ${t(b.rxGainDbi)} dBi rise`, `the ${t(b.p.rxDishM)} m dish’s antenna gain`,
    `reads ${t(b.rxCarrierDbw)} dBW, about ${dbm(b.rxCarrierDbw)} dBm`, `reads ${t(b.noiseInRsDbw)} dBW, about ${dbm(b.noiseInRsDbw)} dBm`, `Tsys ${Math.round(b.tsysK)} K in ${t(b.p.rsMsps)} MHz, the symbol rate`, `downlink C/N of ${t(b.cn0DownDbHz - 10 * Math.log10(b.p.rsMsps * 1e6))} dB`],
  (b) => { const rs = 10 * Math.log10(b.p.rsMsps * 1e6), [up, down, im, dist] = [b.cn0UpDbHz, b.cn0DownDbHz, b.cim0DbHz, b.distortion0DbHz].map((v) => r1(v) - r1(rs)); // the C/N0 row reading less the symbol rate's dB
    assert.equal(b.limitedBy, 'Downlink'); assert.ok(r1(up) - r1(down) < 3, 'the uplink and downlink are within 3 dB');
    return ['Learn step 10', `${b.p.otherCarriers} other carrier`, `Take ${t(rs)} dB`,`uplink ${t(up)} dB`, `downlink ${t(down)} dB`, `intermodulation ${t(im)} dB`, `nonlinear distortion ${t(dist)} dB`, `reads ${t(b.esN0Db)} dB`, '3 dB']; },
  (b) => { assert.ok(b.cnOccupiedDb < b.esN0Db && b.esN0Db < b.analyzerCnDb && b.merDb < b.esN0Db); // the order the text gives
    assert.equal(b.mbps / b.p.rsMsps, 4 * 3 / 4); // 16APSK 3/4: 4 bits per symbol, 3/4 of them data
    return [`C/N0, ${t(b.cn0DbHz)} dB-Hz`, `Es/N0 reads ${t(b.esN0Db)} dB, the C/N in ${t(b.p.rsMsps)} MHz, as in Learn step 10`, `occupied bandwidth reads ${t(b.cnOccupiedDb)} dB`, 'Lab 1', `a C/N of ${t(b.analyzerCnDb)} dB`,
      `Eb/N0 reads ${t(b.ebN0Db)} dB`, `${b.p.modcod} carries ${b.mbps / b.p.rsMsps} data bits per symbol`, `Expected MER reads ${t(b.merDb)} dB`]; },
  (b) => ['Learn step 13', `${t(b.p.downRainDb)} dB of Downlink rain`, `from ${b.p.rxTempK} K to ${Math.round(b.tsysK)} K`, `falls from ${t(budget({ ...b.p, downRainDb: 0 }).gtDbK)} to ${t(b.gtDbK)} dB/K`,
    `survives, in the Result panel, reads ${t(rainMarginDb(b.p))} dB`, 'to 3.0 dB'],
  (b) => { const pt = pointingToleranceDeg(b.p), tx = budget({ ...b.p, txPointDeg: 0.1 });
    assert.ok(tx.txPointLossDb > 0.05);
    return ['Learn step 14', `the model gives the ${t(b.p.rxDishM)} m receive dish`, `${t(b.rxBeamDeg, 2)}° beamwidth`, `At ${t(b.p.rxPointDeg, 2)}°`, `reads −${t(b.rxPointLossDb)} dB`, '1 dB loss', `reads ${t(pt.oneDbDeg, 2)}° for the receive dish`, `The model gives the ${t(b.p.txDishM)} m transmit dish`, `${t(b.txBeamDeg, 2)}° beamwidth`, '0.10°', `the ${t(b.p.rxDishM)} m receive dish still at ${t(b.p.rxPointDeg, 2)}°`]; },
  (b) => { const c = backoffCurve(b.p);
    assert.ok(c.best && !c.bestAtEdge); assert.ok(c.rows.at(-1).iboDb < 21.5, 'the other carrier alone caps the plot, so the shaded area shows');
    return ['Learn step 16', `${b.p.txPowerW} W`, `${b.p.otherCarriers} other carrier`, `started at ${t(c.best.iboDb)} dB input backoff and Best Es/N0 at ${t(c.best.esN0)} dB`, 'to 3', 'reads about Best Es/N0']; },
  (b) => { const pick = bestModcod(b.p), pb = budget({ ...b.p, modcod: pick });
    assert.equal(pick, '32APSK 3/4'); assert.ok(MODCODS[pick] > MODCODS[b.p.modcod]);
    return ['Learn step 11', `${b.p.modcod} in the Carrier box`, `needs ${t(b.needDb)} dB`, `leaves a link margin of ${t(b.marginDb)} dB`, `carries ${t(b.mbps)} Mbit/s`, '1 dB spare', `reads ${pick}`, `carry ${t(pb.mbps)} Mbit/s`, `At ${pick}, Downlink rain it survives would read ${t(rainMarginDb(pb.p))} dB, against ${t(rainMarginDb(b.p))} dB at ${b.p.modcod}`, `changes, before ${t(rainMarginDb(pb.p))} dB.`]; },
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
