import { mountLearn, rowEls } from '../../lib/learn.js';
import { ROW_NAMES } from './rownames.js';
import { MODCODS } from '../../lib/modcods.js';
import { mountSuite, writeLesson } from '../../lib/suite.js';
import { startFromSearch, TABS } from './address.js';
import { CONTROLS, GROUPS } from './controls.js';
import { hidesRinged, LESSONS } from './lessons.js';
import { backoffCurve, budget, DEFAULTS } from './model.js';
import { backoffNote, drawBackoff, drawLadder } from './plots.js';
import { budgetRows, linkState, marginClass, resultValues, stateClass } from './readouts.js';
import { fullSetup, LEARN_BASE, learnView, noteChange, shownRows, STEPS } from './steps.js';

const start = startFromSearch(location.search); // read before anything rewrites the address
const suite = mountSuite('linkbudget', { jumps: [[['learnBox', 'lessonBox'], 'Lesson'], ['ladderBox', 'Levels'], ['resultBox', 'Result'], ['controlsStart', 'Controls']] });
const $ = (id) => document.getElementById(id);
// Learn and the Calculator each keep their own parameters, so nothing done in one tab reaches the other.
const S = { tab: 'learn', learn: { ...LEARN_BASE }, calc: { ...DEFAULTS }, lesson: 0 };
const params = () => (S.tab === 'learn' ? S.learn : S.calc);
const seen = new Set(); // what the learner did in this Learn step
let shown = new Set(), learnStart = null;

function buildControls() {
  GROUPS.forEach(([title, list], index) => {
    const section = document.createElement('section'), h = document.createElement('h2');
    if (index === 0) section.id = 'controlsStart';
    h.textContent = title;
    section.append(h);
    for (const [id, name, min, max, step] of list) {
      const label = document.createElement('label'), out = document.createElement('output'), input = document.createElement('input');
      out.id = `${id}Out`;
      Object.assign(input, { id, type: 'range', min, max, step });
      input.addEventListener('input', () => { params()[id] = +input.value; if (S.tab === 'learn') noteChange(seen, id); render(); });
      label.dataset.row = id;
      label.append(name, ' ', out, input);
      section.append(label);
    }
    if (title === 'Carrier') {
      const label = document.createElement('label'), select = document.createElement('select');
      select.id = 'modcod';
      select.append(...Object.entries(MODCODS).map(([name, v]) => new Option(`${name} (${v.toFixed(1)} dB)`, name)));
      select.addEventListener('change', () => { params().modcod = select.value; if (S.tab === 'learn') noteChange(seen, 'modcod'); render(); });
      label.dataset.row = 'modcod';
      label.append('MODCOD', select);
      section.append(label);
    }
    $('controls').append(section);
  });
}

function renderTable(b) {
  $('table').replaceChildren(...budgetRows(b).map(({ key, name, value, strong }) => {
    const tr = document.createElement('tr'), a = document.createElement('td'), v = document.createElement('td');
    a.textContent = name;
    v.textContent = value;
    if (strong) tr.className = 'strong';
    tr.dataset.row = `row:${key}`;
    tr.append(a, v);
    return tr;
  }));
}

function renderResult(b) {
  for (const [id, text] of Object.entries(resultValues(b))) $(id).textContent = text;
  // Toggled, not assigned: Learn's "shown" class lives on the same elements.
  for (const [id, tone] of [['rMargin', marginClass(b)], ['rState', stateClass(b)]]) for (const c of ['good', 'warn', 'bad']) $(id).classList.toggle(c, c === tone);
  $('rState').textContent = linkState(b);
}

function syncControls(p) {
  for (const [id, , , , , unit, d] of CONTROLS) { $(id).value = p[id]; $(`${id}Out`).textContent = `${(+p[id]).toFixed(d).replace('-', '−')}${unit ? ` ${unit}` : ''}`; }
  $('modcod').value = p.modcod;
}

function renderLesson(b) {
  const lesson = LESSONS[S.lesson];
  $('lessonTitle').textContent = lesson.title;
  suite.text($('lessonText'), lesson.text({ b }));
  $('lessonPos').textContent = `${S.lesson + 1} of ${LESSONS.length}`;
  $('lessonBack').disabled = S.lesson === 0;
  $('lessonNext').disabled = S.lesson === LESSONS.length - 1;
  suite.related(lesson.see, S.lesson === LESSONS.length - 1);
}

// Table rows are named by key, and chart points ("stage:") are ringed in drawLadder instead.
const spotTargets = (keys = []) => keys.filter((k) => !k.startsWith('stage:'))
  .map((k) => (k.startsWith('row:') ? $('table').querySelector(`[data-row="${k}"]`) : k));
const stages = (names) => names.filter((k) => k.startsWith('stage:')).map((k) => k.slice(6));

// Learn shows the rows its steps have introduced.
function markRows() {
  for (const el of document.querySelectorAll('[data-row]')) el.classList.toggle('shown', shown.has(el.dataset.row));
}

function render() {
  const p = params(), b = budget(p), curve = backoffCurve(p), learn = S.tab === 'learn', show = LESSONS[S.lesson].show ?? [];
  if (learn) markRows(); // before the draws, so a canvas Learn just showed has a size
  $('legendRinged').hidden = !learn && hidesRinged(show); // Learn's own step rule covers the Learn tab
  syncControls(p);
  drawLadder($('ladder'), b, learn ? { stages: new Set(stages([...shown])), noise: shown.has('ladder:noise'), ring: stages(lesson.step.show) } : { ring: stages(show) });
  renderTable(b);
  if (learn) markRows(); // renderTable built new rows
  drawBackoff($('backoff'), b, curve);
  $('backoffNote').textContent = backoffNote(b, curve);
  renderResult(b);
  if (learn) {
    const v = learnView(p, learnStart);
    for (const e of lesson.step.events?.(v) ?? []) seen.add(e);
    lesson.render();
    lesson.check(seen);
  } else {
    renderLesson(b);
    suite.spotlight(spotTargets(show));
  }
}

function applyLesson(index) {
  S.lesson = index;
  writeLesson(index, { tab: 'calculator' });
  S.calc = { ...DEFAULTS, ...LESSONS[index].set };
  render();
}

// Each tab comes back as the learner left it: no setup is applied again.
function show(t) {
  if (t === S.tab) return;
  S.tab = t;
  document.body.dataset.tab = t;
  for (const x of TABS) $(`tab-${x}`).setAttribute('aria-pressed', String(x === t));
  suite.spotlight();
  suite.related(null, false);
  if (t === 'learn') writeLesson(lesson.i); else writeLesson(S.lesson, { tab: 'calculator' });
  render();
}

const lesson = mountLearn({
  steps: STEPS, text: suite.text,
  names: ROW_NAMES, nameFlags: '', spot: (rows) => suite.spotlight(rowEls(rows)), // box what the step names
  active: () => S.tab === 'learn',
  apply: (setup) => { S.learn = fullSetup(setup); },
  snapshot: () => structuredClone(S.learn),
  restore: (snap) => { S.learn = structuredClone(snap); },
  begin: (l) => { seen.clear(); shown = shownRows(STEPS, STEPS.indexOf(l)); learnStart = learnView(S.learn); render(); },
  view: () => learnView(S.learn, learnStart),
  openTab: show,
});

buildControls();
for (const t of TABS) $(`tab-${t}`).addEventListener('click', () => show(t));
$('lessonBack').addEventListener('click', () => applyLesson(S.lesson - 1));
$('lessonNext').addEventListener('click', () => applyLesson(S.lesson + 1));
$('reset').addEventListener('click', () => applyLesson(S.lesson));
window.addEventListener('resize', render);
S.lesson = start.tab === 'calculator' ? start.lesson : 0;
S.calc = { ...DEFAULTS, ...LESSONS[S.lesson].set };
document.body.dataset.tab = 'learn';
lesson.open(start.tab === 'learn' ? start.lesson : 0);
if (start.tab === 'calculator') show('calculator');
