import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { drawConstellation } from '../../lib/constellation.js';
import { CHOICES, KIND_NAMES, SLIDERS } from '../src/controls.js';
import { CASES, evaluate, liveState } from '../src/model.js';
import { drawTrace, traceLabels } from '../src/plots.js';
import { marginText, num, sandboxParts, sign, siteCell, SITE_ROWS } from '../src/readouts.js';
import { TABS } from '../src/address.js';
import { lessonParams } from '../src/lessons.js';
import { fullSetup, shownRows, STEPS } from '../src/steps.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html'), main = read('../src/main.js');
globalThis.window = { devicePixelRatio: 1 };

test('the header subtitle names the lab\'s three parts', () => {
  assert.match(html, /<span>What interference does to a satellite link, how to tell the causes apart, and how operators respond<\/span>/);
});

// At 375 px the state cells, such as "Reacquiring, −3.8 dB", and the long row names held the table at 407 px, so on a phone every Site comparison cell wraps.
test('on a phone the Site comparison cells wrap, so the table fits the screen', () => {
  const phone = html.match(/@media \(max-width:720px\) \{([^\n]*)\}/)[1];
  assert.match(phone, /#siteBox th, #siteBox td \{ white-space:normal; padding:3px 2px; \}/);
});

// A canvas whose context logs the name of every call.
const fake = (w, h, log) => {
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => { log.push(k); }) });
  return { clientWidth: w, clientHeight: h, width: 0, height: 0, getContext: () => ctx };
};

// Today's site table, captured from main.js before the rows moved to readouts.js, at t = 0.
// The two planned changes: "Noise floor beside carrier", and the Other carrier cell gains its margin.
const GOLDEN = [
  ['clear', {}, [
    ['Receiver', 'Locked', 'Locked'],
    ['Es/N0', '16.7 dB', '16.7 dB'],
    ['Margin', '6.5 dB', '6.5 dB'],
    ['Beacon level', '0.0 dB', '0.0 dB'],
    ['On opposite pol', 'no leak', 'no leak'],
    ['Carrier change', '0.0 dB', '0.0 dB'],
    ['Noise floor beside carrier', '0.0 dB', '0.0 dB'],
    ['In-carrier N+I', '0.0 dB', '0.0 dB'],
    ['C/N uplink', '22.0 dB', '22.0 dB'],
    ['C/N downlink', '20.0 dB', '20.0 dB'],
    ['C/IM', '22.8 dB', '22.8 dB'],
    ['C/I', '–', '–'],
    ['Other carrier', 'Locked, 6.5 dB', 'Locked, 6.5 dB'],
  ]],
  ['rain', CASES[0].set, [
    ['Receiver', 'Demod locked, FEC failing', 'Locked'],
    ['Es/N0', '4.6 dB', '16.7 dB'],
    ['Margin', '−5.6 dB', '6.5 dB'],
    ['Beacon level', '−11.0 dB', '0.0 dB'],
    ['On opposite pol', 'no leak', 'no leak'],
    ['Carrier change', '−11.0 dB', '0.0 dB'],
    ['Noise floor beside carrier', '+1.5 dB', '0.0 dB'],
    ['In-carrier N+I', '+2.2 dB', '0.0 dB'],
    ['C/N uplink', '22.0 dB', '22.0 dB'],
    ['C/N downlink', '4.7 dB', '20.0 dB'],
    ['C/IM', '22.8 dB', '22.8 dB'],
    ['C/I', '–', '–'],
    ['Other carrier', 'Demod locked, FEC failing, −5.6 dB', 'Locked, 6.5 dB'],
  ]],
  ['mispoint', CASES[1].set, [
    ['Receiver', 'Demod locked, FEC failing', 'Locked'],
    ['Es/N0', '8.6 dB', '16.7 dB'],
    ['Margin', '−1.6 dB', '6.5 dB'],
    ['Beacon level', '−11.0 dB', '0.0 dB'],
    ['On opposite pol', 'no leak', 'no leak'],
    ['Carrier change', '−11.0 dB', '0.0 dB'],
    ['Noise floor beside carrier', '−2.6 dB', '0.0 dB'],
    ['In-carrier N+I', '−1.9 dB', '0.0 dB'],
    ['C/N uplink', '22.0 dB', '22.0 dB'],
    ['C/N downlink', '9.0 dB', '20.0 dB'],
    ['C/IM', '22.8 dB', '22.8 dB'],
    ['C/I', '–', '–'],
    ['Other carrier', 'Demod locked, FEC failing, −1.6 dB', 'Locked, 6.5 dB'],
  ]],
  ['uplinkI', CASES[2].set, [
    ['Receiver', 'Lost', 'Lost'],
    ['Es/N0', '−3.6 dB', '−3.6 dB'],
    ['Margin', '−13.8 dB', '−13.8 dB'],
    ['Beacon level', '0.0 dB', '0.0 dB'],
    ['On opposite pol', 'no leak', 'no leak'],
    ['Carrier change', '−2.3 dB', '−2.3 dB'],
    ['Noise floor beside carrier', '+0.8 dB', '+0.8 dB'],
    ['In-carrier N+I', '+19.2 dB', '+19.2 dB'],
    ['C/N uplink', '22.0 dB', '22.0 dB'],
    ['C/N downlink', '17.8 dB', '17.8 dB'],
    ['C/IM', '15.8 dB', '15.8 dB'],
    ['C/I', '−3.5 dB', '−3.5 dB'],
    ['Other carrier', 'Locked, 2.9 dB', 'Locked, 2.9 dB'],
  ]],
  ['uplinkTone', CASES[3].set, [
    ['Receiver', 'Demod locked, FEC failing', 'Demod locked, FEC failing'],
    ['Es/N0', '5.4 dB', '5.4 dB'],
    ['Margin', '−4.8 dB', '−4.8 dB'],
    ['Beacon level', '0.0 dB', '0.0 dB'],
    ['On opposite pol', 'no leak', 'no leak'],
    ['Carrier change', '−0.4 dB', '−0.4 dB'],
    ['Noise floor beside carrier', '0.0 dB', '0.0 dB'],
    ['In-carrier N+I', '+12.0 dB', '+12.0 dB'],
    ['C/N uplink', '22.0 dB', '22.0 dB'],
    ['C/N downlink', '19.6 dB', '19.6 dB'],
    ['C/IM', '21.8 dB', '21.8 dB'],
    ['C/I', '5.8 dB', '5.8 dB'],
    ['Other carrier', 'Locked, 6.0 dB', 'Locked, 6.0 dB'],
  ]],
  ['sweptI', CASES[4].set, [
    ['Receiver', 'Reacquiring', 'Reacquiring'],
    ['Es/N0', '13.9 dB', '13.9 dB'],
    ['Margin', '3.7 dB', '3.7 dB'],
    ['Beacon level', '0.0 dB', '0.0 dB'],
    ['On opposite pol', 'no leak', 'no leak'],
    ['Carrier change', '−2.5 dB', '−2.5 dB'],
    ['Noise floor beside carrier', '0.0 dB', '0.0 dB'],
    ['In-carrier N+I', '−0.8 dB', '−0.8 dB'],
    ['C/N uplink', '22.0 dB', '22.0 dB'],
    ['C/N downlink', '17.6 dB', '17.6 dB'],
    ['C/IM', '17.8 dB', '17.8 dB'],
    ['C/I', '–', '–'],
    ['Other carrier', 'Locked, 3.7 dB', 'Locked, 3.7 dB'],
  ]],
  ['xpolI', CASES[5].set, [
    ['Receiver', 'Demod locked, FEC failing', 'Demod locked, FEC failing'],
    ['Es/N0', '5.1 dB', '5.1 dB'],
    ['Margin', '−5.1 dB', '−5.1 dB'],
    ['Beacon level', '0.0 dB', '0.0 dB'],
    ['On opposite pol', '+15.0 dB', '+15.0 dB'],
    ['Carrier change', '−0.5 dB', '−0.5 dB'],
    ['Noise floor beside carrier', '+9.2 dB', '+9.2 dB'],
    ['In-carrier N+I', '+12.2 dB', '+12.2 dB'],
    ['C/N uplink', '22.0 dB', '22.0 dB'],
    ['C/N downlink', '19.5 dB', '19.5 dB'],
    ['C/IM', '20.9 dB', '20.9 dB'],
    ['C/I', '5.4 dB', '5.4 dB'],
    ['Other carrier', 'Locked, 5.7 dB', 'Locked, 5.7 dB'],
  ]],
  ['asiI', CASES[6].set, [
    ['Receiver', 'Demod locked, FEC failing', 'Locked'],
    ['Es/N0', '8.2 dB', '16.7 dB'],
    ['Margin', '−2.1 dB', '6.5 dB'],
    ['Beacon level', '−2.0 dB', '0.0 dB'],
    ['On opposite pol', 'no leak', 'no leak'],
    ['Carrier change', '−2.0 dB', '0.0 dB'],
    ['Noise floor beside carrier', '+6.9 dB', '0.0 dB'],
    ['In-carrier N+I', '+7.6 dB', '0.0 dB'],
    ['C/N uplink', '22.0 dB', '22.0 dB'],
    ['C/N downlink', '18.0 dB', '20.0 dB'],
    ['C/IM', '22.8 dB', '22.8 dB'],
    ['C/I', '9.0 dB', '–'],
    ['Other carrier', 'Locked, 5.4 dB', 'Locked, 6.5 dB'],
  ]],
  ['healthy', CASES[7].set, [
    ['Receiver', 'Locked', 'Locked'],
    ['Es/N0', '16.7 dB', '16.7 dB'],
    ['Margin', '6.5 dB', '6.5 dB'],
    ['Beacon level', '0.0 dB', '0.0 dB'],
    ['On opposite pol', 'no leak', 'no leak'],
    ['Carrier change', '0.0 dB', '0.0 dB'],
    ['Noise floor beside carrier', '0.0 dB', '0.0 dB'],
    ['In-carrier N+I', '0.0 dB', '0.0 dB'],
    ['C/N uplink', '22.0 dB', '22.0 dB'],
    ['C/N downlink', '20.0 dB', '20.0 dB'],
    ['C/IM', '22.8 dB', '22.8 dB'],
    ['C/I', '–', '–'],
    ['Other carrier', 'Locked, 6.5 dB', 'Locked, 6.5 dB'],
  ]],
  ['downlinkI', CASES[8].set, [
    ['Receiver', 'Demod locked, FEC failing', 'Locked'],
    ['Es/N0', '5.6 dB', '16.7 dB'],
    ['Margin', '−4.6 dB', '6.5 dB'],
    ['Beacon level', '0.0 dB', '0.0 dB'],
    ['On opposite pol', 'no leak', 'no leak'],
    ['Carrier change', '0.0 dB', '0.0 dB'],
    ['Noise floor beside carrier', '0.0 dB', '0.0 dB'],
    ['In-carrier N+I', '+12.2 dB', '0.0 dB'],
    ['C/N uplink', '22.0 dB', '22.0 dB'],
    ['C/N downlink', '20.0 dB', '20.0 dB'],
    ['C/IM', '22.8 dB', '22.8 dB'],
    ['C/I', '6.0 dB', '–'],
    ['Other carrier', 'Locked, 6.5 dB', 'Locked, 6.5 dB'],
  ]],
  ['overdrive', CASES[9].set, [
    ['Receiver', 'Demod locked, FEC failing', 'Demod locked, FEC failing'],
    ['Es/N0', '8.6 dB', '8.6 dB'],
    ['Margin', '−1.6 dB', '−1.6 dB'],
    ['Beacon level', '0.0 dB', '0.0 dB'],
    ['On opposite pol', 'no leak', 'no leak'],
    ['Carrier change', '+1.9 dB', '+1.9 dB'],
    ['Noise floor beside carrier', '+8.6 dB', '+8.6 dB'],
    ['In-carrier N+I', '+0.8 dB', '+0.8 dB'],
    ['C/N uplink', '22.0 dB', '22.0 dB'],
    ['C/N downlink', '21.9 dB', '21.9 dB'],
    ['C/IM', '9.0 dB', '9.0 dB'],
    ['C/I', '–', '–'],
    ['Other carrier', 'Demod locked, FEC failing, −1.6 dB', 'Demod locked, FEC failing, −1.6 dB'],
  ]],
  ['robbing', CASES[10].set, [
    ['Receiver', 'Demod locked, FEC failing', 'Demod locked, FEC failing'],
    ['Es/N0', '6.0 dB', '6.0 dB'],
    ['Margin', '−4.2 dB', '−4.2 dB'],
    ['Beacon level', '0.0 dB', '0.0 dB'],
    ['On opposite pol', 'no leak', 'no leak'],
    ['Carrier change', '−10.8 dB', '−10.8 dB'],
    ['Noise floor beside carrier', '−0.6 dB', '−0.6 dB'],
    ['In-carrier N+I', '−1.9 dB', '−1.9 dB'],
    ['C/N uplink', '22.0 dB', '22.0 dB'],
    ['C/N downlink', '9.2 dB', '9.2 dB'],
    ['C/IM', '9.0 dB', '9.0 dB'],
    ['C/I', '–', '–'],
    ['Other carrier', 'Demod locked, FEC failing, −4.2 dB', 'Demod locked, FEC failing, −4.2 dB'],
  ]],
];

const ROWS_ON_PAGE = ['carrierBox', 'txBox', 'interfererBox', 'conditionsBox', 'specBox', 'lessonBox', 'signatureBox', 'iqBox', 'siteBox', 'powerBox', 'sourcesBox',
  'carrierMHz', 'modcod', 'iboDb', 'rsMHz', 'trimDb', 'neighborOn', 'alc', 'iOn', 'iKind', 'iPath', 'iSource', 'icDb', 'offsetMHz', 'narrowMHz', 'bwMHz', 'wideMHz',
  'rainDb', 'mispointDb', 'pol', 'iqSite', 'neighborWrap', 'sweep', 'sandboxReset', 'rateNote', 'cwNote', 'pause', 'waterfall', 'iqNote', 'tpNote', 'answers', 'evidence', 'safetyNote'];
test('every planned row is on the page', () => {
  for (const r of ROWS_ON_PAGE) assert.match(html, new RegExp(`data-row="${r}"`), r);
  assert.equal((html.match(/data-row="waterfall"/g) ?? []).length, 1); // one box around the canvas and its label
  for (const id of ['colLeft', 'colCentre']) assert.match(html, new RegExp(`<div class="col" id="${id}">`), id);
});
test('site rows and test-point buttons carry their row names', () => {
  assert.match(main, /\.dataset\.row = .*site:/); assert.match(main, /\.dataset\.row = .*view:/);
  assert.deepEqual(SITE_ROWS.map((r) => r.key), ['receiver', 'es', 'margin', 'beacon', 'opp', 'carrier', 'floor', 'inCarrier', 'cnUp', 'cnDown', 'cim', 'ci', 'other']);
});
test('the slider table matches the page', () => {
  for (const [id, [min, max, step]] of Object.entries(SLIDERS)) assert.match(html, new RegExp(`id="${id}" type="range" min="${min}" max="${max}" step="${step}"`), id);
  assert.equal((html.match(/type="range"/g) ?? []).length, Object.keys(SLIDERS).length);
  const kinds = [...html.match(/<select id="iKind">(.*?)<\/select>/)[1].matchAll(/<option value="(\w+)">(.*?)<\/option>/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(kinds, Object.entries(KIND_NAMES)); assert.deepEqual(CHOICES.iKind, Object.keys(KIND_NAMES));
});
test('the site table keeps today\'s readings, with the two planned changes', () => {
  for (const [name, set, rows] of GOLDEN) { const r = evaluate(set); assert.deepEqual(SITE_ROWS.map((row) => [row.name, siteCell(row, r, 'A', 0, false), siteCell(row, r, 'B', 0, false)]), rows, name); }
});
test('a margin keeps the sign of the margin, and every other row keeps the zero rule', () => {
  assert.equal(marginText(-0.03), '−0.0 dB'); assert.equal(marginText(0.02), '0.0 dB'); assert.equal(marginText(-3.83), '−3.8 dB'); assert.equal(marginText(6.47), '6.5 dB');
  assert.equal(num(-0.03), '0.0 dB'); assert.equal(sign(-0.03, 'dB'), '0.0 dB');
  const r = evaluate({ iboDb: 0 }); // margin −0.026
  assert.equal(siteCell(SITE_ROWS.find((x) => x.key === 'margin'), r, 'A', 0, false), '−0.0 dB');
  assert.match(siteCell(SITE_ROWS.find((x) => x.key === 'other'), r, 'A', 0, false), /, −0\.0 dB$/); assert.match(sandboxParts(r).what, /−0\.0 dB/);
  assert.equal(siteCell(SITE_ROWS.find((x) => x.key === 'other'), evaluate({ neighborOn: false }), 'A', 0, false), 'Off');
});
// Experiment 15's answer: with Enters on at Downlink, the leak is at Site A's receive feed only.
test('the On opposite pol row reads no leak at Site B in experiment 15 with Downlink set', () => {
  const p = lessonParams(14), r = evaluate({ ...p, interferer: { ...p.interferer, path: 'downlink' } }), opp = SITE_ROWS.find((x) => x.key === 'opp');
  assert.deepEqual(['A', 'B'].map((s) => siteCell(opp, r, s, 0, false)), ['+15.0 dB', 'no leak']);
});
// At 1280×900 the right column is 370 px wide, leaving 331 px inside the Site comparison box beside the scrollbar of the area under the card. A 12 px monospace glyph is at most 7.2 px wide, and each cell pads 8 px.
// Cells that cannot wrap held the table at about 413 px, so the page scrolled sideways and clipped Site B ("Locke").
// Learn shows only a few rows, which fit on one line, so the wrap stays out of Learn and Learn rows keep their height.
// The desktop right column is a fixed 370 px from 1181 px up, so the 1280 check covers every width above 1180.
// From 721 to 1180 px the page is one column, checked at its narrowest, 721 px. At 720 px and below the phone test above applies.
// The selectors that set white-space:normal in a stylesheet, one per comma-separated part, comments stripped.
const wrapSelectors = (css) => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .filter((m) => /white-space\s*:\s*normal/.test(m[2])).flatMap((m) => m[1].split(',').map((x) => x.trim()));
const cellSelector = (sel) => /^t[hd]\b/.test(sel.split(/[\s>+~]+/).at(-1)) && (sel.match(/#[\w-]+/g) ?? []).every((id) => id === '#siteBox');
// Does the selector reach a Learn cell in a plain row: a td.Locked in the shown row data-row="site:margin"?
const reachesLearnCell = (sel) => cellSelector(sel) && !sel.includes(':not([data-tab=learn])')
  && [...sel.matchAll(/\[data-row="([^"]*)"\]/g)].every((m) => m[1] === 'site:margin') && [...sel.matchAll(/\[data-tab=(\w+)\]/g)].every((m) => m[1] === 'learn')
  && (sel.match(/\.[\w-]+/g) ?? []).every((c) => c === '.Locked' || c === '.shown');
test('the wrap rules stay out of Learn\'s plain rows, whatever the CSS spacing', () => {
  const desktop = html.slice(html.indexOf('<style>') + 7, html.indexOf('@media (max-width'));
  assert.ok(wrapSelectors(desktop).some((s) => s.includes(':not([data-tab=learn])')));
  for (const css of [desktop, desktop + '#siteBox td { white-space: normal }', desktop.replaceAll('white-space:normal', 'white-space :  normal').replaceAll(', ', ' ,\n  ')]) {
    const bad = wrapSelectors(css).filter(reachesLearnCell);
    assert.deepEqual(bad, css.endsWith('normal }') ? ['#siteBox td'] : [], 'Learn rows stay one line');
  }
});
test('at 1280×900 and at 721 px the Site comparison table fits in every experiment, ticket and Learn step', () => {
  const desktop = html.slice(html.indexOf('<style>') + 7, html.indexOf('@media (max-width'));
  const single = html.slice(html.indexOf('@media (max-width:1180px)'), html.indexOf('</style>'));
  for (const [css, inside, layout] of [[desktop, +html.match(/grid-template-columns:280px minmax\(0,1fr\) (\d+)px/)[1] - 22 - 17, '1280'],
    [desktop + single, 721 - 2 * +single.match(/main \{[^}]*padding:\d+px (\d+)px/)[1] - 22 - 17, '721']]) { // 17 px is a scrollbar: the page's, or the one of the area under the card
    const sels = wrapSelectors(css).filter(cellSelector);
    assert.deepEqual(sels.filter(reachesLearnCell), [], 'Learn rows stay one line');
    const toolWraps = sels.some((s) => s.includes(':not([data-tab=learn])') && s.includes('#siteBox') && s.endsWith('td'));
    // In Learn only the Other carrier cells may wrap: the Other carrier row is the last row, so its wrap moves no other row.
    const otherWraps = sels.some((s) => s.includes('[data-row="site:other"]') && s.endsWith('td'));
    assert.ok(toolWraps && otherWraps, layout); assert.equal(SITE_ROWS.at(-1).key, 'other');
    // td.Demod wraps on every tab.
    const width = (text, wraps) => Math.max(...(wraps || text.startsWith('Demod') ? text.split(' ') : [text]).map((w) => w.length)) * 7.2 + 8;
    const fits = (p, keys, wraps, masked, at) => { for (const t of [0, 1, 2, 3, 4, 5, 6, 7]) {
      const r = evaluate(p, t), rows = SITE_ROWS.filter((row) => keys.includes(row.key)).map((row) => [row.name, siteCell(row, r, 'A', t, masked), siteCell(row, r, 'B', t, masked)]);
      const scroll = [0, 1, 2].reduce((sum, c) => sum + Math.max(...rows.map((row) => width(row[c], wraps || (otherWraps && c > 0 && row[0] === 'Other carrier')))), 0);
      assert.ok(scroll <= inside, `${layout}: ${at} at ${t} s: ${scroll} px > ${inside} px`);
    } };
    const all = SITE_ROWS.map((row) => row.key);
    [...Array(18).keys()].forEach((k) => fits(lessonParams(k), all, toolWraps, false, `experiment ${k + 1}`));
    CASES.forEach((c) => { fits(c.set, all, toolWraps, true, c.id); fits(c.set, all, toolWraps, false, c.id); });
    STEPS.forEach((s, i) => fits(fullSetup(s.setup).p, [...shownRows(STEPS, i)].filter((x) => x.startsWith('site:')).map((x) => x.slice(5)), false, false, `Learn step ${i + 1}`));
  }
});
test('the Experiments tab hides the Symbol rate sliders', () => {
  assert.ok(main.includes("for (const id of ['rsMHz', 'neighborRsMHz']) $(id).closest('label').hidden = S.tab === 'experiments'; // no experiment uses Symbol rate, and moving one changes the quoted readings"));
});
test('Diagnose keeps the other carrier\'s margin hidden until answered', () => {
  assert.equal(siteCell(SITE_ROWS.find((x) => x.key === 'other'), evaluate(CASES[0].set), 'A', 0, true), 'Demod locked, FEC failing');
});
test('the tool tabs keep their names, with the two renames', () => {
  assert.match(html, />Experiments</); assert.match(html, />Diagnose</); assert.doesNotMatch(html, /Guided experiments|Diagnose it</);
  assert.doesNotMatch(main, /Diagnose it/); // the Diagnose box heading matches the tab
  assert.match(html, /<p class="note" id="safetyNote" data-row="safetyNote">SatLab-1 is fictional, and levels are relative to the carrier\. Interfering with satellite communications is illegal\. This simulator is for learning to recognize and resolve it\.<\/p>/);
});
test('the canvases draw nothing on a 0-size canvas', () => {
  const log = []; drawTrace(fake(0, 0, log), { db: new Float64Array(8), lowMHz: -26, highMHz: 26, centerMHz: 12500, topDb: 40, bottomDb: -40, carriers: [], hoverX: null });
  drawConstellation(fake(0, 300, log), { samples: [], ideal: [] }); assert.deepEqual(log.filter((c) => c !== 'setTransform' && c !== 'fillRect'), []);
});
// The power note prints the ALC amount with the text's minus sign, as experiments 12 and 13 quote it.
test('the power note prints the ALC amount with sign()', () => {
  assert.match(main, /ALC is on and applying \$\{sign\(r\.tp\.alcDb, 'dB'\)\} \(range ±15 dB\)\./);
  assert.deepEqual([11, 12].map((k) => sign(evaluate(lessonParams(k)).tp.alcDb, 'dB')), ['−4.2 dB', '+7.4 dB']);
});
test('no code overwrites the class of a row element', () => {
  assert.deepEqual(main.match(/\w+\.className = /g), ['td.className = ']);
});
test('render marks rows before drawing and checks last, and the setup hook never renders', () => {
  const body = main.match(/\nfunction render\(\) \{([\s\S]*?)\n\}/)[1], check = body.lastIndexOf('lesson.check(seen)');
  assert.ok(body.indexOf('markRows()') < body.indexOf('renderIq(')); assert.ok(body.indexOf('markRows()') < body.indexOf('drawFrame('));
  for (const call of ['renderSites(', 'renderPower(', 'renderIq(', 'drawFrame(', 'lesson.render()']) assert.ok(body.lastIndexOf(call) < check, call);
  assert.doesNotMatch(main.match(/\bapply: (.*)/)[1], /render|draw/); assert.match(main.match(/\bbegin: (.*)/)[1], /seen\.clear\(\)/);
});
test('while Learn shows a swept interferer, each frame renders the step and checks the step', () => {
  const body = main.match(/\nfunction loop\(now\) \{([\s\S]*?)\n\}/)[1], swept = body.match(/if \([^)]*kind === 'swept'\) \{([\s\S]*?)\n {4}\}/)[1];
  assert.match(swept, /if \(S\.tab === 'learn'\) \{ lesson\.render\(\); lesson\.check\(seen\); \}/);
});
test('in Learn the note under the IQ plot reads the Receiver row\'s live state, and the other tabs keep the note as it was', () => {
  const body = main.match(/\nfunction renderIq\(r\) \{([\s\S]*?)\n\}/)[1];
  assert.match(body, /const state = S\.tab === 'learn' \? liveState\(r\.params, at, st\(\)\.t\) : site\.state;/);
  assert.equal((body.match(/\$\{state\}/g) ?? []).length, 2); assert.doesNotMatch(body, /\$\{site\.state\}/);
  // Step 9 paused at 1.5 s: the Receiver row reads Reacquiring while the evaluated state reads Locked, so the two used to disagree.
  const p = fullSetup(STEPS.find((s) => s.id === 'swept').setup).p;
  assert.deepEqual([liveState(p, 'A', 1.5), evaluate(p, 1.5).sites.A.state], ['Reacquiring', 'Locked']);
});
test('each experiment opens the IQ plot on Site A, while Diagnose and Sandbox keep the learner\'s Site', () => {
  const body = (name) => main.match(new RegExp(`\\n(?:function ${name}\\(|const ${name} = )[\\s\\S]*?\\n\\}`))[0];
  assert.match(body('applyLesson'), /S\.tool\.iqSite = 'A';[\s\S]*toolState\(/);
  assert.match(body('toolState'), /iqSite: S\.tool\.iqSite/); assert.doesNotMatch(body('applyCase'), /iqSite/); assert.doesNotMatch(main.match(/const applySandbox = .*/)[0], /iqSite/);
});
test('Learn and the tool tabs keep separate state', () => {
  assert.match(main, /const st = \(\) => \(S\.tab === 'learn' \? S\.learn : S\.tool\)/);
  assert.doesNotMatch(main, /S\.(params|view|pol|paused|t|mode|iqSite)\b/); // all through st()
  assert.equal((main.match(/S\.learn = /g) ?? []).length, 2); // apply and restore
});
test('Learn hides rows and empty sections, and each panel shows only in its own tabs', () => {
  assert.match(html, /body\[data-tab=learn\] \[data-row\]:not\(\.shown\) \{ display:none !important; \}/);
  assert.match(html, /body\[data-tab=learn\] section:not\(\.shown\):not\(:has\(\.shown\)\) \{ display:none !important; \}/);
  assert.match(html, /body:not\(\[data-tab=learn\]\) #learnBox \{ display:none; \}/);
  assert.match(html, /<body data-tab="learn">/);
  for (const t of TABS) assert.match(html, new RegExp(`id="tab-${t}"`));
  for (const id of ['lTitle', 'lWhat', 'lDo', 'lAfterBox', 'lAfter', 'lFoot', 'lRestart', 'lBack', 'lNext']) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.doesNotMatch(html + main, /modeLearn|modeDiagnose|modeSandbox/);
});

test('a long spectrum title wraps inside the heading, so Polarization and Pause keep their place', () => {
  assert.match(html, /#specTitle \{ flex:1 1 0; min-width:0; \}/);
});
test('on a phone in Learn, Sources and further reading comes after the IQ and power boxes', () => {
  assert.match(html, /body\[data-tab=learn\] #iqBox \{ order:5; \} body\[data-tab=learn\] #powerBox \{ order:6; \} body\[data-tab=learn\] #sourcesBox \{ order:7; \}/);
});

test('the target over each label on the spectrum sits where the label is drawn', () => {
  const drawn = [], ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'fillText' ? (s, x, y) => drawn.push({ s, x, y }) : () => {}) });
  for (const w of [300, 640]) for (const beaconMHz of [null, 22.5]) {
    drawn.length = 0;
    const view = { lowMHz: -26, highMHz: 26, beaconMHz, carriers: [{ mhz: -8, width: 10, name: 'Yours', main: true }, { mhz: 8, width: 10, name: 'Other' }] };
    drawTrace({ clientWidth: w, clientHeight: 280, getContext: () => ctx }, { ...view, db: new Float64Array(8), centerMHz: 12500, topDb: 40, bottomDb: -40, hoverX: null });
    const labels = traceLabels(w, view);
    assert.deepEqual(labels.map((l) => l.name), beaconMHz === null ? ['Yours', 'Other'] : ['Yours', 'Other', 'Beacon']);
    for (const { name, x } of labels) assert.deepEqual(drawn.filter((d) => d.s === name).map((d) => [d.x, d.y]), [[x, 27]], name); // .plotMark in index.html covers y 12 to 34
  }
  assert.match(main, /passPointer\(canvas, \$\('specPlot'\)\)/); // the labels let the canvas hover through
  for (const name of ['Yours', 'Other', 'Beacon']) assert.match(html, new RegExp(`<div class="plotMark" data-row="label:${name}" aria-hidden="true"`));
});
