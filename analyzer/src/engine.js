import { NF_DB, PREAMP_NF_DB } from './settings.js';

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
const expo = (rand) => -Math.log(1 - rand()); // 1 - rand() is in (0, 1]
const normal = (rand) => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());

export function noiseDbm(s, c, extNoiseDbmHz = -Infinity) {
  const bwDb = db(ENBW * c.rbwHz);
  // Attenuation sits before the preamp, so it adds to whichever noise figure is first.
  const own = -174 + (s.preamp ? PREAMP_NF_DB : NF_DB) + c.attenDb + bwDb;
  return powerSum(own, extNoiseDbmHz + bwDb);
}

// Raised-cosine shape (the transmitted, RRC-filtered spectrum), 1 in the flat middle; integrates to Rs.
function rcShape(df, rs, a) {
  const f = Math.abs(df), lo = (1 - a) * rs / 2, hi = (1 + a) * rs / 2;
  if (f <= lo) return 1;
  if (f > hi) return 0;
  return 0.5 * (1 + Math.cos(Math.PI / (a * rs) * (f - lo)));
}

const cwMw = (fHz, freqHz, dbm, rbwHz) => lin(Math.max(-400, dbm - 3.01 * ((fHz - freqHz) / (rbwHz / 2)) ** 2));

function carrierMw(fHz, { freqHz, dbm, symbolRateHz: rs, rolloff: a = 0.2 }, rbwHz) {
  const p = lin(dbm);
  if (rbwHz <= rs / 10) return p / rs * rcShape(fHz - freqHz, rs, a) * ENBW * rbwHz;
  const width = (1 + a) * rs, step = width / SUBTONES;
  const w = Array.from({ length: SUBTONES }, (_, i) => rcShape(-width / 2 + (i + 0.5) * step, rs, a));
  const total = w.reduce((x, y) => x + y, 0);
  return w.reduce((sum, wi, i) => sum + cwMw(fHz, freqHz - width / 2 + (i + 0.5) * step, dbm + db(wi / total), rbwHz), 0);
}

export function signalDbmAt(fHz, signals, rbwHz) {
  let mw = 0;
  for (const sig of signals) mw += sig.kind === 'cw' ? cwMw(fHz, sig.freqHz, sig.dbm, rbwHz) : carrierMw(fHz, sig, rbwHz);
  return mw > 0 ? db(mw) : -400;
}

// One displayed point. Signal S and noise N in mW; a raw sample is S + N·X with X ~ Exp(1).
export function pointDbm(fHz, binHz, s, c, input, rand) {
  const S = input.signals.length ? lin(signalDbmAt(fHz, input.signals, c.rbwHz)) : 0;
  const N = lin(noiseDbm(s, c, input.extNoiseDbmHz));
  const m = Math.max(1, Math.round(binHz / c.rbwHz));
  const k = c.vbwHz < c.rbwHz ? c.rbwHz / c.vbwHz : 1;
  const frac = N / (S + N);
  // Log-domain mean of S + N·X: −2.51 dB for pure noise, the steady level when S ≫ N.
  const logMean = db(S + N * lin(-LOG_BIAS_DB));
  const sample = () => k > 1 ? logMean + LOG_SD_DB / Math.sqrt(k) * frac * normal(rand) : db(S + N * expo(rand));

  if (s.detector === 'sample') return sample();
  if (s.detector === 'peak') {
    if (k === 1) return db(S + N * -Math.log(1 - rand() ** (1 / m)));
    let max = -Infinity;
    for (let i = Math.min(m, MAX_PEAK_DRAWS); i > 0; i--) max = Math.max(max, sample());
    return max;
  }
  // average: VBW is a log-domain filter, so power averaging ignores it.
  if (s.avgType === 'log') {
    if (m > 30) return logMean + LOG_SD_DB / Math.sqrt(m) * frac * normal(rand);
    let sum = 0;
    for (let i = 0; i < m; i++) sum += sample();
    return sum / m;
  }
  if (m > 30) return db(S + N * (1 + normal(rand) / Math.sqrt(m)));
  let sum = 0;
  for (let i = 0; i < m; i++) sum += S + N * expo(rand);
  return db(sum / m);
}
