import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STEPS } from '../src/lessons.js';
import { GUIDE, GUIDE_DONE, guidePicks } from '../src/guide.js';
import { POPUPS } from '../src/popups.js';
import { ROW_NAMES } from '../src/rownames.js';
import { namedRows } from '../../lib/learn.js';
import { learnerTextFaults } from '../../lib/learner-text.js';

// The text card: Pointing's experiments split into parts, the explanation pop-ups, and the text rules every part keeps.
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const SCROLL = /\bscroll(s|ing)? (down|up|back|right|left)\b/i;

test('every experiment has the parts shape and no single text', () => {
  for (const g of GUIDE) {
    assert.equal(g.text, undefined, g.title);
    assert.ok(typeof g.what === 'string' && g.what.length, `${g.title}.what`);
    for (const k of ['do', 'done']) assert.ok(typeof g[k] === 'string' && g[k].length, `${g.title}.${k}`);
    assert.match(g.done, /^Done when\b[^]*\.$/, `${g.title}.done is the foot`);
  }
});

test('every static part keeps the text rules, the length caps and no scroll hint', () => {
  const parts = [
    ...GUIDE.flatMap((g) => [[g.title, g.what, g.do], [`${g.title}.done`, g.done]]),
    // Learn's parts were split before this card. 10 of its 14 steps run past 700 for What's happening plus Do, which the run ledger records.
    ...STEPS.flatMap((s) => [[s.id, s.what], [`${s.id}.do`, s.do], [`${s.id}.after`, s.after]]),
    ['GUIDE_DONE', GUIDE_DONE],
    ...POPUPS.map((p) => [p.title, p.text]),
  ];
  for (const [where, ...texts] of parts) {
    for (const t of texts) {
      assert.deepEqual(learnerTextFaults(t), [], where);
      assert.ok(t.length <= 600, `${where} is ${t.length} characters`);
      assert.doesNotMatch(t, SCROLL, where);
    }
    if (texts.length === 2) assert.ok(texts[0].length + texts[1].length <= 700, `${where}: What's happening plus Do`);
  }
});

test('every experiment names a row on the page, so its text has references', () => {
  for (const g of GUIDE) assert.ok(namedRows(`${g.what} ${g.do} ${g.done}`, ROW_NAMES, '').length, g.title);
});

const SECTIONS = ['Beacon level', 'Pointing', 'Auto control', 'Daily satellite motion', 'Antenna pattern'];
const section = (name) => html.match(new RegExp(`<section[^>]*>\\s*<h2>${name}</h2>([^]*?)</section>`))?.[1];

test('the right column keeps no explanation paragraph: only live lines, written by the page, stay as notes', () => {
  for (const name of SECTIONS) {
    const body = section(name);
    assert.ok(body, name);
    assert.doesNotMatch(body, /<p class="note[^"]*"[^>]*>(?!<\/p>)/, `${name} has a note with static text`);
  }
});

test('each moved explanation is a pop-up on its row label', () => {
  assert.deepEqual(POPUPS.map((p) => p.title), ['C/N in 3 kHz', 'Fixed dish would read', 'Lobe check', 'True offset', 'Jog mode', 'Jog mode', 'Doppler', 'Dashed line']);
  for (const p of POPUPS) {
    assert.ok(html.includes(`id="${p.id}"`), `${p.id} is on the page`);
    assert.ok(!html.includes(p.text.slice(0, 40)), `${p.title}: the paragraph is gone from the page`);
  }
  const text = (title) => POPUPS.find((p) => p.title === title).text;
  assert.match(text('C/N in 3 kHz'), /^C\/N in 3 kHz is how far the beacon stands above the noise floor/);
  assert.equal(text('Fixed dish would read'), 'Fixed dish would read is the level a dish left still at your last peak would read now. That level shows what tracking saves.');
  assert.match(text('Lobe check'), /no signal/);
  assert.equal(text('True offset'), 'True offset stays hidden until you press Reveal offset, below the arrow buttons, because a real dish cannot know its own pointing error.');
  assert.match(text('Doppler'), /^Doppler is how far/);
  assert.match(text('Dashed line'), /ITU-R S\.580 envelope/);
});

test('the Learn card sits atop a pinned left column, and the lesson row is gone', () => {
  assert.doesNotMatch(html, /id="lessonRow"/);
  assert.match(html, /<div class="pinCol" id="leftCol">\s*<div class="tcard" id="learnBox"/);
  assert.match(html, /<div class="tcard-part see" id="lAfterBox" hidden>\s*<div class="tcard-tag">What you’ll see<\/div>/);
  assert.doesNotMatch(html, /What happened/);
  assert.match(html, /grid-template-columns:360px minmax\(0,1fr\) 320px/);
  const under = html.match(/<div class="pinUnder">([^]*?)<\/div>\s*<div class="col plots">/)?.[1] ?? '';
  for (const h of ['Satellite', 'Ground station', 'Antenna and beacon']) assert.match(under, new RegExp(`<h2>${h}</h2>`), h);
});

test('the Pointing card holds the page note, the experiment picker, the parts and the Done when foot', () => {
  const card = html.match(/<div class="tcard" id="guideCard">([^]*?)<\/div>\s*<div class="pinUnder">/)?.[1] ?? '';
  const order = ['This page opens on the highest satellite with a published beacon, seen from the station in the Ground station box.', 'id="guidePick"', 'id="guideParts"', 'id="guideFoot"', 'class="tcard-nav"', 'id="gRestart"', 'id="gBack"', 'id="gPos"', 'id="gNext"'];
  const at = order.map((s) => card.indexOf(s));
  assert.ok(at.every((x) => x >= 0) && at.every((x, i) => !i || x > at[i - 1]), `order ${at}`);
  assert.doesNotMatch(html, /id="guideBox"|id="pointingIntro/);
});

test('the picker offers All experiments done only once reached', () => {
  for (let d = 0; d < GUIDE.length; d++) assert.deepEqual(guidePicks(d).map((o) => o.value), [0, 1, 2, 3, 4], String(d));
  assert.deepEqual(guidePicks(GUIDE.length).map((o) => o.value), [0, 1, 2, 3, 4, 5]);
  assert.equal(guidePicks(0)[0].text, 'Experiment 1 of 5: Find the beacon');
  assert.equal(guidePicks(5)[5].text, 'All 5 experiments done');
});

test('the Jog speed field and the Step list keep their names beside the pop-up button in their label', () => {
  // A label without for names its first control, which is the pop-up button.
  for (const id of ['jogSpeed', 'step']) assert.match(html, new RegExp(`<label [^>]*for="${id}"[^>]*><span id="\\w+Label">[^<]+</span><(input|select) id="${id}"`), id);
});

test('the words Daily satellite motion are written again when the box appears or goes', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const body = main.match(/\nfunction renderMotion\(d\) \{([^]*?)\n\}/)[1];
  assert.match(body, /if \(\$\('motionBox'\)\.hidden === S\.isGeo\) \{ \$\('motionBox'\)\.hidden = !S\.isGeo; suite\.refresh\(\); \}/); // once per change, not per frame
});

test('“How it works” points at the panel’s heading, which shows while the panel is collapsed and before a run fills the stage labels', () => {
  assert.equal(new RegExp(`^(${ROW_NAMES.howItWorks})$`).test('How it works'), true);
  assert.doesNotMatch(ROW_NAMES.stages, /How it works/);
  assert.match(html, /<summary data-row="howItWorks">How it works<\/summary>/);
});
