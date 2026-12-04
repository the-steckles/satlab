// Every concept the suite teaches, and the check that each one is introduced before it is used.
// Design: docs/superpowers/specs/2026-12-03-part3-audience-rework-design.md (Concept map).
import { TERMS } from './suite.js';

// A concept that is also a glossary term takes the term's name and definition, so the two always agree.
export const fromTerm = (term) => ({ name: term, term, def: TERMS[term] });

const floor = (name, def) => ({ name, def, floor: true });

export const CONCEPTS = {
  // The floor: what a learner knows on arrival at lab 1.
  frequency: floor('Frequency', 'How many times a second a signal repeats, in Hz, kHz, MHz or GHz.'),
  'power-db': floor('Power in dB and dBm', 'Power written in decibels: dB for a ratio, and dBm for a level compared with 1 milliwatt.'),
  signal: floor('Signal', 'Power sent on purpose to carry something, such as a tone or data.'),
  noise: floor('Noise', 'Random power that every circuit and every warm object makes, which hides weak signals.'),
  'satellite-relay': floor('Satellites relay signals', 'A satellite receives signals from one ground station and sends the signals back down to others.'),
};

// Walks the steps in order. Returns one string per fault, and an empty list when the path is clean.
export function checkPath(steps, concepts = CONCEPTS) {
  const out = [], firstAt = new Map();
  for (const { where, introduces, uses } of steps) {
    if (!Array.isArray(introduces) || !Array.isArray(uses)) { out.push(`${where}: needs introduces and uses lists`); continue; }
    const unknown = [...introduces, ...uses].filter((id) => !concepts[id]);
    for (const id of unknown) out.push(`${where}: unknown concept ${id}`);
    for (const id of introduces.filter((x) => concepts[x])) {
      if (concepts[id].floor) out.push(`${where}: introduces ${id}, which is known on arrival`);
      else if (firstAt.has(id)) out.push(`${where}: introduces ${id} again, first introduced at ${firstAt.get(id)}`);
      else firstAt.set(id, where);
    }
    for (const id of uses.filter((x) => concepts[x] && !concepts[x].floor && !firstAt.has(x))) out.push(`${where}: uses ${id} before any step introduces it`);
  }
  for (const [id, c] of Object.entries(concepts)) if (!c.floor && !firstAt.has(id)) out.push(`${id}: never introduced`);
  return out;
}
