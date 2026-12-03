import { COLORS as C, prepare, ticks, verticalLabel } from '../../../lib/plot.js';
import { KINDS } from '../plots.js';

// Shares the tone scenes' colors where the kinds match, so a product looks the same in both.
export const SITE_KINDS = {
  carrier: { name: 'Carrier', color: KINDS.wanted.color },
  interferer: { name: 'Interferer', color: '#e05a4f' },
  oobe: { name: '5G out-of-band emission', color: '#e8a33d' },
  self: { name: 'Spectral regrowth', color: '#4fa8e0' },
  im3: { name: 'Third-order product', color: KINDS.im3.color },
  im2: { name: 'Second-order product', color: '#9b6fe0' },
  spur: { name: 'Mixer spur', color: KINDS.spur.color },
  image: { name: 'Image', color: KINDS.image.color },
};

const M = { l: 56, r: 12, t: 12, b: 40 };
// A block narrower than 1 MHz, such as a CW tone, puts all its power in one MHz, and a zero width stays finite.
const densityDbm = (b) => b.avgDbm - 10 * Math.log10(Math.max(b.bwHz, 1e6) / 1e6);

// Each block is a flat band at its power per MHz, so a wide 5G block and a narrow radar compare fairly.
export function drawSiteSpectrum(canvas, { blocks, loHz, hiHz, floorDbmPerMHz, band }) {
  const { ctx, w, h } = prepare(canvas);
  const pw = w - M.l - M.r, ph = h - M.t - M.b;
  const shown = blocks.filter((b) => Number.isFinite(b.avgDbm) && b.fHz + b.bwHz / 2 > loHz && b.fHz - b.bwHz / 2 < hiHz);
  const top = Math.ceil((Math.max(floorDbmPerMHz + 20, ...shown.map(densityDbm)) + 10) / 10) * 10;
  const bottom = Math.max(top - 160, Math.min(top - 60, Math.floor((floorDbmPerMHz - 20) / 10) * 10));
  const X = (hz) => M.l + ((hz - loHz) / (hiHz - loHz)) * pw;
  const Y = (db) => M.t + ((top - Math.max(bottom, Math.min(top, db))) / (top - bottom)) * ph;

  ctx.fillStyle = 'rgba(79,224,192,.07)';
  ctx.fillRect(X(band[0]), M.t, X(band[1]) - X(band[0]), ph);
  ctx.strokeStyle = C.grid;
  ctx.fillStyle = C.axis;
  ctx.textAlign = 'right';
  ctx.beginPath();
  for (const db of ticks(bottom, top, 6).values) {
    const y = Math.round(Y(db)) + 0.5;
    ctx.moveTo(M.l, y); ctx.lineTo(M.l + pw, y);
    ctx.fillText(`${db}`, M.l - 6, y + 4);
  }
  ctx.textAlign = 'center';
  for (const hz of ticks(loHz, hiHz, Math.max(3, Math.floor(pw / 90))).values) {
    const x = Math.round(X(hz)) + 0.5;
    ctx.moveTo(x, M.t); ctx.lineTo(x, M.t + ph);
    ctx.fillText(`${hz / 1e6}`, Math.max(M.l + 20, Math.min(M.l + pw - 20, x)), h - 23);
  }
  ctx.stroke();
  ctx.fillText('Frequency (MHz)', M.l + pw / 2, h - 6);
  verticalLabel(ctx, 'Level (dBm per MHz)', 13, M.t + ph / 2);

  ctx.save();
  ctx.beginPath(); ctx.rect(M.l, M.t, pw, ph); ctx.clip();
  // Weakest first, so the strong blocks stay on top.
  for (const b of [...shown].sort((p, q) => densityDbm(p) - densityDbm(q))) {
    const width = Math.max(2, X(b.fHz + b.bwHz / 2) - X(b.fHz - b.bwHz / 2)), x0 = X(b.fHz) - width / 2, y = Y(densityDbm(b));
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = SITE_KINDS[b.kind]?.color ?? C.axis;
    ctx.fillRect(x0, y, width, M.t + ph - y);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + width, y); ctx.stroke();
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = C.text;
  ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(M.l, Y(floorDbmPerMHz)); ctx.lineTo(M.l + pw, Y(floorDbmPerMHz)); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = C.text;
  ctx.textAlign = 'left';
  ctx.fillText('noise floor', M.l + 4, Y(floorDbmPerMHz) - 4);
  // Name the carriers and interferers, the blocks a reader placed.
  ctx.textAlign = 'center';
  for (const b of shown.filter((x) => x.kind === 'carrier' || x.kind === 'interferer')) {
    ctx.fillText(b.label.replace(' carrier', ''), Math.max(M.l + 30, Math.min(M.l + pw - 30, X(b.fHz))), Math.max(M.t + 11, Y(densityDbm(b)) - 5));
  }
  ctx.restore();
}

export const pctText = (v) => `${v * 100 >= 1 ? (v * 100).toFixed(1) : (v * 100).toPrecision(2)}%`;
export const TIMELINE_ROW = 60, TIMELINE_LINE = 14;
// Short lines, so the text fits a phone-width canvas.
export const timelineHeight = (radars, overlaps) => radars.length * TIMELINE_ROW + (2 * overlaps.length + 1) * TIMELINE_LINE + 6;

// One row per radar, each over that radar's own scan period: pulses all the way through and one main-beam dwell
// (pulses not to scale). Lines below give each pair's overlaps and the time with no radar sending.
export function drawRadarTimeline(canvas, { radars, overlaps, clearShare }) {
  const { ctx, w } = prepare(canvas);
  const l = 8, r = 8, bar = 12, pw = w - l - r;
  radars.forEach(({ name, dwellMs, scanPeriodS, pulseUs, prfHz, share }, k) => {
    const y = k * TIMELINE_ROW, top = y + 16;
    ctx.fillStyle = C.text;
    ctx.textAlign = 'left';
    ctx.fillText(`${name}: one ${scanPeriodS} s scan`, l, y + 11);
    ctx.fillStyle = '#1b2732';
    ctx.fillRect(l, top, pw, bar);
    ctx.strokeStyle = SITE_KINDS.interferer.color;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    for (let x = l + 3; x < l + pw; x += 6) { ctx.moveTo(x + 0.5, top); ctx.lineTo(x + 0.5, top + bar); }
    ctx.stroke();
    ctx.globalAlpha = 1;
    const dw = Math.max(4, (dwellMs / 1000 / scanPeriodS) * pw);
    ctx.fillStyle = C.marker;
    ctx.fillRect(l + pw / 2 - dw / 2, top - 3, dw, bar + 6);
    ctx.fillStyle = C.axis;
    ctx.fillText(`Side-lobe pulses ${pulseUs} µs every ${+(1000 / prfHz).toFixed(3)} ms, ${pctText(share.side)} of the time`, l, top + bar + 13);
    ctx.fillText(`Main beam passes for ${Math.round(dwellMs)} ms every ${scanPeriodS} s, ${pctText(share.main)}`, l, top + bar + 13 + TIMELINE_LINE);
  });
  let y = radars.length * TIMELINE_ROW + 11;
  ctx.textAlign = 'left';
  for (const o of overlaps) {
    ctx.fillStyle = C.text;
    ctx.fillText(`${o.names[0]} and ${o.names[1]} together`, l, y);
    ctx.fillStyle = C.axis;
    ctx.fillText(`${pctText(o.share)} of the time, ${o.text}`, l, y + TIMELINE_LINE);
    y += 2 * TIMELINE_LINE;
  }
  ctx.fillStyle = C.axis;
  ctx.fillText(`No radar sends ${pctText(clearShare)} of the time`, l, y);
}
