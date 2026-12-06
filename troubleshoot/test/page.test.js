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

const ROWS_ON_PAGE = ['modemBox', 'modemState', 'lnbPower', 'freqMHz', 'rsMsps', 'inverted', 'diagnosis', 'requestNote', 'requestModcod', 'sendRequest', 'restart',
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
