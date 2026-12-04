import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

// Clarity round 1 on Pointing: LEO is never defined on the learner's path, and the bumps need a place.
test('How it works names a low orbit in words and says where the side-lobe bumps show', async () => {
  const { describeController } = await import('../src/explain.js');
  const notFound = describeController({ kind: 'peak', pattern: 'spiral', phase: 'notfound' }).text;
  assert.doesNotMatch(notFound, /LEO/);
  assert.match(notFound, /a satellite in low orbit, which crosses the sky in minutes,/i);
  assert.match(describeController(null).text, /Small bumps in Beacon level are side lobes, and the tall peak is the main lobe\./);
});

test('How it works names Expected on-axis and the noise floor, not the expected value or a threshold', () => {
  const src = readFileSync(new URL('../src/explain.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /the expected value|tracking threshold/);
  assert.match(src, /Check the level against Expected on-axis/);
  assert.match(src, /too close to the noise floor/);
  // The wiring behind the experiments, matched loosely so a harmless refactor passes: New mispoint and a dish, band or beacon change
  // keep the experiment, experiment 3 needs a real dip, and the motion note uses the Orbit row's inclined test.
  const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(mainSrc, /'mispoint'\)[^;]*mispoint\(\w*, true\)/);
  assert.match(mainSrc, /function updateSignalSetup\(\) \{[^}]*resetGuide\(true\)/);
  assert.match(mainSrc, /guideSeen\.add\('low'\)/);
  assert.match(mainSrc, /trackingAdvice\([^)]*isInclinedGeo\(S\.omm\)\)/);
});

// The history note names the button, as everywhere else.
test('the Pointing history note says Press Reveal offset', () => {
  const both = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8') + readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(both, /Reveal the offset/);
  assert.match(both, /Press Reveal offset to overlay/);
});
