// Shared by the Learn and experiment tests. It sits outside test/, because node --test runs every .js file in test/.
import { t1 } from '../interference/pins.js';
import { MODCODS, stepReceiver } from './src/model.js';

// A reading at one decimal, signed as the screen signs it.
export { t1 };

// The difference of two readings as the screen shows them, so a quoted margin is what a learner can subtract.
const shown = (x) => Number(t1(x).replace('−', '-'));
export const diff1 = (a, b) => Number((shown(a) - shown(b)).toFixed(1));

// Names that carry digits but are not readings, longest first so a short name cannot eat the middle of a longer one.
const NAMES = ['Es/(N+I)', 'C/(N+I)', 'Es/N0', 'C/N', 'DVB-S2', 'SatLab-1', 'SATLAB-1 / CH 1', 'H.264', 'ATSC 3.0', 'L-band',
  ...Object.keys(MODCODS), 'QPSK', '8PSK', '16APSK', '32APSK'].sort((a, b) => b.length - a.length);

// The text with those names and the step, part and experiment references removed, so any digit left is an unpinned number.
export function stripNames(t) {
  t = t.replace(/\b([Ss]tep|steps|Part|experiment) \d+|\blab 1\b/g, '');
  for (const n of NAMES) t = t.split(n).join('');
  return t;
}

// L after seconds of 80 ms frames: rx stepped by stepReceiver and t advanced, in a copy.
export function run(L, seconds, dt = 0.08) {
  let { rx, t = 0 } = L;
  for (let k = Math.round(seconds / dt); k > 0; k--) { rx = stepReceiver(rx, L.p, dt); t += dt; }
  return { ...L, rx, t };
}
