import test from 'node:test';
import assert from 'node:assert/strict';
import { CONCEPTS, checkPath } from './concepts.js';
import { TERMS } from './suite.js';
import { learnerTextFaults } from './learner-text.js';
import { LABS } from './suite.js';
import { readFileSync } from 'node:fs';
import { LESSONS } from '../analyzer/src/lessons.js';
import { CASES as STATION, HOWTO_TAGS } from '../analyzer/src/station.js';
import { WATCH_TAGS } from '../analyzer/src/watch.js';
import { STEPS as PEAKER } from '../peaker/src/lessons.js';
import { GUIDE } from '../peaker/src/guide.js';
import { STEPS as MIXER } from '../mixers/src/steps.js';
import { LESSONS as MIXER_LESSONS } from '../mixers/src/lessons.js';
import { SITE_LESSONS } from '../mixers/src/site/lessons.js';
import { STEPS as LINK } from '../linkbudget/src/steps.js';
import { LESSONS as LINK_LESSONS } from '../linkbudget/src/lessons.js';
import { STEPS as INTF } from '../interference/src/steps.js';
import { LESSONS as INTF_LESSONS } from '../interference/src/lessons.js';
import { CASES as INTF_CASES } from '../interference/src/model.js';
import { STEPS as DVB } from '../dvbs2/src/steps.js';
import { LESSONS as DVB_LESSONS } from '../dvbs2/src/lessons.js';
import { STEPS as TS } from '../troubleshoot/src/steps.js';
import { TICKETS as TS_TICKETS, REPORT_TAGS as TS_REPORT } from '../troubleshoot/src/model.js';

// The labs already reworked for the new audience, each with its walk: Learn steps first, then guided steps on other tabs.
const REWORKED = {
  analyzer: () => [
    ...LESSONS.map((l) => ({ where: `analyzer learn ${l.id}`, ...l })),
    { where: 'analyzer station how-to', ...HOWTO_TAGS },
    ...STATION.map((c) => ({ where: `analyzer station case ${c.id}`, ...c })),
    { where: 'analyzer watch tab', ...WATCH_TAGS },
  ],
  peaker: () => [
    ...PEAKER.map((l) => ({ where: `peaker learn ${l.id}`, ...l })),
    ...GUIDE.map((g, k) => ({ where: `peaker experiment ${k + 1}`, ...g })),
  ],
  mixers: () => [
    ...MIXER.map((l) => ({ where: `mixers learn ${l.id}`, ...l })),
    ...Object.entries(MIXER_LESSONS).flatMap(([scene, list]) => list.map((l, k) => ({ where: `mixers ${scene} experiment ${k + 1}`, ...l }))),
    ...SITE_LESSONS.map((l, k) => ({ where: `mixers site step ${k + 1}`, ...l })),
  ],
  linkbudget: () => [
    ...LINK.map((l) => ({ where: `linkbudget learn ${l.id}`, ...l })),
    ...LINK_LESSONS.map((l, k) => ({ where: `linkbudget experiment ${k + 1}`, ...l })),
  ],
  interference: () => [
    ...INTF.map((l) => ({ where: `interference learn ${l.id}`, ...l })),
    ...INTF_LESSONS.map((l, k) => ({ where: `interference experiment ${k + 1}`, ...l })),
    ...INTF_CASES.map((c) => ({ where: `interference ticket ${c.id}`, ...c })),
  ],
  dvbs2: () => [...DVB.map((l) => ({ where: `dvbs2 learn ${l.id}`, ...l })), ...DVB_LESSONS.map((l, k) => ({ where: `dvbs2 experiment ${k + 1}`, ...l }))],
  troubleshoot: () => [...TS.map((l) => ({ where: `troubleshoot learn ${l.id}`, ...l })), ...TS_TICKETS.map((t, k) => ({ where: `troubleshoot ticket ${k + 1}`, ...t })), { where: 'troubleshoot report tab', ...TS_REPORT }],
};
const path = () => LABS.filter((l) => REWORKED[l.id]).flatMap((l) => REWORKED[l.id]());

test('every reworked lab is a real lab', () => {
  for (const id of Object.keys(REWORKED)) assert.ok(LABS.some((l) => l.id === id), id);
});
test('the walk takes every Learn step before any other tab', () => {
  const w = path().map((s) => s.where);
  assert.equal(w.findIndex((x) => !x.startsWith('analyzer learn')), LESSONS.length);
});
test('Peaker takes every Learn step before its experiments', () => {
  const w = path().map((s) => s.where).filter((x) => x.startsWith('peaker'));
  assert.equal(w.findIndex((x) => !x.startsWith('peaker learn')), PEAKER.length);
});
test('the Mixer Lab takes Learn, then the experiments, then the C-band site', () => {
  const w = path().map((s) => s.where).filter((x) => x.startsWith('mixers'));
  assert.equal(w.findIndex((x) => !x.startsWith('mixers learn')), MIXER.length);
  assert.equal(w.findIndex((x) => x.startsWith('mixers site')), w.length - SITE_LESSONS.length);
});
test('the Link Budget Lab takes Learn, then the experiments', () => {
  const w = path().map((s) => s.where).filter((x) => x.startsWith('linkbudget'));
  assert.equal(w.findIndex((x) => !x.startsWith('linkbudget learn')), LINK.length); assert.equal(w.length, LINK.length + LINK_LESSONS.length);
});
test('the Interference Lab takes Learn, then the experiments, then the tickets', () => {
  const w = path().map((s) => s.where).filter((x) => x.startsWith('interference'));
  assert.equal(w.findIndex((x) => !x.startsWith('interference learn')), INTF.length);
  assert.equal(w.findIndex((x) => x.startsWith('interference ticket')), INTF.length + INTF_LESSONS.length); assert.equal(w.length, INTF.length + INTF_LESSONS.length + INTF_CASES.length);
});
test('the DVB-S2 Overlay Lab takes Learn, then the experiments', () => {
  const w = path().map((s) => s.where).filter((x) => x.startsWith('dvbs2'));
  assert.equal(w.findIndex((x) => !x.startsWith('dvbs2 learn')), DVB.length); assert.equal(w.length, DVB.length + DVB_LESSONS.length);
});
test('the DVB-S2 Overlay Lab introduces overlay, capture, hysteresis and content authentication', () => {
  for (const id of ['overlay', 'capture', 'hysteresis', 'content-authentication']) assert.ok(DVB.some((s) => s.introduces.includes(id)), id);
});
test('the two glossary rewordings pass the text rules and keep the facts, and no DVB-S2 concept says it or its', () => {
  for (const t of [TERMS.PLHEADER, TERMS.CID]) assert.deepEqual(learnerTextFaults(t), []);
  assert.match(TERMS.PLHEADER, /the frame’s MODCOD/); assert.match(TERMS.CID, /weak identifying signal/); assert.doesNotMatch(TERMS.PLHEADER + TERMS.CID, /\bits?\b|low-level/i);
  for (const id of ['transport-stream', 'plheader', 'ldpc', 'bch', 'overlay', 'es-n-i', 'service-monitoring', 'acquisition', 'capture', 'service-identity', 'hysteresis', 'content-authentication', 'cid']) assert.doesNotMatch(CONCEPTS[id].def, /\bits?\b/i, id);
});
test('the Field Troubleshooter takes Learn, then the tickets, then the report tab', () => {
  const w = path().map((s) => s.where).filter((x) => x.startsWith('troubleshoot'));
  assert.equal(w.findIndex((x) => !x.startsWith('troubleshoot learn')), TS.length); assert.equal(w.length, TS.length + TS_TICKETS.length + 1); assert.equal(w.at(-1), 'troubleshoot report tab');
});
test('the Field Troubleshooter introduces the five concepts, all in Learn', () => {
  for (const id of ['troubleshooting-method', 'lnb-power', 'search-range', 'noc', 'escalation']) assert.ok(TS.some((s) => s.introduces.includes(id)), id);
  assert.ok(TS_TICKETS.every((t) => t.introduces.length === 0)); assert.deepEqual(TS_REPORT.introduces, []);
});
test('the Interference Lab introduces IQ, Constellation and polarization, and every ticket introduces nothing', () => {
  for (const id of ['iq', 'constellation', 'polarization', 'cross-polarization', 'power-robbing']) assert.ok(INTF.some((s) => s.introduces.includes(id)), id);
  for (const c of INTF_CASES) assert.deepEqual(c.introduces, [], c.id);
  assert.equal(CONCEPTS['test-tone'].seeAlso, 'CW');
});
test('Es/N0 no longer leans on matched filtering, and link margin names both labs', () => {
  assert.doesNotMatch(TERMS['Es/N0'], /matched filtering/); assert.equal(CONCEPTS['es-n0'].def, TERMS['Es/N0']);
  assert.match(CONCEPTS['link-margin'].def, /Need column on the C-band site or Needed in the Link Budget Lab/);
});
test('the Link Budget Lab introduces Es/N0, MODCOD and FEC, as the Mixer design promised', () => {
  for (const id of ['es-n0', 'modcod', 'fec']) assert.ok(LINK.some((s) => s.introduces.includes(id)), id);
});
test('mixer is lab 1\'s concept, broadened, and step 2 lists it in uses', () => {
  assert.match(CONCEPTS.mixer.def, /move the signal to new frequencies/);
  assert.ok(MIXER.find((s) => s.id === 'lo').uses.includes('mixer'));
});
test('the reworded glossary terms are plain and true for mixers', () => {
  assert.doesNotMatch(TERMS.IP3, /extrapolated/); assert.match(TERMS.Compression, /amplifier’s or a mixer’s/); assert.doesNotMatch(TERMS.Compression, /\bits\b/); assert.match(TERMS.Saturation, /amplifier’s or a mixer’s/);
  assert.equal(CONCEPTS.backoff.seeAlso, 'IBO');
});
test('antenna gain points to dBi and is not the amplifier gain', () => {
  assert.equal(CONCEPTS['antenna-gain'].seeAlso, 'dBi');
  assert.notEqual(CONCEPTS['antenna-gain'], CONCEPTS.gain);
});
test('the search step says what Start and Stop set', () => {
  assert.match(LESSONS.find((l) => l.id === 'search').do, /Start sets the frequency at the left edge of the analyzer screen, and Stop sets the frequency at the right edge\./);
});
test('the channel power step links the symbol rate to the carrier width in hertz', () => {
  assert.match(LESSONS.find((l) => l.id === 'chpower').what, /A carrier’s width at the points 3 dB below the carrier’s flat top is about equal to the carrier’s symbol rate/);
  assert.match(LESSONS.find((l) => l.id === 'chpower').what, /called the occupied bandwidth/);
  assert.match(LESSONS.find((l) => l.id === 'bw3db').what, /3 dB bandwidth, also called the noise bandwidth or effective bandwidth/);
});
test('3 dB bandwidth uses the re-referenced Delta method, and the markers step teaches the step keys', () => {
  const bw = LESSONS.find((l) => l.id === 'bw3db').do;
  assert.match(bw, /until Δ1 reads −3 dB\. Press the Delta softkey again/);
  assert.match(bw, /until Δ1 reads 0 dB/);
  assert.match(LESSONS.find((l) => l.id === 'markers').do, /The ▲ and ▼ step keys, just below the knob/);
  assert.match(LESSONS.find((l) => l.id === 'zoom').do, /Press ▼, the step key just below the knob/);
});
test('clarity review fixes: Enter for a unitless entry, and the 23rd step is about the offset only', () => {
  const by = (id) => LESSONS.find((l) => l.id === id);
  assert.match(by('watch').do, /type 20 on the keypad, then press Enter/);
  assert.match(by('watch').what, /Trace 1 is yellow, Trace 2 is blue and Trace 3 is purple/);
  assert.match(by('flow').do, /Type 40, then press the dB key/);
  assert.doesNotMatch(by('flow').do, /DC block|Meter/);
});
test('second clarity review fixes', () => {
  const by = (id) => LESSONS.find((l) => l.id === id);
  assert.match(by('chpower').do, /wait for a full sweep, then press PEAK/i);
  assert.match(by('bw3db').do, /Press ▲ twice/);
  assert.match(by('bw3db').do, /The sweep restarts/);
  assert.match(by('preamp').do, /is the sweep line/); // the first step slow enough to show the sweep line
  assert.match(by('avgtype').do, /once, so it shows Log instead of Auto \(Log\)/);
  assert.match(by('flow').what, /a box that shifts the transmit frequency to the receive frequency/);
  for (const id of ['detectors', 'avgtype']) assert.match(by(id).do, /sweep line/, id);
  assert.match(by('flow').what, /modem, which turns data into a carrier/);
  assert.match(by('find').what, /a steady signal at one frequency/);
  assert.match(by('fftspeed').what, /Fast Fourier Transform/);
  assert.match(by('cw').do, /Readings line, under the Do text/);
  assert.deepEqual(by('bw3db').keys, ['MKR', 'PEAK', 'MEAS']);
});
test('the Station how-to introduces cable loss before the cases use it', () => {
  assert.ok(HOWTO_TAGS.introduces.includes('cable-loss'));
  assert.ok(STATION.find((c) => c.id === 4).uses.includes('cable-loss'));
});
test('glossary definitions the analyzer shows use only ideas taught by then', () => {
  assert.doesNotMatch(TERMS.VBW, /detector/i);
  assert.doesNotMatch(TERMS['Noise figure'], /signal-to-noise/i);
  assert.doesNotMatch(TERMS['FFT analysis'], /dynamic range/i);
});
test('concepts with a glossary synonym point to it', () => {
  assert.deepEqual(['test-tone', 'noise-floor', 'intermodulation'].map((id) => CONCEPTS[id].seeAlso), ['CW', 'DANL', 'IM3']);
});
test('concept definitions match what the analyzer shows', () => {
  assert.match(CONCEPTS['next-peak'].def, /softkeys/);
  assert.doesNotMatch(CONCEPTS['test-tone'].def, /thin/);
});
test('the Station how-to and Watch texts sit beside their tags', () => {
  const source = (f) => readFileSync(new URL(`../analyzer/src/${f}`, import.meta.url), 'utf8');
  assert.match(source('station.js'), /export const HOWTO_TAGS = [^\n]*\n(?:\/\/[^\n]*\n)*export const HOWTO = /);
  assert.match(source('watch.js'), /export const WATCH_TAGS = [^\n]*\n(?:\/\/[^\n]*\n)*export const WATCH_PARTS = /);
});
test('the learning path introduces every concept before using it', () => {
  assert.deepEqual(checkPath(path()), []);
});

const C = { f: { name: 'F', def: 'x', floor: true }, a: { name: 'A', def: 'x' }, b: { name: 'B', def: 'x' } };
const s = (where, introduces, uses) => ({ where, introduces, uses });

test('a clean path has no faults', () => {
  assert.deepEqual(checkPath([s('one', ['a'], ['f']), s('two', ['b'], ['a', 'f'])], C), []);
});
test('using a concept before it is introduced fails', () => {
  assert.deepEqual(checkPath([s('one', ['b'], ['a']), s('two', ['a'], [])], C), ['one: uses a before any step introduces it']);
});
test('a step may use what it introduces itself', () => {
  assert.deepEqual(checkPath([s('one', ['a', 'b'], ['a'])], C), []);
});
test('introducing a concept twice, or a floor concept, fails', () => {
  assert.deepEqual(checkPath([s('one', ['a', 'b'], []), s('two', ['a', 'f'], [])], C),
    ['two: introduces a again, first introduced at one', 'two: introduces f, which is known on arrival']);
});
test('an unknown concept id fails and names the step', () => {
  assert.deepEqual(checkPath([s('one', ['a', 'b'], ['nosie-floor'])], C), ['one: unknown concept nosie-floor']);
});
test('a step without both tag lists fails', () => {
  assert.deepEqual(checkPath([s('one', ['a', 'b'], ['f']), { where: 'two', introduces: [] }], C), ['two: needs introduces and uses lists']);
});
test('a concept nobody introduces fails', () => {
  assert.deepEqual(checkPath([s('one', ['a'], [])], C), ['b: never introduced']);
});
test('the learner text rule takes the noise temperature and density, and still rejects the noise line', () => {
  for (const t of ['the noise temperature', 'the noise density']) assert.deepEqual(learnerTextFaults(t), [], t);
  for (const t of ['the noise line', 'the noise in 5 MHz']) assert.deepEqual(learnerTextFaults(t), ['say "the noise floor"'], t);
});
test('the floor is listed and every concept is well formed', () => {
  for (const id of ['frequency', 'power-db', 'signal', 'noise', 'satellite-relay']) assert.equal(CONCEPTS[id]?.floor, true, id);
  for (const [id, c] of Object.entries(CONCEPTS)) {
    assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/, id);
    assert.ok(c.name && c.def, id);
    if (c.seeAlso) assert.ok(TERMS[c.seeAlso], `${id} seeAlso names a glossary term`);
    if (c.term) assert.equal(c.def, TERMS[c.term], `${id} definition comes from the glossary`);
    else {
      assert.deepEqual(learnerTextFaults(c.def), [], id);
      assert.ok(!Object.keys(TERMS).some((t) => t.toLowerCase() === c.name.toLowerCase()), `${id} matches a glossary term, so use fromTerm`);
    }
  }
});
