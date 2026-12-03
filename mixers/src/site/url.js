import { CUSTOM_TYPES, DEFAULT_SITE, PRESETS } from './sources.js';
import { PRE_FILTERS, PRE_FILTER_EDIT } from './blocks.js';
import { MODCODS } from '../../../lib/modcods.js';

export const MAX_CARRIERS = 12;
export const MAX_INTERFERERS = 12;

// [min, max] for every numeric site field, keyed by path. The Task 7 inputs use this same table.
// assumption: bounds are generous physical limits for the lab, not taken from a source.
export const RANGES = {
  'dish.diameterM': [0.6, 30], 'dish.azDeg': [0, 360], 'dish.elDeg': [0, 90], 'dish.heightM': [0, 200], 'dish.antTempK': [5, 300],
  'lna.gainDb': [0, 80], 'lna.tempK': [10, 300], 'lna.p1dbDbm': [-30, 40], 'lna.oip3Dbm': [-20, 60], 'lna.oip2Dbm': [0, 100], 'lna.oobSlopeDbPerGHz': [0, 100],
  cableLossDb: [0, 30],
  'dc.convGainDb': [-20, 40], 'dc.nfDb': [0, 30], 'dc.p1dbDbm': [-30, 40], 'dc.iip3Dbm': [-30, 50],
  'carrier.fMHz': [100, 6000], 'carrier.rsMsps': [0.1, 500], 'carrier.rolloff': [0, 1], 'carrier.eirpDbw': [-20, 100], 'carrier.feedDbm': [-150, 60],
  'interferer.fMHz': [100, 6000], 'interferer.bwMHz': [0.1, 1000], 'interferer.peakEirpDbm': [-30, 160], 'interferer.crestDb': [0, 30],
  'interferer.oobeDbmPerMHz': [-100, 30], 'interferer.towardSiteDb': [-60, 60], 'interferer.pulseUs': [0.01, 10000], 'interferer.prfHz': [1, 100000],
  'interferer.scanPeriodS': [0.1, 600], 'interferer.beamwidthDeg': [0.1, 360], 'interferer.sidelobeDb': [-80, 0], 'interferer.scanRotations': [1, 50], 'interferer.hitRotations': [0, 50], 'interferer.tiltDeg': [-10, 60],
  'interferer.pulse2Us': [0, 10000], 'interferer.pulse2OffsetMHz': [-200, 200], 'interferer.pulse2BwMHz': [0.1, 1000],
  'interferer.distanceM': [1, 1e6], 'interferer.bearingDeg': [0, 360], 'interferer.heightM': [0, 5000], 'interferer.extraLossDb': [0, 100], 'interferer.polLossDb': [0, 40],
  'interferer.feedDbm': [-150, 60],
  'preFilter.lossDb': [0, 10], 'preFilter.stopDb': [10, 80], 'preFilter.rejectionDb': [10, 80],
};
const CHOICES = { 'carrier.modcod': Object.keys(MODCODS), 'interferer.elPattern': ['fan', 'pencil'] };

// A custom interferer's template comes from its type, every other one's from its preset.
// A radar preset carries its own typical tower height, every other source starts at 30 m.
export const interfererDefault = (preset, n, type) => {
  const t = preset === 'custom' ? CUSTOM_TYPES[type] : PRESETS[preset];
  return { id: `${preset}-${n}`, preset, ...t, distanceM: 2000, bearingDeg: 90, heightM: t.heightM ?? 30, extraLossDb: 0, polLossDb: 3 };
};
const knownInterferer = (i) => i && typeof i.preset === 'string' && (i.preset === 'custom' ? typeof i.type === 'string' && Object.hasOwn(CUSTOM_TYPES, i.type) : Object.hasOwn(PRESETS, i.preset));
const OPTIONAL = ['feedDbm'];

// Copy only keys the template has, coercing and clamping each to its type. Bad values keep the template's.
function clean(src, tmpl, prefix) {
  const out = { ...tmpl };
  if (!src || typeof src !== 'object') return out;
  for (const k of [...Object.keys(tmpl), ...OPTIONAL]) {
    const v = src[k], t = k in tmpl ? typeof tmpl[k] : 'number', path = prefix ? `${prefix}.${k}` : k;
    if (v === undefined || k === 'type' || k === 'preset') continue;
    if (t === 'number') {
      const r = RANGES[path], n = typeof v === 'number' || (typeof v === 'string' && v.trim() !== '') ? Number(v) : NaN;
      if (r && Number.isFinite(n)) out[k] = Math.min(r[1], Math.max(r[0], n));
    } else if (t === 'boolean') {
      if (typeof v === 'boolean') out[k] = v;
    } else if (t === 'string' && typeof v === 'string') {
      if (CHOICES[path] ? CHOICES[path].includes(v) : k === 'id') out[k] = v.slice(0, 40);
    }
  }
  return out;
}

const diff = (obj, tmpl) => Object.fromEntries(Object.entries(obj).filter(([k, v]) => v !== undefined && v !== tmpl[k]));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const toB64Url = (s) => {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
};
const fromB64Url = (s) => {
  const bin = atob(s.replaceAll('-', '+').replaceAll('_', '/'));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

export function encodeSite(site) {
  const d = {};
  for (const k of ['dish', 'lna', 'dc']) {
    const x = diff(site[k], DEFAULT_SITE[k]);
    if (Object.keys(x).length) d[k] = x;
  }
  if (site.preFilter !== DEFAULT_SITE.preFilter) d.preFilter = site.preFilter;
  const edit = Object.fromEntries(Object.keys(PRE_FILTER_EDIT).map((k) => [k, diff(site.preFilterEdit?.[k] ?? {}, PRE_FILTER_EDIT[k])]).filter(([, x]) => Object.keys(x).length));
  if (Object.keys(edit).length) d.preFilterEdit = edit;
  if (site.cableLossDb !== DEFAULT_SITE.cableLossDb) d.cableLossDb = site.cableLossDb;
  if (!same(site.carriers, DEFAULT_SITE.carriers)) d.carriers = site.carriers;
  if (site.interferers.length) d.interferers = site.interferers.map((i, n) => ({ preset: i.preset, ...(i.preset === 'custom' && { type: i.type }), ...diff(i, interfererDefault(i.preset, n + 1, i.type)) }));
  return Object.keys(d).length ? toB64Url(JSON.stringify(d)) : '';
}

export function decodeSite(str) {
  try {
    const raw = str ? JSON.parse(fromB64Url(str)) : {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return structuredClone(DEFAULT_SITE);
    const site = structuredClone(DEFAULT_SITE);
    for (const k of ['dish', 'lna', 'dc']) site[k] = clean(raw[k], DEFAULT_SITE[k], k);
    if (typeof raw.preFilter === 'string' && Object.hasOwn(PRE_FILTERS, raw.preFilter)) site.preFilter = raw.preFilter;
    for (const k of Object.keys(PRE_FILTER_EDIT)) site.preFilterEdit[k] = clean(raw.preFilterEdit?.[k], PRE_FILTER_EDIT[k], 'preFilter');
    site.cableLossDb = clean({ cableLossDb: raw.cableLossDb }, { cableLossDb: DEFAULT_SITE.cableLossDb }, '').cableLossDb;
    if (Array.isArray(raw.carriers)) site.carriers = raw.carriers.slice(0, MAX_CARRIERS).map((c) => clean(c, DEFAULT_SITE.carriers[0], 'carrier'));
    if (Array.isArray(raw.interferers)) {
      site.interferers = raw.interferers.slice(0, MAX_INTERFERERS)
        .filter(knownInterferer)
        .map((i, n) => clean(i, interfererDefault(i.preset, n + 1, i.type), 'interferer'));
      // An id shaped like a carrier id (c1) would hide the interferer from that carrier's I, and an empty or repeated id
      // breaks the names. Such ids get a fresh one. Carrier ids are never read from the address.
      const good = (id, k) => /^[A-Za-z][\w-]*$/.test(id) && !/^c\d+$/.test(id) && site.interferers.findIndex((x) => x.id === id) === k;
      const keep = site.interferers.map((x, k) => good(x.id, k));
      const used = new Set(site.interferers.filter((_, k) => keep[k]).map((x) => x.id));
      site.interferers.forEach((x, k) => {
        if (keep[k]) return;
        let n = k + 1;
        while (used.has(`${x.preset}-${n}`)) n++;
        x.id = `${x.preset}-${n}`;
        used.add(x.id);
      });
    }
    return site;
  } catch {
    return structuredClone(DEFAULT_SITE);
  }
}
