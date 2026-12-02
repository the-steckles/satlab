import test from 'node:test';
import assert from 'node:assert/strict';
import { BENCH_DEFAULTS, benchInput, tone2OffsetRange } from '../src/bench.js';
import { FREQ_MIN_HZ, FREQ_MAX_HZ } from '../src/settings.js';

const gen = (over = {}) => ({ ...BENCH_DEFAULTS, ...over });

test('tone 2 sits at tone 1 plus the offset', () => {
  const g = gen({ tone2: { ...BENCH_DEFAULTS.tone2, on: true } });
  const f = benchInput(g, 0).signals.map((x) => x.freqHz);
  assert.deepEqual(f, [1e9, 1e9 + 20e3]);
});

test('burst is present only inside its on-window', () => {
  const g = gen({ burst: { ...BENCH_DEFAULTS.burst, on: true } }); // period 4 s, on 50 ms
  const has = (t) => benchInput(g, t).signals.some((x) => x.freqHz === 0.99e9);
  assert.ok(has(0.01)); assert.ok(!has(0.06)); assert.ok(!has(3.9)); assert.ok(has(4.01));
});

test('burst q is the on-fraction of a window that half-overlaps the on-window', () => {
  const g = gen({ burst: { ...BENCH_DEFAULTS.burst, on: true } });
  const b = benchInput(g, 0.025, 0.05).signals.find((x) => x.freqHz === 0.99e9);
  assert.ok(Math.abs(b.q - 0.5) < 1e-9);
  assert.equal(benchInput(g, 1, 0.05).signals.some((x) => x.freqHz === 0.99e9), false);
});

test('burst q never exceeds 1, even with an on-time longer than the period', () => {
  const g = gen({ burst: { ...BENCH_DEFAULTS.burst, on: true, periodS: 1, onS: 3 } });
  for (const t of [0, 0.5, 0.9, 2.2]) assert.ok(benchInput(g, t, 0.2).signals.find((x) => x.freqHz === 0.99e9).q <= 1, `t ${t}`);
});

test("tone 2 offset cannot leave the analyzer's range", () => {
  const { lo, hi } = tone2OffsetRange(1e9);
  assert.equal(1e9 + lo, FREQ_MIN_HZ);
  assert.equal(1e9 + hi, FREQ_MAX_HZ);
  assert.ok(lo < 0 && hi > 0);
});
