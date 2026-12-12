import test from 'node:test';
import assert from 'node:assert/strict';
import { writeParts, revealBy, newParts, watchCards } from './card.js';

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
  const part = (tag, isSee = false) => ({ hidden: false, matches: (s) => s === '.tcard-part' || (isSee && s === '.tcard-part.see'), querySelector: () => ({ textContent: tag }) });
  const see = part('What you’ll see', true), what = part('What’s happening');
  const p = { childNodes: ['a', 'b'], matches: (s) => s === '.tcard-part p', closest: () => see }, box = { matches: () => false };
  const list = (target, removedNodes, addedNodes) => ({ type: 'childList', target, oldValue: null, removedNodes, addedNodes });
  const hid = (target, oldValue) => ({ type: 'attributes', target, oldValue, removedNodes: [], addedNodes: [] });
  assert.deepEqual(newParts([hid(see, '')]), [see], 'unhidden');
  assert.deepEqual(newParts([hid({ ...see, hidden: true }, null)]), [], 'hidden');
  assert.deepEqual(newParts([list(p, [], ['a', 'b'])]), [see], 'empty to text');
  assert.deepEqual(newParts([list(p, ['x'], ['a', 'b'])]), [], 'text to text');
  assert.deepEqual(newParts([list(box, [part('What’s happening')], [what, part('Do')])]), [], 'a Do that writeParts adds or brings back while the learner moves a control');
  assert.deepEqual(newParts([list(box, [what, part('Do')], [what, see])]), [see], 'What you’ll see in place of the Do');
  assert.deepEqual(newParts([list(box, [part('What’s happening')], [what])]), [], 'the same label written again');
});

// One card, 200 px high with 400 px of text and a nav, whose changes the test reports by hand.
function cardPage(t, run) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const saved = {}, moves = [];
  let report;
  const part = (cls, top) => ({ hidden: false, isConnected: true, matches: (s) => s.split('.').slice(1).every((c) => cls.split(' ').includes(c)), getClientRects: () => [1], getBoundingClientRect: () => ({ top, bottom: top + 100 }) });
  const see = () => part('tcard-part see', 300), todo = () => part('tcard-part', 300), what = () => part('tcard-part', 0);
  const card = { scrollTop: 0, scrollHeight: 400, clientHeight: 200, parts: [], style: { setProperty() {} }, querySelector() { return null; },
    querySelectorAll: (s) => (s === '.tcard-part.see' ? card.parts.filter((p) => p.matches(s) && !p.hidden) : []), getBoundingClientRect: () => ({ top: 0, bottom: 200 }), scrollBy: ({ top }) => moves.push(top) };
  const globals = { document: { querySelectorAll: () => [card] }, matchMedia: () => ({ matches: true }), MutationObserver: class { constructor(fn) { report = fn; } observe() {} } };
  for (const k of Object.keys(globals)) { saved[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: globals[k], configurable: true, writable: true }); }
  try {
    const toTop = watchCards(), box = { matches: () => false };
    // As writeParts does when the labels change: the parts are made again.
    const swap = (...parts) => { const removedNodes = card.parts; card.parts = parts; report([{ type: 'childList', target: box, oldValue: null, addedNodes: parts, removedNodes }]); };
    const open = (...parts) => { toTop(); swap(...parts); t.mock.timers.tick(1); };
    const hide = (p, hidden) => { p.hidden = hidden; report([{ type: 'attributes', target: p, oldValue: hidden ? null : '', addedNodes: [], removedNodes: [] }]); };
    run({ open, swap, hide, card, moves, what, todo, see });
  } finally { for (const k of Object.keys(globals)) if (saved[k]) Object.defineProperty(globalThis, k, saved[k]); else delete globalThis[k]; }
}
test('a verdict that takes the Do’s place comes into view once per ticket', (t) => cardPage(t, ({ open, swap, moves, what, todo, see }) => {
  open(what(), todo());
  swap(what(), see());
  assert.deepEqual(moves, [200]);
  swap(what(), todo()); swap(what(), see());
  assert.deepEqual(moves, [200], 'it was shown since the ticket opened');
  open(what(), todo()); swap(what(), see());
  assert.deepEqual(moves, [200, 200], 'Restart or the next ticket');
  open(what(), see()); swap(what(), see());
  assert.deepEqual(moves, [200, 200], 'an answered ticket opens at its top');
}));
test('a Do that comes back, or What you’ll see after a ramp caption, does not move the card', (t) => cardPage(t, ({ open, swap, moves, what, todo, see }) => {
  open(what(), todo()); swap(what()); swap(what(), todo()); // Link Budget experiments 11 and 12
  open(what(), todo(), see()); swap(what()); swap(what(), todo(), see()); // DVB-S2 experiment 3 around a ramp
  assert.deepEqual(moves, []);
}));
test('a Learn step’s What you’ll see comes into view again after Restart hides it', (t) => cardPage(t, ({ open, hide, card, moves, what, todo, see }) => {
  const after = see(); after.hidden = true;
  open(what(), todo(), after);
  hide(after, false);
  assert.deepEqual(moves, [200]);
  card.scrollTop = 200; hide(after, true);
  assert.equal(card.scrollTop, 0);
  hide(after, false);
  assert.deepEqual(moves, [200, 200]);
}));
