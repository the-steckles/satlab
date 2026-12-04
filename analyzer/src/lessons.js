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

// A Channel Power sweep finished at about this width (within 5%).
const chSwept = (seen, bwHz) => [...seen].some((e) => e.startsWith('sweep:chbw:') && Math.abs(Number(e.slice(11)) - bwHz) <= 0.05 * bwHz);

// The Delta pair spans the carrier's 3 dB bandwidth: about one symbol rate apart, both points about 3 dB under the flat top.
function delta3dB(st) {
  const m = st.s.markers.find((x) => x.mode === 'delta'), car = st.gen.carrier, t = st.traces[0];
  if (!m) return false;
  const top = floorDb(t.slice(idxOf(car.freqHz - 0.3 * car.symbolRateHz, st.s), idxOf(car.freqHz + 0.3 * car.symbolRateHz, st.s)));
  return Math.abs(Math.abs(freqOf(m.idx, st.s) - freqOf(m.refIdx, st.s)) - car.symbolRateHz) <= 0.1 * car.symbolRateHz
    // ±1.5 dB: the learner reads from the PEAK spike, about 1 dB over the flat top, and the reading jitters by about 1 dB.
    && [m.idx, m.refIdx].every((i) => Math.abs(t[i] - (top - 3)) <= 1.5);
}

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
  return min <= low - 6; // Next Pk Left/Right need a 6 dB excursion to see two peaks
}

// The mixer's intermodulation products (frontEnd adds them after the input signals), all within 3 dB of the mean noise or below.
function imInNoise(st) {
  const sig = signals(st);
  return frontEnd(sig, st.s, st.c).signals.slice(sig.length).every((x) => x.dbm <= noiseDbm(st.s, st.c, -Infinity, x.freqHz) + 3);
}

// The concepts each step introduces and uses (ids from lib/concepts.js). lib/concepts.test.js walks them in order.
const T = (introduces, uses) => ({ introduces: introduces ? introduces.split(' ') : [], uses: uses.split(' ') });
const TAGS = {
  find: T('spectrum trace test-tone noise-floor marker peak-search', 'frequency power-db signal noise'),
  center: T('center-frequency', 'marker peak-search frequency'),
  zoom: T('filter span rbw auto-setting step-keys','center-frequency noise-floor test-tone'),
  ref: T('reference-level attenuation mixer overload', 'marker peak-search power-db noise-floor'),
  atten: T('manual-setting', 'attenuation noise-floor auto-setting test-tone'),
  overload: T('intermodulation', 'attenuation mixer overload noise-floor manual-setting test-tone'),
  preamp: T('gain noise-figure preamp', 'noise-floor marker peak-search test-tone'),
  rbw: T('sweep-time', 'rbw filter noise-floor manual-setting auto-setting'),
  resolve: T('next-peak', 'rbw filter marker peak-search noise-floor manual-setting'),
  sweep: T('uncal', 'sweep-time rbw filter marker peak-search manual-setting'),
  vbw: T('vbw', 'rbw filter sweep-time noise-floor'),
  detectors: T('detector display-point', 'span rbw peak-search test-tone auto-setting noise-floor'),
  avgtype: T('log-power-average db-per-div', 'detector noise-floor'),
  burst: T('burst trace-mode max-hold', 'trace noise-floor'),
  markers: T('delta-marker noise-marker', 'marker peak-search rbw detector log-power-average noise-floor display-point step-keys'),
  chpower: T('carrier symbol-rate roll-off channel-power occupied-bandwidth','vbw detector log-power-average marker peak-search filter rbw manual-setting'),
  bw3db: T('3db-bandwidth cn', 'carrier symbol-rate roll-off occupied-bandwidth channel-power noise-floor marker peak-search delta-marker step-keys'),
  fftspeed: T('fft', 'sweep-time rbw noise-floor spectrum filter span auto-setting'),
  fftweak: T('', 'fft carrier noise-floor marker test-tone'),
  search: T('start-stop', 'span rbw sweep-time noise-floor peak-search'),
  cw: T('', 'span center-frequency rbw noise-floor uncal overload marker peak-search'),
  watch: T('trace-average', 'trace trace-mode max-hold carrier noise-floor'),
  flow: T('lna hpa coupler ref-level-offset', 'reference-level power-db test-tone'),
};

const L = (id, title, keys, { what, do: act, after }, done, extra = {}) => ({ id, title, keys, what, do: act, after, done, ...TAGS[id], ...extra });

// Where things are, in the words every step uses, so the learner always hears the same place named the same way.
const SK = 'in the softkeys beside the analyzer screen (below it on a phone)';

// spots: the analyzer-screen labels a step talks about, outlined on screen (ids from screen.js SPOT_IDS).
export const LESSONS = [
  L('find', 'Find the tone', ['PEAK'],
    {
      what: 'The large dark plot at the top-left of the page is the analyzer screen. The yellow line across it is the trace: the power the analyzer measured at each frequency. A plot of power against frequency like this one is called a spectrum. Frequency runs from left to right, as the labels along the bottom edge of the plot show. Power runs from bottom to top, and the numbers down the left edge of the plot are power levels in dBm. The tall spike right of the center of the analyzer screen is a test tone, a steady signal at one frequency. The ragged band near −80 dBm is the noise floor.',
      do: 'Press the PEAK key. The keys a step uses are outlined in yellow on the front panel at the far right of the page. White outlines on the analyzer screen mark the labels a step talks about. PEAK runs a peak search: it puts Marker 1, a small diamond, on the highest point of the trace.',
      after: 'Marker 1 sits on the tip of the tone. The marker readout, in yellow at the top-right of the analyzer screen, gives the marker’s frequency and level: about 1.031 GHz and −30 dBm. The noise floor is noise, much of it made inside the analyzer itself, and a signal weaker than the noise floor cannot be seen. The ▶ marks the active marker in the readout, and the line above the softkeys shows the setting the knob and keypad change. The labels at the top-left and along the bottom of the analyzer screen show the settings. Later steps explain each label as you use it.',
    },
    (st, seen) => seen.has('peak') && markerNear(st, t1(st), binHz(st.s)),
    { setup: () => ({ s: { centerHz: 1e9, spanHz: 100e6, refDbm: -20, ...SW }, gen: tone(F, -30) }), spots: ['amp', 'freq', 'readout'] }),
  L('center', 'Center it', ['MKR→'],
    {
      what: 'The tone sits to the right of the center of the analyzer screen. The center is the vertical line halfway across the plot, outlined in white. Zooming in narrows the view around that center line, so zooming now would push the tone off the screen. The Center label, at the bottom-left of the analyzer screen, shows the frequency at the center line: 1.00000 GHz.',
      do: `Press the MKR→ key. Then press the Mkr→CF softkey, ${SK}. Mkr→CF means marker to center frequency. If no marker shows, press PEAK first. Clicking on the analyzer screen also moves the center to the frequency you click.`,
      after: 'The Center label, at the bottom-left of the analyzer screen, now shows about 1.031 GHz, the marker’s frequency. The tone and Marker 1 now sit on the center line of the analyzer screen.',
    },
    (st) => Math.abs(st.s.centerHz - t1(st)) < st.s.spanHz / 20,
    { target: { centerHz: F }, spots: ['centerline', 'center'] }),
  L('zoom', 'Zoom in', ['SPAN'],
    {
      what: 'The Span label, at the bottom-right of the analyzer screen, shows the width of the frequency window: 100 MHz. At 100 MHz each of the ten columns of the plot is 10 MHz wide, so the tone is a thin spike. The Res BW label, at the bottom-left of the analyzer screen under Center, shows the resolution bandwidth: 1 MHz. A filter passes a band of frequencies and blocks the frequencies outside that band. The resolution bandwidth is the width of the filter the analyzer looks through. Res BW is on Auto, which you can tell because no # sign stands in front of Res BW. On Auto, the Res BW follows the span.',
      do: `Press the SPAN key. Then press the Span softkey, ${SK}. Press ▼, the step key just below the knob (the round dial on the front panel), until the Span label shows 1 MHz. Each press takes one big step: 50, 20, 10, 5, 2, 1 MHz. Turning the knob changes the span in finer steps. To turn the knob, scroll the mouse wheel over the knob or drag the knob up or down. The up and down arrow keys on your keyboard turn the knob too.`,
      after: 'The Span label now shows 1 MHz, so the analyzer screen covers 1 MHz around the same center. The tone stayed in view and looks wider. The Res BW label followed the span from 1 MHz down to 10 kHz. The noise floor fell about 20 dB, because a narrower filter lets in less noise.',
    },
    (st) => st.s.spanHz <= 1e6 && inView(t1(st), st.s),
    { setup: () => ({ s: { centerHz: F, spanHz: 100e6, refDbm: -20, ...SW }, gen: tone(F, -30) }), target: { spanHz: 1e6 }, spots: ['span', 'rbw'] }),
  L('ref', 'Reference level', ['PEAK', 'MKR→', 'AMPTD'],
    {
      what: 'This +5 dBm tone is too strong. The tone’s tip is above the top of the plot, so the tip can’t be seen. The Ref label, at the top-left of the analyzer screen, shows the reference level, the power at the top line: −30 dBm. Next to it, the Atten label shows the input attenuator: 10 dB. The attenuator lowers the signal before the mixer, the first stage inside the analyzer, so the mixer sees −5 dBm. Above −13 dBm the mixer starts to distort, so the IF OVERLOAD warning (IF: intermediate frequency, a lower frequency the analyzer converts the signal to) shows in orange at the top-left inside the plot.',
      do: `Press PEAK, then the MKR→ key, then the Mkr→Ref Lvl softkey, ${SK}. The top line of the plot moves to the marker’s level. The Atten label now shows 16 dB, which still leaves −11 dBm at the mixer, so the warning stays. Then press AMPTD, then the Ref Level softkey, and turn the knob up, 1 dB a click, to about +10 dBm while you watch the Atten label.`,
      after: 'No reading can be trusted while IF OVERLOAD shows. The reference level is coupled to the attenuator. Raising the reference level raised the attenuation too. When the Atten label reached 18 dB, at about +7 dBm, the mixer saw −13 dBm, the limit, so the IF OVERLOAD warning cleared. Go on to +10 dBm for 20 dB and a little margin. The tip of the tone is under the top line again. The cost is a higher noise floor, as the next step shows.',
    },
    (st) => levelAt(st.traces[0], st.s, t1(st)) <= st.s.refDbm && !st.overload,
    // Auto Atten tracks Ref Level, which keeps the floor near the bottom line; 30 MHz span (300 kHz RBW) lifts it a division.
    { setup: () => ({ s: { centerHz: F, spanHz: 30e6, refDbm: -30, ...SW }, gen: tone(F, 5) }), target: { refDbm: 10 }, spots: ['ref', 'atten', 'notes'] }),
  L('atten', 'Attenuation raises the noise floor', ['AMPTD'],
    {
      what: 'The Atten label, at the top-left of the analyzer screen, shows 10 dB, set on Auto. The attenuator sits in front of the mixer and lowers everything that comes in. The analyzer adds its own noise after the attenuator. The analyzer then shows every level corrected for the attenuation, so the tone still reads its true −30 dBm. The noise floor is the ragged band near the bottom of the plot.',
      do: `Press AMPTD, then the Atten softkey, ${SK}. Turn the knob up to 30 dB or more. Watch the noise floor, not the tone.`,
      after: `The noise floor rose dB for dB with the attenuation while the tone held still. The correction that keeps the tone at −30 dBm lifts the analyzer’s own noise too. The Atten label now shows #Atten. The # sign marks any setting you took off Auto. To go back to Auto, press the Atten Auto/Man softkey, ${SK}.`,
    },
    (st) => !st.s.attenAuto && st.s.attenDb >= 30,
    { setup: () => ({ s: { centerHz: F, spanHz: 1e6, refDbm: -20, ...SW }, gen: tone(F, -30) }), target: { attenAuto: false, attenDb: 30 }, spots: ['atten'] }),
  L('overload', 'Overload', ['AMPTD'],
    {
      what: 'Two −5 dBm tones sit 1 MHz apart, and together the two tones carry −2 dBm. The Atten label, at the top-left of the analyzer screen, shows 10 dB, so the mixer sees −12 dBm. That is too much, so the IF OVERLOAD warning shows in orange at the top-left inside the plot. The two small tones 1 MHz to either side of the pair are not real. The overdriven mixer makes the small tones itself. Tones made inside the mixer this way are called intermodulation.',
      do: `Press AMPTD, then the Atten softkey, ${SK}. Raise the attenuation one step at a time while you watch the two small side tones. Keep going until the side tones sink into the noise floor, not just until the warning clears.`,
      after: `Each 1 dB of attenuation dropped the false side tones by 2 dB and left the real tones in place. That difference is how you tell false tones from real ones. The side tones were never real. With enough attenuation, none show above the noise floor. To go back to Auto, press the Atten Auto/Man softkey, ${SK}. The Mixer Lab, linked below, shows more about mixers and intermodulation.`,
    },
    (st, seen) => seen.has('overload') && imInNoise(st),
    // 10 MHz span (100 kHz RBW) and Ref −4 dBm put the floor a division up with the −5 dBm tones just under the top line.
    {
      setup: () => ({ s: { centerHz: F + 0.5e6, spanHz: 10e6, refDbm: -4, ...SW }, gen: { ...tone(F, -5), tone2: { on: true, offsetHz: 1e6, dbm: -5 } } }), target: { attenAuto: false, attenDb: 26 },
      spots: ['notes', 'atten'], see: { href: '/mixers/', text: 'More on mixers and intermodulation: Mixer Lab' },
    }),
  L('preamp', 'Preamp', ['AMPTD', 'PEAK'],
    {
      what: 'A −112 dBm tone sits at the center of the analyzer screen, hidden below the noise floor. The noise figure is a number for how much noise a piece of equipment adds to a signal. This analyzer has a noise figure of about 24 dB, so most of the noise floor is noise the analyzer makes itself. An amplifier makes a signal stronger, and the amplifier’s gain says by how many dB. A preamp is a low-noise amplifier at the analyzer’s input. This preamp has 20 dB of gain and a noise figure of about 9 dB.',
      do: `Press AMPTD, then the Preamp softkey, ${SK}, to turn the preamp on. The thin white vertical line moving across the plot is the sweep line, which shows how far the sweep has reached. Turning the preamp on restarts the sweep. Wait for the sweep line to cross the whole plot, then press PEAK to read the tone.`,
      after: 'PA On now shows in the line of labels at the top-left of the analyzer screen. The noise floor dropped about 15 dB, and the tone came out. The marker readout, at the top-right of the analyzer screen, shows about −112 dBm. The analyzer shows levels as they are at its input, so the preamp’s gain does not change the readings. The preamp lowered only the noise floor.',
    },
    // Noise moves the tip's highest point a few screen points, so allow half the Res BW as well as 2 points.
    (st, seen) => st.s.preamp && seen.has('peak') && markerNear(st, t1(st), Math.max(2 * binHz(st.s), st.c.rbwHz / 2)) && toneAbove(st, t1(st)) >= 6,
    { setup: () => ({ s: { centerHz: F, spanHz: 100e3, refDbm: -60, ...SW }, gen: tone(F, -112) }), target: { preamp: true }, spots: ['pa', 'readout'] }),
  L('rbw', 'RBW sets the noise floor', ['BW'],
    {
      what: 'The Res BW label, at the bottom-left of the analyzer screen, shows 10 kHz, set on Auto. Noise is spread evenly over all frequencies, so the noise power that passes the resolution bandwidth filter grows with the filter’s width. The tone at the center of the analyzer screen is a single steady frequency, so the tone fits inside any filter width. The noise floor is the ragged band near the bottom of the plot.',
      do: `Press BW, then the Res BW softkey, ${SK}. Turn the knob down to 1 kHz or less, then wait for one full sweep (about 2.5 s) to redraw before you read the drop. If you go down to 300 Hz, an orange Real sweep note appears, which step 18 explains. Watch the noise floor first. Then watch the Sweep label, at the bottom-right of the analyzer screen. The Sweep label shows how long one pass across the screen takes.`,
      after: `The noise floor fell 10 dB each time the Res BW became ten times narrower, while the tone stayed at −40 dBm. The Sweep label went from 25 ms to 2.5 s, 100 times longer, because a narrow filter needs time to respond. The sweep line now crawls across the plot. The Res BW label now shows #Res BW, which marks a manual setting. To go back to Auto, press the Res BW Auto/Man softkey, ${SK}.`,
    },
    (st) => st.c.rbwHz <= st.start.rbwHz / 10,
    { setup: () => ({ s: { centerHz: F, spanHz: 1e6, refDbm: -30, ...SW }, gen: tone(F, -40) }), target: { rbwAuto: false, rbwHz: 1e3 }, spots: ['rbw', 'sweep'] }),
  L('resolve', 'RBW resolves close tones', ['BW', 'PEAK'],
    {
      what: 'Two −30 dBm tones sit 20 kHz apart, one each side of the center of the analyzer screen. The Res BW label, at the bottom-left of the analyzer screen, shows #Res BW 30 kHz, set by hand. The 30 kHz filter is wider than the 20 kHz gap between the tones, so the responses of the two tones merge into one hump.',
      do: `Press BW, then the Res BW softkey, and turn the knob down one step, to 10 kHz. A dip now shows between two peaks. Next Pk Left and Next Pk Right need a dip at least 6 dB deep to tell two peaks apart, and 10 kHz gives that. Then press PEAK to put Marker 1 on one tone. If Marker 1 is on the left tone, press the Next Pk Right softkey, ${SK}. If Marker 1 is on the right tone, press the Next Pk Left softkey. Marker 1 hops to the other tone.`,
      after: `At 10 kHz or less there are two peaks. To tell two signals apart, the resolution bandwidth must be narrower than their spacing. The narrower filter also lowered the noise floor. Next Pk Right and Next Pk Left move the marker to the nearest peak on that side. Next Peak moves the marker to the next lower peak, wherever it is. To go back to Auto, press the Res BW Auto/Man softkey, ${SK}.`,
    },
    (st, seen) => dipped(st) && seen.has('nextPeak') && [t1(st), t1(st) + st.gen.tone2.offsetHz].some((f) => markerNear(st, f, 2 * binHz(st.s))),
    { setup: () => ({ s: { centerHz: F + 10e3, spanHz: 200e3, rbwAuto: false, rbwHz: 30e3, refDbm: -20, ...SW }, gen: { ...tone(F, -30), tone2: { on: true, offsetHz: 20e3, dbm: -30 } } }), target: { rbwHz: 10e3 }, spots: ['rbw', 'readout'] }),
  L('sweep', 'Sweep time', ['PEAK', 'SWEEP'],
    {
      what: 'The Sweep label, at the bottom-right of the analyzer screen, shows the sweep time: how long the analyzer takes to cross the screen once. At each frequency the resolution bandwidth filter needs time to fill, about 1 divided by the Res BW. So a narrow Res BW needs a slow sweep. On Auto the analyzer sets just enough time: 25 ms here.',
      do: `Press PEAK and note the level in the marker readout, at the top-right of the analyzer screen. Then press SWEEP, then the Sweep Time softkey, ${SK}. Type 1 ms on the keypad below the knob: press 1, then ms. Then press PEAK again and read the marker readout.`,
      after: `MEAS UNCAL, short for uncalibrated, lit in orange at the top-left inside the plot. The tone now reads about 6.5 dB low and looks wider, because the sweep raced past each frequency before the filter filled. Never trust a reading while MEAS UNCAL shows. To go back to Auto, press the Sweep Time Auto/Man softkey, ${SK}.`,
    },
    // The first frame MEAS UNCAL shows forgets the earlier PEAK, so only a PEAK pressed with UNCAL on counts (seen is cleared at each step start).
    (st, seen) => {
      if (seen.has('uncal') && !seen.has('uncal:seen')) { seen.delete('peak'); seen.add('uncal:seen'); }
      return seen.has('uncal:seen') && seen.has('peak') && st.c.uncal && markerNear(st, t1(st), 2 * binHz(st.s));
    },
    { setup: () => ({ s: { centerHz: F, spanHz: 1e6, refDbm: -20, ...SW }, gen: tone(F, -30) }), target: { sweepAuto: false, sweepS: 1e-3 }, spots: ['sweep', 'readout', 'notes'] }),
  L('vbw', 'VBW smooths', ['BW'],
    {
      what: 'The VBW label, at the bottom-left of the analyzer screen next to Res BW, shows the video bandwidth: 10 kHz on Auto. The video bandwidth filter smooths the measured level before the analyzer draws it. The noise floor near the bottom of the plot is ragged, because noise gives a random reading at every point. The tone at the center of the analyzer screen is steady.',
      do: `Press BW, then the Video BW softkey, ${SK}. Turn the knob down to 300 Hz or less, which is under 1/30 of the Res BW. The Span:RBW and VBW:RBW softkeys in this menu set the ratios that Auto uses. Leave them as they are.`,
      after: 'The noise floor shrank to a thin line near its average, while the tone kept its level. The Sweep label, at the bottom-right of the analyzer screen, grew from 25 ms to about 0.8 s, because a narrow smoothing filter needs time to settle at each point.',
    },
    (st) => st.c.vbwHz <= st.c.rbwHz / 30,
    { setup: () => ({ s: { centerHz: F, spanHz: 1e6, refDbm: -20, ...SW }, gen: tone(F, -30) }), target: { vbwAuto: false, vbwHz: 300 }, spots: ['vbw', 'sweep'] }),
  L('detectors', 'Detectors', ['DET'],
    {
      what: 'The Det label, at the top-left of the analyzer screen, shows Det Peak: the Peak detector, a setting chosen in the DET menu. The PEAK key is different, because the PEAK key runs a peak search. The screen draws 1001 points across the 100 MHz span shown by the Span label, at the bottom-right of the analyzer screen, so each point covers 100 kHz. The Res BW label, at the bottom-left of the analyzer screen, shows 10 kHz, so each point holds 10 readings, and the detector picks which reading to draw. The −40 dBm tone sits between two points, at the center of the analyzer screen.',
      do: `Press DET. Then press the Sample softkey, ${SK}, and wait for one full sweep, until the sweep line has crossed the whole plot. Then press the Average softkey and wait for one more full sweep. Auto picks a fourth detector, Normal. Normal draws like the Peak detector on signals, and alternates high and low readings on the noise floor.`,
      after: 'The Peak detector drew each point’s highest reading, so the tone showed. The Sample detector took one reading at each point’s center and missed the tone. The Average detector drew the mean of each point’s readings, which averaged the tone with the readings of the noise floor around the tone, so the tone reads about 13 dB low. The Det label now shows Det Avg Log. The next step explains Log. Use the Peak or Normal detector to find signals.',
    },
    (st, seen) => seen.has('sweep:det:sample') && seen.has('sweep:det:average'),
    { setup: () => ({ s: { ...WIDE_POINTS, detector: 'peak' }, gen: tone(F + 50e3, -40) }), target: { detector: 'average' }, spots: ['det', 'span', 'rbw'] }),
  L('avgtype', 'Log versus power averaging', ['AMPTD', 'DET'],
    {
      what: 'No signal is on, so only the noise floor is in view. The Det label, at the top-left of the analyzer screen, shows Det Avg Log: the Average detector, averaging in dB (Log). Averaging in dB reads the noise floor about 2.5 dB under the true noise power, because the deep dips in the noise floor pull a dB average down. Averaging in power gives the true noise power.',
      do: `Press AMPTD, then the dB/div softkey, ${SK}, and set 2 dB. The dB/div label, at the top-left of the analyzer screen, then shows 2 dB/div. Each horizontal line is now 2 dB above the one below. Then press DET, then the Avg Type softkey, ${SK}, once, so it shows Log instead of Auto (Log), and wait for a full sweep, until the sweep line has crossed the whole plot. Press Avg Type again for Power and wait for another full sweep.`,
      after: 'The noise floor rose about 2.5 dB going from Log to Power. The Det label shows Det Avg Log or Det Avg Pwr, so you can see which average is on. Channel power and noise marker readings, taught soon, need power averaging, because they measure noise-like power.',
    },
    (st, seen) => ['log', 'power'].every((t) => [1, 2].some((d) => seen.has(`sweep:avg:${t}:${d}dB`))),
    { setup: () => ({ s: { ...WIDE_POINTS, refDbm: -90, detector: 'average' }, gen: off }), target: { dbPerDiv: 2, avgType: 'power' }, spots: ['det', 'dbdiv', 'amp'] }),
  L('burst', 'Catch a burst', ['TRACE'],
    {
      what: 'A −40 dBm burst flashes near 990 MHz, one column left of the center of the analyzer screen, for 50 ms every 4 s. The steady −30 dBm test tone from earlier steps sits three columns right of the center. The Tr1 label, at the top-left of the analyzer screen, shows that Trace 1 is in write mode, called Clear/Write. Clear/Write redraws the trace on every sweep, so the burst is gone a moment after it shows.',
      do: `Press TRACE, then the Max Hold softkey, ${SK}. Wait a few seconds for the burst.`,
      after: `The Tr1 label now shows Tr1 max. Max Hold keeps the highest value each point has seen, so the burst stays on screen. Max Hold also keeps the highest peaks of the noise floor, so the noise floor creeps up several dB. That rise is not a real change. To go back to a live trace, press the Clear/Write softkey, ${SK}.`,
    },
    (st) => {
      const k = st.s.traces.findIndex((t) => t.show && t.mode === 'max');
      return k >= 0 && levelAt(st.traces[k], st.s, st.gen.burst.freqHz) >= floorDb(st.traces[0]) + 10;
    },
    { setup: () => ({ s: { centerHz: 1e9, spanHz: 100e6, refDbm: -20, ...SW }, gen: { ...tone(F, -30), burst: { on: true } } }), spots: ['trace', 'freq'] }),
  L('markers', 'Delta and noise markers', ['PEAK', 'MKR'],
    {
      what: 'This step has two separate parts. Part 1 uses a Delta marker, which reads the difference between a reference point and the marker itself. After you press the Delta softkey, a hollow diamond marks the reference point on the trace, with the label 1R just under that diamond. Part 2 uses a Noise marker, which reads the noise floor as power per hertz (dBm/Hz). A reading per hertz stays the same when the Res BW changes. Both readings show in the marker readout, at the top-right of the analyzer screen.',
      do: `Part 1, Delta marker: press PEAK, then MKR, then the Delta softkey, ${SK}. Δ1 starts on 1R and reads 0 Hz and 0 dB. The ▲ and ▼ step keys, just below the knob, move a marker one column at a time. The knob moves a marker one screen point at a time. Turn the knob to move Δ1 down the side of the tone. Part 2, Noise marker: press the Marker 2 softkey. Marker 2 appears at the center, on the tone. Press ▲ to move Marker 2 well away from the tone onto the noise floor, and press the Noise softkey. The Off softkey removes the selected marker.`,
      after: 'Part 1: the readout line ΔMkr1 gives Δ1’s distance in frequency and level from 1R. Part 2: Marker 2, drawn as a small square, reads about −140 dBm/Hz. A Noise marker switches the detector to averaged power, and the Det label at the top-left of the analyzer screen shows Det Avg Pwr (Noise Mkr). Averaged power gives the true level of the noise floor. Many analyzers keep the Noise marker under a Marker Function key.',
    },
    (st) => {
      const tones = signals(st).filter((x) => x.kind === 'cw'), m = st.s.markers;
      return m.some((x) => x.mode === 'delta' && x.idx !== x.refIdx)
        && m.some((x) => x.mode === 'noise' && tones.every((t) => Math.abs(freqOf(x.idx, st.s) - t.freqHz) >= 5 * st.c.rbwHz));
    },
    // Its own setup, so the burst step's Max Hold doesn't carry over and lift the noise reading.
    // Det only once a Noise marker has changed it, the point where the text talks about Det.
    { setup: () => ({ s: { centerHz: F, spanHz: 1e6, refDbm: -20, ...SW }, gen: tone(F, -30) }), spots: (st) => ['readout', ...(st.s.markers.some((m) => m.mode === 'noise') ? ['det'] : [])] }),
  L('chpower', 'Channel power', ['MEAS', 'PEAK'],
    {
      what: 'A carrier, a signal that carries data, fills the center of the analyzer screen. The carrier sends 1 million symbols a second, where a symbol is one setting of the carrier’s wave that stands for a few bits. A carrier’s width at the points 3 dB below the carrier’s flat top is about equal to the carrier’s symbol rate: about 1 MHz here. The carrier’s transmit filter adds a further 20% (called the roll-off), so the carrier’s full width, called the occupied bandwidth, is about 1.2 × 1 MHz = 1.2 MHz. The carrier’s power is spread over that whole width.',
      do: `Press MEAS, then the Channel Power softkey, ${SK}. Press the Channel BW softkey (the entry line above the softkeys shows Chan BW) and type 1.2 MHz on the keypad. The VBW label, at the bottom-left of the analyzer screen, shows #VBW 300 Hz, set low so the readings hold still. Channel Power restarts the sweep, so wait for a full sweep, then press PEAK and compare the marker reading with the Ch Pwr reading. Both readings show in the marker readout, at the top-right of the analyzer screen.`,
      after: 'Ch Pwr adds up all the power in the Ch BW band, the shaded band at the center of the analyzer screen labeled Ch BW at its top: about −30 dBm, the carrier’s total power. The marker reads only the slice of power inside one Res BW, about 14 dB lower. Channel Power switches the detector to averaged power so that it adds up true power. The Det label at the top-left of the analyzer screen shows Det Avg Pwr (Ch Pwr).',
    },
    // A finished Channel Power sweep at about 1.2 MHz, and Marker 1 on the carrier's top, at least 10 dB over the noise floor.
    (st, seen) => {
      const car = st.gen.carrier, m = st.s.markers[0];
      return seen.has('peak') && !!st.s.meas && Math.abs(st.s.meas.bwHz - 1.2 * car.symbolRateHz) <= 0.24 * car.symbolRateHz && chSwept(seen, st.s.meas.bwHz)
        && !!m && Math.abs(freqOf(m.idx, st.s) - car.freqHz) <= car.symbolRateHz / 2 && st.traces[0][m.idx] >= floorDb(st.traces[0]) + 10;
    },
    // VBW 300 Hz: a 30 kHz RBW point is then the mean of about 100 readings, so PEAK finds the level, not one noise spike.
    { setup: () => ({ s: { centerHz: 1.01e9, spanHz: 5e6, refDbm: -20, vbwAuto: false, vbwHz: 300, ...SW }, gen: { ...off, carrier: { on: true } } }), target: { meas: { bwHz: 1.2e6 } }, spots: (st) => ['vbw', 'readout', ...(st.s.meas ? ['det'] : [])] }),
  L('bw3db', '3 dB bandwidth', ['MKR', 'PEAK', 'MEAS'],
    {
      what: 'The same kind of carrier fills the center of the analyzer screen: 1 million symbols a second with a 20% roll-off. This time the carrier’s flat top sits only 10 dB above the noise floor, about what a satellite downlink gives. The last step measured the occupied bandwidth, 1.2 MHz, the full width the carrier needs clear of other carriers. The last step also mentioned a second width. The 3 dB bandwidth, also called the noise bandwidth or effective bandwidth, is the width between the two points 3 dB below the flat top. The 3 dB bandwidth is about equal to the symbol rate.',
      do: `Part 1: press PEAK, then MKR, then the Delta softkey, ${SK}. Δ1 reads 0 dB in the marker readout, top-right. Δ1 jumps about 1 dB, so −2.5 to −3.5 dB is fine. Press ▼ (500 kHz a press) down the left side, then turn the knob (5 kHz a click, up if Δ1 went past −3 dB) until Δ1 reads −3 dB. Press the Delta softkey again to move the reference there. Press ▲ twice, then turn the knob until Δ1 reads 0 dB. Part 2: press MEAS, then the Channel Power softkey. The sweep restarts. Set Channel BW to 1.2 MHz, wait a sweep, then 1 MHz and wait again.`,
      after: 'Part 1: the ΔMkr1 readout shows about 1 MHz, the symbol rate. The noise floor adds a little to the carrier’s sides, so the width reads slightly over 1 MHz. Part 2: Ch Pwr in 1 MHz reads only about 0.2 dB below Ch Pwr in 1.2 MHz, because the sloping sides are wide but hold little power. C/N is the carrier’s power divided by the noise power. The extra 0.2 MHz holds 20% more noise, about 0.8 dB more, while the carrier gains only about 0.2 dB. So C/N worked out in the occupied bandwidth comes out about 0.6 dB worse. Work out noise and C/N in the 3 dB bandwidth.',
    },
    // A good Delta pair is remembered in seen (cleared at each step start), so the learner may then set the marker back to Normal.
    (st, seen) => (delta3dB(st) && seen.add('delta3dB'), seen.has('delta3dB') && chSwept(seen, 1.2e6) && chSwept(seen, 1e6)),
    // −70 dBm puts the flat top 10 dB over the noise floor in the 30 kHz auto RBW, like a satellite downlink. VBW 300 Hz steadies the −3 dB points.
    { setup: () => ({ s: { centerHz: 1.01e9, spanHz: 5e6, refDbm: -60, vbwAuto: false, vbwHz: 300, ...SW }, gen: { ...off, carrier: { on: true, dbm: -70 } } }), target: { meas: { bwHz: 1e6 } }, spots: ['readout'] }),
  L('fftspeed', 'Swept versus FFT speed', ['SWEEP'],
    {
      what: 'The Sweep label, at the bottom-right of the analyzer screen, ends in (FFT), short for Fast Fourier Transform. A swept analyzer moves one narrow filter across the span, and at 100 Hz Res BW that would take 25 s here. FFT mode captures a slice of spectrum at once and computes every point from that capture, in about 20 ms. So at a narrow Res BW, Auto picks FFT.',
      do: `Press SWEEP, then the Sweep Type softkey, ${SK}, until it shows Swept. Watch the Swept display for at least 5 seconds before you press FFT. If you pressed FFT too soon, press Sweep Type until it shows Swept and wait again. The analyzer screen shows a sweep in 10 s at most, and an orange note at the top-left inside the plot gives the real time. Then press Sweep Type again for FFT.`,
      after: `FFT mode gave the same Res BW and the same noise floor, about 1000 times faster. The catch: in this lab, one FFT capture sees only about 70 dB below its strongest signal. Real analyzers narrow the capture to protect weak signals, but this one does not, so the next step shows that limit. Try the Single softkey, ${SK}, which runs one sweep and stops, and the Continuous softkey next to it.`,
    },
    (st, seen) => st.sweptS >= 3 && st.c.type === 'fft' && seen.has('sweep:type:fft'),
    // −50 dBm: the FFT floor (70 dB under the tone) matches the swept floor, so only the speed changes.
    { setup: () => ({ s: { centerHz: F, spanHz: 100e3, rbwAuto: false, rbwHz: 100, refDbm: -40 }, gen: tone(F, -50) }), spots: ['sweep', 'notes'],
      // FFT chosen before the 3 s of Swept the check counts: say how to get back.
      progress: (st) => (st.c.type === 'fft' && st.sweptS < 3 ? 'FFT came too soon: press Sweep Type until it shows Swept, and watch the Swept display for a few more seconds.' : '') }),
  L('fftweak', 'FFT hides a weak neighbor', ['SWEEP', 'MKR'],
    {
      what: 'A carrier with −30 dBm of total power sits at the center of the analyzer screen, and the Sweep label at the bottom-right shows FFT. The carrier’s flat top reads only about −55 dBm, because the 1 kHz Res BW sees a slice of the carrier’s power, as the Channel power step showed. One FFT capture holds the carrier’s whole −30 dBm, so in FFT mode the noise floor sits about 70 dB below that total, near −100 dBm. A −94 dBm tone 3 MHz above the carrier, at 1.003 GHz, is buried in that noise floor.',
      do: `Press SWEEP, then the Sweep Type softkey, ${SK}, until it shows Swept, and wait for the sweep to pass 1.003 GHz. The frequency labels along the bottom edge of the plot show where 1.003 GHz is. Then press MKR, then the Mkr Freq softkey, and type 1003 MHz to put Marker 1 on the weak tone.`,
      after: 'Swept mode has no such limit. In Swept mode the noise floor is the analyzer’s own noise, lower, so the weak tone shows. When a strong and a weak signal share the screen, check in Swept mode, or narrow the span to leave the strong signal out.',
    },
    // ... and the swept trace has reached the weak tone, which stands clear of the noise floor.
    (st, seen) => (seen.has('type:fft') || st.start.type === 'fft') && seen.has('type:swept') && st.c.type === 'swept' && markerNear(st, t1(st), binHz(st.s)) && toneAbove(st, t1(st)) >= 6,
    { setup: () => ({ s: { centerHz: 1e9, spanHz: 10e6, rbwAuto: false, rbwHz: 1e3, vbwAuto: false, vbwHz: 1e3, refDbm: -30 }, gen: { ...tone(1.003e9, -94), carrier: { on: true, freqHz: 1e9, dbm: -30 } } }), spots: ['sweep', 'freq', 'readout'] }),
  L('search', 'Job: wide search', ['FREQ', 'BW', 'PEAK'],
    {
      what: 'Job: a −75 dBm tone is somewhere between 0.5 and 2.5 GHz. The Span label, at the bottom-right of the analyzer screen, shows the analyzer’s full span. At full span the Res BW label, at the bottom-left of the analyzer screen, shows 3 MHz. With a 3 MHz Res BW the noise floor is near −75 dBm, so the tone is lost in the noise floor. Above about 13.6 GHz the noise floor steps up, and step 21 explains why.',
      do: `Press FREQ, then set the Start softkey, ${SK}, to 0.5 GHz and the Stop softkey to 2.5 GHz. Start sets the frequency at the left edge of the analyzer screen, and Stop sets the frequency at the right edge. Then press BW, then the Res BW softkey, and lower the Res BW to about 30 kHz, until the tone stands out above the noise floor. Wait for a full sweep, then press PEAK.`,
      after: 'Found it. Each time the Res BW became ten times narrower, the noise floor fell 10 dB, but the sweep became 100 times slower. The Sweep label, at the bottom-right of the analyzer screen, shows about 6 s at 30 kHz. You trade sweep time for sensitivity. Narrow the frequency band first, so the slow sweep covers less.',
    },
    // within 100 kHz, or on the tone's own point when a point is wider than that
    // ... with the Res BW lowered, so a lucky PEAK at a wide Res BW (one point is MHz wide here) can't pass.
    (st) => markerNear(st, t1(st), Math.max(100e3, binHz(st.s))) && st.c.rbwHz <= 100e3,
    // A new place on each visit; main passes the visit number as the seed, so tests can pin it.
    { setup: (st, seed = 1) => ({ s: { ...FULL, refDbm: -20 }, gen: tone(Math.round(0.5e9 + mulberry32(seed)() * 2e9), -75) }), target: { centerHz: 1.5e9, spanHz: 2e9, rbwAuto: false, rbwHz: 30e3 }, spots: ['span', 'rbw', 'sweep'] }),
  L('cw', 'Job: CW power measurement', ['FREQ', 'SPAN', 'PEAK'],
    {
      what: 'Job: measure the tone at 1234.5 MHz to within 0.5 dB. At full span the tone is only about 7 dB above the noise floor, too little to pick out by eye, and the noise floor steps up toward the right of the analyzer screen, where the frequencies are higher. So PEAK would find a peak of the noise floor instead of the tone. The power of the noise floor also adds to the tone, so each reading lands somewhere different.',
      do: `Press SPAN, then the Span softkey, ${SK}, and type 100 MHz. Then press FREQ, then the Center softkey, and type 1234.5 MHz. (At full span the center can’t move, so set the span first.) Press PEAK on a few sweeps and watch the marker readout, at the top-right of the analyzer screen: the readings wander by a dB or more. Then set the span to 1 MHz and press PEAK once a sweep until three readings agree within 0.5 dB, with no MEAS UNCAL or IF OVERLOAD warning. The Readings line, under the Do text, counts one reading per sweep.`,
      after: 'Three readings from three sweeps agree: the tone is −67.5 dBm. Each narrower span brought a narrower Res BW and a lower noise floor. At 100 MHz span the power of the noise floor added to the tone and moved the readings. Trust a level when repeated readings agree and the tone is well clear of the noise floor.',
    },
    (st) => {
      const r = lastReadings(st.readings), dbm = r.map((x) => x.dbm);
      return r.length === 3 && r.every((x) => Math.abs(x.hz - t1(st)) <= 2 * x.binHz) && Math.max(...dbm) - Math.min(...dbm) <= 0.5
        && toneAbove(st, t1(st)) >= 20 && !st.c.uncal && !st.overload;
    },
    // Noise at 1234.5 MHz in the 3 MHz auto RBW, Atten 10 dB: −174 + 24 (NF) + 10 + 10·log10(1.065 × 3e6) = −75.0 dBm.
    // A −67.5 dBm tone is 7.5 dB above it; at 100 MHz span (1 MHz RBW) about 15 dB, still under 20, so readings jump; at 1 MHz span (10 kHz RBW) 32 dB, steady.
    {
      setup: () => ({ s: { ...FULL, refDbm: -40 }, gen: tone(1.2345e9, -67.5) }), target: { centerHz: 1.2345e9, spanHz: 1e6 },
      spots: ['readout', 'span', 'center'],
      hint: 'Readings restart: clear the MEAS UNCAL or IF OVERLOAD warning first.',
      // The reading counter main shows under the step; it names the 20 dB rule, so three agreeing readings never look like a pass when they aren't.
      progress: (st) => {
        const d = lastReadings(st.readings).map((x) => x.dbm), up = toneAbove(st, t1(st));
        return `Readings: ${d.length} of 3${d.length > 1 ? `, spread ${(Math.max(...d) - Math.min(...d)).toFixed(1)} dB` : ''}`
          + (up < 20 ? ` · the tone is only ${Math.round(up)} dB above the noise floor. The tone needs 20 dB.` : '');
      },
    }),
  L('watch', 'Job: carrier watch', ['TRACE'],
    {
      what: 'Job: watch a carrier for changes. You need three traces: a live trace, a frozen average of the carrier at its normal level to compare with, and a record of anything brief. Trace 1 is yellow, Trace 2 is blue and Trace 3 is purple. In the TRACE menu, the Trace 1, Trace 2 and Trace 3 softkeys pick which trace the other softkeys set. The Average trace mode, not the Average detector, averages whole sweeps: Avg Count sets how many, and the Avg label at the top-left of the analyzer screen counts them, such as Avg 7/20.',
      do: `Leave Trace 1 on Clear/Write. Press TRACE, then the Trace 2 softkey, ${SK}. Press Avg Count, type 20 on the keypad, then press Enter. Avg Count has no unit, so Enter saves the number. Then choose Average. While Trace 2 averages, the Det label reads Det Avg Log (Auto). When Avg 20/20 shows, choose View to freeze Trace 2. Freezing Trace 2 restarts the other traces, so set Max Hold after it. Then press the Trace 3 softkey and choose Max Hold. The Show/Hide softkey hides or shows the selected trace.`,
      after: 'Trace 2 is the frozen average of the carrier at its normal level. Trace 1 is live. Trace 3 keeps anything brief. Max Hold starts a few dB above the frozen average and creeps up to about 10 dB as Max Hold collects the peaks of the noise floor, so judge a drop against Trace 2. After View the Det label goes back to Normal (Auto), so live Trace 1 sits above the frozen Trace 2. That gap is the detector difference, which is why the Watch tab has Trace 1 average too. The Watch tab has five carriers.',
    },
    (st) => st.s.traces[1].mode === 'view' && st.frozenAvgSweeps[1] >= 20 && st.s.traces[2].show && st.s.traces[2].mode === 'max',
    { setup: () => ({ s: { centerHz: 1.01e9, spanHz: 5e6, refDbm: -20 }, gen: { ...off, carrier: { on: true } } }), tab: 'watch', spots: ['trace', 'avg'] }),
  L('flow', 'Job: signal flow', ['AMPTD'],
    {
      what: 'The screen still shows the carrier from the last step. This step is about the Station tab. Job: on the Station tab you follow a test tone through a ground station. The modem, which turns data into a carrier and back, sends the tone out through the HPA (high-power amplifier). A loop translator, a box that shifts the transmit frequency to the receive frequency, feeds the tone back through the LNA (low-noise amplifier) to the modem. You read the tone’s level at test points to find the faulty part.',
      do: `The HPA’s output is too strong to connect to, so the HPA’s coupler has a sample port that passes a copy 40 dB weaker. The Ref Lvl Offset softkey adds that 40 dB back to every reading. Press AMPTD, then the Ref Lvl Offset softkey, ${SK}. Type 40, then press the dB key on the keypad.`,
      after: 'Offst 40.0 dB now shows at the top-left of the analyzer screen, and every reading shows 40 dB higher. At the coupler’s −40 dB sample port, the analyzer then reads the HPA’s real output power. The Station tab has the rest, including the DC voltage some cables carry, the Meter button and the DC block. Use the button below to go there.',
    },
    (st) => Math.abs(st.s.refOffsetDb - 40) < 0.05,
    { tab: 'station', spots: [] }),
];
