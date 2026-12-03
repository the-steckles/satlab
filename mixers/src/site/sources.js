import { gainDbi, offAxisDeg } from '../../../lib/antenna.js';
import { fsplDb, atmosphericLossDb, slantRangeKm } from '../../../lib/path.js';
import { PRE_FILTER_EDIT, block } from './blocks.js';

const dbw = (w) => 10 * Math.log10(w);
const dbmW = (w) => dbw(w) + 30;

// Carrier EIRPs from a hand estimate for the clean default site, aiming 5 dB above each MODCOD threshold.
// Tsys = 45 K antenna + 3.5 K feed + 35 K LNA = 83.5 K. Dish gain 42.3 dBi, path loss 196.5 dB at 4100 MHz and 30 deg.
// N = k*Tsys*Rs, k = -228.6 dBW/Hz/K: 10 Msps -109.4, 20 Msps -106.4, 5 Msps -112.4 dBm. Task 5 may retune.
export const DEFAULT_SITE = {
  // assumption: 45 K is a typical clear-sky C-band antenna temperature at 30 deg elevation, 5 m is a typical dish height.
  dish: { diameterM: 3.7, azDeg: 180, elDeg: 30, heightM: 5, antTempK: 45 },
  preFilter: 'none',
  preFilterEdit: structuredClone(PRE_FILTER_EDIT),
  // Gain, noise, P1dB and OIP3 are typical of the CPI LC-4000 and Advantech ALNA-C datasheets (spec, Chain 3).
  // assumption: OIP2 +40 dBm and the 20 dB/GHz skirt are typical, no datasheet gives them.
  lna: { gainDb: 60, tempK: 35, p1dbDbm: 10, oip3Dbm: 20, oip2Dbm: 40, oobSlopeDbPerGHz: 20 },
  // assumption: 3 dB is a typical L-band run to the downconverter.
  cableLossDb: 3,
  // assumption: typical block downconverter values, none are pinned by the spec.
  dc: { imageFilter: true, convGainDb: 10, nfDb: 12, p1dbDbm: 10, iip3Dbm: 15 },
  carriers: [
    { fMHz: 4040, rsMsps: 10, rolloff: 0.2, modcod: 'QPSK 3/4', eirpDbw: 24.0 },
    { fMHz: 4100, rsMsps: 20, rolloff: 0.2, modcod: '8PSK 2/3', eirpDbw: 29.5 },
    { fMHz: 4160, rsMsps: 5, rolloff: 0.2, modcod: '16APSK 3/4', eirpDbw: 27.0 },
  ],
  interferers: [],
};

// Radar peakEirpDbm = transmit peak power + antenna gain. Radar bwMHz is about 1 / pulse width, rounded up to 1 MHz.
// assumption (all radar antenna gains and bwMHz): not re-checked against the cited sources.
// 5G peakEirpDbm is the average EIRP over the block, and peak = average + crestDb (assumption: 8 dB OFDM crest factor).
// 5G oobeDbmPerMHz is the 47 CFR 27.53(l)(1) cap of -13 dBm/MHz on emissions outside the licensee's band, which the
// rule states as conducted power. assumption: used as EIRP, since the rule gives no EIRP limit into 4000-4200 MHz
// (its only EIRP limit, -28.4 dBm/MHz, is for 4200-4400 MHz).
export const PRESETS = {
  // 47 CFR 27.50(j)(2): 1640 W/MHz EIRP for a base station in 3700-3980 MHz outside low-density counties, over 100 MHz.
  macro5g: { type: '5g', fMHz: 3750, bwMHz: 100, peakEirpDbm: dbmW(1640) + 20, crestDb: 8, oobeDbmPerMHz: -13, towardSiteDb: 0 },
  // assumption: 3GPP TS 38.104 Local Area BS class, 24 dBm per connector (from memory, not re-fetched), plus 6 dBi antenna.
  small5g: { type: '5g', fMHz: 3750, bwMHz: 100, peakEirpDbm: 30, crestDb: 8, oobeDbmPerMHz: -13, towardSiteDb: 0 },
  // 1.1 MW, 1 us, about 1 kHz PRF, 12.5 rpm (4.8 s), 1.4 deg: MIT Lincoln Laboratory ATC reports. assumption: 34 dBi gain.
  asr9: { type: 'radar', fMHz: 2800, bwMHz: 1, peakEirpDbm: dbmW(1.1e6) + 34, pulseUs: 1, prfHz: 1000, scanPeriodS: 4.8, beamwidthDeg: 1.4, sidelobeDb: -25, towardSiteDb: 0, scanRotations: 1, hitRotations: 1 },
  // 25 kW, 1 us + 80 us pulses (81 us used) at 1000 Hz gives 8.1% duty, near 2.1 kW average (8.4%): FAA ASR-11 page,
  // Kratos datasheet. 12.5 rpm, 1.4 deg. assumption: 34 dBi gain.
  asr11: { type: 'radar', fMHz: 2800, bwMHz: 1, peakEirpDbm: dbmW(25e3) + 34, pulseUs: 81, prfHz: 1000, scanPeriodS: 4.8, beamwidthDeg: 1.4, sidelobeDb: -25, towardSiteDb: 0, scanRotations: 1, hitRotations: 1 },
  // 700 kW (650-750), 1.57 us, 45.5 dBi, 0.925 deg: NOAA ROC NEXRAD Technical Information.
  // assumption: PRF 1000 Hz (middle of 318-1304) and 20 s per rotation (volume scans vary).
  // assumption: a 17-rotation volume scan of the VCP 212 kind, whose two 0.5 deg rotations are the only ones that reach a
  // nearby dish. From memory of the NEXRAD volume coverage patterns, not re-checked against the ROC.
  wsr88d: { type: 'radar', fMHz: 2850, bwMHz: 1, peakEirpDbm: dbmW(700e3) + 45.5, pulseUs: 1.57, prfHz: 1000, scanPeriodS: 20, beamwidthDeg: 0.925, sidelobeDb: -25, towardSiteDb: 0, scanRotations: 17, hitRotations: 2 },
};
// A custom source of each type. assumption: 5G and radar start from the macro cell and ASR-9 presets, and CW from a
// modest 60 dBm EIRP tone at 3700 MHz. CW has no bwMHz, so the cascade gives it a 1 kHz, non-noise-like block.
export const CUSTOM_TYPES = {
  '5g': { ...PRESETS.macro5g },
  radar: { ...PRESETS.asr9 },
  cw: { type: 'cw', fMHz: 3700, peakEirpDbm: 60, towardSiteDb: 0 },
};
// assumption (sidelobeDb -25): a typical first-sidelobe level relative to the main beam, not read from a source.
// assumption (full interferer defaults): 2 km, bearing 90 deg, 30 m, no extra loss, 3 dB polarization loss are typical.
// The caller adds { id, preset, distanceM: 2000, bearingDeg: 90, heightM: 30, extraLossDb: 0, polLossDb: 3 }.

export const carrierOutOfBand = (c) => c.fMHz < 3400 || c.fMHz > 4200;

export function carrierFeedDbm(c, site) {
  if (c.feedDbm !== undefined) return c.feedDbm;
  const { diameterM, elDeg } = site.dish;
  return c.eirpDbw + 30 - fsplDb(slantRangeKm(elDeg), c.fMHz) - atmosphericLossDb(c.fMHz, elDeg) + gainDbi(0, diameterM, c.fMHz * 1e6);
}

// Capped at 1, because the editable ranges allow a pulse longer than the pulse period, which is then a steady signal.
export const dutyOf = (i) => Math.min(1, i.pulseUs * 1e-6 * i.prfHz);

// Geometry and path shared by the main signal and the 5G out-of-band block.
function geometry(i, site, fMHz) {
  const { diameterM, azDeg, elDeg, heightM } = site.dish;
  const dh = i.heightM - heightM, d = Math.max(i.distanceM, 1); // clamped so FSPL stays finite at 0 m
  const arrivalEl = (Math.atan2(dh, d) * 180) / Math.PI;
  const off = offAxisDeg(azDeg, elDeg, i.bearingDeg, arrivalEl);
  const dishGainDbi = gainDbi(off, diameterM, fMHz * 1e6);
  const pathDb = fsplDb(Math.hypot(d, dh) / 1000, fMHz) + (i.extraLossDb ?? 0) + (i.polLossDb ?? 3);
  return { offAxisDeg: off, dishGainDbi, pathDb };
}

export function interfererFeed(i, site, state) {
  const g = geometry(i, site, i.fMHz);
  const out = (avgDbm, peakDbm) => ({ avgDbm, peakDbm, ...g });
  const radar = i.type === 'radar';
  if (radar && state === 'clear') return out(-Infinity, -Infinity);
  const gain = g.dishGainDbi - g.pathDb;
  if (!radar) {
    const avg = i.feedDbm ?? i.peakEirpDbm + (i.towardSiteDb ?? 0) + gain;
    return out(avg, avg + (i.crestDb ?? 0));
  }
  // A typed radar level is the main-beam peak, so the side lobe still sits sidelobeDb below it.
  const peak = (i.feedDbm ?? i.peakEirpDbm + gain) + (state === 'sidePulse' ? i.sidelobeDb : 0);
  return out(peak + 10 * Math.log10(dutyOf(i)), peak);
}

export function oobeBlock(i, site) {
  if (i.type !== '5g') return null;
  const g = geometry(i, site, 4100);
  const oobeEirp = i.oobeDbmPerMHz + 10 * Math.log10(200);
  // A typed feed level fixes the main block, so keep the same OOBE-to-main ratio as the EIRP figures.
  const avgDbm = i.feedDbm !== undefined
    ? i.feedDbm + oobeEirp - i.peakEirpDbm
    : oobeEirp + (i.towardSiteDb ?? 0) + g.dishGainDbi - g.pathDb;
  return block({ id: `oobe:${i.id}`, kind: 'oobe', label: `${i.id} out-of-band emission`, fHz: 4100e6, bwHz: 200e6, avgDbm, noiseLike: true, origin: i.id });
}

// Share of rotations whose main beam sweeps the dish. A weather radar tilts up through a volume scan, so only its
// lowest tilts reach a nearby dish. Older addresses without the fields count every rotation.
export const hitShare = (i) => (i.scanRotations > 0 ? Math.min(1, (i.hitRotations ?? i.scanRotations) / i.scanRotations) : 1);
// Share of time the main beam is on the dish.
export const mainShareOf = (i) => (i.beamwidthDeg / 360) * hitShare(i);
export const radarOutage = (i) => ({ dwellMs: (i.beamwidthDeg / 360) * i.scanPeriodS * 1000, everyS: i.scanPeriodS / hitShare(i) });

// Time states. Interferer ids never hold ':' or '+' (url.js).
//   'clear'               no radar sends
//   'side:<a>'            radar a's side-lobe pulse alone
//   'main:<a>'            radar a's main-beam pulse alone
//   'both:<a>+<b>'        side-lobe pulses of a and b overlap
//   'mainSide:<a>+<b>'    a main-beam pulse of a overlaps a side-lobe pulse of b
//   'mainMain:<a>+<b>'    main-beam pulses of a and b overlap
// A radar whose main beam never sweeps the dish has no main-beam states.
// shortcut: three radars at once are not states, since each pair is already rare.
export const PAIR_KINDS = ['both', 'mainSide', 'mainMain'];
export function stateNames(site) {
  const radars = site.interferers.filter((i) => i.type === 'radar'), ids = radars.map((i) => i.id);
  const hits = new Set(radars.filter((i) => hitShare(i) > 0).map((i) => i.id));
  const pairs = ids.flatMap((a, k) => ids.slice(k + 1).flatMap((b) => [
    `both:${a}+${b}`,
    ...(hits.has(a) ? [`mainSide:${a}+${b}`] : []),
    ...(hits.has(b) ? [`mainSide:${b}+${a}`] : []),
    ...(hits.has(a) && hits.has(b) ? [`mainMain:${a}+${b}`] : []),
  ]));
  return ['clear', ...ids.map((id) => `side:${id}`), ...ids.filter((id) => hits.has(id)).map((id) => `main:${id}`), ...pairs];
}
export const stateKind = (state) => state.split(':')[0];
export const stateRadars = (state) => (state === 'clear' ? [] : state.split(':')[1].split('+'));
const MODES = { side: ['sidePulse'], main: ['mainPulse'], both: ['sidePulse', 'sidePulse'], mainSide: ['mainPulse', 'sidePulse'], mainMain: ['mainPulse', 'mainPulse'] };
// What one radar sends in a site state, as the state interfererFeed takes.
export function radarMode(state, id) {
  const k = stateRadars(state).indexOf(id);
  return k < 0 ? 'clear' : MODES[stateKind(state)][k];
}

// How often two unsynchronized radars pulse at once in the given modes. Pulses overlap a share duty·duty of the
// time, starting PRFa × PRFb × (τa + τb) times a second, each lasting τa·τb / (τa + τb) on average. Each radar's
// beam then has to be in its mode: on the dish (main share) or off it (1 − main share).
// assumption: the pulse timings and the rotations drift past each other. Two locked radars with the same PRF overlap always or never.
export function overlapOf(a, b, modes = ['sidePulse', 'sidePulse']) {
  const beam = (i, m) => (m === 'mainPulse' ? mainShareOf(i) : 1 - mainShareOf(i)), f = beam(a, modes[0]) * beam(b, modes[1]);
  const da = dutyOf(a), db = dutyOf(b), share = da * db * f;
  if (da >= 1 && db >= 1) return { share, perS: 0, us: Infinity };
  if (da >= 1 || db >= 1) { const p = da >= 1 ? b : a; return { share, perS: p.prfHz * f, us: p.pulseUs }; } // a steady radar covers every pulse of the other
  const perS = (da * b.prfHz + db * a.prfHz) * f;
  return { share, perS, us: (share / perS) * 1e6 };
}
export const pairOverlap = (site, state) => {
  const [a, b] = stateRadars(state).map((id) => site.interferers.find((i) => i.id === id));
  return overlapOf(a, b, MODES[stateKind(state)]);
};
const every = (s) => (s < 120 ? `${+s.toPrecision(2)} s` : s < 7200 ? `${Math.round(s / 60)} minutes` : `${+(s / 3600).toPrecision(2)} hours`);
// "for about 1.5 µs, 83 times a second", "for about 1.5 µs, about once every 23 minutes", or "all the time".
export const overlapText = ({ perS, us, share }) => (perS > 0
  ? `for about ${+us.toPrecision(2)} µs, ${perS >= 1 ? `${Math.round(perS)} times a second` : `about once every ${every(1 / perS)}`}`
  : share > 0 ? 'all the time' : 'never');
