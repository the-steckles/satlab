// The 11 experiments on their own setups, each Try against the model, and the text experts see. The 600-character and clean-text sweep lives in sweep.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULTS, iqSamples, levels, monitor, MODCODS, settle } from '../src/model.js';
import { LESSONS, lessonParams, lessonRx, rampCaption } from '../src/lessons.js';
import { alertLine, BLOCKS, blockNote, iqLabel } from '../src/readouts.js';
import { run, stripNames, t1 } from '../pins.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const start = (k) => ({ p: lessonParams(k), rx: lessonRx(k) });
const rendered = (k, x = start(k)) => LESSONS[k].text({ p: x.p, l: levels(x.p), rx: x.rx });
const P = (x) => ({ ...DEFAULTS, ...x });
const decodes = (rx, source) => ['locked', 'degraded'].includes(rx.state) && rx.source === source;
// From a receiver at p, each level in turn held for dwell seconds of 80 ms frames: [level, receiver after the dwell].
function stepped(p, rx, levelsDb, dwell = 0.16) {
  let L = { p, rx }; const out = [];
  for (const ratioDb of levelsDb) { L = run({ ...L, p: { ...L.p, ratioDb } }, dwell); out.push([ratioDb, L.rx, L.p]); }
  return out;
}
const range = (from, to) => Array.from({ length: Math.round(Math.abs(to - from) / 0.5) + 1 }, (_, i) => from + Math.sign(to - from) * i * 0.5);

// Today's sets, copied from lessons.js before the rewrite.
const SETS_TODAY = [{ overlayOn: false, ratioDb: -25, authOn: false, cnDb: 16, modcod: '8PSK 2/3' }, { overlayOn: false, ratioDb: -25 }, { overlayOn: true, ratioDb: -15 }, { overlayOn: true, ratioDb: -8 },
  { overlayOn: true, ratioDb: -6.5 }, { overlayOn: true, ratioDb: -6.5 }, { overlayOn: true, ratioDb: 0 }, { overlayOn: true, ratioDb: 10 }, { overlayOn: true, ratioDb: -2.5 },
  { overlayOn: true, ratioDb: 10 }, { overlayOn: true, ratioDb: 10, authOn: true }];

test('the experiment count, order, sets and links stay', () => {
  assert.equal(LESSONS.length, 11); assert.deepEqual(LESSONS.map((l) => l.set), SETS_TODAY);
  assert.deepEqual([LESSONS.filter((l) => 'only' in l).length, LESSONS[8].peakDb], [0, 12]);
  assert.equal(LESSONS[2].see.href, '/interference/?tab=experiments&lesson=2'); assert.equal(LESSONS[4].see.href, '/troubleshoot/?tab=tickets&lesson=6'); assert.equal(LESSONS[8].see.href, '/interference/?tab=experiments&lesson=6');
  assert.deepEqual(LESSONS.map((l, k) => (l.see ? k : -1)).filter((k) => k >= 0), [2, 4, 8]);
  assert.match(rendered(10), /A content signature protects the content, not the link: the service returns only when the other uplink stops or is turned well down\. Satellite operators can geolocate that uplink\./); assert.doesNotMatch(rendered(10), /Encryption/); assert.match(rendered(10), /Unauthorized transmission to satellites is illegal\./); assert.match(rendered(6), /experiment 9/);
  assert.doesNotMatch(rendered(0), /This lab sets C\/N directly|Pause/);
  assert.match(rendered(0), /^Click a Signal chain block for a note\. The Monitoring position box shows what an operator knows, such as Needed to decode, 6\.6 dB\. The Simulator truth box shows the rest, such as Es\/\(N\+I\) carrier, 16\.0 dB\. In the Simulation box, Overlay signal present adds the overlay\. Ramp up sweeps Overlay relative to carrier to \+12 dB, Ramp down to −25 dB\. Ramp captions replace this text until that slider moves\. Reset lab returns here\. Try/);
  // Clarity sim 4, Minor 7: a grammatical question, and "reads Locked" names the label.
  assert.match(rendered(0), /what is the lowest Link C\/N at which the Receiver row, in the Decoded video box, reads Locked\?$/);
  assert.match(rendered(1), /A denser MODCOD packs the crosses closer, and a higher code rate leaves FEC less redundancy, so Needed to decode, in the Monitoring position box, rises\. At Link C\/N 16 dB, in the Simulation box, with no overlay,/);
  assert.match(rendered(1), /has 5\.8 dB of margin over the 10\.2 dB needed\./); assert.doesNotMatch(rendered(1), /32APSK 3\/4 /);
  // Clarity sim 4, Important 1: the whole path, clouds that merge into a band, in Learn step 4's words.
  assert.match(rendered(2), /The overlay’s symbols do not line up with the carrier’s, so in the Received IQ box the dots round each cross spread out, then merge into one thick band, not a tone’s rings\. Try/); assert.doesNotMatch(rendered(2), /Ramp up|symbol clock|round cloud/);
  // Clarity sim 2, Minor 1: the carrier still decodes, Marginal included, because the overlay also reads Locked and Marginal higher up.
  assert.match(rendered(2), /the carrier still decodes, Marginal included\?$/);
  // Clarity sim 4, Minor 1: experiment 4 starts from −8 dB and lowers the overlay.
  assert.match(rendered(3), /LDPC and BCH fix nearly every error above threshold, then fail within tenths of a dB\..*lower Overlay relative to carrier step by step from −8 dB\. At what level does the carrier first decode, Marginal included\?$/);
  // Clarity sim 4, Minor 2: the replay comes after the Try's answer and names the slider.
  assert.match(rendered(7), /Captured: the Decoded video box shows the overlay’s picture, and Service identity, in the Monitoring position box, reads UNEXPECTED\. DVB-S2 alone cannot prove the sender\. Afterwards, set Overlay relative to carrier, in the Simulation box, to \+12 dB and press Ramp up to replay all states\. Try/);
  assert.match(rendered(7, { p: P({ overlayOn: false, ratioDb: 10 }), rx: settle(P({ overlayOn: false })) }), /^Overlay signal present, in the Simulation box, is unticked\. /);
  assert.doesNotMatch(rendered(9), /alarms on MER/); assert.match(rendered(9), /unseen by real monitoring\. Service identity, in the Monitoring position box, reads UNEXPECTED\. Even SATLAB-1 \/ CH 1 would be evidence, not proof\..*at the first level without ⚠\?$/);
  assert.match(rendered(9, { p: P({ ratioDb: -15 }), rx: settle(P({ ratioDb: -15 })) }), /reads SATLAB-1 \/ CH 1, which is evidence, not proof\./);
  assert.match(rendered(6), /^At the start of Learn step 8, Es\/\(N\+I\) carrier and Es\/\(N\+I\) overlay, in the Simulator truth box, read/);
  assert.match(rendered(6), /not Lost: lock holds down to −3\.0 dB\. Both rows match, above the −1\.5 dB needed to acquire, so a receiver switched on now could take either\. The earlier lock, not hysteresis, keeps the carrier \(experiment 9\)\./);
  // Clarity sim 5, Important 1: equal rows claim no difference, at 0 dB and after the Try at Link C/N 20 dB.
  for (const cnDb of [16, 20]) {
    const tie = rendered(6, { p: P({ ratioDb: 0, cnDb }), rx: { state: 'fecFail', source: 'overlay', timer: 0 } });
    assert.ok(tie.includes('keeps the overlay') && !tie.includes('would take the carrier'), tie);
  }
  // Clarity sim 4, Important 3: before a phase lock the label, not a shape, shows the lost phase.
  const lost7 = rendered(6, { p: P({ ratioDb: 3 }), rx: { state: 'lost', source: 'carrier', timer: 0 } });
  assert.ok(lost7.includes('reads Lost, and the label in the Received IQ box reads No phase lock.'), lost7); assert.doesNotMatch(lost7, /ring/);
  // Ponytail-13, Should 2: held on the overlay above the acquire level, a fresh receiver would take the carrier, so the text says the earlier lock holds the overlay.
  const heldOverlay = settle({ ...P(), ratioDb: -1 }, 12), t7 = rendered(6, { p: P({ ratioDb: -1 }), rx: heldOverlay });
  assert.deepEqual([heldOverlay.state, heldOverlay.source], ['fecFail', 'overlay']);
  assert.ok(t7.includes('yet a receiver switched on now would take the carrier. Only the earlier lock holds the overlay'), t7); assert.ok(!t7.includes('hysteresis plays no part'), t7);
  // Clarity sim 3, Important 1: a noisier receive site, not a fade.
  // Clarity sim 4, Minor 5: the Learn step 6 readings in the past tense, true whatever the screen shows now.
  assert.doesNotMatch(rendered(5), /fade/); assert.ok(rendered(5).startsWith('In Learn step 6, with the overlay at −6.5 dB, Total output vs normal, in the Monitoring position box, read +0.5 dB. Real carrier vs normal, in the Simulator truth box, read −0.4 dB.'));
  assert.ok(rendered(5).includes('A monitoring position must watch MER, not only the level.'));
  assert.ok(rendered(5).includes('set Link C/N to 6.5 dB: a noisier receive site takes the same service down.'));
  // Clarity sim 3, Minor 3: each level is a minimum.
  assert.ok(rendered(8).includes('Lock holds down to −3.0 dB. Acquiring needs −1.5 dB, the dotted line in the Es/(N+I) over time box.')); assert.doesNotMatch(rendered(8), /Holding takes/);
  assert.deepEqual(LESSONS.map((l) => l.title), ['A healthy broadcast', 'Denser constellations', 'A second signal appears', 'Near the cliff', 'Demod locked, FEC failing',
    'Service died, but the level barely moved', 'Neither signal decodes', 'Capture', 'Why the demodulator stays on the overlay', 'What monitoring sees', 'Defense: authenticate content']);
});
// Clarity sim 1, Important 3: experiment 1's set resets Link C/N and MODCOD, and every experiment applies the sets from experiment 1.
test('every experiment opens at Link C/N 16 dB on 8PSK 2/3', () => {
  LESSONS.forEach((l, k) => assert.deepEqual([lessonParams(k).cnDb, lessonParams(k).modcod], [16, '8PSK 2/3'], `experiment ${k + 1}`));
});
test('each experiment spotlights the plan\'s elements, and every one is on the page', () => {
  assert.deepEqual(LESSONS.map((l) => l.show), [['chainBox', 'controlBox', 'videoRow', 'esNeed', 'rxState'], ['iq', 'modcod', 'esNeed', 'rxState'], ['ratioDb', 'esCarrier', 'esNeed', 'iq'],
    ['ratioDb', 'esCarrier', 'modcod', 'rxState'], ['rxState', 'esCarrier', 'mer', 'iq', 'ratioDb', 'trueSource'], ['monLevel', 'monMer', 'monCarrier', 'cnDb', 'overlayOn'], ['esCarrier', 'esOverlay', 'rxState', 'iq', 'cnDb'],
    ['esOverlay', 'rxState', 'rxSource', 'monId', 'iq', 'decoded'], ['rxSource', 'trueSource', 'esCarrier', 'esOverlay', 'history'], ['monLevel', 'monCarrier', 'monMer', 'monId', 'monAlert'], ['authOn', 'monAuth', 'decoded', 'monId']]);
  for (const id of new Set(LESSONS.flatMap((l) => l.show))) assert.match(html, new RegExp(`id="${id}"`), id);
});
test('applying experiments 1 to N with no learner input reaches the state each text describes', () => {
  assert.deepEqual([lessonRx(7).state, lessonRx(7).source], ['locked', 'overlay']); assert.deepEqual([lessonRx(8).state, lessonRx(8).source], ['fecFail', 'overlay']);
  assert.equal(t1(levels(lessonParams(8)).overlayEs), '−2.6');
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 9, 10].map((k) => `${lessonRx(k).state}/${lessonRx(k).source}`),
    ['locked/carrier', 'locked/carrier', 'locked/carrier', 'degraded/carrier', 'fecFail/carrier', 'fecFail/carrier', 'fecFail/carrier', 'locked/overlay', 'locked/overlay']);
});
// Experiment 11 dropped its Learn step 11 reference with the list it pointed from (clarity sim 1, Important 5).
// Experiment 9 dropped "This is Learn step 10 again": the title is Learn step 10's title, which makes the link (clarity sim 2, Important 3).
test('variants name their Learn step', () => {
  for (const [k, n] of [[2, 4], [3, 5], [5, 6], [6, 8]]) assert.match(rendered(k), new RegExp(`Learn step ${n}\\b`), `experiment ${k + 1}`);
  assert.doesNotMatch(rendered(8), /Learn step/);
});

// Every number string each experiment states at the start, the Try's named values included.
const PINS = [
  ['16.0 dB', '6.6 dB', '−25 dB', '+12 dB'],
  ['16 dB', '16.0 dB', '5.8 dB', '10.2 dB', '12 dB'],
  ['−15.0 dB', '12.4 dB', '5.8 dB', '6.6 dB', '16 dB', '−15 dB'],
  ['−8.0 dB', '7.3 dB', '0.7 dB', '6.6 dB', '16 dB', '−8 dB'],
  ['6.0 dB', '0.6 dB', '6.6 dB', '16 dB', '−6.5 dB', '3 s'], // 3 s covers the 2.64 s from the move to +3 dB until Signal being tracked settles on Overlay
  ['−6.5 dB', '+0.5 dB', '−0.4 dB', '6.5 dB'],
  ['0 dB', '−0.2 dB', '6.6 dB', '−3.0 dB', '−1.5 dB', '20 dB'],
  ['9.3 dB', '2.7 dB', '6.6 dB', '16 dB', '+10 dB', '+12 dB'],
  ['−2.5 dB', '−2.6 dB', '2.3 dB', '−3.0 dB', '−1.5 dB', '16 dB', '3 s'], // 3 s covers the 1.6 s from the move to Frame sync on the carrier
  ['+10 dB', '+1.9 dB', '−8.5 dB', '0 dB'],
  ['16 dB', '−15 dB'],
];
test('every number an experiment states is pinned to the model', () => {
  LESSONS.forEach((l, k) => {
    let t = rendered(k);
    for (const s of [...PINS[k]].sort((a, b) => b.length - a.length)) { assert.ok(t.includes(s), `experiment ${k + 1}: ${s}`); t = t.replaceAll(s, ''); }
    assert.doesNotMatch(stripNames(t), /\d/, `experiment ${k + 1} states an unpinned number: ${t}`);
  });
  const l = (k) => levels(lessonParams(k)), m = t1;
  assert.deepEqual([m(l(0).carrierEs), m(l(0).need)], ['16.0', '6.6']);
  assert.deepEqual([m(MODCODS['16APSK 3/4']), m(MODCODS['32APSK 3/4']), m(16 - 10.2), m(16 - 12.7)], ['10.2', '12.7', '5.8', '3.3']);
  assert.deepEqual([m(l(2).carrierEs), m(12.4 - 6.6)], ['12.4', '5.8']);
  assert.deepEqual([m(l(3).carrierEs), lessonRx(3).state], ['7.3', 'degraded']);
  assert.deepEqual([m(l(4).carrierEs), lessonRx(4).state], ['6.0', 'fecFail']);
  assert.deepEqual([m(l(5).totalDb), m(l(5).carrierDb)], ['0.5', '−0.4']);
  assert.deepEqual([m(l(6).carrierEs), m(l(6).overlayEs)], ['−0.2', '−0.2']);
  assert.deepEqual([m(l(7).overlayEs), m(9.3 - 6.6)], ['9.3', '2.7']);
  assert.deepEqual([m(l(8).overlayEs), m(l(8).carrierEs)], ['−2.6', '2.3']);
  assert.deepEqual([m(l(9).totalDb), m(l(9).carrierDb), monitor(lessonParams(9), lessonRx(9)).levelAlarm], ['1.9', '−8.5', true]);
});

test('every Try answer holds in the model under exactly the conditions the Try names', () => {
  // 1: 8.0 dB is the lowest Link C/N that reads Locked, with 1.4 dB of margin, and 7.5 dB reads Marginal.
  assert.equal(settle(P({ overlayOn: false, cnDb: 8 })).state, 'locked'); assert.equal(settle(P({ overlayOn: false, cnDb: 7.5 })).state, 'degraded');
  assert.equal(t1(levels(P({ overlayOn: false, cnDb: 8 })).carrierEs - MODCODS['8PSK 2/3']), '1.4');
  // 2: at Link C/N 12 dB, 16APSK 3/4 reads Locked with 1.8 dB, and 32APSK 3/4, the only denser MODCOD, fails at −0.7 dB.
  assert.equal(settle(P({ overlayOn: false, cnDb: 12, modcod: '16APSK 3/4' })).state, 'locked'); assert.equal(t1(12 - MODCODS['16APSK 3/4']), '1.8');
  assert.equal(settle(P({ overlayOn: false, cnDb: 12, modcod: '32APSK 3/4' })).state, 'fecFail'); assert.equal(t1(12 - MODCODS['32APSK 3/4']), '−0.7');
  // 3 and 4: the highest 0.5 dB step at which the carrier decodes, at Link C/N 16 dB. The carrier never decodes above that, by any path.
  for (const [modcod, last] of [['8PSK 2/3', -7.5], ['16APSK 3/4', -12]]) {
    const ok = range(-30, 15).filter((r) => levels(P({ modcod, ratioDb: r })).carrierEs >= MODCODS[modcod]);
    assert.equal(Math.max(...ok), last, modcod); assert.ok(decodes(settle(P({ modcod, ratioDb: last })), 'carrier'), modcod);
  }
  // 4, walked as the Try says (clarity sim 4, Minor 1): on 16APSK 3/4, lowered from −8 dB, the carrier first decodes at −12 dB (10.5 dB against 10.2 dB), with a short or a long wait.
  for (const dwell of [0.16, 3]) {
    const four = stepped(P({ modcod: '16APSK 3/4', ratioDb: -8 }), lessonRx(3), range(-8, -12), dwell);
    assert.deepEqual(four.map(([, rx]) => decodes(rx, 'carrier')), range(-8, -12).map((r) => r === -12), `${dwell}`); assert.equal(four.at(-1)[1].state, 'degraded');
  }
  assert.deepEqual([t1(levels(P({ modcod: '16APSK 3/4', ratioDb: -12 })).carrierEs), t1(levels(P({ modcod: '16APSK 3/4', ratioDb: -11.5 })).carrierEs)], ['10.5', '10.1']);
  // 5, walked as the Try says (clarity sim 4, Important 2): from the start, raised 0.5 dB at a time with 3 s at each level, Signal being tracked reads Carrier through +2.5 dB,
  // Overlay after 3 s at +3 dB (carrier −3.1 dB, under the −3.0 dB hold), and Overlay at every level up to +6.5 dB. With 1 s at each level it would read +3.5 dB, so the wait is needed. On QPSK 1/2 the answer differs.
  const source = (s) => s.map(([r, rx]) => `${r} ${rx.source}`);
  const five = stepped(P({ ratioDb: -6.5 }), lessonRx(4), range(-6.5, 6.5), 3);
  assert.deepEqual(source(five), range(-6.5, 6.5).map((r) => `${r} ${r < 3 ? 'carrier' : 'overlay'}`)); assert.equal(t1(levels(P({ ratioDb: 3 })).carrierEs), '−3.1');
  assert.equal(stepped(P({ ratioDb: -6.5 }), lessonRx(4), range(-6.5, 6.5), 1).find(([, rx]) => rx.source === 'overlay')[0], 3.5);
  assert.notEqual(stepped(P({ modcod: 'QPSK 1/2', ratioDb: -6.5 }), settle(P({ modcod: 'QPSK 1/2', ratioDb: -6.5 })), range(-6.5, 6.5), 3).find(([, rx]) => rx.source === 'overlay')[0], 3);
  // 6: a noisier receive site at 6.5 dB takes the service down with the level unmoved.
  assert.equal(levels(P({ overlayOn: false, cnDb: 6.5 })).totalDb.toFixed(1), '0.0'); assert.equal(settle(P({ overlayOn: false, cnDb: 6.5 })).state, 'fecFail');
  // 7: −0.1 dB at Link C/N 20 dB, on any MODCOD, from −0.2 dB at 16 dB.
  for (const modcod of Object.keys(MODCODS)) assert.equal(t1(levels(P({ modcod, ratioDb: 0, cnDb: 20 })).carrierEs), '−0.1');
  // 8: from the capture, Service identity reads UNEXPECTED through +7.5 dB and waiting for FEC at +7 dB, on the first frame. The overlay reads 6.6 dB against 6.6 dB.
  const eight = stepped(lessonParams(7), lessonRx(7), range(10, 7), 0.08);
  for (const [r, rx, p] of eight.slice(0, -1)) assert.equal(monitor(p, rx).serviceId, 'UNEXPECTED', `${r}`);
  assert.equal(monitor(eight.at(-1)[2], eight.at(-1)[1]).serviceId, 'waiting for FEC'); assert.equal(t1(levels(P({ ratioDb: 7 })).overlayEs), '6.6');
  // 9: from the hold, FEC failing on the overlay at −2.5 dB, Lost on the first frame at −3 dB (overlay −3.1 dB), and Frame sync on the carrier at 1.68 s.
  const nine = stepped(lessonParams(8), lessonRx(8), [-3], 0.08)[0][1]; assert.deepEqual([nine.state, nine.source], ['lost', 'overlay']); assert.equal(t1(levels(P({ ratioDb: -3 })).overlayEs), '−3.1');
  let L = { p: P({ ratioDb: -3 }), rx: lessonRx(8), t: 0 }, sync = null;
  while (L.t < 3 && !sync) { L = run(L, 0.08); if (L.rx.state === 'frameSync') sync = [L.rx.source, L.t.toFixed(2)]; }
  assert.deepEqual(sync, ['carrier', '1.68']);
  // 3, walked as the Try says (clarity sim 1, Important 2): raised from −15 dB with 6 s at each step, the carrier decodes through −7.5 dB (Marginal from −8 dB) and fails at −7 dB, never leaving the carrier.
  const three = stepped(lessonParams(2), lessonRx(2), range(-15, -7), 6);
  assert.deepEqual(three.map(([r, rx]) => `${r} ${rx.state}/${rx.source}`).slice(-4), ['-8.5 locked/carrier', '-8 degraded/carrier', '-7.5 degraded/carrier', '-7 fecFail/carrier']);
  for (const [r, rx] of three) assert.equal(rx.source, 'carrier', `${r}`);
  // 9, walked as the Try says (clarity sim 1, Minor 5): at −2.5 dB the overlay is held. Lowered to −3 dB, Signal being tracked reads Carrier from frame sync on, stays Carrier, and the receiver settles on Demod locked, FEC failing.
  let N = { p: lessonParams(8), rx: lessonRx(8) }; N = run(N, 6); assert.deepEqual([N.rx.state, N.rx.source], ['fecFail', 'overlay']);
  N = { ...N, p: { ...N.p, ratioDb: -3 } }; let carrierFrom = null;
  for (let f = 0; f < 75; f++) { N = run(N, 0.08); if (N.rx.source === 'carrier') carrierFrom ??= N.rx.state; else assert.equal(carrierFrom, null, `frame ${f} leaves Carrier`); }
  assert.deepEqual([carrierFrom, N.rx.state, N.rx.source], ['frameSync', 'fecFail', 'carrier']);
  // 9, with 3 s at each level as the Try says (clarity sim 3, Minor 4): still the overlay at −2.5 dB, the carrier at −3 dB.
  assert.deepEqual(stepped(lessonParams(8), lessonRx(8), [-2.5, -3], 3).map(([, rx]) => rx.source), ['overlay', 'carrier']);
  // 10: the first 0.5 dB step down from 0 dB (clarity sim 3, Minor 5) without the alarm sign is −3 dB, reading +0.9 dB, at any Link C/N and MODCOD.
  for (const cnDb of [6, 16, 24]) for (const modcod of Object.keys(MODCODS)) {
    const r = range(0, -30).find((x) => !monitor(P({ cnDb, modcod, ratioDb: x }), lessonRx(9)).levelAlarm);
    assert.deepEqual([r, `+${levels(P({ cnDb, modcod, ratioDb: r })).totalDb.toFixed(1)}`], [-3, '+0.9']);
  }
  // 11: from the capture with authentication, −15 dB reaches FEC lock on the carrier at 2.72 s, SATLAB-1 / CH 1 and verified. On 32APSK 3/4, or at Link C/N 6 dB, Content signature never reads verified.
  for (const [x, verified] of [[{}, '2.72'], [{ modcod: '32APSK 3/4' }, null], [{ cnDb: 6 }, null]]) {
    const p = P({ ratioDb: 10, authOn: true, ...x }); let M = { p: { ...p, ratioDb: -15 }, rx: settle(p), t: 0 }, at = null;
    while (M.t < 6 && !at) { M = run(M, 0.08); const m = monitor(M.p, M.rx); if (m.authResult === 'verified') at = [m.serviceId, M.t.toFixed(2)]; }
    assert.deepEqual(at, verified && ['SATLAB-1 / CH 1', verified], JSON.stringify(x));
  }
});
test('each experiment ends in at most one Try question, and every Try names the controls the answer depends on', () => {
  const NAMED = [/Overlay signal present unticked.*MODCOD 8PSK 2\/3/, /Overlay signal present unticked.*Link C\/N at 12 dB/, /Overlay signal present ticked.*Link C\/N 16 dB on 8PSK 2\/3.*from −15 dB/,
    /Overlay signal present ticked.*Link C\/N 16 dB on 16APSK 3\/4.*from −8 dB/, /Overlay signal present ticked.*Link C\/N 16 dB on 8PSK 2\/3.*from −6\.5 dB, waiting 3 s at each level\..*Signal being tracked.*change to Overlay\?/, /Overlay signal present unticked.*MODCOD 8PSK 2\/3.*Link C\/N to 6\.5 dB/,
    /Overlay signal present ticked.*Overlay relative to carrier at 0 dB.*Link C\/N to 20 dB/, /Overlay signal present ticked.*Link C\/N 16 dB on 8PSK 2\/3.*from \+10 dB/,
    /Overlay signal present ticked.*Link C\/N 16 dB on 8PSK 2\/3.*from −2\.5 dB, waiting 3 s at each level\..*Signal being tracked.*change to Carrier\?/, /Overlay signal present ticked.*set Overlay relative to carrier to 0 dB, then lower that slider\./,/Overlay signal present and Content authentication ticked.*Link C\/N 16 dB on 8PSK 2\/3.*−15 dB/];
  LESSONS.forEach((l, k) => {
    const t = rendered(k), q = t.slice(t.indexOf('Try this yourself: '));
    assert.match(t, /Try this yourself: [^?]*\?$/, `experiment ${k + 1}`); assert.equal(t.split('?').length, 2, `experiment ${k + 1}`); assert.match(q, NAMED[k], `experiment ${k + 1}`);
  });
});
// A receiver held by history: the tracked signal sits between the hold and acquire levels, under what a receiver switched on now needs.
const ex = (k, moves) => { let L = { p: lessonParams(k), rx: lessonRx(k) }; for (const [ratioDb, s] of moves) L = run({ ...L, p: { ...L.p, ratioDb } }, s); return { p: L.p, rx: L.rx }; };
test('experiments 7 and 9 call a held signal hysteresis, and only a held signal', () => {
  // 7: at the start the carrier is above the acquire level. Raised to +2 dB, the carrier is held at −2.1 dB.
  assert.match(rendered(6), /The earlier lock, not hysteresis, keeps the carrier/);
  const seven = ex(6, [[2, 1]]); assert.deepEqual([seven.rx.state, seven.rx.source, t1(levels(seven.p).carrierEs)], ['fecFail', 'carrier', '−2.1']);
  assert.doesNotMatch(rendered(6, seven), /hysteresis plays no part|would lock to the headers too/); assert.match(rendered(6, seven), /hysteresis/);
  // 9: held on the overlay at the start. After the Try, at −3.5 dB the carrier is tracked outside the window, and raised to +2 dB the carrier is held at −2.1 dB.
  assert.match(rendered(8), /^In the Simulator truth box, .*, and Signal being tracked reads Overlay\..*Only the earlier lock holds the overlay, which is hysteresis\./);
  const out = ex(8, [[-3, 3], [-3.5, 1]]); assert.equal(out.rx.source, 'carrier'); assert.match(rendered(8, out), /outside that window/);
  // After the Try, settled at −3 dB, the text ends as Learn step 10 does (clarity sim 2, Important 3).
  const after = ex(8, [[-3, 6]]); assert.deepEqual([after.rx.state, after.rx.source], ['fecFail', 'carrier']);
  assert.match(rendered(8, after), /Es\/\(N\+I\) carrier, in the Simulator truth box, reads 2\.7 dB, outside that window, and under the 6\.6 dB needed, so the service stays down\./);
  assert.doesNotMatch(rendered(8, ex(8, [[-3, 3], [-15, 6]])), /stays down/);
  const held = ex(8, [[-3, 3], [2, 1]]); assert.deepEqual([held.rx.state, held.rx.source, t1(levels(held.p).carrierEs)], ['fecFail', 'carrier', '−2.1']);
  assert.doesNotMatch(rendered(8, held), /outside that window/); assert.match(rendered(8, held), /Es\/\(N\+I\) carrier[^.]*−2\.1 dB/); assert.match(rendered(8, held), /would take the overlay/);
});
// A seeded random source, so the sampled MER is the same on every run.
const seeded = (s) => () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
test('experiment 5 compares MER with Es/(N+I) carrier only while the receiver follows the carrier (clarity sim 1, Important 4)', () => {
  const t = rendered(4), { p, rx } = start(4);
  assert.match(t, /: the PLHEADER lock holds\. The MER row, in the same box, reads above Es\/\(N\+I\) carrier, as MER measures from the nearest cross, even a wrong one\./);
  // Ponytail-15, Nice 3: on the overlay only, the text says how to repeat the Try.
  const back = 'press Back, then Next, in the Guided experiment box';
  assert.ok(rendered(4, { p: P({ ratioDb: -6.5 }), rx: { state: 'fecFail', source: 'overlay', timer: 0 } }).includes(back)); assert.ok(!t.includes(back), t);
  assert.doesNotMatch(t, /robust|RF is present/);
  for (let k = 1; k <= 8; k++) assert.ok(Number(t1(iqSamples(p, rx, 1100, seeded(k)).merDb)) > Number(t1(levels(p).carrierEs)), `sample ${k}`);
  const over = { p: P({ ratioDb: 3 }), rx: settle(P({ ratioDb: 3 })) }; assert.deepEqual([over.rx.state, over.rx.source], ['fecFail', 'overlay']);
  assert.doesNotMatch(rendered(4, over), /MER/);
  // Clarity sim 2, Important 1: on the overlay the text quotes the overlay, not the carrier.
  const o = rendered(4, over); assert.ok(o.includes('The receiver now follows the overlay.') && o.includes('2.8 dB'), o); assert.ok(!o.includes('Es/(N+I) carrier'), o);
});
// Clarity sim 2, Minor 2: a reading that rounds to the need but sits under the need is "just under", never "level with".
test('experiment 8 at +7 dB says the overlay is just under the need', () => {
  const p = P({ ratioDb: 7 }), l = levels(p); assert.ok(l.overlayEs < l.need);
  assert.match(rendered(7, { p, rx: settle(p) }), /reads 6\.6 dB, just under the 6\.6 dB needed\./);
});
test('experiment 8 says FEC has not decided while the receiver is in Carrier lock on the overlay', () => {
  // Carrier lock on the overlay lasts from 2.24 s to 2.64 s after the move to +10 dB.
  const lock = ex(7, [[-3, 3], [10, 2.4]]);
  assert.deepEqual([lock.rx.state, lock.rx.source], ['carrierLock', 'overlay']);
  assert.doesNotMatch(rendered(7, lock), /cannot decode/); assert.match(rendered(7, lock), /not decided/);
});
test('every experiment introduces nothing and uses only concepts the text relies on', () => {
  LESSONS.forEach((l) => { assert.deepEqual(l.introduces, []); assert.ok(l.uses.length > 0); });
  assert.deepEqual(LESSONS.map((l) => l.uses), [['carrier', 'modcod', 'es-n0', 'cn', 'fec', 'lock-state', 'iq'], ['constellation', 'modcod', 'iq', 'es-n0', 'link-margin', 'lock-state'],
    ['overlay', 'es-n-i', 'interference', 'modulated-interference', 'iq', 'cw', 'link-margin'], ['overlay', 'es-n-i', 'link-margin', 'lock-state', 'modcod', 'ldpc'], ['lock-state', 'plheader', 'mer', 'es-n-i', 'fec'],
    ['service-monitoring', 'compression', 'saturation', 'twta', 'mer', 'cn'], ['es-n-i', 'lock-state', 'iq', 'cw', 'hysteresis', 'acquisition'], ['capture', 'acquisition', 'service-identity', 'overlay', 'iq'],
    ['hysteresis', 'acquisition', 'reacquisition', 'es-n-i', 'lock-state'], ['service-monitoring', 'service-identity', 'cid', 'compression', 'twta', 'mer'], ['content-authentication', 'capture', 'service-identity', 'geolocation']]);
});

// The approved "Text experts see" table, new side.
const NOTES = {
  source: 'The Video source is the programme picture, here a test pattern drawn locally in the page.',
  encoder: 'The Video encoder compresses the video, for example with H.264 or HEVC. Compression is why a small error can damage a large area of the picture.',
  mux: 'The Transport stream combines video, audio and service information into a stream of packets, including the IDs a receiver uses to find a service.',
  fec: 'BCH + LDPC adds structured redundancy, so the receiver can correct errors. The code rate, such as 2/3, is the fraction of bits that are real data.',
  mapper: 'The Symbol mapper groups bits into symbols and places each symbol on the constellation. More points carry more data but need a cleaner signal.',
  framing: 'PL framing adds a physical-layer header, the PLHEADER, which helps a receiver find each frame and learn the frame’s MODCOD.',
  shaping: 'Pulse shaping is a root-raised-cosine filter, which limits the occupied bandwidth without making symbols interfere with one another.',
  hpa: 'Upconvert + HPA moves the signal to the uplink frequency and amplifies the signal for the antenna.',
  sat: 'The Satellite is a bent-pipe transponder, which amplifies everything in the transponder’s band and shifts the band to the downlink. A transponder cannot tell one uplink from another.',
  lnb: 'Dish + LNB collects the downlink, amplifies the downlink signal and converts the signal to L-band.',
  demod: 'The Demodulator finds frames, recovers the carrier’s frequency and phase, and turns the waveform back into symbols, which the Received IQ plot shows.',
  decoder: 'The FEC decoder corrects symbol errors. FEC works almost perfectly above threshold and fails abruptly below threshold.',
  demux: 'Demux + auth selects the service from the transport stream. With Content authentication ticked, Demux + auth also checks that the content is authentic.',
  display: 'The Video decoder rebuilds the picture. Lost data shows up as blocks, freezes or a blank screen.',
};
const KEY = ['Working', 'Marginal or acquiring', 'Failed, with red arrows after the failed block', 'Following the overlay', 'Pink line into the Satellite block: the overlay’s uplink'];
const RAMP = {
  overlayAuth: 'The receiver decodes the stronger signal, the overlay, but the overlay’s content failed authentication, so nothing is displayed. Viewers still have no programme.',
  overlay: 'Captured. The receiver now follows the overlay, so the Received IQ plot is drawn around the overlay’s crosses, with the carrier as the spread. The overlay’s picture is on screen.',
  locked: 'The receiver follows the carrier. A second signal spreads the IQ dots, but FEC still corrects every error, so the picture stays clean.',
  degraded: 'The margin is under 1 dB. The picture is still clean, but almost no margin is left.',
  fecFail: 'The demodulator tracks the frame headers, but the errors are more than FEC can correct. Any picture still showing breaks up, freezes, then goes blank. Technicians call this state demod locked, FEC failing.',
  lost: 'The interference is now too strong for the demodulator to hold the frame headers and the phase. The label in the Received IQ box reads No phase lock. The dots already covered the plot, so only the label shows the lost phase.',
  searching: 'The receiver searches for frame headers to lock to, and no picture is decoded.',
  frameSync: 'The receiver found frame headers. Until FEC decodes the stream, nothing tells whose signal is being followed.',
  carrierLock: 'Carrier frequency and phase are recovered, so the label in the Received IQ box changes from No phase lock to Unknown signal.',
  fecLock: 'FEC corrects the stream, so the stream’s service information can finally be read.',
};
test('the text experts see is the approved table', () => {
  assert.deepEqual(Object.fromEntries(BLOCKS.map(([id]) => [id, blockNote(id)])), NOTES);
  const spans = [...html.match(/<div class="chainKey">(.*?)<\/div>/)[1].matchAll(/<span data-row="key:\w+">(?:<i [^>]*><\/i>)?([^<]*)<\/span>/g)].map((x) => x[1]);
  assert.deepEqual(spans, KEY);
  assert.deepEqual(['locked', 'fecLock', 'fecFail', 'carrierLock', 'frameSync', 'searching', 'lost'].map((state) => iqLabel({ state, source: state === 'searching' ? null : 'carrier' })),
    ['Expected service', 'Expected service', 'Unknown signal', 'Unknown signal', 'No phase lock', 'No phase lock', 'No phase lock']);
  assert.equal(iqLabel({ state: 'locked', source: 'overlay' }), 'Unexpected service');
  const rx = (state, source = 'carrier') => ({ state, source, timer: 0 });
  assert.deepEqual([rampCaption(rx('locked', 'overlay'), true), rampCaption(rx('degraded', 'overlay'), false), rampCaption(rx('locked'), false), rampCaption(rx('degraded'), true)],
    [RAMP.overlayAuth, RAMP.overlay, RAMP.locked, RAMP.degraded]);
  for (const s of ['fecFail', 'lost', 'searching', 'frameSync', 'carrierLock', 'fecLock']) assert.equal(rampCaption(rx(s), false), RAMP[s], s);
  // The alert lines, one state each, in alertLine's order.
  assert.equal(alertLine(P({ ratioDb: 10 }), settle(P({ ratioDb: 10 })), null, 16), 'Alarm: the decoded service identity does not match the expected channel. Escalate to the satellite operator.');
  assert.equal(alertLine(P({ ratioDb: 0 }), settle(P({ ratioDb: 0 })), null, 16), 'Alarm: the service is down, with no decoded stream.');
  assert.equal(alertLine(P({ ratioDb: -7 }), settle(P({ ratioDb: -7 })), null, 16), 'Alarm: the service is down, with no decoded stream. The total level moved only +0.4 dB, so a level alarm alone would miss this.');
  assert.equal(alertLine(P({}), settle(P({})), 10, 16), 'Warning: MER is more than 3 dB below the normal MER. The total level moved only +0.0 dB, so a level alarm alone would miss this.');
  assert.equal(alertLine(P({ ratioDb: -2, modcod: 'QPSK 1/2' }), { state: 'locked', source: 'carrier' }, null, 16), 'Warning: the total level in the channel is above the normal level.');
  assert.equal(alertLine(P({ cnDb: 7 }), { state: 'degraded', source: 'carrier' }, null, 16), 'Warning: the margin is under 1 dB.');
  assert.equal(alertLine(P({}), settle(P({})), null, 16), 'Normal: no alarm.');
  assert.match(html, /<h2>Guided experiment<\/h2>/);
});
