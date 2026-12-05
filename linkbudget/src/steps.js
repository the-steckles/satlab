// The Learn tab's steps. Pure: no DOM, so the tests can arrive at every step.
import { stepOf } from './controls.js';
import { backoffCurve, bestModcod, budget, DEFAULTS, pointingToleranceDeg, rainMarginDb } from './model.js';
import { linkState } from './readouts.js';

// A lone carrier: no intermodulation term and no neighbour row until a step adds them.
export const LEARN_BASE = { ...DEFAULTS, otherCarriers: 0 };
export const fullSetup = (setup = {}) => ({ ...LEARN_BASE, ...setup });
// Step 7's target: the base receiver's G/T at 55 K, which a bigger dish at 110 K must match.
export const GT_COLD = budget({ ...LEARN_BASE, rxTempK: 55 }).gtDbK;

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
    what: 'At the C-band site in the Mixer Lab, each carrier’s margin came ready-made in a table. Before a station is built, how does an engineer know the carrier will arrive far enough above the receiver’s noise? A link budget adds every gain and loss from the transmitter to the receiver, in dB. The budget starts at the HPA, the amplifier that drives the transmit dish. This HPA gives 20 W. In dBW, decibels compared with one watt, 20 W is 13.0 dBW. The Level through the link box shows that level as the ringed HPA point.',
    do: 'In the Transmit site box, set Power at the HPA to 10 W, half the power, and watch the ringed HPA point in the Level through the link box.',
    after: 'The HPA point dropped by 3 dB. Half the power is always 3 dB less, so 10 W is 10.0 dBW. In dB, each gain or loss along the link is a number to add or subtract, which is why a link budget is written in dB. For reference, 0 dBW is 1 W, or 30 dBm.',
    setup: {},
    done: (v) => near(v.p, 'txPowerW', 10),
    show: ['txPowerW', 'ladderBox', 'stage:HPA', 'legend:carrier', 'legend:ringed'],
    introduces: ['link-budget', 'dbw'],
    uses: ['power-db', 'hpa', 'gain'],
  },
  {
    id: 'eirp',
    title: 'Uplink EIRP',
    what: 'Between the HPA and the transmit dish, the waveguide loses 1.0 dB. Waveguide loss is lab 1’s cable loss, in a metal pipe. The dish then focuses the power toward the satellite. EIRP is the power an antenna that sends equally in every direction would need to match this dish. In The budget box, the 3.8 m dish gives 53.0 dBi of gain and an Uplink EIRP of 65.0 dBW.',
    do: 'In the Transmit site box, set Dish diameter to 7.6 m, twice as wide, and watch Transmit antenna gain in The budget box.',
    after: 'Transmit antenna gain rose from 53.0 dBi to 58.7 dBi, so 5.7 dB, a little short of the 6 dB that twice the diameter gives in theory. A bigger dish is harder to build exactly, so the dish surface strays further from the ideal curve, and the model takes off a little gain for that. Uplink EIRP rose by the same amount.',
    setup: {},
    done: (v) => near(v.p, 'txDishM', 7.6),
    show: ['txLossDb', 'txDishM', 'stage:Uplink EIRP', 'row:txPower', 'row:txLoss', 'row:txGain', 'row:eirpUp'],
    introduces: ['eirp'],
    uses: ['antenna-gain', 'cable-loss'],
  },
  {
    id: 'path',
    title: 'Free-space path loss',
    what: 'As in Peaker, the satellite sits in geostationary orbit, and a site’s look angles say where to point the dish. At 35° elevation the satellite is 38,181 km away. Spreading over that distance costs 207.2 dB, the free-space path loss. The air costs another 0.2 dB. The At satellite point in the Level through the link box shows what reaches the satellite.',
    do: 'In the Transmit site box, lower Elevation to 10° and watch Uplink path loss in The budget box.',
    after: 'At 10° the satellite is 40,586 km away, about 2,400 km further, and Uplink path loss grew from 207.2 dB to 207.7 dB. The path also crosses more air, so Atmosphere and rain grew from 0.2 dB to 0.7 dB. A site far from the satellite’s longitude sees the satellite low in the sky and pays both.',
    setup: {},
    done: (v) => near(v.p, 'txElDeg', 10),
    show: ['txElDeg', 'stage:At satellite', 'row:upPath', 'row:upAtm'],
    introduces: ['free-space-path-loss', 'atmospheric-loss'],
    uses: ['geostationary-orbit', 'look-angles'],
  },
  {
    id: 'transponder',
    title: 'Through the transponder',
    what: 'The transponder’s TWTA amplifies the carrier and sends the carrier back down. The tube saturates when the power arriving on each square meter at the satellite reaches the SFD, here −88.0 dBW/m². Saturated, the tube gives 50.0 dBW of EIRP. Input backoff, 9.8 dB here, is how far below the SFD the carrier arrives. Output backoff, 4.6 dB, is how far below saturation the output sits, leaving a Downlink EIRP of 45.4 dBW.',
    do: 'In the Transmit site box, set Power at the HPA to 40 W, and watch Input backoff and Output backoff in The budget box.',
    after: 'Input backoff fell from 9.8 dB to 6.8 dB, 3.0 dB closer to saturation. Output backoff fell only from 4.6 dB to 2.4 dB, so Downlink EIRP rose from 45.4 dBW to 47.6 dBW, just 2.2 dB. This is the Mixer Lab’s compression, in the TWTA. The Mixer Lab’s tube has different numbers, but the curve bends the same way.',
    setup: {},
    done: (v) => near(v.p, 'txPowerW', 40),
    show: ['stage:Downlink EIRP', 'row:ibo', 'row:obo', 'row:eirpDown'],
    introduces: ['sfd'],
    uses: ['transponder', 'twta', 'backoff', 'saturation', 'compression', 'dbw', 'eirp'],
  },
  {
    id: 'downlink',
    title: 'The downlink',
    what: 'The carrier comes back down through 206.0 dB of path loss. The uplink at 14.25 GHz loses 1.2 dB more than the downlink at 12.5 GHz over the same distance, because path loss grows with frequency. In the Receive site box, the 1.2 m dish gives 42.2 dBi. The After antenna point in the Level through the link box is what the receiver gets, −118.7 dBW.',
    do: 'In the Receive site box, set Dish diameter to 0.6 m and watch the After antenna point in the Level through the link box.',
    after: 'The After antenna point fell from −118.7 dBW to −124.7 dBW, 6.0 dB lower. A smaller dish collects less of the carrier. The carrier now reaches the receiver near −125 dBW, about −95 dBm.',
    setup: {},
    done: (v) => near(v.p, 'rxDishM', 0.6),
    show: ['rxDishM', 'stage:At dish', 'stage:After antenna', 'row:downPath', 'row:downAtm'],
    introduces: [],
    uses: ['eirp', 'free-space-path-loss', 'antenna-gain'],
  },
  {
    id: 'noise',
    title: 'Noise at the receiver',
    what: 'Every receiver adds thermal noise, with power k·T·B: Boltzmann’s constant k, the system temperature T and the noise bandwidth B. In the Level through the link box, the pink dashed line, named Noise at the receiver in the legend, shows that power, −141.2 dBW at 110 K. The gap between the After antenna point and the pink dashed line is the downlink C/N, here 22.5 dB.',
    do: 'In the Receive site box, raise System temperature from 110 K to 220 K and watch the pink dashed line in the Level through the link box.',
    after: 'Doubling T raised the receiver’s noise from −141.2 dBW to −138.2 dBW, 3.0 dB, and the downlink C/N shrank by the same 3.0 dB. The noise bandwidth B is lab 1’s 3 dB bandwidth, equal to the symbol rate, which is why the label on the pink dashed line reads “noise in 5 MHz”.',
    setup: {},
    done: (v) => near(v.p, 'rxTempK', 220),
    show: ['rxTempK', 'ladder:noise', 'legend:noise'],
    introduces: ['thermal-noise'],
    uses: ['tsys', 'cn', '3db-bandwidth', 'symbol-rate', 'noise'],
  },
  {
    id: 'gt',
    title: 'G/T: one number for a receiver',
    what: 'A receiver does better with more antenna gain G or a lower system temperature T. G/T, gain over temperature in dB/K, joins the two into one number. In The budget box, Receive G/T reads 21.8 dB/K with the 1.2 m dish at 110 K.',
    do: 'Part 1: in the Receive site box, keep Dish diameter at 1.2 m, set System temperature to 55 K and note Receive G/T in The budget box. Part 2: put System temperature back to 110 K and raise Dish diameter until Receive G/T comes within a tenth of a dB of Part 1’s reading.',
    after: 'At 55 K, Receive G/T read 24.8 dB/K. At 110 K, a 1.7 m dish gives 24.7 dB/K, nearly the same. Halving T or enlarging the dish buys the same G/T, so G/T lets two receivers be compared whatever their dish and temperature.',
    setup: {},
    done: (v, seen) => seen.has('cold') && seen.has('match'),
    // Part 1 counts only at the setup's dish, the small cold receiver the text compares.
    events: (v) => [near(v.p, 'rxTempK', 55) && near(v.p, 'rxDishM', LEARN_BASE.rxDishM) && 'cold', near(v.p, 'rxTempK', 110) && Math.abs(v.b.gtDbK - GT_COLD) <= 0.25 && 'match'].filter(Boolean),
    show: ['row:rxGt'],
    introduces: ['g-t'],
    uses: ['antenna-gain', 'tsys'],
  },
  {
    id: 'cn0',
    title: 'C/N0: noise per hertz',
    what: 'C/N changes with the bandwidth chosen. C/N0 compares the carrier with the noise density, the receiver’s noise in one hertz, so C/N0 is in dB-Hz. Lab 1’s noise marker reads per hertz in the same way. In The budget box, Downlink C/N0 reads 89.5 dB-Hz.',
    do: 'In the Carrier box, set Symbol rate from 5.0 Msym/s to 10.0 Msym/s and watch Downlink C/N0 in The budget box and the pink dashed line in the Level through the link box.',
    after: 'The pink dashed line rose 3.0 dB, because twice the symbol rate is twice the noise bandwidth. Downlink C/N0 stayed at 89.5 dB-Hz, because the receiver’s noise per hertz did not change. C/N0 describes the link before a bandwidth is chosen.',
    setup: {},
    done: (v) => near(v.p, 'rsMsps', 10),
    show: ['rsMsps', 'row:cn0Down'],
    introduces: ['cn0'],
    uses: ['noise-marker', 'thermal-noise'],
  },
  {
    id: 'uplinknoise',
    title: 'The uplink has noise too',
    what: 'The satellite’s receiver adds noise to the uplink as well. In The budget box, Satellite G/T is 3.0 dB/K and Uplink C/N0 is 89.3 dB-Hz. A satellite’s G/T is low because the satellite’s antenna covers a wide area and looks at the warm Earth.',
    do: 'In the Satellite box, set Receive G/T to −3.0 dB/K and watch Uplink C/N0 in The budget box and the pink dashed line in the Level through the link box.',
    after: 'Uplink C/N0 fell from 89.3 dB-Hz to 83.3 dB-Hz, 6.0 dB, the same as the G/T change, but the pink dashed line did not move. The pink dashed line shows only the receiver’s noise. Uplink noise is added at the satellite and relayed down together with the carrier.',
    setup: {},
    done: (v) => near(v.p, 'satGtDb', -3),
    show: ['satGtDb', 'row:satGt', 'row:cn0Up'],
    introduces: [],
    uses: ['g-t', 'cn0'],
  },
];
