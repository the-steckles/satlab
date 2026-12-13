import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { part } from '../../lib/learn.js';
import { throughputMbps } from '../../lib/modcods.js';
import { DEMOD_HOLD_DB, MARGINAL_DB } from '../../lib/receiver.js';
import { CHOICES, KIND_NAMES, SLIDERS } from '../src/controls.js';
import { BEACON_MHZ, DEFAULTS, DOWN_CENTER_MHZ, evaluate, lockShare, spectrum, TP_HALF_MHZ, UP_CENTER_MHZ, usableShare } from '../src/model.js';
import { stripNames, t1 } from '../pins.js';
import { marginText, SITE_ROWS } from '../src/readouts.js';
import { ALWAYS, fixed, fullSetup, I, learnView, mergeState, NEVER_IN_LEARN, shownRows, STEPS } from '../src/steps.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const by = (id) => STEPS.find((s) => s.id === id);
// The step as the learner first sees it, and after the learner made a change, against that arrival.
const arrive = (s) => learnView(fullSetup(s.setup));
const moved = (s, change, seen = new Set()) => learnView(mergeState(fullSetup(s.setup), change), arrive(s), seen);
// Applies each change in turn, as the page renders after each, and collects what the step's events report.
function seenAlong(s, changes) {
  const seen = new Set(), start = arrive(s);
  let L = fullSetup(s.setup);
  for (const change of changes) { L = mergeState(L, change); for (const e of s.events?.(learnView(L, start, seen)) ?? []) seen.add(e); }
  return seen;
}
// What's happening and Do at arrival, What happened once the learner made the change, or each change of a list in turn.
function textOf(s, change) {
  const list = [change].flat(), L = list.reduce((a, c) => mergeState(a, c), fullSetup(s.setup));
  return [part(s.what, arrive(s)), part(s.do, arrive(s)), part(s.after, learnView(L, arrive(s), seenAlong(s, list)))].join(' ');
}

// The 1280×800 fit (answer 3), measured in the browser with the step passed and each step's longest What happened shown (QA round 1, F1).
// Each list hides site rows the step never names, so every named row ends above the fold. The lists are QA round 1's, per step,
// plus site:es at steps 8 and 11 and site:margin at step 11 after the controller's re-measure (step 11 no longer quotes a margin).
// The controller's 1280×800 re-measure of clarity round 1 adds the unnamed rows at steps 4, 12, 14, 16 and 17 (Receiver at 17).
// Steps 11, 15 and 17 also hide the Simulated interference box, which no text there uses while the interference is off (clarity round 1, item 14).
// Clarity round 2 lengthened steps 5 and 13, so they hide unnamed rows above the rows they name.
// Clarity round 3 hides the rows steps 3, 9 and 13 brought back unannounced, and pays for longer texts at steps 11, 15 and 19 (items 3, 12, 14 and 15).
const HIDE = {
  // The 1280×800 re-measures of round 2 put step 2's C/I row at 802, then 799 px, so step 2 hides the unnamed C/N rows and C/IM above C/I.
  adds: ['site:cnUp', 'site:cnDown', 'site:cim'],
  cliff: ['site:cnUp', 'site:cnDown', 'site:cim'],
  swept: ['site:cnUp', 'site:cnDown', 'site:cim', 'site:floor', 'site:inCarrier'],
  // Clarity round 4 hides the rows steps 9, 10 and 15 never name (items 8, 9 and 13), and shows the Receiver row again at step 14 (item 5).
  path: ['site:floor', 'site:inCarrier', 'site:cnUp', 'site:cnDown', 'site:cim'],
  // Clarity round 5 hides the C/N and C/IM rows steps 6 and 7 never name (M2), and the Site A conditions box at steps 15 and 16 (M6).
  // Step 15 also hides the Receiver row, which its text never names, so the drive sentence (M6) cannot push C/IM past 785 px.
  rings: ['site:cnUp', 'site:cnDown', 'site:cim'],
  cloud: ['site:cnUp', 'site:cnDown', 'site:cim'],
  frequency: ['site:cnUp', 'site:cnDown', 'site:cim'],
  // Step 13 also hides Carrier change, which its text never names, so the Noise floor beside carrier row stays within 785 px (measured 788 px before).
  pol: ['site:es', 'site:beacon', 'site:cnUp', 'site:cnDown', 'site:cim', 'site:inCarrier', 'site:carrier'],
  tone: ['site:receiver', 'site:es', 'site:margin', 'site:cnUp', 'site:cnDown', 'site:cim'],
  spread: ['site:cnUp', 'site:cnDown', 'site:cim', 'site:es'],
  beacon: ['site:cnUp', 'site:cnDown', 'site:cim', 'site:ci', 'site:es', 'site:margin', 'interfererBox', 'site:inCarrier'],
  neighbour: ['site:cnUp', 'site:cnDown', 'site:cim', 'site:inCarrier', 'site:es'],
  robbing: ['site:opp', 'site:beacon', 'site:inCarrier', 'site:cnDown', 'site:cnUp', 'site:floor', 'site:es', 'site:margin', 'site:cim', 'site:ci', 'site:carrier'],
  // Steps 15 and 16 name the note in the Where the transponder’s power goes box, so the unnamed waterfall above that box hides (round 4, item 13).
  alc: ['interfererBox', 'site:beacon', 'site:opp', 'site:ci', 'site:floor', 'site:inCarrier', 'waterfall', 'conditionsBox', 'site:receiver'],
  alcrob: ['site:opp', 'site:beacon', 'site:inCarrier', 'site:cnDown', 'site:cnUp', 'site:floor', 'site:ci', 'waterfall', 'conditionsBox'],
  overdrive: ['site:beacon', 'site:opp', 'site:inCarrier', 'site:cnUp', 'site:cnDown', 'site:ci', 'site:es', 'interfererBox', 'site:receiver'],
  respond: ['icDb', 'offsetMHz', 'iKind', 'iPath', 'rainDb', 'mispointDb', 'trimDb', 'alc', 'iboDb', 'cwNote', 'narrowMHz', 'wideMHz', 'interfererBox', 'conditionsBox', 'txBox',
    'site:beacon', 'site:opp', 'site:floor', 'site:inCarrier', 'site:cnUp', 'site:cnDown', 'site:cim'],
  report: ['icDb', 'offsetMHz', 'iKind', 'iPath', 'rainDb', 'mispointDb', 'trimDb', 'alc', 'iboDb', 'cwNote', 'narrowMHz', 'wideMHz', 'interfererBox', 'conditionsBox', 'txBox', 'carrierBox', 'carrierMHz', 'modcod', 'rateNote',
    'powerBox', 'tpNote', 'site:beacon', 'site:opp', 'site:floor', 'site:inCarrier', 'site:cnUp', 'site:cnDown', 'site:cim', 'site:carrier'],
};

const SETUPS = [
  {},
  { p: I({ kind: 'cw', icDb: -30, offsetMHz: -8 }) },
  { p: I({ kind: 'cw', icDb: -15, offsetMHz: -8 }) },
  { p: I({ kind: 'cw', icDb: -10, offsetMHz: 0 }) },
  { p: I({ kind: 'cw', icDb: -7, offsetMHz: -8 }) },
  { p: { modcod: 'QPSK 3/4', ...I({ kind: 'cw', icDb: -20, offsetMHz: -8 }) } },
  { p: { modcod: 'QPSK 3/4', ...I({ kind: 'cw', icDb: -9, offsetMHz: -8, narrowMHz: 3 }) } },
  { p: I({ kind: 'cw', icDb: -7, offsetMHz: -8 }) },
  { p: I({ kind: 'swept', icDb: 0, offsetMHz: 0, spanMHz: 32, sweepS: 8 }) },
  { p: I({ kind: 'cw', icDb: -7, offsetMHz: -8 }) },
  {},
  { p: { mispointDb: 2, ...I({ source: 'asi', kind: 'partial', path: 'downlink', icDb: -14, offsetMHz: -8, bwMHz: 10 }) } },
  { p: I({ source: 'xpol', kind: 'partial', icDb: -3, offsetMHz: -6, bwMHz: 8 }) },
  { p: I({ kind: 'cw', icDb: 0, offsetMHz: 0 }), view: 'output' },
  { p: { trimDb: -5, neighborTrimDb: -5 }, view: 'output' },
  { p: I({ kind: 'cw', icDb: 10, offsetMHz: 0 }), view: 'output' },
  {},
  { p: I({ kind: 'cw', icDb: -7, offsetMHz: -8 }) },
  { p: I({ kind: 'partial', icDb: 3, offsetMHz: -8, bwMHz: 6 }) },
];

test('every setup is the base plus the step\'s own changes, at Yours, unpaused, at t = 0', () => {
  for (const s of STEPS) { const L = fullSetup(s.setup); assert.equal(L.pol, 'co', s.id); assert.equal(L.paused, false, s.id); assert.equal(L.t, 0, s.id); assert.ok(s.setup, s.id); }
  assert.deepEqual(STEPS.map((s) => s.setup), SETUPS);
  assert.deepEqual(fullSetup().p, DEFAULTS); assert.equal(fullSetup().p.interferer.on, false); assert.equal(fullSetup().view, 'A');
  const L = fullSetup({ p: { iboDb: 3, interferer: { icDb: 5 } }, view: 'B' });
  assert.deepEqual([L.p.iboDb, L.p.interferer.icDb, L.p.interferer.kind, L.view], [3, 5, 'cw', 'B']);
  assert.equal(DEFAULTS.interferer.icDb, -10); // setups copy, never write through
});
test('no step passes on arrival', () => { for (const s of STEPS) { const v = arrive(s); assert.equal(s.done(v, new Set(s.events?.(v) ?? [])), false, s.id); } });
test('a view copies the Learn state', () => {
  const L = fullSetup(STEPS[0].setup), v = learnView(L); L.p.interferer.icDb = 5; L.p.modcod = 'QPSK 1/2'; L.view = 'B';
  assert.equal(v.p.interferer.icDb, DEFAULTS.interferer.icDb); assert.equal(v.p.modcod, DEFAULTS.modcod); assert.equal(v.view, 'A');
  assert.equal(v.A, v.r.sites.A); assert.equal(v.liveA, 'Locked'); assert.equal(v.lock, 1); assert.equal(v.usable, 1);
});
test('shownRows adds each step to the ones before, keeps the always rows, and drops the step\'s own hide list', () => {
  const steps = [{ show: ['a', 'b'] }, { show: ['c'], hide: ['a'] }, { show: ['d'] }];
  assert.deepEqual([...shownRows(steps, 1)].sort(), ['b', 'c', ...ALWAYS].sort()); assert.deepEqual([...shownRows(steps, 2)].sort(), ['a', 'b', 'c', 'd', ...ALWAYS].sort());
});
test('every row a step shows exists, and no step shows a never-row', () => {
  for (const s of STEPS) for (const r of [...s.show, ...(s.hide ?? [])]) {
    assert.ok(html.includes(`data-row="${r}"`) || /^(site|view|legend):/.test(r), `${s.id}: ${r}`); assert.ok(!NEVER_IN_LEARN.includes(r), `${s.id} shows ${r}`);
  }
});
// The section that holds each row, read from index.html by hand.
const BOX = {
  carrierMHz: 'carrierBox', modcod: 'carrierBox', rateNote: 'carrierBox', iboDb: 'carrierBox', trimDb: 'txBox', alc: 'txBox',
  iKind: 'interfererBox', iPath: 'interfererBox', icDb: 'interfererBox', offsetMHz: 'interfererBox', cwNote: 'interfererBox', narrowMHz: 'interfererBox', wideMHz: 'interfererBox',
  rainDb: 'conditionsBox', mispointDb: 'conditionsBox', 'site:*': 'siteBox', tpNote: 'siteBox', 'legend:*': 'powerBox', 'label:*': 'specBox', 'view:*': 'specBox', pol: 'specBox', pause: 'specBox', waterfall: 'specBox', iqNote: 'iqBox',
};
test('every shown row sits in a shown section, and no shown control section is empty', () => {
  STEPS.forEach((s, i) => {
    const shown = shownRows(STEPS, i), rowBox = (r) => BOX[r] ?? BOX[r.split(':')[0] + ':*'];
    // A box the step itself hides takes the box's rows with the box.
    for (const r of shown) if (rowBox(r) && !s.hide?.includes(rowBox(r))) assert.ok(shown.has(rowBox(r)), `${s.id}: ${r} needs ${rowBox(r)}`);
    for (const box of ['carrierBox', 'txBox', 'interfererBox', 'conditionsBox']) if (shown.has(box)) assert.ok([...shown].some((r) => rowBox(r) === box), `${s.id}: ${box} is empty`);
  });
});
test('step 1 passes on Site B receiver and on nothing else', () => {
  for (const [view, ok] of [['B', true], ['A', false], ['input', false], ['output', false]]) assert.equal(by('sites').done(moved(by('sites'), { view }), new Set()), ok, view);
});
test('fixed notes a moved control, a Do undone, and a Type the step did not choose', () => {
  const f = fixed(['icDb'], 'Done.', (v) => v.p.interferer.icDb === 0, { kinds: ['cw'], back: 'cw', why: 'to see the tone' });
  const start = learnView(fullSetup({ p: { interferer: { on: true } } }));
  const at = (p) => f.after(learnView(fullSetup({ p: { ...p, interferer: { on: true, ...p.interferer } } }), start));
  const note = 'Done. These readings are from the step’s setup with the Do done. Press Restart and do the step again to see them.';
  assert.equal(at({ interferer: { icDb: 0 } }), 'Done.');
  assert.equal(at({ interferer: { icDb: 1 } }), note); // the Do left the pass
  assert.equal(at({ rainDb: 3, interferer: { icDb: 0 } }), note); // a control outside the step's own moved
  assert.equal(at({ interferer: { icDb: 0, kind: 'swept' } }), 'Type now reads Swept. Set Type back to CW (single tone) to see the tone.');
});

// The change each step's Do asks for, and every number string the step states. Model values are checked below.
const PASS = {
  sites: { view: 'B' }, adds: { p: I({ icDb: -15 }) }, cliff: { p: I({ icDb: -11 }) }, tone: { p: I({ icDb: -17 }) }, frequency: { p: I({ offsetMHz: 8 }) },
  rings: { p: I({ icDb: -9 }) }, cloud: { p: I({ kind: 'narrow' }) }, spread: { p: I({ kind: 'barrage' }) }, swept: { paused: true, t: 1 },
  path: { p: I({ path: 'downlink' }), view: 'output' }, beacon: [{ p: { rainDb: 6 } }, { p: { rainDb: 0, mispointDb: 6 } }], neighbour: { p: { mispointDb: 0 } },
  pol: { pol: 'x' }, robbing: { p: I({ icDb: 10 }), view: 'input' }, alc: { p: { alc: true } }, alcrob: { p: { alc: true } }, overdrive: { p: { iboDb: -3 } },
  respond: { p: { carrierMHz: 0 } }, report: { view: 'input' },
};
// Steps whose What happened has more branches than PASS reaches: each change here adds that branch's What happened to the pinned text.
const ALSO = { respond: [{ p: { modcod: 'QPSK 3/4' } }] };
const PINNED = {
  sites: ['36 MHz', '12500 MHz', '−8 MHz', '+8 MHz', '100 kHz', '150 K', '16.7 dB', '22.0 dB', '20.0 dB', '22.8 dB', '10.2 dB', '6.5 dB'],
  adds: ['30 dB', '−8 MHz', '30.0 dB', '15.0 dB', '16.5 to 12.7 dB', '6.3 to 2.5 dB', '−15 dB'],
  // −0.3 dB is the live margin at the PASS Level, read through marginText.
  cliff: ['2.5 dB', '4 dB', '−12.5', '−11.5 dB', '−3 dB', '+2 dB', '−0.3 dB', 'below 1 dB'],
  tone: ['0 MHz', 'about +7 dB', 'a tenth', '−17 dB', 'about 0 dB', '0.1 MHz', '5 MHz', '50 slices', '50 times is 17 dB'],
  frequency: ['−3.8 dB', '+8 MHz', '6.1 dB'],
  rings: ['4.0 dB', '15.0 dB', '11.0 dB', '−9 dB', '8.2 dB', '4.2 dB'],
  cloud: ['3 MHz', '8.3 dB', 'about 7 dB'],
  spread: ['−3.8 dB', '36 MHz', '5 MHz', 'a seventh', '6.8 to 15.5 dB', '2.8 dB', '3.0 dB', '3.8 dB', '+11.1', '+4.2 dB'],
  swept: ['Level of 0 dB', '8 s', '81%', '72%'],
  path: ['14250 MHz', '6.5 dB', '−3.7 dB'],
  // 6 dB and 0 dB are the slider values the Do asks for.
  beacon: ['6 dB', '0 dB', '6.0 dB', '1.2 dB', '2.0 dB'],
  neighbour: ['9.0 dB', '−2.1 dB', '−2.0 dB', '9.0 to 17.0 dB', '2 dB', '+6.9 dB', '10 MHz', '0 dB', '6 dB'],
  pol: ['−6 MHz', '+8 MHz', '−5.1 dB', 'about −5 dB', 'about 10 dB', '+15.0 dB', '15 dB', '30 dB'],
  robbing: ['Level of 0 dB', '31%', '37%', '1.0 dB', '1.6 dB', '+10 dB', '−4.2 dB', '10 times', '94%', 'about 0 dB'],
  // −5 dB is the setup's fade, which Carrier change does not follow near saturation.
  alc: ['−5.0 dB', '−5 dB', '−3.7', '13.6', '4.7 dB', '−0.3', '14.5', '22.0 dB', '17.0', '32.4', '23.0'],
  alcrob: ['+10 dB', '−10.8 dB', '7.8 dB', '−9.0 dB', '9.0 dB', '9.0 to 23.0 dB', '6.0 to 10.4 dB'],
  // 0 dB is saturation, so −3 dB is 3 dB past saturation.
  overdrive: ['6 dB', '−3 dB', '0 dB', '3 dB past', '1.9 dB', '−1.6 dB', '22.8 to 9.0 dB', '8.6 dB'],
  respond: ['−3.8 dB', '6.4 dB', '6.1 dB', '15.0 Mbit/s', '2.4 dB', '7.5 Mbit/s'],
  report: ['3 to 4 dB'],
};
test('every number a step states is pinned to the model', () => {
  for (const s of STEPS) {
    let t = [textOf(s, PASS[s.id]), ...(ALSO[s.id] ?? []).map((c) => part(s.after, moved(s, c)))].join(' ');
    for (const n of PINNED[s.id]) assert.ok(t.includes(n), `${s.id} says ${n}`);
    // Longest first, so a short pin cannot eat the middle of a longer one.
    for (const n of [...PINNED[s.id]].sort((a, b) => b.length - a.length)) t = t.split(n).join('');
    assert.doesNotMatch(stripNames(t), /\d/, `${s.id}: ${t}`);
  }
  const r = evaluate({}), { A, B } = r.sites;
  assert.deepEqual([t1(A.esn0), t1(A.cnUp), t1(A.cnDown), t1(A.cim), t1(r.need), t1(A.margin), t1(B.margin)], ['16.7', '22.0', '20.0', '22.8', '10.2', '6.5', '6.5']);
  assert.deepEqual([2 * TP_HALF_MHZ, DEFAULTS.carrierMHz, DEFAULTS.neighborMHz, A.state, B.state], [36, -8, 8, 'Locked', 'Locked']);
  assert.deepEqual([DOWN_CENTER_MHZ, UP_CENTER_MHZ], [12500, 14250]); // the axis centres steps 1 and 10 quote
});

// Site A on a step's setup with a change applied.
const siteA = (id, change = {}) => learnView(mergeState(fullSetup(by(id).setup), change)).A;
const icAt = (id, icDb) => siteA(id, { p: I({ icDb }) });
test('steps 2 and 3 quote the model', () => {
  assert.deepEqual([-30, -15].map((l) => [t1(icAt('adds', l).iDb), t1(icAt('adds', l).esn0), t1(icAt('adds', l).margin)]), [['30.0', '16.5', '6.3'], ['15.0', '12.7', '2.5']]);
  assert.equal(by('adds').setup.p.interferer.icDb, -30); assert.equal(by('adds').setup.p.interferer.offsetMHz, -8);
  assert.equal(t1(siteA('cliff').margin), '2.5');
  const levels = Array.from({ length: 71 }, (_, k) => -15 + k / 2);
  assert.equal(levels.find((l) => icAt('cliff', l).margin < 0), -11); // 4 dB above the setup's −15
  assert.deepEqual(levels.filter((l) => icAt('cliff', l).state === 'Marginal'), [-12.5, -12, -11.5]);
  assert.equal(levels.find((l) => icAt('cliff', l).state === 'Lost'), 2);
  // Lost is Es/N0 below −3 dB, which the cliff setup first reaches at a Level of +2 dB.
  assert.equal(DEMOD_HOLD_DB, -3);
  for (const l of levels) assert.equal(icAt('cliff', l).state === 'Lost', icAt('cliff', l).esn0 < DEMOD_HOLD_DB, l);
  assert.equal(marginText(icAt('cliff', -11).margin), '−0.3 dB');
  assert.equal(MARGINAL_DB, 1); // "When the margin falls below 1 dB, the Receiver row reads Marginal"
});
test('step 4 quotes the trace and the density sum from the model', () => {
  const bin = (s, mhz) => Math.round(+s.db[Math.round(((mhz - s.lowMHz) / (s.highMHz - s.lowMHz)) * (s.db.length - 1))].toFixed(1)) + 0; // + 0 turns −0 into 0
  const at = (l) => spectrum(mergeState(fullSetup(by('tone').setup), { p: I({ icDb: l }) }).p, 'A', 0);
  assert.equal(bin(at(-10), 0), 7); assert.equal(bin(at(-17), 0), 0); assert.equal(bin(at(-17), -8), 0);
  assert.equal(by('tone').setup.p.interferer.icDb, -10); // a tenth of the carrier's power
  assert.equal(by('tone').setup.p.interferer.offsetMHz, 0); // midway between Yours and Other
  assert.equal(moved(by('tone'), PASS.tone).A.iDb, Infinity); // the C/I row shows a dash
  const binMHz = 52 / 511;
  assert.equal(Math.round(10 * Math.log10(5 / binMHz)), 17); assert.equal(Math.round(5 / binMHz / 10) * 10, 50); assert.equal(Math.round(10 * Math.log10(50)), 17); assert.equal(binMHz.toFixed(1), '0.1');
});
test('steps 5 to 8 quote the model', () => {
  const off = (o) => siteA('frequency', { p: I({ offsetMHz: o }) });
  assert.deepEqual([t1(off(-8).margin), t1(off(8).margin), t1(off(8).neighborMargin)], ['−3.8', '6.1', '−3.8']);
  assert.equal(evaluate(fullSetup(by('rings').setup).p).need.toFixed(1), '4.0');
  assert.deepEqual([-20, -9].map((l) => [t1(icAt('rings', l).esn0), t1(icAt('rings', l).margin), icAt('rings', l).state]), [['15.0', '11.0', 'Locked'], ['8.2', '4.2', 'Locked']]);
  assert.equal(t1(siteA('cloud', PASS.cloud).esn0), '8.3'); assert.equal(by('cloud').setup.p.interferer.narrowMHz, 3);
  // Step 7: the 3 MHz signal's density sits about 7 dB below your carrier's flat top, so the trace at −8 MHz barely rises.
  const c = mergeState(fullSetup(by('cloud').setup), PASS.cloud).p, cs = spectrum(c, 'A', 0);
  assert.equal(Math.round(-(c.interferer.icDb + 10 * Math.log10(c.rsMHz / c.interferer.narrowMHz))), 7);
  assert.ok(+cs.db[Math.round(((-8 - cs.lowMHz) / (cs.highMHz - cs.lowMHz)) * (cs.db.length - 1))] < 1.5, 'the step 7 block hides inside your carrier');
  const w = siteA('spread', PASS.spread), cw = siteA('spread');
  assert.deepEqual([t1(cw.margin), t1(cw.iDb), t1(w.iDb), t1(w.margin), w.state, t1(w.neighborMargin), t1(w.floorDeltaDb)], ['−3.8', '6.8', '15.5', '2.8', 'Locked', '3.0', '3.8']);
  assert.deepEqual([t1(cw.inCarrierDeltaDb), t1(w.inCarrierDeltaDb)], ['11.1', '4.2']); // In-carrier N+I fell from +11.1 to +4.2 dB
  assert.equal(fullSetup(by('spread').setup).p.interferer.wideMHz, 36); assert.equal(Math.round(36 / 5), 7);
});
test('step 9 quotes the shares from the model', () => {
  const p = fullSetup(by('swept').setup).p;
  assert.deepEqual([p.interferer.icDb, p.interferer.sweepS, Math.round(lockShare(p) * 100), Math.round(usableShare(p) * 100)], [0, 8, 81, 72]); // a Level of 0 dB
});

// The step at a Level, and the Level one slider step either side of the one the step asks for.
test('steps 2, 4 and 6 pass at their Level and not one slider step either side', () => {
  for (const [id, l] of [['adds', -15], ['tone', -17], ['rings', -9]]) {
    for (const [x, ok] of [[l, true], [l - 0.5, false], [l + 0.5, false]]) assert.equal(by(id).done(moved(by(id), { p: I({ icDb: x }) }), new Set()), ok, `${id} ${x}`);
  }
});
test('steps 7 and 8 pass on their Type only', () => {
  for (const [id, want] of [['cloud', 'narrow'], ['spread', 'barrage']]) for (const k of Object.keys(KIND_NAMES)) assert.equal(by(id).done(moved(by(id), { p: I({ kind: k }) }), new Set()), k === want, `${id} ${k}`);
});
test('step 3 passes once the margin is gone, Lost included', () => {
  for (const [l, ok] of [[-11.5, false], [-11, true], [2, true], [20, true]]) assert.equal(by('cliff').done(moved(by('cliff'), { p: I({ icDb: l }) }), new Set()), ok, l);
});
test('step 3 reads the live state, says so when the margin is back, and names Lost', () => {
  const after = (l) => part(by('cliff').after, moved(by('cliff'), { p: I({ icDb: l }) }));
  assert.match(after(-11), /reads Demod locked, FEC failing, with a margin of −0\.3 dB\./);
  assert.match(after(-12), /^The Level now leaves margin above zero again\. Raise the Level past −11\.5 dB to see the cliff\./);
  assert.match(after(5), /reads Lost, with a margin of −17\.6 dB\./); assert.match(after(5), /reads Lost, the C-band site’s word/);
});
test('step 5 passes with the tone on the other carrier and on nothing else', () => {
  for (const [o, ok] of [[5.5, true], [8, true], [10.5, true], [5, false], [11, false], [-8, false], [0, false]]) assert.equal(by('frequency').done(moved(by('frequency'), { p: I({ offsetMHz: o }) }), new Set()), ok, o);
  assert.equal(by('frequency').done(moved(by('frequency'), { p: I({ offsetMHz: 0, icDb: 10 }) }), new Set()), false); // robbing fails both, but the tone is on neither
});
test('step 5 reads the live view in each of the four places the tone can be', () => {
  const after = (x) => part(by('frequency').after, moved(by('frequency'), { p: I(x) }));
  assert.match(after({ offsetMHz: -8 }), /The C\/I row reads 6\.8 dB/);
  assert.match(after({ offsetMHz: 8 }), /The Receiver row for Site A reads Locked, with a margin of 6\.1 dB, and the Other carrier row reads Demod locked, FEC failing, −3\.8 dB\./);
  assert.match(after({ offsetMHz: 0 }), /^No interference lands on either carrier/);
  assert.match(after({ offsetMHz: 0, icDb: 10 }), /^Every carrier fell, though no interference lands on either carrier.*step 14 explains/);
  // On the other carrier, a tone strong enough to rob: your carrier falls below the 6.1 dB the tone leaves at the setup's Level.
  const robbed = /The tone lands only on the other carrier, yet your carrier fell below 6\.1 dB too, because a tone this strong takes the satellite’s power from every carrier, which step 14 explains\./;
  assert.match(after({ offsetMHz: 8, icDb: 10 }), /^The Receiver row for Site A reads Demod locked, FEC failing, with a margin of −4\.2 dB, and the Other carrier row reads Lost, −25\.2 dB\./);
  assert.match(after({ offsetMHz: 8, icDb: 0 }), /^The Receiver row for Site A reads Locked, with a margin of 4\.7 dB, and the Other carrier row reads Demod locked, FEC failing, −11\.1 dB\./);
  assert.match(after({ offsetMHz: 8, icDb: 6 }), /^The Receiver row for Site A reads Marginal, with a margin of 0\.2 dB,/);
  for (const l of [-6, 0, 6, 10]) { assert.match(after({ offsetMHz: 8, icDb: l }), robbed, l); assert.doesNotMatch(after({ offsetMHz: 8, icDb: l }), /either carrier|hurts only/, l); }
  for (const l of [-7, -6.5]) assert.match(after({ offsetMHz: 8, icDb: l }), /A tone hurts only the carrier the tone lands on\./, l);
  assert.match(after({ offsetMHz: 8, icDb: -15 }), /^The tone lands on the other carrier, but the Other carrier row still reads Locked, 2\.5 dB\./);
  const at = (l) => siteA('frequency', { p: I({ offsetMHz: 8, icDb: l }) });
  assert.deepEqual([[10, 'margin'], [10, 'neighborMargin'], [0, 'margin'], [0, 'neighborMargin'], [6, 'margin'], [-15, 'neighborMargin']].map(([l, k]) => marginText(at(l)[k])), ['−4.2 dB', '−25.2 dB', '4.7 dB', '−11.1 dB', '0.2 dB', '2.5 dB']);
  assert.deepEqual([at(-7).margin.toFixed(1), at(-6.5).margin.toFixed(1), at(-6).margin.toFixed(1)], ['6.1', '6.1', '6.0']);
});
test('step 7 and later guard a Type the setup did not choose', () => {
  for (const k of ['swept', 'partial', 'barrage']) assert.equal(part(by('cloud').after, moved(by('cloud'), { p: I({ kind: k }) })), `Type now reads ${KIND_NAMES[k]}. Set Type back to Narrowband (modulated) to compare the cloud with the rings.`);
  assert.match(part(by('cloud').after, moved(by('cloud'), PASS.cloud)), /8\.3 dB/);
  for (const k of ['swept', 'partial', 'narrow']) assert.equal(part(by('spread').after, moved(by('spread'), { p: I({ kind: k }) })), `Type now reads ${KIND_NAMES[k]}. Set Type back to Wideband to compare the spread signal with the tone.`);
  for (const k of ['cw', 'partial']) assert.equal(part(by('swept').after, moved(by('swept'), { p: I({ kind: k }) })), `Type now reads ${KIND_NAMES[k]}. Set Type back to Swept to see the readings this step quotes.`);
});
test('step 9 passes only on a pause while Site A is not Locked, and asks again after a pause while Locked', () => {
  const s = by('swept'), at = (x) => moved(s, x);
  assert.equal(s.done(at({ paused: true, t: 1 }), new Set()), true); // Demod locked, FEC failing
  assert.equal(s.done(at({ paused: true, t: 1.5 }), new Set()), true); // Reacquiring
  assert.equal(at({ t: 1.5 }).liveA, 'Reacquiring');
  for (const x of [{ paused: true, t: 0 }, { t: 1 }]) assert.equal(s.done(at(x), new Set()), false, JSON.stringify(x));
  // A CW tone on your carrier also fails Site A, but the step teaches the sweep.
  const cw = at({ p: I({ kind: 'cw', offsetMHz: -8 }), paused: true }); assert.notEqual(cw.liveA, 'Locked'); assert.equal(s.done(cw, new Set()), false);
  const retry = 'Site A read Locked at the moment you paused.';
  assert.ok(part(s.do, at({ paused: true, t: 0 })).includes(retry)); for (const x of [{}, { paused: true, t: 1 }, { t: 0 }]) assert.ok(!part(s.do, at(x)).includes(retry), JSON.stringify(x));
});
test('steps 2 to 9 show the rows and carry the tags from the plan table', () => {
  const TABLE = [
    ['adds', ['interfererBox', 'icDb', 'site:ci'], ['interference', 'c-i'], ['c-n-i', 'test-tone', 'es-n0', 'link-margin'], HIDE.adds],
    ['cliff', [], [], ['lock-state', 'fec', 'link-margin'], HIDE.cliff],
    ['tone', ['offsetMHz', 'cwNote', 'waterfall', 'pause'], ['cw', 'waterfall'], ['test-tone', 'rbw', 'channel-power', 'spectrum'], HIDE.tone],
    ['frequency', ['site:other'], [], ['carrier', 'c-i'], HIDE.frequency],
    ['rings', ['iqBox', 'iqNote'], ['iq', 'constellation'], ['symbol-rate', 'modcod', 'mer', 'es-n0'], HIDE.rings],
    ['cloud', ['iKind', 'narrowMHz'], ['modulated-interference'], ['cw', 'iq', 'occupied-bandwidth', 'noise'], HIDE.cloud],
    ['spread', ['wideMHz', 'site:floor', 'site:inCarrier'], [], ['noise-floor', 'c-i', 'modulated-interference'], HIDE.spread],
    ['swept', [], ['swept-interference', 'reacquisition'], ['waterfall', 'lock-state'], HIDE.swept],
  ];
  assert.deepEqual(STEPS.slice(1, 9).map((s) => s.id), TABLE.map((r) => r[0]));
  for (const [id, show, introduces, uses, hide = undefined] of TABLE) assert.deepEqual([by(id).show, by(id).introduces, by(id).uses, by(id).hide], [show, introduces, uses, hide], id);
});
test('the fixed What happened notes a moved control outside the step\'s own', () => {
  const note = /Press Restart and do the step again to see them\.$/;
  assert.doesNotMatch(part(by('adds').after, moved(by('adds'), PASS.adds)), note);
  assert.match(part(by('adds').after, moved(by('adds'), { p: I({ icDb: -15, offsetMHz: -7 }) })), note);
  assert.match(part(by('swept').after, moved(by('swept'), { p: I({ icDb: -1 }) })), note); // step 9 owns no control
  assert.doesNotMatch(part(by('swept').after, moved(by('swept'), PASS.swept)), note);
});
// Every live Do variant: steps 5, 9 and 11 rewrite the Do as the learner works.
const LIVE_DO = {
  frequency: [{ p: I({ offsetMHz: 8, icDb: -15 }) }],
  swept: [{ paused: true, t: 0 }, { p: I({ icDb: -30 }) }, { p: I({ icDb: -30 }), paused: true }],
  beacon: [[{ p: { rainDb: 6 } }], [{ p: { mispointDb: 6 } }], [{ p: { rainDb: 6, mispointDb: 6 } }], [{ p: { rainDb: 6 } }, { p: { rainDb: 6, mispointDb: 6 } }]],
};
const liveDos = (s) => [part(s.do, arrive(s)), ...(LIVE_DO[s.id] ?? []).map((c) => { const cs = [c].flat(); return part(s.do, moved(s, cs.at(-1), seenAlong(s, cs))); })];
test('every step fits What\'s happening and Do in 700 characters, in every live Do', () => {
  for (const s of STEPS) for (const d of liveDos(s)) { const n = part(s.what, arrive(s)).length + d.length; assert.ok(n <= 700, `${s.id}: ${n} characters: ${d}`); }
  assert.equal(new Set(liveDos(by('beacon'))).size, 4); assert.equal(new Set(liveDos(by('swept'))).size, 3); assert.equal(new Set(liveDos(by('frequency'))).size, 2);
});
test('step 2 locates the Level slider by the slider\'s box, never by a column', () => {
  for (const s of STEPS) assert.doesNotMatch(textOf(s, PASS[s.id]), /left column|right column/, s.id);
  assert.match(part(by('adds').what, arrive(by('adds'))), /The new slider, Level relative to nominal carrier, is in the Simulated interference box\./);
});
test('step 5\'s Do says when the tone lands on the other carrier but the other carrier still reads Locked', () => {
  const s = by('frequency'), line = 'The tone lands on the other carrier, but the Other carrier row still reads Locked. Raise Level relative to nominal carrier, in the Simulated interference box, to −7 dB, or press Restart.';
  const low = moved(s, { p: I({ offsetMHz: 8, icDb: -15 }) }), ok = moved(s, { p: I({ offsetMHz: 8, icDb: -7 }) });
  assert.ok(part(s.do, low).endsWith(` ${line}`)); assert.equal(s.done(low, new Set()), false);
  assert.ok(!part(s.do, ok).includes('still reads')); assert.equal(s.done(ok, new Set()), true);
  for (const x of [{}, { p: I({ offsetMHz: 0, icDb: -15 }) }, { p: I({ offsetMHz: -8, icDb: -15 }) }]) assert.ok(!part(s.do, moved(s, x)).includes('still reads'), JSON.stringify(x));
  assert.equal(s.setup.p.interferer.icDb, -7); // −7 dB is the setup's Level
});

// Steps 10 to 19.
test('the step after step 9 opens unpaused and does not pass', () => {
  const next = STEPS[STEPS.indexOf(by('swept')) + 1], L = fullSetup(next.setup);
  assert.equal(L.paused, false); assert.equal(L.t, 0); assert.equal(next.done(arrive(next), new Set()), false);
});
test('step 9 says when the Receiver row cannot leave Locked, and how to get the swept tone back', () => {
  const s = by('swept'), stuck = 'never leaves Locked. Press Restart to bring';
  for (const x of [{ p: I({ icDb: -30 }) }, { p: I({ icDb: -30 }), paused: true }, { p: I({ kind: 'cw', offsetMHz: 0 }) }]) assert.ok(part(s.do, moved(s, x)).includes(stuck), JSON.stringify(x));
  for (const x of [{}, { paused: true, t: 0 }, { p: I({ icDb: -10 }) }]) assert.ok(!part(s.do, moved(s, x)).includes(stuck), JSON.stringify(x));
  assert.ok(!part(s.do, moved(s, { p: I({ icDb: -30 }), paused: true })).includes('Site A read Locked at the moment you paused')); // the retry line would ask the impossible
});
test('no step\'s events depend on the time, so the frame loop never needs a seen-event pass', () => {
  for (const s of STEPS.filter((x) => x.events)) for (const c of [{}, { p: { rainDb: 6 } }, { p: { mispointDb: 6 } }]) {
    const at = (t) => s.events(learnView({ ...mergeState(fullSetup(s.setup), c), t }, arrive(s)));
    assert.deepEqual(at(1.3), at(0), s.id);
  }
});
test('step 10 passes on Downlink with Transponder output, in either order', () => {
  const s = by('path'), go = (...c) => s.done(moved(s, c.reduce((a, x) => ({ ...a, ...x, p: { ...a.p, ...x.p } }), {})), new Set());
  assert.equal(go({ view: 'output' }, { p: I({ path: 'downlink' }) }), true); assert.equal(go({ p: I({ path: 'downlink' }) }, { view: 'output' }), true);
  assert.equal(go({ p: I({ path: 'downlink' }) }), false); assert.equal(go({ view: 'output' }), false);
});
test('step 14 passes on +10 dB with Satellite input, in either order, and not on one part', () => {
  const s = by('robbing'), go = (...c) => s.done(moved(s, c.reduce((a, x) => ({ ...a, ...x, p: { ...a.p, ...x.p } }), {})), new Set());
  assert.equal(go({ view: 'input' }, { p: I({ icDb: 10 }) }), true); assert.equal(go({ p: I({ icDb: 10 }) }, { view: 'input' }), true);
  for (const c of [{ p: I({ icDb: 10 }) }, { view: 'input' }, { p: I({ icDb: 10 }), view: 'A' }, { p: I({ icDb: 9.5 }), view: 'input' }]) assert.equal(go(c), false, JSON.stringify(c));
  assert.equal(s.done(arrive(s), new Set()), false);
});
test('step 11 passes on both parts in either order, and not on one part or both sliders up', () => {
  const s = by('beacon'), run = (cs) => s.done(moved(s, cs.at(-1), seenAlong(s, cs)), seenAlong(s, cs));
  assert.equal(run([{ p: { rainDb: 6 } }, { p: { rainDb: 0, mispointDb: 6 } }]), true); assert.equal(run([{ p: { mispointDb: 6 } }, { p: { rainDb: 6, mispointDb: 0 } }]), true);
  for (const cs of [[{ p: { rainDb: 6 } }], [{ p: { mispointDb: 6 } }], [{ p: { rainDb: 6, mispointDb: 6 } }]]) assert.equal(run(cs), false, JSON.stringify(cs));
  const both = 'Set one back to 0 dB';
  assert.ok(part(s.do, moved(s, { p: { rainDb: 6, mispointDb: 6 } })).includes(both)); assert.ok(!part(s.do, moved(s, { p: { rainDb: 6 } })).includes(both));
});
test('step 11\'s Do is replaced by the part still to do once one part is recorded', () => {
  const s = by('beacon'), doAfter = (cs) => part(s.do, moved(s, cs.at(-1), seenAlong(s, cs)));
  assert.equal(doAfter([{ p: { rainDb: 6 } }]), 'Rain fade is recorded. Now set Rain fade, in the Site A conditions box, to 0 dB and Antenna mispointing loss to 6 dB.');
  assert.equal(doAfter([{ p: { mispointDb: 6 } }]), 'Mispointing is recorded. Now set Rain fade, in the Site A conditions box, to 6 dB and Antenna mispointing loss to 0 dB.');
  assert.doesNotMatch(part(s.do, arrive(s)), /recorded|Set one/);
  // Both up beats the reminder.
  for (const cs of [[{ p: { rainDb: 6, mispointDb: 6 } }], [{ p: { rainDb: 6 } }, { p: { rainDb: 6, mispointDb: 6 } }]]) assert.match(doAfter(cs), /^Both sliders, in the Site A conditions box, are above 0 dB\. Set one back to 0 dB, so only one cause acts at a time/);
});
test('steps 12, 14 and 17 pass at their value and not one slider step short or past', () => {
  const ok = (id, c) => by(id).done(moved(by(id), c), new Set());
  for (const [m, pass] of [[0, true], [0.5, false]]) assert.equal(ok('neighbour', { p: { mispointDb: m } }), pass, m);
  for (const [l, pass] of [[10, true], [9.5, false], [10.5, false]]) assert.equal(ok('robbing', { p: I({ icDb: l }), view: 'input' }), pass, l);
  for (const [b, pass] of [[-3, true], [-2.5, false], [-3.5, false]]) assert.equal(ok('overdrive', { p: { iboDb: b } }), pass, b);
  for (const id of ['pol', 'alc', 'alcrob']) assert.equal(ok(id, PASS[id]), true, id);
  assert.equal(ok('pol', { pol: 'co' }), false); assert.equal(ok('report', { view: 'output' }), false); assert.equal(ok('report', PASS.report), true);
});
test('step 18 passes on a clear slot or a robust MODCOD, and on nothing else', () => {
  const s = by('respond'), ok = (p) => s.done(moved(s, { p }), new Set());
  for (const c of [-15, -11, -5, 0, 3, 13, 15]) assert.equal(ok({ carrierMHz: c }), true, c);
  for (const c of [-10.5, -5.5, 3.5, 8, 12.5]) assert.equal(ok({ carrierMHz: c }), false, c);
  for (const [m, pass] of [['QPSK 3/4', true], ['QPSK 1/2', true], ['8PSK 2/3', false]]) assert.equal(ok({ modcod: m }), pass, m);
  for (const p of [{ carrierMHz: 0, trimDb: 1 }, { carrierMHz: 0, alc: true }, { carrierMHz: 0, iboDb: 5.5 }, { carrierMHz: 0, ...I({ icDb: -7.5 }) }, { trimDb: 10, alc: true }]) assert.equal(ok(p), false, JSON.stringify(p));
});
test('step 18 shows exactly Position in transponder, MODCOD and the rate note among the controls', () => {
  const i = STEPS.indexOf(by('respond')), shown = shownRows(STEPS, i);
  assert.deepEqual([...shown].filter((r) => r in SLIDERS || r in CHOICES || BOX[r] === 'carrierBox').sort(), ['carrierMHz', 'modcod', 'rateNote']);
  for (const r of ['interfererBox', 'conditionsBox', 'txBox']) assert.ok(!shown.has(r), r);
  // Step 19 keeps Satellite input, the IQ plot and the rows its text reads.
  for (const r of ['view:input', 'iqBox', 'site:receiver', 'site:es', 'site:margin', 'site:ci', 'site:other']) assert.ok(shownRows(STEPS, i + 1).has(r), r);
});
test('the cross-step references point at the steps they name', () => {
  const REFS = [['path', 12, 'neighbour'], ['pol', 10, 'path']];
  for (const [id, n, target] of REFS) { assert.ok(textOf(by(id), PASS[id]).includes(`step ${n}`), id); assert.equal(STEPS[n - 1].id, target, `${id} step ${n}`); }
});
test('step 18 reads the live view: moved, hardened, still failing, and on the other carrier', () => {
  const after = (p) => part(by('respond').after, moved(by('respond'), { p }));
  assert.match(after({ carrierMHz: 0 }), /^Your carrier now sits clear of the tone and reads Locked, with a margin of 6\.1 dB, at about 15\.0 Mbit\/s\..*report the interferer anyway\./);
  assert.match(after({ carrierMHz: 0, modcod: 'QPSK 3/4' }), /margin of 12\.3 dB, at about 7\.5 Mbit\/s\./);
  assert.match(after({ modcod: 'QPSK 3/4' }), /^With QPSK 3\/4, your carrier reads Locked on the same frequency, with the tone still on your carrier, a margin of 2\.4 dB, at about 7\.5 Mbit\/s instead of about 15\.0 Mbit\/s\./);
  assert.match(after({ carrierMHz: -6, modcod: 'QPSK 1/2' }), /^With QPSK 1\/2, your carrier reads Locked, with the tone still on your carrier, a margin of/);
  assert.match(after({ modcod: '8PSK 2/3' }), /^The Receiver row for Site A reads Demod locked, FEC failing, with a margin of −0\.2 dB\. The tone still lands on your carrier\. 8PSK 2\/3 needs 6\.6 dB, more than the Es\/N0 of 6\.4 dB\. /);
  assert.doesNotMatch(after({ carrierMHz: -8 }), /needs/); // the setup's MODCOD gets no miss line
  for (const c of [3.5, 8, 12.5]) assert.match(after({ carrierMHz: c }), /^Your carrier now overlaps the other carrier/, c);
  assert.match(after({ carrierMHz: 3.5, modcod: 'QPSK 1/2' }), /^Your carrier now overlaps the other carrier, so the Other carrier row reads Demod locked, FEC failing\./);
  const m = (c, mod = '16APSK 3/4') => marginText(siteA('respond', { p: { carrierMHz: c, modcod: mod } }).margin);
  assert.deepEqual([m(-8), m(0), m(-8, 'QPSK 3/4'), m(0, 'QPSK 3/4'), m(-8, '8PSK 2/3')], ['−3.8 dB', '6.1 dB', '2.4 dB', '12.3 dB', '−0.2 dB']);
  assert.deepEqual(['16APSK 3/4', 'QPSK 3/4'].map((x) => throughputMbps(x, DEFAULTS.rsMHz).toFixed(1)), ['15.0', '7.5']);
});
test('there are 19 steps in the spec order, and the last opens Diagnose', () => {
  assert.deepEqual(STEPS.map((s) => s.id), ['sites', 'adds', 'cliff', 'tone', 'frequency', 'rings', 'cloud', 'spread', 'swept', 'path', 'beacon', 'neighbour', 'pol', 'robbing', 'alc', 'alcrob', 'overdrive', 'respond', 'report']);
  assert.equal(STEPS.at(-1).tab, 'diagnose'); assert.ok(STEPS.every((s) => !s.see));
  assert.match(part(by('report').after, moved(by('report'), PASS.report)), /illegal/);
});
test('ALC at both ends of the range reads true', () => {
  assert.equal(evaluate({ alc: true, ...I({ kind: 'cw', icDb: 20, offsetMHz: 0 }) }).tp.alcDb.toFixed(1), '-15.0');
  assert.equal(evaluate({ alc: true, trimDb: -20, neighborOn: false }).tp.alcDb.toFixed(1), '15.0'); // past the sliders, to reach the top end
});
test('steps 10, 12, 13, 14, 16 and 19 guard a Type the setup did not choose', () => {
  for (const [id, back] of [['path', 'cw'], ['neighbour', 'partial'], ['pol', 'partial'], ['robbing', 'cw'], ['alcrob', 'cw'], ['report', 'partial']]) {
    for (const k of Object.keys(KIND_NAMES).filter((x) => x !== back)) assert.equal(part(by(id).after, moved(by(id), { p: I({ kind: k }) })), `Type now reads ${KIND_NAMES[k]}. Set Type back to ${KIND_NAMES[back]} to see the readings this step quotes.`, `${id} ${k}`);
  }
});
test('steps 10 to 19 quote the model', () => {
  const d = siteA('path', PASS.path), dB = learnView(mergeState(fullSetup(by('path').setup), PASS.path)).B;
  assert.deepEqual([marginText(dB.margin), marginText(d.margin), dB.state], ['6.5 dB', '−3.7 dB', 'Locked']);
  const rain = siteA('beacon', { p: { rainDb: 6 } }), point = siteA('beacon', { p: { mispointDb: 6 } });
  assert.deepEqual([t1(rain.carrierDeltaDb), t1(rain.beaconDeltaDb), t1(rain.floorDeltaDb), marginText(rain.margin), rain.state], ['−6.0', '−6.0', '1.2', '−0.4 dB', 'Demod locked, FEC failing']);
  assert.deepEqual([t1(point.carrierDeltaDb), t1(point.beaconDeltaDb), t1(point.floorDeltaDb), marginText(point.margin), point.state], ['−6.0', '−6.0', '−2.0', '2.7 dB', 'Locked']);
  const n2 = siteA('neighbour'), n0 = siteA('neighbour', PASS.neighbour);
  assert.deepEqual([t1(n2.iDb), marginText(n2.margin), t1(n2.beaconDeltaDb), t1(n0.iDb), marginText(n0.margin), n0.state], ['9.0', '−2.1 dB', '−2.0', '17.0', '3.6 dB', 'Locked']);
  // The block, not the 2 dB mispointing, lifts the Noise floor beside carrier row.
  assert.deepEqual([t1(n2.floorDeltaDb), t1(siteA('neighbour', { p: I({ on: false }) }).floorDeltaDb), by('neighbour').setup.p.interferer.bwMHz], ['6.9', '−0.9', 10]);
  // The C/I rise less the carrier's 2 dB return is the 6 dB fall of the neighbouring satellite's signal.
  assert.equal(t1(n0.carrierDeltaDb - n2.carrierDeltaDb), '2.0'); assert.equal(t1(n0.iDb - n2.iDb - (n0.carrierDeltaDb - n2.carrierDeltaDb)), '6.0');
  const x = learnView(fullSetup(by('pol').setup)), trace = (pol, mhz) => { const s = spectrum(x.p, 'A', 0, 512, 26, 0, pol); return Math.round(+s.db[Math.round(((mhz - s.lowMHz) / (s.highMHz - s.lowMHz)) * 511)].toFixed(1)) + 0; };
  assert.deepEqual([marginText(x.A.margin), marginText(x.B.margin), x.A.oppositePolDb, x.B.oppositePolDb], ['−5.1 dB', '−5.1 dB', 15, 15]);
  assert.deepEqual([trace('co', -6), trace('x', -6), trace('co', 8), trace('x', 8)], [1, 10, 0, -18]);
  // Step 13 compares the block with the block: about −5 dB alone on Yours, just right of your carrier, and about 10 dB on Opposite.
  assert.ok(Math.abs(trace('co', -4) + 5) <= 1 && Math.abs(trace('x', -6) - 10) <= 1, `${trace('co', -4)} ${trace('x', -6)}`);
  assert.ok(Math.abs(trace('x', 8) - trace('x', 14)) <= 1, 'the other carrier sinks into the noise floor on Opposite');
  const pct = (v) => `${Math.round(v * 100)}%`, r0 = evaluate(fullSetup(by('robbing').setup).p), r10 = learnView(mergeState(fullSetup(by('robbing').setup), PASS.robbing));
  assert.deepEqual([pct(r0.shares.carrier), pct(r0.shares.neighbor), pct(r0.shares.interference), pct(r0.shares.noise)], ['31%', '31%', '37%', '1%']);
  assert.deepEqual([t1(-r0.outputDb), t1(r0.robbedDb)], ['1.0', '1.6']); // the note under the Site comparison table at the setup
  assert.deepEqual([t1(r10.A.carrierDeltaDb), t1(r10.B.carrierDeltaDb), marginText(r10.A.margin), marginText(r10.A.neighborMargin), pct(r10.r.shares.interference), r10.A.iDb], ['−10.8', '−10.8', '−4.2 dB', '−4.2 dB', '94%', Infinity]);
  assert.deepEqual([r10.A.state, r10.B.state, r10.A.neighborState, r10.B.neighborState], Array(4).fill('Demod locked, FEC failing')); // Receiver and Other carrier at both sites
  assert.equal(by('robbing').setup.p.interferer.icDb, 0); // a tone at a Level of 0 dB
  assert.equal(10 ** (PASS.robbing.p.interferer.icDb / 10), 10); // +10 dB: the tone has 10 times each carrier's power
  const top = spectrum(r10.p, 'input', 0); assert.equal(Math.round(+top.db[Math.round(((-8 - top.lowMHz) / (top.highMHz - top.lowMHz)) * 511)].toFixed(1)) + 0, 0);
  assert.deepEqual([by('alc').setup.p.trimDb, by('alc').setup.p.neighborTrimDb], [-5, -5]); assert.doesNotMatch(part(by('alc').what, arrive(by('alc'))), /other carrier’s power/);
  const off = learnView(fullSetup(by('alc').setup)), on =learnView(mergeState(fullSetup(by('alc').setup), PASS.alc));
  assert.equal(t1(evaluate(fullSetup().p).sites.A.cnUp), '22.0'); // the clear link step 15's C/N uplink fell from
  assert.deepEqual([t1(off.A.carrierDeltaDb), t1(off.A.esn0), t1(off.A.cnUp), t1(on.r.tp.alcDb), t1(on.A.carrierDeltaDb), t1(on.A.esn0), t1(on.A.cnUp)], ['−3.7', '13.6', '17.0', '4.7', '−0.3', '14.5', '17.0']);
  assert.deepEqual([t1(off.A.cim), t1(on.A.cim)], ['32.4', '23.0']); // the C/IM fall step 15 quotes
  const roff = learnView(fullSetup(by('alcrob').setup)), ron = learnView(mergeState(fullSetup(by('alcrob').setup), PASS.alcrob));
  assert.equal(roff.A.state, 'Demod locked, FEC failing'); // "your carrier fails"
  assert.deepEqual([t1(roff.A.carrierDeltaDb), t1(roff.A.cim), t1(roff.A.esn0), t1(ron.r.tp.alcDb), t1(-ron.r.outputDb), t1(ron.A.carrierDeltaDb), t1(ron.A.cim), t1(ron.A.esn0), ron.A.state], ['−10.8', '9.0', '6.0', '−7.8', '1.9', '−9.0', '23.0', '10.4', 'Marginal']);
  const base = learnView(fullSetup()), od = learnView(mergeState(fullSetup(), PASS.overdrive));
  assert.deepEqual([base.p.iboDb, t1(base.A.cim), t1(od.A.carrierDeltaDb), marginText(od.A.margin), marginText(od.B.margin), marginText(od.A.neighborMargin), marginText(od.B.neighborMargin), t1(od.A.cim), t1(od.A.floorDeltaDb)], [6, '22.8', '1.9', '−1.6 dB', '−1.6 dB', '−1.6 dB', '−1.6 dB', '9.0', '8.6']);
  assert.equal(marginText(siteA('overdrive', { p: { iboDb: 0 } }).margin), '−0.0 dB'); // shown signed, never quoted
  assert.equal(t1(evaluate({ iboDb: 0 }).outputDb), '0.0'); // 0 dB backoff is saturation
  assert.equal(marginText(siteA('respond').margin), '−3.8 dB');
  assert.equal(t1(siteA('report').esn0), '−2.6'); assert.equal(siteA('report').state, 'Demod locked, FEC failing');
  // At Satellite input the block stands 3 to 4 dB above the other carrier's flat top, which reads 0 dB.
  const input = spectrum(fullSetup(by('report').setup).p, 'input', 0), rep = (mhz) => Math.round(+input.db[Math.round(((mhz - input.lowMHz) / (input.highMHz - input.lowMHz)) * 511)].toFixed(1)) + 0;
  assert.deepEqual([rep(-5.5), rep(-8), rep(8)], [3, 4, 0]);
  assert.equal(t1(evaluate(fullSetup(by('respond').setup).p).sites.A.esn0), '6.4'); // the Es/N0 step 18 quotes
});
// What's happening plus Do at arrival, at most this many characters: the lengths measured in the browser.
// Step 15's grew by the QA round 1 rewording (F4), so the browser check re-measures step 15 at this length.
// Steps 14 and 17 grew by clarity round 1 (items 7, 8 and 16), so the browser check re-measures them at these lengths.
// Clarity round 2 shortened all four (items 5, 19 and 20), so the pins are the new lengths.
// Clarity round 3 pins steps 2, 4, 5, 11 and 13 too, and sets steps 14 and 17 to their new lengths. Step 2 has about 28 px spare, so its pin is a hard ceiling.
// Clarity round 4 sets steps 4, 11, 14 and 15 to their new lengths.
// Clarity round 5 pins steps 8 and 10 (ponytail 17) and sets steps 3, 7, 9, 13 and 15 to their new lengths.
const FIT = { adds: 602, cliff: 498, tone: 693, frequency: 416, cloud: 555, spread: 411, swept: 528, path: 666, beacon: 641, pol: 612, robbing: 565, alc: 425, alcrob: 229, overdrive: 388 };
// Clarity rounds 1 to 4's wording, one phrase per pick.
const WORDING = {
  sites: ['Positions count from the transponder’s centre, 12500 MHz on the axis.', 'the top of your carrier.\nIn the Site comparison box,', 'and Beacon is the satellite’s steady line, outside the transponder.'],
  adds: ['The tone hides among the noisy peaks of your carrier’s flat top, and step 4 moves the tone clear.', 'That sum is the N+I in the C-band site’s C/(N+I).',
    'Nominal is your carrier’s normal clear-sky level.', 'like the Spectrum Analyzer Lab’s test tone'],
  cliff: ['When the margin falls below 1 dB, the Receiver row reads Marginal, and below zero the error correction fails.', 'Once Es/N0 falls below −3 dB, here from a Level of +2 dB, the Receiver row reads Lost, the C-band site’s word',
    'So watch Es/N0 over time: a falling Es/N0 warns before service drops, and is often the first sign of interference.'],
  tone: ['midway between Yours and Other', 'Yet the tone’s line tops out at about +7 dB. CW,', 'The Site comparison box shows only C/I, a dash while the tone is off your carrier.', 'compare the tone’s top with your carrier’s flat top. Point at the trace to read a level, and the new Pause button, above the spectrum, freezes the trace.', '50 slices, and 50 times is 17 dB',
    'So judge power by a number, never by height: here the Level slider, and the C/I row once the interference lands on your carrier. The C/I row shows a dash now, because the tone lands on neither carrier.'],
  frequency: ['The Receiver row for Site A reads Locked, with a margin of 6.1 dB, and the Other carrier row reads Demod locked, FEC failing, −3.8 dB.'],
  rings: ['and the arrow keeps the same length but points a different way on every symbol, so each cluster spreads into a circle.', 'a position the modulation may send. The white crosses together are the constellation.',
    'The MER under the IQ plot reads about the same as Es/N0. On the IQ plot, rings point to a tone.'],
  cloud: ['set by the Occupied width slider, which appears once Type reads Narrowband (modulated).', 'and Wideband spreads over the whole transponder. Change Type',
    'The tone’s line is gone. Spread across 3 MHz, the same power has a density about 7 dB below your carrier’s flat top, so the modulated signal hides inside your carrier. On the IQ plot the rings became round clouds. Es/N0 reads 8.3 dB,'],
  spread: ['Noise floor beside carrier is read just outside your carrier.',
    'But the wideband signal also hits the other carrier, down to 3.0 dB of margin, and the Noise floor beside carrier row rose 3.8 dB, while In-carrier N+I fell from +11.1 to +4.2 dB.', 'Occupied width slider, here 36 MHz.'],
  swept: ['The setup turns on a swept tone at a Level of 0 dB, moving', 'The Center slider reads Sweep center, the middle of the sweep.', 'so the Receiver row reads Reacquiring after the tone has passed.', 'The threshold is the Es/N0 the MODCOD needs. Worked out over a whole sweep, the link is above threshold 81% of each sweep, but'],
  path: ['End with both set, in either order.', 'The new Enters on list picks where', 'Satellite input, centred on 14250 MHz, shows what arrives at the satellite.', 'A signal seen at one site only entered that site’s downlink, from a local emitter or, as step 12 shows, a neighbouring satellite.'],
  beacon: ['Rain raised the Noise floor beside carrier row 1.2 dB, because wet air radiates noise. Mispointing lowered the same row 2.0 dB. Rain also weakens the uplink noise the satellite relays, but the wet air adds more noise than that. Mispointing weakens relayed noise, not receiver noise, so the row falls.',
    'Two new rows in the Site comparison box measure the drop.', 'two causes that lower every carrier at Site A only', 'by 6.0 dB at Site A. Rain'],
  neighbour: ['Beacon level reads −2.0 dB, the same size as Antenna mispointing loss, in the Site A conditions box. So the dish is off the satellite, and a small or mispointed dish also receives the next satellite along the orbit.',
    'The Noise floor beside carrier row reads +6.9 dB because the 10 MHz block reaches past your carrier’s edges.',
    'The C/I row rose from 9.0 to 17.0 dB, but Carrier change rose only 2 dB, so the neighbouring satellite’s signal fell 6 dB. Repeaking put your satellite back on the beam’s flat peak and pushed the neighbouring satellite down the beam’s steep edge. Site A reads Locked. With a block at one site and the beacon down, repeak the dish first, then check the block.'],
  pol: ['The new On opposite pol row says how much stronger the block is on the opposite polarization than on yours. The row reads +15.0 dB now. Set Polarization',
    'On Opposite, the block at −6 MHz stands at about 10 dB, and the other carrier, at +8 MHz, sinks into the noise floor. Switch back to Yours and the block alone is the step just right of your carrier, at about −5 dB.',
    'leaking through only 15 dB of isolation, how far a feed holds out the opposite polarization. Good feeds give 30 dB or more.',
    'Both sites fail, so the block is on the satellite, as step 10 showed, but the source is still unknown.'],
  robbing: ['the tone 37%, labelled Interference, and each carrier 31%.', 'a tone at a Level of 0 dB between',
    'The Receiver row reads Demod locked, FEC failing at both sites. The Other carrier row reads the same, with a margin of −4.2 dB.', 'with the analyzer on Transponder output.', 'in the new Where the transponder’s power goes box, splits',
    'The new note under the Site comparison table reads 1.0 dB below saturation, and 1.6 dB of output taken from each carrier.',
    'Part 1: raise Level relative to nominal carrier, in the Simulated interference box, to +10 dB. Part 2: press Satellite input, in the Spectrum box. Either order works.',
    'The tone has 10 times each carrier’s power,', 'so the tone takes 94% of the output. At Satellite input', 'so the loss is inside the tube. Power robbing shows as a strong line between carriers, with every carrier down.'],
  alc: ['Carrier change reads −3.7 dB, not −5 dB, because near saturation the tube’s output moves less than the tube’s input, called the drive, and Es/N0', 'and the other carrier’s uplink fades as much.',
    'added 4.7 dB of gain ahead of the tube, as the Where the transponder’s power goes box notes,', 'ALC, automatic level control, holds the drive at one level. ALC measured', 'Carrier change reads −3.7 dB',
    'so Carrier change reads −0.3 dB. Yet Es/N0 rose only to 14.5 dB. The C/N uplink row stays at 17.0 dB, down from 22.0 dB on the clear link, because ALC amplifies the uplink noise along with the carrier.',
    'The stronger drive pushes the tube toward saturation, so C/IM falls from 32.4 to 23.0 dB.'],
  alcrob: ['because ALC holds the total input, tone included, so the tone still takes most of the output.', 'ALC turned everything down 7.8 dB to hold the drive, as the note in the Where the transponder’s power goes box says. But',
    'But Carrier change still reads', 'Backing the tube off saturation', 'Carrier change reads −10.8 dB'],
  overdrive: ['Lower Tube input backoff, in the Your carrier box, to −3 dB. 0 dB is saturation, so −3 dB drives the tube 3 dB past saturation.',
    'The new Tube input backoff slider, in the Your carrier box, is set by the transponder’s gain and reads 6 dB, the input backoff from Link Budget. Watch the spectrum beside each carrier, and the C/IM and Noise floor beside carrier rows in the Site comparison box.',
    'Carrier change rose 1.9 dB,'],
  respond: ['Es/N0 reads 6.4 dB, and the MODCOD list shows each need in brackets, so pick a MODCOD that needs less.', 'because more power robs the other carriers,'],
  report: ['At a real station, save a capture', 'At Satellite input your carrier’s slot stands 3 to 4 dB above the other carrier’s flat top. The extra is the block, already at the satellite, so the source is'],
};
test('each step carries clarity rounds 1 to 4\'s wording', () => {
  for (const [id, phrases] of Object.entries(WORDING)) for (const w of phrases) assert.ok(textOf(by(id), PASS[id]).includes(w), `${id}: ${w}`);
  assert.doesNotMatch(textOf(by('sites'), PASS.sites), /Link Budget followed|as in Link Budget/);
  assert.doesNotMatch(textOf(by('robbing'), PASS.robbing), /83%|uplink noise 1%/);
  // Round 2's cuts, then round 4's.
  const gone = { adds: /An operator usually spots|lab 1|thin spike/, tone: /newest at the top|which helps since|below the Beacon line/, alc: /±15 dB|The interference is off|the Carrier change row|by the same 5 dB/,
    alcrob: /the Carrier change row|again\.|the clear link’s reading/, overdrive: /as backoff did in Link Budget|The interference is off|in the Site comparison box, rose/,
    pol: /That says where|about −14 dB|the Do shows why|your carriers vanish|reads \+15\.0 dB at both sites|\. On Yours,/, path: /is local to that site|Either order works|in the Simulated interference box, picks/, rings: /as in Link Budget|MER reads higher/,
    neighbour: /not because of rain|turned away|A local emitter/, spread: /to make room|on the analyzer just outside|hidden in this step/, beacon: /help tell the causes apart|at Site A only\.|left Site A failing|noise included/, robbing: /as strong as your carrier|Carrier change/, report: /the block stands/ };
  for (const [id, re] of Object.entries(gone)) assert.doesNotMatch(textOf(by(id), PASS[id]), re, id);
});
test('steps 10 to 19 show the rows and carry the tags from the plan table', () => {
  const TABLE = [
    ['path', ['iPath', 'view:input', 'view:output'], ['interference-path'], ['satellite-relay', 'transponder', 'interference'], HIDE.path],
    ['beacon', ['conditionsBox', 'rainDb', 'mispointDb', 'site:beacon', 'site:carrier'], [], ['rain-fade', 'pointing-loss', 'beacon', 'noise-floor', 'tsys'], HIDE.beacon],
    ['neighbour', [], ['adjacent-satellite-interference'], ['beamwidth', 'main-lobe', 'pointing-loss', 'peaking', 'beacon', 'geostationary-orbit'], HIDE.neighbour],
    ['pol', ['pol', 'site:opp'], ['polarization', 'cross-polarization'], ['interference-path'], HIDE.pol],
    ['robbing', ['powerBox', 'legend:interference', 'tpNote'], ['power-robbing'], ['shared-transponder', 'saturation', 'twta', 'interference-path'], HIDE.robbing],
    ['alc', ['txBox', 'trimDb', 'alc'], ['alc'], ['twta', 'rain-fade', 'shared-transponder'], HIDE.alc],
    ['alcrob', [], [], ['power-robbing', 'alc', 'intermodulation', 'saturation'], HIDE.alcrob],
    ['overdrive', ['carrierBox', 'iboDb'], [], ['backoff', 'saturation', 'spectral-regrowth', 'intermodulation'], HIDE.overdrive],
    ['respond', ['carrierMHz', 'modcod', 'rateNote'], [], ['modcod', 'throughput', 'link-margin', 'c-i', 'power-robbing'], HIDE.respond],
    ['report', [], ['geolocation'], ['interference-path', 'spectrum', 'waterfall'], HIDE.report],
  ];
  assert.deepEqual(STEPS.slice(9).map((s) => s.id), TABLE.map((r) => r[0]));
  for (const [id, show, introduces, uses, hide = undefined] of TABLE) assert.deepEqual([by(id).show, by(id).introduces, by(id).uses, by(id).hide], [show, introduces, uses, hide], id);
});
// A row is named when its name or short form stands alone, in any case, so C/IM does not name C/I but "the noise floor rose" names the Noise floor row.
// C/N names both C/N rows, so a step that hid only one of them would fail on the other. "beacon" also matches the spectrum's Beacon line.
// The receiver's state words name the Receiver row too.
const SHORT = { receiver: 'lock state|locked|marginal|reacquiring|lost', es: 'energy per symbol', carrier: 'carrier level', floor: 'noise floor', inCarrier: 'N+I', cnUp: 'C/N', cnDown: 'C/N',
  cim: 'intermodulation', ci: 'carrier-to-interference', margin: 'margin', beacon: 'beacon', opp: 'opposite pol' };
const ROW_NAME = Object.fromEntries(SITE_ROWS.map((r) => [`site:${r.key}`, r.name])), esc = (n) => n.replace(/[/+]/g, '\\$&');
const names = (t, r) => [ROW_NAME[r], SHORT[r.slice(5)]].filter(Boolean).some((n) => new RegExp(`\\b(?:${esc(n)})(?![\\w/])`, 'i').test(t));
// Changes that reach each What happened branch beyond PASS, so the hide check reads every text a step can show.
const BRANCHES = {
  frequency: [{ p: I({ offsetMHz: -8 }) }, { p: I({ offsetMHz: 0 }) }, { p: I({ offsetMHz: 0, icDb: 10 }) }, { p: I({ offsetMHz: 8, icDb: -15 }) }, { p: I({ offsetMHz: 8, icDb: 10 }) }],
  pol: [{ p: I({ kind: 'cw' }) }],
  spread: [{ p: I({ kind: 'narrow' }) }, { p: I({ kind: 'barrage', icDb: -6 }) }],
  beacon: [[{ p: { rainDb: 6 } }, { p: { rainDb: 0, mispointDb: 6 } }, { p: I({ on: false, icDb: -9.5 }) }]],
  neighbour: [{ p: { mispointDb: 0.5 } }, { p: I({ kind: 'cw' }) }],
  alcrob: [{ p: { alc: false } }, { p: I({ kind: 'narrow' }) }],
  overdrive: [{ p: { iboDb: -2.5 } }],
  respond: [{ p: { carrierMHz: 8 } }, { p: { modcod: '8PSK 2/3' } }, { p: { modcod: 'QPSK 3/4' } }, { p: { carrierMHz: 0 } }],
};
test('steps with a hide list hide only rows their texts never name', () => {
  // "blocked" holds "locked", so this fails if the word boundary is dropped.
  assert.ok(names('Site A reads Marginal.', 'site:receiver')); assert.ok(names('the link is Lost', 'site:receiver')); assert.ok(!names('the path is blocked', 'site:receiver'));
  assert.deepEqual(Object.keys(HIDE).sort(), STEPS.filter((s) => s.hide).map((s) => s.id).sort());
  for (const id of Object.keys(HIDE)) {
    const s = by(id), i = STEPS.indexOf(s);
    const all = [textOf(s, PASS[id]), ...liveDos(s), part(s.do, moved(s, PASS[id])), ...(BRANCHES[id] ?? []).map((c) => { const cs = [c].flat(); return part(s.after, moved(s, cs.at(-1), seenAlong(s, cs))); })].join(' ');
    // Step 14's one phrase that quotes the Other carrier row's own margin, not the Margin row. Reworded, the phrase stops matching and the test fails.
    const t = all.replaceAll('The Other carrier row reads the same, with a margin of ', '');
    assert.deepEqual(s.hide, HIDE[id], id);
    for (const r of s.hide.filter((x) => x.startsWith('site:'))) {
      assert.ok(!names(t, r), `${id} names ${ROW_NAME[r]}`);
      assert.ok(STEPS.slice(0, i).some((x) => x.show.includes(r)), `${id} hides ${r}, which no earlier step shows`);
    }
  }
  for (const s of STEPS.filter((x) => x.hide?.includes('interfererBox'))) assert.doesNotMatch(textOf(s, PASS[s.id]), /Simulated interference|Level|Type|Center/, s.id);
  // The note under the Site comparison table, which step 14 introduces, stays shown at step 16.
  assert.ok(shownRows(STEPS, STEPS.indexOf(by('alcrob'))).has('tpNote'));
});
test('steps on the fit list fit What\'s happening and Do above the rows they name', () => {
  for (const [id, n] of Object.entries(FIT)) { const s = by(id), len = part(s.what, arrive(s)).length + part(s.do, arrive(s)).length; assert.ok(len <= n, `${id}: ${len} > ${n}`); }
});
