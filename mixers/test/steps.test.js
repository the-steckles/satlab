import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEARN_BASE, NEVER_IN_LEARN, STEPS, VIRTUAL_ROWS, crossCenterHz, fullSetup, learnView, shownRows } from '../src/steps.js';
import { fixProduct, noiseFloorDbm, PRODUCTS, runScene, SCENES, STOPBAND_DB, summarize, sweep } from '../src/model.js';
import { learnerTextFaults } from '../../lib/learner-text.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const by = (id) => STEPS.find((s) => s.id === id);

// The step as the learner first sees it: its setup, its test point and its analyzer window.
// With a change, the view after the learner changed those params (and maybe the test point), against that arrival.
// slope stands for the Output against input sweep: null while the plot is measuring.
function arrive(step, change = {}, node, slope = null) {
  const f = fullSetup(step.setup), index = (n) => (n === 'input' ? 0 : SCENES[f.scene].stages.findIndex((s) => s.id === n) + 1);
  const first = runScene(f.scene, f.params), p = first.params;
  // 'near' as main.js's presetView sets the window: around the carrier at the arrival test point.
  const half = Math.max(5e6, (p.twoTone ? 8 : 4) * p.spacingMHz * 1e6);
  const view = typeof f.span === 'object' ? { centerHz: f.span.centerMHz * 1e6, spanHz: f.span.spanMHz * 1e6 }
    : f.span === 'near' ? { centerHz: (first.nodes[index(f.node)].pastMixer ? first.wantedMHz : p.rfMHz) * 1e6, spanHz: 2 * half } : { centerHz: 5e9, spanHz: 10e9 };
  const at = (q, n, s) => ({ result: runScene(f.scene, q), nodeIndex: index(n), view, slope: s });
  return learnView(at({ ...f.params, ...change }, node ?? f.node, slope), learnView(at(f.params, f.node, null)));
}
const passes = (id, change, node, seen = new Set(), slope = {}) => by(id).done(arrive(by(id), change, node, slope), seen);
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
// The plot finishes measuring a moment after arrival, so arrival is checked with the readouts in.
test('no step passes on arrival', () => { for (const s of STEPS) assert.equal(s.done(arrive(s, {}, undefined, {}), new Set()), false, s.id); });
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
  lo: ['2800 MHz', '2500 MHz', '1150 MHz'],
  sumdiff: ['1150 MHz', '6750 MHz', '500 MHz', '3950 MHz', '0 to 8000 MHz', '3·LO − F1'],
  loss: ['1150 MHz', '6.9 dB', '−10 dBm', '−20 dBm', '10 dB', '−26.9 dBm', '0.5 dB'],
  filter: ['−97.4 dBm', '80 dB', '−58.6 dBc', '2·LO − F1'],
  if: ['3500 MHz', '450 MHz', '950 and 2150 MHz'],
  image: ['2800 MHz', '1650 MHz', '1150 MHz', '−10 dBm', '0 dBc', 'step 15'],
  leakage: ['−3.0 dBm', '13.9 dB', '−33.0 dBm'],
  twotone: ['−20 dBm', '1 MHz', '−70.0 dBc', '2·F1 − F2'],
  ip3: ['3:1', '1:1','10 dB', '30 dB', '9.9 dB', '29.8 dB', '−20 dBm', '−10 dBm', '−50.1 dBc', '15.0 dBm', '7.6 dBm'],
  compression: ['1 dB', '6.1 dBm', '+8 dBm', '−8.8 dB', '−7.4 dB', '6.9 dB', '0.5 dB'],
  lodrive: ['+7 dBm', '−3 dBm', '11.4 dB', '5.0 dBm', '15.0 dBm', '−11.1 dB', '0.3 dB', '−10 dBm', '−7.4 dB', '6.9 dB', '10.6 dB', '0.5 dB'],
  highside: ['5150 MHz', '1200 MHz', '6 dB'],
  lnb: [`${SCENES.groundDown.defaults.rfMHz} MHz`, '2450 MHz','3950 MHz', '5150 MHz', '−95 dBm', '−40 dBm', '−48.4 dBm', '−23.9 dBm', '1200 MHz', '71.1 dB', '0.8 dB'],
  imagefilter: ['6350 MHz', '5150 MHz', '1200 MHz', '−85 dBm', '−49.0 dBc', '+10.0 dBc', '3.8 dB', '+14.4 dBc'],
  buc: ['LO 13050', '1200 MHz', '13050 MHz', '14250 MHz', '+36.4 dBm', '−42.2 dBc', '14 GHz'],
};
test('every number a step states is pinned', () => {
  for (const s of STEPS) {
    let t = ['what', 'do', 'after'].map((p) => s[p]).join(' ');
    // Longest first, so '1 dB' cannot eat the middle of '6.1 dBm' and leave a stray digit.
    for (const n of [...PINNED[s.id] ?? []].sort((a, b) => b.length - a.length)) t = t.split(n).join('');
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
// The view as the learner left the analyzer: the arrival view, moved to centerMHz.
const at = (id, change, node, centerMHz, seen = new Set()) => by(id).done({ ...arrive(by(id), change, node, {}), centerHz: centerMHz * 1e6 }, seen);
test('step 2 passes on LO 2800 MHz at the Mixer test point, in either order, with the carrier on screen', () => {
  // LO first, then the chip: crossing the mixer moves the view to the carrier at 1150 MHz.
  assert.equal(at('lo', { loMHz: 2800 }, 'mixer', 1150), true);
  assert.equal(at('lo', { loMHz: 2800 }, 'input', 1150), false);
  assert.equal(at('lo', {}, 'mixer', 1450), false);
  // Chip first, then the LO: the view stays at 1450 MHz, so the carrier is off the screen until Center is set.
  assert.equal(at('lo', { loMHz: 2800 }, 'mixer', 1450), false);
  assert.match(by('lo').do, /If the carrier leaves the screen, set Center to the carrier’s new frequency, 1150 MHz, in the Spectrum box\./);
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
// The checks are one-sided, so the learner can go past the asked value. Each reading names the level it belongs to.
test('steps 7, 10 and 12 tie each stated reading to its level', () => {
  assert.match(by('image').after, /^At −10 dBm the image reached 0 dBc/);
  assert.match(by('ip3').after, /from −20 dBm to −10 dBm the tones rose 9\.9 dB/);
  assert.match(by('ip3').after, /at −10 dBm Third-order IM reads −50\.1 dBc/);
  assert.match(by('lodrive').after, /^At −3 dBm of LO drive, Actual gain reads −11\.4 dB/);
  assert.match(by('lodrive').after, /Input IP3 reads 5\.0 dBm/);
  assert.doesNotMatch(by('lodrive').after, /\bnow\b/);
  // Conversion loss is the mixer alone, as step 4 set it, and step 11 adds the Output filter's 0.5 dB.
  assert.match(by('lodrive').after, /Small-signal gain fell from −7\.4 dB to −11\.1 dB, so the mixer’s conversion loss rose from 6\.9 dB to 10\.6 dB\. The Output filter still adds 0\.5 dB\./);
  assert.doesNotMatch(by('lodrive').after, /conversion loss rose [\d.]+ dB, to 11\.4 dB/);
  // Step 4 passes on any fall of 10 dB or more, so the text names no fixed fall.
  assert.doesNotMatch(by('loss').after, /a fall of 10 dB/);
  assert.match(by('loss').after, /At −20 dBm Wanted carrier reads −26\.9 dBm\. The gap between the input and the wanted product stayed 6\.9 dB at both levels\./);
  // A click on the track jumps the level, so the text sends the learner to the handle.
  assert.match(by('loss').do, /Drag the slider, or click the slider’s handle and press the left arrow key\. Each press moves 0\.5 dB\./);
  assert.match(by('compression').do, /drag the slider, or click the slider’s handle and press the right arrow key/);
  assert.doesNotMatch(textOf('loss') + textOf('compression'), /knob/);
});
test('step 10 explains IP3 without compression or linearity, which come later or never', () => {
  assert.match(by('ip3').what, /At IP3 a third-order product would be as strong as each tone, if both kept their ideal slopes\./);
  assert.doesNotMatch(textOf('ip3'), /compress|linear/i);
});
test('step 5 names the orange LO line before step 8 adds the legend item', () => {
  assert.match(by('filter').what, /The orange LO line is the LO itself, and step 8 explains the LO line\./);
  assert.equal(STEPS.findIndex((s) => s.id === 'leakage'), 7);
});
// lessons.test.js checks the experiments' Learn step N pointers.
test('steps 3, 7 and 10 point at the steps that follow up', () => {
  assert.match(by('sumdiff').what, /The weaker lines are products made with multiples of the LO or F1, such as 3·LO − F1\. The lines named LO and F1 are the LO and the carrier leaking through the mixer\. Step 5 deals with the weaker products, and step 8 deals with the LO line\./);
  assert.equal(STEPS.findIndex((s) => s.id === 'filter'), 4); assert.equal(STEPS.findIndex((s) => s.id === 'leakage'), 7);
  assert.doesNotMatch(by('sumdiff').what, /LO leakage/); // the term stays introduced at step 8
  assert.match(by('image').after, /and step 15 shows how\./); assert.equal(STEPS.findIndex((s) => s.id === 'imagefilter'), 14);
  assert.match(by('ip3').what, /as step 11 shows\./); assert.equal(STEPS.findIndex((s) => s.id === 'compression'), 10);
});
test('step 3 names the leaking lines the plot labels at 0 to 8000 MHz', () => {
  const labels = bench('sumdiff').nodes[1].products.filter((x) => x.hz < 8e9).map((x) => x.label);
  for (const l of ['LO', 'F1', '3·LO − F1']) assert.ok(labels.includes(l), l);
});
test('steps 5 and 7 name the legend item they show', () => {
  assert.match(textOf('filter'), /In the legend under the spectrum, Other spur marks/);
  assert.match(textOf('image'), /In the legend under the spectrum, Image marks/);
});
test('step 3 says to keep the LO below F1, where the products move in opposite directions', () => {
  assert.match(by('sumdiff').do, /Keep LO frequency below F1/);
  assert.equal(passes('sumdiff', { loMHz: 3800 }), true);
  assert.equal(passes('sumdiff', { loMHz: 5150 }), false); // above about 5100 MHz both products rise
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
  assert.equal(at('lo', { loMHz: 2800 }, 'mixer', 1150), true); states('lo', '2800 MHz');
  assert.equal(bench('lo', { loMHz: 2800 }).wantedMHz, 1150); states('lo', '1150 MHz');
  // sumdiff
  const sd = bench('sumdiff');
  states('sumdiff', `${sd.wantedMHz} MHz`); states('sumdiff', `${sd.params.rfMHz + sd.params.loMHz} MHz`);
  // The check passes from 100 MHz, but the text asks for 500 MHz, which moves the lines far enough to see on 0 to 8000 MHz.
  assert.equal(passes('sumdiff', { loMHz: 2900 }), true); assert.equal(passes('sumdiff', { loMHz: 2899 }), false);
  assert.deepEqual(fullSetup(by('sumdiff').setup).span, { centerMHz: 4000, spanMHz: 8000 }); states('sumdiff', '0 to 8000 MHz');
  for (const loMHz of [2000, 3000]) {
    const r = bench('sumdiff', { loMHz });
    assert.ok(loMHz < r.params.rfMHz && r.params.rfMHz + loMHz < 8000, loMHz); assert.equal(passes('sumdiff', { loMHz }), true, loMHz);
  }
  states('sumdiff', '500 MHz');
  assert.ok(sd.nodes[1].products.some((x) => x.label === '3·LO − F1' && x.hz < 8e9)); states('sumdiff', '3·LO − F1');
  // loss: the gap at −10 and at −20 dBm.
  for (const rfDbm of [-10, -20]) {
    assert.equal(t(rfDbm - summarize(bench('loss', { rfDbm }).nodes[1]).carrier.dbm), '6.9', rfDbm);
    states('loss', `${String(rfDbm).replace('-', '−')} dBm`);
  }
  assert.equal(fullSetup(by('loss').setup).params.rfDbm, -10);
  states('loss', '6.9 dB'); states('loss', '10 dB'); states('loss', `${bench('loss').wantedMHz} MHz`);
  states('loss', `${t(summarize(bench('loss', { rfDbm: -20 }).nodes[1]).carrier.dbm)} dBm`);
  // The gap holds at every level the check passes on, so the text may say so.
  for (const rfDbm of [-20, -40, -80, -130]) assert.equal(t(rfDbm - summarize(bench('loss', { rfDbm }).nodes[1]).carrier.dbm), '6.9', rfDbm);
  assert.match(html, /id="rfDbm" type="range" min="-130" max="20" step="0.5"/); states('loss', '0.5 dB');
  // filter: the sum at the Output filter, 80 dB under the wanted product, and Worst unwanted.
  const out = bench('filter', { filtersOn: true }).nodes[2], sum = out.products.find((x) => x.hz === 6750e6), fs = summarize(out);
  states('filter', `${t(sum.dbm)} dBm`);
  assert.equal(STOPBAND_DB, 80); assert.equal(t(fs.carrier.dbm - sum.dbm), '80.0'); states('filter', `${STOPBAND_DB} dB`);
  states('filter', `${t(fs.worstDbc)} dBc`); states('filter', fs.worst.label);
  // if
  const r6 = bench('if');
  assert.equal(r6.params.loMHz, 3500); states('if', '3500 MHz'); states('if', `${r6.wantedMHz} MHz`); states('if', '950 and 2150 MHz');
  // The Mixer box's Wanted product option reads `${name} = ${MHz} MHz`, as main.js writes it.
  assert.ok(by('if').do.includes(`Wanted product, in the Mixer box, shows the wanted product’s frequency, now ${PRODUCTS.rfMinusLo} = ${r6.wantedMHz} MHz.`));
  assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /`\$\{name\} = \$\{\+value\.toFixed\(3\)\} MHz`/);
  // image at −10 dBm
  const im = bench('image', { imageOn: true, imageDbm: -10 });
  states('image', `${im.imageMHz} MHz`); states('image', `${im.wantedMHz} MHz`); states('image', '−10 dBm');
  assert.ok(Math.abs(summarize(im.nodes[2]).imageDbc) < 0.05); states('image', '0 dBc'); states('image', 'step 15');
  // leakage: the LO line at the Mixer test point.
  const single = summarize(bench('leakage').nodes[1]), double = summarize(bench('leakage', { mixerType: 'double' }).nodes[1]);
  states('leakage', `${t(single.lo.dbm)} dBm`); states('leakage', `${t(single.loDbc)} dB`); states('leakage', `${t(double.lo.dbm)} dBm`);
  assert.ok(single.loDbc > 0, 'the single-ended LO line sits above the wanted product');
});

test('steps point at what the screen shows: the dBm column and the scene buttons', () => {
  assert.match(by('ip3').do, /and watch the Spectrum box and the dBm column in the Products at this point box\./);
  // The Scenes tab buttons show each scene's name.
  assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /b\.textContent = scene\.name;/);
  assert.ok(by('lnb').what.includes(`tab’s ${SCENES.groundDown.name} scene`)); assert.ok(by('buc').what.includes(`tab’s ${SCENES.groundUp.name} scene`));
});
test('there are 16 steps in the spec order', () => assert.deepEqual(STEPS.map((s) => s.id),
  ['carrier', 'lo', 'sumdiff', 'loss', 'filter', 'if', 'image', 'leakage', 'twotone', 'ip3', 'compression', 'lodrive', 'highside', 'lnb', 'imagefilter', 'buc']));
test('the last step opens the Scenes tab and links the site tab', () => {
  assert.equal(STEPS.at(-1).tab, 'scenes'); assert.equal(STEPS.at(-1).see.href, '?tab=site');
  assert.equal(STEPS.at(-1).see.text, 'Open the C-band site tab');
  assert.ok(STEPS.slice(0, -1).every((s) => !s.tab && !s.see));
});
test('steps 14 and 15 run on Ground down and step 16 on Ground up, each from its own setup', () => {
  assert.deepEqual(STEPS.map((s) => fullSetup(s.setup).scene), [...Array(13).fill('bench'), 'groundDown', 'groundDown', 'groundUp']);
  assert.deepEqual(fullSetup(by('lnb').setup).params.filters, { imageFilter: { centerMHz: 3950, bwMHz: 1000 } });
});
test('steps 9 to 16 open on the pinned setups', () => {
  assert.deepEqual(STEPS.slice(8).map((s) => { const f = fullSetup(s.setup), p = f.params; return [s.id, f.scene, f.node, f.span, p.rfDbm, p.loMHz, p.loDbm, p.twoTone, p.unevenTones, p.filtersOn, p.imageOn]; }), [
    ['twotone', 'bench', 'ifFilter', 'near', -20, 2800, 7, false, false, true, false],
    ['ip3', 'bench', 'ifFilter', 'near', -20, 2800, 7, true, false, true, false],
    ['compression', 'bench', 'ifFilter', 'near', -10, 2800, 7, false, false, true, false],
    ['lodrive', 'bench', 'ifFilter', 'near', -10, 2800, 7, false, false, true, false],
    ['highside', 'bench', 'mixer', 'near', -20, 2800, 7, true, true, true, false],
    ['lnb', 'groundDown', 'input', 'near', -95, 5150, 7, false, false, true, false],
    ['imagefilter', 'groundDown', 'ifAmp', 'near', -95, 5150, 7, false, false, true, true],
    ['buc', 'groundUp', 'input', 'near', -30, 13050, 7, true, false, true, false],
  ]);
});
test('steps 9 to 16 show the rows and carry the tags from the plan table', () => {
  assert.deepEqual(STEPS.slice(8).map((s) => [s.id, s.show, s.introduces, s.uses]), [
    ['twotone', ['twoTone', 'mIm3', 'legend:im3'], ['two-tone-test'], ['intermodulation', 'dbc', 'filter']],
    ['ip3', ['slopeBox', 'slopeLegend', 'mIip3', 'mOip3'], ['ip3'], ['two-tone-test', 'intermodulation', 'dbc']],
    ['compression', ['mGain', 'mGainActual', 'mP1'], ['compression', 'p1db', 'saturation'], ['gain', 'conversion-loss', 'ip3']],
    ['lodrive', ['loDbm'], ['lo-drive'], ['lo', 'conversion-loss', 'ip3', 'compression']],
    ['highside', ['unevenTones', 'mSense', 'chain:last'], ['high-side-lo', 'spectral-inversion'], ['lo', 'if', 'two-tone-test']],
    ['lnb', ['mNf', 'chain:lna', 'chain:imageFilter', 'chain:ifAmp'], ['lnb'], ['lna', 'noise-figure', 'gain', 'high-side-lo', 'if', 'filter']],
    ['imagefilter', [], ['image-filter'], ['image', 'lnb', 'dbc', 'noise-figure', 'noise-floor']],
    ['buc', ['chain:rfFilter', 'chain:hpa'], ['buc'], ['hpa', 'frequency-conversion', 'if', 'lo']],
  ]);
  // The P1dB marker follows mP1 (C3), so the slope shows the marker from step 11 and not before.
  assert.equal(shownRows(STEPS, 9).has('mP1'), false);
  assert.equal(shownRows(STEPS, 10).has('mP1'), true);
  // Every chip of the three scenes is shown by the step that opens the scene.
  for (const [scene, at] of [['bench', 12], ['groundDown', 13], ['groundUp', 15]]) {
    for (const s of SCENES[scene].stages) assert.ok(shownRows(STEPS, at).has(`chain:${s.id}`), `${scene} ${s.id}`);
  }
});

test('step 9 passes once two tones put the third-order products on screen', () => {
  assert.equal(passes('twotone', { twoTone: true }), true);
  assert.equal(passes('twotone', {}), false);
  assert.equal(passes('twotone', { twoTone: true }, 'input'), false); // no third-order product before the mixer
  const r = runScene('bench', { ...fullSetup(by('twotone').setup).params, twoTone: true });
  assert.equal(by('twotone').done(learnView({ result: r, nodeIndex: 2, view: { centerHz: 1200e6, spanHz: 10e6 }, slope: null }), new Set()), false);
});
test('step 10 passes on a 10 dB raise with two tones, not short of it', () => {
  assert.equal(passes('ip3', { rfDbm: -10 }), true);
  assert.equal(passes('ip3', { rfDbm: -5 }), true);
  assert.equal(passes('ip3', { rfDbm: -15 }), false);
  assert.equal(passes('ip3', { rfDbm: -30 }), false);
  assert.equal(passes('ip3', { rfDbm: -10, twoTone: false }), false);
});
test('step 11 passes at +7 dBm on the slider', () => {
  const r = runScene('bench', { ...fullSetup(by('compression').setup).params, rfDbm: 7 });
  assert.equal(by('compression').done(learnView({ result: r, nodeIndex: 2, view: { centerHz: 1150e6, spanHz: 10e6 }, slope: {} }), new Set()), true);
});
test('step 11 passes past 1 dB of compression with one tone, not before', () => {
  assert.equal(passes('compression', { rfDbm: 8 }), true);
  assert.equal(passes('compression', { rfDbm: 4 }), false); // about 0.6 dB of compression
  assert.equal(passes('compression', { rfDbm: 0 }), false);
  assert.equal(passes('compression', { rfDbm: 8, twoTone: true }), false);
});
test('step 12 passes on a weak LO, not on a strong one', () => {
  assert.equal(passes('lodrive', { loDbm: -3 }), true);
  assert.equal(passes('lodrive', { loDbm: -10 }), true);
  assert.equal(passes('lodrive', { loDbm: 0 }), false);
  assert.equal(passes('lodrive', { loDbm: -1 }), false); // the effects already show here, but the text asks for −3 dBm
  assert.equal(passes('lodrive', { loDbm: 17 }), false);
});
test('steps 10 to 12 wait for the Measured readouts', () => {
  for (const [id, change] of [['ip3', { rfDbm: -10 }], ['compression', { rfDbm: 8 }], ['lodrive', { loDbm: -3 }]]) {
    assert.equal(passes(id, change, undefined, new Set(), {}), true, id);
    assert.equal(passes(id, change, undefined, new Set(), null), false, id);
  }
});
test('step 13 passes on an inverted output at the Output filter with the tones on screen, once RF in was opened', () => {
  // done records the inverted Output filter view in seen, so each check gets its own set.
  const both = () => new Set(['chain:input', 'chain:last', 'chain:ifFilter']);
  // The page switches Wanted product to LO − F1 by itself, and the output is inverted either way.
  for (const product of ['loMinusRf', 'rfMinusLo']) assert.equal(at('highside', { loMHz: 5150, product }, 'ifFilter', 1200, both()), true, product);
  assert.equal(at('highside', { loMHz: 5150, product: 'loMinusRf' }, 'ifFilter', 1200, new Set(['chain:last'])), false);
  assert.equal(at('highside', {}, 'ifFilter', 1200, both()), false);
  // RF in was opened, but the Output filter was never seen with the tones on screen.
  assert.equal(at('highside', { loMHz: 5150 }, 'mixer', 1200, both()), false);
  // Chips first, then the LO: the view stays at 1150 MHz with a 16 MHz span, and the tones at 1200 MHz are off the screen.
  assert.equal(at('highside', { loMHz: 5150 }, 'ifFilter', 1150, both()), false);
});
test('crossing the mixer keeps the carrier’s offset only if the carrier was on the screen', () => {
  const v = { centerHz: 1155e6, spanHz: 16e6 };
  assert.equal(crossCenterHz(v, 1150e6, 3950e6, false), 3955e6); // on screen: offset kept
  assert.equal(crossCenterHz(v, 1150e6, 3950e6, true), 3945e6); // mirrored when inverted
  assert.equal(crossCenterHz(v, 1200e6, 3950e6, true), 3950e6); // off screen: centered on the carrier
  assert.equal(crossCenterHz(v, 3950e6, 1160e6, false), 1155e6); // lands on screen: the view stays
});
// The page through a list of actions: a number sets LO frequency (the view stays), { center } types Center, a name clicks that chip.
function walk(id, actions) {
  const f = fullSetup(by(id).setup), scene = SCENES[f.scene], index = (n) => (n === 'input' ? 0 : scene.stages.findIndex((s) => s.id === n) + 1);
  let params = f.params, node = f.node, r = runScene(f.scene, params);
  const carrier = (n) => (r.nodes[index(n)].pastMixer ? r.wantedMHz : r.params.rfMHz) * 1e6;
  const half = Math.max(5e6, (params.twoTone ? 8 : 4) * params.spacingMHz * 1e6);
  let view = typeof f.span === 'object' ? { centerHz: f.span.centerMHz * 1e6, spanHz: f.span.spanMHz * 1e6 } : { centerHz: carrier(node), spanHz: 2 * half };
  const seen = new Set(), centers = [];
  let passed = false;
  for (const a of actions) {
    if (typeof a === 'number') { params = { ...params, loMHz: a }; params = { ...params, product: fixProduct(scene, params) }; r = runScene(f.scene, params); }
    else if (a.center) view = { ...view, centerHz: a.center * 1e6 };
    else {
      if (r.nodes[index(node)].pastMixer !== r.nodes[index(a)].pastMixer) view = { ...view, centerHz: crossCenterHz(view, carrier(node), carrier(a), r.inverted) };
      node = a; seen.add(`chain:${a}`);
    }
    centers.push(view.centerHz / 1e6);
    // The page checks after every change, and a passed step stays passed.
    passed ||= by(id).done(learnView({ result: r, nodeIndex: index(node), view, slope: {} }), seen);
  }
  return { passed, centers };
}
test('steps 2 and 13 pass in every order QA tried, and the view follows the carrier across the mixer', () => {
  assert.equal(walk('lo', ['mixer', 2800]).passed, false); // Center 1450, an empty screen
  assert.equal(walk('lo', ['mixer', 2800, { center: 1150 }]).passed, true);
  assert.equal(walk('lo', [2800, 'mixer']).passed, true);
  const back = walk('lo', ['mixer', 2800, 'input', 'mixer']);
  assert.deepEqual(back.centers, [1450, 1450, 3950, 1150]); assert.equal(back.passed, true);
  assert.equal(walk('highside', [5150, { center: 1200 }, 'input', 'ifFilter']).passed, true); // the Do's order
  assert.equal(walk('highside', ['input', 'ifFilter', 5150]).passed, false); // Center 1150, tones off the screen
  assert.equal(walk('highside', ['input', 'ifFilter', 5150, { center: 1200 }]).passed, true);
  const late = walk('highside', [5150, 'ifFilter', 'input', 'ifFilter']);
  assert.deepEqual(late.centers, [1150, 1150, 3950, 1200]); assert.equal(late.passed, true); // the tones show at RF in
  assert.equal(walk('highside', [5150, 'input', 'ifFilter']).passed, true);
  // The Output filter chip first, then RF in.
  assert.equal(walk('highside', [5150, { center: 1200 }, 'ifFilter', 'input']).passed, true);
  assert.equal(walk('highside', [{ center: 1100 }, 5150, 'ifFilter', 'input']).passed, false); // tones never on screen at the Output filter
});
test('step 14 passes once every chip after the Feed was opened', () => {
  const all = ['lna', 'imageFilter', 'mixer', 'ifFilter', 'ifAmp'].map((id) => `chain:${id}`);
  assert.equal(passes('lnb', {}, 'ifAmp', new Set(all)), true);
  for (const miss of all) assert.equal(passes('lnb', {}, 'ifAmp', new Set(all.filter((x) => x !== miss))), false, miss);
});
test('step 15 needs the filters taken out first, then put back', () => {
  const d = by('imagefilter').done;
  assert.equal(d({ filtersOn: true, imageDbc: -49 }, new Set()), false);
  assert.equal(d({ filtersOn: true, imageDbc: -49 }, new Set(['filters:off'])), true);
  assert.equal(d({ filtersOn: false, imageDbc: 10 }, new Set(['filters:off'])), false);
  assert.equal(passes('imagefilter', {}, undefined, new Set(['filters:off', 'filters:on'])), true);
  assert.equal(passes('imagefilter', { filtersOn: false }, undefined, new Set(['filters:off'])), false);
});
test('step 16 passes on the BUC mixer and HPA chips, in either order', () => {
  assert.equal(passes('buc', {}, 'hpa', new Set(['chain:hpa', 'chain:mixer'])), true);
  assert.equal(passes('buc', {}, 'hpa', new Set(['chain:hpa'])), false);
  assert.equal(passes('buc', {}, 'mixer', new Set(['chain:mixer'])), false);
});

const run = (id, change = {}) => { const f = fullSetup(by(id).setup); return runScene(f.scene, { ...f.params, ...change }); };
const say = (v) => `${v > 0 ? '+' : ''}${t(v)}`;
test('the numbers steps 9 to 16 state come from the model', () => {
  // twotone: two −20 dBm tones 1 MHz apart, at the Output filter.
  const two = (rfDbm) => summarize(run('twotone', { twoTone: true, rfDbm }).nodes[2]);
  assert.equal(fullSetup(by('twotone').setup).params.rfDbm, -20); states('twotone', '−20 dBm');
  assert.equal(fullSetup(by('twotone').setup).params.spacingMHz, 1); states('twotone', '1 MHz');
  states('twotone', `${t(two(-20).im3Dbc)} dBc`);
  // 2·F1 − F2 leaves the mixer as 2·F1 − F2 − LO, 1 MHz below F1's product.
  const tt = run('twotone', { twoTone: true }).nodes[2].products, hzOf = (l) => tt.find((x) => x.label === l).hz;
  assert.equal(hzOf('F1 − LO') - hzOf('2·F1 − F2 − LO'), 1e6); states('twotone', '2·F1 − F2');
  assert.match(by('twotone').after, /After the mixer the plot names 2·F1 − F2 as 2·F1 − F2 − LO, 1 MHz below F1 − LO\./);
  // ip3: the rise from −20 to −10 dBm, and the intercepts.
  const lo = two(-20), hi = two(-10);
  states('ip3', `${t(hi.carrier.dbm - lo.carrier.dbm)} dB`); states('ip3', `${t(hi.im3.dbm - lo.im3.dbm)} dB`);
  states('ip3', `${t(hi.im3Dbc)} dBc`); states('ip3', '−20 dBm'); states('ip3', '−10 dBm');
  for (const n of ['3:1', '10 dB', '30 dB']) states('ip3', n);
  const sw = sweep('bench', run('ip3').params, 2, 21);
  states('ip3', `${t(sw.iip3)} dBm`); states('ip3', `${t(sw.oip3)} dBm`);
  // compression: P1dB, and the gains at +8 dBm.
  const c = run('compression', { rfDbm: 8 }).nodes[2];
  states('compression', `${t(sweep('bench', run('compression').params, 2, 21).p1dB.pin)} dBm`);
  states('compression', `${t(summarize(c).carrier.dbm - 8)} dB`); states('compression', `${t(c.gainDb)} dB`);
  states('compression', '+8 dBm'); states('compression', '1 dB');
  // The −7.4 dB small-signal gain is the mixer's loss plus the Output filter's.
  const cn = run('compression').nodes;
  states('compression', `${t(-cn[1].gainDb)} dB`); states('compression', `${t(cn[1].gainDb - cn[2].gainDb)} dB`);
  // lodrive: conversion loss and Input IP3 at +7 and −3 dBm.
  const at = (loDbm) => { const o = run('lodrive', { loDbm }).nodes[2]; return { loss: -10 - summarize(o).carrier.dbm, iip3: o.iip3Dbm }; };
  const strong = at(7), weak = at(-3);
  assert.equal(fullSetup(by('lodrive').setup).params.loDbm, 7); states('lodrive', '+7 dBm'); states('lodrive', '−3 dBm');
  states('lodrive', `${t(weak.loss)} dB`);
  // The mixer's own conversion loss, small-signal, at each LO drive, and the Output filter's loss on top.
  const mixerLoss = (loDbm) => t(-run('lodrive', { loDbm }).nodes[1].gainDb);
  states('lodrive', `${mixerLoss(7)} dB`); states('lodrive', `${mixerLoss(-3)} dB`); states('lodrive', `${t(run('lodrive').nodes[2].gainDb)} dB`);
  const strongNodes = run('lodrive').nodes; states('lodrive', `${t(strongNodes[1].gainDb - strongNodes[2].gainDb)} dB`);
  states('lodrive', `${t(weak.iip3)} dBm`); states('lodrive', `${t(strong.iip3)} dBm`);
  // With the weak LO: Small-signal gain, and the 0.3 dB of compression already at −10 dBm.
  const weakOut = run('lodrive', { loDbm: -3 }).nodes[2];
  assert.equal(run('lodrive').params.rfDbm, -10);
  states('lodrive', `${t(weakOut.gainDb)} dB`); states('lodrive', `${t(weakOut.gainDb + weak.loss)} dB`); states('lodrive', '−10 dBm');
  // highside
  const hs = run('highside', { loMHz: 5150, product: 'loMinusRf' });
  assert.equal(hs.inverted, true); states('highside', '5150 MHz'); states('highside', `${hs.wantedMHz} MHz`); states('highside', '6 dB');
  // lnb: the carrier through Ground down, and the whole chain's gain and noise figure.
  const gd = run('lnb'), level = (id) => `${t(summarize(gd.nodes.find((n) => n.id === id)).carrier.dbm)} dBm`.replace('.0 ', ' ');
  states('lnb', `${gd.params.rfMHz} MHz`); states('lnb', `${gd.params.loMHz} MHz`); states('lnb', `${gd.wantedMHz} MHz`);
  for (const id of ['in', 'lna', 'mixer', 'ifAmp']) states('lnb', level(id));
  states('lnb', `${t(gd.nodes.at(-1).gainDb)} dB`); states('lnb', `${t(gd.nodes.at(-1).nfDb)} dB`);
  // imagefilter: the image with the filters in and out.
  const fin = run('imagefilter'), fout = run('imagefilter', { filtersOn: false });
  states('imagefilter', `${fin.imageMHz} MHz`); states('imagefilter', `${t(fin.params.imageDbm)} dBm`.replace('.0', ''));
  states('imagefilter', `${t(summarize(fin.nodes.at(-1)).imageDbc)} dBc`); states('imagefilter', `${say(summarize(fout.nodes.at(-1)).imageDbc)} dBc`);
  states('imagefilter', `${t(fout.nodes.at(-1).nfDb)} dB`);
  // With the filters out, Worst unwanted names the LO, not the image.
  const sout = summarize(fout.nodes.at(-1)); assert.equal(sout.worst.label, 'LO'); states('imagefilter', `${say(sout.worstDbc)} dBc`);
  assert.match(by('imagefilter').after, /Worst unwanted named the LO, at \+14\.4 dBc, because the Output filter went out too\./);
  assert.match(by('imagefilter').after, /This is the fix step 7 promised\.$/);
  assert.equal(fout.nodes.find((n) => n.id === 'imageFilter').bypassed, true);
  // buc: Ground up's defaults.
  const gu = run('buc'), hpa = summarize(gu.nodes.at(-1));
  states('buc', `${gu.params.rfMHz} MHz`); states('buc', `${gu.params.loMHz} MHz`); states('buc', `${gu.wantedMHz} MHz`);
  states('buc', `${say(hpa.carrier.dbm)} dBm`); states('buc', `${t(hpa.im3Dbc)} dBc`);
  assert.equal(Math.round(gu.wantedMHz / 1000), 14); states('buc', '14 GHz');
});
test('steps 7 and 15 name the image product the way the Products and Measured boxes do', () => {
  assert.equal(summarize(bench('image', { imageOn: true, imageDbm: -10 }).nodes[2]).worst.label, 'LO − IMG');
  assert.match(by('image').what, /Once the image signal is on, Worst unwanted, in the Measured at this point box, names the image product with IMG, here LO − IMG\./);
  // Step 15: the table lists products down to the noise floor minus 20 dB, as main.js's renderTable does.
  const listed = (filtersOn) => { const n = run('imagefilter', { filtersOn }).nodes.at(-1), floor = noiseFloorDbm(n, 100000) - 20; return n.products.flatMap((x) => x.parts).filter((x) => x.dbm >= floor).map((x) => x.label); };
  assert.ok(listed(false).includes('IMG − LO')); assert.ok(!listed(true).includes('IMG − LO'));
  const fin = summarize(run('imagefilter').nodes.at(-1));
  assert.equal(fin.worst.label, 'IMG − LO'); assert.equal(t(fin.worstDbc), '−49.0');
  assert.match(by('imagefilter').do, /at the IMG − LO row, the image product, in the Products at this point box, and at Noise figure/);
  assert.match(by('imagefilter').after, /With the filters back in, the IMG − LO row leaves the table, which lists only products near or above the noise floor\. Worst unwanted still reports the image product’s level, −49\.0 dBc\./);
});
test('clarity review 3: the readings the Do asks for, the LO the setup chose, and the chains the step names', () => {
  // Step 8 reads the LO row before the switch, the same LO line the check compares.
  const single = learnView({ result: bench('leakage'), nodeIndex: 1, view: { centerHz: 0, spanHz: 1 }, slope: null });
  assert.ok(by('leakage').do.includes(`In the Products at this point box, read the LO row, now ${t(single.loLineDbm)} dBm. Then, in the Mixer box, switch`));
  // Step 7 opens with the LO the setup put back.
  const im = fullSetup(by('image').setup).params;
  assert.ok(by('image').what.startsWith(`The setup put the LO back at ${im.loMHz} MHz, ${im.rfMHz - im.loMHz} MHz below F1. `));
  assert.match(by('image').do, /raise Image level, under the Signal at the image frequency checkbox, to −10 dBm/);
  assert.match(html, /<label data-row="imageOn">[^\n]*\n\s*<label id="imageLevelWrap" data-row="imageDbm">Image level/);
  // Step 14: Ground downlink opens as a Ku-band LNB, and the site uses its own downconverter LO.
  assert.ok(SCENES.groundDown.defaults.rfMHz > 10000, 'Ground downlink opens at Ku-band');
  assert.match(by('lnb').what, /The Scenes tab’s Ground downlink scene has the same stages, set up for a Ku-band LNB with the carrier at 12500 MHz\./);
  assert.match(by('lnb').what, /The C-band site tab, later, uses a 2450 MHz low-side LO, an LO below F1, for the same band, and both LOs reach L-band\./);
  assert.match(readFileSync(new URL('../src/site/cascade.js', import.meta.url), 'utf8'), /export const LO_HZ = 2450e6;/);
  // Step 16 quotes the Wanted product label as main.js writes it for a held output.
  const gu = run('buc');
  assert.equal(gu.params.loMHz, 13050); assert.equal(gu.params.holdOutput, true);
  // A BUC's LO is fixed and the output follows the modem's IF. The label names that fixed LO.
  assert.match(by('buc').what, /A BUC’s LO is fixed, so the modem picks the uplink frequency by moving the modem’s IF, and the BUC output moves with the IF\. Wanted product, in the Mixer box, reads F1 \+ LO \(LO 13050\), which names the BUC’s fixed LO\.$/);
  assert.doesNotMatch(by('buc').what, /holds the output frequency/);
  assert.doesNotMatch(textOf('buc'), /Keep output frequency/);
  // Step 10 leaves the color key to the legend, and step 15 asks for Noise figure before After quotes it.
  assert.doesNotMatch(by('ip3').what, /Green|Orange|Blue/);
  assert.match(by('ip3').what, /The Third-order line can sit below the bottom of the plot at low levels and rises into view as Level per tone goes up\./);
  assert.match(by('imagefilter').do, /and at Noise figure in the Measured at this point box\./);
  assert.match(by('twotone').what, /The strongest intermodulation products are the third-order products\./);
  assert.match(by('carrier').what, /A test point is a place in the chain where the analyzer looks\./);
  assert.match(by('loss').what, /Per tone matters from step 9, when a second tone joins\./);
  assert.equal(STEPS.findIndex((s) => s.id === 'twotone'), 8);
});
test('clarity review 4: the wanted product defined first, dBc before the table, and the high-side image derived', () => {
  assert.ok(by('loss').what.startsWith('The wanted product is the product the modem needs, here the difference F1 − LO at 1150 MHz. This mixer has no amplifier inside, so the wanted product comes out weaker than the input.'), by('loss').what);
  assert.match(by('loss').after, /The gap between the input and the wanted product stayed 6\.9 dB at both levels\./);
  const dbc = 'dBc means dB relative to the carrier, here the wanted product, so a product below the wanted product reads negative.';
  assert.ok(by('filter').what.includes(`Wanted product, in the Mixer box, picks the product to keep, here F1 − LO. ${dbc}`), by('filter').what);
  assert.doesNotMatch(by('filter').after, /dBc means/);
  assert.match(by('highside').what, /comes out below the wanted product\./);
  // Step 15: the image of a high-side LO sits as far above the LO as F1 sits below, and the plan box is on screen to draw it.
  const p = fullSetup(by('imagefilter').setup).params, gd = run('imagefilter');
  assert.equal(gd.imageMHz, 2 * p.loMHz - p.rfMHz);
  assert.ok(by('imagefilter').what.includes(`With the high-side LO at ${p.loMHz} MHz, ${p.loMHz - p.rfMHz} MHz above F1, the image sits ${gd.imageMHz - p.loMHz} MHz above the LO, at ${gd.imageMHz} MHz.`), by('imagefilter').what);
  assert.match(by('imagefilter').what, /The Frequency plan and image box draws the image on the far side of the LO from F1\./);
  assert.ok(shownRows(STEPS, STEPS.indexOf(by('imagefilter'))).has('planBox') && !SCENES.groundDown.noLo && !SCENES.groundDown.noImage, 'the plan box shows in step 15');
});
