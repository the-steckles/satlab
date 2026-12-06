import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startFromSearch, TABS } from '../src/address.js';
import { TICKETS } from '../src/model.js';
import { LESSONS as MIXER } from '../../mixers/src/lessons.js';
import { LESSONS as DVB } from '../../dvbs2/src/lessons.js';
import { LESSONS as INTF } from '../../interference/src/lessons.js';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');

const cases = [['', 'learn', 0], ['?lesson=7', 'learn', 0], ['?lesson=nope', 'learn', 0],
  ['?lesson=5', 'learn', 4], ['?lesson=quality', 'learn', 4], ['?lesson=report', 'learn', 5], ['?tab=learn&lesson=6', 'learn', 5], ['?tab=bogus&lesson=3', 'learn', 2], // ruling F3
  ['?tab=tickets', 'tickets', 0], ['?tab=tickets&lesson=7', 'tickets', 6], ['?tab=tickets&lesson=8', 'tickets', 0],
  ['?tab=report', 'report', 0], ['?tab=report&lesson=3', 'report', 0]];
test('every address opens the tab and step the plan names', () => { assert.deepEqual(TABS, ['learn', 'tickets', 'report']); for (const [q, tab, lesson] of cases) assert.deepEqual(startFromSearch(q), { tab, lesson }, q); });
test('the in-repo links open the ticket or tab their text names', () => {
  const at = (href) => startFromSearch(href.slice(href.indexOf('?')));
  assert.deepEqual(at(MIXER.bench[11].see.href), { tab: 'tickets', lesson: 4 }); assert.equal(TICKETS[4].title, 'A C-band site that will not lock');
  assert.deepEqual(at(DVB[4].see.href), { tab: 'tickets', lesson: 5 }); assert.equal(TICKETS[5].title, 'No data during a storm');
  assert.equal(INTF[17].see.href, '/troubleshoot/?tab=report'); assert.match(INTF[17].see.text, /report/);
  for (const f of ['index.html', 'lib/suite.js', 'README.md']) assert.match(read(f), /\/troubleshoot\/["')]/, f);
});
