import { mountLearn } from '../../lib/learn.js';
import { writeParts } from '../../lib/card.js';
import { ROW_NAMES } from './rownames.js';
import { MODCODS } from '../../lib/modcods.js';
import { mountSuite, writeLesson } from '../../lib/suite.js';
import { startFromSearch, TABS } from './address.js';
import { CONTROLS, GROUPS } from './controls.js';
import { LESSONS } from './lessons.js';
import { backoffCurve, budget, DEFAULTS } from './model.js';
import { backoffNote, drawBackoff, drawLadder, LADDER_STAGES, ladderSpots } from './plots.js';
import { budgetRows, linkState, marginClass, resultValues, stateClass } from './readouts.js';
import { fullSetup, LEARN_BASE, learnView, noteChange, shownRows, STEPS } from './steps.js';

const start = startFromSearch(location.search); // read before anything rewrites the address
const suite = mountSuite('linkbudget', { jumps: [[['learnBox', 'lessonBox'], 'Lesson'], ['ladderBox', 'Levels'], ['resultBox', 'Result'], ['controlsStart', 'Controls']],
  names: ROW_NAMES, nameFlags: '' }); // names as the screen writes them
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
    section.dataset.row = `box:${title}`;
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

function budgetTr({ key, name, strong }) {
  const tr = document.createElement('tr'), a = document.createElement('td');
  a.textContent = name;
  if (strong) tr.className = 'strong';
  tr.dataset.row = `row:${key}`;
  tr.append(a, document.createElement('td'));
  return tr;
}

// A row already in the table stays the same element, so an outline on the row holds while the learner moves a slider.
function renderTable(b) {
  const old = new Map([...$('table').children].map((tr) => [tr.dataset.row, tr]));
  const rows = budgetRows(b).map((r) => { const tr = old.get(`row:${r.key}`) ?? budgetTr(r); tr.lastChild.textContent = r.value; return tr; });
  if (rows.length !== old.size || rows.some((tr, i) => tr !== $('table').children[i])) $('table').replaceChildren(...rows);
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
  $('lessonTitle').replaceChildren(Object.assign(document.createElement('span'), { className: 'tcard-kind', textContent: 'Guided experiment ·' }), ` ${lesson.title}`);
  writeParts($('lessonText'), [{ label: 'What’s happening', text: lesson.what({ b }) }, { label: 'Do', text: lesson.do?.({ b }) },
    { label: 'What you’ll see', text: lesson.after?.({ b }), see: true }], suite.text);
  $('lessonPos').textContent = `${S.lesson + 1} of ${LESSONS.length}`;
  $('lessonBack').disabled = S.lesson === 0;
  $('lessonNext').disabled = S.lesson === LESSONS.length - 1;
  suite.related(lesson.see, S.lesson === LESSONS.length - 1);
}

// One target over each point of the level diagram, for the words that name the point.
function buildMarks() {
  for (const name of LADDER_STAGES) {
    const mark = document.createElement('div');
    mark.classList.add('plotMark');
    mark.dataset.row = `stage:${name}`;
    $('ladderMarks').append(mark);
  }
}

function placeMarks(b) {
  const { clientWidth: w, clientHeight: h } = $('ladder');
  if (w) ladderSpots(w, h, b).forEach(({ x, y }, i) => { $('ladderMarks').children[i].style.cssText = `left:${(x / w) * 100}%;top:${y}px`; });
}

// Learn shows the rows its steps have introduced.
function markRows() {
  for (const el of document.querySelectorAll('[data-row]')) el.classList.toggle('shown', shown.has(el.dataset.row));
}

function render() {
  const p = params(), b = budget(p), curve = backoffCurve(p), learn = S.tab === 'learn';
  if (learn) markRows(); // before the draws, so a canvas Learn just showed has a size
  syncControls(p);
  drawLadder($('ladder'), b, learn ? { stages: new Set(LADDER_STAGES.filter((s) => shown.has(`stage:${s}`))), noise: shown.has('ladder:noise') } : {});
  placeMarks(b);
  renderTable(b);
  if (learn) markRows(); // renderTable may have built new rows
  drawBackoff($('backoff'), b, curve);
  $('backoffNote').textContent = backoffNote(b, curve);
  renderResult(b);
  if (learn) {
    const v = learnView(p, learnStart);
    for (const e of lesson.step.events?.(v) ?? []) seen.add(e);
    lesson.render();
    lesson.check(seen);
  } else renderLesson(b);
}

function applyLesson(index) {
  S.lesson = index;
  writeLesson(index, { tab: 'calculator' });
  S.calc = { ...DEFAULTS, ...LESSONS[index].set };
  suite.open(LESSONS[index].show); // the rows this experiment's text may point at
  render();
}

// Each tab comes back as the learner left it: no setup is applied again.
function show(t) {
  if (t === S.tab) return;
  S.tab = t;
  document.body.dataset.tab = t;
  for (const x of TABS) $(`tab-${x}`).setAttribute('aria-pressed', String(x === t));
  suite.open(t === 'learn' ? null : LESSONS[S.lesson].show);
  suite.related(null, false);
  if (t === 'learn') writeLesson(lesson.i); else writeLesson(S.lesson, { tab: 'calculator' });
  render();
}

const lesson = mountLearn({
  steps: STEPS, text: suite.text,
  opening: () => suite.open(null), // a new step starts with no outline, and may point at any row it shows
  active: () => S.tab === 'learn',
  apply: (setup) => { S.learn = fullSetup(setup); },
  snapshot: () => structuredClone(S.learn),
  restore: (snap) => { S.learn = structuredClone(snap); },
  begin: (l) => { seen.clear(); shown = shownRows(STEPS, STEPS.indexOf(l)); learnStart = learnView(S.learn); render(); },
  view: () => learnView(S.learn, learnStart),
  openTab: show,
});

buildControls();
buildMarks();
for (const t of TABS) $(`tab-${t}`).addEventListener('click', () => show(t));
$('lessonBack').addEventListener('click', () => applyLesson(S.lesson - 1));
$('lessonNext').addEventListener('click', () => applyLesson(S.lesson + 1));
$('lessonRestart').addEventListener('click', () => applyLesson(S.lesson));
$('reset').addEventListener('click', () => applyLesson(S.lesson));
window.addEventListener('resize', render);
S.lesson = start.tab === 'calculator' ? start.lesson : 0;
S.calc = { ...DEFAULTS, ...LESSONS[S.lesson].set };
document.body.dataset.tab = 'learn';
lesson.open(start.tab === 'learn' ? start.lesson : 0);
if (start.tab === 'calculator') show('calculator');
