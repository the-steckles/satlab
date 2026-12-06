import { MODCODS } from '../../lib/modcods.js';
import { mountSuite, parseLesson, writeLesson } from '../../lib/suite.js';
import { advance, buildReport, CHECKS, ESCALATION, firstFault, modemState, parseEntry, REPORT_EXAMPLE, REPORT_FIELDS, STATE_NAMES, ticketVerdict, TICKETS } from './model.js';
import { drawAnalyzer } from './plots.js';

const suite = mountSuite('troubleshoot', { jumps: [['lessonBox', 'Ticket'], ['specBox', 'Analyzer'], ['modemBox', 'Modem'], ['checkBox', 'Checklist']] });
const $ = (id) => document.getElementById(id);
const S = { mode: 'modem', ticket: 0, cfg: null, diagnosis: '', hint: false, solved: new Set(), failing: null, cleared: {} };

function renderModem() {
  const t = TICKETS[S.ticket], sig = t.signal, cfg = S.cfg, r = modemState(cfg, sig), verdict = ticketVerdict(t, cfg, S.cleared);
  if (verdict.solved) S.solved.add(S.ticket);
  $('lessonTitle').textContent = `Ticket ${S.ticket + 1}: ${t.title}`;
  suite.text($('lessonText'), verdict.text ?? t.story);
  suite.related(null, false);
  $('diagnosis').value = S.diagnosis;
  $('diagnosis').disabled = S.diagnosisFrozen; // Committed before the fix, and undoing the fix does not reopen it.
  $('lessonPos').textContent = `${S.ticket + 1} of ${TICKETS.length}, ${S.solved.size} solved`;
  $('lessonBack').disabled = S.ticket === 0;
  $('lessonNext').disabled = S.ticket === TICKETS.length - 1;
  $('modemState').textContent = STATE_NAMES[r.state];
  for (const [cls, on] of [['good', r.state === 'locked'], ['warn', r.state === 'fecFail'], ['bad', !['locked', 'fecFail'].includes(r.state)]]) $('modemState').classList.toggle(cls, on);
  suite.spotlight(r.state === 'locked' ? [] : t.show); // Evidence the story mentions, never the fix.
  for (const [id, value] of [['lnbPower', cfg.lnbPower], ['inverted', cfg.inverted]]) $(id).checked = value;
  for (const [id, value] of [['freqMHz', cfg.freqMHz], ['rsMsps', cfg.rsMsps]]) if (document.activeElement !== $(id)) $(id).value = value;
  const demod = r.state === 'locked' || r.state === 'fecFail';
  $('mModcod').textContent = demod ? cfg.modcod : 'needs demod lock';
  $('requestModcod').disabled = $('sendRequest').disabled = !demod;
  if (document.activeElement !== $('requestModcod')) $('requestModcod').value = cfg.modcod;
  const set = { sRf: `${sig.rfMHz} MHz`, sLo: `${sig.loMHz} MHz` };
  for (const [id, text] of Object.entries(set)) $(id).textContent = text;
  const on = cfg.lnbPower;
  $('mCenter').textContent = on ? `${+sig.freqMHz.toFixed(2)} MHz` : 'no carrier';
  $('mWidth').textContent = on ? `${sig.rsMsps.toFixed(1)} MHz` : '–';
  $('mLevel').textContent = on ? `${sig.levelDbm.toFixed(1).replace('-', '−')} dBm` : '–';
  $('mEs').textContent = r.state === 'locked' || r.state === 'fecFail' ? `${sig.esN0Db.toFixed(1)} dB` : 'needs demod lock';
  $('mNeed').textContent = demod ? `${MODCODS[cfg.modcod].toFixed(1)} dB` : 'needs demod lock';
  $('checks').replaceChildren(...CHECKS.map(([id, name, question]) => {
    const li = document.createElement('li'), b = document.createElement('b');
    b.textContent = name;
    li.append(b, ` ${question}`);
    if (S.hint && r.failing === id) li.className = 'fail';
    return li;
  }));
  $('hint').textContent = S.hint ? 'Hide hint' : 'Show which check fails';
  drawAnalyzer($('spectrum'), sig, cfg);
}

function renderReport() {
  const values = Object.fromEntries(REPORT_FIELDS.map(([id]) => [id, $(`f-${id}`).value]));
  const r = buildReport(values);
  $('reportText').textContent = r.text;
  const problems = [r.missing.length ? `Still needed: ${r.missing.join(', ')}.` : '', r.invalid.length ? `Check the format of: ${r.invalid.join(', ')}.` : '', r.warning].filter(Boolean).join(' ');
  $('reportMissing').textContent = problems || 'All required fields are filled in.';
  $('reportMissing').classList.toggle('warn', !!problems);
  $('reportMissing').classList.toggle('good', !problems);
}

function setMode(mode) {
  S.mode = mode;
  for (const [id, m] of [['modeModem', 'modem'], ['modeReport', 'report']]) { $(id).classList.toggle('active', mode === m); $(id).setAttribute('aria-pressed', mode === m); }
  $('modemView').hidden = mode !== 'modem';
  $('reportView').hidden = mode !== 'report';
  document.querySelector('.suiteJump').hidden = mode === 'report'; // Its targets are all in the modem view.
  if (mode === 'modem') renderModem(); else renderReport();
}

function applyTicket(i) {
  S.ticket = i;
  document.activeElement?.blur?.(); // A focused field would otherwise keep showing the old value.
  S.cfg = { ...TICKETS[i].start };
  S.diagnosis = '';
  S.diagnosisFrozen = false;
  S.failing = firstFault(TICKETS[i]);
  S.cleared = {};
  S.hint = false;
  writeLesson(i);
  renderModem();
}

function wire() {
  $('requestModcod').append(...Object.entries(MODCODS).map(([name, v]) => new Option(`${name} (${v.toFixed(1)} dB)`, name)));
  $('diagnosis').append(new Option('Choose a check', ''), ...CHECKS.map(([id, name]) => new Option(name, id)));
  // Every learner change goes through advance, so a check clears by the one rule the tests pin.
  const apply = (change) => { Object.assign(S, advance(S, TICKETS[S.ticket].signal, change).st); renderModem(); };
  $('diagnosis').addEventListener('change', (e) => apply({ diagnosis: e.target.value }));
  for (const id of ['lnbPower', 'inverted']) $(id).addEventListener('change', (e) => apply({ cfg: { [id]: e.target.checked } }));
  for (const id of ['freqMHz', 'rsMsps']) $(id).addEventListener('change', (e) => {
    const v = parseEntry(e.target.value, +e.target.min, +e.target.max);
    if (v === null) { e.target.value = S.cfg[id]; return; }
    apply({ cfg: { [id]: v } });
  });
  $('sendRequest').addEventListener('click', () => apply({ cfg: { modcod: $('requestModcod').value } }));
  $('hint').addEventListener('click', () => { S.hint = !S.hint; renderModem(); });
  $('restart').addEventListener('click', () => applyTicket(S.ticket));
  $('lessonBack').addEventListener('click', () => applyTicket(S.ticket - 1));
  $('lessonNext').addEventListener('click', () => applyTicket(S.ticket + 1));
  $('modeModem').addEventListener('click', () => setMode('modem'));
  $('modeReport').addEventListener('click', () => setMode('report'));
  $('reportFields').append(...REPORT_FIELDS.map(([id, label, required, placeholder]) => {
    const wrap = document.createElement('label'), input = document.createElement('input');
    input.id = `f-${id}`;
    wrap.dataset.row = `f-${id}`;
    input.autocomplete = 'off';
    input.placeholder = placeholder;
    input.addEventListener('input', renderReport);
    wrap.append(`${label}${required ? ' *' : ''}`, input);
    return wrap;
  }));
  $('useNow').addEventListener('click', () => { $('f-start').value = `${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`; renderReport(); });
  $('copyReport').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('reportText').textContent); $('copyNote').textContent = 'Copied.'; }
    catch {
      const range = document.createRange();
      range.selectNodeContents($('reportText'));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      $('copyNote').textContent = 'Copying was blocked, so the text is selected. Press Ctrl+C.';
    }
  });
  $('fillExample').addEventListener('click', () => { if (REPORT_FIELDS.some(([id]) => $(`f-${id}`).value.trim()) && !confirm('Replace what you typed with the example?')) return; for (const [id] of REPORT_FIELDS) $(`f-${id}`).value = REPORT_EXAMPLE[id] ?? ''; renderReport(); });
  $('clearReport').addEventListener('click', () => { if (!confirm('Clear every field in this report?')) return; for (const [id] of REPORT_FIELDS) $(`f-${id}`).value = ''; $('copyNote').textContent = ''; renderReport(); });
  $('escalation').append(...ESCALATION.map(([title, text]) => {
    const li = document.createElement('li'), b = document.createElement('b');
    b.textContent = title;
    li.append(b, ` ${text}`);
    return li;
  }));
  window.addEventListener('resize', () => { if (S.mode === 'modem') renderModem(); });
}

wire();
applyTicket(parseLesson(location.search, TICKETS.length));
setMode('modem');
