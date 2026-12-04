// A first task that follows the field procedure and checks each step from the live readings.
export const GUIDE = [
  { title: 'Find the beacon', text: 'Press Go to predicted, in the Pointing box, or search by hand: choose Hold to move, hold ◀ or ▶ until Azimuth matches Predicted Az, then ▲ or ▼ until Elevation matches Predicted El, and watch the analyzer. Set Jog speed, in °/s, to about a third of 3 dB beamwidth, in the Antenna pattern box, such as 0.2 °/s for a 0.7° beam. On this page the mount has no pointing error, unlike Learn, so Go to predicted lands on the peak. A hand search is the practice. This experiment completes when C/N in 3 kHz, in the Beacon level box, reaches 6 dB, enough to be sure the beacon is not noise.', introduces: [], uses: ['beacon', 'look-angles', 'beamwidth', 'noise-floor', 'cn'] },
  { title: 'Confirm the main lobe', text: 'A side lobe also shows the beacon as a peak, so check which lobe the dish is on. Lobe check, in the Beacon level box, compares Beacon level with Expected on-axis. Lobe check reads "main lobe" within 3 dB of Expected on-axis, "main lobe, off peak" within 8 dB, and "side lobe or far off" below that. If Lobe check reads "side lobe or far off", scan across the lobes with the arrow buttons and stop at the strongest peak, because the main lobe is the strongest. This experiment completes when the dish has stood still for 2 seconds with Lobe check reading "main lobe" or "main lobe, off peak".', introduces: [], uses: ['main-lobe', 'side-lobe'] },
  { title: 'Peak it', text: 'Press Step, under the arrow buttons in the Pointing box, then set the Step list to the choice nearest a tenth of 3 dB beamwidth, in the Antenna pattern box, such as 0.05° for a 0.7° beam. On one axis, step the way Beacon level rises, and step back once when Beacon level falls. Then do the same on the other axis. Or press Auto-peak, in the Auto control box. If the dish is already on the peak, press New mispoint first, then peak the dish again. This experiment completes when Beacon level is within 1 dB of Expected on-axis with the dish still.', introduces: [], uses: ['peaking', 'beamwidth', 'auto-peak'] },
  { title: 'Keep it peaked: Step-track', text: 'If Program track, under Go to a side lobe, is ticked, untick Program track. With the dish peaked, press Step-track, in the Auto control box. Step-track measures each axis, moves to the top and holds until Track interval, in the Auto control box, runs out. This experiment completes when Step-track first holds the peak.', introduces: [], uses: ['step-track'] },
  { title: 'Keep it peaked: Program track', text: 'Program track only helps on an inclined satellite. If Orbit, in the Satellite box, reads Inclined GEO, stay on this satellite. If not, choose one you can see, such as Galaxy 13 (HORIZONS-1) from the Americas, or set Ground station to Denver first. Tick Program track, set Simulation speed to 600× and press Auto-peak. This experiment completes when Fixed dish would read falls 1 dB below Beacon level while Beacon level stays within 1 dB of Expected on-axis.', introduces: [], uses: ['program-track', 'inclined-orbit'] },
];

export const GUIDE_DONE = 'Done. The dish has found the beacon, peaked on the main lobe, and stayed peaked with Step-track and with Program track. Try another satellite, station or dish size, or press New mispoint and peak the dish again.';

// seen and stillS count only from the moment the current experiment began (main.js resets both), so one action cannot finish several.
const CHECKS = [
  (r) => r.cnDb >= 6,
  (r) => r.stillS >= 2 && ['main lobe', 'main lobe, off peak'].includes(lobeCheck(r.levelDbm, r.expectedDbm, r.cnDb)),
  (r) => (r.seen.has('step') || r.seen.has('peaked')) && r.stillS > 0 && r.levelDbm >= r.expectedDbm - 1,
  // A run started before experiment 4 counts, because a second press would stop Step-track.
  (r) => r.holding && r.levelDbm >= r.expectedDbm - 1,
  // Program track alone proves nothing until the learner has seen what it prevents.
  (r) => r.seen.has('peaked') && r.program && r.fixedLossDb >= 1 && r.levelDbm >= r.expectedDbm - 1,
];

// One experiment per call and never back, so a noisy reading cannot undo a finished experiment.
export function guideProgress(done, readings) {
  return done < CHECKS.length && CHECKS[done](readings) ? done + 1 : done;
}

// Near the peak, reading against the predicted level is the practical test for which lobe you are on.
export function lobeCheck(levelDbm, expectedDbm, cnDb) {
  if (cnDb < 3) return 'no signal';
  const rel = levelDbm - expectedDbm;
  if (rel >= -3) return 'main lobe';
  if (rel >= -8) return 'main lobe, off peak';
  return 'side lobe or far off';
}

export function trackingAdvice(peakDeg, beamDeg) {
  // A dish is peaked at one moment, possibly at one end of the track, so the worst offset is the full peak-to-peak swing.
  const lossDb = 12 * ((2 * peakDeg) / beamDeg) ** 2;
  const why = `Gravity from the Sun and Moon slowly tilts a geostationary orbit. Station-keeping fuel corrects this, and an inclined satellite is one whose operator has stopped correcting it to extend its life. It then traces a narrow daily figure-8, mostly north and south, which the plot shows as a slanted line unless the satellite is due south. This one moves up to ${peakDeg.toFixed(2)}° from its average position, against a ${beamDeg.toFixed(2)}° beam.`;
  if (lossDb < 0.5) return `${why} Even peaked at one end of that swing, a fixed mount loses under 0.5 dB, so it does not need tracking.`;
  if (lossDb < 3) return `${why} A fixed mount peaked at one end of that swing would lose up to ${lossDb.toFixed(1)} dB at the other. Step-track or periodic repeaking is worthwhile if your margin is thin.`;
  return `${why} The satellite leaves the beam of a fixed mount during the day, so this antenna needs program track or step-track.`;
}
