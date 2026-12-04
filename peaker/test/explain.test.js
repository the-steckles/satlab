import test from 'node:test';
import assert from 'node:assert/strict';
import { historyPhase } from '../src/explain.js';

// At 600× a history sample lands as a Step-track cycle starts, though the controller held for most of the window.
test('a history sample is holding when the controller held at any moment of its window', () => {
  assert.equal(historyPhase({ phase: 'cycle' }, true), 'hold');
  assert.equal(historyPhase({ phase: 'cycle' }, false), 'measure');
  assert.equal(historyPhase({ phase: 'hold' }, false), 'hold');
  assert.equal(historyPhase({ phase: 'search' }, true), 'search');
  assert.equal(historyPhase({ phase: 'refine' }, false), 'measure');
  assert.equal(historyPhase(null, true), null);
});
