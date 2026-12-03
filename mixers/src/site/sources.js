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
// assumption (radar bwMHz): not re-checked against the cited sources.
// Radar elPattern is 'fan' (an airport radar's shaped beam, see fanElevationDb) or 'pencil' (a dish's round beam), and
// tiltDeg is the elevation the pattern's 0 deg points at.
// 5G peakEirpDbm is the average EIRP over the block, and peak = average + crestDb (assumption: 8 dB OFDM crest factor).
// 5G oobeDbmPerMHz is the 47 CFR 27.53(l)(1) cap of -13 dBm/MHz on emissions outside the licensee's band, which the
// rule states as conducted power. assumption: used as EIRP, since the rule gives no EIRP limit into 4000-4200 MHz
// (its only EIRP limit, -28.4 dBm/MHz, is for 4200-4400 MHz).
export const PRESETS = {
  // 47 CFR 27.50(j)(2): 1640 W/MHz EIRP for a base station in 3700-3980 MHz outside low-density counties, over 100 MHz.
  macro5g: { type: '5g', fMHz: 3750, bwMHz: 100, peakEirpDbm: dbmW(1640) + 20, crestDb: 8, oobeDbmPerMHz: -13, towardSiteDb: 0 },
  // assumption: 3GPP TS 38.104 Local Area BS class, 24 dBm per connector (from memory, not re-fetched), plus 6 dBi antenna.
  small5g: { type: '5g', fMHz: 3750, bwMHz: 100, peakEirpDbm: 30, crestDb: 8, oobeDbmPerMHz: -13, towardSiteDb: 0 },
  // Sources: NTIA spectrum compendium "2700-2900 MHz" band report (1 March 2014), NOAA/NWS Radar Functional Requirements
  // (September 2015), and NTIA TM-13-489, which quotes NTIA Manual 5.5.
  // Every radar EIRP takes off the NTIA band report's typical 2 dB transmitter insertion loss.
  // Side lobes: NTIA Manual 5.5 Criterion D (all fixed radars in 2.7-2.9 GHz) requires a rotating antenna's median gain in
  // the horizontal plane to be -10 dBi or less, so sidelobeDb = -10 dBi - main-beam gain. That is a ceiling, so real
  // side lobes may sit lower.
  // Heights: the NTIA band report gives about 45 ft (14 m) for a typical ASR antenna and 90 ft (27 m) for NEXRAD.
  //
  // ASR-9: 1.4 MW, 33 dBi and 4 MHz emission bandwidth from the NTIA band report. 1 us, about 1 kHz PRF, 12.5 rpm (4.8 s),
  // 1.4 deg: MIT Lincoln Laboratory ATC reports. The NTIA band report gives 0.13% duty against the 0.10% used here.
  // assumption: the ASR-11 elevation curve and 0 deg tilt, since no ASR-9 antenna sheet was found.
  asr9: { type: 'radar', fMHz: 2800, bwMHz: 4, peakEirpDbm: dbmW(1.4e6) - 2 + 33, pulseUs: 1, prfHz: 1000, scanPeriodS: 4.8, beamwidthDeg: 1.4, sidelobeDb: -43, towardSiteDb: 0,
    scanRotations: 1, hitRotations: 1, elPattern: 'fan', tiltDeg: 0, heightM: 14, pulse2Us: 0, pulse2OffsetMHz: 30, pulse2BwMHz: 1 },
  // ASR-11: 25 kW, a 1 us and an 80 us pulse at 1000 Hz gives 8.1% duty, near 2.1 kW average (8.4%): FAA ASR-11 page,
  // Kratos datasheet. 12.5 rpm. Kratos ASR-11 antenna sheet: low beam 33.5 dBi minimum (the radar transmits on the low
  // beam), 1.35 deg azimuth beamwidth, and the low-beam elevation pattern in fanElevationDb. NTIA band report: "A short
  // pulse is transmitted on one frequency followed by a long pulse transmitted on a second frequency", at least 30 MHz
  // apart, with emission bandwidths of 5.1 MHz (short) and 2.8 MHz (long).
  // assumption: the long pulse sits exactly 30 MHz above the short one, the minimum separation.
  // assumption: 0 deg tilt, so the chart's elevation axis is taken as elevation above the horizon.
  asr11: { type: 'radar', fMHz: 2800, bwMHz: 5.1, peakEirpDbm: dbmW(25e3) - 2 + 33.5, pulseUs: 1, prfHz: 1000, scanPeriodS: 4.8, beamwidthDeg: 1.35, sidelobeDb: -43.5, towardSiteDb: 0,
    scanRotations: 1, hitRotations: 1, elPattern: 'fan', tiltDeg: 0, heightM: 14, pulse2Us: 80, pulse2OffsetMHz: 30, pulse2BwMHz: 2.8 },
  // WSR-88D: NOAA ROC NEXRAD Technical Information (dual-polarization era): 650-750 kW at the transmitter port (700 used),
  // 1.5-2.5 dB loss from transmitter to antenna (2 used), 1.52-1.62 us short pulse (1.57 used), 45.5 dB gain at 2850 MHz
  // including the radome, 0.925 deg beamwidth. NTIA band report: 5 MHz occupied bandwidth. NOAA requirements 5.4.12:
  // two-way side lobes -70 dB first, -96 dB at 6 deg, -110 dB at 20 deg, so one-way -35, -48 and -55 dB (pencilDb).
  // Criterion D gives -10 dBi - 45.5 dBi = -55.5 dB, the ceiling used, 0.5 dB under the NOAA -55 dB. ROC VCP info sheet: VCP 212 scans 14 elevations with the lowest
  // three (0.5, 0.9, 1.3 deg) scanned twice, 17 rotations, and the two 0.5 deg rotations are the lowest.
  // 16 s per rotation: NOAA requirements section 5.6 gives a 3 to 5 minute volume, and 17 x 16 s = 4.5 minutes.
  // assumption: PRF 1000 Hz, inside the 318-1310 Hz range of NOAA requirements 5.4.5.
  // assumption: the higher tilts miss the dish entirely, which the pencil pattern supports, since 0.9 deg is already far off.
  wsr88d: { type: 'radar', fMHz: 2850, bwMHz: 5, peakEirpDbm: dbmW(700e3) - 2 + 45.5, pulseUs: 1.57, prfHz: 1000, scanPeriodS: 16, beamwidthDeg: 0.925, sidelobeDb: -55.5, towardSiteDb: 0,
    scanRotations: 17, hitRotations: 2, elPattern: 'pencil', tiltDeg: 0.5, heightM: 27, pulse2Us: 0, pulse2OffsetMHz: 30, pulse2BwMHz: 5 },
};
// A custom source of each type. assumption: 5G and radar start from the macro cell and ASR-9 presets, and CW from a
// modest 60 dBm EIRP tone at 3700 MHz. CW has no bwMHz, so the cascade gives it a 1 kHz, non-noise-like block.
export const CUSTOM_TYPES = {
  '5g': { ...PRESETS.macro5g },
  radar: { ...PRESETS.asr9 },
  cw: { type: 'cw', fMHz: 3700, peakEirpDbm: 60, towardSiteDb: 0 },
};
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

// Kratos ASR-11 antenna sheet, "Typical Low/High Beam Elevation Pattern at 2.8 GHz", low beam (the transmit beam):
// [elevation deg, dB relative to the peak]. assumption: read by eye from the chart image, about ±2 dB, and held flat
// outside the chart's -10 to 50 deg.
const FAN_EL = [[-10, -32], [-5, -30], [-3.5, -22], [-2, -12], [-1, -5], [0, 0], [1, -1], [2, -2.5], [4, -5], [6, -7], [10, -9],
  [15, -11], [20, -11.5], [25, -10.5], [30, -13], [35, -17], [40, -20], [45, -24], [50, -30]];
export function fanElevationDb(deg) {
  if (deg <= FAN_EL[0][0]) return FAN_EL[0][1];
  const k = FAN_EL.findIndex(([x]) => x >= deg);
  if (k < 0) return FAN_EL.at(-1)[1];
  const [x0, y0] = FAN_EL[k - 1] ?? FAN_EL[k], [x1, y1] = FAN_EL[k];
  return x1 === x0 ? y1 : y0 + ((deg - x0) / (x1 - x0)) * (y1 - y0);
}

// A pencil beam's one-way gain relative to its peak at `deg` off the beam axis: −12·(θ/beamwidth)² in the main lobe,
// then the NOAA WSR-88D side-lobe envelope (one-way −35 dB to 2 deg, −48 dB at 6 deg, −55 dB at 20 deg, linear between),
// with angles scaled by beamwidth / 0.925 deg for other beams, and never below farDb.
export function pencilDb(deg, beamwidthDeg, farDb) {
  const x = (Math.abs(deg) * 0.925) / beamwidthDeg, lerp = (x0, y0, x1, y1) => y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
  const env = x <= 2 ? -35 : x <= 6 ? lerp(2, -35, 6, -48) : x <= 20 ? lerp(6, -48, 20, -55) : -55;
  return Math.max(-12 * (deg / beamwidthDeg) ** 2, env, farDb);
}

// Radar gain toward the dish relative to the radar's peak, for the main beam pointing at the dish in azimuth and for a
// side lobe. elDeg is the dish's elevation seen from the radar, minus the tilt.
// A fan beam's vertical shape applies in every azimuth, so the side lobe gets it too. A pencil beam is round, so its
// main beam follows pencilDb in elevation, and its side lobe stays at the side-lobe level.
export function radarPattern(i, site) {
  const elDeg = (Math.atan2(site.dish.heightM - i.heightM, Math.max(i.distanceM, 1)) * 180) / Math.PI - (i.tiltDeg ?? 0);
  if (i.elPattern === 'pencil') return { elDeg, mainDb: pencilDb(elDeg, i.beamwidthDeg, i.sidelobeDb), sideDb: i.sidelobeDb };
  const f = fanElevationDb(elDeg);
  return { elDeg, mainDb: f, sideDb: i.sidelobeDb + f };
}

export function interfererFeed(i, site, state) {
  const g = geometry(i, site, i.fMHz);
  const out = (avgDbm, peakDbm, extra) => ({ avgDbm, peakDbm, ...g, ...extra });
  const radar = i.type === 'radar';
  if (radar && state === 'clear') return out(-Infinity, -Infinity);
  const gain = g.dishGainDbi - g.pathDb;
  if (!radar) {
    const avg = i.feedDbm ?? i.peakEirpDbm + (i.towardSiteDb ?? 0) + gain;
    return out(avg, avg + (i.crestDb ?? 0));
  }
  // A typed radar level is the main-beam peak at the dish, so the side lobe keeps the pattern's side-to-main ratio.
  const p = radarPattern(i, site), rel = state === 'sidePulse' ? p.sideDb : p.mainDb;
  const peak = i.feedDbm !== undefined ? i.feedDbm + rel - p.mainDb : i.peakEirpDbm + gain + rel;
  return out(peak + 10 * Math.log10(dutyOf(i)), peak, { pattern: p });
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
// A radar with a second pulse (pulse2Us > 0) sends that pulse right after the first, on its own frequency, so the two
// never overlap in time. Each pulse is a channel: a radar-like object with its own id, frequency, pulse and bandwidth,
// sharing the radar's power, beam and rotation. A one-pulse radar is its own one channel. Ids never hold '.' (url.js).
export function channelsOf(i) {
  if (i.type !== 'radar') return [];
  if (!(i.pulse2Us > 0)) return [i];
  const base = { ...i, parentId: i.id, pulse2Us: 0 };
  return [{ ...base, id: `${i.id}.p1` },
    { ...base, id: `${i.id}.p2`, fMHz: i.fMHz + i.pulse2OffsetMHz, pulseUs: i.pulse2Us, bwMHz: i.pulse2BwMHz }];
}
export const radarChannels = (site) => site.interferers.flatMap(channelsOf);
export const channelById = (site, id) => radarChannels(site).find((c) => c.id === id);
const parentOf = (c) => c.parentId ?? c.id;

export const PAIR_KINDS = ['both', 'mainSide', 'mainMain'];
export function stateNames(site) {
  const radars = radarChannels(site), ids = radars.map((i) => i.id), parent = new Map(radars.map((c) => [c.id, parentOf(c)]));
  const hits = new Set(radars.filter((i) => hitShare(i) > 0).map((i) => i.id));
  const pairs = ids.flatMap((a, k) => ids.slice(k + 1).filter((b) => parent.get(a) !== parent.get(b)).flatMap((b) => [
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
  const [a, b] = stateRadars(state).map((id) => channelById(site, id));
  return overlapOf(a, b, MODES[stateKind(state)]);
};

// Share of time a site spends in a state. A radar's own pulses take turns, so its duty is the sum of its channels'.
// Different radars are independent, so the time with no radar sending is the product over radars.
export function stateShare(site, state) {
  const [a] = stateRadars(state).map((id) => channelById(site, id));
  return {
    clear: () => site.interferers.reduce((t, i) => t * Math.max(0, 1 - channelsOf(i).reduce((d, c) => d + dutyOf(c), 0)), 1),
    side: () => dutyOf(a) * (1 - mainShareOf(a)),
    main: () => dutyOf(a) * mainShareOf(a),
  }[stateKind(state)]?.() ?? pairOverlap(site, state).share;
}
const every = (s) => (s < 120 ? `${+s.toPrecision(2)} s` : s < 7200 ? `${Math.round(s / 60)} minutes` : `${+(s / 3600).toPrecision(2)} hours`);
// "for about 1.5 µs, 83 times a second", "for about 1.5 µs, about once every 23 minutes", or "all the time".
export const overlapText = ({ perS, us, share }) => (perS > 0
  ? `for about ${+us.toPrecision(2)} µs, ${perS >= 1 ? `${Math.round(perS)} times a second` : `about once every ${every(1 / perS)}`}`
  : share > 0 ? 'all the time' : 'never');
