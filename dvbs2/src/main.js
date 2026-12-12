import { drawConstellation } from '../../lib/constellation.js';
import { LESSONS, RAMP_SHOW, rampCaption } from './lessons.js';
import { createReceiver, DEFAULTS, iqSamples, isDecoding, levels, MODCODS, monitor, NORMAL_MER_DB, settle, STATES, stepReceiver, videoState } from './model.js';
import { drawHistory, HISTORY_S } from './plots.js';
import { alertLine, BLOCKS, blockHealth, blockNote, IQ_RESERVE, iqLabel, num, tracking } from './readouts.js';
import { createDecoder, drawSource } from './video.js';
import { mountSuite, writeLesson } from '../../lib/suite.js';
import { mountLearn } from '../../lib/learn.js';
import { writeParts } from '../../lib/card.js';
import { ROW_NAMES } from './rownames.js';
import { startFromSearch, TABS } from './address.js';
import { fullSetup, learnView, shownRows, STEPS } from './steps.js';

const start = startFromSearch(location.search); // read before anything rewrites the address
const suite = mountSuite('dvbs2', { jumps: [[['learnBox', 'lessonBox'], 'Lesson'], [['videoRow', 'decodedBox', 'srcCarrier'], 'Video'], ['controlBox', 'Controls']], action: { id: 'ramp', label: 'Ramp' },
  names: ROW_NAMES, nameFlags: '' }); // names as the screen writes them
const $ = (id) => document.getElementById(id);
const FRAME_MS = 80, RAMP_DB_PER_S = 1.5, RAMP_TOP_DB = 12, RAMP_BOTTOM_DB = -25;
// Learn and the Simulator each keep their own parameters, receiver, history, time, pause and block, so nothing done in one reaches the other.
const S = {
  tab: 'learn', last: 0, learn: fullSetup(),
  sim: { p: { ...DEFAULTS }, rx: createReceiver(), history: [], merBase: NORMAL_MER_DB, t: 0, paused: false, ramping: false, rampDir: 1, rampView: false, block: 'demod', lesson: 0, lastMer: null, shownState: '' },
};
const st = () => (S.tab === 'learn' ? S.learn : S.sim);
// The rows the Simulator's card may point at.
const simRows = () => (S.sim.rampView ? RAMP_SHOW : LESSONS[S.sim.lesson].show);
const seen = new Set(); // what the learner did in this Learn step
let shown = new Set(), learnStart = null;
let fresh = true; // false from a Learn control change until the receiver steps at the new settings, so no check pairs new settings with the old receiver

// Small pictures of what each block does to the signal, drawn in a 32 by 20 box.
const dots = (r, count) => Array.from({ length: count }, (_, k) => { const a = (2 * Math.PI * k) / count + Math.PI / count; return `<circle cx="${16 + r * Math.cos(a)}" cy="${10 + r * Math.sin(a)}" r="1.4" class="fill"/>`; }).join('');
const ICONS = {
  source: BARS_ICON(),
  encoder: '<rect x="2" y="3" width="11" height="14"/><path d="M15 10h5m-2-2.5 2.5 2.5-2.5 2.5"/><rect x="23" y="6.5" width="7" height="7"/>',
  mux: '<rect x="2" y="2" width="5" height="4"/><rect x="2" y="8" width="5" height="4"/><rect x="2" y="14" width="5" height="4"/><path d="M8 4l5 6M8 10h5M8 16l5-6"/><rect x="15" y="7.5" width="3.5" height="5"/><rect x="20" y="7.5" width="3.5" height="5"/><rect x="25" y="7.5" width="3.5" height="5"/>',
  fec: '<rect x="2" y="6" width="5" height="8"/><rect x="8" y="6" width="5" height="8"/><rect x="14" y="6" width="5" height="8"/><rect x="20" y="6" width="4.5" height="8" class="fill"/><rect x="25.5" y="6" width="4.5" height="8" class="fill"/>',
  mapper: `<path d="M16 2v16M6 10h20" class="faint"/>${dots(7, 8)}`,
  framing: '<rect x="2" y="6" width="6" height="8" class="fill"/><rect x="9" y="6" width="21" height="8"/>',
  shaping: '<path d="M2 17h3C9 17 10 4 13 4h6c3 0 4 13 8 13h3"/>',
  hpa: '<path d="M2 10h7M23 10h7M9 3l14 7-14 7z"/>',
  sat: '<rect x="13" y="4" width="6" height="7"/><path d="M5 6h6v3H5zM21 6h6v3h-6z"/><path d="M8 19l6-6" class="up"/><path d="M24 19l-6-6" class="overlayUp"/>',
  lnb: '<path d="M9 2a12 12 0 0 1 0 16"/><path d="M10 10h12"/><rect x="22" y="7" width="7" height="6"/>',
  demux: '<rect x="2" y="7" width="7" height="6"/><path d="M10 10h4M14 10l5-6M14 10h5M14 10l5 6"/><rect x="21" y="2" width="6" height="4"/><rect x="21" y="8" width="6" height="4"/><rect x="21" y="14" width="6" height="4"/>',
  display: '<rect x="5" y="2" width="22" height="13"/><path d="M12 18h8M16 15v3"/>',
};
function BARS_ICON() { return ['#c8c8c8', '#c8c800', '#00c8c8', '#00c800', '#c800c8', '#c80000', '#0000c8'].map((c, k) => `<rect x="${2 + k * 4}" y="3" width="4" height="14" style="fill:${c};stroke:none"/>`).join(''); }
// The demodulator and decoder icons show live what they are doing.
const liveIcon = (id) => {
  const { rx } = st();
  if (id === 'demod') return ['searching', 'lost'].includes(rx.state) ? '<path d="M16 2v16M6 10h20" class="faint"/><circle cx="16" cy="10" r="7"/>' : `<path d="M16 2v16M6 10h20" class="faint"/>${dots(7, 8)}`;
  if (id === 'decoder') return isDecoding(rx) ? '<rect x="2" y="3" width="28" height="14" class="faint"/><path d="M10 10l4 4 8-8"/>' : '<rect x="2" y="3" width="28" height="14" class="faint"/><path d="M11 5l10 10M21 5 11 15"/>';
  return ICONS[id];
};

function renderChain() {
  const L = st();
  let broken = false;
  for (const [id, zone] of BLOCKS) {
    const b = $(`b-${id}`), health = blockHealth(id, zone, L.rx, L.p), icon = liveIcon(id);
    b.dataset.health = health;
    b.classList.toggle('active', id === L.block);
    b.setAttribute('aria-pressed', id === L.block);
    if (b.dataset.icon !== icon) { b.firstChild.innerHTML = icon; b.dataset.icon = icon; }
    // Once a block fails, nothing usable flows on, so every arrow after it is drawn broken.
    broken ||= health === 'bad';
    b.nextElementSibling?.classList.toggle('broken', broken);
  }
  $('b-sat').style.setProperty('--overlayWidth', L.p.overlayOn ? `${1 + Math.max(0, Math.min(3, (L.p.ratioDb + 25) / 12))}px` : '0px');
  $('blockNote').textContent = blockNote(L.block);
}

const renderHistory = () => drawHistory($('history'), st().history, st().t);

function renderStatus() {
  const L = st(), { p, rx } = L;
  const l = levels(p), iq = iqSamples(p, rx), m = monitor(p, rx, iq.merDb, L.merBase), decoded = isDecoding(rx), onOverlay = rx.source === 'overlay';
  drawConstellation($('iq'), { samples: iq.samples, ideal: iq.ideal, color: decoded && onOverlay ? '#e27ab5' : '#4fe0c0', label: iqLabel(rx), reserve: IQ_RESERVE });
  $('rxState').textContent = STATES[rx.state];
  $('rxState').dataset.health = rx.state === 'locked' ? (rx.source === 'overlay' ? 'taken' : 'ok') : rx.state === 'degraded' || rx.state === 'fecLock' ? 'warn' : 'bad';
  $('rxSource').textContent = tracking(rx);
  $('trueSource').textContent = rx.source === null ? 'None' : onOverlay ? 'Overlay' : 'Carrier';
  L.lastMer = iq.merDb;
  $('mer').textContent = num(iq.merDb);
  $('monMer').textContent = iq.merDb === null ? 'no lock' : `${num(iq.merDb)} (normal ${num(L.merBase)})`;
  $('monCarrier').textContent = `${m.carrierChangeDb > -0.05 ? '0.0' : num(m.carrierChangeDb, '').trim()} dB`;
  $('esCarrier').textContent = num(l.carrierEs);
  $('esOverlay').textContent = p.overlayOn ? num(l.overlayEs) : '–';
  $('esNeed').textContent = num(l.need);
  $('monLevel').textContent = `+${l.totalDb.toFixed(1)} dB${m.levelAlarm ? ' ⚠' : ''}`;
  $('monId').textContent = `${m.serviceId}${m.idAlarm ? ' ⚠' : ''}`;
  $('monAuth').textContent = m.authResult;
  $('monAlert').textContent = alertLine(p, rx, iq.merDb, L.merBase);
}

// The Simulator's guided card. Learn has its own.
function renderLesson() {
  const M = S.sim, lesson = LESSONS[M.lesson], ctx = { p: M.p, l: levels(M.p), rx: M.rx };
  M.shownState = `${M.rx.state}/${M.rx.source}`;
  $('lessonTitle').replaceChildren(Object.assign(document.createElement('span'), { className: 'tcard-kind', textContent: 'Guided experiment ·' }), ` ${M.rampView ? 'Overlay ramp' : lesson.title}`);
  suite.allow(simRows()); // a ramp caption describes the receiver, not the experiment
  writeParts($('lessonText'), M.rampView ? [{ label: 'What’s happening', text: rampCaption(M.rx, M.p.authOn) }]
    : [{ label: 'What’s happening', text: lesson.what(ctx) }, { label: 'Do', text: lesson.do(ctx) }, { label: 'What you’ll see', text: lesson.after?.(ctx), see: true }], suite.text);
  $('lessonPos').textContent = `${M.lesson + 1} of ${LESSONS.length}`;
  $('lessonBack').disabled = M.lesson === 0;
  $('lessonNext').disabled = M.lesson === LESSONS.length - 1;
  suite.related(M.rampView ? null : lesson.see, !M.rampView && M.lesson === LESSONS.length - 1);
}

function syncControls() {
  const { p, paused } = st(), M = S.sim;
  $('ratioDb').value = p.ratioDb;
  $('ratioDbOut').textContent = `${p.ratioDb > 0 ? '+' : ''}${num(p.ratioDb)}`;
  $('cnDb').value = p.cnDb;
  $('cnDbOut').textContent = num(p.cnDb);
  $('modcod').value = p.modcod;
  $('overlayOn').checked = p.overlayOn;
  $('authOn').checked = p.authOn;
  $('ratioDb').disabled = !p.overlayOn;
  $('ramp').textContent = M.ramping && M.rampDir > 0 ? 'Stop ramp' : 'Ramp up';
  $('ramp').setAttribute('aria-pressed', M.ramping && M.rampDir > 0);
  $('rampDown').textContent = M.ramping && M.rampDir < 0 ? 'Stop ramp' : 'Ramp down';
  $('rampDown').setAttribute('aria-pressed', M.ramping && M.rampDir < 0);
  $('pause').textContent = paused ? 'Resume' : 'Pause';
  $('pause').setAttribute('aria-pressed', paused);
}

const sourceCarrier = $('srcCarrier').getContext('2d'), sourceOverlay = $('srcOverlay').getContext('2d');
// Each tab draws through its own decoder, and every Learn setup starts a new one, so a frozen picture never carries over.
const decoders = { learn: createDecoder($('decoded')), sim: createDecoder($('decoded')) };

function renderVideo() {
  const { p, rx, t } = st();
  drawSource(sourceCarrier, $('srcCarrier').width, $('srcCarrier').height, 'carrier', t);
  if (p.overlayOn) drawSource(sourceOverlay, $('srcOverlay').width, $('srcOverlay').height, 'overlay', t);
  else { sourceOverlay.fillStyle = '#0a0f14'; sourceOverlay.fillRect(0, 0, $('srcOverlay').width, $('srcOverlay').height); }
  decoders[S.tab === 'learn' ? 'learn' : 'sim'](videoState(rx, p), t);
}

// Learn shows the rows its steps have introduced.
function markRows() {
  for (const el of document.querySelectorAll('[data-row]')) el.classList.toggle('shown', shown.has(el.dataset.row));
}

function render() {
  const learn = S.tab === 'learn';
  if (learn) markRows(); // before the draws, so a canvas Learn just showed has a size
  syncControls();
  renderChain();
  renderStatus();
  drawHistory($('history'), st().history, st().t);
  renderVideo();
  if (learn) {
    const v = learnView(S.learn, learnStart, seen);
    for (const e of lesson.step.events?.(v) ?? []) seen.add(e);
    lesson.render();
    if (fresh) lesson.check(seen);
  } else renderLesson();
}

// The Simulator's guided experiments. write is false at startup, which keeps the address as opened.
function applyLesson(index, write = true) {
  const M = S.sim;
  M.lesson = index;
  if (write) writeLesson(index, { tab: 'simulator' });
  M.ramping = false;
  M.paused = false;
  M.rampView = false;
  for (let i = 0; i <= index; i++) Object.assign(M.p, LESSONS[i].set);
  M.merBase = NORMAL_MER_DB; // experiment 1's set brings Link C/N back to 16 dB, so the normal MER comes back too
  M.rx = settle(M.p, LESSONS[index].peakDb);
  if (S.tab === 'simulator') { suite.open(simRows()); render(); }
}

// In Learn every change renders, so the step's check runs. In the Simulator the loop redraws, so a change redraws itself only while paused.
function settingChanged() {
  if (S.tab === 'learn') fresh = false;
  if (S.tab === 'learn' || S.sim.paused) { render(); return; }
  syncControls();
  renderLesson();
}

// Ramp up and Ramp down act on the Simulator only. In Learn the overlay moves only by the slider.
function startRamp(dir) {
  if (S.tab === 'learn') return;
  const M = S.sim;
  if (dir < 0 && M.p.ratioDb <= RAMP_BOTTOM_DB) return;
  M.ramping = !(M.ramping && M.rampDir === dir);
  M.rampDir = dir;
  if (M.ramping) {
    M.rampView = true;
    M.p.overlayOn = true;
    M.paused = false;
    if (dir > 0 && M.p.ratioDb >= RAMP_TOP_DB) { M.p.ratioDb = RAMP_BOTTOM_DB; M.rx = createReceiver(); }
  }
  syncControls();
  renderLesson();
}

// Each tab comes back as the learner left it, with its receiver resumed where it froze.
function show(t) {
  if (t === S.tab) return;
  S.tab = t;
  decoders[t === 'learn' ? 'learn' : 'sim'] = createDecoder($('decoded')); // both decoders share one canvas, so a freeze must not land on the other tab's picture
  document.body.dataset.tab = t;
  for (const x of TABS) $(`tab-${x}`).setAttribute('aria-pressed', String(x === t));
  suite.open(t === 'learn' ? null : simRows());
  if (t === 'learn') { suite.related(null, false); writeLesson(lesson.i); } else writeLesson(S.sim.lesson, { tab: 'simulator' });
  render();
}

function wire() {
  const zones = { tx: $('chainTx'), space: $('chainTx'), rx: $('chainRx') };
  for (const [id, zone, name] of BLOCKS) {
    const b = document.createElement('button'), icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), label = document.createElement('span');
    b.id = `b-${id}`;
    icon.setAttribute('viewBox', '0 0 32 20');
    icon.setAttribute('aria-hidden', 'true');
    label.textContent = name;
    b.append(icon, label);
    b.dataset.zone = zone;
    b.dataset.row = `block:${id}`;
    b.addEventListener('click', () => { st().block = id; if (S.tab === 'learn') render(); else renderChain(); });
    const arrow = document.createElement('span');
    arrow.className = 'arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = id === 'sat' ? '↓' : '→';
    zones[zone].append(b);
    if (id !== 'display') zones[zone].append(arrow);
  }
  $('modcod').append(...Object.entries(MODCODS).map(([name, v]) => new Option(`${name} (${v.toFixed(1)} dB)`, name)));
  $('ratioDb').addEventListener('input', (e) => { if (S.tab !== 'learn') { S.sim.ramping = false; S.sim.rampView = false; } st().p.ratioDb = +e.target.value; settingChanged(); });
  // Normal MER is the best this link has shown, so a later fade cannot lower its own reference. Learn keeps 16 dB, so the text matches the screen.
  $('cnDb').addEventListener('input', (e) => {
    const L = st();
    L.p.cnDb = +e.target.value;
    if (S.tab !== 'learn') L.merBase = Math.max(L.merBase, L.p.cnDb);
    settingChanged();
  });
  $('modcod').addEventListener('change', (e) => { st().p.modcod = e.target.value; settingChanged(); });
  $('overlayOn').addEventListener('change', (e) => { st().p.overlayOn = e.target.checked; if (S.tab !== 'learn') S.sim.ramping = false; settingChanged(); });
  $('authOn').addEventListener('change', (e) => { st().p.authOn = e.target.checked; settingChanged(); });
  $('ramp').addEventListener('click', () => startRamp(1));
  $('rampDown').addEventListener('click', () => startRamp(-1));
  $('pause').addEventListener('click', () => { st().paused = !st().paused; if (S.tab === 'learn') render(); else syncControls(); });
  $('restart').addEventListener('click', () => {
    if (S.tab === 'learn') return;
    Object.assign(S.sim, { history: [], p: { ...DEFAULTS } });
    applyLesson(0);
  });
  // The guided card acts on the Simulator only.
  $('lessonRestart').addEventListener('click', () => { if (S.tab !== 'learn') applyLesson(S.sim.lesson); });
  $('lessonBack').addEventListener('click', () => { if (S.tab !== 'learn') applyLesson(S.sim.lesson - 1); });
  $('lessonNext').addEventListener('click', () => { if (S.tab !== 'learn') applyLesson(S.sim.lesson + 1); });
  for (const t of TABS) $(`tab-${t}`).addEventListener('click', () => show(t));
  window.addEventListener('resize', () => { renderHistory(); renderStatus(); });
}

// Only the open tab's receiver runs, so leaving a tab freezes that tab's receiver.
function loop(now) {
  if (now - S.last >= FRAME_MS) {
    const dt = Math.min(0.25, (now - S.last) / 1000), L = st(), learn = S.tab === 'learn';
    S.last = now;
    if (!L.paused) {
      L.t += dt;
      if (L.ramping) {
        L.p.ratioDb = Math.max(RAMP_BOTTOM_DB, Math.min(RAMP_TOP_DB, Math.round((L.p.ratioDb + L.rampDir * RAMP_DB_PER_S * dt) * 100) / 100));
        if (L.p.ratioDb >= RAMP_TOP_DB || L.p.ratioDb <= RAMP_BOTTOM_DB) L.ramping = false;
      }
      L.rx = stepReceiver(L.rx, L.p, dt);
      if (learn) fresh = true;
      const l = levels(L.p);
      L.history.push({ t: L.t, carrier: l.carrierEs, overlay: l.overlayEs, mer: L.lastMer ?? null, need: l.need });
      while (L.history.length && L.history[0].t < L.t - HISTORY_S) L.history.shift();
      if (learn) render(); // every frame, so the step's check sees every receiver state
      else {
        // The guided text changes only with the receiver, so a screen reader is not flooded every frame.
        if (`${L.rx.state}/${L.rx.source}` !== L.shownState) renderLesson();
        syncControls();
        renderChain();
        renderStatus();
        renderHistory();
        renderVideo();
      }
    }
  }
  requestAnimationFrame(loop);
}

const lesson = mountLearn({
  steps: STEPS, text: suite.text,
  opening: () => suite.open(null), // a new step starts with no outline, and may point at any row it shows
  active: () => S.tab === 'learn',
  apply: (setup) => { S.learn = fullSetup(setup); fresh = true; decoders.learn = createDecoder($('decoded')); },
  snapshot: () => structuredClone(S.learn),
  restore: (snap) => { S.learn = structuredClone(snap); fresh = true; decoders.learn = createDecoder($('decoded')); }, // the snapshot is taken right after apply, so it is a settled setup
  begin: (l) => { seen.clear(); shown = shownRows(STEPS, STEPS.indexOf(l)); learnStart = learnView(S.learn); render(); },
  view: () => ({ ...learnView(S.learn, learnStart, seen), stale: !fresh }),
  openTab: show,
});

wire();
S.sim.lesson = start.tab === 'simulator' ? start.lesson : 0;
applyLesson(S.sim.lesson, false);
document.body.dataset.tab = 'learn';
lesson.open(start.tab === 'learn' ? start.lesson : 0);
if (start.tab !== 'learn') show(start.tab);
requestAnimationFrame(loop);
