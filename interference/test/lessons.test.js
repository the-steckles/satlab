// The 18 experiments rendered on their own setups, and the Diagnose tickets' tags. The 600-character and clean-text sweep lives in sweep.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS, lessonParams as setOf } from '../src/lessons.js';
import { CASES, DEFAULTS, evaluate, lockShare, spectrum, SYSTEM_TEMP_K, UP_CENTER_MHZ, usableShare } from '../src/model.js';
import { I, mergeState } from '../src/steps.js';
import { stripNames, t1 } from '../pins.js';

const at = (k, change = {}) => mergeState({ p: setOf(k) }, { p: change }).p;
// An experiment's parts in card order, as one text.
const textOf = (k, ctx) => ['what', 'do', 'after'].map((p) => LESSONS[k][p]?.(ctx)).filter(Boolean).join(' ');
const rendered = (k, change = {}) => textOf(k, { r: evaluate(at(k, change)) });

test('lessonParams is the setup over today\'s defaults, and copies', () => {
  assert.deepEqual(setOf(0), DEFAULTS);
  const p = setOf(1); assert.deepEqual([p.interferer.on, p.interferer.kind, p.interferer.icDb, p.interferer.narrowMHz, p.modcod], [true, 'cw', -20, DEFAULTS.interferer.narrowMHz, DEFAULTS.modcod]);
  p.interferer.icDb = 5; assert.equal(setOf(1).interferer.icDb, -20); assert.equal(DEFAULTS.interferer.icDb, -10);
});
test('every experiment repeats the noun, names boxes, and introduces nothing', () => {
  LESSONS.forEach((l, k) => { assert.doesNotMatch(rendered(k), /\b(it|its)\b|on the (left|right)/i, `experiment ${k + 1}`); assert.deepEqual(l.introduces, []); assert.ok(l.uses.length > 0); });
});
test('variants name their Learn step', () => {
  for (const [k, n] of [[1, 2], [2, 3], [3, 5], [4, 8], [6, 6], [7, 7], [8, 10], [10, 14], [11, 16], [12, 15], [13, 11], [14, 13], [15, 12], [16, 18]]) assert.match(rendered(k), new RegExp(`Learn step ${n}\\b`), `experiment ${k + 1}`);
});
test('the experiment count, order and links stay', () => {
  assert.equal(LESSONS.length, 18); assert.equal(LESSONS[0].see.href, '/linkbudget/'); assert.equal(LESSONS[5].see.href, '/dvbs2/?tab=simulator&lesson=8');
  assert.equal(LESSONS[10].see.href, '/mixers/?scene=satTx&lesson=3'); assert.equal(LESSONS[13].see.href, '/peaker/'); assert.equal(LESSONS[17].see.href, '/troubleshoot/?tab=report');
  assert.match(rendered(17), /illegal/); assert.match(rendered(12), /Learn step 16: ALC cannot tell/); assert.doesNotMatch(rendered(1), /combines with the noise/);
  assert.match(rendered(0), /With a 150 K receive system, the numbers differ from Link Budget’s\.$/);
  assert.deepEqual(LESSONS.map((l) => l.title), ['A healthy link', 'Interference adds to noise', 'The cliff', 'Frequency decides who is hit', 'Spreading the same power', 'Swept interference',
    'Reading the IQ plot: a tone', 'Reading the IQ plot: a modulated signal', 'Uplink or downlink?', 'Why a transponder shares power', 'Power robbing', 'Physics or protection?', 'When ALC helps',
    'Rain is not interference', 'Uplink feed or receive feed?', 'Adjacent satellite or local?', 'Responding: move or harden', 'Responding: report it']);
});
test('the experiments may point at what they talk about, on the plan\'s test points', () => {
  for (const [k, id] of [[3, 'neighborModcod'], [4, 'wideMHz'], [6, 'iqSite'], [7, 'narrowMHz'], [8, 'views'], [9, 'powerBox'], [9, 'neighborTrimDb'], [10, 'trimDb'], [13, 'site:beacon'], [13, 'mispointDb'],
    [14, 'pol'], [14, 'iPath'], [15, 'rainDb'], [16, 'carrierMHz'], [16, 'modcod'], [16, 'trimDb']]) assert.ok(LESSONS[k].show.includes(id), `experiment ${k + 1} points at ${id}`);
  assert.deepEqual(LESSONS.map((l) => l.view), ['A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'output', 'output', 'output', 'output', 'A', 'A', 'A', 'A', 'input']);
  assert.deepEqual(LESSONS.map((l, k) => (l.tx ? k + 1 : 0)).filter(Boolean), [4, 10, 11, 12, 13, 17]); // the controls they name sit in the Transmit site box
});

// The plan table's minimum tags.
const MIN_USES = [
  ['transponder', 'carrier', 'spectrum', 'es-n0', 'modcod', 'link-margin', 'lock-state', 'link-budget'], ['interference', 'c-i', 'c-n-i', 'cw', 'rbw', 'es-n0', 'link-margin', 'lock-state'],
  ['lock-state', 'fec', 'link-margin', 'c-i'], ['carrier', 'c-i', 'modcod', 'lock-state', 'link-margin'], ['modulated-interference', 'c-i', 'noise-floor', 'link-margin'],
  ['swept-interference', 'reacquisition', 'waterfall', 'lock-state'], ['iq', 'constellation', 'cw', 'mer', 'es-n0', 'interference-path'],
  ['iq', 'modulated-interference', 'occupied-bandwidth', 'es-n0', 'noise'], ['interference-path', 'lock-state', 'cw'], ['shared-transponder', 'twta', 'transponder', 'saturation'],
  ['power-robbing', 'saturation', 'twta', 'compression', 'intermodulation', 'interference-path'], ['alc', 'power-robbing', 'intermodulation', 'saturation'], ['alc', 'rain-fade', 'cn', 'es-n0'],
  ['rain-fade', 'pointing-loss', 'beacon', 'noise-floor'], ['polarization', 'cross-polarization', 'interference-path'], ['adjacent-satellite-interference', 'rain-fade', 'c-i', 'beacon', 'pointing-loss'],
  ['modcod', 'throughput', 'power-robbing', 'alc', 'link-margin'], ['geolocation', 'interference-path', 'spectrum'],
];
test('every experiment carries at least the plan table\'s tags', () => {
  MIN_USES.forEach((ids, k) => { for (const id of ids) assert.ok(LESSONS[k].uses.includes(id), `experiment ${k + 1} uses ${id}`); });
});

// Every number string each experiment states at the start. Model values are checked below.
const PINS = [
  ['36 MHz', '16.7 dB', '10.2 dB', '6.5 dB', `${SYSTEM_TEMP_K} K`],
  ['−20 dB', '20.0 dB', '15.0 dB', '4.8 dB'],
  ['−11 dB', '−0.3 dB'],
  ['+8 MHz', '6.1 dB', '−3.8 dB'],
  ['36 MHz', '15.5 dB', '2.8 dB', '3.0 dB', '+3.8 dB', '3 dB', '60 MHz'],
  ['81%', '72%', '8 s', '16 s'],
  ['−9 dB', '8.2 dB', '4.2 dB'],
  ['3 MHz', '−12 dB', '10.7 dB', '6.7 dB', '0.1 MHz'],
  ['−3.7 dB', '6.5 dB'],
  ['49%', '2%', '+3 dB'],
  ['94%', '−10.8 dB', '−4.2 dB', '+10 dB'],
  ['−4.2 dB', '−5.0 dB', '23.0 dB', '3.5 dB', '14.7 dB', '1.3 dB', '+20 dB'],
  ['8 dB', '+7.4 dB', '−0.5 dB', '12.5 dB', '14.0 dB'],
  ['10 dB', '−10.0 dB', '−4.6 dB', '0 dB'],
  ['−5.1 dB', '+15.0 dB'],
  ['2 dB', '0 dB', '9.0 dB', '−2.1 dB', '−2.0 dB', '6 dB'],
  ['−3.8 dB', '+10 dB', '4.8 dB', '6.1', '1.5 dB'],
  [],
];
test('every number an experiment states is pinned to the model', () => {
  LESSONS.forEach((l, k) => {
    let t = rendered(k);
    for (const s of [...PINS[k]].sort((a, b) => b.length - a.length)) { assert.ok(t.includes(s), `experiment ${k + 1}: ${s}`); t = t.replaceAll(s, ''); }
    assert.doesNotMatch(stripNames(t), /\d/, `experiment ${k + 1} states an unpinned number: ${t}`);
  });
  const A = (k) => evaluate(setOf(k)).sites.A, m = (x) => t1(x);
  assert.deepEqual([m(A(0).esn0), m(evaluate(setOf(0)).need), m(A(0).margin)], ['16.7', '10.2', '6.5']);
  assert.deepEqual([m(A(1).iDb), m(A(1).esn0), m(A(1).margin)], ['20.0', '15.0', '4.8']);
  assert.deepEqual([A(2).state, m(A(2).margin)], ['Demod locked, FEC failing', '−0.3']);
  assert.deepEqual([A(3).state, m(A(3).margin), A(3).neighborState, m(A(3).neighborMargin)], ['Locked', '6.1', 'Demod locked, FEC failing', '−3.8']);
  assert.deepEqual([m(A(4).iDb), m(A(4).margin), m(A(4).neighborMargin), m(A(4).floorDeltaDb)], ['15.5', '2.8', '3.0', '3.8']);
  assert.deepEqual([Math.round(lockShare(setOf(5)) * 100), Math.round(usableShare(setOf(5)) * 100)], [81, 72]);
  assert.deepEqual([m(A(6).esn0), m(A(6).margin), m(A(7).esn0), m(A(7).margin)], ['8.2', '4.2', '10.7', '6.7']);
  const r8 = evaluate(setOf(8)); assert.deepEqual([r8.sites.A.state, m(r8.sites.A.margin), r8.sites.B.state, m(r8.sites.B.margin)], ['Demod locked, FEC failing', '−3.7', 'Locked', '6.5']);
  const sh = evaluate(setOf(9)).shares; assert.deepEqual([sh.carrier, sh.neighbor, sh.noise].map((v) => Math.round(v * 100)), [49, 49, 2]);
  const r10 = evaluate(setOf(10)); assert.deepEqual([Math.round(r10.shares.interference * 100), m(r10.sites.A.carrierDeltaDb), m(r10.sites.B.carrierDeltaDb), m(r10.sites.A.margin)], [94, '−10.8', '−10.8', '−4.2']);
  const r11 = evaluate(setOf(11)), f11 = evaluate({ ...setOf(11), alc: false });
  assert.deepEqual([m(r11.tp.alcDb), m(r11.sites.A.carrierDeltaDb), m(r11.sites.B.carrierDeltaDb), m(f11.sites.A.cim), m(r11.sites.A.cim), m(r11.sites.A.margin), m(f11.sites.A.margin)], ['−4.2', '−5.0', '−5.0', '14.7', '23.0', '3.5', '1.3']);
  const r12 = evaluate(setOf(12)); assert.deepEqual([m(r12.tp.alcDb), m(r12.sites.A.carrierDeltaDb), m(r12.sites.A.esn0), m(r12.sites.A.cnUp)], ['7.4', '−0.5', '12.5', '14.0']);
  assert.deepEqual([m(A(13).carrierDeltaDb), m(A(13).beaconDeltaDb), m(A(13).floorDeltaDb), m(A(13).margin), evaluate(setOf(13)).sites.B.state], ['−10.0', '−10.0', '1.4', '−4.6', 'Locked']);
  const r14 = evaluate(setOf(14)); assert.deepEqual(['A', 'B'].flatMap((s) => [m(r14.sites[s].margin), r14.sites[s].oppositePolDb]), ['−5.1', 15, '−5.1', 15]);
  assert.deepEqual([m(A(15).iDb), m(A(15).margin), m(A(15).beaconDeltaDb)], ['9.0', '−2.1', '−2.0']);
  assert.deepEqual([m(A(16).margin), m(A(16).neighborMargin)], ['−3.8', '6.1']);
});
test('experiment 17 quotes ALC on at +10 dB from the model', () => {
  const r = evaluate(at(16, { alc: true, trimDb: 10 })).sites.A;
  assert.deepEqual([r.state, t1(r.margin), r.neighborState, t1(r.neighborMargin)], ['Locked', '4.8', 'Locked', '1.5']);
});

// The change each Try asks for. A Try quotes the start, so the question reads the same once the learner acts.
const TRY = { 1: I({ icDb: -13 }), 2: I({ icDb: -13 }), 3: { neighborModcod: 'QPSK 3/4' }, 4: I({ wideMHz: 60 }), 5: I({ sweepS: 16 }), 6: {}, 7: I({ narrowMHz: 0.1 }), 8: {},
  9: { neighborTrimDb: 3 }, 10: { trimDb: 10 }, 11: I({ icDb: 20 }), 12: { alc: false }, 13: { rainDb: 0, mispointDb: 10 }, 14: I({ path: 'downlink' }), 15: { rainDb: 6 }, 16: { trimDb: 6 }, 17: {} };
test('each Try ends the text in one question and reads the same once the learner acts', () => {
  for (const [k, change] of Object.entries(TRY)) {
    const t = rendered(+k), q = t.slice(t.indexOf('Try this yourself: '));
    assert.match(t, /Try this yourself: [^?]*\?$/, `experiment ${+k + 1}`); assert.equal(t.split('?').length, 2, `experiment ${+k + 1}`);
    assert.ok(rendered(+k, change).endsWith(q), `experiment ${+k + 1}`);
    if (+k !== 16) assert.equal(rendered(+k, change), t, `experiment ${+k + 1} quotes the start only`);
  }
  for (const k of [0]) assert.doesNotMatch(rendered(k), /Try this yourself|\?/, `experiment ${k + 1}`);
});

test('every Try answer holds in the model', () => {
  const m = (k, change) => evaluate(at(k, change)).sites.A;
  // Experiment 2: −13 dB is the last Level that reads Locked, and there the C/I row reads 13.0 dB.
  // The tone's bin at −8 MHz hides on the flat top at the start, then climbs far above the Level on the analyzer.
  const bin = (f) => Math.round((f + 26) / (52 / 511));
  assert.ok(spectrum(setOf(1), 'A', 0).db[bin(-8)] < 2); assert.ok(spectrum(at(1, I({ icDb: -13 })), 'A', 0).db[bin(-8)] > 5);
  assert.equal(m(1, I({ icDb: -13 })).state, 'Locked'); assert.equal(m(1, I({ icDb: -12.5 })).state, 'Marginal'); assert.equal(t1(m(1, I({ icDb: -13 })).iDb), '13.0');
  // Experiment 3: Locked at −13 dB, FEC failing from −11 dB, 2 dB apart. −11.5 dB is not failing.
  assert.equal(m(2, I({ icDb: -13 })).state, 'Locked'); assert.ok(m(2, I({ icDb: -11 })).margin < 0); assert.notEqual(m(2, I({ icDb: -12.5 })).state, 'Locked'); assert.ok(m(2, I({ icDb: -11.5 })).margin >= 0);
  assert.ok(m(2, I({ icDb: -11 })).state.startsWith('Demod locked, FEC failing')); assert.doesNotMatch(m(2, I({ icDb: -11.5 })).state, /failing/);
  // Experiment 4: QPSK 1/2 locks the other carrier at 5.4 dB and QPSK 3/4 at 2.4 dB, and no other MODCOD locks the other carrier.
  assert.deepEqual(['QPSK 1/2', 'QPSK 3/4'].map((mc) => [m(3, { neighborModcod: mc }).neighborState, t1(m(3, { neighborModcod: mc }).neighborMargin)]), [['Locked', '5.4'], ['Locked', '2.4']]);
  assert.notEqual(m(3, { neighborModcod: '8PSK 2/3' }).neighborState, 'Locked');
  for (const mc of ['8PSK 2/3', '8PSK 3/4', '16APSK 3/4', '32APSK 3/4']) assert.ok(m(3, { neighborModcod: mc }).neighborMargin < 0, mc);
  assert.equal(t1(m(3, { neighborModcod: '8PSK 2/3' }).neighborMargin), '−0.2');
  // Experiment 5: 17.7 dB at 60 MHz, 2.2 dB more, as 10·log10(60 / 36) says: under one doubling, so under the 3 dB a doubling gives.
  assert.equal((m(4, I({ wideMHz: 18 })).iDb - m(4, {}).iDb).toFixed(1), '-3.0');
  assert.equal(m(4, I({ wideMHz: 60 })).iDb.toFixed(1), '17.7'); assert.equal((10 * Math.log10(60 / 36)).toFixed(1), '2.2'); assert.equal((17.7 - 15.5).toFixed(1), '2.2');
  // Experiment 6: at 16 s the 81% stays and usable rises to 77%.
  assert.equal(Math.round(lockShare(at(5, I({ sweepS: 16 }))) * 100), 81); assert.equal(Math.round(usableShare(at(5, I({ sweepS: 16 }))) * 100), 77);
  // Experiment 7: the rings are at Site B too, because the tone entered on the uplink.
  assert.equal(evaluate(setOf(6)).sites.B.esn0.toFixed(1), '8.2'); assert.equal(setOf(6).interferer.path, 'uplink'); assert.equal(evaluate(setOf(6)).sites.A.state, 'Locked');
  // Experiment 8: still a cloud, same Es/N0.
  assert.equal(m(7, I({ narrowMHz: 0.1 })).esn0.toFixed(1), '10.7'); assert.equal(at(7, I({ narrowMHz: 0.1 })).interferer.kind, 'narrow');
  // Experiment 9: the tone stands 10.3 dB at Site A receiver and about 0 elsewhere.
  const tone = (v) => spectrum(setOf(8), v, 0).db[Math.round((-8 + 26) / (52 / 511))];
  assert.equal(tone('A').toFixed(1), '10.3'); for (const v of ['input', 'output', 'B']) assert.ok(tone(v) < 1, v);
  // Experiment 10: at +3 dB your carrier keeps 33% and the other 66%, with 5.0 dB of margin.
  const sh = evaluate(at(9, { neighborTrimDb: 3 })).shares; assert.deepEqual([Math.round(sh.carrier * 100), Math.round(sh.neighbor * 100)], [33, 66]);
  assert.equal(m(9, { neighborTrimDb: 3 }).margin.toFixed(1), '5.0');
  // Experiment 11: at +10 dB your carrier gets 33% of the output and the other carrier 3%, and both carriers fail.
  const sh11 = evaluate(at(10, { trimDb: 10 })); assert.deepEqual([Math.round(sh11.shares.carrier * 100), Math.round(sh11.shares.neighbor * 100)], [33, 3]);
  assert.ok(sh11.sites.A.margin < 0 && sh11.sites.A.neighborMargin < 0); assert.equal(t1(sh11.sites.A.margin), '−1.7');
  // Experiment 12: ALC at the end of the range, and both carriers fail.
  const r12 = evaluate(at(11, I({ icDb: 20 }))); assert.equal(r12.tp.alcDb.toFixed(1), '-15.0'); assert.ok(r12.sites.A.margin < 0 && r12.sites.A.neighborMargin < 0);
  // Experiment 13: Marginal, Es/N0 10.8 dB.
  assert.equal(m(12, { alc: false }).state, 'Marginal'); assert.equal(m(12, { alc: false }).esn0.toFixed(1), '10.8');
  // Experiment 14: the Noise floor beside carrier row reads −2.5 dB, margin −0.7 dB.
  assert.equal(m(13, { rainDb: 0, mispointDb: 10 }).floorDeltaDb.toFixed(1), '-2.5'); assert.equal(t1(m(13, { rainDb: 0, mispointDb: 10 }).margin), '−0.7');
  // Experiment 15: on the downlink the leak shows at Site A only, and Site B is Locked, 6.5 dB.
  const r15 = evaluate(at(14, I({ path: 'downlink' }))); assert.equal(r15.sites.B.oppositePolDb, null); assert.equal(r15.sites.A.oppositePolDb, 15);
  assert.deepEqual([r15.sites.B.state, t1(r15.sites.B.margin)], ['Locked', '6.5']);
  // On Opposite the block rises and the other carrier sinks into the noise floor, at every site.
  for (const v of ['A', 'B']) { const db = spectrum(setOf(14), v, 0, 512, 26, 0, 'x').db; assert.ok(db[bin(-6)] > 9, v); assert.ok(db[bin(8)] < -17, v); }
  // Experiment 16: rain leaves C/I at 9.0 dB, and margin falls to −4.8 dB.
  assert.equal(m(15, { rainDb: 6 }).iDb.toFixed(1), '9.0'); assert.equal(t1(m(15, { rainDb: 6 }).margin), '−4.8');
  // Experiment 17: with ALC off, power alone never locks. Marginal, 0.1 dB, from +5.5 to +6.5 dB, and from +8 dB the other carrier fails.
  for (let t = -10; t <= 10; t += 0.5) assert.notEqual(m(16, { trimDb: t }).state, 'Locked', t);
  for (const t of [5.5, 6, 6.5]) assert.deepEqual([m(16, { trimDb: t }).state, t1(m(16, { trimDb: t }).margin)], ['Marginal', '0.1'], t);
  for (const t of [5, 7]) assert.notEqual(m(16, { trimDb: t }).state, 'Marginal', t);
  assert.equal(m(16, { trimDb: 8 }).neighborMargin.toFixed(1), '-0.3'); assert.ok(m(16, { trimDb: 7.5 }).neighborMargin >= 0);
  // Experiment 18: the block is 10 MHz wide, centred at −8 MHz, wider than your carrier, so both edges stand 2 MHz clear of your carrier at Satellite input.
  assert.equal(setOf(17).interferer.bwMHz, 10); assert.equal(setOf(17).interferer.offsetMHz, -8);
  const input = (f) => spectrum(setOf(17), 'input', 0).db[Math.round((f + 26) / (52 / 511))];
  for (const f of [-12, -4]) assert.ok(input(f) > -1, f); for (const f of [-13.5, -2.5]) assert.ok(input(f) < -20, f);
  assert.equal(UP_CENTER_MHZ + setOf(17).interferer.offsetMHz, 14242);
  const r18 = evaluate(setOf(17)).sites; assert.deepEqual([r18.A.margin < 0, r18.B.margin < 0, r18.A.neighborState], [true, true, 'Locked']);
});

test('experiment 17 reads the live view once the learner moves or hardens', () => {
  assert.match(rendered(16, { carrierMHz: 0 }), /Your carrier now reads Locked, 6\.1 dB, at about 15\.0 Mbit\/s\./);
  assert.match(rendered(16, { modcod: 'QPSK 3/4' }), /Your carrier now reads Locked, 2\.4 dB, at about 7\.5 Mbit\/s, with the interference still on your carrier\./);
  assert.match(rendered(16, { carrierMHz: 8 }), /The Other carrier row reads Demod locked, FEC failing, so this change hurts another station\./);
  assert.match(rendered(16, { trimDb: 8 }), /so this change hurts another station\. A fix must not cost the other carrier margin\./);
  assert.match(rendered(16), / The Receiver row reads Demod locked, FEC failing\. Move Position in transponder, in the Your carrier box, off the interference,/);
  assert.match(rendered(16, { trimDb: 6 }), / The Receiver row reads Marginal\. Carrier power lifts your carrier but drives the tube toward saturation, so the C\/IM row falls\. Set Carrier power to 0 dB\. Part 2/);
  assert.match(rendered(16, { trimDb: 3 }), / The Receiver row reads Demod locked, FEC failing\. Carrier power lifts your carrier but drives the tube toward saturation, so the C\/IM row falls\. Set Carrier power to 0 dB\. Part 2/);
  assert.ok(evaluate(at(16, { trimDb: 6 })).sites.A.cim < evaluate(at(16)).sites.A.cim);
  // Below about −1 dB of backoff C/IM sits at its 9.0 dB floor, so the line drops the C/IM claim.
  const deep = { neighborModcod: 'QPSK 1/2', iboDb: -3 };
  assert.equal(t1(evaluate(at(16, { ...deep, trimDb: 3 })).sites.A.cim), t1(evaluate(at(16, deep)).sites.A.cim));
  assert.match(rendered(16, { ...deep, trimDb: 3 }), / The Receiver row reads Demod locked, FEC failing\. Carrier power lifts your carrier but drives the tube harder\. Set Carrier power to 0 dB\. Part 2/);
});
// With the interference switched off, the live line claims no interference: not as the cause, and not as still on the carrier.
test('experiment 17\'s live line holds with the interference off', () => {
  const off = { interferer: { on: false } };
  assert.match(rendered(16, { ...off, trimDb: -10 }), / The Receiver row reads Demod locked, FEC failing, with the interference off, so another change took the margin\. Undo that change, or pick a more robust MODCOD\./);
  // The other carrier overlaps yours here, so C/I is finite, but nothing is switched on.
  const overlap = rendered(16, { ...off, neighborMHz: -4, modcod: 'QPSK 1/2', neighborModcod: 'QPSK 1/2' });
  for (const t of [overlap, rendered(16, off)]) assert.match(t, /Part 1, move or harden: Enabled, in the Simulated interference box, is unticked\. Real interference does not switch off, so tick Enabled again\. /);
  for (const t of [rendered(16, { ...off, trimDb: -10 }), overlap]) assert.doesNotMatch(t, /off the interference|interference still on/);
});
// The tone sits between the two carriers, so C/I is infinite, and low Carrier power is what fails your carrier.
test('experiment 17\'s live line holds with the interference on but off your carrier', () => {
  const r = evaluate(at(16, { trimDb: -10, ...I({ offsetMHz: 0 }) }));
  assert.deepEqual([r.sites.A.state, r.sites.A.iDb, r.sites.A.neighborState], ['Demod locked, FEC failing', Infinity, 'Locked']);
  const t = textOf(16, { r });
  assert.match(t, / The Receiver row reads Demod locked, FEC failing, though the interference misses your carrier\. Read the Margin row, then pick a more robust MODCOD\. /);
  assert.doesNotMatch(t, /off the interference/); assert.ok(t.length <= 600, t.length);
});
// The live lines read any Type of interference, so they never call a block or a wideband signal a tone.
test('experiment 17\'s live line names the interference, whatever the Type', () => {
  assert.match(rendered(16, I({ kind: 'barrage' })), /Your carrier now reads Locked, 2\.8 dB, at about 15\.0 Mbit\/s, with the interference still on your carrier\./);
  assert.match(rendered(16, I({ kind: 'narrow' })), /The Receiver row reads [^.]*\. Move Position in transponder, in the Your carrier box, off the interference,/);
  for (const kind of ['barrage', 'narrow', 'partial', 'swept']) assert.doesNotMatch(rendered(16, I({ kind })), /off the tone|tone still/, kind);
});
// A sweep crosses your carrier only now and then, so the live line reads the whole sweep, not one instant, and offers a move only when a slot holds Locked.
test('experiment 17\'s live line offers a move off a sweep only when one gets clear', () => {
  const line = (change, tS) => textOf(16, { r: evaluate(at(16, change), tS) });
  const drops = / The Receiver row does not hold Locked through the sweep\. /;
  // The sweep spans −23 to +7 MHz, so Position at +15 MHz never meets the sweep. Crossing at 2 s, clear at 0 s.
  for (const tS of [0, 2]) {
    const t = line(I({ kind: 'swept' }), tS);
    assert.match(t, drops); assert.match(t, /Move Position in transponder, in the Your carrier box, to a slot the sweep never reaches, or pick a more robust MODCOD\./);
    assert.doesNotMatch(t, /off the interference|now reads Locked/); assert.ok(t.length <= 600, t.length);
  }
  // A 36 MHz Sweep span centered on the transponder reaches every Position, so no move helps. Crossing at 1 s.
  for (const tS of [0, 1]) {
    const t = line(I({ kind: 'swept', offsetMHz: 0, spanMHz: 36 }), tS);
    assert.match(t, drops); assert.match(t, /No Position in transponder, in the Your carrier box, holds Locked through the sweep, so pick a more robust MODCOD\./);
    assert.doesNotMatch(t, /Move Position|now reads Locked/); assert.ok(t.length <= 600, t.length);
  }
  // The other carrier at +15 MHz: Position at +15 MHz lands on the other carrier, and at −15 MHz meets the sweep, so no move helps.
  const blocked = line({ neighborMHz: 15, ...I({ kind: 'swept', offsetMHz: -10, spanMHz: 6 }) }, 0);
  assert.match(blocked, /No Position in transponder, in the Your carrier box, holds Locked through the sweep, so pick a more robust MODCOD\./);
  assert.ok(blocked.length <= 600, blocked.length);
  // Moved clear of the sweep, the line reads Locked as before.
  assert.match(line({ carrierMHz: 13, ...I({ kind: 'swept' }) }, 2), /Your carrier now reads Locked, /);
});
// Experiment 6 describes the start, so the description holds with any Type, any Level or the interference off.
test('experiment 6 describes the swept tone at the start, and quotes the start shares as fixed numbers', () => {
  for (const change of [{}, I({ kind: 'cw' }), I({ icDb: -30 }), { interferer: { on: false } }]) {
    const t = rendered(5, change);
    assert.match(t, /^This is Learn step 9 again\. At the start a swept tone as strong as your carrier /, JSON.stringify(change));
    for (const s of t.split('. ').filter((x) => /as strong as your carrier|diagonal track/.test(x))) assert.match(s, /^At the start/, s);
  }
  for (const change of [{ interferer: { on: false } }, I({ sweepS: 16 })]) assert.equal(rendered(5, change), rendered(5), JSON.stringify(change));
});
// The page has no capture control, so experiment 18 sends the learner to readings the page shows.
test('experiment 18 names only readings the page shows', () => {
  assert.match(rendered(17), /^At a real station, note the time, frequency, bandwidth and affected sites, then contact the satellite operator\. /);
  assert.doesNotMatch(rendered(17), /[Ss]ave|capture/); assert.deepEqual(LESSONS[17].show, ['specBox', 'view:input', 'bwMHz', 'interfererBox']);
});
test('experiments 11 to 14 frame each quoted reading as the start, in the present tense', () => {
  assert.match(rendered(10), /At the start a strong uplink tone sits between the carriers and overlaps neither, yet takes 94% of the output, as the bar in the Where the transponder’s power goes box shows\./);
  assert.match(rendered(10), /At the start the Carrier change row, in the Site comparison box, reads −10\.8 dB at both sites, and the Margin row −4\.2 dB\./);
  assert.match(rendered(11), /Transponder ALC, in the Transmit site box, applies −4\.2 dB, as the Where the transponder’s power goes box notes\. Carrier change reads −5\.0 dB, as the tone also takes a share\. Backing off saturation lifts C\/IM/);
  assert.match(rendered(11), /lifts C\/IM to 23\.0 dB, from 14\.7 dB with ALC off, and the margin to 3\.5 dB, from 1\.3 dB\./);
  assert.match(rendered(11), /^This is Learn step 16\. ALC protects the tube from overdrive by turning the drive down\. Without ALC, robbing is pure physics: the tube runs out of power\./);
  assert.match(rendered(12), /ALC adds \+7\.4 dB of gain, as the Where the transponder’s power goes box notes\. In the Site comparison box, Carrier change reads only −0\.5 dB/);
  assert.match(rendered(12), /ALC cannot lift the C\/N uplink row, 14\.0 dB, because ALC amplifies the uplink noise along with the carrier\./);
  assert.match(rendered(13), /At the start Rain fade, in the Site A conditions box, reads 10 dB\./);
  for (const k of [10, 11, 12, 13]) assert.doesNotMatch(rendered(k), /\b(was|were|sat|took|read only|applied|added)\b|83%|in fixed gain/, `experiment ${k + 1}`);
  for (const k of [10, 12, 13]) assert.doesNotMatch(rendered(k), /overdrive/i, `experiment ${k + 1}`);
  assert.equal(rendered(11).match(/overdrive/gi).length, 1); // only experiment 12's pinned opening, line 249
});
// Rain and mispointing both lift or lower two rows, but only the Noise floor beside carrier row is measured outside the carrier.
test('experiment 14\'s Try has exactly one answer, and experiment 15 does not give away its answer', () => {
  const rows = (c) => evaluate(at(13, c)).sites.A, rain = rows({}), point = rows({ rainDb: 0, mispointDb: 10 });
  const flips = [['floor', 'floorDeltaDb'], ['inCarrier', 'inCarrierDeltaDb'], ['carrier', 'carrierDeltaDb'], ['beacon', 'beaconDeltaDb']].filter(([, k]) => rain[k] > 0.05 && point[k] < -0.05).map(([r]) => r);
  assert.deepEqual(flips, ['floor', 'inCarrier']);
  assert.match(rendered(13), /Antenna mispointing loss, also in the Site A conditions box, to 10 dB\. Which row, measured just outside your carrier, rises with rain but falls with mispointing\?$/); assert.doesNotMatch(rendered(13), /Noise floor beside carrier row|\+1\.4/);
  assert.match(rendered(13), /Try this yourself: note each Site A reading, then set Rain fade to 0 dB/);
  assert.doesNotMatch(rendered(14), /one site|that site|Site A’s receive feed/);
});

// Clarity round 1: the wording each pick set.
test('the experiments keep the clarity round 1 wording', () => {
  assert.match(rendered(0), /Enabled, in the Simulated interference box, turns the interference on and off\./); assert.match(rendered(0), /Open the Field guide for each problem’s signs\./);
  assert.match(rendered(1), /The tone’s line hides among the noisy peaks of your carrier’s flat top, then climbs far above the Level on the analyzer, because the analyzer shows density in each RBW\./);
  assert.match(rendered(2), /Links with error correction barely degrade/); assert.doesNotMatch(rendered(2), /Coded|trend/);
  assert.match(rendered(4), /At the start a wideband signal covers both carriers\./);
  assert.doesNotMatch(rendered(5), /robs the tube/);
  assert.match(rendered(7), /Any modulated signal behaves like extra noise/);
  assert.match(rendered(9), /^A transponder has one output tube, shared by every signal in the transponder’s band\./);
  assert.match(rendered(10), /Try this yourself: raise Carrier power, in the Transmit site box, to \+10 dB\. What share does your carrier get, and does the Margin row reach zero\?$/);
  assert.match(rendered(13), /The beacon is sent outside the transponder’s band, so only rain or pointing moves the beacon\./);
  assert.match(rendered(14), /^This is Learn step 13\./); assert.match(rendered(14), /Enters on calls a receive-feed leak Downlink\. Try this yourself:/);
  assert.match(rendered(16), /Part 2, more power: with ALC on, Carrier power at \+10 dB brings your carrier to Locked, 4\.8 dB, but robs the other carrier, whose margin falls from 6\.1 to 1\.5 dB\. /);
});
// Clarity round 2: the wording each pick set.
test('the experiments keep the clarity round 2 wording', () => {
  assert.match(rendered(1), /Try this yourself: raise the Level\. What does the C\/I row read at the last Level where the Receiver row for Site A reads Locked\?$/);
  assert.match(rendered(2), /so watch Es\/N0 over time to get a warning before service drops\./);
  assert.match(rendered(2), /The start Level, −11 dB, is the lowest that reads FEC failing\. Try this yourself: lower Level relative to nominal carrier, in the Simulated interference box\. How many dB below −11 dB is the highest Level that reads Locked\?$/); assert.match(rendered(2), /^This is Learn step 3, from the far side of the cliff\./);
  assert.match(rendered(3), /Which MODCODs bring the Other carrier row to Locked, and with what margin\?$/);
  assert.match(rendered(4), /^This is Learn step 8 again\. At the start/); assert.match(rendered(4), /The same power spread wider puts less in each MHz: 3 dB less for each doubling of the width\./);
  assert.match(rendered(5), /Sweep span, in the Simulated interference box, sets how far the tone travels, and Sweep period the time for one round trip\. Try this yourself:/);
  assert.match(rendered(5), /^This is Learn step 9 again\. At the start a swept tone/);
  assert.match(rendered(5), /and the note under the Site comparison table reads 81% above threshold and 72% usable\. Above threshold means Es\/N0 meets the MODCOD’s need\. Usable is less, as after each hit a receiver needs relock time to find the carrier\. /);
  assert.match(rendered(6), /A tone adds a fixed-size arrow that points a different way on every symbol, so each cluster/);
  assert.match(rendered(7), /Any modulated signal behaves like extra noise, because the modulation gives the added arrow a new length and direction on every symbol, so each cluster/);
  assert.match(rendered(7), /to 0\.1 MHz, where the signal looks almost like a tone in the Spectrum box\. Do the clouds turn into rings\?$/);
  assert.match(rendered(9), /The tube has a fixed maximum output, so near that maximum all signals draw from one fixed budget\./); assert.doesNotMatch(rendered(9), /DC power/);
  assert.match(rendered(9), /uses power too\. The controls under Second carrier set the other station’s carrier\. Try this yourself:/);
  assert.match(rendered(14), /Set Polarization, in the Spectrum box, to Opposite, and at every site the block rises while the other carrier sinks into the noise floor\. /);
  assert.match(rendered(15), /At the start only Site A is hit, and in the Site A conditions box Rain fade reads 0 dB and Antenna mispointing loss 2 dB\./);
  assert.match(rendered(15), /With no rain, a beacon drop says this antenna is off peak/); assert.match(rendered(15), /Off peak, the dish’s beam also reaches a neighbouring satellite\. That satellite’s signal comes down through the same sky as your carrier\. A local emitter would leave the beacon alone\. Try this yourself: raise Rain fade to 6 dB\. Does the C\/I row change, and does the Margin row\?$/);
  assert.match(rendered(16), /^This is Learn step 18\. At the start Transponder ALC, in the Transmit site box, is off and the Margin row/); assert.match(rendered(16), /Try this yourself: with ALC off, can Carrier power alone bring your carrier to Locked\?$/);
  assert.match(rendered(17), /misconfigured ground stations/); assert.match(rendered(17), /to locate the source\. Most interference is accidental:/);
  assert.match(rendered(17), /Satellite input, where a block covers your carrier\. Try this yourself: hover over or tap each block edge\. From the edges, what centre frequency and bandwidth would you report, and does Occupied width, in the Simulated interference box, agree\?$/);
});
// Clarity round 3: the wording each pick set.
test('the experiments keep the clarity round 3 wording', () => {
  assert.match(rendered(0), /The Spectrum box is the analyzer, and the Site comparison box reads each site\. The Where the transponder’s power goes box shows how the tube’s output splits\. /);
  assert.match(rendered(3), /^This is Learn step 5\. At the start the tone sits at \+8 MHz, on the other carrier\. In the Site comparison box, the Receiver row reads Locked, the Margin row 6\.1 dB, and the Other carrier row reads /);
  assert.match(rendered(3), /The other station could harden that carrier with the controls under Second carrier, in the Transmit site box\. Try this yourself: leaving Second carrier ticked, change MODCOD under Second carrier\./);
  assert.match(rendered(7), /^This is Learn step 7 again\. At the start/);
  assert.match(rendered(8), /reads Downlink \(Site A only\), so the tone joins at the Site A antenna\./);
  assert.match(rendered(14), /The block is a carrier on the other polarization leaking into yours\./);
  assert.match(rendered(14), /to Downlink \(Site A only\)\. What does the On opposite pol row read at each site\?$/);
  assert.match(rendered(16), /Try this yourself: with ALC off, can Carrier power alone bring your carrier to Locked\?$/);
  assert.match(rendered(17), / Operators compare the signal through two satellites to locate the source\. Most interference is accidental: misconfigured ground stations, polarization errors or faulty equipment\./);
  assert.match(rendered(11), /Try this yourself: raise Level relative to nominal carrier, in the Simulated interference box, to \+20 dB\. What does ALC apply now, and why no more\?$/);
  for (const [k, from] of [[4, 'with the width shown'], [5, 'power-robbing'], [7, 'with the width shown']]) assert.ok(!rendered(k).includes(from) && !LESSONS[k].uses.includes(from), `experiment ${k + 1}: ${from}`);
});
// Clarity round 4: the wording each pick set.
test('the experiments keep the clarity round 4 wording', () => {
  assert.match(rendered(1), /^This is Learn step 2 again\. At the start/); assert.match(rendered(1), / Interference power adds to noise power\. /);
  assert.match(rendered(6), /^This is Learn step 6 again\. At the start a tone sits on your QPSK 3\/4 carrier at −9 dB, and in the Site comparison box Es\/N0 reads 8\.2 dB and the Margin row 4\.2 dB\./);
  assert.match(rendered(4), /Try this yourself: Occupied width, in the Simulated interference box, starts at 36 MHz\. Before you set Occupied width to 60 MHz, less than one doubling, what do you predict the C\/I row will read\?$/);
  assert.match(rendered(16), / Part 1, move or harden: The Receiver row reads /);
  // No experiment uses Symbol rate, so main.js hides those sliders on the Experiments tab.
  LESSONS.forEach((l, k) => assert.doesNotMatch(rendered(k), /Symbol rate/, `experiment ${k + 1}`));
});
// Raising Carrier power robs the other carriers, so the live line never praises it.
test('experiment 17\'s live line rejects Carrier power above 0 dB, even when Locked', () => {
  for (const change of [{ alc: true, trimDb: 10 }, { carrierMHz: 0, trimDb: 3 }]) {
    const t = rendered(16, change);
    assert.match(t, /Your carrier now reads Locked, [\d.]+ dB, but Carrier power above 0 dB robs the other carrier, so set Carrier power back to 0 dB\./, JSON.stringify(change));
    assert.doesNotMatch(t, /Mbit\/s/); assert.ok(t.length <= 600, t.length);
  }
  // With Second carrier off there is no other carrier to rob.
  const alone = rendered(16, { neighborOn: false, carrierMHz: 0, trimDb: 3 });
  assert.match(alone, /Your carrier now reads Locked, 8\.1 dB, but Carrier power above 0 dB would rob other carriers sharing the tube, so set Carrier power back to 0 dB\./);
  assert.doesNotMatch(alone, /robs the other carrier,? so/);
  assert.match(rendered(16, { alc: true, trimDb: 10 }), /Your carrier now reads Locked, 4\.8 dB, but/);
  assert.match(rendered(16, { carrierMHz: 0 }), /Your carrier now reads Locked, 6\.1 dB, at about 15\.0 Mbit\/s\./);
});

test('every ticket is tagged and keeps the text', () => {
  for (const c of CASES) { assert.deepEqual(c.introduces, []); assert.ok(c.uses.length > 0, c.id); }
  assert.deepEqual(Object.fromEntries(CASES.map((c) => [c.id, c.uses])), {
    rain: ['rain-fade', 'noise-floor', 'beacon', 'thermal-noise', 'pointing-loss'], mispoint: ['pointing-loss', 'peaking', 'beacon', 'noise-floor'],
    uplinkI: ['interference-path', 'modulated-interference', 'link-margin', 'spectrum', 'geolocation'], uplinkTone: ['interference-path', 'cw', 'waterfall', 'spectrum'],
    sweptI: ['swept-interference', 'waterfall', 'spectrum'], xpolI: ['cross-polarization', 'polarization', 'interference-path'], asiI: ['adjacent-satellite-interference', 'beacon', 'main-lobe', 'peaking'],
    healthy: ['lock-state', 'link-margin', 'carrier', 'spectrum'], downlinkI: ['interference-path', 'carrier', 'lnb'], overdrive: ['saturation', 'intermodulation', 'backoff', 'spectral-regrowth', 'transponder'],
    robbing: ['power-robbing', 'twta', 'carrier'],
  });
  assert.match(CASES.find((c) => c.id === 'rain').why, /^Only Site A dropped, and its noise floor rose\./);
});
