import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startFromSearch, TABS } from '../src/address.js';
import { LESSONS } from '../src/lessons.js';
import { LESSONS as INTF_LESSONS } from '../../interference/src/lessons.js';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');

// Only the cases that hold with one Learn step. ?lesson=8 and ?tab=bogus&lesson=3 join when steps 3 and 8 exist (ruling F1).
const cases = [['', 'learn', 0], ['?lesson=99', 'learn', 0], ['?lesson=nope', 'learn', 0], ['?tab=learn', 'learn', 0], ['?lesson=channel', 'learn', 0],
  ['?tab=simulator', 'simulator', 0], ['?tab=simulator&lesson=8', 'simulator', 7], ['?tab=simulator&lesson=12', 'simulator', 0], ['?tab=bogus', 'learn', 0]];
test('every address opens the tab and step the plan names', () => {
  assert.deepEqual(TABS, ['learn', 'simulator']);
  for (const [q, tab, lesson] of cases) assert.deepEqual(startFromSearch(q), { tab, lesson }, q);
});
test('the in-repo links open what the spec says', () => {
  assert.equal(INTF_LESSONS[5].see.href, '/dvbs2/?tab=simulator&lesson=8'); assert.equal(LESSONS[7].title, 'Capture');
  for (const f of ['index.html', 'lib/suite.js', 'README.md']) assert.match(read(f), /\/dvbs2\/["')]/, f);
  assert.deepEqual(LESSONS.map((l) => l.see?.href).filter(Boolean), ['/interference/?tab=experiments&lesson=2', '/troubleshoot/?lesson=6', '/interference/?tab=experiments&lesson=6']);
});
