import test from 'node:test';
import assert from 'node:assert/strict';
import { splitText, refDir, refKey, textKey, pickTarget } from './refs.js';
const names = { gain: 'Peak gain', pattern: 'Antenna pattern', level: 'Beacon level', span: 'Span label|Span' };
test('every occurrence of a shown, allowed row name becomes a ref', () => {
  const p = splitText('Note Peak gain. Peak gain, in the Antenna pattern box.', { names, flags: '' });
  assert.deepEqual(p.filter((x) => x.row).map((x) => [x.row, x.text]), [['gain', 'Peak gain'], ['gain', 'Peak gain'], ['pattern', 'Antenna pattern']]);
});
test('names stand alone: Span does not match Spanning, longest alternative wins', () => {
  assert.deepEqual(splitText('Spanning the Span label', { names }).filter((x) => x.row).map((x) => x.text), ['Span label']);
});
test('a hidden row stays plain text', () => {
  const p = splitText('Read Beacon level', { names, shown: (r) => r !== 'level' });
  assert.ok(!p.some((x) => x.row));
});
test('the allow-list wins over names (Diagnose must not shade the answer)', () => {
  const p = splitText('Peak gain and Beacon level', { names, allow: new Set(['level']) });
  assert.deepEqual(p.filter((x) => x.row).map((x) => x.row), ['level']);
});
test('a glossary term inside a ref stays the ref, its first plain use outside becomes the term', () => {
  // 'Beacon' is a glossary term (lib/suite.js WORD_TERMS)
  const p = splitText('Beacon level shows the beacon.', { names });
  assert.deepEqual(p.map((x) => (typeof x === 'string' ? 's' : x.row ? 'r' : 't')), ['r', 's', 't', 's']);
});
test('refDir: below, above, right of, inside (4 px tolerance)', () => {
  const area = { top: 0, bottom: 500, left: 0, right: 400 };
  assert.equal(refDir({ top: 498, bottom: 520, left: 10, right: 50 }, area), 'down');
  assert.equal(refDir({ top: -30, bottom: 2, left: 10, right: 50 }, area), 'up');
  assert.equal(refDir({ top: 10, bottom: 30, left: 398, right: 450 }, area), 'right');
  assert.equal(refDir({ top: 10, bottom: 30, left: 10, right: 50 }, area), '');
});
test('refKey changes only when text or visible rows change', () => {
  assert.equal(refKey('a', ['x', 'y']), refKey('a', ['y', 'x']));
  assert.notEqual(refKey('a', ['x']), refKey('a', ['x', 'y']));
});
test('textKey: the same text and visible rows mean no rebuild (live text keeps its buttons)', () => {
  const el = {};
  assert.equal(textKey(el, 'C/N 3.1 dB', ['cn', 'level']), true);
  assert.equal(textKey(el, 'C/N 3.1 dB', ['level', 'cn']), false);
  assert.equal(textKey(el, 'C/N 3.1 dB', ['cn']), true);
});
// One row key often covers several elements, and the word must land on its own one.
const els = (...texts) => texts.map((textContent) => ({ textContent }));
test('pickTarget: the element that carries the reference word wins over the first', () => {
  const azel = els('Azimuth', '201.86°', ' Elevation ', '38.11°');
  assert.equal(pickTarget(azel, 'Elevation'), azel[2]);
  assert.equal(pickTarget(azel, 'elevation'), azel[2]);
  const predicted = els('Predicted Az', '–', 'Predicted El', '–');
  assert.equal(pickTarget(predicted, 'Predicted El'), predicted[2]);
});
test('pickTarget: a trailing generic noun is dropped, and a name at the start beats one inside', () => {
  const jog = els('▲◀▶▼', 'Hold to moveStep', 'Jog speed (°/s)', 'Step0.01°0.05°');
  assert.deepEqual(['▲', 'arrow pad', 'Hold to move', 'Jog speed', 'Step list', 'Step'].map((t) => jog.indexOf(pickTarget(jog, t))), [0, 0, 1, 2, 3, 3]);
  const both = els('Span', 'Span list');
  assert.equal(pickTarget(both, 'Span list'), both[1], 'the full text is tried first');
});
test('pickTarget: no match falls back to the first element, and no elements to none', () => {
  const one = els('a', 'b');
  assert.equal(pickTarget(one, 'arrow pad'), one[0]);
  assert.equal(pickTarget(one, undefined), one[0]);
  assert.equal(pickTarget([], 'x'), undefined);
});
