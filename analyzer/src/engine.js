import {
  NF_DB, PREAMP_NF_DB, PREAMP_GAIN_DB, MIXER_P1DB_DBM, MIXER_IIP3_DBM, FFT_SEG_HZ, FFT_DR_DB, POINTS, MAX_INPUT_DBM, MAX_DC_V, nfStepDb,
} from './settings.js';

// Gaussian filter noise bandwidth ÷ RBW (AN150 p. 67 gives 1.05–1.13; 1.065 is the ideal Gaussian).
export const ENBW = 1.065;
const LOG_BIAS_DB = 2.51, LOG_SD_DB = 5.57, SUBTONES = 64;
// shortcut: peak with VBW draws at most this many smoothed samples per point, only bites at huge span/RBW; upgrade with a normal-max approximation.
const MAX_PEAK_DRAWS = 1000;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lin = (db) => 10 ** (db / 10);
const db = (p) => 10 * Math.log10(p);
const powerSum = (...dbs) => db(dbs.reduce((sum, d) => sum + lin(d), 0));
const normal = (rand) => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());

// A raw sample of a CW of power S plus complex Gaussian noise of mean power N: |√S + √(N/2)·(g1 + i·g2)|².
// The polar form draws both Gaussians at once; with S = 0 it is Exp(1)·N.
function cwNoise(S, N, rand) {
  const r = Math.sqrt(-N * Math.log(1 - rand())), t = 2 * Math.PI * rand();
  return (Math.sqrt(S) + r * Math.cos(t)) ** 2 + (r * Math.sin(t)) ** 2;
}

export function noiseDbm(s, c, extNoiseDbmHz = -Infinity, fHz = s.centerHz) {
  const bwDb = db(ENBW * c.rbwHz);
  // Attenuation sits before the preamp, so it adds to whichever noise figure is first.
  const own = -174 + (s.preamp ? PREAMP_NF_DB : NF_DB) + nfStepDb(fHz) + c.attenDb + bwDb;
  return powerSum(own, extNoiseDbmHz + bwDb);
}

// Raised-cosine shape (the transmitted, RRC-filtered spectrum), 1 in the flat middle; integrates to Rs.
function rcShape(df, rs, a) {
  const f = Math.abs(df), lo = (1 - a) * rs / 2, hi = (1 + a) * rs / 2;
  if (f <= lo) return 1;
  if (f > hi) return 0;
  return 0.5 * (1 + Math.cos(Math.PI / (a * rs) * (f - lo)));
}

// Beyond 10 half-widths the shape is 300 dB down; skipping it keeps per-frame sweeps cheap.
const cwMw = (fHz, freqHz, dbm, rbwHz) => {
  const x2 = ((fHz - freqHz) / (rbwHz / 2)) ** 2;
  return x2 > 100 ? 0 : lin(Math.max(-400, dbm - 3.01 * x2));
};

// widthHz is the filter shape's width: the RBW, or wider for a smeared FFT burst.
function carrierMw(fHz, { freqHz, dbm, symbolRateHz: rs, rolloff: a = 0.2 }, rbwHz, widthHz) {
  const p = lin(dbm);
  if (widthHz <= rs / 10) return p / rs * rcShape(fHz - freqHz, rs, a) * ENBW * rbwHz;
  const width = (1 + a) * rs, step = width / SUBTONES;
  return subtoneDb(a).reduce((sum, wDb, i) => sum + cwMw(fHz, freqHz - width / 2 + (i + 0.5) * step, dbm + wDb, widthHz), 0);
}

// Sub-tone weights (dB of total power) depend only on the rolloff, so build them once per rolloff.
const weights = new Map();
function subtoneDb(a) {
  if (!weights.has(a)) {
    const w = Array.from({ length: SUBTONES }, (_, i) => rcShape((-(1 + a) / 2 + (i + 0.5) * (1 + a) / SUBTONES), 1, a));
    const total = w.reduce((x, y) => x + y, 0);
    weights.set(a, w.map((wi) => db(wi / total)));
  }
  return weights.get(a);
}

export function signalDbmAt(fHz, signals, rbwHz) {
  let mw = 0;
  for (const sig of signals) {
    const w = sig.widthHz ?? rbwHz;
    mw += sig.kind === 'cw' ? cwMw(fHz, sig.freqHz, sig.dbm, w) : carrierMw(fHz, sig, rbwHz, w);
  }
  return mw > 0 ? db(mw) : -400;
}

// erf by Abramowitz–Stegun 7.1.26 (error < 1.5e-7).
function erf(x) {
  const a = Math.abs(x), t = 1 / (1 + 0.3275911 * a);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return Math.sign(x) * y;
}

// Mean of a CW's response over [lo, hi]. cwMw is P·2^(−x²) with x = df/(w/2), so this is a Gaussian integral.
function cwAvgMw(lo, hi, f0, dbm, w) {
  const r = Math.sqrt(Math.LN2) / (w / 2);
  return lin(dbm) * (Math.sqrt(Math.PI) / (2 * r)) * (erf(r * (hi - f0)) - erf(r * (lo - f0))) / (hi - lo);
}

// ∫ rcShape from 0 to x (odd in x); it reaches rs/2 at the band edge.
function rcCum(x, rs, a) {
  const f = Math.abs(x), lo = (1 - a) * rs / 2, hi = (1 + a) * rs / 2;
  const v = f <= lo ? f : f >= hi ? rs / 2 : lo + (f - lo) / 2 + (a * rs / (2 * Math.PI)) * Math.sin(Math.PI / (a * rs) * (f - lo));
  return Math.sign(x) * v;
}

// Average detector: the mean response across the whole bucket [lo, hi].
function bucketAvgMw(lo, hi, signals, rbwHz) {
  let mw = 0;
  for (const sig of signals) {
    const w = sig.widthHz ?? rbwHz;
    if (sig.kind === 'cw') { mw += cwAvgMw(lo, hi, sig.freqHz, sig.dbm, w); continue; }
    const { freqHz: fc, dbm, symbolRateHz: rs, rolloff: a = 0.2 } = sig;
    if (w <= rs / 10) mw += lin(dbm) / rs * ENBW * rbwHz * (rcCum(hi - fc, rs, a) - rcCum(lo - fc, rs, a)) / (hi - lo);
    else {
      const width = (1 + a) * rs, step = width / SUBTONES;
      subtoneDb(a).forEach((wDb, i) => { mw += cwAvgMw(lo, hi, fc - width / 2 + (i + 0.5) * step, dbm + wDb, w); });
    }
  }
  return mw;
}

// Peak detector: the highest response anywhere in the bucket. It peaks at the point nearest a signal's centre,
// so those points are the candidates; signals too far away to matter there are skipped.
function bucketPeakDbm(f, binHz, signals, rbwHz) {
  const lo = f - binHz / 2, hi = f + binHz / 2;
  let best = signalDbmAt(f, signals, rbwHz);
  for (const sig of signals) {
    const x = Math.min(hi, Math.max(lo, sig.freqHz));
    const reach = 5 * (sig.widthHz ?? rbwHz) + (sig.kind === 'cw' ? 0 : (1 + (sig.rolloff ?? 0.2)) * sig.symbolRateHz / 2);
    if (x !== f && Math.abs(x - sig.freqHz) <= reach) best = Math.max(best, signalDbmAt(x, signals, rbwHz));
  }
  return best;
}

// One displayed point covering the bucket fHz ± binHz/2. Steady CW power S and noise-like power N in mW; a raw sample is cwNoise(S, N).
// Modulated carriers are noise-like, so their power joins N. Peak sees the bucket's highest response, Average its mean,
// Sample only the bucket centre (so it can miss a narrow tone). The detector and avg type are c's: a noise marker can force them.
// Normal (Rosenfell) reads like Peak where a signal is at least as strong as the noise; on noise alone, even points
// (index i) read the peak and odd ones the negative peak. floorDbm raises the noise (the FFT segment's ADC dynamic-range limit).
export function pointDbm(fHz, binHz, s, c, input, rand, floorDbm = -Infinity, i = 0) {
  const peaky = c.detector === 'peak' || c.detector === 'normal';
  const inBucket = (sigs) => !sigs.length ? 0
    : peaky ? lin(bucketPeakDbm(fHz, binHz, sigs, c.rbwHz))
      : c.detector === 'average' ? bucketAvgMw(fHz - binHz / 2, fHz + binHz / 2, sigs, c.rbwHz)
        : lin(signalDbmAt(fHz, sigs, c.rbwHz));
  const S = inBucket(input.signals.filter((x) => x.kind === 'cw'));
  const own = lin(Math.max(floorDbm, noiseDbm(s, c, input.extNoiseDbmHz, fHz)));
  const carriers = inBucket(input.signals.filter((x) => x.kind !== 'cw'));
  const N = own + carriers;
  const m = Math.max(1, Math.round(binHz / c.rbwHz));
  // Independent samples per point: the RBW cells in the bucket, or dwell × RBW when the sweep lingers. An FFT bin is one capture.
  const n = c.type === 'swept' ? Math.max(m, Math.round(c.sweepS / POINTS * c.rbwHz)) : m;
  const k = c.vbwHz < c.rbwHz ? c.rbwHz / c.vbwHz : 1;
  // Log-domain mean of the raw sample: −2.51 dB for pure noise, the steady level when S ≫ N.
  const logMean = db(S + N * lin(-LOG_BIAS_DB));
  // Its sd in dB: 5.57 dB for pure noise, about 4.343·√(2N/S) once the CW dominates.
  const logSd = S === 0 ? LOG_SD_DB : Math.min(LOG_SD_DB, 4.343 * Math.sqrt(2 * N / S + (N / S) ** 2));
  const sample = () => k > 1 ? logMean + logSd / Math.sqrt(k) * normal(rand) : db(cwNoise(S, N, rand));

  if (c.detector === 'sample') return sample();
  // VBW-smoothed samples are independent only every 1/VBW, so k > 1 leaves n / k of them.
  const draws = Math.min(MAX_PEAK_DRAWS, Math.max(1, Math.round(n / k)));
  if (c.detector === 'normal' && S + carriers < own && i % 2) {
    // Negative peak: the min of n Exp(1)·N draws is Exp(1)·N/n.
    if (k === 1) return db(N * -Math.log(1 - rand()) / n);
    let min = Infinity;
    for (let j = draws; j > 0; j--) min = Math.min(min, sample());
    return min;
  }
  if (peaky) {
    // The CW draw against the closed-form max of the other n − 1 noise draws (none when n = 1).
    if (k === 1) return db(Math.max(cwNoise(S, N, rand), n > 1 ? N * -Math.log(1 - rand() ** (1 / (n - 1))) : 0));
    let max = -Infinity;
    for (let j = draws; j > 0; j--) max = Math.max(max, sample());
    return max;
  }
  // average: the video filter smooths whichever domain is averaged, so the point averages over n samples or the VBW's k, whichever is more.
  const avgN = Math.max(n, k), cnt = Math.round(avgN);
  if (c.avgType === 'log') {
    if (avgN > 30) return logMean + logSd / Math.sqrt(avgN) * normal(rand);
    let sum = 0;
    for (let i = 0; i < cnt; i++) sum += db(cwNoise(S, N, rand));
    return sum / cnt;
  }
  // Power variance of a CW in noise is N² + 2SN. The normal shortcut can dip below zero power on a rare deep draw; clamp it 60 dB down.
  if (avgN > 30) return db(Math.max(1e-6 * (S + N), S + N + Math.sqrt(N * N + 2 * S * N) * normal(rand) / Math.sqrt(avgN)));
  let sum = 0;
  for (let i = 0; i < cnt; i++) sum += cwNoise(S, N, rand);
  return db(sum / cnt);
}

const gainDb = (s, c) => (s.preamp ? PREAMP_GAIN_DB : 0) - c.attenDb;

export const mixerDbm = (signals, s, c) => powerSum(...signals.map((x) => x.dbm)) + gainDb(s, c);

// Levels stay referred to the input; overload, compression and IM3 are decided at the mixer.
export function frontEnd(signals, s, c) {
  const pm = mixerDbm(signals, s, c), g = gainDb(s, c);
  // Calibrated so the gain is exactly 1 dB low at the mixer P1dB.
  const compressDb = Math.max(0, 0.5 * (pm - (MIXER_P1DB_DBM - 2)));
  const out = compressDb ? signals.map((x) => ({ ...x, dbm: x.dbm - compressDb })) : [...signals];
  const [a, b] = signals.filter((x) => x.kind === 'cw' || x.kind === 'carrier').sort((x, y) => y.dbm - x.dbm);
  if (b) {
    // Textbook 2·P1 + P2 − 2·IIP3 at the mixer, back to the input, compressed like the tones and
    // capped 6 dB under the weaker displayed tone (the cubic law fails deep in compression).
    const cap = b.dbm - compressDb - 6;
    const im = (p1, p2) => Math.min(cap, 2 * (p1 + g) + (p2 + g) - 2 * MIXER_IIP3_DBM - g - compressDb);
    out.push(
      { kind: 'cw', freqHz: 2 * a.freqHz - b.freqHz, dbm: im(a.dbm, b.dbm) },
      { kind: 'cw', freqHz: 2 * b.freqHz - a.freqHz, dbm: im(b.dbm, a.dbm) },
    );
  }
  return { signals: out, overload: pm > MIXER_P1DB_DBM - 10, compressDb };
}

// Points i0..i1-1. Signal timing is the source's job: it sets q (FFT) or presence (swept) per call.
export function sweepRange(s, c, input, i0, i1, rand) {
  const fft = c.type === 'fft', start = s.centerHz - s.spanHz / 2, binHz = s.spanHz / (POINTS - 1);
  const fe = frontEnd(fft ? input.signals.filter((x) => (x.q ?? 1) > 0) : input.signals, s, c).signals;
  const acqS = 2 / c.rbwHz;
  // Too fast a sweep: a CW's response drops peakLossDb and widens to keep its power, as an ideal Gaussian chirp does.
  // Noise-like signals (carriers, noise) are not swept tones, so they keep their density.
  const chirp = (x) => (x.kind === 'cw' ? { ...x, dbm: x.dbm - c.peakLossDb, widthHz: c.rbwHz * lin(c.peakLossDb) } : x);
  const shown = fft
    ? fe.map((x) => ((x.q ?? 1) < 1 ? { ...x, dbm: x.dbm + db(x.q), widthHz: Math.max(c.rbwHz, 1 / (x.q * acqS)) } : x))
    : c.uncal ? fe.map(chirp) : fe; // at or above the auto sweep time the analyzer is calibrated (loss < 0.1 dB)
  const seg = (f) => Math.min(c.segments - 1, Math.floor((f - start) / FFT_SEG_HZ));
  const top = new Array(c.segments).fill(-Infinity); // strongest signal per FFT segment
  // shortcut: a wide carrier straddling a segment boundary counts only in its centre's segment; upgrade by splitting its power across segments.
  if (fft) for (const x of fe) if (x.freqHz >= start && x.freqHz <= start + s.spanHz) top[seg(x.freqHz)] = Math.max(top[seg(x.freqHz)], x.dbm);
  const inp = { ...input, signals: shown }, out = new Float32Array(i1 - i0);
  for (let i = i0; i < i1; i++) {
    const f = start + i * binHz;
    out[i - i0] = pointDbm(f, binHz, s, c, inp, rand, fft ? top[seg(f)] - FFT_DR_DB : -Infinity, i);
  }
  return out;
}

export function checkInput(input, connection) {
  const p = powerSum(...input.signals.map((x) => x.dbm));
  if (p > MAX_INPUT_DBM) {
    return { cause: 'power', text: `The input saw +${p.toFixed(1)} dBm, above its +${MAX_INPUT_DBM} dBm limit, and the input mixer burned out.` };
  }
  if (Math.abs(input.dcVolts) > MAX_DC_V && !connection.dcBlock) {
    return { cause: 'dc', text: `The input saw ${input.dcVolts} V DC with no DC block in the line, and the input mixer burned out.` };
  }
  return null;
}

// One trace point after a new sweep. prev = null starts fresh. n is the sweep number in the average,
// capped at the count by the caller, so past the count it becomes an exponential average.
export function combine(mode, prev, next, n, avgType) {
  if (mode === 'view') return prev;
  if (prev == null || mode === 'write') return next;
  if (mode === 'max') return Math.max(prev, next);
  if (mode === 'min') return Math.min(prev, next);
  if (avgType === 'log') return prev + (next - prev) / n;
  return db(lin(prev) + (lin(next) - lin(prev)) / n);
}
