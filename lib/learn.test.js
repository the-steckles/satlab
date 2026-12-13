import test from 'node:test';
import assert from 'node:assert/strict';
import { lessonFromSearch, tabFromSearch, mountLearn, namedRows, rowEls } from './learn.js';

// The Learn title builds its kind span with document.createElement, which node lacks.
globalThis.document ??= { createElement: (tag) => ({ tagName: tag }) };

// One plain object per id, standing in for the Learn panel's elements.
function fakeDom() {
  const els = {};
  const $ = (id) => (els[id] ??= {
    id, textContent: '', hidden: false, disabled: false, handlers: {}, children: [],
    classList: { set: new Set(), toggle(c, on) { if (on) this.set.add(c); else this.set.delete(c); } },
    replaceChildren(...c) { this.children = c; this.textContent = c.map((x) => (typeof x === 'string' ? x : x.textContent)).join(''); },
    append(...c) { this.children.push(...c); },
    addEventListener(type, fn) { this.handlers[type] = fn; },
  });
  return $;
}

function mount(steps, over = {}) {
  const $ = fakeDom(), log = { applied: [], restored: [], begun: [] };
  let snaps = 0, isActive = true;
  const lesson = mountLearn({
    steps, $, write: () => {}, text: (el, s) => { el.textContent = el.text = s; },
    active: () => isActive,
    apply: (setup, visit) => log.applied.push([setup, visit]),
    snapshot: () => ({ n: ++snaps }),
    restore: (snap) => log.restored.push(snap),
    begin: (step) => log.begun.push(step),
    view: () => ({}), openTab: () => {},
    ...over,
  });
  return { lesson, $, log, setActive: (v) => { isActive = v; } };
}

const footText = ($) => $('lFoot').children.map((c) => c.textContent ?? c).join('');
const step = (extra = {}) => ({ title: 't', what: 'w', do: 'd', after: 'a', done: () => true, ...extra });

test('a step part may be a function of the view', () => {
  const { lesson, $ } = mount([step({ what: (v) => `x${v.n}`, do: 'd', after: (v) => `a${v.n}`, done: () => true })], { view: () => ({ n: 7 }) });
  lesson.open(0); assert.equal($('lWhat').text, 'x7'); lesson.check(new Set()); assert.equal($('lAfter').text, 'a7');
});

test('tabFromSearch picks a listed tab, else the first', () => {
  const tabs = ['learn', 'pointing'];
  assert.equal(tabFromSearch('?tab=pointing&lesson=9', tabs), 'pointing');
  for (const bad of ['', '?lesson=3', '?tab=bogus', '?tab=']) assert.equal(tabFromSearch(bad, tabs), 'learn', bad);
});

test('lessonFromSearch takes an id or a number, else step 1', () => {
  const steps = [{ id: 'a' }, { id: 'b' }];
  assert.deepEqual(['?lesson=b', '?lesson=2', '?lesson=nope', '?lesson=99', ''].map((q) => lessonFromSearch(q, steps)), [1, 1, 0, 0, 0]);
});

test('a jump applies the nearest earlier setup, and Next does not', () => {
  const A = () => 'A', C = () => 'C';
  const steps = [step({ setup: A }), step(), step({ setup: C })];
  const jump = mount(steps);
  jump.lesson.open(1);
  assert.deepEqual(jump.log.applied, [[A, 1]]);

  const next = mount(steps);
  next.lesson.open(0);
  next.$('lNext').handlers.click();
  assert.equal(next.lesson.i, 1);
  assert.deepEqual(next.log.applied, [[A, 1]]);
  next.$('lNext').handlers.click();
  assert.deepEqual(next.log.applied, [[A, 1], [C, 2]]);
  next.$('lBack').handlers.click(); // 2 -> 1 is a jump back, so A applies again
  assert.deepEqual(next.log.applied, [[A, 1], [C, 2], [A, 3]]);
});

test('done is set once by check, and only while active', () => {
  let calls = 0;
  const { lesson, $, setActive } = mount([step({ done: () => { calls++; return true; } }), step()]);
  lesson.open(0);
  setActive(false);
  lesson.check(new Set());
  assert.equal(lesson.done, false);
  assert.equal(calls, 0);
  setActive(true);
  lesson.check(new Set());
  assert.equal(lesson.done, true);
  assert.equal($('lAfterBox').hidden, false);
  assert.equal($('lAfter').textContent, 'a');
  assert.equal($('lNext').disabled, false);
  assert.ok($('lNext').classList.set.has('ready'));
  lesson.check(new Set());
  assert.equal(calls, 1);
});

test('restart restores the snapshot and clears done', () => {
  const { lesson, $, log } = mount([step(), step()]);
  lesson.open(0);
  const snap = lesson.snap;
  lesson.check(new Set());
  assert.equal(lesson.done, true);
  $('lRestart').handlers.click();
  assert.deepEqual(log.restored, [snap]);
  assert.equal(lesson.snap, snap);
  assert.equal(lesson.done, false);
  assert.equal($('lAfterBox').hidden, true);
  assert.equal(log.begun.length, 2);
});

test('the foot shows the hint while hinting, else the progress line', () => {
  let hint = false;
  const { lesson, $ } = mount([step({ hint: 'H', progress: () => 'P', done: () => false })], { hinting: () => hint });
  lesson.open(0);
  assert.equal(footText($), 'P');
  hint = true;
  lesson.render();
  assert.equal(footText($), 'H');
  assert.equal($('lTitle').textContent, 'Step 1 of 1 · t');
  const [kind] = $('lTitle').children;
  assert.deepEqual([kind.tagName, kind.className, kind.textContent], ['span', 'tcard-kind', 'Step 1 of 1 ·']);
  lesson.render();
  assert.equal($('lTitle').children[0], kind, 'a lab that renders every frame leaves the title alone');
});

// The foot builds its button and link with document.createElement, which node lacks.
function withFakeDocument(fn) {
  const saved = globalThis.document;
  globalThis.document = { createElement: (tag) => ({ tagName: tag }) };
  try { fn(); } finally { globalThis.document = saved; }
}

test('a done step with both tab and see shows the button and the link', () => withFakeDocument(() => {
  const opened = [];
  const { lesson, $ } = mount([step({ tab: 'scenes', see: { href: '?tab=site', text: 'Open the site' } })], { openTab: (t) => opened.push(t) });
  lesson.open(0);
  assert.deepEqual($('lFoot').children, []);
  lesson.check(new Set());
  const [button, dot, a] = $('lFoot').children;
  assert.equal($('lFoot').children.length, 3);
  assert.deepEqual([button.tagName, button.textContent], ['button', 'Open the Scenes tab']);
  button.onclick();
  assert.deepEqual(opened, ['scenes']);
  assert.equal(dot, ' · ');
  assert.deepEqual([a.tagName, a.href, a.textContent], ['a', '?tab=site', 'Open the site']);
}));

test('a render with the foot unchanged keeps the same button, and the line goes through text() into one element of its own', () => withFakeDocument(() => {
  const { lesson, $ } = mount([step({ tab: 'simulator' })]);
  lesson.open(0);
  lesson.check(new Set());
  const [button] = $('lFoot').children;
  lesson.render(); lesson.render();
  assert.equal($('lFoot').children[0], button);
  let n = 1, done = false;
  const p = mount([step({ progress: () => `P${n}`, done: () => done, tab: 'simulator' })]), foot = p.$('lFoot');
  p.lesson.open(0);
  const [line] = foot.children;
  assert.equal(line.text, 'P1', 'written by text(), so the line can hold references');
  n = 2; p.lesson.render();
  assert.equal(foot.children[0], line); assert.equal(line.text, 'P2'); // a live line keeps its element
  // text() remembers the elements it writes, so the foot itself, which later holds the button, is never one of them.
  assert.equal(foot.text, undefined);
  done = true; p.lesson.check(new Set());
  assert.deepEqual(foot.children.map((c) => c.tagName), ['button']);
}));

test('a done step with only tab, or only see, shows that one alone', () => withFakeDocument(() => {
  for (const [extra, tag] of [[{ tab: 'scenes' }, 'button'], [{ see: { href: '/x/', text: 'X' } }, 'a']]) {
    const { lesson, $ } = mount([step(extra)]);
    lesson.open(0);
    lesson.check(new Set());
    assert.deepEqual($('lFoot').children.map((c) => c.tagName), [tag]);
  }
}));

test('namedRows finds a name only where the name stands alone', () => {
  const names = { span: 'Span', cn: 'C/N', cn0: 'C/N0', level: 'Beacon level', state: 'Locked' };
  assert.deepEqual(namedRows('Set Span, then read C/N0 and Beacon level.', names), ['span', 'cn0', 'level']);
  assert.deepEqual(namedRows('Spanning the C/N0 row', names), ['cn0']); // Spanning is not Span, and C/N is not C/N0
  assert.deepEqual(namedRows('the receiver is locked', names), ['state']); // any case by default
  assert.deepEqual(namedRows('the receiver is locked', names, ''), []); // '' matches only as the screen writes the name
});

test('the engine renders step text through text()', () => {
  const got = [];
  const { lesson } = mount([step({ what: 'Read Beacon level.', do: 'Set Span.', after: 'C/N0 rose.', done: () => true })],
    { text: (el, s) => got.push([el.id, s]) });
  lesson.open(0);
  assert.deepEqual(got.filter(([id, s]) => s), [['lWhat', 'Read Beacon level.'], ['lDo', 'Set Span.']]); // What you'll see is empty until the pass
  got.length = 0; lesson.check(new Set());
  assert.deepEqual(got.find(([id]) => id === 'lAfter'), ['lAfter', 'C/N0 rose.']);
});

test('an element with no height, such as a list still to be filled, is a target only when its row has nothing taller', () => {
  const el = (offsetHeight) => ({ offsetHeight, getClientRects: () => [1], contains: () => false }), list = el(0), title = el(18), line = el(0), old = globalThis.document;
  globalThis.document = { querySelectorAll: (s) => (s.includes('stages') ? [list, title] : [line]) };
  try {
    assert.deepEqual(rowEls(['stages']), [title]);
    assert.deepEqual(rowEls(['nextCycle']), [line], 'a line that fills once a run starts keeps its words shaded');
    assert.deepEqual(rowEls(['stages', 'nextCycle']), [title, line], 'each row on its own');
  } finally { globalThis.document = old; }
});
