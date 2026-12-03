import test from 'node:test';
import assert from 'node:assert/strict';
import { gainDbi } from '../../lib/antenna.js';
import {
  DEFAULT_SITE, PRESETS, carrierFeedDbm, carrierOutOfBand, dutyOf, interfererFeed, oobeBlock, overlapOf, radarMode, radarOutage, stateKind, stateNames, stateRadars,
} from '../src/site/sources.js';

const full = (name, over = {}) => ({
  ...PRESETS[name], id: name, preset: name, distanceM: 2000, bearingDeg: 90, heightM: 30, extraLossDb: 0, polLossDb: 3, ...over,
});
const REQUIRED = {
  '5g': ['fMHz', 'bwMHz', 'peakEirpDbm', 'crestDb', 'oobeDbmPerMHz', 'towardSiteDb'],
  radar: ['fMHz', 'bwMHz', 'peakEirpDbm', 'pulseUs', 'prfHz', 'scanPeriodS', 'beamwidthDeg', 'sidelobeDb', 'towardSiteDb'],
};

test('every preset has all required finite fields', () => {
  assert.deepEqual(Object.keys(PRESETS).sort(), ['asr11', 'asr9', 'macro5g', 'small5g', 'wsr88d']);
  for (const p of Object.values(PRESETS)) for (const k of REQUIRED[p.type]) assert.ok(Number.isFinite(p[k]), `${p.type} ${k}`);
});

test('ASR-11 peak minus average matches 25 kW over 2.1 kW', () => {
  const f = interfererFeed(full('asr11'), DEFAULT_SITE, 'mainPulse');
  assert.ok(Math.abs(f.peakDbm - f.avgDbm - 10 * Math.log10(25 / 2.1)) < 1);
});

test('radar states', () => {
  const r = full('asr9');
  assert.equal(interfererFeed(r, DEFAULT_SITE, 'clear').avgDbm, -Infinity);
  const side = interfererFeed(r, DEFAULT_SITE, 'sidePulse').peakDbm, main = interfererFeed(r, DEFAULT_SITE, 'mainPulse').peakDbm;
  assert.ok(Math.abs(main - side - 25) < 1e-9);
  assert.deepEqual(stateNames(DEFAULT_SITE), ['clear']);
  assert.deepEqual(stateNames({ ...DEFAULT_SITE, interferers: [r] }), ['clear', 'side:asr9', 'main:asr9']);
});

test('two radars: one radar at a time, plus the pair together, and each radar has its own mode', () => {
  const site = { ...DEFAULT_SITE, interferers: [full('macro5g', { id: 'g' }), full('asr11', { id: 'a' }), full('wsr88d', { id: 'w' })] };
  assert.deepEqual(stateNames(site), ['clear', 'side:a', 'side:w', 'both:a+w', 'main:a', 'main:w']);
  assert.equal(radarMode('side:a', 'a'), 'sidePulse');
  assert.equal(radarMode('side:a', 'w'), 'clear');
  assert.equal(radarMode('both:a+w', 'w'), 'sidePulse');
  assert.equal(radarMode('main:w', 'w'), 'mainPulse');
  assert.equal(radarMode('main:w', 'a'), 'clear');
  assert.deepEqual(stateRadars('both:a+w'), ['a', 'w']);
  assert.equal(stateKind('both:a+w'), 'both');
  assert.equal(stateKind('clear'), 'clear');
});

test('overlap of an ASR-11 and a WSR-88D: 0.0127% of the time, about 82.6 times a second, about 1.54 µs each', () => {
  const o = overlapOf(PRESETS.asr11, PRESETS.wsr88d);
  assert.ok(Math.abs(o.share - 0.081 * 0.00157) < 1e-9, o.share);
  assert.ok(Math.abs(o.perS - 82.57) < 0.01, o.perS);
  assert.ok(Math.abs(o.us - (81 * 1.57) / 82.57) < 0.01, o.us);
  // A steady radar (duty 1) overlaps every pulse of the other, for the whole of each pulse.
  const steady = overlapOf({ ...PRESETS.asr11, pulseUs: 2000 }, PRESETS.wsr88d);
  assert.ok(Math.abs(steady.share - 0.00157) < 1e-9 && Math.abs(steady.perS - 1000) < 1e-9 && Math.abs(steady.us - 1.57) < 1e-9, JSON.stringify(steady));
});

test('ASR-9 outage dwell is about 18.7 ms', () => {
  assert.ok(Math.abs(radarOutage(PRESETS.asr9).dwellMs - 18.67) < 0.5);
  assert.equal(radarOutage(PRESETS.asr9).everyS, 4.8);
});

test('doubling distance lowers the feed level by 6.02 dB', () => {
  const a = interfererFeed(full('macro5g'), DEFAULT_SITE, 'clear').avgDbm;
  const b = interfererFeed(full('macro5g', { distanceM: 4000 }), DEFAULT_SITE, 'clear').avgDbm;
  assert.ok(Math.abs(a - b - 6.02) < 0.05);
});

test('on-axis source gets the dish peak gain and a typed feed level overrides', () => {
  const on = full('small5g', { bearingDeg: 180, heightM: 5 + 2000 * Math.tan(Math.PI / 6) });
  const f = interfererFeed(on, DEFAULT_SITE, 'clear');
  assert.ok(f.offAxisDeg < 1e-6);
  assert.ok(Math.abs(f.dishGainDbi - gainDbi(0, 3.7, PRESETS.small5g.fMHz * 1e6)) < 1e-6);
  assert.equal(interfererFeed({ ...on, feedDbm: -42 }, DEFAULT_SITE, 'clear').avgDbm, -42);
});

test('default carriers are in band with feed levels between -120 and -80 dBm', () => {
  assert.equal(DEFAULT_SITE.carriers.length, 3);
  for (const c of DEFAULT_SITE.carriers) {
    const p = carrierFeedDbm(c, DEFAULT_SITE);
    assert.ok(p > -120 && p < -80, `${c.fMHz} ${p}`);
    assert.equal(carrierOutOfBand(c), false);
  }
  assert.equal(carrierFeedDbm({ feedDbm: -95 }, DEFAULT_SITE), -95);
});

test('oobeBlock exists for 5G and not for radar', () => {
  const b = oobeBlock(full('macro5g'), DEFAULT_SITE);
  assert.equal(b.bwHz, 200e6);
  assert.equal(b.fHz, 4100e6);
  assert.equal(oobeBlock(full('asr9'), DEFAULT_SITE), null);
});

test('extreme distances stay finite and out-of-band carriers are flagged', () => {
  for (const distanceM of [1, 1e6]) assert.ok(Number.isFinite(interfererFeed(full('macro5g', { distanceM }), DEFAULT_SITE, 'clear').avgDbm));
  assert.equal(carrierOutOfBand({ fMHz: 3000 }), true);
});

test('oobeBlock power is exactly oobe + 10log10(200) + dish gain - path', () => {
  const dh = 2000 * Math.tan(Math.PI / 6), on = full('macro5g', { bearingDeg: 180, heightM: 5 + dh });
  const path = 32.45 + 20 * Math.log10(4100) + 20 * Math.log10(Math.hypot(2000, dh) / 1000) + 3;
  const want = -13 + 10 * Math.log10(200) + gainDbi(0, 3.7, 4100e6) - path;
  assert.ok(Math.abs(oobeBlock(on, DEFAULT_SITE).avgDbm - want) < 1e-6);
  const bare = { ...on, extraLossDb: undefined, polLossDb: undefined };
  assert.ok(Number.isFinite(oobeBlock(bare, DEFAULT_SITE).avgDbm));
  // typed feed keeps the same OOBE-to-main EIRP ratio
  const typed = oobeBlock({ ...on, feedDbm: -50 }, DEFAULT_SITE).avgDbm;
  assert.ok(Math.abs(typed - (-50 + (-13 + 10 * Math.log10(200)) - PRESETS.macro5g.peakEirpDbm)) < 1e-9);
});

test('typed radar feed level obeys the clear state, duty and side lobe', () => {
  const r = full('asr11', { feedDbm: -40 });
  assert.equal(interfererFeed(r, DEFAULT_SITE, 'clear').avgDbm, -Infinity);
  const m = interfererFeed(r, DEFAULT_SITE, 'mainPulse'), s = interfererFeed(r, DEFAULT_SITE, 'sidePulse');
  assert.equal(m.peakDbm, -40);
  assert.ok(Math.abs(m.peakDbm - m.avgDbm - 10 * Math.log10(1 / (81e-6 * 1000))) < 1e-9);
  assert.equal(s.peakDbm, -65);
});

test('receive band is 3400 to 4200 MHz', () => {
  assert.equal(carrierOutOfBand({ fMHz: 3700 }), false);
  assert.equal(carrierOutOfBand({ fMHz: 3000 }), true);
  assert.equal(carrierOutOfBand({ fMHz: 4300 }), true);
});

test('a custom CW interferer is a steady tone: average equals peak, and no out-of-band emission', async () => {
  const { CUSTOM_TYPES } = await import('../src/site/sources.js');
  const i = { ...CUSTOM_TYPES.cw, id: 'custom-1', preset: 'custom', distanceM: 2000, bearingDeg: 90, heightM: 30, extraLossDb: 0, polLossDb: 3 };
  const f = interfererFeed(i, DEFAULT_SITE, 'clear');
  assert.ok(Number.isFinite(f.avgDbm));
  assert.equal(f.peakDbm, f.avgDbm);
  assert.equal(oobeBlock(i, DEFAULT_SITE), null);
});

test('radar duty is capped at 1, so a pulse longer than the pulse period counts as a steady signal', () => {
  const r = full('asr9', { pulseUs: 10000, prfHz: 100000 });
  assert.equal(dutyOf(r), 1);
  assert.ok(Math.abs(dutyOf(PRESETS.asr11) - 0.081) < 1e-12);
  const f = interfererFeed(r, DEFAULT_SITE, 'sidePulse');
  assert.equal(f.avgDbm, f.peakDbm);
});
