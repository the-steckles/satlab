import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../src/settings.js';
import { combine } from '../src/engine.js';
import { setTraceMode, saveState, recallState, unfreeze } from '../src/traces.js';

test('combine view keeps the old value', () => {
  assert.equal(combine('view', -50, -10, 3, 'log'), -50);
});

// As on a Keysight-style analyzer, choosing any trace mode turns that trace's display on.
test('setTraceMode shows a hidden trace', () => {
  const s = setTraceMode(DEFAULTS, 1, 'view');
  assert.equal(s.traces[1].mode, 'view');
  assert.equal(s.traces[1].show, true);
  assert.equal(setTraceMode(DEFAULTS, 1, 'max').traces[1].show, true);
});

test('saveState copies the data, so later sweeps do not change it', () => {
  const live = [new Float32Array([1, 2]), new Float32Array([3, 4]), new Float32Array([5, 6])];
  const saved = saveState(DEFAULTS, live);
  live[0][0] = 99;
  assert.equal(saved.traces[0][0], 1);
});

test('recall restores settings and puts shown traces in View', () => {
  const s = { ...DEFAULTS, spanHz: 5e6, traces: DEFAULTS.traces.map((t, i) => (i === 1 ? { ...t, show: true, mode: 'max' } : t)) };
  const r = recallState(saveState(s, [new Float32Array([1]), new Float32Array([2]), new Float32Array([3])]));
  assert.equal(r.s.spanHz, 5e6);
  assert.deepEqual(r.s.traces.map((t) => t.mode), ['view', 'view', 'write']);
  assert.equal(r.traces[1][0], 2);
});

test('unfreeze turns View traces back to Clear/Write and leaves the rest', () => {
  const s = setTraceMode(setTraceMode(DEFAULTS, 1, 'view'), 2, 'max');
  assert.deepEqual(unfreeze(s).traces.map((t) => t.mode), ['write', 'write', 'max']);
  assert.equal(unfreeze(DEFAULTS), DEFAULTS);
});
