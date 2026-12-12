// The one shared sweep over the states the page can reach: the Learn steps, the experiments and the text experts see.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { part } from '../../lib/learn.js';
import { learnerTextFaults } from '../../lib/learner-text.js';
import { fullSetup, learnView, shownRows, STEPS } from '../src/steps.js';
import { CHOICES, IDS, SLIDERS } from '../src/controls.js';
import { createReceiver, DEFAULTS, levels, settle } from '../src/model.js';
import { LESSONS, lessonParams, lessonRx, rampCaption } from '../src/lessons.js';
import { alertLine, BLOCKS, blockNote, iqLabel, tracking } from '../src/readouts.js';
import { diff1, run, stripNames, t1 } from '../pins.js';

// Values the steps and experiments name, beyond each slider's ends and default.
const NAMED = { ratioDb: [-25, -15, -11, -10.5, -10, -9.5, -9, -8.5, -8, -7.5, -7, -6.5, -3, -2.5, -2, -1.5, 0, 2, 2.5, 3, 7, 7.5, 8.5, 10, 12], cnDb: [6, 6.5, 7, 7.5, 8, 10, 12, 16, 20, 24] };

function values(id) {
  if (id in CHOICES) return CHOICES[id];
  const [min, max] = SLIDERS[id];
  return [...new Set([min, max, DEFAULTS[id], ...(NAMED[id] ?? [])])];
}

// The helpers below are copied from interference/test/sweep.test.js, on plain params.
// base, each id at each of its values, and, when pairs, every pair of two different ids at their values.
function grid(base, ids, pairs = true) {
  const out = [base];
  ids.forEach((a, i) => {
    for (const va of values(a)) {
      out.push({ ...base, [a]: va });
      if (pairs) for (const b of ids.slice(i + 1)) for (const vb of values(b)) out.push({ ...base, [a]: va, [b]: vb });
    }
  });
  return out;
}

// mulberry32
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// n states, each with every id at a random value on that control's slider grid or choice list.
function randomStates(base, ids, n, seed) {
  const rand = rng(seed), pick = (list) => list[Math.floor(rand() * list.length)];
  return Array.from({ length: n }, () => ids.reduce((p, id) => {
    if (id in CHOICES) return { ...p, [id]: pick(CHOICES[id]) };
    const [min, max, step] = SLIDERS[id], k = Math.floor(rand() * (Math.round((max - min) / step) + 1));
    return { ...p, [id]: Math.round((min + k * step) * 1e6) / 1e6 };
  }, base));
}

// The distinct receivers met running from start at p for 3.2 s, plus the settled one, so every receiver state either signal reaches is sampled.
function receivers(start, p) {
  const seen = new Map(), add = (rx) => seen.set(`${rx.state}/${rx.source}`, { state: rx.state, source: rx.source, timer: 0 });
  let L = { p, rx: start, t: 0 };
  add(start);
  for (let k = 0; k < 40; k++) { L = run(L, 0.08); add(L.rx); }
  add(settle(p));
  return [...seen.values()];
}

function clean(t, at) {
  assert.equal(typeof t, 'string', at);
  assert.deepEqual(learnerTextFaults(t), [], `${at}: ${t}`);
  assert.ok(t.length <= 600, `${at}: ${t.length} characters`);
  assert.doesNotMatch(t, /NaN|undefined|Infinity|–/, at);
}
// Learn steps, experiments and page notes also repeat the noun instead of "it" or "its", and locate by box, never "on the left" or "on the right".
function cleanLearn(t, at) {
  clean(t, at);
  assert.doesNotMatch(t, /\b(it|its)\b|on the (left|right)/i, `${at}: ${t}`);
}

test('the sweep helpers cover what they promise', () => {
  assert.deepEqual(values('cnDb'), [6, 24, 16, 6.5, 7, 7.5, 8, 10, 12, 20]);
  assert.deepEqual(values('ratioDb').slice(0, 3), [-30, 15, -25]);
  assert.deepEqual(values('authOn'), [false, true]);
  assert.deepEqual(IDS, ['ratioDb', 'cnDb', 'modcod', 'authOn', 'overlayOn']);
  const ids = ['cnDb', 'authOn'], one = grid(DEFAULTS, ids, false), two = grid(DEFAULTS, ids);
  assert.equal(one.length, 1 + values('cnDb').length + values('authOn').length);
  assert.equal(two.length, one.length + values('cnDb').length * values('authOn').length);
  assert.ok(two.some((p) => p.cnDb === 6.5 && p.authOn === true));
  assert.equal(DEFAULTS.cnDb, 16); // grid copies, never writes through
  const [a, b] = randomStates(DEFAULTS, IDS, 2, 1);
  assert.deepEqual(randomStates(DEFAULTS, IDS, 2, 1), [a, b]);
  const onGrid = (id, v) => { const [min, max, step] = SLIDERS[id], k = (v - min) / step; return v >= min && v <= max && Math.abs(k - Math.round(k)) < 1e-9; };
  for (const p of [a, b]) { assert.ok(onGrid('ratioDb', p.ratioDb) && onGrid('cnDb', p.cnDb)); assert.ok(CHOICES.modcod.includes(p.modcod)); }
  // A ramp from the carrier to +3 dB passes Lost, Searching and Frame sync on the overlay.
  const met = receivers(createReceiver(), { ...DEFAULTS, ratioDb: 3 }).map((rx) => `${rx.state}/${rx.source}`);
  for (const s of ['locked/carrier', 'lost/carrier', 'searching/null', 'frameSync/overlay', 'fecFail/overlay']) assert.ok(met.includes(s), s);
  const L = { p: { ...DEFAULTS, ratioDb: 3 }, rx: createReceiver(), t: 1 }, later = run(L, 2.72);
  assert.deepEqual([L.rx, L.t], [createReceiver(), 1]); // run copies, never writes through
  assert.deepEqual([later.rx.state, later.rx.source, t1(later.t)], ['fecFail', 'overlay', '3.7']);
  assert.deepEqual([t1(-2.64), diff1(7.26, 6.62), diff1(-0.06, 0.02)], ['−2.6', 0.7, -0.1]);
  assert.equal(stripNames('At step 3, Learn step 12 and experiment 4, 8PSK 2/3 and 16APSK need Es/(N+I) above C/N on SATLAB-1 / CH 1 in lab 1.').replace(/\D/g, ''), '');
  clean('A clean sentence with 10.0 dB of margin.', 'sample');
  assert.throws(() => clean('A semicolon; here.', 'sample'));
  assert.throws(() => clean('Margin –', 'sample'));
  assert.throws(() => clean('x'.repeat(601), 'sample'));
  clean('x'.repeat(600), 'sample');
  cleanLearn('The MER row, in the Decoded video box, reads 15.5 dB.', 'sample');
  for (const t of ['It reads 6.5 dB.', 'The carrier and its margin.', 'The box on the left.', 'The box On the Right.']) assert.throws(() => cleanLearn(t, 'sample'), t);
  clean('It reads 6.5 dB.', 'sample');
});

// Each step's record states, beyond nothing seen: step 10 at every hold level the text can quote, before and after the release.
const SEENS = { hold: [[], ...[-2.5, -2].flatMap((r) => [['hold', `hold:${r}`], ['hold', `hold:${r}`, 'letGo']])] };
// Once the overlay slider shows, the learner can drop either signal under the hold level, so the receiver can search from any setting.
// From Searching the receiver meets acquisition states, such as FEC lock on the overlay at step 9, that a run from the setup's receiver never reaches.
const SEARCHING = { state: 'searching', source: null, timer: 0 };
test('every Learn part reads clean in every state its shown controls reach', (t) => {
  STEPS.forEach((s, i) => {
    const shown = shownRows(STEPS, i), ids = IDS.filter((id) => shown.has(id)), L0 = fullSetup(s.setup), start = learnView(L0);
    const seens = SEENS[s.id] ?? [[]]; let longest = ['', null];
    const starts = shown.has('ratioDb') ? [L0.rx, SEARCHING] : [L0.rx];
    for (const p of [...grid(L0.p, ids), ...randomStates(L0.p, ids, 60, i + 1)]) for (const rx of starts.flatMap((r0) => receivers(r0, p))) for (const paused of shown.has('pause') ? [false, true] : [false]) for (const stale of paused ? [false, true] : [false]) for (const seen of seens) {
      const v = { ...learnView({ ...L0, p, rx, paused }, start, new Set(seen)), stale }; // stale as main.js passes it, for the paused Resume line
      for (const key of ['what', 'do', 'after']) cleanLearn(part(s[key], v), `${s.id}.${key} ${JSON.stringify({ p, rx, seen })}`);
      assert.ok(part(s.what, v).length + part(s.do, v).length <= 700, s.id);
      if (part(s.after, v).length > longest[0].length) longest = [part(s.after, v), { p, rx, seen }];
    }
    t.diagnostic(`${s.id} longest What you’ll see ${longest[0].length}: ${JSON.stringify(longest[1])}`); // the controller measures this state
  });
});

// Each row's first mention sits in a sentence that names the row's box, or "the same box" just named.
const ROW_BOX = { 'Es/(N+I) carrier': 'Simulator truth', 'Es/(N+I) overlay': 'Simulator truth', 'Signal being tracked': 'Simulator truth', 'Real carrier vs normal': 'Simulator truth',
  'Needed to decode': 'Monitoring position', 'Total output vs normal': 'Monitoring position', 'Service identity': 'Monitoring position', 'Content signature': 'Monitoring position',
  'Receiver row': 'Decoded video', 'MER row': 'Decoded video', 'Tracking row': 'Decoded video' };
// The controls all sit in the Simulation box, so the first sentence naming a control, or a sentence before, names that box.
const CONTROL = /Overlay signal present|Link C\/N|Ramp up|Overlay relative to carrier|Content authentication|MODCOD (QPSK|8PSK|16APSK|32APSK)/;
function boxNamed(t, at) {
  const sentences = t.split(/(?<=[.?!:])\s+/), first = sentences.findIndex((x) => CONTROL.test(x));
  if (first >= 0) assert.ok(sentences.slice(0, first + 1).some((x) => x.includes('Simulation box') || x.includes('that box')), `${at}: a control without the Simulation box in "${sentences[first]}"`);
  for (const [row, box] of Object.entries(ROW_BOX)) {
    const s = sentences.find((x) => x.includes(row));
    if (s) assert.ok(s.includes(`${box} box`) || s.includes('the same box'), `${at}: ${row} without the ${box} box in "${s}"`);
  }
}
test('boxNamed catches a row named without the box', () => {
  boxNamed('The Receiver row, in the Decoded video box, reads Locked. The Receiver row reads Locked.', 'sample');
  assert.throws(() => boxNamed('Es/(N+I) carrier reads 6.0 dB.', 'sample'));
  boxNamed('The Simulation box holds the controls. Set Link C/N to 6 dB.', 'sample');
  assert.throws(() => boxNamed('Set Link C/N to 6 dB. The Simulation box holds the controls.', 'sample'));
  assert.throws(() => boxNamed('Ramp up shows each state. The Simulation box holds the controls.', 'sample'));
});
// Every experiment, each control at each value and at random, over every receiver state met from the experiment's start,
// and from a receiver settled after a +12 dB peak, which holds the overlay at levels the start never reaches (ponytail-13, Should 2).
test('every experiment reads clean with each control at each value, in every receiver state reached', (t) => {
  LESSONS.forEach((l, k) => {
    const base = lessonParams(k), from = lessonRx(k); let longest = ['', null];
    for (const p of [...grid(base, IDS, false), ...randomStates(base, IDS, 40, 100 + k)]) for (const rx of [...receivers(from, p), ...receivers(settle(p, 12), p)]) {
      const parts = ['what', 'do', 'after'].map((x) => l[x]?.({ p, l: levels(p), rx }) ?? ''), text = parts.filter(Boolean).join(' ');
      for (const x of parts) cleanLearn(x, `experiment ${k + 1} ${JSON.stringify({ p, rx })}`);
      assert.ok(parts[0].length + parts[1].length <= 700, `experiment ${k + 1}`); boxNamed(text, `experiment ${k + 1} ${JSON.stringify({ p, rx })}`);
      assert.doesNotMatch(text, /injected/, `experiment ${k + 1}: Learn says the overlay’s picture`); // clarity sim 2, Minor 7
      if (text.length > longest[0].length) longest = [text, { p, rx }];
    }
    t.diagnostic(`experiment ${k + 1} longest ${longest[0].length}: ${JSON.stringify(longest[1])}`); // the controller measures this state
  });
});

// The block notes, ramp captions, alert lines, chain key and IQ labels follow the Learn rules too. The Tracking row is a one-word readout.
test('the ramp captions, block notes, alert lines, chain key and IQ labels read clean in every state the page reaches', () => {
  for (const [id] of BLOCKS) cleanLearn(blockNote(id), id);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const key = [...html.match(/<div class="chainKey">(.*?)<\/div>/)[1].matchAll(/>([^<>]+)<\/span>/g)].map((x) => x[1]);
  assert.equal(key.length, 5); for (const k of key) cleanLearn(k, k);
  for (const p of [...grid(DEFAULTS, IDS), ...randomStates(DEFAULTS, IDS, 200, 1)]) {
    for (const rx of receivers(settle({ ...p, ratioDb: -25 }), p)) {
      for (const source of ['carrier', 'overlay', null]) for (const authOn of [false, true]) {
        const c = rampCaption({ ...rx, source }, authOn), at = JSON.stringify({ rx, source, authOn });
        cleanLearn(c, at); assert.doesNotMatch(c, /injected/, at);
      }
      for (const merDb of [null, 10, 15.5]) {
        const at = JSON.stringify({ p, rx, merDb });
        clean(tracking(rx), at); cleanLearn(iqLabel(rx), at); cleanLearn(alertLine(p, rx, merDb, 16), at);
      }
    }
  }
});
