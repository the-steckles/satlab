import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, POINTS, couple } from '../src/settings.js';
import { ENBW, mulberry32, noiseDbm, signalDbmAt, pointDbm, mixerDbm, frontEnd, sweepRange, checkInput, combine } from '../src/engine.js';

const N = 2001, CENTER = 1e9;
// These tests were written for the old preset: 1 GHz center, 100 MHz span, Peak detector, Power averaging.
const OLD = { ...DEFAULTS, centerHz: CENTER, spanHz: 100e6, detector: 'peak', avgType: 'power' };
const empty = { signals: [] };
const avgDb = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const powerDb = (a) => 10 * Math.log10(avgDb(a.map((p) => 10 ** (p / 10))));
const sdDb = (a) => { const m = avgDb(a); return Math.sqrt(avgDb(a.map((p) => (p - m) ** 2))); };

// 2001 points over a flat empty span; binHz = span / 2000.
function sweep({ spanHz, rbwHz, vbwHz = rbwHz, detector, avgType = 'power', input = empty, seed = 1 }) {
  const s = { ...OLD, spanHz, rbwAuto: false, rbwHz, vbwAuto: false, vbwHz, detector, avgType };
  const c = couple(s), rand = mulberry32(seed), binHz = spanHz / (N - 1);
  return Array.from({ length: N }, (_, i) => pointDbm(CENTER - spanHz / 2 + i * binHz, binHz, s, c, input, rand));
}

test('noise moves 10 dB per decade of RBW', () => {
  const a = powerDb(sweep({ spanHz: 1e9, rbwHz: 10e3, detector: 'average' }));
  const b = powerDb(sweep({ spanHz: 1e9, rbwHz: 100e3, detector: 'average', seed: 2 }));
  assert.ok(Math.abs(b - a - 10) <= 0.3, `${b - a}`);
});

test('VBW smooths noise without moving the average floor', () => {
  const a = sweep({ spanHz: 10e6, rbwHz: 100e3, detector: 'sample' });
  const b = sweep({ spanHz: 10e6, rbwHz: 100e3, vbwHz: 1e3, detector: 'sample' });
  assert.ok(sdDb(a) / sdDb(b) > 5, `${sdDb(a)} ${sdDb(b)}`);
  assert.ok(Math.abs(avgDb(a) - avgDb(b)) < 0.3, `${avgDb(a)} ${avgDb(b)}`);
});

test('log averaging reads noise 2.51 dB below power averaging', () => {
  // span 200 MHz: m = 10, real Exp(1) draws; span 1 GHz: m = 50, the normal shortcut
  for (const spanHz of [200e6, 1e9]) {
    const p = powerDb(sweep({ spanHz, rbwHz: 10e3, detector: 'average', avgType: 'power' }));
    const l = avgDb(sweep({ spanHz, rbwHz: 10e3, detector: 'average', avgType: 'log', seed: 2 }));
    assert.ok(Math.abs(p - l - 2.51) <= 0.2, `span ${spanHz}: ${p - l}`);
  }
});

test('noise floor: -174 dBm/Hz + NF + attenuation + 10log10(ENBW·RBW)', () => {
  const s = { ...OLD, preamp: false }, c = { rbwHz: 100e3, attenDb: 10 };
  const off = noiseDbm(s, c);
  assert.ok(Math.abs(off - (-174 + 24 + 10 + 10 * Math.log10(1.065e5))) <= 0.01, `${off}`);
  assert.ok(Math.abs(off - noiseDbm({ ...s, preamp: true }, c) - 15) <= 0.01);
  assert.ok(Math.abs(noiseDbm(s, c, -140) - off - 3.01) <= 0.01); // external noise equal to the analyzer's own
});

test('peak detector reads noise above the sample detector', () => {
  // binHz = 100 kHz, rbw = 10 kHz: m = 10
  const pk = avgDb(sweep({ spanHz: 200e6, rbwHz: 10e3, detector: 'peak' }));
  const sa = avgDb(sweep({ spanHz: 200e6, rbwHz: 10e3, detector: 'sample' }));
  assert.ok(pk > sa + 5, `${pk - sa}`);
});

test('with the peak detector, narrowing VBW lowers the displayed noise; the average detector does not move', () => {
  const pkWide = avgDb(sweep({ spanHz: 200e6, rbwHz: 10e3, detector: 'peak' }));
  const pkNarrow = avgDb(sweep({ spanHz: 200e6, rbwHz: 10e3, vbwHz: 100, detector: 'peak' }));
  assert.ok(pkWide - pkNarrow > 3, `${pkWide - pkNarrow}`);
  const avWide = avgDb(sweep({ spanHz: 200e6, rbwHz: 10e3, detector: 'average', seed: 2 }));
  const avNarrow = avgDb(sweep({ spanHz: 200e6, rbwHz: 10e3, vbwHz: 100, detector: 'average', seed: 3 }));
  assert.ok(Math.abs(avWide - avNarrow) < 0.3, `${avWide - avNarrow}`);
});

test('a CW reads its level at its frequency and falls 3 dB at ±RBW/2', () => {
  const sig = [{ kind: 'cw', freqHz: CENTER, dbm: -20 }];
  assert.ok(Math.abs(signalDbmAt(CENTER, sig, 100e3) + 20) <= 0.01);
  assert.ok(Math.abs(signalDbmAt(CENTER + 50e3, sig, 100e3) + 23.01) <= 0.01);
  assert.ok(Math.abs(signalDbmAt(CENTER - 50e3, sig, 100e3) + 23.01) <= 0.01);
});

test('a carrier integrates to its total power across its width', () => {
  const sig = [{ kind: 'carrier', freqHz: CENTER, dbm: -30, symbolRateHz: 1e6, rolloff: 0.2 }];
  const spanHz = 3e6, binHz = spanHz / (N - 1);
  for (const rbw of [10e3, 300e3]) { // below and above Rs/10
    let sum = 0;
    for (let i = 0; i < N; i++) sum += 10 ** (signalDbmAt(CENTER - spanHz / 2 + i * binHz, sig, rbw) / 10);
    const total = 10 * Math.log10(sum * binHz / (ENBW * rbw));
    assert.ok(Math.abs(total + 30) <= 0.3, `rbw ${rbw}: ${total}`);
  }
});

test('power averaging over many draws never goes below zero power', () => {
  // r1 near 1 and r2 = 0.5 give a normal draw of about -7.4; with m = 50 that would make 1 + Z/√m negative
  const seq = [1 - 1e-12, 0.5];
  let i = 0;
  const rand = () => seq[i++ % 2];
  const s = { ...OLD, detector: 'average', avgType: 'power' };
  const p = pointDbm(CENTER, 500e3, s, { rbwHz: 10e3, vbwHz: 10e3, attenDb: 10, detector: 'average', avgType: 'power' }, empty, rand);
  assert.ok(Number.isFinite(p), `${p}`);
});

// One full sweepRange over POINTS points with the average detector unless overridden.
function run(over, input = empty, seed = 1) {
  const s = { ...OLD, detector: 'average', ...over }, c = couple(s);
  return { s, c, pts: Array.from(sweepRange(s, c, input, 0, POINTS, mulberry32(seed))) };
}
const idx = (s, f) => Math.round((f - (s.centerHz - s.spanHz / 2)) / (s.spanHz / (POINTS - 1)));
const manual = { spanHz: 10e6, rbwAuto: false, rbwHz: 100e3, vbwAuto: false, vbwHz: 100e3, attenAuto: false };
const tone = (freqHz, dbm, extra) => ({ kind: 'cw', freqHz, dbm, ...extra });
const away = (s, pts) => pts.filter((_, i) => Math.abs(i - idx(s, CENTER)) > 100); // noise-only points

test('each 10 dB of attenuation raises the floor 10 dB and leaves a tone unchanged', () => {
  const input = { signals: [tone(CENTER, -30)] };
  const a = run({ ...manual, attenDb: 10 }, input), b = run({ ...manual, attenDb: 20 }, input, 2);
  const rise = powerDb(away(b.s, b.pts)) - powerDb(away(a.s, a.pts));
  assert.ok(Math.abs(rise - 10) <= 0.5, `${rise}`);
  const i = idx(a.s, CENTER);
  assert.ok(Math.abs(b.pts[i] - a.pts[i]) <= 0.1, `${a.pts[i]} ${b.pts[i]}`);
});

test('the preamp lowers the floor about 15 dB and overloads 20 dB sooner', () => {
  const off = run({ ...manual, attenDb: 10 }), on = run({ ...manual, attenDb: 10, preamp: true }, empty, 2);
  const drop = powerDb(off.pts) - powerDb(on.pts);
  assert.ok(Math.abs(drop - 15) <= 0.5, `${drop}`);
  const sig = [tone(CENTER, -10)]; // mixer -20 dBm without the preamp, 0 dBm with it; overload above -13
  assert.equal(mixerDbm(sig, on.s, on.c) - mixerDbm(sig, off.s, off.c), 20);
  assert.equal(frontEnd(sig, off.s, off.c).overload, false);
  assert.equal(frontEnd(sig, on.s, on.c).overload, true);
});

test('too little attenuation on two strong tones shows IM3 products and an overload flag', () => {
  const input = { signals: [tone(CENTER - 0.5e6, -5), tone(CENTER + 0.5e6, -5)] };
  const set = { ...manual, spanHz: 5e6, rbwHz: 10e3, vbwHz: 10e3 };
  const lo = CENTER - 1.5e6, hi = CENTER + 1.5e6;
  // atten 0: Pm = -5 dBm, products at 3·(-5) - 2·10 = -35 dBm
  const a = run({ ...set, attenDb: 0 }, input), fa = frontEnd(input.signals, a.s, a.c);
  assert.equal(fa.overload, true);
  for (const f of [lo, hi]) {
    const p = fa.signals.find((x) => x.freqHz === f);
    assert.ok(p && Math.abs(p.dbm + 35 + fa.compressDb) <= 0.01, `${p?.dbm}`); // compressed like the tones
    assert.ok(a.pts[idx(a.s, f)] > noiseDbm(a.s, a.c) + 40, `${a.pts[idx(a.s, f)]}`);
  }
  // atten 30: Pm = -35 dBm at the mixer, products -125 there, -95 dBm at the input; floor about -80
  const b = run({ ...set, attenDb: 30 }, input), fb = frontEnd(input.signals, b.s, b.c);
  assert.equal(fb.overload, false);
  for (const f of [lo, hi]) {
    const p = fb.signals.find((x) => x.freqHz === f);
    assert.ok(Math.abs(p.dbm + 95) <= 0.01 && p.dbm < noiseDbm(b.s, b.c) - 10, `${p.dbm}`);
  }
});

test('unequal tones give the textbook products: 2·Pa + Pb − 2·IIP3 next to the stronger tone', () => {
  const s = { ...OLD, ...manual, attenDb: 0 }, c = couple(s);
  const fa = CENTER - 0.5e6, fb = CENTER + 0.5e6;
  const f = frontEnd([tone(fa, -5), tone(fb, -25)], s, c);
  const at = (hz) => f.signals.find((x) => x.freqHz === hz).dbm;
  assert.ok(Math.abs(at(2 * fa - fb) + 55) <= 0.05, `${at(2 * fa - fb)}`); // 2·(-5) - 25 - 20
  assert.ok(Math.abs(at(2 * fb - fa) + 75) <= 0.05, `${at(2 * fb - fa)}`); // -5 + 2·(-25) - 20
});

test('very strong tones compress, and their products never read above them', () => {
  const s = { ...OLD, ...manual, attenDb: 0 }, c = couple(s);
  const f = frontEnd([tone(CENTER - 0.5e6, 10), tone(CENTER + 0.5e6, 10)], s, c);
  const tones = f.signals.slice(0, 2).map((x) => x.dbm), products = f.signals.slice(2).map((x) => x.dbm);
  for (const p of products) assert.ok(p < Math.min(...tones), `products ${products} tones ${tones}`);
});

test('compression is exactly 1 dB at the mixer P1dB and none 2 dB below it', () => {
  const s = { ...OLD, ...manual, attenDb: 10 }, c = couple(s);
  const at = (dbm) => frontEnd([tone(CENTER, dbm)], s, c); // atten 10: input +7 puts -3 dBm on the mixer
  const p1 = at(7), below = at(5);
  assert.ok(Math.abs(p1.compressDb - 1) <= 0.01, `${p1.compressDb}`);
  assert.ok(Math.abs(p1.signals[0].dbm - 6) <= 0.01, `${p1.signals[0].dbm}`);
  assert.equal(below.compressDb, 0);
  assert.equal(below.signals[0].dbm, 5);
  const hot = at(17); // mixer +7: 1 + 0.5·10 = 6 dB low
  assert.ok(Math.abs(hot.signals[0].dbm - (17 - 6)) <= 0.01, `${hot.signals[0].dbm}`);
});

test('in FFT a strong carrier hides a weak neighbor that swept mode shows', () => {
  const input = { signals: [
    { kind: 'carrier', freqHz: CENTER, dbm: -20, symbolRateHz: 1e6, rolloff: 0.2 },
    tone(1.003e9, -95),
  ] };
  const set = { spanHz: 10e6, rbwAuto: false, rbwHz: 1e3, vbwAuto: false, vbwHz: 1e3, refDbm: 0 };
  const point = (sweepType, detector, f = 1.003e9) => { // power mean of 50 reads of one point
    const s = { ...OLD, detector, ...set, sweepType }, c = couple(s), rand = mulberry32(3), i = idx(s, f);
    const reads = Array.from({ length: 50 }, () => sweepRange(s, c, input, i, i + 1, rand)[0]);
    return { s, c, dbm: powerDb(reads) };
  };
  const fft = point('auto', 'average');
  assert.equal(fft.c.type, 'fft');
  assert.equal(frontEnd(input.signals, fft.s, fft.c).overload, false);
  assert.ok(Math.abs(fft.dbm - (-20 - 70)) <= 3, `fft ${fft.dbm}`); // floor raised to -90
  // Each point spans 10 RBWs, so the Average detector would spread the tone 10 dB down; Peak shows it.
  const swept = point('swept', 'peak'), beside = point('swept', 'peak', 1.0035e9);
  assert.ok(swept.dbm >= beside.dbm + 8, `swept ${swept.dbm} noise beside ${beside.dbm}`);
});

test('in FFT a burst on for part of a capture reads low and wide', () => {
  const set = { spanHz: 20e3, rbwAuto: false, rbwHz: 1e3, vbwAuto: false, vbwHz: 1e3 };
  const q = 0.25, acqS = 2 / 1e3, binHz = 20e3 / (POINTS - 1);
  const full = run(set, { signals: [tone(CENTER, -20)] }), burst = run(set, { signals: [tone(CENTER, -20, { q })] }, 2);
  assert.equal(full.c.type, 'fft');
  const i = idx(full.s, CENTER);
  assert.ok(Math.abs(burst.pts[i] - full.pts[i] + 6.02) <= 0.1, `${burst.pts[i] - full.pts[i]}`);
  // half-power width, edges interpolated between points
  const pk = burst.pts[i], cut = pk - 3.01;
  let l = i, r = i;
  while (burst.pts[l - 1] >= cut) l--;
  while (burst.pts[r + 1] >= cut) r++;
  const edge = (a, b) => (burst.pts[a] - cut) / (burst.pts[a] - burst.pts[b]);
  const width = (r - l + edge(l, l - 1) + edge(r, r + 1)) * binHz;
  // 1 Hz allowance: the edge points sit right on the cut, so Float32 output can land a hair either side
  assert.ok(width >= 1 / (q * acqS) - 1, `${width}`);
});

test('more than +30 dBm or DC without a block damages the input', () => {
  const block = { dcBlock: true }, open = { dcBlock: false };
  assert.equal(checkInput({ signals: [tone(CENTER, 29)] }, open), null);
  const hot = checkInput({ signals: [tone(CENTER, 28), tone(2e9, 28)] }, block); // +31 dBm together
  assert.equal(hot?.cause, 'power');
  assert.match(hot.text, /\+31\.0 dBm/);
  assert.equal(checkInput({ signals: [], dcVolts: 5 }, open)?.cause, 'dc');
  assert.equal(checkInput({ signals: [], dcVolts: 5 }, block), null);
  assert.equal(checkInput({ signals: [], dcVolts: -5 }, open)?.cause, 'dc');
  assert.equal(checkInput({ signals: [tone(CENTER, 35)], dcVolts: 5 }, open)?.cause, 'power'); // power is reported first
});

test('combine: prev = null starts fresh for every mode; then max, min and the running average', () => {
  for (const mode of ['write', 'max', 'min', 'avg']) assert.equal(combine(mode, null, -50, 1, 'power'), -50);
  assert.equal(combine('write', -10, -50, 3, 'power'), -50);
  assert.equal(combine('max', -10, -50, 3, 'power'), -10);
  assert.equal(combine('min', -10, -50, 3, 'power'), -50);
  // Second sweep of a power average: mean of 1 mW and 0 mW-ish → about −3 dB.
  assert.ok(Math.abs(combine('avg', 0, -100, 2, 'power') - -3.01) < 0.01);
  assert.equal(combine('avg', 0, -100, 2, 'log'), -50);
});

test('a point wider than the RBW: Peak catches a CW between point centres, Average spreads it, Sample misses it', () => {
  const rbwHz = 1e3, binHz = 10 * rbwHz, f0 = CENTER + 0.3 * binHz, P = -30; // tone inside the bucket of CENTER, off its centre
  const s0 = { ...OLD, spanHz: 1000 * binHz, rbwAuto: false, rbwHz, vbwAuto: false, vbwHz: rbwHz, preamp: true };
  const input = { signals: [tone(f0, P)] };
  const read = (detector, n = 1) => {
    const s = { ...s0, detector }, c = couple(s), rand = mulberry32(5);
    return Array.from({ length: n }, () => pointDbm(CENTER, binHz, s, c, input, rand));
  };
  const peak = read('peak')[0];
  assert.ok(Math.abs(peak - P) <= 0.1, `peak ${peak}`);
  const avg = powerDb(read('average', 50));
  const want = P + 10 * Math.log10(ENBW * rbwHz / binHz);
  assert.ok(Math.abs(avg - want) <= 0.5, `average ${avg} want ${want}`);
  const sample = read('sample')[0];
  assert.ok(sample < P - 20, `sample ${sample}`);
});

test('a too-fast manual sweep reads a CW peakLossDb low; auto sweep reads it true', () => {
  const set = { spanHz: 1e6, detector: 'peak' }, input = { signals: [tone(CENTER, -20)] };
  const fast = run({ ...set, sweepAuto: false, sweepS: 1e-3 }, input), auto = run(set, input, 2);
  assert.ok(fast.c.uncal && fast.c.peakLossDb > 6, `${fast.c.peakLossDb}`); // mu = 10: about 6.5 dB
  const i = idx(fast.s, CENTER);
  assert.ok(Math.abs(fast.pts[i] - (-20 - fast.c.peakLossDb)) <= 0.2, `fast ${fast.pts[i]}`);
  assert.ok(Math.abs(auto.pts[i] + 20) <= 0.2, `auto ${auto.pts[i]}`);
});

test('a carrier is noise-like: it scatters with Sample/Clear-Write and averages to its true density with Average/power', () => {
  const input = { signals: [{ kind: 'carrier', freqHz: CENTER, dbm: -30, symbolRateHz: 1e6, rolloff: 0.2 }] };
  const set = { spanHz: 1e6, rbwAuto: false, rbwHz: 10e3, vbwAuto: false, vbwHz: 10e3 };
  const flat = (r) => r.pts.filter((_, i) => Math.abs(i - idx(r.s, CENTER)) < 350); // inside the flat top
  const density = -30 - 60 + 10 * Math.log10(ENBW * 10e3); // -90 dBm/Hz in the RBW's noise bandwidth
  const sample = flat(run({ ...set, detector: 'sample' }, input));
  assert.ok(sdDb(sample) > 4, `sample sd ${sdDb(sample)}`); // Exp(1) power in dB: 5.6 dB
  const avg = flat(run({ ...set, detector: 'average', avgType: 'power' }, input, 2));
  assert.ok(Math.abs(powerDb(avg) - density) <= 0.3, `average ${powerDb(avg)} want ${density}`);
});

test('a CW stays steady with Sample/Clear-Write', () => {
  const r = run({ spanHz: 1e6, detector: 'sample' }, { signals: [tone(CENTER, -20)] });
  const reads = Array.from({ length: 20 }, (_, k) => sweepRange(r.s, r.c, { signals: [tone(CENTER, -20)] }, 500, 501, mulberry32(k))[0]);
  assert.ok(sdDb(reads) < 0.01, `${sdDb(reads)}`);
});

test('a noise marker or channel power forces the Average detector with power averaging', () => {
  const noise = couple({ ...OLD, markers: [{ mode: 'noise', idx: 500, trace: 0 }] });
  assert.deepEqual([noise.detector, noise.avgType, noise.detForcedBy], ['average', 'power', 'Noise Mkr']);
  const ch = couple({ ...OLD, detector: 'sample', avgType: 'log', meas: { bwHz: 1e6 } });
  assert.deepEqual([ch.detector, ch.avgType, ch.detForcedBy], ['average', 'power', 'Ch Pwr']);
  const free = couple({ ...OLD, detector: 'sample', avgType: 'log' });
  assert.deepEqual([free.detector, free.avgType, free.detForcedBy], ['sample', 'log', null]);
});

test('CW in noise wanders by voltage addition', () => {
  const s = { ...OLD, ...manual, rbwHz: 10e3, vbwHz: 10e3, detector: 'sample' }, c = couple(s);
  const floor = noiseDbm(s, c, -Infinity, CENTER), binHz = s.spanHz / (POINTS - 1);
  const sd = (snrDb) => {
    const input = { signals: [tone(CENTER, floor + snrDb)] }, rand = mulberry32(4);
    return sdDb(Array.from({ length: 2000 }, () => pointDbm(CENTER, binHz, s, c, input, rand)));
  };
  const at20 = sd(20), at40 = sd(40);
  assert.ok(at20 >= 0.45 && at20 <= 0.8, `20 dB: ${at20}`);
  assert.ok(at40 < 0.1, `40 dB: ${at40}`);
});

const avgNoise = { spanHz: 1e6, rbwAuto: false, rbwHz: 10e3, detector: 'average', avgType: 'power' };

test('a slower sweep steadies the Average detector', () => {
  const auto = run(avgNoise), slow = run({ ...avgNoise, sweepAuto: false, sweepS: 1 }, empty, 2);
  assert.ok(sdDb(slow.pts) <= sdDb(auto.pts) / 3, `slow ${sdDb(slow.pts)} auto ${sdDb(auto.pts)}`);
});

test('VBW smooths power averaging', () => {
  const auto = run(avgNoise), narrow = run({ ...avgNoise, vbwAuto: false, vbwHz: 100 }, empty, 2);
  assert.ok(sdDb(narrow.pts) <= sdDb(auto.pts) / 3, `vbw 100 ${sdDb(narrow.pts)} auto ${sdDb(auto.pts)}`);
});

test('a VBW-limited sweep that is too fast reads low', () => {
  const set = { spanHz: 1e6, rbwAuto: false, rbwHz: 10e3, vbwAuto: false, vbwHz: 100, sweepAuto: false, sweepS: 0.1, detector: 'peak' };
  const r = run(set, { signals: [tone(CENTER, -20)] });
  assert.ok(r.c.uncal && r.c.peakLossDb > 3, `${r.c.uncal} ${r.c.peakLossDb}`);
  const pk = Math.max(...r.pts);
  assert.ok(pk <= -23, `peak ${pk}`);
});

test('the floor rises at microwave frequencies', () => {
  const s = { ...OLD }, c = { rbwHz: 100e3, attenDb: 10 }, at = (f) => noiseDbm(s, c, -Infinity, f) - noiseDbm(s, c, -Infinity, 1e9);
  assert.ok(Math.abs(at(14.25e9) - 8) <= 0.01, `${at(14.25e9)}`);
  assert.ok(Math.abs(at(12e9) - 4) <= 0.01, `${at(12e9)}`);
  assert.ok(Math.abs(at(3e9)) <= 0.01, `${at(3e9)}`);
});

test('with points 10 RBWs wide, the Average detector still adds a carrier up to its power', () => {
  const input = { signals: [{ kind: 'carrier', freqHz: CENTER, dbm: -30, symbolRateHz: 1e6, rolloff: 0.2 }] };
  for (const rbwHz of [1e3, 300e3]) { // density path and sub-tone path
    const binHz = 10 * rbwHz, s = { ...OLD, rbwAuto: false, rbwHz, vbwAuto: false, vbwHz: rbwHz, detector: 'average' };
    const c = couple(s), rand = mulberry32(9), n = Math.ceil(1.5e6 / binHz) + 2, REPS = 100; // the carrier is noise-like, so average 100 sweeps
    let mw = 0;
    for (let r = 0; r < REPS; r++) for (let k = -n; k <= n; k++) mw += 10 ** (pointDbm(CENTER + k * binHz + 0.37 * binHz, binHz, s, c, input, rand) / 10);
    const total = 10 * Math.log10(mw / REPS * binHz / (ENBW * rbwHz));
    assert.ok(Math.abs(total - -30) <= 0.3, `rbw ${rbwHz}: ${total}`);
  }
});

const median = (a) => { const v = [...a].sort((x, y) => x - y); return v[v.length >> 1]; };

test('Normal shows a tone at its level and noise between sample and peak', () => {
  const set = { centerHz: CENTER, spanHz: 100e6, rbwAuto: false, rbwHz: 10e3, vbwAuto: false, vbwHz: 10e3 };
  const pts = run({ ...set, detector: 'normal' }).pts, nm = median(pts);
  const sa = median(run({ ...set, detector: 'sample' }, empty, 2).pts);
  const pk = median(run({ ...set, detector: 'peak' }, empty, 3).pts);
  assert.ok(sa < nm && nm < pk, `sample ${sa} normal ${nm} peak ${pk}`);
  // Rosenfell on noise: odd points show the negative peak, well under the Sample median.
  const odd = median(pts.filter((_, i) => i % 2));
  assert.ok(odd < sa - 5, `odd ${odd} sample ${sa}`);
  const r = run({ ...set, detector: 'normal' }, { signals: [tone(CENTER, -40)] }, 4);
  assert.ok(Math.abs(r.pts[idx(r.s, CENTER)] + 40) <= 0.5, `${r.pts[idx(r.s, CENTER)]}`);
});

test('Peak with a narrow VBW reads noise near the log average', () => {
  const set = { centerHz: CENTER, spanHz: 1e6, rbwAuto: false, rbwHz: 10e3, vbwAuto: false, vbwHz: 100 };
  const pk = median(run({ ...set, detector: 'peak' }).pts);
  const lg = median(run({ ...set, detector: 'average', avgType: 'log' }, empty, 2).pts);
  assert.ok(Math.abs(pk - lg) <= 1.5, `peak ${pk} log ${lg}`);
});

test('Peak with one sample per point draws no extra random number', () => {
  const s = { ...DEFAULTS, centerHz: CENTER }, c = { rbwHz: 10e3, vbwHz: 10e3, attenDb: 10, type: 'fft', detector: 'peak' };
  let calls = 0;
  const rand = () => { calls++; return 0.5; };
  pointDbm(CENTER, 1e3, s, c, empty, rand);
  assert.equal(calls, 2); // one cwNoise draw: a radius and an angle
});
