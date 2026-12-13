// The two canvases: the level ladder and the backoff tradeoff.
import { COLORS as C, prepare, ticks, verticalLabel } from '../../lib/plot.js';
import { BACKOFF_MAX_DB, BACKOFF_MIN_DB } from './model.js';
import { num } from './readouts.js';

export const LADDER_STAGES = ['HPA', 'Uplink EIRP', 'At satellite', 'Downlink EIRP', 'At dish', 'After antenna'];

export const ladderPoints = (b) => [
  b.txPowerDbw, b.eirpUpDbw, b.eirpUpDbw - b.upPathDb - b.upAtmDb - b.p.upRainDb, b.eirpDownDbw,
  b.eirpDownDbw - b.downPathDb - b.downAtmDb - b.p.downRainDb - b.rxPointLossDb, b.rxCarrierDbw,
].map((v, i) => [LADDER_STAGES[i], v]);

// Set from every stage, drawn or not, so the axis holds still as stages appear.
export function ladderScale(b) {
  const values = [...ladderPoints(b).map((s) => s[1]), b.noiseInRsDbw];
  // A floor 24 dB or more under the lowest point leaves room for that point's value under the point.
  return { hi: Math.ceil(Math.max(...values) / 20 + 0.2) * 20, lo: Math.floor(Math.min(...values) / 20 - 1.2) * 20 };
}

function ladderAxes(w, h, b) {
  const { hi, lo } = ladderScale(b), m = { l: 52, r: 16, t: 22, b: 40 }, pw = w - m.l - m.r, ph = h - m.t - m.b;
  return { hi, lo, m, pw, ph, X: (i) => m.l + ((i + 0.5) / LADDER_STAGES.length) * pw, Y: (v) => m.t + ((hi - v) / (hi - lo)) * ph };
}

// Where each stage's dot sits, so the page can lay a target over the dot for the text to point at.
export const ladderSpots = (w, h, b) => { const { X, Y } = ladderAxes(w, h, b); return ladderPoints(b).map(([, v], i) => ({ x: X(i), y: Y(v) })); };

export function drawLadder(canvas, b, { stages = null, noise = true } = {}) {
  const { ctx, w, h } = prepare(canvas);
  if (!w || !h) return;
  const points = ladderPoints(b), drawn = (s) => !stages || stages.has(s[0]);
  const { hi, lo, m, pw, ph, X, Y } = ladderAxes(w, h, b);
  ctx.strokeStyle = C.grid;
  ctx.fillStyle = C.axis;
  ctx.textAlign = 'right';
  ctx.beginPath();
  for (const v of ticks(lo, hi, 6).values) { const y = Math.round(Y(v)) + 0.5; ctx.moveTo(m.l, y); ctx.lineTo(m.l + pw, y); ctx.fillText(`${v}`, m.l - 5, y + 4); }
  ctx.stroke();
  verticalLabel(ctx, 'Level (dBW)', 12, m.t + ph / 2);
  // The noise this carrier competes with only exists at the receiver.
  const nx = X(points.length - 1);
  if (noise) {
    ctx.strokeStyle = '#d0559a';
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(nx - 22, Y(b.noiseInRsDbw)); ctx.lineTo(m.l + pw, Y(b.noiseInRsDbw)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = C.axis;
    ctx.beginPath(); ctx.moveTo(nx + 10, Y(b.rxCarrierDbw)); ctx.lineTo(nx + 10, Y(b.noiseInRsDbw)); ctx.stroke();
  }
  ctx.strokeStyle = '#0f9c7e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  let started = false;
  points.forEach((s, i) => { if (!drawn(s)) return; if (started) ctx.lineTo(X(i), Y(s[1])); else { ctx.moveTo(X(i), Y(s[1])); started = true; } });
  ctx.stroke();
  ctx.lineWidth = 1;
  const narrow = pw / points.length < 86;
  // The point values' boxes, and the dots' and C/N bracket's, which the noise level must keep clear of.
  const values = [], marks = noise ? [{ l: nx + 9, r: nx + 11, t: Math.min(Y(b.rxCarrierDbw), Y(b.noiseInRsDbw)), b: Math.max(Y(b.rxCarrierDbw), Y(b.noiseInRsDbw)) }] : [];
  points.forEach((s, i) => {
    if (!drawn(s)) return;
    ctx.fillStyle = '#0f9c7e';
    ctx.strokeStyle = C.bg;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(X(i), Y(s[1]), 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    marks.push({ l: X(i) - 5, r: X(i) + 5, t: Y(s[1]) - 5, b: Y(s[1]) + 5 });
    ctx.lineWidth = 1;
    ctx.fillStyle = C.text;
    ctx.textAlign = 'center';
    // Valley labels go under the point, clear of the two lines meeting there, unless that reaches the stage names.
    const under = Y(s[1]) + 17;
    const valley = i > 0 && i < points.length - 1 && s[1] < points[i - 1][1] && s[1] < points[i + 1][1] && under <= h - m.b;
    const value = s[1].toFixed(1).replace('-', '−'), y = valley ? under : Y(s[1]) - 9;
    ctx.fillText(value, X(i), y);
    values.push(box(value, X(i) - (value.length * CHAR_PX) / 2, y));
    ctx.fillStyle = C.axis;
    const words = narrow ? s[0].split(' ') : [s[0]];
    words.forEach((word, row) => ctx.fillText(word, X(i), h - 25 + row * 13));
  });
  // The level, as the points print theirs, so a move of a few dB can be read. Where the stage names wrap, the legend names the line.
  if (noise) {
    ctx.fillStyle = C.text;
    ctx.textAlign = 'right';
    const level = `${b.noiseInRsDbw.toFixed(1).replace('-', '−')} dBW`, text = narrow ? level : `noise in ${b.p.rsMsps} MHz, ${level}`;
    const ny = Y(b.noiseInRsDbw), clear = (list) => ([x, y]) => y + 2 <= h - m.b + 4 && !list.some((v) => overlaps(v, box(text, x - text.length * CHAR_PX, y)));
    // Under the line, or above the line when a point sits there, as the After antenna dot does once C/N is negative.
    // Failing those, the same heights nudged into the right margin, clear of the At dish dot on a phone.
    const spots = [m.l + pw, w - 2].flatMap((x) => [ny + 14, ny - 5, ny + 28, ny - 19, ny + 42].map((y) => [x, y]));
    // Where a phone leaves no spot clear of everything, the words at least stay clear of the other words.
    ctx.fillText(text, ...(spots.find(clear([...values, ...marks])) ?? spots.find(clear(values)) ?? spots[0]));
  }
}

const CHAR_PX = 6.7; // the 11px monospace plot font
const box = (text, left, y) => ({ l: left, r: left + text.length * CHAR_PX, t: y - 10, b: y + 2 });
const overlaps = (a, c) => a.l < c.r && c.l < a.r && a.t < c.b && c.t < a.b;

export function backoffNote(b, curve) {
  if (!curve.rows.length) return `The other carriers alone overdrive this transponder, so no backoff on this plot is reachable. This link is at ${num(b.iboDb)}.`;
  const offScale = curve.operatingIbo < BACKOFF_MIN_DB || curve.operatingIbo > BACKOFF_MAX_DB ? ' That is off this plot, so the dashed line is pinned to the edge.' : '';
  const overdrive = b.overdriven ? ' The transponder is overdriven.' : '';
  return `${curve.bestAtEdge ? 'The best point is outside this plot.' : `Best Es/N0 is ${num(curve.best.esN0)} at ${num(curve.best.iboDb)} input backoff.`} This link is at ${num(b.iboDb)}.${offScale}${overdrive}`;
}

export function drawBackoff(canvas, b, curve) {
  const { ctx, w, h } = prepare(canvas);
  if (!w || !h) return;
  const rows = curve.rows;
  if (!rows.length) return;
  const m = { l: 44, r: 14, t: 12, b: 36 }, pw = w - m.l - m.r, ph = h - m.t - m.b;
  const hi = Math.ceil(Math.min(40, Math.max(...rows.flatMap((r) => [r.up, r.down, r.im, r.dist].filter(Number.isFinite)))) / 5) * 5;
  const lo = Math.floor(Math.max(hi - 35, Math.min(...rows.map((r) => r.esN0))) / 5) * 5;
  const X = (v) => m.l + ((v - BACKOFF_MIN_DB) / (BACKOFF_MAX_DB - BACKOFF_MIN_DB)) * pw, Y = (v) => m.t + ((hi - v) / (hi - lo)) * ph;
  ctx.strokeStyle = C.grid;
  ctx.fillStyle = C.axis;
  ctx.textAlign = 'right';
  ctx.beginPath();
  for (const v of ticks(lo, hi, 5).values) { const y = Math.round(Y(v)) + 0.5; ctx.moveTo(m.l, y); ctx.lineTo(m.l + pw, y); ctx.fillText(`${v}`, m.l - 5, y + 4); }
  ctx.textAlign = 'center';
  for (const v of ticks(BACKOFF_MIN_DB, BACKOFF_MAX_DB, Math.max(3, Math.floor(pw / 60))).values) { const x = Math.round(X(v)) + 0.5; ctx.moveTo(x, m.t); ctx.lineTo(x, m.t + ph); ctx.fillText(`${v}`, x, h - 21); }
  ctx.stroke();
  ctx.fillText('Input backoff (dB)', m.l + pw / 2, h - 6);
  verticalLabel(ctx, 'C/N in symbol rate (dB)', 11, m.t + ph / 2);
  ctx.save();
  ctx.beginPath(); ctx.rect(m.l, m.t, pw, ph); ctx.clip();
  // Past the last reachable backoff the other carriers alone drive the tube harder, so this carrier would need no power.
  const last = rows.at(-1).iboDb;
  if (last < BACKOFF_MAX_DB - 0.5) {
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(X(last), m.t, m.l + pw - X(last), ph);
    ctx.fillStyle = C.axis;
    // Right-aligned to the plot's edge, so the words stay inside the plot however narrow the shaded area is.
    ctx.textAlign = 'right';
    const one = b.p.otherCarriers === 1;
    [one ? 'The other carrier alone' : 'The other carriers alone', one ? 'already drives the tube' : 'already drive the tube', `to ${num(last)} backoff,`, 'so this link cannot', 'back off further'].forEach((t, i) => ctx.fillText(t, m.l + pw - 6, m.t + 16 + i * 14));
  }
  const series = [['up', '#5f7df0', 2], ['down', '#c9780f', 2], ['im', '#a77cf0', 2], ['dist', '#8a8f2a', 2], ['esN0', '#dbe5ea', 3]];
  for (const [key, color, width] of series) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    let started = false;
    for (const r of rows) {
      if (!Number.isFinite(r[key])) continue;
      if (started) ctx.lineTo(X(r.iboDb), Y(r[key])); else { ctx.moveTo(X(r.iboDb), Y(r[key])); started = true; }
    }
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = C.marker;
  ctx.setLineDash([4, 3]);
  const here = X(Math.max(BACKOFF_MIN_DB, Math.min(BACKOFF_MAX_DB, curve.operatingIbo))); // Pinned to the edge when off scale.
  ctx.beginPath(); ctx.moveTo(here, m.t); ctx.lineTo(here, m.t + ph); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#dbe5ea';
  ctx.strokeStyle = C.bg;
  ctx.lineWidth = 2;
  if (!curve.bestAtEdge) { ctx.beginPath(); ctx.arc(X(curve.best.iboDb), Y(curve.best.esN0), 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
