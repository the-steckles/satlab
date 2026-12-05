import { drawConstellation } from '../../lib/constellation.js';
import { LESSONS, rampCaption } from './lessons.js';
import { createReceiver, DEFAULTS, iqSamples, isDecoding, levels, MODCODS, monitor, NORMAL_MER_DB, settle, STATES, stepReceiver, videoState } from './model.js';
import { drawHistory, HISTORY_S } from './plots.js';
import { alertLine, BLOCKS, blockHealth, blockNote, iqLabel, num, tracking } from './readouts.js';
import { createDecoder, drawSource } from './video.js';
import { mountSuite, parseLesson, writeLesson } from '../../lib/suite.js';

const suite = mountSuite('dvbs2', { jumps: [['lessonBox', 'Lesson'], ['videoRow', 'Video'], ['controlBox', 'Controls']], action: { id: 'ramp', label: 'Ramp' } });
const $ = (id) => document.getElementById(id);
const FRAME_MS = 80, RAMP_DB_PER_S = 1.5, RAMP_TOP_DB = 12, RAMP_BOTTOM_DB = -25;
const S = { merBase: NORMAL_MER_DB, p: { ...DEFAULTS }, rx: createReceiver(), lesson: 0, block: 'demod', t: 0, last: 0, paused: false, ramping: false, rampDir: 1, rampView: false, lastMer: null, shownState: '', history: [] };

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
  if (id === 'demod') return ['searching', 'lost'].includes(S.rx.state) ? '<path d="M16 2v16M6 10h20" class="faint"/><circle cx="16" cy="10" r="7"/>' : `<path d="M16 2v16M6 10h20" class="faint"/>${dots(7, 8)}`;
  if (id === 'decoder') return isDecoding(S.rx) ? '<rect x="2" y="3" width="28" height="14" class="faint"/><path d="M10 10l4 4 8-8"/>' : '<rect x="2" y="3" width="28" height="14" class="faint"/><path d="M11 5l10 10M21 5 11 15"/>';
  return ICONS[id];
};

function renderChain() {
  let broken = false;
  for (const [id, zone] of BLOCKS) {
    const b = $(`b-${id}`), health = blockHealth(id, zone, S.rx, S.p), icon = liveIcon(id);
    b.dataset.health = health;
    b.classList.toggle('active', id === S.block);
    b.setAttribute('aria-pressed', id === S.block);
    if (b.dataset.icon !== icon) { b.firstChild.innerHTML = icon; b.dataset.icon = icon; }
    // Once a block fails, nothing usable flows on, so every arrow after it is drawn broken.
    broken ||= health === 'bad';
    b.nextElementSibling?.classList.toggle('broken', broken);
  }
  $('b-sat').style.setProperty('--overlayWidth', S.p.overlayOn ? `${1 + Math.max(0, Math.min(3, (S.p.ratioDb + 25) / 12))}px` : '0px');
  $('blockNote').textContent = blockNote(S.block);
}

const renderHistory = () => drawHistory($('history'), S.history, S.t);

function renderStatus() {
  const l = levels(S.p), iq = iqSamples(S.p, S.rx), m = monitor(S.p, S.rx, iq.merDb, S.merBase), decoded = isDecoding(S.rx), onOverlay = S.rx.source === 'overlay';
  drawConstellation($('iq'), { samples: iq.samples, ideal: iq.ideal, color: decoded && onOverlay ? '#e27ab5' : '#4fe0c0', label: iqLabel(S.rx) });
  $('rxState').textContent = STATES[S.rx.state];
  $('rxState').dataset.health = S.rx.state === 'locked' ? (S.rx.source === 'overlay' ? 'taken' : 'ok') : S.rx.state === 'degraded' || S.rx.state === 'fecLock' ? 'warn' : 'bad';
  $('rxSource').textContent = tracking(S.rx);
  $('trueSource').textContent = S.rx.source === null ? 'None' : onOverlay ? 'Overlay' : 'Carrier';
  S.lastMer = iq.merDb;
  $('mer').textContent = num(iq.merDb);
  $('monMer').textContent = iq.merDb === null ? 'no lock' : `${num(iq.merDb)} (normal ${num(S.merBase)})`;
  $('monCarrier').textContent = `${m.carrierChangeDb > -0.05 ? '0.0' : num(m.carrierChangeDb, '').trim()} dB`;
  $('esCarrier').textContent = num(l.carrierEs);
  $('esOverlay').textContent = S.p.overlayOn ? num(l.overlayEs) : '–';
  $('esNeed').textContent = num(l.need);
  $('monLevel').textContent = `+${l.totalDb.toFixed(1)} dB${m.levelAlarm ? ' ⚠' : ''}`;
  $('monId').textContent = `${m.serviceId}${m.idAlarm ? ' ⚠' : ''}`;
  $('monAuth').textContent = m.authResult;
  $('monAlert').textContent = alertLine(S.p, S.rx, iq.merDb, S.merBase);
}

function renderLesson() {
  const lesson = LESSONS[S.lesson];
  S.shownState = `${S.rx.state}/${S.rx.source}`;
  $('lessonTitle').textContent = S.rampView ? 'Overlay ramp' : lesson.title;
  suite.text($('lessonText'), S.rampView ? rampCaption(S.rx, S.p.authOn) : lesson.text({ p: S.p, l: levels(S.p), rx: S.rx }));
  $('lessonPos').textContent = `${S.lesson + 1} of ${LESSONS.length}`;
  $('lessonBack').disabled = S.lesson === 0;
  $('lessonNext').disabled = S.lesson === LESSONS.length - 1;
  suite.related(S.rampView ? null : lesson.see, !S.rampView && S.lesson === LESSONS.length - 1);
  suite.spotlight(S.rampView ? ['iq', 'decoded', 'rxState'] : lesson.show); // Ramp captions describe the receiver.
}

function syncControls() {
  $('ratioDb').value = S.p.ratioDb;
  $('ratioDbOut').textContent = `${S.p.ratioDb > 0 ? '+' : ''}${num(S.p.ratioDb)}`;
  $('cnDb').value = S.p.cnDb;
  $('cnDbOut').textContent = num(S.p.cnDb);
  $('modcod').value = S.p.modcod;
  $('overlayOn').checked = S.p.overlayOn;
  $('authOn').checked = S.p.authOn;
  $('ratioDb').disabled = !S.p.overlayOn;
  $('ramp').textContent = S.ramping && S.rampDir > 0 ? 'Stop ramp' : 'Ramp up';
  $('ramp').setAttribute('aria-pressed', S.ramping && S.rampDir > 0);
  $('rampDown').textContent = S.ramping && S.rampDir < 0 ? 'Stop ramp' : 'Ramp down';
  $('rampDown').setAttribute('aria-pressed', S.ramping && S.rampDir < 0);
  $('pause').textContent = S.paused ? 'Resume' : 'Pause';
  $('pause').setAttribute('aria-pressed', S.paused);
}

const sourceCarrier = $('srcCarrier').getContext('2d'), sourceOverlay = $('srcOverlay').getContext('2d');
const decode = createDecoder($('decoded'));

function renderVideo() {
  drawSource(sourceCarrier, $('srcCarrier').width, $('srcCarrier').height, 'carrier', S.t);
  if (S.p.overlayOn) drawSource(sourceOverlay, $('srcOverlay').width, $('srcOverlay').height, 'overlay', S.t);
  else { sourceOverlay.fillStyle = '#0a0f14'; sourceOverlay.fillRect(0, 0, $('srcOverlay').width, $('srcOverlay').height); }
  decode(videoState(S.rx, S.p), S.t);
}

function renderAll() {
  syncControls();
  renderChain();
  renderStatus();
  renderLesson();
  renderHistory();
  renderVideo();
}

function applyLesson(index) {
  S.lesson = index;
  writeLesson(index);
  S.ramping = false;
  S.rampView = false;
  for (let i = 0; i <= index; i++) Object.assign(S.p, LESSONS[i].set);
  // A step that needs its own MODCOD borrows it, and the learner's choice comes back afterward.
  if (S.kept && !LESSONS[index].only) { Object.assign(S.p, S.kept); S.kept = null; }
  if (LESSONS[index].only) { S.kept ??= { modcod: S.p.modcod, cnDb: S.p.cnDb }; Object.assign(S.p, LESSONS[index].only); }
  S.rx = settle(S.p, LESSONS[index].peakDb);
  renderAll();
}

// While paused the loop is idle, so a changed setting has to redraw the display itself.
function settingChanged() {
  syncControls();
  renderLesson();
  if (!S.paused) return;
  renderChain();
  renderStatus();
  renderHistory();
  renderVideo();
}

function startRamp(dir) {
  S.ramping = !(S.ramping && S.rampDir === dir);
  S.rampDir = dir;
  if (S.ramping) {
    S.rampView = true;
    S.p.overlayOn = true;
    S.paused = false;
    if (dir > 0 && S.p.ratioDb >= RAMP_TOP_DB) { S.p.ratioDb = RAMP_BOTTOM_DB; S.rx = createReceiver(); }
    if (dir < 0 && S.p.ratioDb <= RAMP_BOTTOM_DB) S.ramping = false;
  }
  syncControls();
  renderLesson();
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
    b.addEventListener('click', () => { S.block = id; renderChain(); });
    const arrow = document.createElement('span');
    arrow.className = 'arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = id === 'sat' ? '↓' : '→';
    zones[zone].append(b);
    if (id !== 'display') zones[zone].append(arrow);
  }
  $('modcod').append(...Object.entries(MODCODS).map(([name, v]) => new Option(`${name} (${v.toFixed(1)} dB)`, name)));
  $('ratioDb').addEventListener('input', (e) => { S.ramping = false; S.rampView = false; S.p.ratioDb = +e.target.value; settingChanged(); });
  // Normal MER is the best this link has shown, so a later fade cannot lower its own reference.
  $('cnDb').addEventListener('input', (e) => { S.p.cnDb = +e.target.value; S.merBase = Math.max(S.merBase, S.p.cnDb); if (S.kept) S.kept.cnDb = S.p.cnDb; settingChanged(); });
  $('modcod').addEventListener('change', (e) => { S.p.modcod = e.target.value; if (S.kept) S.kept.modcod = S.p.modcod; settingChanged(); });
  $('overlayOn').addEventListener('change', (e) => { S.p.overlayOn = e.target.checked; S.ramping = false; settingChanged(); });
  $('authOn').addEventListener('change', (e) => { S.p.authOn = e.target.checked; settingChanged(); });
  $('ramp').addEventListener('click', () => startRamp(1));
  $('rampDown').addEventListener('click', () => startRamp(-1));
  $('pause').addEventListener('click', () => { S.paused = !S.paused; syncControls(); });
  $('restart').addEventListener('click', () => { S.kept = null; S.merBase = NORMAL_MER_DB; S.history = []; S.p = { ...DEFAULTS }; applyLesson(0); });
  $('lessonBack').addEventListener('click', () => applyLesson(S.lesson - 1));
  $('lessonNext').addEventListener('click', () => applyLesson(S.lesson + 1));
  window.addEventListener('resize', () => { renderHistory(); renderStatus(); });
}

function loop(now) {
  if (now - S.last >= FRAME_MS) {
    const dt = Math.min(0.25, (now - S.last) / 1000);
    S.last = now;
    if (!S.paused) {
      S.t += dt;
      if (S.ramping) {
        S.p.ratioDb = Math.max(RAMP_BOTTOM_DB, Math.min(RAMP_TOP_DB, Math.round((S.p.ratioDb + S.rampDir * RAMP_DB_PER_S * dt) * 100) / 100));
        if (S.p.ratioDb >= RAMP_TOP_DB || S.p.ratioDb <= RAMP_BOTTOM_DB) S.ramping = false;
      }
      S.rx = stepReceiver(S.rx, S.p, dt);
      if (`${S.rx.state}/${S.rx.source}` !== S.shownState) renderLesson();
      const l = levels(S.p);
      S.history.push({ t: S.t, carrier: l.carrierEs, overlay: l.overlayEs, mer: S.lastMer, need: l.need });
      while (S.history.length && S.history[0].t < S.t - HISTORY_S) S.history.shift();
      syncControls();
      renderChain();
      renderStatus();
      renderHistory();
      renderVideo();
    }
  }
  requestAnimationFrame(loop);
}

wire();
applyLesson(parseLesson(location.search, LESSONS.length));
requestAnimationFrame(loop);
