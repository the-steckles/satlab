// The one shared sweep over the states the page can reach: the Sandbox, every Learn part, every experiment and the Diagnose tickets.
import test from 'node:test';
import assert from 'node:assert/strict';
import { learnerTextFaults } from '../../lib/learner-text.js';
import { CHOICES, SLIDERS, val, withVal } from '../src/controls.js';
import { ANSWERS, CASES, DEFAULTS, evaluate, EVIDENCE } from '../src/model.js';
import { LESSONS, lessonParams } from '../src/lessons.js';
import { marginText, sandboxParts, siteCell, SITE_ROWS } from '../src/readouts.js';
import { part } from '../../lib/learn.js';
import { fullSetup, learnView, shownRows, STEPS } from '../src/steps.js';

// Values the experiments and tickets name, beyond each slider's ends and default.
const NAMED = { icDb: [-30, -20, -17, -15, -13, -12.5, -12, -11.5, -11, -9, -7, -3, 0, 2, 3, 5, 10, 20], offsetMHz: [-8, -6, 0, 5, 5.5, 8, 10.5, 11], carrierMHz: [-11, -10.5, -5.5, -5, 0, 3, 3.5, 8, 12.5, 13], iboDb: [-3, -2.5, 0, 3], trimDb: [-8, -5, 5.5, 6, 6.5, 8], neighborTrimDb: [-8, -5, 3], rainDb: [3, 6, 10], mispointDb: [0.5, 2, 6, 10], wideMHz: [36, 60], narrowMHz: [3], sweepS: [8, 16] };
const SANDBOX = { ...DEFAULTS, interferer: { ...DEFAULTS.interferer, on: true } }; // today's applySandbox

function values(id) {
  if (id in CHOICES) return CHOICES[id];
  const [min, max] = SLIDERS[id];
  return [...new Set([min, max, val(DEFAULTS, id), ...(NAMED[id] ?? [])])];
}

// base, each id at each of its values, and, when pairs, every pair of two different ids at their values.
function grid(base, ids, pairs = true) {
  const out = [base];
  ids.forEach((a, i) => {
    for (const va of values(a)) {
      out.push(withVal(base, a, va));
      if (pairs) for (const b of ids.slice(i + 1)) for (const vb of values(b)) out.push(withVal(withVal(base, a, va), b, vb));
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
    if (id in CHOICES) return withVal(p, id, pick(CHOICES[id]));
    const [min, max, step] = SLIDERS[id], k = Math.floor(rand() * (Math.round((max - min) / step) + 1));
    return withVal(p, id, Math.round((min + k * step) * 1e6) / 1e6);
  }, base));
}

// zeroMargin false is for the Sandbox text, which shows −0.0 dB by design and is checked against marginText instead.
function clean(t, at, zeroMargin = true) {
  assert.equal(typeof t, 'string', at);
  assert.deepEqual(learnerTextFaults(t), [], `${at}: ${t}`);
  assert.ok(t.length <= 600, `${at}: ${t.length} characters`);
  assert.doesNotMatch(t, /NaN|undefined|Infinity|–/, at);
  if (zeroMargin) assert.doesNotMatch(t, /margin[^.]{0,40}(?<![\d.])[−-]?0\.0 dB|(?<![\d.])[−-]?0\.0 dB of margin/i, `${at}: ${t}`);
}
// Learn steps and experiments also repeat the noun instead of "it" or "its", and locate by box, never "on the left" or "on the right". Tickets keep clean.
function cleanLearn(t, at) {
  clean(t, at);
  assert.doesNotMatch(t, /\b(it|its)\b|on the (left|right)/i, `${at}: ${t}`);
}
// Each part of an experiment, and What's happening plus Do within 700 characters.
function cleanParts(l, ctx, at) {
  const parts = ['what', 'do', 'after'].map((k) => l[k]?.(ctx) ?? '');
  for (const t of parts) cleanLearn(t, at);
  assert.ok(parts[0].length + parts[1].length <= 700, at);
}

test('the sweep helpers cover what they promise', () => {
  assert.deepEqual(values('iboDb'), [-12, 15, 6, -3, -2.5, 0, 3]);
  assert.deepEqual(values('icDb').slice(0, 3), [-30, 20, -10]);
  assert.deepEqual(values('iPath'), ['uplink', 'downlink']);
  const ids = ['iboDb', 'icDb'], one = grid(SANDBOX, ids, false), two = grid(SANDBOX, ids);
  assert.equal(one.length, 1 + values('iboDb').length + values('icDb').length);
  assert.equal(two.length, one.length + values('iboDb').length * values('icDb').length);
  assert.ok(two.some((p) => p.iboDb === 0 && p.interferer.icDb === 5));
  assert.equal(SANDBOX.interferer.icDb, -10); // withVal copies, never writes through
  const [a, b] = randomStates(SANDBOX, ['sweepS', 'narrowMHz', 'iKind'], 2, 1);
  assert.deepEqual(randomStates(SANDBOX, ['sweepS', 'narrowMHz', 'iKind'], 2, 1), [a, b]);
  const onGrid = (id, v) => { const [min, max, step] = SLIDERS[id], k = (v - min) / step; return v >= min && v <= max && Math.abs(k - Math.round(k)) < 1e-9; };
  for (const p of [a, b]) { assert.ok(onGrid('sweepS', p.interferer.sweepS)); assert.ok(onGrid('narrowMHz', p.interferer.narrowMHz)); assert.ok(CHOICES.iKind.includes(p.interferer.kind)); }
  clean('A clean sentence with 10.0 dB of margin.', 'sample');
  assert.throws(() => clean('A semicolon; here.', 'sample'));
  assert.throws(() => clean('Margin –', 'sample'));
  assert.throws(() => clean('So the margin is −0.0 dB.', 'sample'));
  assert.throws(() => clean('It has 0.0 dB of margin.', 'sample'));
  clean('So the margin is −0.0 dB.', 'sample', false);
  cleanLearn('The Margin row, in the Site comparison box, reads 6.5 dB.', 'sample');
  for (const t of ['It reads 6.5 dB.', 'The carrier and its margin.', 'The box on the left.', 'The box On the Right.']) assert.throws(() => cleanLearn(t, 'sample'), t);
  clean('It reads 6.5 dB.', 'sample');
});

test('the Sandbox text and the site table read clean in every state the Sandbox reaches', () => {
  const ids = [...Object.keys(SLIDERS), ...Object.keys(CHOICES)];
  for (const p of [...grid(SANDBOX, ids, false), ...randomStates(SANDBOX, ids, 400, 1)]) {
    const r = evaluate(p), at = JSON.stringify(p), t = sandboxParts(r).what;
    for (const x of Object.values(sandboxParts(r))) clean(x, at, false);
    assert.ok(t.endsWith(`so its margin is ${marginText(r.sites.A.margin)}.`), `${at}: ${t}`);
    for (const row of SITE_ROWS) for (const site of ['A', 'B']) assert.doesNotMatch(siteCell(row, r, site, 0, false), /NaN|undefined/, at);
  }
});

// The Experiments tab shows every control, so each experiment is swept over all of them. The swept experiment's live shares cost more, so it takes fewer random states.
test('every experiment reads clean with each control at each of its values, and on random states', () => {
  const ids = [...Object.keys(SLIDERS), ...Object.keys(CHOICES)];
  LESSONS.forEach((l, k) => {
    const base = lessonParams(k), swept = base.interferer.kind === 'swept';
    for (const p of [...grid(base, ids, false), ...randomStates(base, ids, swept ? 30 : 150, 100 + k)]) cleanParts(l, { r: evaluate(p) }, `experiment ${k + 1} ${JSON.stringify(p)}`);
  });
});
// Experiment 17's live line reaches its longest only when two of the controls it reads change together.
test('experiment 17 reads clean with every pair of the controls its live line reads', () => {
  for (const p of grid(lessonParams(16), ['trimDb', 'alc', 'carrierMHz', 'modcod', 'iOn', 'iKind', 'neighborOn', 'icDb'])) cleanParts(LESSONS[16], { r: evaluate(p) }, `experiment 17 ${JSON.stringify(p)}`);
});
test('the Diagnose texts read clean', () => {
  for (const c of CASES) clean(c.why, c.id);
  for (const t of [...Object.values(EVIDENCE), ...Object.values(ANSWERS)]) clean(t, t);
});

// Controls a step shows: the shown rows that are sliders or choices. Test point, polarization and pause join when shown.
test('every Learn part reads clean in every state its shown controls reach', () => {
  STEPS.forEach((s, i) => {
    const shown = shownRows(STEPS, i), ids = [...shown].filter((r) => r in SLIDERS || r in CHOICES), start = learnView(fullSetup(s.setup));
    const swept = s.setup.p?.interferer?.kind === 'swept', base = fullSetup(s.setup).p;
    const ps = [...grid(base, ids, !swept), ...randomStates(base, ids, swept ? 40 : 200, i + 1)];
    const extras = [{}, ...['A', 'B', 'input', 'output'].filter((x) => shown.has(`view:${x}`)).map((view) => ({ view })), ...(shown.has('pol') ? [{ pol: 'x' }] : []),
      ...(shown.has('pause') ? [{ paused: true }, { paused: true, t: 1 }, { paused: true, t: 1.5 }] : [])];
    // Step 11 reads its seen events, so its texts run with each record state.
    const seens = s.id === 'beacon' ? [[], ['rain'], ['point'], ['rain', 'point']] : [[]];
    for (const p of ps) for (const x of extras) for (const seen of seens) {
      const v = learnView({ ...fullSetup(s.setup), ...x, p }, start, new Set(seen));
      for (const key of ['what', 'do', 'after']) cleanLearn(part(s[key], v), `${s.id}.${key} ${JSON.stringify({ ...x, p, seen })}`);
    }
  });
});
