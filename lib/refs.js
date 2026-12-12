import { splitTerms } from './suite.js';

// Splits learner text into plain strings, {row, text} references and {term, text} glossary links.
// Same name boundary rule as namedRows in learn.js. Overlaps resolve to the earliest, then longest, match.
export function splitText(text, { names, flags = 'i', allow = null, shown = () => true }) {
  const hits = [];
  for (const row of Object.keys(names)) {
    if ((allow && !allow.has(row)) || !shown(row)) continue;
    const re = new RegExp(`(?<![\\w-])(?:${names[row]})(?![\\w/-])`, `${flags.replace('g', '')}g`);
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

// Where a target sits relative to the area it should be seen in. Vertical wins, 4 px tolerance.
export const refDir = (t, a) =>
  t.top >= a.bottom - 4 ? 'down' : t.bottom <= a.top + 4 ? 'up' : t.left >= a.right - 4 ? 'right' : t.right <= a.left + 4 ? 'left' : '';

export const refKey = (text, rows) => `${text}\u0000${[...rows].sort().join('|')}`;
