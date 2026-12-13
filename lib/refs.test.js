import test from 'node:test';
import assert from 'node:assert/strict';
import { splitText, refDir, refKey, textKey, pickTarget, mountRefs, passPointer } from './refs.js';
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
test('refDir: below, above, right of, inside', () => {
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
test('pickTarget: a named card is found by its heading', () => {
  const cards = els('5G macro cell 1RemoveCenter', '5G macro cell 2RemoveCenter');
  assert.equal(pickTarget(cards, '5G macro cell 2 card'), cards[1]);
});
test('pickTarget: no match falls back to the first element, and no elements to none', () => {
  const one = els('a', 'b');
  assert.equal(pickTarget(one, 'arrow pad'), one[0]);
  assert.equal(pickTarget(one, undefined), one[0]);
  assert.equal(pickTarget([], 'x'), undefined);
});
test('pickTarget: names stand alone, as in the text, and an exact label wins', () => {
  const ratio = els('C/N0 70', 'C/N 12');
  assert.equal(pickTarget(ratio, 'C/N'), ratio[1]);
  const span = els('Span label', 'Span');
  assert.equal(pickTarget(span, 'Span'), span[1]);
  const runTogether = els('▲▼', 'Hold to moveStep');
  assert.equal(pickTarget(runTogether, 'Step'), runTogether[1], 'run-together text still matches');
});
test('pickTarget: the options of a list are not the list’s label', () => {
  const menu = { textContent: '0.01°0.05°' }, label = { textContent: 'Step0.01°0.05°', querySelectorAll: () => [menu] };
  const jog = [{ textContent: 'Hold to move Step' }, label];
  assert.equal(pickTarget(jog, 'Step list'), label);
});

// Just enough page for mountRefs: elements with classes and listeners, and frames run by hand.
function refsPage(run) {
  const frames = [], all = [], saved = {};
  const el = (textContent = '') => {
    const classes = new Set(), on = {};
    const e = { textContent, dataset: {}, style: {}, isConnected: true, parentElement: null, offsetWidth: 1, top: 10, on, scrollIntoView() {}, setAttribute() {}, append() {},
      classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
      matches: (s) => s === ':focus-visible' && !!e.focusVisible, closest: () => null,
      addEventListener(type, fn) { on[type] = fn; }, contains: (o) => o === e, getClientRects: () => (e.isConnected ? [1] : []),
      getBoundingClientRect: () => ({ top: e.top, bottom: e.top + (e.h ?? 20), left: 0, right: 50 }) };
    all.push(e);
    return e;
  };
  const globals = { innerHeight: 500, innerWidth: 500, addEventListener() {}, requestAnimationFrame: (fn) => frames.push(fn), matchMedia: () => ({ matches: false }), getComputedStyle: (e) => e.css ?? {},
    PointerEvent: class { constructor(type, o) { Object.assign(this, { type }, o); } },
    document: { body: el(), on: {}, createElement: () => el(), addEventListener(type, fn) { this.on[type] = fn; }, querySelector: () => null, querySelectorAll: (s) => (s === 'button.ref' ? all.filter((e) => e.className === 'ref' && e.isConnected) : []) } };
  for (const k of Object.keys(globals)) { saved[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: globals[k], configurable: true, writable: true }); }
  try { run({ el, frame: () => frames.splice(0).forEach((fn) => fn()), glow: () => all.find((e) => e.className === 'refGlow') }); } finally {
    for (const k of Object.keys(globals)) if (saved[k]) Object.defineProperty(globalThis, k, saved[k]); else delete globalThis[k];
  }
}
test('a live value that starts or stops matching does not move the preview, the glow or the outline', () => refsPage(({ el, frame, glow }) => {
  const label = el('Receiver'), value = el('locked');
  value.top = 900; // below the window
  const refs = mountRefs({ resolve: (row, text) => pickTarget([label, value], text) });
  const b = refs.make({ row: 'rxState', text: 'locked' });
  b.on.pointerenter();
  assert.ok(value.classList.contains('refPreview'));
  value.textContent = 'no lock'; // now the first element is the fallback
  assert.equal(pickTarget([label, value], 'locked'), label);
  refs.schedule(); frame();
  assert.ok(value.classList.contains('refPreview') && !glow().hidden && b.dataset.dir === 'down');
  b.on.click({ detail: 0 });
  assert.ok(value.classList.contains('refMarked'), 'the click outlines what the hover previewed');
  b.on.pointerleave();
  value.textContent = 'searching';
  refs.schedule(); frame();
  assert.ok(value.classList.contains('refMarked') && !label.classList.contains('refMarked'));
}));
test('the outline goes when its reference or its element goes, and not while another copy of the reference stays', () => refsPage(({ el, frame }) => {
  const t = el('Azimuth');
  const refs = mountRefs({ resolve: () => t });
  const open = () => { const b = refs.make({ row: 'azel', text: 'Azimuth' }); b.on.click({ detail: 0 }); frame(); assert.ok(t.classList.contains('refMarked')); return b; };
  const a = open(), copy = refs.make({ row: 'azel', text: 'Azimuth' });
  a.isConnected = false; refs.schedule(); frame();
  assert.ok(t.classList.contains('refMarked'), 'live text rewrote the button');
  copy.isConnected = false; refs.make({ row: 'azel', text: 'Elevation' }); refs.schedule(); frame();
  assert.ok(!t.classList.contains('refMarked'), 'only another word of the row is left');
  open(); t.isConnected = false; refs.schedule(); frame();
  assert.ok(!t.classList.contains('refMarked'), 'the element is gone');
}));
test('a target that comes into view without a scroll loses its arrow, and nothing is watched twice', () => {
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'IntersectionObserver'), log = [];
  let moved, at;
  globalThis.IntersectionObserver = class { constructor(fn, o) { moved = fn; at = o.threshold; } observe(e) { log.push(['on', e]); } unobserve(e) { log.push(['off', e]); } };
  try {
    refsPage(({ el, frame }) => {
      const label = el('Res BW label');
      label.top = 900; // below the window
      const refs = mountRefs({ resolve: () => label }), b = refs.make({ row: 'spot:rbw', text: 'Res BW label' });
      refs.schedule(); frame();
      assert.equal(b.dataset.dir, 'down');
      assert.deepEqual(log, [['on', label]]);
      // The half a short target needs, the quarter a column may lose, and close steps between for a target taller than its area.
      for (const x of [0, 0.5, 0.75, 1]) assert.ok(at.includes(x), `${x}`);
      assert.ok(at.every((x, i) => !i || x - at[i - 1] < 0.011));
      label.top = 100; // the canvas redrew higher up: no scroll and no resize event
      moved(); frame();
      assert.equal(b.dataset.dir, '');
      assert.equal(log.length, 1, 'the same target is not observed again, which would call back forever');
      b.isConnected = false; refs.schedule(); frame();
      assert.deepEqual(log.at(-1), ['off', label]);
    });
  } finally { if (saved) Object.defineProperty(globalThis, 'IntersectionObserver', saved); else delete globalThis.IntersectionObserver; }
});
test('refDir: a table column that is partly cut off points right, and one that all but shows does not', () => {
  const area = { top: 0, bottom: 100, left: 0, right: 200 }, th = (left) => ({ top: 10, bottom: 30, left, right: left + 60 });
  assert.equal(refDir(th(160), area), 'right');
  assert.equal(refDir(th(150), area), '');
  assert.equal(refDir({ top: 10, bottom: 30, left: 0, right: 300 }, area), '', 'a row wider than its area starts in view');
});
test('refDir: less than half of a target in view points at the rest, and a target taller than its area is in view once the target fills half of the area', () => {
  const area = { top: 400, bottom: 900, left: 0, right: 370 }, box = (top, h) => ({ top, bottom: top + h, left: 10, right: 360 });
  assert.equal(refDir(box(860, 300), area), 'down', 'only the heading shows');
  assert.equal(refDir(box(751, 300), area), 'down', '149 of 300 px');
  assert.equal(refDir(box(750, 300), area), '', 'half');
  assert.equal(refDir(box(249, 300), area), 'up', '149 of 300 px');
  assert.equal(refDir(box(250, 300), area), '');
  assert.equal(refDir(box(651, 2000), area), 'down', 'under half of the area');
  assert.equal(refDir(box(650, 2000), area), '');
  assert.equal(refDir(box(-1350, 2000), area), '', 'fills half of the area from above');
  assert.equal(refDir(box(-1351, 2000), area), 'up');
  assert.equal(refDir(box(-400, 2000), area), '', 'past both edges');
  // Where a click leaves a target: an edge on the area's edge, whole or filling the area.
  for (const h of [1, 17, 300, 499, 500, 501, 2000]) for (const top of [400, 900 - h]) assert.equal(refDir(box(top, h), area), '', `${h} px at ${top}`);
});
// A scroll area in the window, as the area under the card is, with the target inside.
test('a target that fills its scroll area has no arrow or glow, though most of the target is hidden there', () => refsPage(({ el, frame, glow }) => {
  globalThis.innerHeight = 768;
  const area = el(), t = el('Site comparison');
  Object.assign(area, { top: 489, h: 269, css: { overflowY: 'auto' }, scrollHeight: 900, clientHeight: 269 });
  Object.assign(t, { top: 489, h: 560, parentElement: area });
  const refs = mountRefs({ resolve: () => t }), b = refs.make({ row: 'siteBox', text: 'Site comparison' });
  const at = (top) => { t.top = top; refs.schedule(); frame(); b.on.pointerenter(); const on = !glow().hidden; b.on.pointerleave(); return [b.dataset.dir, on]; };
  assert.deepEqual(at(489), ['', false], 'from its top');
  assert.deepEqual(at(198), ['', false], 'scrolled to its end');
  assert.deepEqual(at(700), ['down', true], 'only the heading shows in the area');
  assert.deepEqual(at(-40), ['up', true], 'only the last rows show in the area');
  area.top = 700; // the area itself is mostly below the window
  assert.deepEqual(at(700), ['down', true]);
  area.top = -200;
  assert.deepEqual(at(-200), ['up', true]);
}));
test('a target fixed to the window, like Peaker’s arrow pad over the phone dock, has no arrow or glow', () => refsPage(({ el, frame, glow }) => {
  const pad = el(), key = el('▶');
  pad.css = { position: 'fixed' };
  Object.assign(key, { top: 706, h: 132, parentElement: pad }); // below the window, which ends at 500
  const refs = mountRefs({ resolve: () => key }), b = refs.make({ row: 'jog', text: '▶' });
  const arrow = () => { refs.schedule(); frame(); b.on.pointerenter(); const on = !glow().hidden; b.on.pointerleave(); return [b.dataset.dir, on]; };
  assert.deepEqual(arrow(), ['', false]);
  pad.css = {};
  assert.deepEqual(arrow(), ['down', true], 'the same place in the page’s flow');
}));
test('a pointer on a canvas clears the outline of the target under it, and of no other', () => refsPage(({ el }) => {
  const canvas = el(), t = el('Beacon'); // t lets the pointer through: 0 to 50 across, 10 to 30 down
  t.dispatchEvent = (e) => { assert.ok(e.bubbles); document.on[e.type]({ ...e, target: t }); };
  const refs = mountRefs({ resolve: () => t }), b = refs.make({ row: 'label:Beacon', text: 'Beacon' });
  passPointer(canvas, { querySelector: (s) => (s === '.refMarked' && t.classList.contains('refMarked') ? t : null) });
  const marked = () => t.classList.contains('refMarked');
  for (const type of ['pointermove', 'pointerdown']) {
    b.on.click({ detail: 0 });
    canvas.on[type]({ clientX: 80, clientY: 20 }); assert.ok(marked(), `${type} beside the label`);
    canvas.on[type]({ clientX: 25, clientY: 20 }); assert.ok(!marked(), `${type} on the label`);
    canvas.on[type]({ clientX: 25, clientY: 20 }); // nothing outlined, nothing to do
  }
}));
test('a tap leaves no preview or glow behind, and keyboard focus shows both', () => refsPage(({ el, glow }) => {
  const t = el('Peak gain');
  t.top = 900; // below the window
  const refs = mountRefs({ resolve: () => t }), b = refs.make({ row: 'gain', text: 'Peak gain' });
  b.on.pointerenter(); b.on.pointerleave(); b.on.focus(); b.on.click({ detail: 1 }); // a tap, in the order a phone sends it
  assert.deepEqual([t.classList.contains('refPreview'), glow().hidden, t.classList.contains('refMarked')], [false, true, true]);
  b.on.blur(); b.focusVisible = true; b.on.focus();
  assert.deepEqual([t.classList.contains('refPreview'), glow().hidden], [true, false]);
}));
test('a click opens the collapsed section that holds the target before scrolling to the target', () => refsPage(({ el }) => {
  const t = el('Spiral search'), box = { open: false }, order = [];
  t.parentElement = { closest: (s) => (s === 'details' ? box : null) };
  t.scrollIntoView = () => order.push(box.open);
  mountRefs({ resolve: () => t }).make({ row: 'stages', text: 'How it works' }).on.click({ detail: 0 });
  assert.deepEqual(order, [true]);
}));

test('a click that scrolls the target under a still pointer keeps the outline, also where display scaling gives the pointer fractions', () => refsPage(({ el }) => {
  const t = el('Modem'), b = mountRefs({ resolve: () => t }).make({ row: 'modemBox', text: 'Modem box' });
  const over = (clientX, clientY) => { document.on.pointerover({ target: t, clientX, clientY }); return t.classList.contains('refMarked'); };
  b.on.click({ detail: 1, clientX: 294, clientY: 347 }); // a click event’s position is whole pixels
  assert.ok(over(294.4, 347.6), 'the same pointer, with its fractions');
  assert.ok(!over(296, 347.6), 'a pointer that moved is a visit');
}));
