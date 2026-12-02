import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, POINTS, couple } from '../src/settings.js';
import { mulberry32, sweepRange, combine } from '../src/engine.js';
import { TRANSPONDER, watchInput } from '../src/watch.js';
import { peakIndex, nextPeakIndex, nextPeakLeft, nextPeakRight, freqOf, noiseMarkerDbmHz, channelPowerDbm } from '../src/markers.js';

const trace = (over, signals) => {
  const s = { ...DEFAULTS, centerHz: 1e9, spanHz: 5e6, ...over }, c = couple(s);
  return { s, c, t: sweepRange(s, c, { signals }, 0, POINTS, mulberry32(7)) };
};

test('peak and next peak find two tones', () => {
  const { s, t } = trace({}, [{ kind: 'cw', freqHz: 1e9, dbm: -20 }, { kind: 'cw', freqHz: 1.001e9, dbm: -30 }]);
  const p = peakIndex(t), n = nextPeakIndex(t, p);
  assert.ok(Math.abs(freqOf(p, s) - 1e9) < 10e3, `${freqOf(p, s)}`);
  assert.ok(Math.abs(freqOf(n, s) - 1.001e9) < 10e3, `${freqOf(n, s)}`);
});

test('Next Pk Right and Next Pk Left step to the nearest peak on that side, not the highest', () => {
  // floor -80, peaks at 20 (-30), 50 (-10), 80 (-40); a 2 dB ripple at 35 is not a peak
  const t = Array.from({ length: 101 }, () => -80);
  for (const [c, top] of [[20, -30], [50, -10], [80, -40]]) for (let k = -3; k <= 3; k++) t[c + k] = top - 4 * Math.abs(k);
  t[35] = -78;
  assert.equal(nextPeakRight(t, 20), 50);
  assert.equal(nextPeakRight(t, 50), 80);
  assert.equal(nextPeakRight(t, 80), -1);
  assert.equal(nextPeakLeft(t, 80), 50);
  assert.equal(nextPeakLeft(t, 50), 20);
  assert.equal(nextPeakLeft(t, 20), -1);
  assert.equal(nextPeakRight(t, 0), 20, 'from the noise floor at the left edge');
});

test('Next Pk Right and Left hop straight between two tones over a noisy floor', () => {
  // At 1 and 3 kHz the noise floor between the tones has deep dips that once passed for peaks.
  const f = 1e9, sig = [{ kind: 'cw', freqHz: f, dbm: -30 }, { kind: 'cw', freqHz: f + 20e3, dbm: -30 }];
  for (const rbwHz of [1e3, 3e3, 10e3]) for (const det of ['normal', 'sample', 'peak']) for (let seed = 1; seed <= 20; seed++) {
    const s = { ...DEFAULTS, centerHz: f + 10e3, spanHz: 200e3, rbwAuto: false, rbwHz, sweepType: 'swept', detector: det };
    const near = (i, hz) => Math.abs(freqOf(i, s) - hz) <= 2 * s.spanHz / (POINTS - 1);
    const t = sweepRange(s, couple(s), { signals: sig }, 0, POINTS, mulberry32(seed));
    const left = t.indexOf(Math.max(...t.slice(0, 500))), right = t.indexOf(Math.max(...t.slice(500)));
    assert.ok(near(nextPeakRight(t, left), f + 20e3), `${rbwHz} ${det} seed ${seed}: right landed at ${freqOf(nextPeakRight(t, left), s)}`);
    assert.ok(near(nextPeakLeft(t, right), f), `${det} seed ${seed}: left landed at ${freqOf(nextPeakLeft(t, right), s)}`);
  }
});

test('Next Pk Right finds the first carrier when carriers fill most of the screen', () => {
  // On the Watch transponder at 20 MHz span the median point sits on a carrier, so a median floor hid carrier 3.
  const c3 = TRANSPONDER.carriers[2];
  for (let seed = 1; seed <= 10; seed++) {
    const s = { ...DEFAULTS, centerHz: TRANSPONDER.centerHz, spanHz: 20e6 };
    const t = sweepRange(s, couple(s), watchInput([], 0), 0, POINTS, mulberry32(seed));
    const hz = freqOf(nextPeakRight(t, 0), s);
    assert.ok(Math.abs(hz - c3.freqHz) <= c3.symbolRateHz * 0.6, `seed ${seed}: landed at ${hz}`);
  }
});

test('a trace still rising at the edge is not a peak', () => {
  const t = [-30, -80, -80, -60, -40];
  assert.equal(nextPeakRight(t, 0), -1);
  assert.equal(nextPeakLeft([...t].reverse(), 4), -1);
  // too short to have a noise floor, so no threshold
  assert.equal(nextPeakRight([-30, -80, -40, -44], 0, 6, -Infinity), -1, 'fell less than the excursion before the edge');
  assert.equal(nextPeakRight([-30, -80, -40, -50, -60], 0, 6, -Infinity), 2);
});

test('Next Pk Right skips unswept points', () => {
  const t = [-80, -30, -80, -Infinity, -Infinity];
  assert.equal(nextPeakRight(t, 1), -1);
});

test('noise marker reads -174 + NF + atten from the default Peak detector, at RBW 1 MHz and 10 kHz', () => {
  for (const rbwHz of [1e6, 10e3]) {
    const { s, c } = trace({ spanHz: 100e6, rbwAuto: false, rbwHz, markers: [{ mode: 'noise', idx: 500, trace: 0 }] }, []);
    // Trace Average over 10 sweeps: at RBW 1 MHz one sweep gives 51 independent readings, which scatter about 0.6 dB.
    let t = null;
    for (let n = 1; n <= 10; n++) {
      const next = sweepRange(s, c, { signals: [] }, 0, POINTS, mulberry32(n));
      t = next.map((v, i) => combine('avg', t && t[i], v, n, c.avgType));
    }
    const v = noiseMarkerDbmHz(t, 500, c);
    assert.ok(Math.abs(v - (-174 + 24 + c.attenDb)) <= 0.5, `rbw ${rbwHz}: ${v}`);
  }
});

test('channel power of a -30 dBm carrier from the default Peak detector', () => {
  const { s, c, t } = trace({ meas: { bwHz: 1.2e6 } }, [{ kind: 'carrier', freqHz: 1e9, dbm: -30, symbolRateHz: 1e6, rolloff: 0.2 }]);
  const v = channelPowerDbm(t, s, c, 1e9, 1.2e6);
  assert.ok(Math.abs(v + 30) <= 0.5, `${v}`);
});
