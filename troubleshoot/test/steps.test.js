import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { part } from '../../lib/learn.js';
import { learnerTextFaults } from '../../lib/learner-text.js';
import { MODCODS } from '../../lib/modcods.js';
import { advance, ANALYZER_BOTTOM_DBM, ANALYZER_TOP_DBM, analyzerLevels, analyzerSpan, buildReport, captureRangeMHz, CHECK_IDS, CHECK_NAMES, CHECKS, lBandMHz, LEARN_REPORT, LEARN_SIGNALS, LEARN_START, MIN_LEVEL_DBM, modemState, REPORT_FIELDS, SITE_FLOOR_DBM, UNPOWERED_DROP_DB } from '../src/model.js';
import { ALWAYS, eventsOf, fixed, fullSetup, IDS, learnView, MODEM_ROWS, NEVER_IN_LEARN, shownRows, STEPS, valueOf } from '../src/steps.js';
import { stripNames, t1 } from '../pins.js';

const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const html = read('../index.html');
const by = (id) => STEPS.find((s) => s.id === id);
// The step as the learner first sees it.
const arrive = (s) => learnView(fullSetup(s.setup));
// Each change in turn, as the page applies it: { cfg } and { diagnosis } through advance, collecting the events, and { report } merged into the report values.
function play(s, changes) {
  const seen = new Set();
  let L = fullSetup(s.setup);
  for (const x of changes) {
    if ('report' in x) { L = { ...L, report: { ...L.report, ...x.report } }; continue; }
    const { st, check } = advance(L, LEARN_SIGNALS[L.sig], x);
    L = st;
    for (const e of eventsOf(check, L.diagnosis)) seen.add(e);
  }
  return { L, seen };
}
const moved = (s, changes) => { const { L, seen } = play(s, changes); return learnView(L, arrive(s), seen); };
// What's happening and Do at arrival, What happened after the changes.
const textOf = (s, changes) => [part(s.what, arrive(s)), part(s.do, arrive(s)), part(s.after, moved(s, changes))].join(' ');

const SETUPS = [{}, { diagnosis: 'power' }, { cfg: { lnbPower: true } }, { cfg: { lnbPower: true, freqMHz: 1500 } }];

test('every setup is the base plus the step\'s own changes and sets the whole Learn state', () => {
  for (const s of STEPS) { const L = fullSetup(s.setup); assert.deepEqual([L.diagnosisFrozen, L.cleared, L.report.location], [false, {}, 'Training Site L'], s.id); assert.equal(L.failing, modemState(L.cfg, LEARN_SIGNALS[L.sig]).failing, s.id); }
  assert.deepEqual(STEPS.map((s) => s.setup), SETUPS); // grows with each task
  assert.deepEqual(fullSetup().cfg, LEARN_START); assert.equal(LEARN_START.lnbPower, false); // setups copy, never write through
  const L = fullSetup({ sig: 'rain', cfg: { lnbPower: true }, diagnosis: 'quality', report: { frequency: '12100' } });
  assert.deepEqual([L.sig, L.cfg.lnbPower, L.cfg.freqMHz, L.diagnosis, L.report.frequency, L.report.location, LEARN_START.lnbPower, LEARN_REPORT.frequency], ['rain', true, 1350, 'quality', '12100', 'Training Site L', false, '1500']);
});
test('no step passes on arrival', () => { for (const s of STEPS) assert.equal(s.done(arrive(s), new Set()), false, s.id); });
test('a view copies the Learn state', () => { const L = fullSetup(), v = learnView(L); L.cfg.freqMHz = 1500; L.report.frequency = '12100'; assert.equal(v.cfg.freqMHz, 1350); assert.equal(v.values.frequency, '1500'); });
test('the Learn data is the scenario table', () => {
  const c = LEARN_SIGNALS.clear, r = LEARN_SIGNALS.rain;
  assert.deepEqual([c.rfMHz, c.loMHz, c.freqMHz, c.rsMsps, c.esN0Db, t1(c.levelDbm), t1(r.levelDbm), analyzerLevels(r).floorDbm], [12100, 10600, 1500, 6, 12, '−49.2', '−54.2', -78]);
  const a = buildReport(LEARN_REPORT); assert.deepEqual([a.missing, a.invalid, /L-band/.test(a.warning)], [[], ['Interference start time (UTC)'], true]);
  for (const s of [c, r]) { const l = analyzerLevels(s); assert.ok(l.peakDbm + 1.1 <= ANALYZER_TOP_DBM - 5 && l.floorDbm - UNPOWERED_DROP_DB - 1.1 >= ANALYZER_BOTTOM_DBM + 5); } // the spec's scale test covers Learn too
});
test('eventsOf records a clear under its own diagnosis, and a miss under any other', () => {
  assert.deepEqual(eventsOf(null, 'power'), []);
  assert.deepEqual(eventsOf('frequency', 'frequency'), ['cleared:frequency']);
  assert.deepEqual(eventsOf('frequency', ''), ['missed:frequency']); assert.deepEqual(eventsOf('frequency', 'power'), ['missed:frequency']);
  assert.deepEqual([valueOf(arrive(STEPS[0]), 'diagnosis'), valueOf(arrive(STEPS[0]), 'freqMHz')], ['', 1350]);
  assert.deepEqual(IDS, ['lnbPower', 'freqMHz', 'rsMsps', 'inverted', 'modcod', 'diagnosis']);
});
test('shownRows adds each step to the ones before, keeps the always rows, and drops the step\'s own hide list', () => {
  const steps = [{ show: ['a', 'b'] }, { show: ['c'], hide: ['a'] }, { show: ['d'] }];
  assert.deepEqual([...shownRows(steps, 1)].sort(), ['b', 'c', ...ALWAYS].sort()); assert.deepEqual([...shownRows(steps, 2)].sort(), ['a', 'b', 'c', 'd', ...ALWAYS].sort());
  assert.deepEqual(ALWAYS, ['modemNote']); assert.deepEqual(NEVER_IN_LEARN, ['lessonBox', 'restart', 'hint', 'inverted', 'fillExample', 'clearReport', 'copyReport', 'copyNote']);
});
test('MODEM_ROWS is every row in the modem view, and nothing in the report view', () => {
  const at = (from, to) => [...new Set([...html.slice(html.indexOf(from), html.indexOf(to)).matchAll(/data-row="([^"]+)"/g)].map((m) => m[1]))].sort();
  assert.deepEqual([...MODEM_ROWS].sort(), at('id="modemView"', 'id="reportView"'));
  for (const r of ALWAYS) assert.ok(MODEM_ROWS.includes(r), r);
});
// The named section that holds each row, read from index.html by hand.
const BOX = {
  modemState: 'modemBox', lnbPower: 'modemBox', freqMHz: 'modemBox', rsMsps: 'modemBox', diagnosis: 'modemBox', requestBox: 'modemBox', requestNote: 'requestBox', requestModcod: 'requestBox', sendRequest: 'requestBox',
  sRf: 'siteBox', sLo: 'siteBox', siteNote: 'siteBox', legendSignal: 'specBox', legendSearch: 'specBox', specNote: 'specBox',
  useNow: 'reportFields', reportNote: 'reportFields', reportMissing: 'reportText',
};
const rowBox = (r) => BOX[r] ?? (/^m[A-Z]/.test(r) ? 'measureBox' : r.startsWith('f-') ? 'reportFields' : undefined);
const onPage = (r) => (r.startsWith('f-') ? REPORT_FIELDS.some(([id]) => `f-${id}` === r) : html.includes(`data-row="${r}"`)); // the field rows are built by main.js
test('every row a step shows exists, sits in a section the step shows, and no step shows a never-row', () => {
  assert.deepEqual([rowBox('mCenter'), rowBox('f-start'), rowBox('modemNote')], ['measureBox', 'reportFields', undefined]);
  STEPS.forEach((s, i) => {
    const shown = shownRows(STEPS, i);
    for (const r of [...s.show, ...(s.hide ?? [])]) { assert.ok(onPage(r), `${s.id}: ${r}`); assert.ok(!NEVER_IN_LEARN.includes(r), `${s.id} shows ${r}`); }
    for (const r of shown) if (rowBox(r)) assert.ok(shown.has(rowBox(r)), `${s.id}: ${r} needs ${rowBox(r)}`);
  });
});
test('step 1 passes on LNB power and signal level and on nothing else, in any order of wrong picks', () => {
  for (const d of CHECK_IDS) assert.equal(by('symptom').done(moved(by('symptom'), [{ diagnosis: d }]), new Set()), d === 'power', d);
  assert.equal(by('symptom').done(moved(by('symptom'), CHECK_IDS.slice().reverse().map((d) => ({ diagnosis: d }))), new Set()), true);
});
test('step 1 gives each wrong pick its own Do line, under 106 characters', () => {
  const s = by('symptom'), doOf = (d) => part(s.do, moved(s, [{ diagnosis: d }]));
  assert.equal(doOf(''), 'In Your diagnosis, in the Modem box, choose the check that No signal points to.'); assert.equal(doOf('power'), doOf(''));
  const lines = CHECK_IDS.filter((d) => d !== 'power').map((d) => [d, doOf(d)]);
  assert.equal(new Set(lines.map(([, t]) => t)).size, 4);
  for (const [d, t] of lines) { assert.ok(t.startsWith(CHECK_NAMES[d]) && t.length < 106, t); assert.deepEqual(learnerTextFaults(t), [], t); assert.ok(part(s.what, arrive(s)).length + t.length <= 700, t); }
  assert.equal(part(s.what, arrive(s)).length, 595);
});
test('fixed notes a moved control and a Do undone', () => {
  const start = learnView(fullSetup()), at = (f, setup) => f.after(learnView(fullSetup(setup), start, new Set()));
  const f = fixed(['diagnosis'], 'Done.', (v) => v.diagnosis === 'power'), note = 'Done. These readings are from the step’s setup with the Do done. Restart step and do the step again to see them.';
  assert.equal(at(f, { diagnosis: 'power' }), 'Done.');
  assert.equal(at(f, { diagnosis: 'frequency' }), note); // the Do left the pass
  assert.equal(at(f, { diagnosis: 'power', cfg: { freqMHz: 1500 } }), note); // a control outside the step's own moved
  assert.equal(fixed(['diagnosis'], (v) => `Reads ${v.diagnosis}.`, () => true).after(learnView(fullSetup({ diagnosis: 'power' }), start)), 'Reads power.');
});

// The changes that pass each step, and the branches whose texts the numbers test also reads.
const PASS = {
  symptom: [{ diagnosis: 'power' }], power: [{ cfg: { lnbPower: true } }],
  frequency: [{ diagnosis: 'frequency' }, { cfg: { freqMHz: 1500 } }], symbolrate: [{ diagnosis: 'symbolRate' }, { cfg: { rsMsps: 6 } }],
};
// Each way past the pass that gives its own Do line, in the order the step's Do tests them.
const BRANCHES = {
  symptom: CHECK_IDS.map((d) => [{ diagnosis: d }]),
  power: [
    [{ diagnosis: 'frequency' }], [{ diagnosis: '' }], // switched before the tick
    [{ diagnosis: 'frequency' }, { cfg: { lnbPower: true } }], [{ diagnosis: '' }, { cfg: { lnbPower: true } }], // ticked under another check, or none
    [{ diagnosis: 'frequency' }, { cfg: { lnbPower: true } }, { diagnosis: 'power' }], // chosen after the tick
  ],
  frequency: [
    [{ diagnosis: 'symbolRate' }], // another check while Frequency fails. LNB power is hidden at step 3 (HIDE), so no power path
    [{ cfg: { freqMHz: 1500 } }], [{ diagnosis: 'symbolRate' }, { cfg: { freqMHz: 1500 } }], [{ cfg: { freqMHz: 1500 } }, { diagnosis: 'frequency' }], // missed:frequency
  ],
  symbolrate: [
    [{ cfg: { lnbPower: false } }], [{ cfg: { freqMHz: 1350 } }], [{ diagnosis: 'frequency' }], // power off, off the band, another check
    [{ cfg: { rsMsps: 6 } }], [{ diagnosis: 'frequency' }, { cfg: { rsMsps: 6 } }], // locked with the list frozen empty, or on another check
    [{ diagnosis: 'symbolRate' }, { cfg: { lnbPower: false } }, { cfg: { rsMsps: 6 } }, { cfg: { lnbPower: true } }], // the power detour
    [{ diagnosis: 'symbolRate' }, { cfg: { freqMHz: 1350 } }, { cfg: { rsMsps: 6 } }, { cfg: { freqMHz: 1500 } }], // the frequency detour
  ],
};
const PINNED = {
  symptom: [],
  power: ['8 dB', '−87', '−79 dBm', '−49.2 dBm', '−75 dBm'],
  frequency: ['12100 MHz', '10600 MHz', '4 Msym/s', '±1.0 MHz', '12100 − 10600 = 1500 MHz', '1350 MHz', '10750 MHz'],
  symbolrate: ['4 Msym/s', '6.0 MHz', '12.0 dB', '6.6 dB', '5.4 dB', '±1.5 MHz', '1500 MHz'],
};
test('every number a step states is pinned to the model', () => {
  for (const s of STEPS) {
    let t = [textOf(s, PASS[s.id]), ...(BRANCHES[s.id] ?? []).flatMap((c) => [part(s.do, moved(s, c)), part(s.after, moved(s, c))])].join(' ');
    for (const n of PINNED[s.id]) assert.ok(t.includes(n), `${s.id} says ${n}`);
    for (const n of [...PINNED[s.id]].sort((a, b) => b.length - a.length)) t = t.split(n).join('');
    assert.doesNotMatch(stripNames(t), /\d/, `${s.id}: ${t}`);
  }
});
test('stripNames removes the names and step references, and leaves every reading', () => {
  assert.equal(stripNames('Step 3 and step 12, Part 1, Ticket 7, lab 1, Es/N0 on 8PSK 2/3, a Ku-band LNB and the −3 dB width.').replace(/\D/g, ''), '');
  assert.equal(stripNames('Total carrier power reads −49.2 dBm at 1500 MHz.').replace(/\D/g, ''), '4921500');
});
// A wrapper without a row name stays on screen in Learn even when every row inside the wrapper hides (browser check of e282d64: the request box at step 1).
test('every named wrapper in the modem view, other than a column, has a row name', () => {
  const view = html.slice(html.indexOf('id="modemView"'), html.indexOf('id="reportView"')), wrappers = [...view.matchAll(/<div(?![^>]*class="col")[^>]*id="[^"]*"[^>]*>/g)].map((m) => m[0]);
  assert.ok(wrappers.some((w) => w.includes('id="requestBox"')));
  for (const w of wrappers) assert.match(w, /data-row="/, w);
});

test('steps 2 to 4 quote the model', () => {
  const sig = LEARN_SIGNALS.clear, after = (id) => moved(by(id), PASS[id]);
  assert.deepEqual([UNPOWERED_DROP_DB, SITE_FLOOR_DBM, SITE_FLOOR_DBM - UNPOWERED_DROP_DB, t1(sig.levelDbm), MIN_LEVEL_DBM, after('power').r.failing], [8, -79, -87, '−49.2', -75, 'frequency']);
  assert.equal(CHECKS[0][2], 'Is the LNB powered, and is the input above the modem’s minimum level, −75 dBm in this model?'); // F10: the minimum step 2 quotes
  const span = (cfg) => { const s = analyzerSpan(sig, cfg); return [t1(s.lo), t1(s.hi)]; };
  assert.deepEqual([t1(captureRangeMHz(LEARN_START.rsMsps)), sig.rfMHz - LEARN_START.freqMHz, lBandMHz(sig.rfMHz, sig.loMHz), sig.freqMHz], ['1.0', 10750, 1500, 1500]);
  assert.deepEqual([span(arrive(by('frequency')).cfg), span(after('frequency').cfg), after('frequency').r.failing], [['1346.0', '1509.6'], ['1490.4', '1509.6'], 'symbolRate']);
  const v = after('symbolrate');
  assert.deepEqual([t1(sig.rsMsps), t1(sig.esN0Db), t1(MODCODS['8PSK 2/3']), t1(v.r.margin), v.r.state, t1(captureRangeMHz(5.94)), t1(captureRangeMHz(6.06))], ['6.0', '12.0', '6.6', '5.4', 'locked', '1.5', '1.5']);
});
const ok = (id, cs) => { const v = moved(by(id), cs); return by(id).done(v, v.seen); };
test('step 2 passes on LNB power on under LNB power and signal level only (Correction 4)', () => {
  assert.equal(ok('power', PASS.power), true);
  for (const d of CHECK_IDS.slice(1)) assert.equal(ok('power', [{ diagnosis: d }, { cfg: { lnbPower: true } }]), false, d);
  assert.equal(ok('power', [{ diagnosis: 'frequency' }, { diagnosis: 'power' }, { cfg: { lnbPower: true } }]), true);
});
test('step 3 passes from 1499.0 to 1501.0 MHz after the choice, and not otherwise', () => {
  for (const [f, want] of [[1499, true], [1500, true], [1501, true], [1498.9, false], [1501.1, false], [900, false], [2200, false]]) assert.equal(ok('frequency', [{ diagnosis: 'frequency' }, { cfg: { freqMHz: f } }]), want, f);
  assert.equal(ok('frequency', [{ cfg: { freqMHz: 1500 } }, { diagnosis: 'frequency' }]), false); // fix first
  assert.equal(ok('frequency', [{ diagnosis: 'frequency' }, { diagnosis: 'symbolRate' }, { cfg: { freqMHz: 1500 } }]), false); // switched
  assert.equal(ok('frequency', [{ diagnosis: 'frequency' }, { cfg: { lnbPower: false } }, { cfg: { freqMHz: 1500 } }, { cfg: { lnbPower: true } }]), false); // the power detour
  assert.equal(ok('frequency', [{ cfg: { freqMHz: 1500 } }, { cfg: { freqMHz: 1350 } }, { diagnosis: 'frequency' }, { cfg: { freqMHz: 1500 } }]), true); // undo, choose, redo
});
test('step 4 passes from 5.94 to 6.06 Msym/s after the choice, and not otherwise', () => {
  for (const [r, want] of [[5.94, true], [6, true], [6.06, true], [5.93, false], [6.07, false], [0.1, false], [60, false]]) assert.equal(ok('symbolrate', [{ diagnosis: 'symbolRate' }, { cfg: { rsMsps: r } }]), want, r);
  assert.equal(ok('symbolrate', [{ cfg: { rsMsps: 6 } }, { diagnosis: 'symbolRate' }]), false); // locked first, so the list froze empty
  assert.equal(moved(by('symbolrate'), [{ cfg: { rsMsps: 6 } }, { diagnosis: 'symbolRate' }]).diagnosis, '');
  assert.equal(ok('symbolrate', [{ diagnosis: 'symbolRate' }, { diagnosis: 'frequency' }, { cfg: { rsMsps: 6 } }]), false); // switched
  assert.equal(ok('symbolrate', [{ diagnosis: 'symbolRate' }, { cfg: { lnbPower: false } }, { cfg: { rsMsps: 6 } }, { cfg: { lnbPower: true } }]), false); // the power detour
});
test('steps 3 and 4 record no event for the step\'s own check when LNB power goes off and on while that check fails', () => {
  for (const [id, check] of [['frequency', 'frequency'], ['symbolrate', 'symbolRate']]) assert.deepEqual([...moved(by(id), [{ diagnosis: check }, { cfg: { lnbPower: false } }, { cfg: { lnbPower: true } }]).seen], ['missed:power'], id);
});
test('steps 2 to 4 give a Do line for each way past the pass', () => {
  for (const id of ['power', 'frequency', 'symbolrate']) {
    const s = by(id), base = part(s.do, arrive(s)), dos = BRANCHES[id].map((c) => part(s.do, moved(s, c)));
    const same = id === 'symbolrate' ? 1 : 0; // step 4's two detours share the one "another check" line
    assert.equal(new Set([base, ...dos]).size, dos.length + 1 - same, id);
    BRANCHES[id].forEach((c) => assert.equal(ok(id, c), false, `${id} ${JSON.stringify(c)}`));
    assert.equal(part(s.do, moved(s, PASS[id])), base, id); // passed, the Do stays as written
  }
  const doOf = (id, k) => part(by(id).do, moved(by(id), BRANCHES[id][k]));
  // Every Do for a fix that tested no cause asks for Restart step.
  for (const [id, ks] of [['power', [2, 3, 4]], ['frequency', [1, 2, 3]], ['symbolrate', [3, 4, 5, 6]]]) for (const k of ks) assert.match(doOf(id, k), /Press Restart step/, `${id} ${k}`);
  assert.ok(doOf('power', 0).startsWith('Frequency') && doOf('power', 2).includes('Your diagnosis reads Frequency'));
  assert.equal(doOf('frequency', 1), 'The carrier now sits inside the shaded band, but no cause was chosen first. Press Restart step, choose the cause in Your diagnosis, then retune.');
  assert.equal(doOf('frequency', 1).length, 144);
  assert.match(doOf('frequency', 2), /Your diagnosis reads Symbol rate/);
  assert.match(doOf('symbolrate', 1), /back to 1500 MHz/);
  assert.match(doOf('symbolrate', 4), /Your diagnosis read Frequency/);
  assert.equal(doOf('symbolrate', 5), doOf('symbolrate', 6));
  assert.equal(part(by('frequency').do, arrive(by('frequency'))).length, 331); // the spec's sample
  assert.ok(part(by('frequency').what, arrive(by('frequency'))).length <= 369);
  for (const id of ['power', 'frequency', 'symbolrate']) assert.ok(part(by(id).after, moved(by(id), PASS[id])).length <= 493, id); // room for the Restart note
});
// The 1280×800 fit, measured by the controller with each step passed and What happened open:
// step 1: every named element ends at 629 px or less.
// step 2: modemState 196, lnbPower 221, diagnosis 296, specNote 490, specBox 501, mLevel 577, checklist last item 651 (checkBox 670). No entry.
// step 3, on 85d7ec6: freqMHz 278, diagnosis 352, specBox 501, mCenter 560, checklist last item 708, sRf 785, sLo 802 (17 px over).
//   Step 3 never names LNB power, and the LNB power row (about 24 px) sits above the Site record, so step 3 hides the row. The setup keeps LNB power on.
// step 4: rsMsps 334, diagnosis 409, specBox 501, mWidth 577, mEs 611, mModcod 628, mNeed 645, checklist last item 764 (checkBox 783). No entry, but tight.
// No FIT entry yet: no step's text was cut to fit.
const HIDE = { frequency: ['lnbPower'] };
test('steps 2 to 4 show the rows and carry the tags from the plan table', () => {
  const TABLE = [
    ['power', ['lnbPower', 'specNote', 'mLevel'], ['lnb-power'], ['lnb', 'lna', 'dc-block', 'gain', 'noise-floor', 'channel-power', 'power-db'], HIDE.power],
    ['frequency', ['freqMHz', 'siteBox', 'sRf', 'sLo', 'siteNote'], ['search-range'], ['l-band', 'lo', 'sum-difference', 'frequency-conversion', 'symbol-rate', 'center-frequency'], HIDE.frequency],
    ['symbolrate', ['rsMsps', 'mWidth', 'mEs', 'mModcod', 'mNeed'], [], ['symbol-rate', '3db-bandwidth', 'roll-off', 'es-n0', 'modcod', 'link-margin', 'plheader'], HIDE.symbolrate],
  ];
  assert.deepEqual(STEPS.slice(1, 4).map((s) => s.id), TABLE.map((r) => r[0]));
  for (const [id, show, introduces, uses, hide] of TABLE) assert.deepEqual([by(id).show, by(id).introduces, by(id).uses, by(id).hide], [show, introduces, uses, hide], id);
});
test('the Restart note shows on a moved outside control and on a Do undone, never on a live part', () => {
  const note = /Restart step and do the step again to see them\.$/, after = (id, cs) => part(by(id).after, moved(by(id), cs));
  for (const id of ['power', 'frequency', 'symbolrate']) assert.doesNotMatch(after(id, PASS[id]), note, id);
  assert.match(after('frequency', [...PASS.frequency, { cfg: { rsMsps: 5 } }]), note); // a control outside the step's own list
  assert.match(after('power', [...PASS.power, { cfg: { lnbPower: false } }]), note); // the Do undone
  assert.match(after('symbolrate', [...PASS.symbolrate, { cfg: { freqMHz: 1501 } }]), note);
  for (const id of ['power', 'frequency', 'symbolrate']) for (const c of [PASS[id], ...BRANCHES[id]]) assert.doesNotMatch(part(by(id).do, moved(by(id), c)), /do the step again to see them/, id);
});
const NAMES_OF = { modemState: 'No signal|Searching|Demod locked|FEC failing|Locked|state at the top', diagnosis: 'Your diagnosis', lnbPower: 'LNB power on', freqMHz: 'Receive frequency',
  rsMsps: 'Symbol rate, in the Modem box', requestNote: 'Request to the transmit side', requestModcod: 'Ask for MODCOD', sendRequest: 'Send request',
  siteBox: 'Site record', sRf: 'Carrier RF', sLo: 'LNB LO', siteNote: 'Site record', specNote: 'DC block|Teaching view', legendSignal: 'Received signal', legendSearch: 'Where the modem is searching',
  checkBox: 'Work the checks in this order|checklist|next check', mCenter: 'Carrier center', mWidth: '−3 dB width', mLevel: 'Total carrier power', mEs: 'Es/N0', mModcod: 'Detected MODCOD', mNeed: 'Ideal threshold',
  modemBox: 'Modem box', specBox: 'analyzer|noise floor|shaded band|dashed line', measureBox: 'What you can measure' };
const PAST = { report: ['siteBox', 'sRf'] }; // step 6's Do quotes the Carrier RF the Site record box gave at step 3 (Correction 8)
// (?<!\w), not \b, so a name that starts with a sign, as −3 dB width does, matches after a space.
const names = (t, r) => new RegExp(`(?<!\\w)(?:${NAMES_OF[r]})(?![\\w/])`, 'i').test(t);
test('steps with a hide list hide only rows their texts never name', () => {
  assert.ok(names('The Modem box reads Searching.', 'modemState')); assert.ok(!names('Symbol rate comes later.', 'rsMsps')); assert.ok(names('the dashed line', 'specBox'));
  assert.ok(names('The −3 dB width reads 6.0 MHz.', 'mWidth')); assert.ok(!names('BLOCKED', 'modemState')); assert.ok(names('LNB power is off. Tick LNB power on again.', 'lnbPower'));
  assert.deepEqual(Object.keys(HIDE).sort(), STEPS.filter((s) => s.hide).map((s) => s.id).sort());
  for (const [id, hide] of Object.entries(HIDE)) {
    const s = by(id), i = STEPS.indexOf(s);
    const all = [textOf(s, PASS[id]), ...(BRANCHES[id] ?? []).flatMap((c) => [part(s.do, moved(s, c)), part(s.after, moved(s, c))])].join(' ');
    for (const r of hide) {
      assert.ok(r in NAMES_OF, r); assert.ok(!names(all, r) || PAST[id]?.includes(r), `${id} names ${r}`);
      assert.ok(STEPS.slice(0, i).some((x) => x.show.includes(r)), `${id} hides ${r}, which no earlier step shows`);
    }
  }
});
