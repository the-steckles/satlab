import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as experiments from '../src/lessons.js';
import { levels, settle } from '../src/model.js';
import { BLOCKS } from '../src/readouts.js';
import { ROW_NAMES } from '../src/rownames.js';
import { fullSetup, learnView, mergeState, shownRows, STEPS } from '../src/steps.js';
import { part } from '../../lib/learn.js';
import { splitText } from '../../lib/refs.js';
import { learnerTextFaults } from '../../lib/learner-text.js';
import { run } from '../pins.js';

// The text card: the experiments split into parts, and each name in a text points at the one control, row, block or box it means.
const { LESSONS, lessonParams, lessonRx, rampCaption, RAMP_SHOW } = experiments;
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replaceAll('\r', '');
const html = read('../index.html'), main = read('../src/main.js');
const PARTS = ['what', 'do', 'after'];
const all = Object.keys(ROW_NAMES);
const partsAt = (k, { p, rx } = { p: lessonParams(k), rx: lessonRx(k) }) => Object.fromEntries(PARTS.map((x) => [x, LESSONS[k][x]?.({ p, l: levels(p), rx }) ?? '']));
const refs = (text, rows = all) => splitText(text, { names: ROW_NAMES, flags: '', allow: new Set(rows) }).filter((p) => p.row).map((p) => [p.row, p.text]);
const rowsOf = (list, text) => [...new Set(list.filter(([, t]) => t === text).map(([row]) => row))];
const experiment = (n, x, state) => refs(partsAt(n - 1, state)[x], LESSONS[n - 1].show);
const body = (name) => main.match(new RegExp(`\\nfunction ${name}\\([^)]*\\) \\{([^]*?)\\n\\}`))[1];

// Control changes that bring in each live line, over every receiver state met on the way and once settled.
const CHANGES = [{}, { overlayOn: false }, ...[-30, -15, -10, -7, -3.5, -3, -2.5, -1, 0, 2, 3, 7, 10, 12, 15].map((ratioDb) => ({ ratioDb })), { cnDb: 6 }, { cnDb: 24 }, { modcod: 'QPSK 1/2' }, { modcod: '32APSK 3/4' }, { authOn: true }, { authOn: false }];
function met(from, p) {
  const seen = new Map(), add = (rx) => seen.set(`${rx.state}/${rx.source}`, { p, rx });
  let L = { p, rx: from };
  add(from);
  for (let i = 0; i < 40; i++) { L = run(L, 0.08); add(L.rx); }
  add(settle(p)); add(settle(p, 12));
  return [...seen.values()];
}
const states = (k) => CHANGES.flatMap((c) => met(lessonRx(k), { ...lessonParams(k), ...c }));

// A Learn step's rows on screen: the rows the step shows, the blocks and legend entries inside them, and each box that holds one of them.
const INSIDE = { chainTx: BLOCKS.filter(([, zone]) => zone !== 'rx').map(([id]) => `block:${id}`), chainRx: BLOCKS.filter(([, zone]) => zone === 'rx').map(([id]) => `block:${id}`), history: all.filter((r) => r.startsWith('legend:')) };
const BOXES = Object.fromEntries(['controlBox', 'monBox', 'truthBox'].map((id) => [id, [...(html.match(new RegExp(`<section[^>]*data-row="${id}"[^]*?</section>`))?.[0] ?? '').matchAll(/data-row="([^"]+)"/g)].map((m) => m[1]).slice(1)]));
function onScreen(i) {
  const shown = [...shownRows(STEPS, i)];
  return [...shown, ...shown.flatMap((r) => INSIDE[r] ?? []), ...Object.keys(BOXES).filter((b) => BOXES[b].some((r) => shown.includes(r)))];
}
// A step's part as the learner reads it, after a change and its frames: { p, paused, stale, seconds, seen }.
function view(s, { seconds = 0, seen = [], stale = false, ...change } = {}) {
  const L = fullSetup(s.setup);
  return { ...learnView(run(mergeState(L, change), seconds), learnView(L), new Set(seen)), stale };
}
const learn = (id, x, change) => { const i = STEPS.findIndex((s) => s.id === id); return refs(part(STEPS[i][x], view(STEPS[i], change)), onScreen(i)); };
const LEARN_CHANGES = [{}, { paused: true, stale: true }, ...[-25, -15, -10, -7, -3, -2, 0, 3, 8, 10].flatMap((ratioDb) => [0.08, 0.8, 4].map((seconds) => ({ p: { ratioDb }, seconds }))), { p: { cnDb: 6.5 }, seconds: 0.16 }, { p: { cnDb: 7.5 }, seconds: 0.16 }, { p: { cnDb: 12 }, seconds: 0.16 },
  { p: { modcod: 'QPSK 1/2' }, seconds: 0.16 }, { p: { modcod: 'QPSK 3/4' }, seconds: 0.16 }, { p: { authOn: true }, seconds: 0.16 }, { p: { ratioDb: -3 }, seconds: 4, seen: ['hold', 'hold:-2', 'letGo'] }, { p: { ratioDb: -2 }, seconds: 0.08, seen: ['hold', 'hold:-2'] }];
const everyLearn = () => STEPS.flatMap((s) => LEARN_CHANGES.flatMap((c) => PARTS.flatMap((x) => learn(s.id, x, c))));

test('every experiment has the parts shape and no single text, and keeps its parts in every state', () => {
  LESSONS.forEach((l, k) => {
    const at = `experiment ${k + 1}`;
    assert.equal(l.text, undefined, at);
    for (const x of PARTS) if (x in l) assert.equal(typeof l[x], 'function', `${at}.${x}`);
    const first = partsAt(k), has = (parts) => PARTS.filter((x) => parts[x]);
    assert.ok(first.what && first.do, at);
    for (const s of states(k)) {
      const parts = partsAt(k, s);
      assert.deepEqual(has(parts), has(first), at); // a part that comes or goes would move the card
      assert.match(parts.do, /^Try this yourself: /, at); assert.doesNotMatch(parts.what, /Try this yourself|\?/, at);
    }
  });
  assert.deepEqual(LESSONS.map((l, k) => (l.after ? k + 1 : 0)).filter(Boolean), [3]);
});

test('every part keeps the text rules, the length caps and no hint that a click replaces', () => {
  const check = (t, at) => {
    assert.deepEqual(learnerTextFaults(t), [], at);
    assert.ok(t.length <= 600, `${at} is ${t.length} characters`);
    assert.doesNotMatch(t, /\bscroll(s|ing)? (down|up|back|right|left)\b|Restart step|Guided experiment box/i, at);
  };
  for (const k of LESSONS.keys()) for (const s of states(k)) {
    const parts = partsAt(k, s), at = `experiment ${k + 1} ${JSON.stringify(s)}`;
    for (const x of PARTS) check(parts[x], `${at}.${x}`);
    assert.ok(parts.what.length + parts.do.length <= 700, `${at}: What's happening plus Do`);
  }
  for (const s of STEPS) for (const c of LEARN_CHANGES) for (const x of PARTS) check(part(s[x], view(s, c)), `${s.id}.${x} ${JSON.stringify(c)}`);
});

test('each show list holds row names, and exactly the rows the text can name', () => {
  LESSONS.forEach((l, k) => {
    for (const row of l.show) assert.ok(ROW_NAMES[row], `experiment ${k + 1}: ${row}`);
    const named = new Set(states(k).flatMap((s) => Object.values(partsAt(k, s)).flatMap((t) => refs(t)).map(([row]) => row)));
    assert.deepEqual([...l.show].sort(), [...named].sort(), `experiment ${k + 1}`);
  });
  const captions = ['locked', 'degraded', 'fecFail', 'lost', 'searching', 'frameSync', 'carrierLock', 'fecLock'].flatMap((state) => ['carrier', 'overlay'].flatMap((source) => [true, false].map((authOn) => rampCaption({ state, source }, authOn))));
  assert.deepEqual([...new Set(captions.flatMap((t) => refs(t)).map(([row]) => row))], RAMP_SHOW);
});

test('a name points at the one thing the sentence means', () => {
  // MER has a row in two boxes, and the text names the box.
  assert.deepEqual(rowsOf(learn('cliff', 'what'), 'MER row'), ['mer']);
  assert.deepEqual(learn('level', 'what').filter(([, t]) => t.startsWith('MER')), [['monMer', 'MER row'], ['mer', 'MER']]);
  assert.deepEqual(rowsOf(learn('restore', 'do', { p: { ratioDb: -15 }, seconds: 4 }), 'MER row'), ['monMer']);
  assert.deepEqual(rowsOf(experiment(5, 'what'), 'MER row'), ['mer']);
  // Each block of the chain is its own target, and "top row" the row.
  assert.deepEqual(learn('channel', 'what').map(([r]) => r), ['srcCarrier', 'chainTx', 'chainBox', 'chainTx', 'block:encoder', 'block:source', 'block:mux', 'block:fec', 'block:mapper', 'block:shaping', 'block:hpa', 'block:sat']);
  assert.deepEqual(learn('channel', 'do').map(([r]) => r), ['block:framing', 'chainTx', 'chainBox', 'blockNote']);
  assert.deepEqual(rowsOf(learn('overlay', 'what'), 'Satellite block'), ['block:sat']);
  assert.deepEqual(rowsOf(learn('overlay', 'what'), 'pink line'), ['key:overlayUp']);
  // The plot's lines point at their legend entries.
  assert.deepEqual(learn('cliff', 'what').filter(([r]) => r.startsWith('legend:')), [['legend:carrier', 'Carrier'], ['legend:overlay', 'Overlay'], ['legend:mer', 'Measured MER'], ['legend:need', 'dashed line'], ['legend:acquire', 'dotted line']]);
  assert.deepEqual(rowsOf(experiment(9, 'what'), 'dotted line'), ['legend:acquire']);
  assert.deepEqual(rowsOf(learn('cliff', 'after', { p: { ratioDb: -7 }, seconds: 0.16 }), 'plot'), ['history']);
  // The MODCOD list, where the text means the control.
  for (const [id, x, c] of [['harden', 'what'], ['harden', 'do'], ['lost', 'what'], ['lost', 'do', { p: { modcod: 'QPSK 1/2' } }]]) assert.ok(learn(id, x, c).some(([r]) => r === 'modcod'), `${id}.${x}`);
  for (const n of [1, 2, 6]) assert.deepEqual(rowsOf(experiment(n, 'do'), 'MODCOD'), ['modcod'], `experiment ${n}`);
  assert.deepEqual(rowsOf(learn('lost', 'do'), 'Receiver'), ['rxState']); assert.deepEqual(rowsOf(learn('lost', 'do'), 'Tracking'), ['rxSource']);
  assert.deepEqual(rowsOf(learn('lost', 'do', { p: { ratioDb: 3 }, seconds: 0.8, paused: true }), 'Resume'), ['pause']);
});

test('a name used for the idea, or for two things, stays plain', () => {
  const list = [...everyLearn(), ...LESSONS.flatMap((_, k) => states(k).flatMap((s) => PARTS.flatMap((x) => experiment(k + 1, x, s))))];
  // Every shaded word is a name as the screen writes it, or one of these words for a row, a note or a line.
  for (const [row, t] of list) assert.match(t, /^[A-Z]|^(top row|bottom row|block’s note under the chain|alert line|dashed line|dotted line|pink line|plot)$/, `${row}: ${t}`);
  for (const t of ['Locked', 'Marginal', 'Lost', 'Searching', 'Unknown signal', 'UNEXPECTED', 'FAILED', 'C/N', 'Es/(N+I)', 'Total output']) assert.deepEqual(rowsOf(list, t), [], t);
  assert.ok(!learn('level', 'after', { p: { ratioDb: -2.5 }, seconds: 0.16 }).some(([, t]) => t === 'MER'), '“must watch MER” is the measurement');
  assert.equal(learn('auth', 'what').some(([r]) => r === 'authOn'), false, '“Content authentication is a signature check” explains the idea');
  assert.equal(learn('auth', 'after', { p: { authOn: true }, seconds: 0.16 }).some(([r]) => r === 'authOn'), false, '“Content authentication protects the content”');
  assert.equal(learn('fec', 'after', { p: { cnDb: 6.5 }, seconds: 0.16 }).filter(([, t]) => t === 'Demodulator').length, 1, 'the Demodulator’s bar, not “A working Demodulator with failed FEC”');
  assert.ok(!experiment(2, 'what').some(([r]) => r === 'modcod'), '“A denser MODCOD” is not the list');
});

test('every Learn step’s Do names something on the screen, and no text names a row the step hides', () => {
  STEPS.forEach((s, i) => {
    assert.ok(learn(s.id, 'do').length, s.id);
    const shown = new Set(onScreen(i));
    for (const c of LEARN_CHANGES.filter((x) => !x.paused || shown.has('pause'))) for (const x of PARTS) for (const [row, t] of refs(part(s[x], view(s, c)))) assert.ok(shown.has(row), `${s.id}.${x}: ${t} ${JSON.stringify(c)}`);
  });
});

test('every row name is a target on the page', () => {
  for (const row of all) {
    const [, block] = row.match(/^block:(.+)$/) ?? [];
    if (block) assert.ok(BLOCKS.some(([id]) => id === block), row); else assert.match(html, new RegExp(`data-row="${row}"`), row);
  }
  assert.match(main, /b\.dataset\.row = `block:\$\{id\}`;/);
  // Learn hides the rows a step has not shown. The blocks and the legend entries come and go with the row around them.
  assert.ok(html.includes('body[data-tab=learn] [data-row]:not(section, .chain *, .legend *, .shown) { display:none !important; }'));
  // The chosen block has an outline of its own, which must not cover a reference's.
  assert.ok(html.includes('.chain button.active:not(.refPreview, .refMarked)'));
});

test('Learn and the Simulator share one pinned right column', () => {
  assert.doesNotMatch(html, /What happened|What&rsquo;s|Restart step|class="lessonNav"|colLearn|colSide|min-height:150px/);
  const col = html.match(/<div class="col" id="colMain">([^]*?)<\/main>/)?.[1] ?? '';
  // The readouts sit in the left column: under the card there is no room for a slider and the readout it drives.
  const order = ['id="chainBox"', 'id="readRow"', 'data-row="monBox"', 'data-row="truthBox"', 'id="videoRow"', 'data-row="history"', '<div class="pinCol" id="rightCol">', 'class="tcard" id="learnBox"', 'id="lTitle"', 'id="lWhat"', 'id="lDo"', 'id="lAfterBox" hidden', 'What you’ll see', 'id="lFoot"', 'id="lRestart">Restart<', 'id="lBack"', 'id="lNext"',
    'class="tcard" id="lessonBox" data-row="lessonBox"', 'id="lessonTitle"', 'id="lessonText"', 'id="lessonRestart">Restart<', 'id="lessonBack"', 'id="lessonPos"', 'id="lessonNext"',
    'class="pinUnder"', 'id="controlBox" data-row="controlBox"', 'id="safetyNote"', 'id="sourcesBox"'];
  const at = order.map((s) => col.indexOf(s));
  assert.ok(at.every((x, i) => x >= 0 && (!i || x > at[i - 1])), `order ${at}`);
});

test('the tabs follow the lab name', () => assert.match(html, /<h1>DVB-S2 Overlay Lab<\/h1>\s*<div id="tabs"/));

test('a step, an experiment or a tab opens its references once, and no render function does', () => {
  assert.doesNotMatch(main, /spotlight|\bspot:/);
  for (const name of ['render', 'renderLesson', 'renderChain', 'renderStatus', 'syncControls', 'settingChanged', 'startRamp', 'loop']) assert.doesNotMatch(body(name), /suite\.open/, name);
  assert.equal(body('applyLesson').match(/suite\.open\(simRows\(\)\)/g)?.length, 1);
  assert.equal(body('show').match(/suite\.open\(/g)?.length, 1);
  assert.match(body('renderLesson'), /suite\.allow\(simRows\(\)\)/); // a ramp caption replaces the text while the experiment stays open
  assert.match(main, /const simRows = \(\) => \(S\.sim\.rampView \? RAMP_SHOW : LESSONS\[S\.sim\.lesson\]\.show\);/);
  assert.match(main, /opening: \(\) => suite\.open\(null\)/);
  assert.match(main, /names: ROW_NAMES, nameFlags: '' \}\)/);
  assert.match(main, /\$\('lessonRestart'\)\.addEventListener\('click', \(\) => \{ if \(S\.tab !== 'learn'\) applyLesson\(S\.sim\.lesson\); \}\)/);
});
