import test from 'node:test';
import assert from 'node:assert/strict';
import { createGrid, createSignal, amplifier, levelOf, dbmToVolts, voltsToDbm, fft } from '../../lib/tones.js';
import { block, dbmToMw, mwToDbm, overlapFraction } from '../src/site/blocks.js';
import { limiterScale, stageGains, driveOf, thirdOrderProducts, secondOrderProducts, mixBlocks, SPUR_TABLE } from '../src/site/nonlinear.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `expected ${b} ± ${tol}, got ${a}`);
const cw = (id, mhz, dbm, extra = {}) => block({ id, kind: 'interferer', label: id, fHz: mhz * 1e6, bwHz: 1e3, avgDbm: dbm, ...extra });
const S = limiterScale(10, 60);
const sine = (inDbm) => ({ type: 'sine', volts: dbmToVolts(inDbm) });

test('P1dB: a sine at the input for +10 dBm out compresses 1 dB', () => {
  near(stageGains({ s: S, drive: sine(10 - 60 + 1) }).largeDb, -1, 0.05);
});

for (const strong of [-55, -45]) {
  test(`weak-tone gain drop matches the tone engine with a ${strong} dBm blocker`, () => {
    const g = createGrid([{ id: 'a', hz: 3900e6 }, { id: 'b', hz: 4100e6 }], 7);
    const out = amplifier(createSignal(g, [{ id: 'a', dbm: strong }, { id: 'b', dbm: -100 }]), { gainDb: 60, oip3Dbm: 20 });
    near(stageGains({ s: S, drive: sine(strong) }).smallDb, levelOf(out, [0, 1]) - (-100 + 60), 1);
  });
}

test('two-tone 2f1 − f2 matches the tone engine', () => {
  const g = createGrid([{ id: 'a', hz: 3900e6 }, { id: 'b', hz: 3910e6 }], 7);
  const out = amplifier(createSignal(g, [{ id: 'a', dbm: -60 }, { id: 'b', dbm: -60 }]), { gainDb: 60, oip3Dbm: 20 });
  const p = thirdOrderProducts([cw('a', 3900, -60), cw('b', 3910, -60)], -40).find((b) => Math.abs(b.fHz - 3890e6) < 1);
  assert.equal(p.kind, 'im3');
  near(p.avgDbm + 60, levelOf(out, [2, -1]), 1);
});

test('IM3 slope is 3:1 and triple beats sit 6 dB above the pair formula', () => {
  const at = (p) => thirdOrderProducts([cw('a', 3900, p), cw('b', 3910, p)], -40).find((b) => Math.abs(b.fHz - 3890e6) < 1).avgDbm;
  near(at(-50) - at(-60), 30, 0.1);
  const t = thirdOrderProducts([cw('a', 3900, -60), cw('b', 3910, -60), cw('c', 3950, -60)], -40).find((b) => Math.abs(b.fHz - 3860e6) < 1);
  near(t.avgDbm, -180 + 80 + 6, 1e-9);
  assert.equal(t.bwHz, 3e3);
});

test('products and spurs are never used as sources, and tiny products are dropped', () => {
  const junk = block({ id: 'p', kind: 'im3', label: 'p', fHz: 3950e6, bwHz: 1e3, avgDbm: -30 });
  assert.equal(thirdOrderProducts([cw('a', 3900, -60), junk], -40).length, 0);
  assert.equal(thirdOrderProducts([cw('a', 3900, -150), cw('b', 3910, -150)], -40).length, 0);
});

// Nine seeded random-phase tones on FFT bins stand in for a flat 100 MHz noise block.
function nineToneWindowMw(totalDbm, seeds) {
  const N = 65536, m = 32, d = 100e6 / 9, df = d / m, c = Math.round(3930e6 / df);
  const s = dbmToVolts(20 - 60) * Math.sqrt(3 / 8), a = dbmToVolts(totalDbm - 10 * Math.log10(9));
  const cos = Float64Array.from({ length: N }, (_, n) => Math.cos((2 * Math.PI * n) / N));
  let sum = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    let r = seed;
    const rnd = () => (r = (r * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    const offs = Array.from({ length: 9 }, () => Math.floor(rnd() * N));
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let n = 0; n < N; n++) {
      let x = 0;
      for (let k = 0; k < 9; k++) x += a * cos[((c + (k - 4) * m) * n + offs[k]) % N];
      re[n] = x / Math.sqrt(1 + (x * x) / (s * s));
    }
    fft(re, im, -1);
    const mw = (k) => ((2 * Math.hypot(re[k], im[k])) / N) ** 2 / 100 / 1e-3;
    // The 4030 MHz window edge lands on a product bin, so that bin counts half.
    for (let k = c + 4.5 * m + 1; k < c + 9 * m; k++) sum += mw(k);
    sum += mw(c + 9 * m) / 2;
  }
  return sum / seeds;
}

test('self-regrowth matches a 9-tone limiter simulation in 3980–4030 MHz at small signal', () => {
  const noise = block({ id: 'g', kind: 'interferer', label: '5G', fHz: 3930e6, bwHz: 100e6, avgDbm: -75, noiseLike: true });
  const self = thirdOrderProducts([noise], -40).filter((b) => b.kind === 'self');
  assert.equal(self.length, 3);
  near(mwToDbm(self.reduce((t, b) => t + dbmToMw(b.avgDbm), 0)), 3 * -75 + 80 + 10 * Math.log10(2), 1e-9);
  const model = mwToDbm(self.reduce((t, b) => t + dbmToMw(b.avgDbm) * overlapFraction(b, 3980e6, 4030e6), 0));
  near(model, mwToDbm(nineToneWindowMw(-75, 32)), 2);
});

// 2·(noise) − CW: nine random-phase tones for the 100 MHz block plus one CW tone, summed over the 17 product bins.
function noiseTimesCwMw(noiseDbm, cwDbm, seeds) {
  const N = 65536, m = 32, df = 100e6 / 9 / m, c = Math.round(3930e6 / df), r = Math.round(2800e6 / df);
  const s = dbmToVolts(20 - 60) * Math.sqrt(3 / 8), a = dbmToVolts(noiseDbm - 10 * Math.log10(9)), A = dbmToVolts(cwDbm);
  const cos = Float64Array.from({ length: N }, (_, n) => Math.cos((2 * Math.PI * n) / N));
  let sum = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    let q = seed;
    const rnd = () => (q = (q * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    const offs = Array.from({ length: 9 }, () => Math.floor(rnd() * N));
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let n = 0; n < N; n++) {
      let x = A * cos[(r * n) % N];
      for (let k = 0; k < 9; k++) x += a * cos[((c + (k - 4) * m) * n + offs[k]) % N];
      re[n] = x / Math.sqrt(1 + (x * x) / (s * s));
    }
    fft(re, im, -1);
    for (let j = -8; j <= 8; j++) sum += ((2 * Math.hypot(re[2 * c - r + j * m], im[2 * c - r + j * m])) / N) ** 2 / 100 / 1e-3;
  }
  return sum / seeds;
}

test('2·(5G) − radar: a noise-like doubled input sits 3 dB above the CW formula, as a limiter simulation shows', () => {
  const noise = block({ id: 'g', kind: 'interferer', label: '5G', fHz: 3930e6, bwHz: 100e6, avgDbm: -75, noiseLike: true });
  const p = thirdOrderProducts([noise, cw('r', 2800, -60)], -40).find((b) => b.id === 'im3:g:r');
  near(p.avgDbm, mwToDbm(noiseTimesCwMw(-75, -60, 16)), 1);
  // The doubled CW tone keeps the plain formula, and so does a triple beat with a noise-like input.
  near(thirdOrderProducts([noise, cw('r', 2800, -60)], -40).find((b) => b.id === 'im3:r:g').avgDbm, 2 * -60 - 75 + 80, 1e-9);
});

test('a sine 30 dB past P1dB gives finite gains with smallDb < largeDb < 0', () => {
  const { largeDb, smallDb } = stageGains({ s: S, drive: sine(10 - 60 + 1 + 30) });
  assert.ok(Number.isFinite(largeDb) && Number.isFinite(smallDb));
  assert.ok(smallDb < largeDb && largeDb < 0, `${smallDb} ${largeDb}`);
});

test('driveOf picks sine for one dominant CW and gauss otherwise, with pulse peaks', () => {
  const noise = block({ id: 'g', kind: 'interferer', label: '5G', fHz: 3.9e9, bwHz: 1e8, avgDbm: -40, peakDbm: -30, noiseLike: true });
  const radar = cw('r', 2800, -60, { peakDbm: -20 });
  assert.equal(driveOf([cw('a', 3900, -30), cw('b', 3950, -60)], { pulse: false }).type, 'sine');
  const g = driveOf([noise, radar], { pulse: false });
  assert.equal(g.type, 'gauss');
  near(g.volts, dbmToVolts(mwToDbm(dbmToMw(-40) + dbmToMw(-60))) / Math.SQRT2, 1e-12);
  const p = driveOf([noise, radar], { pulse: true });
  assert.equal(p.type, 'sine');
  near(p.volts, dbmToVolts(mwToDbm(dbmToMw(-40) + dbmToMw(-20))), 1e-12);
});

test('second-order products', () => {
  const out = secondOrderProducts([cw('a', 1000, -30), cw('b', 1200, -40)], 20);
  const at = (mhz) => out.find((b) => Math.abs(b.fHz - mhz * 1e6) < 1);
  near(at(2200).avgDbm, -90, 1e-9);
  near(at(200).avgDbm, -90, 1e-9);
  near(at(2000).avgDbm, -86, 1e-9);
  assert.ok(out.every((b) => b.kind === 'im2'));
});

test('mixer: wanted, image, no (1, 1) spur, and spur slope', () => {
  const out = mixBlocks([cw('c', 4100, -40), cw('i', 1000, -40)], { convGainDb: -6, spurTable: SPUR_TABLE, refRfDbm: -10 });
  const wanted = out.find((b) => b.id === 'c');
  near(wanted.fHz, 1650e6, 1e-3);
  near(wanted.avgDbm, -46, 1e-9);
  const image = out.find((b) => b.kind === 'image');
  near(image.fHz, 1450e6, 1e-3);
  const spurs = out.filter((b) => b.kind === 'spur');
  assert.ok(spurs.length > 0);
  for (const hz of [1650e6, 6550e6, 1450e6, 3450e6]) assert.ok(!spurs.some((b) => Math.abs(b.fHz - hz) < 1), `(1, 1) spur at ${hz}`);
  const dbc = (p, id) => {
    const o = mixBlocks([cw('c', 4100, p)], { convGainDb: -6, spurTable: SPUR_TABLE, refRfDbm: -10 });
    return o.find((b) => b.id === id).avgDbm - o.find((b) => b.id === 'c').avgDbm;
  };
  near(dbc(-20, 'spur:c:3:-2') - dbc(-30, 'spur:c:3:-2'), 10, 1e-9);
  near(dbc(-20, 'spur:c:2:+3') - dbc(-30, 'spur:c:2:+3'), 20, 1e-9);
  assert.equal(mixBlocks([cw('c', 4100, -90)], { convGainDb: -6, spurTable: SPUR_TABLE, refRfDbm: -10 }).length, 1);
});

test('products are capped at the limiter saturation level, 30 dB past P1dB', () => {
  const satInDbm = voltsToDbm(S), p = 10 - 60 + 1 + 30;
  const tones = [cw('a', 3900, p), cw('b', 3910, p)];
  const im3 = thirdOrderProducts(tones, -40, { satInDbm }).find((b) => Math.abs(b.fHz - 3890e6) < 1);
  assert.ok(im3.avgDbm <= satInDbm, `${im3.avgDbm} > ${satInDbm}`);
  assert.ok(secondOrderProducts(tones, 0, { satInDbm }).every((b) => b.avgDbm <= satInDbm));
  const noise = block({ id: 'g', kind: 'interferer', label: '5G', fHz: 3930e6, bwHz: 100e6, avgDbm: p, noiseLike: true });
  assert.ok(thirdOrderProducts([noise], -40, { satInDbm }).every((b) => b.avgDbm <= satInDbm));
});

test('products and spurs carry the input levels behind their formulas', () => {
  const a = cw('a', 3900, -40), b = cw('b', 3950, -50);
  const p = thirdOrderProducts([a, b], -10).find((x) => x.id === 'im3:a:b');
  assert.equal(p.math.rule, 'im3');
  assert.deepEqual(p.math.inputs.map((x) => x.dBm), [-40, -50]);
  near(2 * p.math.inputs[0].dBm + p.math.inputs[1].dBm - 2 * p.math.ipDbm, p.avgDbm, 1e-9);
  const s = mixBlocks([a], { convGainDb: 10 }).find((x) => x.kind === 'spur');
  assert.equal(s.math.rule, 'spur');
  near(s.math.ifDbm + s.math.dbc + (s.math.n - 1) * (s.math.inputs[0].dBm - s.math.refRfDbm), s.avgDbm, 1e-9);
});
