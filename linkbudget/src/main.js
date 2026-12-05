import { MODCODS } from '../../lib/modcods.js';
import { mountSuite, parseLesson, writeLesson } from '../../lib/suite.js';
import { CONTROLS, GROUPS } from './controls.js';
import { LESSONS } from './lessons.js';
import { backoffCurve, budget, DEFAULTS } from './model.js';
import { backoffNote, drawBackoff, drawLadder } from './plots.js';
import { budgetRows, linkState, marginClass, resultValues, stateClass } from './readouts.js';

const suite = mountSuite('linkbudget', { jumps: [['lessonBox', 'Lesson'], ['ladderBox', 'Levels'], ['resultBox', 'Result'], ['controlsStart', 'Controls']] });
const $ = (id) => document.getElementById(id);
const S = { p: { ...DEFAULTS }, lesson: 0 };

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
      input.addEventListener('input', () => { S.p[id] = +input.value; render(); });
      label.dataset.row = id;
      label.append(name, ' ', out, input);
      section.append(label);
    }
    if (title === 'Carrier') {
      const label = document.createElement('label'), select = document.createElement('select');
      select.id = 'modcod';
      select.append(...Object.entries(MODCODS).map(([name, v]) => new Option(`${name} (${v.toFixed(1)} dB)`, name)));
      select.addEventListener('change', () => { S.p.modcod = select.value; render(); });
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
  $('rMargin').className = marginClass(b);
  $('rState').textContent = linkState(b);
  $('rState').className = stateClass(b);
}

function syncControls() {
  for (const [id, , , , , unit, d] of CONTROLS) { $(id).value = S.p[id]; $(`${id}Out`).textContent = `${(+S.p[id]).toFixed(d).replace('-', '−')}${unit ? ` ${unit}` : ''}`; }
  $('modcod').value = S.p.modcod;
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

function render() {
  const b = budget(S.p), curve = backoffCurve(S.p), show = LESSONS[S.lesson].show ?? [];
  syncControls();
  drawLadder($('ladder'), b, { ring: show.filter((k) => k.startsWith('stage:')).map((k) => k.slice(6)) });
  renderTable(b);
  drawBackoff($('backoff'), b, curve);
  $('backoffNote').textContent = backoffNote(b, curve);
  renderResult(b);
  renderLesson(b);
  suite.spotlight(spotTargets(show));
}

function applyLesson(index) {
  S.lesson = index;
  writeLesson(index);
  S.p = { ...DEFAULTS, ...LESSONS[index].set };
  render();
}

buildControls();
$('lessonBack').addEventListener('click', () => applyLesson(S.lesson - 1));
$('lessonNext').addEventListener('click', () => applyLesson(S.lesson + 1));
$('reset').addEventListener('click', () => applyLesson(S.lesson));
window.addEventListener('resize', render);
applyLesson(parseLesson(location.search, LESSONS.length));
