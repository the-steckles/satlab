// Shared by the Learn and ticket tests. It sits outside test/, because node --test runs every .js file in test/.
import { MODCODS } from '../lib/modcods.js';
import { REPORT_FIELDS } from './src/model.js';

// Learn step 6's report values for the sweep and the step 6 tests: each start time against each frequency, and each other field emptied at the passing values.
const PASSING = { start: '2026-03-14 09:20', frequency: '12100' };
export const REPORTS = [
  ...['', 'this morning', '2026-03-14 09:20', '2026-03-14 09:20 UTC', '2026-02-30 09:20'].flatMap((start) => ['', '12.1', '1500', '12100', '12100.04', '12101', 'banana', '1'.repeat(700)].map((frequency) => ({ start, frequency }))),
  ...REPORT_FIELDS.filter(([id]) => !(id in PASSING)).map(([id]) => ({ ...PASSING, [id]: '' })),
];

// A reading at one decimal, signed as the screen signs it.
export const t1 = (x) => x.toFixed(1).replace('-', '−');

// Names that carry digits but are not readings, longest first so a short name cannot eat the middle of a longer one.
const NAMES = ['Es/N0', 'DVB-S2', 'L-band', 'Ku-band', 'C-band', '−3 dB width', 'Interference start time (UTC)', 'Carrier downlink RF (MHz)', 'SatLab-1','transponder 7',
  ...Object.keys(MODCODS)].sort((a, b) => b.length - a.length);

// The text with those names and the step, part and ticket references removed, so any digit left is an unpinned number.
export function stripNames(t) {
  t = t.replace(/\b([Ss]tep|Part|Ticket) \d+|\bcheck [1-5]\b|\blab 1\b/g, '');
  for (const n of NAMES) t = t.split(n).join('');
  return t;
}
