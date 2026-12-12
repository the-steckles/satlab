import test from 'node:test';
import assert from 'node:assert/strict';
import { writeParts } from './card.js';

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
