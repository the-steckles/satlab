import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { LABS, mountSuite, parseLesson, splitTerms, TERMS } from './suite.js';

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

// Just enough page for mountSuite. rows says which data-row keys show.
function suitePage(rows, run) {
  const el = (tag) => ({ tag, kids: [], dataset: {}, style: { setProperty() {} }, isConnected: true, offsetHeight: 20, classList: { add() {}, remove() {} },
    append(...k) { this.kids.push(...k); }, after() {}, replaceChildren(...k) { this.kids = k; }, setAttribute() {}, addEventListener() {}, contains: () => false, querySelectorAll: () => [], getClientRects: () => [],
    set textContent(s) { this.kids = [s]; }, get textContent() { return this.kids.map((k) => (typeof k === 'string' ? k : k.textContent)).join(''); } });
  const row = (key) => Object.assign(el('td'), { getClientRects: () => (rows[key] ? [1] : []) });
  const globals = { addEventListener() {}, requestAnimationFrame() {}, location: { pathname: '/', search: '' },
    document: { head: el('head'), body: el('body'), documentElement: el('html'), createElement: el, addEventListener() {}, getElementById: () => null, querySelector: () => el('header'),
      querySelectorAll: (s) => { const key = s.match(/data-row="([^"]+)"/)?.[1]; return key ? [row(key)] : []; } } };
  const saved = {};
  for (const k of Object.keys(globals)) { saved[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: globals[k], configurable: true, writable: true }); }
  try { run(mountSuite('peaker', { names: { gain: 'Peak gain', motion: 'Daily satellite motion' }, nameFlags: '' }), el); } finally {
    for (const k of Object.keys(globals)) if (saved[k]) Object.defineProperty(globalThis, k, saved[k]); else delete globalThis[k];
  }
}
const inside = (e) => e.kids.flatMap((k) => (typeof k === 'string' ? [] : [k, ...inside(k)]));
const refsIn = (e) => inside(e).filter((k) => k.className === 'ref').map((k) => k.textContent);
const css = readFileSync(new URL('./suite.js', import.meta.url), 'utf8');
const pageOf = (lab) => readFileSync(new URL(`..${lab.href}index.html`, import.meta.url), 'utf8');

test('opening a step does not bring back text that a lab has since replaced', () => suitePage({ gain: true }, (suite, el) => {
  const p = el('p'), kept = el('p');
  suite.text(p, 'Galaxy 16 moves up to 0.03°.'); suite.text(kept, 'Read Peak gain.');
  p.textContent = '–'; // Peaker’s empty lab, before a satellite loads
  suite.open(null);
  assert.equal(p.textContent, '–');
  assert.deepEqual([kept.textContent, refsIn(kept)], ['Read Peak gain.', ['Peak gain']]);
  suite.text(p, 'Galaxy 16 moves up to 0.03°.');
  assert.equal(p.textContent, 'Galaxy 16 moves up to 0.03°.', 'the same text can still be written again');
}));

test('refresh shades a word whose row has appeared since the text was written', () => {
  const rows = { gain: true, motion: false };
  suitePage(rows, (suite, el) => {
    const p = el('p');
    suite.text(p, 'Peak gain and Daily satellite motion');
    assert.deepEqual(refsIn(p), ['Peak gain']);
    rows.motion = true; suite.refresh();
    assert.deepEqual(refsIn(p), ['Peak gain', 'Daily satellite motion']);
  });
});

test('closing punctuation stays on the line of the shaded or glossary word before it, and the text reads the same', () => suitePage({ gain: true }, (suite, el) => {
  const kept = (text) => { const p = el('p'); suite.text(p, text); assert.equal(p.textContent, text); return inside(p).filter((k) => k.className === 'keep').map((k) => [k.kids[0].className, k.textContent]); };
  assert.deepEqual(kept('Read Peak gain, then the EIRP. Peak gain’s unit (Peak gain) is dBi.'), [['ref', 'Peak gain,'], ['termLink', 'EIRP.'], ['ref', 'Peak gain’s'], ['ref', 'Peak gain)'], ['termLink', 'dBi.']]);
  assert.deepEqual(kept('Peak gain and EIRP rise'), [], 'a space can break the line');
  assert.deepEqual(kept("Peak gain's unit, Peak gain 'rises' and EIRP 'falls'"), [['ref', "Peak gain's"]], 'a straight apostrophe, not an opening quote');
  assert.match(css, /\.keep \{ white-space:nowrap; \}/);
}));

test('the outlines that stay clear of the rows above and below are written once, for every lab', () => {
  for (const rule of ['tr:is(.refPreview, .refMarked) { outline-offset:-1px; }', 'th:is(.refPreview, .refMarked) { outline-offset:-2px; }', ':is(dt, dd):is(.refPreview, .refMarked) { outline-offset:0; }']) assert.ok(css.includes(rule), rule);
  for (const l of LABS) assert.doesNotMatch(pageOf(l), /\b(tr|th|dt|dd)\b[^{}\n]*\.refMarked/, l.id);
});

test('the tabs come right after the lab name in every lab', () => {
  for (const l of LABS) assert.match(pageOf(l), /<\/h1>\s*<(div id="tabs"|nav aria-label="Tabs")/, l.id);
});
