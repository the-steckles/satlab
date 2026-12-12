import test from 'node:test';
import assert from 'node:assert/strict';
import { writeParts, revealBy, newParts } from './card.js';

test('writeParts skips empty parts and marks the see part', () => {
  const saved = globalThis.document;
  const el = () => ({ className: '', textContent: '', children: [], append(...c) { this.children.push(...c); } });
  globalThis.document = { createElement: el };
  try {
    const box = { ...el(), replaceChildren(...c) { this.children = c; } }, written = [];
    writeParts(box, [{ label: 'What’s happening', text: 'w' }, { label: 'Do', text: '' }, { label: 'What you’ll see', text: 's', see: true }],
      (p, t) => { p.textContent = t; written.push(t); });
    assert.equal(box.children.length, 2);
    assert.deepEqual(written, ['w', 's']);
    assert.match(box.children[1].className, /\bsee\b/);
    assert.doesNotMatch(box.children[0].className, /\bsee\b/);
    const [tag, p] = box.children[1].children;
    assert.deepEqual([tag.className, tag.textContent, p.textContent], ['tcard-tag', 'What you’ll see', 's']);
  } finally { globalThis.document = saved; }
});

test('writeParts keeps the paragraphs while the labels stay the same, so live text keeps its buttons', () => {
  const saved = globalThis.document;
  const el = () => ({ className: '', textContent: '', children: [], append(...c) { this.children.push(...c); } });
  globalThis.document = { createElement: el };
  try {
    const box = { ...el(), replaceChildren(...c) { this.children = c; } }, write = (p, t) => { p.textContent = t; };
    const parts = (what, todo) => [{ label: 'What’s happening', text: what }, { label: 'Do', text: todo }];
    writeParts(box, parts('w', 'd'), write);
    const first = box.children[0], p = first.children[1];
    writeParts(box, parts('w2', 'd2'), write);
    assert.equal(box.children[0], first);
    assert.equal(box.children[0].children[1], p);
    assert.deepEqual([p.textContent, box.children[1].children[1].textContent], ['w2', 'd2']);
    writeParts(box, parts('w2', ''), write);
    assert.equal(box.children.length, 1, 'a part that goes is taken away');
  } finally { globalThis.document = saved; }
});

test('revealBy scrolls a part clear of the nav, but never past the part’s own top', () => {
  assert.equal(revealBy({ top: 300, bottom: 400 }, 100, 350), 50, 'below the nav');
  assert.equal(revealBy({ top: 200, bottom: 300 }, 100, 350), 0, 'already in view');
  assert.equal(revealBy({ top: 300, bottom: 900 }, 100, 350), 200, 'taller than the view: its top goes to the top');
  assert.equal(revealBy({ top: 40, bottom: 90 }, 100, 350), -60, 'above the view');
});

test('newParts finds a part that appears, and not text that only changes', () => {
  const part = (tag) => ({ hidden: false, matches: (s) => s === '.tcard-part', querySelector: () => ({ textContent: tag }) });
  const see = part('What you’ll see'), what = part('What’s happening');
  const p = { childNodes: ['a', 'b'], matches: (s) => s === '.tcard-part p', closest: () => see }, box = { matches: () => false };
  const list = (target, removedNodes, addedNodes) => ({ type: 'childList', target, oldValue: null, removedNodes, addedNodes });
  const hid = (target, oldValue) => ({ type: 'attributes', target, oldValue, removedNodes: [], addedNodes: [] });
  assert.deepEqual(newParts([hid(see, '')]), [see], 'unhidden');
  assert.deepEqual(newParts([hid({ ...see, hidden: true }, null)]), [], 'hidden');
  assert.deepEqual(newParts([list(p, [], ['a', 'b'])]), [see], 'empty to text');
  assert.deepEqual(newParts([list(p, ['x'], ['a', 'b'])]), [], 'text to text');
  assert.deepEqual(newParts([list(box, [part('What’s happening')], [what, see])]), [], 'a part that writeParts adds or brings back while the learner moves a control');
  assert.deepEqual(newParts([list(box, [part('What’s happening')], [what])]), [], 'the same label written again');
});
