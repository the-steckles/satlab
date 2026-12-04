import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NEVER_IN_LEARN, STEPS, fullSetup, readingsView, shownRows } from '../src/lessons.js';
import { learnerTextFaults } from '../../lib/learner-text.js';

test('fullSetup fills every default', () => {
  assert.deepEqual(fullSetup({ sat: 'g13', point: 'exact' }),
    { sat: 'g13', point: 'exact', centerMHz: 11700.5, rate: 1, jog: { mode: 'hold', step: 0.1 }, program: false, fixedRef: false, dishM: 2.4 });
});

test('rows add up step by step', () => {
  const rows = shownRows(STEPS, 0);
  assert.ok(rows.has('center'));
  assert.ok(!rows.has('azel'));
});

// Every row in the plan's table. `predicted` (Task 3) and `pointingIntro` (Task 6) arrive with their own tasks.
const PLANNED = ['spectrum', 'center', 'span', 'rbw', 'avg', 'rate', 'motion', 'azel', 'jog', 'goPredicted', 'level', 'cn',
  'dish', 'band', 'beacon', 'gain', 'beamwidth', 'beam', 'expected', 'offset', 'reveal', 'lobe', 'sideLobe', 'status', 'pattern',
  'mispoint', 'autoPeak', 'scanPattern', 'trackSettings', 'stages', 'fixed', 'advice', 'program', 'stepTrack', 'nextCycle', 'history'];
const LATER = ['predicted', 'pointingIntro'];

test('every row a step shows exists on the page, and no step shows a never-row', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const rows = new Set([...PLANNED, ...NEVER_IN_LEARN, ...shownRows(STEPS, STEPS.length - 1)]);
  for (const r of rows) if (!LATER.includes(r)) assert.ok(html.includes(`data-row="${r}"`), `no data-row="${r}"`);
  for (const s of STEPS) for (const r of s.show) assert.ok(!NEVER_IN_LEARN.includes(r), `${s.id} shows ${r}`);
});

test('every step has a setup, three texts within 600 characters, and clean learner text', () => {
  for (const s of STEPS) {
    assert.ok(s.setup, `${s.id} has no setup`);
    for (const part of ['what', 'do', 'after']) {
      assert.ok(s[part] && s[part].length <= 600, `${s.id}.${part} length`);
      assert.deepEqual(learnerTextFaults(s[part]), [], `${s.id}.${part}`);
    }
  }
});

test('step 1 passes at 11701 MHz and not at 11690', () => {
  const s = STEPS[0];
  assert.equal(s.done({ centerHz: 11701e6 }, new Set()), true);
  assert.equal(s.done({ centerHz: 11690e6 }, new Set()), false);
});

// main.js clears its readings when a step opens, so until a fresh sweep the view must carry no levels.
test('a step that just opened has no readings, so no level check can pass on stale data', () => {
  const v = readingsView(null, -100);
  assert.deepEqual(v, { cnDb: undefined, levelDbm: undefined, expectedDbm: undefined, lobe: undefined, fixedLossDb: 0 });
  assert.equal(v.levelDbm >= v.expectedDbm - 1, false);
  assert.deepEqual(readingsView({ cnDb: 20, levelDbm: -110, expectedDbm: -109, lobe: 'main lobe' }, -112),
    { cnDb: 20, levelDbm: -110, expectedDbm: -109, lobe: 'main lobe', fixedLossDb: 2 });
  assert.equal(readingsView({ cnDb: 20, levelDbm: -110, expectedDbm: -109, lobe: 'main lobe' }, null).fixedLossDb, 0);
});
