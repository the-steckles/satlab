import { nearestStep } from '../../lib/analyzer.js';
import {
  DEFAULTS, clampSettings, FREQ_MIN_HZ, FREQ_MAX_HZ, MAX_INPUT_DBM, MAX_DC_V, ATTEN_STEP_DB, ATTEN_MAX_DB,
  MIN_SPAN_HZ, MIN_SWEEP_S, RBW_STEPS, VBW_STEPS, POINTS,
} from './settings.js';
import { fmtHz, fmtCenter, fmtTime } from './screen.js';
import { freqOf } from './markers.js';
import { setTraceMode } from './traces.js';

// ---- units and entry -------------------------------------------------------
const UNIT_X = { GHz: 1e9, MHz: 1e6, kHz: 1e3, Hz: 1, dBm: 1, dB: 1, s: 1, ms: 1e-3 };
export const UNITS = { Hz: ['GHz', 'MHz', 'kHz', 'Hz'], dBm: ['dBm', 'dB'], dB: ['dB', 'dBm'], s: ['s', 'ms'], '': [] };

export function parseEntry(text, unitKey, param) {
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(text.trim())) return null;
  const u = unitKey ?? param.defaultUnit;
  if (u && !UNITS[param.unit].includes(u)) return null;
  const v = Number(text) * (u ? UNIT_X[u] : 1);
  if (!Number.isFinite(v) || (v < 0 && param.min >= 0)) return null; // a negative span, RBW or time is a typing error
  return Math.min(param.max, Math.max(param.min, v)); // past the range goes to the limit, as on a real analyzer
}

export function createUndo(limit = 50) {
  const stacks = new Map(); // one history per tab, so UNDO never loads another tab's settings
  const of = (key) => stacks.get(key) ?? stacks.set(key, []).get(key);
  return {
    push(s, key) { const st = of(key); st.push(s); if (st.length > limit) st.shift(); },
    pop: (key) => of(key).pop() ?? null,
    clear: (key) => { stacks.delete(key); },
  };
}

// ---- parameters ------------------------------------------------------------
// get/set take (s, c|v, ui). Linear params give knobStep(s); the others give next(v, dir) instead.
const P = (key, label, unit, defaultUnit, min, max, extra = {}) => ({
  key, label, unit, defaultUnit, min, max,
  get: (s) => s[key], set: (s, v) => ({ ...s, [key]: v }), ...extra,
});
const stepsNext = (steps) => (v, dir) => {
  const i = steps.indexOf(nearestStep(v, steps));
  return steps[Math.min(steps.length - 1, Math.max(0, i + dir))];
};
// Next round value up or down a ladder of mantissas repeated each decade.
const ladderNext = (mantissas) => (v, dir) => {
  const e = Math.floor(Math.log10(v) + 1e-9);
  const ladder = [-1, 0, 1].flatMap((d) => mantissas.map((m) => +(m * 10 ** (e + d)).toPrecision(6)));
  return dir > 0 ? ladder.find((x) => x > v * 1.0001) : [...ladder].reverse().find((x) => x < v * 0.9999);
};
const next125 = ladderNext([1, 2, 5]);
const nextFine = ladderNext([1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8]);
const mk = (s, ui) => s.markers[ui.marker ?? 0];
const setMarker = (s, n, patch) => {
  const arr = [...s.markers];
  while (arr.length <= n) arr.push({ mode: 'normal', idx: (POINTS - 1) / 2, trace: 0 });
  arr[n] = { ...arr[n], ...patch };
  return { ...s, markers: arr };
};
const setTrace = (s, n, patch) => ({ ...s, traces: s.traces.map((t, i) => (i === n ? { ...t, ...patch } : t)) });

export const PARAMS = {
  // The knob tunes finely; the step keys jump by CF Step (Auto: one column), as on a bench analyzer.
  center: P('centerHz', 'Center Freq', 'Hz', 'MHz', FREQ_MIN_HZ, FREQ_MAX_HZ, { knobStep: (s) => s.spanHz / 100, stepKey: (s) => s.cfStepHz || s.spanHz / 10 }),
  start: P('centerHz', 'Start Freq', 'Hz', 'MHz', FREQ_MIN_HZ, FREQ_MAX_HZ, {
    get: (s) => s.centerHz - s.spanHz / 2, knobStep: (s) => s.spanHz / 10,
    // an inverted range is ignored rather than guessed at
    set: (s, v) => { const stop = s.centerHz + s.spanHz / 2; return stop > v ? { ...s, centerHz: (v + stop) / 2, spanHz: stop - v } : s; },
  }),
  stop: P('centerHz', 'Stop Freq', 'Hz', 'MHz', FREQ_MIN_HZ, FREQ_MAX_HZ, {
    get: (s) => s.centerHz + s.spanHz / 2, knobStep: (s) => s.spanHz / 10,
    set: (s, v) => { const a = s.centerHz - s.spanHz / 2; return v > a ? { ...s, centerHz: (a + v) / 2, spanHz: v - a } : s; },
  }),
  cfStep: P('cfStepHz', 'CF Step', 'Hz', 'MHz', 0, FREQ_MAX_HZ, { get: (s) => s.cfStepHz || s.spanHz / 10, knobStep: (s) => (s.cfStepHz || s.spanHz / 10) / 10 }),
  // The knob steps a fine round ladder; the step keys take the 1-2-5 steps.
  span: P('spanHz', 'Span', 'Hz', 'MHz', MIN_SPAN_HZ, FREQ_MAX_HZ - FREQ_MIN_HZ, { next: nextFine, nextBig: next125 }),
  // Shown and entered in displayed terms; stored input-referred, so auto atten still follows the real input.
  ref: P('refDbm', 'Ref Level', 'dBm', 'dBm', -150 - 100, MAX_INPUT_DBM + 100, {
    get: (s) => +(s.refDbm + s.refOffsetDb).toFixed(3),
    set: (s, v) => ({ ...s, refDbm: Math.min(MAX_INPUT_DBM, Math.max(-150, v - s.refOffsetDb)) }),
    knobStep: () => 1, stepKey: (s) => s.dbPerDiv, // step keys move the top line one division
  }),
  refOffset: P('refOffsetDb', 'Ref Lvl Offset', 'dB', 'dB', -100, 100, { knobStep: () => 1 }),
  dbDiv: P('dbPerDiv', 'dB/div', 'dB', 'dB', 1, 20, { next: stepsNext([1, 2, 5, 10]) }),
  atten: P('attenDb', 'Atten', 'dB', 'dB', 0, ATTEN_MAX_DB, {
    get: (s, c) => c.attenDb, set: (s, v) => ({ ...s, attenDb: v, attenAuto: false }), knobStep: () => ATTEN_STEP_DB,
  }),
  rbw: P('rbwHz', 'Res BW', 'Hz', 'kHz', 1, 8e6, { get: (s, c) => c.rbwHz, set: (s, v) => ({ ...s, rbwHz: v, rbwAuto: false }), next: stepsNext(RBW_STEPS) }),
  vbw: P('vbwHz', 'Video BW', 'Hz', 'kHz', 1, 8e6, { get: (s, c) => c.vbwHz, set: (s, v) => ({ ...s, vbwHz: v, vbwAuto: false }), next: stepsNext(VBW_STEPS) }),
  spanRbw: P('spanRbwRatio', 'Span:RBW', '', null, 1, 1e5, { next: stepsNext([10, 30, 100, 300, 1000]) }),
  vbwRbw: P('vbwRbwRatio', 'VBW:RBW', '', null, 0.001, 1000, { next: stepsNext([0.01, 0.03, 0.1, 0.3, 1, 3, 10]) }),
  sweep: P('sweepS', 'Sweep Time', 's', 'ms', MIN_SWEEP_S, 4000, {
    get: (s, c) => c.sweepS, set: (s, v) => ({ ...s, sweepS: v, sweepAuto: false }), next: (v, dir) => (dir > 0 ? v * 1.5 : v / 1.5),
  }),
  avg: P('traces', 'Avg Count', '', null, 1, 1000, {
    get: (s, c, ui) => s.traces[ui.trace ?? 0].count, set: (s, v, ui) => setTrace(s, ui.trace ?? 0, { count: v }), knobStep: () => 1,
  }),
  chanBw: P('meas', 'Chan BW', 'Hz', 'MHz', 1, FREQ_MAX_HZ, {
    get: (s) => s.meas?.bwHz ?? s.spanHz / 10, set: (s, v) => ({ ...s, meas: { ...s.meas, bwHz: v } }), knobStep: (s) => s.spanHz / 100,
  }),
  mkrFreq: P('markers', 'Mkr Freq', 'Hz', 'MHz', FREQ_MIN_HZ, FREQ_MAX_HZ, {
    get: (s, c, ui) => (mk(s, ui) ? freqOf(mk(s, ui).idx, s) : s.centerHz),
    set: (s, v, ui) => setMarker(s, ui.marker ?? 0, { idx: Math.min(POINTS - 1, Math.max(0, Math.round(((v - (s.centerHz - s.spanHz / 2)) / s.spanHz) * (POINTS - 1)))) }),
    // As on a bench analyzer: the knob nudges the marker one screen point, the step keys jump one column.
    knobStep: (s) => s.spanHz / (POINTS - 1), stepKey: (s) => s.spanHz / 10,
  }),
};

// How far one knob click (big = false) or one ▲/▼ step key press (big = true) moves a linear setting.
export const stepOf = (p, s, big) => (big && p.stepKey ? p.stepKey(s) : p.knobStep(s));
// The same for a stepped setting (next instead of knobStep).
export const nextFn = (p, big) => (big && p.nextBig) || p.next;

// ---- menus -----------------------------------------------------------------
// pressed: a param key while it is the knob's job; toggles are never pressed.
const K = (label, show, extra = {}) => ({ label, show, pressed: (s, c, ui = {}) => !!extra.param && extra.param === ui.active, ...extra });
const val = (p, fmt) => (s, c, ui = {}) => fmt(p.get(s, c, ui));
const on = (b) => (b ? 'On' : 'Off');
const autoMan = (label, p, autoKey, cKey, fmt) => K(label, (s, c) => `${s[autoKey] ? 'Auto' : 'Man'} ${fmt(c[cKey])}`, {
  // Man is seeded from the coupled value: DEFAULTS.sweepS is 0 and a manual sweep of 0 would be invalid.
  toggle: (s, c) => (s[autoKey] ? { ...s, [autoKey]: false, [p.key]: c[cKey] } : { ...s, [autoKey]: true }),
});
const dB = (v) => `${+v.toFixed(2)} dB`;
const trk = (n) => K(`Trace ${n + 1}`, (s, c, ui = {}) => ((ui.trace ?? 0) === n ? 'selected' : ''), { act: ({ ui }) => { ui.trace = n; }, pressed: (s, c, ui = {}) => (ui.trace ?? 0) === n });
const mode = (label, m) => K(label, (s, c, ui = {}) => (s.traces[ui.trace ?? 0].mode === m ? 'on' : ''), { toggle: (s, c, ui = {}) => setTraceMode(s, ui.trace ?? 0, m) });
const NAME = { normal: 'Normal', peak: 'Peak', sample: 'Sample', average: 'Average', log: 'Log', power: 'Power' };
const det = (label, d) => K(label, (s) => (s.detector === d ? 'on' : ''), { toggle: (s) => ({ ...s, detector: d }) });
const mkn = (n) => K(`Marker ${n + 1}`, (s, c, ui = {}) => `${s.markers[n]?.mode ?? 'off'}${(ui.marker ?? 0) === n ? ' *' : ''}`, {
  toggle: (s, c, ui) => { ui.marker = n; return s.markers[n] ? s : setMarker(s, n, {}); },
  pressed: (s, c, ui = {}) => (ui.marker ?? 0) === n,
});
const mkm = (label, m) => K(label, (s, c, ui = {}) => (mk(s, ui)?.mode === m ? 'on' : ''), {
  toggle: (s, c, ui = {}) => {
    const n = ui.marker ?? 0, idx = mk(s, ui)?.idx ?? (POINTS - 1) / 2;
    // Delta starts on its reference, reading 0 Hz / 0 dB, as on a real analyzer.
    const patch = m === 'delta' ? { mode: m, refIdx: idx, idx } : { mode: m };
    return setMarker(s, n, patch);
  },
});

export const MENUS = {
  FREQ: [
    K('Center', (s) => fmtCenter(s.centerHz, s.spanHz), { param: PARAMS.center }),
    K('Start', val(PARAMS.start, fmtHz), { param: PARAMS.start }),
    K('Stop', val(PARAMS.stop, fmtHz), { param: PARAMS.stop }),
    K('CF Step', (s) => `${s.cfStepHz ? '' : 'Auto '}${fmtHz(s.cfStepHz || s.spanHz / 10)}`, { param: PARAMS.cfStep }),
  ],
  SPAN: [
    K('Span', (s) => fmtHz(s.spanHz), { param: PARAMS.span }),
    K('Full Span', () => '', { toggle: (s) => ({ ...s, spanHz: FREQ_MAX_HZ - FREQ_MIN_HZ }) }),
    K('Last Span', (s, c, ui = {}) => (ui.lastSpan ? fmtHz(ui.lastSpan) : ''), { toggle: (s, c, ui = {}) => (ui.lastSpan ? { ...s, spanHz: ui.lastSpan } : s) }),
  ],
  AMPTD: [
    K('Ref Level', val(PARAMS.ref, (v) => `${v} dBm`), { param: PARAMS.ref }),
    K('dB/div', (s) => `${s.dbPerDiv} dB`, { param: PARAMS.dbDiv }),
    K('Atten', val(PARAMS.atten, dB), { param: PARAMS.atten }),
    autoMan('Atten Auto/Man', PARAMS.atten, 'attenAuto', 'attenDb', dB),
    K('Preamp', (s) => on(s.preamp), { toggle: (s) => ({ ...s, preamp: !s.preamp }) }),
    K('Ref Lvl Offset', (s) => `${s.refOffsetDb.toFixed(1)} dB`, { param: PARAMS.refOffset }),
  ],
  BW: [
    K('Res BW', val(PARAMS.rbw, fmtHz), { param: PARAMS.rbw }),
    autoMan('Res BW Auto/Man', PARAMS.rbw, 'rbwAuto', 'rbwHz', fmtHz),
    K('Video BW', val(PARAMS.vbw, fmtHz), { param: PARAMS.vbw }),
    autoMan('Video BW Auto/Man', PARAMS.vbw, 'vbwAuto', 'vbwHz', fmtHz),
    K('Span:RBW', (s) => String(s.spanRbwRatio), { param: PARAMS.spanRbw }),
    K('VBW:RBW', (s) => String(s.vbwRbwRatio), { param: PARAMS.vbwRbw }),
  ],
  SWEEP: [
    K('Sweep Time', val(PARAMS.sweep, fmtTime), { param: PARAMS.sweep }),
    autoMan('Sweep Time Auto/Man', PARAMS.sweep, 'sweepAuto', 'sweepS', fmtTime),
    K('Sweep Type', (s) => ({ auto: 'Auto', swept: 'Swept', fft: 'FFT' })[s.sweepType], {
      toggle: (s) => ({ ...s, sweepType: { auto: 'swept', swept: 'fft', fft: 'auto' }[s.sweepType] }),
    }),
    K('Single', (s) => (s.continuous ? '' : 'on'), { toggle: (s) => ({ ...s, continuous: false }), act: ({ onAction }) => onAction('single') }),
    K('Continuous', (s) => (s.continuous ? 'on' : ''), { toggle: (s) => ({ ...s, continuous: true }), act: ({ onAction }) => onAction('continuous') }),
  ],
  TRACE: [
    trk(0), trk(1), trk(2),
    mode('Clear/Write', 'write'), mode('Max Hold', 'max'), mode('Min Hold', 'min'), mode('Average', 'avg'), mode('View', 'view'),
    K('Avg Count', val(PARAMS.avg, String), { param: PARAMS.avg }),
    K('Show/Hide', (s, c, ui = {}) => (s.traces[ui.trace ?? 0].show ? 'Show' : 'Hide'), {
      toggle: (s, c, ui = {}) => setTrace(s, ui.trace ?? 0, { show: !s.traces[ui.trace ?? 0].show }),
    }),
  ],
  DET: [
    K('Auto', (s, c) => (s.detector === 'auto' ? `on (${NAME[c.detector]})` : ''), { toggle: (s) => ({ ...s, detector: 'auto' }) }),
    det('Normal', 'normal'), det('Peak', 'peak'), det('Sample', 'sample'), det('Average', 'average'),
    K('Avg Type', (s, c) => (s.avgType === 'auto' ? `Auto (${NAME[c.avgType]})` : NAME[s.avgType]), {
      toggle: (s) => ({ ...s, avgType: { auto: 'log', log: 'power', power: 'auto' }[s.avgType] }),
    }),
  ],
  MEAS: [
    K('Channel Power', (s) => on(s.meas), { toggle: (s) => ({ ...s, meas: s.meas ?? { bwHz: s.spanHz / 10 } }) }),
    K('Channel BW', val(PARAMS.chanBw, fmtHz), { param: PARAMS.chanBw }),
    K('Off', () => '', { toggle: (s) => ({ ...s, meas: null }) }),
  ],
  SAVE: [
    K('Save State + Traces', () => '', { act: ({ onAction }) => onAction('saveState') }),
    K('Recall State + Traces', () => '', { act: ({ onAction }) => onAction('recallState') }),
  ],
  MKR: [
    mkn(0), mkn(1), mkn(2), mkn(3),
    mkm('Normal', 'normal'), mkm('Delta', 'delta'), mkm('Noise', 'noise'),
    // shortcut: Off renumbers the markers after it, because markers are an array; upgrade if markers need stable ids.
    K('Off', () => '', { toggle: (s, c, ui = {}) => ({ ...s, markers: s.markers.filter((_, i) => i !== (ui.marker ?? 0)) }) }),
    K('Mkr Freq', val(PARAMS.mkrFreq, fmtHz), { param: PARAMS.mkrFreq }),
  ],
  PEAK: [['Next Peak', 'nextPeak'], ['Next Pk Right', 'nextPkRight'], ['Next Pk Left', 'nextPkLeft']]
    .map(([name, a]) => K(name, () => '', { act: ({ onAction, ui }) => onAction(a, ui.marker ?? 0) })),
  'MKR→': [
    K('Mkr→CF', () => '', { act: ({ onAction, ui }) => onAction('mkrToCf', ui.marker ?? 0) }),
    K('Mkr→Ref Lvl', () => '', { act: ({ onAction, ui }) => onAction('mkrToRef', ui.marker ?? 0) }),
  ],
};

export const HARD_KEYS = [
  ['Frequency', ['FREQ', 'SPAN', 'AMPTD']],
  ['Setup', ['BW', 'SWEEP', 'TRACE', 'DET', 'MEAS', 'SAVE']],
  ['Marker', ['MKR', 'PEAK', 'MKR→']],
];

const firstParam = (menuKey) => MENUS[menuKey].find((k) => k.param)?.param;
// A hard key opens its menu; after PEAK the knob moves the marker, as on a Keysight.
export function afterHardKey(key, ui, s) {
  const next = { ...ui, menu: key, entry: '', active: firstParam(key) ?? ui.active };
  if (key === 'PEAK') {
    if (!s.markers[next.marker]) next.marker = 0; // the selected marker was turned off: use marker 1
    next.active = PARAMS.mkrFreq;
  }
  return next;
}

// ---- DOM -------------------------------------------------------------------
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const UNIT_SLOTS = ['GHz', 'MHz', 'kHz', 'Hz', 'dBm'];
const STYLE = `
.entry{flex:none;min-height:34px;padding:4px 8px;background:#0a0f14;border:1px solid var(--line);border-radius:4px;font:12px ui-monospace,Consolas,monospace;color:var(--accent)}
#softkeys .sk{flex:1;min-height:0;max-height:58px;overflow:hidden;display:flex;flex-flow:column wrap;column-gap:8px;place-content:flex-start center;align-items:flex-start;padding:2px 8px;text-align:left;line-height:1.2}
#softkeys .sk small{color:var(--muted);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
#softkeys .sk[aria-pressed=true]{border-color:var(--accent)}
#softkeys .sk[hidden]{display:none}
/* Short keys under a long Learn step: an Auto/Man label keeps to one line, so its value still shows. */
@media (min-width:721px){#softkeys{container-type:size}}
@container (max-height:380px){#softkeys .sk.autoMan{padding:2px 4px}#softkeys .sk.autoMan span{font-size:11px;white-space:nowrap}}
#hardkeys{display:flex;flex-direction:column;gap:2px}
#hardkeys .grp{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
#hardkeys .grp>span{grid-column:1/-1;color:var(--muted);font-size:10px;letter-spacing:.06em;text-transform:uppercase;margin-top:3px}
#hardkeys button,#keypad button{padding:3px 4px;font-size:12px;background:#2a313a}
#hardkeys button{height:30px}
#hardkeys,#keypad,#pu{flex:none}
#knob{touch-action:none;cursor:ns-resize;width:88px!important;height:88px!important;margin:6px auto!important}
#steps{flex:none;display:flex;justify-content:center;gap:8px;margin:-2px 0 6px}#steps button{width:44px;height:28px;padding:0;font-size:13px;background:#2a313a}
#keypad{display:grid;grid-template-columns:repeat(3,1fr);grid-auto-rows:32px;gap:4px}
#keypad button.unit{background:#1d6b4f;border-color:#2c9a73}
#keypad button.unit:disabled{background:#2a313a;border-color:var(--line);color:#5d6b76;cursor:default}
#pu{margin-top:auto;display:flex;gap:6px}#pu button{flex:1}
.rfin{flex:none;padding:1px 4px;border:1px solid #6b7782;border-radius:2px;color:#c9d3da;font:600 10px/1.3 system-ui,sans-serif;letter-spacing:.04em;text-align:center;white-space:nowrap}
`;

export function mountPanel({ getState, onChange, onAction }) {
  document.head.append(Object.assign(el('style'), { textContent: STYLE }));
  const $ = (id) => document.getElementById(id);
  const undo = createUndo();
  const ui = { menu: 'FREQ', active: PARAMS.center, entry: '', trace: 0, marker: 0, lastSpan: 0, flash: '' };
  const softkeys = $('softkeys'), knob = $('knob'), keypad = $('keypad'), hard = $('hardkeys');
  const unitBtns = [];

  const commit = (next) => {
    const { s: prev } = getState();
    if (next === prev) return;
    const s = clampSettings(next, prev);
    if (s.spanHz !== prev.spanHz) ui.lastSpan = prev.spanHz;
    undo.push(prev, getState().tab);
    onChange(s);
    render();
  };

  // ---- softkeys
  const entry = el('div', 'entry'); const skButtons = [];
  entry.dataset.row = 'entry'; // data-row: what a text's shaded words point at (rownames.js)
  softkeys.replaceChildren(entry);
  const fmtVal = (p, v) => (p.unit === 'Hz' ? fmtHz(v) : p.unit === 's' ? fmtTime(v) : `${+v.toFixed(3)}${p.unit ? ' ' + p.unit : ''}`);
  function render() {
    const { s, c } = getState();
    const menu = MENUS[ui.menu];
    while (skButtons.length < menu.length) { const b = el('button', 'sk'); b.append(el('span'), el('small')); skButtons.push(b); softkeys.append(b); }
    skButtons.forEach((b, i) => {
      const k = menu[i]; b.hidden = !k;
      if (!k) { b.onclick = null; b.children[0].textContent = b.children[1].textContent = ''; return; }
      b.classList.toggle('autoMan', k.label.endsWith('Auto/Man'));
      b.dataset.row = `sk:${ui.menu}:${k.label}`;
      b.children[0].textContent = k.label; b.children[1].textContent = k.show(s, c, ui);
      b.setAttribute('aria-pressed', String(k.pressed(s, c, ui)));
      b.onclick = () => press(k);
    });
    const p = ui.active;
    entry.textContent = ui.flash || (ui.entry ? `${p.label} ${ui.entry}` : `${p.label}: ${fmtVal(p, p.get(s, c, ui))}`);
    knob.setAttribute('aria-label', `Knob: ${p.label}`);
    knob.setAttribute('aria-valuenow', String(p.get(s, c, ui)));
    knob.setAttribute('aria-valuemin', String(p.min)); knob.setAttribute('aria-valuemax', String(p.max));
    // fixed unit block; units that do not apply are greyed, time units take the GHz/MHz slots
    const live = p.unit === 'Hz' ? UNIT_SLOTS.slice(0, 4) : p.unit === 's' ? ['s', 'ms'] : p.unit === 'dB' || p.unit === 'dBm' ? [null, null, null, null, p.unit] : [];
    unitBtns.forEach((b, i) => {
      const on = live[i] != null;
      b.textContent = on ? live[i] : UNIT_SLOTS[i]; b.disabled = !on; b.setAttribute('aria-disabled', String(!on));
      b.dataset.row = `key:${b.textContent}`;
    });
  }

  function press(k) {
    ui.entry = '';
    if (k.param) ui.active = k.param;
    const { s, c } = getState();
    if (k.toggle) commit(k.toggle(s, c, ui));
    if (k.act) k.act({ onAction, ui });
    render();
  }
  let flashTimer;
  const flash = (msg) => { ui.flash = msg; render(); clearTimeout(flashTimer); flashTimer = setTimeout(() => { ui.flash = ''; render(); }, 1200); };

  // ---- entry
  const endEntry = (unit) => {
    if (!ui.entry) return;
    const { s, c } = getState(), p = ui.active, text = ui.entry;
    ui.entry = '';
    const v = parseEntry(text, unit, p);
    if (v == null) return flash('Invalid');
    commit(p.set(s, v, ui, c));
  };
  const typeKey = (ch) => {
    if (ch === '-') ui.entry = ui.entry.startsWith('-') ? ui.entry.slice(1) : '-' + ui.entry;
    else ui.entry += ch;
    render();
  };

  // ---- knob
  const turn = (dir, big = false) => {
    const p = ui.active;
    const { s, c } = getState();
    const v = p.get(s, c, ui);
    const n = p.next ? nextFn(p, big)(v, dir) : v + dir * stepOf(p, s, big);
    if (n == null) return;
    ui.entry = '';
    commit(p.set(s, Math.min(p.max, Math.max(p.min, n)), ui, c));
  };
  knob.addEventListener('wheel', (e) => { e.preventDefault(); turn(e.deltaY < 0 ? 1 : -1); }, { passive: false });
  let dragY = null;
  knob.addEventListener('pointerdown', (e) => { dragY = e.clientY; knob.setPointerCapture(e.pointerId); knob.focus(); });
  knob.addEventListener('pointermove', (e) => {
    if (dragY == null) return;
    while (Math.abs(e.clientY - dragY) >= 8) { const up = e.clientY < dragY; turn(up ? 1 : -1); dragY += up ? -8 : 8; }
  });
  const stopDrag = () => { dragY = null; };
  knob.addEventListener('pointerup', stopDrag); knob.addEventListener('pointercancel', stopDrag);
  // ▲/▼ step keys under the knob: big steps, the knob does the fine ones.
  const steps = el('div'); steps.id = 'steps';
  for (const [label, dir, name] of [['▼', -1, 'Step down'], ['▲', 1, 'Step up']]) {
    const b = el('button', null, label); b.setAttribute('aria-label', name); b.dataset.row = `key:${label}`; b.onclick = () => turn(dir, true); steps.append(b);
  }
  knob.after(steps);

  // ---- hard keys
  for (const [name, keys] of HARD_KEYS) {
    const g = el('div', 'grp'); g.append(el('span', null, name));
    for (const key of keys) {
      const b = el('button', null, key); b.dataset.row = `key:${key}`;
      b.onclick = () => {
        const { s } = getState();
        Object.assign(ui, afterHardKey(key, ui, s));
        if (key === 'PEAK') {
          if (!s.markers.length) commit(setMarker(s, 0, {}));
          onAction('peak', ui.marker);
        }
        render();
      };
      g.append(b);
    }
    hard.append(g);
  }

  // ---- keypad
  const kb = (label, fn, cls) => { const b = el('button', cls, label); b.onclick = fn; keypad.append(b); return b; };
  [['7', '8', '9'], ['4', '5', '6'], ['1', '2', '3'], ['0', '.', '-']].forEach((row) => row.forEach((ch) => kb(ch === '-' ? '−' : ch, () => typeKey(ch))));
  UNIT_SLOTS.forEach((u, i) => { unitBtns.push(kb(u, () => endEntry(unitBtns[i].textContent), 'unit')); });
  kb('Bk Sp', () => { ui.entry = ui.entry.slice(0, -1); render(); }, 'unit');
  kb('Esc', () => { ui.entry = ''; render(); });
  const enter = kb('Enter', () => endEntry(null));
  enter.style.gridColumn = 'span 2';
  enter.dataset.row = 'key:Enter';

  const pu = el('div'); pu.id = 'pu';
  const preset = el('button', null, 'PRESET'), un = el('button', null, 'UNDO');
  preset.onclick = () => { const { s, tab } = getState(); undo.push(s, tab); ui.entry = ''; ui.lastSpan = 0; onChange({ ...DEFAULTS }); onAction('preset'); render(); };
  un.onclick = () => { const p = undo.pop(getState().tab); if (p) { ui.entry = ''; onChange(p); render(); } };
  pu.append(preset, un); $('panel').append(pu);
  $('panel').append(el('div', 'rfin', `RF IN 50 Ω · +${MAX_INPUT_DBM} dBm MAX · ${MAX_DC_V} V DC`)); // the front-panel marking by the connector

  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]') || e.target.closest?.('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[0-9.]$/.test(e.key) || e.key === '-') typeKey(e.key);
    else if (e.key === 'Backspace') { ui.entry = ui.entry.slice(0, -1); render(); }
    else if (e.key === 'Enter' && ui.entry) endEntry(null);
    else if (e.key === 'Escape') { ui.entry = ''; render(); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') turn(e.key === 'ArrowUp' ? 1 : -1);
    else if (e.key === 'PageUp' || e.key === 'PageDown') turn(e.key === 'PageUp' ? 1 : -1, true);
    else return;
    e.preventDefault();
  });

  render();
  return {
    setActive(key) {
      ui.active = Object.values(PARAMS).find((p) => p.key === key) ?? ui.active;
      const m = Object.keys(MENUS).find((n) => MENUS[n].some((k) => k.param === ui.active));
      if (m) ui.menu = m;
      render();
    },
    selection: () => ({ marker: ui.marker, trace: ui.trace }),
    // Which softkeys and unit keys show now.
    shown: () => `${ui.menu} ${ui.active.unit}`,
    resetUi(menuKey) {
      Object.assign(ui, { marker: 0, trace: 0, menu: menuKey, active: firstParam(menuKey) ?? PARAMS.center, entry: '', flash: '' });
      render();
    },
    clearUndo: (tab) => undo.clear(tab),
    refresh: render,
    flash,
    commit, // the one path for settings changes, so screen clicks and marker moves are undoable too
  };
}
