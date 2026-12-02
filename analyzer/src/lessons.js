// Learn mode: each step sets up a scene, names the keys, and waits until the learner has done it.
import { POINTS, FREQ_MIN_HZ, FREQ_MAX_HZ } from './settings.js';
import { freqOf } from './markers.js';
import { mulberry32 } from './engine.js';

const F = 1.0312e9; // the practice tone sits off center so finding and centering it are real tasks
const tone = (freqHz, dbm) => ({ tone1: { on: true, freqHz, dbm } });
const off = { tone1: { on: false } };
// 100 MHz over 1001 points with a 10 kHz RBW: each point holds 10 RBWs, so Peak, Sample and Average differ.
// Ref −30 dBm keeps the whole noise spread on screen.
const WIDE_POINTS = { centerHz: F, spanHz: 100e6, rbwAuto: false, rbwHz: 10e3, refDbm: -30 };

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

const markerNear = (st, f, tol) => st.s.markers.some((m) => Math.abs(freqOf(m.idx, st.s) - f) <= tol);
const toneAbove = (st, f) => levelAt(st.traces[0], st.s, f) - floorDb(st.traces[0]);
const t1 = (st) => st.gen.tone1.freqHz;

function dipped(st) {
  const { s } = st, t = st.traces[0], f1 = t1(st), f2 = f1 + st.gen.tone2.offsetHz;
  const a = idxOf(f1, s), b = idxOf(f2, s);
  if (!inView(f1, s) || !inView(f2, s) || b - a < 2) return false;
  const low = Math.min(levelAt(t, s, f1, 1), levelAt(t, s, f2, 1));
  let min = Infinity;
  for (let i = a + 1; i < b; i++) { if (!Number.isFinite(t[i])) return false; min = Math.min(min, t[i]); }
  return min <= low - 3;
}

const L = (id, title, keys, { what, do: act, after }, done, extra = {}) => ({ id, title, keys, what, do: act, after, done, ...extra });

export const LESSONS = [
  L('find', 'Find the tone', ['PEAK'],
    {
      what: 'This is a spectrum: frequency runs left to right, power runs bottom to top.',
      do: 'One test tone stands up out of the noise. Press PEAK to put a marker on it.',
      after: 'Marker 1 jumped to the highest point on the trace. The readout at the top shows the tone’s frequency and its level in dBm.',
    },
    (st, seen) => seen.has('peak') && markerNear(st, t1(st), binHz(st.s)),
    { setup: () => ({ s: { centerHz: 1e9, spanHz: 100e6 }, gen: tone(F, -30) }) }),
  L('center', 'Center it', ['MKR→'],
    {
      what: 'The tone sits right of center.',
      do: 'Press MKR→, then Mkr→CF, to move the center frequency to the marker. Clicking the screen also centers there.',
      after: 'The center frequency is now the tone’s, so the tone sits on the middle line of the screen.',
    },
    (st) => Math.abs(st.s.centerHz - t1(st)) < st.s.spanHz / 20),
  L('zoom', 'Zoom in', ['SPAN'],
    {
      what: 'Press SPAN, then Span, and turn the knob down to 1 MHz or less.',
      do: 'The span shrinks around the center, so the centered tone stays in view.',
      after: 'The screen now covers 1 MHz instead of 100 MHz. The RBW followed the span down (bottom of the screen), which lowered the noise too.',
    },
    (st) => st.s.spanHz <= 1e6 && inView(t1(st), st.s),
    { setup: () => ({ s: { centerHz: F, spanHz: 100e6 }, gen: tone(F, -30) }) }),
  L('ref', 'Reference level', ['AMPTD'],
    {
      what: 'A strong tone now runs off the top of the screen.',
      do: 'Press AMPTD, then Ref Level, and raise it (about +10 dBm) until the tip shows and IF OVERLOAD clears.',
      after: 'The top line is the Ref Level, so the tip is back. Auto attenuation rose with it, which took the input mixer out of overload.',
    },
    (st) => levelAt(st.traces[0], st.s, t1(st)) <= st.s.refDbm && !st.overload,
    { setup: () => ({ s: { centerHz: F, spanHz: 1e6, refDbm: -20 }, gen: tone(F, 5) }) }),
  L('atten', 'Attenuation raises the floor', ['AMPTD'],
    {
      what: 'Press AMPTD, then Atten, and turn it up to 30 dB or more.',
      do: 'Watch the noise floor, not the tone.',
      after: 'The floor rose dB for dB while the tone held still. Attenuation comes before the analyzer’s own noise, so it costs sensitivity.',
    },
    (st) => !st.s.attenAuto && st.s.attenDb >= 30,
    { setup: () => ({ s: { centerHz: F, spanHz: 1e6, refDbm: -10 }, gen: tone(F, -20) }) }),
  L('overload', 'Overload', ['AMPTD'],
    {
      what: 'Two strong tones overload the input mixer, and small false tones appear beside them.',
      do: 'Press AMPTD, then Atten, and raise it until IF OVERLOAD clears.',
      after: 'The false tones shrank and the warning cleared. The mixer made them itself (intermodulation), so they fall 2 dB for each 1 dB of attenuation.',
    },
    (st, seen) => seen.has('overload') && !st.overload,
    { setup: () => ({ s: { centerHz: F + 0.5e6, spanHz: 5e6 }, gen: { ...tone(F, -5), tone2: { on: true, offsetHz: 1e6, dbm: -5 } } }) }),
  L('preamp', 'Preamp', ['AMPTD'],
    {
      what: 'A very weak tone hides in the noise at the center.',
      do: 'Press AMPTD, then Preamp, to turn the preamp on.',
      after: 'The floor dropped about 15 dB and the tone came out of it. The preamp’s low noise figure now sets the floor instead of the mixer’s.',
    },
    (st) => st.s.preamp && toneAbove(st, t1(st)) >= 6,
    { setup: () => ({ s: { centerHz: F, spanHz: 100e3, refDbm: -60 }, gen: tone(F, -115) }) }),
  L('rbw', 'RBW sets the noise floor', ['BW'],
    {
      what: 'Press BW, then Res BW, and turn the knob down until the RBW is a tenth of what it is now, or less.',
      do: 'Watch the floor.',
      after: 'The floor fell 10 dB for each tenth of RBW while the tone held: a narrower filter lets in less noise but still all of the tone.',
    },
    (st) => st.c.rbwHz <= st.start.rbwHz / 10),
  L('resolve', 'RBW resolves close tones', ['BW'],
    {
      what: 'Two tones 20 kHz apart look like one hump.',
      do: 'Press BW, then Res BW, and lower it until a dip shows between two peaks.',
      after: 'Two peaks now: the RBW is narrower than the gap. To tell two signals apart, the RBW must be smaller than their spacing.',
    },
    dipped,
    { setup: () => ({ s: { centerHz: F + 10e3, spanHz: 200e3, rbwAuto: false, rbwHz: 30e3 }, gen: { ...tone(F, -20), tone2: { on: true, offsetHz: 20e3, dbm: -20 } } }) }),
  L('sweep', 'Sweep time', ['SWEEP'],
    {
      what: 'Press SWEEP, then Sweep Time, and type 1 ms on the keypad (1, then ms).',
      do: 'That is faster than this RBW allows.',
      after: 'MEAS UNCAL lit and the tone reads low: the RBW filter had no time to fill as the sweep raced past. Auto sweep time avoids this.',
    },
    (st, seen) => seen.has('uncal'),
    { setup: () => ({ s: { centerHz: F, spanHz: 1e6 }, gen: tone(F, -20) }) }),
  L('vbw', 'VBW smooths', ['BW'],
    {
      what: 'Press BW, then Video BW, and turn it down to 1/30 of the Res BW or less.',
      do: 'Watch the noise.',
      after: 'The noise got smoother and, with the Peak detector, lower too. It is still the same noise, just averaged: the Average detector in the next step shows it.',
    },
    (st) => st.c.vbwHz <= st.c.rbwHz / 30,
    { setup: () => ({ s: { centerHz: F, spanHz: 1e6, detector: 'peak' }, gen: tone(F, -20) }) }),
  L('detectors', 'Detectors', ['DET'],
    {
      what: 'Each screen point now covers 10 RBWs of spectrum, so many readings; the detector picks which one to draw.',
      do: 'Press DET, then try Sample, then Average.',
      after: 'Peak draws the highest reading, Sample one raw reading, Average their mean. Average also spreads the narrow tone across the whole point, so the tone reads lower.',
    },
    (st, seen) => seen.has('det:sample') && seen.has('det:average'),
    { setup: () => ({ s: { ...WIDE_POINTS, detector: 'peak' }, gen: tone(F, -40) }) }),
  L('avgtype', 'Log versus power averaging', ['DET'],
    {
      what: 'The Average detector is on.',
      do: 'Press DET, then Avg Type twice: to Log, then back to Power. Watch the noise floor.',
      after: 'Log averaging reads noise about 2.5 dB low; power averaging gives its true power. The tone reads the same in both.',
    },
    (st, seen) => seen.has('avg:log') && seen.has('avg:power'),
    { setup: () => ({ s: { ...WIDE_POINTS, detector: 'average' }, gen: tone(F, -40) }) }),
  L('burst', 'Catch a burst', ['TRACE'],
    {
      what: 'A 50 ms burst flashes near 990 MHz every 4 s, too quick to see.',
      do: 'Press TRACE, then Max Hold, and wait for it.',
      after: 'Max Hold keeps the highest value each point has ever seen, so the brief burst stays on screen.',
    },
    (st) => {
      const k = st.s.traces.findIndex((t) => t.show && t.mode === 'max');
      return k >= 0 && levelAt(st.traces[k], st.s, st.gen.burst.freqHz) >= floorDb(st.traces[0]) + 10;
    },
    { setup: () => ({ s: { centerHz: 1e9, spanHz: 100e6 }, gen: { ...tone(F, -30), burst: { on: true } } }) }),
  L('markers', 'Delta and noise markers', ['MKR', 'PEAK'],
    {
      what: 'Press MKR, then Delta, to read one point against another.',
      do: 'Then press Marker 2, then Noise, to read the floor.',
      after: 'Delta shows the difference between two points. Noise reads the floor in dBm/Hz, so it stays the same when you change the RBW.',
    },
    (st) => st.s.markers.some((m) => m.mode === 'delta') && st.s.markers.some((m) => m.mode === 'noise'),
    // Its own setup, so the burst step's Max Hold doesn't carry over and lift the noise reading.
    { setup: () => ({ s: { centerHz: F, spanHz: 1e6 }, gen: tone(F, -30) }) }),
  L('chpower', 'Channel power', ['MEAS'],
    {
      what: 'A 1 Msym/s carrier is on.',
      do: 'Press MEAS, then Channel Power, then Channel BW, and type 1.2 MHz: its occupied width.',
      after: 'Ch Pwr adds up all the power across the carrier’s width, about −30 dBm. A marker reads only one RBW’s slice of it.',
    },
    (st) => !!st.s.meas && Math.abs(st.s.meas.bwHz - 1.2 * st.gen.carrier.symbolRateHz) <= 0.24 * st.gen.carrier.symbolRateHz,
    { setup: () => ({ s: { centerHz: 1.01e9, spanHz: 5e6 }, gen: { ...off, carrier: { on: true } } }) }),
  L('fftspeed', 'Swept versus FFT speed', ['SWEEP'],
    {
      what: 'At 100 Hz RBW the analyzer picks FFT.',
      do: 'Press SWEEP, then Sweep Type, to switch to Swept, then again to FFT. Compare the speed.',
      after: 'Swept takes 25 s to cross 100 kHz at this RBW; FFT captures the whole span at once in about 20 ms. Narrow RBWs favor FFT.',
    },
    (st, seen) => seen.has('type:swept') && seen.has('type:fft'),
    { setup: () => ({ s: { centerHz: F, spanHz: 100e3, rbwAuto: false, rbwHz: 100 }, gen: tone(F, -30) }) }),
  L('fftweak', 'FFT hides a weak neighbor', ['SWEEP', 'MKR'],
    {
      what: 'A −95 dBm tone sits 3 MHz above this carrier, lost in the FFT floor.',
      do: 'Set Sweep Type to Swept, then put a marker on it (MKR, Mkr Freq).',
      after: 'Swept shows it. One FFT capture sees only about 70 dB below the strongest signal in it, so the strong carrier lifts its floor.',
    },
    (st, seen) => (seen.has('type:fft') || st.start.type === 'fft') && seen.has('type:swept') && st.c.type === 'swept' && markerNear(st, t1(st), binHz(st.s)),
    { setup: () => ({ s: { centerHz: 1e9, spanHz: 10e6, rbwAuto: false, rbwHz: 1e3, vbwAuto: false, vbwHz: 1e3 }, gen: { ...tone(1.003e9, -95), carrier: { on: true, freqHz: 1e9, dbm: -20 } } }) }),
  L('search', 'Job: wide search', ['FREQ', 'BW', 'PEAK'],
    {
      what: 'Job: a −75 dBm tone hides between 0.5 and 2.5 GHz.',
      do: 'Press FREQ, set Start 0.5 GHz and Stop 2.5 GHz, then lower Res BW (to about 30 kHz) until it stands out. Then press PEAK.',
      after: 'Found it. Each step down in RBW lowered the floor but slowed the sweep: you trade sweep time for sensitivity to dig out weak signals.',
    },
    // within 100 kHz, or on the tone's own point when a point is wider than that
    (st) => markerNear(st, t1(st), Math.max(100e3, binHz(st.s))),
    // A new place on each visit; main passes the visit number as the seed, so tests can pin it.
    { setup: (st, seed = 1) => ({ s: { spanHz: FREQ_MAX_HZ - FREQ_MIN_HZ }, gen: tone(Math.round(0.5e9 + mulberry32(seed)() * 2e9), -75) }) }),
  L('cw', 'Job: CW power measurement', ['FREQ', 'SPAN', 'PEAK'],
    {
      what: 'Job: measure the tone at 1234.5 MHz.',
      do: 'Center it, zoom in, then press PEAK three times. The readings must agree within 0.5 dB, with no UNCAL or OVERLOAD showing.',
      after: 'Three steady readings with clean settings: that is a number you can write down. This tone is −37.3 dBm.',
    },
    // main.js discards all readings when one is taken with UNCAL or OVERLOAD showing, then shows the hint.
    (st) => {
      const r = st.readings.slice(-3), dbm = r.map((x) => x.dbm);
      return r.length === 3 && r.every((x) => Math.abs(x.hz - t1(st)) <= x.binHz) && Math.max(...dbm) - Math.min(...dbm) <= 0.5 && toneAbove(st, t1(st)) >= 20;
    },
    { setup: () => ({ s: {}, gen: tone(1.2345e9, -37.3) }), hint: 'Readings restart: clear the UNCAL or OVERLOAD warning first.' }),
  L('watch', 'Job: transponder watch', ['SAVE', 'TRACE'],
    {
      what: 'Job: watch this carrier for changes.',
      do: 'Press SAVE, then Save Ref Trace, to keep today’s normal. Then press TRACE, then Max Hold, to catch anything brief.',
      after: 'The gray line is normal and Max Hold keeps every peak, so a change stands out. Watch a whole transponder on the Watch tab.',
    },
    (st) => !!st.ref && st.s.traces.some((t) => t.show && t.mode === 'max'),
    { setup: () => ({ s: { centerHz: 1.01e9, spanHz: 5e6 }, gen: { ...off, carrier: { on: true } } }), tab: 'watch' }),
  L('flow', 'Job: signal flow', [],
    {
      what: 'Job: on the Station tab you inject a tone, follow it through a ground station, and read its level at each test point to find the fault.',
      do: 'Job: on the Station tab you inject a tone, follow it through a ground station, and read its level at each test point to find the fault.',
      after: 'You have now used every key that job needs. The Station tab is where you put them to work.',
    },
    () => true,
    { tab: 'station' }),
];
