import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { part } from '../../lib/learn.js';
import { RELOCK_S, throughputMbps } from '../../lib/modcods.js';
import { DEFAULTS, DEMOD_ACQUIRE_DB, DEMOD_HOLD_DB, iqSamples, isDecoding, levels, MODCODS, monitor, NORMAL_MER_DB, settle, videoState } from '../src/model.js';
import { lessonParams, lessonRx, LESSONS } from '../src/lessons.js';
import { alertLine, blockHealth, BLOCKS, iqLabel, tracking } from '../src/readouts.js';
import { diff1, run, stripNames, t1 } from '../pins.js';
import { SLIDERS } from '../src/controls.js';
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

const SETUPS = [{ block: 'source' }, {}, { p: { cnDb: 7 } }, O(-15), O(-10), O(-6.5), O(-3), O(0), O(3), O(10), O(10), O(10, { authOn: true })];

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
  lost: [{ p: { ratioDb: 3 } }, { frames: 2.4 }], capture: [{ p: { ratioDb: 10 } }, { frames: 0.16 }],
  hold: [{ p: { ratioDb: -2 } }, { frames: 0.16 }, { p: { ratioDb: -3 } }, { frames: 3 }], auth: [{ p: { authOn: true } }], restore: [{ p: { ratioDb: -15 } }, { frames: 3.2 }],
};
// The hold recorded at another level of the window, then the release (ruling F17).
const holdAt = (r) => [{ p: { ratioDb: r } }, { frames: 0.16 }, { p: { ratioDb: -3 } }, { frames: 3 }];
// Steps whose texts have more branches than PASS reaches: each change list adds that branch's Do and What happened (ruling F17: steps 2, 3, 9 and 10 pinned).
const BRANCHES = {
  lost: [[{ p: { ratioDb: 4 } }, { frames: 3.2 }], [{ p: { ratioDb: 8.5 } }, { frames: 3.2 }], [{ p: { ratioDb: 3 } }, { frames: 0.8 }], [...PASS.lost, { frames: 0.4 }, { p: { ratioDb: -4 } }, { frames: 0.16 }]],
  // Lowered until the receiver searched and took the carrier, then raised to +10 dB: FEC lock on the overlay at 2.64 s, Locked at 3.04 s.
  capture: [[{ p: { ratioDb: 7.5 } }, { frames: 0.16 }], [...PASS.capture, { p: { ratioDb: -4 } }, { frames: 0.16 }], [{ p: { ratioDb: -4 } }, { frames: 3.2 }, { p: { ratioDb: 10 } }, { frames: 2.8 }]],
  // Step 10's Do lines: the hold recorded, stopped at −1.5 dB short of the −2 dB the Do asks for, the hold recorded with no release, the receiver on the carrier with no hold recorded, and stopped above −1.5 dB.
  // Last, the hold at −2 dB and the release at −8 dB, where the carrier decodes again (clarity 2, Important 1).
  hold: [holdAt(-2.5), [{ p: { ratioDb: -1.5 } }, { frames: 0.16 }], [{ p: { ratioDb: -2 } }, { frames: 0.16 }], [{ p: { ratioDb: -3 } }, { frames: 3 }], [{ p: { ratioDb: -1 } }, { frames: 0.16 }],
    [{ p: { ratioDb: -2 } }, { frames: 0.16 }, { p: { ratioDb: -8 } }, { frames: 3 }]],
  // Lowered first, then ticked: verified on the carrier, FEC failing on the overlay at +5 dB, FEC failing on the carrier at −5 dB (review Important 1).
  auth: [[{ p: { ratioDb: -15 } }, { frames: 3.2 }, { p: { authOn: true } }], [{ p: { ratioDb: 5 } }, { frames: 3 }, { p: { authOn: true } }], [{ p: { ratioDb: -5 } }, { frames: 4 }, { p: { authOn: true } }]],
  restore: [[{ p: { ratioDb: -8 } }, { frames: 4 }], [{ p: { authOn: false, ratioDb: -15 } }, { frames: 3.2 }], PASS.restore],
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
  receive: ['16 dB', '6.6 dB', '0.9 dB', '0.5 dB'],
  fec: ['7.0 dB', '0.4 dB', '6.5 dB', '−0.1 dB', '0.5 dB'],
  overlay: ['16 dB', '15 dB', '12.4 dB', '−10 dB', '9.0 dB', '2.4 dB', '6.6 dB', '0.2 dB'],
  cliff: ['0.5 dB', '−10 dB', '−8 dB', '0.7 dB', '−7 dB', '−0.2 dB', '9.0 dB', '6.4 dB', '6.6 dB'],
  level: ['6.5 dB', '+0.5 dB', '−0.4 dB', '16.0 dB', '+1.0 dB', '2.5 dB', '4.5 dB', '7 dB'],
  harden: ['2.7 dB', '−3 dB', '1.7 dB', '−1.3 dB', '1.0 dB'],
  lost: ['0 dB', '−0.2 dB', '−3.0 dB', '+3 dB', '−3.1 dB', 'about 2.6 s', 'about 2.2 s', '−4.1 dB', '−8.6 dB'],
  capture: ['+3 dB', '+10 dB', '9.3 dB', '6.6 dB', '7.1 dB'],
  hold: ['+10 dB', '−3.0 dB', '−1.5 dB', '0 line', '−2 dB', '−3 dB', '−2.1 dB', '1.8 dB', '−3.1 dB', '−2.5 dB', '−2.6 dB', '2.3 dB', '2.7 dB', '6.6 dB', '−8.1 dB', '7.3 dB'],
  auth: ['+10 dB'],
  restore: ['−15 dB', 'about 2 s', '15 dB', '−20 dB'],
};
test('every number a step states is pinned to the model', () => {
  for (const s of STEPS) {
    let t = [textOf(s, PASS[s.id]), ...(BRANCHES[s.id] ?? []).flatMap((c) => [part(s.do, moved(s, c)), part(s.after, moved(s, c))])].join(' ');
    for (const n of PINNED[s.id]) assert.ok(t.includes(n), `${s.id} says ${n}`);
    for (const n of [...PINNED[s.id]].sort((a, b) => b.length - a.length)) t = t.split(n).join('');
    assert.doesNotMatch(stripNames(t), /\d/, `${s.id}: ${t}`);
  }
});
test('step 1 quotes the model', () => {
  const rolloff = Number(read('../src/model.js').match(/const ROLLOFF = ([\d.]+);/)[1]); // not exported
  assert.equal(`${rolloff * 100}%`, '20%');
  // Steps 2 and 5 ask for 0.5 dB at a time, the step of both Learn sliders.
  assert.deepEqual([SLIDERS.cnDb[2], SLIDERS.ratioDb[2]], [0.5, 0.5]);
});
// The sweep samples receivers from each setup and from Searching. These change lists also reach each branch by the learner's own path.
test('every Do and What happened that PASS and BRANCHES reach is at most 600 characters', () => {
  for (const s of STEPS) for (const cs of [PASS[s.id], ...(BRANCHES[s.id] ?? [])]) for (const k of ['do', 'after']) {
    const t = part(s[k], moved(s, cs)); assert.ok(t.length <= 600, `${s.id}.${k} ${t.length}: ${t}`);
  }
});
test('lessonParams and lessonRx are what applyLesson reaches with no learner input', () => {
  assert.deepEqual(lessonParams(0), { ...DEFAULTS, overlayOn: false, ratioDb: -25, authOn: false, cnDb: 16, modcod: '8PSK 2/3' });
  assert.deepEqual(lessonParams(7), { ...DEFAULTS, overlayOn: true, ratioDb: 10, authOn: false, cnDb: 16, modcod: '8PSK 2/3' });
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
test('step 4 passes from −11 to −9 dB, and not at −11.5 or −8.5 dB', () => {
  for (const [r, pass] of [[-11, true], [-10.5, true], [-10, true], [-9.5, true], [-9, true], [-11.5, false], [-8.5, false]]) assert.equal(ok('overlay', [{ p: { ratioDb: r } }]), pass, r);
});
test('step 4\'s What happened reads the level the learner landed on, Locked at every level of the check (clarity 2, Important 4)', () => {
  const s = by('overlay'), after = (r) => part(s.after, moved(s, [{ p: { ratioDb: r } }, { frames: 0.16 }]));
  for (const [r, es, m, tot] of [[-11, '9.8', '3.2', '0.2'], [-10, '9.0', '2.4', '0.2'], [-9, '8.2', '1.6', '0.3']]) {
    assert.match(after(r), new RegExp(`^The Es/\\(N\\+I\\) carrier row reads ${es} dB, ${m} dB above the 6\\.6 dB needed, and the Receiver row reads Locked`), r);
    assert.match(after(r), new RegExp(`carrier shape ${tot.replace('.', '\\.')} dB taller, so an overlay hides there and shows on the IQ plot\\.$`), r);
    assert.equal(after(r).length, 492, `${r}`);
  }
  // With the Restart note, What happened sits 1 under the 600 cap (clarity 5, Important 3).
  assert.equal(after(-5).length, 599);
  for (const r of [-11, -10.5, -10, -9.5, -9]) assert.equal(settle({ ...LEARN_BASE, overlayOn: true, ratioDb: r }).state, 'locked', r);
  assert.deepEqual([-11, -9].map((r) => [t1(levels({ ...LEARN_BASE, overlayOn: true, ratioDb: r }).carrierEs), levels({ ...LEARN_BASE, overlayOn: true, ratioDb: r }).totalDb.toFixed(1)]), [['9.8', '0.2'], ['8.2', '0.3']]);
  // Outside the check, the Restart note: the text then quotes the setup's readings at −10 dB.
  assert.match(after(-5), /^The Es\/\(N\+I\) carrier row reads 9\.0 dB, 2\.4 dB above .*Restart step and do the step again to see them\.$/);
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
  assert.equal(over, STEP2_OVER); assert.ok(part(s.what, arrive(s)).length + over.length <= 700); // QA 2 fix 3
  assert.doesNotMatch(fine, /step 3|Raise/);
});
// QA 2 fix 3, shortened by clarity 1. Clarity sim 1 named the Receiver row's box, and trimmed What's happening to 570 characters to pay: 700 characters together.
const CLIFF = 'The Receiver row read Marginal from −8 dB, with 0.7 dB of margin, and Demod locked, FEC failing from −7 dB, with −0.2 dB of margin. The Es/(N+I) carrier row fell from 9.0 dB to 6.4 dB, under the 6.6 dB needed. One more dB of overlay took the channel off air. The demodulator holds the carrier, as in step 3, because the PLHEADER still marks every frame. That fall is small on the plot, so watch the Es/(N+I) carrier row close on Needed to decode: the margin warns before the picture fails.';
const STEP2_OVER = 'Too far. Raise Link C/N, in the Simulation box, 0.5 dB at a time until the Receiver row, in the Decoded video box, reads Marginal.';
test('step 5 introduces the MER row, and step 6 points back to step 5 (clarity 1, Important 2 and 6)', () => {
  assert.ok(part(by('cliff').what, arrive(by('cliff'))).includes('The new MER row, in the Decoded video box, is the measured MER, as in the Link Budget Lab, and Measured MER, in grey, follows that row. Near the cliff the grey line runs above the green one, because MER measures each dot against the nearest cross, even a wrong one. The dashed line'));
  assert.equal(part(by('cliff').what, arrive(by('cliff'))).length, 523); // 523 + the 176-character TAKEN Do = 699 (clarity 3, Important 3)
  // The plot shows the fall only faintly in Learn, so the text quotes the rows (clarity 5, Important 1).
  assert.equal(part(by('cliff').after, moved(by('cliff'), PASS.cliff)), CLIFF);
  assert.deepEqual([CLIFF.length, part(by('cliff').after, moved(by('cliff'), [...PASS.cliff, { p: { ratioDb: -10 } }, { frames: 0.16 }])).length], [489, 596]); // back to Locked: the Restart note
  assert.deepEqual([-10, -8, -7].map((r) => t1(levels({ ...LEARN_BASE, overlayOn: true, ratioDb: r }).carrierEs)).concat(t1(MODCODS['8PSK 2/3'])), ['9.0', '7.3', '6.4', '6.6']);
  // The sampled MER sits above the Es/(N+I) carrier row at every 0.5 dB from −10 to +2.5 dB (clarity 2, Minor 8).
  for (let r = -10; r <= 2.5; r += 0.5) {
    const p = { ...LEARN_BASE, overlayOn: true, ratioDb: r }, rx = settle(p), rand = seeded(7);
    assert.ok(iqSamples(p, rx, 1100, rand).merDb > levels(p).carrierEs, r);
  }
  assert.ok(part(by('cliff').what, arrive(by('cliff'))).endsWith('and step 10 explains the dotted line.'));
  assert.match(part(by('cliff').do, arrive(by('cliff'))), /^Raise Overlay relative to carrier, in the Simulation box, 0\.5 dB at a time until/);
  const tail = ' In step 5 the service went down with the overlay 7 dB below the carrier. The level alarm, set at +1.0 dB in this model, came only with the overlay 2.5 dB below, after 4.5 dB more overlay. Near saturation the satellite’s tube compresses the added power, so the total hardly moves, and the overlay robs some tube output, so Real carrier vs normal fell, as in power robbing. MER had already fallen far below the normal 16.0 dB in step 5. So a monitoring position must watch MER and decoding, not only the level.';
  for (const cs of [PASS.level, [{ p: { ratioDb: 3 } }], BRANCHES.level[0]]) assert.ok(part(by('level').after, moved(by('level'), cs)).endsWith(tail), JSON.stringify(cs));
  assert.deepEqual([PASS.level, [{ p: { ratioDb: 10 } }]].map((cs) => part(by('level').after, moved(by('level'), cs)).length), [591, 592]);
  assert.ok(part(by('level').after, moved(by('level'), PASS.level)).length <= 600);
});
test('steps 1 to 4 and 7 to 12 carry the clarity 1 wording', () => {
  const what = (id) => part(by(id).what, arrive(by(id))), after = (id, cs) => part(by(id).after, moved(by(id), cs)), d = (id, cs = []) => part(by(id).do, moved(by(id), cs));
  assert.ok(what('channel').endsWith('Video encoder compresses the picture from Video source.\nTransport stream packs video, audio and the channel’s name into packets.\nBCH + LDPC is the FEC.\nSymbol mapper places bits on the constellation.\nPulse shaping is the transmit filter, with the 20% roll-off from the Spectrum Analyzer Lab.\nUpconvert + HPA sends the carrier up, and the Satellite relays the carrier down.'));
  assert.match(what('channel'), /^In the Link Budget Lab a carrier carried data\. /);
  assert.equal(what('channel').length, 584);
  assert.match(what('receive'), /^The Signal chain box’s bottom row, Receive site, undoes the top row\. .*recovers phase, and draws the Received IQ plot: crosses where 8PSK symbols should land, dots where symbols landed\. .*Demux \+ auth picks the channel, .*Each block’s bar shows the block’s health\. Link C\/N, in the Simulation box, reads 16 dB, the Es\/N0 with no interference\. Needed to decode, in the Monitoring position box, reads 6\.6 dB for 8PSK 2\/3\.$/);
  assert.equal(what('receive').length, 570);
  assert.ok(after('receive', PASS.receive).endsWith('LDPC, the first of the two codes the FEC decoder runs, corrects almost every error while the margin stays above zero. BCH then cleans up the few errors LDPC leaves. So the picture gives no warning. Only the margin does, shown by the Receiver row’s Marginal and the amber bar. Step 3 explains the label at the top-left of the Received IQ box, and step 6 the Monitoring position box.'));
  assert.equal(after('receive', PASS.receive).length, 599);
  assert.ok(what('fec').includes('and the picture is still clean. The label at the top-left of the Received IQ box reads Expected service, because the receiver reads the channel’s identity from the decoded stream. Until FEC decodes, the label can only read Unknown signal.'));
  assert.equal(what('fec').length, 486);
  assert.deepEqual([iqLabel(arrive(by('fec')).rx), iqLabel(moved(by('fec'), PASS.fec).rx), iqLabel(moved(by('fec'), [{ p: { cnDb: 6 } }, { frames: 0.08 }]).rx)], ['Expected service', 'Unknown signal', 'Unknown signal']);
  assert.equal(d('fec'), 'Lower Link C/N, in the Simulation box, by 0.5 dB, to 6.5 dB.');
  assert.match(after('fec', PASS.fec), /reads Demod locked, FEC failing, and the label in the Received IQ box reads Unknown signal\. In the Signal chain box, the bars from the FEC decoder onward turned red, but the Demodulator’s bar kept the Working colour, because the PLHEADER still marks every frame\. The picture froze and broke into blocks, as a compressed picture loses areas with each error\. Then NO DECODED STREAM showed\. A working Demodulator with failed FEC says the RF is present and the problem is signal quality\.$/);
  assert.deepEqual([after('fec', PASS.fec).length, after('fec', [{ p: { cnDb: 6 } }, { frames: 0.08 }]).length], [577, 595]);
  assert.match(after('receive', BRANCHES.receive[1]), /Raise Link C\/N, in the Simulation box, 0\.5 dB at a time to see the Marginal state again\.$/);
  assert.match(what('overlay'), /^Link C\/N is back at 16 dB, and another uplink sends a DVB-S2 signal, the overlay, .* reads −15 dB\. .*The satellite relays both, since a transponder cannot tell uplinks apart\. .*There, the Es\/\(N\+I\) carrier row reads 12\.4 dB\. Es\/\(N\+I\) is Es\/N0 with the overlay counted as noise, the C\/\(N\+I\) of the Interference Lab\.$/);
  assert.deepEqual([what('overlay').length, d('overlay')], [591, 'Raise Overlay relative to carrier, in the Simulation box, to −10 dB, and watch the Received IQ box.']);
  assert.match(after('overlay', PASS.overlay), /with a clean picture\. The overlay’s symbols do not line up with yours, so each of your symbols gets a random piece of the overlay\. In the Received IQ box the dots round each cross spread out and merge into one thick band, not the ring round each cross that a tone draws\. A spectrum/);
  assert.match(what('harden'), /A more robust MODCOD needs a lower Es\/\(N\+I\) to decode, as in the Interference Lab\./);
  assert.equal(what('harden').length, 359);
  assert.match(what('level'), /Total output is what a level meter sees at a monitoring position, where an operator watches the downlink: the carrier and the overlay together\. The alert line, at the bottom of the Monitoring position box, says the service is down\. /);
  assert.match(what('level'), /The MER row, in the Monitoring position box, shows the Decoded video box’s MER beside the normal 16\.0 dB\.$/);
  assert.equal(what('level').length, 539);
  assert.match(after('harden', PASS.harden), /QPSK 3\/4 still fails, with −1\.3 dB of margin\. In the Received IQ box four crosses replace the eight\. The dots still spread widely, but QPSK 1\/2 needs an Es\/\(N\+I\) of only 1\.0 dB, so the FEC decoder copes\. Hardening/);
  assert.deepEqual([after('harden', PASS.harden).length, t1(MODCODS['QPSK 1/2'])], [552, '1.0']);
  assert.equal(part(by('channel').after, arrive(by('channel'))), 'DVB-S2 sends the bits in blocks called frames. Every frame starts with a PLHEADER, sent in a very robust modulation. The PLHEADER marks where the frame starts and which MODCOD the frame carries, so a receiver finds frames even when the data inside is too damaged to decode. Why that matters comes back in step 3.');
  assert.ok(what('hold').includes('The dotted line in the Es/(N+I) over time box, at −1.5 dB, just under the 0 line, is the level the demodulator needs to acquire a signal.'));
  assert.equal(what('hold').length, 374); assert.equal(DEMOD_ACQUIRE_DB, -1.5);
  assert.match(what('auth'), /^The overlay is back at \+10 dB, so the overlay’s picture is on air, in the Decoded video box\. /); assert.equal(what('auth').length, 426);
  assert.equal(what('lost'), 'MODCOD is back at 8PSK 2/3, and Overlay relative to carrier reads 0 dB. The new Es/(N+I) overlay row and the Es/(N+I) carrier row, in the Simulator truth box, both read −0.2 dB, so FEC decodes neither signal. Yet the Receiver row reads Demod locked, FEC failing, because in this model the PLHEADER keeps the demodulator locked until Es/(N+I) drops under −3.0 dB. The new Tracking row, Unknown signal now and None with no lock, is what a real receiver knows. The Signal being tracked row is the truth.');
  assert.deepEqual([what('lost').length, tracking(arrive(by('lost')).rx)], [500, 'Unknown signal']);
  // None shows exactly in the states with no lock, and No phase lock labels the IQ box there (clarity 3, Minor 7 and 8).
  for (const state of ['lost', 'searching', 'frameSync', 'carrierLock', 'fecFail']) {
    const rx = { state, source: state === 'searching' ? null : 'overlay', timer: 0 };
    assert.deepEqual([tracking(rx) === 'None', iqLabel(rx) === 'No phase lock'], Array(2).fill(['lost', 'searching', 'frameSync'].includes(state)), state);
  }
  assert.match(after('lost', PASS.lost), /The Receiver row then reads Lost, and the label in the Received IQ box reads No phase lock\. The dots already covered the plot, so the label shows the lost phase\. Then come Searching and Frame sync\. Frame sync finds the strongest headers, here the overlay’s\. Carrier lock comes about 2\.2 s after Lost, then /);
  assert.doesNotMatch(after('lost', PASS.lost), /ring/);
  assert.equal(d('lost'), 'Raise Overlay relative to carrier, in the Simulation box, to +3 dB, and watch the Receiver and Tracking rows, in the Decoded video box, and the Signal being tracked row, in the Simulator truth box.');
  assert.equal(d('lost').length, 197);
  assert.match(after('lost', PASS.lost), /Carrier lock comes about 2\.2 s after Lost, then Demod locked, FEC failing at about 2\.6 s\./);
  assert.match(after('lost', BRANCHES.lost[1]), /Carrier lock comes about 2\.2 s after Lost, then FEC lock at about 2\.6 s\./);
  assert.match(after('restore', PASS.restore), /^Service identity read waiting for FEC through Searching, Frame sync and Carrier lock, then SATLAB-1 \/ CH 1, and Content signature reads verified\. The Receiver row takes about 2 s from Searching to Locked, the reacquisition time in the Interference Lab\. /);
  assert.deepEqual([after('restore', PASS.restore).length, after('restore', BRANCHES.restore[1]).length], [564, 559]);
  assert.match(after('restore', PASS.restore), /The identity is evidence, not proof\. A Carrier ID \(CID\) names a cooperating transmitter, and a hostile signal will not carry a CID that names the sender\. Report/); // "the", not the pick's "its": the sweep bans "its"
  assert.ok(what('restore').endsWith('Restoring the channel means the other uplink must stop or turn well down.')); assert.equal(what('restore').length, 322);
  assert.match(after('capture', BRANCHES.capture[2]), /The Receiver row reads FEC lock\./);
  assert.match(what('auth'), /ATSC 3\.0, a US TV standard, signs the data that tells a receiver what is on air\./);
  assert.match(d('restore'), /^Lower Overlay relative to carrier, in the Simulation box, to −15 dB or lower, as when the other uplink is turned well down\. Watch/);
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
// Step 10 names the history plot's dotted line, so step 10 takes step 5's list. Measured on 4e04ae0: the history row ends at 747 px.
// Step 4 passed, What happened open, measured on 7e65d04: the Overlay video (sent), IQ and Decoded video rows ended at 786 px, so step 4 hides the unnamed block note above them.
// Clarity 2, Minor 8: steps 6 to 9 take step 5's list too, so the Es/(N+I) over time box stays above the fold from step 5 to step 10. Step 7 adds the list to Link C/N.
const PLOT_UP = ['chainTx', 'srcCarrier', 'srcOverlay', 'blockNote', 'key:overlayUp'];
const HIDE = { overlay: ['blockNote'], cliff: PLOT_UP, level: PLOT_UP, harden: ['cnDb', ...PLOT_UP], lost: PLOT_UP, capture: PLOT_UP, hold: PLOT_UP };
// What's happening plus Do at arrival, at most this many characters. The Learn panel has its own column at 1280 px, so text length moves no named row:
// these are the lengths measured above (step 2's rows at 709 px, step 4's at 741). Measured on 4e04ae0 with each step passed and the note applied:
// step 8's named rows fit (history 960 and Sources 795, both unnamed), step 9's end at 753, step 10's at 747, step 12's at 754.
// Step 11 named the Sources box, which ends at 880 px, so step 11 no longer names the box. Its other named rows end at 753 or less.
// Clarity 1 moved the MER row from step 2 to step 5, so steps 2 to 4 show one row fewer in the Decoded video box, and set these lengths:
// step 2 591 + 104, step 4 592 + 99, step 8 450 + 247, step 11 392 + 114, step 12 304 + 210. Clarity sim 1 trimmed step 2 to 570 + 104.
// Step 4's rows ended at 786 px on 7e65d04, so step 4 now hides the block note (HIDE) and keeps its 691 characters.
// Clarity 2 set step 4 to 591 + 99 and step 8 to 439 + 247. Clarity 3 set step 8 to 450 + 247. Clarity 4 set step 8 to 500 + 197.
// Clarity 4 set step 12 to 322 + 210 at arrival.
// Clarity 5 set step 10 to 374 + 249 and step 11 to 426 + 114.
const FIT = { receive: 674, overlay: 690, lost: 697, capture: 496, hold: 623, auth: 540, restore: 532 };
test('steps 2 to 7 show the rows and carry the tags from the plan table', () => {
  const TABLE = [
    ['receive', ['chainRx', 'key:ok', 'key:warn', 'key:bad', 'decoded', 'rxState', 'iq', 'cnDb', 'esNeed'], ['ldpc', 'bch'], ['lnb', 'iq', 'constellation', 'es-n0', 'cn', 'link-margin', 'lock-state', 'transport-stream', 'plheader'], HIDE.receive],
    ['fec', [], [], ['lock-state', 'plheader', 'ldpc', 'fec', 'link-margin'], HIDE.fec],
    ['overlay', ['ratioDb', 'srcOverlay', 'key:overlayUp', 'esCarrier'], ['overlay', 'es-n-i'], ['interference', 'c-n-i', 'es-n0', 'modulated-interference', 'iq'], HIDE.overlay],
    ['cliff', ['history', 'mer'], [], ['lock-state', 'link-margin', 'ldpc', 'mer', 'overlay', 'es-n-i'], HIDE.cliff],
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
  // The paused SEARCHING line: paused in Searching with no control moved, so the wrapper's PAUSED line does not apply (clarity 4, Minor 4).
  lost: [[{ p: { ratioDb: 3 } }, { frames: 0.8 }], [{ p: { ratioDb: 3 } }, { frames: 0.8 }, { paused: true }], [{ p: { cnDb: 6 } }], [{ p: { modcod: 'QPSK 1/2' } }]],
  capture: [[{ p: { cnDb: 6 } }], [{ p: { modcod: 'QPSK 1/2' } }]],
  hold: [[{ p: { ratioDb: -2 } }], [{ p: { ratioDb: -3 } }, { frames: 3 }], [{ p: { ratioDb: -1 } }], [{ p: { cnDb: 6 } }]],
  auth: [BRANCHES.auth[0], BRANCHES.auth[1], PASS.auth, [{ p: { cnDb: 6 } }]],
  restore: [BRANCHES.restore[0], [{ p: { cnDb: 6 } }], [{ p: { modcod: '32APSK 3/4', ratioDb: -15 } }, { frames: 4 }], PASS.restore, [...PASS.restore, { p: { ratioDb: -25 } }, { frames: 0.08 }]],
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
  assert.ok(part(by('overlay').what, arrive(by('overlay'))).length <= 592);
  assert.ok(part(by('lost').what, arrive(by('lost'))).length <= 503); // so the 197-character Do fits under 700
  // The MER row shows first at step 5, which explains the row.
  assert.deepEqual(STEPS.map((s, i) => shownRows(STEPS, i).has('mer')), [false, false, false, false, true, true, true, true, true, true, true, true]);
  // The Sources box sits low in the left column (880 px at step 11), so no step from 8 on names the box.
  for (const s of STEPS.slice(7)) assert.doesNotMatch([textOf(s, PASS[s.id]), ...liveDos(s)].join(' '), /Sources box/, s.id);
});

// Steps 8 to 12.
test('steps 8 to 12 show the rows and carry the tags from the plan table', () => {
  const TABLE = [
    ['lost', ['esOverlay', 'rxSource', 'trueSource', 'pause'], ['acquisition'], ['plheader', 'reacquisition', 'lock-state', 'iq']],
    ['capture', ['monId', 'key:taken'], ['capture', 'service-identity'], ['acquisition', 'overlay', 'modcod', 'transport-stream', 'symbol-rate']],
    ['hold', [], ['hysteresis'], ['acquisition', 'reacquisition', 'lock-state', 'es-n-i']],
    ['auth', ['authOn', 'monAuth'], ['content-authentication'], ['capture', 'service-identity']],
    ['restore', [], ['cid'], ['service-identity', 'service-monitoring', 'reacquisition', 'geolocation', 'content-authentication']],
  ];
  assert.deepEqual(STEPS.slice(7).map((s) => s.id), TABLE.map((r) => r[0]));
  for (const [id, show, introduces, uses] of TABLE) assert.deepEqual([by(id).show, by(id).introduces, by(id).uses, by(id).hide, by(id).tab], [show, introduces, uses, HIDE[id], id === 'restore' ? 'simulator' : undefined], id);
});
test('step 8 brings Link C/N back', () => {
  const i = STEPS.indexOf(by('lost'));
  assert.ok(!shownRows(STEPS, i - 1).has('cnDb')); assert.ok(shownRows(STEPS, i).has('cnDb'));
});
test('step 8 passes from Carrier lock on the overlay, frame by frame, and not before', () => {
  const s = by('lost'), at = (sec) => moved(s, [{ p: { ratioDb: 3 } }, { frames: sec }]);
  for (const sec of [0.08, 0.8, 1.68]) assert.equal(s.done(at(sec), new Set()), false, sec); // Lost, Searching, Frame sync
  for (const sec of [2.24, 2.64, 4]) assert.equal(s.done(at(sec), new Set()), true, sec);
  assert.equal(s.done(moved(s, [{ p: { cnDb: 6, ratioDb: 2 } }, { frames: 3 }]), new Set()), false); // the receiver takes the overlay, but Link C/N moved
  assert.equal(moved(s, [{ p: { cnDb: 6, ratioDb: 2 } }, { frames: 3 }]).rx.source, 'overlay');
});
test('step 9 passes from +7.5 dB, not at +7 dB, and not at +7 dB with Link C/N 24 dB', () => {
  const s = by('capture'), go = (p) => s.done(moved(s, [{ p }, { frames: 0.16 }]), new Set());
  for (const [r, pass] of [[7, false], [7.5, true], [8, true], [10, true]]) assert.equal(go({ ratioDb: r }), pass, r);
  assert.equal(go({ ratioDb: 7, cnDb: 24 }), false);
  assert.equal(moved(s, [{ p: { ratioDb: 7, cnDb: 24 } }, { frames: 0.16 }]).rx.state, 'degraded'); // the overlay decodes there
  // QPSK 1/2 decodes the overlay at the +3 dB setup, so the check also pins the setup's MODCOD, and the Do asks for 8PSK 2/3 back.
  const q = moved(s, [{ p: { modcod: 'QPSK 1/2' } }, { frames: 0.16 }]);
  assert.equal(q.rx.state === 'degraded' || q.rx.state === 'locked', true); assert.equal(s.done(q, new Set()), false);
  assert.equal(go({ ratioDb: 10, modcod: 'QPSK 1/2' }), false); assert.match(part(s.do, q), /^MODCOD now reads QPSK 1\/2\. Set MODCOD, .* back to 8PSK 2\/3/);
});
test('step 10 records the hold, then the release, and nothing else passes', () => {
  const s = by('hold'), go = (cs) => { const v = moved(s, cs); return s.done(v, v.seen); };
  assert.deepEqual([...moved(s, []).seen], []); // nothing on arrival at +10 dB
  assert.equal(go([{ p: { ratioDb: -3 } }, { frames: 3 }]), false); // the release alone
  assert.equal(go(PASS.hold), true);
  assert.equal(go(holdAt(-2.5)), true);
  // The hold records only at the −2 dB the Do asks for, or at −2.5 dB, never at −1.5 dB on the way down (clarity 1, Important 9).
  assert.equal(go(holdAt(-1.5)), false);
  for (const [r, seen] of [[-1.5, []], [-2, ['hold', 'hold:-2']], [-2.5, ['hold', 'hold:-2.5']]]) assert.deepEqual([...moved(s, [{ p: { ratioDb: r } }, { frames: 0.16 }]).seen], seen, r);
  assert.equal(go([{ p: { ratioDb: -2 } }, { frames: 0.16 }, { p: { cnDb: 6 } }, { frames: 3 }, { p: { cnDb: 16 } }, { frames: 0.16 }]), false); // released by Link C/N
  assert.equal(go([{ p: { ratioDb: -1 } }, { frames: 0.16 }, { p: { ratioDb: -3 } }, { frames: 3 }]), false); // stopped above −1.5 dB
  // A quick Link C/N dip inside Lost: back at 16 dB while Lost, with the overlay still reading −2.1 dB.
  const dip = [{ p: { ratioDb: -2 } }, { frames: 0.16 }, { p: { cnDb: 6 } }, { frames: 0.16 }, { p: { cnDb: 16 } }];
  assert.deepEqual([moved(s, dip).rx.state, moved(s, dip).rx.source], ['lost', 'overlay']);
  assert.equal(moved(s, [...dip, { frames: 0.08 }]).seen.has('letGo'), false);
  assert.equal(go([...dip, { frames: 3 }]), false);
  assert.deepEqual([...moved(s, PASS.hold).seen], ['hold', 'hold:-2', 'letGo']);
});
test('step 10 records the hold on the input event even when the frames skip −2 dB', () => {
  const s = by('hold'), v = moved(s, [{ p: { ratioDb: -2 } }, { p: { ratioDb: -3 } }, { frames: 3 }]);
  assert.ok(v.seen.has('hold')); assert.equal(s.done(v, v.seen), true);
});
test('step 10 quotes the level where the hold was first recorded', () => {
  const after = (cs) => part(by('hold').after, moved(by('hold'), cs));
  assert.match(after(PASS.hold), /^At −2 dB the Es\/\(N\+I\) rows read −2\.1 dB for the overlay and 1\.8 dB for the carrier, yet the demodulator kept the weaker overlay\. /);
  assert.match(after(holdAt(-2.5)), /^At −2\.5 dB the Es\/\(N\+I\) rows read −2\.6 dB for the overlay and 2\.3 dB for the carrier, /);
  // The head quotes the recorded level twice (clarity 3, Important 1), and gives −1.5 dB as an Es/(N+I), the dotted line (clarity 5, Important 2).
  assert.match(after(PASS.hold), /In this model, a demodulator acquires a signal at an Es\/\(N\+I\) of −1\.5 dB, the dotted line, and keeps lock down to −3\.0 dB, a gap called hysteresis\. A receiver switched on at −2 dB would have taken the carrier\. The Es/);
  assert.match(after(holdAt(-2.5)), /\. A receiver switched on at −2\.5 dB would have taken the carrier\. /);
  assert.doesNotMatch(after(PASS.hold), /Lock on the overlay held/);
  // First recorded: −2 dB, then −2.5 dB, then the release. −1.5 dB on the way records nothing.
  assert.match(after([{ p: { ratioDb: -1.5 } }, { p: { ratioDb: -2 } }, { p: { ratioDb: -2.5 } }, { frames: 0.16 }, { p: { ratioDb: -3 } }, { frames: 3 }]), /^At −2 dB /);
  // The release sentence reads the overlay row live, and falls back to the past once the row is back above −3.0 dB.
  assert.match(after(PASS.hold), /The Es\/\(N\+I\) overlay row now reads −3\.1 dB, under −3\.0 dB, so the demodulator lost lock, searched, and found the carrier\./);
  assert.match(after([...PASS.hold, { p: { ratioDb: -20 } }]), /overlay row now reads −20\.1 dB/);
  assert.match(after([...PASS.hold, { p: { ratioDb: -2 } }]), /When the Es\/\(N\+I\) overlay row fell under −3\.0 dB, the demodulator lost the overlay, searched, and found the carrier\.$/);
});
test('step 10 ends on the carrier\'s margin, the model\'s own test, from the first frame the step passes (clarity 2, Important 1)', () => {
  const s = by('hold'), after = (cs) => part(s.after, moved(s, cs));
  const fails = ' The Receiver row ends on Demod locked, FEC failing, as the carrier’s 2.7 dB is under the 6.6 dB needed.';
  assert.ok(after(PASS.hold).endsWith(`found the carrier.${fails}`));
  assert.equal(after(PASS.hold), 'At −2 dB the Es/(N+I) rows read −2.1 dB for the overlay and 1.8 dB for the carrier, yet the demodulator kept the weaker overlay. In this model, a demodulator acquires a signal at an Es/(N+I) of −1.5 dB, the dotted line, and keeps lock down to −3.0 dB, a gap called hysteresis. A receiver switched on at −2 dB would have taken the carrier. The Es/(N+I) overlay row now reads −3.1 dB, under −3.0 dB, so the demodulator lost lock, searched, and found the carrier. The Receiver row ends on Demod locked, FEC failing, as the carrier’s 2.7 dB is under the 6.6 dB needed.');
  // Passed at Frame sync, before the row ends there: the ending already reads the carrier's margin.
  const early = moved(s, [{ p: { ratioDb: -2 } }, { frames: 0.16 }, { p: { ratioDb: -3 } }, { frames: 1.68 }]);
  assert.deepEqual([early.rx.state, s.done(early, early.seen)], ['frameSync', true]); assert.ok(part(s.after, early).endsWith(fails));
  const again = moved(s, BRANCHES.hold[5]);
  assert.equal(s.done(again, again.seen), true);
  assert.match(part(s.after, again), /overlay row now reads −8\.1 dB, under −3\.0 dB, so the demodulator lost lock, searched, and found the carrier\. The carrier’s 7\.3 dB reaches the 6\.6 dB needed, so the carrier decodes again\.$/);
  assert.deepEqual([after(PASS.hold).length, after(holdAt(-2.5)).length, part(s.after, again).length], [564, 568, 538]);
  // The ending follows the raw model, so a tie on screen still names the Receiver row's state: 32APSK 3/4 at −15.5 dB shows 12.7 dB against 12.7 dB and fails (ponytail 13, Nice 3).
  const tie = moved(s, [...holdAt(-2.5), { p: { modcod: '32APSK 3/4', ratioDb: -15.5 } }, { frames: 4 }]), lt = tie.l;
  assert.deepEqual([t1(lt.carrierEs), t1(lt.need), lt.carrierEs < lt.need, tie.rx.state, tie.rx.source], ['12.7', '12.7', true, 'fecFail', 'carrier']);
  assert.ok(part(s.after, tie).endsWith(' The Receiver row ends on Demod locked, FEC failing, as the carrier’s 12.7 dB is just under the 12.7 dB needed.'));
  assert.equal(part(s.after, tie).length, 576);
  assert.doesNotMatch(after(PASS.hold), /FEC has no such memory/);
});
test('step 10 has a Do line for each place the learner can stop', () => {
  const s = by('hold'), d = (cs) => part(s.do, moved(s, cs)), base = part(s.do, arrive(s));
  assert.match(base, /^Part 1: .*−2 dB.*Part 2: .*−3 dB/);
  assert.match(d([{ p: { ratioDb: -2 } }, { frames: 0.16 }]), /^Part 1 is done\. Part 2: /);
  assert.match(d([{ p: { ratioDb: -3 } }, { frames: 3 }]), /before the hold and the release were both recorded.*Restart step/);
  assert.match(d(BRANCHES.hold[0].slice(0, 2).concat([{ p: { cnDb: 6 } }, { frames: 3 }, { p: { cnDb: 16 } }])), /Restart step/); // released by Link C/N
  for (const r of [-1, -1.5, 9.5]) assert.equal(d([{ p: { ratioDb: r } }, { frames: 0.16 }]), 'The receiver still tracks the overlay. Keep lowering Overlay relative to carrier, in the Simulation box, to −2 dB, and compare the two Es/(N+I) rows.', r);
  assert.equal(d([]), base); assert.equal(d([{ p: { ratioDb: 12 } }]), base);
});
test('step 11 passes with the box ticked while captured, and not after the overlay was lowered', () => {
  const s = by('auth');
  assert.equal(s.done(moved(s, PASS.auth), new Set()), true);
  const low = moved(s, BRANCHES.auth[0]);
  assert.equal(s.done(low, new Set()), false); assert.equal(low.m.authResult, 'verified');
  assert.match(part(s.do, low), /Content signature reads verified.*Raise .* back to \+10 dB, or press Restart step/);
  assert.doesNotMatch(part(s.do, moved(s, PASS.auth)), /verified/);
});
test('step 11\'s What happened takes the Restart note while the receiver re-acquires the overlay', () => {
  const s = by('auth'), note = /Restart step and do the step again to see them\.$/;
  assert.doesNotMatch(part(s.after, moved(s, PASS.auth)), note);
  // Lowered and raised back to +10 dB: the overlay control is back, but the receiver is still searching.
  const back = moved(s, [...PASS.auth, { p: { ratioDb: -15 } }, { frames: 3.2 }, { p: { ratioDb: 10 } }, { frames: 1 }]);
  assert.notEqual(back.video.mode, 'blocked'); assert.match(part(s.after, back), note);
  assert.ok(part(s.after, moved(s, PASS.auth)).length <= 493);
  // The bars the text names turn red with the picture blocked (clarity 3, Minor 10).
  const v = moved(s, PASS.auth);
  assert.deepEqual(['demux', 'display'].map((id) => blockHealth(id, 'rx', v.rx, v.p)), ['bad', 'bad']);
  assert.equal(part(s.after, v), 'The Content signature row, in the Monitoring position box, reads FAILED. In the Signal chain box the bars under Demux + auth, which does the check, and the Video decoder turned red, and the Decoded video box shows BLOCKED: NOT AUTHENTIC, so viewers never see the injected picture. The Signal being tracked row, in the Simulator truth box, reads Overlay: the receiver still decodes the overlay, and viewers still have no programme. Content authentication protects the content, not the link.');
  assert.equal(part(s.after, v).length, 489);
});
test('step 12 passes at −15 and −30 dB from FEC lock, not before, and not at −8 dB', () => {
  const s = by('restore'), at = (r, sec) => s.done(moved(s, [{ p: { ratioDb: r } }, { frames: sec }]), new Set());
  assert.equal(at(-15, 2.64), false); assert.equal(at(-15, 2.72), true); assert.equal(at(-30, 2.72), true); assert.equal(at(-8, 4), false);
  assert.match(part(s.do, moved(s, BRANCHES.restore[0])), /carrier decodes again, but .*−15 dB or lower/);
});
const CHANNEL_BACK = 'The channel is back. While the overlay is on air, even 15 dB below the carrier, the overlay still lowers the MER row, in the Monitoring position box, so the alert line, at the bottom of the Monitoring position box, can still warn. Optional: lower Overlay relative to carrier, in the Simulation box, to −20 dB to see the alert line read Normal.';
const NORMAL_DO = (n) => `The channel is back, and the alert line, at the bottom of the Monitoring position box, reads Normal: no alarm, with the overlay ${n} below the carrier.`;
test('step 12 explains the alert line after the pass, and asks for −20 dB (QA 1 fix 3, QA 2 fix 1, clarity 2 Minor 12)', () => {
  const s = by('restore'), back = moved(s, PASS.restore), low = moved(s, [...PASS.restore, { p: { ratioDb: -25 } }, { frames: 0.08 }]);
  assert.equal(s.done(back, new Set()), true); assert.equal(part(s.do, back), CHANNEL_BACK);
  assert.equal(s.done(low, new Set()), true); assert.equal(part(s.do, low), NORMAL_DO('25.0 dB'));
  assert.ok(part(s.what, arrive(s)).length + CHANNEL_BACK.length <= 700);
  // The MER row follows the Es/(N+I) carrier row: 12.4 dB at −15 dB warns against the 16.0 dB normal, 15.5 dB at −25 dB does not.
  const ov = (r) => ({ ...LEARN_BASE, overlayOn: true, authOn: true, ratioDb: r }), es = (r) => levels(ov(r)).carrierEs;
  assert.deepEqual([t1(es(-15)), t1(es(-25))], ['12.4', '15.5']);
  assert.match(alertLine(ov(-15), back.rx, es(-15), 16), /^Warning: MER is more than 3 dB below the normal MER\./);
  assert.equal(alertLine(ov(-25), low.rx, es(-25), 16), 'Normal: no alarm.');
});
// mulberry32, so the sampled MER readout is the same on every run.
const seeded = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
test('step 12 switches to the Normal line where the model\'s alert line stops warning (QA 2 fix 2, ponytail 9 Should 1)', () => {
  const s = by('restore'), at = (r) => moved(s, [...PASS.restore, { p: { ratioDb: r } }, { frames: 0.08 }]);
  const ov = (r) => ({ ...LEARN_BASE, overlayOn: true, authOn: true, ratioDb: r });
  // The Es/(N+I) carrier row, which the MER row follows, crosses the 13.0 dB alarm limit between −16 and −16.5 dB. The sampled readout scatters round that row.
  assert.deepEqual([t1(levels(ov(-16)).carrierEs), t1(levels(ov(-16.5)).carrierEs), t1(levels(ov(-17)).carrierEs), NORMAL_MER_DB - 3], ['13.0', '13.2', '13.4', 13]);
  // The page's readout, sampled for 300 frames (24 s) at each level: the alert line warns at −16 dB, and never from −17 dB down. −16.5 dB warns only about 1 frame in 3000, too rare to assert.
  const rand = seeded(1), warns = (r) => { const p = ov(r), rx = at(r).rx; let n = 0; for (let k = 0; k < 300; k++) if (alertLine(p, rx, iqSamples(p, rx, 1100, rand).merDb, 16).startsWith('Warning: MER')) n++; return n; };
  assert.ok(warns(-16) > 0); for (const r of [-17, -17.5, -20, -25, -30]) assert.equal(warns(r), 0, `${r}`);
  for (const r of [-15, -15.5, -16, -16.5]) assert.equal(part(s.do, at(r)), CHANNEL_BACK, `${r}`);
  for (const [r, n] of [[-17, '17.0 dB'], [-20, '20.0 dB'], [-25, '25.0 dB'], [-30, '30.0 dB']]) {
    const v = at(r); assert.equal(s.done(v, new Set()), true, `${r}`); assert.equal(part(s.do, v), NORMAL_DO(n), `${r}`);
    assert.equal(alertLine(ov(r), v.rx, levels(ov(r)).carrierEs, 16), 'Normal: no alarm.', `${r}`);
  }
  // Another warning keeps the Normal line away: 32APSK 3/4 at −17 dB decodes the carrier with under 1 dB of margin.
  const weak = moved(s, [...PASS.restore, { p: { modcod: '32APSK 3/4', ratioDb: -17 } }, { frames: 0.16 }]);
  assert.equal(isDecoding(weak.rx) && weak.rx.source === 'carrier', true); assert.equal(part(s.do, weak), CHANNEL_BACK);
  // Not yet back at −25 dB: still searching, so the first instruction stays.
  const early = moved(s, [{ p: { ratioDb: -25 } }, { frames: 0.8 }]);
  assert.equal(isDecoding(early.rx), false); assert.equal(part(s.do, early), part(s.do, arrive(s))); assert.match(part(s.do, early), /^Lower Overlay relative to carrier, in the Simulation box, to −15 dB or lower/);
  assert.equal(part(s.what, arrive(s)).length + NORMAL_DO('25.0 dB').length, 476);
});
test('steps 8 to 12 fail with Link C/N moved off 16 dB, and say so at both ends of the slider', () => {
  for (const id of ['lost', 'capture', 'hold', 'auth', 'restore']) {
    const v = moved(by(id), [...PASS[id], { p: { cnDb: 15.5 } }]); assert.equal(by(id).done(v, v.seen), false, id);
    for (const cn of [6, 24]) { const w = moved(by(id), [{ p: { cnDb: cn } }]); assert.equal(part(by(id).do, w), cnLine(w), id); assert.equal(part(by(id).after, w), cnLine(w), id); }
  }
});
test('step 12 reads Content signature off when the box is unticked', () => {
  const t = part(by('restore').after, moved(by('restore'), BRANCHES.restore[1]));
  assert.match(t, /Content signature reads off/); assert.doesNotMatch(t, /verified/);
  assert.match(part(by('restore').after, moved(by('restore'), PASS.restore)), /Content signature reads verified/);
});
test('steps 8 and 9 read the live receiver', () => {
  const after = (id, cs) => part(by(id).after, moved(by(id), cs));
  assert.match(after('lost', PASS.lost), /^The Es\/\(N\+I\) carrier row now reads −3\.1 dB, under the −3\.0 dB/);
  assert.match(after('lost', PASS.lost), /Tracking row reads Unknown signal/);
  assert.match(after('lost', BRANCHES.lost[1]), /Until FEC decodes, the Tracking row reads Unknown signal\. FEC can decode the overlay, which step 9 explains\.$/);
  // The ending follows the overlay's margin, the model's own test for leaving Carrier lock, so Carrier lock at +10 dB already tells of FEC lock (ponytail 12, Should 1).
  const lock = (r) => part(by('lost').after, { ...moved(by('lost'), [{ p: { ratioDb: r } }]), rx: { state: 'carrierLock', source: 'overlay', timer: 0 } });
  assert.match(lock(10), /then FEC lock at about 2\.6 s\. Until FEC decodes/); assert.match(lock(3), /then Demod locked, FEC failing at about 2\.6 s\. The Tracking row reads Unknown signal:/);
  // At +2 dB, reached through the demodulator hold, the carrier row is above −3.0 dB, so the head quotes +3 dB instead: 596, under the 600 cap.
  assert.deepEqual([lock(10).length, lock(3).length, lock(2).length], [585, 598, 596]);
  assert.match(lock(2), /^At \+3 dB the Es\/\(N\+I\) carrier row reads −3\.1 dB, under the −3\.0 dB the PLHEADER needs, so a demodulator loses the carrier’s headers and phase\. /);
  assert.match(after('lost', BRANCHES.lost[3]), /no longer tracks the overlay/);
  assert.match(part(by('lost').do, moved(by('lost'), BRANCHES.lost[2])), /^The receiver is re-acquiring\. Watch the Receiver and Tracking rows, in the Decoded video box,/);
  assert.match(after('capture', PASS.capture), /overlay row reads 9\.3 dB.*the bars from the Demodulator to the Video decoder turned pink/); // Dish + LNB keeps the plain bar
  const marginal = after('capture', BRANCHES.capture[0]);
  assert.match(marginal, /overlay row reads 7\.1 dB.*reads Marginal.*FEC decoder’s bar amber/); assert.doesNotMatch(marginal, /Video decoder turned pink|every bar/);
  assert.match(after('capture', BRANCHES.capture[1]), /no longer decodes the overlay/);
  for (const t of [after('capture', PASS.capture), marginal, after('capture', BRANCHES.capture[2])]) assert.match(t, /Unexpected service.*UNEXPECTED.*alert line.*escalate.*DVB-S2 alone does not prove who sent a valid signal.*a signal with the receiver’s symbol rate and DVB-S2 framing, so most interference just denies service\.$/);
});
test('there are 12 steps in the spec order, and the last opens the Simulator', () => {
  assert.deepEqual(STEPS.map((s) => s.id), ['channel', 'receive', 'fec', 'overlay', 'cliff', 'level', 'harden', 'lost', 'capture', 'hold', 'auth', 'restore']);
  assert.equal(STEPS.at(-1).tab, 'simulator'); assert.ok(STEPS.every((s) => !s.see)); assert.match(textOf(by('restore'), PASS.restore), /Unauthorized transmission to a satellite is illegal\./);
});
test('every step\'s What happened says how an operator recognizes or answers the effect', () => {
  const PHRASE = { receive: 'margin', fec: 'PLHEADER', overlay: 'band', cliff: 'Needed to decode', level: 'MER', harden: 'MODCOD', lost: 'Tracking', capture: 'identity', hold: 'hysteresis', auth: 'authentication', restore: 'Report' };
  assert.deepEqual(Object.keys(PHRASE), STEPS.slice(1).map((s) => s.id));
  for (const [id, w] of Object.entries(PHRASE)) assert.ok(part(by(id).after, moved(by(id), PASS[id])).includes(w), `${id}: ${w}`);
});
test('the cross-step references point at the steps they name', () => {
  const REFS = { channel: { 3: 'fec' }, receive: { 3: 'fec', 6: 'level' }, level: { 5: 'cliff' }, cliff: { 3: 'fec', 8: 'lost', 10: 'hold' }, lost: { 9: 'capture' }, capture: { 8: 'lost' }, hold: { 9: 'capture' } };
  for (const s of STEPS) {
    const all = [textOf(s, PASS[s.id]), ...liveDos(s), ...(BRANCHES[s.id] ?? []).flatMap((c) => [part(s.do, moved(s, c)), part(s.after, moved(s, c))])].join(' ');
    const found = [...new Set([...all.matchAll(/\b[Ss]tep (\d+)/g)].map((m) => m[1]))].sort();
    assert.deepEqual(found, Object.keys(REFS[s.id] ?? {}).sort(), s.id);
    for (const [n, target] of Object.entries(REFS[s.id] ?? {})) assert.equal(STEPS[n - 1].id, target, `${s.id} step ${n}`);
  }
});
test('step 11\'s Do has a true line for every state with the box ticked', () => {
  const s = by('auth'), d = (cs) => part(s.do, moved(s, cs));
  for (const cs of BRANCHES.auth.slice(1)) {
    assert.equal(s.done(moved(s, cs), new Set()), false);
    assert.match(d(cs), /^The Receiver row, in the Decoded video box, reads Demod locked, FEC failing, and the receiver no longer decodes the overlay\. Raise .* back to \+10 dB, or press Restart step\.$/);
  }
  assert.deepEqual([moved(s, BRANCHES.auth[1]).rx.source, moved(s, BRANCHES.auth[2]).rx.source, moved(s, BRANCHES.auth[1]).m.authResult], ['overlay', 'carrier', 'waiting']);
  for (const cs of [...BRANCHES.auth, PASS.auth]) assert.doesNotMatch(d(cs), /^Tick/);
  assert.match(d(PASS.auth), /^Content authentication is ticked\./);
  assert.match(d([]), /^Tick Content authentication/);
});
test('steps 8 and 12 ask for the setup\'s MODCOD back, and step 8 does not pass on another MODCOD', () => {
  const s = by('lost'), q = moved(s, [{ p: { modcod: 'QPSK 1/2', ratioDb: 2 } }, { frames: 3 }]);
  assert.ok(q.rx.source === 'overlay' && q.rx.state !== 'lost'); assert.equal(s.done(q, new Set()), false); // QPSK 1/2 takes the overlay at +2 dB
  assert.match(part(s.do, q), /^MODCOD now reads QPSK 1\/2\. Set MODCOD, .* back to 8PSK 2\/3/);
  const r = by('restore'), w = moved(r, LIVE_DO.restore[2]);
  assert.equal(r.done(w, new Set()), false); assert.match(part(r.do, w), /^MODCOD now reads 32APSK 3\/4\./);
});
test('step 11 asks for the setup\'s MODCOD back, and does not pass on another MODCOD', () => {
  const s = by('auth'), w = moved(s, [{ p: { modcod: '32APSK 3/4' } }, { frames: 1 }, { p: { authOn: true } }]);
  assert.equal(w.p.ratioDb, 10); assert.notEqual(w.video.mode, 'blocked'); // 32APSK 3/4 does not decode the overlay at +10 dB, so nothing is blocked
  assert.equal(s.done(w, new Set()), false); assert.match(part(s.do, w), /^MODCOD now reads 32APSK 3\/4\. Set MODCOD, .* back to 8PSK 2\/3/);
  const q = moved(s, [{ p: { modcod: 'QPSK 1/2', authOn: true } }]); // QPSK 1/2 still blocks the overlay, but the step's readings are for 8PSK 2/3
  assert.equal(q.video.mode, 'blocked'); assert.equal(s.done(q, new Set()), false);
});
test('step 8 quotes Carrier lock and the next state at the model\'s times', () => {
  assert.match(part(by('lost').after, moved(by('lost'), PASS.lost)), /Carrier lock comes about 2\.2 s after Lost, then Demod locked, FEC failing at about 2\.6 s/);
});
test('steps 8 to 12 quote the model', () => {
  const ov = (r, x = {}) => ({ ...LEARN_BASE, overlayOn: true, ratioDb: r, ...x }), L = (r) => levels(ov(r));
  // Each change of receiver state after moving the overlay from a settled setup, at 80 ms frames.
  const timeline = (from, to, secs, x = {}) => {
    const out = []; let M = { ...fullSetup(O(from, x)), p: ov(to, x) }, last = '';
    for (let k = 1; k <= Math.round(secs / 0.08); k++) { M = run(M, 0.08); const s = `${M.rx.state}/${M.rx.source}`; if (s !== last) out.push([(k * 0.08).toFixed(2), s, tracking(M.rx)]); last = s; }
    return out;
  };
  assert.deepEqual([DEMOD_HOLD_DB, DEMOD_ACQUIRE_DB, t1(L(0).carrierEs), t1(L(0).overlayEs), settle(ov(0)).state, settle(ov(0)).source, t1(L(3).carrierEs), t1(L(4).carrierEs), t1(L(8.5).carrierEs)], [-3, -1.5, '−0.2', '−0.2', 'fecFail', 'carrier', '−3.1', '−4.1', '−8.6']);
  assert.deepEqual(timeline(0, 3, 4), [['0.08', 'lost/carrier', 'None'], ['0.80', 'searching/null', 'None'], ['1.68', 'frameSync/overlay', 'None'], ['2.24', 'carrierLock/overlay', 'Unknown signal'], ['2.64', 'fecFail/overlay', 'Unknown signal']]);
  assert.deepEqual(timeline(0, 8.5, 2.8).slice(-2).map((x) => x[0] + x[1]), ['2.24carrierLock/overlay', '2.64fecLock/overlay']); // the overshoot decodes at the same 2.6 s
  // Step 9.
  assert.deepEqual([7, 7.5, 8, 8.5, 10].map((r) => [t1(L(r).overlayEs), timeline(3, r, 0.16).at(-1)[1]]), [['6.6', 'fecFail/overlay'], ['7.1', 'degraded/overlay'], ['7.5', 'degraded/overlay'], ['8.0', 'locked/overlay'], ['9.3', 'locked/overlay']]);
  assert.deepEqual([t1(L(0).need), diff1(L(8.5).overlayEs, L(8.5).need)], ['6.6', 1.4]);
  const m10 = monitor(ov(10), settle(ov(10))); assert.deepEqual([m10.serviceId, m10.idAlarm], ['UNEXPECTED', true]);
  // Step 10.
  assert.deepEqual([-1.5, -2, -2.5, -3].map((r) => [t1(L(r).overlayEs), t1(L(r).carrierEs)]), [['−1.6', '1.3'], ['−2.1', '1.8'], ['−2.6', '2.3'], ['−3.1', '2.7']]);
  for (const r of [-1.5, -2, -2.5]) assert.deepEqual(timeline(10, r, 3).map((x) => x[1]), ['fecFail/overlay'], r); // the demodulator holds the overlay
  // Released at −8 dB, the carrier clears the need, so the carrier decodes again: Marginal.
  assert.deepEqual([t1(L(-8).overlayEs), t1(L(-8).carrierEs), L(-8).carrierEs >= L(-8).need, timeline(10, -8, 4).at(-1)[1]], ['−8.1', '7.3', true, 'degraded/carrier']);
  // Step 12: Searching to Locked takes about 2 s whether the overlay drops at once, 0.5 dB every 0.24 s, or 0.5 dB at a time on QPSK 1/2,
  // which goes from FEC failing to Searching with no Lost (ponytail 13, Nice 4). The Interference Lab's reacquisition is the same span.
  const searchToLocked = (rs, x = { authOn: true }) => { let M = fullSetup(O(10, x)), t = 0, from = null, states = new Set(); for (const r of rs) for (let k = 0; k < 3; k++) { M = run({ ...M, p: ov(r, x) }, 0.08); t += 0.08; states.add(M.rx.state); if (M.rx.state === 'searching' && from === null) from = t; if (M.rx.state === 'locked' && from !== null) return [(t - from).toFixed(2), states.has('lost')]; } return null; };
  const slow = Array.from({ length: 51 }, (_, k) => 10 - k / 2), hold = (r, n) => Array(n).fill(r);
  assert.deepEqual([searchToLocked([...slow, ...hold(-15, 20)]), searchToLocked(hold(-15, 30)), searchToLocked([...slow, ...hold(-15, 20)], { authOn: true, modcod: 'QPSK 1/2' })], [['2.24', true], ['2.24', true], ['2.24', false]]);
  assert.equal(RELOCK_S.toFixed(1), '2.1');
  assert.deepEqual(timeline(10, -3, 3).map((x) => x[0] + x[1]), ['0.08fecFail/overlay', '0.16lost/overlay', '0.88searching/null', '1.76frameSync/carrier', '2.32carrierLock/carrier', '2.72fecFail/carrier']);
  // Step 11.
  const a = ov(10, { authOn: true }), ra = settle(a);
  assert.deepEqual([monitor(a, ra).authResult, videoState(ra, a).mode, ra.source], ['FAILED', 'blocked', 'overlay']);
  // Step 12.
  assert.deepEqual(timeline(10, -15, 3.2, { authOn: true }).map((x) => x[0] + x[1]), ['0.08fecFail/overlay', '0.16lost/overlay', '0.88searching/null', '1.76frameSync/carrier', '2.32carrierLock/carrier', '2.72fecLock/carrier', '3.12locked/carrier']);
  const back = run({ ...fullSetup(O(10, { authOn: true })), p: ov(-15, { authOn: true }) }, 2.72), mb = monitor(back.p, back.rx);
  assert.deepEqual([mb.serviceId, mb.authResult, t1(L(-15).carrierEs)], ['SATLAB-1 / CH 1', 'verified', '12.4']);
  assert.equal(settle(ov(-8)).state, 'degraded'); // the carrier decodes at −8 dB, but step 12 waits for −15 dB
});
// The page's rule (main.js `fresh`): every render records events, but the check runs only once the receiver has stepped at the current settings. A control change makes the receiver stale until the next frame. A block click does not. guard: false is the old page, which checked on every render.
function pagePasses(s, changes, guard = true) {
  const seen = new Set(), start = arrive(s); let L = fullSetup(s.setup), fresh = true, done = false;
  const render = () => { for (const e of s.events?.(learnView(L, start, seen)) ?? []) seen.add(e); if (fresh || !guard) done ||= s.done(learnView(L, start, seen), seen); };
  for (const x of changes) {
    if ('frames' in x) for (let k = Math.round(x.frames / 0.08); k > 0; k--) { L = run(L, 0.08); fresh = true; render(); }
    else { L = mergeState(L, x); if (x.p) fresh = false; render(); }
  }
  return done;
}
// A control jump checked against the receiver of the frame before (final review Important 1).
const STALE = {
  cliff: [{ p: { cnDb: 6.5 } }, { frames: 0.5 }, { p: { cnDb: 16 } }, { frames: 0.16 }],
  harden: [{ p: { modcod: 'QPSK 3/4', ratioDb: -6 } }, { frames: 1 }, { p: { ratioDb: -3 } }, { frames: 0.16 }],
  capture: [{ p: { cnDb: 16.5, ratioDb: 7 } }, { frames: 3 }, { p: { cnDb: 16 } }, { frames: 0.16 }],
};
test('a step checks only a receiver stepped at the current settings, so a control jump cannot pass steps 5, 7 and 9', () => {
  for (const [id, cs] of Object.entries(STALE)) {
    assert.equal(pagePasses(by(id), cs, false), true, `${id}: the hole is real on the old page`);
    assert.equal(pagePasses(by(id), cs), false, id);
  }
});
test('every step still passes on the page within one receiver frame of the Do', () => {
  for (const s of STEPS) assert.equal(pagePasses(s, [...PASS[s.id], { frames: 0.08 }]), true, s.id);
});
test('step 5 does not pass on one frame when the overlay jumps straight to +5 dB (QA 1 fix 2)', () => {
  assert.equal(pagePasses(by('cliff'), [{ p: { ratioDb: 5 } }, { frames: 4 }]), false);
  assert.equal(pagePasses(by('cliff'), [{ p: { ratioDb: 5 } }, { frames: 4 }], false), false);
});
// QA 3 fix 1: from FEC failing, the receiver reads Marginal for one frame on the way back up, even at 8 dB where the row then reads Locked.
test('step 2 does not pass on one move from the overshoot up past Marginal, and passes one notch at a time', () => {
  const s = by('receive'), over = [{ p: { cnDb: 4 } }, { frames: 0.16 }], up = (cn) => moved(s, [...over, { p: { cnDb: cn } }, { frames: 0.08 }]);
  assert.equal(up(8).rx.state, 'degraded'); assert.equal(s.done(up(8), new Set()), false);
  assert.equal(up(7).rx.state, 'degraded'); assert.equal(s.done(up(7), new Set()), true);
  assert.equal(pagePasses(s, [...over, { p: { cnDb: 8 } }, { frames: 0.4 }]), false);
  assert.equal(pagePasses(s, [{ p: { cnDb: 7 } }, { frames: 0.08 }], false), true); // the honest path, one change, no guard needed
  assert.equal(pagePasses(s, [16, 15.5, 15, 14.5, 14, 13.5, 13, 12.5, 12, 11.5, 11, 10.5, 10, 9.5, 9, 8.5, 8, 7.5].flatMap((cn) => [{ p: { cnDb: cn } }, { frames: 0.08 }])), true);
});
// QA 1 fix 1: the page's view carries stale (main.js `stale: !fresh`), so a paused receiver that has not answered a change asks for Resume.
const PAUSED = 'The simulation is paused, so the receiver has not answered your change yet. Press Resume, in the Simulation box, to let the receiver respond.';
test('a paused step with a changed control asks for Resume, and keeps the Do when nothing changed', () => {
  const s = by('auth'), L = mergeState(fullSetup(s.setup), { paused: true, p: { authOn: true } }), v = learnView(L, arrive(s));
  assert.equal(part(s.do, { ...v, stale: true }), PAUSED);
  assert.match(part(s.do, { ...v, stale: false }), /^Content authentication is ticked\./);
  assert.match(part(s.do, { ...learnView({ ...L, paused: false }, arrive(s)), stale: true }), /^Content authentication is ticked\./);
  assert.doesNotMatch(part(by('lost').do, { ...learnView({ ...fullSetup(by('lost').setup), paused: true }, arrive(by('lost'))), stale: false }), /Pause/);
  // Paused while re-acquiring, step 8 asks for Resume, not Pause. Running, the hint to Pause comes then (clarity 4, Minor 4).
  const lost = by('lost'), searching = moved(lost, [{ p: { ratioDb: 3 } }, { frames: 0.8 }]);
  // Each row named with its box (ponytail 15, Nice 1): 500 + 197 and 500 + 200, both within 700.
  assert.equal(part(lost.do, { ...searching, paused: true, stale: false }), 'The receiver is re-acquiring. Watch the Receiver and Tracking rows, in the Decoded video box, and the Signal being tracked row, in the Simulator truth box, then press Resume, in the Simulation box.');
  assert.equal(part(lost.do, searching), 'The receiver is re-acquiring. Watch the Receiver and Tracking rows, in the Decoded video box, and the Signal being tracked row, in the Simulator truth box. Press Pause, in the Simulation box, to hold.');
  assert.deepEqual([part(lost.do, { ...searching, paused: true, stale: false }).length, part(lost.do, searching).length], [197, 200]);
  assert.equal(part(lost.do, { ...searching, paused: true, stale: true }), PAUSED);
  for (const x of STEPS.slice(7)) { const n = part(x.what, arrive(x)).length + PAUSED.length; assert.ok(n <= 700, `${x.id}: ${n}`); }
});
test('step 8 does not pass with the overlay at +2 dB, taken through Link C/N and the demodulator hold', () => {
  const s = by('lost'), path = [{ p: { cnDb: 6 } }, { frames: 1 }, { p: { ratioDb: 2 } }, { frames: 4 }, { p: { cnDb: 16 } }, { frames: 2 }], v = moved(s, path);
  assert.deepEqual([v.rx.source, v.p.cnDb, v.p.ratioDb], ['overlay', 16, 2]); // the receiver stays on the overlay
  assert.equal(s.done(v, new Set()), false);
  assert.equal(pagePasses(s, path), false);
});
