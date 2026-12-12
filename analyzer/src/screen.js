import { POINTS, displayDbm } from './settings.js';

export const PLOT = { left: 44, right: 12, top: 26, bottom: 58 };
const COLORS = ['#ffd35c', '#4fc3f7', '#c792ea'];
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

const NARROW_PX = 500, CHAR_PX = 6.1; // one character of FONT
// One label per division: dBm from the displayed Ref Level, and frequencies with just enough decimals to tell divisions apart.
export function gridLabels(s, widthPx) {
  const ref = displayDbm(s.refDbm, s);
  const whole = Number.isInteger(ref) && Number.isInteger(s.dbPerDiv);
  const amp = Array.from({ length: DIV + 1 }, (_, i) => { const v = ref - i * s.dbPerDiv; return whole ? String(v) : v.toFixed(1); });
  const start = s.centerHz - s.spanHz / 2, step = s.spanHz / DIV, top = start + s.spanHz;
  const [unit, name] = top >= 1e9 ? [1e9, 'GHz'] : top >= 1e6 ? [1e6, 'MHz'] : top >= 1e3 ? [1e3, 'kHz'] : [1, 'Hz'];
  let d = Math.max(0, Math.ceil(Math.log10(unit / step) - 1e-9));
  if (Math.abs((step / unit) * 10 ** d - Math.round((step / unit) * 10 ** d)) > 0.01) d++; // an uneven step needs one more digit
  const freqText = (i) => ((start + i * step) / unit).toFixed(Math.min(9, d));
  const narrow = widthPx < NARROW_PX || (`${freqText(DIV)} ${name}`.length + 1) * CHAR_PX > (widthPx - PLOT.left - PLOT.right) / DIV;
  // A narrow screen, or labels wider than a division, labels every other division, without the unit (the Center line carries it).
  const freq = amp.map((_, i) => (narrow && i % 2 ? null : `${freqText(i)}${narrow ? '' : ` ${name}`}`));
  return { amp, freq };
}

// The edge labels hang inward from the plot's edges, so a label as wide as most of a division runs into its neighbor. Drop those two.
export const fitFreqLabels = (freq, labelW, divW) =>
  (1.5 * labelW + 6 > divW ? freq.map((t, i) => (i === 1 || i === freq.length - 2 ? null : t)) : freq);

// The Channel Power band as fractions of the plot width.
export function channelBand(s, meas) {
  const f = (hz) => Math.min(1, Math.max(0, (hz - (s.centerHz - s.spanHz / 2)) / s.spanHz));
  return { fromFrac: f(s.centerHz - meas.bwHz / 2), toFrac: f(s.centerHz + meas.bwHz / 2) };
}

// Labels drawn on the screen that a text can point at.
export const SPOT_IDS = ['ref', 'atten', 'dbdiv', 'pa', 'offset', 'avg', 'det', 'trace', 'readout', 'overload', 'uncal', 'realsweep', 'amp', 'freq', 'center', 'span', 'rbw', 'vbw', 'sweep', 'centerline'];

const ANN_X = PLOT.right; // the annotation may use the amplitude-label margin too
const box = (x, y, w) => ({ x, y: y - 7, w, h: 14 });
const join = (a, b) => (a ? { x: a.x, y: a.y, w: b.x + b.w - a.x, h: a.h } : b);
// The top annotation line, one line or (a narrow screen) two, with a box per spot id; items sharing an id share a box.
export function annotationLayout(items, measure, W) {
  const one = items.map((x) => x.t).join('   ');
  const rows = measure(one) <= W - 2 * ANN_X ? [[items, 12, '   ']] : [[items.slice(0, 3), 6, '  '], [items.slice(3), 18, '  ']];
  const rects = {}, lines = [];
  for (const [row, y, sep] of rows) {
    const t = row.map((r) => r.t).join(sep), left = y > 12 && measure(t) <= W - PLOT.left - ANN_X ? PLOT.left : ANN_X; // a second line sits beside the top amplitude label
    let x = left;
    for (const it of row) { rects[it.id] = join(rects[it.id], box(x, y, measure(it.t))); x += measure(it.t + sep); }
    lines.push({ t, x: left, y });
  }
  return { lines, rects };
}

// One see-through element per label that shows, over the canvas, so a reference has an element to outline and scroll to.
// Returns which labels show.
export function placeSpots(layer, rects) {
  if (!layer.children.length) layer.append(...SPOT_IDS.map((id) => { const el = document.createElement('div'); el.dataset.row = `spot:${id}`; el.hidden = true; return el; }));
  SPOT_IDS.forEach((id, i) => {
    const el = layer.children[i], r = rects[id];
    if (el.hidden === !!r) el.hidden = !r;
    const css = r && `left:${Math.round(r.x)}px;top:${Math.round(r.y)}px;width:${Math.round(r.w)}px;height:${Math.round(r.h)}px`;
    if (r && el.box !== css) el.style.cssText = el.box = css; // runs every frame, so the DOM is touched only on a change
  });
  return SPOT_IDS.filter((id) => rects[id]).join();
}

const SPOT_PAD = 3; // an outline's gap around a label
// Draws the screen and returns the rectangle of each label on it, by SPOT_IDS.
export function drawScreen(canvas, view) {
  const { s, c, traces, sweepIdx, markers = [], readout = [], notes = [], segments, box: drag, selected, avg, labels: signalLabels = null } = view;
  const rects = {};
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

  const labels = gridLabels(s, W);
  labels.amp.forEach((t, i) => text(t, x0 - 4, y0 + (i * ph) / DIV, MUTED, 'right'));
  const freqW = Math.max(...labels.freq.filter(Boolean).map((t) => g.measureText(t).width));
  fitFreqLabels(labels.freq, freqW, pw / DIV).forEach((t, i) => { if (t) text(t, x0 + (i * pw) / DIV, y1 + 10, MUTED, i === 0 ? 'left' : i === DIV ? 'right' : 'center'); });
  const ampW = Math.max(...labels.amp.map((t) => g.measureText(t).width));
  // Kept inside the label rows, so the outline clears the Center label below.
  rects.freq = { x: x0, y: y1 + 4, w: pw, h: 12 };
  rects.centerline = { x: x0 + pw / 2 - 2, y: y0 + 2, w: 4, h: ph - 4 };

  const BAND = 'rgba(79,224,192,.15)';
  if (drag) {
    g.fillStyle = BAND;
    g.fillRect(x0 + Math.min(drag.fromFrac, drag.toFrac) * pw, y0, Math.abs(drag.toFrac - drag.fromFrac) * pw, ph);
  }
  if (s.meas) {
    const { fromFrac, toFrac } = channelBand(s, s.meas), bx0 = x0 + fromFrac * pw, bx1 = x0 + toFrac * pw;
    g.fillStyle = BAND; g.fillRect(bx0, y0, bx1 - bx0, ph);
    g.strokeStyle = 'rgba(79,224,192,.7)'; g.beginPath();
    for (const x of [bx0, bx1]) { g.moveTo(Math.round(x) + 0.5, y0); g.lineTo(Math.round(x) + 0.5, y1); }
    g.stroke();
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
  traces.forEach((t, k) => line(t, COLORS[k]));
  if (sweepIdx != null) { g.strokeStyle = 'rgba(219,229,234,.55)'; g.beginPath(); g.moveTo(Math.round(xOf(sweepIdx)) + 0.5, y0); g.lineTo(Math.round(xOf(sweepIdx)) + 0.5, y1); g.stroke(); }
  // Fixed names for signals, such as the Watch carriers' numbers, near the top of the plot over each signal's center.
  if (signalLabels) for (const l of signalLabels) {
    const x = x0 + ((l.hz - (s.centerHz - s.spanHz / 2)) / s.spanHz) * pw;
    if (x > x0 && x < x0 + pw) text(l.text, x, y0 + 12, TEXT, 'center');
  }
  g.restore();

  const diamond = (x, y, fill, z) => {
    g.beginPath(); g.moveTo(x, y - 6 * z); g.lineTo(x + 5 * z, y); g.lineTo(x, y + 6 * z); g.lineTo(x - 5 * z, y); g.closePath();
    if (fill) g.fill(); else g.stroke();
  };
  markers.forEach((m, k) => {
    const t = traces[m.trace ?? 0]; if (!t) return;
    const n = k + 1, z = k === selected ? 1.5 : 1;
    const at = (i) => [xOf(i), Math.min(y1, Math.max(y0, yOf(t[i])))];
    g.fillStyle = g.strokeStyle = READOUT; g.lineWidth = 1.25;
    if (m.mode === 'delta' && m.refIdx != null) {
      const [rx, ry] = at(m.refIdx);
      diamond(rx, ry, false, 1); text(`${n}R`, rx, ry + 14, READOUT, 'center'); // below, so Δn starting on it stays readable
    }
    const [x, y] = at(m.idx);
    if (m.mode === 'noise') g.fillRect(x - 4 * z, y - 4 * z, 8 * z, 8 * z); else diamond(x, y, true, z);
    if (z > 1) { g.beginPath(); g.arc(x, y, 13, 0, 2 * Math.PI); g.stroke(); }
    text(m.mode === 'delta' ? `Δ${n}` : String(n), x, y - 9 - 6 * z - (z > 1 ? 6 : 0), READOUT, 'center');
  });

  // Annotation line above the graticule; shown trace modes only.
  const det = c.detector === 'average' ? `Avg ${c.avgType === 'power' ? 'Pwr' : 'Log'}` : { normal: 'Normal', peak: 'Peak', sample: 'Sample' }[c.detector];
  const why = c.detForcedBy ? ` (${c.detForcedBy})` : c.detAuto ? ' (Auto)' : '';
  const top = [['ref', `Ref ${+displayDbm(s.refDbm, s).toFixed(2)} dBm`], ['atten', `${s.attenAuto ? '' : '#'}Atten ${c.attenDb} dB`], ['dbdiv', `${s.dbPerDiv} dB/div`]];
  if (s.preamp) top.push(['pa', 'PA On']);
  if (s.refOffsetDb) top.push(['offset', `Offst ${s.refOffsetDb.toFixed(1)} dB`]);
  if (avg) top.push(['avg', `Avg ${avg.n}/${avg.N}`]);
  top.push(['det', `Det ${det}${why}`]);
  s.traces.forEach((t, k) => { if (t.show) top.push(['trace', `Tr${k + 1} ${t.mode}`]); });
  // A narrow screen (phone) wraps the annotation onto two lines above the graticule.
  const ann = annotationLayout(top.map(([id, t]) => ({ id, t })), (t) => g.measureText(t).width, W);
  ann.lines.forEach((l) => text(l.t, l.x, l.y, MUTED));
  Object.assign(rects, ann.rects);
  // The amp box starts under the annotation. On a phone, where the two-line annotation meets the top label, it starts under that label, so the outline crosses no text.
  const under = Math.max(...ann.lines.map((l) => l.y)) + 7 + SPOT_PAD + 1;
  const ampTop = under <= y0 - 3 ? under : y0 + 7 + SPOT_PAD;
  rects.amp = { x: x0 - 4 - ampW, y: ampTop, w: ampW, h: y1 + 5 - ampTop };

  // Right-aligned top-right readout and amber notes, one per line, inside the graticule.
  // When a note and a readout line would meet (a narrow screen), the readout moves below the notes.
  const noteTexts = notes.map((n) => n.t);
  const widest = (lines) => Math.max(0, ...lines.map((l) => g.measureText(l).width));
  const skip = widest(noteTexts) + widest(readout) + 24 > pw ? notes.length : 0;
  readout.forEach((r, i) => text(r, x1 - 6, y0 + 12 + (i + skip) * 15, READOUT, 'right'));
  notes.forEach(({ id, t }, i) => {
    text(t, x0 + 6, y0 + 12 + i * 15, AMBER);
    if (id) rects[id] = box(x0 + 6, y0 + 12 + i * 15, g.measureText(t).width);
  });
  if (readout.length) rects.readout = { x: x1 - 6 - widest(readout), y: y0 + 5 + skip * 15, w: widest(readout), h: readout.length * 15 - 1 };
  if (s.meas) {
    const { fromFrac, toFrac } = channelBand(s, s.meas), bx = x0 + ((fromFrac + toFrac) / 2) * pw;
    // Below the readout where they would meet (a narrow screen).
    const under = bx + 20 > x1 - 6 - widest(readout) ? (readout.length + skip) * 15 : 0;
    text('Ch BW', bx, y0 + 8 + under, '#4fe0c0', 'center');
  }

  const hash = (auto) => (auto ? '' : '#');
  const type = c.type === 'fft' ? 'FFT' : 'Swept';
  const yA = y1 + 28, yB = y1 + 45;
  const w = (t) => g.measureText(t).width;
  const left = (id, t, x, y) => { text(t, x, y); rects[id] = box(x, y, w(t)); };
  const right = (id, t, y) => { text(t, x1, y, TEXT, 'right'); rects[id] = box(x1 - w(t), y, w(t)); };
  left('center', `Center ${fmtCenter(s.centerHz, s.spanHz)}`, x0, yA);
  right('span', `Span ${fmtHz(s.spanHz)}`, yA);
  const rbw = `${hash(s.rbwAuto)}Res BW ${fmtHz(c.rbwHz)}`;
  left('rbw', rbw, x0, yB);
  left('vbw', `${hash(s.vbwAuto)}VBW ${fmtHz(c.vbwHz)}`, x0 + w(`${rbw}   `), yB);
  right('sweep', `${hash(s.sweepAuto)}Sweep ${fmtTime(c.sweepS)} (${type})`, yB);
  return rects;
}
