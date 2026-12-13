import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GROUPS } from '../src/controls.js';
import { LESSONS } from '../src/lessons.js';
import { budget, DEFAULTS } from '../src/model.js';
import { ROW_NAMES } from '../src/rownames.js';
import { fullSetup, learnView, shownRows, STEPS } from '../src/steps.js';
import { part } from '../../lib/learn.js';
import { splitText } from '../../lib/refs.js';
import { learnerTextFaults } from '../../lib/learner-text.js';

// The text card: experiments split into parts, and each name in a text points at the one control, row or box it means.
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replaceAll('\r', '');
const html = read('../index.html'), main = read('../src/main.js');
const PARTS = ['what', 'do', 'after'];
const partsAt = (k, change = {}) => { const b = budget({ ...DEFAULTS, ...LESSONS[k].set, ...change }); return Object.fromEntries(PARTS.map((p) => [p, LESSONS[k][p]?.({ b }) ?? ''])); };
const joined = (parts) => PARTS.map((p) => parts[p]).filter(Boolean).join(' ');
// The setup, and changes that bring in each live branch of the texts.
const CHANGES = [{}, { otherCarriers: 0 }, { otherCarriers: 3 }, { txPowerW: 400 }, { downRainDb: 0 }, { upRainDb: 4 }, { otherCarriers: 5, sfdDbWm2: -100 }, { rxPointDeg: 1.5, downRainDb: 15 }, { downRainDb: 15 }, { modcod: '32APSK 3/4' }];
const refs = (text, rows) => splitText(text, { names: ROW_NAMES, flags: '', allow: new Set(rows) }).filter((p) => p.row).map((p) => [p.row, p.text]);
const experiment = (n, p, change) => refs(partsAt(n - 1, change)[p], LESSONS[n - 1].show);
// The rows Learn shows on step i, with each box that holds one of them.
function learnRows(i) {
  const shown = shownRows(STEPS, i), has = (re) => [...shown].some((r) => re.test(r));
  return [...shown, ...GROUPS.filter(([title, list]) => list.some(([id]) => shown.has(id)) || (title === 'Carrier' && shown.has('modcod'))).map(([title]) => `box:${title}`),
    ...(has(/^row:/) ? ['budgetBox'] : []), ...(has(/^r[A-Z]/) ? ['resultBox'] : [])];
}
const learn = (id, p, change = {}) => { const i = STEPS.findIndex((s) => s.id === id), p0 = fullSetup(STEPS[i].setup); return refs(part(STEPS[i][p], learnView({ ...p0, ...change }, learnView(p0))), learnRows(i)); };
const rowOf = (list, text) => [...new Set(list.filter(([, t]) => t === text).map(([row]) => row))];

test('every experiment has the parts shape and no single text', () => {
  LESSONS.forEach((l, k) => {
    assert.equal(l.text, undefined, `experiment ${k + 1}`);
    for (const p of PARTS) if (p in l) assert.equal(typeof l[p], 'function', `experiment ${k + 1}.${p}`);
    assert.ok(partsAt(k).what.length, `experiment ${k + 1}.what`);
  });
  const has = (p) => LESSONS.map((_, k) => (partsAt(k)[p] ? k + 1 : 0)).filter(Boolean);
  assert.deepEqual(has('do'), [2, 3, 4, 5, 7, 9, 10, 11, 12]); // experiments 1, 6 and 8 only describe the screen
  assert.deepEqual(has('after'), [7, 11]);
  for (const k of LESSONS.keys()) assert.doesNotMatch(partsAt(k).what, /Try this yourself|^Take |\. Take /, `experiment ${k + 1}: an instruction sits in the Do`);
});

test('every part keeps the text rules, the length caps and no hint that a click replaces', () => {
  const check = (t, at) => {
    assert.deepEqual(learnerTextFaults(t), [], at);
    assert.ok(t.length <= 600, `${at} is ${t.length} characters`);
    assert.doesNotMatch(t, /\bscroll(s|ing)? (down|up|back|right|left)\b|page bottom|highlighted|Restart step/i, at);
  };
  for (const k of LESSONS.keys()) for (const change of CHANGES) {
    const parts = partsAt(k, change), at = `experiment ${k + 1} ${JSON.stringify(change)}`;
    for (const p of PARTS) check(parts[p], `${at}.${p}`);
    assert.ok(parts.what.length + parts.do.length <= 700, `${at}: What's happening plus Do`);
  }
  for (const s of STEPS) { const v = learnView(fullSetup(s.setup), learnView(fullSetup(s.setup))); for (const p of PARTS) check(part(s[p], v), `${s.id}.${p}`); }
});

test('each show list holds row names, and every row the text names, so no control the text uses stays plain', () => {
  LESSONS.forEach((l, k) => {
    const at = `experiment ${k + 1}`;
    for (const row of l.show) assert.ok(ROW_NAMES[row], `${at}: ${row}`);
    assert.ok(refs(joined(partsAt(k)), l.show).length, `${at} has references`);
    const named = new Set(CHANGES.flatMap((change) => refs(joined(partsAt(k, change)), Object.keys(ROW_NAMES)).map(([row]) => row)));
    assert.deepEqual([...named].filter((row) => !l.show.includes(row)), [], at);
  });
});

test('a name on two controls points at the one the sentence means', () => {
  assert.deepEqual(rowOf(learn('eirp', 'do'), 'Dish diameter'), ['txDishM']);
  for (const id of ['downlink', 'gt', 'esn0']) assert.deepEqual(rowOf(learn(id, 'do'), 'Dish diameter'), ['rxDishM'], id);
  assert.deepEqual(rowOf(experiment(2, 'do'), 'Dish diameter'), ['txDishM']);
  assert.deepEqual(rowOf(learn('pointing', 'do'), 'Pointing error'), ['rxPointDeg']);
  assert.deepEqual(rowOf(experiment(2, 'do'), 'Pointing error'), ['txPointDeg']);
  assert.deepEqual(experiment(10, 'what').filter(([, t]) => t.startsWith('Pointing error')), [['rxPointDeg', 'Pointing error'], ['rPoint', 'Pointing error for 1 dB loss'], ['txPointDeg', 'Pointing error']]);
  assert.deepEqual(rowOf(experiment(10, 'do'), 'Pointing error'), ['txPointDeg']);
  assert.deepEqual(rowOf(learn('path', 'do'), 'Elevation'), ['txElDeg']);
  assert.deepEqual(experiment(3, 'what').filter(([, t]) => t === 'Elevation'), [['txElDeg', 'Elevation'], ['rxElDeg', 'Elevation']]);
  assert.deepEqual(experiment(3, 'do').filter(([, t]) => t === 'Elevation'), [['txElDeg', 'Elevation'], ['rxElDeg', 'Elevation']]);
  assert.deepEqual(rowOf(experiment(3, 'what'), 'Atmosphere and rain'), ['row:upAtm']);
  assert.deepEqual(rowOf(experiment(6, 'what'), 'Atmosphere and rain'), ['row:downAtm']);
  assert.deepEqual(rowOf(experiment(2, 'what'), 'Waveguide loss'), ['row:txLoss']);
  assert.deepEqual(rowOf(experiment(2, 'do'), 'Waveguide loss'), ['txLossDb']);
  assert.deepEqual(rowOf(learn('uplinknoise', 'do'), 'Satellite G/T'), ['satGtDb']);
  assert.ok(learn('uplinknoise', 'what').some(([r, t]) => r === 'row:satGt' && t === 'row of the same name'));
});

test('each point of the level diagram that a text names is a reference to that point', () => {
  const points = (list) => list.filter(([r]) => r.startsWith('stage:'));
  const HPA = ['stage:HPA', 'HPA point'], SAT = ['stage:At satellite', 'At satellite point'], DISH = ['stage:At dish', 'At dish point'], ANT = ['stage:After antenna', 'After antenna point'];
  for (const [id, p, want] of [['arrive', 'what', [HPA]], ['arrive', 'do', [HPA]], ['arrive', 'after', [HPA]], ['path', 'what', [SAT]], ['downlink', 'what', [DISH, DISH, ANT, ANT]], ['downlink', 'do', [ANT]], ['downlink', 'after', [ANT]], ['noise', 'what', [ANT]]])
    assert.deepEqual(points(learn(id, p)), want, `${id}.${p}`);
  assert.deepEqual(points(experiment(1, 'what')), [['stage:Uplink EIRP', 'Uplink EIRP']]);
  assert.deepEqual(points(experiment(6, 'what')), [DISH, ANT, ANT]);
});

test('a slider or a row keeps its reference where the text names it in lower case', () => {
  assert.deepEqual(rowOf(learn('close', 'do'), 'symbol rate'), ['rsMsps']);
  assert.deepEqual(rowOf(learn('close', 'after'), 'symbol rate'), [], 'a lower symbol rate in general');
  assert.deepEqual(rowOf(experiment(5, 'what'), 'each other carrier'), ['row:eirpOther']);
  assert.deepEqual(rowOf(experiment(5, 'what', { otherCarriers: 0 }), 'each other carrier'), []);
});

test('the plot lines and the note under the plot point at their own legend entry and note', () => {
  const lines = learn('backoff', 'what');
  assert.deepEqual(lines.filter(([r]) => r.startsWith('legend:')), [['legend:bo-dashed', 'dashed line'], ['legend:bo-up', 'Uplink'], ['legend:bo-down', 'Downlink'], ['legend:bo-dist', 'Nonlinear distortion'],
    ['legend:bo-im', 'Intermodulation'], ['legend:bo-total', 'Total Es/N0']]);
  assert.ok(learn('backoff', 'do').some(([r]) => r === 'backoffNote'));
  assert.ok(learn('close', 'what').some(([r, t]) => r === 'backoffNote' && t === 'note under the Choosing a backoff plot'));
  assert.deepEqual(rowOf(learn('noise', 'do'), 'pink dashed line'), ['legend:noise']);
  assert.deepEqual(rowOf(experiment(11, 'do'), 'Best Es/N0'), ['backoffNote']);
  assert.deepEqual(rowOf(experiment(11, 'do'), 'dashed line'), ['legend:bo-dashed']);
});

test('a name used for the idea, or for something else, stays plain', () => {
  const all = [...STEPS.keys()].flatMap((i) => PARTS.flatMap((p) => learn(STEPS[i].id, p))).concat(LESSONS.flatMap((_, k) => CHANGES.flatMap((c) => PARTS.flatMap((p) => experiment(k + 1, p, c)))));
  assert.ok(!all.some(([, t]) => t === 'C/N'), 'C/N alone is never the occupied-bandwidth row');
  // "the Es/N0 that MODCOD needs", and "A MODCOD is a modulation and a code rate".
  assert.deepEqual(learn('modcod', 'what').filter(([, t]) => t === 'MODCOD').length, 1);
  assert.deepEqual(learn('modcod', 'what').filter(([, t]) => t === 'Es/N0').length, 2);
  assert.deepEqual(rowOf(learn('modcod', 'after', { modcod: '8PSK 3/4' }), 'Es/N0'), []);
  assert.deepEqual(rowOf(learn('close', 'do'), 'MODCOD'), ['modcod']);
  assert.deepEqual(rowOf(experiment(8, 'what'), 'C/N0'), ['rCn0']);
  assert.deepEqual(rowOf(experiment(4, 'do'), 'C/N0'), []); // the two C/N0 rows
});

test('every Learn step’s Do names something on the screen', () => STEPS.forEach((s) => assert.ok(learn(s.id, 'do').length, s.id)));

test('Learn and the Calculator share one pinned right column, with Result scrolling under the card', () => {
  assert.doesNotMatch(html, /What happened|What&rsquo;s|Restart step|lessonNav/);
  const col = html.match(/<div class="pinCol" id="rightCol">([^]*?)<\/main>/)?.[1] ?? '';
  const order = ['class="tcard" id="learnBox"', 'id="lTitle"', 'id="lWhat"', 'id="lDo"', 'id="lAfterBox" hidden', 'id="lFoot"', 'id="lRestart">Restart<', 'id="lBack"', 'id="lNext"',
    'class="tcard" id="lessonBox" data-row="lessonBox"', 'id="lessonTitle"', 'id="lessonText"', 'class="tcard-nav"><button id="lessonRestart">Restart<', 'id="lessonBack"', 'id="lessonPos"', 'id="lessonNext"', 'class="pinUnder"', 'id="resultBox"'];
  const at = order.map((s) => col.indexOf(s));
  assert.ok(at.every((x, i) => x >= 0 && (!i || x > at[i - 1])), `order ${at}`);
});

test('the tabs follow the lab name', () => assert.match(html, /<h1>Link Budget Lab<\/h1>\s*<div id="tabs"/));

test('a step, an experiment or a tab opens its references once, and no render function does', () => {
  const body = (name) => main.match(new RegExp(`\\nfunction ${name}\\([^)]*\\) \\{([^]*?)\\n\\}`))[1];
  assert.doesNotMatch(main, /spotlight|spotTargets/);
  for (const name of ['render', 'renderLesson', 'renderTable', 'renderResult']) assert.doesNotMatch(body(name), /suite\.open/, name);
  for (const name of ['applyLesson', 'show']) assert.equal(body(name).match(/suite\.open\(/g)?.length, 1, name);
  assert.match(main, /opening: \(\) => suite\.open\(null\)/);
  assert.match(main, /names: ROW_NAMES, nameFlags: '' \}\)/);
  assert.match(main, /\$\('lessonRestart'\)\.addEventListener\('click', \(\) => applyLesson\(S\.lesson\)\)/);
});

test('a budget row keeps its element between renders, so an outline on the row stays while a slider moves', () => {
  assert.match(main, /const old = new Map\(\[\.\.\.\$\('table'\)\.children\]\.map\(\(tr\) => \[tr\.dataset\.row, tr\]\)\)/);
  assert.match(main, /old\.get\(`row:\$\{r\.key\}`\) \?\?/);
});
