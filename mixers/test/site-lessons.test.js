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
  assert.deepEqual(SITE_LESSONS.map((l) => l.title), ['A clean site', 'A 5G macro cell next door', 'The 4000 to 4200 MHz filter in place',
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
  assert.match(p.what, /and the Need column, the C\/\(N\+I\) the carrier’s MODCOD \(modulation and coding setting\) needs to decode cleanly\./);
  assert.ok(p.after.includes('Below Need, the demodulator, the receiver stage that recovers the symbols, still holds the carrier, but the receiver’s forward error correction (FEC) fails: Demod locked, FEC failing.'), p.after);
  assert.match(p.do, /c1/);
  for (const c of r.runs.clear.carriers) assert.ok(p.after.includes(`${fmt(c.marginDb, 2)} dB`), `${c.id} margin in: ${p.after}`);
  assert.ok(p.what.includes('a feed, a Pre-filter box set to None, an LNA, a cable and a downconverter'), p.what);
  // What's happening runs out of room, so the I column sentence sits in the Do, where the learner reads the Carriers table.
  assert.ok(p.what.includes('Three satellite carriers arrive with no interferer.'), p.what);
  const c1 = row(r, 'c1');
  assert.equal(Math.round((c1.nDbm - c1.iDbm) / 5) * 5, 75);
  assert.ok(p.do.includes('Margin and State. The I column shows only tiny products the carriers make with each other, about 75 dB below N.'), p.do);
  assert.doesNotMatch(all(p), /nothing else on the air/);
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
  assert.ok(p.after.includes('The gain drop alone costs nothing, because C and N fall together. What does hurt c1 is the downconverter mixer’s spur.'), p.after);
  assert.doesNotMatch(all(p), /desensitization/i);
  assert.ok(!SITE_LESSONS[1].introduces.includes('desensitization') && SITE_LESSONS[1].introduces.includes('spectral-regrowth'));
  // The c1 spur comes from the downconverter's mixer, and the Products table lists the whole spur, of which c1 takes a part.
  const spur = productList(r.runs.clear.nodes.ifOut).find((b) => b.origin === row(r, 'c1').iBreakdown[0].label);
  assert.equal(spur.kind, 'spur', 'the Stage column reads Mixer, the mixer inside the downconverter');
  assert.ok(p.after.includes(`Of the spur’s ${fmt(spur.avgDbm)} dBm in the Products and spurs table, only the ${fmt(row(r, 'c1').iDbm)} dBm inside c1’s bandwidth, c1’s I column, counts, so c1’s margin falls`), p.after);
  assert.equal(fmt(spur.avgDbm), '−33.7');
  // The downconverter's own average input is past P1dB, the "past P1dB" badge, and the weak carriers lose gain too.
  assert.ok(D.inDbm > D.p1dbInDbm && D.pastP1dB, `${D.inDbm} ${D.p1dbInDbm}`);
  assert.ok(p.what.includes('A strong signal near P1dB lowers the gain for every signal passing through, so the weak carriers lose gain too.'), p.what);
  assert.ok(p.what.endsWith('After the LNA’s gain, the 5G average itself is past the downconverter’s P1dB: the Downconverter box’s “past P1dB” badge.'), p.what);
  assert.ok(p.do.startsWith('Part 1, gain: compare c2’s C, N and C/(N+I) in the Carriers table'), p.do);
  assert.ok(p.do.includes('Part 2, harm: set Point to LNA output, above the spectrum, and find “Spectral regrowth” in the spectrum legend, the 5G block widened by the LNA.'), p.do);
  assert.equal(p.do.match(/spectral regrowth/gi).length, 1, p.do);
  assert.ok(p.do.includes('Click the Downconverter box in the C-band site chain box: the Downconverter panel under the chain shows the downconverter’s own input past P1dB.'), p.do);
  assert.ok(p.what.includes(`peaks, ${fmt(s.interferers[0].crestDb, 0)} dB higher (Crest factor on the 5G macro cell 1 card in the Interferers section)`), p.what);
  for (const id of ['siteInterfererBox', 'siteSpecBox']) assert.ok(SITE_LESSONS[1].show.includes(id), id);
  assert.match(p.what, /peaks past P1dB/);
  // The Do quotes step 1's c2 row, then sends the learner to the Downconverter panel (gain), the regrowth and the product (harm) in that order.
  const c2 = row(clean, 'c2');
  assert.ok(p.do.includes(`with step 1’s ${fmt(c2.cDbm)} dBm, ${fmt(c2.nDbm)} dBm and ${fmt(c2.esN0Db)} dB.`), p.do);
  assert.deepEqual([c2.cDbm, c2.nDbm, c2.esN0Db].map((x) => fmt(x)), ['−28.5', '−40.4', '11.8']);
  assert.ok(p.do.indexOf('Click the Downconverter box') < p.do.indexOf('set Point to LNA output') && p.do.indexOf('set Point to LNA output') < p.do.indexOf('Find “'), p.do);
  assert.equal(SITE_KINDS.self.name, 'Spectral regrowth', 'the legend names regrowth');
  assert.ok(r.runs.clear.nodes.lnaOut.blocks.some((b) => b.kind === 'self'), 'regrowth shows at the LNA output');
  assert.match(p.do, /Downconverter box/);
  assert.ok(p.do.includes('4·LO − 3·5G macro cell 1'), p.do);
  assert.equal(row(r, 'c1').iBreakdown[0].label, '4·LO − 3·macro5g-1');
  assert.ok(p.what.includes(fmt(L.inDbm)) && p.after.includes(fmt(L.smallGainDropDb, 2)), p.what);
  assert.ok(p.after.includes(fmt(row(r, 'c1').iDbm)), p.after);
  assert.ok(p.after.includes(`${fmt(row(clean, 'c1').marginDb, 2)} dB to ${fmt(row(r, 'c1').marginDb, 2)} dB`), p.after);
});

test('step 3: the 4000 to 4200 MHz filter is in, the LNA drive drops, and Tsys rises', () => {
  const s = lessonSite(2), r = siteResults(s), p = stepText(2), L = r.runs.clear.stages[0], clean = siteResults(lessonSite(0));
  assert.equal(s.preFilter, 'band40');
  assert.ok(L.inDbm < siteResults(lessonSite(1)).runs.clear.stages[0].inDbm - 20);
  assert.ok(p.what.includes(fmt(L.inDbm)), p.what);
  assert.match(p.do, /Set Point to LNA output, above the spectrum, and find the 5G block, now below the noise floor\. Then read Tsys, the system noise temperature, in the Feed box/);
  // The 5G block against the noise floor at the LNA output, per MHz as the spectrum draws both.
  const over = (i) => { const run = siteResults(lessonSite(i)).runs.clear.nodes.lnaOut; return densityDbm(run.blocks.find((b) => b.id === 'macro5g-1')) - run.noiseDbmPerHz - 60; };
  assert.ok(over(2) < 0 && over(1) > 0, `${over(2)} ${over(1)}`);
  assert.ok(p.after.includes(`At the LNA output the 5G block now sits ${fmt(-over(2))} dB below the noise floor. In step 2 the 5G block stood ${fmt(over(1))} dB above the noise floor.`), p.after);
  assert.ok(p.after.includes(`Tsys is t${TERMS.Tsys.slice(1)} The Feed box’s Tsys`), p.after); // the glossary term, not a copy
  assert.deepEqual(SITE_LESSONS[2].introduces, ['tsys']);
  assert.equal(CONCEPTS.tsys.def, TERMS.Tsys);
  assert.equal(fmt(clean.runs.clear.tsysK, 0), '80');
  assert.equal(fmt(r.runs.clear.tsysK, 0), '120');
  // The 1.7 dB is c2's C/(N+I) drop between the two readouts the Carriers table shows, 11.8 and 10.1 dB. That drop is the Tsys rise, which already holds the filter's loss.
  assert.deepEqual([fmt(row(clean, 'c2').esN0Db), fmt(row(r, 'c2').esN0Db)], ['11.8', '10.1']); assert.equal(fmt(s.preFilterEdit.band40.lossDb), '0.5');
  assert.ok(Math.abs(row(clean, 'c2').marginDb - row(r, 'c2').marginDb - (row(clean, 'c2').esN0Db - row(r, 'c2').esN0Db)) < 1e-9, 'the margin falls by the C/(N+I) drop');
  assert.ok(Math.abs(10 * Math.log10(r.runs.clear.tsysK / clean.runs.clear.tsysK) - (row(clean, 'c2').esN0Db - row(r, 'c2').esN0Db)) < 0.05, 'the C/(N+I) drop is the Tsys rise');
  assert.ok(p.after.includes('The Feed box’s Tsys rises from 80 K to 120 K, a rise that already includes the filter’s 0.5 dB loss, so c2’s C/(N+I) falls 1.7 dB and c2’s margin falls from 5.21 dB to 3.46 dB.'), p.after);
  assert.doesNotMatch(p.after, /also taken off/);
  assert.doesNotMatch(p.after, /noise floor rises/);
  assert.equal(TERMS.Tsys, 'The system noise temperature: the whole chain’s noise stated in kelvin, another way to give a noise figure. A higher Tsys means a higher noise floor.');
  assert.ok(SITE_LESSONS[2].show.includes('siteChainBox'));
  assert.equal(row(r, 'c1').iBreakdown[0].kind, 'oobe', 'what is left on c1 is the 5G emission');
  assert.ok(p.what.includes(`falls from ${fmt(row(siteResults(lessonSite(1)), 'c1').iDbm)} dBm to ${fmt(row(r, 'c1').iDbm)} dBm. The ${fmt(row(r, 'c1').iDbm)} dBm left is the 5G cell’s emission inside the band, which step 4 covers.`), p.what);
  assert.ok(p.after.includes(`${fmt(row(clean, 'c2').marginDb, 2)} dB to ${fmt(row(r, 'c2').marginDb, 2)} dB`), p.after);
  assert.ok(p.what.includes(`c1’s margin is now ${fmt(row(r, 'c1').marginDb, 2)} dB`), p.what);
  assert.ok(SITE_LESSONS[2].show.includes('siteSpecBox'));
});

test('step 4: out-of-band emission fails the site, and only distance helps', () => {
  const s = lessonSite(3), r = siteResults(s), p = stepText(3);
  assert.equal(s.preFilter, 'band40');
  assert.ok(!r.verdict.pass);
  const worst = [...r.runs.clear.carriers].sort((a, b) => a.marginDb - b.marginDb)[0];
  assert.equal(worst.iBreakdown[0].kind, 'oobe');
  assert.ok(rejectionNeeded(s, worst.id).every((x) => x.reason === 'oobe'));
  assert.ok(p.what.includes(fmt(worst.iDbm)) && p.what.includes(`${fmt(worst.marginDb, 2)} dB of margin`) && p.what.includes(RECEIVER_NAMES[worst.state]), p.what);
  assert.deepEqual(r.runs.clear.carriers.filter((c) => c.state === 'marginal').map((c) => c.id), ['c1', 'c2']);
  assert.match(p.what, /Carriers c1 and c2 are only Marginal, so the site fails/);
  assert.match(p.do, /^Read the Rejection needed section\. Find “Out-of-band emission at the feed”/);
  assert.ok(p.after.includes(`Carrier c3’s I of ${fmt(row(done(3), 'c3').iDbm)} dBm is larger because the Carriers table reads after the LNA and downconverter gain. Distance helped, and no filter can:`), p.after);
  assert.equal(fmt(row(done(3), 'c3').iDbm), '−50.5');
  assert.match(p.do, /Find “Out-of-band emission at the feed” on the 5G macro cell 1 card in the Interferers section\./);
  assert.match(p.what, /The model assumes −13 dBm per MHz, a regulatory limit, across 4000 to 4200 MHz/);
  assert.doesNotMatch(all(p), /FCC|conducted/);
  assert.match(p.do, /type 300 in the 5G macro cell 1 card’s Distance/);
  // The Do: at 300 m every carrier is Locked again, c3 with about 1.2 dB.
  const d = done(3);
  assert.equal(SITE_LESSONS[3].apply(lessonSite(3)).interferers[0].distanceM, 300);
  assert.ok(d.verdict.pass);
  for (const c of d.runs.clear.carriers) assert.equal(c.state, 'locked', c.id);
  assert.equal(fmt(row(d, 'c3').marginDb), '1.2');
  assert.ok(p.after.includes(`${fmt(row(d, 'c3').marginDb, 2)} dB of margin`), p.after);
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
  assert.ok(p.what.startsWith('No pre-filter or 5G cell now. '), p.what);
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
  const dwellShare = pctText(radarOutage(radar).dwellMs / 1000 / radar.scanPeriodS);
  assert.equal(dwellShare, '0.39%');
  assert.ok(p.what.endsWith(`The main beam faces the dish for ${dwell} ms of each 4.8 s sweep, ${dwellShare} of the time, and the 0.10% duty cycle cuts that to 0.00039%.`), p.what);
  assert.ok(p.after.includes(`The Outage cells report the whole ${dwell} ms pass, because the model treats the pass as if the radar sent without stopping.`), p.after);
  assert.doesNotMatch(p.after, /0\.00039%/, 'the arithmetic sits in What’s happening');
  assert.ok(p.do.startsWith('The radar’s antenna has a main beam and side lobes, like the Peaker dish. With a radar present, the State column in the Carriers table splits into one column per Radar time state tab. Click each Radar time state tab and watch the LNA box’s input and badge, the Feed box’s Tsys, and C and N in the Carriers table.'), p.do);
  assert.ok(p.do.endsWith('Then scroll the Carriers table to the right to the Outage column, which reads “Marginal” for c1 and c2 and “Demod locked, FEC failing” for c3.'), p.do);
  assert.equal(pctText(stateShare(s, `main:${radar.id}`)), '0.00039%');
  assert.ok(p.what.includes('0.10%'), p.what);
  // The radar sends outside the receive band, so the harm is the LNA's gain, not I.
  assert.ok(radar.fMHz < 3400, radar.fMHz);
  assert.ok(p.what.includes(`The ASR-9 sends near ${radar.fMHz} MHz, outside the receive band, so the radar adds nothing to the I column.`), p.what);
  const main = r.runs[`main:${radar.id}`], L = main.stages[0], w = [...main.carriers].sort((a, b) => a.marginDb - b.marginDb)[0];
  for (const c of main.carriers) assert.equal(c.iDbm, -Infinity, c.id);
  assert.equal(fmt(L.inDbm - L.p1dbInDbm), '41.1');
  assert.ok(p.after.includes(`In the main beam the LNA input reaches ${fmt(L.inDbm)} dBm, 41.1 dB past input P1dB, so the LNA’s gain collapses.`), p.after);
  assert.ok(p.after.includes(`Carrier ${w.id}’s C falls from ${fmt(row(r, w.id).cDbm)} to ${fmt(w.cDbm)} dBm. Noise from later stages now counts, so the Feed box’s Tsys jumps from ${fmt(r.runs.clear.tsysK, 0)} K to ${fmt(main.tsysK, 0)} K, and the noise floor rises against the carrier: desensitization.`), p.after);
  assert.equal(fmt(main.tsysK, 0), '233');
  assert.ok(p.after.includes(`Error correction rides through most ${radar.pulseUs} µs hits, so the steady model is pessimistic.`), p.after);
  assert.ok(p.what.includes(`The ASR-9 sends a ${radar.pulseUs} µs pulse ${radar.prfHz} times a second`), p.what);
  assert.match(p.after, /so the steady model is pessimistic\. The pass rule judges only the between-pulses and side-lobe states, so the site still passes\.$/);
  // c1's main-beam margin is just under 1 dB: two decimals keep the Margin cell from reading 1.0 beside Marginal.
  const c1m = main.carriers.find((c) => c.id === 'c1');
  assert.deepEqual([fmt(c1m.marginDb, 2), c1m.state], ['0.96', 'marginal']);
  assert.equal(all(p).match(/pessimistic/g).length, 1, 'pessimistic appears once, with its reason');
  assert.ok(SITE_LESSONS[4].introduces.includes('desensitization') && !SITE_LESSONS[4].uses.includes('desensitization'));
  assert.ok(SITE_LESSONS[4].uses.includes('tsys'));
  assert.equal(TERMS.Desensitization, 'A receiver losing sensitivity because a strong signal drives an amplifier into compression. The weak signal and the amplifier’s own noise lose gain together, so the harm is that noise from later stages counts for more: Tsys and the noise floor rise against the carrier.');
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
  assert.ok(p.what.startsWith('No pre-filter. '), p.what);
  assert.ok(p.what.includes('Either cell alone leaves every carrier Locked (remove either card to check).'), p.what);
  assert.match(p.what, /lands at 4100 MHz \(1650 MHz in the IF column\), right on the carriers/);
  assert.equal(row(r, 'c1').state, 'lost');
  assert.match(p.what, /Carrier c1’s C\/\(N\+I\) is below −3 dB, so c1 is Lost\. Carriers c2 and c3 are Demod locked, FEC failing/);
  assert.ok(!SITE_LESSONS[5].show.includes('siteRejectionBox'));
  assert.ok(SITE_LESSONS[5].show.includes('sitePreFilter'));
  const origin = '2·macro5g-2 − macro5g-1';
  // The product forms in both stages, more strongly in the overdriven downconverter.
  const lvl = (pre) => productList(r.runs.clear.nodes.ifOut).find((b) => b.origin === origin && b.id.startsWith(pre)).avgDbm;
  assert.ok(lvl('dc:') > lvl('lna:') && r.runs.clear.stages[1].pastP1dB, `${lvl('dc:')} ${lvl('lna:')}`);
  assert.ok(p.what.includes('Together the two cells mix in the LNA and again, more strongly, in the overdriven downconverter, so the product appears twice in the Products and spurs table.'), p.what);
  assert.ok(p.what.includes('The third-order product 2 × 3925 − 3750 (2·5G macro cell 2 − 5G macro cell 1 in the table) lands at 4100 MHz'), p.what);
  assert.ok(productList(r.runs.clear.nodes.ifOut).some((b) => b.origin === origin), 'the product is in the Products and spurs table');
  const d = done(5);
  assert.equal(SITE_LESSONS[5].apply(lessonSite(5)).preFilter, 'band40');
  assert.ok(!productList(d.runs.clear.nodes.ifOut).some((b) => b.origin === origin), 'the filter takes the product out of the table');
  assert.ok(d.verdict.pass);
  assert.deepEqual(d.runs.clear.carriers.map((c) => [c.state, fmt(c.marginDb)]), [['locked', '3.8'], ['locked', '3.5'], ['locked', '2.3']]);
  for (const c of d.runs.clear.carriers) assert.ok(p.after.includes(`${fmt(c.marginDb, 2)} dB for ${c.id}`), p.after);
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
  assert.deepEqual(r.runs[`side:${long.id}`].carriers.map((c) => fmt(c.marginDb, 2)), r.runs.clear.carriers.map((c) => fmt(c.marginDb, 2)));
  // The ending says what the screen shows: every carrier Locked in every state, and the site passes.
  assert.ok(Object.values(r.runs).every((run) => run.carriers.every((c) => c.state === 'locked')) && r.verdict.pass);
  const sideM = r.runs[`side:${long.id}`].carriers.map((c) => fmt(c.marginDb, 2));
  assert.deepEqual(sideM, ['5.59', '5.21', '4.04']);
  assert.ok(p.after.endsWith('Every carrier stays Locked in every state, so the site passes. Here the 80 µs side-lobe pulse leaves every margin the same as between pulses. A stronger long pulse would matter more, because one 80 µs pulse wipes out more symbols in a row than error correction can fix.'), p.after);
  // With a radar the Carriers table has one state column per tab, named as the tabs are, and no State column.
  assert.match(ui, /const KIND_NAMES = \{ clear: 'Between pulses', side: 'Side-lobe pulse', main: 'Main-beam pulse'/);
  assert.match(ui, /kinds\.map\(\(k\) => \(kinds\.length > 1 \? KIND_NAMES\[k\] : 'State'\)\)/);
  assert.ok(p.do.startsWith('Click the Main-beam pulse tab and read c3’s Margin and c3’s Main-beam pulse column in the Carriers table. Then click the Side-lobe pulse tab, check the Radar shown list is on the 80 µs pulse, and compare'), p.do);
  assert.match(p.what, /Once a pulse tab is chosen, a Radar shown list under the tabs offers each pulse\./);
  assert.match(p.do, /compare the percentage under the tab name with the ASR-9’s 0\.10% from step 5/);
  assert.doesNotMatch(all(p), /8\.1%/);
  // The main beam: the LNA is past P1dB and c3's C falls 24 dB, but Tsys barely rises, so c3 stays Locked. The Main-beam tab opens on the long pulse.
  const main = r.runs[`main:${long.id}`], c3 = main.carriers.find((c) => c.id === 'c3');
  assert.ok(main.stages[0].pastP1dB);
  assert.deepEqual([fmt(main.stages[0].inDbm), fmt(row(r, 'c3').cDbm), fmt(c3.cDbm), fmt(main.tsysK, 0), fmt(c3.marginDb, 2)], ['−24.4', '−32.1', '−56.0', '83', '3.90']);
  assert.ok(p.after.startsWith('In the main beam the LNA input reaches −24.4 dBm, past P1dB, and c3’s C falls from −32.1 to −56.0 dBm. But the Feed box’s Tsys rises only to 83 K, so noise from later stages adds little and c3 stays Locked with 3.90 dB of margin. '), p.after);
  assert.doesNotMatch(p.after, /because the ASR-11 is weaker/);
  // A c3 that loses lock in the main beam gets the plain sentence, never "adds little … stays".
  const weak = lessonSite(6); weak.carriers[2].eirpDbw -= 5;
  const w = stepText(6, weak).after;
  assert.ok(w.includes('The Feed box’s Tsys rises to 83 K, and c3 is Demod locked, FEC failing with −1.10 dB of margin.'), w);
  assert.doesNotMatch(w, /adds little|c3 stays/);
});

test('clarity site 3: margins read to two decimals on the page, and the state phrase puts the radar name last', () => {
  assert.match(ui, /cell\(fmt\(x\.marginDb, 2\), `Margin = C\/\(N\+I\) − need = \$\{fmt\(x\.esN0Db, 2\)\} − \$\{fmt\(x\.needDb, 2\)\} = \$\{fmt\(x\.marginDb, 2\)\} dB\.`\)/);
  assert.match(ui, /`Worst \$\{statePhrase\(key\)\}: margin \$\{fmt\(w\.marginDb, 2\)\} dB/);
  const strings = stringsOf(ui);
  assert.ok(strings.includes('during a side-lobe pulse from the 0') && strings.includes('during a main-beam pass of the 0'), 'statePhrase');
  assert.ok(!strings.some((s) => s.includes('during the 0 side-lobe pulse') || s.includes('during the 0 main-beam pass')), 'old statePhrase');
  // A carrier nothing overlaps reads None in the I column, as the Outage column does.
  assert.match(ui, /cell\(Number\.isFinite\(x\.iDbm\) \? fmt\(x\.iDbm\) : 'None'/);
});

test('clarity site 4: the Input P1dB line follows the model, the regrowth color stands apart, and the timeline gives both shares', () => {
  // The panel line's formula is the model's: input P1dB = output P1dB − gain + 1 dB.
  const s = lessonSite(1), [L, D] = siteResults(s).runs.clear.stages;
  assert.equal(L.p1dbInDbm, s.lna.p1dbDbm - s.lna.gainDb + 1);
  assert.equal(D.p1dbInDbm, s.dc.p1dbDbm - s.dc.convGainDb + 1);
  assert.equal(fmt(L.p1dbInDbm), '−49.0');
  assert.ok(stringsOf(ui).includes('Input P1dB 0 dBm (output P1dB − 0 + 1 dB)'), 'Input P1dB line');
  assert.ok(ui.includes('Input P1dB ${fmt(stage.p1dbInDbm)} dBm'), 'the line quotes the stage, as the step text does');
  assert.equal(SITE_KINDS.self.color, '#62c25a', 'a green, well away from the blue third-order bars');
  const plots = readFileSync(new URL('../src/site/plots.js', import.meta.url), 'utf8');
  assert.ok(plots.includes('of the time). Pulses ${pctText(x.share.main)} of the time.'), 'timeline main-beam line');
  assert.match(plots, /% of rotations, /);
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
