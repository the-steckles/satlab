import { dbmToVolts } from '../../../lib/tones.js';
import { block, dbmToMw, mwToDbm } from './blocks.js';

// Same soft limiter as lib/tones.js, so the block model and the tone engine agree.
const limit = (x, s) => x / Math.sqrt(1 + (x * x) / (s * s));
const slope = (x, s) => (1 + (x * x) / (s * s)) ** -1.5;
const Q = 256;
const db = (v) => 20 * Math.log10(v);

// Weighted samples of the drive's instantaneous voltage: sine phase, or a Gaussian of that RMS on ±8σ.
function samples({ type, volts }) {
  const out = [];
  for (let k = 0; k < Q; k++) {
    if (type === 'sine') {
      const th = (2 * Math.PI * (k + 0.5)) / Q;
      out.push({ x: volts * Math.sin(th), w: 1 / Q, ref: Math.sin(th) });
    } else {
      const u = -8 + (16 * (k + 0.5)) / Q;
      out.push({ x: volts * u, w: Math.exp((-u * u) / 2), ref: u });
    }
  }
  const total = out.reduce((t, p) => t + p.w, 0);
  for (const p of out) p.w /= total;
  return out;
}

export function stageGains({ s, drive }) {
  if (!(drive.volts > 0)) return { largeDb: 0, smallDb: 0 };
  const pts = samples(drive);
  // Describing function: the drive's own fundamental (sine) or Bussgang gain (Gaussian), relative to small-signal gain 1.
  const num = pts.reduce((t, p) => t + p.w * limit(p.x, s) * p.ref, 0);
  const den = pts.reduce((t, p) => t + p.w * p.ref * p.ref, 0) * drive.volts;
  return { largeDb: db(num / den), smallDb: db(pts.reduce((t, p) => t + p.w * slope(p.x, s), 0)) };
}

// Scale-free sine amplitude / s at which the limiter compresses 1 dB.
const R1 = (() => {
  let lo = 0.01, hi = 10;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (stageGains({ s: 1, drive: { type: 'sine', volts: m } }).largeDb > -1) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
})();

export const limiterScale = (p1dbOutDbm, gainDb) => dbmToVolts(p1dbOutDbm - gainDb + 1) / R1;

const powerOf = (b, pulse) => (pulse && !b.noiseLike ? b.peakDbm : b.avgDbm);

export function driveOf(blocks, { pulse = false } = {}) {
  const mw = blocks.map((b) => dbmToMw(powerOf(b, pulse)));
  const total = mw.reduce((a, b) => a + b, 0);
  if (!total) return { type: 'gauss', volts: 0 };
  const sine = blocks.some((b, i) => !b.noiseLike && mw[i] > 0.9 * total);
  // dbmToVolts gives sine peak volts, so the Gaussian RMS for the same power is that over √2.
  return { type: sine ? 'sine' : 'gauss', volts: dbmToVolts(mwToDbm(total)) / (sine ? 1 : Math.SQRT2) };
}

const SOURCE_KINDS = new Set(['carrier', 'interferer', 'oobe', 'image']);
const FLOOR_DBM = -200;
const times = (k, name) => (k === 1 ? name : `${k}·${name}`);
// `math` keeps the numbers behind each product, so the page can show its formula with values.
const product = (kind, id, origin, fHz, bwHz, avgDbm, noiseLike = true, math = null) =>
  ({ ...block({ id, kind, label: origin, fHz: Math.abs(fHz), bwHz, avgDbm, noiseLike, origin }), math });
const inp = (b) => ({ label: b.label, dBm: b.avgDbm, fHz: b.fHz, bwHz: b.bwHz });
// No product can exceed the limiter's saturated output, so each is capped at the input-referred saturation level `satInDbm`.
// shortcut: the cap bounds deep saturation but leaves the cubic overstatement just past P1dB (see below), upgrade with the compression scaling.
const collect = (out, satInDbm) => (kind, id, origin, fHz, bwHz, avgDbm, noiseLike, math) => {
  const p = product(kind, id, origin, fHz, bwHz, Math.min(avgDbm, satInDbm), noiseLike, { ...math, rawDbm: avgDbm, satInDbm, rfHz: Math.abs(fHz) });
  if (p.avgDbm >= FLOOR_DBM && p.fHz > 0) out.push(p);
};

// Total third-order regrowth of a flat noise block, relative to 3P − 2·IIP3.
// Derivation: with complex envelope z (P = E|z|²), the cubic's in-band term is (3/4)·a3·|z|²z.
// For Gaussian z, the part of |z|²z uncorrelated with z has power E|z|⁶ − (E|z|⁴)²/P = 6P³ − 4P³ = 2P³.
// Fixing a3 from the two-tone IIP3 (IM3 = P³/IIP3²) gives a total regrowth of 2·P³/IIP3², so +3.01 dB.
// Checked against a 9-tone limiter simulation at −75 dBm in the tests (32 seeds).
const SELF_DB = 10 * Math.log10(2);

export function thirdOrderProducts(blocks, iip3Dbm, { satInDbm = Infinity } = {}) {
  const src = blocks.filter((b) => SOURCE_KINDS.has(b.kind)), out = [];
  const push = collect(out, satInDbm);
  src.forEach((a, i) => src.forEach((b, j) => {
    if (i === j) return;
    // A noise-like (Gaussian) a has E|a|⁴ = 2P², so its a²·b* term sits 3.01 dB above the two-tone formula.
    // A triple beat's inputs are independent, so the triple beat keeps the plain +6 dB.
    const gaussDb = a.noiseLike ? SELF_DB : 0;
    push('im3', `im3:${a.id}:${b.id}`, `2·${a.label} − ${b.label}`, 2 * a.fHz - b.fHz, 2 * a.bwHz + b.bwHz,
      2 * a.avgDbm + b.avgDbm - 2 * iip3Dbm + gaussDb, a.noiseLike || b.noiseLike, { rule: 'im3', inputs: [inp(a), inp(b)], ipDbm: iip3Dbm, gaussDb });
    src.forEach((c, k) => {
      if (j <= i || k === i || k === j) return;
      push('im3', `im3:${a.id}:${b.id}:${c.id}`, `${a.label} + ${b.label} − ${c.label}`, a.fHz + b.fHz - c.fHz,
        a.bwHz + b.bwHz + c.bwHz, a.avgDbm + b.avgDbm + c.avgDbm - 2 * iip3Dbm + 6, a.noiseLike || b.noiseLike || c.noiseLike,
        { rule: 'triple', inputs: [inp(a), inp(b), inp(c)], ipDbm: iip3Dbm });
    });
  }));
  // shortcut: the cubic formulas overstate products past P1dB (regrowth reads about 11 dB high at 4 dB past input P1dB),
  // upgrade if the model must track deep saturation, for example by scaling products by the stage's compression.
  for (const b of src) {
    if (!b.noiseLike || b.bwHz <= 1e6) continue;
    const total = 3 * b.avgDbm - 2 * iip3Dbm + SELF_DB, B = b.bwHz;
    const self = (shareDb, offset) => ({ rule: 'self', inputs: [inp(b)], ipDbm: iip3Dbm, shareDb, offset });
    // The exact triple convolution is Irwin–Hall (n = 3): thirds hold 1/6, 2/3, 1/6. About 88% (7/8) of each outer
    // sixth lies in the half-bandwidth next to the channel, so each outer sixth sits there at width B/2, a slightly conservative fit.
    push('self', `self:${b.id}:lo`, `${b.label} regrowth`, b.fHz - 0.75 * B, B / 2, total - 10 * Math.log10(6), true, self(-10 * Math.log10(6), -0.75));
    push('self', `self:${b.id}:mid`, `${b.label} regrowth`, b.fHz, B, total + 10 * Math.log10(2 / 3), true, self(10 * Math.log10(2 / 3), 0));
    push('self', `self:${b.id}:hi`, `${b.label} regrowth`, b.fHz + 0.75 * B, B / 2, total - 10 * Math.log10(6), true, self(-10 * Math.log10(6), 0.75));
  }
  return out;
}

export function secondOrderProducts(blocks, iip2Dbm, { satInDbm = Infinity } = {}) {
  const src = blocks.filter((b) => SOURCE_KINDS.has(b.kind)), out = [];
  const push = collect(out, satInDbm);
  src.forEach((a, i) => {
    const gaussDb = a.noiseLike ? 10 * Math.log10(2) : 0; // same E|a|⁴ = 2P² as the 2·a − b product
    push('im2', `im2:${a.id}:2`, `2·${a.label}`, 2 * a.fHz, 2 * a.bwHz, 2 * a.avgDbm - iip2Dbm - 6 + gaussDb, a.noiseLike, { rule: 'im2x2', inputs: [inp(a)], ipDbm: iip2Dbm, gaussDb });
    src.forEach((b, j) => {
      if (j <= i) return;
      const p = a.avgDbm + b.avgDbm - iip2Dbm, bw = a.bwHz + b.bwHz, nl = a.noiseLike || b.noiseLike;
      push('im2', `im2:${a.id}+${b.id}`, `${a.label} + ${b.label}`, a.fHz + b.fHz, bw, p, nl, { rule: 'im2sum', inputs: [inp(a), inp(b)], ipDbm: iip2Dbm });
      push('im2', `im2:${a.id}-${b.id}`, `${a.label} − ${b.label}`, a.fHz - b.fHz, bw, p, nl, { rule: 'im2diff', inputs: [inp(a), inp(b)], ipDbm: iip2Dbm });
    });
  });
  return out;
}

// assumption: typical double-balanced mixer spur chart, LO +7 dBm, RF −10 dBm; replace with a datasheet chart for a specific mixer.
// SPUR_TABLE[m][n] in dBc relative to the wanted IF, m = LO harmonic 0..5, n = RF harmonic 1..5 (index 0 unused).
export const SPUR_TABLE = [
  [null, -25, -60, -70, -80, -90],
  [null, 0, -50, -65, -75, -85],
  [null, -35, -50, -65, -75, -85],
  [null, -15, -55, -60, -80, -90],
  [null, -40, -55, -70, -80, -90],
  [null, -25, -60, -70, -85, -90],
];

export function mixBlocks(blocks, { loHz = 2450e6, convGainDb, spurTable = SPUR_TABLE, refRfDbm = -10 }) {
  const out = [];
  for (const b of blocks) {
    if (b.fHz === loHz) continue;
    const ifDbm = b.avgDbm + convGainDb, peak = b.peakDbm + convGainDb;
    out.push(b.fHz > loHz
      ? { ...b, fHz: b.fHz - loHz, avgDbm: ifDbm, peakDbm: peak }
      : { ...b, kind: 'image', fHz: loHz - b.fHz, avgDbm: ifDbm, peakDbm: peak, origin: `LO − ${b.label}` });
    if (!SOURCE_KINDS.has(b.kind) || b.avgDbm <= -80) continue;
    for (let m = 0; m <= 5; m++) for (let n = 1; n <= 5; n++) for (const sign of m ? [1, -1] : [1]) {
      if (m === 1 && n === 1) continue;
      const fHz = Math.abs(m * loHz + sign * n * b.fHz);
      if (!fHz) continue;
      const avgDbm = ifDbm + spurTable[m][n] + (n - 1) * (b.avgDbm - refRfDbm);
      const origin = m ? `${times(m, 'LO')} ${sign > 0 ? '+' : '−'} ${times(n, b.label)}` : times(n, b.label);
      out.push({ ...block({ id: `spur:${b.id}:${m}:${sign > 0 ? '+' : '-'}${n}`, kind: 'spur', label: origin, fHz, bwHz: n * b.bwHz, avgDbm, noiseLike: b.noiseLike, origin }),
        math: { rule: 'spur', m, n, sign, loHz, inputs: [inp(b)], ifDbm, dbc: spurTable[m][n], refRfDbm } });
    }
  }
  return out;
}
