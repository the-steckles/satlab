// Learn mode: each step sets up a scene, names the keys, and waits until the learner has done it.
import { POINTS } from './settings.js';
import { freqOf } from './markers.js';
import { mulberry32, frontEnd, noiseDbm } from './engine.js';
import { benchInput } from './bench.js';

const F = 1.0312e9; // the practice tone sits off center so finding and centering it are real tasks
const tone = (freqHz, dbm) => ({ tone1: { on: true, freqHz, dbm } });
const off = { tone1: { on: false } };
// Swept until fftspeed teaches FFT, so FFT never shows before it is explained.
const SW = { sweepType: 'swept' };
// Full span with round numbers (20 MHz to 26.5 GHz), so Center and Span show no stray digits.
const FULL = { centerHz: 13.26e9, spanHz: 26.48e9 };
// 100 MHz over 1001 points with a 10 kHz RBW: each point holds 10 RBWs, so Peak, Sample and Average differ.
const WIDE_POINTS = { centerHz: F, spanHz: 100e6, rbwAuto: false, rbwHz: 10e3, refDbm: -30, ...SW };

// One level deep, like BENCH_DEFAULTS.
export const mergeGen = (base, part = {}) =>
  Object.fromEntries(Object.entries(base).map(([k, v]) => [k, typeof v === 'object' ? { ...v, ...part[k] } : part[k] ?? v]));

const idxOf = (f, s) => Math.round(((f - (s.centerHz - s.spanHz / 2)) / s.spanHz) * (POINTS - 1));
const inView = (f, s) => Math.abs(f - s.centerHz) <= s.spanHz / 2;
const binHz = (s) => s.spanHz / (POINTS - 1);

// Highest swept value within ±w points of f; NaN when f is off screen or not swept yet.
export function levelAt(t, s, f, w = 2) {
  if (!inView(f, s)) return NaN;
  const i = idxOf(f, s);
  let m = NaN;
  for (let k = Math.max(0, i - w); k <= Math.min(POINTS - 1, i + w); k++) if (Number.isFinite(t[k]) && (Number.isNaN(m) || t[k] > m)) m = t[k];
  return m;
}

export const floorDb = (t) => { const v = t.filter(Number.isFinite).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : NaN; };

// The latest clean reading from each sweep, last three: PEAK pressed twice on one sweep reads the same data twice,
// and a reading with the tone under 20 dB above the floor is pushed around by the noise.
export const lastReadings = (readings) => {
  const clean = readings.filter((r) => r.aboveFloor >= 20);
  return clean.filter((r, i) => clean[i + 1]?.sweepNo !== r.sweepNo).slice(-3);
};

const markerNear = (st, f, tol) => st.s.markers.some((m) => Math.abs(freqOf(m.idx, st.s) - f) <= tol);
const toneAbove = (st, f) => levelAt(st.traces[0], st.s, f) - floorDb(st.traces[0]);
const t1 = (st) => st.gen.tone1.freqHz;
const signals = (st) => benchInput(st.gen, 0).signals;

function dipped(st) {
  const { s } = st, t = st.traces[0], f1 = t1(st), f2 = f1 + st.gen.tone2.offsetHz;
  const a = idxOf(f1, s), b = idxOf(f2, s);
  if (!inView(f1, s) || !inView(f2, s) || b - a < 2) return false;
  const low = Math.min(levelAt(t, s, f1, 1), levelAt(t, s, f2, 1));
  let min = Infinity;
  for (let i = a + 1; i < b; i++) { if (!Number.isFinite(t[i])) return false; min = Math.min(min, t[i]); }
  return min <= low - 3;
}

// The mixer's intermodulation products (frontEnd adds them after the input signals), all within 3 dB of the mean noise or below.
function imInNoise(st) {
  const sig = signals(st);
  return frontEnd(sig, st.s, st.c).signals.slice(sig.length).every((x) => x.dbm <= noiseDbm(st.s, st.c, -Infinity, x.freqHz) + 3);
}

const L = (id, title, keys, { what, do: act, after }, done, extra = {}) => ({ id, title, keys, what, do: act, after, done, ...extra });

export const LESSONS = [
  L('find', 'Find the tone', ['PEAK'],
    {
      what: 'A spectrum: frequency runs left to right, power (dBm) bottom to top. The top grid line is the Ref level; each square is dB/div high. Above the grid: Atten, the input attenuator; Det, how points are drawn; Tr1, trace 1 (write: redrawn each sweep). Below: Center and Span set the window, Res BW the filter width, VBW a smoothing filter, Sweep the time per pass.',
      do: 'One test tone stands up out of the noise. Press PEAK: it puts Marker 1 on the highest point of the trace. (Auto) after Det means the analyzer chose it; (Swept) after Sweep is how it measures, taught later.',
      after: 'Marker 1 sits on the tone. The readout at the top right gives its frequency and level: about 1.0312 GHz and −30 dBm. The ragged band along the bottom is noise, much of it made inside the analyzer; nothing weaker than it can be seen.',
    },
    (st, seen) => seen.has('peak') && markerNear(st, t1(st), binHz(st.s)),
    { setup: () => ({ s: { centerHz: 1e9, spanHz: 100e6, refDbm: -20, ...SW }, gen: tone(F, -30) }) }),
  L('center', 'Center it', ['MKR→'],
    {
      what: 'The tone sits right of the middle line, so zooming in now would push it off the screen. Center is the frequency at the middle line.',
      do: 'Press MKR→, then Mkr→CF (marker to center frequency); press PEAK first if no marker shows. Clicking the screen also centers there.',
      after: 'Center now equals the marker’s frequency, so the tone and Marker 1 sit on the middle line. Bottom left shows the new Center.',
    },
    (st) => Math.abs(st.s.centerHz - t1(st)) < st.s.spanHz / 20,
    { target: { centerHz: F } }),
  L('zoom', 'Zoom in', ['SPAN'],
    {
      what: 'Span is the width of the frequency window: at 100 MHz each grid column is 10 MHz, so the tone is a thin spike. Res BW (resolution bandwidth) is the width of the filter the analyzer looks through; on Auto it follows the span.',
      do: 'Press SPAN, then Span, and turn the knob down (the arrow keys work too) to 1 MHz or less.',
      after: 'The screen now covers 1 MHz around the same center, so the tone stays in view and looks wider. Res BW followed the span from 1 MHz down to 10 kHz, and the floor fell about 20 dB: a narrower filter lets in less noise.',
    },
    (st) => st.s.spanHz <= 1e6 && inView(t1(st), st.s),
    { setup: () => ({ s: { centerHz: F, spanHz: 100e6, refDbm: -20, ...SW }, gen: tone(F, -30) }), target: { spanHz: 1e6 } }),
  L('ref', 'Reference level', ['PEAK', 'MKR→', 'AMPTD'],
    {
      what: 'This tone is +5 dBm, too strong. After 10 dB of Atten the input mixer sees −5 dBm; the mixer shifts the signal to a fixed intermediate frequency (IF) for filtering. IF OVERLOAD lights above −13 dBm at the mixer, where it starts to distort. The tip is also above the top line, so it can’t be read.',
      do: 'Press PEAK, then MKR→ and Mkr→Ref Lvl: the top line moves to the marker, but Atten 16 dB still leaves −11 dBm at the mixer. Press AMPTD, Ref Level, and raise it to about +10 dBm, watching Atten above the grid.',
      after: 'Ref Level is coupled to Atten: raising it added attenuation (20 dB at +10 dBm), so the mixer now sees −15 dBm and the warning cleared. The tip is under the top line again. The cost is a higher floor, as the next step shows.',
    },
    (st) => levelAt(st.traces[0], st.s, t1(st)) <= st.s.refDbm && !st.overload,
    // Auto Atten tracks Ref Level, which keeps the floor near the bottom line; 30 MHz span (300 kHz RBW) lifts it a division.
    { setup: () => ({ s: { centerHz: F, spanHz: 30e6, refDbm: -30, ...SW }, gen: tone(F, 5) }), target: { refDbm: 10 } }),
  L('atten', 'Attenuation raises the floor', ['AMPTD'],
    {
      what: 'The attenuator sits in front of the mixer and lowers everything that comes in. The analyzer adds its own noise after it, then shows levels corrected for the attenuation. The tone is −30 dBm; Atten is on Auto at 10 dB.',
      do: 'Press AMPTD, then Atten, and turn it up to 30 dB or more. Watch the noise floor, not the tone.',
      after: 'The floor rose dB for dB while the tone held still: the correction lifts the analyzer’s own noise too. #Atten above the grid means a manual setting (# marks any setting taken off Auto). Press Atten Auto/Man to go back to Auto.',
    },
    (st) => !st.s.attenAuto && st.s.attenDb >= 30,
    { setup: () => ({ s: { centerHz: F, spanHz: 1e6, refDbm: -20, ...SW }, gen: tone(F, -30) }), target: { attenAuto: false, attenDb: 30 } }),
  L('overload', 'Overload', ['AMPTD'],
    {
      what: 'Two −5 dBm tones 1 MHz apart reach the mixer at −12 dBm together, so IF OVERLOAD shows. The small tones 1 MHz to either side are not real: the overdriven mixer makes them itself (intermodulation).',
      do: 'Press AMPTD, then Atten, and raise it a step at a time while you watch the side tones. Keep going until they sink into the noise, not just until the warning clears.',
      after: 'Each 1 dB of attenuation dropped the false tones 2 dB and left the real ones in place: that is how you tell them apart. They stayed false all the way down; a clean screen has none above the floor. Atten Auto/Man returns to Auto.',
    },
    (st, seen) => seen.has('overload') && imInNoise(st),
    // 10 MHz span (100 kHz RBW) and Ref −4 dBm put the floor a division up with the −5 dBm tones just under the top line.
    { setup: () => ({ s: { centerHz: F + 0.5e6, spanHz: 10e6, refDbm: -4, ...SW }, gen: { ...tone(F, -5), tone2: { on: true, offsetHz: 1e6, dbm: -5 } } }), target: { attenAuto: false, attenDb: 26 } }),
  L('preamp', 'Preamp', ['AMPTD', 'PEAK'],
    {
      what: 'A −112 dBm tone sits at the center, below the noise. The noise figure says how much noise the analyzer adds: about 24 dB here. A preamp is a low-noise amplifier at the input with 20 dB of gain and a noise figure of about 9 dB.',
      do: 'Press AMPTD, then Preamp, to turn it on. Then press PEAK to read the tone.',
      after: 'PA On shows above the grid. The floor dropped about 15 dB and the tone came out, reading about −112 dBm. Levels are shown as they are at the input, so the preamp’s gain does not change the readings, only the noise.',
    },
    (st, seen) => st.s.preamp && seen.has('peak') && markerNear(st, t1(st), 2 * binHz(st.s)) && toneAbove(st, t1(st)) >= 6,
    { setup: () => ({ s: { centerHz: F, spanHz: 100e3, refDbm: -60, ...SW }, gen: tone(F, -112) }), target: { preamp: true } }),
  L('rbw', 'RBW sets the noise floor', ['BW'],
    {
      what: 'Noise is spread over all frequencies, so the noise power through the Res BW filter is proportional to its width. A steady tone fits inside any width. Res BW is 10 kHz (Auto).',
      do: 'Press BW, then Res BW, and turn the knob down to 1 kHz or less. Watch the floor, then the Sweep time below the grid.',
      after: 'The floor fell 10 dB for each tenth of RBW while the tone stayed at −40 dBm. The sweep took 100× longer (25 ms to 2.5 s): a narrow filter needs time to respond. #Res BW marks a manual RBW; press Res BW Auto/Man to go back to Auto.',
    },
    (st) => st.c.rbwHz <= st.start.rbwHz / 10,
    { setup: () => ({ s: { centerHz: F, spanHz: 1e6, refDbm: -30, ...SW }, gen: tone(F, -40) }), target: { rbwAuto: false, rbwHz: 1e3 } }),
  L('resolve', 'RBW resolves close tones', ['BW', 'PEAK'],
    {
      what: 'Two −30 dBm tones 20 kHz apart. The 30 kHz Res BW filter is wider than the gap, so their responses merge into one hump.',
      do: 'Press BW, then Res BW, and lower it until a dip shows between two peaks. Then press PEAK, and Next Peak to hop to the other tone.',
      after: 'At 10 kHz or less there are two peaks: to tell two signals apart, the RBW must be narrower than their spacing. The narrower filter also lowered the floor. Next Peak moves the marker to the next lower peak. Press Res BW Auto/Man to go back to Auto.',
    },
    (st, seen) => dipped(st) && seen.has('nextPeak') && [t1(st), t1(st) + st.gen.tone2.offsetHz].some((f) => markerNear(st, f, 2 * binHz(st.s))),
    { setup: () => ({ s: { centerHz: F + 10e3, spanHz: 200e3, rbwAuto: false, rbwHz: 30e3, refDbm: -20, ...SW }, gen: { ...tone(F, -30), tone2: { on: true, offsetHz: 20e3, dbm: -30 } } }), target: { rbwHz: 10e3 } }),
  L('sweep', 'Sweep time', ['PEAK', 'SWEEP'],
    {
      what: 'Sweep is the time to cross the screen once. At each frequency the RBW filter needs time to fill, about 1/RBW, so a narrow RBW needs a slow sweep. Auto sets just enough: 25 ms here.',
      do: 'Press PEAK and note the level. Then press SWEEP, Sweep Time, and type 1 ms on the keypad (1, then ms). Read the marker again.',
      after: 'MEAS UNCAL (uncalibrated) lit and the tone reads about 6.5 dB low and looks wider: the sweep raced past before the filter filled. Never trust a reading under UNCAL. Press Sweep Time Auto/Man to go back to Auto.',
    },
    (st, seen) => seen.has('uncal') && st.c.uncal && markerNear(st, t1(st), 2 * binHz(st.s)),
    { setup: () => ({ s: { centerHz: F, spanHz: 1e6, refDbm: -20, ...SW }, gen: tone(F, -30) }), target: { sweepAuto: false, sweepS: 1e-3 } }),
  L('vbw', 'VBW smooths', ['BW'],
    {
      what: 'VBW (video bandwidth) smooths the measured level before Det picks the points to draw: it averages out the ups and downs. The ragged noise band is random readings; the tone is steady.',
      do: 'Press BW, then Video BW, and turn it down to 1/30 of the Res BW or less (300 Hz or below).',
      after: 'The noise band shrank to a thin line near its average while the tone kept its level. The sweep grew from 25 ms to about 0.8 s: a narrow smoothing filter needs time to settle at each point.',
    },
    (st) => st.c.vbwHz <= st.c.rbwHz / 30,
    { setup: () => ({ s: { centerHz: F, spanHz: 1e6, refDbm: -20, ...SW }, gen: tone(F, -30) }), target: { vbwAuto: false, vbwHz: 300 } }),
  L('detectors', 'Detectors', ['DET'],
    {
      what: 'The screen has 1001 points. At 100 MHz span each point covers 100 kHz, 10 RBW-widths, so the analyzer gets many readings per point; the detector picks which to draw. The −40 dBm tone sits halfway between two points.',
      do: 'Peak is on. Press DET, then Sample, and wait for one full sweep; then Average, and wait again. (Normal, the Auto choice, draws like Peak on signals and alternates high and low readings on noise.)',
      after: 'Peak drew each point’s highest reading, so the tone shows. Sample took one reading at the point’s center and missed the tone. Average drew the mean across the point, which spread the tone out: about 13 dB low. Find signals with Peak or Normal.',
    },
    (st, seen) => seen.has('sweep:det:sample') && seen.has('sweep:det:average'),
    { setup: () => ({ s: { ...WIDE_POINTS, detector: 'peak' }, gen: tone(F + 50e3, -40) }), target: { detector: 'average' } }),
  L('avgtype', 'Log versus power averaging', ['AMPTD', 'DET'],
    {
      what: 'The Average detector is on and only noise is in view. Averaging in dB (Log) reads noise about 2.5 dB under its true power, because noise’s deep dips pull a dB average down. Power averaging gives the true power.',
      do: 'Press AMPTD, then dB/div, and set 2 dB, so 2.5 dB is more than a square. Then press DET, Avg Type until it reads Log, and wait for a sweep; press it again for Power and wait again.',
      after: 'The floor rose about 2.5 dB going from Log to Power; Det Avg Log or Det Avg Pwr above the grid shows which. A steady tone reads the same in both: only noise differs. Channel power and noise readings need Power.',
    },
    (st, seen) => ['log', 'power'].every((t) => [1, 2].some((d) => seen.has(`sweep:avg:${t}:${d}dB`))),
    { setup: () => ({ s: { ...WIDE_POINTS, refDbm: -90, detector: 'average' }, gen: off }), target: { dbPerDiv: 2, avgType: 'power' } }),
  L('burst', 'Catch a burst', ['TRACE'],
    {
      what: 'A −40 dBm burst flashes near 990 MHz for 50 ms every 4 s. Clear/Write redraws the trace every sweep, so the burst is gone a moment after it shows.',
      do: 'Press TRACE, then Max Hold, and wait a few seconds for the burst.',
      after: 'Max Hold keeps the highest value each point has seen, so the burst stays on screen. It also keeps the noise’s highest peaks, so the floor creeps up several dB: that is not a real change. Clear/Write goes back to live.',
    },
    (st) => {
      const k = st.s.traces.findIndex((t) => t.show && t.mode === 'max');
      return k >= 0 && levelAt(st.traces[k], st.s, st.gen.burst.freqHz) >= floorDb(st.traces[0]) + 10;
    },
    { setup: () => ({ s: { centerHz: 1e9, spanHz: 100e6, refDbm: -20, ...SW }, gen: { ...tone(F, -30), burst: { on: true } } })}),
  L('markers', 'Delta and noise markers', ['PEAK', 'MKR'],
    {
      what: 'A Delta marker reads one point against a reference point (1R). A Noise marker reads noise as power per hertz (dBm/Hz), so its reading doesn’t change with the RBW.',
      do: 'Press PEAK. Press MKR, then Delta: Δ1 starts on 1R at 0 Hz, 0 dB; turn the knob to move it. Press Marker 2, turn it well off the tone onto the noise, then press Noise. Off removes the selected marker.',
      after: 'Δ1 read its distance and level below the tone. Marker 2 reads about −140 dBm/Hz. A noise marker forces Det Avg Pwr (Noise Mkr): averaged power, the true noise. Many analyzers keep Noise under a Marker Function key.',
    },
    (st) => {
      const tones = signals(st).filter((x) => x.kind === 'cw'), m = st.s.markers;
      return m.some((x) => x.mode === 'delta' && x.idx !== x.refIdx)
        && m.some((x) => x.mode === 'noise' && tones.every((t) => Math.abs(freqOf(x.idx, st.s) - t.freqHz) >= 5 * st.c.rbwHz));
    },
    // Its own setup, so the burst step's Max Hold doesn't carry over and lift the noise reading.
    { setup: () => ({ s: { centerHz: F, spanHz: 1e6, refDbm: -20, ...SW }, gen: tone(F, -30) }) }),
  L('chpower', 'Channel power', ['MEAS', 'PEAK'],
    {
      what: 'A 1 Msym/s carrier: it sends one million symbols (data states) a second. Its filter adds a 20% roll-off, so it is flat-topped and about 1.2 × 1 MHz wide. Its power is spread over that width. VBW is set low so readings hold still.',
      do: 'Press MEAS, then Channel Power, then Channel BW, and type 1.2 MHz. Then press PEAK and compare the marker with Ch Pwr.',
      after: 'Ch Pwr adds up all the power in the shaded Ch BW band: about −30 dBm, the carrier’s total. The marker reads only one RBW’s slice, about 15 dB lower. Channel power forces Det Avg Pwr (Ch Pwr) so it adds up true power.',
    },
    (st, seen) => seen.has('peak') && !!st.s.meas && Math.abs(st.s.meas.bwHz - 1.2 * st.gen.carrier.symbolRateHz) <= 0.24 * st.gen.carrier.symbolRateHz,
    // VBW 300 Hz: a 30 kHz RBW point is then the mean of about 100 readings, so PEAK finds the level, not one noise spike.
    { setup: () => ({ s: { centerHz: 1.01e9, spanHz: 5e6, refDbm: -20, vbwAuto: false, vbwHz: 300, ...SW }, gen: { ...off, carrier: { on: true } } }), target: { meas: { bwHz: 1.2e6 } } }),
  L('fftspeed', 'Swept versus FFT speed', ['SWEEP'],
    {
      what: 'Swept moves one narrow filter across the span: at 100 Hz RBW that takes 25 s here. FFT captures a slice of spectrum at once and computes every point from it, in about 20 ms. So at narrow RBWs Auto picks FFT. The screen caps a sweep at 10 s; a note shows the real time.',
      do: 'Press SWEEP, then Sweep Type, to switch to Swept, and watch it for at least 3 s. Press Sweep Type again for FFT.',
      after: 'Same RBW and floor, about 1000× faster. The catch: in this lab one capture sees only about 70 dB below its strongest signal. Real analyzers narrow the capture to protect weak signals; this one doesn’t, so the next step shows that limit. Try Single (one sweep, then stop) and Continuous.',
    },
    (st, seen) => st.sweptS >= 3 && st.c.type === 'fft' && seen.has('sweep:type:fft'),
    // −50 dBm: the FFT floor (70 dB under the tone) matches the swept floor, so only the speed changes.
    { setup: () => ({ s: { centerHz: F, spanHz: 100e3, rbwAuto: false, rbwHz: 100, refDbm: -40 }, gen: tone(F, -50) }) }),
  L('fftweak', 'FFT hides a weak neighbor', ['SWEEP', 'MKR'],
    {
      what: 'This FFT capture holds a −30 dBm carrier, so its floor sits about 70 dB below that, near −100 dBm. A −94 dBm tone 3 MHz above the carrier is buried in it.',
      do: 'Press SWEEP, then Sweep Type until it reads Swept, and wait for the sweep to pass 1.003 GHz. Then press MKR, Mkr Freq, and type 1003 MHz to put Marker 1 on the weak tone.',
      after: 'Swept has no such limit: its floor is the analyzer’s own noise, about 10 dB lower, so the tone shows. When a strong and a weak signal share the screen, check in Swept, or narrow the span to leave the strong one out.',
    },
    (st, seen) => (seen.has('type:fft') || st.start.type === 'fft') && seen.has('type:swept') && st.c.type === 'swept' && markerNear(st, t1(st), binHz(st.s)),
    { setup: () => ({ s: { centerHz: 1e9, spanHz: 10e6, rbwAuto: false, rbwHz: 1e3, vbwAuto: false, vbwHz: 1e3, refDbm: -30 }, gen: { ...tone(1.003e9, -94), carrier: { on: true, freqHz: 1e9, dbm: -30 } } }) }),
  L('search', 'Job: wide search', ['FREQ', 'BW', 'PEAK'],
    {
      what: 'Job: a −75 dBm tone is somewhere between 0.5 and 2.5 GHz. At full span the Res BW is 3 MHz, so the floor is near −75 dBm and the tone is lost in it.',
      do: 'Press FREQ, set Start 0.5 GHz and Stop 2.5 GHz. Then press BW, Res BW, and lower it (to about 30 kHz) until the tone stands out. Then press PEAK.',
      after: 'Found it. Each tenth of RBW lowered the floor 10 dB but made the sweep 100× slower (about 6 s at 30 kHz): you trade sweep time for sensitivity. Narrow the band first so the slow sweep covers less.',
    },
    // within 100 kHz, or on the tone's own point when a point is wider than that
    (st) => markerNear(st, t1(st), Math.max(100e3, binHz(st.s))),
    // A new place on each visit; main passes the visit number as the seed, so tests can pin it.
    { setup: (st, seed = 1) => ({ s: { ...FULL, refDbm: -20 }, gen: tone(Math.round(0.5e9 + mulberry32(seed)() * 2e9), -75) }), target: { centerHz: 1.5e9, spanHz: 2e9, rbwAuto: false, rbwHz: 30e3 } }),
  L('cw', 'Job: CW power measurement', ['FREQ', 'SPAN', 'PEAK'],
    {
      what: 'Job: measure the tone at 1234.5 MHz to within 0.5 dB. At full span it is only about 7 dB above the noise, and the higher bands are noisier still, so PEAK would find noise. Noise also adds to the tone, so each reading lands somewhere different.',
      do: 'Press SPAN, Span, and type 100 MHz, then FREQ, Center, 1234.5 MHz (at full span Center can’t move). Press PEAK on a few sweeps: the readings wander by a dB or more, up and down. Then set Span to 1 MHz and press PEAK once a sweep until three agree within 0.5 dB, with no UNCAL or OVERLOAD.',
      after: 'Three readings from three sweeps agree: the tone is −67.5 dBm. Each narrower span brought a narrower RBW and less noise; at 100 MHz the noise added to the tone and moved the readings. Trust a level when repeats agree and the tone is well clear of the noise.',
    },
    (st) => {
      const r = lastReadings(st.readings), dbm = r.map((x) => x.dbm);
      return r.length === 3 && r.every((x) => Math.abs(x.hz - t1(st)) <= 2 * x.binHz) && Math.max(...dbm) - Math.min(...dbm) <= 0.5
        && toneAbove(st, t1(st)) >= 20 && !st.c.uncal && !st.overload;
    },
    // Noise at 1234.5 MHz in the 3 MHz auto RBW, Atten 10 dB: −174 + 24 (NF) + 10 + 10·log10(1.065 × 3e6) = −75.0 dBm.
    // A −67.5 dBm tone is 7.5 dB above it; at 100 MHz span (1 MHz RBW) 12 dB, so readings jump; at 1 MHz span (10 kHz RBW) 32 dB, steady.
    {
      setup: () => ({ s: { ...FULL, refDbm: -40 }, gen: tone(1.2345e9, -67.5) }), target: { centerHz: 1.2345e9, spanHz: 1e6 },
      hint: 'Readings restart: clear the UNCAL or OVERLOAD warning first.',
      // The reading counter main shows under the step; it names the 20 dB rule, so three agreeing readings never look like a pass when they aren't.
      progress: (st) => {
        const d = lastReadings(st.readings).map((x) => x.dbm), up = toneAbove(st, t1(st));
        return `Readings: ${d.length} of 3${d.length > 1 ? `, spread ${(Math.max(...d) - Math.min(...d)).toFixed(1)} dB` : ''}`
          + (up < 20 ? ` · the tone is only ${Math.round(up)} dB above the floor; it needs 20` : '');
      },
    }),
  L('watch', 'Job: transponder watch', ['TRACE'],
    {
      what: 'Job: watch a carrier for changes. You need a live trace, a frozen normal to compare with, and a record of anything brief. TRACE’s Trace 1, 2 and 3 keys pick which trace the other keys set.',
      do: 'Leave Trace 1 on Clear/Write. Press TRACE, Trace 2, set Avg Count to 20, choose Average, and once Avg 20/20 shows above the grid, choose View (freeze). Then Trace 3, Max Hold. Show/Hide hides or shows a trace.',
      after: 'Trace 2 is the averaged normal, frozen; Trace 1 is live; Trace 3 keeps anything brief. Max Hold sits about 10 dB above the normal because it keeps noise peaks, so judge a drop against Trace 2. Freezing Trace 2 restarts the other traces, so set Max Hold after it. The Watch tab has five carriers.',
    },
    (st) => st.s.traces[1].mode === 'view' && st.frozenAvgSweeps[1] >= 10 && st.s.traces[2].show && st.s.traces[2].mode === 'max',
    { setup: () => ({ s: { centerHz: 1.01e9, spanHz: 5e6, refDbm: -20 }, gen: { ...off, carrier: { on: true } } }), tab: 'watch' }),
  L('flow', 'Job: signal flow', [],
    {
      what: 'Job: on the Station tab you follow a test tone through a ground station and read its level at each test point to find the faulty part. You have used every analyzer key it needs but one, Ref Lvl Offset, below.',
      do: 'Open the Station tab. Some cables carry 15 V DC to the LNA: check with the meter and fit a DC block first. At the HPA coupler’s −40 dB sample port, set AMPTD, Ref Lvl Offset to 40 dB so the screen reads the HPA’s real power.',
      after: 'The Station tab has the rest: the DC hazard, the meter, the coupler ports and the offset. Use the button below to go there.',
    },
    () => true,
    { tab: 'station' }),
];
