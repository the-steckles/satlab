// A first task that follows the field procedure and checks each step from the live readings.
export const GUIDE = [
  { title: 'Find the beacon', text: 'Press Go to predicted, in the Pointing box on the right, or search by hand with the arrow buttons in the Pointing box. For a hand search, choose Hold to move and set Jog speed, in °/s, to about a third of 3 dB beamwidth, which is under Antenna pattern at the bottom right. That speed crosses the beam in about 3 seconds, such as 0.2 °/s for a 0.7° beam, slow enough to see the beacon pass on the analyzer in the middle. This experiment completes when the beacon rises out of the noise floor and C/N in 3 kHz, under Beacon level at the top right, reaches 6 dB.', introduces: [], uses: ['beacon', 'look-angles', 'beamwidth', 'noise-floor', 'cn'] },
  { title: 'Confirm the main lobe', text: 'A side lobe also shows the beacon as a peak, so check which lobe the dish is on. Lobe check, under Beacon level at the top right, compares Beacon level with Expected on-axis. Lobe check reads "main lobe" within 3 dB of Expected on-axis, "main lobe, off peak" within 8 dB, and "side lobe or far off" below that. This experiment completes when Lobe check reads "main lobe" or "main lobe, off peak". If Lobe check reads "side lobe or far off", jog across the peak to find a stronger peak, because the main lobe is the strongest.', introduces: [], uses: ['main-lobe', 'side-lobe'] },
  { title: 'Peak it', text: 'Choose Step, below the arrow buttons in the Pointing box, and set Step to the choice nearest a tenth of 3 dB beamwidth, which is under Antenna pattern at the bottom right, such as 0.05° for a 0.7° beam. On one axis, step the way Beacon level rises, and step back once when Beacon level falls. Then do the same on the other axis. Or press Auto-peak, in the Auto control box. This experiment completes when Beacon level is within 1 dB of Expected on-axis.', introduces: [], uses: ['peaking', 'beamwidth', 'auto-peak'] },
  { title: 'Keep it peaked', text: 'Part 1: if Program track, under Go to a side lobe, is ticked, untick Program track first. With the dish peaked, press Step-track in the Auto control box, and Step-track repeaks the dish every Track interval. Part 2: choose an inclined satellite such as Galaxy 13 in the Satellite box on the left, and the experiments start again. Program track ticks itself for an inclined satellite, so check that Program track is ticked. Back at this experiment, set Simulation speed to 600×. Part 1 completes once Step-track holds the peak, Part 2 once Fixed dish would read falls 1 dB below Beacon level.', introduces: [], uses: ['step-track', 'program-track', 'inclined-orbit'] },
];

export const GUIDE_DONE = 'Done. The dish has found the beacon, peaked on the main lobe and stayed peaked. Try another satellite, station or dish size, or press New mispoint and peak the dish again.';

const CHECKS = [
  (r) => r.cnDb >= 6,
  (r) => !r.searching && r.levelDbm >= r.expectedDbm - 8,
  (r) => !r.searching && r.levelDbm >= r.expectedDbm - 1,
  // Program track alone proves nothing until the learner has seen what it prevents.
  (r) => r.levelDbm >= r.expectedDbm - 1 && (r.stepTracking || (r.tracking && r.fixedLossDb >= 1)),
];

// Progress only moves forward, so a noisy reading cannot undo a finished step.
export function guideProgress(done, readings) {
  while (done < CHECKS.length && CHECKS[done](readings)) done++;
  return done;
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
  const why = `Gravity from the Sun and Moon slowly tilts a geostationary orbit. Station-keeping fuel corrects this, and an inclined satellite is one whose operator has stopped correcting it to extend its life. It then traces a narrow daily figure-8, mostly north and south. This one moves up to ${peakDeg.toFixed(2)}° from its average position, against a ${beamDeg.toFixed(2)}° beam.`;
  if (lossDb < 0.5) return `${why} Even peaked at one end of that swing, a fixed mount loses under 0.5 dB, so it does not need tracking.`;
  if (lossDb < 3) return `${why} A fixed mount peaked at one end of that swing would lose up to ${lossDb.toFixed(1)} dB at the other. Step-track or periodic repeaking is worthwhile if your margin is thin.`;
  return `${why} The satellite leaves the beam of a fixed mount during the day, so this antenna needs program track or step-track.`;
}
