import { POINTS } from './settings.js';

export const PLOT = { left: 12, right: 12, top: 26, bottom: 44 };
const COLORS = ['#ffd35c', '#4fc3f7', '#c792ea'], REF_COLOR = '#6b7782';
const TEXT = '#dbe5ea', MUTED = '#8fa3b0', GRID = '#1c2630', AMBER = '#e8a33d', READOUT = '#ffd35c';
const FONT = '11px ui-monospace, Consolas, monospace';
const DIV = 10;

const trim = (x, d) => x.toFixed(d).replace(/\.?0+$/, '');
export const fmtHz = (hz) => {
  const a = Math.abs(hz);
  return a >= 1e9 ? `${(hz / 1e9).toPrecision(6).replace(/\.?0+$/, '')} GHz` : a >= 1e6 ? `${trim(hz / 1e6, 6)} MHz` : a >= 1e3 ? `${trim(hz / 1e3, 3)} kHz` : `${trim(hz, 1)} Hz`;
};
// Center is always GHz; decimals cover the span (10 Hz span needs 9 decimals).
export const fmtCenter = (hz, spanHz) =>
  `${(hz / 1e9).toFixed(Math.min(9, Math.max(3,Math.ceil(-Math.log10(spanHz / 1e3 / 1e9)) + 1)))} GHz`;
export const fmtTime = (s) =>
  s > 120 ? `${trim(s / 60, 1)} min` : s >= 1 ? `${trim(s, 2)} s` : s >= 1e-3 ? `${trim(s * 1e3, 2)} ms` : `${trim(s * 1e6, 1)} µs`;

export function drawScreen(canvas, view) {
  const { s, c, traces, ref, sweepIdx, markers = [], readout = [], notes = [], segments, box } = view;
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth, H = canvas.clientHeight;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  g.font = FONT; g.textBaseline = 'middle';

  const x0 = PLOT.left, x1 = W - PLOT.right, y0 = PLOT.top, y1 = H - PLOT.bottom;
  const pw = x1 - x0, ph = y1 - y0;
  const xOf = (i) => x0 + (i / (POINTS - 1)) * pw;
  const yOf = (db) => y0 + ((s.refDbm - db) / (DIV * s.dbPerDiv)) * ph;
  const text = (t, x, y, color = TEXT, align = 'left') => { g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y); };

  g.fillStyle = '#0a0f14'; g.fillRect(x0, y0, pw, ph);
  g.strokeStyle = GRID; g.lineWidth = 1; g.beginPath();
  for (let i = 0; i <= DIV; i++) {
    const x = Math.round(x0 + (i * pw) / DIV) + 0.5, y = Math.round(y0 + (i * ph) / DIV) + 0.5;
    g.moveTo(x, y0); g.lineTo(x, y1); g.moveTo(x0, y); g.lineTo(x1, y);
  }
  g.stroke();

  if (box) {
    g.fillStyle = 'rgba(79,224,192,.15)';
    g.fillRect(x0 + Math.min(box.fromFrac, box.toFrac) * pw, y0, Math.abs(box.toFrac - box.fromFrac) * pw, ph);
  }
  if (segments) {
    g.strokeStyle = 'rgba(143,163,176,.25)'; g.beginPath();
    for (const i of segments) { const x = Math.round(xOf(i)) + 0.5; g.moveTo(x, y0); g.lineTo(x, y1); }
    g.stroke();
  }

  g.save(); g.beginPath(); g.rect(x0, y0, pw, ph); g.clip();
  const line = (t, color) => {
    if (!t) return;
    g.strokeStyle = color; g.lineWidth = 1.25; g.beginPath();
    for (let i = 0; i < t.length; i++) { const y = Math.min(y1 + 2, Math.max(y0 - 2, yOf(t[i]))); i ? g.lineTo(xOf(i), y) : g.moveTo(xOf(i), y); }
    g.stroke();
  };
  line(ref, REF_COLOR);
  traces.forEach((t, k) => line(t, COLORS[k]));
  if (sweepIdx != null) { g.strokeStyle = 'rgba(219,229,234,.55)'; g.beginPath(); g.moveTo(Math.round(xOf(sweepIdx)) + 0.5, y0); g.lineTo(Math.round(xOf(sweepIdx)) + 0.5, y1); g.stroke(); }
  g.restore();

  const diamond = (x, y, fill) => {
    g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 5, y); g.lineTo(x, y + 6); g.lineTo(x - 5, y); g.closePath();
    if (fill) g.fill(); else g.stroke();
  };
  markers.forEach((m, k) => {
    const t = traces[m.trace ?? 0]; if (!t) return;
    const n = k + 1;
    const at = (i) => [xOf(i), Math.min(y1, Math.max(y0, yOf(t[i])))];
    g.fillStyle = g.strokeStyle = READOUT; g.lineWidth = 1.25;
    if (m.mode === 'delta' && m.refIdx != null) {
      const [rx, ry] = at(m.refIdx);
      diamond(rx, ry, false); text(`${n}R`, rx, ry - 13, READOUT, 'center');
    }
    const [x, y] = at(m.idx);
    if (m.mode === 'noise') g.fillRect(x - 4, y - 4, 8, 8); else diamond(x, y, true);
    text(m.mode === 'delta' ? `Δ${n}` : String(n), x, y - 13, READOUT, 'center');
  });

  // Annotation line above the graticule; shown trace modes only.
  const det = { normal: 'Normal', peak: 'Peak', sample: 'Sample', average: 'Avg' }[c.detector] + (c.detForcedBy ? ` (${c.detForcedBy})` : '');
  const top = [`Ref ${s.refDbm} dBm`, `Atten ${c.attenDb} dB`, `${s.dbPerDiv} dB/div`, `Det ${det}`];
  s.traces.forEach((t, k) => { if (t.show) top.push(`Tr${k + 1} ${t.mode}`); });
  // A narrow screen (phone) wraps the annotation onto two lines above the graticule.
  if (g.measureText(top.join('   ')).width <= pw) text(top.join('   '), x0, 12, MUTED);
  else { text(top.slice(0, 3).join('  '), x0, 6, MUTED); text(top.slice(3).join('  '), x0, 18, MUTED); }

  // Right-aligned top-right readout and amber notes, one per line, inside the graticule.
  // When a note and a readout line would meet (a narrow screen), the readout moves below the notes.
  const widest = (lines) => Math.max(0, ...lines.map((l) => g.measureText(l).width));
  const skip = widest(notes) + widest(readout) + 24 > pw ? notes.length : 0;
  readout.forEach((r, i) => text(r, x1 - 6, y0 + 12 + (i + skip) * 15, READOUT, 'right'));
  notes.forEach((n, i) => text(n, x0 + 6, y0 + 12 + i * 15, AMBER));

  const hash = (auto) => (auto ? '' : '#');
  const type = c.type === 'fft' ? 'FFT' : 'Swept';
  const yA = y1 + 14, yB = y1 + 31;
  text(`Center ${fmtCenter(s.centerHz, s.spanHz)}`, x0, yA);
  text(`Span ${fmtHz(s.spanHz)}`, x1, yA, TEXT, 'right');
  text(`${hash(s.rbwAuto)}Res BW ${fmtHz(c.rbwHz)}   ${hash(s.vbwAuto)}VBW ${fmtHz(c.vbwHz)}`, x0, yB);
  text(`${hash(s.sweepAuto)}Sweep ${fmtTime(c.sweepS)} (${type})`, x1, yB, TEXT, 'right');
}
