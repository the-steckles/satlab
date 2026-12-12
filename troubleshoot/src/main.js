import { mountLearn } from '../../lib/learn.js';
import { writeParts } from '../../lib/card.js';
import { ROW_NAMES } from './rownames.js';
import { MODCODS } from '../../lib/modcods.js';
import { mountSuite, writeLesson } from '../../lib/suite.js';
import { startFromSearch, TABS } from './address.js';
import { advance, ALL_FILLED, buildReport, CHECKS, copiedNote, ESCALATION, firstFault, LEARN_SIGNALS, modemState, parseEntry, REJECTED, REPORT_EXAMPLE, REPORT_FIELDS, reportProblems, STATE_NAMES, TICKET_SHOW, ticketParts, ticketVerdict, TICKETS } from './model.js';
import { drawAnalyzer, searchMarks } from './plots.js';
import { eventsOf, fullSetup, learnView, shownRows, STEPS } from './steps.js';

const start = startFromSearch(location.search); // read before anything rewrites the address
const suite = mountSuite('troubleshoot', { jumps: [[['learnBox', 'lessonBox'], 'Lesson'], ['specBox', 'Analyzer'], ['modemBox', 'Modem'], ['checkBox', 'Checklist']],
  names: ROW_NAMES, nameFlags: '' }); // names as the screen writes them
const $ = (id) => document.getElementById(id);
// Tickets keep the top-level keys. Learn keeps its own settings, diagnosis, freeze, cleared record and report values, and the report tab its own values, so nothing crosses between tabs.
const S = { tab: 'learn', ticket: 0, cfg: null, diagnosis: '', diagnosisFrozen: false, hint: false, solved: new Set(), failing: null, cleared: {}, learn: fullSetup(), report: {} };
const st = () => (S.tab === 'learn' ? S.learn : S);
const sigNow = () => (S.tab === 'learn' ? LEARN_SIGNALS[S.learn.sig] : TICKETS[S.ticket].signal);
// The 18 report inputs are shared by Learn and the report tab, so each tab keeps its values and the inputs show the open tab's.
const fieldsOf = () => (S.tab === 'learn' ? S.learn.report : S.report);
const seen = new Set(); // what the learner did in this Learn step
let shown = new Set(), learnStart = null, sentModcod = null; // the MODCOD last written into Ask for MODCOD
// A step, a ticket or a tab opens: Ask for MODCOD takes the open MODCOD again, and no rejected-entry line stays.
const fresh = () => { sentModcod = null; for (const id of ['freqMHz', 'rsMsps']) $(`${id}Note`).textContent = ''; };

// The modem, the measurements, the checklist and the analyzer, shared by Learn and Tickets.
function renderModemView(sig, cfg, diagnosis, frozen, hint) {
  const r = modemState(cfg, sig);
  $('diagnosis').value = diagnosis;
  $('diagnosis').disabled = frozen; // Committed before the fix, and undoing the fix does not reopen it.
  $('modemState').textContent = STATE_NAMES[r.state];
  for (const [cls, on] of [['good', r.state === 'locked'], ['warn', r.state === 'fecFail'], ['bad', !['locked', 'fecFail'].includes(r.state)]]) $('modemState').classList.toggle(cls, on);
  for (const [id, value] of [['lnbPower', cfg.lnbPower], ['inverted', cfg.inverted]]) $(id).checked = value;
  for (const [id, value] of [['freqMHz', cfg.freqMHz], ['rsMsps', cfg.rsMsps]]) if (document.activeElement !== $(id)) $(id).value = value;
  const demod = r.state === 'locked' || r.state === 'fecFail';
  $('mModcod').textContent = demod ? cfg.modcod : 'needs demod lock';
  $('requestModcod').disabled = $('sendRequest').disabled = !demod;
  if (cfg.modcod !== sentModcod) $('requestModcod').value = sentModcod = cfg.modcod; // only on a change, so a pick survives other renders until Send request
  const set = { sRf: `${sig.rfMHz} MHz`, sLo: `${sig.loMHz} MHz` };
  for (const [id, text] of Object.entries(set)) $(id).textContent = text;
  const on = cfg.lnbPower;
  $('mCenter').textContent = on ? `${+sig.freqMHz.toFixed(2)} MHz` : 'no carrier';
  $('mWidth').textContent = on ? `${sig.rsMsps.toFixed(1)} MHz` : '–';
  $('mLevel').textContent = on ? `${sig.levelDbm.toFixed(1).replace('-', '−')} dBm` : '–';
  $('mEs').textContent = demod ? `${sig.esN0Db.toFixed(1)} dB` : 'needs demod lock';
  $('mNeed').textContent = demod ? `${MODCODS[cfg.modcod].toFixed(1)} dB` : 'needs demod lock';
  $('checks').replaceChildren(...CHECKS.map(([id, name, question]) => {
    const li = document.createElement('li'), b = document.createElement('b');
    b.textContent = name;
    li.append(b, ` ${question}`);
    if (hint && r.failing === id) li.className = 'fail';
    return li;
  }));
  $('hint').textContent = hint ? 'Hide hint' : 'Show which check fails';
  const plot = $('spectrum');
  drawAnalyzer(plot, sig, cfg);
  // The targets over the plot, wide enough to outline when the band is a thin strip. In percent, because a page scrollbar narrows the plot without a redraw.
  const pct = (x) => (100 * x) / plot.clientWidth, m = searchMarks(plot.clientWidth, plot.clientHeight, sig, cfg), width = Math.max(6, m.right - m.left);
  for (const [id, center, w] of [['bandMark', (m.left + m.right) / 2, width], ['lineMark', m.tuned, 4]]) Object.assign($(id).style, { left: `${pct(center - w / 2)}%`, width: `${pct(w)}%`, top: `${m.top}px`, height: `${m.height}px` });
  return r;
}

function renderTicket() {
  const t = TICKETS[S.ticket], verdict = ticketVerdict(t, S.cfg, S.cleared);
  if (verdict.solved) S.solved.add(S.ticket);
  $('lessonTitle').replaceChildren(Object.assign(document.createElement('span'), { className: 'tcard-kind', textContent: `Ticket ${S.ticket + 1} ·` }), ` ${t.title}`);
  const { what, do: todo, after } = ticketParts(t, verdict);
  suite.allow([...TICKET_SHOW, ...(verdict.show ?? [])]);
  writeParts($('lessonText'), [{ label: 'What’s happening', text: what }, { label: 'Do', text: todo }, { label: 'What you’ll see', text: after, see: true }], suite.text);
  suite.related(null, false);
  $('lessonPos').textContent = `${S.ticket + 1} of ${TICKETS.length}, ${S.solved.size} solved`;
  $('lessonBack').disabled = S.ticket === 0;
  $('lessonNext').disabled = S.ticket === TICKETS.length - 1;
  renderModemView(t.signal, S.cfg, S.diagnosis, S.diagnosisFrozen, S.hint);
}

function renderReport() {
  $('copyNote').textContent = '';
  const r = buildReport(fieldsOf());
  $('reportText').textContent = r.text;
  const problems = reportProblems(r);
  $('reportMissing').textContent = problems || ALL_FILLED;
  $('reportMissing').classList.toggle('warn', !!problems);
  $('reportMissing').classList.toggle('good', !problems);
}

const writeFields = (values) => { for (const [id] of REPORT_FIELDS) $(`f-${id}`).value = values[id] ?? ''; };

// Learn shows the rows its steps have introduced.
function markRows() {
  for (const el of document.querySelectorAll('[data-row]')) el.classList.toggle('shown', shown.has(el.dataset.row));
}

function render() {
  if (S.tab === 'tickets') return renderTicket();
  if (S.tab === 'report') return renderReport();
  markRows(); // before the draw, so a canvas Learn just showed has a size
  const L = S.learn;
  renderModemView(LEARN_SIGNALS[L.sig], L.cfg, L.diagnosis, L.diagnosisFrozen, false);
  renderReport();
  lesson.render();
  lesson.check(seen);
}

// The jump dock's targets are all in the modem view, so the dock hides where the report view shows alone.
function dock() { document.querySelector('.suiteJump').hidden = S.tab === 'report' || (S.tab === 'learn' && lesson.step.id === 'report'); }

// Learn's step 6 fills in the report from under its card. The report tab keeps the form beside the report, and its list is the card.
function place() {
  const report = S.tab === 'report';
  if (report) { $('reportView').prepend($('fieldsBox')); $('rightCol').prepend($('escalationBox')); } else $('under').append($('fieldsBox'), $('escalationBox'));
  $('rightCol').classList.toggle('full', report);
}

// Each tab comes back as the learner left it.
function show(t) {
  if (t === S.tab) return;
  S.tab = t;
  document.body.dataset.tab = t;
  for (const x of TABS) { $(`tab-${x}`).setAttribute('aria-pressed', String(x === t)); $(`tab-${x}`).classList.toggle('active', x === t); }
  place();
  $('modemView').hidden = t === 'report';
  $('reportView').hidden = t === 'tickets';
  writeFields(fieldsOf());
  fresh();
  dock();
  suite.open(t === 'tickets' ? TICKET_SHOW : null);
  if (t === 'learn') { suite.related(null, false); writeLesson(lesson.i); render(); }
  else if (t === 'tickets') { writeLesson(S.ticket, { tab: 'tickets' }); renderTicket(); }
  else { history.replaceState(null, '', '?tab=report'); renderReport(); }
}

// write is false at startup, which keeps the address as opened.
function applyTicket(i, write = true) {
  S.ticket = i;
  document.activeElement?.blur?.(); // A focused field would otherwise keep showing the old value.
  S.cfg = { ...TICKETS[i].start };
  S.diagnosis = '';
  S.diagnosisFrozen = false;
  S.failing = firstFault(TICKETS[i]);
  S.cleared = {};
  S.hint = false;
  fresh();
  if (write) writeLesson(i, { tab: 'tickets' });
  if (S.tab === 'tickets') { suite.open(TICKET_SHOW); renderTicket(); }
}

function wire() {
  $('requestModcod').append(...Object.entries(MODCODS).map(([name, v]) => new Option(`${name} (needs ${v.toFixed(1)} dB)`, name)));
  $('diagnosis').append(new Option('Choose a check', ''), ...CHECKS.map(([id, name]) => new Option(name, id)));
  // Every learner change goes through advance, so a check clears by the one rule the tests pin. In Learn the cleared check is also a seen event.
  const apply = (change) => {
    const { st: next, check } = advance(st(), sigNow(), change);
    Object.assign(st(), next);
    if (S.tab === 'learn') for (const e of eventsOf(check, next.diagnosis)) seen.add(e);
    render();
  };
  $('diagnosis').addEventListener('change', (e) => apply({ diagnosis: e.target.value }));
  for (const id of ['lnbPower', 'inverted']) $(id).addEventListener('change', (e) => apply({ cfg: { [id]: e.target.checked } }));
  for (const id of ['freqMHz', 'rsMsps']) $(id).addEventListener('change', (e) => {
    const v = parseEntry(e.target.value, +e.target.min, +e.target.max);
    if (v === null) { e.target.value = st().cfg[id]; $(`${id}Note`).textContent = REJECTED[id](+e.target.min, +e.target.max); return; }
    $(`${id}Note`).textContent = '';
    apply({ cfg: { [id]: v } });
  });
  for (const id of ['freqMHz', 'rsMsps']) $(id).addEventListener('input', () => { $(`${id}Note`).textContent = ''; });
  $('sendRequest').addEventListener('click', () => apply({ cfg: { modcod: $('requestModcod').value } }));
  $('hint').addEventListener('click', () => { S.hint = !S.hint; renderTicket(); });
  $('lessonRestart').addEventListener('click', () => applyTicket(S.ticket));
  $('lessonBack').addEventListener('click', () => applyTicket(S.ticket - 1));
  $('lessonNext').addEventListener('click', () => applyTicket(S.ticket + 1));
  for (const t of TABS) $(`tab-${t}`).addEventListener('click', () => show(t));
  $('reportFields').append(...REPORT_FIELDS.map(([id, label, required, placeholder]) => {
    const wrap = document.createElement('label'), input = document.createElement('input');
    input.id = `f-${id}`;
    wrap.dataset.row = `f-${id}`;
    input.autocomplete = 'off';
    input.placeholder = placeholder;
    input.addEventListener('input', () => { fieldsOf()[id] = input.value; render(); });
    wrap.append(`${label}${required ? ' *' : ''}`, input);
    return wrap;
  }));
  const fill = (values) => { Object.assign(fieldsOf(), values); writeFields(fieldsOf()); render(); };
  $('useNow').addEventListener('click', () => fill({ start: `${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC` }));
  $('copyReport').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('reportText').textContent); $('copyNote').textContent = copiedNote(buildReport(fieldsOf())); }
    catch {
      const range = document.createRange();
      range.selectNodeContents($('reportText'));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      $('copyNote').textContent = 'Copying was blocked, so the text is selected. Press Ctrl+C.';
    }
  });
  $('fillExample').addEventListener('click', () => { if (REPORT_FIELDS.some(([id]) => fieldsOf()[id]?.trim()) && !confirm('Replace what you typed with the example?')) return; fill(Object.fromEntries(REPORT_FIELDS.map(([id]) => [id, REPORT_EXAMPLE[id] ?? '']))); });
  $('clearReport').addEventListener('click', () => { if (!confirm('Clear every field in this report?')) return; fill(Object.fromEntries(REPORT_FIELDS.map(([id]) => [id, '']))); });
  $('escalation').append(...ESCALATION.map(([title, text]) => {
    const li = document.createElement('li'), b = document.createElement('b');
    b.textContent = title;
    li.append(b, ` ${text}`);
    return li;
  }));
  // shortcut: resize keeps "Copied." — pinned by a source-text check only, no DOM in node; test it if the copy line changes
  window.addEventListener('resize', () => { const note = $('copyNote').textContent; render(); $('copyNote').textContent = note; }); // a resize changes no field, so the copy line stays (ponytail-13, Nice 4)
}

const lesson = mountLearn({
  steps: STEPS, text: suite.text,
  opening: () => suite.open(null), // a new step starts with no outline, and may point at any row it shows
  active: () => S.tab === 'learn',
  apply: (setup) => { S.learn = fullSetup(setup); },
  snapshot: () => structuredClone(S.learn),
  restore: (snap) => { S.learn = structuredClone(snap); },
  begin: (l) => { seen.clear(); fresh(); shown = shownRows(STEPS, STEPS.indexOf(l)); learnStart = learnView(S.learn); writeFields(S.learn.report); dock(); render(); },
  view: () => learnView(S.learn, learnStart, seen),
  openTab: show,
});

wire();
applyTicket(start.tab === 'tickets' ? start.lesson : 0, false);
document.body.dataset.tab = 'learn';
lesson.open(start.tab === 'learn' ? start.lesson : 0);
if (start.tab !== 'learn') show(start.tab);
