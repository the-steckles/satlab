import { splitTerms } from './suite.js';
import { rowEls } from './learn.js';

// A name counts only where it stands alone, so "C/N" is not in "C/N0". Same rule as namedRows in learn.js.
const alone = (name, flags) => new RegExp(`(?<![\\w-])(?:${name})(?![\\w/-])`, flags);

// Splits learner text into plain strings, {row, text} references and {term, text} glossary links.
// Overlaps resolve to the earliest, then longest, match.
export function splitText(text, { names, flags = 'i', allow = null, shown = () => true }) {
  const hits = [];
  for (const row of Object.keys(names)) {
    if ((allow && !allow.has(row)) || !shown(row)) continue;
    const re = alone(names[row], `${flags.replace('g', '')}g`);
    for (const m of text.matchAll(re)) if (m[0]) hits.push({ row, index: m.index, text: m[0] });
  }
  hits.sort((a, b) => a.index - b.index || b.text.length - a.text.length);
  const refs = [], plain = [];
  let at = 0;
  for (const h of hits) {
    if (h.index < at) continue;
    plain.push(text.slice(at, h.index));
    refs.push(h);
    at = h.index + h.text.length;
  }
  plain.push(text.slice(at));
  // Terms are found over the plain segments only, so a first use inside a reference does not count.
  const out = [];
  let r = 0;
  for (const part of splitTerms(plain.join('\u0000'))) {
    if (typeof part !== 'string') { out.push(part); continue; }
    part.split('\u0000').forEach((s, i) => {
      if (i) { const { row, text: t } = refs[r++]; out.push({ row, text: t }); }
      if (s) out.push(s);
    });
  }
  return out;
}

// Where a target sits relative to the area it should be seen in. Vertical wins: a target points down or up while less than half of
// the target shows, or, when the target is taller than its area, while the target fills less than half of the area.
// A table column with more than a quarter of its width past the edge points right too: its values cannot be read.
export const refDir = (t, a) =>
  Math.min(t.bottom, a.bottom) - Math.max(t.top, a.top) < Math.min(t.bottom - t.top, a.bottom - a.top) / 2 ? (t.bottom - a.bottom > a.top - t.top ? 'down' : 'up') : t.left > a.left && t.right - a.right > (t.right - t.left) / 4 ? 'right' : t.right <= a.left + 4 ? 'left' : '';

export const refKey = (text, rows) => `${text}\u0000${[...rows].sort().join('|')}`;

// True when el needs rebuilding: its text or the rows it may reference changed since the last write. Stores the new key.
export function textKey(el, text, rows) {
  const key = refKey(text, rows);
  if (el.refKey === key) return false;
  el.refKey = key;
  return true;
}

const scrolls = (el) => {
  const s = getComputedStyle(el), on = (v) => v === 'auto' || v === 'scroll';
  return (on(s.overflowY) && el.scrollHeight > el.clientHeight) || (on(s.overflowX) && el.scrollWidth > el.clientWidth);
};

// The window's visible box: the phone dock (the suite's, or a lab's own marked .refDock) covers the bottom when it shows.
function windowBox() {
  const dock = [...document.querySelectorAll('.suiteJump, .refDock')].find((d) => getComputedStyle(d).display !== 'none');
  const bottom = dock ? dock.getBoundingClientRect().top : innerHeight;
  return { top: 0, left: 0, right: innerWidth, bottom };
}

// Where t sits: in its nearest scroll area first, then in the window (a table that scrolls sideways may itself be below).
function place(t) {
  const win = windowBox();
  // Nothing can scroll a fixed target, such as Peaker's arrow pad over the phone dock, so no arrow or glow points at one.
  for (let el = t; el && el !== document.body; el = el.parentElement) if (getComputedStyle(el).position === 'fixed') return { dir: '', a: win };
  let r = t.getBoundingClientRect();
  for (let el = t.parentElement; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (!scrolls(el)) continue;
    const a = el.getBoundingClientRect(), dir = refDir(r, a);
    if (dir) return { dir, a };
    // What the area hides is the area's to scroll, so the window is asked only about the part the area shows.
    r = { top: Math.max(r.top, a.top), bottom: Math.min(r.bottom, a.bottom), left: Math.max(r.left, a.left), right: Math.min(r.right, a.right) };
    break;
  }
  return { dir: refDir(r, win), a: win };
}

// One row key can cover several elements, so a reference takes the one that carries its own words: the full text first,
// then without a trailing noun the text adds ("Step list" names the Step control), else the first element. An exact label wins,
// then the words standing alone, then run-together text ("Hold to moveStep").
const NOUN = /\s+(list|box|button|readout|row|label|column|slider|key|softkey|menu|plot|line|card)$/;
export function pickTarget(els, text = '') {
  const norm = (s) => s.replace(/\s+/g, ' ').trim().toLowerCase();
  // A label's caption, without the options of a list inside it.
  const caption = (el) => [...el.querySelectorAll?.('select') ?? []].reduce((s, list) => s.replace(list.textContent, ' '), el.textContent);
  const full = norm(text), own = els.map((el) => norm(caption(el)));
  for (const word of new Set([full, full.replace(NOUN, '')])) {
    if (!word) continue;
    const re = alone(word.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'), '');
    for (const fits of [(t) => t === word, (t) => t.search(re) === 0, (t) => re.test(t), (t) => t.startsWith(word), (t) => t.includes(word)]) {
      const i = own.findIndex(fits);
      if (i >= 0) return els[i];
    }
  }
  return els[0];
}

// The on-screen references: buttons that preview, point at and outline the row they name.
// Targets over a canvas that has its own pointer handlers let the pointer through, so a pointer that reaches the outlined one
// is passed on to it: that is how visiting a target clears its outline. The margin catches the analyzer's 4 px center line.
export function passPointer(canvas, marks) {
  for (const type of ['pointermove', 'pointerdown']) canvas.addEventListener(type, (e) => {
    const el = marks.querySelector('.refMarked'), r = el?.getBoundingClientRect(), { clientX: x, clientY: y } = e;
    if (r && x >= r.left - 4 && x <= r.right + 4 && y >= r.top && y <= r.bottom) el.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, clientX: x, clientY: y }));
  });
}

export function mountRefs({ resolve = (row, text) => pickTarget(rowEls([row]), text) } = {}) {
  const glow = document.createElement('div');
  glow.className = 'refGlow';
  glow.hidden = true;
  glow.setAttribute('aria-hidden', 'true');
  document.body.append(glow);
  let hovered = null, previewEl = null, marked = null, markedBy = null, clickAt = null, queued = false;
  // A label can move in or out of view without a scroll: the card grew, or a canvas redrew. The browser reports each target whose
  // visible share crosses a 1% step, because a target taller than its area needs less than half of itself in view, and the page's own change of height
  // covers the rest.
  const moves = typeof IntersectionObserver === 'function' ? new IntersectionObserver(() => schedule(), { threshold: Array.from({ length: 101 }, (_, i) => i / 100) }) : null;
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => schedule()).observe(document.body);
  let watched = new Set();
  function watch(targets) { // each target once: observing again would call back again
    for (const t of watched) if (!targets.has(t)) moves?.unobserve(t);
    for (const t of targets) if (!watched.has(t)) moves?.observe(t);
    watched = targets;
  }
  const smooth = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shown = (el) => !!el?.getClientRects().length;
  const marks = (b) => !!markedBy && b.dataset.ref === markedBy.row && b.textContent === markedBy.text;
  // Labels can sit beside live values that also match, so a target chosen on hover or click stays the target until it goes.
  const target = (b) => (b === hovered && shown(previewEl) ? previewEl : marks(b) && shown(marked) ? marked : resolve(b.dataset.ref, b.textContent));

  function showGlow() {
    const p = shown(previewEl) && place(previewEl);
    glow.hidden = !p || (p.dir !== 'down' && p.dir !== 'up');
    if (glow.hidden) return;
    const win = windowBox(), left = Math.max(p.a.left, 0), right = Math.min(p.a.right, innerWidth);
    glow.dataset.dir = p.dir;
    Object.assign(glow.style, { left: `${left}px`, width: `${Math.max(right - left, 0)}px`,
      top: `${p.dir === 'down' ? Math.min(p.a.bottom, win.bottom) - 30 : Math.max(p.a.top, 0)}px` });
  }
  function unhover() {
    previewEl?.classList.remove('refPreview');
    hovered = previewEl = null;
    glow.hidden = true;
  }
  function unmark() {
    marked?.classList.remove('refMarked');
    marked = markedBy = null;
  }
  function update() {
    queued = false;
    if (hovered && !(hovered.isConnected && previewEl.isConnected)) unhover();
    const refs = [...document.querySelectorAll('button.ref')];
    if (marked && !(marked.isConnected && refs.some(marks))) unmark();
    const targets = new Set();
    for (const b of refs) {
      const t = target(b);
      if (t) targets.add(t);
      b.dataset.dir = t ? place(t).dir : '';
    }
    watch(targets);
    if (hovered) showGlow();
  }
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };

  addEventListener('scroll', schedule, { passive: true, capture: true });
  addEventListener('resize', schedule);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') unmark(); });
  // Using the target clears its outline. A pointer still where it clicked is a scroll moving the target under it, not a visit.
  // A click event's position is whole pixels, and a pointer's may have a fraction, as under display scaling.
  document.addEventListener('pointerover', (e) => {
    if (marked?.contains(e.target) && !(clickAt && Math.abs(e.clientX - clickAt.x) < 1 && Math.abs(e.clientY - clickAt.y) < 1)) unmark();
  });
  for (const type of ['input', 'focusin', 'click']) document.addEventListener(type, (e) => { if (marked?.contains(e.target)) unmark(); }, true);

  function make({ row, text }) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ref';
    b.dataset.ref = row; // not data-row, which marks targets
    b.textContent = text;
    b.setAttribute('aria-label', `Show ${text}`);
    const enter = () => {
      unhover();
      const t = target(b);
      if (!t) return;
      hovered = b;
      previewEl = t;
      t.classList.add('refPreview');
      showGlow();
    };
    const leave = () => { if (hovered === b) unhover(); };
    b.addEventListener('pointerenter', enter);
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) enter(); }); // a tap focuses too, and no leave would follow
    b.addEventListener('pointerleave', leave);
    b.addEventListener('blur', leave);
    b.addEventListener('click', (e) => { // a button: Enter and Space click too
      const t = target(b);
      unmark();
      if (!t) return;
      const fold = t.parentElement?.closest('details');
      if (fold) fold.open = true;
      t.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: smooth() ? 'smooth' : 'auto' });
      void t.offsetWidth; // restart the pulse
      t.classList.add('refMarked');
      marked = t;
      markedBy = { row, text };
      clickAt = e.detail ? { x: e.clientX, y: e.clientY } : null;
      schedule();
    });
    return b;
  }

  return { make, clear() { unhover(); unmark(); }, schedule, visible: (row) => shown(resolve(row)) };
}
