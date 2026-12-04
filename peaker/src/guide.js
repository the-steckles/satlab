// A first task that follows the field procedure and checks each step from the live readings.
export const GUIDE = [
  { title: 'Find the beacon', text: 'Jog speed is already 0.2 °/s, which crosses a 0.69° beam in about 3 seconds, slow enough to see the beacon pass. For another dish, set Jog speed to a third of 3 dB beamwidth, in the Antenna pattern box, per second. By hand: choose Hold to move, hold ◀ or ▶ until Azimuth matches Predicted Az, then ▲ or ▼ until Elevation matches Predicted El. Or press Go to predicted, in the Pointing box, which lands on the peak, as this page\'s mount has no pointing error, unlike Learn\'s. This experiment completes when C/N in 3 kHz, in the Beacon level box, reaches 6 dB, enough to tell the beacon from noise.', introduces: [], uses: ['beacon', 'look-angles', 'beamwidth', 'noise-floor', 'cn'] },
  { title: 'Confirm the main lobe', text: 'If you were searching by hand, finish the search first: ▲ or ▼ until Elevation matches Predicted El. A side lobe also shows the beacon as a peak, so check which lobe the dish is on with Lobe check, in the Beacon level box. If Lobe check reads "side lobe or far off", scan across the lobes with the arrow buttons and stop at the strongest peak, because the main lobe is the strongest. This experiment completes when the dish has stood still for 2 seconds with Lobe check reading "main lobe" or "main lobe, off peak".', introduces: [], uses: ['main-lobe', 'side-lobe'] },
  { title: 'Peak it', text: 'If Beacon level is within 1 dB of Expected on-axis, the dish is already on the peak. Move the dish off first: press Step, under the arrow buttons in the Pointing box, set the Step list to 0.10° and press ▶ 4 times. To peak, set the Step list to about a tenth of 3 dB beamwidth, in the Antenna pattern box, such as 0.05° for a 0.7° beam. On each axis in turn, step the way Beacon level rises, and step back once when Beacon level falls. Or press Auto-peak, in the Auto control box. This experiment completes when Beacon level climbs back to within 1 dB of Expected on-axis, with the dish still.', introduces: [], uses: ['peaking', 'beamwidth', 'auto-peak'] },
  { title: 'Keep it peaked: Step-track', text: 'If Program track, under Go to a side lobe, is ticked, untick Program track. With the dish peaked, press Step-track, in the Auto control box. Step-track measures each axis, moves to the top and holds until Track interval, in the Auto control box, runs out. This experiment completes when Step-track first holds the peak.', introduces: [], uses: ['step-track'] },
  { title: 'Keep it peaked: Program track', text: 'If Orbit, in the Satellite box, reads Inclined GEO, keep this satellite. If not, type Galaxy 13 in Name or NORAD ID, in the Satellite box, and choose GALAXY 13 (HORIZONS-1). Galaxy 13 is visible from the Americas. Elsewhere, set Preset, in the Ground station box, to Denver first. Choosing an inclined satellite ticks Program track, under Go to a side lobe. Make sure Program track is ticked. Set Simulation speed, in the Pointing box, to 600× and press Auto-peak. This experiment completes when Fixed dish would read falls 1 dB below Beacon level, with Beacon level within 1 dB of Expected on-axis.', introduces: [], uses: ['program-track', 'inclined-orbit'] },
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

// New mispoint (restart) keeps the current experiment, since experiment 3 asks for it. A satellite or station change starts over, except at experiment 5, which asks for one.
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
  if (!inclined) {
    const kept = `This satellite's operator still corrects the orbit, so the satellite moves only ${peakDeg.toFixed(2)}° from its average position, against a ${beamDeg.toFixed(2)}° beam.`;
    if (lossDb < 0.5) return `${kept} A fixed dish stays peaked, so this satellite needs no tracking.`;
    if (lossDb < 3) return `${kept} A fixed mount peaked at one end of that swing would lose up to ${lossDb.toFixed(1)} dB at the other. Step-track or periodic repeaking is worthwhile if your margin is thin.`;
    return `${kept} Even so, the satellite leaves this narrow beam during the day, so this antenna needs program track or step-track.`;
  }
  const why = `Gravity from the Sun and Moon slowly tilts a geostationary orbit. Station-keeping fuel corrects this, and an inclined satellite is one whose operator has stopped correcting it to extend its life. It then traces a narrow daily figure-8, mostly north and south, which the plot shows as a slanted line unless the satellite is due south. This one moves up to ${peakDeg.toFixed(2)}° from its average position, against a ${beamDeg.toFixed(2)}° beam.`;
  if (lossDb < 0.5) return `${why} Even peaked at one end of that swing, a fixed mount loses under 0.5 dB, so it does not need tracking.`;
  if (lossDb < 3) return `${why} A fixed mount peaked at one end of that swing would lose up to ${lossDb.toFixed(1)} dB at the other. Step-track or periodic repeaking is worthwhile if your margin is thin.`;
  return `${why} The satellite leaves the beam of a fixed mount during the day, so this antenna needs program track or step-track.`;
}
