import test from 'node:test';
import assert from 'node:assert/strict';
import { fsplDb, slantRangeKm } from './path.js';

test('fsplDb matches the 92.45 dB reference at 1 km and 1 GHz', () => {
  assert.ok(Math.abs(fsplDb(1, 1000) - 92.45) < 0.01);
});

test('slantRangeKm is the GEO altitude at zenith and longer at 30 degrees', () => {
  assert.ok(Math.abs(slantRangeKm(90) - 35786) < 1);
  const r = slantRangeKm(30);
  assert.ok(r > 38000 && r < 39000);
});
