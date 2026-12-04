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

const wrap180 = (a) => ((a + 540) % 360) - 180;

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
  {
    id: 'geo',
    title: 'It stays still in the sky',
    what: 'Galaxy 16 is a geostationary satellite. A geostationary orbit is about 36000 km above the equator, and a satellite there circles the Earth once a day, in the same time the Earth takes to turn once. Seen from the ground, Galaxy 16 seems to hang still in the sky. The Daily satellite motion plot on the right shows the path of Galaxy 16 across the sky over one day, and the dot on the plot marks where Galaxy 16 is now.',
    do: 'In the Pointing box on the right, set Simulation speed to 600×. At 600×, one second on screen is ten minutes in the lab. Then watch the dot in the Daily satellite motion plot for two simulated hours, which take about 12 seconds on screen.',
    after: 'Two hours went by in the lab, and the dot in Daily satellite motion stayed put. Galaxy 16 moved less than 0.03° in that time. A dish pointed at Galaxy 16 can stay where the dish is. The next step shows how to say where in the sky Galaxy 16 is.',
    setup: { sat: 'g16', point: 'mispoint' },
    done: (v) => v.rate === 600 && v.simS >= 7200 && v.satMoveDeg < 0.1,
    show: ['rate', 'motion'],
    introduces: ['geostationary-orbit'],
    uses: ['satellite-relay', 'beacon'],
  },
  {
    id: 'angles',
    title: 'Azimuth and elevation',
    what: 'Two angles say where a dish points. Azimuth is the compass direction, counted clockwise from north, so 90° is east and 180° is south. Elevation is the angle above the horizon, from 0° at the horizon to 90° straight up. The Pointing box on the right shows Azimuth and Elevation, where the dish points now. Under them, Predicted Az and Predicted El show where the orbit says Galaxy 16 is. The two pairs differ by a few degrees, because the dish starts off target.',
    do: 'The arrow pad under the readouts moves the dish. Hold to move turns the dish while you hold an arrow, at the Jog speed. Step moves the dish by the Step size on each press. Press Step, set Step to 2.00°, then press the right arrow ▶ once and watch the Azimuth readout.',
    after: 'The Azimuth readout grew by about 2.8°, not 2°. The Step size is an angle across the sky, and at this elevation 2° across the sky takes more than 2° of azimuth. From Denver, Galaxy 16 is at about 171° azimuth and 44° elevation, a little east of due south.',
    setup: { sat: 'g16', point: 'mispoint' },
    done: (v) => v.jogMode === 'step' && v.jogStep === 2 && Math.abs(wrap180(v.azRead - v.start.azRead)) >= 1.9,
    show: ['azel', 'predicted', 'jog'],
    introduces: ['look-angles'],
    uses: ['geostationary-orbit'],
  },
  {
    id: 'predicted',
    title: 'Point at the prediction',
    what: 'Go to predicted, in the Pointing box on the right, turns the dish to Predicted Az and Predicted El. Beacon level, the big number at the top right, is the beacon power the tracking receiver measures many times a second and smooths, so Beacon level is steadier than the trace on the analyzer. C/N in 3 kHz, under Beacon level, is the carrier-to-noise ratio from lab 1, measured in the tracking receiver\'s own narrow 3 kHz filter. That filter is separate from the analyzer\'s RBW.',
    do: 'Press Go to predicted. Watch the Azimuth and Elevation readouts move to Predicted Az and Predicted El. Then watch the beacon rise out of the noise floor on the analyzer, and C/N in 3 kHz climb past 6 dB.',
    after: 'The beacon now stands well above the noise floor. C/N in 3 kHz reads about 26 dB and Beacon level reads about -118 dBm. The analyzer shows the beacon as a spike, and Beacon level puts a number on that spike.',
    setup: { sat: 'g16', point: 'mispoint' },
    done: (v, seen) => seen.has('goPredicted') && v.cnDb >= 6,
    show: ['goPredicted', 'level', 'cn'],
    introduces: [],
    uses: ['look-angles', 'beacon', 'noise-floor', 'cn', 'rbw'],
  },
  {
    id: 'gain',
    title: 'Antenna gain in dBi',
    what: 'This step points the dish exactly at Galaxy 16. The mount\'s readouts carry an error of about 0.4°, so Azimuth and Elevation no longer match Predicted Az and Predicted El. With that error left in, the wider beam of a smaller dish would hide half the change. Antenna gain says how much a dish strengthens a signal from straight ahead, in dB over an antenna that hears all directions equally (dBi). Peak gain, in the Antenna pattern box at the bottom right, shows the gain of this 2.4 m dish.',
    do: 'In the Antenna and beacon box on the left, set Dish diameter (m) to 1.2 and watch Peak gain and Beacon level. Then set Dish diameter (m) back to 2.4.',
    after: 'Halving the dish cut Peak gain from 47.5 dBi to 41.6 dBi, about 6 dB, and Beacon level fell by the same amount. A dish twice as wide collects four times the power, which is 6 dB. The Band and Beacon lists next to Dish diameter (m) show the Ku band and the 11701 MHz beacon this lab uses.',
    setup: { sat: 'g16', point: 'exact' },
    done: (v, seen) => seen.has('dish:1.2') && v.diameterM === 2.4,
    show: ['dish', 'band', 'beacon', 'gain'],
    introduces: ['antenna-gain'],
    uses: ['beacon', 'look-angles'],
  },
  {
    id: 'beam',
    title: 'The beam',
    what: 'The 3 dB beamwidth, under Peak gain, is the width of the beam across the sky where the gain stays within 3 dB of the peak. This 2.4 m dish has a 3 dB beamwidth of about 0.69°. That width spans both sides of the center, so the level drops 3 dB at half the 3 dB beamwidth, about 0.35° off the center. The circle on the Daily satellite motion plot is the 3 dB beam. This step again points the dish exactly at Galaxy 16.',
    do: 'The Step size is already 0.05°. Press the down arrow ▼ on the arrow pad until Beacon level is 3 dB below the start, and watch how far the Elevation readout moves. Use elevation only. A change of 1° on the Azimuth readout moves the beam only about cos(elevation) as far across the sky, about 0.72 here, so the Elevation readout shows the true angle.',
    after: 'Beacon level fell 3 dB after about 7 steps, an elevation change of about 0.35°, half the 3 dB beamwidth. The main lobe is the strong central part of the beam, out to the first dip in gain. A dish is meant to receive on the main lobe.',
    setup: { sat: 'g16', point: 'exact', jog: { mode: 'step', step: 0.05 } },
    done: (v) => v.levelDbm <= v.expectedDbm - 3 && Math.abs(v.azRead - v.start.azRead) < 0.001 && v.elRead !== v.start.elRead,
    show: ['beamwidth', 'beam'],
    introduces: ['beamwidth', 'main-lobe'],
    uses: ['antenna-gain', 'look-angles', 'beacon'],
  },
  {
    id: 'loss',
    title: 'Pointing loss',
    what: 'This step points the dish with Go to predicted. Azimuth and Elevation match Predicted Az and Predicted El, yet the beacon is still a few dB down, because the mount itself is about 0.4° off. Expected on-axis, under C/N in 3 kHz, is the level the beacon would reach with the dish pointed exactly at Galaxy 16. Pointing loss is how far Beacon level falls short of Expected on-axis because the dish points off the satellite. That is why the lab has Reveal offset, and why we peak.',
    do: 'Compare Beacon level with Expected on-axis. Then press Reveal offset in the Pointing box on the right. True offset, under Predicted El, then shows how far the dish really points from Galaxy 16. Reveal offset is a lab-only view, because a real dish cannot know its own true error.',
    after: 'Beacon level is about 4 dB below Expected on-axis, and True offset reads about 0.39°. That 4 dB is the pointing loss. A real station sees only Beacon level, so the station finds the true direction by peaking, which means moving the dish to where Beacon level is highest. The next step peaks by hand.',
    setup: { sat: 'g16', point: 'predicted' },
    done: (v, seen) => seen.has('reveal'),
    show: ['expected', 'offset', 'reveal'],
    introduces: ['pointing-loss'],
    uses: ['main-lobe', 'beamwidth', 'beacon', 'look-angles'],
  },
];
