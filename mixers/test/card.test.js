import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LESSONS, lessonParams } from '../src/lessons.js';
import { runScene, SCENES, summarize, sweep } from '../src/model.js';
import { SITE_LESSONS, stepText } from '../src/site/lessons.js';
import { STEPS, shownRows } from '../src/steps.js';
import { ROW_NAMES } from '../src/rownames.js';
import { namedRows } from '../../lib/learn.js';
import { splitText } from '../../lib/refs.js';
import { learnerTextFaults } from '../../lib/learner-text.js';

// The text card: experiments and site steps split into parts, and every control, readout and column a text names.
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replaceAll('\r', '');
const html = read('../index.html'), main = read('../src/main.js'), ui = read('../src/site/ui.js');
const SCROLL = /\bscroll(s|ing)? (down|up|back|right|left)\b|\bscroll the\b/i;
const PARTS = ['what', 'do', 'after'];

// Each experiment's parts as the Scenes tab writes them at the experiment's own setup, or after a change to that setup.
const partsAt = (scene, k, change = {}) => {
  const params = { ...lessonParams(scene, k), ...change }, r = runScene(scene, params), out = r.nodes.at(-1);
  const ctx = { r, s: summarize(out), node: out, get slope() { return sweep(scene, params, r.nodes.length - 1, 21); } }; // the sweep is slow, and few experiments read it
  return Object.fromEntries(PARTS.filter((p) => LESSONS[scene][k][p]).map((p) => [p, LESSONS[scene][k][p](ctx)]));
};
const EXPERIMENTS = Object.entries(LESSONS).flatMap(([scene, list]) => list.map((l, k) => ({ at: `${scene} ${k + 1}`, scene, k, l, parts: partsAt(scene, k) })));
const SITE = SITE_LESSONS.map((l, i) => ({ at: `site ${i + 1}`, l, parts: stepText(i) }));
const FLIPS = ['twoTone', 'filtersOn', 'imageOn', 'unevenTones'];
const joined = (parts) => PARTS.map((p) => parts[p]).filter(Boolean).join(' ');
const refs = (text, rows) => splitText(text, { names: ROW_NAMES, flags: '', allow: new Set(rows) }).filter((p) => p.row);

test('every experiment has the parts shape and no single text', () => {
  for (const { at, l, parts } of EXPERIMENTS) {
    assert.equal(l.text, undefined, at);
    assert.ok(typeof l.what === 'function' && parts.what.length, `${at}.what`);
    for (const p of ['do', 'after']) if (p in l) assert.equal(typeof l[p], 'function', `${at}.${p}`);
  }
  const has = (p) => EXPERIMENTS.filter(({ parts }) => parts[p]).map(({ at }) => at);
  // The rest only describe the screen, so their card has no Do.
  assert.deepEqual(EXPERIMENTS.map(({ at }) => at).filter((at) => !has('do').includes(at)), ['groundUp 2', 'groundUp 4', 'satRx 1', 'satRx 2', 'satRx 4', 'satTx 2', 'satTx 4']);
  assert.deepEqual(has('after'), ['bench 5', 'bench 11', 'satTx 3']);
});

test('what the learner is told to turn back on sits in the Do', () => {
  for (const { at, scene, k } of EXPERIMENTS) for (const key of FLIPS) {
    const { what, do: todo = '' } = partsAt(scene, k, { [key]: !lessonParams(scene, k)[key] });
    assert.doesNotMatch(what, /\b(Turn|Try this yourself|Click|Hover)\b/, `${at} ${key}`);
    assert.doesNotMatch(`${what}|${todo}`, / {2}| \|/, `${at} ${key}`);
  }
  assert.equal(partsAt('satTx', 3, { twoTone: false }).do, 'Turn Two tones back on, in the Signal box.');
  assert.match(partsAt('groundUp', 2, { twoTone: false }).do, /^Turn Two tones back on, in the Signal box\. Try this yourself: /);
  assert.equal(partsAt('groundUp', 1, { filtersOn: true }).do, 'Turn Filters in circuit off, in the Options box, to see what the HPA would amplify.');
});

test('Bench 11 keeps its three parts while the plot measures, so the finished plot does not count as a new part', () => {
  const l = LESSONS.bench[10], params = lessonParams('bench', 10), r = runScene('bench', params), out = r.nodes.at(-1);
  const ctx = { r, s: summarize(out), node: out, slope: null };
  for (const p of PARTS) assert.ok(l[p](ctx), p);
  assert.equal(l.what(ctx), partsAt('bench', 10).what);
  assert.equal(l.do(ctx), partsAt('bench', 10).do);
  assert.equal(l.after(ctx), 'The Output against input box marks both compression points once the plot has measured.');
  // At the RF in test point no stage compresses, so the finished plot has no dots for the Do to name.
  const atInput = { ...ctx, slope: sweep('bench', params, 0, 21) };
  assert.deepEqual([atInput.slope.p1dB, atInput.slope.p1dBTwoTone, l.do(atInput), l.after(atInput)], [null, null, '', 'This setup has no compression to measure.']);
});

test('every part keeps the text rules, the length caps and no scroll hint', () => {
  for (const { at, parts } of [...EXPERIMENTS, ...SITE, ...STEPS.map((s) => ({ at: s.id, parts: s }))]) for (const p of PARTS) {
    const t = parts[p];
    if (!t) continue;
    assert.deepEqual(learnerTextFaults(t), [], `${at}.${p}`);
    assert.ok(t.length <= 600, `${at}.${p} is ${t.length} characters`);
    assert.doesNotMatch(t, SCROLL, `${at}.${p}`);
  }
  // Learn's and the C-band site's parts were written before this card. The run ledger lists the steps past 700.
  for (const { at, parts } of EXPERIMENTS) assert.ok(parts.what.length + (parts.do ?? '').length <= 700, `${at}: What's happening plus Do`);
});

test('each show list holds row names, and every row the text names, so no control the text uses stays plain', () => {
  for (const { at, scene, k, l, parts } of [...EXPERIMENTS, ...SITE]) {
    for (const row of l.show) assert.ok(ROW_NAMES[row], `${at}: ${row}`);
    assert.ok(refs(joined(parts), l.show).length, `${at} has references`);
    // The live text names more once an option changes, such as Two tones back on.
    const text = [parts, ...(scene ? FLIPS.map((key) => partsAt(scene, k, { [key]: !lessonParams(scene, k)[key] })) : [])].map(joined).join(' ');
    // Only rows this page holds: the chips of the scene, and the site's own rows on the site.
    const chips = scene ? ['input', ...SCENES[scene].stages.map((x) => x.id)] : [];
    const here = (row) => (scene ? (row.startsWith('chain:') ? chips.includes(row.slice(6)) : html.slice(0, html.indexOf('id="siteBox"')).includes(`data-row="${row}"`) || row.startsWith('legend:')) : /^(site|panel:|col:|prod:|field:|tab:)/.test(row));
    const named = [...new Set(refs(text, Object.keys(ROW_NAMES).filter(here)).map((p) => p.row))];
    assert.deepEqual(named.filter((row) => !l.show.includes(row)), [], at);
  }
});

test('two names for two controls point at two rows', () => {
  const rowsIn = (text, rows) => refs(text, rows).map((p) => [p.row, p.text]);
  const step = (id) => STEPS.findIndex((s) => s.id === id), learn = (id, p) => rowsIn(STEPS[step(id)][p], shownRows(STEPS, step(id)));
  // Third-order IM and Wanted are each a legend entry and a Measured row.
  assert.ok(learn('twotone', 'what').some(([r, t]) => r === 'legend:im3' && t === 'Third-order IM'));
  assert.ok(learn('twotone', 'do').some(([r, t]) => r === 'mIm3' && t === 'Third-order IM'));
  assert.ok(learn('loss', 'what').some(([r, t]) => r === 'legend:wanted' && t === 'Wanted') && learn('loss', 'what').some(([r]) => r === 'mCarrier'));
  // Spectrum is a readout and a box.
  assert.ok(learn('highside', 'what').some(([r, t]) => r === 'mSense' && t === 'Spectrum') && learn('highside', 'do').some(([r]) => r === 'specBox'));
  assert.ok(learn('lnb', 'do').some(([r, t]) => r === 'chain:input' && t === 'Feed chip') && learn('lnb', 'do').some(([r, t]) => r === 'chain:ifAmp' && t === 'IF amp chip'));
  // The prose "Two tones at 1200 MHz" is not the Two tones checkbox.
  assert.ok(!learn('buc', 'what').some(([r]) => r === 'twoTone'));
  // Filter response controls, and the list where the learner picks the Image filter.
  const b3 = refs(joined(partsAt('bench', 2)), LESSONS.bench[2].show).map((p) => p.row);
  for (const row of ['filterBox', 'filterCenter', 'filterBw', 'filterPoles', 'filterLoss']) assert.ok(b3.includes(row), row);
  const s3 = rowsIn(partsAt('satRx', 2).do, LESSONS.satRx[2].show);
  assert.deepEqual(s3.filter(([, t]) => t === 'Image filter'), [['filterPick', 'Image filter']]);
  assert.equal(rowsIn(partsAt('satRx', 2).what, LESSONS.satRx[2].show).filter(([r]) => r === 'chain:imageFilter').length, 2, 'elsewhere Image filter is the chip');
  // "a line at the LO frequency" is a place on the plot, not the field.
  assert.ok(!learn('leakage', 'what').some(([r]) => r === 'loMHz') && learn('sumdiff', 'do').some(([r]) => r === 'loMHz'));
  // One panel shows whichever stage is open, so each panel name has the row of its own stage.
  assert.match(ui, /box\.dataset\.row = `panel:\$\{S\.stage\}`/);
  assert.ok(refs(SITE[1].parts.do, SITE[1].l.show).some((p) => p.row === 'panel:dc' && p.text === 'Downconverter panel'));
  assert.ok(refs(SITE[2].parts.what, SITE[2].l.show).some((p) => p.row === 'panel:pre' && p.text === 'Pre-filter panel'));
  assert.ok(s3.some(([r]) => r === 'filterEnabled') && s3.some(([r]) => r === 'chain:imux') && s3.some(([r]) => r === 'chain:inFilter'));
});

test('LNA and HPA are references where they name the chip, and glossary links where they mean the kind of amplifier', () => {
  const rowsIn = (text, rows) => refs(text, rows).filter((p) => /^chain:(lna|hpa)$/.test(p.row)).map((p) => p.text);
  const at = (scene, k) => rowsIn(joined(partsAt(scene, k)), LESSONS[scene][k].show), step = (id) => { const i = STEPS.findIndex((s) => s.id === id); return rowsIn(joined(STEPS[i]), shownRows(STEPS, i)); };
  assert.deepEqual([step('lnb'), step('buc')], [['LNA', 'LNA', 'LNA', 'LNA'], ['HPA chip', 'HPA', 'HPA']]);
  for (const [scene, k, words] of [['groundUp', 0, ['HPA', 'HPA']], ['groundUp', 1, ['HPA', 'HPA']], ['groundUp', 2, ['HPA', 'HPA']], ['satRx', 0, ['LNA', 'LNA']], ['satRx', 2, ['LNA', 'LNA']], ['groundDown', 0, ['LNA', 'LNA']], ['groundDown', 2, ['LNA', 'LNA chip']]])
    assert.deepEqual(at(scene, k), words, `${scene} ${k + 1}`);
  // "TWTA, is the satellite’s HPA" and "waste HPA power" name no chip.
  const terms = (text, rows) => splitText(text, { names: ROW_NAMES, flags: '', allow: new Set(rows) }).filter((p) => p.term).map((p) => p.term);
  assert.ok(terms(partsAt('satTx', 0).what, LESSONS.satTx[0].show).includes('HPA') && terms(partsAt('groundUp', 1).what, LESSONS.groundUp[1].show).includes('HPA'));
});

test('every Carriers and Products column a site step names has its own header row', () => {
  const s1 = refs(SITE[0].parts.do, SITE[0].l.show).map((p) => p.row);
  assert.deepEqual(s1, ['siteCarrierBox', 'col:cn', 'col:need', 'col:margin', 'col:state', 'col:i']);
  assert.ok(refs(SITE[4].parts.do, SITE[4].l.show).some((p) => p.row === 'col:outage'));
  assert.ok(refs(SITE[6].parts.do, SITE[6].l.show).some((p) => p.row === 'col:main' && p.text === 'Main-beam pulse column'));
  assert.ok(refs(SITE[6].parts.do, SITE[6].l.show).some((p) => p.row === 'tab:main' && p.text === 'Main-beam pulse tab'));
  for (const row of Object.keys(ROW_NAMES).filter((r) => r.startsWith('col:'))) assert.ok(ui.includes(`'${row}'`), row);
  assert.match(html, /<th data-row="prod:if">IF \(MHz\)<\/th>/);
  // C/(N+I) keeps its glossary link where the text explains the term.
  assert.ok(splitText(SITE[0].parts.what, { names: ROW_NAMES, flags: '', allow: new Set(SITE[0].l.show) }).some((p) => p.term === 'C/(N+I)'));
});

test('Learn and Scenes share one pinned right column, with the readouts scrolling under the card', () => {
  assert.doesNotMatch(html, /id="lessonRow"|What happened|Restart step/);
  const col = html.match(/<div class="pinCol" id="rightCol">([^]*?)<\/main>/)?.[1] ?? '';
  const order = ['class="tcard" id="learnBox"', 'id="lTitle"', 'id="lWhat"', 'id="lDo"', 'id="lAfterBox" hidden', 'id="lFoot"', 'id="lRestart"', 'id="lBack"', 'id="lNext"',
    'class="tcard" id="lessonBox" data-row="lessonBox"', 'id="lessonTitle"', 'id="lessonText"', 'id="lessonChanged"', 'id="lessonRestart"', 'id="lessonBack"', 'id="lessonPos"', 'id="lessonNext"',
    'class="pinUnder"', 'id="measuredBox"', 'id="slopeBox"'];
  const at = order.map((s) => col.indexOf(s));
  assert.ok(at.every((x, i) => x >= 0 && (!i || x > at[i - 1])), `order ${at}`);
});

test('the C-band site card keeps its place and gets the parts and the one navigation order', () => {
  const card = html.match(/<div class="siteCol">\s*<div class="tcard" id="siteLessonBox">([^]*?)<section id="siteChainBox"/)?.[1] ?? '';
  const at = ['id="siteLessonTitle"', 'id="siteLessonText"', 'id="siteLessonChanged"', 'class="tcard-nav"', 'id="siteLessonRestart"', 'id="siteLessonBack"', 'id="siteLessonPos"', 'id="siteLessonNext"'].map((s) => card.indexOf(s));
  assert.ok(at.every((x, i) => x >= 0 && (!i || x > at[i - 1])), `order ${at}`);
});

test('the tabs follow the lab name', () => assert.match(html, /<h1>Mixer Lab<\/h1>\s*<div id="tabs"/));

test('a step opens its references once, and no render function does', () => {
  const body = (src, name) => src.match(new RegExp(`\\n( *)function ${name}\\([^)]*\\) \\{([^]*?)\\n\\1\\}`))[2];
  for (const src of [main, ui]) assert.doesNotMatch(src, /spotlight/);
  for (const [src, name] of [[main, 'renderLesson'], [main, 'render'], [ui, 'renderLesson'], [ui, 'render']]) assert.doesNotMatch(body(src, name), /suite\.open/, name);
  for (const [src, name] of [[main, 'applyLesson'], [main, 'enterScenes'], [ui, 'applyLesson']]) assert.match(body(src, name), /suite\.open\(/, name);
  assert.match(main, /opening: \(\) => suite\.open\(null\)/);
  assert.match(main, /names: ROW_NAMES, nameFlags: '' \}\)/);
  // A row that appears during a Learn step, such as Image level, becomes a reference then.
  assert.match(body(main, 'render'), /suite\.refresh\(\)/);
  // Notes inside the tables and cards explain terms. Only the text card points at the screen.
  for (const call of ui.match(/suite\.text\([^;]*;/g)) assert.match(call, /, false\);$/, call);
});

test('while the plot measures again, the card keeps the last finished measurement, so a Do that does not apply never flashes back', () => {
  const body = (src, name) => src.match(new RegExp(`\\n( *)function ${name}\\([^)]*\\) \\{([^]*?)\\n\\1\\}`))[2];
  assert.match(body(main, 'renderLesson'), /slope: S\.slope \?\? S\.measured/);
  assert.match(body(main, 'scheduleSlope'), /S\.slope = S\.measured = sweep\(/);
  for (const name of ['applyLesson', 'show']) assert.match(body(main, name), /S\.measured = null;/, `${name}: another experiment or tab starts in the waiting state`);
});
