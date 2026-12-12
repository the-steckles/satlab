// The text card's labelled parts. write fills each paragraph, usually suite.text so references and terms render.
// While the labels stay the same, only the text is written, so live text keeps its paragraphs and its buttons.
export function writeParts(container, parts, write) {
  const list = parts.filter((x) => x.text), boxes = [...container.children];
  if (boxes.length === list.length && boxes.every((b, i) => b.children[0].textContent === list[i].label)) {
    boxes.forEach((b, i) => write(b.children[1], list[i].text));
    return;
  }
  container.replaceChildren(...list.map(({ label, text, see = false }) => {
    const box = document.createElement('div'), tag = document.createElement('div'), p = document.createElement('p');
    box.className = see ? 'tcard-part see' : 'tcard-part';
    tag.className = 'tcard-tag';
    tag.textContent = label;
    box.append(tag, p);
    write(p, text);
    return box;
  }));
}

// How far a card scrolls to show a part between its top and the pinned nav. A part taller than that shows from its top.
export const revealBy = (part, top, floor) => Math.min(part.top - top, Math.max(0, part.bottom - floor));

// The parts a batch of changes brought in: one unhidden, or one whose empty paragraph got text. A part that writeParts adds does not
// count: it comes and goes as the learner moves a control, and must not move a card the learner is reading.
export function newParts(records) {
  const found = [];
  for (const { type, target, oldValue, addedNodes, removedNodes } of records) {
    if (type === 'attributes') { if (oldValue !== null && !target.hidden && target.matches('.tcard-part')) found.push(target); continue; }
    if (target.matches('.tcard-part p')) { if (!removedNodes.length && addedNodes.length === target.childNodes.length) found.push(target.closest('.tcard-part')); }
  }
  return found;
}

// Keeps a card that scrolls inside itself on what matters: a new step starts at the top, and a part that appears during the
// step comes into view. Only the card scrolls, never the page. Returns a function to call when a step or experiment changes.
export function watchCards() {
  const cards = [...document.querySelectorAll('.tcard')];
  let opening = false;
  const toTop = () => {
    for (const card of cards) card.scrollTop = 0;
    // What the rest of this task writes is the new step's own text, not a reveal.
    opening = true;
    setTimeout(() => { opening = false; });
  };
  for (const card of cards) {
    // The scroll margin on the card's controls keeps keyboard focus clear of the pinned nav, which can wrap to a second row.
    const nav = card.querySelector('.tcard-nav');
    if (nav) new ResizeObserver(() => card.style.setProperty('--navH', `${nav.offsetHeight}px`)).observe(nav);
    new MutationObserver((records) => {
      if (opening) return;
      // Restart hides the part again.
      if (records.some((r) => r.oldValue === null && r.target.hidden && r.target.matches('.tcard-part'))) card.scrollTop = 0;
      const part = newParts(records).filter((p) => p.isConnected && p.getClientRects().length).at(-1);
      if (!part || card.scrollHeight <= card.clientHeight) return;
      // A nav on the title row sits above the parts, so there the parts show between it and the card's bottom.
      const box = card.getBoundingClientRect(), navBox = nav?.getBoundingClientRect(), above = !!nav && !!(nav.compareDocumentPosition(part) & Node.DOCUMENT_POSITION_FOLLOWING);
      const ceiling = above ? navBox.bottom : box.top, floor = navBox && !above ? navBox.top : box.bottom;
      // The foot line under the parts comes along: a done step's link or button is there.
      const { top: partTop, bottom } = part.getBoundingClientRect(), foot = [...card.querySelectorAll('.tcard-foot')].at(-1);
      const shown = { top: partTop, bottom: Math.max(bottom, foot?.getBoundingClientRect().bottom ?? 0) };
      const top = revealBy(shown, ceiling, floor);
      card.scrollBy({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }).observe(card, { subtree: true, childList: true, attributeFilter: ['hidden'], attributeOldValue: true });
  }
  return toTop;
}
