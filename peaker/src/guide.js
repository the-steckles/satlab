// A first task, split into the text card's parts (done is the card's foot), that follows the field procedure and checks each step from the live readings.
export const GUIDE = [
  {
    title: 'Find the beacon',
    what: 'On the 2.4 m dish in the Ku band, Jog speed 0.2 °/s crosses the 0.69° beam in about 3 seconds. For another dish or band, set Jog speed to a third of 3 dB beamwidth (in the Antenna pattern box) per second.',
    do: 'By hand, in Hold to move, hold ◀ or ▶ until Azimuth matches Predicted Az, then ▲ or ▼ until Elevation matches Predicted El. Or press Go to predicted, in the Pointing box, which lands on the peak, as this page\'s mount has no pointing error, unlike Learn\'s.',
    done: 'Done when, after you move the dish, C/N in 3 kHz, in the Beacon level box, reaches 6 dB, clearly above noise.',
    introduces: [], uses: ['beacon', 'look-angles', 'beamwidth', 'noise-floor', 'cn'],
  },
  {
    title: 'Confirm the main lobe',
    what: 'A side lobe also shows the beacon as a peak, so check which lobe the dish is on with Lobe check, in the Beacon level box.',
    do: 'If you were searching by hand, finish the search first: Azimuth to Predicted Az, then Elevation to Predicted El. If Lobe check reads "side lobe or far off", scan across the lobes with the arrow buttons and stop at the strongest peak, because the main lobe is the strongest.',
    done: 'Done when the dish has stood still for 2 seconds with Lobe check reading "main lobe" or "main lobe, off peak".',
    introduces: [], uses: ['main-lobe', 'side-lobe'],
  },
  {
    title: 'Peak it',
    what: 'First move the dish off the peak: press Step, under the arrow buttons in the Pointing box, set the Step list to 0.10° (0.50° if 3 dB beamwidth is over 2°, smaller on a very narrow beam) and press ▶ until Beacon level is more than 1 dB below Expected on-axis.',
    do: 'Then peak it: step back the way Beacon level rises, and stop when Beacon level is within 1 dB of Expected on-axis. If Beacon level stops rising before that, do the same with ▲ or ▼. Or press Auto-peak, in the Auto control box.',
    done: 'Done when Beacon level is back within 1 dB of Expected on-axis, with the dish still.',
    introduces: [], uses: ['peaking', 'beamwidth', 'auto-peak'],
  },
  {
    title: 'Keep it peaked: Step-track',
    what: 'Step-track measures each axis, moves to the top and holds until Track interval, in the Auto control box, runs out.',
    do: 'If Program track, under Go to a side lobe, is ticked, untick Program track, so that Step-track alone keeps the dish on the satellite. With the dish peaked, press Step-track, in the Auto control box.',
    done: 'Done when Step-track first holds the peak.',
    introduces: [], uses: ['step-track'],
  },
  {
    title: 'Keep it peaked: Program track',
    what: 'With slight inclination or a wide beam, Fixed dish would read can take a minute or more to fall.',
    do: 'If Orbit, in the Satellite box, reads Inclined GEO, use this satellite. If not, and you are outside the Americas, first set Preset, in the Ground station box, to Denver. Type Galaxy 13 in Name or NORAD ID, in the Satellite box, and choose GALAXY 13 (HORIZONS-1). Make sure Program track is ticked. Set Simulation speed, in the Pointing box, to 600× and press Auto-peak.',
    done: 'Done when Fixed dish would read is 1 dB below Beacon level, with Beacon level within 1 dB of Expected on-axis.',
    introduces: [], uses: ['program-track', 'inclined-orbit'],
  },
];

// The Pointing picker's options. The all-done entry exists only once reached, so no phone picker can offer it early.
export const guidePicks = (done) => [
  ...GUIDE.map((g, i) => ({ text: `Experiment ${i + 1} of ${GUIDE.length}: ${g.title}`, value: i })),
  ...(done >= GUIDE.length ? [{ text: `All ${GUIDE.length} experiments done`, value: GUIDE.length }] : []),
];

export const GUIDE_DONE = 'Done. The dish has found the beacon, peaked on the main lobe, and stayed peaked with Step-track and with Program track. Try another satellite, station or dish size, or move the dish off the peak and peak the dish again.';

// seen and stillS count only from the moment the current experiment began (main.js resets both), so one action cannot finish several.
const CHECKS = [
  // A random start can already show the beacon, so a search or Go to predicted has to come first.
  (r) => (r.seen.has('jog') || r.seen.has('goPredicted')) && r.cnDb >= 6,
  (r) => r.stillS >= 2 && ['main lobe', 'main lobe, off peak'].includes(lobeCheck(r.levelDbm, r.expectedDbm, r.cnDb)),
  // low: Beacon level was more than 1 dB down since this experiment began, so one Step press on the peak does not count.
  (r) => r.seen.has('low') && (r.seen.has('step') || r.seen.has('peaked')) && r.stillS > 0 && r.levelDbm >= r.expectedDbm - 1,
  // A run started before experiment 4 counts, because a second press would stop Step-track.
  (r) => r.holding && r.levelDbm >= r.expectedDbm - 1,
  // Program track alone proves nothing until the learner has seen what it prevents.
  (r) => r.seen.has('peaked') && r.program && r.fixedLossDb >= 1 && r.levelDbm >= r.expectedDbm - 1,
];

// One experiment per call and never back, so a noisy reading cannot undo a finished experiment.
export function guideProgress(done, readings) {
  return done < CHECKS.length && CHECKS[done](readings) ? done + 1 : done;
}

// restart (New mispoint, or a dish, band or beacon change) keeps the current experiment. A satellite or station change starts over, except at experiment 5, which asks for one.
export const guideAfterReset = (done, restart) => (restart || done === 4 ? done : 0);

// Near the peak, reading against the predicted level is the practical test for which lobe you are on.
export function lobeCheck(levelDbm, expectedDbm, cnDb) {
  if (cnDb < 3) return 'no signal';
  const rel = levelDbm - expectedDbm;
  if (rel >= -3) return 'main lobe';
  if (rel >= -8) return 'main lobe, off peak';
  return 'side lobe or far off';
}

// inclined: the Orbit row's test (isInclinedGeo), so the note never calls a station-kept satellite inclined.
export function trackingAdvice(peakDeg, beamDeg, inclined = true) {
  // A dish is peaked at one moment, possibly at one end of the track, so the worst offset is the full peak-to-peak swing.
  const lossDb = 12 * ((2 * peakDeg) / beamDeg) ** 2;
  const moves = `moves up to ${peakDeg.toFixed(2)}° from its average position, against a ${beamDeg.toFixed(2)}° beam.`;
  const why = inclined
    ? `Gravity from the Sun and Moon slowly tilts a geostationary orbit. Station-keeping fuel corrects this, and an inclined satellite is one whose operator has stopped correcting it to extend its life. It then traces a narrow daily figure-8, mostly north and south, which the plot shows as a slanted line unless the satellite is due south. This one ${moves}`
    : `This satellite's operator still corrects the orbit, and the satellite ${moves}`;
  if (lossDb < 0.5) return `${why} Even peaked at one end of that swing, a fixed dish loses under 0.5 dB, so this satellite needs no tracking.`;
  if (lossDb < 3) return `${why} A fixed mount peaked at one end of that swing would lose up to ${lossDb.toFixed(1)} dB at the other. Step-track or periodic repeaking is worthwhile if your margin is thin.`;
  return `${why} The satellite leaves the beam of a fixed mount during the day, so this antenna needs program track or step-track.`;
}
