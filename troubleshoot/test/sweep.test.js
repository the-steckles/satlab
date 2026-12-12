// The shared sweep over the text the page can show: the Learn steps, the tickets, the locked lines and the page's own text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { learnerTextFaults } from '../../lib/learner-text.js';
import { MODCODS } from '../../lib/modcods.js';
import { part } from '../../lib/learn.js';
import { readFileSync } from 'node:fs';
import { buildReport, CHECK_IDS, CHECK_NAMES, CHECKS, ESCALATION, faultsOf, fixFor, modemState, REJECTED, REPORT_FIELDS, ticketVerdict, TICKETS } from '../src/model.js';
import { fullSetup, IDS, learnView, shownRows, STEPS } from '../src/steps.js';
import { REPORTS } from '../pins.js';

function clean(t, at) {
  assert.equal(typeof t, 'string', at);
  assert.deepEqual(learnerTextFaults(t), [], `${at}: ${t}`);
  assert.ok(t.length <= 600, `${at}: ${t.length} characters`);
  assert.doesNotMatch(t, /NaN|undefined|Infinity|–/, `${at}: ${t}`);
}

function cleanLearn(t, at) {
  clean(t, at);
  assert.doesNotMatch(t, /\b(it|its|they)\b/i, `${at}: ${t}`);
}

test('the sweep helpers throw where they should', () => {
  for (const t of [null, undefined, 'A semicolon; here.', 'Margin –', 'NaN dB', 'undefined', 'Infinity', 'x'.repeat(601), 'The noise is high.']) assert.throws(() => clean(t, 'sample'), String(t));
  clean('x'.repeat(600), 'sample');
  clean('It reads 6.5 dB.', 'sample');
  cleanLearn('The Modem box reads Locked.', 'sample');
  for (const t of ['It reads 6.5 dB.', 'The carrier and its level.', 'They lock.', 'A semicolon; here.']) assert.throws(() => cleanLearn(t, 'sample'), t);
});

// Every cleared value a fault can hold: never cleared, cleared with no diagnosis, or cleared under each check.
const CLEARED_VALUES = [undefined, '', ...CHECK_IDS];
const combos = (faults) => faults.reduce((all, f) => all.flatMap((c) => CLEARED_VALUES.map((v) => ({ ...c, [f]: v }))), [{}]);

test('every locked verdict reads clean, and an unlocked modem shows none', () => {
  for (const [k, t] of TICKETS.entries()) {
    const sig = t.signal, fixedCfg = Object.assign({ ...t.start }, ...CHECK_IDS.map((c) => fixFor(c, sig)));
    for (const base of [t.start, fixedCfg]) for (const modcod of Object.keys(MODCODS)) for (const cleared of combos(faultsOf(t))) {
      const cfg = { ...base, modcod }, at = `ticket ${k + 1} ${JSON.stringify({ cfg, cleared })}`, { text } = ticketVerdict(t, cfg, cleared);
      if (modemState(cfg, sig).state === 'locked') cleanLearn(text, at); else assert.equal(text, null, at);
    }
  }
});

// Every value a shown control can take that the steps name, plus the input limits and the window edges.
const VALUES = {
  lnbPower: [false, true], freqMHz: [900, 1350, 1498.9, 1499, 1500, 1501, 1501.1, 2200], rsMsps: [0.1, 4, 5.93, 5.94, 6, 6.06, 6.07, 60],
  modcod: Object.keys(MODCODS), diagnosis: ['', ...CHECK_IDS],
};
const ROW = { modcod: 'requestModcod' }; // the control whose row takes another name
// The seen events each step's texts can meet.
const SEENS = {
  symptom: [[]], power: [[], ['cleared:power'], ['missed:power']],
  frequency: [[], ['cleared:frequency'], ['missed:frequency']], // LNB power is hidden at step 3, so missed:power cannot happen there
  symbolrate: [[], ['cleared:symbolRate'], ['missed:symbolRate'], ['missed:power']],
  quality: [[], ['cleared:quality'], ['missed:quality'], ['missed:power']],
  report: [[]], // step 6 shows no modem control
};
const product = (lists) => lists.reduce((all, [id, vs]) => all.flatMap((c) => vs.map((x) => ({ ...c, [id]: x }))), [{}]);

test('every Learn state reads clean, within the length caps', (t) => {
  let longest = '', count = 0;
  STEPS.forEach((s, i) => {
    const shown = shownRows(STEPS, i), base = fullSetup(s.setup), start = learnView(base);
    const ids = IDS.filter((id) => shown.has(ROW[id] ?? id));
    assert.ok(ids.every((id) => id in VALUES), s.id);
    const reports = s.id === 'report' ? REPORTS : [{}];
    for (const c of product(ids.map((id) => [id, VALUES[id]]))) for (const diagnosisFrozen of [false, true]) for (const events of SEENS[s.id]) for (const report of reports) {
      const { diagnosis = base.diagnosis, ...cfg } = c, v = learnView({ ...base, cfg: { ...base.cfg, ...cfg }, diagnosis, diagnosisFrozen, report: { ...base.report, ...report } }, start, new Set(events));
      const [what, does, after] = [s.what, s.do, s.after].map((x) => part(x, v)), at = `${s.id} ${JSON.stringify({ c, diagnosisFrozen, events, report })}`;
      for (const [k, x] of [['what', what], ['do', does], ['after', after]]) cleanLearn(x, `${at} ${k}`);
      assert.ok(what.length + does.length <= 700, `${at}: ${what.length + does.length} characters`);
      if (after.length > longest.length) longest = `${s.id}: ${after}`;
      count++;
    }
  });
  t.diagnostic(`${count} states. Longest What you’ll see: ${longest}`);
});

test('the tickets read clean', () => {
  for (const [k, t] of TICKETS.entries()) for (const key of ['title', 'what', 'do', 'fixed']) if (key in t) cleanLearn(t[key], `ticket ${k + 1} ${key}`);
});

// The line under Receive frequency or Symbol rate after a rejected entry, built from the input's own limits (QA 1, I1).
test('the rejected-entry lines read clean and quote the input limits', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), lim = (id) => html.match(new RegExp(`id="${id}" type="number" min="([^"]+)" max="([^"]+)"`)).slice(1).map(Number);
  assert.equal(REJECTED.freqMHz(...lim('freqMHz')), 'Receive frequency, in the Modem box, takes an L-band frequency from 900 to 2200 MHz, so the entry was not applied. L-band is the difference between the Carrier RF and the LNB LO.');
  assert.equal(REJECTED.rsMsps(...lim('rsMsps')), 'Symbol rate, in the Modem box, takes a number from 0.1 to 60 Msym/s, so the entry was not applied.');
  for (const id of ['freqMHz', 'rsMsps']) cleanLearn(REJECTED[id](...lim(id)), id);
});

// The page's own text: the checklist, the escalation, the report labels, the five notes and the diagnosis label.
test('the checklist, the escalation, the report labels and the notes read clean', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), note = (r) => html.match(new RegExp(`<p[^>]*data-row="${r}"[^>]*>([^<]*)</p>`))[1];
  for (const r of ['requestNote', 'siteNote', 'specNote', 'modemNote', 'reportNote']) cleanLearn(note(r), r);
  cleanLearn(html.match(/<label data-row="diagnosis">([^<]*)<select/)[1], 'diagnosis label');
  for (const [id, , question] of CHECKS) { cleanLearn(question, id); cleanLearn(CHECK_NAMES[id], id); }
  for (const [title, text] of ESCALATION) { cleanLearn(title, title); cleanLearn(text, title); }
  for (const [id, label] of REPORT_FIELDS) cleanLearn(label, id);
  cleanLearn(buildReport({ frequency: '1500' }).warning, 'L-band warning');
  cleanLearn(buildReport({ frequency: '12.5' }).warning, 'GHz warning');
});
