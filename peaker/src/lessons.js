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

// Records a learner action for the step's check. New mispoint moves the dish off any earlier peak, so a step that asks for a peak after it needs a new one.
export function record(seen, e) {
  if (e === 'mispoint') seen.delete('peaked');
  seen.add(e);
}

const wrap180 = (a) => ((a + 540) % 360) - 180;

export function shownRows(steps, i) {
  return new Set(steps.slice(0, i + 1).flatMap((s) => s.show));
}

export const STEPS = [
  {
    id: 'beacon',
    title: 'A beacon you cannot see',
    what: 'A beacon is a steady signal that a satellite sends on a fixed frequency, so a ground station can find the satellite and point a dish at the satellite. Galaxy 16, the satellite in this lab, sends a beacon at 11701 MHz, to this lab\'s ground station in Denver. The spectrum analyzer is the one from lab 1. The analyzer is set to Center 11690 MHz, so the beacon is off the screen. The dish is not pointed at Galaxy 16 yet.',
    do: 'In the bar under the spectrum analyzer, set Center (MHz) to 11701 and press Enter. Leave Span at 1 MHz, RBW at Auto and Average at 4. Span, RBW and Average are the same controls you used in lab 1.',
    after: 'The analyzer is now centered on the beacon frequency, but the trace shows only the noise floor. The beacon is there, but the dish points a few degrees away from Galaxy 16, so the beacon arrives too weak to rise above the noise floor. The next steps show where Galaxy 16 is in the sky and how to point the dish at Galaxy 16. The marker, from lab 1, sits on the highest point of the trace near the beacon frequency. Here the marker reads only noise.',
    setup: { sat: 'g16', point: 'mispoint', centerMHz: 11690 },
    done: (v) => Math.abs(v.centerHz - 11701e6) <= 1e3,
    show: ['spectrum', 'center', 'span', 'rbw', 'avg'],
    introduces: ['beacon'],
    uses: ['noise-floor', 'center-frequency', 'span', 'rbw', 'trace-average', 'marker'],
  },
  {
    id: 'geo',
    title: 'Galaxy 16 stays still in the sky',
    what: 'Galaxy 16 is a geostationary satellite. A geostationary orbit is about 36,000 km above the equator, and a satellite there circles the Earth once a day, as fast as the Earth turns. Seen from the ground, Galaxy 16 seems to hang still in the sky. The Daily satellite motion plot shows the path of Galaxy 16 over one day, and the dot marks where Galaxy 16 is now. Up on the plot is higher in the sky. The bottom axis, Cross-elevation from average, is degrees across the sky, with west to the right (Az +) and east to the left (Az −). Step 3 explains azimuth and elevation.',
    do: 'In the Pointing box, set Simulation speed to 600×. At 600×, one second on screen is ten minutes in the lab. Then watch the dot in the Daily satellite motion plot for two simulated hours, which take about 12 seconds on screen.',
    after: 'Two hours went by in the lab, and the dot in Daily satellite motion stayed put. The dot moved far less than one 0.2° grid square. A dish pointed at Galaxy 16 can stay where the dish is. The next step shows how to say where in the sky Galaxy 16 is.',
    setup: { sat: 'g16', point: 'mispoint' },
    done: (v) => v.rate === 600 && v.simS >= 7200 && v.satMoveDeg < 0.1,
    show: ['rate', 'motion'],
    introduces: ['geostationary-orbit'],
    uses: [],
  },
  {
    id: 'angles',
    title: 'Azimuth and elevation',
    what: 'Two angles say where a dish points. Azimuth is the compass direction, counted clockwise from north, so 90° is east and 180° is south. Elevation is the angle above the horizon, from 0° at the horizon to 90° straight up. The Pointing box shows Azimuth and Elevation, where the dish points now. Under them, Predicted Az and Predicted El show where the orbit says Galaxy 16 is. The two pairs differ by a few degrees, because the dish starts off target.',
    do: 'The arrow pad under the readouts moves the dish. Hold to move turns the dish while you hold an arrow, at the Jog speed. Step moves the dish by the angle in the Step list on each press. After you press Step, the Step list replaces Jog speed. Press Step, set the Step list to 2.00°, then press the right arrow ▶ once and watch the Azimuth readout.',
    after: 'The Azimuth readout grew by about 2.9°, not 2°. Each step is an angle across the sky, and at this elevation 2° across the sky takes more than 2° of azimuth. Circles of equal elevation get smaller toward straight up, like lines of latitude near a pole. So one degree of azimuth covers less sky at about 46° elevation, where the dish points now, than at the horizon. From Denver, Galaxy 16 is at about 171° azimuth and 44° elevation, a little east of due south.',
    setup: { sat: 'g16', point: 'mispoint' },
    done: (v) => v.jogMode === 'step' && v.jogStep === 2 && Math.abs(wrap180(v.azRead - v.start.azRead)) >= 1.9,
    show: ['azel', 'predicted', 'jog'],
    introduces: ['look-angles'],
    uses: ['geostationary-orbit'],
  },
  {
    id: 'predicted',
    title: 'Point at the prediction',
    what: 'Go to predicted, in the Pointing box, turns the dish to Predicted Az and Predicted El. A ground station has a second receiver, the tracking receiver, which measures only the beacon, through its own narrow filter. Beacon level, the big number in the Beacon level box, is the beacon power the tracking receiver measures many times a second and smooths, so Beacon level is steadier than the trace on the analyzer. C/N in 3 kHz, under Beacon level, is the carrier-to-noise ratio from lab 1, measured in the tracking receiver\'s own narrow 3 kHz filter. That filter is separate from the analyzer\'s RBW.',
    do: 'Press Go to predicted. Watch the Azimuth and Elevation readouts move to Predicted Az and Predicted El. Then watch the beacon rise out of the noise floor on the analyzer, and C/N in 3 kHz climb past 20 dB.',
    after: 'The beacon now stands well above the noise floor. C/N in 3 kHz reads about 26 dB and Beacon level reads about -118 dBm. The analyzer shows the beacon as a spike, and Beacon level puts a number on that spike.',
    setup: { sat: 'g16', point: 'mispoint' },
    done: (v, seen) => seen.has('goPredicted') && v.arrived && v.cnDb >= 20,
    show: ['goPredicted', 'level', 'cn'],
    introduces: [],
    uses: ['look-angles', 'beacon', 'noise-floor', 'cn', 'rbw'],
  },
  {
    id: 'gain',
    title: 'Antenna gain in dBi',
    what: 'This step points the dish exactly at Galaxy 16. The readouts then differ a little from Predicted Az and Predicted El, for a reason step 7 shows. Antenna gain says how much a dish strengthens a signal from straight ahead, in dB over an antenna that hears all directions equally (dBi). Peak gain, in the Antenna pattern box, is the gain of this 2.4 m dish. The Band list, next to Dish diameter (m), reads Ku, the satellite band around 12 GHz. The Beacon list, under Dish diameter (m), reads 11701.000 MHz V (Conus): V and Conus are the beacon\'s polarization and coverage area, which later labs teach.',
    do: 'Note Peak gain, in the Antenna pattern box below (scroll down), and Beacon level. In the Antenna and beacon box, set Dish diameter (m) to 1.2 and read both again (scroll back up for Beacon level). Then set Dish diameter (m) back to 2.4.',
    after: 'Halving the dish cut Peak gain from 47.5 dBi to 41.6 dBi, about 6 dB, and Beacon level fell by the same amount. A dish twice as wide collects four times the power, which is 6 dB.',
    setup: { sat: 'g16', point: 'exact' },
    done: (v, seen) => seen.has('dish:1.2') && v.diameterM === 2.4,
    show: ['dish', 'band', 'beacon', 'gain'],
    introduces: ['antenna-gain'],
    uses: ['beacon', 'look-angles'],
  },
  {
    id: 'beam',
    title: 'The beam',
    what: 'The 3 dB beamwidth, under Peak gain, is the width of the beam where the gain stays within 3 dB of the peak. This 2.4 m dish has a 3 dB beamwidth of about 0.69°. That width spans both sides of the center, so the level drops 3 dB at half the 3 dB beamwidth, about 0.35° off the center. The circle on the Daily satellite motion plot is the 3 dB beam. This step again points the dish exactly at Galaxy 16.',
    do: 'The Step list, under the Hold to move and Step buttons, is already at 0.05°. Note Beacon level now, about -113.9 dBm. Press ▼ until Beacon level is 3 dB lower, about -117 dBm. Use ▼ only. As step 3 showed, azimuth degrees are not degrees across the sky, but elevation degrees are.',
    after: 'Beacon level fell 3 dB after about 7 steps, an elevation change of about 0.35°, half the 3 dB beamwidth. On the Daily satellite motion plot, the dot now sits on the edge of the circle. The main lobe is the strong center of the beam, out to the first dip in gain, which step 9 shows on the Antenna pattern plot.',
    setup: { sat: 'g16', point: 'exact', jog: { mode: 'step', step: 0.05 } },
    done: (v) => v.levelDbm <= v.expectedDbm - 3 && Math.abs(v.azRead - v.start.azRead) < 0.001 && v.elRead !== v.start.elRead,
    show: ['beamwidth', 'beam'],
    introduces: ['beamwidth', 'main-lobe'],
    uses: ['antenna-gain', 'look-angles', 'beacon'],
  },
  {
    id: 'loss',
    title: 'Pointing loss',
    what: 'This step points the dish with Go to predicted. Azimuth and Elevation match Predicted Az and Predicted El, yet the beacon is still a few dB down, because the mount, the motorized stand that turns the dish, is itself about 0.4° off. Expected on-axis, under C/N in 3 kHz, is the level the beacon would reach with the dish pointed exactly at Galaxy 16. Pointing loss is how far Beacon level falls short of Expected on-axis because the dish points off the satellite.',
    do: 'Compare Beacon level with Expected on-axis. Then press Reveal offset in the Pointing box. True offset, under Predicted El, then shows how far the dish really points from Galaxy 16. Reveal offset is a lab-only view, because a real dish cannot know its own true error.',
    after: 'Beacon level is about 4 dB below Expected on-axis, and True offset reads about 0.39°. The pair after sat, in parentheses, is where Galaxy 16 really is. The readouts say the dish points exactly there, but the mount\'s 0.4° error means the dish really points 0.39° away. The readouts are wrong, not the prediction. That 4 dB is the pointing loss. A real station sees only Beacon level, so the station finds the true direction by moving the dish to where Beacon level is highest.',
    setup: { sat: 'g16', point: 'predicted' },
    done: (v, seen) => seen.has('reveal'),
    show: ['expected', 'offset', 'reveal'],
    introduces: ['pointing-loss'],
    uses: ['beacon', 'look-angles'],
  },
  {
    id: 'peak',
    title: 'Peak by hand',
    what: 'This step starts after Go to predicted, with Beacon level about 4 dB below Expected on-axis. Peaking means moving the dish to where Beacon level is highest, one axis at a time. On each axis, step the way Beacon level rises. When one more step makes Beacon level fall, step back once. The 3 dB beamwidth is 0.69°, so steps of 0.05° are fine enough to find the top.',
    do: 'The Step list, under the Hold to move and Step buttons, is already at 0.05°. Peak azimuth first: press ◀ or ▶ on the arrow pad and watch Beacon level until Beacon level stops rising. Then peak elevation the same way with ▲ and ▼, until Beacon level is within 0.3 dB of Expected on-axis.',
    after: 'Beacon level is within 0.3 dB of Expected on-axis. Undoing the mount\'s 0.4° error took about 6 steps in azimuth and 3 to 5 in elevation. The last step or two would gain under 0.3 dB, so the step ends there. Azimuth and Elevation no longer match Predicted Az and Predicted El, because the readouts carry the mount\'s error. Beacon level is what counts.',
    setup: { sat: 'g16', point: 'predicted', jog: { mode: 'step', step: 0.05 } },
    done: (v, seen) => seen.has('jog') && !v.ctlKind && v.levelDbm >= v.expectedDbm - 0.3,
    show: [],
    introduces: ['peaking'],
    uses: ['beamwidth', 'beacon', 'look-angles'],
  },
  {
    id: 'sidelobe',
    title: 'Side lobes',
    what: 'Off the main lobe, a dish still picks up a little signal in weaker lobes called side lobes, the smaller bumps on both sides of the main lobe on the Antenna pattern plot, which shows gain against the angle off the beam center. This step points the dish exactly at Galaxy 16. Lobe check, under Expected on-axis, compares Beacon level with Expected on-axis to say which lobe the dish is on.',
    do: 'Press Go to a side lobe, under Go to predicted in the Pointing box. Then watch the analyzer, Beacon level and Lobe check.',
    after: 'The dish is now about 1.1° off Galaxy 16, on the first side lobe. On the analyzer the beacon is still a small bump above the noise floor. Beacon level is about 21 dB below Expected on-axis, and Lobe check reads side lobe or far off. The status line, in the Auto control box, warns that small moves here would make the side lobe look like a peak. Elevation differs from Predicted El by about 1.35°, more than 1.1°, because the readouts carry the mount\'s error from step 7. The 3 dB circle has left the Daily satellite motion plot, because the beam now points 1.1° away.',
    setup: { sat: 'g16', point: 'exact' },
    done: (v, seen) => seen.has('goSideLobe') && v.arrived && v.lobe === 'side lobe or far off' && v.levelDbm <= v.expectedDbm - 18,
    show: ['lobe', 'sideLobe', 'status', 'pattern'],
    introduces: ['side-lobe'],
    uses: ['main-lobe', 'beacon'],
  },
  {
    id: 'mainlobe',
    title: 'Find the main lobe again',
    what: 'This step starts on the first side lobe, about 1.1° off Galaxy 16 in elevation only. Peaking here only climbs the side lobe. To find the main lobe, scan: move across the lobes and watch Beacon level rise and fall. The main lobe is far stronger than the side lobes on either side, so the strongest point of a wide scan is on the main lobe.',
    do: 'The Step list, under the Hold to move and Step buttons, is already at 0.10°. Press ▲ or ▼ and watch Beacon level and Lobe check. Either way, Beacon level first dips, so keep pressing that arrow. Past the dip, Lobe check can read side lobe or far off for two or three presses as Beacon level climbs. Keep going while Beacon level rises. If Lobe check still reads no signal after 8 presses, press the other arrow and keep going past the side lobe you started on. Getting back to the main lobe that way takes about 20 presses. Then stop where Beacon level is highest, within 0.3 dB of Expected on-axis.',
    after: 'Beacon level climbed about 21 dB, to within 0.3 dB of Expected on-axis, and Lobe check reads main lobe. On the way, Beacon level passed through a deep dip between the side lobe and the main lobe. A scan wide enough to cross the lobes is how a station makes sure the dish is on the main lobe.',
    setup: { sat: 'g16', point: 'sidelobe', jog: { mode: 'step', step: 0.1 } },
    done: (v, seen) => seen.has('jog') && v.lobe === 'main lobe' && v.levelDbm >= v.expectedDbm - 0.3,
    show: [],
    introduces: [],
    uses: ['side-lobe', 'main-lobe', 'peaking', 'beacon'],
  },
  {
    id: 'autopeak',
    title: 'Auto-peak',
    what: 'Auto-peak, in the Auto control box, peaks the dish by itself. The How it works panel, under the analyzer, follows the run with three stage labels, which light up in turn, and plots each stage. First, Spiral search visits points half a beamwidth apart and keeps the strongest. A short pause titled Confirming the strongest point then measures that point again. Next, Refine measures each axis at three points and moves to the top. Last, Peaked means the run is done. Auto-peak pattern sets the search shape: a spiral, or back-and-forth rows (Raster).',
    do: 'Simulation speed, in the Pointing box, is set to Real time here, so you can watch each stage. Press New mispoint, next to Go to predicted, which moves the dish 1.5° off Galaxy 16. Then press Auto-peak and watch the How it works panel. The run takes about 50 seconds. You can ignore Track interval and Time per point until step 14.',
    after: 'The status line reads Peaked, and Beacon level is within 1 dB of Expected on-axis. The search kept its strongest point, so Auto-peak lands on the main lobe, not on a side lobe.',
    setup: { sat: 'g16', point: 'exact' }, // Real time, so the stages can be watched: Learn has no review to replay a run
    done: (v, seen) => seen.has('mispoint') && seen.has('peaked') && v.levelDbm >= v.expectedDbm - 1,
    show: ['mispoint', 'autoPeak', 'scanPattern', 'trackSettings', 'stages'],
    introduces: ['auto-peak'],
    uses: ['peaking', 'main-lobe', 'side-lobe', 'beamwidth'],
  },
  {
    id: 'inclined',
    title: 'Inclined orbits',
    what: 'The satellite is now Galaxy 13, and Simulation speed is already 600×. Galaxy 13\'s operator no longer corrects the orbit\'s tilt. Tilted about 1.8°, Galaxy 13 moves up to 1.95° either side of its average position, seen from Denver. Galaxy 13 traces a long, very thin figure-8 across the sky each day, which shows as a line on the Daily satellite motion plot. The note under the plot names program track and step-track, which the next two steps teach. Galaxy 13\'s beacon is at 11700.5 MHz, and the analyzer is already centered there. The dish starts exactly on Galaxy 13.',
    do: 'Watch Fixed dish would read, under Expected on-axis, which is what a dish left where the dish started would read. The dish does not move here, so Beacon level falls along with Fixed dish would read. Then scroll this column down to Daily satellite motion: the dot has left the circle that shows the 3 dB beamwidth. Restart step plays the step again if you want to watch the dot from the start.',
    after: 'Fixed dish would read falls about 3.5 dB in the first lab hour, 6 seconds on screen. Lobe check soon reads side lobe or far off. Lobe check reads that for anything more than 8 dB down, even on the edge of the main lobe. Beacon level keeps falling until Lobe check reads no signal, then rises and falls as Galaxy 13 crosses the side lobes. A dish on an inclined satellite has to follow the satellite.',
    setup: { sat: 'g13', point: 'exact', rate: 600, fixedRef: true },
    done: (v) => v.lobe === 'side lobe or far off',
    show: ['fixed', 'advice'],
    introduces: ['inclined-orbit'],
    uses: ['geostationary-orbit', 'beamwidth', 'main-lobe', 'look-angles', 'beacon'],
  },
  {
    id: 'program',
    title: 'Program track',
    what: 'Program track turns the dish along the orbit prediction, by the same amounts that Predicted Az and Predicted El change. Program track keeps whatever pointing error the dish has. The dish starts on Galaxy 13 again, but at 600× Galaxy 13 is already moving off. Without Program track, a peak starts to decay as soon as Auto-peak ends, because Galaxy 13 keeps moving. Program track keeps the dish moving with Galaxy 13, so the peak holds.',
    do: 'Tick Program track (follow orbit), under Go to a side lobe, then press Auto-peak, so no time is lost between the peak and the tracking. If Beacon level is more than 1 dB below Expected on-axis after Peaked, press Auto-peak again. Watch Beacon level stay up while Fixed dish would read falls.',
    after: 'Program track holds Beacon level within 1 dB of Expected on-axis while Fixed dish would read falls away. After Auto-peak, Azimuth and Elevation differ from Predicted Az and Predicted El by the mount\'s error, and Program track carries that difference along. Program track needs an accurate orbit prediction.',
    setup: { sat: 'g13', point: 'exact', rate: 600, fixedRef: true },
    done: (v, seen) => seen.has('peaked') && v.program && v.fixedLossDb >= 1 && v.levelDbm >= v.expectedDbm - 1,
    show: ['program'],
    introduces: ['program-track'],
    uses: ['inclined-orbit', 'look-angles', 'peaking', 'auto-peak', 'beacon'],
  },
  {
    id: 'steptrack',
    title: 'Step-track',
    what: 'Step-track keeps the dish peaked from Beacon level alone, with no orbit data. Each cycle measures each axis at three points, moves to the top, then holds until the next cycle starts. Track interval is the time from the start of one cycle to the start of the next. Time per point is how long Step-track measures each point. The dish starts peaked on Galaxy 13, and Program track holds the dish there until you take over with Step-track. Pointing history, in the How it works panel, plots Azimuth, Elevation and Beacon level over time.',
    do: 'Press Step-track, in the Auto control box, then untick Program track. The strip atop Pointing history is orange while measuring, green while holding, and blue (Search) only during Auto-peak. Step-track holds a little over half the time, so the strip is mostly green. The dashed orange line on the Beacon lane is Fixed dish would read. Window, above the plot, counts seconds on screen, so at 600× the 30 s window holds 300 lab minutes. The line under the status line reads Running az/el cycle… at 600×. At this speed that line never shows the wait between cycles, so watch the strip instead.',
    after: 'Step-track kept Beacon level within 1 dB of Expected on-axis. In Pointing history, about 100 lab minutes of the strip, 10 seconds on screen, have filled in mostly green. The Pointing tab has the full page. Press Open the Pointing tab, below.',
    setup: { sat: 'g13', point: 'exact', rate: 600, fixedRef: true, program: true },
    done: (v) => !v.program && v.ctlKind === 'track' && v.cycles >= 3 && v.trackWallS >= 10 && v.waiting && v.levelDbm >= v.expectedDbm - 1,
    show: ['stepTrack', 'nextCycle', 'history', 'cycleNote'],
    introduces: ['step-track'],
    uses: ['inclined-orbit', 'peaking', 'program-track', 'auto-peak'],
    tab: 'pointing',
  },
];
