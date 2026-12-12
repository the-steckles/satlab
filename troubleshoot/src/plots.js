import { COLORS as C, prepare, ticks, verticalLabel } from '../../lib/plot.js';
import { ANALYZER_BOTTOM_DBM, ANALYZER_DB_PER_DIV, ANALYZER_RBW_MHZ, ANALYZER_TOP_DBM, analyzerLevels, analyzerSpan, captureRangeMHz, UNPOWERED_DROP_DB } from './model.js';

// Trace pixels: every 2 px, plus the pixel nearest the carrier's center so a narrow carrier in a wide span still shows its peak.
export function traceXs(pw, lo, hi, centerMHz) {
  const xs = [Math.round(((centerMHz - lo) / (hi - lo)) * pw)];
  for (let px = 0; px <= pw; px += 2) xs.push(px);
  return [...new Set(xs)].sort((a, b) => a - b);
}

const M = { l: 50, r: 12, t: 14, b: 38 }; // the margins around the plot

// Where the search band and the tuned frequency sit on a canvas w by h, for the drawing and for the targets over it.
export function searchMarks(w, h, sig, cfg) {
  const { lo, hi } = analyzerSpan(sig, cfg), capture = captureRangeMHz(cfg.rsMsps), X = (f) => M.l + ((f - lo) / (hi - lo)) * (w - M.l - M.r);
  return { top: M.t, height: h - M.t - M.b, left: X(cfg.freqMHz - capture), right: X(cfg.freqMHz + capture), tuned: X(cfg.freqMHz) };
}

export function drawAnalyzer(canvas, sig, cfg) {
  const { ctx, w, h } = prepare(canvas);
  if (!w || !h) return;
  const pw = w - M.l - M.r, ph = h - M.t - M.b, powered = cfg.lnbPower;
  const { lo, hi } = analyzerSpan(sig, cfg), { peakDbm, floorDbm } = analyzerLevels(sig);
  const X = (f) => M.l + ((f - lo) / (hi - lo)) * pw, Y = (v) => M.t + ((ANALYZER_TOP_DBM - v) / (ANALYZER_TOP_DBM - ANALYZER_BOTTOM_DBM)) * ph;
  ctx.strokeStyle = C.grid;
  ctx.fillStyle = C.axis;
  ctx.textAlign = 'right';
  ctx.beginPath();
  for (let v = ANALYZER_TOP_DBM; v >= ANALYZER_BOTTOM_DBM; v -= ANALYZER_DB_PER_DIV) { const y = Math.round(Y(v)) + 0.5; ctx.moveTo(M.l, y); ctx.lineTo(M.l + pw, y); ctx.fillText(`${v}`, M.l - 5, y + 4); }
  ctx.textAlign = 'center';
  const fx = ticks(lo, hi, Math.max(3, Math.floor(pw / 90)));
  for (const f of fx.values) { const x = Math.round(X(f)) + 0.5; ctx.moveTo(x, M.t); ctx.lineTo(x, M.t + ph); ctx.fillText(`${+f.toFixed(2)}`, Math.max(M.l + 18, Math.min(M.l + pw - 18, x)), h - 22); }
  ctx.stroke();
  ctx.fillText('L-band frequency (MHz)', M.l + pw / 2, h - 6);
  verticalLabel(ctx, `dBm in ${ANALYZER_RBW_MHZ * 1000} kHz RBW`, 11, M.t + ph / 2);
  // The band the modem is searching.
  const mark = searchMarks(w, h, sig, cfg);
  ctx.fillStyle = 'rgba(95,125,240,.16)';
  ctx.fillRect(mark.left, mark.top, mark.right - mark.left, mark.height);
  ctx.strokeStyle = '#5f7df0';
  ctx.setLineDash([4, 3]);
  ctx.beginPath(); ctx.moveTo(mark.tuned, M.t); ctx.lineTo(mark.tuned, M.t + ph); ctx.stroke();
  ctx.setLineDash([]);
  ctx.save();
  ctx.beginPath(); ctx.rect(M.l, M.t, pw, ph); ctx.clip();
  ctx.strokeStyle = '#4fe0c0';
  ctx.beginPath();
  const a = 0.2, half = sig.rsMsps / 2;
  const seeded = (i) => { const x = Math.sin(i * 91.7 + 3.1) * 43758.5453; return x - Math.floor(x); };
  traceXs(pw, lo, hi, sig.freqMHz).forEach((px, i) => {
    const d = Math.abs(lo + (px / pw) * (hi - lo) - sig.freqMHz);
    const shape = d <= half * (1 - a) ? 1 : d >= half * (1 + a) ? 0 : 0.5 * (1 + Math.cos((Math.PI / (2 * a * half)) * (d - half * (1 - a))));
    const base = powered ? floorDbm : floorDbm - UNPOWERED_DROP_DB;
    const level = powered ? 10 * Math.log10(10 ** (base / 10) + shape * 10 ** (peakDbm / 10)) : base;
    const y = Y(level + 2.2 * (seeded(px) - 0.5));
    if (i) ctx.lineTo(M.l + px, y); else ctx.moveTo(M.l + px, y);
  });
  ctx.stroke();
  ctx.restore();
}
