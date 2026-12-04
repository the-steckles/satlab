// Peaker's Learn steps. Each step names the page rows it reveals (data-row in index.html), and the rows add up step by step.
import { LEARN_DISH_M, LEARN_SATS } from './scenario.js';

export const NEVER_IN_LEARN = ['experiments', 'pointingIntro', 'satellite', 'station', 'beaconSource', 'modelWarn', 'sources', 'waterfall', 'hold', 'recenter', 'review', 'range', 'doppler', 'patternNote'];

export const fullSetup = (setup) => ({
  centerMHz: LEARN_SATS[setup.sat].beacon.freqMHz, rate: 1, jog: { mode: 'hold', step: 0.1 }, program: false, fixedRef: false, dishM: LEARN_DISH_M,
  ...setup,
});

// The level part of a step's view. No readings (no sweep since the step opened) means no levels, so no level check passes on stale data.
export const readingsView = (r, fixedDb) => ({
  cnDb: r?.cnDb, levelDbm: r?.levelDbm, expectedDbm: r?.expectedDbm, lobe: r?.lobe,
  fixedLossDb: r && fixedDb !== null ? r.levelDbm - fixedDb : 0,
});

export function shownRows(steps, i) {
  return new Set(steps.slice(0, i + 1).flatMap((s) => s.show));
}

export const STEPS = [
  {
    id: 'beacon',
    title: 'A beacon you cannot see',
    what: 'A beacon is a steady signal that a satellite sends on a fixed frequency, so a ground station can find the satellite and point a dish at the satellite. Galaxy 16, the satellite in this lab, sends a beacon at 11701 MHz. The spectrum analyzer in the middle of the page is the one from lab 1. The analyzer is set to Center 11690 MHz, so the beacon is off the screen. The dish is not pointed at Galaxy 16 yet.',
    do: 'In the bar under the spectrum analyzer, set Center (MHz) to 11701. Leave Span at 1 MHz, RBW at Auto and Average at 4. Span, RBW and Average are the same controls you used in lab 1.',
    after: 'The analyzer is now centered on the beacon frequency, but the trace shows only the noise floor. The beacon is there, but the dish points a few degrees away from Galaxy 16, so the beacon arrives too weak to rise above the noise floor. The next steps show where Galaxy 16 is in the sky and how to point the dish at Galaxy 16.',
    setup: { sat: 'g16', point: 'mispoint', centerMHz: 11690 },
    done: (v) => Math.abs(v.centerHz - 11701e6) <= 1e3,
    show: ['spectrum', 'center', 'span', 'rbw', 'avg'],
    introduces: ['beacon'],
    uses: ['noise-floor', 'center-frequency', 'span', 'rbw', 'trace-average'],
  },
];
