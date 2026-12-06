import { COLORS as C, prepare, ticks, verticalLabel } from '../../lib/plot.js';
import { DEMOD_ACQUIRE_DB } from './model.js';

export const HISTORY_S = 40;

// history rows are { t, carrier, overlay, mer, need }, and t is now.
export function drawHistory(canvas, history, t) {
  const { ctx, w, h } = prepare(canvas);
  if (!w || !h) return; // A hidden canvas has no size.
  const m = { l: 42, r: 10, t: 8, b: 26 }, pw = w - m.l - m.r, ph = h - m.t - m.b, top = 30, bottom = -20;
  const X = (at) => m.l + (1 - (t - at) / HISTORY_S) * pw, Y = (v) => m.t + ((top - Math.min(top, v)) / (top - bottom)) * ph;
  ctx.strokeStyle = C.grid;
  ctx.fillStyle = C.axis;
  ctx.textAlign = 'right';
  ctx.beginPath();
  for (const v of ticks(bottom, top, 4).values) { const y = Math.round(Y(v)) + 0.5; ctx.moveTo(m.l, y); ctx.lineTo(m.l + pw, y); ctx.fillText(`${v}`, m.l - 5, y + 4); }
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillText(`Last ${HISTORY_S} seconds`, m.l + pw / 2, h - 8);
  verticalLabel(ctx, 'Es/(N+I) (dB)', 10, m.t + ph / 2);
  ctx.save();
  ctx.beginPath(); ctx.rect(m.l, m.t, pw, ph); ctx.clip();
  // Thresholds are drawn from history, so a MODCOD change does not rewrite the past.
  ctx.strokeStyle = C.marker;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  history.forEach((row, k) => { if (k) ctx.lineTo(X(row.t), Y(row.need)); else ctx.moveTo(X(row.t), Y(row.need)); });
  ctx.stroke();
  ctx.setLineDash([1, 3]);
  ctx.beginPath(); ctx.moveTo(m.l, Y(DEMOD_ACQUIRE_DB)); ctx.lineTo(m.l + pw, Y(DEMOD_ACQUIRE_DB)); ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 2;
  for (const [key, color] of [['mer', '#8fa3b0'], ['carrier', '#0f9c7e'], ['overlay', '#d0559a']]) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    let drawing = false;
    for (const row of history) {
      // A value below the axis is a gap, not a flat line along the bottom.
      if (!Number.isFinite(row[key]) || row[key] < bottom) { drawing = false; continue; }
      if (drawing) ctx.lineTo(X(row.t), Y(row[key])); else ctx.moveTo(X(row.t), Y(row[key]));
      drawing = true;
    }
    ctx.stroke();
  }
  ctx.restore();
}
