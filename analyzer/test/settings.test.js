import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, FREQ_MIN_HZ, FREQ_MAX_HZ, clampSettings, couple } from '../src/settings.js';
import { fmtHz, fmtCenter } from '../src/screen.js';

test('a 100 MHz span couples to Span/100 RBW, VBW=RBW and 10 dB attenuation', () => {
  const c = couple({ ...DEFAULTS, centerHz: 1e9, spanHz: 100e6 });
  assert.equal(c.rbwHz, 1e6); assert.equal(c.vbwHz, 1e6); assert.equal(c.attenDb, 10);
  assert.equal(c.type, 'swept'); assert.equal(c.uncal, false);
});
test('narrow RBW in auto switches to FFT and is fast', () => {
  const c = couple({ ...DEFAULTS, spanHz: 1e6, rbwAuto: false, rbwHz: 100 });
  assert.equal(c.type, 'fft'); assert.ok(c.sweepS < 0.05);
  assert.ok(couple({ ...DEFAULTS, spanHz: 1e6, rbwAuto: false, rbwHz: 100, sweepType: 'swept' }).sweepS > 200);
});
test('VBW below RBW slows the sweep', () => {
  const a = couple({ ...DEFAULTS, spanHz: 10e6 }), b = couple({ ...DEFAULTS, spanHz: 10e6, vbwAuto: false, vbwHz: 1e3 });
  assert.ok(Math.abs(b.sweepS / a.sweepS - 100) < 1);
});
test('a manual sweep 10x too fast is uncal and reads about 3 dB low', () => {
  const s = { ...DEFAULTS, spanHz: 10e6, sweepAuto: false };
  const min = couple(s).minSweepS, c = couple({ ...s, sweepS: min / 10 });
  assert.equal(c.uncal, true); assert.ok(Math.abs(c.peakLossDb - 3.07) < 0.1);
});
test('auto attenuation follows reference level', () => {
  assert.equal(couple({ ...DEFAULTS, refDbm: 20 }).attenDb, 30);
  assert.equal(couple({ ...DEFAULTS, refDbm: -40 }).attenDb, 10);
});
test('a 28 s real sweep is displayed in 10 s and flagged', () => {
  const c = couple({ ...DEFAULTS, spanHz: 100e6, rbwAuto: false, rbwHz: 3e3, sweepType: 'swept' });
  assert.equal(c.displaySweepS, 10); assert.equal(c.capped, true);
});
test('auto RBW tops out at 3 MHz', () => {
  assert.equal(couple({ ...DEFAULTS, spanHz: 26.5e9 }).rbwHz, 3e6);
  assert.equal(couple({ ...DEFAULTS, rbwAuto: false, rbwHz: 8e6 }).rbwHz, 8e6);
});
test('clampSettings keeps frequencies inside the instrument range and rejects nonsense', () => {
  const prev = { ...DEFAULTS, spanHz: 20e6 };
  const s = clampSettings({ ...prev, centerHz: 40e9, spanHz: -5 }, prev);
  assert.ok(s.centerHz + s.spanHz / 2 <= FREQ_MAX_HZ); assert.equal(s.spanHz, 20e6);
});
test('preset is a full span', () => {
  assert.equal(DEFAULTS.spanHz, FREQ_MAX_HZ - FREQ_MIN_HZ);
  assert.equal(DEFAULTS.centerHz, (FREQ_MIN_HZ + FREQ_MAX_HZ) / 2);
  assert.equal(fmtCenter(DEFAULTS.centerHz, DEFAULTS.spanHz), '13.250 GHz');
  assert.equal(fmtHz(DEFAULTS.spanHz), '26.5 GHz');
  assert.equal(fmtHz(1.5e6), '1.5 MHz');
});
test('auto detector picks Normal, or Average while a trace averages', () => {
  assert.equal(couple(DEFAULTS).detector, 'normal');
  assert.equal(couple(DEFAULTS).detAuto, true);
  const avg = { ...DEFAULTS, traces: [{ ...DEFAULTS.traces[0], mode: 'avg' }, ...DEFAULTS.traces.slice(1)] };
  assert.equal(couple(avg).detector, 'average');
  const pk = couple({ ...DEFAULTS, detector: 'peak' });
  assert.equal(pk.detector, 'peak'); assert.equal(pk.detAuto, false);
});
test('auto avg type is Log, and Power when forced', () => {
  assert.equal(couple(DEFAULTS).avgType, 'log');
  assert.equal(couple(DEFAULTS).avgAuto, true);
  const c = couple({ ...DEFAULTS, markers: [{ mode: 'noise', idx: 500, trace: 0 }] });
  assert.equal(c.avgType, 'power'); assert.equal(c.detForcedBy, 'Noise Mkr');
});
test('trace avg count defaults to 100', () => {
  for (const t of DEFAULTS.traces) assert.equal(t.count, 100);
});
