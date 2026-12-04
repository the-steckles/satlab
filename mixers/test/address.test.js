import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startFromSearch, TABS } from '../src/address.js';
import { LESSONS } from '../src/lessons.js';

const cases = [
  ['', 'learn', 'bench', 0], ['?lesson=carrier', 'learn', 'bench', 0], ['?lesson=99', 'learn', 'bench', 0], ['?lesson=nope', 'learn', 'bench', 0],
  ['?scene=satTx&lesson=3', 'scenes', 'satTx', 2], ['?scene=groundUp', 'scenes', 'groundUp', 0], ['?scene=bench&lesson=13', 'scenes', 'bench', 0],
  ['?scene=site&lesson=5&site=abc', 'site', 'bench', 4], ['?tab=scenes', 'scenes', 'bench', 0], ['?tab=learn&scene=satTx&lesson=1', 'learn', 'satTx', 0],
  ['?tab=site', 'site', 'bench', 0], ['?tab=bogus&scene=groundUp', 'scenes', 'groundUp', 0],
  ['?tab=site&lesson=3&site=abc', 'site', 'bench', 2], ['?scene=site&lesson=6&site=abc', 'site', 'bench', 5], ['?scene=site&lesson=7&site=abc', 'site', 'bench', 6],
  ['?lesson=3', 'learn', 'bench', 2], ['?lesson=lo', 'learn', 'bench', 1], ['?scene=bogus&lesson=3', 'learn', 'bench', 2],
  ['?tab=learn&scene=satTx&lesson=3', 'learn', 'satTx', 2], ['?lesson=16', 'learn', 'bench', 15], ['?lesson=buc', 'learn', 'bench', 15],
];
test('every address opens the tab, scene and step the plan names', () => {
  assert.deepEqual(TABS, ['learn', 'scenes', 'site']);
  for (const [q, tab, scene, lesson] of cases) assert.deepEqual(startFromSearch(q), { tab, scene, lesson }, q);
});
test('the links other labs use still open the same place', () => {
  for (const f of ['interference/src/lessons.js', 'linkbudget/src/lessons.js']) assert.match(readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8'), /\/mixers\/\?scene=satTx&lesson=3/);
  assert.equal(LESSONS.satTx[startFromSearch('?scene=satTx&lesson=3').lesson].title, 'Into saturation');
  for (const f of ['index.html', 'lib/suite.js', 'analyzer/src/lessons.js']) assert.match(readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8'), /'\/mixers\/'|"\/mixers\/"/);
});

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
test('a shared site link keeps its site: Learn opens, and writes its address, only when the start tab is Learn', () => {
  // lesson.open rewrites the address to ?lesson=N, which would drop &site=.
  assert.equal(main.match(/lesson\.open\(/g).length, 1);
  assert.match(main, /if \(t === 'learn'\) lesson\.open\(/);
  assert.match(main, /const start = startFromSearch\(location\.search\);[\s\S]*show\(start\.tab, start\.lesson\);/);
  assert.equal(startFromSearch('?tab=site&site=abc').tab, 'site');
  assert.equal(startFromSearch('?scene=site&lesson=2&site=abc').tab, 'site');
});
test('leaving Scenes clears its highlight and its links line, and entering Scenes rebuilds the picker and filter list', () => {
  const leave = main.match(/function leaveScenes\(\) \{[\s\S]*?\n\}/)[0], show = main.match(/function show\(t, at\) \{[\s\S]*?\n\}/)[0];
  assert.match(show, /if \(tab === 'scenes'\) leaveScenes\(\);[\s\S]*suite\.spotlight\(\);[\s\S]*tab = t;/);
  assert.match(leave, /suite\.related\(null, false\)/);
  assert.match(leave, /structuredClone/);
  const enter = main.match(/function enterScenes\(\) \{[\s\S]*?\n\}/)[0];
  assert.match(enter, /useScene\(/);
});
test('changing tab cancels a pending slope sweep, so the sweep cannot render the hidden tone page', () => {
  const show = main.match(/function show\(t, at\) \{[\s\S]*?\n\}/)[0];
  assert.match(show, /clearTimeout\(S\.slopeTimer\); S\.slopeKey = '';[\s\S]*tab = t;/);
});
test('Learn\'s site link switches tab in place, and a modified click still opens a new tab', () => {
  assert.match(main, /\$\('lFoot'\)\.addEventListener\('click', \(e\) => \{[^\n]*a\[href="\?tab=site"\][^\n]*e\.ctrlKey \|\| e\.metaKey \|\| e\.shiftKey[^\n]*e\.preventDefault\(\); show\('site'\);/);
});
test('the uplink plan says products, not sidebands, which Learn never teaches', () => {
  assert.doesNotMatch(main, /sideband/i);
  assert.doesNotMatch(readFileSync(new URL('../src/plots.js', import.meta.url), 'utf8'), /'Other sideband'/);
});
