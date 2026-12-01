import test from 'node:test';
import assert from 'node:assert/strict';
import { autoRbwHz, boxView, freqAt, nearestStep } from './analyzer.js';

const RBWS = [10, 30, 100, 300, 1e3, 3e3, 10e3, 30e3, 100e3, 300e3, 1e6, 3e6];

test('auto RBW is span / 100 rounded on a log scale', () => {
  assert.equal(autoRbwHz(1e6, RBWS), 10e3);
  assert.equal(autoRbwHz(5e6, RBWS), 30e3); // 50 kHz is log-nearer 30 kHz than 100 kHz
  assert.equal(autoRbwHz(1000e6, RBWS), 3e6); // clamps to the largest step
  assert.equal(nearestStep(2e3, RBWS), 3e3);
});

test('a fraction maps to a frequency across the span', () => {
  assert.equal(freqAt(0, 11.7e9, 1e6), 11.7e9 - 0.5e6);
  assert.equal(freqAt(0.75, 11.7e9, 1e6), 11.7e9 + 0.25e6);
});

test('a box zooms to its edges in either direction, clamped to the span limits', () => {
  assert.deepEqual(boxView(0.25, 0.75, 100e6, 10e6, 10e3, 1000e6), { centerHz: 100e6, spanHz: 5e6 });
  assert.deepEqual(boxView(0.75, 0.25, 100e6, 10e6, 10e3, 1000e6), { centerHz: 100e6, spanHz: 5e6 });
  assert.equal(boxView(0.5, 0.5001, 100e6, 10e6, 10e3, 1000e6).spanHz, 10e3);
});
