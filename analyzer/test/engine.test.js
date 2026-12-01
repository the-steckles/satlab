import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, couple } from '../src/settings.js';
import { ENBW, mulberry32, noiseDbm, signalDbmAt, pointDbm } from '../src/engine.js';

const N = 2001, CENTER = 1e9;
const empty = { signals: [] };
const avgDb = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const powerDb = (a) => 10 * Math.log10(avgDb(a.map((p) => 10 ** (p / 10))));
const sdDb = (a) => { const m = avgDb(a); return Math.sqrt(avgDb(a.map((p) => (p - m) ** 2))); };

// 2001 points over a flat empty span; binHz = span / 2000.
function sweep({ spanHz, rbwHz, vbwHz = rbwHz, detector, avgType = 'power', input = empty, seed = 1 }) {
  const s = { ...DEFAULTS, spanHz, rbwAuto: false, rbwHz, vbwAuto: false, vbwHz, detector, avgType };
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
  const s = { ...DEFAULTS, preamp: false }, c = { rbwHz: 100e3, attenDb: 10 };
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
