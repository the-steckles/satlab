import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, POINTS, couple } from '../src/settings.js';
import { mulberry32, sweepRange } from '../src/engine.js';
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

test('noise marker reads -174 + NF + atten', () => {
  const { s, c, t } = trace({ spanHz: 100e6, rbwAuto: false, rbwHz: 1e3, detector: 'average', avgType: 'power' }, []);
  const v = noiseMarkerDbmHz(t, 500, s, c);
  assert.ok(Math.abs(v - (-174 + 24 + c.attenDb)) <= 0.5, `${v}`);
});

test('channel power of a -30 dBm carrier', () => {
  const { s, c, t } = trace({ detector: 'average', avgType: 'power' },
    [{ kind: 'carrier', freqHz: 1e9, dbm: -30, symbolRateHz: 1e6, rolloff: 0.2 }]);
  const v = channelPowerDbm(t, s, c, 1e9, 1.2e6);
  assert.ok(Math.abs(v + 30) <= 0.5, `${v}`);
});
