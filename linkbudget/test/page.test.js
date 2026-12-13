import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mountLearn, part } from '../../lib/learn.js';
import { backoffCurve, budget, DEFAULTS } from '../src/model.js';
import { budgetRows, linkState, ROW_KEYS } from '../src/readouts.js';
import { drawBackoff, drawLadder, ladderSpots } from '../src/plots.js';
import { LESSONS } from '../src/lessons.js';
import { fullSetup, learnView, shownRows, STEPS } from '../src/steps.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html'), main = read('../src/main.js');
globalThis.window = { devicePixelRatio: 1 };

// A canvas whose context ignores every call except arc, which it logs as [x, y].
const fake = (w, h, log) => {
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'arc' ? (x, y) => log.push([x, y]) : () => {}) });
  return { clientWidth: w, clientHeight: h, width: 0, height: 0, getContext: () => ctx };
};

// Today's table, captured from main.js before the rows moved to readouts.js.
const GOLDEN_ONE = [
  ['Transmit power', '13.0 dBW', false],
  ['Waveguide loss', '−1.0 dB', false],
  ['Transmit antenna gain', '53.0 dBi', false],
  ['Transmit pointing loss', '0.0 dB', false],
  ['Uplink EIRP', '65.0 dBW', true],
  ['Uplink path loss', '−207.2 dB', false],
  ['Atmosphere and rain', '−0.2 dB', false],
  ['Satellite G/T', '3.0 dB/K', false],
  ['Uplink C/N0', '89.3 dB-Hz', true],
  ['Input backoff', '6.8 dB', false],
  ['Output backoff', '2.4 dB', false],
  ['Downlink EIRP for this carrier', '44.6 dBW', true],
  ['Downlink EIRP, each other carrier', '44.6 dBW', false],
  ['Downlink path loss', '−206.0 dB', false],
  ['Atmosphere and rain', '−0.2 dB', false],
  ['Receive pointing loss', '0.0 dB', false],
  ['Receive G/T', '21.8 dB/K', false],
  ['Downlink C/N0', '88.7 dB-Hz', true],
  ['Intermodulation C/IM0', '91.6 dB-Hz', false],
  ['Nonlinear distortion C/D0', '93.6 dB-Hz', false],
  ['Total C/N0', '84.3 dB-Hz', true],
];
const GOLDEN_NONE = [
  ['Transmit power', '13.0 dBW', false],
  ['Waveguide loss', '−1.0 dB', false],
  ['Transmit antenna gain', '53.0 dBi', false],
  ['Transmit pointing loss', '0.0 dB', false],
  ['Uplink EIRP', '65.0 dBW', true],
  ['Uplink path loss', '−207.2 dB', false],
  ['Atmosphere and rain', '−0.2 dB', false],
  ['Satellite G/T', '3.0 dB/K', false],
  ['Uplink C/N0', '89.3 dB-Hz', true],
  ['Input backoff', '9.8 dB', false],
  ['Output backoff', '4.6 dB', false],
  ['Downlink EIRP for this carrier', '45.4 dBW', true],
  ['Downlink path loss', '−206.0 dB', false],
  ['Atmosphere and rain', '−0.2 dB', false],
  ['Receive pointing loss', '0.0 dB', false],
  ['Receive G/T', '21.8 dB/K', false],
  ['Downlink C/N0', '89.5 dB-Hz', true],
  ['Intermodulation C/IM0', '–', false],
  ['Nonlinear distortion C/D0', '99.6 dB-Hz', false],
  ['Total C/N0', '86.2 dB-Hz', true],
];

const STATIC = ['ladderBox', 'backoffBox', 'backoffNote', 'lessonBox', 'reset', 'rState', 'rEs', 'rNeed', 'rMargin', 'rCn0', 'rCn', 'rEb', 'rMer', 'rRate', 'rLimit', 'rBest', 'rRain', 'rPoint',
  'legend:carrier', 'legend:noise', 'legend:bo-up', 'legend:bo-down', 'legend:bo-im', 'legend:bo-dist', 'legend:bo-total', 'legend:bo-dashed'];
test('the header subtitle names the question the lab answers', () => { assert.match(html, /<span>How much of the carrier reaches the receiver above the receiver’s noise, and how to choose backoff and MODCOD<\/span>/); });
test('every planned row is on the page', () => { for (const r of STATIC) assert.match(html, new RegExp(`data-row="${r}"`), r); });
test('each Result row names both halves', () => {
  for (const id of STATIC.filter((r) => /^r[A-Z]/.test(r) && r !== 'rState')) assert.match(html, new RegExp(`<dt data-row="${id}">[^<]+</dt><dd id="${id}" data-row="${id}">`), id);
});
test('sliders, the MODCOD list and table rows carry their row names', () => {
  assert.match(main, /label\.dataset\.row = id/); assert.match(main, /dataset\.row = 'modcod'/); assert.match(main, /dataset\.row = `row:\$\{key\}`/);
});
test('the table keeps today\'s rows and values, now with keys', () => {
  const rows = (b) => budgetRows(b).map(({ name, value, strong }) => [name, value, !!strong]);
  assert.deepEqual(rows(budget(DEFAULTS)), GOLDEN_ONE); assert.deepEqual(rows(budget({ ...DEFAULTS, otherCarriers: 0 })), GOLDEN_NONE);
  assert.deepEqual(budgetRows(budget(DEFAULTS)).map((r) => r.key), ROW_KEYS);
});
test('experiments name table rows by key', () => {
  for (const l of LESSONS) for (const k of l.show ?? []) if (k.startsWith('row:')) assert.ok(ROW_KEYS.includes(k.slice(4)), k);
});
test('the ladder scale does not move as stages appear', () => {
  const ys = (opts) => { const log = []; drawLadder(fake(600, 320, log), budget(DEFAULTS), opts); return log; };
  assert.deepEqual(ys({ stages: new Set(['HPA']), noise: false })[0], ys({})[0]); // the HPA point sits at the same height
});
test('the canvases draw nothing on a 0-size canvas', () => {
  const log = []; drawLadder(fake(0, 0, log), budget(DEFAULTS)); drawBackoff(fake(0, 0, log), budget(DEFAULTS), backoffCurve(DEFAULTS));
  assert.deepEqual(log, []);
});
test('the state line keeps today\'s rule', () => {
  assert.equal(linkState(budget(DEFAULTS)), 'Link closes'); assert.equal(linkState(budget({ ...DEFAULTS, downRainDb: 6.5, otherCarriers: 0 })), 'Marginal');
  assert.equal(linkState(budget({ ...DEFAULTS, downRainDb: 8 })), 'Link does not close'); assert.equal(linkState(budget({ ...DEFAULTS, txPowerW: 400 })), 'Overdriven');
});

test('render marks rows before drawing and checks last, and the setup hook never renders', () => {
  const body = main.match(/\nfunction render\(\) \{([\s\S]*?)\n\}/)[1];
  assert.ok(body.indexOf('markRows()') < body.indexOf('drawLadder('));
  // C3: renderTable rebuilds the table rows, so Learn marks them again or the budget table stays hidden.
  assert.ok(body.lastIndexOf('markRows()') > body.indexOf('renderTable('));
  const check = body.lastIndexOf('lesson.check(seen)');
  for (const call of ['drawLadder(', 'drawBackoff(', 'renderResult(', 'lesson.render()']) assert.ok(body.lastIndexOf(call) < check, call);
  assert.match(main, /apply: \(setup\) => \{ S\.learn = fullSetup\(setup\); \}/);
});
test('a control writes only the active tab\'s parameters', () => {
  assert.match(main, /params\(\)\[id\] = \+input\.value/); assert.match(main, /params\(\)\.modcod = select\.value/);
  assert.equal((main.match(/S\.calc = /g) ?? []).length, 2); // applyLesson and startup
});
test('Learn hides a section with nothing shown, and the Calculator hides the Learn panel', () => {
  assert.match(html, /body\[data-tab=learn\] \[data-row\]:not\(section\):not\(\.shown\) \{ display:none !important; \}/);
  assert.match(html, /body\[data-tab=learn\] section:not\(\.shown\):not\(:has\(\.shown\)\) \{ display:none !important; \}/);
  assert.match(html, /body:not\(\[data-tab=learn\]\) #learnBox \{ display:none; \}/); assert.match(main, /textContent: 'Guided experiment ·'/);
});

// The Learn title builds its kind span with document.createElement, which node lacks.
globalThis.document ??= { createElement: (tag) => ({ tagName: tag }) };

// The page's Learn path: mountLearn with main.js's hooks, and a slider that writes S.learn in place as main.js's input handler does.
test('in the page, a fixed What you’ll see notes a control moved before the step\'s own one', () => {
  assert.match(main, /begin: \(l\) => \{ seen\.clear\(\); shown = shownRows\(STEPS, STEPS\.indexOf\(l\)\); learnStart = learnView\(S\.learn\); render\(\); \}/);
  assert.match(main, /view: \(\) => learnView\(S\.learn, learnStart\)/);
  const els = {}, $ = (id) => (els[id] ??= { textContent: '', hidden: false, disabled: false, classList: { toggle() {} }, replaceChildren() {}, append() {}, addEventListener() {} });
  const S = { learn: null };
  let learnStart = null;
  const render = () => { lesson.render(); lesson.check(new Set()); };
  const lesson = mountLearn({
    steps: STEPS, text: (el, s) => { el.textContent = s; }, $, write: () => {}, active: () => true,
    apply: (setup) => { S.learn = fullSetup(setup); }, snapshot: () => structuredClone(S.learn), restore: (snap) => { S.learn = structuredClone(snap); },
    begin: () => { learnStart = learnView(S.learn); }, view: () => learnView(S.learn, learnStart), openTab: () => {},
  });
  const slide = (id, value) => { S.learn[id] = value; render(); };
  lesson.open(STEPS.findIndex((s) => s.id === 'esn0'));
  slide('txPowerW', 400); slide('rxDishM', 2.4);
  assert.equal(lesson.done, true);
  assert.match(els.lAfter.textContent, /These readings are from the step’s setup with the Do done\. Press Restart and do the step again to see them\.$/);
  assert.doesNotMatch(els.lAfter.textContent, /Largest noise source/); // the panel reads Nonlinear distortion here
  lesson.restart(); slide('rxDishM', 2.4);
  assert.doesNotMatch(els.lAfter.textContent, /Press Restart/); assert.match(els.lAfter.textContent, /as Largest noise source in the Result panel says/);
});

// A canvas whose context logs every fillText with the alignment in force.
const texts = (w, h) => {
  const log = [], shapes = [], state = {};
  // Besides the texts, each dot (an arc) and each vertical line (the C/N bracket) is logged as a box.
  let from = null;
  const draw = { fillText: (s, x, y) => log.push({ s, x, y, align: state.textAlign }), arc: (x, y, r) => shapes.push({ l: x - r, r: x + r, t: y - r, b: y + r }),
    moveTo: (x, y) => { from = [x, y]; }, lineTo: (x, y) => { if (from && from[0] === x && from[1] !== y) shapes.push({ l: x - 1, r: x + 1, t: Math.min(y, from[1]), b: Math.max(y, from[1]) }); from = [x, y]; } };
  const ctx = new Proxy(state, { get: (t, k) => draw[k] ?? (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  return { canvas: { clientWidth: w, clientHeight: h, width: 0, height: 0, getContext: () => ctx }, log, shapes };
};
const CHAR_PX = 6.7; // 11px monospace
const rightEdge = ({ s, x, align }) => (align === 'right' ? x : align === 'center' ? x + (s.length * CHAR_PX) / 2 : x + s.length * CHAR_PX);
test('the backoff plot keeps the out-of-reach words inside the plot, in Learn and the Calculator', () => {
  for (const p of [{ ...DEFAULTS, downRainDb: 8 }, DEFAULTS, { ...DEFAULTS, otherCarriers: 5 }, { ...DEFAULTS, otherCarriers: 1, txPowerW: 120 }]) {
    for (const w of [560, 480, 360]) {
      const { canvas, log } = texts(w, 270), b = budget(p);
      drawBackoff(canvas, b, backoffCurve(p));
      const words = log.filter((l) => /carriers? alone|back off further|backoff,/.test(l.s));
      assert.ok(words.length > 0, `${w}`);
      for (const l of words) assert.ok(rightEdge(l) <= w - 14, `${w} px: "${l.s}" ends at ${rightEdge(l)}`);
      for (const l of words) assert.doesNotMatch(l.s, /\b(it|its|you)\b/);
      // One other carrier is singular.
      const said = log.map((l) => l.s).join(' ');
      if (p.otherCarriers === 1) assert.match(said, /The other carrier alone already drives the tube/); else assert.match(said, /The other carriers alone already drive the tube/);
    }
  }
});
test('the backoff plot\'s Intermodulation line is not the pink that steps 6 to 9 teach as Noise at the receiver', () => {
  const swatch = (row) => html.match(new RegExp(`data-row="${row}"><i style="background:(#[0-9a-f]{6})"`))[1];
  const plots = read('../src/plots.js'), im = plots.match(/\['im', '(#[0-9a-f]{6})'/)[1];
  assert.equal(swatch('legend:bo-im'), im);
  assert.notEqual(im, swatch('legend:noise'));
  for (const r of ['legend:bo-up', 'legend:bo-down', 'legend:bo-dist', 'legend:bo-total', 'legend:carrier']) assert.notEqual(im, swatch(r), r);
});
test('on a phone, Learn puts the level diagram after the controls once the backoff plot shows', () => {
  const phone = html.match(/@media \(max-width:1180px\) \{([\s\S]*?)\n  \}/)[1];
  assert.match(phone, /body\[data-tab=learn\] main:has\(#backoffBox\.shown\) #ladderBox \{ order:5; \}/);
});
test('the level diagram keeps each value clear of the stage names', () => {
  for (const p of [{ ...DEFAULTS, downRainDb: 8 }, { ...DEFAULTS, otherCarriers: 1, downRainDb: 8 }, { ...DEFAULTS, downRainDb: 15, rxDishM: 0.6 }, DEFAULTS]) {
    // 260 px is Learn's shorter ladder.
    for (const h of [320, 260]) {
      const { canvas, log } = texts(560, h);
      drawLadder(canvas, budget(p));
      // Values are the numeric labels drawn at the points, stage names sit from h - 25 down.
      for (const l of log.filter((x) => /^−?\d+\.\d$/.test(x.s))) assert.ok(l.y <= h - 40 && l.y >= 10, `${JSON.stringify(p)} ${h} px: ${l.s} at ${l.y}`);
    }
  }
});

// The pink dashed line carries its level, so steps 6 and 8 can be read off the screen: 568 and 553 px are the ladder at 1280 px
// (without and with a scrollbar), 336 and 306 px on 390 and 360 px phones, 900 px a wide single column.
test('the level diagram prints the noise level beside the pink dashed line, clear of every other label', () => {
  const box = ({ s, x, y, align }) => { const w = s.length * CHAR_PX, l = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x; return { l, r: l + w, t: y - 10, b: y + 2 }; };
  const overlap = (a, c) => a.l < c.r && c.l < a.r && a.t < c.b && c.t < a.b;
  const states = [DEFAULTS, fullSetup({}), fullSetup({ rxTempK: 220 }), fullSetup({ rsMsps: 10 }), fullSetup({ rxTempK: 50 }), fullSetup({ rxTempK: 300, rsMsps: 30 }), fullSetup({ rsMsps: 1 }),
    fullSetup({ downRainDb: 8 }), fullSetup({ downRainDb: 15, rxDishM: 0.6 }), { ...DEFAULTS, downRainDb: 15, rxDishM: 0.6 }, fullSetup({ downRainDb: 15, rxDishM: 0.6, rsMsps: 30 }), fullSetup({ rxDishM: 2.4 }), fullSetup({ satGtDb: -3 }), fullSetup({ otherCarriers: 1, txPowerW: 120 })];
  for (const p of states) for (const w of [568, 553, 336, 306, 900]) for (const h of [260, 320]) {
    const { canvas, log, shapes } = texts(w, h), b = budget(p), at = `${JSON.stringify(p)} ${w}×${h}`;
    drawLadder(canvas, b);
    const value = b.noiseInRsDbw.toFixed(1).replace('-', '−'), label = log.filter((l) => l.s.endsWith(`${value} dBW`));
    assert.equal(label.length, 1, at);
    // Value only where the stage names wrap, and the bandwidth too where there is room.
    assert.equal(label[0].s, w < 600 ? `${value} dBW` : `noise in ${p.rsMsps} MHz, ${value} dBW`, at);
    const mine = box(label[0]);
    assert.ok(mine.l >= 52 && mine.r <= w && mine.t >= 0 && mine.b <= h - 36, `${at}: ${JSON.stringify(mine)}`);
    for (const other of log.filter((l) => l !== label[0] && l.s !== 'Level (dBW)')) assert.ok(!overlap(mine, box(other)), `${at}: "${label[0].s}" meets "${other.s}"`);
    // Nor the dots or the C/N bracket, which sit under the line once C/N is negative. On a phone the At dish dot can leave no clear spot, so only the wide ladders are held to this.
    if (w >= 553) for (const shape of shapes) assert.ok(!overlap(mine, shape), `${at}: "${label[0].s}" meets a dot or the bracket ${JSON.stringify(shape)}`);
  }
});

// How a step's text names each Result row.
const RESULT_NAMES = [[/state line/, 'rState'], [/\bMargin\b/, 'rMargin'], [/Throughput/, 'rRate'], [/Largest noise source/, 'rLimit'], [/Downlink rain it survives/, 'rRain'],
  [/Pointing error for 1 dB loss/, 'rPoint'], [/Expected MER/, 'rMer'], [/C\/N, occupied bandwidth/, 'rCn'], [/Eb\/N0/, 'rEb'], [/Es\/N0 in the Result panel|Es\/N0 reads/, 'rEs']];
test('every Result row a step names is shown, label and value together', () => {
  STEPS.forEach((s, i) => {
    const v = learnView(fullSetup(s.setup)), t = ['what', 'do', 'after'].map((k) => part(s[k], v)).join(' '), shown = shownRows(STEPS, i);
    for (const [name, row] of RESULT_NAMES) if (name.test(t)) assert.ok(shown.has(row), `${s.id} names ${row}`);
  });
  // Each label and value share one row name, so Learn shows or hides them together.
  const pairs = [...html.matchAll(/<dt data-row="(\w+)">[^<]+<\/dt><dd id="(\w+)" data-row="(\w+)">/g)];
  assert.equal(pairs.length, 12);
  for (const [, dt, id, dd] of pairs) assert.deepEqual([dt, dd], [id, id]);
  // Learn marks rows with the class "shown", so nothing may overwrite a whole class list (the Result once lost rState and rMargin that way).
  assert.deepEqual(main.match(/\.className = /g), ['.className = ']); // the new table row's 'strong' only
  assert.match(main, /tr\.className = 'strong'/);
});
test('the level diagram rings no point by itself, and each point has a target over its dot and value', () => {
  for (const s of [html, main, ...LESSONS.flatMap((l) => l.show), ...STEPS.flatMap((s) => [s.what, s.do])]) if (typeof s === 'string') assert.doesNotMatch(s, /ringed/i);
  for (const p of [DEFAULTS, { ...DEFAULTS, downRainDb: 15, rxDishM: 0.6 }]) for (const [w, h] of [[568, 260], [306, 320]]) {
    const { canvas, log, shapes } = texts(w, h), b = budget(p), spots = ladderSpots(w, h, b);
    drawLadder(canvas, b);
    assert.equal(spots.length, 6);
    const dots = shapes.filter((s) => Math.round(s.r - s.l) === 10), values = log.filter((x) => /^−?\d+\.\d$/.test(x.s));
    assert.deepEqual(dots.map((s) => [(s.l + s.r) / 2, (s.t + s.b) / 2].map((v) => +v.toFixed(6))), spots.map(({ x, y }) => [x, y].map((v) => +v.toFixed(6))));
    assert.ok(values.every((v, i) => Math.abs(v.x - spots[i].x) < 1e-6 && v.y - 8 > spots[i].y - 22 && v.y < spots[i].y + 22), 'the 44 px target holds the value'); // .plotMark in index.html
  }
  assert.match(html, /<div class="plotWrap"><canvas id="ladder"[^>]*><\/canvas><div id="ladderMarks" aria-hidden="true"><\/div><\/div>/);
  assert.doesNotMatch(html.match(/\.plotMark \{[^}]*\}/)[0], /pointer-events/, 'visiting a point clears its outline');
  assert.match(main, /mark\.dataset\.row = `stage:\$\{name\}`/);
  assert.doesNotMatch(html, /align-items:baseline/); assert.equal(html.match(/\n {2}header \{/g).length, 1); // one header rule
});
