import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TICKETS } from '../src/model.js';
import { drawAnalyzer, traceXs } from '../src/plots.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html'), main = read('../src/main.js'), plots = read('../src/plots.js');
globalThis.window = { devicePixelRatio: 1 };

// A canvas whose context logs the name of every call.
const fake = (w, h, log) => {
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => { log.push(k); }) });
  return { clientWidth: w, clientHeight: h, width: 0, height: 0, getContext: () => ctx };
};

const ROWS_ON_PAGE = ['modemBox', 'modemState', 'lnbPower', 'freqMHz', 'rsMsps', 'inverted', 'diagnosis', 'requestBox', 'requestNote', 'requestModcod', 'sendRequest', 'restart',
  'siteBox', 'sRf', 'sLo', 'siteNote', 'modemNote', 'specBox', 'legendSignal', 'legendSearch', 'specNote', 'measureBox', 'mCenter', 'mWidth', 'mLevel', 'mEs', 'mModcod', 'mNeed',
  'lessonBox', 'checkBox', 'hint', 'reportFields', 'useNow', 'fillExample', 'clearReport', 'reportNote', 'reportText', 'reportMissing', 'copyReport', 'copyNote', 'escalation'];
test('every planned row is on the page', () => { for (const r of ROWS_ON_PAGE) assert.match(html, new RegExp(`data-row="${r}"`), r); });
test('each measured pair and the request heading carry the row name twice', () => { for (const r of ['mCenter', 'mWidth', 'mLevel', 'mEs', 'mModcod', 'mNeed', 'sRf', 'sLo', 'requestNote']) assert.equal((html.match(new RegExp(`data-row="${r}"`, 'g')) ?? []).length, 2, r); });
// prepare always sets the transform and fills the background, so only those two calls may appear.
test('the analyzer draws nothing on a 0-size canvas', () => { const log = []; drawAnalyzer(fake(0, 0, log), TICKETS[0].signal, TICKETS[0].start); assert.deepEqual(log.filter((c) => c !== 'setTransform' && c !== 'fillRect'), []); });
test('the analyzer draws on a sized canvas', () => { const log = []; drawAnalyzer(fake(600, 330, log), TICKETS[1].signal, TICKETS[1].start); assert.ok(log.includes('lineTo') && log.includes('stroke')); });
test('the trace samples the carrier center in ticket 2\'s 513 MHz span', () => { const xs = traceXs(600, 1245, 1758, 1750); assert.ok(xs.includes(Math.round((1750 - 1245) / 513 * 600))); assert.deepEqual(xs, [...new Set(xs)].sort((a, b) => a - b)); });
test('the unpowered drop is the model constant', () => assert.match(plots, /floorDbm - UNPOWERED_DROP_DB/));
test('the report field labels take their row names', () => assert.match(main, /dataset\.row = `f-\$\{id\}`/));
test('no code overwrites the class of a row element', () => assert.deepEqual(main.match(/\S+\.className =/g), ['li.className ='])); // \S+, so $('modemState').className = is caught too

// Node has no DOM, so the Learn wiring is pinned by its hook names and CSS rules (ruling F12). The steps test checks the behaviour behind them.
test('Learn hides every row no step up to the current one shows, and the panel outside Learn', () => {
  for (const rule of ['body[data-tab=learn] [data-row]:not(.shown) { display:none !important; }', 'body[data-tab=learn] section:not(.shown):not(:has(.shown)) { display:none !important; }',
    'body[data-tab=learn] .view:not(:has(.shown)) { display:none !important; }', 'body:not([data-tab=learn]) #colLearn { display:none; }']) assert.ok(html.includes(rule), rule);
  assert.match(html, /<body data-tab="learn">/);
});
test('the three tabs replace the two modes', () => {
  for (const [id, name] of [['learn', 'Learn'], ['tickets', 'Tickets'], ['report', 'Interference report']]) assert.match(html, new RegExp(`<button id="tab-${id}"[^>]*aria-pressed="(true|false)"[^>]*>${name}</button>`), id);
  assert.doesNotMatch(html + main, /modeModem|modeReport/);
  for (const id of ['colModem', 'colSpec', 'colTicket', 'learnBox', 'lBody', 'lTitle', 'lWhat', 'lDo', 'lAfterBox', 'lAfter', 'lFoot', 'lBtns', 'lRestart', 'lBack', 'lNext']) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.ok(html.indexOf('id="colLearn"') > html.indexOf('id="reportView"'), 'the Learn panel sits after both views');
});
test('Learn keeps its own state and report values, and the controls write the open tab\'s', () => {
  assert.ok(main.includes("const st = () => (S.tab === 'learn' ? S.learn : S);"));
  assert.ok(main.includes("const fieldsOf = () => (S.tab === 'learn' ? S.learn.report : S.report);"));
  assert.equal(main.match(/S\.learn = /g).length, 2); // apply and restore only
  assert.match(main, /advance\(st\(\), sigNow\(\), change\)/);
  assert.match(main, /diagnosisFrozen: false/); // the starting state has every key
});
test('Learn renders the rows before the modem view, and checks the step last', () => {
  const render = main.match(/\nfunction render\(\) \{[\s\S]*?\n\}/)[0];
  assert.ok(render.indexOf('markRows()') >= 0 && render.indexOf('markRows()') < render.indexOf('renderModemView('), render);
  assert.ok(render.indexOf('lesson.render()') < render.lastIndexOf('lesson.check(seen)'), render);
  assert.ok(render.trimEnd().replace(/\}$/, '').trimEnd().endsWith('lesson.check(seen);'), render);
});
test('each step begins with nothing seen and Learn\'s own report values', () => {
  const begin = main.match(/begin: \(l\) => \{[^\n]*\}/)[0];
  assert.match(begin, /seen\.clear\(\)/); assert.match(begin, /writeFields\(S\.learn\.report\)/); assert.match(begin, /dock\(\)/);
});
test('tickets keep their tab in the address, and the dock hides where the report view shows alone', () => {
  assert.ok(main.includes("writeLesson(i, { tab: 'tickets' })"));
  assert.match(main, /function dock\(\) \{[^}]*\.suiteJump[^}]*S\.tab === 'report'[^}]*step\.id === 'report'/);
});
test('on a phone, Learn puts the checklist under the Modem box and before the analyzer', () => {
  const phone = html.slice(html.indexOf('@media (max-width:1180px)')), order = (id) => +phone.match(new RegExp(`body\\[data-tab=learn\\] #${id} \\{ order:(\\d+)`))[1];
  const ids = ['learnBox', 'modemBox', 'checkBox', 'specBox', 'measureBox', 'siteBox'];
  assert.deepEqual(ids.map(order), [1, 2, 3, 4, 5, 6]);
  assert.doesNotMatch(html.slice(html.indexOf('@media (min-width:1181px)'), html.indexOf('@media (max-width:1180px)')), /order:/); // the 1280 layout sets no order
});
