// Shared by the Learn and experiment tests. It sits outside test/, because node --test runs every .js file in test/.
import { MODCODS } from './src/model.js';

// A reading at one decimal, signed as the screen signs it.
export const t1 = (x) => x.toFixed(1).replace('-', '−');

// Names that carry digits but are not readings, longest first so a short name cannot eat the middle of a longer one.
const NAMES = ['C/(N+I)', 'N+I', 'Es/N0', 'C/IM', 'C/N', 'C/I', 'SatLab-1', 'DVB-S2', ...Object.keys(MODCODS)].sort((a, b) => b.length - a.length);

// The text with those names and the step and experiment references removed, so any digit left is an unpinned number.
export function stripNames(t) {
  t = t.replace(/\b(step|steps|Part|experiment) \d+|\blab 1\b/g, '');
  for (const n of NAMES) t = t.split(n).join('');
  return t;
}
