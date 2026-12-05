import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { backoffCurve, budget, DEFAULTS } from '../src/model.js';
import { budgetRows, linkState, ROW_KEYS } from '../src/readouts.js';
import { drawBackoff, drawLadder } from '../src/plots.js';
import { LESSONS } from '../src/lessons.js';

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
  'legend:carrier', 'legend:noise', 'legend:ringed', 'legend:bo-up', 'legend:bo-down', 'legend:bo-im', 'legend:bo-dist', 'legend:bo-total', 'legend:bo-dashed'];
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
test('experiments spotlight table rows by key', () => {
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
test('Learn hides a section with nothing shown, and the Learn panel only in the Calculator', () => {
  assert.match(html, /body\[data-tab=learn\] \[data-row\]:not\(\.shown\) \{ display:none !important; \}/);
  assert.match(html, /body\[data-tab=learn\] section:not\(\.shown\):not\(:has\(\.shown\)\) \{ display:none !important; \}/);
  assert.match(html, /body:not\(\[data-tab=learn\]\) #learnBox \{ display:none; \}/); assert.match(html, /<h2>Guided experiment<\/h2>/);
});
