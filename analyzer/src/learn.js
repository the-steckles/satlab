// Pure Learn helpers, so main.js stays wiring and the rules stay testable.
import { parseLesson } from '../../lib/suite.js';
import { DEFAULTS, couple, displayDbm, POINTS } from './settings.js';
import { sweepRange } from './engine.js';
import { BENCH_DEFAULTS, benchInput } from './bench.js';
import { mergeGen, floorDb } from './lessons.js';

// What a completed sweep showed, so a step can ask that each mode was actually seen.
// The avg type counts only when the learner chose it (not Auto), and carries dB/div so a step can ask for a readable scale.
// With Channel Power on it also carries the channel width, so a step can ask for a reading at each width.
export const sweepEvents = (s, c) => [`sweep:det:${c.detector}`, `sweep:avg:${c.avgAuto ? 'auto' : c.avgType}:${s.dbPerDiv}dB`, `sweep:type:${c.type}`,
  ...(s.meas ? [`sweep:chbw:${Math.round(s.meas.bwHz)}`] : [])];

// Fresh copies, so the learner's edits never reach the saved start.
export const restartPlan = (snap) => structuredClone({ s: snap.s, gen: snap.gen });

export function lessonFromSearch(search, lessons) {
  const i = lessons.findIndex((l) => l.id === new URLSearchParams(search).get('lesson'));
  return i >= 0 ? i : parseLesson(search, lessons.length);
}

// ?tab=bench|station|watch opens that tab. Anything else is Learn, which keeps its ?lesson= address.
export const TABS = ['learn', 'bench', 'station', 'watch'];
export const tabFromSearch = (search) => {
  const t = new URLSearchParams(search).get('tab');
  return TABS.includes(t) ? t : 'learn';
};

// Where a step's setup puts the noise floor (divisions above the bottom line), and whether every signal is under the top line.
export function floorCheck(setupS, gen, rand) {
  const s = { ...DEFAULTS, ...setupS }, c = couple(s), input = benchInput(mergeGen(BENCH_DEFAULTS, gen), 0);
  const ref = displayDbm(s.refDbm, s);
  const floorDiv = (displayDbm(floorDb(sweepRange(s, c, input, 0, POINTS, rand)), s) - (ref - 10 * s.dbPerDiv)) / s.dbPerDiv;
  return { floorDiv, topOk: input.signals.every((x) => displayDbm(x.dbm, s) <= ref + 0.5) };
}
