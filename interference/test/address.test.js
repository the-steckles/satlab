import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startFromSearch, TABS } from '../src/address.js';

const cases = [['', 'learn', 0], ['?lesson=sites', 'learn', 0], ['?lesson=99', 'learn', 0], ['?lesson=nope', 'learn', 0], ['?tab=learn', 'learn', 0],
  ['?tab=experiments', 'experiments', 0], ['?tab=experiments&lesson=11', 'experiments', 10], ['?tab=experiments&lesson=19', 'experiments', 0],
  ['?lesson=11', 'learn', 10], ['?lesson=report', 'learn', 18], ['?lesson=19', 'learn', 18], ['?tab=learn&lesson=19', 'learn', 18],
  ['?tab=diagnose', 'diagnose', 0], ['?tab=sandbox', 'sandbox', 0], ['?tab=bogus&lesson=1', 'learn', 0]];
test('every address opens the tab and step the plan names', () => {
  assert.deepEqual(TABS, ['learn', 'experiments', 'diagnose', 'sandbox']);
  for (const [q, tab, lesson] of cases) assert.deepEqual(startFromSearch(q), { tab, lesson }, q);
});
test('the in-repo links open experiments, and the links out of this lab stay', () => {
  const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
  assert.match(read('mixers/src/lessons.js'), /'\/interference\/\?tab=experiments&lesson=11'/);
  assert.match(read('dvbs2/src/lessons.js'), /'\/interference\/\?tab=experiments&lesson=2'/); assert.match(read('dvbs2/src/lessons.js'), /'\/interference\/\?tab=experiments&lesson=6'/);
  assert.doesNotMatch(read('mixers/src/lessons.js') + read('dvbs2/src/lessons.js'), /\/interference\/\?lesson=/);
  for (const f of ['index.html', 'lib/suite.js']) assert.match(read(f), /["']\/interference\/["']/, f);
});
