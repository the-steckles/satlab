import test from 'node:test';
import assert from 'node:assert/strict';
import * as lessons from '../src/lessons.js';
import { amplifierBackoff, filterSettings, fixProduct, loForProduct, noiseFloorDbm, PRODUCTS, runScene, SCENES, summarize, sweep } from '../src/model.js';
import { fmt, plus } from '../src/site/format.js';
const { LESSONS, lessonParams } = lessons;
import { carrierToImDb } from '../../lib/twta.js';
import { learnerTextFaults } from '../../lib/learner-text.js';
import { STEPS } from '../src/steps.js';
import { readFileSync } from 'node:fs';

// The text as the Scenes tab renders the experiment: its own settings, read at the chain's output.
const textOf = (l, ctx) => ['what', 'do', 'after'].map((p) => l[p]?.(ctx)).filter(Boolean).join(' '); // the card's parts, read in order
const cache = new Map(); // each experiment's sweep is slow, and every test reads the same render
const rendered = (scene, k) => cache.get(`${scene} ${k}`) ?? cache.set(`${scene} ${k}`, render(scene, k)).get(`${scene} ${k}`);
function render(scene, k) {
  const params = lessonParams(scene, k), r = runScene(scene, params), out = r.nodes.at(-1);
  const slope = sweep(scene, params, r.nodes.length - 1, 21);
  return textOf(LESSONS[scene][k], { r, s: summarize(out), node: out, slope });
}

test('every experiment reads clean at its own setup', () => {
  for (const [scene, list] of Object.entries(LESSONS)) list.forEach((l, k) => {
    const t = rendered(scene, k), at = `${scene} ${k + 1}`;
    assert.doesNotMatch(t, /NaN|undefined|Infinity/, at); assert.ok(t.length <= 600, `${at}: ${t.length}`);
    assert.deepEqual(learnerTextFaults(t), [], at); assert.doesNotMatch(t, /\b(it|its)\b|on the (left|right)/i, at);
    assert.ok(Array.isArray(l.introduces) && Array.isArray(l.uses), at);
  });
});
test('the experiments name the Learn step at that position and ask a question', () => {
  for (const [scene, k, n, id] of [['bench', 0, 3, 'sumdiff'], ['bench', 3, 7, 'image'], ['bench', 4, 8, 'leakage'], ['bench', 6, 12, 'lodrive'], ['bench', 7, 9, 'twotone'], ['bench', 8, 10, 'ip3'],
    ['bench', 9, 11, 'compression'], ['bench', 11, 13, 'highside'], ['groundDown', 0, 14, 'lnb'], ['groundDown', 1, 15, 'imagefilter'], ['groundDown', 2, 15, 'imagefilter'], ['groundDown', 3, 14, 'lnb']]) {
    const t = rendered(scene, k), at = `${scene} ${k + 1}`;
    assert.match(t, new RegExp(`Learn step ${n}\\b`), at); assert.match(t, /\?/, at); assert.equal(STEPS.findIndex((s) => s.id === id), n - 1, id);
  }
});
test('Bench 3 teaches the Filter response box', () => {
  const t = rendered('bench', 2);
  for (const w of ['Filter response', 'Order', 'Insertion loss', 'the passband, the band the filter passes', 'Order (poles) sets the edge slope']) assert.ok(t.includes(w), w);
  assert.doesNotMatch(t, /Center follows the signal|This filter in circuit/); // only the controls the Try needs
  assert.ok(LESSONS.bench[2].show.includes('filterBox'));
});
// The text an experiment shows once the learner changes a setting away from its setup.
const renderAt = (scene, k, change) => { const r = run(scene, k, change), out = r.nodes.at(-1); return textOf(LESSONS[scene][k], { r, s: summarize(out), node: out }); };
test('the live branches read right once the learner strays', () => {
  const past = renderAt('satTx', 2, { rfDbm: -30 });
  assert.match(past, /^Raising Level per tone, in the Signal box, 22 dB above experiment 2 raises each tone only 10\.2 dB\. /);
  assert.match(past, /driven 4\.3 dB past saturation and at 0\.7 dB output backoff, so the tube is saturated\./);
  assert.match(rendered('satTx', 2), /and at 1\.3 dB output backoff, so the tube is close to saturation\./);
  const oneTone = renderAt('satTx', 3, { twoTone: false });
  assert.doesNotMatch(oneTone, /each tone|dBm per tone|intermodulation falls/);
  assert.match(oneTone, /With one tone there is no intermodulation to measure\. Turn Two tones back on, in the Signal box\.$/);
  const rated = /This mixer is rated for \+7 dBm of LO drive, and in this model more drive than that no longer raises Input IP3\./;
  const passes = /wide enough for that spur/; // only a spur the passband really lets through
  assert.equal(outOf(run('bench', 1, { product: 'rfMinusLo' })).worstDbc < -60, true); assert.doesNotMatch(renderAt('bench', 1, { product: 'rfMinusLo' }), passes);
  const lo = run('bench', 1, { product: 'loMinusRf', holdOutput: true, loMHz: 5700 }); assert.notEqual(outOf(lo).worst.kind, 'spur'); assert.doesNotMatch(renderAt('bench', 1, { product: 'loMinusRf', holdOutput: true, loMHz: 5700 }), passes);
  const off = renderAt('bench', 1, { filtersOn: false, mixerType: 'balanced' }); assert.doesNotMatch(off, passes); assert.doesNotMatch(off, /Output filter keeps/); assert.ok(off.length <= 600, `${off.length}`); // nothing filters with the filter off
  assert.doesNotMatch(rendered('bench', 6), rated); assert.match(renderAt('bench', 6, { loDbm: 17 }), rated);
});
// The changes each Try asks for. The text stays within 600 characters there, and a question's starting value stays frozen at the setup.
const TRIES = [['bench', 2, { filters: { ifFilter: { poles: 1 } } }], ['bench', 3, { loMHz: 2100, product: 'loMinusRf' }], ['bench', 4, { mixerType: 'balanced' }], ['bench', 4, { mixerType: 'double' }],
  ['bench', 6, { loDbm: 17 }], ['bench', 7, { spacingMHz: 5 }], ['bench', 8, { rfDbm: -15 }], ['bench', 9, { rfDbm: 20 }], ['bench', 11, { loMHz: 1700, product: 'rfMinusLo' }],
  ['satRx', 2, { filters: { imageFilter: { on: false } } }], ['satTx', 2, { rfDbm: -40 }], ['groundDown', 0, { loMHz: 9750 }], ['groundDown', 0, { loMHz: 10600 }], ['groundDown', 1, { imageDbm: -115 }], ['groundDown', 3, { loMHz: 4900 }]];
const renderTry = (scene, k, change) => { const params = { ...lessonParams(scene, k), ...change }, r = runScene(scene, params), out = r.nodes.at(-1);
  return textOf(LESSONS[scene][k], { r, s: summarize(out), node: out, slope: sweep(scene, params, r.nodes.length - 1, 21) }); };
test('every Try reads clean within 600 characters once the learner makes the change', () => {
  for (const [scene, k, change] of TRIES) { const t = renderTry(scene, k, change), at = `${scene} ${k + 1} ${JSON.stringify(change)}`;
    assert.ok(t.length <= 600, `${at}: ${t.length}`); assert.doesNotMatch(t, /NaN|undefined|Infinity/, at); assert.deepEqual(learnerTextFaults(t), [], at); }
});
test('Sat receive 3: the Try, walked in the order the text gives, shows Noise figure rising from 1.5 dB to 4.5 dB at the chip the text names', () => {
  const text = rendered('satRx', 2), stages = [{ id: 'in', name: SCENES.satRx.inputName }, ...SCENES.satRx.stages];
  // The chip active when the learner unticks the Image filter: the last chip the Try says to click before that.
  const steps = text.slice(text.indexOf('Try this yourself:'), text.indexOf('pick Image filter'));
  const names = stages.map((x) => x.name).join('|'), clicked = [...steps.matchAll(new RegExp(`\\b(?:click|then) (${names})\\b`, 'g'))].map((m) => m[1]);
  assert.deepEqual(clicked, ['Uplink', 'Rx band filter', 'Channel filter'], text);
  const id = stages.find((x) => x.name === clicked.at(-1)).id, nf = (r) => t(r.nodes.find((n) => n.id === id).nfDb);
  const untick = { filters: { imageFilter: { on: false } } };
  assert.equal(nf(run('satRx', 2)), '1.5'); assert.equal(nf(run('satRx', 2, untick)), '4.5');
  assert.equal(t(run('satRx', 2, untick).nodes.find((n) => n.id === 'inFilter').nfDb), '0.3', 'the Rx band filter chip shows no rise');
  assert.ok(text.endsWith('How much does Noise figure rise from 1.5 dB?'), text);
  assert.ok(renderTry('satRx', 2, untick).endsWith('How much does Noise figure rise from 1.5 dB?'), 'the starting value stays frozen after the untick');
});
test('Bench 3 and Bench 10 keep the starting value in the question after the change', () => {
  assert.match(renderTry('bench', 2, TRIES[0][2]), /Try this yourself: at Order 5, Worst unwanted, in the Measured at this point box, reads −80\.0 dBc\. Set Order, in the Filter response box, to 1, and read Worst unwanted again\. How much more of the spur F1 \+ LO gets through\?$/);
  assert.match(renderTry('bench', 9, { rfDbm: 20 }), /Try this yourself: at \+10\.0 dBm in, Wanted carrier reads \+1\.1 dBm\. Raise Level per tone, in the Signal box, to \+20 dBm\. How much does Wanted carrier rise for those 10 dB\?$/);
});
test('the experiment counts and outbound links stay', () => {
  assert.deepEqual(Object.values(LESSONS).map((l) => l.length), [12, 4, 4, 4, 4]);
  assert.equal(LESSONS.bench[11].see.href, '/troubleshoot/?tab=tickets&lesson=5');
  assert.equal(LESSONS.satTx[2].title, 'Into saturation'); assert.equal(LESSONS.satTx[2].see.href, '/interference/?tab=experiments&lesson=11');
});

// The ids each text relies on beyond the plan table (controller ruling, fix round 1). Each is introduced in Learn.
const ADDED = { bench: { 3: ['dbc'], 8: ['intermodulation'], 11: ['lo', 'two-tone-test'] }, groundUp: { 1: ['buc'], 2: ['buc', 'gain'] }, satRx: { 0: ['lo'], 2: ['image', 'filter'], 3: ['lo'] },
  groundDown: { 0: ['lo', 'l-band'], 1: ['lnb'], 2: ['lna', 'lnb'], 3: ['lo', 'l-band'] } };
test('every experiment carries the tags from the plan table, plus the ids its text relies on', () => {
  const tags = (scene) => LESSONS[scene].map((l, k) => [l.introduces, l.uses.filter((id) => !ADDED[scene]?.[k]?.includes(id))]);
  for (const [scene, at] of Object.entries(ADDED)) for (const [k, ids] of Object.entries(at)) assert.deepEqual(LESSONS[scene][k].uses.slice(-ids.length), ids, `${scene} ${+k + 1}`);
  assert.deepEqual(tags('bench'), [
    [[], ['sum-difference', 'lo']], [[], ['sum-difference', 'filter', 'if', 'spur', 'dbc']], [['insertion-loss'], ['filter', 'spur', 'dbc']], [[], ['image', 'image-filter', 'lo']],
    [[], ['lo-leakage', 'balanced-mixer', 'spur', 'dbc']], [[], ['balanced-mixer', 'spur', 'lo']], [[], ['lo-drive', 'conversion-loss', 'ip3']], [[], ['two-tone-test', 'intermodulation', 'dbc']],
    [[], ['ip3', 'two-tone-test', 'dbc']], [[], ['compression', 'p1db', 'saturation']], [[], ['compression', 'p1db', 'two-tone-test']], [[], ['high-side-lo', 'spectral-inversion']],
  ]);
  assert.deepEqual(tags('groundUp'), [[[], ['buc', 'hpa', 'gain']], [[], ['filter', 'lo-leakage', 'spur', 'dbc', 'hpa']], [[], ['hpa', 'compression', 'intermodulation', 'dbc']], [[], ['high-side-lo', 'spectral-inversion', 'buc']]]);
  assert.deepEqual(tags('satRx'), [[['transponder'], ['lna', 'noise-figure', 'frequency-conversion']], [[], ['image', 'noise-figure', 'dbc']], [[], ['image-filter', 'noise-figure', 'lna']], [[], ['high-side-lo', 'spectral-inversion', 'transponder']]]);
  assert.deepEqual(tags('satTx'), [[['twta'], ['saturation', 'hpa']], [['backoff'], ['twta', 'saturation', 'intermodulation', 'dbc']], [[], ['twta', 'backoff', 'saturation', 'intermodulation', 'dbc']], [[], ['backoff', 'twta', 'intermodulation']]]);
  assert.deepEqual(tags('groundDown'), [[[], ['lnb', 'noise-figure', 'lna']], [[], ['image', 'image-filter', 'dbc']], [[], ['image-filter', 'image']], [[], ['lnb', 'high-side-lo', 'spectral-inversion', 'image']]]);
  // C8: Sat receive 1 keeps the word, so transponder is introduced there and used in Sat receive 4.
  assert.match(rendered('satRx', 0), /\btransponder\b/); assert.match(rendered('satRx', 3), /\btransponder\b/);
});
// How each concept shows in a text. By default the id's words, with a hyphen or a space between them.
const TERM = { 'sum-difference': /\bsum\b|\bdifference\b/, if: /\bIF\b/ };
test('every concept an experiment uses appears in the experiment text', () => {
  for (const [scene, list] of Object.entries(LESSONS)) list.forEach((l, k) => {
    for (const id of l.uses) assert.match(rendered(scene, k), TERM[id] ?? new RegExp(`\\b${id.split('-').join('[- ]')}`, 'i'), `${scene} ${k + 1} uses ${id}`);
  });
});
test('the rewrite keeps every title, set, span and see, and adds only the show ids the text needs', () => {
  assert.deepEqual(Object.values(LESSONS).flat().map((l) => l.title), ['Sum and difference', 'You choose the product', 'Filter the difference', 'What an image is', 'Why balance matters', 'Double-balanced mixer',
    'Starve the LO', 'Two tones reveal linearity', 'The 3:1 rule', 'Compression and saturation', 'Two tones compress sooner', 'High-side LO flips the spectrum',
    'Up to Ku-band', 'Why the Tx filter is there', 'Overdrive the HPA', 'A high-side upconverter', 'A very weak arrival', 'Image on the satellite', 'Filters restored', 'Another translation plan',
    'What a TWTA is', 'Operating with backoff', 'Into saturation', 'Backing off', 'Inside an LNB', 'Remove the image filter', 'Restore the image filter', 'A high-side C-band LNB']);
  // card.test.js checks that each list holds every row its text names.
  for (const [scene, k, id] of [...['product', 'holdOutput', 'filtersOn', 'specBox'].map((id) => ['bench', 1, id]), ...['twoTone', 'spacingMHz', 'specBox', 'mIm3'].map((id) => ['bench', 7, id]),
    ...['chainBox', 'loMHz', 'mCarrier', 'mNf', 'productsBox'].map((id) => ['groundDown', 0, id]), ['bench', 3, 'mWorst'], ['bench', 5, 'productsBox'], ['groundUp', 1, 'productsBox'], ['groundUp', 2, 'mGainActual'], ['groundUp', 2, 'mGain'], ['satRx', 1, 'productsBox'], ['satRx', 3, 'unevenTones'], ['bench', 4, 'productsBox'], ['bench', 6, 'mGain'], ['bench', 6, 'mGainActual'], ['satRx', 2, 'chain:input'],
    ['groundDown', 1, 'imageDbm'], ['groundDown', 1, 'productsBox'], ['groundDown', 2, 'chain:lna'], ['groundDown', 3, 'viewNear'], ['satTx', 1, 'chain:twta']]) assert.ok(LESSONS[scene][k].show.includes(id), `${scene} ${k + 1} shows ${id}`);
  assert.equal(lessonParams('satRx', 3).unevenTones, true); assert.ok(!LESSONS.satRx[2].show.includes('chain:imageFilter'));
  assert.deepEqual(lessonParams('satTx', 2), { ...SCENES.satTx.defaults, filters: {}, rfDbm: -35 });
  assert.equal(Object.values(LESSONS).flat().filter((l) => l.see).length, 2);
});

// Every number an experiment states, each checked against the model under that experiment's own settings.
const t = (v) => v.toFixed(1).replace('-', '−'), say = (v) => `${+v.toFixed(1) > 0 ? '+' : ''}${t(v)}`;
const run = (scene, k, change = {}) => runScene(scene, { ...lessonParams(scene, k), ...change });
const outOf = (r) => summarize(r.nodes.at(-1));
const PINS = {
  bench: [
    () => { const r = run('bench', 0), p = r.params;
      // Two LOs put the difference at 500 MHz, one each side of F1.
      assert.equal(run('bench', 0, { loMHz: 1500 }).wantedMHz, 500); assert.equal(run('bench', 0, { loMHz: 2500, product: 'loMinusRf' }).wantedMHz, 500);
      return ['step 3', `${p.rfMHz} MHz`, `${p.loMHz} MHz`, `${r.wantedMHz} MHz`, `${p.rfMHz + p.loMHz} MHz`, `${say(outOf(r).carrier.dbm)} dBm`, '500 MHz']; },
    () => { const r = run('bench', 1), lo = loForProduct('loMinusRf', r.params.rfMHz, r.wantedMHz);
      assert.equal(lo, 5700); assert.equal(run('bench', 1, { loMHz: lo, product: 'loMinusRf', holdOutput: true }).wantedMHz, 3700);
      const s = outOf(r); assert.equal(s.worst.label, '3·LO − F1'); // the spur the Output filter's passband lets through
      return [`${r.wantedMHz} MHz`, `${say(s.carrier.dbm)} dBm`, `${s.worst.label} at ${say(s.worstDbc)} dBc`]; },
    () => { const r = run('bench', 2), s = outOf(r), order1 = outOf(run('bench', 2, { filters: { ifFilter: { poles: 1 } } }));
      assert.equal(r.scene.stages[1].poles, 5); assert.ok(order1.worstDbc > s.worstDbc + 40, 'Order 1 lets the spur up');
      assert.equal(s.worst.label, 'F1 + LO'); assert.equal(order1.worst.label, 'F1 + LO'); // the question names the sum
      const poles = r.scene.stages[1].poles; // the Order label reads poles × 6 dB per doubling of offset, as main.js writes it
      assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /\$\{f\.poles \* 6\} dB per doubling of offset/);
      return [`here ${filterSettings(r.scene.stages[1], r.scene, r.params).lossDb.toFixed(1)} dB`, '3 dB bandwidth', '3 dB more', '6 dB per doubling', `Order ${poles} gives the label’s ${6 * poles} dB`, `Order ${poles}, Worst unwanted, in the Measured at this point box, reads ${t(s.worstDbc)} dBc`, 'to 1,', `spur ${s.worst.label} gets`]; },
    () => { const r = run('bench', 3), p = r.params;
      assert.equal(outOf(r).worst, outOf(r).image); // Worst unwanted is where the text reads the image
      assert.equal(run('bench', 3, { loMHz: 2100, product: 'loMinusRf' }).imageMHz, 2200);
      assert.equal(Math.abs(p.rfMHz - p.loMHz), Math.abs(r.imageMHz - p.loMHz));
      return ['step 7', `${p.rfMHz} MHz`, `${r.imageMHz} MHz`, `${Math.abs(p.rfMHz - p.loMHz)} MHz either`, `${p.loMHz} MHz`, `${r.wantedMHz} MHz`, `${t(p.imageDbm)} dBm`, `${t(Math.abs(outOf(r).imageDbc))} dBc`, '2200 MHz']; },
    () => { const s = outOf(run('bench', 4));
      assert.equal(s.worst.label, 'LO');
      for (const mixerType of ['balanced', 'double']) assert.equal(outOf(run('bench', 4, { mixerType })).worst.label, 'F1 + LO', mixerType);
      return ['step 8', `${say(s.loDbc)} dBc`, `${say(s.worstDbc)} dBc`]; },
    () => { const r = run('bench', 5), s = outOf(r), at = 3 * r.params.loMHz - r.params.rfMHz;
      assert.ok(r.nodes.at(-1).products.some((x) => x.label === '3·LO − F1' && x.hz === at * 1e6));
      // The model's switching mixer drives with odd multiples of the LO only, and 3·LO − F1 and 5·LO − F1 come out.
      for (const label of ['3·LO − F1', '5·LO − F1']) assert.ok(r.nodes.at(-1).products.some((x) => x.label === label), label);
      // Balance cuts the 2·LO products the Single-ended mixer showed, though the model leaves them weaker, not gone.
      const even = (x) => x.nodes.at(-1).products.find((p) => p.label === '2·LO − F1').dbm - outOf(x).carrier.dbm, single = run('bench', 5, { mixerType: 'single' });
      assert.ok(even(single) > even(r) + 30, 'balance cuts 2·LO − F1');
      const f1Dbc = (x) => x.nodes.at(-1).products.find((p) => p.label === 'F1').dbm - outOf(x).carrier.dbm, f1 = f1Dbc(r);
      assert.ok(f1 < f1Dbc(single) - 10, 'RF balance cuts the F1 row');
      return [`to ${t(f1)} dBc`, `${t(s.loDbc)} dBc`, '2·LO − F1', `${say(even(r))} dBc`, '3·LO − F1', `${at} MHz`]; },
    () => { const r = run('bench', 6), s = outOf(r), strong = run('bench', 6, { loDbm: 7 }), loud = run('bench', 6, { loDbm: 17 });
      assert.equal(r.params.loDbm, -3);
      assert.equal(t(-10 - outOf(strong).carrier.dbm), '6.9'); assert.equal(strong.nodes.at(-1).iip3Dbm, 15); assert.equal(loud.nodes.at(-1).iip3Dbm, 15);
      // The mixer's own gains, as Learn step 12 gives them: 10.6 dB of conversion loss and a further 0.3 dB of compression.
      const m = r.nodes.find((n) => n.id === 'mixer'), squeeze = m.gainDb - (summarize(m).carrier.dbm - r.params.rfDbm);
      assert.equal(t(-m.gainDb), '10.6'); assert.equal(t(squeeze), '0.3'); assert.match(STEPS.find((x) => x.id === 'lodrive').after, /conversion loss rose from 6\.9 dB to 10\.6 dB/);
      const on = run('bench', 6, { filtersOn: true }).nodes.find((n) => n.id === 'mixer'); assert.equal(t(-on.gainDb), '10.6', 'the Output filter stays out of the number');
      // With Filters in circuit off the readouts equal the mixer's own gains, and with the filters on the text keeps the mixer's wording.
      assert.equal(r.params.filtersOn, false); assert.equal(t(r.nodes.at(-1).gainDb), t(m.gainDb)); assert.equal(t(r.nodes.at(-1).gainDb - (s.carrier.dbm - r.params.rfDbm)), t(squeeze));
      assert.equal(t(filterSettings(r.scene.stages.find((x) => x.id === 'ifFilter'), r.scene, { ...r.params, filtersOn: true }).lossDb), '0.5', 'the Output filter’s own loss');
      assert.match(renderAt('bench', 6, { filtersOn: true }), /The conversion loss is 10\.6 dB, and the Output filter adds 0\.5 dB more, and a further 0\.3 dB is compression, because/);
      return ['step 12', '−3.0 dBm', `${t(s.carrier.dbm)} dBm`, `reads ${t(m.gainDb)} dB, a conversion loss of ${t(-m.gainDb)} dB`, `${t(squeeze)} dB lower`, `compresses at ${t(r.params.rfDbm)} dBm`, `${say(r.nodes.at(-1).iip3Dbm)} dBm`, '+7 dBm', '6.9 dB', '+15.0 dBm', '+17 dBm']; },
    () => { const r = run('bench', 7), s = outOf(r), wide = outOf(run('bench', 7, { spacingMHz: 5 }));
      assert.equal(r.params.spacingMHz, 1); assert.equal(Math.abs(s.im3.hz - (r.wantedMHz + 0.5) * 1e6), 1e6);
      assert.equal(Math.abs(wide.im3.hz - (r.wantedMHz + 2.5) * 1e6), 5e6);
      return ['step 9', `${t(r.params.rfDbm)} dBm`, '1 MHz', `${t(s.im3Dbc)} dBc`, '5 MHz']; },
    () => { const r = run('bench', 8), s = outOf(r), low = outOf(run('bench', 8, { rfDbm: -20 }));
      assert.ok(Math.abs(s.im3Dbc - low.im3Dbc - 20) < 0.2, 'about 2 dB for each of the 10 dB');
      assert.equal(t(sweep('bench', r.params, 2, 21).oip3), t(s.oip3));
      assert.equal(t(outOf(run('bench', 8, { rfDbm: -15 })).im3Dbc), '−60.0'); // the answer the question asks the learner to predict
      return ['step 10', `${t(r.params.rfDbm)} dBm`, `${t(s.im3Dbc)} dBc`, `${say(s.oip3)} dBm`, '1 dB', '3 dB', '2 dB', '−15 dBm']; },
    () => { const r = run('bench', 9), s = outOf(r), p1 = sweep('bench', r.params, 2, 21).p1dB.pin, top = outOf(run('bench', 9, { rfDbm: 20 }));
      assert.ok(top.carrier.dbm - s.carrier.dbm < 5, 'the 10 dB rise gives far less than 10 dB');
      return ['step 11', `${say(r.params.rfDbm)} dBm`, `${say(r.params.rfDbm + r.nodes.at(-1).gainDb)} dBm`, `${say(s.carrier.dbm)} dBm`, `${say(p1)} dBm`, '1 dB', '+20 dBm', '10 dB']; },
    () => { const r = run('bench', 10), sw = sweep('bench', r.params, 2, 21), gap = sw.p1dB.pin - sw.p1dBTwoTone.pin;
      assert.ok(gap > 10 * Math.log10(2), 'the two tones together stay below the one-tone P1dB');
      // The peak of two equal tones in step is four times one tone's power, and the average twice.
      assert.equal((20 * Math.log10(2)).toFixed(0), '6'); assert.equal((10 * Math.log10(2)).toFixed(0), '3');
      const plots = readFileSync(new URL('../src/plots.js', import.meta.url), 'utf8'); assert.match(plots, /fillText\('P1dB'/); assert.match(plots, /fillText\('2-tone'/);
      return [`${say(sw.p1dB.pin)} dBm`, `${say(sw.p1dBTwoTone.pin)} dBm`, `${t(gap)} dB`, `make ${say(sw.p1dBTwoTone.pin + 10 * Math.log10(2))} dBm`, '6 dB above one tone', '3 dB above one tone', '2-tone dots']; },
    () => { const r = run('bench', 11);
      assert.equal(r.params.filtersOn, true); assert.equal(r.inverted, true); assert.equal(run('bench', 11, { loMHz: 1700, product: 'rfMinusLo' }).inverted, false);
      const f2 = r.nodes[0].products.find((x) => x.label === 'F2').dbm, f1 = r.nodes[0].products.find((x) => x.label === 'F1').dbm; assert.equal(f1 - f2, 6, 'Make F2 6 dB weaker');
      return ['step 13', `${r.params.loMHz} MHz`, `${r.wantedMHz} MHz`, '1700 MHz', 'F2 6 dB weaker']; },
  ],
  groundUp: [
    () => { const r = run('groundUp', 0); return [`${r.params.rfMHz} MHz`, `${r.wantedMHz} MHz`, `${say(outOf(r).carrier.dbm)} dBm`, `${say(r.nodes.at(-1).gainDb)} dB`]; },
    () => { const r = run('groundUp', 1), s = outOf(r); return [`${r.params.loMHz} MHz`, `${say(s.lo.dbm)} dBm`, `${r.params.loMHz - r.params.rfMHz} MHz`, `${s.worst.label} at ${t(Math.abs(s.worstDbc))} dBc`]; },
    () => { const r = run('groundUp', 2), rise = r.params.rfDbm - SCENES.groundUp.defaults.rfDbm;
      assert.ok(r.params.rfDbm > sweep('groundUp', r.params, 4, 21).p1dB.pin, 'past the chain P1dB');
      return [`${rise} dB`, `${t(r.params.rfDbm)} dBm`, `${say(outOf(r).carrier.dbm - r.params.rfDbm)} dB against ${say(r.nodes.at(-1).gainDb)} dB`, `${t(outOf(r).im3Dbc)} dBc`, `back to ${t(SCENES.groundUp.defaults.rfDbm)} dBm`]; },
    () => { const r = run('groundUp', 3); assert.equal(r.inverted, true); assert.equal(r.params.unevenTones, true);
      return [`${r.params.loMHz} MHz`, `${r.wantedMHz} MHz`, `${say(outOf(r).carrier.dbm)} dBm`, 'F2 6 dB weaker']; },
  ],
  satRx: [
    () => { const r = run('satRx', 0); return [`${t(r.params.rfDbm)} dBm`, `${r.params.loMHz} MHz`, `${r.params.rfMHz} MHz`, `${r.wantedMHz} MHz`, `${t(outOf(r).carrier.dbm)} dBm`, `${t(r.nodes.at(-1).nfDb)} dB`]; },
    () => { const r = run('satRx', 1), s = outOf(r);
      assert.equal(s.image.label, 'IMG + LO'); assert.equal(s.worst.label, 'LO');
      // With the Channel filter alone back in circuit, the image is Worst unwanted again, so bypassing the Channel filter is the reason.
      assert.equal(outOf(run('satRx', 1, { filtersOn: true, filters: { inFilter: { on: false }, imageFilter: { on: false } } })).worst.label, 'IMG + LO');
      return [`${t(r.params.imageDbm)} dBm`, `${r.imageMHz} MHz`, `${say(s.imageDbc)} dBc`, `${t(run('satRx', 0).nodes.at(-1).nfDb)} dB to`, `${t(r.nodes.at(-1).nfDb)} dB`]; },
    () => { const r = run('satRx', 2), at = (id) => summarize(r.nodes.find((n) => n.id === id));
      // The Rx band filter already stops the image signal, and the Image filter, after the LNA, takes the image down further.
      for (const id of ['in', 'inFilter', 'lna', 'imageFilter']) assert.equal(at(id).worst.label, 'IMG', id);
      assert.equal(t(at('in').worstDbc - at('inFilter').worstDbc), '80.0', 'the drop the first question asks for'); assert.equal(t(at('inFilter').worstDbc), t(at('lna').worstDbc));
      // The second question: unticking the Image filter alone raises Noise figure, while the Rx band filter keeps the image out of the table.
      const open = run('satRx', 2, { filters: { imageFilter: { on: false } } }), floor = noiseFloorDbm(open.nodes.at(-1), 1e5) - 20;
      assert.equal(t(r.nodes.at(-1).nfDb), '1.5'); assert.equal(t(open.nodes.at(-1).nfDb), '4.5'); assert.ok(outOf(open).image.dbm < floor, 'the image stays out of the table');
      assert.ok(SCENES.satRx.stages.some((x) => x.id === 'imageFilter' && x.type === 'filter'), 'the Filter picker offers the Image filter');
      for (const id of ['filterBox', 'filterPick', 'filterEnabled']) assert.ok(LESSONS.satRx[2].show.includes(id), id);
      assert.ok(at('imageFilter').worstDbc < at('lna').worstDbc - 60); assert.ok(!outOf(r).worst.label.includes('IMG'));
      return [`${t(r.nodes.at(-1).nfDb)} dB`]; },
    () => { const r = run('satRx', 3); assert.equal(r.inverted, true); assert.equal(r.params.unevenTones, true); return [`${r.params.loMHz} MHz`, `${r.wantedMHz} MHz`, 'F2 6 dB weaker']; },
  ],
  satTx: [
    () => [],
    () => { const r = run('satTx', 1), b = amplifierBackoff(r, 'twta'), s = outOf(r);
      const tw = summarize(r.nodes.find((n) => n.id === 'twta')), gap = Math.round(b.iboDb - b.oboDb);
      // OBO is taken at the TWTA chip, so the learner's check, saturated output less both tones there, gives the OBO shown.
      assert.equal(t(b.psatDbm - (tw.carrier.dbm + 10 * Math.log10(2))), t(b.oboDb)); assert.notEqual(t(s.carrier.dbm), t(tw.carrier.dbm));
      return [`${say(b.psatDbm)} dBm for both tones`, `${t(b.iboDb)} dB and ${t(b.oboDb)} dB`, `dropped about ${gap} dB`, `about ${gap} dB smaller`, `${say(tw.carrier.dbm)} dBm`,
        `make ${say(tw.carrier.dbm + 10 * Math.log10(2))} dBm, ${t(b.oboDb)} dB below ${say(b.psatDbm)} dBm`, `${t(tw.im3Dbc)} dBc`]; },
    () => { const r = run('satTx', 2), b = amplifierBackoff(r, 'twta'), s = outOf(r), rise = r.params.rfDbm - SCENES.satTx.defaults.rfDbm;
      assert.equal(rise, 17); assert.equal(lessonParams('satTx', 1).rfDbm, SCENES.satTx.defaults.rfDbm, 'experiment 2 runs at the default level');
      // Near saturation the Try's 5 dB cut moves each tone and the third-order products far less than the bench's 3:1 rule.
      const lo = outOf(run('satTx', 2, { rfDbm: r.params.rfDbm - 5 })), toneFall = s.carrier.dbm - lo.carrier.dbm, imFall = s.im3.dbm - lo.im3.dbm;
      assert.equal(t(toneFall), '1.1'); assert.equal(t(imFall), '6.1'); assert.equal(t(s.carrier.dbm - outOf(run('satTx', 1)).carrier.dbm), '9.8');
      return [`${rise} dB`, 'experiment 2', `only ${t(s.carrier.dbm - outOf(run('satTx', 1)).carrier.dbm)} dB`, `${t(b.iboDb)} dB input`, `${t(b.oboDb)} dB output`, `${say(s.carrier.dbm)} dBm`, `${t(s.im3Dbc)} dBc`, '5 dB', `${t(r.params.rfDbm - 5)} dBm`,
        '3:1', `about ${t(toneFall)} dB`, `about ${t(imFall)} dB, not ${3 * 5} dB`]; },
    () => { const r = run('satTx', 3), b = amplifierBackoff(r, 'twta'), s = outOf(r); return [`${t(r.params.rfDbm)} dBm`, `${say(s.carrier.dbm)} dBm`, `${t(s.im3Dbc)} dBc`, `${t(b.iboDb)} dB input`, `${t(b.oboDb)} dB output`]; },
  ],
  groundDown: [
    () => { const r = run('groundDown', 0), p = r.params;
      assert.equal(r.nodes.at(-1).nfDb.toFixed(1), r.scene.stages[0].nfDb.toFixed(1), 'the LNA’s own figure');
      assert.equal(run('groundDown', 0, { loMHz: 9750 }).wantedMHz, 2750); assert.equal(run('groundDown', 0, { loMHz: 10600 }).wantedMHz, 1900);
      return ['step 14', `${p.loMHz} MHz`, `${t(p.rfDbm)} dBm`, `${p.rfMHz} MHz`, `${t(outOf(r).carrier.dbm)} dBm`, `${r.wantedMHz} MHz`, `${t(r.nodes.at(-1).nfDb)} dB`, '9750 MHz', '10600 MHz', '950 to 2150 MHz']; },
    () => { const r = run('groundDown', 1);
      assert.equal(t(outOf(run('groundDown', 1, { imageDbm: -115 })).imageDbc), '−20.0');
      return ['step 15', `${t(r.params.imageDbm)} dBm`, `${r.imageMHz} MHz`, `${say(outOf(r).imageDbc)} dBc`, `${r.params.rfMHz - r.imageMHz} MHz`, '−20 dBc']; },
    () => { const r = run('groundDown', 2), at = (id) => summarize(r.nodes.find((n) => n.id === id));
      assert.equal(t(at('lna').imageDbc - at('imageFilter').imageDbc), '80.0', 'the drop the question asks for');
      for (const id of ['lna', 'imageFilter']) assert.equal(at(id).worst.label, 'IMG', `Worst unwanted names the image at ${id}`);
      return ['step 15', `${say(at('imageFilter').imageDbc)} dBc`]; },
    () => { const r = run('groundDown', 3);
      assert.equal(r.inverted, true); assert.equal(runScene('groundDown', { ...r.params, loMHz: 4900, holdOutput: false }).wantedMHz, 950);
      return ['step 14', 'F2 6 dB weaker', `${r.params.loMHz} MHz`, '3.7 to 4.2 GHz', `${r.params.rfMHz} MHz`, `${r.wantedMHz} MHz`, `${t(outOf(r).carrier.dbm)} dBm`, `${r.imageMHz} MHz`, '950 MHz']; },
  ],
};
test('the Sat downlink caveat matches the two tube models', () => {
  let im = 0;
  for (let rfDbm = -70; rfDbm <= -36; rfDbm += 0.5) {
    const r = runScene('satTx', { rfDbm }), b = amplifierBackoff(r, 'twta'), d = 10 ** (-b.iboDb / 10);
    if (b.iboDb < 3) continue;
    im = Math.max(im, Math.abs(-summarize(r.nodes[2]).im3Dbc - carrierToImDb(d)));
  }
  assert.ok(im > 1, `the two tubes differ by ${im} dB`); // across normal backoff (IBO 3 dB and more)
  assert.doesNotMatch(rendered('satTx', 1), /Power robbing/); assert.match(rendered('satTx', 2), / Power robbing, linked below, uses a slightly different tube, so the numbers there differ\. Try this yourself: /);
  assert.match(LESSONS.satTx[2].see.text, /Power robbing$/); // the Scenes tab puts the see link in the line below the text
});
test('every number an experiment states is pinned to the model', () => {
  for (const [scene, list] of Object.entries(LESSONS)) list.forEach((_, k) => {
    let text = rendered(scene, k);
    const pins = PINS[scene][k]();
    for (const n of pins) assert.ok(text.includes(n), `${scene} ${k + 1} says ${n}`);
    for (const n of [...pins].sort((a, b) => b.length - a.length)) text = text.split(n).join('');
    assert.doesNotMatch(text.replace(/\b(F1|F2|IP3|P1dB|IBO|OBO)\b/g, ''), /\d/, `${scene} ${k + 1}`);
  });
});

test('one formatter rounds before choosing the sign, and shows a bad value as a dash', () => {
  assert.equal(fmt(-0.04), '0.0'); assert.equal(fmt(0.04), '0.0'); assert.equal(fmt(-0.06), '−0.1'); assert.equal(fmt(-12.44), '−12.4');
  assert.equal(fmt(-0.004, 2), '0.00'); assert.equal(fmt(-0.4, 0), '0'); assert.equal(fmt(NaN), '—');
  assert.equal('num' in lessons, false); // the page and the experiments use fmt
});
test('the page puts a + on a positive dBc in the Products table and in Worst unwanted', () => {
  assert.deepEqual([0.04, 0.06, 12.3, 0, -0.06, -12.3, NaN, null].map(plus), ['', '+', '+', '', '', '', '', '']); // rounds before the sign, as fmt does
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes("import { fmt, plus } from './site/format.js';"), 'the page uses the shared helper');
  assert.ok(main.includes("plus(x.dbm - ref) + fmt(x.dbm - ref)"), 'Products table'); assert.ok(main.includes('${plus(s.worstDbc)}${dbText(s.worstDbc'), 'Worst unwanted');
});
test('a changed LO picks the difference product that exists before the run', () => {
  const p = { ...lessonParams('bench', 11), loMHz: 1700 }, fixed = { ...p, product: fixProduct(SCENES.bench, p) };
  assert.equal(p.product, 'loMinusRf'); assert.equal(fixed.product, 'rfMinusLo');
  const r = runScene('bench', fixed);
  assert.match(textOf(LESSONS.bench[11], { r, s: summarize(r.nodes.at(-1)), node: r.nodes.at(-1) }), new RegExp(PRODUCTS.rfMinusLo));
  assert.equal(fixProduct(SCENES.bench, { ...p, product: 'sum' }), 'sum'); assert.equal(fixProduct(SCENES.bench, { ...p, loMHz: p.rfMHz }), 'loMinusRf');
});
test('Ground down 2 points to the row that holds the answer', () => {
  const r = run('groundDown', 1);
  assert.ok(r.nodes.at(-1).products.some((x) => x.label === 'LO − IMG'));
  assert.match(rendered('groundDown', 1), /Which Image level brings the image down to −20 dBc\? Read the LO − IMG row in the Products at this point box\.$/);
});
test('the experiments use only words Learn teaches', () => {
  const all = Object.keys(LESSONS).flatMap((scene) => LESSONS[scene].map((_, k) => rendered(scene, k))).join(' ');
  assert.doesNotMatch(all, /diode ring|even-order|odd-order|cubic limit|sideband/);
  const b6 = rendered('bench', 5);
  assert.doesNotMatch(b6, /order|port|harmonic/); assert.match(b6, /balances both the LO input and the RF input, so the F1 row drops too, to −[0-9.]+ dBc\. The LO currents cancel, so the LO row of the Products at this point box reads/);
  assert.match(b6, /such as the 2·LO − F1 the Single-ended mixer showed.*a square wave, a signal that snaps between two levels, which carries only odd multiples of the LO\. Balance cannot cancel those, so 3·LO − F1 remains/);
  assert.match(rendered('bench', 10), /^The two tones drift in and out of step\. When the tones are in step, the tones’ voltages add, so the peak power is 6 dB above one tone, while the average power is 3 dB above one tone\. Those peaks reach the mixer’s limit sooner than one steady tone does\. Find the P1dB and 2-tone dots in the Output against input box\./);
  assert.doesNotMatch(rendered('bench', 10), /4\.8|total/);
  assert.match(rendered('bench', 10), /Find the P1dB and 2-tone dots in the Output against input box\. In the Measured at this point box, Input P1dB, one tone, reads \+[0-9.]+ dBm, and Input P1dB, two tones, reads \+[0-9.]+ dBm per tone, [0-9.]+ dB lower\. Both tones together make \+[0-9.]+ dBm, still below the one-tone P1dB\. So in a two-tone test the peaks, not the average power, cause the compression\.$/);
  assert.match(rendered('groundUp', 1), /and the other products, LO − F1 and LO − F2, near 11850 MHz/); assert.match(rendered('groundUp', 1), /radiate outside the uplink band/);
});
test('the clarity review pointers and wording stay', () => {
  assert.match(rendered('bench', 1), /Normally the LO stays put and the output moves when you pick another product\. Keep output frequency, in the Mixer box, holds the IF still and moves the LO instead\./);
  assert.match(rendered('bench', 1), /because the band the Output filter passes is wide enough for that spur too\./);
  assert.match(rendered('bench', 3), /Worst unwanted, in the Measured at this point box, reads the image at /);
  assert.match(rendered('bench', 7), /Set Tone spacing to 5 MHz, then press Around carrier, in the Spectrum box, to see both products\./);
  assert.match(rendered('bench', 8), /what do you predict Third-order IM reads at −15 dBm per tone\? Set Level per tone, in the Signal box, to −15 dBm to check\.$/);
  assert.match(rendered('groundUp', 1), /the LO leakage at [0-9.]+ MHz, in the LO row of the Products at this point box, here /);
  assert.match(rendered('groundUp', 2), /Actual gain, in the Measured at this point box, reads .* dB of Small-signal gain\..*so the intermodulation, not the HPA’s maximum output, limits how hard the uplink can be driven\. Try this yourself: lower Level per tone, in the Signal box, back to −30\.0 dBm\. How close does Actual gain come to Small-signal gain\?$/);
  for (const [scene, k] of [['groundUp', 3], ['satRx', 3]]) assert.match(rendered(scene, k), /F2, the weaker tone, sits above F1 at the input and below F1 at the output\./, `${scene} ${k + 1}`);
  for (const [scene, k] of [['bench', 11], ['groundUp', 3], ['satRx', 3], ['groundDown', 3]]) assert.match(rendered(scene, k), /The setup turned on Make F2 6 dB weaker, in the Signal box, so F2 shows which way the spectrum faces\./, `${scene} ${k + 1}`);
  for (const [scene, k] of [['groundUp', 3], ['satRx', 3], ['groundDown', 3]]) assert.match(renderAt(scene, k, { unevenTones: false }), /Turn Make F2 6 dB weaker back on, in the Signal box, to tell F2 from F1\./, `${scene} ${k + 1}`);
  assert.match(rendered('groundDown', 3), /Spectrum, in the Measured at this point box, reads Inverted/); assert.doesNotMatch(rendered('groundDown', 3), /now with two tones/);
  assert.match(rendered('bench', 4), /Which spur takes over as Worst unwanted once the LO line drops\? Balance does not remove the mixer’s other main product, which only the Output filter would\.$/);
  for (const [scene, k, name] of [['bench', 2, 'Worst unwanted'], ['bench', 8, 'Output IP3'], ['bench', 9, 'Input P1dB, one tone'], ['groundUp', 1, 'Worst unwanted'], ['groundUp', 2, 'Third-order IM'], ['groundDown', 0, 'Noise figure'], ['satTx', 3, 'Third-order IM']])
    assert.ok(rendered(scene, k).includes(`${name}, in the Measured at this point box, reads`), `${scene} ${k + 1} ${name}`);
  assert.match(rendered('satRx', 1), /in the IMG \+ LO row of the Products at this point box.*Worst unwanted, in the Measured at this point box, shows the LO leakage instead, because the Channel filter is bypassed too\./);
  assert.match(rendered('satTx', 0), /than Satellite receive ended/);
  assert.match(rendered('satTx', 1), /^Input backoff, IBO, and output backoff, OBO, .*where the output is \+52\.0 dBm for both tones together\..*At saturation the tube’s gain has already dropped about 6 dB\. So well below saturation, OBO is about 6 dB smaller than IBO\. At the TWTA chip each tone reads \+[0-9.]+ dBm, so both tones make /);
  assert.match(renderAt('satTx', 1, { rfDbm: 20 }), /The tube is driven 14\.7 dB past saturation, so intermodulation is high\./); assert.ok(renderAt('satTx', 1, { rfDbm: -130 }).endsWith('so Third-order IM reads no value.'));
  assert.match(rendered('groundDown', 0), /Read the new output in the F1 − LO row of the Products at this point box\. Which LO/);
  assert.match(rendered('groundDown', 3), /then press Around carrier, in the Spectrum box, to find the new output\.$/);
  assert.match(rendered('bench', 3), /then press Around carrier, in the Spectrum box, which centers a narrow view on the wanted product\.$/);
  assert.match(rendered('bench', 11), /Click RF in, then Output filter, in the Signal chain box, to compare\./); assert.match(rendered('bench', 11), /below F1 at the Output filter\. There, Spectrum, in the Measured/);
  assert.match(rendered('satRx', 1), /With an LO this low, the image is not a mirror across the LO\. The image is the signal whose sum with the LO lands on the carrier, as the Frequency plan and image box shows\./);
  assert.equal(rendered('satRx', 2), 'With Filters in circuit back on, the image leaves the table in the Products at this point box. The Image filter sits after the LNA, so the Image filter also stops the LNA’s own noise at the image frequency. Try this yourself: click Uplink, then Rx band filter, in the Signal chain box, and read Worst unwanted at each chip. How many dB does the Rx band filter take off the image? Then click Channel filter, pick Image filter in the Filter response box, untick This filter in circuit, and watch Noise figure, in the Measured at this point box. How much does Noise figure rise from 1.5 dB?');
  assert.equal(rendered('satRx', 2).split('Noise figure, in the Measured').length, 2, 'Noise figure is located once');
  assert.match(rendered('satRx', 3), /A carrier above the channel center on the uplink lands below the channel center on the downlink, so the ground station sets the modem’s spectral inversion to match\.$/);
  assert.match(rendered('satTx', 0), /The beam’s power caps/);
  assert.match(rendered('satTx', 1), /TWTA input backoff and TWTA output backoff, in the Measured at this point box, show /);
  assert.match(rendered('groundDown', 2), /At the Image filter chip, Worst unwanted, in the Measured at this point box, reads the image at −70\.0 dBc\./);
  assert.match(rendered('groundDown', 2), /click the LNA chip, then the Image filter chip, in the Signal chain box, and read Worst unwanted at each chip\. How far/);
});
// A reading only renders when it exists: every option flipped on every experiment. The dash is what db() prints for a missing value, not the minus in "F1 − LO".
test('every experiment reads clean with each option flipped', () => {
  for (const [scene, list] of Object.entries(LESSONS)) list.forEach((_, k) => {
    const p = lessonParams(scene, k);
    // Each yes/no option flipped, the slider near the bottom of Level per tone, every Mixer type, and every Wanted product the page offers.
    // As the page does: with Keep output frequency on, a product is offered when an LO exists for it, and the LO moves there.
    const out = runScene(scene, p).wantedMHz, offered = SCENES[scene].noLo ? [] : Object.keys(PRODUCTS).flatMap((product) => p.holdOutput
      ? (loForProduct(product, p.rfMHz, out) === null ? [] : [{ product, loMHz: loForProduct(product, p.rfMHz, out) }])
      : ((product === 'sum' ? p.rfMHz + p.loMHz : product === 'rfMinusLo' ? p.rfMHz - p.loMHz : p.loMHz - p.rfMHz) > 0 ? [{ product }] : []));
    const changes = [{}, ...['twoTone', 'unevenTones', 'imageOn', 'filtersOn', 'holdOutput'].map((key) => ({ [key]: !p[key] })), { rfDbm: -120 },
      ...['single', 'balanced', 'double'].map((mixerType) => ({ mixerType })), ...offered, ...(scene === 'satTx' && k === 1 ? [{ rfDbm: -130 }, { rfDbm: 20 }] : []),
      ...(LESSONS[scene][k].show.includes('rfDbm') ? [{ rfDbm: -130 }, { rfDbm: 20 }] : [])]; // both ends of the Level per tone slider
    for (const change of changes) {
      const t = renderTry(scene, k, change), at = `${scene} ${k + 1} ${JSON.stringify(change)}`;
      assert.doesNotMatch(t, /undefined|NaN|[–—]/, at); assert.ok(t.length <= 600, `${at}: ${t.length}`); assert.deepEqual(learnerTextFaults(t), [], at);
    }
  });
});
test('stray states: no image row without an image, and no weaker-tone sentence without a weaker F2', () => {
  const k = (scene, title) => LESSONS[scene].findIndex((l) => l.title === title);
  const img = k('satRx', 'Image on the satellite');
  assert.match(renderAt('satRx', img, {}), /in the IMG \+ LO row of the Products at this point box/);
  assert.match(renderAt('satRx', img, { imageOn: false }), /^With Signal at the image frequency cleared, no image signal converts onto the carrier\. With an LO this low/);
  const on = renderAt('satRx', img, { filtersOn: true });
  assert.match(on, /^Filters in circuit is on, so the Rx band filter stops the image signal\. With an LO this low/); assert.match(on, / Turn Filters in circuit off, in the Options box, to see the image land on the carrier\.$/); assert.doesNotMatch(on, /rises from|^With Filters in circuit off/);
  for (const [scene, title] of [['groundUp', 'A high-side upconverter'], ['satRx', 'Another translation plan']]) {
    const i = k(scene, title);
    assert.match(renderAt(scene, i, { twoTone: true, unevenTones: true }), /F2, the weaker tone, sits above F1 at the input/, title);
    assert.doesNotMatch(renderAt(scene, i, { unevenTones: false }), /the weaker tone/, title);
    assert.doesNotMatch(renderAt(scene, i, { twoTone: false }), /the weaker tone/, title);
  }
  // Bench 6 describes the Double-balanced mixer's drop only while that mixer is chosen, and reads the chosen mixer's rows otherwise.
  assert.match(rendered('bench', 5), /so the F1 row drops too, to .* dBc\. The LO currents cancel/);
  for (const mixerType of ['single', 'balanced']) {
    const t = renderAt('bench', 5, { mixerType }), r = run('bench', 5, { mixerType }), s = summarize(r.nodes.at(-1));
    assert.doesNotMatch(t, /drops too|The LO currents cancel|here −/, mixerType);
    assert.ok(t.includes(`the LO row of the Products at this point box reads ${fmt(s.loDbc).replace(/^(?!−)/, '+')} dBc`), t);
  }
  // Bench 12 names only the options that are off.
  assert.match(renderAt('bench', 11, { twoTone: false }), /Turn Two tones back on, in the Signal box, to tell F2 from F1\./);
  assert.match(renderAt('bench', 11, { unevenTones: false }), /Turn Make F2 6 dB weaker back on, in the Signal box, to tell F2 from F1\./);
  assert.match(renderAt('bench', 11, { twoTone: false, unevenTones: false }), /Turn Two tones and Make F2 6 dB weaker back on, in the Signal box/);
});
