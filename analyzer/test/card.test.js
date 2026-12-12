import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LESSONS } from '../src/lessons.js';
import { CASES, CHAIN, HOWTO, PICKS, TEST_POINTS, pointLabel } from '../src/station.js';
import { WATCH_PARTS } from '../src/watch.js';
import { ROW_NAMES } from '../src/rownames.js';
import { HARD_KEYS, MENUS } from '../src/panel.js';
import { SPOT_IDS, drawScreen } from '../src/screen.js';
import { DEFAULTS, POINTS, couple } from '../src/settings.js';
import { namedRows } from '../../lib/learn.js';
import { splitText } from '../../lib/refs.js';
import { learnerTextFaults } from '../../lib/learner-text.js';

// The text card: the Station and Watch texts split into parts, and every label, key, softkey and panel a text names.
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const SCROLL = /\bscroll(s|ing)? (down|up|back|right|left)\b/i;
const learnText = (l) => `${l.what} ${l.do} ${l.after}`;
const caseText = (c) => [c.what, c.do, c.see].filter(Boolean).join(' ');
const allTexts = [
  ...LESSONS.map((l) => [l.id, learnText(l)]), ...CASES.map((c) => [`case ${c.id}`, caseText(c)]),
  ...HOWTO.map((p) => [`how-to ${p.label}`, p.text]), ...WATCH_PARTS.map((p) => [`watch ${p.label}`, p.text]),
];

test('every case has the parts shape and no single text', () => {
  for (const c of CASES) {
    assert.equal(c.text, undefined, c.name);
    for (const k of ['what', 'do', ...('see' in c ? ['see'] : [])]) assert.ok(typeof c[k] === 'string' && c[k].length, `${c.name}.${k}`);
  }
  assert.deepEqual(WATCH_PARTS.map((p) => p.label), ['Set up', 'Watch for', 'Report', 'Check']);
});

test('every static part keeps the text rules, the length caps and no scroll hint', () => {
  // Learn's parts were split before this card. Learn steps past 700 for What's happening plus Do are in the run ledger.
  const parts = [...LESSONS.flatMap((l) => [l.what, l.do, l.after].map((t) => [l.id, t])),
    ...CASES.flatMap((c) => [c.what, c.do, c.see].filter(Boolean).map((t) => [`case ${c.id}`, t])),
    ...[...HOWTO, ...WATCH_PARTS].map((p) => [p.label, p.text])];
  for (const [where, t] of parts) {
    assert.deepEqual(learnerTextFaults(t), [], where);
    assert.ok(t.length <= 600, `${where} is ${t.length} characters`);
    assert.doesNotMatch(t, SCROLL, where);
  }
  for (const c of CASES) assert.ok(c.what.length + c.do.length <= 700, `case ${c.id}: What's happening plus Do is ${c.what.length + c.do.length}`);
});

// A target exists when the page draws, builds or holds an element for the row.
const FIXED = ['▼', '▲', 'Enter', 'dB'];
const live = (row) => {
  const [, kind, id] = row.match(/^(spot|key|sk):(.+)$/) ?? [];
  if (kind === 'spot') return SPOT_IDS.includes(id);
  if (kind === 'key') return HARD_KEYS.some(([, keys]) => keys.includes(id)) || FIXED.includes(id);
  if (kind === 'sk') { const [menu, label] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)]; return MENUS[menu].some((k) => k.label === label); }
  return html.includes(`data-row="${row}"`) || row === 'entry';
};
test('every row name has a live target', () => {
  for (const row of Object.keys(ROW_NAMES)) assert.ok(live(row), row);
});

test('every label, key and softkey a text names resolves to one', () => {
  const KIND = { label: /^spot:/, softkey: /^sk:/, key: /^key:/, button: /^(st|wt):/ };
  let n = 0;
  for (const [where, t] of allTexts) {
    const refs = splitText(t, { names: ROW_NAMES, flags: '' }).filter((p) => p.row);
    for (const [words, word, noun] of t.matchAll(/(\S+) (label|softkey|key|button)\b/g)) {
      if (!/^[A-Z\d▼▲]|^dB|^fault|^reading/.test(word) || /^(The|Each)$/.test(word)) continue; // prose, such as "the step key"
      if (words === 'Function key') continue; // another maker's key
      n++;
      assert.ok(refs.some((p) => p.text.endsWith(words) && KIND[noun].test(p.row)), `${where}: ${words}`);
    }
  }
  assert.ok(n > 80, `${n} phrases`);
});

// The labels each step boxed before the references. The text still names them.
test('each step still names the screen labels it is about', () => {
  const ABOUT = {
    find: 'amp freq readout', center: 'centerline center', zoom: 'span rbw', ref: 'ref atten overload', atten: 'atten', overload: 'overload atten', preamp: 'pa readout',
    rbw: 'rbw sweep', resolve: 'rbw', sweep: 'sweep readout uncal', vbw: 'vbw sweep', detectors: 'det span rbw', avgtype: 'det dbdiv', burst: 'trace', markers: 'readout det',
    chpower: 'vbw readout det', bw3db: 'readout', fftspeed: 'sweep realsweep', fftweak: 'sweep freq', search: 'span rbw sweep', cw: 'readout', watch: 'avg det', flow: 'offset',
  };
  for (const l of LESSONS) {
    const rows = namedRows(learnText(l), ROW_NAMES, '');
    for (const id of ABOUT[l.id].split(' ')) { assert.ok(SPOT_IDS.includes(id), id); assert.ok(rows.includes(`spot:${id}`), `${l.id}: ${id}`); }
    assert.equal(l.spots, undefined, l.id);
  }
});

test('a softkey a Learn step names is in a menu that one of the step’s keys opens', () => {
  for (const l of LESSONS) for (const row of namedRows(learnText(l), ROW_NAMES, '').filter((r) => r.startsWith('sk:'))) assert.ok(l.keys.some((k) => row.startsWith(`sk:${k}:`)), `${l.id}: ${row}`);
});

const at = (text, words, shown) => splitText(text, { names: ROW_NAMES, flags: '', shown }).find((p) => p.text === words)?.row;
test('a bare key label resolves to that key, and a softkey is plain while its menu is closed', () => {
  const t = LESSONS.find((l) => l.id === 'zoom').do;
  assert.equal(at(t, 'SPAN key'), 'key:SPAN');
  assert.equal(at(t, 'Span softkey'), 'sk:SPAN:Span');
  assert.equal(at(t, 'Span softkey', (r) => !r.startsWith('sk:')), undefined);
  assert.equal(at(t, 'Span label'), 'spot:span');
  assert.equal(at('press BW, then read the Res BW', 'BW'), 'key:BW');
  assert.equal(namedRows('the Res BW became narrower, MEAS UNCAL shows', ROW_NAMES, '').some((r) => r.startsWith('key:')), false);
});

test('both Enters in the watch step are the Enter key, and no other text says Enter', () => {
  const enters = allTexts.flatMap(([where, t]) => splitText(t, { names: ROW_NAMES, flags: '' }).filter((p) => p.row === 'key:Enter').map(() => where));
  assert.deepEqual(enters, ['watch', 'watch']);
  assert.equal(allTexts.flatMap(([, t]) => t.match(/\bEnter\b/g) ?? []).length, 2);
});

test('“No Expected column” says the column is missing, so only the Expected column the learner fills in is shaded', () => {
  for (const id of [4, 5]) {
    const c = CASES.find((x) => x.id === id), log = (t) => splitText(t, { names: ROW_NAMES, flags: '' }).filter((p) => p.row === 'st:log').map((p) => p.text);
    assert.match(c.what, /^No Expected column/);
    assert.deepEqual(log(c.what), [], `case ${id}`);
    assert.ok(log(c.do).includes('Expected column'), `case ${id}`);
  }
});

test('no Station reference singles out a part: only controls and panels are shaded', () => {
  const CONTROLS = new Set(['st:diagram', 'st:bar', 'st:how', 'st:log', 'st:plot', 'st:logbtn', 'st:meter', 'st:mark', 'st:check', 'st:dc', 'st:hpa']);
  for (const [where, t] of allTexts.filter(([w]) => /^(case|how-to)/.test(w))) {
    const rows = namedRows(t, ROW_NAMES, '').filter((r) => !/^wt:/.test(r)); // Watch's own controls are hidden here
    if (where.startsWith('case')) assert.ok(rows.length, where);
    for (const r of rows) assert.ok(CONTROLS.has(r) || /^(spot|key|sk):|^(knob|keypad|panel|entry)$/.test(r), `${where}: ${r}`);
  }
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  for (const name of [...CHAIN, ...PICKS].flatMap((p) => [p.name, cap(p.name)]).concat(TEST_POINTS.map((p) => pointLabel(p.id)))) assert.deepEqual(namedRows(name, ROW_NAMES, ''), [], name);
});

test('drawing the screen gives every named label a rectangle, and only the labels that show', () => {
  globalThis.window ??= { devicePixelRatio: 1 };
  const ctx = new Proxy({}, { get: (o, k) => (k === 'measureText' ? (t) => ({ width: 6 * t.length }) : o[k] ?? (() => {})), set: (o, k, v) => { o[k] = v; return true; } });
  const canvas = { clientWidth: 968, clientHeight: 400, getContext: () => ctx };
  const draw = (s, extra = {}) => { const all = { ...DEFAULTS, ...s }; return drawScreen(canvas, { s: all, c: couple(all), traces: [new Float32Array(POINTS).fill(-80), null, null], sweepIdx: null, ...extra }); };
  const full = draw({ preamp: true, refOffsetDb: 40 }, { avg: { n: 1, N: 20 }, readout: ['Mkr1'], notes: [{ id: 'overload', t: 'x' }, { id: 'uncal', t: 'y' }, { id: 'realsweep', t: 'z' }] });
  assert.deepEqual(Object.keys(full).sort(), [...SPOT_IDS].sort());
  for (const r of Object.values(full)) assert.ok([r.x, r.y, r.w, r.h].every(Number.isFinite) && r.w > 0 && r.h > 0);
  const plain = draw({});
  for (const id of ['pa', 'offset', 'avg', 'readout', 'overload', 'uncal', 'realsweep']) assert.equal(plain[id], undefined, id);
  assert.notEqual(full.overload.y, full.uncal.y, 'each note has its own rectangle');
});

test('the cards sit where the spec puts them, and the bottom strip keeps only the tools', () => {
  assert.match(html, /<div class="tcard" id="learnBox">/);
  assert.match(html, /<div class="pinCol" id="stCol">\s*<div class="tcard" id="stCard">/);
  assert.match(html, /<div class="pinCol full" id="wCol">\s*<div class="tcard" id="wCard">/);
  assert.match(html, /What you’ll see/);
  assert.doesNotMatch(html, /What happened|What&rsquo;s happening:/);
  const strip = html.match(/<div id="lessonRow">([^]*?)\n  <\/div>/)[1];
  for (const id of ['genBox', 'stLogBtn', 'stLog', 'stPlot', 'wType', 'wAdd', 'wList', 'wCheck', 'wResult']) assert.ok(strip.includes(`id="${id}"`), id);
  for (const id of ['learnBox', 'stCase', 'stHow', 'stNew', 'wStart']) assert.ok(!strip.includes(`id="${id}"`), id);
  const card = html.match(/<div class="tcard" id="stCard">([^]*?)<div class="pinUnder"/)[1];
  const order = ['id="stTitle"', '<details id="stHow"', 'id="stParts"', 'class="tcard-nav"', 'id="stCase"', 'id="stNew"'].map((s) => card.indexOf(s));
  assert.match(html, /id="stTitle" aria-live="polite"/);
  assert.match(html, /<div id="stParts"><\/div>/, 're-shading a word must not read the case out again');
  assert.match(CASES[3].do, /^Compare the two test tees/);
  assert.ok(order.every((x, i) => x >= 0 && (!i || x > order[i - 1])), `${order}`);
});
