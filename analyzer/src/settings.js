import { autoRbwHz, nearestStep } from '../../lib/analyzer.js';

export const FREQ_MIN_HZ = 9e3, FREQ_MAX_HZ = 26.5e9;
export const MAX_INPUT_DBM = 30, MAX_DC_V = 0, DC_BLOCK_LOSS_DB = 0.5;
export const NF_DB = 24, PREAMP_GAIN_DB = 20, PREAMP_NF_DB = 9;
export const MIXER_TARGET_DBM = -10, MIXER_P1DB_DBM = -3, MIXER_IIP3_DBM = 10;
export const ATTEN_MIN_AUTO_DB = 10, ATTEN_MAX_DB = 70, ATTEN_STEP_DB = 2;
export const MIN_SWEEP_S = 1e-3, SWEEP_K = 2.5, DISPLAY_CAP_S = 10;
export const FFT_SEG_HZ = 10e6, FFT_DR_DB = 70, FFT_AUTO_MAX_RBW_HZ = 3e3, FFT_OVERHEAD_S = 2e-3;
export const POINTS = 1001;
export const MIN_SPAN_HZ = 10;
export const RBW_STEPS = [1, 3, 10, 30, 100, 300, 1e3, 3e3, 10e3, 30e3, 100e3, 300e3, 1e6, 3e6, 8e6];
export const VBW_STEPS = RBW_STEPS;
export const AUTO_RBW_MAX_HZ = 3e6;
const AUTO_RBW_STEPS = RBW_STEPS.filter((x) => x <= AUTO_RBW_MAX_HZ);
// Extra noise figure over the low band, stepping up with the microwave bands as on a real analyzer.
export const nfStepDb = (fHz) => (fHz > 13.6e9 ? 8 : fHz > 3.6e9 ? 4 : 0);

export const DEFAULTS = Object.freeze({
  // Preset is full span, as on a Keysight-style analyzer.
  centerHz: (FREQ_MIN_HZ + FREQ_MAX_HZ) / 2, spanHz: FREQ_MAX_HZ - FREQ_MIN_HZ, cfStepHz: 0,
  refDbm: 0, refOffsetDb: 0, dbPerDiv: 10, attenAuto: true, attenDb: 10, preamp: false,
  rbwAuto: true, rbwHz: 1e6, vbwAuto: true, vbwHz: 1e6, spanRbwRatio: 100, vbwRbwRatio: 1,
  sweepAuto: true, sweepS: 0, sweepType: 'auto', continuous: true,
  detector: 'auto', avgType: 'auto',
  traces: Object.freeze([
    Object.freeze({ mode: 'write', count: 100, show: true }),
    Object.freeze({ mode: 'write', count: 100, show: false }),
    Object.freeze({ mode: 'write', count: 100, show: false }),
  ]),
  markers: Object.freeze([]),
  meas: null,
});

// Traces and refDbm stay input-referred; Ref Lvl Offset (an external gain or loss) applies only to what is shown.
export const displayDbm = (v, s) => v + s.refOffsetDb;

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const ok = (x) => Number.isFinite(x) && x > 0;

export function clampSettings(next, prev) {
  const s = { ...next };
  for (const k of ['spanHz', 'rbwHz', 'vbwHz', 'sweepS']) if (!ok(s[k])) s[k] = prev[k];
  if (!Number.isFinite(s.centerHz)) s.centerHz = prev.centerHz;
  s.spanHz = clamp(s.spanHz, MIN_SPAN_HZ, FREQ_MAX_HZ - FREQ_MIN_HZ);
  s.centerHz = clamp(s.centerHz, FREQ_MIN_HZ + s.spanHz / 2, FREQ_MAX_HZ - s.spanHz / 2);
  return s;
}

export function couple(s) {
  const span = s.spanHz;
  const rbwHz = s.rbwAuto ? autoRbwHz(span, AUTO_RBW_STEPS, s.spanRbwRatio) : s.rbwHz;
  const vbwHz = s.vbwAuto ? nearestStep(rbwHz * s.vbwRbwRatio, VBW_STEPS) : s.vbwHz;
  const attenDb = s.attenAuto
    ? clamp(Math.ceil((s.refDbm - MIXER_TARGET_DBM) / ATTEN_STEP_DB) * ATTEN_STEP_DB, ATTEN_MIN_AUTO_DB, ATTEN_MAX_DB)
    : s.attenDb;
  const type = s.sweepType === 'auto' ? (rbwHz <= FFT_AUTO_MAX_RBW_HZ ? 'fft' : 'swept') : s.sweepType;
  const segments = Math.ceil(span / FFT_SEG_HZ);
  const minSweepS = type === 'fft'
    ? segments * (2 / rbwHz + FFT_OVERHEAD_S)
    : Math.max(MIN_SWEEP_S, SWEEP_K * span / (rbwHz * Math.min(rbwHz, vbwHz)));
  const sweepS = type === 'swept' && !s.sweepAuto ? s.sweepS : minSweepS;
  const swept = type === 'swept';
  const mu = swept ? span / (sweepS * rbwHz * Math.min(rbwHz, vbwHz)) : 0;
  // Like a real analyzer, a noise marker or channel power reads the true power: Average detector, power averaging.
  const detForcedBy = s.markers.some((m) => m.mode === 'noise') ? 'Noise Mkr' : s.meas ? 'Ch Pwr' : null;
  // Auto: Normal for viewing, Average while a shown trace averages; Log-Pwr averaging unless a measurement forces Power.
  const detAuto = s.detector === 'auto', avgAuto = s.avgType === 'auto';
  const autoDet = s.traces.some((t) => t.show && t.mode === 'avg') ? 'average' : 'normal';
  return {
    rbwHz, vbwHz, attenDb, type, sweepS, minSweepS,
    detector: detForcedBy ? 'average' : detAuto ? autoDet : s.detector,
    avgType: detForcedBy ? 'power' : avgAuto ? 'log' : s.avgType,
    detForcedBy, detAuto, avgAuto,
    uncal: swept && sweepS < minSweepS,
    mu,
    peakLossDb: swept ? 5 * Math.log10(1 + (0.441 * mu) ** 2) : 0,
    segments,
    displaySweepS: Math.min(sweepS, DISPLAY_CAP_S),
    capped: sweepS > DISPLAY_CAP_S,
  };
}
