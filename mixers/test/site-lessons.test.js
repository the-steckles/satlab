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
import { SITE_KINDS, densityDbm } from '../src/site/plots.js';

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
  assert.match(p.what, /and the Need column, the C\/\(N\+I\) the carrier’s MODCOD \(modulation and coding setting\) needs/);
  assert.ok(p.after.includes('Below Need, the demodulator, the receiver stage that recovers the symbols, still holds the carrier, but the receiver’s forward error correction (FEC) fails: Demod locked, FEC failing.'), p.after);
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
  // The two gain drops add up to the fall in C and N, and Tsys barely moves, so C/(N+I) holds.
  assert.equal(fmt(L.smallGainDropDb + D.smallGainDropDb), fmt(cDrop));
  assert.ok(Math.abs(r.runs.clear.tsysK - clean.runs.clear.tsysK) < 1, `Tsys ${r.runs.clear.tsysK} against ${clean.runs.clear.tsysK}`);
  assert.ok(p.after.startsWith(`The LNA loses ${fmt(L.smallGainDropDb, 2)} dB of gain and the compressed downconverter ${fmt(D.smallGainDropDb, 2)} dB, so C and N both fall ${fmt(cDrop)} dB, and c2’s C/(N+I) stays at ${fmt(row(r, 'c2').esN0Db)} dB.`), p.after);
  assert.match(p.after, /the noise floor rises against the carrier, and C\/\(N\+I\) falls\. That loss of sensitivity is called desensitization, which step 5’s radar shows\./);
  assert.match(p.after, /The cost here is the product on c1/);
  assert.ok(p.what.includes(`peaks, ${fmt(s.interferers[0].crestDb, 0)} dB higher (Crest factor on the 5G card)`), p.what);
  assert.match(p.what, /peaks past P1dB/);
  // The Do quotes step 1's c2 row, then sends the learner to the regrowth, the Downconverter panel and the product in that order.
  const c2 = row(clean, 'c2');
  assert.ok(p.do.includes(`with step 1’s ${fmt(c2.cDbm)} dBm, ${fmt(c2.nDbm)} dBm and ${fmt(c2.esN0Db)} dB.`), p.do);
  assert.deepEqual([c2.cDbm, c2.nDbm, c2.esN0Db].map((x) => fmt(x)), ['−28.5', '−40.4', '11.8']);
  assert.ok(p.do.indexOf('Set Point to LNA output') < p.do.indexOf('Click the Downconverter box') && p.do.indexOf('Click the Downconverter box') < p.do.indexOf('Find “'), p.do);
  assert.match(p.do, /to see the 5G block widen, the regrowth \(blue\)\./);
  assert.deepEqual([SITE_KINDS.self.name, SITE_KINDS.self.color], ['Spectral regrowth', '#4fa8e0'], 'the plot draws regrowth in blue');
  assert.ok(r.runs.clear.nodes.lnaOut.blocks.some((b) => b.kind === 'self'), 'regrowth shows at the LNA output');
  assert.match(p.what, /spectral regrowth/);
  assert.match(p.do, /Downconverter box/);
  assert.ok(p.do.includes('4·LO − 3·5G macro cell 1'), p.do);
  assert.equal(row(r, 'c1').iBreakdown[0].label, '4·LO − 3·macro5g-1');
  assert.ok(p.what.includes(fmt(L.inDbm)) && p.what.includes(fmt(L.smallGainDropDb, 2)), p.what);
  assert.ok(p.after.includes(fmt(row(r, 'c1').iDbm)), p.after);
  assert.ok(p.after.includes(`${fmt(row(clean, 'c1').marginDb)} dB to ${fmt(row(r, 'c1').marginDb)} dB`), p.after);
});

test('step 3: the 4000 to 4200 MHz filter is in, the LNA drive drops, and Tsys rises', () => {
  const s = lessonSite(2), r = siteResults(s), p = stepText(2), L = r.runs.clear.stages[0], clean = siteResults(lessonSite(0));
  assert.equal(s.preFilter, 'band40');
  assert.ok(L.inDbm < siteResults(lessonSite(1)).runs.clear.stages[0].inDbm - 20);
  assert.ok(p.what.includes(fmt(L.inDbm)), p.what);
  assert.match(p.do, /Set Point to LNA output, above the spectrum, and find the 5G block next to the noise floor\./);
  // The 5G block against the noise floor at the LNA output, per MHz as the spectrum draws both.
  const over = (i) => { const run = siteResults(lessonSite(i)).runs.clear.nodes.lnaOut; return densityDbm(run.blocks.find((b) => b.id === 'macro5g-1')) - run.noiseDbmPerHz - 60; };
  assert.ok(over(2) < 0 && over(1) > 0, `${over(2)} ${over(1)}`);
  assert.ok(p.after.includes(`At the LNA output the 5G block now sits ${fmt(-over(2))} dB below the noise floor. In step 2 the 5G block stood ${fmt(over(1))} dB above the noise floor.`), p.after);
  assert.ok(p.after.includes('Tsys, the system noise temperature in kelvin, is the whole chain’s noise referred to the feed. A higher Tsys means a higher noise floor. The Feed box’s Tsys'), p.after);
  assert.deepEqual(SITE_LESSONS[2].introduces, ['tsys']);
  assert.equal(CONCEPTS.tsys.def, TERMS.Tsys);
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
  assert.match(p.what, /Carriers c1 and c2 are only Marginal, so the site fails/);
  assert.match(p.do, /^Read the Rejection needed section\. Find “Out-of-band emission at the feed”/);
  assert.match(p.after, /The 5G card gives the emission at the feed, and the Carriers table reads C, N and I at the IF output\./);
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
  // Each Outage cell starts with the state name the text quotes, and every cell counts the same pass.
  for (const e of events) assert.ok(e.text.endsWith(`for about ${Math.round(radarOutage(radar).dwellMs)} ms once every 4.8 s`), e.text);
  // The cause: a tiny share of time still reads as a whole-pass outage, because the model counts the pass as one steady state.
  const dwell = Math.round(radarOutage(radar).dwellMs);
  assert.equal(dwell, 19);
  assert.ok(p.what.endsWith(`Each main-beam pass covers the dish for ${dwell} ms.`), p.what);
  assert.ok(p.after.includes(`A main-beam pulse is present ${pctText(stateShare(s, `main:${radar.id}`))} of the time, yet the Outage cells report ${dwell} ms, because the model counts the whole pass as one steady state: “Marginal” for c1 and c2 and “Demod locked, FEC failing” for c3.`), p.after);
  assert.equal(pctText(stateShare(s, `main:${radar.id}`)), '0.00039%');
  assert.ok(p.what.includes('0.10%'), p.what);
  // The radar sends outside the receive band, so the harm is the LNA's gain, not I.
  assert.ok(radar.fMHz < 3400, radar.fMHz);
  assert.ok(p.what.includes(`The ASR-9 sends near ${radar.fMHz} MHz, outside the receive band, so the radar lands on no carrier and adds nothing to the I column.`), p.what);
  const main = r.runs[`main:${radar.id}`], L = main.stages[0], w = [...main.carriers].sort((a, b) => a.marginDb - b.marginDb)[0];
  for (const c of main.carriers) assert.equal(c.iDbm, -Infinity, c.id);
  assert.equal(fmt(L.inDbm - L.p1dbInDbm), '41.1');
  assert.ok(p.after.includes(`In the main beam the LNA input reaches ${fmt(L.inDbm)} dBm, 41.1 dB past the LNA’s input P1dB, so the LNA’s gain collapses.`), p.after);
  assert.ok(p.after.includes(`Carrier ${w.id}’s C falls from ${fmt(row(r, w.id).cDbm)} to ${fmt(w.cDbm)} dBm, and the Feed box’s Tsys jumps from ${fmt(r.runs.clear.tsysK, 0)} K to ${fmt(main.tsysK, 0)} K: desensitization.`), p.after);
  assert.equal(fmt(main.tsysK, 0), '233');
  assert.ok(p.after.includes(`Error correction rides through most ${radar.pulseUs} µs hits, so the steady model is pessimistic.`), p.after);
  assert.ok(p.what.includes(`The ASR-9 sends a ${radar.pulseUs} µs pulse ${radar.prfHz} times a second`), p.what);
  assert.match(p.after, /so the steady model is pessimistic\. The pass rule judges the steady states and lists the main beam as an outage\.$/);
  assert.equal(all(p).match(/pessimistic/g).length, 1, 'pessimistic appears once, with its reason');
  assert.deepEqual(SITE_LESSONS[4].uses.filter((x) => ['desensitization', 'tsys'].includes(x)), ['desensitization', 'tsys']);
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
  assert.match(p.what, /Carrier c1’s C\/\(N\+I\) is below −3 dB, so the receiver loses c1 completely: Lost\. Carriers c2 and c3 are Demod locked, FEC failing/);
  assert.ok(!SITE_LESSONS[5].show.includes('siteRejectionBox'));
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
  // The long side-lobe pulse leaves every margin as between pulses, so the text says the 8.0% costs nothing.
  assert.deepEqual(r.runs[`side:${long.id}`].carriers.map((c) => fmt(c.marginDb)), r.runs.clear.carriers.map((c) => fmt(c.marginDb)));
  assert.ok(p.after.includes(`Even so, the side-lobe pulse leaves every margin as between pulses, so the ${share} costs nothing here.`), p.after);
  assert.match(p.after, /A steady model is pessimistic when each pulse is short enough for error correction to ride through, as with step 5’s 1 µs pulses\. A steady model is optimistic when one pulse wipes out more symbols in a row than error correction can fix, and an 80 µs pulse that cost margin would do that\.$/);
  assert.match(p.what, /Once a pulse tab is chosen, a Radar shown list under the tabs offers each pulse\./);
  assert.match(p.do, /compare the percentage under the tab name with the ASR-9’s 0\.10% from step 5/);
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
  for (const term of ['Desensitization', 'Spectral regrowth', 'Crest factor', 'Out-of-band emission', 'Duty cycle', 'Waveguide cutoff', 'Tsys']) {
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
