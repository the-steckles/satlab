import { POINTS } from './settings.js';
import { ENBW } from './engine.js';

const lin = (db) => 10 ** (db / 10);
const SAMPLE_BIAS_DB = 2.51; // log-average / sample detectors read this far below the power mean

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

export function noiseMarkerDbmHz(trace, idx, s, c) {
  const w = trace.slice(Math.max(0, idx - 5), idx + 6);
  const mean = w.reduce((x, v) => x + lin(v), 0) / w.length;
  const bias = s.detector === 'sample' || s.avgType === 'log' ? SAMPLE_BIAS_DB : 0;
  return 10 * Math.log10(mean) - 10 * Math.log10(ENBW * c.rbwHz) + bias;
}

export function channelPowerDbm(trace, s, c, centerHz, bwHz) {
  const binHz = s.spanHz / (POINTS - 1);
  let sum = 0;
  trace.forEach((v, i) => { if (Math.abs(freqOf(i, s) - centerHz) <= bwHz / 2) sum += lin(v); });
  return 10 * Math.log10(sum * binHz / (ENBW * c.rbwHz));
}
