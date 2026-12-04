import test from 'node:test';
import assert from 'node:assert/strict';
import { sweepEvents, restartPlan, lessonFromSearch, tabFromSearch, floorCheck } from '../src/learn.js';
import { LESSONS } from '../src/lessons.js';
import { DEFAULTS, couple } from '../src/settings.js';
import { mulberry32 } from '../src/engine.js';

test('a completed sweep records its detector, avg type (with dB/div) and sweep type', () => {
  const s = { ...DEFAULTS, spanHz: 100e3, centerHz: 1e9, detector: 'sample', avgType: 'power', sweepType: 'fft' };
  assert.deepEqual(sweepEvents(s, couple(s)), ['sweep:det:sample', 'sweep:avg:power:10dB', 'sweep:type:fft']);
  // an avg type the analyzer picked on Auto is not one the learner chose
  const a = { ...s, avgType: 'auto', dbPerDiv: 2 };
  assert.equal(sweepEvents(a, couple(a))[1], 'sweep:avg:auto:2dB');
  // with Channel Power on, a sweep also records the channel width it measured
  const m = { ...s, meas: { bwHz: 1.2e6 } };
  assert.equal(sweepEvents(m, couple(m))[3], 'sweep:chbw:1200000');
});

test('restart returns the snapshot, not the learner\'s changes', () => {
  const snap = { s: { ...DEFAULTS, refDbm: -30 }, gen: { tone1: { on: true, freqHz: 1e9, dbm: -40 } }, start: couple(DEFAULTS) };
  const plan = restartPlan(snap);
  plan.s.refDbm = 10; plan.gen.tone1.dbm = 0; // the learner's changes to the live copy
  const again = restartPlan(snap);
  assert.equal(again.s.refDbm, -30);
  assert.equal(again.gen.tone1.dbm, -40);
});

test('lesson id or number in the URL', () => {
  assert.equal(lessonFromSearch('?lesson=rbw', LESSONS), LESSONS.findIndex((l) => l.id === 'rbw'));
  assert.equal(lessonFromSearch('?lesson=3', LESSONS), 2);
  assert.equal(lessonFromSearch('?lesson=nope', LESSONS), 0);
  assert.equal(lessonFromSearch('', LESSONS), 0);
});

test('?tab= names the tab to open, anything else opens Learn', () => {
  assert.equal(tabFromSearch('?tab=station'), 'station');
  assert.equal(tabFromSearch('?tab=bench'), 'bench');
  assert.equal(tabFromSearch('?tab=watch'), 'watch');
  for (const bad of ['', '?lesson=3', '?tab=nope', '?tab=']) assert.equal(tabFromSearch(bad), 'learn', bad);
});

test('floorCheck: Ref −30 with a 10 kHz RBW keeps the floor a division up', () => {
  const s = { centerHz: 1e9, spanHz: 10e6, rbwAuto: false, rbwHz: 10e3, refDbm: -30 }, off = { tone1: { on: false } };
  const r = floorCheck(s, off, mulberry32(1));
  assert.ok(r.floorDiv >= 1, `${r.floorDiv}`);
  assert.equal(r.topOk, true);
  // A higher Ref Level drops the bottom line under the floor.
  assert.ok(floorCheck({ ...s, refDbm: 30, attenAuto: false, attenDb: 10 }, off, mulberry32(1)).floorDiv < 1);
  assert.equal(floorCheck({ ...s, refDbm: -50 }, { tone1: { on: true, freqHz: 1e9, dbm: -30 } }, mulberry32(1)).topOk, false);
});
