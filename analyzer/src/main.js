import { mountSuite, writeLesson } from '../../lib/suite.js';
import { attachPlotPointer, freqAt, boxView } from '../../lib/analyzer.js';
import { DEFAULTS, couple, displayDbm, POINTS, FREQ_MIN_HZ, FREQ_MAX_HZ, MIN_SPAN_HZ, FFT_SEG_HZ, DISPLAY_CAP_S } from './settings.js';
import { saveState, recallState, unfreeze } from './traces.js';
import { sweepRange, frontEnd, combine, mulberry32 } from './engine.js';
import { peakIndex, nextPeakIndex, nextPeakLeft, nextPeakRight, freqOf, noiseMarkerDbmHz, channelPowerDbm } from './markers.js';
import { BENCH_DEFAULTS, benchInput, mountGenerator } from './bench.js';
import { mountPanel, PARAMS } from './panel.js';
import { LESSONS, mergeGen, floorDb } from './lessons.js';
import { sweepEvents, restartPlan, lessonFromSearch, tabFromSearch, TABS } from './learn.js';
import { mountStation } from './stationui.js';
import { mountWatch, carrierLabels } from './watch.js';
import { drawScreen, PLOT, fmtCenter, fmtHz, fmtTime } from './screen.js';

const suite = mountSuite('analyzer');
const $ = (id) => document.getElementById(id);
const gen = structuredClone(BENCH_DEFAULTS);
const benchSource = (t, w) => benchInput(gen, t, w);
let lgen = mergeGen(BENCH_DEFAULTS); // Learn's own signals, so lessons never overwrite the Bench generator
const learnSource = (t, w) => benchInput(lgen, t, w);
const saved = {}; // each tab keeps its own settings and trace data; a tab's first visit starts from its own view
const savedStates = {}; // SAVE > Save State + Traces, one slot per tab, this session only
const show = (tab) => {
  if (tab === state.tab) return;
  saved[state.tab] = saveState(state.s, state.traces);
  state.tab = null; // restoring is not the learner's doing, so no tab sees its events
  const back = saved[tab];
  if (back) { onChange(back.s); state.traces.forEach((t, k) => t.set(back.traces[k])); panel.refresh(); } // onChange restarts the sweep; no UNDO entry
  else { // a tab never sees another tab's frozen data
    state.traces.forEach((t) => t.fill(NaN));
    if (unfreeze(state.s) !== state.s) { onChange(unfreeze(state.s)); panel.refresh(); }
  }
  state.tab = tab;
  document.body.dataset.tab = tab;
  // Each tab has its own address, so a refresh reopens the tab the learner is on.
  // The lesson rides along, so a refresh on another tab still returns to the same Learn step.
  writeLesson(learn.i, tab === 'learn' ? {} : { tab });
  setToggle();
  for (const t of TABS) $(`tab-${t}`).setAttribute('aria-pressed', String(t === tab));
  if (tab === 'watch') watch.enter();
  if (tab === 'station') station.enter();
  if (tab === 'bench' || tab === 'learn') setInputSource(tab === 'learn' ? learnSource : benchSource);
  panel.highlight(tab === 'learn' ? LESSONS[learn.i].keys : []);
};
for (const t of TABS) $(`tab-${t}`).addEventListener('click', () => show(t));
$('aboutBtn').addEventListener('click', () => $('aboutDialog').showModal());
$('aboutClose').addEventListener('click', () => $('aboutDialog').close());
// Phone layout (<= 720 px): the lesson collapses, and the keypad entry line moves down to sit just above the keypad.
const TOGGLE_NOUN = { learn: 'lesson', bench: 'generator', station: 'case', watch: 'report' };
const setToggle = () => {
  const c = $('lessonRow').classList.contains('collapsed');
  $('lessonToggle').textContent = `${c ? 'Show' : 'Hide'} ${TOGGLE_NOUN[document.body.dataset.tab]}`;
  $('lessonToggle').setAttribute('aria-expanded', String(!c));
};
$('lessonToggle').addEventListener('click', () => { $('lessonRow').classList.toggle('collapsed'); setToggle(); });
const phone = matchMedia('(max-width:720px)');
const placeEntry = () => { const e = document.querySelector('.entry'); if (phone.matches) $('panel').insertBefore(e, $('keypad')); else $('softkeys').prepend(e); };
phone.addEventListener('change', placeEntry);

// Tasks 9–13 read and extend this. `seen` collects events for Learn mode.
export const state = {
  tab: 'learn', s: { ...DEFAULTS }, c: couple(DEFAULTS), source: learnSource, input: learnSource(0, 0),
  sweep: { idx: 0, elapsed: 0, simTimeS: 0, done: 0, total: 0, running: true, last: 0 }, // total never resets
  traces: [0, 1, 2].map(() => new Float32Array(POINTS)),
  overload: false, box: null, log: [], seen: new Set(), rand: mulberry32(1),
  get markers() { return this.s.markers; },
};

// Only what the learner does on the Learn tab completes a Learn step.
const see = (e) => { if (state.tab === 'learn') state.seen.add(e); };

export function restartSweep() {
  Object.assign(state.sweep, { idx: 0, elapsed: 0, done: 0, running: true, writtenS: state.sweep.simTimeS });
  state.traces.forEach((t, k) => { if (state.s.traces[k].mode !== 'view') t.fill(NaN); }); // View traces are frozen
}

export function setInputSource(fn) { state.source = fn; restartSweep(); }

function onChange(next) {
  const prev = state.s, prevC = state.c;
  state.s = next; state.c = couple(next);
  if (next.detector !== prev.detector) see(`det:${next.detector}`);
  if (next.avgType !== prev.avgType) see(`avg:${next.avgType}`);
  if (state.c.type !== prevC.type) see(`type:${state.c.type}`);
  // How many sweeps an average held when it was frozen; read before the restart below zeroes sweep.done.
  next.traces.forEach((t, k) => { if (t.mode === 'view' && prev.traces[k].mode === 'avg') learn.frozenAvgSweeps[k] = Math.min(state.sweep.done, prev.traces[k].count); });
  // Moving a marker or the channel must not wipe a max hold or an average; a detector they force does.
  if (Object.keys(next).some((k) => k !== 'markers' && k !== 'meas' && next[k] !== prev[k])
    || state.c.detector !== prevC.detector || state.c.avgType !== prevC.avgType) restartSweep();
}

const NEXT = { nextPeak: nextPeakIndex, nextPkRight: nextPeakRight, nextPkLeft: nextPeakLeft };
const clean = (t) => Array.from(t, (v) => (Number.isNaN(v) ? -Infinity : v)); // unswept points never win a peak search

function onAction(name, n = 0) {
  const { s } = state, m = s.markers[n], t = m && state.traces[m.trace ?? 0];
  const withIdx = (idx) => s.markers.map((x, i) => (i === n ? { ...x, idx } : x));
  if (name === 'single' || name === 'continuous') restartSweep();
  else if (name === 'saveState') savedStates[state.tab] = saveState(s, state.traces);
  else if (name === 'recallState') {
    if (!savedStates[state.tab]) return panel.flash('Nothing saved');
    const r = recallState(savedStates[state.tab]);
    panel.commit(r.s);
    state.traces.forEach((t, k) => t.set(r.traces[k])); // after commit: its restart must not leave the old data
  }
  else if (!m) return;
  else if (name === 'peak') {
    const i = peakIndex(clean(t));
    panel.commit({ ...s, markers: withIdx(i) });
    see('peak');
    if (state.tab !== 'learn') return;
    if (state.overload || state.c.uncal) { learn.readings = []; learn.hint = true; renderStep(); } // a dirty reading spoils the set
    else if (Number.isFinite(t[i])) {
      learn.readings.push({ dbm: displayDbm(t[i], s), hz: freqOf(i, s), binHz: s.spanHz / (POINTS - 1), sweepNo: state.sweep.total, aboveFloor: t[i] - floorDb(t) });
      learn.hint = false;
      renderStep(); // updates the cw step's reading counter
    }
  }
  else if (name in NEXT) { const i = NEXT[name](clean(t), m.idx); if (i >= 0) { panel.commit({ ...s, markers: withIdx(i) }); see('nextPeak'); } } // any of the three counts as Next Peak
  else if (name === 'mkrToCf') panel.commit({ ...s, centerHz: freqOf(m.idx, s), markers: withIdx((POINTS - 1) / 2) });
  else if (name === 'mkrToRef' && Number.isFinite(t[m.idx])) panel.commit(PARAMS.ref.set(s, Math.round(displayDbm(t[m.idx], s) * 10) / 10));
}

const panel = mountPanel({ getState: () => ({ s: state.s, c: state.c, tab: state.tab }), onChange, onAction });
placeEntry();

const station = mountStation({ state, panel, setInputSource, onAction });
station.init();
const watch = mountWatch({ state, panel, setInputSource });

attachPlotPointer($('screen'), { left: PLOT.left, right: PLOT.right }, {
  click: (f) => panel.commit({ ...state.s, centerHz: freqAt(f, state.s.centerHz, state.s.spanHz) }),
  box: (a, b) => panel.commit({ ...state.s, ...boxView(a, b, state.s.centerHz, state.s.spanHz, MIN_SPAN_HZ, FREQ_MAX_HZ - FREQ_MIN_HZ) }),
  drag: (a, b) => { state.box = b == null ? null : { fromFrac: a, toFrac: b }; },
});

// First point of FFT segment k (segment k holds the points whose frequency falls in its 10 MHz).
const segEdge = (k, s, c) => (k >= c.segments ? POINTS : Math.ceil((k * FFT_SEG_HZ * (POINTS - 1)) / s.spanHz - 1e-9));

// winS is the scenario time since the last frame. A swept write sees anything on during it: one slow frame can
// stand for many fast sweeps, and sampling a single instant per frame can alias away a short burst every time.
function write(i0, i1, winS) {
  const { s, c, sweep, traces } = state, fft = c.type === 'fft';
  const input = state.input = fft ? state.source(sweep.simTimeS, 2 / c.rbwHz) : state.source(sweep.simTimeS - winS, winS);
  // Same q-filtered list sweepRange uses, so the overload note agrees with the trace.
  state.overload = frontEnd(fft ? input.signals.filter((x) => (x.q ?? 1) > 0) : input.signals, s, c).overload;
  const data = sweepRange(s, c, input, i0, i1, state.rand);
  s.traces.forEach((tr, k) => {
    if (!tr.show || tr.mode === 'view') return;
    const t = traces[k], n = Math.min(sweep.done + 1, tr.count);
    for (let i = i0; i < i1; i++) t[i] = combine(tr.mode, sweep.done ? t[i] : null, data[i - i0], n, c.avgType);
  });
  sweep.idx = i1;
  sweep.writtenS = sweep.simTimeS;
}

function advance(now) {
  const { s, c, sweep } = state;
  const dt = Math.min(0.1, (now - sweep.last) / 1000);
  sweep.last = now;
  // An idle Single sweep still lets scenario time run (the Watch clock, intermittent connectors), at real time.
  if (!sweep.running) { sweep.simTimeS += dt; return; }
  if (c.type === 'swept') learn.sweptS += dt; // how long the learner has watched Swept run (fftspeed)
  // shortcut: compresses scenario time during capped sweeps; upgrade if Watch timing needs to stay wall-clock
  const simDt = (dt * c.sweepS) / c.displaySweepS;
  sweep.simTimeS += simDt;
  const elapsed = (sweep.elapsed += dt); // clamped like the sim clock, so a hidden tab pauses the sweep
  const target = c.type === 'fft'
    ? segEdge(Math.floor(elapsed / (c.displaySweepS / c.segments)), s, c) // whole segments, one per capture
    : Math.min(POINTS, Math.floor((elapsed / c.displaySweepS) * POINTS));
  // The window runs from the last write, so frames that wrote no point still have their time covered.
  if (target > sweep.idx) write(sweep.idx, target, sweep.simTimeS - (sweep.writtenS ?? sweep.simTimeS - simDt));
  if (sweep.idx < POINTS) return;
  sweep.done++; sweep.total++;
  sweepEvents(s, c).forEach(see);
  if (s.continuous) Object.assign(sweep, { idx: 0, elapsed: 0 });
  else sweep.running = false;
}

const num = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d).replace('-', '−') : '—');
const signed = (hz) => (hz < 0 ? `−${fmtHz(-hz)}` : `+${fmtHz(hz)}`);

function readout() {
  const { s, c, traces } = state, lines = [], sel = panel.selection().marker;
  s.markers.forEach((m, k) => {
    if (!s.traces[m.trace ?? 0].show) return;
    const t = traces[m.trace ?? 0], at = fmtCenter(freqOf(m.idx, s), s.spanHz), mark = k === sel ? '▶ ' : '';
    if (m.mode === 'delta') {
      const r = m.refIdx ?? m.idx;
      lines.push(`${mark}ΔMkr${k + 1} ${signed(freqOf(m.idx, s) - freqOf(r, s))}  ${num(t[m.idx] - t[r])} dB`);
    } else if (m.mode === 'noise') lines.push(`${mark}Mkr${k + 1} ${at}  ${num(displayDbm(noiseMarkerDbmHz(t, m.idx, c), s))} dBm/Hz`);
    else lines.push(`${mark}Mkr${k + 1} ${at}  ${num(displayDbm(t[m.idx], s))} dBm`);
  });
  if (s.meas) {
    const p = channelPowerDbm(clean(traces[0]), s, c, s.centerHz, s.meas.bwHz);
    lines.push(p === -Infinity ? 'Ch Pwr: widen the channel' : `Ch Pwr ${num(displayDbm(p, s))} dBm / ${fmtHz(s.meas.bwHz)}`);
  }
  return lines;
}

function notes() {
  const { c, sweep } = state, out = [];
  if (state.overload) { out.push('IF OVERLOAD: raise the attenuation'); see('overload'); }
  if (c.uncal) { out.push('MEAS UNCAL: sweeping faster than the RBW allows'); see('uncal'); }
  if (c.capped) out.push(`Real sweep: ${fmtTime(c.sweepS)}. Shown in ${DISPLAY_CAP_S} s`);
  const segS = c.displaySweepS / c.segments;
  if (c.type === 'fft' && sweep.running && segS > 0.05) {
    out.push(`FFT: capturing segment ${Math.min(c.segments, Math.floor(sweep.elapsed / segS) + 1)} of ${c.segments}`);
  }
  return out.slice(0, 2); // two lines at most, so they never reach the right-aligned readout
}

function draw() {
  const { s, c, sweep } = state, fft = c.type === 'fft';
  drawScreen($('screen'), {
    s, c,
    traces: state.traces.map((t, k) => (s.traces[k].show ? t : null)),
    // a sweep line only where the eye can follow it
    sweepIdx: sweep.running && !fft && c.displaySweepS > 0.1 ? sweep.idx : null,
    segments: fft && c.segments > 1 ? Array.from({ length: c.segments - 1 }, (_, k) => segEdge(k + 1, s, c)) : null,
    box: state.box, markers: s.markers, readout: readout(), notes: notes(),
    selected: panel.selection().marker,
    avg: (() => { const t = s.traces.find((x) => x.show && x.mode === 'avg'); return t && { n: Math.min(sweep.done, t.count), N: t.count }; })(),
    spots: state.tab === 'learn' ? spotsOf(LESSONS[learn.i]) : [],
    labels: state.tab === 'watch' ? carrierLabels() : null,
  });
}

// ---- Learn ---------------------------------------------------------------
// snap is the step's start ({ s, gen, start }), taken when the step opens; Restart returns to it.
const learn = { i: 0, prev: -1, visits: 0, done: false, readings: [], hint: false, snap: null, sweptS: 0, frozenAvgSweeps: [0, 0, 0] };

// The step's own start, minus what the learner did: fresh traces and markers, no readings, first menu.
function beginStep(l) {
  Object.assign(learn, { done: false, readings: [], hint: false, sweptS: 0, frozenAvgSweeps: [0, 0, 0] });
  state.seen.clear();
  state.traces.forEach((t) => t.fill(NaN)); // View traces too
  if (unfreeze(state.s) !== state.s) { onChange(unfreeze(state.s)); panel.refresh(); } // so no frozen, empty trace rides into the step
  if (state.tab === 'learn') { setInputSource(learnSource); panel.highlight(l.keys); }
  panel.resetUi(l.keys[0] ?? 'FREQ');
  renderStep();
}

function openStep(i) {
  const l = LESSONS[i];
  panel.clearUndo('learn'); // UNDO stops at the step's start
  // A jump (URL, Back, retry) applies the nearest earlier setup, so every step opens with its signals.
  const setup = l.setup ?? (learn.prev === i - 1 ? null : LESSONS.slice(0, i).findLast((x) => x.setup)?.setup);
  if (setup) {
    const p = setup(state, ++learn.visits); // the visit number seeds any random placement
    onChange({ ...DEFAULTS, ...p.s }); // not through commit: the step's start is not an UNDO entry
    lgen = mergeGen(BENCH_DEFAULTS, p.gen);
  }
  Object.assign(learn, { i, prev: i, snap: { s: state.s, gen: structuredClone(lgen), start: state.c } });
  writeLesson(i);
  beginStep(l);
}

function restartStep() {
  const { s, gen } = restartPlan(learn.snap);
  panel.commit({ ...s, markers: [] }); // through the panel, so Restart can be undone
  lgen = gen;
  beginStep(LESSONS[learn.i]);
}

const tabButton = (tab) => Object.assign(document.createElement('button'), {
  textContent: `Open the ${tab[0].toUpperCase()}${tab.slice(1)} tab`, onclick: () => show(tab),
});

function renderStep() {
  const l = LESSONS[learn.i], last = learn.i === LESSONS.length - 1, foot = $('lFoot');
  $('lTitle').textContent = `Step ${learn.i + 1} of ${LESSONS.length} · ${l.title}`;
  suite.text($('lWhat'), l.what);
  suite.text($('lDo'), l.do);
  suite.text($('lAfter'), learn.done ? l.after : '');
  $('lAfterBox').hidden = !learn.done;
  $('lBack').disabled = learn.i === 0;
  $('lNext').disabled = !learn.done || last;
  $('lNext').classList.toggle('ready', learn.done && !last);
  foot.replaceChildren();
  if (learn.done && l.tab) foot.append(tabButton(l.tab));
  else if (learn.done && l.see) foot.append(Object.assign(document.createElement('a'), { href: l.see.href, textContent: l.see.text }));
  else if (!learn.done && learn.hint && l.hint) foot.textContent = l.hint;
  else if (l.progress) foot.textContent = l.progress(lessonView());
}

// What a step's done() and progress() see.
const lessonView = () => ({
  s: state.s, c: state.c, traces: state.traces, gen: lgen, overload: state.overload,
  readings: learn.readings, start: learn.snap.start, sweptS: learn.sweptS, frozenAvgSweeps: learn.frozenAvgSweeps,
});

const spotsOf = (l) => (typeof l.spots === 'function' ? l.spots(lessonView()) : l.spots ?? []);

function checkStep() {
  if (state.tab !== 'learn' || learn.done) return;
  if (LESSONS[learn.i].done(lessonView(), state.seen)) { learn.done = true; renderStep(); }
}

$('lRestart').addEventListener('click', restartStep);
$('lBack').addEventListener('click', () => openStep(learn.i - 1));
$('lNext').addEventListener('click', () => openStep(learn.i + 1));
// Only Station can damage the analyzer now. Reset here, not on the dialog's async close event,
// which can land after a quick reconnect and undo it. Esc fires cancel synchronously, so it resets the same way as OK.
const afterDamage = () => station.reset();
$('damageOk').addEventListener('click', () => { $('damageDialog').close(); afterDamage(); });
$('damageDialog').addEventListener('cancel', afterDamage);

function frame(now) {
  advance(now);
  watch.tick();
  station.tick();
  draw();
  checkStep();
  requestAnimationFrame(frame);
}
mountGenerator($('genBox'), gen, () => setInputSource(benchSource));
const startTab = tabFromSearch(location.search); // read before openStep rewrites the address
openStep(lessonFromSearch(location.search, LESSONS));
if (startTab !== 'learn') {
  show(startTab);
  if (startTab === 'bench') { onChange({ ...DEFAULTS }); panel.refresh(); } // a refreshed Bench starts from preset, not from Learn step 1
}
restartSweep();
state.sweep.last = performance.now();
requestAnimationFrame(frame);
