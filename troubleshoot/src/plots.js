import { COLORS as C, prepare, ticks, verticalLabel } from '../../lib/plot.js';
import { ANALYZER_BOTTOM_DBM, ANALYZER_DB_PER_DIV, ANALYZER_RBW_MHZ, ANALYZER_TOP_DBM, analyzerLevels, analyzerSpan, captureRangeMHz, UNPOWERED_DROP_DB } from './model.js';

// Trace pixels: every 2 px, plus the pixel nearest the carrier's center so a narrow carrier in a wide span still shows its peak.
export function traceXs(pw, lo, hi, centerMHz) {
  const xs = [Math.round(((centerMHz - lo) / (hi - lo)) * pw)];
  for (let px = 0; px <= pw; px += 2) xs.push(px);
  return [...new Set(xs)].sort((a, b) => a - b);
}

export function drawAnalyzer(canvas, sig, cfg) {
  const { ctx, w, h } = prepare(canvas);
  if (!w || !h) return;
  const m = { l: 50, r: 12, t: 14, b: 38 }, pw = w - m.l - m.r, ph = h - m.t - m.b, powered = cfg.lnbPower;
  const { lo, hi } = analyzerSpan(sig, cfg), { peakDbm, floorDbm } = analyzerLevels(sig);
  const X = (f) => m.l + ((f - lo) / (hi - lo)) * pw, Y = (v) => m.t + ((ANALYZER_TOP_DBM - v) / (ANALYZER_TOP_DBM - ANALYZER_BOTTOM_DBM)) * ph;
  ctx.strokeStyle = C.grid;
  ctx.fillStyle = C.axis;
  ctx.textAlign = 'right';
  ctx.beginPath();
  for (let v = ANALYZER_TOP_DBM; v >= ANALYZER_BOTTOM_DBM; v -= ANALYZER_DB_PER_DIV) { const y = Math.round(Y(v)) + 0.5; ctx.moveTo(m.l, y); ctx.lineTo(m.l + pw, y); ctx.fillText(`${v}`, m.l - 5, y + 4); }
  ctx.textAlign = 'center';
  const fx = ticks(lo, hi, Math.max(3, Math.floor(pw / 90)));
  for (const f of fx.values) { const x = Math.round(X(f)) + 0.5; ctx.moveTo(x, m.t); ctx.lineTo(x, m.t + ph); ctx.fillText(`${+f.toFixed(2)}`, Math.max(m.l + 18, Math.min(m.l + pw - 18, x)), h - 22); }
  ctx.stroke();
  ctx.fillText('L-band frequency (MHz)', m.l + pw / 2, h - 6);
  verticalLabel(ctx, `dBm in ${ANALYZER_RBW_MHZ * 1000} kHz RBW`, 11, m.t + ph / 2);
  // The band the modem is searching.
  const capture = captureRangeMHz(cfg.rsMsps);
  ctx.fillStyle = 'rgba(95,125,240,.16)';
  ctx.fillRect(X(cfg.freqMHz - capture), m.t, X(cfg.freqMHz + capture) - X(cfg.freqMHz - capture), ph);
  ctx.strokeStyle = '#5f7df0';
  ctx.setLineDash([4, 3]);
  ctx.beginPath(); ctx.moveTo(X(cfg.freqMHz), m.t); ctx.lineTo(X(cfg.freqMHz), m.t + ph); ctx.stroke();
  ctx.setLineDash([]);
  ctx.save();
  ctx.beginPath(); ctx.rect(m.l, m.t, pw, ph); ctx.clip();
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
    if (i) ctx.lineTo(m.l + px, y); else ctx.moveTo(m.l + px, y);
  });
  ctx.stroke();
  ctx.restore();
}
