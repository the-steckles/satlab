import { beamwidthDeg, firstSideLobe, gainDbi, isModelReliable, offAxisDeg, peakGainDbi } from './antenna.js';
import { BANDS, bandOf, bandsFor, resolveBeacons } from './frequencies.js';
import { PLOT_MARGIN, createWaterfall, drawExplainer, drawHistory, drawMotion, drawPattern, drawSpectrum } from './display.js';
import { describeController, describeRecord, fitsSettled, historyPhase, recordView } from './explain.js';
import { findChip, nextGroup, prevGroup } from './timeline.js';
import { TRANSPONDER_EIRP_DBW, atmosphericLossDb, beaconEirpDbw, computeTrace, dopplerHz, fsplDb, noiseDbm, peakNear, receivedDbm, systemTempK } from './link.js';
import { dailyMotion, isGeostationary, isInclinedGeo, look, makeSatrec, nextPass, orbitName } from './orbit.js';
import { controlTicks, createAutoPeak, createStepTrack, dwellTicks } from './track.js';
import { mountSuite, writeLesson } from '../../lib/suite.js';
import { lessonFromSearch, mountLearn, tabFromSearch } from '../../lib/learn.js';
import { writeParts } from '../../lib/card.js';
import { POPUPS } from './popups.js';
import { ROW_NAMES } from './rownames.js';
import { attachPlotPointer, autoRbwHz, boxView, freqAt } from '../../lib/analyzer.js';
import { GUIDE, GUIDE_DONE, guideAfterReset, guidePicks, guideProgress, lobeCheck, trackingAdvice } from './guide.js';
import { LEARN_BIAS, LEARN_MISPOINT, LEARN_NEW_MISPOINT, LEARN_SATS, LEARN_START, LEARN_STATION, offsetPoint, readPoint } from './scenario.js';
import { STEPS, fullSetup, readingsView, record, shownRows } from './lessons.js';

const suite = mountSuite('peaker', { names: ROW_NAMES, nameFlags: '' }); // names as the screen writes them
const $ = (id) => document.getElementById(id);
const BINS = 801;
const SWEEP_S = 1 / 30;
const SLEW_DEG_S = 3;
const TRACK_BW_HZ = 3000;
const XPOL_DB = 30;
const MAX_MISPOINT_DEG = 20; // keeps wide VHF/UHF beams from starting absurdly far off
const TLE_TTL_MS = 2 * 3600e3; // CelesTrak updates about every two hours
const SPANS = [10e3, 50e3, 100e3, 500e3, 1e6, 5e6, 10e6, 50e6, 100e6, 500e6, 1000e6];
const RBWS = [10, 30, 100, 300, 1e3, 3e3, 10e3, 30e3, 100e3, 300e3, 1e6, 3e6];
const CITIES = [
  ['Washington, DC', 38.9072, -77.0369, 20], ['Denver', 39.7392, -104.9903, 1609], ['Los Angeles', 34.0522, -118.2437, 90],
  ['London', 51.5074, -0.1278, 11], ['Madrid', 40.4168, -3.7038, 667], ['Dubai', 25.2048, 55.2708, 5], ['Nairobi', -1.2921, 36.8219, 1795],
  ['Singapore', 1.3521, 103.8198, 15], ['Tokyo', 35.6762, 139.6503, 40], ['Sydney', -33.8688, 151.2093, 58], ['São Paulo', -23.5505, -46.6333, 760],
];

const TABS = ['learn', 'pointing'];
const ZERO_BIAS = { azSky: 0, el: 0 };
const S = {
  sats: [], data: { plans: {}, transmitters: {}, transponders: {} }, omm: null, bias: ZERO_BIAS, satrec: null, isGeo: false,
  station: { lat: CITIES[0][1], lon: CITIES[0][2], altM: CITIES[0][3] }, band: 'Ku', beacons: [], beacon: null, diameterM: 2.4,
  az: 0, el: 0, target: { az: 0, el: 0 }, frame: { az: 0, el: 0 }, lastLook: null, timeOffsetMs: 0,
  centerHz: 11.7e9, spanHz: 1e6, rbwHz: 10e3, rbwAuto: true, avgN: 4, avgTrace: null, holdTrace: null, topDbm: -40, bottomDbm: -130,
  jogMode: 'hold', jogSpeed: 0.2, held: new Map(), trackIntervalS: 20, trackDwellS: 1.5, scanPattern: 'spiral',
  history: [], historyWindowS: 30, hoverX: null, explainInfo: null, sweepCount: 0, stepsKey: null,
  timeRate: 1, fixedRef: null, fixedDb: null, guideDone: 0, guideShown: -1, guideSeen: new Set(), guideStill: null, ctlWallMs: 0,
  paused: false, pausedSimMs: 0, run: null, reviewIndex: 0, dirty: false,
  ctl: null, ctlKind: null, reveal: false, beamwidth: 1, trackEma: null, passDate: null, satToken: 0,
};
let waterfall;
let tab = 'learn';
let defaults, pointing; // page-default and Pointing state, from saveState()
let pointingStarted = false, catalog, catalogData = null, catalogError = '';
const seen = new Set(); // what the learner did in this Learn step
let shown = new Set(); // the rows this Learn step shows
let opened = { simMs: 0, look: null, moveDeg: 0, start: {} }; // the Learn step's start

const wrap360 = (a) => ((a % 360) + 360) % 360;
const wrap180 = (a) => ((a + 540) % 360) - 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const simDate = () => new Date(S.paused ? S.pausedSimMs : Date.now() + S.timeOffsetMs);
const safeUrl = (u) => { try { return ['http:', 'https:'].includes(new URL(u).protocol) ? u : null; } catch { return null; } };
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

function option(parent, value, text, selected = false) {
  const o = document.createElement('option');
  o.value = value; o.textContent = text; o.selected = selected;
  parent.append(o);
  return o;
}
// toPrecision keeps a boxed span such as 3.7512 MHz readable.
const hzLabel = (h) => (h >= 1e6 ? `${+(h / 1e6).toPrecision(5)} MHz` : h >= 1e3 ? `${+(h / 1e3).toPrecision(5)} kHz` : `${+h.toPrecision(5)} Hz`);

async function loadJson(name) {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${name}`);
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return res.json();
}

function validOmm(o, norad) {
  return o?.NORAD_CAT_ID === norad && ['MEAN_MOTION', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE', 'ARG_OF_PERICENTER', 'MEAN_ANOMALY'].every((k) => Number.isFinite(o[k])) && !Number.isNaN(Date.parse(o.EPOCH));
}

// One satellite at a time, cached, so normal use stays well inside CelesTrak's limits.
async function freshElements(norad) {
  const key = `gp:${norad}`;
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < TLE_TTL_MS && validOmm(hit.omm, norad)) return hit.omm;
  try {
    const res = await fetch(`https://celestrak.org/NORAD/elements/gp.php?CATNR=${norad}&FORMAT=json`);
    if (!res.ok) return null;
    const [omm] = await res.json();
    if (!validOmm(omm, norad)) return null;
    store.set(key, { at: Date.now(), omm });
    return omm;
  } catch { return null; }
}

function applyOmm(omm) {
  S.omm = omm;
  S.satrec = makeSatrec(omm);
  S.isGeo = isGeostationary(omm);
  $('rNorad').textContent = omm.NORAD_CAT_ID;
  $('rOrbit').textContent = orbitName(omm);
  // A low orbit crosses the beam in seconds, so only near-geostationary satellites can be sped up.
  $('timeRate').disabled = !S.isGeo;
  if (!S.isGeo) { S.timeRate = 1; $('timeRate').value = '1'; }
  $('rEpoch').textContent = omm.EPOCH.slice(0, 16).replace('T', ' ') + 'Z';
}

async function selectSatellite(omm) {
  const token = ++S.satToken;
  stopControl();
  S.timeOffsetMs = 0;
  applyOmm(omm);
  $('satSearch').value = omm.OBJECT_NAME;
  $('program').checked = !S.isGeo || isInclinedGeo(omm); // An inclined satellite traces a daily figure-8 across the beam.
  populateBands();
  mispoint();
  const fresh = await freshElements(omm.NORAD_CAT_ID);
  if (!fresh || token !== S.satToken) return;
  if (tab === 'pointing') { applyOmm(fresh); S.lastLook = null; checkVisibility(); }
  else pointing.s.omm = fresh; // the learner left Pointing meanwhile, so the fresh elements wait for the return
}

function populateBands() {
  const { known, other } = bandsFor(S.omm.NORAD_CAT_ID, S.data);
  const planBands = (S.data.transponders[S.omm.NORAD_CAT_ID] ?? []).map((t) => bandOf(t.centerMHz));
  const sel = $('band');
  const keep = known.includes(S.band) ? S.band : known[0] ?? (BANDS[S.band] ? S.band : 'Ku');
  sel.replaceChildren();
  const group = (label, list) => {
    if (!list.length) return;
    const g = document.createElement('optgroup');
    g.label = label;
    list.forEach((b) => option(g, b, b, b === keep));
    sel.append(g);
  };
  group('Published data', known);
  group('Estimated beacon', other.filter((b) => !planBands.includes(b) || !known.includes(b)));
  S.band = keep;
  populateBeacons();
}

function populateBeacons() {
  S.beacons = resolveBeacons(S.omm.NORAD_CAT_ID, S.band, S.data);
  const sel = $('beacon');
  sel.replaceChildren();
  S.beacons.forEach((b, i) => option(sel, i, beaconText(b)));
  selectBeacon(0);
}

const beaconText = (b) => `${b.freqMHz.toFixed(3)} MHz${b.pol ? ` ${b.pol}` : ''}${b.beam ? ` (${b.beam})` : ''}`;

function selectBeacon(i) {
  S.beacon = S.beacons[i];
  const box = $('beaconSource');
  box.replaceChildren(`Source: ${S.beacon.source}`);
  const url = safeUrl(S.beacon.url);
  if (url) {
    const a = document.createElement('a');
    a.href = url; a.target = '_blank'; a.rel = 'noreferrer'; a.textContent = 'view source';
    box.append(' · ', a);
  }
  if (S.beacon.source === 'Estimated') box.append('. No published beacon found for this band, so this frequency is made up.');
  S.centerHz = S.beacon.freqMHz * 1e6;
  // A LEO's Doppler reaches about 25 ppm each way, so the span must hold the beacon at any point in a pass.
  setSpan(S.isGeo ? 1e6 : SPANS.find((s) => s >= Math.max(100e3, S.beacon.freqMHz * 1e6 * 6e-5)));
  updateSignalSetup();
}

// A span from a drag box is any value, as on a real analyzer, so it gets its own Span entry.
function setSpan(hz) {
  hz = SPANS.find((s) => Math.abs(s - hz) / s < 1e-6) ?? hz; // Box math can land a hair off a standard span.
  S.spanHz = hz;
  const sel = $('span');
  let custom = sel.querySelector('option[data-custom]');
  if (SPANS.includes(hz)) custom?.remove();
  else {
    custom ??= option(sel, hz, '');
    custom.dataset.custom = '';
    custom.value = hz;
    custom.textContent = `${hzLabel(hz)} (custom)`;
  }
  sel.value = hz;
  syncAnalyzer();
}

// Manual RBW stays put when the span changes, as on a real analyzer. Auto follows Span / 100.
function syncAnalyzer() {
  const auto = autoRbwHz(S.spanHz, RBWS);
  if (S.rbwAuto) S.rbwHz = auto;
  $('rbw').options[0].textContent = `Auto (${hzLabel(auto)})`;
  $('rbw').value = S.rbwAuto ? 'auto' : S.rbwHz;
  $('center').value = (S.centerHz / 1e6).toFixed(3);
  resetTraces();
}

function resetTraces() {
  S.avgTrace = null; S.holdTrace = null;
  waterfall?.clear(); // Old rows would sit under the wrong frequency labels.
  const sweepS = (2.5 * S.spanHz) / S.rbwHz ** 2; // Typical swept-analyzer time for a Gaussian RBW.
  $('rbwWarn').hidden = sweepS < 1;
  if (sweepS >= 1) $('rbwWarn').textContent = `A real swept analyzer would need about ${sweepS < 3600 ? `${Math.round(sweepS)} s` : `${(sweepS / 3600).toFixed(1)} hours`} per sweep at this span and RBW. This display updates faster than that.`;
}

function freqHz() { return S.beacon.freqMHz * 1e6; }

// restart (New mispoint) keeps the experiment and only restarts its evidence. See guideAfterReset.
function resetGuide(restart = false) {
  S.guideDone = guideAfterReset(S.guideDone, restart);
  S.guideSeen.clear(); S.guideStill = null;
}

function updateSignalSetup() {
  // Readings and peaks from another band, beacon or dish say nothing about this one.
  S.trackEma = null; S.frameData = null; S.fixedRef = null; S.fixedDb = null; resetGuide(true); // like New mispoint: the experiment stays, its evidence restarts
  showAntenna();
  stopControl();
  checkVisibility();
  rescale();
}

function showAntenna() {
  S.beamwidth = beamwidthDeg(S.diameterM, freqHz());
  $('rGain').textContent = `${peakGainDbi(S.diameterM, freqHz()).toFixed(1)} dBi`;
  $('rBw').textContent = `${S.beamwidth.toFixed(3)}°`;
  const warn = $('modelWarn');
  warn.hidden = isModelReliable(S.diameterM, freqHz());
  warn.textContent = 'This dish is under 10 wavelengths across at this frequency, so the side-lobe model is unreliable.';
}

function rescale() {
  const l = look(S.satrec, S.station, simDate());
  if (!l) return;
  const noise = noiseDbm(systemTempK(S.beacon.freqMHz), S.rbwHz);
  const peak = expectedDbm(l);
  S.bottomDbm = Math.floor((noise - 10) / 10) * 10;
  S.topDbm = Math.max(S.bottomDbm + 50, Math.ceil((Math.max(peak, noise) + 10) / 10) * 10);
}

const expectedDbm = (l) => receivedDbm({ eirpDbw: beaconEirpDbw(S.isGeo), rangeKm: l.rangeKm, freqMHz: S.beacon.freqMHz, elDeg: Math.max(l.el, 1), gainDbi: peakGainDbi(S.diameterM, freqHz()) });

// Pointing's advice for a satellite the station cannot see. Learn's satellites are always up.
const BELOW_HORIZON = 'Set Preset, in the Ground station box, back to Washington, DC, or type a satellite your station can see in Name or NORAD ID, in the Satellite box. A new satellite or station starts the experiments again, unless you are on the last one, which may ask for a new satellite.';

function checkVisibility() {
  const l = look(S.satrec, S.station, simDate());
  const banner = $('banner'), jump = $('jumpPass');
  S.passDate = null;
  if (!l) { banner.style.display = 'block'; $('bannerText').textContent = 'These orbital elements could not be propagated.'; jump.hidden = true; return; }
  if (l.el > 0) { banner.style.display = 'none'; return; }
  banner.style.display = 'block';
  S.passDate = nextPass(S.satrec, S.station, simDate());
  jump.hidden = !S.passDate;
  $('bannerText').textContent = S.passDate
    ? `Below the horizon (${l.el.toFixed(1)}°). Next pass ${S.passDate.toISOString().slice(0, 16).replace('T', ' ')}Z.`
    : `Below the horizon (${l.el.toFixed(1)}°) with no pass in the next 72 hours from this location.`;
  if (tab === 'pointing') $('bannerText').textContent += ` ${BELOW_HORIZON}`;
}

function setPaused(paused) {
  if (paused === S.paused) return;
  if (paused) {
    S.pausedSimMs = simDate().getTime();
    S.paused = true;
    if (S.held.size) { S.held.clear(); S.target = { az: S.az, el: S.el }; }
    S.reviewIndex = Math.max(0, (S.run?.records.length ?? 1) - 1);
  } else {
    // Simulated time picks up where it stopped instead of jumping ahead.
    S.timeOffsetMs = S.pausedSimMs - Date.now();
    S.paused = false;
  }
  S.dirty = true;
}

function review(index) {
  const n = S.run?.records.length ?? 0;
  if (!n || index < 0) return;
  setPaused(true);
  S.reviewIndex = clamp(index, 0, n - 1);
  S.dirty = true;
}

// aim(look) picks the new pointing. Without it, Pointing places the dish at random and Learn at its fixed New mispoint. restart: see resetGuide.
function mispoint(aim, restart = false) {
  S.held.clear();
  setPaused(false);
  S.run = null;
  S.dirty = true;
  stopControl();
  S.explainInfo = null;
  S.history = [];
  const l = look(S.satrec, S.station, simDate());
  S.lastLook = null;
  S.frame = { az: 0, el: 0 };
  checkVisibility();
  S.beamwidth = beamwidthDeg(S.diameterM, freqHz());
  if (!l) return;
  const angle = Math.random() * 2 * Math.PI;
  const r = Math.min(MAX_MISPOINT_DEG, S.beamwidth * (1.5 + Math.random() * 2.5));
  S.target = aim?.(l) ?? (tab === 'learn' ? offsetPoint(l, LEARN_NEW_MISPOINT)
    : { az: wrap360(l.az + (r * Math.cos(angle)) / Math.max(0.1, Math.cos((l.el * Math.PI) / 180))), el: clamp(l.el + r * Math.sin(angle), 0, 90) });
  S.az = S.target.az; S.el = S.target.el;
  S.fixedRef = null; S.fixedDb = null; resetGuide(restart);
  S.trackEma = null; S.frameData = null; // The last peak's reading must not credit the new start.
  S.reveal = false;
  $('reveal').textContent = 'Reveal offset';
  $('rOff').textContent = 'hidden';
  resetTraces();
  rescale();
}

// Skips identical writes so the live region is not re-announced every sweep.
function setStatus(text, cls = '') {
  const el = $('status');
  if (el.textContent !== text) el.textContent = text;
  if (el.className !== cls) el.className = cls;
}

// No slew pending: the dish is on its target and no jog is held.
const dishArrived = () => !S.held.size && Math.abs(wrap180(S.target.az - S.az)) <= 0.005 && Math.abs(S.target.el - S.el) <= 0.005;

function stopControl(message) {
  S.ctl = null; S.ctlKind = null;
  S.sideLobe = null; // any new action retires the side-lobe note before the dish arrives
  $('nextCycle').textContent = '';
  // A finished result stays up to study; an interrupted run goes back to the manual explanation.
  if (!['done', 'notfound'].includes(S.explainInfo?.phase)) S.explainInfo = null;
  $('autoPeak').classList.remove('active');
  $('stepTrack').classList.remove('active');
  if (message !== undefined) setStatus(message);
  else setStatus('');
}

const dwellSweeps = () => dwellTicks(S.trackDwellS, controlTicks(S.timeRate, SWEEP_S).tickS);

function showCycleNote() {
  const cycle = dwellSweeps() * controlTicks(S.timeRate, SWEEP_S).tickS * 6; // three points on each of two axes, in whole control ticks
  $('cycleNote').textContent = cycle >= S.trackIntervalS
    ? `One cycle takes about ${cycle.toFixed(1)} s of simulated time, so cycles run back to back.`
    : `One cycle takes about ${cycle.toFixed(1)} s of simulated time, then it holds until the next.`;
}

function startControl(kind) {
  setPaused(false);
  if (S.ctlKind === kind) { stopControl('Stopped.'); return; }
  stopControl();
  S.heldWindow = false; // A hold from the last run must not mark the new run's first history sample.
  const noise = noiseDbm(systemTempK(S.beacon.freqMHz), TRACK_BW_HZ);
  S.frame = { az: 0, el: 0 };
  const base = { az: S.az, el: S.el, beamwidthDeg: S.beamwidth, noiseDbm: noise };
  S.ctl = kind === 'peak' ? createAutoPeak({ ...base, radiusDeg: Math.min(MAX_MISPOINT_DEG * 1.25, S.beamwidth * 5), dwell: 1, pattern: S.scanPattern }) : createStepTrack({ ...base, dwell: dwellSweeps(), intervalS: S.trackIntervalS });
  S.ctlKind = kind;
  S.ctlWallMs = performance.now(); // Learn's step 14 waits for screen time, not lab time
  // Only a real peak is a fair reference for what a fixed dish would have kept.
  if (kind === 'track' && S.frameData && 10 * Math.log10(S.trackEma) >= S.frameData.expected - 1) S.fixedRef = { az: S.az, el: S.el };
  S.run = S.ctl.run;
  $(kind === 'peak' ? 'autoPeak' : 'stepTrack').classList.add('active');
}

function jog(dAz, dEl) {
  if (S.paused) return;
  stopControl(S.ctl ? 'Manual control.' : undefined); // Moving also retires any earlier result or side-lobe note.
  see('jog'); see('step');
  const step = +$('step').value;
  S.target = { az: wrap360(S.target.az + (dAz * step) / Math.max(0.05, Math.cos((S.target.el * Math.PI) / 180))), el: clamp(S.target.el + dEl * step, 0, 90) };
}

function holdStart(id, dir) {
  if (S.paused) return;
  stopControl(S.ctl ? 'Manual control.' : undefined);
  see('jog');
  S.held.set(id, dir);
}

function holdEnd(id) {
  if (S.held.delete(id) && !S.held.size) S.target = { az: S.az, el: S.el }; // stop where it is, with no coast
}

function setJogMode(mode) {
  S.held.clear();
  S.target = { az: S.az, el: S.el };
  S.jogMode = mode;
  $('modeHold').classList.toggle('active', mode === 'hold');
  $('modeStep').classList.toggle('active', mode === 'step');
  $('modeHold').setAttribute('aria-pressed', mode === 'hold');
  $('modeStep').setAttribute('aria-pressed', mode === 'step');
  $('speedWrap').hidden = mode !== 'hold';
  $('stepWrap').hidden = mode !== 'step';
}

function applyHeldJog(slewDegS, dt) {
  let x = 0, y = 0;
  for (const [a, b] of S.held.values()) { x += a; y += b; }
  x = Math.sign(x); y = Math.sign(y);
  const speed = Math.min(S.jogSpeed, slewDegS);
  // Speed is true angle on the sky, so azimuth turns faster at high elevation, up to the slew limit.
  const azRate = Math.min(speed / Math.max(0.05, Math.cos((S.el * Math.PI) / 180)), slewDegS);
  S.target = { az: wrap360(S.target.az + x * azRate * dt), el: clamp(S.target.el + y * speed * dt, 0, 90) };
}

function blocksFor(l, gain) {
  const list = (S.data.transponders[S.omm.NORAD_CAT_ID] ?? []).filter((t) => bandOf(t.centerMHz) === S.band);
  if (!list.length) return [];
  const pols = new Set(list.map((t) => t.pol));
  const pol = (S.beacon.pol || '').split('/').find((p) => pols.has(p)) ?? list[0].pol;
  return list.filter((t) => t.pol === pol).map((t) => {
    // Occupancy is not published, so each transponder gets a stable modeled level.
    const trim = -((t.centerMHz * 7.13) % 7);
    const psd = TRANSPONDER_EIRP_DBW + 30 + trim - 10 * Math.log10(t.bwMHz * 1e6) - fsplDb(l.rangeKm, t.centerMHz) - atmosphericLossDb(t.centerMHz, l.el) + gain;
    return { lowHz: (t.centerMHz - t.bwMHz / 2) * 1e6, highHz: (t.centerMHz + t.bwMHz / 2) * 1e6, dbmPerHz: psd };
  });
}

// One step of pointing and control, in simulated seconds.
function controlTick(dtS, date) {
  const l = look(S.satrec, S.station, date);
  if (!l) return null;

  if ($('program').checked && S.lastLook) {
    const dAz = wrap180(l.az - S.lastLook.az), dEl = l.el - S.lastLook.el;
    S.frame.az += dAz; S.frame.el += dEl;
    if (!S.ctl) S.target = { az: wrap360(S.target.az + dAz), el: clamp(S.target.el + dEl, 0, 90) };
  }
  S.lastLook = l;

  // Small wide-beam antennas slew faster, which keeps their much larger search area practical.
  const slewDegS = clamp(S.beamwidth * 3, SLEW_DEG_S, 12);
  S.ctl?.advance?.(dtS);
  if (S.ctl) {
    const t = S.ctl.target();
    S.target = { az: wrap360(t.az + S.frame.az), el: clamp(t.el + S.frame.el, 0, 90) };
  } else if (S.held.size) applyHeldJog(slewDegS, dtS / S.timeRate); // A person jogs in real time at any simulation speed.
  const maxMove = slewDegS * dtS;
  const dAz = wrap180(S.target.az - S.az), dEl = S.target.el - S.el;
  S.az = wrap360(S.az + clamp(dAz, -maxMove, maxMove));
  S.el += clamp(dEl, -maxMove, maxMove);
  const arrived = Math.abs(dAz) <= maxMove && Math.abs(dEl) <= maxMove;

  const off = offAxisDeg(S.az, S.el, l.az, l.el);
  const f = freqHz();
  const gain = gainDbi(off, S.diameterM, f);
  const visible = l.el > 0;
  const carrierDbm = visible ? receivedDbm({ eirpDbw: beaconEirpDbw(S.isGeo), rangeKm: l.rangeKm, freqMHz: S.beacon.freqMHz, elDeg: l.el, gainDbi: gain }) : -Infinity;
  const tempK = systemTempK(S.beacon.freqMHz);

  // The tracking receiver is a separate narrow filter, so the analyzer view cannot disturb control.
  const trackNoise = 10 ** (noiseDbm(tempK, TRACK_BW_HZ) / 10);
  const trackDbm = 10 * Math.log10((visible ? 10 ** (carrierDbm / 10) : 0) + trackNoise * -Math.log(1 - Math.random()));
  if (S.fixedRef && visible) {
    const fixedGain = gainDbi(offAxisDeg(S.fixedRef.az, S.fixedRef.el, l.az, l.el), S.diameterM, f);
    S.fixedDb = 10 * Math.log10(10 ** (receivedDbm({ eirpDbw: beaconEirpDbw(S.isGeo), rangeKm: l.rangeKm, freqMHz: S.beacon.freqMHz, elDeg: l.el, gainDbi: fixedGain }) / 10) + trackNoise);
  } else S.fixedDb = null;
  const ema = 10 ** (trackDbm / 10);
  S.trackEma = S.trackEma === null ? ema : S.trackEma + (ema - S.trackEma) * 0.25;

  if (S.ctl && arrived) {
    S.ctl.update(trackDbm);
    const { records } = S.ctl.run;
    for (let i = records.length - 1; i >= 0 && !records[i].t; i--) {
      records[i].t = date.getTime();
      records[i].frame = { ...S.frame };
    }
  }
  if (S.ctl) S.explainInfo = S.ctl.explain;
  // A run can finish partway through a sweep, and its result has to apply before the next tick.
  if (['done', 'notfound'].includes(S.ctl?.phase)) updateControlStatus(l);
  return { l, off, f, gain, visible, carrierDbm, tempK, trackNoise, date };
}

function sweep() {
  const { ticks, tickS } = controlTicks(S.timeRate, SWEEP_S), startMs = simDate().getTime();
  let tick = null;
  S.trackHeld = false; // At 600× a sweep spans exactly one 20 s Track interval and ends as a cycle starts, so the hold shows only within the sweep.
  for (let i = 1; i <= ticks; i++) { tick = controlTick(tickS, new Date(startMs + i * tickS * 1000)) ?? tick; S.trackHeld ||= S.ctlKind === 'track' && S.ctl.waiting; }
  S.heldWindow ||= S.trackHeld; // and so for each Pointing history sample, which spans three sweeps
  S.timeOffsetMs += SWEEP_S * (S.timeRate - 1) * 1000;
  if (!tick) return;
  const { l, off, f, gain, visible, carrierDbm, tempK, trackNoise, date } = tick;
  const shift = (hz) => hz + dopplerHz(hz, l.rangeRateKmS);
  const carriers = !visible ? [] : S.beacons.map((b) => ({
    freqHz: shift(b.freqMHz * 1e6),
    dbm: carrierDbm - (b === S.beacon || !b.pol || !S.beacon.pol || b.pol.split('/').some((p) => S.beacon.pol.includes(p)) ? 0 : XPOL_DB),
  }));
  const blocks = visible && S.isGeo ? blocksFor(l, gain) : [];
  const raw = computeTrace({ centerHz: S.centerHz, spanHz: S.spanHz, rbwHz: S.rbwHz, bins: BINS, noiseFloorDbm: noiseDbm(tempK, S.rbwHz), carriers, blocks });

  if (!S.avgTrace) S.avgTrace = Float32Array.from(raw, (v) => 10 ** (v / 10));
  const k = 1 / S.avgN;
  const shown = new Float32Array(BINS);
  for (let i = 0; i < BINS; i++) {
    S.avgTrace[i] += (10 ** (raw[i] / 10) - S.avgTrace[i]) * k;
    shown[i] = 10 * Math.log10(S.avgTrace[i]);
  }
  if ($('hold').checked) {
    S.holdTrace ??= shown.slice();
    for (let i = 0; i < BINS; i++) S.holdTrace[i] = Math.max(S.holdTrace[i], shown[i]);
  } else S.holdTrace = null;

  if (++S.sweepCount % 3 === 0) recordHistory(date.getTime(), l, 10 * Math.log10(S.trackEma));
  updateControlStatus(l);

  const expected = expectedDbm(l);
  const window = Math.max(S.rbwHz * 2, S.spanHz / 200);
  S.frameData = { shown, marker: peakNear(shown, S.centerHz, S.spanHz, shift(f), window), l, off, expected, shift: shift(f) - f, trackNoiseDb: 10 * Math.log10(trackNoise) };
  waterfall.push(shown, S.bottomDbm, S.topDbm - 10);
}

function recordHistory(t, l, db) {
  const phase = historyPhase(S.ctl ? S.explainInfo : null, S.heldWindow);
  S.heldWindow = false;
  S.history.push({ t, az: S.az, el: S.el, db, satAz: l.az, satEl: l.el, phase, fixedDb: S.fixedDb });
  if (S.history.length > 6000) S.history.shift(); // About 10 minutes of samples at any simulation speed.
}

function renderExplainer() {
  const records = S.run?.records ?? [];
  const rec = S.paused ? records[S.reviewIndex] : null;
  const d = rec ? describeRecord(S.run, rec) : describeController(S.explainInfo);
  const key = d.steps.join('|');
  const list = $('ctlSteps');
  if (S.stepsKey !== key) {
    S.stepsKey = key;
    list.replaceChildren(...d.steps.map((s, i) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.textContent = s;
      b.dataset.chip = i;
      li.append(b);
      return li;
    }));
  }
  [...list.querySelectorAll('button')].forEach((b, i) => {
    const cls = i === d.active ? 'now' : i < d.active ? 'past' : '';
    if (b.className !== cls) b.className = cls;
    if (i === d.active) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
  });
  if ($('ctlTitle').textContent !== d.title) $('ctlTitle').textContent = d.title;
  suite.text($('ctlText'), d.text);
  drawExplainer($('explainPlot'), rec ? recordView(S.run, rec) : S.explainInfo);

  const pauseLabel = S.paused ? 'Resume' : 'Pause';
  if ($('pause').textContent !== pauseLabel) $('pause').textContent = $('dockPause').textContent = pauseLabel;
  $('pause').classList.toggle('active', S.paused);
  const reviewing = S.paused && records.length > 0;
  for (const id of ['prevGroup', 'prevStep', 'nextStep', 'nextGroup', 'reviewSlider']) $(id).disabled = !reviewing;
  const slider = $('reviewSlider');
  slider.max = Math.max(0, records.length - 1);
  slider.value = reviewing ? S.reviewIndex : slider.max;
  const pos = reviewing ? `${S.reviewIndex + 1} / ${records.length}` : records.length ? `${records.length} saved` : '';
  if ($('reviewPos').textContent !== pos) $('reviewPos').textContent = pos;
}

function updateControlStatus(l) {
  if (!S.ctl) return;
  if (S.ctlKind === 'peak') {
    if (S.ctl.phase === 'search') setStatus(`Searching ${(S.ctl.progress * 100).toFixed(0)}%`);
    else if (S.ctl.phase === 'confirm') setStatus('Confirming the strongest point…');
    else if (S.ctl.phase === 'refine') setStatus('Refining on the main lobe…');
    else if (S.ctl.phase === 'done') {
      const t = S.ctl.target();
      S.target = { az: wrap360(t.az + S.frame.az), el: clamp(t.el + S.frame.el, 0, 90) };
      const { fits } = S.ctl.explain.scan;
      const clean = fitsSettled(fits) && fits.el.center >= expectedDbm(l) - 8;
      // fixedDb still holds this tick's reading from the old reference, which would credit experiment 5 at once.
      if (clean) { S.fixedRef = { az: wrap360(t.az + S.frame.az), el: clamp(t.el + S.frame.el, 0, 90) }; S.fixedDb = null; see('peaked'); }
      stopControl(clean ? 'Peaked.' : 'Stopped without a clean peak. The level is low or the fit did not settle.');
      $('status').className = clean ? 'ok' : 'warn';
    } else if (S.ctl.phase === 'notfound') {
      const t = S.ctl.target();
      S.target = { az: wrap360(t.az + S.frame.az), el: clamp(t.el + S.frame.el, 0, 90) };
      stopControl('No beacon found in the search area.'); $('status').className = 'bad';
    }
  } else if (S.ctl.phase === 'lost') setStatus(l.el > 0 ? 'Track lost. Signal is near the noise floor. Try auto-peak.' : 'Track lost. Satellite is below the horizon.', 'bad');
  else if (S.ctl.level === null) setStatus('Measuring…');
  else if (S.ctl.level < expectedDbm(l) - 8) setStatus('Tracking, but well below the expected level. This may be a side lobe, or the satellite moved too far between cycles. Try auto-peak or a shorter interval.', 'warn');
  else setStatus('Tracking.', 'ok');
  if (S.ctlKind === 'track') {
    const next = S.ctl.waiting ? `Next az/el cycle in ${Math.ceil(S.ctl.nextInS)} s` : 'Running az/el cycle…';
    if ($('nextCycle').textContent !== next) $('nextCycle').textContent = next;
  }
}

// Rebuilt only when the geometry changes, because it propagates a full day of orbit.
function renderMotion(d) {
  // refresh: the words that name this box are references only while the box shows.
  if ($('motionBox').hidden === S.isGeo) { $('motionBox').hidden = !S.isGeo; suite.refresh(); }
  if (!S.isGeo) return;
  const key = [S.omm.NORAD_CAT_ID, S.omm.EPOCH, S.station.lat, S.station.lon, S.station.altM, S.diameterM, S.beacon.freqMHz].join('|');
  if (S.motionKey !== key) {
    S.motionKey = key;
    S.motion = dailyMotion(S.satrec, S.station, simDate());
    suite.text($('motionText'), trackingAdvice(S.motion.peakDeg, S.beamwidth, isInclinedGeo(S.omm)));
  }
  const offset = (az, el) => ({ x: (((az - S.motion.centerAz + 540) % 360) - 180) * Math.cos((S.motion.centerEl * Math.PI) / 180), y: el - S.motion.centerEl });
  drawMotion($('motionPlot'), { rows: S.motion.rows, beamDeg: S.beamwidth, antenna: offset(S.az, S.el), sat: offset(d.l.az, d.l.el), showBeam: tab !== 'learn' || shown.has('beam') });
}

function renderGuide(cnDb, levelDbm, expected) {
  // A manual peak counts too, so the fixed-versus-tracked comparison is available without Auto-peak.
  if (S.guideDone >= 3 && !S.fixedRef && !S.ctl && levelDbm >= expected - 1) S.fixedRef = { az: S.az, el: S.el };
  const fixedLossDb = S.fixedDb === null ? 0 : levelDbm - S.fixedDb;
  const now = performance.now();
  // Still: no slew, no held arrow and no Auto-peak running.
  if (dishArrived() && S.ctlKind !== 'peak') S.guideStill ??= now; else S.guideStill = null;
  const holding = S.ctlKind === 'track' && S.ctl.phase !== 'lost' && (S.ctl.waiting || S.trackHeld);
  if (levelDbm < expected - 1) S.guideSeen.add('low'); // experiment 3 asks for a climb back to the peak
  const was = S.guideDone;
  S.guideDone = guideProgress(was, { cnDb, levelDbm, expectedDbm: expected, stillS: S.guideStill === null ? 0 : (now - S.guideStill) / 1000, seen: S.guideSeen, holding, program: $('program').checked, fixedLossDb });
  if (S.guideDone !== was) { S.guideSeen.clear(); S.guideStill = null; } // the next experiment counts only what comes after
  if (S.guideDone === S.guideShown) return;
  S.guideShown = S.guideDone;
  showGuide();
}

// The experiment card: the picker, the parts and the Done when foot. Runs only when the experiment changes, never per frame.
function showGuide() {
  const g = GUIDE[S.guideDone];
  $('guidePick').replaceChildren(...guidePicks(S.guideDone).map((o) => new Option(o.text, o.value)));
  $('guidePick').value = S.guideDone;
  const last = Math.min(S.guideDone, GUIDE.length - 1);
  $('gBack').disabled = S.guideDone === 0;
  $('gNext').disabled = S.guideDone >= GUIDE.length - 1;
  $('gPos').textContent = `${last + 1} of ${GUIDE.length}`;
  suite.open(null); // a new experiment starts with no outline
  writeParts($('guideParts'), g ? [{ label: 'What’s happening', text: g.what }, { label: 'Do', text: g.do }] : [{ label: 'What’s happening', text: GUIDE_DONE }], suite.text);
  suite.text($('guideFoot'), g?.done ?? '');
}

// Choosing an experiment starts it from scratch, as finishing the one before does.
function pickGuide(n = +$('guidePick').value) {
  S.guideDone = Math.max(0, Math.min(GUIDE.length - 1, n));
  S.guideSeen.clear(); S.guideStill = null;
  S.guideShown = S.guideDone;
  showGuide();
}

function render() {
  const d = S.frameData;
  if (!d) return;
  drawSpectrum($('spectrum'), { trace: d.shown, hold: S.holdTrace, centerHz: S.centerHz, spanHz: S.spanHz, topDbm: S.topDbm, bottomDbm: S.bottomDbm, marker: d.marker, box: S.dragBox });
  waterfall.draw(S.centerHz, S.spanHz, { lowDbm: S.bottomDbm, highDbm: S.topDbm - 10, rowS: SWEEP_S * S.timeRate, box: S.dragBox });
  drawPattern($('patternPlot'), { diameterM: S.diameterM, freqHz: freqHz(), beamwidth: S.beamwidth, offAxis: S.reveal ? d.off : null, envelope: tab !== 'learn' });
  renderExplainer();
  const histNote = `${S.reveal ? "Dashed on az and el: the satellite's true position." : "Press Reveal offset to overlay the satellite's true position."}${S.fixedRef ? ' Dashed on Beacon: a dish left fixed at your last peak.' : ''}`;
  if ($('histNote').textContent !== histNote) $('histNote').textContent = histNote;
  const nowMs = simDate().getTime();
  const cursorT = S.paused ? S.run?.records[S.reviewIndex]?.t ?? null : null;
  // Widen the view while reviewing so the selected reading stays on the plot.
  const baseWindowS = S.historyWindowS * S.timeRate;
  const windowS = cursorT === null ? baseWindowS : Math.max(baseWindowS, Math.min(600 * S.timeRate, Math.ceil(((nowMs - cursorT) / 1000) * 1.1)));
  drawHistory($('history'), { samples: S.history, windowS, nowMs, showSat: S.reveal, hoverX: S.hoverX, cursorT });
  const level = 10 * Math.log10(S.trackEma);
  $('level').textContent = $('dockLevel').textContent = `${level.toFixed(1)} dBm`;
  // The reading is carrier plus noise, so remove the noise before forming the ratio.
  const cn = 10 ** ((level - d.trackNoiseDb) / 10) - 1, cnDb = cn > 0 ? 10 * Math.log10(cn) : -Infinity;
  if (tab === 'pointing') renderGuide(cnDb, level, d.expected);
  renderMotion(d);
  const lobe = lobeCheck(level, d.expected, cnDb);
  S.readings = { cnDb, levelDbm: level, expectedDbm: d.expected, lobe };
  if ($('rLobe').textContent !== lobe) $('rLobe').textContent = lobe;
  if (S.sideLobe && dishArrived()) { setStatus(`On the first side lobe, ${S.sideLobe}`, 'warn'); S.sideLobe = null; }
  $('rFixed').textContent = S.fixedDb === null ? 'no peak yet' : `${S.fixedDb.toFixed(1)} dBm`;
  $('rCn').textContent = cn >= 2 ? `${(10 * Math.log10(cn)).toFixed(1)} dB` : 'not detected';
  $('rExpected').textContent = d.l.el > 0 ? `${d.expected.toFixed(1)} dBm` : 'below horizon';
  $('rAz').textContent = $('dockAz').textContent = `${azRead().toFixed(3)}°`;
  $('rEl').textContent = $('dockEl').textContent = `${elRead().toFixed(3)}°`;
  $('rPredAz').textContent = `${d.l.az.toFixed(3)}°`;
  $('rPredEl').textContent = `${d.l.el.toFixed(3)}°`;
  if (S.reveal) $('rOff').textContent = `${d.off.toFixed(3)}° (sat ${d.l.az.toFixed(2)}, ${d.l.el.toFixed(2)})`;
  $('rRange').textContent = `${Math.round(d.l.rangeKm).toLocaleString()} km`;
  $('rDoppler').textContent = `${(d.shift / 1000).toFixed(2)} kHz`;
}

let last = 0, debt = 0;
function loop(now) {
  const dt = Math.min(0.25, (now - last) / 1000 || 0);
  last = now;
  debt += dt;
  let n = 0;
  if (S.paused || !S.beacon) debt = 0; // no beacon: Pointing is still waiting for its catalog
  while (debt >= SWEEP_S && n++ < 4) { sweep(SWEEP_S); debt -= SWEEP_S; }
  if (n >= 4) debt = 0;
  if (n || S.dirty) { S.dirty = false; render(); }
  if (tab === 'learn' && S.frameData && opened.look) opened.moveDeg = Math.max(opened.moveDeg, offAxisDeg(opened.look.az, opened.look.el, S.frameData.l.az, S.frameData.l.el));
  lesson.check(seen);
  requestAnimationFrame(loop);
}

// The Azimuth and Elevation readouts: true pointing minus the mount bias (readPoint), so Go to predicted reads exactly as Predicted Az and El.
const reading = () => (S.bias !== ZERO_BIAS ? readPoint(S, look(S.satrec, S.station, simDate()), S.bias) : S);
const azRead = () => reading().az;
const elRead = () => reading().el;

function setupPicker() {
  const input = $('satSearch'), list = $('satList');
  let matches = [], active = -1;
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; };
  const mark = () => {
    [...list.children].forEach((li, i) => li.setAttribute('aria-selected', i === active));
    if (active >= 0) { input.setAttribute('aria-activedescendant', `sat-${active}`); list.children[active].scrollIntoView({ block: 'nearest' }); }
  };
  const choose = (o) => { close(); selectSatellite(o); };
  const show = () => {
    const q = input.value.trim().toUpperCase();
    const score = (o) => (String(o.NORAD_CAT_ID) === q || o.OBJECT_NAME === q ? 0 : o.OBJECT_NAME.startsWith(q) ? 1 : 2);
    matches = (q ? S.sats.filter((o) => o.OBJECT_NAME.toUpperCase().includes(q) || String(o.NORAD_CAT_ID).startsWith(q)) : S.sats)
      .slice().sort((a, b) => score(a) - score(b) || a.OBJECT_NAME.localeCompare(b.OBJECT_NAME)).slice(0, 60);
    list.replaceChildren(...matches.map((o, i) => {
      const li = document.createElement('li');
      li.id = `sat-${i}`; li.setAttribute('role', 'option');
      const small = document.createElement('small');
      small.textContent = ` ${o.NORAD_CAT_ID}${S.data.plans[o.NORAD_CAT_ID] ? ' · beacon data' : ''}`;
      li.append(o.OBJECT_NAME, small);
      li.addEventListener('mousedown', (e) => { e.preventDefault(); choose(o); });
      return li;
    }));
    active = -1;
    list.hidden = !matches.length;
    input.setAttribute('aria-expanded', String(!list.hidden));
  };
  input.addEventListener('input', show);
  input.addEventListener('focus', () => { input.select(); show(); });
  input.addEventListener('blur', () => { close(); if (S.omm) input.value = S.omm.OBJECT_NAME; });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.hidden) show();
      if (matches.length) { active = (active + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length; mark(); }
    } else if (e.key === 'Enter' && matches.length) { choose(matches[Math.max(active, 0)]); input.blur(); }
    else if (e.key === 'Escape') { close(); input.blur(); }
  });
}

function setStation() {
  const lat = +$('lat').value, lon = +$('lon').value, altM = +$('alt').value;
  if (![lat, lon, altM].every(Number.isFinite) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || altM < -400 || altM > 9000) {
    setStatus('Enter a latitude within ±90, longitude within ±180 and altitude from -400 to 9000 m.', 'bad');
    return;
  }
  S.station = { lat, lon, altM };
  if (S.omm) mispoint();
}

function showStation() {
  $('lat').value = S.station.lat; $('lon').value = S.station.lon; $('alt').value = S.station.altM;
}

function wire() {
  CITIES.forEach((c, i) => option($('city'), i, c[0]));
  option($('city'), 'custom', 'Custom');
  SPANS.forEach((s) => option($('span'), s, hzLabel(s)));
  option($('rbw'), 'auto', 'Auto');
  RBWS.forEach((r) => option($('rbw'), r, hzLabel(r)));
  showStation();

  $('city').addEventListener('change', (e) => {
    if (e.target.value === 'custom') return;
    const c = CITIES[+e.target.value];
    S.station = { lat: c[1], lon: c[2], altM: c[3] };
    showStation();
    if (S.omm) mispoint();
  });
  for (const id of ['lat', 'lon', 'alt']) $(id).addEventListener('change', () => { $('city').value = 'custom'; setStation(); });
  $('geo').addEventListener('click', () => {
    if (!navigator.geolocation) { setStatus('Location is not available in this browser.', 'bad'); return; }
    // The answer can arrive after the learner moved to Learn, whose fixed station must not change. Pointing gets the location in its saved state, as selectSatellite does with fresh elements.
    navigator.geolocation.getCurrentPosition((p) => {
      const station = { lat: +p.coords.latitude.toFixed(4), lon: +p.coords.longitude.toFixed(4), altM: Math.round(p.coords.altitude ?? 0) };
      if (tab !== 'pointing') { pointing.s.station = station; Object.assign(pointing.form, { city: 'custom', lat: station.lat, lon: station.lon, alt: station.altM }); pointing.reaim = true; return; }
      S.station = station;
      $('city').value = 'custom';
      showStation();
      mispoint();
    }, (err) => { if (tab === 'pointing') setStatus(`Could not get location: ${err.message}`, 'bad'); });
  });
  $('dish').addEventListener('change', (e) => {
    const v = +e.target.value;
    if (!Number.isFinite(v) || v < 0.3 || v > 35) { e.target.value = S.diameterM; setStatus('Dish diameter must be 0.3 to 35 m.', 'bad'); return; }
    S.diameterM = v;
    see(`dish:${v}`);
    updateSignalSetup();
  });
  $('band').addEventListener('change', (e) => { S.band = e.target.value; populateBeacons(); });
  $('beacon').addEventListener('change', (e) => selectBeacon(+e.target.value));
  $('center').addEventListener('change', (e) => {
    const v = +e.target.value;
    if (!Number.isFinite(v) || v <= 0) { e.target.value = (S.centerHz / 1e6).toFixed(3); return; }
    S.centerHz = v * 1e6;
    resetTraces();
  });
  $('span').addEventListener('change', (e) => { setSpan(+e.target.value); rescale(); });
  $('rbw').addEventListener('change', (e) => {
    S.rbwAuto = e.target.value === 'auto';
    if (!S.rbwAuto) S.rbwHz = +e.target.value;
    syncAnalyzer();
    rescale();
  });
  $('avg').addEventListener('change', (e) => { S.avgN = +e.target.value; S.avgTrace = null; });
  $('clearHold').addEventListener('click', () => { S.holdTrace = null; });
  $('recenter').addEventListener('click', () => { S.centerHz = freqHz() + (S.frameData?.shift ?? 0); $('center').value = (S.centerHz / 1e6).toFixed(3); resetTraces(); });
  // Click a frequency to center it, or drag a box to zoom to it, on either plot.
  for (const id of ['spectrum', 'waterfall']) {
    attachPlotPointer($(id), { left: PLOT_MARGIN.l, right: PLOT_MARGIN.r }, {
      click: (f) => { S.centerHz = freqAt(f, S.centerHz, S.spanHz); $('center').value = (S.centerHz / 1e6).toFixed(3); resetTraces(); S.dirty = true; },
      drag: (a, b) => { S.dragBox = b === null ? null : { fromFrac: a, toFrac: b }; S.dirty = true; },
      box: (a, b) => {
        const v = boxView(a, b, S.centerHz, S.spanHz, SPANS[0], SPANS.at(-1));
        S.centerHz = v.centerHz;
        setSpan(v.spanHz);
        rescale();
      },
    });
  }
  for (const [id, dir] of Object.entries({ up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] })) {
    const b = $(id);
    b.style.touchAction = 'none';
    b.addEventListener('contextmenu', (e) => e.preventDefault()); // A long press would otherwise end the hold.
    b.addEventListener('pointerdown', (e) => {
      if (S.jogMode !== 'hold' || e.button !== 0) return;
      b.setPointerCapture(e.pointerId);
      b.classList.add('held');
      holdStart(id, dir);
    });
    // Stops the phone's long-press gesture. Step mode still needs the tap's click.
    b.addEventListener('touchstart', (e) => { if (S.jogMode === 'hold') e.preventDefault(); }, { passive: false });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, () => { b.classList.remove('held'); holdEnd(id); });
    // detail 0 is a keyboard-activated click, which has no press duration to hold.
    b.addEventListener('click', (e) => { if (S.jogMode === 'step' || e.detail === 0) jog(...dir); });
  }
  $('timeRate').addEventListener('change', (e) => {
    S.timeRate = S.isGeo ? +e.target.value : 1;
    showCycleNote();
    if (S.ctlKind === 'track') S.ctl.setDwell(dwellSweeps()); // A dwell is simulated seconds, so its tick count follows the speed.
    waterfall?.clear();
  });
  $('dockPeak').addEventListener('click', () => $('autoPeak').click());
  $('dockPause').addEventListener('click', () => $('pause').click());
  $('histWindow').addEventListener('change', (e) => { S.historyWindowS = +e.target.value; });
  for (const type of ['pointerdown', 'pointermove']) $('history').addEventListener(type, (e) => { S.hoverX = e.clientX - e.currentTarget.getBoundingClientRect().left; S.dirty = true; });
  $('history').addEventListener('pointerleave', () => { S.hoverX = null; S.dirty = true; });
  $('pause').addEventListener('click', () => setPaused(!S.paused));
  $('prevStep').addEventListener('click', () => review(S.reviewIndex - 1));
  $('nextStep').addEventListener('click', () => review(S.reviewIndex + 1));
  $('prevGroup').addEventListener('click', () => review(prevGroup(S.run.records, S.reviewIndex)));
  $('nextGroup').addEventListener('click', () => review(nextGroup(S.run.records, S.reviewIndex)));
  $('reviewSlider').addEventListener('input', (e) => review(+e.target.value));
  $('ctlSteps').addEventListener('click', (e) => {
    if (tab === 'learn') return; // review pauses the lab, and Learn hides the Resume button
    const chip = e.target.closest('button')?.dataset.chip;
    if (chip === undefined || !S.run?.records.length) return;
    const from = S.paused ? S.reviewIndex : S.run.records.length - 1;
    review(findChip(S.run, from, +chip));
  });
  $('modeHold').addEventListener('click', () => setJogMode('hold'));
  $('modeStep').addEventListener('click', () => setJogMode('step'));
  $('jogSpeed').addEventListener('change', (e) => {
    const v = +e.target.value;
    if (!Number.isFinite(v) || v < 0.001 || v > 12) { e.target.value = S.jogSpeed; setStatus('Jog speed must be 0.001 to 12 °/s.', 'bad'); return; }
    S.jogSpeed = v;
  });
  $('trackInterval').addEventListener('change', (e) => {
    const v = +e.target.value;
    if (!Number.isFinite(v) || v < 1 || v > 3600) { e.target.value = S.trackIntervalS; setStatus('Step-track interval must be 1 to 3600 s.', 'bad'); return; }
    S.trackIntervalS = v;
    if (S.ctlKind === 'track') S.ctl.setIntervalS(v);
    showCycleNote();
  });
  $('trackDwell').addEventListener('change', (e) => {
    const v = +e.target.value;
    if (!Number.isFinite(v) || v < 0.1 || v > 30) { e.target.value = S.trackDwellS; setStatus('Time per point must be 0.1 to 30 s.', 'bad'); return; }
    S.trackDwellS = v;
    if (S.ctlKind === 'track') S.ctl.setDwell(dwellSweeps());
    showCycleNote();
  });
  $('scanPattern').addEventListener('change', (e) => { S.scanPattern = e.target.value === 'raster' ? 'raster' : 'spiral'; });
  showCycleNote();
  $('reveal').addEventListener('click', () => {
    S.reveal = !S.reveal;
    if (S.reveal) see('reveal');
    $('reveal').textContent = S.reveal ? 'Hide offset' : 'Reveal offset';
    if (!S.reveal) $('rOff').textContent = 'hidden';
  });
  // No readings until the next sweep, so no level check passes on a reading from before the move.
  $('mispoint').addEventListener('click', () => { mispoint(undefined, true); S.readings = null; see('mispoint'); });
  $('goPredicted').addEventListener('click', () => {
    stopControl(S.ctl ? 'Manual control.' : undefined); // Also clears a side-lobe note that no longer applies.
    const l = look(S.satrec, S.station, simDate());
    if (!l) return;
    const p = offsetPoint(l, S.bias); // the mount's own error comes along, as it would on a real dish
    S.target = { az: p.az, el: clamp(p.el, 0, 90) };
    see('goPredicted');
  });
  $('goSideLobe').addEventListener('click', () => {
    const l = look(S.satrec, S.station, simDate());
    if (!l) return;
    stopControl();
    const lobe = firstSideLobe(S.diameterM, freqHz());
    S.target = { az: l.az, el: clamp(l.el + lobe.offDeg, 0, 90) };
    see('goSideLobe');
    S.sideLobe = `${lobe.offDeg.toFixed(2)}° off axis and ${Math.abs(lobe.relDb).toFixed(1)} dB below the peak. Small moves make it look like a peak, but it is far below Expected on-axis.`;
    setStatus(`Moving to the first side lobe, ${S.sideLobe}`, 'warn');
  });
  $('autoPeak').addEventListener('click', () => startControl('peak'));
  $('stepTrack').addEventListener('click', () => startControl('track'));
  $('jumpPass').addEventListener('click', () => {
    if (!S.passDate) return;
    setPaused(false);
    // Land just after rise so the satellite is usable immediately.
    S.timeOffsetMs = S.passDate.getTime() + 20000 - Date.now();
    mispoint();
  });
  window.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, select, textarea')) return;
    const m = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!m || (tab === 'learn' && !shown.has('jog'))) return; // no hidden jog in Learn
    e.preventDefault();
    if (S.paused) {
      if (m[0]) review(S.reviewIndex + m[0]); // left and right step through readings while paused
      return;
    }
    if (S.jogMode === 'step') jog(...m);
    else if (!e.repeat) holdStart(e.key, m);
  });
  window.addEventListener('keyup', (e) => holdEnd(e.key));
  // A key or pointer released while the window is unfocused would otherwise jog forever.
  window.addEventListener('blur', () => { if (S.held.size) { S.held.clear(); S.target = { az: S.az, el: S.el }; } });
}

// Open on a satellite with real plan data that this station can actually see.
function defaultSatellite() {
  const now = new Date();
  let best = null, bestEl = 5;
  for (const o of S.sats) {
    if (!S.data.transponders[o.NORAD_CAT_ID] || !S.data.plans[o.NORAD_CAT_ID]) continue;
    const l = look(makeSatrec(o), S.station, now);
    if (l && l.el > bestEl) { best = o; bestEl = l.el; }
  }
  return best ?? S.sats.find((o) => isGeostationary(o)) ?? S.sats[0];
}

// Only Pointing needs the catalog, so Learn never waits on it or fails with it.
async function loadCatalog() {
  try {
    const [sats, plans, transmitters, transponders] = await Promise.all(['sats.json', 'beacons.json', 'transmitters.json', 'transponders.json'].map(loadJson));
    S.sats = sats.rows.map((r) => Object.fromEntries(sats.fields.map((k, i) => [k, r[i]])));
    catalogData = { plans, transmitters, transponders };
  } catch (err) {
    catalogError = `Could not load satellite data (${err.message}). Run "npm run data" and reload.`;
    $('satSearch').placeholder = 'Catalog unavailable';
    return false;
  }
  $('satSearch').disabled = false;
  $('satSearch').placeholder = 'Search satellites';
  setupPicker();
  return true;
}

// ---- Tabs and saved state ---------------------------------------------------
// Pointing keeps its whole state while the learner is on Learn. Learn starts each step from the page defaults plus its setup.
const STATE_KEYS = ['data', 'omm', 'station', 'band', 'beacons', 'beacon', 'diameterM', 'az', 'el', 'target', 'frame', 'lastLook',
  'timeOffsetMs', 'timeRate', 'paused', 'pausedSimMs', 'centerHz', 'spanHz', 'rbwHz', 'rbwAuto', 'avgN', 'jogMode', 'jogSpeed',
  'trackIntervalS', 'trackDwellS', 'scanPattern', 'fixedRef', 'fixedDb', 'history', 'reveal', 'run', 'reviewIndex', 'explainInfo', 'trackEma', 'guideDone'];
const STATE_FORM = ['avg', 'hold', 'program', 'timeRate', 'jogSpeed', 'step', 'trackInterval', 'trackDwell', 'scanPattern', 'dish', 'city', 'lat', 'lon', 'alt', 'satSearch', 'band', 'beacon'];
const field = (id) => ($(id).type === 'checkbox' ? 'checked' : 'value');

function saveState() {
  return {
    s: { ...Object.fromEntries(STATE_KEYS.map((k) => [k, S[k]])), frame: { ...S.frame }, history: [...S.history] },
    lists: Object.fromEntries(['band', 'beacon', 'beaconSource'].map((id) => [id, [...$(id).childNodes]])),
    form: Object.fromEntries(STATE_FORM.map((id) => [id, $(id)[field(id)]])),
    status: [$('status').textContent, $('status').className],
  };
}

// Puts a saved state back as it was: no new mispoint, no new elements, no fetch.
function restoreState(p) {
  Object.assign(S, p.s, { frame: { ...p.s.frame }, history: [...p.s.history], bias: ZERO_BIAS, frameData: null, stepsKey: null, sideLobe: null });
  S.held.clear();
  for (const [id, nodes] of Object.entries(p.lists)) $(id).replaceChildren(...nodes);
  for (const [id, v] of Object.entries(p.form)) $(id)[field(id)] = v;
  const target = S.target;
  setJogMode(S.jogMode);
  S.target = target; // still slewing where it was going
  $('reveal').textContent = S.reveal ? 'Hide offset' : 'Reveal offset';
  if (!S.reveal) $('rOff').textContent = 'hidden';
  setSpan(S.spanHz);
  showCycleNote();
  if (S.omm) { applyOmm(S.omm); showAntenna(); checkVisibility(); rescale(); } else S.satrec = null;
  setStatus(...p.status);
}

function enterPointing() {
  restoreState(pointing);
  // A location that arrived while on Learn re-aims once, as a location change on Pointing does. Before the catalog opens a satellite, selectSatellite aims instead.
  if (pointing.reaim && S.omm) mispoint();
  pointing.reaim = false;
  if (pointingStarted) return;
  // Until the catalog opens a satellite, show an empty lab instead of Learn's last frame.
  for (const id of ['rNorad', 'rOrbit', 'rEpoch', 'level', 'rCn', 'rExpected', 'rFixed', 'rLobe', 'rAz', 'rEl', 'rPredAz', 'rPredEl', 'rGain', 'rBw', 'rRange', 'rDoppler', 'dockLevel', 'dockAz', 'dockEl', 'motionText', 'ctlTitle', 'ctlText', 'histNote']) $(id).textContent = '–';
  $('ctlSteps').replaceChildren();
  S.motionKey = null; // so the motion text rebuilds once a satellite loads
  for (const id of ['spectrum', 'waterfall', 'explainPlot', 'history', 'motionPlot', 'patternPlot']) $(id).getContext('2d').clearRect(0, 0, $(id).width, $(id).height);
  catalog.then((ok) => {
    if (tab !== 'pointing' || pointingStarted) return;
    if (!ok) { $('banner').style.display = 'block'; $('bannerText').textContent = catalogError; $('jumpPass').hidden = true; return; }
    pointingStarted = true;
    S.data = catalogData;
    selectSatellite(defaultSatellite()); // Pointing's first visit opens on a satellite this station can see now
  });
}

function show(t) {
  if (t === tab) return;
  // Pointing shows this when the learner comes back.
  if (S.ctl) stopControl(tab === 'pointing' ? 'Stopped while you were on Learn. Press Auto-peak or Step-track to start again.' : undefined);
  if (tab === 'pointing') pointing = saveState();
  tab = t;
  document.body.dataset.tab = t;
  for (const x of TABS) $(`tab-${x}`).setAttribute('aria-pressed', String(x === t));
  // Each tab has its own address, and the lesson rides along so a refresh returns to the same Learn step. lesson.open writes Learn's.
  if (t === 'pointing') { enterPointing(); showGuide(); writeLesson(lesson.i, { tab: t }); } else lesson.open(lesson.i);
}

// ---- Learn --------------------------------------------------------------------
// Records a learner action for the step's check, for the controls later steps teach. Only what the learner does on the Learn tab counts.
const see = (e) => record(tab === 'learn' ? seen : S.guideSeen, e);

const AIM = {
  mispoint: (l) => offsetPoint(l, LEARN_MISPOINT),
  predicted: (l) => offsetPoint(l, LEARN_BIAS),
  exact: (l) => ({ az: l.az, el: l.el }),
  sidelobe: (l) => ({ az: l.az, el: l.el + firstSideLobe(S.diameterM, freqHz()).offDeg }),
};

let learnSetup = null;
function applySetup(setup) {
  learnSetup = setup;
  const p = fullSetup(setup), { omm, beacon } = LEARN_SATS[p.sat];
  restoreState(defaults); // Learn never inherits Pointing's settings
  applyOmm(omm);
  Object.assign(S, {
    station: { ...LEARN_STATION }, diameterM: p.dishM, band: 'Ku', beacons: [beacon], beacon, bias: LEARN_BIAS,
    timeOffsetMs: LEARN_START - Date.now(), timeRate: p.rate, centerHz: p.centerMHz * 1e6,
  });
  $('dish').value = p.dishM;
  $('timeRate').value = p.rate;
  showCycleNote(); // the cycle note follows the speed
  $('program').checked = p.program;
  $('band').replaceChildren(); option($('band'), 'Ku', 'Ku', true);
  $('beacon').replaceChildren(); option($('beacon'), 0, beaconText(beacon));
  setJogMode(p.jog.mode);
  $('step').value = p.jog.step;
  showAntenna();
  setSpan(1e6);
  mispoint(AIM[p.point]); // also stops any controller and clears the reveal, the history and the run
  if (p.fixedRef) S.fixedRef = { az: S.az, el: S.el };
}

// What a step's done() sees.
function learnView() {
  const track = S.ctlKind === 'track' ? S.ctl : null;
  return {
    centerHz: S.centerHz, rate: S.timeRate, simS: (simDate().getTime() - opened.simMs) / 1000, satMoveDeg: opened.moveDeg,
    jogMode: S.jogMode, jogStep: +$('step').value, azRead: azRead(), elRead: elRead(), start: opened.start, diameterM: S.diameterM,
    ...readingsView(S.readings, S.fixedDb), arrived: dishArrived(),
    program: $('program').checked, ctlKind: S.ctlKind, cycles: track?.cycles ?? 0, waiting: !!track && (track.waiting || S.trackHeld),
    trackWallS: track ? (performance.now() - S.ctlWallMs) / 1000 : 0,
  };
}

const lesson = mountLearn({
  steps: STEPS, text: suite.text,
  opening: () => suite.open(null), // a new step starts with no outline
  active: () => tab === 'learn',
  apply: applySetup,
  snapshot: () => learnSetup,
  restore: applySetup,
  begin: (l) => {
    seen.clear();
    S.readings = null; // runs on every open, restart and tab entry: the last step's or Pointing's levels must not pass this step
    shown = shownRows(STEPS, STEPS.indexOf(l));
    for (const el of document.querySelectorAll('[data-row]')) el.classList.toggle('shown', shown.has(el.dataset.row));
    opened = { simMs: simDate().getTime(), look: look(S.satrec, S.station, simDate()), moveDeg: 0, start: { azRead: azRead(), elRead: elRead() } };
  },
  view: learnView,
  openTab: show,
});

function start() {
  wire();
  waterfall = createWaterfall($('waterfall'), BINS);
  for (const t of TABS) $(`tab-${t}`).addEventListener('click', () => show(t));
  $('guidePick').addEventListener('change', () => pickGuide());
  $('gRestart').addEventListener('click', () => pickGuide(Math.min(S.guideDone, GUIDE.length - 1)));
  $('gBack').addEventListener('click', () => pickGuide(Math.min(S.guideDone, GUIDE.length) - 1));
  $('gNext').addEventListener('click', () => pickGuide(S.guideDone + 1));
  suite.text($('pointingNote'), $('pointingNote').textContent);
  for (const p of POPUPS) suite.popup($(p.id), p.title, p.text);
  defaults = pointing = saveState(); // Pointing's first visit starts from the page defaults, not from Learn
  catalog = loadCatalog();
  const startTab = tabFromSearch(location.search, TABS); // read before lesson.open rewrites the address
  lesson.open(lessonFromSearch(location.search, STEPS));
  if (startTab !== 'learn') show(startTab);
  requestAnimationFrame(loop);
}

start();
