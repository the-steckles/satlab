import { mountSuite } from '../../lib/suite.js';
import { DEFAULTS, couple, POINTS } from './settings.js';
import { freqOf } from './markers.js';
import { mountPanel } from './panel.js';
import { drawScreen, fmtCenter, fmtHz } from './screen.js';

mountSuite('analyzer');
const $ = (id) => document.getElementById(id);
const TABS = ['learn', 'bench', 'station', 'watch'];
const show = (tab) => {
  document.body.dataset.tab = tab;
  for (const t of TABS) $(`tab-${t}`).setAttribute('aria-selected', String(t === tab));
};
for (const t of TABS) $(`tab-${t}`).addEventListener('click', () => show(t));
$('aboutBtn').addEventListener('click', () => $('aboutDialog').showModal());
$('aboutClose').addEventListener('click', () => $('aboutDialog').close());

if (new URLSearchParams(location.search).get('demo') === 'screen') {
  const s = { ...DEFAULTS, centerHz: Number(new URLSearchParams(location.search).get('center')) || 14.25e9, spanHz: 10e6, refDbm: -20 };
  const c = couple(s);
  const tr = Float32Array.from({ length: POINTS }, (_, i) => -90 + 55 * Math.exp(-(((i - 500) / 40) ** 2)) + Math.sin(i * 1.7) * 1.2);
  const draw = () => drawScreen($('screen'), {
    s, c, traces: [tr, null, null], ref: null, sweepIdx: null, segments: null, box: null,
    markers: [{ idx: 600, mode: 'delta', refIdx: 500 }, { idx: 200, mode: 'noise' }],
    readout: [`ΔMkr1 +${fmtHz(freqOf(600, s) - freqOf(500, s))}  ${(tr[600] - tr[500]).toFixed(1)} dB`],
    notes: ['Real sweep: 16 min. Shown in 10 s'],
  });
  new ResizeObserver(draw).observe($('screenBox'));
}

// Local wiring until Task 8 replaces it: panel edits a plain settings object and the demo screen redraws.
if (new URLSearchParams(location.search).get('panel') === '1') {
  let s = { ...DEFAULTS };
  const tr = Float32Array.from({ length: POINTS }, (_, i) => -90 + 55 * Math.exp(-(((i - 500) / 40) ** 2)));
  const draw = () => { const c = couple(s); drawScreen($('screen'), { s, c, traces: [tr, null, null], ref: null, sweepIdx: null, segments: null, box: null, markers: s.markers, readout: [], notes: [] }); };
  const panel = mountPanel({ getState: () => ({ s, c: couple(s) }), onChange: (n) => { s = n; draw(); }, onAction: (n, a) => console.log('action', n, a) });
  window.__panel = panel;
  new ResizeObserver(draw).observe($('screenBox'));
}
