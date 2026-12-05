import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html'), main = read('../src/main.js'), plots = read('../src/plots.js'), model = read('../src/model.js');

const ROWS = ['signalBox', 'loSection', 'optionsBox', 'chainBox', 'planBox', 'specBox', 'filterBox', 'productsBox', 'lessonBox', 'measuredBox', 'slopeBox',
  'rfMHz', 'rfDbm', 'twoTone', 'spacingMHz', 'unevenTones', 'loMHz', 'loDbm', 'product', 'holdOutput', 'mixerType', 'filtersOn', 'imageOn', 'imageDbm', 'reset',
  'rbw', 'specCenter', 'specSpan', 'specRef', 'specRange', 'viewAll', 'viewNear', 'viewLevel', 'stageNote', 'specNote', 'slopeLegend',
  'mCarrier', 'mGain', 'mGainActual', 'mNf', 'mSense', 'mWorst', 'mIm3', 'mIip3', 'mOip3', 'mP1', 'mP1Two', 'mIbo', 'mObo'];
test('every planned row is on the page', () => { for (const r of ROWS) assert.match(html, new RegExp(`data-row="${r}"`), r); });
test('each Measured row names both halves', () => {
  for (const id of ROWS.filter((r) => /^m[A-Z]/.test(r))) assert.match(html, new RegExp(`<dt data-row="${id}">[^<]+</dt><dd id="${id}" data-row="${id}">`), id);
});
test('chips and legend items carry their row names', () => {
  assert.match(main, /dataset\.row = i === 0 \? 'chain:input' : `chain:\$\{/);
  assert.match(main, /dataset\.row = `legend:\$\{/);
});
test('the slope plot can leave out each marker', () => assert.match(plots, /export function drawSlope\(canvas, data, operatingPin, marks = \{ p1dB: true, p1dBTwoTone: true \}\)/));
test('every slope redraw reads the one marker setting', () => {
  const calls = main.match(/drawSlope\([^;]*\)/g);
  assert.deepEqual(calls, ["drawSlope($('slope'), S.slope, S.params.rfDbm, S.slopeMarks)"]);
});
test('the stage notes name nothing Learn has not taught', () => {
  // The Mixer note shows from step 2, before step 3 teaches sum and difference.
  assert.match(model, /about: 'Multiplies the input by the LO, creating new signals, called products\.'/); assert.doesNotMatch(model, /weaker harmonics|Converts Ku-band to L-band|sideband|sum and difference frequencies/);
});
test('the header subtitle says what the lab covers', () => {
  assert.match(html, /<span>What a mixer does, and how a satellite link uses mixers<\/span>/);
});
test('render clears an old sweep before the step checks, and checks once', () => {
  const body = main.match(/\nfunction render\(\) \{([\s\S]*?)\n\}/)[1];
  assert.ok(body.indexOf('scheduleSlope();') >= 0 && body.indexOf('scheduleSlope();') < body.indexOf('renderSpectrum();'), 'scheduleSlope before renderSpectrum');
  assert.doesNotMatch(body, /lesson\.check/); // renderSpectrum checks
});
test('render picks the wanted product before the run, so the texts never name the old one', () => {
  const body = main.match(/\nfunction render\(\) \{([\s\S]*?)\n\}/)[1];
  assert.match(body, /^\s*S\.params\.product = fixProduct\(SCENES\[S\.sceneId\], S\.params\);\s*S\.result = runScene\(/);
});
test('the page rounds before choosing the sign, so no reading shows −0.0', () => assert.doesNotMatch(main, /toFixed\(1\)\.replace\('-', '−'\)/));
test('the upconverter plan text repeats the noun', () => {
  assert.match(main, /The band filter after the mixer removes the other product and the LO before the HPA\./);
  assert.doesNotMatch(main, /removes it\b/);
});
test('the Scenes changed note is true whether or not the learner followed the experiment', () => {
  assert.match(html, /<p class="note" id="lessonChanged" hidden>You changed this experiment’s setup\. Restore lesson settings brings the experiment’s setup back\. <button id="lessonRestore">Restore lesson settings<\/button><\/p>/);
});
test('Learn’s hover box names only the kinds the legend has shown', () => {
  assert.match(main, /kindOn: \(kind\) => tab !== 'learn' \|\| shown\.has\(`legend:\$\{kind\}`\)/);
});
test('the P1dB dot takes the One tone line’s green', () => {
  assert.match(plots, /line\('single', '#0f9c7e'\)/);
  assert.match(plots, /dot\(data\.p1dB\.pin, data\.p1dB\.pout, '#0f9c7e'\)/);
});
