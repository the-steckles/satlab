import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildReport, copiedNote, LEARN_REPORT, TICKETS } from '../src/model.js';
import { drawAnalyzer, traceXs } from '../src/plots.js';
import { learnerTextFaults } from '../../lib/learner-text.js';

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
// clarity-tickets-4, I1: every render of the report clears "Copied.", and the copy line says when required fields are still empty.
test('the copy note clears on any report change and names empty required fields', () => {
  assert.ok(main.replace(/\r\n/g, '\n').includes("function renderReport() {\n  $('copyNote').textContent = '';"));
  assert.equal(main.split("$('copyNote').textContent = ''").length, 2); // Clear reaches the line through render()
  assert.ok(main.includes("$('copyNote').textContent = copiedNote(buildReport(fieldsOf()));"));
  assert.ok(main.includes("window.addEventListener('resize', () => { const note = $('copyNote').textContent; render(); $('copyNote').textContent = note; });")); // ponytail-13, Nice 4: a resize keeps the copy line
  // ponytail-13, Nice 3: plain "Copied." only while the note under the Report box lists no problem
  const good = { ...LEARN_REPORT, start: '2026-03-14 09:20', frequency: '12100' }, copied = (v) => copiedNote(buildReport({ ...good, ...v }));
  assert.equal(copied({}), 'Copied.');
  for (const v of [{ contact: '' }, { bandwidth: 'abc' }, { frequency: '1500' }, { start: 'this morning' }]) assert.equal(copied(v), 'Copied, but some fields still need fixing.', JSON.stringify(v));
  for (const t of ['Copied, but some fields still need fixing.', 'Copied.', 'Copying was blocked, so the text is selected. Press Ctrl+C.']) assert.deepEqual(learnerTextFaults(t), [], t);
});
test('tickets keep their tab in the address, and the dock hides where the report view shows alone', () => {
  assert.ok(main.includes("writeLesson(i, { tab: 'tickets' })"));
  assert.match(main, /function dock\(\) \{[^}]*\.suiteJump[^}]*S\.tab === 'report'[^}]*step\.id === 'report'/);
});
// QA 1, I1: a rejected entry keeps the revert and says why, in a status line under the field that Learn shows with the field and that takes no space when empty.
test('a rejected Receive frequency or Symbol rate reverts and writes the line under the field', () => {
  for (const id of ['freqMHz', 'rsMsps']) assert.match(html, new RegExp(`<input id="${id}"[^>]*/></label>\\s*<p class="note entryNote" id="${id}Note" data-row="${id}" role="status"></p>`), id);
  assert.ok(html.includes('.entryNote { margin:0; }') && html.includes('.entryNote:not(:empty) { margin-bottom:7px; }'));
  // An empty line is 0 px tall: these are the only rules that reach the line, and none gives the empty line padding, a border or a height.
  assert.deepEqual(html.match(/[^\n{}]*\.(note|entryNote)\b[^\n{]*\{[^}]*\}/g).map((r) => r.trim()),
    ['.note { font-size:12px; color:var(--muted); margin:6px 0 0; }', '.entryNote { margin:0; }', '.entryNote:not(:empty) { margin-bottom:7px; }']);
  assert.match(main, /if \(v === null\) \{ e\.target\.value = st\(\)\.cfg\[id\]; \$\(`\$\{id\}Note`\)\.textContent = REJECTED\[id\]\(\+e\.target\.min, \+e\.target\.max\); return; \}/);
  assert.match(main, /\$\(`\$\{id\}Note`\)\.textContent = '';\s*apply\(\{ cfg: \{ \[id\]: v \} \}\);/); // cleared on the next accepted entry
});
// QA 2, M1: editing the field clears the line, so retyping the value already set leaves no stale line (no change event fires then).
test('typing in Receive frequency or Symbol rate clears the status line', () => {
  assert.match(main, /for \(const id of \['freqMHz', 'rsMsps'\]\) \$\(id\)\.addEventListener\('input', \(\) => \{ \$\(`\$\{id\}Note`\)\.textContent = ''; \}\);/);
});
// QA 1, I2: Ask for MODCOD is written only when the sent MODCOD changes, or when a step, a ticket or a tab opens, so a pick survives any other render.
test('Ask for MODCOD keeps the learner\'s pick until Send request', () => {
  assert.ok(main.includes("if (cfg.modcod !== sentModcod) $('requestModcod').value = sentModcod = cfg.modcod;"));
  assert.equal(main.match(/\$\('requestModcod'\)\.value =/g).length, 1);
  const fresh = main.match(/const fresh = \(\) => \{[^\n]*\};/)[0];
  assert.match(fresh, /sentModcod = null/); assert.match(fresh, /Note`\)\.textContent = ''/);
  assert.match(main.match(/\nfunction applyTicket[\s\S]*?\n\}/)[0], /fresh\(\);/);
  assert.match(main.match(/\nfunction show[\s\S]*?\n\}/)[0], /fresh\(\);/);
  assert.match(main.match(/begin: \(l\) => \{[^\n]*\}/)[0], /fresh\(\)/); // a step opens, and Restart step runs begin too
});
test('on a phone, Learn puts the checklist under the Modem box and before the analyzer', () => {
  const phone = html.slice(html.indexOf('@media (max-width:1180px)')), order = (id) => +phone.match(new RegExp(`body\\[data-tab=learn\\] #${id} \\{ order:(\\d+)`))[1];
  const ids = ['learnBox', 'modemBox', 'checkBox', 'specBox', 'measureBox', 'siteBox'];
  assert.deepEqual(ids.map(order), [1, 2, 3, 4, 5, 6]);
  assert.doesNotMatch(html.slice(html.indexOf('@media (min-width:1181px)'), html.indexOf('@media (max-width:1180px)')), /order:/); // the 1280 layout sets no order
});
