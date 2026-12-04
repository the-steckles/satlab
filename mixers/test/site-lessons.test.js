import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SITE_LESSONS, lessonSite, matchesStep, siteResults, stepText } from '../src/site/lessons.js';
import { decodeSite, encodeSite, interfererDefault } from '../src/site/url.js';
import { rejectionNeeded } from '../src/site/verdict.js';
import { productList } from '../src/site/blocks.js';
import { channelsOf, radarOutage, stateShare } from '../src/site/sources.js';
import { RECEIVER_NAMES } from '../../lib/receiver.js';
import { CONCEPTS } from '../../lib/concepts.js';
import { TERMS } from '../../lib/suite.js';
import { learnerTextFaults } from '../../lib/learner-text.js';
import { fmt, pctText } from '../src/site/format.js';

const PARTS = ['what', 'do', 'after'];
const all = (p) => PARTS.map((k) => p[k]).join(' ');
const PRONOUNS = /\b(it|its|they|them|their)\b/i;
const row = (r, id) => r.runs.clear.carriers.find((c) => c.id === id);
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const ui = readFileSync(new URL('../src/site/ui.js', import.meta.url), 'utf8'); // the panel creates some spotlit elements
// The model run on the step's setup with the step's Do applied.
const done = (i) => siteResults((SITE_LESSONS[i].apply ?? ((s) => s))(lessonSite(i)));

test('seven steps, each with a title, a site, three parts and spotlight ids that exist on the page', () => {
  assert.equal(SITE_LESSONS.length, 7);
  SITE_LESSONS.forEach((l, i) => {
    assert.ok(l.title && typeof l.set === 'function', `step ${i + 1}`);
    for (const k of PARTS) assert.equal(typeof l[k], 'function', `step ${i + 1} ${k}`);
    assert.ok(l.show.length > 0, `step ${i + 1} shows something`);
    assert.ok(['feed', 'pre', 'lna', 'cable', 'dc'].includes(l.stage), `step ${i + 1} names the stage panel to open`);
    for (const id of l.show) assert.ok(html.includes(`id="${id}"`) || ui.includes(`.id = '${id}'`), `step ${i + 1}: ${id}`);
  });
});

test('steps 1 to 6 keep their titles, so shared ?scene=site&lesson=N links open the same step', () => {
  assert.deepEqual(SITE_LESSONS.map((l) => l.title), ['A clean site', 'A 5G macro cell next door', 'Add the 4000 to 4200 MHz filter',
    'Emission no site filter can remove', 'An airport radar sweeping past', 'Two cells make an in-band product', 'A weaker radar with longer pulses']);
});

test('every step site is a full site that survives the page address', () => {
  SITE_LESSONS.forEach((_, i) => {
    const s = lessonSite(i);
    assert.ok(s.preFilterEdit && s.preFilterEdit.band40, `step ${i + 1} has preFilterEdit`);
    assert.equal(encodeSite(decodeSite(encodeSite(s))), encodeSite(s), `step ${i + 1}`);
  });
});

test('every step part renders at 600 characters or fewer, is complete, quotes live numbers and follows the writing rules', () => {
  SITE_LESSONS.forEach((_, i) => {
    const p = stepText(i);
    for (const k of PARTS) {
      const t = p[k], at = `step ${i + 1} ${k}`;
      assert.ok(typeof t === 'string' && t.length > 20, at);
      assert.ok(t.length <= 600, `${at} is ${t.length} characters: ${t}`);
      assert.doesNotMatch(t, /NaN|undefined|Infinity|\[object/, `${at}: ${t}`);
      assert.deepEqual(learnerTextFaults(t), [], at);
      assert.doesNotMatch(t, PRONOUNS, `${at}: repeat the noun instead of a pronoun: ${t}`);
      assert.doesNotMatch(t, /the FEC/, at);
    }
    // A stronger satellite moves every quoted carrier number, so no number may be typed in.
    const s = lessonSite(i);
    for (const c of s.carriers) c.eirpDbw += 1.3;
    assert.notEqual(all(stepText(i, s)), all(p), `step ${i + 1} text follows the site`);
  });
});

test('the page shows the step text worked out from the step setup, never from the live site', () => {
  assert.doesNotMatch(ui, /no longer in the setup/);
  assert.match(ui, /stepText\(S\.lesson\)/);
  for (const id of ['siteWhat', 'siteDo', 'siteAfter']) assert.ok(html.includes(`id="${id}"`), id);
  assert.match(html, /<b>What&rsquo;s happening:<\/b> <span id="siteWhat">/);
  assert.match(html, /<b>Do:<\/b> <span id="siteDo">/);
  assert.match(html, /<b>What you&rsquo;ll see:<\/b> <span id="siteAfter">/);
});

test('step 1: a clean site, the site LO, C/(N+I), every margin, the lock states and the pass rule', () => {
  const s = lessonSite(0), r = siteResults(s), p = stepText(0);
  assert.equal(s.interferers.length, 0);
  assert.match(p.what, /2450 MHz LO, so 3400 to 4200 MHz comes out at 950 to 1750 MHz/);
  assert.match(p.what, /lab 1’s C\/N with the interference power added to the noise|lab 1's C\/N with the interference power added to the noise/);
  assert.match(p.what, /the value in the Need column/);
  assert.match(p.do, /c1/);
  for (const c of r.runs.clear.carriers) assert.ok(p.after.includes(`${fmt(c.marginDb)} dB`), `${c.id} margin in: ${p.after}`);
  for (const x of ['The Margin column is C/(N+I) minus Need', 'at the right end of the Carriers table', 'Locked at 1 dB or more', 'Marginal from 0 to 1 dB',
    'Demod locked, FEC failing', 'When C/(N+I) itself falls below −3 dB, the receiver loses the carrier: Lost', 'The site passes only when every carrier is Locked'])
    assert.ok(p.after.includes(x), `${x} in: ${p.after}`);
});

test('step 2: the macro cell puts the LNA near P1dB, C and N fall together, desensitization, and the product on c1', () => {
  const s = lessonSite(1), r = siteResults(s), p = stepText(1), [L, D] = r.runs.clear.stages, clean = siteResults(lessonSite(0));
  assert.ok(Math.abs(L.inDbm - L.p1dbInDbm) < 3, `LNA ${L.inDbm} vs ${L.p1dbInDbm}`);
  assert.ok(L.inDbm < L.p1dbInDbm && L.peakPastP1dB, 'the average sits below P1dB and the peaks go past, as the badge text says');
  assert.ok(r.verdict.pass);
  for (const c of r.runs.clear.carriers) assert.equal(c.state, 'locked', c.id);
  const cDrop = row(clean, 'c2').cDbm - row(r, 'c2').cDbm, nDrop = row(clean, 'c2').nDbm - row(r, 'c2').nDbm;
  assert.equal(fmt(cDrop), '4.8');
  assert.equal(fmt(nDrop), '4.8');
  assert.equal(fmt(row(r, 'c2').esN0Db), fmt(row(clean, 'c2').esN0Db));
  assert.ok(p.after.includes(`C and N both fall about ${fmt(cDrop)} dB, so c2’s C/(N+I) stays at ${fmt(row(r, 'c2').esN0Db)} dB`), p.after);
  assert.match(p.after, /This loss of sensitivity from a strong nearby signal is called desensitization/);
  assert.ok(p.after.includes(`peaks, ${fmt(s.interferers[0].crestDb, 0)} dB higher (Crest factor on the 5G card)`), p.after);
  assert.match(p.after, /peaks past P1dB/);
  assert.match(p.what, /spectral regrowth/);
  assert.match(p.do, /Downconverter box/);
  assert.ok(p.do.includes('4·LO − 3·5G macro cell 1'), p.do);
  assert.equal(row(r, 'c1').iBreakdown[0].label, '4·LO − 3·macro5g-1');
  assert.ok(p.what.includes(fmt(L.inDbm)) && p.what.includes(fmt(L.smallGainDropDb, 2)), p.what);
  assert.ok(p.after.includes(fmt(D.inDbm - D.p1dbInDbm)) && p.after.includes(fmt(row(r, 'c1').iDbm)), p.after);
  assert.ok(p.after.includes(`${fmt(row(clean, 'c1').marginDb)} dB to ${fmt(row(r, 'c1').marginDb)} dB`), p.after);
});

test('step 3: the 4000 to 4200 MHz filter is in, the LNA drive drops, and Tsys rises', () => {
  const s = lessonSite(2), r = siteResults(s), p = stepText(2), L = r.runs.clear.stages[0], clean = siteResults(lessonSite(0));
  assert.equal(s.preFilter, 'band40');
  assert.ok(L.inDbm < siteResults(lessonSite(1)).runs.clear.stages[0].inDbm - 20);
  assert.ok(p.what.includes(fmt(L.inDbm)), p.what);
  assert.match(p.do, /Set Point to LNA output/);
  assert.equal(fmt(clean.runs.clear.tsysK, 0), '80');
  assert.equal(fmt(r.runs.clear.tsysK, 0), '120');
  assert.ok(p.after.includes('The Feed box’s Tsys rises from 80 K to 120 K, so the noise floor rises'), p.after);
  assert.ok(p.after.includes(fmt(row(r, 'c2').marginDb)), p.after);
});

test('step 4: out-of-band emission fails the site, and only distance helps', () => {
  const s = lessonSite(3), r = siteResults(s), p = stepText(3);
  assert.equal(s.preFilter, 'band40');
  assert.ok(!r.verdict.pass);
  const worst = [...r.runs.clear.carriers].sort((a, b) => a.marginDb - b.marginDb)[0];
  assert.equal(worst.iBreakdown[0].kind, 'oobe');
  assert.ok(rejectionNeeded(s, worst.id).every((x) => x.reason === 'oobe'));
  assert.ok(p.what.includes(fmt(worst.iDbm)) && p.what.includes(fmt(worst.marginDb)) && p.what.includes(RECEIVER_NAMES[worst.state]), p.what);
  assert.deepEqual(r.runs.clear.carriers.filter((c) => c.state === 'marginal').map((c) => c.id), ['c1', 'c2']);
  assert.match(p.what, /c1 and c2 are only Marginal, so the site fails/);
  assert.match(p.what, /The model assumes −13 dBm per MHz, a regulatory limit, across 4000 to 4200 MHz/);
  assert.doesNotMatch(all(p), /FCC|conducted/);
  assert.match(p.do, /type 300 in the 5G card’s Distance/);
  // The Do: at 300 m every carrier is Locked again, c3 with about 1.2 dB.
  const d = done(3);
  assert.equal(SITE_LESSONS[3].apply(lessonSite(3)).interferers[0].distanceM, 300);
  assert.ok(d.verdict.pass);
  for (const c of d.runs.clear.carriers) assert.equal(c.state, 'locked', c.id);
  assert.equal(fmt(row(d, 'c3').marginDb), '1.2');
  assert.ok(p.after.includes(`${fmt(row(d, 'c3').marginDb)} dB`), p.after);
  assert.match(p.after, /no filter/);
});

test('step 5: an ASR-9 with the three states, the shares, every outage cell and the pass rule', () => {
  const s = lessonSite(4), r = siteResults(s), p = stepText(4);
  const radar = s.interferers.find((i) => i.type === 'radar');
  assert.equal(radar.preset, 'asr9');
  assert.equal(s.interferers.length, 1);
  assert.equal(s.preFilter, 'none');
  assert.deepEqual(Object.keys(r.runs), ['clear', `side:${radar.id}`, `main:${radar.id}`]);
  assert.ok(r.verdict.pass, 'the main-beam pass never fails the site');
  assert.match(p.what, /The site is back to no pre-filter and no 5G cell/);
  assert.match(p.what, /duty cycle/);
  assert.ok(SITE_LESSONS[4].show.includes('siteChainBox'));
  assert.match(p.do, /Outage column/);
  const events = r.verdict.carriers.flatMap((c) => c.events);
  assert.equal(events.length, 3, 'every carrier has a main-beam outage');
  for (const e of events) assert.ok(p.after.includes(`“${e.text}”`), `${e.text} in: ${p.after}`);
  assert.equal(pctText(stateShare(s, `main:${radar.id}`)), '0.00039%');
  assert.ok(p.after.includes(`${Math.round(radarOutage(radar).dwellMs)} ms`) && p.after.includes('0.00039%') && p.after.includes('0.10%'), p.after);
  assert.ok(p.after.includes(fmt(r.runs[`main:${radar.id}`].stages[0].inDbm)) && p.after.includes(fmt(r.runs[`side:${radar.id}`].stages[0].inDbm)), p.after);
  assert.match(p.after, /lists the main beam as an outage/);
  assert.match(all(p), /pessimistic for the ASR-9’s 1 µs pulses/);
  assert.doesNotMatch(all(p), /ASR-11|remove/i);
});

test('step 6: two interferers make an in-band product that the 4000 to 4200 MHz filter removes', () => {
  const s = lessonSite(5), r = siteResults(s), p = stepText(5);
  assert.equal(s.interferers.length, 2);
  assert.ok(!r.verdict.pass);
  const top = row(r, 'c2').iBreakdown[0];
  assert.equal(top.kind, 'im3');
  for (const i of s.interferers) assert.ok(siteResults({ ...s, interferers: [i] }).verdict.pass, `${i.id} alone passes`);
  assert.ok(p.what.includes(fmt(row(r, 'c2').iDbm)) || p.what.includes(fmt(row(r, 'c2').marginDb)) || p.what.includes('Lost'), p.what);
  assert.match(p.what, /The site is back to no pre-filter/);
  assert.match(p.what, /lands at 4100 MHz \(1650 MHz in the IF column of the Products and spurs table\)/);
  assert.equal(row(r, 'c1').state, 'lost');
  assert.match(p.what, /c1’s C\/\(N\+I\) is below −3 dB, so the receiver loses c1 completely: Lost/);
  assert.match(p.what, /step 2/);
  assert.ok(SITE_LESSONS[5].show.includes('sitePreFilter'));
  const origin = '2·macro5g-2 − macro5g-1';
  assert.ok(productList(r.runs.clear.nodes.ifOut).some((b) => b.origin === origin), 'the product is in the Products and spurs table');
  const d = done(5);
  assert.equal(SITE_LESSONS[5].apply(lessonSite(5)).preFilter, 'band40');
  assert.ok(!productList(d.runs.clear.nodes.ifOut).some((b) => b.origin === origin), 'the filter takes the product out of the table');
  assert.ok(d.verdict.pass);
  assert.deepEqual(d.runs.clear.carriers.map((c) => [c.state, fmt(c.marginDb)]), [['locked', '3.8'], ['locked', '3.5'], ['locked', '2.3']]);
  for (const c of d.runs.clear.carriers) assert.ok(p.after.includes(`${fmt(c.marginDb)} dB`), p.after);
  assert.match(p.after, /leaves the Products and spurs table/);
});

test('step 7: an ASR-11 at 700 m and 15 m, the main beam leaves c3 Locked, and the long pulse runs 8.0% of the time', () => {
  const s = lessonSite(6), r = siteResults(s), p = stepText(6), r9 = lessonSite(4).interferers[0];
  assert.equal(s.interferers.length, 1);
  const a = s.interferers[0];
  assert.equal(a.preset, 'asr11');
  assert.deepEqual([a.distanceM, a.heightM], [700, 15]);
  assert.equal(encodeSite(s), encodeSite({ ...lessonSite(0), interferers: [{ ...interfererDefault('asr11', 1), distanceM: 700, heightM: 15 }] }));
  assert.match(p.what, /Step 5’s ASR-9 had 1 µs pulses/);
  assert.equal(fmt(r9.peakEirpDbm - a.peakEirpDbm), '17.0');
  assert.match(p.what, /transmits 17\.0 dB less peak power/);
  assert.match(p.do, /Main-beam pulse/);
  assert.match(p.do, /80 µs pulse/);
  const [, long] = channelsOf(a);
  for (const c of channelsOf(a)) assert.equal(row({ runs: { clear: r.runs[`main:${c.id}`] } }, 'c3').state, 'locked', c.id);
  const share = pctText(stateShare(s, `side:${long.id}`));
  assert.equal(share, '8.0%');
  assert.ok(p.after.includes(share) && p.after.includes('0.10%'), p.after);
  assert.match(p.after, /optimistic for the ASR-11’s 80 µs pulses, which wipe out many symbols in a row/);
  assert.doesNotMatch(all(p), /8\.1%/);
  assert.ok(p.after.includes('−24.4 dBm') && p.after.includes('Locked with 3.9 dB'), p.after);
});

test('steps 4 and 6: doing the Do keeps the step unchanged, and only a real change shows the changed note', () => {
  for (const i of [3, 5]) {
    const s = lessonSite(i), done = SITE_LESSONS[i].apply(s);
    assert.notEqual(encodeSite(done), encodeSite(s), i);
    assert.equal(matchesStep(i, s), true, i); assert.equal(matchesStep(i, done), true, i);
    assert.equal(matchesStep(i, { ...done, cableLossDb: done.cableLossDb + 1 }), false, i);
  }
  for (const [i, l] of SITE_LESSONS.entries()) if (!l.apply) assert.equal(matchesStep(i, lessonSite(i)), true, i);
});

test('the site says Need column and error correction, not FEC, and the trap fields carry notes', () => {
  const strings = stringsOf(ui);
  assert.ok(!strings.some((s) => s.includes('the FEC')), 'ui.js says the FEC');
  for (const note of ['Polarization loss: how much weaker', 'Crest factor: how far the interferer’s peaks', 'PRF, the pulse repetition frequency:', 'PRF is pulses per second.',
    'EIRP: transmit power plus the antenna’s gain toward the direction of the beam.'])
    assert.ok(strings.some((s) => s.includes(note)), note);
  assert.match(ui, /peakEirpDbm: EIRP_NOTE/);
  assert.ok(strings.some((s) => s.includes('When C/(N+I) itself falls below −3 dB, the demodulator loses the carrier.')), 'STATE_RULE');
  assert.ok(!strings.some((s) => s.includes('Below −3 dB the demodulator')), 'old STATE_RULE');
  assert.ok(strings.some((s) => s.includes('No filter at the site can remove out-of-band emission. The Rejection needed section below says so for each carrier.')), 'oobe verdict tail');
  assert.ok(strings.some((s) => s.includes('conducted power')), 'the conducted-power caveat sits in the out-of-band emission hover');
  assert.match(CONCEPTS['lock-state'].def, /or Lost, when C\/\(N\+I\) itself falls below −3 dB\./);
});

test('every new glossary term has a definition that follows the writing rules', () => {
  for (const term of ['Desensitization', 'Spectral regrowth', 'Crest factor', 'Out-of-band emission', 'Duty cycle', 'Waveguide cutoff']) {
    assert.ok(typeof TERMS[term] === 'string' && TERMS[term].length > 20, term);
    assert.deepEqual(learnerTextFaults(TERMS[term]), [], term);
    assert.doesNotMatch(TERMS[term], PRONOUNS, term);
  }
  assert.ok(TERMS.EIRP, 'the EIRP notes link to the glossary term');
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
