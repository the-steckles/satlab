import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { part } from '../../lib/learn.js';
import { KIND_NAMES } from '../src/controls.js';
import { DEFAULTS, evaluate, lockShare, MODCODS, spectrum, TP_HALF_MHZ, usableShare } from '../src/model.js';
import { marginText } from '../src/readouts.js';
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
    assert.ok(html.includes(`data-row="${r}"`) || /^(site|view):/.test(r), `${s.id}: ${r}`); assert.ok(!NEVER_IN_LEARN.includes(r), `${s.id} shows ${r}`);
  }
});
// The section that holds each row, read from index.html by hand.
const BOX = {
  carrierMHz: 'carrierBox', modcod: 'carrierBox', rateNote: 'carrierBox', iboDb: 'carrierBox', trimDb: 'txBox', alc: 'txBox',
  iKind: 'interfererBox', iPath: 'interfererBox', icDb: 'interfererBox', offsetMHz: 'interfererBox', cwNote: 'interfererBox', narrowMHz: 'interfererBox', wideMHz: 'interfererBox',
  rainDb: 'conditionsBox', mispointDb: 'conditionsBox', 'site:*': 'siteBox', tpNote: 'siteBox', 'view:*': 'specBox', pol: 'specBox', pause: 'specBox', waterfall: 'specBox', iqNote: 'iqBox',
};
test('every shown row sits in a shown section, and no shown control section is empty', () => {
  STEPS.forEach((s, i) => {
    const shown = shownRows(STEPS, i), rowBox = (r) => BOX[r] ?? BOX[r.split(':')[0] + ':*'];
    for (const r of shown) if (rowBox(r)) assert.ok(shown.has(rowBox(r)), `${s.id}: ${r} needs ${rowBox(r)}`);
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
  const note = 'Done. These readings are from the step’s setup with the Do done. Restart step and do the step again to see them.';
  assert.equal(at({ interferer: { icDb: 0 } }), 'Done.');
  assert.equal(at({ interferer: { icDb: 1 } }), note); // the Do left the pass
  assert.equal(at({ rainDb: 3, interferer: { icDb: 0 } }), note); // a control outside the step's own moved
  assert.equal(at({ interferer: { icDb: 0, kind: 'swept' } }), 'Type now reads Swept. Set Type back to CW (single tone) to see the tone.');
});

// The change each step's Do asks for, and every number string the step states. Model values are checked below.
const PASS = {
  sites: { view: 'B' }, adds: { p: I({ icDb: -15 }) }, cliff: { p: I({ icDb: -11 }) }, tone: { p: I({ icDb: -17 }) }, frequency: { p: I({ offsetMHz: 8 }) },
  rings: { p: I({ icDb: -9 }) }, cloud: { p: I({ kind: 'narrow' }) }, spread: { p: I({ kind: 'barrage' }) }, swept: { paused: true, t: 1 },
};
const PINNED = {
  sites: ['36 MHz', '−8 MHz', '+8 MHz', '100 kHz', '150 K', '16.7 dB', '22.0 dB', '20.0 dB', '22.8 dB', '10.2 dB', '6.5 dB'],
  adds: ['30 dB', '−8 MHz', '30.0 dB', '15.0 dB', '16.5 to 12.7 dB', '6.3 to 2.5 dB', '−15 dB'],
  // −0.3 dB is the live margin at the PASS Level, read through marginText.
  cliff: ['2.5 dB', '4 dB', '−12.5', '−11.5 dB', '+2 dB', '−0.3 dB'],
  tone: ['about +7 dB', 'a tenth', '−17 dB', 'about 0 dB', '0.1 MHz', '5 MHz', 'about 50', 'about 17 dB'],
  frequency: ['−3.8 dB', '+8 MHz', '6.1 dB'],
  rings: ['4.0 dB', '15.0 dB', '11.0 dB', '−9 dB', '8.2 dB', '4.2 dB'],
  cloud: ['3 MHz', '8.3 dB'],
  spread: ['−3.8 dB', '36 MHz', '5 MHz', 'a seventh', '6.8 to 15.5 dB', '2.8 dB', '3.0 dB', '3.8 dB'],
  swept: ['8 s', '81%', '72%'],
};
const NAMES = ['C/(N+I)', 'N+I', 'Es/N0', 'C/IM', 'C/N', 'C/I', 'SatLab-1', 'DVB-S2', ...Object.keys(MODCODS)].sort((a, b) => b.length - a.length);
const t1 = (x) => x.toFixed(1).replace('-', '−');
test('every number a step states is pinned to the model', () => {
  for (const s of STEPS) {
    let t = textOf(s, PASS[s.id]);
    for (const n of PINNED[s.id]) assert.ok(t.includes(n), `${s.id} says ${n}`);
    // Longest first, so a short pin cannot eat the middle of a longer one.
    for (const n of [...PINNED[s.id]].sort((a, b) => b.length - a.length)) t = t.split(n).join('');
    t = t.replace(/\b(step|steps|Part) \d+|\blab 1\b/g, '');
    for (const n of NAMES) t = t.split(n).join('');
    assert.doesNotMatch(t, /\d/, `${s.id}: ${t}`);
  }
  const r = evaluate({}), { A, B } = r.sites;
  assert.deepEqual([t1(A.esn0), t1(A.cnUp), t1(A.cnDown), t1(A.cim), t1(r.need), t1(A.margin), t1(B.margin)], ['16.7', '22.0', '20.0', '22.8', '10.2', '6.5', '6.5']);
  assert.deepEqual([2 * TP_HALF_MHZ, DEFAULTS.carrierMHz, DEFAULTS.neighborMHz, A.state, B.state], [36, -8, 8, 'Locked', 'Locked']);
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
  assert.equal(marginText(icAt('cliff', -11).margin), '−0.3 dB');
});
test('step 4 quotes the trace and the density sum from the model', () => {
  const bin = (s, mhz) => Math.round(+s.db[Math.round(((mhz - s.lowMHz) / (s.highMHz - s.lowMHz)) * (s.db.length - 1))].toFixed(1)) + 0; // + 0 turns −0 into 0
  const at = (l) => spectrum(mergeState(fullSetup(by('tone').setup), { p: I({ icDb: l }) }).p, 'A', 0);
  assert.equal(bin(at(-10), 0), 7); assert.equal(bin(at(-17), 0), 0); assert.equal(bin(at(-17), -8), 0);
  assert.equal(by('tone').setup.p.interferer.icDb, -10); // a tenth of the carrier's power
  const binMHz = 52 / 511;
  assert.equal(Math.round(10 * Math.log10(5 / binMHz)), 17); assert.equal(Math.round(5 / binMHz / 10) * 10, 50); assert.equal(binMHz.toFixed(1), '0.1');
});
test('steps 5 to 8 quote the model', () => {
  const off = (o) => siteA('frequency', { p: I({ offsetMHz: o }) });
  assert.deepEqual([t1(off(-8).margin), t1(off(8).margin), t1(off(8).neighborMargin)], ['−3.8', '6.1', '−3.8']);
  assert.equal(evaluate(fullSetup(by('rings').setup).p).need.toFixed(1), '4.0');
  assert.deepEqual([-20, -9].map((l) => [t1(icAt('rings', l).esn0), t1(icAt('rings', l).margin), icAt('rings', l).state]), [['15.0', '11.0', 'Locked'], ['8.2', '4.2', 'Locked']]);
  assert.equal(t1(siteA('cloud', PASS.cloud).esn0), '8.3'); assert.equal(by('cloud').setup.p.interferer.narrowMHz, 3);
  const w = siteA('spread', PASS.spread), cw = siteA('spread');
  assert.deepEqual([t1(cw.margin), t1(cw.iDb), t1(w.iDb), t1(w.margin), w.state, t1(w.neighborMargin), t1(w.floorDeltaDb)], ['−3.8', '6.8', '15.5', '2.8', 'Locked', '3.0', '3.8']);
  assert.equal(fullSetup(by('spread').setup).p.interferer.wideMHz, 36); assert.equal(Math.round(36 / 5), 7);
});
test('step 9 quotes the shares from the model', () => {
  const p = fullSetup(by('swept').setup).p;
  assert.deepEqual([p.interferer.sweepS, Math.round(lockShare(p) * 100), Math.round(usableShare(p) * 100)], [8, 81, 72]);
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
  assert.match(after({ offsetMHz: 8 }), /Your carrier reads Locked, 6\.1 dB, and the Other carrier row reads Demod locked, FEC failing, −3\.8 dB\./);
  assert.match(after({ offsetMHz: 0 }), /^No interference lands on either carrier/);
  assert.match(after({ offsetMHz: 0, icDb: 10 }), /^Every carrier fell, though no interference lands on either carrier.*step 14 explains/);
  // On the other carrier, a tone strong enough to rob: your carrier falls below the 6.1 dB the tone leaves at the setup's Level.
  const robbed = /The tone lands only on the other carrier, yet your carrier fell below 6\.1 dB too, because a tone this strong takes the satellite’s power from every carrier, which step 14 explains\./;
  assert.match(after({ offsetMHz: 8, icDb: 10 }), /^Your carrier reads Demod locked, FEC failing, −4\.2 dB, and the Other carrier row reads Lost, −25\.2 dB\./);
  assert.match(after({ offsetMHz: 8, icDb: 0 }), /^Your carrier reads Locked, 4\.7 dB, and the Other carrier row reads Demod locked, FEC failing, −11\.1 dB\./);
  assert.match(after({ offsetMHz: 8, icDb: 6 }), /^Your carrier reads Marginal, 0\.2 dB,/);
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
  const retry = 'Site A read Locked at the moment you paused.';
  assert.ok(part(s.do, at({ paused: true, t: 0 })).includes(retry)); for (const x of [{}, { paused: true, t: 1 }, { t: 0 }]) assert.ok(!part(s.do, at(x)).includes(retry), JSON.stringify(x));
});
test('steps 2 to 9 show the rows and carry the tags from the plan table', () => {
  const TABLE = [
    ['adds', ['interfererBox', 'icDb', 'site:ci'], ['interference', 'c-i'], ['c-n-i', 'test-tone', 'es-n0', 'link-margin']],
    ['cliff', [], [], ['lock-state', 'fec', 'link-margin']],
    ['tone', ['offsetMHz', 'cwNote', 'waterfall', 'pause'], ['cw', 'waterfall'], ['test-tone', 'rbw', 'channel-power', 'spectrum']],
    ['frequency', ['site:other'], [], ['carrier', 'c-i']],
    ['rings', ['iqBox', 'iqNote'], ['iq', 'constellation'], ['symbol-rate', 'modcod', 'mer', 'es-n0']],
    ['cloud', ['iKind', 'narrowMHz'], ['modulated-interference'], ['cw', 'iq', 'occupied-bandwidth', 'noise']],
    ['spread', ['wideMHz', 'site:floor', 'site:inCarrier'], [], ['noise-floor', 'c-i', 'modulated-interference']],
    ['swept', [], ['swept-interference', 'reacquisition'], ['waterfall', 'lock-state']],
  ];
  assert.deepEqual(STEPS.slice(1, 9).map((s) => s.id), TABLE.map((r) => r[0]));
  for (const [id, show, introduces, uses] of TABLE) assert.deepEqual([by(id).show, by(id).introduces, by(id).uses], [show, introduces, uses], id);
});
test('the fixed What happened notes a moved control outside the step\'s own', () => {
  const note = /Restart step and do the step again to see them\.$/;
  assert.doesNotMatch(part(by('adds').after, moved(by('adds'), PASS.adds)), note);
  assert.match(part(by('adds').after, moved(by('adds'), { p: I({ icDb: -15, offsetMHz: -7 }) })), note);
  assert.match(part(by('swept').after, moved(by('swept'), { p: I({ icDb: -1 }) })), note); // step 9 owns no control
  assert.doesNotMatch(part(by('swept').after, moved(by('swept'), PASS.swept)), note);
});
test('every step fits What\'s happening and Do in 700 characters', () => {
  for (const s of STEPS) { const n = part(s.what, arrive(s)).length + part(s.do, arrive(s)).length; assert.ok(n <= 700, `${s.id}: ${n} characters`); }
});
