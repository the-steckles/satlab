import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEARN_BASE, NEVER_IN_LEARN, STEPS, VIRTUAL_ROWS, fullSetup, learnView, shownRows } from '../src/steps.js';
import { runScene, SCENES } from '../src/model.js';
import { learnerTextFaults } from '../../lib/learner-text.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const by = (id) => STEPS.find((s) => s.id === id);

// The step as the learner first sees it: its setup, its test point and its analyzer window.
function arrive(step) {
  const f = fullSetup(step.setup), result = runScene(f.scene, f.params);
  const nodeIndex = f.node === 'input' ? 0 : SCENES[f.scene].stages.findIndex((s) => s.id === f.node) + 1;
  const view = typeof f.span === 'object' ? { centerHz: f.span.centerMHz * 1e6, spanHz: f.span.spanMHz * 1e6 } : { centerHz: 5e9, spanHz: 10e9 };
  const at = { result, nodeIndex, view, slope: null };
  return learnView(at, learnView(at));
}

test('fullSetup sets every parameter of the scene, so no step inherits one', () => {
  for (const s of STEPS) {
    const f = fullSetup(s.setup);
    for (const k of [...Object.keys(SCENES[f.scene].defaults), 'filters', 'unevenTones']) assert.ok(k in f.params, `${s.id} lacks ${k}`);
  }
  assert.deepEqual(fullSetup({}), { scene: 'bench', node: 'input', span: 'all', params: { ...SCENES.bench.defaults, filters: {}, ...LEARN_BASE.bench } });
});
test('every row a step shows exists, and no step shows a never-row', () => {
  for (const s of STEPS) for (const r of s.show) {
    assert.ok(!NEVER_IN_LEARN.includes(r), `${s.id} shows ${r}`);
    if (!VIRTUAL_ROWS.includes(r) && !/^(chain|legend):/.test(r)) assert.match(html, new RegExp(`data-row="${r}"`), r);
  }
  for (const r of NEVER_IN_LEARN) assert.match(html, new RegExp(`data-row="${r}"`), r);
});

// The section around each row. Learn hides any row not shown, sections included, so a shown row needs its section shown.
const sections = [...html.matchAll(/<section id="(\w+)" data-row="\1">([\s\S]*?)<\/section>/g)];
const containerOf = (r) => (r.startsWith('chain:') ? 'chainBox' : r.startsWith('legend:') ? 'specBox' : sections.find(([, , body]) => body.includes(`data-row="${r}"`))?.[1]);
test('every shown row sits in a shown section', () => {
  assert.equal(containerOf('specCenter'), 'specBox');
  assert.equal(containerOf('mCarrier'), 'measuredBox');
  for (let i = 0; i < STEPS.length; i++) {
    const shown = shownRows(STEPS, i);
    for (const r of shown) { const c = containerOf(r); if (c) assert.ok(shown.has(c), `${STEPS[i].id}: ${r} needs ${c}`); }
  }
});
test('shownRows adds each step to the ones before it', () => {
  const steps = [{ show: ['a'] }, { show: ['b'] }, { show: ['c'] }];
  assert.deepEqual([...shownRows(steps, 1)], ['a', 'b']);
});
test('every step has three texts within 600 characters that follow the writing rules', () => {
  for (const s of STEPS) for (const part of ['what', 'do', 'after']) {
    assert.ok(s[part].length <= 600, `${s.id}.${part}`); assert.deepEqual(learnerTextFaults(s[part]), [], `${s.id}.${part}`);
    assert.doesNotMatch(s[part], /\b(it|its)\b|on the (left|right)/i, `${s.id}.${part}`);
  }
});
test('no step passes on arrival', () => { for (const s of STEPS) assert.equal(s.done(arrive(s), new Set()), false, s.id); });
test('step 1 passes once 3950 MHz is on screen at the RF in test point', () => {
  const v = { ...arrive(by('carrier')) };
  assert.equal(by('carrier').done({ ...v, centerHz: 3950e6 }, new Set()), true);
  assert.equal(by('carrier').done({ ...v, centerHz: 3950e6, node: 'mixer' }, new Set()), false);
  assert.equal(by('carrier').done({ ...v, centerHz: 3800e6, spanHz: 200e6 }, new Set()), false);
  assert.equal(by('carrier').done({ ...v, centerHz: 3950e6, spanHz: 2e9 }, new Set()), false);
});
test('learnView reads the chain, the view and the products', () => {
  const v = arrive(by('carrier'));
  assert.equal(v.node, 'input');
  assert.equal(v.loMHz, 2500);
  assert.equal(v.wantedMHz, 1450);
  assert.equal(v.sumMHz, 6450);
  assert.equal(v.diffMHz, 1450);
  assert.equal(v.centerHz, 3000e6);
  assert.equal(v.spanHz, 200e6);
  assert.equal(v.im3OnScreen, false);
  assert.equal(v.slopeReady, false);
  assert.equal(v.loLineDbm === null || Number.isFinite(v.loLineDbm), true);
  assert.ok(v.convLossDb > 0);
  assert.equal(v.start.centerHz, 3000e6);
});

// Every number a step states is pinned here. Numbers from the model are checked against runScene or sweep.
const PINNED = { carrier: ['3950 MHz', '3.7 to 4.2 GHz', '950 to 2150 MHz', '3000 MHz', '200 MHz'] };
test('every number a step states is pinned', () => {
  for (const s of STEPS) {
    let t = ['what', 'do', 'after'].map((p) => s[p]).join(' ');
    for (const n of PINNED[s.id] ?? []) t = t.split(n).join('');
    t = t.replace(/\b(step|steps|Part|lab) \d+/gi, '').replace(/\b(F1|F2|IP3|IM3|P1dB)\b/g, '');
    assert.doesNotMatch(t, /\d/, s.id);
  }
});
test('step 1 states its setup and the bands the glossary gives', () => {
  const f = fullSetup(by('carrier').setup);
  assert.equal(f.params.rfMHz, 3950);
  assert.deepEqual(f.span, { centerMHz: 3000, spanMHz: 200 });
  assert.match(readFileSync(new URL('../../lib/suite.js', import.meta.url), 'utf8'), /'L-band': 'Roughly 950 to 2150 MHz/);
  for (const n of PINNED.carrier) assert.ok(['what', 'do', 'after'].some((p) => by('carrier')[p].includes(n)), n);
});
