// The Learn tab's steps. Pure: no DOM, so the tests can arrive at every step.
import { stepOf } from './controls.js';
import { backoffCurve, bestModcod, budget, DEFAULTS, pointingToleranceDeg, rainMarginDb } from './model.js';
import { linkState } from './readouts.js';

// A lone carrier: no intermodulation term and no neighbour row until a step adds them.
export const LEARN_BASE = { ...DEFAULTS, otherCarriers: 0 };
export const fullSetup = (setup = {}) => ({ ...LEARN_BASE, ...setup });

// Within half a slider step of value, so a check waits for the one value the text names.
export const near = (p, key, value) => Math.abs(p[key] - value) < stepOf(key) / 2;

export function shownRows(steps, i) {
  const shown = new Set(steps.slice(0, i + 1).flatMap((s) => s.show));
  for (const r of steps[i].hide ?? []) shown.delete(r);
  return shown;
}

export const NEVER_IN_LEARN = ['reset', 'lessonBox', 'txPointDeg', 'upRainDb', 'rxElDeg', 'sfdDbWm2', 'satEirpDbw', 'rBest'];
// Names that are not on the page: stage:<LADDER_STAGES name> draws or rings a ladder point, ladder:noise draws the noise line.
export const VIRTUAL = /^(stage|ladder):/;

// What a step's texts and done() see. The slower readouts are computed only when a text reads them.
export function learnView(p, start = null) {
  const b = budget(p);
  return {
    p, b, state: linkState(b), start,
    get best() { return bestModcod(p); },
    get curve() { return backoffCurve(p); },
    get rain() { return rainMarginDb(p); },
    get point() { return pointingToleranceDeg(p); },
  };
}

export const part = (step, key, v) => (typeof step[key] === 'function' ? step[key](v) : step[key]);

export const STEPS = [
  {
    id: 'arrive',
    title: 'Will the carrier arrive?',
    what: 'At the C-band site in the Mixer Lab, each carrier’s margin came ready-made in a table. Before a station is built, how does an engineer know the carrier will arrive far enough above the receiver’s noise? A link budget adds every gain and loss from the transmitter to the receiver, in dB. The budget starts at the HPA, the amplifier that drives the transmit dish. This HPA gives 20 W, which is 13.0 dBW, decibels compared with one watt. The Level through the link box shows that level as the ringed HPA point.',
    do: 'In the Transmit site box, set Power at the HPA to 10 W, half the power, and watch the ringed HPA point in the Level through the link box.',
    after: 'The HPA point dropped by 3 dB. Half the power is always 3 dB less, so 10 W is 10.0 dBW. In dB, each gain or loss along the link is a number to add or subtract, which is why a link budget is written in dB. For reference, 0 dBW is 1 W, or 30 dBm.',
    setup: {},
    done: (v) => near(v.p, 'txPowerW', 10),
    show: ['txPowerW', 'ladderBox', 'stage:HPA', 'legend:carrier', 'legend:ringed'],
    introduces: ['link-budget', 'dbw'],
    uses: ['power-db', 'hpa', 'gain'],
  },
];
