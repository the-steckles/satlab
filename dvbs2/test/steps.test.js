import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { part } from '../../lib/learn.js';
import { throughputMbps } from '../../lib/modcods.js';
import { DEFAULTS, levels, MODCODS, monitor, NORMAL_MER_DB, settle, videoState } from '../src/model.js';
import { lessonParams, lessonRx, LESSONS } from '../src/lessons.js';
import { BLOCKS } from '../src/readouts.js';
import { diff1, run, stripNames, t1 } from '../pins.js';
import { ALWAYS, cnLine, fixed, fullSetup, LEARN_BASE, learnView, mergeState, NEVER_IN_LEARN, O, shownRows, STEPS } from '../src/steps.js';

const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const html = read('../index.html');
const by = (id) => STEPS.find((s) => s.id === id);
// The step as the learner first sees it.
const arrive = (s) => learnView(fullSetup(s.setup));
// Each change in turn, as the page renders after each: { p, block } merges, { frames: seconds } runs 80 ms frames. Events are collected after each change and every frame.
function play(s, changes) {
  const seen = new Set(), start = arrive(s), note = (L) => { for (const e of s.events?.(learnView(L, start, seen)) ?? []) seen.add(e); };
  let L = fullSetup(s.setup);
  for (const x of changes) {
    if ('frames' in x) for (let k = Math.round(x.frames / 0.08); k > 0; k--) { L = run(L, 0.08); note(L); }
    else { L = mergeState(L, x); note(L); }
  }
  return { L, seen };
}
const moved = (s, changes) => { const { L, seen } = play(s, changes); return learnView(L, arrive(s), seen); };
// What's happening and Do at arrival, What happened after the changes.
const textOf = (s, changes) => [part(s.what, arrive(s)), part(s.do, arrive(s)), part(s.after, moved(s, changes))].join(' ');

const SETUPS = [{ block: 'source' }, {}, { p: { cnDb: 7 } }, O(-15), O(-10), O(-6.5), O(-3)];

test('every setup is the base plus the step\'s own changes, settled, unpaused, at t = 0', () => {
  for (const s of STEPS) { const L = fullSetup(s.setup); assert.deepEqual([L.paused, L.t, L.history, L.merBase], [false, 0, [], 16], s.id); assert.deepEqual(L.rx, settle(L.p), s.id); }
  assert.deepEqual(STEPS.map((s) => s.setup), SETUPS); // grows with each task
  assert.deepEqual(fullSetup().p, { ...DEFAULTS, overlayOn: false }); assert.equal(DEFAULTS.overlayOn, true); // setups copy, never write through
  assert.deepEqual([fullSetup().block, fullSetup({ block: 'source' }).block, NORMAL_MER_DB], ['demod', 'source', 16]);
  const L = fullSetup(O(-10, { cnDb: 12 }));
  assert.deepEqual([L.p.overlayOn, L.p.ratioDb, L.p.cnDb, LEARN_BASE.cnDb, LEARN_BASE.overlayOn], [true, -10, 12, 16, false]);
  const M = mergeState(L, { p: { ratioDb: 5 }, block: 'framing' });
  assert.deepEqual([M.p.ratioDb, M.p.cnDb, M.block, M.rx, L.p.ratioDb], [5, 12, 'framing', L.rx, -10]); // the receiver moves only through frames
});
test('no step passes on arrival', () => { for (const s of STEPS) { const v = arrive(s); assert.equal(s.done(v, new Set(s.events?.(v) ?? [])), false, s.id); } });
test('a view copies the Learn state', () => {
  const L = fullSetup(O(-10)), v = learnView(L); L.p.ratioDb = 5; L.rx.state = 'lost';
  assert.equal(v.p.ratioDb, -10); assert.equal(v.rx.state, 'locked');
  assert.deepEqual([v.video.mode, v.m.serviceId, v.l.need.toFixed(1), v.block, v.paused, v.t, v.merBase], ['carrier', 'SATLAB-1 / CH 1', '6.6', 'demod', false, 0, 16]);
});
test('shownRows adds each step to the ones before, keeps the always rows, and drops the step\'s own hide list', () => {
  const steps = [{ show: ['a', 'b'] }, { show: ['c'], hide: ['a'] }, { show: ['d'] }];
  assert.deepEqual([...shownRows(steps, 1)].sort(), ['b', 'c', ...ALWAYS].sort()); assert.deepEqual([...shownRows(steps, 2)].sort(), ['a', 'b', 'c', 'd', ...ALWAYS].sort());
  assert.deepEqual(ALWAYS, ['sourcesBox', 'safetyNote']); assert.deepEqual(NEVER_IN_LEARN, ['lessonBox', 'overlayOn', 'ramp', 'rampDown', 'restart']);
});
// The named section that holds each row, read from index.html by hand (ruling F4: controlBox is unnamed). Monitoring and truth rows sit in unnamed sections.
const BOX = { rxState: 'decoded', rxSource: 'decoded', mer: 'decoded', blockNote: 'chainBox', chainTx: 'chainBox', chainRx: 'chainBox', 'key:*': 'chainBox' };
test('every row a step shows exists, sits in a section the step shows, and no step shows a never-row', () => {
  STEPS.forEach((s, i) => {
    const shown = shownRows(STEPS, i), rowBox = (r) => BOX[r] ?? BOX[`${r.split(':')[0]}:*`];
    for (const r of [...s.show, ...(s.hide ?? [])]) { assert.ok(html.includes(`data-row="${r}"`), `${s.id}: ${r}`); assert.ok(!NEVER_IN_LEARN.includes(r), `${s.id} shows ${r}`); }
    for (const r of shown) if (rowBox(r)) assert.ok(shown.has(rowBox(r)), `${s.id}: ${r} needs ${rowBox(r)}`);
  });
});
test('step 1 passes on PL framing and on nothing else', () => {
  for (const id of BLOCKS.map((b) => b[0])) assert.equal(by('channel').done(moved(by('channel'), [{ block: id }]), new Set()), id === 'framing', id);
});
test('fixed notes a moved control, a Do undone, and a moved Link C/N', () => {
  const start = learnView(fullSetup(O(-10))), at = (f, p) => f.after(learnView(fullSetup(O(-10, p)), start));
  const f = fixed(['ratioDb'], 'Done.', (v) => v.p.ratioDb === 0), note = 'Done. These readings are from the step’s setup with the Do done. Restart step and do the step again to see them.';
  assert.equal(at(f, { ratioDb: 0 }), 'Done.');
  assert.equal(at(f, { ratioDb: 1 }), note); // the Do left the pass
  assert.equal(at(f, { ratioDb: 0, authOn: true }), note); // a control outside the step's own moved
  const g = fixed(['ratioDb', 'cnDb'], 'Done.', (v) => v.p.ratioDb === 0, { cn: true });
  assert.equal(at(g, { ratioDb: 0 }), 'Done.');
  const off = learnView(fullSetup(O(0, { cnDb: 15.5 })), start);
  assert.equal(g.after(off), cnLine(off));
  for (const cnDb of [6, 15.5, 24]) {
    const t = cnLine(learnView(fullSetup({ p: { cnDb } })));
    assert.ok(t.length <= 160 && t.includes('Link C/N, in the Simulation box,') && t.includes('16 dB'), t);
  }
  assert.match(cnLine(off), /15\.5 dB/);
});

// The change each step's Do asks for, and every number string the step states. Model values are checked below.
const PASS = {
  channel: [{ block: 'framing' }], receive: [{ p: { cnDb: 7.5 } }, { frames: 0.08 }], fec: [{ p: { cnDb: 6.5 } }, { frames: 0.08 }], overlay: [{ p: { ratioDb: -10 } }],
  cliff: [{ p: { ratioDb: -7 } }, { frames: 0.08 }], level: [{ p: { ratioDb: -2.5 } }], harden: [{ p: { modcod: 'QPSK 1/2' } }, { frames: 0.16 }],
};
// Steps whose What happened has more branches than PASS reaches: each change list adds that branch's What happened (ruling F17: steps 2 and 3 pinned).
const BRANCHES = {
  receive: [[{ p: { cnDb: 7.5 } }, { frames: 0.08 }, { p: { cnDb: 16 } }, { frames: 0.08 }], [{ p: { cnDb: 7.5 } }, { frames: 0.08 }, { p: { cnDb: 6.5 } }, { frames: 0.08 }]],
  fec: [[{ p: { cnDb: 6.5 } }, { frames: 0.08 }, { p: { cnDb: 7 } }, { frames: 0.08 }]],
  // Back at −10 dB after the overlay took the receiver: still re-acquiring, so the note shows (review Important 1).
  overlay: [[{ p: { ratioDb: -10 } }, { p: { ratioDb: 15 } }, { frames: 3.2 }, { p: { ratioDb: -10 } }, { frames: 0.24 }]],
  cliff: [[{ p: { ratioDb: 4 } }, { frames: 3 }], [{ p: { ratioDb: 4 } }, { frames: 3 }, { p: { ratioDb: -10 } }, { frames: 0.4 }]],
  level: [[{ p: { ratioDb: -2.5 } }, { p: { ratioDb: -3 } }]],
  harden: [[{ p: { modcod: 'QPSK 1/2' } }, { frames: 0.16 }, { p: { modcod: '8PSK 2/3' } }, { frames: 0.08 }]],
};
const PINNED = {
  channel: ['20%'],
  receive: ['16 dB', '6.6 dB', '0.9 dB'],
  fec: ['7.0 dB', '0.4 dB', '6.5 dB', '−0.1 dB'],
  overlay: ['15 dB', '12.4 dB', '−10 dB', '9.0 dB', '2.4 dB', '6.6 dB', 'about 0.2 dB'],
  cliff: ['−10 dB', '−8 dB', '0.7 dB', '−7 dB', '−0.2 dB'],
  level: ['6.5 dB', '+0.5 dB', '−0.4 dB', '16.0 dB', '+1.0 dB', '2.5 dB', '4.5 dB', '7 dB'],
  harden: ['2.7 dB', '−3 dB', '1.7 dB', '−1.3 dB'],
};
test('every number a step states is pinned to the model', () => {
  for (const s of STEPS) {
    let t = [textOf(s, PASS[s.id]), ...(BRANCHES[s.id] ?? []).map((c) => part(s.after, moved(s, c)))].join(' ');
    for (const n of PINNED[s.id]) assert.ok(t.includes(n), `${s.id} says ${n}`);
    for (const n of [...PINNED[s.id]].sort((a, b) => b.length - a.length)) t = t.split(n).join('');
    assert.doesNotMatch(stripNames(t), /\d/, `${s.id}: ${t}`);
  }
});
test('step 1 quotes the model', () => {
  const rolloff = Number(read('../src/model.js').match(/const ROLLOFF = ([\d.]+);/)[1]); // not exported
  assert.equal(`${rolloff * 100}%`, '20%');
});
test('lessonParams and lessonRx are what applyLesson reaches with no learner input', () => {
  assert.deepEqual(lessonParams(0), { ...DEFAULTS, overlayOn: false, ratioDb: -25, authOn: false });
  assert.deepEqual(lessonParams(7), { ...DEFAULTS, overlayOn: true, ratioDb: 10, authOn: false });
  assert.deepEqual(lessonParams(8), { ...DEFAULTS, overlayOn: true, ratioDb: -2.5, authOn: false, modcod: '8PSK 2/3', cnDb: 16 });
  assert.deepEqual(lessonParams(10).authOn, true);
  assert.deepEqual(lessonRx(8), settle(lessonParams(8), LESSONS[8].peakDb));
  assert.equal(lessonRx(8).source, 'overlay'); assert.equal(lessonRx(7).source, 'overlay');
});

// Steps 2 to 7.
const ok = (id, cs) => by(id).done(moved(by(id), cs), new Set());
test('step 2 passes at Link C/N 7.5 and 7.0 dB, and not at 8.0 or 6.5 dB', () => {
  for (const [cn, pass] of [[7.5, true], [7, true], [8, false], [6.5, false]]) assert.equal(ok('receive', [{ p: { cnDb: cn } }, { frames: 0.16 }]), pass, cn);
});
test('step 3 passes at 6.5 and 6.0 dB, and not at 7.0 dB', () => {
  for (const [cn, pass] of [[6.5, true], [6, true], [7, false]]) assert.equal(ok('fec', [{ p: { cnDb: cn } }, { frames: 0.16 }]), pass, cn);
});
test('step 4 passes at −10 dB, and not at −10.5 or −9.5 dB', () => {
  for (const [r, pass] of [[-10, true], [-10.5, false], [-9.5, false]]) assert.equal(ok('overlay', [{ p: { ratioDb: r } }]), pass, r);
});
test('step 5 passes on the carrier failing at Link C/N 16 dB only', () => {
  for (const r of [-7, -3, 2.5]) assert.equal(ok('cliff', [{ p: { ratioDb: r } }, { frames: 0.16 }]), true, r);
  assert.equal(ok('cliff', [{ p: { ratioDb: -7.5 } }, { frames: 0.16 }]), false);
  assert.equal(ok('cliff', [{ p: { ratioDb: 3 } }, { frames: 3 }]), false); // the receiver tracks the overlay
  assert.equal(ok('cliff', [{ p: { cnDb: 6.5 } }, { frames: 0.16 }]), false); // Correction 5
});
test('step 6 passes from −2.5 dB, and not at −3 dB', () => {
  for (const [r, pass] of [[-2.5, true], [-2, true], [3, true], [-3, false]]) assert.equal(ok('level', [{ p: { ratioDb: r } }]), pass, r);
  assert.equal(ok('level', [{ p: { ratioDb: -2.5, cnDb: 16.5 } }]), false);
});
test('step 7 passes on QPSK 1/2 at −3 dB only', () => {
  const go = (cs) => ok('harden', [...cs, { frames: 0.16 }]);
  for (const m of Object.keys(MODCODS)) assert.equal(go([{ p: { modcod: m } }]), m === 'QPSK 1/2', m);
  assert.equal(go([{ p: { modcod: 'QPSK 1/2', ratioDb: -2.5 } }]), false);
});
test('steps 5 to 7 fail with Link C/N moved off 16 dB, and say so', () => {
  for (const id of ['cliff', 'level', 'harden']) { const v = moved(by(id), [...PASS[id], { p: { cnDb: 15.5 } }]); assert.equal(by(id).done(v, new Set()), false, id); }
  for (const id of ['cliff', 'level']) for (const cn of [6, 24]) {
    const v = moved(by(id), [{ p: { cnDb: cn } }]);
    assert.equal(part(by(id).do, v), cnLine(v), id); assert.equal(part(by(id).after, v), cnLine(v), id);
  }
});
test('step 2 asks for one step back when overshot to FEC failing', () => {
  const s = by('receive'), over = part(s.do, moved(s, [{ p: { cnDb: 6.5 } }, { frames: 0.08 }])), fine = part(s.do, moved(s, [{ p: { cnDb: 7.5 } }, { frames: 0.08 }]));
  assert.match(over, /step 3/); assert.match(over, /Raise Link C\/N/);
  assert.doesNotMatch(fine, /step 3|Raise/);
});
test('steps 2 and 3 read the live margin and say when the learner moved past the pass', () => {
  const after = (id, cs) => part(by(id).after, moved(by(id), cs));
  assert.match(after('receive', PASS.receive), /^The margin is now 0\.9 dB,/);
  assert.match(after('receive', [{ p: { cnDb: 7 } }, { frames: 0.08 }]), /^The margin is now 0\.4 dB,/);
  assert.match(after('receive', BRANCHES.receive[0]), /^The Receiver row reads Locked again/);
  assert.match(after('receive', BRANCHES.receive[1]), /^The Receiver row reads Demod locked, FEC failing, which step 3 explains/);
  assert.match(after('fec', PASS.fec), /^Half a dB took the margin from 0\.4 dB to −0\.1 dB\./);
  assert.match(after('fec', [{ p: { cnDb: 6 } }, { frames: 0.08 }]), /^Lowering Link C\/N to 6\.0 dB took the margin from 0\.4 dB to −0\.6 dB\./);
  assert.match(after('fec', BRANCHES.fec[0]), /^The margin is above zero again/);
});
const TAKEN = 'The overlay is now stronger than the carrier, and the receiver has let go of the carrier, which step 8 explains. Press Restart step to bring back the setup’s overlay at −10 dB.';
test('step 5 says when the overlay has taken the receiver', () => {
  const s = by('cliff'), v = moved(s, [{ p: { ratioDb: 4 } }, { frames: 3 }]);
  assert.equal(TAKEN.length, 176); assert.equal(part(s.do, v), TAKEN); assert.equal(part(s.after, v), TAKEN);
  // Lowered again while the receiver still searches, the overlay is no longer stronger, so the line says the overlay was.
  const back = moved(s, BRANCHES.cliff[1]);
  assert.equal(back.rx.source === 'carrier', false); assert.match(part(s.after, back), /^The receiver let go of the carrier while the overlay was stronger/);
  assert.doesNotMatch(part(s.after, moved(s, PASS.cliff)), /Restart step/);
});
test('step 6 reads the alarm sign and where the overlay sits', () => {
  const after = (cs) => part(by('level').after, moved(by('level'), cs));
  assert.match(after(PASS.level), /^Total output vs normal reads \+1\.0 dB ⚠, with the overlay 2\.5 dB below the carrier\. /);
  assert.match(after([{ p: { ratioDb: 0 } }]), /^Total output vs normal reads \+1\.4 dB ⚠, with the overlay at the carrier’s level\. /);
  assert.match(after([{ p: { ratioDb: 3 } }]), /^Total output vs normal reads \+1\.8 dB ⚠, with the overlay 3\.0 dB above the carrier\. /);
  assert.match(after(BRANCHES.level[0]), /^Total output vs normal no longer shows the alarm sign\. /);
});
test('step 7 reads the live state, a moved overlay and a MODCOD that fails', () => {
  const s = by('harden'), at = (cs) => moved(s, cs);
  assert.match(part(s.after, at([{ p: { modcod: 'QPSK 1/2' } }, { frames: 0.08 }])), /^The Receiver row, in the Decoded video box, reads Marginal, then Locked a moment later\./); // Correction 3
  assert.match(part(s.after, at(PASS.harden)), /^The Receiver row, in the Decoded video box, reads Locked\. QPSK 1\/2 decodes your channel with 1\.7 dB of margin\./);
  assert.match(part(s.after, at(BRANCHES.harden[0])), /now reads Demod locked, FEC failing\. .*Restart step/);
  assert.match(part(s.do, at([{ p: { ratioDb: -2.5 } }])), /^Overlay relative to carrier now reads −2\.5 dB\. Set .* back to −3 dB/);
  assert.match(part(s.do, at([{ p: { ratioDb: 4 } }])), /reads \+4\.0 dB\./);
  for (const m of ['QPSK 3/4', '8PSK 3/4', '16APSK 3/4', '32APSK 3/4']) assert.match(part(s.do, at([{ p: { modcod: m } }])), new RegExp(`^${m.replace('/', '\\/')} needs more than the 2\\.7 dB`), m);
  assert.doesNotMatch(part(s.do, arrive(s)), /needs more/); assert.doesNotMatch(part(s.do, at([{ p: { modcod: 'QPSK 1/2' } }])), /needs more/);
});
test('steps 2 to 7 quote the model', () => {
  const at = (p) => ({ ...LEARN_BASE, ...p }), lv = (p) => levels(at(p)), ov = (r, x = {}) => at({ overlayOn: true, ratioDb: r, ...x });
  assert.deepEqual([t1(lv({}).carrierEs), t1(lv({}).need)], ['16.0', '6.6']);
  for (const [cn, m, state] of [[7.5, 0.9, 'degraded'], [7, 0.4, 'degraded'], [6.5, -0.1, 'fecFail'], [6, -0.6, 'fecFail']]) {
    const p = at({ cnDb: cn }); assert.deepEqual([diff1(levels(p).carrierEs, levels(p).need), settle(p).state], [m, state], cn);
  }
  assert.equal(videoState(settle(at({ cnDb: 6.5 })), at({ cnDb: 6.5 })).mode, 'frozen');
  assert.equal(videoState(settle(at({ cnDb: 7 })), at({ cnDb: 7 })).errors, 0); // the picture still clean at 0.4 dB
  assert.deepEqual([t1(levels(ov(-15)).carrierEs), t1(levels(ov(-10)).carrierEs), diff1(levels(ov(-10)).carrierEs, levels(ov(-10)).need), levels(ov(-10)).totalDb.toFixed(2)], ['12.4', '9.0', 2.4, '0.24']);
  const cliff = (r) => { const p = ov(r), l = levels(p); return [settle(p).state, t1(l.carrierEs), diff1(l.carrierEs, l.need)]; };
  assert.deepEqual([-8.5, -8, -7.5, -7].map(cliff), [['locked', '7.8', 1.2], ['degraded', '7.3', 0.7], ['degraded', '6.9', 0.3], ['fecFail', '6.4', -0.2]]);
  const lvl = (r) => { const p = ov(r), l = levels(p); return [t1(l.totalDb), t1(l.carrierDb), monitor(p, settle(p)).levelAlarm]; };
  assert.deepEqual([lvl(-6.5), lvl(-3), lvl(-2.5)], [['0.5', '−0.4', false], ['0.9', '−0.8', false], ['1.0', '−0.9', true]]);
  // The 4.5 dB gap: the first slider level with the level alarm less the first with the carrier failing, from the model.
  const grid = Array.from({ length: 91 }, (_, k) => -30 + k / 2), first = (f) => grid.find((r) => f(ov(r)));
  const alarmAt = first((p) => monitor(p, settle(p)).levelAlarm), failAt = first((p) => settle(p).state === 'fecFail');
  assert.deepEqual([alarmAt, failAt, alarmAt - failAt, t1(levels(ov(alarmAt)).totalDb)], [-2.5, -7, 4.5, '1.0']);
  assert.equal(settle(ov(-6.5)).state, 'fecFail');
  const hard = (m) => diff1(levels(ov(-3, { modcod: m })).carrierEs, levels(ov(-3, { modcod: m })).need);
  assert.deepEqual([t1(levels(ov(-3)).carrierEs), hard('QPSK 1/2'), hard('QPSK 3/4')], ['2.7', 1.7, -1.3]);
  for (const m of Object.keys(MODCODS).filter((x) => x !== 'QPSK 1/2')) assert.ok(hard(m) < 0, m);
  assert.deepEqual([throughputMbps('QPSK 1/2', 1), throughputMbps('8PSK 2/3', 1)], [1, 2]); // data bits per symbol
});
test('step 4\'s What happened takes the Restart note while the receiver re-acquires at −10 dB, and the step still passes', () => {
  const s = by('overlay'), v = moved(s, BRANCHES.overlay[0]), note = /Restart step and do the step again to see them\.$/;
  assert.notEqual(v.rx.state, 'locked'); assert.equal(s.done(v, new Set()), true);
  assert.match(part(s.after, v), note);
  assert.doesNotMatch(part(s.after, moved(s, PASS.overlay)), note);
  // Once the carrier is Locked again, the note goes.
  assert.doesNotMatch(part(s.after, moved(s, [...BRANCHES.overlay[0], { frames: 4 }])), note);
});
test('step 2 names the Demodulator\'s frequency and phase recovery', () => {
  assert.match(part(by('receive').what, arrive(by('receive'))), /The Demodulator finds frames by the PLHEADER, recovers frequency and phase, and draws the Received IQ plot/);
});
test('step 7 shows MODCOD and hides Link C/N', () => {
  const i = STEPS.indexOf(by('harden'));
  assert.ok(shownRows(STEPS, i).has('modcod')); assert.ok(!shownRows(STEPS, i).has('cnDb')); assert.ok(shownRows(STEPS, i - 1).has('cnDb'));
});
test('the overlay slider is enabled wherever a step shows the slider', () => {
  STEPS.forEach((s, i) => { if (shownRows(STEPS, i).has('ratioDb')) assert.equal(fullSetup(s.setup).p.overlayOn, true, s.id); });
});

// The 1280×800 fit, measured by the controller on 6b2f0cd with each step passed and the note trigger applied: named rows end at 709 px (steps 2, 3),
// 741 (step 4), 735 or less (steps 6, 7). Step 6's history box reaches 960 px, but step 6 never names the box.
// Step 5 hides the transmit row and both sent videos, which its text never names. With those three the Es/(N+I) over time box ended at 786 px,
// 1 px past 785, so step 5 also hides the unnamed block note and the pink-uplink key line (whose Satellite block is hidden). Re-measured on 88f9999: 747 px.
// Step 7 hides Link C/N, the spec's rule, so the MODCOD is the one way out.
const HIDE = { cliff: ['chainTx', 'srcCarrier', 'srcOverlay', 'blockNote', 'key:overlayUp'], harden: ['cnDb'] };
// What's happening plus Do at arrival, at most this many characters. The Learn panel has its own column at 1280 px, so text length moves no named row:
// these are the lengths measured above (step 2's rows at 709 px, step 4's at 741).
const FIT = { receive: 692, overlay: 695 };
test('steps 2 to 7 show the rows and carry the tags from the plan table', () => {
  const TABLE = [
    ['receive', ['chainRx', 'key:ok', 'key:warn', 'key:bad', 'decoded', 'rxState', 'iq', 'mer', 'cnDb', 'esNeed'], ['ldpc', 'bch'], ['lnb', 'iq', 'constellation', 'es-n0', 'cn', 'link-margin', 'lock-state', 'mer', 'transport-stream', 'plheader'], HIDE.receive],
    ['fec', [], [], ['lock-state', 'plheader', 'ldpc', 'fec', 'link-margin'], HIDE.fec],
    ['overlay', ['ratioDb', 'srcOverlay', 'key:overlayUp', 'esCarrier'], ['overlay', 'es-n-i'], ['interference', 'c-n-i', 'es-n0', 'modulated-interference', 'iq'], HIDE.overlay],
    ['cliff', ['history'], [], ['lock-state', 'link-margin', 'ldpc', 'mer', 'overlay', 'es-n-i'], HIDE.cliff],
    ['level', ['monLevel', 'monMer', 'monAlert', 'monCarrier'], ['service-monitoring'], ['compression', 'saturation', 'twta', 'power-robbing', 'mer'], HIDE.level],
    ['harden', ['modcod'], [], ['modcod', 'throughput', 'link-margin', 'es-n-i'], HIDE.harden],
  ];
  assert.deepEqual(STEPS.slice(1, 7).map((s) => s.id), TABLE.map((r) => r[0]));
  for (const [id, show, introduces, uses, hide] of TABLE) assert.deepEqual([by(id).show, by(id).introduces, by(id).uses, by(id).hide], [show, introduces, uses, hide], id);
});
// Every live Do variant beyond arrival.
const LIVE_DO = {
  receive: [[{ p: { cnDb: 6.5 } }, { frames: 0.08 }]],
  cliff: [[{ p: { ratioDb: 4 } }, { frames: 3 }], [{ p: { cnDb: 6 } }]],
  level: [[{ p: { cnDb: 6 } }]],
  harden: [[{ p: { ratioDb: -2.5 } }], [{ p: { modcod: 'QPSK 3/4' } }]],
};
const liveDos = (s) => [part(s.do, arrive(s)), ...(LIVE_DO[s.id] ?? []).map((cs) => part(s.do, moved(s, cs)))];
test('every step fits What\'s happening and Do in 700 characters, in every live Do', () => {
  for (const s of STEPS) for (const d of liveDos(s)) { const n = part(s.what, arrive(s)).length + d.length; assert.ok(n <= 700, `${s.id}: ${n} characters: ${d}`); }
  for (const id of Object.keys(LIVE_DO)) assert.equal(new Set(liveDos(by(id))).size, LIVE_DO[id].length + 1, id);
});
// A row is named when its name or short form stands alone, in any case. The receiver's state words name the Receiver row too.
const NAMES_OF = { rxState: 'Receiver|locked|marginal|lost|searching|frame sync|carrier lock|FEC lock|FEC failing', rxSource: 'Tracking|unknown signal|unexpected service|expected service',
  mer: 'MER', monMer: 'MER', esNeed: 'Needed to decode|needed', monLevel: 'Total output|level alarm|total level', monId: 'Service identity|identity|SATLAB-1 / CH 1|UNEXPECTED|waiting for FEC',
  monAuth: 'Content signature|signature|FAILED|verified', trueSource: 'Signal being tracked', esCarrier: 'Es/\\(N\\+I\\) carrier|two Es/\\(N\\+I\\) rows', esOverlay: 'Es/\\(N\\+I\\) overlay|two Es/\\(N\\+I\\) rows',
  monCarrier: 'Real carrier', monAlert: 'alert line|alarm line', blockNote: 'note under the chain|block’s note', chainTx: 'top row|Video encoder|Transport stream|BCH \\+ LDPC|Symbol mapper|PL framing|Pulse shaping|Upconvert|Satellite block',
  chainRx: 'bottom row|Dish \\+ LNB|Demodulator|FEC decoder|Demux|Video decoder', srcCarrier: 'Carrier video', srcOverlay: 'Overlay video', decoded: 'Decoded video|NO DECODED STREAM|BLOCKED',
  iq: 'IQ plot|Received IQ|dots|crosses|clouds', history: 'over time|dashed|dotted', cnDb: 'Link C/N|C/N', ratioDb: 'Overlay relative to carrier', modcod: 'MODCOD', authOn: 'Content authentication', pause: 'Pause',
  'key:ok': 'Working', 'key:warn': 'amber', 'key:bad': 'red', 'key:taken': 'pink', 'key:overlayUp': 'pink line' };
const names = (t, r) => new RegExp(`\\b(?:${NAMES_OF[r]})(?![\\w/])`, 'i').test(t);
test('steps with a hide list hide only rows their texts never name', () => {
  // "BLOCKED" holds "locked", so this fails if the word boundary is dropped.
  assert.ok(names('the Receiver row reads Marginal', 'rxState')); assert.ok(names('Demod locked, FEC failing', 'rxState')); assert.ok(!names('BLOCKED: NOT AUTHENTIC', 'rxState'));
  assert.ok(!names('Es/(N+I) and C/(N+I)', 'cnDb')); assert.ok(names('Link C/N reads 16 dB', 'cnDb'));
  assert.deepEqual(Object.keys(HIDE).sort(), STEPS.filter((s) => s.hide).map((s) => s.id).sort());
  for (const [id, hide] of Object.entries(HIDE)) {
    const s = by(id), i = STEPS.indexOf(s);
    const all = [textOf(s, PASS[id]), ...liveDos(s), part(s.do, moved(s, PASS[id])), ...(BRANCHES[id] ?? []).map((c) => part(s.after, moved(s, c)))].join(' ');
    assert.deepEqual(s.hide, hide, id);
    for (const r of hide) {
      assert.ok(r in NAMES_OF, r); assert.ok(!names(all, r), `${id} names ${r}`);
      assert.ok(STEPS.slice(0, i).some((x) => x.show.includes(r)), `${id} hides ${r}, which no earlier step shows`);
    }
  }
});
test('steps on the fit list fit What\'s happening and Do above the rows they name', () => {
  for (const [id, n] of Object.entries(FIT)) { const s = by(id), len = part(s.what, arrive(s)).length + part(s.do, arrive(s)).length; assert.ok(len <= n, `${id}: ${len} > ${n}`); }
  assert.ok(part(by('overlay').what, arrive(by('overlay'))).length <= 588);
});
