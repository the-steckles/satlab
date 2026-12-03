import test from 'node:test';
import assert from 'node:assert/strict';
import { gainDbi } from '../../lib/antenna.js';
import {
  DEFAULT_SITE, PRESETS, carrierFeedDbm, carrierOutOfBand, dutyOf, interfererFeed, channelById, channelsOf, fanElevationDb, mainShareOf, oobeBlock, pairOverlap, stateShare, pencilDb, radarPattern, overlapOf, overlapText, radarMode, radarOutage, stateKind, stateNames, stateRadars,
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

test('ASR-11 duty matches 25 kW peak over 2.1 kW average, split across its two pulses', () => {
  // The two pulses take turns, so the radar's duty is the sum of the two channels' duties, within 1 dB of 2.1 / 25.
  const ch = channelsOf(full('asr11'));
  assert.ok(Math.abs(10 * Math.log10(ch.reduce((d, c) => d + dutyOf(c), 0)) - 10 * Math.log10(2.1 / 25)) < 1);
  // Each channel's average sits its own duty below its peak.
  for (const c of ch) {
    const f = interfererFeed(c, DEFAULT_SITE, 'mainPulse');
    assert.ok(Math.abs(f.peakDbm - f.avgDbm + 10 * Math.log10(dutyOf(c))) < 1e-9, c.id);
  }
});

test('radar states', () => {
  const r = full('asr9');
  assert.equal(interfererFeed(r, DEFAULT_SITE, 'clear').avgDbm, -Infinity);
  const side = interfererFeed(r, DEFAULT_SITE, 'sidePulse').peakDbm, main = interfererFeed(r, DEFAULT_SITE, 'mainPulse').peakDbm;
  assert.ok(Math.abs(main - side - 43) < 1e-9);
  assert.deepEqual(stateNames(DEFAULT_SITE), ['clear']);
  assert.deepEqual(stateNames({ ...DEFAULT_SITE, interferers: [r] }), ['clear', 'side:asr9', 'main:asr9']);
});

test('two radars: one radar at a time, plus the pair together, and each radar has its own mode', () => {
  const site = { ...DEFAULT_SITE, interferers: [full('macro5g', { id: 'g' }), full('asr9', { id: 'a' }), full('wsr88d', { id: 'w' })] };
  assert.deepEqual(stateNames(site), ['clear', 'side:a', 'side:w', 'main:a', 'main:w', 'both:a+w', 'mainSide:a+w', 'mainSide:w+a', 'mainMain:a+w']);
  assert.equal(radarMode('side:a', 'a'), 'sidePulse');
  assert.equal(radarMode('side:a', 'w'), 'clear');
  assert.equal(radarMode('both:a+w', 'w'), 'sidePulse');
  assert.equal(radarMode('main:w', 'w'), 'mainPulse');
  assert.equal(radarMode('main:w', 'a'), 'clear');
  assert.equal(radarMode('mainSide:w+a', 'w'), 'mainPulse');
  assert.equal(radarMode('mainSide:w+a', 'a'), 'sidePulse');
  assert.equal(radarMode('mainMain:a+w', 'a'), 'mainPulse');
  assert.equal(radarMode('mainMain:a+w', 'w'), 'mainPulse');
  assert.deepEqual(stateRadars('mainSide:w+a'), ['w', 'a']);
  assert.equal(stateKind('both:a+w'), 'both');
  assert.equal(stateKind('clear'), 'clear');
});

test('an ASR-11 sends a 1 us pulse and then an 80 us pulse 30 MHz higher, as two channels of one radar', () => {
  const [s, l] = channelsOf(full('asr11', { id: 'a' }));
  assert.deepEqual([s.id, s.parentId, s.fMHz, s.pulseUs, s.bwMHz], ['a.p1', 'a', 2800, 1, 5.1]);
  assert.deepEqual([l.id, l.parentId, l.fMHz, l.pulseUs, l.bwMHz], ['a.p2', 'a', 2830, 80, 2.8]);
  assert.equal(s.peakEirpDbm, l.peakEirpDbm);
  // A single-pulse radar is its own one channel, and other sources have none.
  assert.deepEqual(channelsOf(full('wsr88d', { id: 'w' })).map((c) => c.id), ['w']);
  assert.deepEqual(channelsOf(full('macro5g')), []);
});

test('the two pulses of one radar never count as two radars at once', () => {
  const site = { ...DEFAULT_SITE, interferers: [full('asr11', { id: 'a' }), full('wsr88d', { id: 'w' })] };
  const names = stateNames(site);
  assert.ok(!names.some((s) => s.includes('a.p1') && s.includes('a.p2')), names.join());
  for (const id of ['a.p1', 'a.p2']) for (const k of ['side', 'main']) assert.ok(names.includes(`${k}:${id}`), `${k}:${id}`);
  assert.ok(names.includes('both:a.p2+w') && names.includes('mainMain:a.p1+w'));
  assert.equal(channelById(site, 'a.p2').pulseUs, 80);
});

test('time shares: a radar’s own pulses add, different radars multiply, and each state has its share', () => {
  const a = full('asr11', { id: 'a' }), w = full('wsr88d', { id: 'w' }), site = { ...DEFAULT_SITE, interferers: [full('macro5g'), a, w] };
  const fa = mainShareOf(a), fw = mainShareOf(w);
  assert.ok(Math.abs(stateShare(site, 'clear') - (1 - (0.001 + 0.08)) * (1 - 0.00157)) < 1e-12);
  assert.ok(Math.abs(stateShare(site, 'side:a.p2') - 0.08 * (1 - fa)) < 1e-12);
  assert.ok(Math.abs(stateShare(site, 'main:w') - 0.00157 * fw) < 1e-12);
  assert.equal(stateShare(site, 'mainSide:a.p2+w'), pairOverlap(site, 'mainSide:a.p2+w').share);
  assert.equal(stateShare({ ...DEFAULT_SITE, interferers: [] }, 'clear'), 1);
});

test('a radar whose main beam never sweeps the dish has no main-beam states', () => {
  const site = { ...DEFAULT_SITE, interferers: [full('asr9', { id: 'a' }), full('wsr88d', { id: 'w', hitRotations: 0 })] };
  assert.deepEqual(stateNames(site), ['clear', 'side:a', 'side:w', 'main:a', 'both:a+w', 'mainSide:a+w']);
});

// A one-pulse radar with the ASR-11's beam, rotation and 81 us of pulse, so the rates match the earlier two-pulse total.
const A81 = { ...PRESETS.asr11, pulseUs: 81, pulse2Us: 0 };
// Beam shares: ASR-11 on the dish 1.35/360 of the time, the WSR-88D 0.925/360 on 2 of 17 rotations.
const fa = 1.35 / 360, fw = (0.925 / 360) * (2 / 17), pulses = 0.081 * 1000 + 0.00157 * 1000;
const close = (o, share, perS, us) => {
  assert.ok(Math.abs(o.share / share - 1) < 1e-9, `share ${o.share} vs ${share}`);
  assert.ok(Math.abs(o.perS / perS - 1) < 1e-9, `perS ${o.perS} vs ${perS}`);
  assert.ok(Math.abs(o.us - us) < 1e-9, `us ${o.us} vs ${us}`);
};

test('overlap of an ASR-11 and a WSR-88D side-lobe pulses: 0.0127% of the time, about 82 times a second, about 1.54 µs each', () => {
  const us = (81 * 1.57) / (81 + 1.57);
  close(overlapOf(A81, PRESETS.wsr88d), 0.081 * 0.00157 * (1 - fa) * (1 - fw), pulses * (1 - fa) * (1 - fw), us);
  // A steady radar (duty 1) overlaps every pulse of the other, for the whole of each pulse.
  close(overlapOf({ ...A81, pulseUs: 2000 }, PRESETS.wsr88d), 0.00157 * (1 - fa) * (1 - fw), 1000 * (1 - fa) * (1 - fw), 1.57);
});

test('main-beam overlaps: ASR-11 main with a WSR-88D pulse every 3.2 s, the reverse every 40 s, both main beams every 3 hours', () => {
  const us = (81 * 1.57) / (81 + 1.57);
  const m = overlapOf(A81, PRESETS.wsr88d, ['mainPulse', 'sidePulse']);
  close(m, 0.081 * 0.00157 * fa * (1 - fw), pulses * fa * (1 - fw), us);
  assert.equal(overlapText(m), 'for about 1.5 µs, about once every 3.2 s');
  const r = overlapOf(PRESETS.wsr88d, A81, ['mainPulse', 'sidePulse']);
  close(r, 0.081 * 0.00157 * fw * (1 - fa), pulses * fw * (1 - fa), us);
  assert.equal(overlapText(r), 'for about 1.5 µs, about once every 40 s');
  const mm = overlapOf(A81, PRESETS.wsr88d, ['mainPulse', 'mainPulse']);
  close(mm, 0.081 * 0.00157 * fa * fw, pulses * fa * fw, us);
  assert.equal(overlapText(mm), 'for about 1.5 µs, about once every 3 hours');
});

test('ASR-9 outage dwell is about 18.7 ms every 4.8 s, and the WSR-88D main beam reaches the dish once every 136 s', () => {
  assert.ok(Math.abs(radarOutage(PRESETS.asr9).dwellMs - 18.67) < 0.5);
  assert.equal(radarOutage(PRESETS.asr9).everyS, 4.8);
  assert.equal(radarOutage(PRESETS.wsr88d).everyS, 136);
  assert.ok(Math.abs(mainShareOf(PRESETS.wsr88d) - fw) < 1e-12);
  // An address from before the tilt fields counts every rotation.
  const { scanRotations, hitRotations, ...old } = PRESETS.wsr88d;
  assert.equal(radarOutage(old).everyS, 16);
});

test('the ASR fan-beam elevation curve: peak at 0 deg, steep lower edge, held flat outside the chart', () => {
  assert.equal(fanElevationDb(0), 0);
  assert.equal(fanElevationDb(-5), -30);
  assert.equal(fanElevationDb(-40), fanElevationDb(-10));
  assert.equal(fanElevationDb(80), fanElevationDb(50));
  for (let x = -5; x < 0; x += 0.25) assert.ok(fanElevationDb(x) < fanElevationDb(x + 0.25), `${x}`);
  assert.ok(Math.abs(fanElevationDb(-0.5) - -2.5) < 1e-9); // halfway between the -1 and 0 deg points
});

// The screenshot geometry: radar on a 30 m tower 2.5 km away, dish 5 m up, so the dish sits 0.573 deg below the radar.
const below = (Math.atan2(5 - 30, 2500) * 180) / Math.PI;

test('radar elevation pattern: an ASR-11 fan beam at 0.57 deg below the radar is about 2.9 dB down', () => {
  const p = radarPattern(full('asr11', { distanceM: 2500 }), DEFAULT_SITE);
  assert.ok(Math.abs(p.elDeg - below) < 1e-9, p.elDeg);
  assert.ok(Math.abs(p.mainDb - fanElevationDb(below)) < 1e-9 && p.mainDb < -2 && p.mainDb > -4, p.mainDb);
  assert.ok(Math.abs(p.sideDb - (-43.5 + p.mainDb)) < 1e-9, p.sideDb);
  // A tilted antenna moves the curve: tilting up 2 deg puts the dish 2.57 deg below boresight, far down the lower edge.
  assert.ok(radarPattern(full('asr11', { distanceM: 2500, tiltDeg: 2 }), DEFAULT_SITE).mainDb < -12);
});

test('radar elevation pattern: a WSR-88D pencil beam on its 0.5 deg tilt is about 16 dB down at the same place', () => {
  const p = radarPattern(full('wsr88d', { distanceM: 2500 }), DEFAULT_SITE);
  assert.ok(Math.abs(p.elDeg - (below - 0.5)) < 1e-9, p.elDeg);
  assert.ok(Math.abs(p.mainDb - -12 * ((below - 0.5) / 0.925) ** 2) < 1e-9, p.mainDb);
  assert.equal(p.sideDb, -55.5);
});

test('pencil side lobes follow the NOAA one-way envelope: -35 dB to 2 deg, -48 dB at 6 deg, -55 dB at 20 deg and beyond', () => {
  const at = (deg) => pencilDb(deg, 0.925, -55);
  assert.ok(Math.abs(at(0)) < 1e-12);
  assert.equal(at(1.9), -35);
  assert.ok(Math.abs(at(4) - -41.5) < 1e-9);
  assert.equal(at(6), -48);
  assert.ok(Math.abs(at(13) - -51.5) < 1e-9);
  assert.equal(at(-30), -55);
  // A higher side-lobe floor set by the user wins over the envelope.
  assert.equal(pencilDb(10, 0.925, -25), -25);
  // At 500 m the dish is 3.36 deg below the 0.5 deg tilt, on the envelope between 2 and 6 deg.
  const p = radarPattern(full('wsr88d', { distanceM: 500 }), DEFAULT_SITE);
  assert.ok(Math.abs(p.mainDb - at(p.elDeg)) < 1e-12 && p.mainDb < -35 && p.mainDb > -48, p.mainDb);
});

test('radar feed levels carry the elevation pattern, and a typed level stays the main-beam peak', () => {
  const r = full('asr11', { distanceM: 2500 }), p = radarPattern(r, DEFAULT_SITE);
  const main = interfererFeed(r, DEFAULT_SITE, 'mainPulse'), side = interfererFeed(r, DEFAULT_SITE, 'sidePulse');
  assert.ok(Math.abs(main.peakDbm - (r.peakEirpDbm + main.dishGainDbi - main.pathDb + p.mainDb)) < 1e-9);
  assert.ok(Math.abs(main.peakDbm - side.peakDbm - (p.mainDb - p.sideDb)) < 1e-9);
  const typed = { ...r, feedDbm: -20 };
  assert.equal(interfererFeed(typed, DEFAULT_SITE, 'mainPulse').peakDbm, -20);
  assert.ok(Math.abs(interfererFeed(typed, DEFAULT_SITE, 'sidePulse').peakDbm - (-20 + p.sideDb - p.mainDb)) < 1e-9);
});

test('presets: sourced power, gain, loss, bandwidth, side lobes and tower heights', () => {
  const dbm = (w) => 10 * Math.log10(w) + 30;
  // NTIA 2700-2900 MHz band report: ASR-9 1.4 MW and 33 dBi, 2 dB typical transmitter loss, emission bandwidths.
  assert.ok(Math.abs(PRESETS.asr9.peakEirpDbm - (dbm(1.4e6) - 2 + 33)) < 1e-9);
  assert.ok(Math.abs(PRESETS.asr11.peakEirpDbm - (dbm(25e3) - 2 + 33.5)) < 1e-9);
  assert.ok(Math.abs(PRESETS.wsr88d.peakEirpDbm - (dbm(700e3) - 2 + 45.5)) < 1e-9);
  assert.deepEqual([PRESETS.asr9.bwMHz, PRESETS.asr11.bwMHz, PRESETS.asr11.pulse2BwMHz, PRESETS.wsr88d.bwMHz], [4, 5.1, 2.8, 5]);
  // NTIA Manual 5.5 Criterion D: a rotating radar's median gain in the horizontal plane is -10 dBi or less.
  assert.deepEqual([PRESETS.asr9.sidelobeDb, PRESETS.asr11.sidelobeDb, PRESETS.wsr88d.sidelobeDb], [-43, -43.5, -55.5]);
  assert.deepEqual([PRESETS.asr9.heightM, PRESETS.asr11.heightM, PRESETS.wsr88d.heightM], [14, 14, 27]);
  assert.equal(PRESETS.asr11.beamwidthDeg, 1.35);
  assert.equal(PRESETS.wsr88d.scanPeriodS, 16);
  assert.deepEqual([PRESETS.asr9.elPattern, PRESETS.asr11.elPattern, PRESETS.wsr88d.elPattern], ['fan', 'fan', 'pencil']);
  assert.deepEqual([PRESETS.asr11.tiltDeg, PRESETS.wsr88d.tiltDeg], [0, 0.5]);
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
  const r = channelsOf(full('asr11', { feedDbm: -40 }))[1];
  assert.equal(interfererFeed(r, DEFAULT_SITE, 'clear').avgDbm, -Infinity);
  const m = interfererFeed(r, DEFAULT_SITE, 'mainPulse'), s = interfererFeed(r, DEFAULT_SITE, 'sidePulse');
  assert.equal(m.peakDbm, -40);
  assert.ok(Math.abs(m.peakDbm - m.avgDbm - 10 * Math.log10(1 / (80e-6 * 1000))) < 1e-9);
  assert.equal(s.peakDbm, -40 + PRESETS.asr11.sidelobeDb);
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
  assert.ok(Math.abs(channelsOf(PRESETS.asr11).reduce((d, c) => d + dutyOf(c), 0) - 0.081) < 1e-12);
  const f = interfererFeed(r, DEFAULT_SITE, 'sidePulse');
  assert.equal(f.avgDbm, f.peakDbm);
});
