import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LESSONS, lessonParams } from '../src/lessons.js';
import { ANSWERS, CASES, evaluate, EVIDENCE } from '../src/model.js';
import { boxPlaces, sandboxParts, SITE_ROWS } from '../src/readouts.js';
import { ROW_NAMES } from '../src/rownames.js';
import { fullSetup, I, learnView, mergeState, shownRows, STEPS } from '../src/steps.js';
import { TICKET_SHOW, ticketParts, ticketShow } from '../src/ticket.js';
import { part } from '../../lib/learn.js';
import { splitText } from '../../lib/refs.js';
import { learnerTextFaults } from '../../lib/learner-text.js';

// The text card: experiments, tickets and the Sandbox split into parts, and each name in a text points at the one control, row or box it means.
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replaceAll('\r', '');
const html = read('../index.html'), main = read('../src/main.js');
const PARTS = ['what', 'do', 'after'];
const ctx = (k, change = {}) => ({ r: evaluate(mergeState({ p: lessonParams(k) }, { p: change }).p) });
const partsAt = (k, change) => Object.fromEntries(PARTS.map((p) => [p, LESSONS[k][p]?.(ctx(k, change)) ?? '']));
const joined = (parts) => PARTS.map((p) => parts[p]).filter(Boolean).join(' ');
const refs = (text, rows) => splitText(text, { names: ROW_NAMES, flags: '', allow: new Set(rows) }).filter((p) => p.row).map((p) => [p.row, p.text]);
const experiment = (n, p, change) => refs(partsAt(n - 1, change)[p], LESSONS[n - 1].show);
const learn = (id, p, change = {}) => { const i = STEPS.findIndex((s) => s.id === id), L = fullSetup(STEPS[i].setup); return refs(part(STEPS[i][p], learnView(mergeState(L, change), learnView(L))), shownRows(STEPS, i)); };
const rowOf = (list, text) => [...new Set(list.filter(([, t]) => t === text).map(([row]) => row))];
// Changes that bring in each live line of experiment 17.
const CHANGES = [{}, { carrierMHz: 0 }, { carrierMHz: 8 }, { modcod: 'QPSK 3/4' }, { trimDb: 3 }, { trimDb: -10, ...I({ offsetMHz: 0 }) }, { interferer: { on: false } }, { interferer: { on: false }, trimDb: -10 },
  { alc: true, trimDb: 10 }, I({ kind: 'swept' }), I({ kind: 'swept', offsetMHz: 0, spanMHz: 36 })];
const body = (name) => main.match(new RegExp(`\\nfunction ${name}\\([^)]*\\) \\{([^]*?)\\n\\}`))[1];
const CAUSES = Object.keys(ANSWERS), PROOFS = Object.keys(EVIDENCE);

test('every experiment has the parts shape and no single text', () => {
  LESSONS.forEach((l, k) => {
    assert.equal(l.text, undefined, `experiment ${k + 1}`);
    for (const p of PARTS) if (p in l) assert.equal(typeof l[p], 'function', `experiment ${k + 1}.${p}`);
    for (const p of ['what', 'do']) assert.ok(partsAt(k)[p].length, `experiment ${k + 1}.${p}`);
    assert.doesNotMatch(partsAt(k).what, /Try this yourself|\?/, `experiment ${k + 1}: the Try sits in the Do`);
  });
  assert.deepEqual(LESSONS.map((l, k) => (l.after ? k + 1 : 0)).filter(Boolean), [1]);
  // A part that comes or goes while the learner works would move the card, so each experiment keeps its parts.
  for (const k of LESSONS.keys()) for (const change of CHANGES) assert.deepEqual(PARTS.filter((p) => partsAt(k, change)[p]), PARTS.filter((p) => partsAt(k)[p]), `experiment ${k + 1} ${JSON.stringify(change)}`);
});

test('every part keeps the text rules, the length caps and no hint that a click replaces', () => {
  const check = (t, at) => {
    assert.deepEqual(learnerTextFaults(t), [], at);
    assert.ok(t.length <= 600, `${at} is ${t.length} characters`);
    assert.doesNotMatch(t, /\bscroll(s|ing)? (down|up|back|right|left)\b|\bscroll the\b|Restart step/i, at);
  };
  for (const k of LESSONS.keys()) for (const change of CHANGES) {
    const parts = partsAt(k, change), at = `experiment ${k + 1} ${JSON.stringify(change)}`;
    for (const p of PARTS) check(parts[p], `${at}.${p}`);
    assert.ok(parts.what.length + parts.do.length <= 700, `${at}: What's happening plus Do`);
  }
  for (const s of STEPS) { const v = learnView(fullSetup(s.setup), learnView(fullSetup(s.setup))); for (const p of PARTS) check(part(s[p], v), `${s.id}.${p}`); }
  for (const c of CASES) for (const cause of CAUSES) for (const answered of [null, { cause, evidence: 'line' }]) for (const t of Object.values(ticketParts(c, cause, answered))) check(t, c.id);
});

test('each show list holds row names, and every row the text names, so no control the text uses stays plain', () => {
  LESSONS.forEach((l, k) => {
    const at = `experiment ${k + 1}`;
    for (const row of l.show) assert.ok(ROW_NAMES[row], `${at}: ${row}`);
    const named = new Set(CHANGES.flatMap((change) => refs(joined(partsAt(k, change)), Object.keys(ROW_NAMES)).map(([row]) => row)));
    // Occupied width names three sliders, and the page shows the one for the experiment's Type.
    const width = { narrow: 'narrowMHz', partial: 'bwMHz', barrage: 'wideMHz' }[lessonParams(k).interferer.kind];
    const need = [...named].map((row) => (['narrowMHz', 'bwMHz', 'wideMHz'].includes(row) ? width : row));
    assert.deepEqual([...new Set(need)].sort(), [...l.show].sort(), at);
  });
});

test('a name points at the one thing the sentence means', () => {
  assert.deepEqual(rowOf(experiment(4, 'do'), 'MODCOD'), ['neighborModcod']);
  assert.deepEqual(rowOf(experiment(10, 'do'), 'Power'), ['neighborTrimDb']);
  assert.deepEqual(rowOf(experiment(11, 'do'), 'Carrier power'), ['trimDb']);
  assert.deepEqual(rowOf(experiment(7, 'do'), 'Site'), ['iqSite']);
  assert.deepEqual(rowOf(experiment(5, 'do'), 'Occupied width'), ['wideMHz']);
  assert.deepEqual(rowOf(experiment(8, 'do'), 'Occupied width'), ['narrowMHz']);
  assert.deepEqual(rowOf(experiment(18, 'do'), 'Occupied width'), ['bwMHz']);
  assert.deepEqual(rowOf(experiment(6, 'what'), 'Sweep span'), ['spanMHz']);
  assert.deepEqual(rowOf(experiment(6, 'do'), 'Sweep period'), ['sweepS']);
  assert.deepEqual(rowOf(experiment(6, 'what'), 'note under the Site comparison table'), ['tpNote']);
  assert.deepEqual(rowOf(experiment(9, 'do'), 'test points'), ['views']);
  assert.deepEqual(rowOf(learn('respond', 'what'), 'MODCOD list'), ['modcod']);
  assert.deepEqual(rowOf(learn('swept', 'do', { paused: true, t: 0 }), 'Resume'), ['pause']);
  for (const row of ['neighborModcod', 'neighborTrimDb', 'spanMHz', 'sweepS', 'views']) assert.match(html, new RegExp(`data-row="${row}"`), row);
  assert.equal(html.match(/data-row="waterfall"/g).length, 1, 'one target: the label and the plot together');
});

test('a name used for the idea, or for something else, stays plain', () => {
  const all = [...STEPS.flatMap((s) => PARTS.flatMap((p) => learn(s.id, p))), ...LESSONS.flatMap((_, k) => CHANGES.flatMap((c) => PARTS.flatMap((p) => experiment(k + 1, p, c))))];
  // Every shaded word is a name as the screen writes it, or one of these words for a box.
  for (const [row, t] of all) assert.match(t, /^[A-Z]|^(spectrum|analyzer|waterfall|power bar|test points?|note under the Site comparison table)$/, `${row}: ${t}`);
  for (const change of CHANGES) assert.deepEqual(rowOf(experiment(17, 'do', change), 'Your carrier'), [], '“Your carrier now reads Locked” is the carrier, not the box');
  for (const t of ['MODCODs', 'ALC', 'C/N', 'noise floor', 'margin', 'Locked', 'Lost']) assert.deepEqual(rowOf(all, t), [], t);
  // Learn 8's own slider is the narrowband one, so the Wideband slider the sentence means is a reference only once that slider shows.
  const wide = 'Wideband has a separate Occupied width slider';
  for (const row of ['narrowMHz', 'bwMHz']) assert.deepEqual(refs(wide, [row]), [], row);
  assert.deepEqual(refs(wide, ['wideMHz']), [['wideMHz', 'Occupied width slider']]);
  assert.ok(!learn('adds', 'what').some(([r, t]) => r === 'site:ci' && t === 'C/I'), '“C/I is the carrier power divided by” explains the term');
  assert.ok(!learn('swept', 'after').some(([, t]) => t === 'Es/N0'), '“the Es/N0 the MODCOD needs” is not the reading');
  assert.ok(!learn('tone', 'what').some(([, t]) => t === 'spectrum over time'));
});

test('the labels on the spectrum and the Interference legend entry are references where a step names them', () => {
  const labels = (list) => list.filter(([r]) => /^(label|legend):/.test(r));
  const YOURS = ['label:Yours', 'Yours'], OTHER = ['label:Other', 'Other'];
  assert.deepEqual(labels(learn('sites', 'what')), [YOURS, OTHER, ['label:Beacon', 'Beacon']]);
  assert.deepEqual(labels(learn('tone', 'what')), [YOURS, OTHER]);
  assert.deepEqual(labels(learn('pol', 'after')), [], '“Switch back to Yours” is the Polarization choice');
  const robbing = STEPS.find((s) => s.show.includes('powerBox')).id;
  assert.deepEqual(labels(learn(robbing, 'what')), [['legend:interference', 'Interference']]);
  // Nothing else that says Yours, Other, Beacon or Interference points at them.
  const all = [...STEPS.flatMap((s) => PARTS.flatMap((p) => labels(learn(s.id, p)))), ...LESSONS.flatMap((_, k) => PARTS.flatMap((p) => labels(experiment(k + 1, p))))];
  assert.equal(all.length, 6);
  // A click on the legend entry leaves an outline, so the entry stays the same element while the shares change.
  assert.doesNotMatch(body('renderPower'), /powerLegend'\)\.replaceChildren/);
});

test('every Learn step’s Do names something on the screen', () => STEPS.forEach((s) => assert.ok(learn(s.id, 'do').length, s.id)));

test('before the answer, a ticket’s text and links are the same for every ticket, so nothing shaded narrows the answer', () => {
  const pieces = (parts) => Object.entries(parts).map(([p, t]) => [p, splitText(t, { names: ROW_NAMES, flags: '', allow: new Set(TICKET_SHOW) })]);
  for (const picked of [null, ...CAUSES]) {
    const first = pieces(ticketParts(CASES[0], picked, null));
    for (const c of CASES) assert.deepEqual(pieces(ticketParts(c, picked, null)), first, `${c.id}, picked ${picked}`);
  }
  assert.deepEqual(refs(ticketParts(CASES[0], null, null).do, TICKET_SHOW), [['specBox', 'spectrum'], ['waterfall', 'waterfall'], ['iqBox', 'IQ plot'], ['views', 'test point'], ['answers', 'Your answer box']]);
  assert.deepEqual(refs(ticketParts(CASES[0], null, null).what, TICKET_SHOW), [['siteBox', 'Site comparison table']]);
  for (const picked of CAUSES) assert.deepEqual(refs(ticketParts(CASES[0], picked, null).do, TICKET_SHOW), [['answers', 'Your answer box']], picked);
});

test('a ticket’s references never leave its allow-list, and the list holds no row or control that gives a cause away', () => {
  // Every Site comparison row, every control of a cause, and the boxes Diagnose hides.
  const telling = [...SITE_ROWS.map((r) => `site:${r.key}`), 'iboDb', 'rainDb', 'mispointDb', 'conditionsBox', 'interfererBox', 'iOn', 'iKind', 'iPath', 'icDb', 'offsetMHz', 'narrowMHz', 'bwMHz', 'wideMHz', 'spanMHz', 'sweepS',
    'label:Yours', 'label:Other', 'label:Beacon', 'legend:interference', 'pol', 'view:input', 'view:output', 'view:A', 'view:B', 'powerBox', 'tpNote', 'signatureBox', 'alc', 'trimDb'];
  assert.deepEqual(TICKET_SHOW.filter((row) => telling.includes(row)), []);
  for (const row of TICKET_SHOW) assert.ok(ROW_NAMES[row], row);
  let outside = 0;
  for (const c of CASES) for (const cause of CAUSES) for (const answered of [null, ...PROOFS.map((evidence) => ({ cause, evidence }))]) {
    const text = joined(ticketParts(c, cause, answered));
    assert.deepEqual(refs(text, TICKET_SHOW).filter(([row]) => !TICKET_SHOW.includes(row)), [], c.id);
    if (refs(text, Object.keys(ROW_NAMES)).some(([row]) => telling.includes(row))) outside++;
  }
  assert.ok(outside, 'without the list, a cause such as Rain fade would be shaded');
  // main.js uses the lists and the pure text, and opens once per ticket.
  assert.match(body('renderLesson'), /suite\.allow\(ticketShow\(parts\)\);\s*writeCard\(parts\);/);
  assert.equal(body('applyCase').match(/suite\.open\(TICKET_SHOW\)/g)?.length, 1);
  assert.match(main, /ticketParts\(c, S\.picked, S\.answered\)/);
});

test('an answer shades the rows its text names, and no ticket shades a row more before the answer, whatever the learner picks', () => {
  const after = (id, cause = null) => { const c = CASES.find((x) => x.id === id), parts = ticketParts(c, null, { cause: cause ?? c.answer, evidence: cause ? 'line' : c.evidence }); return refs(parts.after, ticketShow(parts)); };
  const FLOOR = ['site:floor', 'noise floor'], BEACON = ['site:beacon', 'beacon'];
  assert.deepEqual(after('xpolI'), [['site:opp', 'opposite-polarization row']]);
  assert.deepEqual(after('rain'), [FLOOR, BEACON]);
  assert.deepEqual(after('rain', 'asi').filter(([r]) => r !== 'rainDb'), [BEACON, ['site:floor', 'noise floor beside the carrier'], FLOOR, BEACON]);
  assert.deepEqual(after('mispoint'), [FLOOR]);
  assert.deepEqual(after('asiI'), [BEACON]);
  assert.match(main, /\$\('conditionsBox'\)\.hidden = diagnosing;/); // Rain fade, the slider, is off the page on Diagnose, so a wrong answer that names rain points at nothing
  for (const c of CASES) for (const picked of [null, ...CAUSES]) assert.deepEqual(ticketShow(ticketParts(c, picked, null)), TICKET_SHOW, `${c.id}, picked ${picked}`);
  // Restart forgets the answer and Next has none, so both start from the same list.
  assert.match(body('restartCase'), /S\.answers\.delete\(S\.caseIndex\);\s*applyCase\(S\.caseIndex\);/);
  assert.match(body('applyCase'), /S\.answered = S\.answers\.get\(i\) \?\? null;/);
});

test('an answered ticket says the verdict and the reason, and shows no Do', () => {
  const c = CASES[0];
  assert.deepEqual(Object.keys(ticketParts(c, null, null)), ['what', 'do']);
  assert.deepEqual(Object.keys(ticketParts(c, 'rain', { cause: 'rain', evidence: 'floorUp' })), ['what', 'after']);
  assert.equal(ticketParts(c, 'rain', { cause: 'rain', evidence: 'floorUp' }).after, `Correct, with the right evidence. ${c.why}`);
  assert.equal(ticketParts(c, 'mispoint', { cause: 'mispoint', evidence: 'floorUp' }).after, `Not quite. This was Rain fade at Site A, shown by: beacon down, noise floor beside the carrier up. ${c.why}`);
});

test('the answers sit in their own box, first under the card, and the card holds no answer', () => {
  const card = html.match(/id="lessonBox"([^]*?)<div class="pinUnder">/)[1];
  assert.doesNotMatch(card, /answers|evidence/);
  assert.match(html, /<div class="pinUnder">\s*<section id="answerBox" data-row="answers">\s*<h2>Your answer<\/h2>\s*<div id="answers"[^>]*><\/div>\s*<div id="evidence" data-row="evidence"/);
  assert.match(main, /\$\('answerBox'\)\.hidden = !diagnosing;/);
});

test('Learn, Experiments, Diagnose and the Sandbox share one pinned right column', () => {
  assert.doesNotMatch(html, /What happened|What&rsquo;s|Restart step|class="lessonNav"|min-height:130px/);
  const col = html.match(/<div class="pinCol" id="rightCol">([^]*?)<\/main>/)?.[1] ?? '';
  const order = ['class="tcard" id="learnBox"', 'id="lTitle"', 'id="lWhat"', 'id="lDo"', 'id="lAfterBox" hidden', 'id="lFoot"', 'id="lRestart">Restart<', 'id="lBack"', 'id="lNext"',
    'class="tcard" id="lessonBox" data-row="lessonBox"', 'id="lessonTitle"', 'id="lessonText"', 'class="tcard-nav" id="lessonNav"><button id="lessonRestart">Restart<', 'id="lessonBack"', 'id="lessonPos"', 'id="lessonNext"',
    'class="pinUnder"', 'id="answerBox"', 'id="siteBox"', 'id="iqBox"', 'id="powerBox"', 'id="signatureBox"', 'id="sourcesBox"'];
  const at = order.map((s) => col.indexOf(s));
  assert.ok(at.every((x, i) => x >= 0 && (!i || x > at[i - 1])), `order ${at}`);
});

test('what a step, an experiment or a ticket reads together sits together', () => {
  assert.deepEqual(boxPlaces('learn'), { left: ['iqBox'], under: ['siteBox', 'powerBox'] });
  assert.deepEqual(boxPlaces('diagnose'), { left: ['siteBox', 'iqBox'], under: ['powerBox'] });
  assert.deepEqual(boxPlaces('sandbox'), { left: [], under: ['siteBox', 'iqBox', 'powerBox'] });
  LESSONS.forEach((l, k) => {
    const { left, under } = boxPlaces('experiments', l.first), at = `experiment ${k + 1}`;
    assert.deepEqual([...left, ...under].sort(), ['iqBox', 'powerBox', 'siteBox'], at);
    assert.equal(under[0], { 7: 'iqBox', 8: 'iqBox', 10: 'powerBox', 11: 'powerBox', 12: 'powerBox' }[k + 1] ?? 'siteBox', at);
    if (l.first) assert.ok(l.show.includes(l.first), at);
  });
  assert.match(main, /placeBoxes\('experiments', LESSONS\[i\]\.first\)/);
  assert.match(body('show'), /placeBoxes\(t\)/);
});

test('the tabs follow the lab name', () => assert.match(html, /<h1>Interference Lab<\/h1>\s*<div id="tabs"/));

test('a sweep does not move the boxes under the table: the rows and the note keep room for their longest text, on every ticket alike', () => {
  assert.match(html, /body\.steady #siteBox table \{ table-layout:fixed; \}[^\n]*body\.steady #iqNote \{ min-height:7em; \}/);
  for (const tab of ['.steady', '[data-tab=diagnose]']) for (const row of ['receiver', 'other']) assert.ok(html.includes(`body${tab} #siteBox [data-row="site:${row}"] td { height:`), `${tab} ${row}`);
  // The fixed columns are narrower than “Noise floor beside carrier” and “Demod locked, FEC failing”, so both wrap in Learn too.
  assert.match(html, /body\.steady #siteBox th, body\.steady #siteBox td \{ white-space:normal; \}/);
  // Diagnose always reserves the room: a taller row only on the swept ticket would give the answer away.
  assert.match(body('render'), /classList\.toggle\('steady', S\.tab === 'diagnose' \|\| \(L\.p\.interferer\.on && L\.p\.interferer\.kind === 'swept'\)\)/);
});

test('a step, an experiment, a ticket or a tab opens its references once, and no render function does', () => {
  assert.doesNotMatch(main, /spotlight/);
  for (const name of ['render', 'renderLesson', 'renderSites', 'syncControls', 'loop']) assert.doesNotMatch(body(name), /suite\.open/, name);
  assert.equal(body('applyLesson').match(/suite\.open\(LESSONS\[i\]\.show\)/g)?.length, 1);
  assert.equal(body('show').match(/suite\.open\(/g)?.length, 1); // Learn only: each tool tab opens through its own apply function
  assert.match(main, /const applySandbox = \(\) => \{ suite\.open\(null\);/);
  assert.match(main, /opening: \(\) => suite\.open\(null\)/);
  assert.match(main, /names: ROW_NAMES, nameFlags: '' \}\)/);
  assert.match(main, /\$\('lessonRestart'\)\.addEventListener\('click', \(\) => \(S\.tab === 'experiments' \? applyLesson\(S\.lesson\) : restartCase\(\)\)\)/);
});

test('in the Sandbox, the part that changes with each frame holds no reference, so no button is rebuilt while the readings move', () => {
  const at = (p) => sandboxParts(evaluate(p)), rows = Object.keys(ROW_NAMES);
  const a = at({}), b = at({ ...lessonParams(5) }), c = at({ rainDb: 20 });
  assert.equal(a.do, b.do); assert.equal(a.do, c.do); assert.notEqual(a.what, c.what);
  for (const x of [a, b, c]) assert.ok(splitText(x.what, { names: ROW_NAMES, flags: '', allow: new Set(rows) }).every((p) => typeof p === 'string'), x.what);
  assert.deepEqual(refs(a.do, rows), [['txBox', 'transmit site'], ['neighborOn', 'second carrier'], ['interfererBox', 'interference'], ['specBox', 'spectrum'], ['iqBox', 'IQ plot'], ['siteBox', 'site table']]);
});
