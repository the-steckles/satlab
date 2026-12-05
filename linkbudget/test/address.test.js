import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startFromSearch, TABS } from '../src/address.js';

const cases = [['', 'learn', 0], ['?lesson=arrive', 'learn', 0], ['?lesson=99', 'learn', 0], ['?lesson=nope', 'learn', 0], ['?tab=learn', 'learn', 0],
  ['?lesson=3', 'learn', 2], ['?lesson=rain', 'learn', 12], ['?lesson=17', 'learn', 16], ['?tab=learn&lesson=17', 'learn', 16],
  ['?tab=calculator', 'calculator', 0], ['?tab=calculator&lesson=11', 'calculator', 10], ['?tab=calculator&lesson=13', 'calculator', 0], ['?tab=bogus&lesson=1', 'learn', 0]];
test('every address opens the tab and step the plan names', () => {
  assert.deepEqual(TABS, ['learn', 'calculator']);
  for (const [q, tab, lesson] of cases) assert.deepEqual(startFromSearch(q), { tab, lesson }, q);
});
test('the links into this lab still open Learn', () => {
  for (const f of ['index.html', 'lib/suite.js', 'interference/src/lessons.js']) assert.match(readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8'), /["']\/linkbudget\/["']/, f);
  assert.match(readFileSync(new URL('../src/lessons.js', import.meta.url), 'utf8'), /\/mixers\/\?scene=satTx&lesson=3/);
});
