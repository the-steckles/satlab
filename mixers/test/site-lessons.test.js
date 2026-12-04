import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SITE_LESSONS, lessonSite, siteResults } from '../src/site/lessons.js';
import { decodeSite, encodeSite } from '../src/site/url.js';
import { rejectionNeeded } from '../src/site/verdict.js';
import { radarOutage } from '../src/site/sources.js';
import { RECEIVER_NAMES } from '../../lib/receiver.js';
import { TERMS } from '../../lib/suite.js';
import { learnerTextFaults } from '../../lib/learner-text.js';

const fmt = (v, d = 1) => (+v.toFixed(d) || 0).toFixed(d).replace('-', '−'); // same as the panel, so quoted numbers match the tables
const textOf = (i, site = lessonSite(i)) => SITE_LESSONS[i].text({ site, results: siteResults(site) });
const PRONOUNS = /\b(it|its|they|them|their)\b/i;
const row = (r, id) => r.runs.clear.carriers.find((c) => c.id === id);
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const ui = readFileSync(new URL('../src/site/ui.js', import.meta.url), 'utf8'); // the panel creates some spotlit elements

test('six steps, each with a title, a site, a text and spotlight ids that exist on the page', () => {
  assert.equal(SITE_LESSONS.length, 6);
  SITE_LESSONS.forEach((l, i) => {
    assert.ok(l.title && typeof l.set === 'function' && typeof l.text === 'function', `step ${i + 1}`);
    assert.ok(l.show.length > 0, `step ${i + 1} shows something`);
    assert.ok(['feed', 'pre', 'lna', 'cable', 'dc'].includes(l.stage), `step ${i + 1} names the stage panel to open`);
    for (const id of l.show) assert.ok(html.includes(`id="${id}"`) || ui.includes(`.id = '${id}'`), `step ${i + 1}: ${id}`);
  });
});

test('every step site is a full site that survives the page address', () => {
  SITE_LESSONS.forEach((_, i) => {
    const s = lessonSite(i);
    assert.ok(s.preFilterEdit && s.preFilterEdit.band40, `step ${i + 1} has preFilterEdit`);
    assert.equal(encodeSite(decodeSite(encodeSite(s))), encodeSite(s), `step ${i + 1}`);
  });
});

test('every step text is complete, quotes live numbers and follows the writing rules', () => {
  SITE_LESSONS.forEach((_, i) => {
    const t = textOf(i);
    assert.doesNotMatch(t, /NaN|undefined|Infinity|\[object/, `step ${i + 1}: ${t}`);
    assert.deepEqual(learnerTextFaults(t), [], `step ${i + 1}`);
    assert.doesNotMatch(t, PRONOUNS, `step ${i + 1}: repeat the noun instead of a pronoun`);
    // A stronger satellite moves every quoted carrier number, so no number may be typed in.
    const s = lessonSite(i);
    for (const c of s.carriers) c.eirpDbw += 1.3;
    assert.notEqual(textOf(i, s), t, `step ${i + 1} text follows the site`);
  });
});

test('step 1: a clean site with every margin quoted', () => {
  const s = lessonSite(0), r = siteResults(s), t = textOf(0);
  assert.equal(s.interferers.length, 0);
  for (const c of r.runs.clear.carriers) assert.ok(t.includes(`${fmt(c.marginDb)} dB`), `${c.id} margin in: ${t}`);
});

test('step 2: the macro cell puts the LNA near P1dB, every carrier stays Locked, and the text states call 1', () => {
  const s = lessonSite(1), r = siteResults(s), t = textOf(1), [L, D] = r.runs.clear.stages;
  assert.ok(Math.abs(L.inDbm - L.p1dbInDbm) < 3, `LNA ${L.inDbm} vs ${L.p1dbInDbm}`);
  assert.ok(r.verdict.pass);
  for (const c of r.runs.clear.carriers) assert.equal(c.state, 'locked', c.id);
  assert.ok(t.includes(fmt(L.inDbm)) && t.includes(fmt(L.smallGainDropDb, 2)) && t.includes(fmt(D.inDbm - D.p1dbInDbm)), t);
  assert.ok(t.includes(fmt(row(r, 'c2').esN0Db)) && t.includes(fmt(row(r, 'c1').iDbm)), t);
  assert.match(t, /barely moves C\/N/);
  assert.match(t, /spectral regrowth/);
  assert.match(t, /products/);
});

test('step 3: the 4000 to 4200 MHz filter is in and the LNA drive drops', () => {
  const s = lessonSite(2), r = siteResults(s), t = textOf(2), L = r.runs.clear.stages[0];
  assert.equal(s.preFilter, 'band40');
  assert.ok(L.inDbm < siteResults(lessonSite(1)).runs.clear.stages[0].inDbm - 20);
  assert.ok(t.includes(fmt(L.inDbm)) && t.includes(fmt(row(r, 'c2').marginDb)), t);
});

test('step 4: out-of-band emission fails a carrier, and the text says a site filter can\'t fix it', () => {
  const s = lessonSite(3), r = siteResults(s), t = textOf(3);
  assert.equal(s.preFilter, 'band40');
  assert.ok(!r.verdict.pass);
  const worst = [...r.runs.clear.carriers].sort((a, b) => a.marginDb - b.marginDb)[0];
  assert.equal(worst.iBreakdown[0].kind, 'oobe');
  assert.ok(rejectionNeeded(s, worst.id).every((x) => x.reason === 'oobe'));
  assert.match(t, /can’t fix|can't fix/);
  assert.ok(t.includes(fmt(worst.iDbm)) && t.includes(fmt(worst.marginDb)) && t.includes(RECEIVER_NAMES[worst.state]), t);
});

test('step 5: an ASR-9 against an ASR-11, with the three states and the outage line', () => {
  const s = lessonSite(4), r = siteResults(s), t = textOf(4);
  const radar = s.interferers.find((i) => i.type === 'radar');
  assert.equal(radar.preset, 'asr9');
  assert.deepEqual(Object.keys(r.runs), ['clear', `side:${radar.id}`, `main:${radar.id}`]);
  assert.ok(r.verdict.pass, 'the main-beam pass never fails the site');
  const outage = r.verdict.carriers.flatMap((c) => c.events).find((e) => e.kind === 'main');
  assert.ok(outage, 'the main beam breaks lock');
  assert.ok(t.includes(`${Math.round(radarOutage(radar).dwellMs)} ms`), t);
  assert.ok(t.includes(outage.text), t);
  assert.match(t, /ASR-11/);
  assert.match(t, /harder for the receiver's error correction to ride through/);
  assert.ok(t.includes(fmt(r.runs[`main:${radar.id}`].stages[0].inDbm)) && t.includes(fmt(r.runs[`side:${radar.id}`].stages[0].inDbm)), t);
});

test('step 6: two interferers make an in-band third-order product that fails the site', () => {
  const s = lessonSite(5), r = siteResults(s), t = textOf(5);
  assert.equal(s.interferers.length, 2);
  assert.ok(!r.verdict.pass);
  const top = row(r, 'c2').iBreakdown[0];
  assert.equal(top.kind, 'im3');
  for (const i of s.interferers) {
    const alone = { ...s, interferers: [i] };
    assert.ok(siteResults(alone).verdict.pass, `${i.id} alone passes`);
  }
  assert.ok(t.includes(fmt(row(r, 'c2').iDbm)) && t.includes(fmt(row(r, 'c2').marginDb)), t);
});

test('the site says Need column and error correction, not FEC, and the trap fields carry notes', () => {
  assert.match(textOf(0), /the value in the Need column/);
  assert.ok(textOf(0).length <= 600, `step 1 is ${textOf(0).length} characters`);
  assert.match(textOf(4), /duty cycle/);
  SITE_LESSONS.forEach((_, i) => assert.doesNotMatch(textOf(i), /the FEC/, `step ${i + 1}`));
  const strings = stringsOf(ui);
  assert.ok(!strings.some((s) => s.includes('the FEC')), 'ui.js says the FEC');
  for (const note of ['Polarization loss: how much weaker', 'Crest factor: how far the interferer’s peaks', 'PRF, the pulse repetition frequency:', 'PRF is pulses per second.'])
    assert.ok(strings.some((s) => s.includes(note)), note);
});

test('every new glossary term has a definition that follows the writing rules', () => {
  for (const term of ['Desensitization', 'Spectral regrowth', 'Crest factor', 'Out-of-band emission', 'Duty cycle', 'Waveguide cutoff']) {
    assert.ok(typeof TERMS[term] === 'string' && TERMS[term].length > 20, term);
    assert.deepEqual(learnerTextFaults(TERMS[term]), [], term);
    assert.doesNotMatch(TERMS[term], PRONOUNS, term);
  }
});

// Every string literal in ui.js, with each ${...} read as "0", so sentences built from templates are checked whole.
// shortcut: regex literals are read as code, fine while no regex in ui.js holds a quote or a backtick.
function stringsOf(src) {
  const out = [], BS = String.fromCharCode(92);
  const code = (i, inner) => { // returns the index of the } that closes an interpolation
    for (let depth = 0; i < src.length; i++) {
      const ch = src[i];
      if (ch === '/' && src[i + 1] === '/') i = src.indexOf('\n', i);
      else if (ch === "'" || ch === '"') {
        let s = '';
        for (i++; src[i] !== ch; i++) s += src[i] === BS ? src[++i] : src[i];
        out.push(s);
      } else if (ch === '`') i = template(i + 1);
      else if (ch === '{') depth++;
      else if (ch === '}' && depth-- === 0 && inner) return i;
    }
    return i;
  };
  const template = (i) => { // returns the index of the closing backtick
    let s = '';
    for (; src[i] !== '`'; i++) {
      if (src[i] === BS) s += src[++i];
      else if (src[i] === '$' && src[i + 1] === '{') { s += '0'; i = code(i + 2, true); }
      else s += src[i];
    }
    out.push(s);
    return i;
  };
  code(0, false);
  return out;
}

test('the fixed on-screen strings in ui.js follow the writing rules', () => {
  const sentences = stringsOf(ui).filter((s) => /[a-z] [a-z]/i.test(s));
  assert.ok(sentences.some((s) => s.includes('must be reduced at the source')), 'the scan reaches OOBE_TEXT');
  assert.ok(sentences.some((s) => s.includes('through the image response')), 'the scan reaches template text');
  for (const s of sentences) {
    assert.deepEqual(learnerTextFaults(s), [], s);
    assert.ok(!PRONOUNS.test(s), `pronoun in: ${s}`);
  }
});
