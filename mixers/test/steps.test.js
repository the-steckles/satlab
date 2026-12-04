import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEARN_BASE, NEVER_IN_LEARN, STEPS, VIRTUAL_ROWS, fullSetup, learnView, shownRows } from '../src/steps.js';
import { runScene, SCENES, STOPBAND_DB, summarize } from '../src/model.js';
import { learnerTextFaults } from '../../lib/learner-text.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const by = (id) => STEPS.find((s) => s.id === id);

// The step as the learner first sees it: its setup, its test point and its analyzer window.
// With a change, the view after the learner changed those params (and maybe the test point), against that arrival.
function arrive(step, change = {}, node) {
  const f = fullSetup(step.setup);
  const view = typeof f.span === 'object' ? { centerHz: f.span.centerMHz * 1e6, spanHz: f.span.spanMHz * 1e6 } : { centerHz: 5e9, spanHz: 10e9 };
  const at = (p, n) => ({ result: runScene(f.scene, p), nodeIndex: n === 'input' ? 0 : SCENES[f.scene].stages.findIndex((s) => s.id === n) + 1, view, slope: null });
  return learnView(at({ ...f.params, ...change }, node ?? f.node), learnView(at(f.params, f.node)));
}
const passes = (id, change, node) => by(id).done(arrive(by(id), change, node), new Set());
const t = (v) => v.toFixed(1).replace('-', '−');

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
const PINNED = {
  carrier: ['3950 MHz', '3.7 to 4.2 GHz', '950 to 2150 MHz', '3000 MHz', '200 MHz'],
  lo: ['2800 MHz', '2500 MHz'],
  sumdiff: ['1150 MHz', '6750 MHz', '100 MHz'],
  loss: ['6.9 dB', '−10 dBm', '−20 dBm', '10 dB'],
  filter: ['−97.4 dBm', '80 dB', '−58.6 dBc', '2·LO − F1'],
  if: ['3500 MHz', '450 MHz', '950 and 2150 MHz'],
  image: ['1650 MHz', '1150 MHz', '−10 dBm', '0 dBc', 'step 15'],
  leakage: ['−3.0 dBm', '13.9 dB', '−33.0 dBm'],
};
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

test('steps 2 to 8 open on the pinned setups', () => {
  assert.deepEqual(STEPS.slice(1, 8).map((s) => { const f = fullSetup(s.setup); return [s.id, f.scene, f.node, f.params.loMHz, f.params.filtersOn, f.params.mixerType]; }),
    [['lo', 'bench', 'input', 2500, false, 'double'], ['sumdiff', 'bench', 'mixer', 2800, false, 'double'], ['loss', 'bench', 'mixer', 2800, false, 'double'],
     ['filter', 'bench', 'ifFilter', 2800, false, 'double'], ['if', 'bench', 'ifFilter', 3500, true, 'double'], ['image', 'bench', 'ifFilter', 2800, true, 'double'],
     ['leakage', 'bench', 'mixer', 2800, false, 'single']]);
  assert.deepEqual(fullSetup(by('lo').setup).span, { centerMHz: 3950, spanMHz: 200 });
  assert.equal(fullSetup(by('image').setup).span, 'near');
});
test('step 2 passes on LO 2800 MHz at the Mixer test point, in either order', () => {
  assert.equal(passes('lo', { loMHz: 2800 }, 'mixer'), true);
  assert.equal(passes('lo', { loMHz: 2800 }), false);
  assert.equal(passes('lo', {}, 'mixer'), false);
});
test('step 3 passes on a lower LO too', () => {
  assert.equal(passes('sumdiff', { loMHz: 2700 }), true);
  assert.equal(passes('sumdiff', { loMHz: 2900 }), true);
  assert.equal(passes('sumdiff', { loMHz: 2850 }), false);
  assert.equal(passes('sumdiff', { loMHz: 2899 }), false);
});
test('step 4 passes on a fall of 10 dB or more, not on a rise', () => {
  assert.equal(passes('loss', { rfDbm: -20 }), true);
  assert.equal(passes('loss', { rfDbm: -30 }), true);
  assert.equal(passes('loss', { rfDbm: -15 }), false);
  assert.equal(passes('loss', { rfDbm: 0 }), false);
});
test('step 5 passes with the filters in and F1 − LO kept', () => {
  assert.equal(passes('filter', { filtersOn: true }), true);
  assert.equal(passes('filter', { filtersOn: true, product: 'sum' }), false);
  assert.equal(passes('filter', { product: 'rfMinusLo' }), false);
});
test('step 6 passes anywhere in L-band, edges included', () => {
  for (const [loMHz, ok] of [[2800, true], [3000, true], [3001, false], [1800, true], [1799, false], [3500, false]]) assert.equal(passes('if', { loMHz }), ok, loMHz);
  assert.equal(passes('if', { product: 'sum', loMHz: 2800 }), false);
});
test('step 6 passes on a high-side LO', () => {
  const r = runScene('bench', { ...fullSetup(by('if').setup).params, loMHz: 5000, product: 'loMinusRf' });
  assert.equal(r.wantedMHz, 1050); assert.equal(by('if').done({ wantedMHz: r.wantedMHz }, new Set()), true);
});
test('step 7 passes once the image reaches 0 dBc, not one slider step short', () => {
  assert.equal(passes('image', { imageOn: true, imageDbm: -10 }), true);
  assert.equal(passes('image', { imageOn: true, imageDbm: -9.5 }), true);
  assert.equal(passes('image', { imageOn: true, imageDbm: -10.5 }), false);
  assert.equal(passes('image', { imageOn: true, imageDbm: -15 }), false);
  assert.equal(passes('image', { imageOn: true, imageDbm: -19.5 }), false);
  assert.equal(passes('image', { imageOn: false, imageDbm: -10 }), false);
});
test('step 8 passes through Single-balanced, not on Single-balanced alone', () => {
  const balanced = arrive(by('leakage'), { mixerType: 'balanced' });
  assert.equal(t(balanced.loLineDbm), '−18.0');
  assert.equal(by('leakage').done(balanced, new Set()), false);
  // done reads only the current view against the arrival, so this Double-balanced view passes the same after Single-balanced.
  const double = arrive(by('leakage'), { mixerType: 'double' });
  assert.equal(t(double.loLineDbm), '−33.0');
  assert.equal(by('leakage').done(double, new Set()), true);
});
test('steps 2 to 8 show the rows and carry the tags from the plan table', () => {
  assert.deepEqual(STEPS.slice(1, 8).map((s) => [s.id, s.show, s.introduces, s.uses]), [
    ['lo', ['loSection', 'loMHz', 'chain:mixer', 'stageNote', 'specNote'], ['lo'], ['mixer', 'test-tone', 'frequency-conversion', 'spectrum']],
    ['sumdiff', ['viewAll', 'hover'], ['sum-difference'], ['lo', 'mixer']],
    ['loss', ['signalBox', 'rfDbm', 'measuredBox', 'mCarrier', 'legend:wanted'], ['conversion-loss'], ['mixer', 'sum-difference']],
    ['filter', ['optionsBox', 'filtersOn', 'chain:ifFilter', 'product', 'productsBox', 'mWorst', 'legend:spur'], ['spur', 'dbc'], ['filter', 'sum-difference', 'conversion-loss']],
    ['if', [], ['if'], ['l-band', 'lo', 'sum-difference']],
    ['image', ['imageOn', 'imageDbm', 'planBox', 'legend:image'], ['image'], ['lo', 'dbc', 'filter']],
    ['leakage', ['mixerType', 'legend:lo'], ['lo-leakage', 'balanced-mixer'], ['lo', 'dbc', 'spur']],
  ]);
  assert.equal(shownRows(STEPS, 1).has('hover'), false);
  assert.equal(shownRows(STEPS, 2).has('hover'), true);
});

const bench =(id, change = {}) => runScene('bench', { ...fullSetup(by(id).setup).params, ...change });
const textOf = (id) => ['what', 'do', 'after'].map((p) => by(id)[p]).join(' ');
const states = (id, n) => { assert.ok(PINNED[id].includes(n), `${id} pins ${n}`); assert.ok(textOf(id).includes(n), `${id} says ${n}`); };
test('the numbers steps 2 to 8 state come from the model', () => {
  // lo: the setup value and the value done waits for.
  assert.equal(fullSetup(by('lo').setup).params.loMHz, 2500); states('lo', '2500 MHz');
  assert.equal(passes('lo', { loMHz: 2800 }, 'mixer'), true); states('lo', '2800 MHz');
  // sumdiff
  const sd = bench('sumdiff');
  states('sumdiff', `${sd.wantedMHz} MHz`); states('sumdiff', `${sd.params.rfMHz + sd.params.loMHz} MHz`);
  assert.equal(passes('sumdiff', { loMHz: 2900 }), true); assert.equal(passes('sumdiff', { loMHz: 2899 }), false); states('sumdiff', '100 MHz');
  // loss: the gap at −10 and at −20 dBm.
  for (const rfDbm of [-10, -20]) {
    assert.equal(t(rfDbm - summarize(bench('loss', { rfDbm }).nodes[1]).carrier.dbm), '6.9', rfDbm);
    states('loss', `${String(rfDbm).replace('-', '−')} dBm`);
  }
  assert.equal(fullSetup(by('loss').setup).params.rfDbm, -10);
  states('loss', '6.9 dB'); states('loss', '10 dB');
  // filter: the sum at the Output filter, 80 dB under the wanted product, and Worst unwanted.
  const out = bench('filter', { filtersOn: true }).nodes[2], sum = out.products.find((x) => x.hz === 6750e6), fs = summarize(out);
  states('filter', `${t(sum.dbm)} dBm`);
  assert.equal(STOPBAND_DB, 80); assert.equal(t(fs.carrier.dbm - sum.dbm), '80.0'); states('filter', `${STOPBAND_DB} dB`);
  states('filter', `${t(fs.worstDbc)} dBc`); states('filter', fs.worst.label);
  // if
  const r6 = bench('if');
  assert.equal(r6.params.loMHz, 3500); states('if', '3500 MHz'); states('if', `${r6.wantedMHz} MHz`); states('if', '950 and 2150 MHz');
  // image at −10 dBm
  const im = bench('image', { imageOn: true, imageDbm: -10 });
  states('image', `${im.imageMHz} MHz`); states('image', `${im.wantedMHz} MHz`); states('image', '−10 dBm');
  assert.ok(Math.abs(summarize(im.nodes[2]).imageDbc) < 0.05); states('image', '0 dBc'); states('image', 'step 15');
  // leakage: the LO line at the Mixer test point.
  const single = summarize(bench('leakage').nodes[1]), double = summarize(bench('leakage', { mixerType: 'double' }).nodes[1]);
  states('leakage', `${t(single.lo.dbm)} dBm`); states('leakage', `${t(single.loDbc)} dB`); states('leakage', `${t(double.lo.dbm)} dBm`);
  assert.ok(single.loDbc > 0, 'the single-ended LO line sits above the wanted product');
});
