import { POINTS } from './settings.js';
import { ENBW } from './engine.js';

const lin = (db) => 10 ** (db / 10);
const NOISE_HALF_W = 25; // the noise marker averages half a division (51 points) around itself

export const peakIndex = (trace) => trace.reduce((b, v, i) => (v > trace[b] ? i : b), 0);

export const freqOf = (idx, s) => s.centerHz - s.spanHz / 2 + idx * s.spanHz / (POINTS - 1);

export function nextPeakIndex(trace, fromIdx, excursionDb = 6) {
  const top = trace[fromIdx];
  let best = -1;
  for (let i = 1; i < trace.length - 1; i++) {
    if (i === fromIdx || !(trace[i] < top) || trace[i] < trace[i - 1] || trace[i] <= trace[i + 1]) continue;
    if (best >= 0 && trace[i] <= trace[best]) continue;
    const [a, b] = i < fromIdx ? [i, fromIdx] : [fromIdx, i];
    if (trace[i] - Math.min(...trace.slice(a, b + 1)) >= excursionDb) best = i;
  }
  return best;
}

// The deep dips of a dB-scaled noise floor make 6 dB noise "peaks", so a peak must also clear the noise floor
// (the 20th-percentile point, which stays on the noise floor even when carriers fill most of the screen) by this much.
// It stands in for a Keysight peak threshold set just above the noise floor.
const PEAK_OVER_FLOOR_DB = 12;
const thresholdDb = (trace) => {
  const v = trace.filter(Number.isFinite).sort((a, b) => a - b);
  return v.length ? Math.min(v[v.length >> 1], v[Math.floor(v.length * 0.2)] + 6) + PEAK_OVER_FLOOR_DB : Infinity;
};

// Keysight's Next Pk Right: the nearest peak to the right that rises excursionDb above the lowest point since the marker.
// Its top is the highest point before the trace falls excursionDb below it again. A climb cut off by the edge is no peak.
export function nextPeakRight(trace, fromIdx, excursionDb = 6, minDb = thresholdDb(trace)) {
  let lo = trace[fromIdx], top = -1;
  for (let i = fromIdx + 1; i < trace.length; i++) {
    const v = trace[i];
    if (top < 0) { if (v < lo) lo = v; else if (v - lo >= excursionDb && v >= minDb) top = i; }
    else if (v > trace[top]) top = i;
    else if (trace[top] - v >= excursionDb) return top;
  }
  return -1;
}

export const nextPeakLeft = (trace, fromIdx, excursionDb = 6) => {
  const i = nextPeakRight([...trace].reverse(), trace.length - 1 - fromIdx, excursionDb);
  return i < 0 ? -1 : trace.length - 1 - i;
};

// The trace holds Average-detector power readings (couple forces them while a noise marker is on), so no bias correction.
export function noiseMarkerDbmHz(trace, idx, c) {
  const w = trace.slice(Math.max(0, idx - NOISE_HALF_W), idx + NOISE_HALF_W + 1);
  const mean = w.reduce((x, v) => x + lin(v), 0) / w.length;
  return 10 * Math.log10(mean) - 10 * Math.log10(ENBW * c.rbwHz);
}

export function channelPowerDbm(trace, s, c, centerHz, bwHz) {
  const binHz = s.spanHz / (POINTS - 1);
  let sum = 0;
  trace.forEach((v, i) => { if (Math.abs(freqOf(i, s) - centerHz) <= bwHz / 2) sum += lin(v); });
  return 10 * Math.log10(sum * binHz / (ENBW * c.rbwHz));
}
