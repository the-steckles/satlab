import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, POINTS, couple } from '../src/settings.js';
import { mulberry32, sweepRange, combine } from '../src/engine.js';
import { peakIndex, nextPeakIndex, freqOf, noiseMarkerDbmHz, channelPowerDbm } from '../src/markers.js';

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
