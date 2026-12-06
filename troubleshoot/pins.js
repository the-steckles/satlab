// Shared by the Learn and ticket tests. It sits outside test/, because node --test runs every .js file in test/.
import { MODCODS } from '../lib/modcods.js';

// A reading at one decimal, signed as the screen signs it.
export const t1 = (x) => x.toFixed(1).replace('-', '−');

// Names that carry digits but are not readings, longest first so a short name cannot eat the middle of a longer one.
const NAMES = ['Es/N0', 'DVB-S2', 'L-band', 'Ku-band', 'C-band', '−3 dB width', 'Interference start time (UTC)', 'Downlink RF center (MHz)', 'SatLab-1', 'TP 7',
  ...Object.keys(MODCODS)].sort((a, b) => b.length - a.length);

// The text with those names and the step, part and ticket references removed, so any digit left is an unpinned number.
export function stripNames(t) {
  t = t.replace(/\b([Ss]tep|Part|Ticket) \d+|\blab 1\b/g, '');
  for (const n of NAMES) t = t.split(n).join('');
  return t;
}
