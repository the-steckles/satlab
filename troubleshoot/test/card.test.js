import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as model from '../src/model.js';
import * as plots from '../src/plots.js';
import { ROW_NAMES, ticketShow } from '../src/rownames.js';
import { fullSetup, learnView, shownRows, STEPS } from '../src/steps.js';
import { part } from '../../lib/learn.js';
import { splitText } from '../../lib/refs.js';
import { learnerTextFaults } from '../../lib/learner-text.js';

// The text card: tickets split into parts, names point at the one place they mean, and nothing about a ticket's text points at its cause.
const { advance, CHECK_IDS, faultsOf, firstFault, fixFor, LEARN_SIGNALS, ticketVerdict, TICKETS } = model, { TICKET_SHOW, ticketParts } = model;
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replaceAll('\r', '');
const html = read('../index.html'), main = read('../src/main.js');
const ROWS = Object.keys(ROW_NAMES), PARTS = ['what', 'do', 'after'];
const split = (text, rows) => splitText(text, { names: ROW_NAMES, flags: '', allow: new Set(rows) });
const refs = (text, rows) => split(text, rows).filter((p) => p.row).map((p) => [p.row, p.text]);
const joined = (parts) => PARTS.map((p) => parts[p]).filter(Boolean).join(' ');
const OPEN = { solved: false, text: null };
const before = (t) => ticketParts(t, OPEN);
const body = (name) => main.match(new RegExp(`\\nfunction ${name}\\([^)]*\\) \\{([^]*?)\\n\\}`))[1];
// A Learn part at the step's setup, or after changes, with the rows the step shows.
const learn = (id, p, changes = []) => {
  const i = STEPS.findIndex((s) => s.id === id), start = fullSetup(STEPS[i].setup);
  let L = start;
  for (const c of changes) L = 'report' in c ? { ...L, report: { ...L.report, ...c.report } } : advance(L, LEARN_SIGNALS[L.sig], c).st;
  return refs(part(STEPS[i][p], learnView(L, learnView(start))), shownRows(STEPS, i));
};
const rowOf = (list, text) => [...new Set(list.filter(([, t]) => t === text).map(([row]) => row))];

test('every ticket has the parts shape and no single text', () => TICKETS.forEach((t, k) => {
  const at = `ticket ${k + 1}`;
  for (const gone of ['story', 'text', 'show']) assert.equal(t[gone], undefined, `${at}.${gone}`);
  assert.ok(typeof t.what === 'string' && t.what, at); assert.ok(t.do === undefined || (typeof t.do === 'string' && t.do), at); assert.ok(typeof t.fixed === 'string' && t.fixed, at);
}));

test('a ticket shows What’s happening and Do, then What’s happening and What you’ll see', () => {
  const t = TICKETS[0];
  assert.deepEqual(before(t), { what: t.what, do: t.do });
  assert.deepEqual(ticketParts(t, { solved: true, text: 'Solved.' }), { what: t.what, after: 'Solved.' });
  assert.equal(t.do, 'Start from the state at the top of the Modem box. Work the checks in order, and before each fix choose which check fails in Your diagnosis.'); // the approved mockup
  assert.match(main, /label: 'What’s happening', text: what \}, \{ label: 'Do', text: todo \}, \{ label: 'What you’ll see', text: after, see: true \}/);
});

test('every part keeps the text rules, the length caps and no hint that a click replaces', () => {
  const check = (t, at) => {
    assert.deepEqual(learnerTextFaults(t), [], at);
    assert.ok(t.length <= 600, `${at} is ${t.length} characters`);
    assert.doesNotMatch(t, /\bscroll(s|ing)? (down|up|back|right|left)\b|Restart step|Restart this ticket|under the Modem box/i, at);
  };
  for (const [k, t] of TICKETS.entries()) {
    for (const p of ['what', 'do', 'fixed']) if (t[p]) check(t[p], `ticket ${k + 1}.${p}`);
    assert.ok(joined(before(t)).length <= 700, `ticket ${k + 1}`);
  }
  for (const s of STEPS) { const v = learnView(fullSetup(s.setup), learnView(fullSetup(s.setup))); for (const p of PARTS) check(part(s[p], v), `${s.id}.${p}`); assert.ok(part(s.what, v).length + part(s.do, v).length <= 700, s.id); }
});

// What gives each check away: its controls, its readings and its marks on the analyzer.
const TELLING = {
  power: ['lnbPower', 'mLevel', 'modemState', 'specNote'], frequency: ['freqMHz', 'sRf', 'sLo', 'mCenter', 'searchBand', 'tunedLine'], symbolRate: ['rsMsps', 'mWidth'],
  inversion: ['inverted', 'sRf', 'sLo'], quality: ['mEs', 'mModcod', 'mNeed', 'requestBox', 'requestNote', 'requestModcod', 'sendRequest'],
};
test('every ticket may point at the same places, and none of them belongs to one check', () => {
  assert.deepEqual(Object.keys(TELLING), CHECK_IDS);
  assert.deepEqual(TICKET_SHOW, ['modemBox', 'siteBox', 'specBox', 'measureBox', 'checkBox', 'diagnosis']);
  for (const row of TICKET_SHOW) { assert.ok(ROW_NAMES[row], row); assert.match(html, new RegExp(`data-row="${row}"`), row); }
  for (const [check, rows] of Object.entries(TELLING)) assert.deepEqual(TICKET_SHOW.filter((r) => rows.includes(r)), [], check);
});
test('before the answer, a ticket shades every box name and Your diagnosis, and leaves every control and reading plain', () => {
  const BOXES = /^(Modem box|Site record box|analyzer|What you can measure box|Work the checks in this order box|checks in order|Your diagnosis)$/;
  for (const [k, t] of TICKETS.entries()) for (const text of Object.values(before(t)).filter(Boolean)) {
    const at = `ticket ${k + 1}: ${text}`, pieces = split(text, TICKET_SHOW);
    for (const p of pieces.filter((x) => x.row)) { assert.ok(TICKET_SHOW.includes(p.row), at); assert.match(p.text, BOXES, at); }
    // No box name is left plain, and no other name is missing its shade for any reason but the one rule.
    for (const p of pieces.filter((x) => typeof x === 'string')) assert.doesNotMatch(p, / box\b|\banalyzer\b|Your diagnosis/, at);
    for (const [row] of refs(text, ROWS)) if (!TICKET_SHOW.includes(row)) assert.ok(Object.values(TELLING).flat().includes(row), `${at}: ${row}`);
  }
  // The list does the work: without it, these tickets would shade a control or a reading of the failing check.
  const told = TICKETS.filter((t) => refs(joined(before(t)), ROWS).some(([row]) => faultsOf(t).some((f) => TELLING[f].includes(row))));
  assert.ok(told.length >= 3, `${told.length}`);
});
test('before the answer, no glossary link in a ticket names a check that fails, and each ticket’s links are these', () => {
  const links = TICKETS.map((t) => Object.values(before(t)).filter(Boolean).flatMap((x) => split(x, TICKET_SHOW)).filter((p) => p.term).map((p) => p.term));
  assert.deepEqual(links, [[], [], ['LNB'], [], ['Symbol rate', 'LNB', 'LO'], [], []]);
  const NAMED = { power: [], frequency: [], symbolRate: ['Symbol rate'], inversion: ['Spectral inversion'], quality: ['MODCOD', 'FEC', 'Es/N0', 'PLHEADER'] };
  TICKETS.forEach((t, k) => assert.deepEqual(links[k].filter((x) => faultsOf(t).some((f) => NAMED[f].includes(x))), [], t.title));
});
test('until the modem locks, the card stays the same whatever the learner sets or picks', () => {
  for (const t of TICKETS) {
    const first = before(t), fixes = CHECK_IDS.map((c) => fixFor(c, t.signal));
    for (const diagnosis of ['', ...CHECK_IDS]) for (const cfg of [{}, ...fixes]) {
      const { st } = advance({ cfg: t.start, diagnosis: '', diagnosisFrozen: false, failing: firstFault(t), cleared: {} }, t.signal, { diagnosis, cfg });
      if (st.failing !== null) assert.deepEqual(ticketParts(t, ticketVerdict(t, st.cfg, st.cleared)), first, t.title);
    }
  }
  assert.doesNotMatch(body('renderTicket'), /S\.hint[^,)]*\?|failing/); // the hint stays in the checklist, never in the card
});
test('a verdict points at the places it sends the learner to, and the request only once the slower MODCOD has locked', () => {
  const run = (t, changes) => { const st = changes.reduce((s, x) => advance(s, t.signal, x).st, { cfg: t.start, diagnosis: '', diagnosisFrozen: false, failing: firstFault(t), cleared: {} }); return ticketVerdict(t, st.cfg, st.cleared); };
  const fix = (t, diagnosis, change = {}) => run(t, [{ diagnosis }, { cfg: { ...fixFor(firstFault(t), t.signal), ...change } }]), rows = (v) => refs(v.text, ticketShow(v));
  for (const t of TICKETS.slice(0, 6)) {
    assert.deepEqual(rows(fix(t, '')), [['diagnosis', 'Your diagnosis'], ['diagnosis', 'Your diagnosis']], t.title);
    assert.deepEqual(rows(fix(t, 'inversion' === firstFault(t) ? 'power' : 'inversion')), [['diagnosis', 'Your diagnosis'], ['checkBox', 'Work the checks in this order box']], t.title);
    assert.equal(fix(t, firstFault(t)).show, undefined, t.title); // solved
  }
  const storm = TICKETS[5], slow = fix(storm, 'quality', { modcod: 'QPSK 1/2' });
  assert.deepEqual(rows(slow), [['requestBox', 'Request to the transmit side box'], ['modemBox', 'Modem box'], ['sendRequest', 'Send request']]);
  assert.equal(run(storm, [{ diagnosis: 'quality' }]).show, undefined, 'nothing before the lock');
  assert.match(body('renderTicket'), /suite\.allow\(ticketShow\(verdict\)\);[^]*writeParts\(/);
});
test('a solved ticket shades every row its text names, and no ticket shades a row more before that, whatever the learner picks', () => {
  const play = (t, diagnose) => faultsOf(t).reduce((s, f) => advance(advance(s, t.signal, { diagnosis: diagnose(f) }).st, t.signal, { cfg: fixFor(f, t.signal) }).st, { cfg: t.start, diagnosis: '', diagnosisFrozen: false, failing: firstFault(t), cleared: {} });
  const solved = TICKETS.map((t) => { const s = play(t, (f) => f), v = ticketVerdict(t, s.cfg, s.cleared); assert.ok(v.solved, t.title); assert.deepEqual(refs(v.text, ticketShow(v)), refs(v.text, ROWS), t.title); return refs(v.text, ticketShow(v)).map(([, text]) => text); });
  assert.deepEqual([2, 3, 5, 6].map((k) => [...new Set(solved[k])]), [['Site record box', 'Carrier center', 'What you can measure box', 'Receive frequency', 'Modem box'], ['−3 dB width', 'What you can measure box', 'analyzer'], ['Es/N0', 'Total carrier power'], ['shaded band', 'Modem box', 'checks in order']]);
  // At the start, as after a Restart or Next, and after every pick and every single fix: the same list for every ticket until the ticket is solved.
  for (const t of TICKETS) {
    const start = { cfg: t.start, diagnosis: '', diagnosisFrozen: false, failing: firstFault(t), cleared: {} };
    for (const diagnosis of ['', ...CHECK_IDS]) for (const cfg of [{}, ...CHECK_IDS.map((c) => fixFor(c, t.signal))]) {
      const { st } = advance(advance(start, t.signal, { diagnosis }).st, t.signal, { cfg }), v = ticketVerdict(t, st.cfg, st.cleared);
      if (!v.solved) assert.deepEqual(ticketShow(v), TICKET_SHOW, t.title);
    }
  }
  assert.match(body('applyTicket'), /S\.cfg = \{ \.\.\.TICKETS\[i\]\.start \};[^]*S\.cleared = \{\};/); // Restart, Back and Next all come here
});
test('only the wide layout shortens Learn’s analyzer', () => {
  const rule = 'body[data-tab=learn] #spectrum { height:240px; }', wide = html.slice(html.indexOf('@media (min-width:1181px)'), html.indexOf('@media (max-width:1180px)'));
  assert.equal(html.split(rule).length, 2); assert.ok(wide.includes(rule));
});

test('a name points at the one thing the sentence means', () => {
  assert.deepEqual(learn('symptom', 'what'), [['modemState', 'state at the top'], ['modemBox', 'Modem box'], ['checkBox', 'Work the checks in this order box'], ['measureBox', 'What you can measure box'],
    ['mCenter', 'Carrier center'], ['specBox', 'analyzer'], ['searchBand', 'shaded band']]);
  assert.deepEqual(learn('symptom', 'do'), [['diagnosis', 'Your diagnosis'], ['modemBox', 'Modem box']]);
  assert.deepEqual(rowOf(learn('power', 'what'), 'note under the analyzer'), ['specNote']);
  assert.deepEqual(learn('power', 'what').filter(([row]) => row === 'specBox'), [], '“A real analyzer on this line” and “the note under the analyzer” are not the box');
  assert.deepEqual(learn('power', 'after').filter(([row]) => row === 'specBox').length, 1, '“the analyzer’s noise” is not the box');
  assert.deepEqual(rowOf(learn('power', 'after'), 'checklist'), ['checkBox']);
  assert.deepEqual(rowOf(learn('frequency', 'what'), 'dashed line'), ['tunedLine']);
  assert.deepEqual(rowOf(learn('frequency', 'what'), 'shaded band'), ['searchBand']);
  assert.deepEqual(rowOf(learn('frequency', 'after'), 'search band'), ['searchBand']);
  assert.deepEqual(learn('frequency', 'after').filter(([row]) => row === 'sLo'), [], '“a site whose LNB LO” is another site');
  assert.deepEqual(learn('symbolrate', 'what').filter(([row]) => row === 'rsMsps').length, 1, '“Symbol rate is the next check” is the check, not the field');
  assert.deepEqual(learn('symbolrate', 'what').filter(([row]) => row === 'mWidth').length, 1, '“the −3 dB width equals the symbol rate” is the rule, not the reading');
  assert.deepEqual(learn('symbolrate', 'do').filter(([row]) => row === 'rsMsps').length, 1, '“choose Symbol rate” is a pick in the list');
  assert.deepEqual(rowOf(learn('quality', 'do'), 'Request to the transmit side'), ['requestBox']);
  assert.deepEqual(learn('report', 'what'), [['reportFields', 'Report details box'], ['escalation', 'What to do, in order']]);
  assert.deepEqual(learn('report', 'do'), [['reportFields', 'Report details box'], ['f-start', 'Interference start time (UTC)'], ['f-frequency', 'Carrier downlink RF (MHz)']]);
  assert.deepEqual(learn('report', 'after', [{ report: { start: '2026-03-14 09:20', frequency: '12100' } }]), [['f-captureSettings', 'capture span and RBW'], ['reportMissing', 'note under the Report box']]);
});
test('a modem state, a check and an idea stay plain', () => {
  const all = STEPS.flatMap((s) => PARTS.flatMap((p) => learn(s.id, p)));
  for (const t of ['No signal', 'Searching', 'Locked', 'Demod locked', 'FEC failing', 'Frequency', 'LNB power', 'next check', 'noise floor', 'MODCOD', 'DC block']) assert.deepEqual(rowOf(all, t), [], t);
});
test('every Learn step’s Do names something on the screen', () => STEPS.forEach((s) => assert.ok(learn(s.id, 'do').length, s.id)));

test('the search band and the tuned frequency are targets over the plot, where the plot draws them', () => {
  const sig = LEARN_SIGNALS.clear, cfg = fullSetup().cfg, m = plots.searchMarks(662, 240, sig, cfg), x = (f) => 50 + ((f - 1346) / (1509.6 - 1346)) * 600;
  assert.deepEqual([m.top, m.height], [14, 188]);
  for (const [got, want] of [[m.left, x(1349)], [m.right, x(1351)], [m.tuned, x(1350)]]) assert.ok(Math.abs(got - want) < 1e-6, `${got} ${want}`);
  for (const [id, row] of [['bandMark', 'searchBand'], ['lineMark', 'tunedLine']]) assert.match(html, new RegExp(`<div class="plotWrap"><canvas id="spectrum"[^>]*></canvas>[^\\n]*<div class="plotMark" id="${id}" data-row="${row}" aria-hidden="true"></div>`), id);
  assert.match(body('renderModemView'), /searchMarks\(/);
  const log = [], ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => { log.push([k, ...a]); }) });
  globalThis.window = { devicePixelRatio: 1 };
  plots.drawAnalyzer({ clientWidth: 662, clientHeight: 240, getContext: () => ctx }, sig, cfg);
  assert.ok(log.some(([k, left, top, w, h]) => k === 'fillRect' && left === m.left && top === m.top && Math.abs(w - (m.right - m.left)) < 1e-9 && h === m.height), 'the drawn band is the target');
});

test('the targets over the plot are placed in percent, so they stay on the drawing when a scrollbar narrows the plot', () => {
  assert.match(body('renderModemView'), /left: `\$\{[^}]*\}%`, width: `\$\{[^}]*\}%`/);
});
test('the card may grow until the box under it has the room it needs, and a row’s outline clears the rows beside it', () => {
  const wide = html.slice(html.indexOf('@media (min-width:1181px)'), html.indexOf('@media (max-width:1180px)'));
  assert.ok(wide.includes('#rightCol:not(.full) > .tcard { max-height:max(60%, calc(100% - 170px)); }'));
  assert.ok(wide.includes('body[data-tab=learn] #rightCol:has(#fieldsBox.shown) > .tcard { max-height:max(60%, calc(100% - 236px)); }')); // step 6: the fields stay in view
});

test('Learn, Tickets and the report share one pinned right column', () => {
  assert.doesNotMatch(html, /What happened|What&rsquo;s|Restart step|Restart this ticket|class="lessonNav"|min-height:120px|id="colLearn"|id="colTicket"/);
  const col = html.match(/<div class="pinCol" id="rightCol">([^]*?)<\/main>/)?.[1] ?? '';
  const order = ['class="tcard" id="learnBox"', 'id="lTitle"', 'id="lWhat"', 'id="lDo"', 'class="tcard-part see" id="lAfterBox" hidden', 'What you’ll see', 'id="lFoot"', 'id="lRestart">Restart<', 'id="lBack"', 'id="lNext"',
    'class="tcard" id="lessonBox" data-row="lessonBox"', 'id="lessonTitle"', 'id="lessonText"', 'class="tcard-nav"><button id="lessonRestart">Restart<', 'id="lessonBack"', 'id="lessonPos"', 'id="lessonNext"',
    'class="pinUnder" id="under"', 'id="checkBox"', 'id="fieldsBox" data-row="reportFields"', 'class="tcard" id="escalationBox" data-row="escalation"', 'class="tcard-title">What to do, in order<', '<ol class="list" id="escalation">'];
  const at = order.map((s) => col.indexOf(s));
  assert.ok(at.every((x, i) => x >= 0 && (!i || x > at[i - 1])), `order ${at}`);
});
test('the report tab keeps the form beside the report, and its list is the full-height card', () => {
  const place = body('place');
  assert.match(place, /\$\('reportView'\)\.prepend\(\$\('fieldsBox'\)\)/); assert.match(place, /\$\('rightCol'\)\.prepend\(\$\('escalationBox'\)\)/);
  assert.match(place, /\$\('under'\)\.append\(\$\('fieldsBox'\), \$\('escalationBox'\)\)/); assert.match(place, /classList\.toggle\('full', report\)/);
  assert.match(body('show'), /\n  place\(\);/);
  assert.match(html, /body\[data-tab=report\] #reportView \{ grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\); \}/);
});
test('the tabs follow the lab name, and the Still in work banner is the suite’s own', () => {
  assert.match(html, /<h1>Field Troubleshooter<\/h1>\s*<nav aria-label="Tabs">[^]*<\/nav>\s*<span>[^]*<\/header>/);
  assert.doesNotMatch(html + main, /suiteWip/); // the lab neither styles nor moves it
});
test('a step, a ticket or a tab opens its references once, and no render function does', () => {
  assert.doesNotMatch(main, /spotlight|rowEls/);
  for (const name of ['render', 'renderTicket', 'renderModemView', 'renderReport']) assert.doesNotMatch(body(name), /suite\.open/, name);
  assert.equal(main.match(/suite\.open\(/g).length, 3);
  assert.match(body('applyTicket'), /if \(S\.tab === 'tickets'\) \{ suite\.open\(TICKET_SHOW\); renderTicket\(\); \}/);
  assert.match(body('show'), /suite\.open\(t === 'tickets' \? TICKET_SHOW : null\);/);
  assert.match(main, /opening: \(\) => suite\.open\(null\)/);
  assert.match(main, /names: ROW_NAMES, nameFlags: '' \}\)/);
  assert.match(main, /\$\('lessonRestart'\)\.addEventListener\('click', \(\) => applyTicket\(S\.ticket\)\)/);
});
