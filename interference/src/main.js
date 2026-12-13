import { drawConstellation } from '../../lib/constellation.js';
import { mountLearn } from '../../lib/learn.js';
import { writeParts } from '../../lib/card.js';
import { ROW_NAMES } from './rownames.js';
import { startFromSearch, TABS } from './address.js';
import { lessonParams, LESSONS } from './lessons.js';
import { ANSWERS, BEACON_MHZ, CASES, DEFAULTS, EVIDENCE, evaluate, iqSamples, liveState, lockShare, MODCODS, spectrum, ticketSet, usableShare, VIEWS } from './model.js';
import { boxPlaces, num, sandboxParts, sign, siteCell, SITE_ROWS } from './readouts.js';
import { throughputMbps } from '../../lib/modcods.js';
import { createWaterfall, drawTrace, traceLabels } from './plots.js';
import { passPointer } from '../../lib/refs.js';
import { mountSuite, writeLesson } from '../../lib/suite.js';
import { fullSetup, learnView, shownRows, STEPS } from './steps.js';
import { TICKET_SHOW, ticketParts, ticketShow } from './ticket.js';

const start = startFromSearch(location.search); // read before anything rewrites the address
const suite = mountSuite('interference', { jumps: [[['learnBox', 'lessonBox'], 'Lesson'], ['siteBox', 'Sites'], ['specBox', 'Spectrum'], ['iqBox', 'IQ'], [['carrierBox', 'interfererBox', 'conditionsBox'], 'Controls']],
  names: ROW_NAMES, nameFlags: '' }); // names as the screen writes them
const $ = (id) => document.getElementById(id);
const BINS = 512, TOP_DB = 40, BOTTOM_DB = -40, FRAME_MS = 90;
const fresh = () => ({ ...DEFAULTS, interferer: { ...DEFAULTS.interferer } });
// Learn and the tool tabs each keep their own parameters, test point, polarization and pause, so nothing done in one reaches the other.
const S = { tab: 'learn', learn: fullSetup(), tool: { p: fresh(), view: 'A', pol: 'co', paused: false, t: 0, iqSite: 'A' }, lesson: 0, caseOrder: [], caseIndex: 0, picked: null, answered: null, scores: new Map(), ticketSets: new Map(), answers: new Map(), hoverX: null, last: 0, db: null, meta: null };
const st = () => (S.tab === 'learn' ? S.learn : S.tool);
const iqSite = () => (S.tab === 'learn' ? 'A' : S.tool.iqSite); // Learn's IQ plot reads Site A
const seen = new Set(); // what the learner did in this Learn step
let shown = new Set(), learnStart = null, waterfall;

function buildSites() {
  $('sites').replaceChildren(...SITE_ROWS.map((row) => {
    const tr = document.createElement('tr'), th = document.createElement('td');
    th.textContent = row.name;
    tr.dataset.row = `site:${row.key}`;
    tr.append(th, document.createElement('td'), document.createElement('td'));
    return tr;
  }));
}

function renderSites(r) {
  const L = st(), masked = S.tab === 'diagnose' && !S.answered; // Tickets are read from the analyzer until answered.
  SITE_ROWS.forEach((row, i) => {
    const tr = $('sites').children[i];
    tr.hidden = masked && !!row.secret;
    ['A', 'B'].forEach((site, n) => {
      const td = tr.children[n + 1];
      td.textContent = siteCell(row, r, site, L.t, masked);
      td.className = row.cls ? row.cls(r.sites[site], site, r, L.t) : '';
    });
  });
  const robbing = r.params.interferer.on && r.params.interferer.path === 'uplink' && r.robbedDb > 0.05 ? ` Interference is taking ${r.robbedDb.toFixed(1)} dB of output from each carrier.` : '';
  const swept = r.params.interferer.on && r.params.interferer.kind === 'swept' ? ` Above threshold ${Math.round(lockShare(r.params) * 100)}% of each sweep, usable about ${Math.round(usableShare(r.params) * 100)}% after relock time.` : '';
  $('tpNote').textContent = masked ? 'Exact levels stay hidden until you answer. Read this one from the analyzer.' : `Transponder output is ${num(-r.outputDb)} below saturation.${S.tab === 'diagnose' ? '' : robbing + swept}`;
}

function syncControls() {
  const L = st(), p = L.p, i = p.interferer;
  for (const id of ['carrierMHz', 'neighborMHz']) { $(id).value = p[id]; $(`${id}Out`).textContent = sign(p[id], 'MHz'); }
  for (const id of ['iboDb', 'rainDb', 'mispointDb']) { $(id).value = p[id]; $(`${id}Out`).textContent = num(p[id]); }
  for (const id of ['trimDb', 'neighborTrimDb']) { $(id).value = p[id]; $(`${id}Out`).textContent = sign(p[id], 'dB'); }
  for (const id of ['rsMHz', 'neighborRsMHz']) { $(id).value = p[id]; $(`${id}Out`).textContent = `${p[id].toFixed(1)} Msym/s`; }
  $('neighborOn').checked = p.neighborOn;
  $('neighborWrap').hidden = !p.neighborOn;
  $('alc').checked = p.alc;
  $('modcod').value = p.modcod;
  $('neighborModcod').value = p.neighborModcod;
  $('rateNote').textContent = `About ${throughputMbps(p.modcod, p.rsMHz).toFixed(1)} Mbit/s at ${p.rsMHz.toFixed(1)} Msym/s, before framing overhead.`;
  $('iOn').checked = i.on;
  $('iKind').value = i.kind;
  $('iPath').value = i.path;
  $('iSource').value = i.source;
  $('iSourceWrap').hidden = S.tab !== 'sandbox';
  $('icDb').value = i.icDb; $('icDbOut').textContent = `${sign(i.icDb, 'dB')}`;
  $('offsetMHz').value = i.offsetMHz; $('offsetMHzOut').textContent = sign(i.offsetMHz, 'MHz');
  for (const id of ['narrowMHz', 'bwMHz', 'wideMHz', 'spanMHz', 'sweepWidthMHz']) { $(id).value = i[id]; $(`${id}Out`).textContent = `${i[id].toFixed(1)} MHz`; }
  if (i.sweepWidthMHz === 0) $('sweepWidthMHzOut').textContent = 'Tone (0 MHz)';
  const rate = (i.sweepShape === 'saw' ? 1 : 2) * i.spanMHz / i.sweepS;
  $('sweepS').value = i.sweepS; $('sweepSOut').textContent = `${i.sweepS.toFixed(1)} s, ${rate.toFixed(1)} MHz/s`;
  $('sweepShape').value = i.sweepShape;
  $('offsetName').textContent = i.kind === 'swept' ? 'Sweep center' : 'Center';
  $('cwNote').hidden = i.kind !== 'cw';
  $('narrowWrap').hidden = i.kind !== 'narrow';
  $('bwWrap').hidden = i.kind !== 'partial';
  $('wideWrap').hidden = i.kind !== 'barrage';
  $('sweepWrap').hidden = i.kind !== 'swept';
  const diagnosing = S.tab === 'diagnose';
  $('interfererBox').hidden = diagnosing;
  $('conditionsBox').hidden = diagnosing;
  $('powerBox').hidden = diagnosing;
  $('signatureBox').hidden = diagnosing; // It would hand over the ticket answers.
  $('answerBox').hidden = !diagnosing;
  // Power experiments need the carrier levels and ALC, so they show the transmit controls too. In Learn the step's rows decide.
  $('txBox').hidden = !(S.tab === 'learn' || S.tab === 'sandbox' || (S.tab === 'experiments' && LESSONS[S.lesson].tx));
  $('sandboxReset').hidden = S.tab !== 'sandbox';
  $('pol').value = L.pol;
  $('iqSite').value = iqSite();
  $('iboDb').closest('label').hidden = diagnosing; // Its value would give away the overdrive case.
  for (const id of ['rsMHz', 'neighborRsMHz']) $(id).closest('label').hidden = S.tab === 'experiments'; // no experiment uses Symbol rate, and moving one changes the quoted readings
  $('pause').textContent = L.paused ? 'Resume' : 'Pause';
  $('pause').setAttribute('aria-pressed', L.paused);
  for (const b of $('views').children) {
    const on = b.dataset.view === L.view;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on);
  }
}

const SHARES = [['carrier', 'Your carrier', '#0f9c7e'], ['neighbor', 'Other carrier', '#5f7df0'], ['interference', 'Interference', '#d0559a'], ['noise', 'Uplink noise', '#6b7c88']];

// Built once, so an outline on an entry holds while the shares change.
function buildLegend() {
  $('powerLegend').append(...SHARES.map(([id, , color]) => {
    const span = document.createElement('span'), dot = document.createElement('i');
    dot.style.background = color;
    if (id === 'interference') span.dataset.row = 'legend:interference';
    span.append(dot, '');
    return span;
  }));
}

function renderPower(r) {
  $('powerBar').replaceChildren(...SHARES.filter(([id]) => r.shares[id] > 0.002).map(([id, name, color]) => {
    const bar = document.createElement('i');
    bar.style.cssText = `flex:${r.shares[id]};background:${color}`;
    bar.title = `${name}: ${(r.shares[id] * 100).toFixed(1)}%`;
    return bar;
  }));
  $('powerBar').setAttribute('aria-label', SHARES.map(([id, name]) => `${name} ${Math.round(r.shares[id] * 100)}%`).join(', '));
  SHARES.forEach(([id, name], i) => { $('powerLegend').children[i].lastChild.textContent = `${name} ${Math.round(r.shares[id] * 100)}%`; });
  $('powerNote').textContent = r.params.alc
    ? `ALC is on and applying ${sign(r.tp.alcDb, 'dB')} (range ±15 dB). It holds the tube’s drive constant, so a stronger input turns every signal down together.`
    : 'Fixed gain: the tube has a physical output limit. As it nears that limit, a stronger signal leaves less output for the others.';
}

function renderIq(r) {
  const at = iqSite(), iq = iqSamples(r, at);
  drawConstellation($('iq'), { samples: iq.samples, ideal: iq.ideal, label: r.params.modcod });
  const site = r.sites[at];
  // Learn's Receiver row reads Reacquiring after a swept hit, so Learn's note does too. The other tabs keep the note as it was.
  const state = S.tab === 'learn' ? liveState(r.params, at, st().t) : site.state;
  const readsHigh = iq.merDb > site.esn0 + 1 ? ' MER reads high on a poor signal, because each symbol is scored against its nearest point.' : '';
  $('iqNote').textContent = S.tab === 'diagnose' && !S.answered ? `Site ${at}: ${state}. White crosses are the ideal symbol positions.` : `Site ${at}: MER ${num(iq.merDb)}, Es/N0 ${num(site.esn0)}, ${state}. White crosses are the ideal symbol positions.${readsHigh}`;
}

// The Sandbox renders with every sweep frame, so a title that has not changed stays.
function setTitle(kind, name) {
  if ($('lessonTitle').textContent === `${kind} · ${name}`) return;
  $('lessonTitle').replaceChildren(Object.assign(document.createElement('span'), { className: 'tcard-kind', textContent: `${kind} ·` }), ` ${name}`);
}
const writeCard = ({ what, do: todo, after }) => writeParts($('lessonText'), [{ label: 'What’s happening', text: what }, { label: 'Do', text: todo }, { label: 'What you’ll see', text: after, see: true }], suite.text);

function renderLesson(r) {
  $('lessonText').setAttribute('aria-live', S.tab === 'sandbox' ? 'off' : 'polite'); // Sandbox text changes with every sweep frame.
  $('lessonNav').hidden = S.tab === 'sandbox'; // The Sandbox is one page. Reset sandbox starts it again.
  if (S.tab === 'sandbox') {
    setTitle('Sandbox', 'Build your own scenario');
    writeCard(sandboxParts(r));
    suite.related(null, false);
    return;
  }
  if (S.tab === 'experiments') {
    const l = LESSONS[S.lesson];
    setTitle('Guided experiment', l.title);
    writeCard({ what: l.what({ r }), do: l.do?.({ r }), after: l.after?.({ r }) });
    $('lessonPos').textContent = `${S.lesson + 1} of ${LESSONS.length}`;
    $('lessonBack').disabled = S.lesson === 0;
    $('lessonNext').disabled = S.lesson === LESSONS.length - 1;
    suite.related(l.see, S.lesson === LESSONS.length - 1);
    return;
  }
  suite.related(null, false);
  const c = CASES[S.caseOrder[S.caseIndex]];
  setTitle('Diagnose', `Trouble ticket ${S.caseIndex + 1}`);
  const parts = ticketParts(c, S.picked, S.answered);
  suite.allow(ticketShow(parts));
  writeCard(parts);
  const scored = [...S.scores.values()];
  const score = `${scored.filter(Boolean).length} of ${CASES.length}`;
  $('lessonPos').textContent = scored.length === CASES.length ? `Set complete: ${score}` : `${S.caseIndex + 1} of ${CASES.length}, score ${scored.filter(Boolean).length}/${scored.length}`;
  $('lessonBack').disabled = S.caseIndex === 0;
  $('lessonNext').disabled = S.caseIndex === CASES.length - 1;
  $('answers').hidden = !!S.picked && !S.answered;
  $('evidence').hidden = !S.picked || !!S.answered;
  for (const b of $('answers').children) {
    b.disabled = !!S.answered;
    b.classList.toggle('right', !!S.answered && b.dataset.answer === c.answer);
    b.classList.toggle('wrong', !!S.answered && b.dataset.answer === S.answered.cause && S.answered.cause !== c.answer);
  }
}

// Four averaged power samples give the analyzer's noisy trace.
const noisy = (clean) => clean.map((v) => {
  let sum = 0;
  for (let k = 0; k < 4; k++) sum -= Math.log(Math.max(1e-12, Math.random()));
  return v + 10 * Math.log10(sum / 4);
});

function drawFrame(addRow) {
  // The trace shows where a sweep is now. The waterfall row holds everything it crossed during the frame.
  const L = st(), s = spectrum(L.p, L.view, L.t, BINS, 26, 0, L.pol);
  S.db = noisy(s.db); S.meta = s;
  if (addRow) waterfall.push(L.p.interferer.on && L.p.interferer.kind === 'swept' ? noisy(spectrum(L.p, L.view, L.t, BINS, 26, FRAME_MS / 1000, L.pol).db) : S.db, BOTTOM_DB + 10, TOP_DB - 25);
  paint();
}

function paint() {
  if (!S.db) return;
  const L = st(), p = L.p;
  const carriers = [{ mhz: p.carrierMHz, width: p.rsMHz * 1.2, name: 'Yours', main: true }];
  if (p.neighborOn) carriers.push({ mhz: p.neighborMHz, width: p.neighborRsMHz * 1.2, name: 'Other', main: false });
  const view = { lowMHz: S.meta.lowMHz, highMHz: S.meta.highMHz, carriers, beaconMHz: L.view === 'input' ? null : BEACON_MHZ };
  drawTrace($('spectrum'), { ...view, db: S.db, centerMHz: S.meta.centerMHz, topDb: TOP_DB, bottomDb: BOTTOM_DB, hoverX: S.hoverX });
  const w = $('spectrum').clientWidth, labels = traceLabels(w, view);
  for (const mark of $('specPlot').querySelectorAll('.plotMark')) {
    const label = labels.find((l) => `label:${l.name}` === mark.dataset.row);
    mark.hidden = !label;
    if (label && w) mark.style.left = `${(label.x / w) * 100}%`;
  }
  $('specTitle').textContent = `Spectrum at ${VIEWS[L.view].name}${L.pol === 'x' ? ', opposite polarization' : ''}`;
}

// Learn shows the rows its steps have introduced.
function markRows() {
  for (const el of document.querySelectorAll('[data-row]')) el.classList.toggle('shown', shown.has(el.dataset.row));
}

function render() {
  const L = st(), r = evaluate(L.p, L.t), learn = S.tab === 'learn';
  // Every ticket keeps the room a sweep needs, so the room does not point at the swept one.
  document.body.classList.toggle('steady', S.tab === 'diagnose' || (L.p.interferer.on && L.p.interferer.kind === 'swept'));
  if (learn) markRows(); // before the draws, so a canvas Learn just showed has a size
  syncControls();
  renderSites(r);
  renderPower(r);
  renderIq(r);
  drawFrame(false);
  if (learn) {
    const v = learnView(L, learnStart, seen);
    for (const e of lesson.step.events?.(v) ?? []) seen.add(e);
    lesson.render();
    lesson.check(seen);
  } else renderLesson(r);
}

const toolState = (set, view) => {
  const base = fresh();
  S.tool = { p: { ...base, ...set, interferer: { ...base.interferer, ...set.interferer } }, view, pol: 'co', paused: false, t: 0, iqSite: S.tool.iqSite };
  waterfall.clear();
  render();
};

function placeBoxes(tab, first) {
  const { left, under } = boxPlaces(tab, first);
  $('safetyNote').before(...left.map($)); // the note ends the left column
  $('answerBox').after(...under.map($));
}

function applyLesson(i) {
  S.lesson = i;
  placeBoxes('experiments', LESSONS[i].first);
  writeLesson(i, { tab: 'experiments' });
  S.tool.iqSite = 'A'; // Experiment 7 asks the learner to switch to Site B.
  suite.open(LESSONS[i].show); // the rows this experiment's text may point at
  toolState(lessonParams(i), LESSONS[i].view);
}

function applyCase(i) {
  S.caseIndex = i;
  // Going back shows the same ticket and its latest answer. The score counts the first answer, so after a Restart the two can differ.
  S.answered = S.answers.get(i) ?? null;
  S.picked = S.answered?.cause ?? null;
  const c = CASES[S.caseOrder[i]];
  if (!S.ticketSets.has(i)) S.ticketSets.set(i, ticketSet(c));
  suite.open(TICKET_SHOW); // the same rows for every ticket, so nothing shaded points at the answer
  toolState(S.ticketSets.get(i), 'A');
}

// The same ticket, opened again. The score keeps the first answer, because the learner has read the reason.
function restartCase() {
  S.answers.delete(S.caseIndex);
  applyCase(S.caseIndex);
}

const applySandbox = () => { suite.open(null); toolState({ interferer: { on: true } }, 'A'); };

const writeTab = (t) => history.replaceState(null, '', `?tab=${t}`);

// Learn comes back as the learner left it. Each tool tab resets on entry.
function show(t) {
  if (t === S.tab) return;
  S.tab = t;
  document.body.dataset.tab = t;
  placeBoxes(t);
  for (const x of TABS) $(`tab-${x}`).setAttribute('aria-pressed', String(x === t));
  suite.related(null, false);
  if (t === 'learn') { suite.open(null); writeLesson(lesson.i); waterfall.clear(); render(); return; }
  if (t === 'experiments') { applyLesson(S.lesson); return; }
  writeTab(t);
  if (t === 'sandbox') { applySandbox(); return; }
  S.scores = new Map();
  S.ticketSets = new Map();
  S.answers = new Map();
  S.caseOrder = CASES.map((_, i) => i);
  for (let i = S.caseOrder.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [S.caseOrder[i], S.caseOrder[j]] = [S.caseOrder[j], S.caseOrder[i]];
  }
  applyCase(0);
}

function wire() {
  for (const id of ['modcod', 'neighborModcod']) $(id).append(...Object.entries(MODCODS).map(([name, v]) => new Option(`${name} (${v.toFixed(1)} dB)`, name)));
  $('views').append(...Object.entries(VIEWS).map(([id, v]) => {
    const b = document.createElement('button');
    b.dataset.view = id;
    b.dataset.row = `view:${id}`;
    b.textContent = v.name;
    b.addEventListener('click', () => { st().view = id; waterfall.clear(); render(); });
    return b;
  }));
  $('answers').append(...Object.entries(ANSWERS).map(([id, text]) => {
    const b = document.createElement('button');
    b.dataset.answer = id;
    b.textContent = text;
    b.addEventListener('click', () => { S.picked = id; render(); });
    return b;
  }));
  $('evidence').append(...Object.entries(EVIDENCE).map(([id, text]) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.addEventListener('click', () => {
      const c = CASES[S.caseOrder[S.caseIndex]];
      S.answered = { cause: S.picked, evidence: id };
      S.answers.set(S.caseIndex, S.answered);
      if (!S.scores.has(S.caseIndex)) S.scores.set(S.caseIndex, S.picked === c.answer && id === c.evidence);
      render();
    });
    return b;
  }));
  for (const id of ['carrierMHz', 'iboDb', 'rainDb', 'mispointDb', 'rsMHz', 'trimDb', 'neighborMHz', 'neighborRsMHz', 'neighborTrimDb']) $(id).addEventListener('input', (e) => { st().p[id] = +e.target.value; render(); });
  for (const id of ['modcod', 'neighborModcod']) $(id).addEventListener('change', (e) => { st().p[id] = e.target.value; render(); });
  for (const id of ['neighborOn', 'alc']) $(id).addEventListener('change', (e) => { st().p[id] = e.target.checked; render(); });
  const setI = (key, value) => { st().p.interferer[key] = value; render(); };
  $('iOn').addEventListener('change', (e) => setI('on', e.target.checked));
  $('iKind').addEventListener('change', (e) => setI('kind', e.target.value));
  $('iPath').addEventListener('change', (e) => setI('path', e.target.value));
  $('iSource').addEventListener('change', (e) => setI('source', e.target.value));
  for (const key of ['icDb', 'offsetMHz', 'narrowMHz', 'bwMHz', 'wideMHz', 'spanMHz', 'sweepWidthMHz', 'sweepS']) $(key).addEventListener('input', (e) => setI(key, +e.target.value));
  $('sweepShape').addEventListener('change', (e) => setI('sweepShape', e.target.value));
  $('iqSite').addEventListener('change', (e) => { S.tool.iqSite = e.target.value; render(); });
  $('pol').addEventListener('change', (e) => { st().pol = e.target.value; waterfall.clear(); render(); });
  $('pause').addEventListener('click', () => { st().paused = !st().paused; render(); });
  $('sandboxReset').addEventListener('click', applySandbox);
  for (const t of TABS) $(`tab-${t}`).addEventListener('click', () => show(t));
  $('lessonRestart').addEventListener('click', () => (S.tab === 'experiments' ? applyLesson(S.lesson) : restartCase()));
  $('lessonBack').addEventListener('click', () => (S.tab === 'experiments' ? applyLesson(S.lesson - 1) : applyCase(S.caseIndex - 1)));
  $('lessonNext').addEventListener('click', () => (S.tab === 'experiments' ? applyLesson(S.lesson + 1) : applyCase(S.caseIndex + 1)));
  const canvas = $('spectrum');
  for (const type of ['pointerdown', 'pointermove']) canvas.addEventListener(type, (e) => { S.hoverX = e.clientX - canvas.getBoundingClientRect().left; paint(); });
  passPointer(canvas, $('specPlot'));
  canvas.addEventListener('pointerleave', () => { S.hoverX = null; paint(); });
  window.addEventListener('resize', () => { paint(); renderIq(evaluate(st().p, st().t)); });
}

function loop(now) {
  const L = st();
  if (!L.paused && now - S.last >= FRAME_MS) {
    L.t += Math.min(0.25, (now - S.last) / 1000);
    S.last = now;
    const r = evaluate(L.p, L.t);
    if (L.p.interferer.on && L.p.interferer.kind === 'swept') {
      renderSites(r);
      if (S.tab === 'sandbox') renderLesson(r);
      if (S.tab === 'learn') { lesson.render(); lesson.check(seen); }
    }
    renderIq(r);
    drawFrame(true);
  }
  requestAnimationFrame(loop);
}

const lesson = mountLearn({
  steps: STEPS, text: suite.text,
  opening: () => suite.open(null), // a new step starts with no outline, and may point at any row it shows
  active: () => S.tab === 'learn',
  apply: (setup) => { S.learn = fullSetup(setup); },
  snapshot: () => structuredClone(S.learn),
  restore: (snap) => { S.learn = structuredClone(snap); },
  begin: (l) => { seen.clear(); shown = shownRows(STEPS, STEPS.indexOf(l)); learnStart = learnView(S.learn); waterfall.clear(); render(); },
  view: () => learnView(S.learn, learnStart, seen),
  openTab: show,
});

buildSites();
buildLegend();
waterfall = createWaterfall($('waterfall'), BINS);
wire();
S.lesson = start.tab === 'experiments' ? start.lesson : 0;
document.body.dataset.tab = 'learn';
placeBoxes('learn');
lesson.open(start.tab === 'learn' ? start.lesson : 0);
if (start.tab !== 'learn') show(start.tab);
requestAnimationFrame(loop);
