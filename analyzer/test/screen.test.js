import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../src/settings.js';
import { gridLabels, channelBand, annotationLayout, outlineRect, SPOT_IDS, fitFreqLabels } from '../src/screen.js';

test('gridLabels gives a dBm value per division from the displayed Ref Level', () => {
  const s = { ...DEFAULTS, refDbm: -20, dbPerDiv: 10, centerHz: 1e9, spanHz: 10e6 };
  const a = gridLabels(s, 1536);
  assert.equal(a.amp.length, 11);
  assert.equal(a.amp[0], '-20');
  assert.equal(a.amp[10], '-120');
  assert.equal(gridLabels({ ...s, refOffsetDb: 40 }, 1536).amp[0], '20');
  assert.equal(gridLabels({ ...s, refDbm: -20.5, dbPerDiv: 2 }, 1536).amp[1], '-22.5');
  assert.equal(a.freq[5], '1.000 GHz');
  assert.equal(a.freq.length, 11);
  const narrow = gridLabels(s, 390);
  assert.ok(narrow.freq.every((f, i) => (i % 2 ? f === null : typeof f === 'string')));
});

test('frequency labels resolve each division at full span', () => {
  const f = gridLabels(DEFAULTS, 1536).freq;
  assert.equal(new Set(f).size, 11, f.join(' | '));
});

test('the top annotation line gives each spot id its own box, on one line or wrapped onto two', () => {
  const items = [['ref', 'Ref -20 dBm'], ['atten', 'Atten 10 dB'], ['dbdiv', '10 dB/div'], ['det', 'Det Peak'], ['trace', 'Tr1 write'], ['trace', 'Tr2 max']].map(([id, t]) => ({ id, t }));
  const measure = (t) => t.length * 6;
  const wide = annotationLayout(items, measure, 1000);
  assert.deepEqual(wide.lines, [{ t: items.map((x) => x.t).join('   '), y: 12 }]);
  assert.deepEqual(wide.rects.ref, { x: 12, y: 5, w: 66, h: 14 });
  assert.equal(wide.rects.atten.x, 12 + measure('Ref -20 dBm   '));
  // both Tr items fall in one box
  assert.equal(wide.rects.trace.x, 12 + measure(items.slice(0, 4).map((x) => x.t).join('   ') + '   '));
  assert.equal(wide.rects.trace.w, measure('Tr1 write   Tr2 max'));
  const narrow = annotationLayout(items, measure, 300);
  assert.equal(narrow.lines.length, 2);
  assert.equal(narrow.rects.dbdiv.y, 6 - 7);
  assert.deepEqual(narrow.rects.det, { x: 12, y: 18 - 7, w: measure('Det Peak'), h: 14 });
  for (const id of ['ref', 'atten', 'dbdiv', 'det', 'trace']) assert.ok(SPOT_IDS.includes(id), id);
});

test('an outline never starts above the canvas top', () => {
  assert.deepEqual(outlineRect({ x: 12, y: -1, w: 50, h: 14 }), { x: 9, y: 1, w: 56, h: 15 });
  assert.deepEqual(outlineRect({ x: 12, y: 20, w: 50, h: 14 }), { x: 9, y: 17, w: 56, h: 20 });
});

test('channel power band', () => {
  const { fromFrac, toFrac } = channelBand({ ...DEFAULTS, centerHz: 1e9, spanHz: 10e6 }, { bwHz: 1.2e6 });
  assert.ok(Math.abs(fromFrac - 0.44) < 1e-9, `${fromFrac}`);
  assert.ok(Math.abs(toFrac - 0.56) < 1e-9, `${toFrac}`);
});

test('edge frequency labels drop their neighbors when the labels are too wide to fit', () => {
  const f = ['a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9', 'a10'];
  // 80 px labels and 100 px divisions: the edge labels hang 80 px inward and the neighbors reach back 40 px
  assert.deepEqual(fitFreqLabels(f, 80, 100).map((t) => t !== null), f.map((_, i) => i !== 1 && i !== 9));
  assert.deepEqual(fitFreqLabels(f, 50, 100), f, 'labels that fit stay');
  assert.deepEqual(fitFreqLabels([...f.slice(0, 1), null, ...f.slice(2)], 80, 100)[1], null);
});
