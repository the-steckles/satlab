import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { LABS, parseLesson, splitTerms, TERMS } from './suite.js';

test('lesson links accept only a valid one-based number', () => {
  assert.equal(parseLesson('?lesson=3', 5), 2);
  for (const bad of ['', '?lesson=0', '?lesson=6', '?lesson=-1', '?lesson=2.5', '?lesson=abc', '?lesson=1e1']) assert.equal(parseLesson(bad, 5), 0, bad);
});

test('the learning path and glossary are complete', () => {
  assert.deepEqual(LABS.map((x) => x.id), ['analyzer', 'peaker', 'mixers', 'linkbudget', 'interference', 'dvbs2', 'troubleshoot']);
  for (const term of ['C/N', 'Es/N0', 'MER', 'IBO', 'OBO', 'RBW', 'MODCOD', 'TWTA', 'LDPC']) assert.ok(TERMS[term], term);
});

test('only the first use of a glossary term becomes a link', () => {
  const parts = splitTerms('The LO drives it. The LO and IF differ. Es/N0 is not Es/(N+I).');
  assert.deepEqual(parts.filter((p) => typeof p !== 'string').map((p) => p.term), ['LO', 'IF', 'Es/N0', 'Es/(N+I)']);
  assert.equal(parts.map((p) => (typeof p === 'string' ? p : p.text)).join(''), 'The LO drives it. The LO and IF differ. Es/N0 is not Es/(N+I).');
});

test('term links match whole words and lower-case word terms', () => {
  assert.deepEqual(splitTerms('LOW IFS BLOCK'), ['LOW IFS BLOCK']);
  assert.equal(splitTerms('Check the beacon')[1].term, 'Beacon');
});

test('simple plurals link to their term and keep their spelling', () => {
  const [, part] = splitTerms('Two side lobes');
  assert.deepEqual(part, { term: 'Side lobe', text: 'side lobes' });
  assert.equal(splitTerms('All MODCODs')[1].term, 'MODCOD');
});
test('the dock action button takes the action id plus Dock, and only DVB-S2 passes an action', () => {
  const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
  assert.match(read('./suite.js'), /if \(action\) \{\s*const b = document\.createElement\('button'\);\s*b\.id = `\$\{action\.id\}Dock`;/);
  assert.deepEqual(LABS.filter((l) => /\baction:/.test(read(`../${l.id}/src/main.js`))).map((l) => l.id), ['dvbs2']);
});

test('the old outline boxes and the below-window glow are gone from every lab and lib', () => {
  const files = [];
  const walk = (dir, keep) => { for (const e of readdirSync(dir, { withFileTypes: true })) { const p = `${dir}/${e.name}`; if (e.isDirectory()) walk(p, keep); else if (keep(p)) files.push(p); } };
  for (const lab of readdirSync('.', { withFileTypes: true })) {
    if (!lab.isDirectory() || lab.name === 'node_modules' || lab.name === 'dist') continue;
    if (existsSync(`${lab.name}/src`)) walk(`${lab.name}/src`, (p) => p.endsWith('.js'));
    if (existsSync(`${lab.name}/index.html`)) files.push(`${lab.name}/index.html`);
  }
  for (const f of readdirSync('lib')) if (f.endsWith('.js') && f !== 'suite.test.js') files.push(`lib/${f}`);
  assert.ok(files.length > 20);
  const old = /(?<!\.)\.spot(?![\w-])|spotlight\(|spotGlow/;
  assert.deepEqual(files.filter((f) => old.test(readFileSync(f, 'utf8'))), []);
});
