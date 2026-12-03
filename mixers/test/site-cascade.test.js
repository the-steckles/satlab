import test from 'node:test';
import assert from 'node:assert/strict';
import { PRE_FILTERS, blockLossDb, block, dbmToMw, mwToDbm, overlapFraction } from '../src/site/blocks.js';
import { DEFAULT_SITE, PRESETS, radarPattern, stateNames, stateRadars } from '../src/site/sources.js';
import { runSite } from '../src/site/cascade.js';
import { RECEIVER_NAMES } from '../../lib/receiver.js';
import { REJECTION_STEP_DB, siteVerdict, rejectionNeeded } from '../src/site/verdict.js';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `expected ${b} ± ${tol}, got ${a}`);
const full = (name, over = {}) => ({
  ...PRESETS[name], id: name, preset: name, distanceM: 2000, bearingDeg: 90, heightM: 30, extraLossDb: 0, polLossDb: 3, ...over,
});
const site = (over = {}) => ({ ...DEFAULT_SITE, ...over });
const lna = (r) => r.stages.find((s) => s.id === 'lna');
const cn = (r) => r.carriers.map((c) => c.cDbm - c.nDbm);
// Total power of 'self' blocks at a node that overlap lo..hi MHz.
const selfIn = (node, lo, hi) => mwToDbm(node.blocks.filter((b) => b.kind === 'self' && overlapFraction(b, lo * 1e6, hi * 1e6) > 0)
  .reduce((t, b) => t + dbmToMw(b.avgDbm), 0));

test('clean default site: every carrier is locked with a 2 to 8 dB margin', () => {
  const r = runSite(DEFAULT_SITE, 'clear');
  assert.equal(r.carriers.length, 3);
  for (const c of r.carriers) {
    assert.equal(c.state, 'locked', `${c.fMHz}`);
    assert.ok(c.marginDb >= 2 && c.marginDb <= 8, `${c.fMHz} margin ${c.marginDb}`);
  }
});

test('Friis anchor: tsysK is antenna + feed/filter loss + LNA + later stages / gain', () => {
  const r = runSite(DEFAULT_SITE, 'clear');
  const later = 290 * (10 ** 0.3 - 1) + 10 ** 0.3 * 290 * (10 ** 0.05 - 1) + 10 ** 0.35 * 290 * (10 ** 1.2 - 1);
  near(r.tsysK, 45 + 0 + 35 + later / 1e6, 1);
  // With the 3400-4200 MHz filter, its in-band loss adds 290·(L − 1) at the feed.
  const L = 10 ** (PRE_FILTERS.band34.lossAtDb(4100e6) / 10);
  near(runSite(site({ preFilter: 'band34' }), 'clear').tsysK, 45 + 290 * (L - 1) + L * 35, 1);
});

// Spec call 1: a 5G macro cell in the side lobes. 300 m drives the LNA about 25 dB past P1dB, so the
// cell is moved to 4 km (bearing 90 deg, 30 m high), which puts the LNA input at -49.6 dBm against -49 dBm input P1dB.
const macro = full('macro5g', { distanceM: 4000 });
test('step 2: a nearby 5G macro cell brings the LNA near P1dB, and compression alone barely moves C/N', () => {
  const clean = runSite(DEFAULT_SITE, 'clear');
  const s = site({ interferers: [macro] });
  const r = runSite(s, 'clear', { noProducts: true });
  const st = lna(r);
  assert.ok(Math.abs(st.inDbm - st.p1dbInDbm) <= 3, `LNA in ${st.inDbm} vs P1dB ${st.p1dbInDbm}`);
  assert.ok(st.smallGainDropDb > 0.1, `gain drop ${st.smallGainDropDb}`);
  cn(r).forEach((x, k) => assert.ok(Math.abs(x - cn(clean)[k]) < 1, `C/N ${x} vs ${cn(clean)[k]}`));
  // With products on, the carriers are no better off than with compression alone.
  runSite(s, 'clear').carriers.forEach((c, k) => assert.ok(c.esN0Db <= r.carriers[k].esN0Db + 1e-9));
});

test('step 3: the 4.0-4.2 GHz filter cuts the LNA drive by 40 dB or more', () => {
  const without = lna(runSite(site({ interferers: [macro] }), 'clear')).inDbm;
  const withF = lna(runSite(site({ interferers: [macro], preFilter: 'band40' }), 'clear')).inDbm;
  assert.ok(without - withF >= 40, `${without} -> ${withF}`);
});

test('step 3: self-regrowth from 5G at 3900-3980 MHz near 4000-4040 MHz shrinks by at least 3x the filter rejection', () => {
  const g = full('macro5g', { fMHz: 3940, bwMHz: 80, distanceM: 6000 });
  const rej = blockLossDb(PRE_FILTERS.band40.lossAtDb, block({ fHz: 3940e6, bwHz: 80e6 }));
  const a = selfIn(runSite(site({ interferers: [g] }), 'clear').nodes.lnaOut, 4000, 4040);
  const b = selfIn(runSite(site({ interferers: [g], preFilter: 'band40' }), 'clear').nodes.lnaOut, 4000, 4040);
  assert.ok(Number.isFinite(a), 'unfiltered regrowth present');
  // Cubic regrowth: 3 dB per dB of rejection, within 1 dB per dB. With 60 dB rejection the filtered
  // product falls below the -200 dBm product floor, which counts as an infinite shrink.
  assert.ok(a - b >= (3 - 1) * rej, `shrink ${a - b} vs rejection ${rej}`);
});

test('step 4: a 5G cell at 200 m with a high out-of-band emission fails a carrier that no site filter can fix', () => {
  // OOBE raised from -13 to +10 dBm/MHz so the emission alone sinks a carrier.
  const g = full('macro5g', { distanceM: 200, oobeDbmPerMHz: 10 });
  const s = site({ interferers: [g] });
  const failing = runSite(s, 'clear').carriers.filter((c) => c.state !== 'locked');
  assert.ok(failing.length >= 1);
  const entry = rejectionNeeded(s, failing[0].id).find((e) => e.interfererId === 'macro5g');
  assert.deepEqual({ dB: entry.dB, reason: entry.reason }, { dB: null, reason: 'oobe' });
});

test('step 5: ASR-9 at 700 m on a 15 m tower has three states, main pulse < side pulse < clear, and the main beam is an outage only', () => {
  // From a 30 m tower the dish sits too far down the radar's lower beam edge for the main beam to break lock at any distance.
  const s = site({ interferers: [full('asr9', { distanceM: 700, heightM: 15 })] });
  assert.deepEqual(stateNames(s), ['clear', 'side:asr9', 'main:asr9']);
  const m = Object.fromEntries(stateNames(s).map((st) => [st, runSite(s, st).carriers]));
  m.clear.forEach((c, k) => {
    assert.ok(m['main:asr9'][k].esN0Db < m['side:asr9'][k].esN0Db, `main ${m['main:asr9'][k].esN0Db} side ${m['side:asr9'][k].esN0Db}`);
    assert.ok(m['side:asr9'][k].esN0Db < c.esN0Db, `side ${m['side:asr9'][k].esN0Db} clear ${c.esN0Db}`);
  });
  const v = siteVerdict(s);
  for (const c of v.carriers) {
    assert.equal(c.pass, c.byState.clear === 'locked' && c.byState['side:asr9'] === 'locked');
    const [e] = c.events;
    assert.equal(e?.kind, 'main', 'main beam gives an outage');
    near(e.dwellMs, 18.7, 0.1);
    assert.deepEqual(e.radars, ['asr9']);
  }
});

// The screenshot site: an ASR-11 and a WSR-88D 2.5 km away on bearing 219 deg, plus the 5G macro cell at 4 km.
const twoRadars = () => site({ interferers: [macro, full('asr11', { id: 'a', distanceM: 2500, bearingDeg: 219 }), full('wsr88d', { id: 'w', distanceM: 2500, bearingDeg: 219 })] });
const triples = (r, ids) => r.nodes.lnaOut.blocks.filter((b) => b.math?.rule === 'triple' && ids.every((id) => b.math.inputs.some((x) => x.label === id)));

test('two radars: radar + radar products appear only while both pulse, with the 5G cell and with each carrier', () => {
  const s = twoRadars(), both = runSite(s, 'both:a.p1+w');
  for (const st of ['clear', 'side:a.p1', 'side:a.p2', 'side:w', 'main:a.p1', 'main:a.p2', 'main:w']) {
    for (const a of ['a.p1', 'a.p2']) assert.equal(triples(runSite(s, st), [a, 'w']).length, 0, st);
  }
  // The ASR-11's two pulses take turns, so no state holds both and they never mix with each other.
  assert.ok(!stateNames(s).some((st) => st.includes('a.p1') && st.includes('a.p2')));
  // Its 80 us pulse at 2830 MHz with the WSR-88D puts 5G + WSR − ASR at 3770 MHz instead of 3800 MHz.
  assert.ok(triples(runSite(s, 'both:a.p2+w'), ['macro5g', 'a.p2', 'w']).some((b) => Math.abs(b.fHz - 3770e6) < 1));
  // With the 1 us pulse at 2800 MHz: 5G + WSR − ASR at 3800 MHz, and each carrier + WSR − ASR, 50 MHz above the carrier.
  const g = triples(both, ['macro5g', 'a.p1', 'w']);
  assert.ok(g.some((b) => Math.abs(b.fHz - 3800e6) < 1), g.map((b) => b.fHz).join());
  for (const c of DEFAULT_SITE.carriers) assert.ok(triples(both, ['a.p1', 'w']).some((b) => Math.abs(b.fHz - (c.fMHz + 50) * 1e6) < 1), `${c.fMHz}`);
  // Each triple beat is the sum of its three LNA input levels − 2·IIP3 + 6, with no Gaussian term.
  const t = g.find((b) => Math.abs(b.fHz - 3800e6) < 1);
  near(t.math.rawDbm, t.math.inputs.reduce((sum, x) => sum + x.dBm, 0) - 2 * t.math.ipDbm + 6, 1e-9);
  // A main beam lifts that radar by its pattern's main-to-side ratio, and the uncapped triple beat rises by the same dB:
  // 25 dB for the ASR-11 fan beam, less for the WSR-88D pencil beam, whose main beam is already off the dish in elevation.
  const level = (st) => triples(runSite(s, st), ['macro5g', 'a.p1', 'w']).find((b) => Math.abs(b.fHz - 3800e6) < 1).math.rawDbm;
  const rise = (i) => { const p = radarPattern(i, s); return p.mainDb - p.sideDb; };
  const [, a, w] = s.interferers;
  near(level('mainSide:a.p1+w') - level('both:a.p1+w'), rise(a), 1e-6);
  near(level('mainMain:a.p1+w') - level('mainSide:a.p1+w'), rise(w), 1e-6);
  assert.ok(rise(w) > 0 && rise(w) < rise(a), `${rise(w)} vs ${rise(a)}`);
  // 5G with one radar: 2·5G − radar and 5G + carrier − radar show up in that radar's side-lobe pulse.
  const one = runSite(s, 'side:a.p2').nodes.lnaOut.blocks;
  assert.ok(one.some((b) => b.id === 'lna:im3:macro5g:a.p2'));
  assert.ok(triples(runSite(s, 'side:a.p2'), ['macro5g', 'a.p2']).length > 0);
});

test('two radars: the overlap is reported as an event and never fails the site', () => {
  const s = twoRadars(), runs = Object.fromEntries(stateNames(s).map((st) => [st, runSite(s, st)]));
  // Force a failure only in the overlap state, so the verdict's handling of it is pinned.
  runs['both:a.p2+w'] = { ...runs['both:a.p2+w'], carriers: runs['both:a.p2+w'].carriers.map((c) => ({ ...c, state: 'fecFail', marginDb: -0.5 })) };
  const v = siteVerdict(s, runs);
  for (const c of v.carriers) {
    const e = c.events.find((x) => x.state === 'both:a.p2+w');
    assert.deepEqual(e.radars, ['a.p2', 'w']);
    near(e.us, (80 * 1.57) / 81.57, 0.01);
    assert.match(e.text, /for about 1\.5 µs, 81 times a second$/);
    assert.equal(c.pass, ['clear', 'side:a.p1', 'side:a.p2', 'side:w'].every((st) => runs[st].carriers.find((x) => x.id === c.id).state === 'locked'));
  }
});

test('one main-beam pass of a two-pulse radar is one outage, with the worse of the two pulses', () => {
  // A typed +5 dBm feed level makes both ASR-11 pulses break lock in the main beam.
  const s = site({ interferers: [full('asr11', { id: 'a', feedDbm: 5 })] });
  const runs = Object.fromEntries(stateNames(s).map((st) => [st, runSite(s, st)])), v = siteVerdict(s, runs);
  for (const c of v.carriers) {
    const mains = c.events.filter((e) => e.kind === 'main');
    assert.equal(mains.length, 1, mains.map((e) => e.text).join(' / '));
    assert.deepEqual(mains[0].radars, ['a']);
    assert.equal(mains[0].state, 'main:a');
    const worse = ['main:a.p1', 'main:a.p2'].map((st) => runs[st].carriers.find((x) => x.id === c.id)).reduce((p, q) => (p.marginDb <= q.marginDb ? p : q));
    assert.ok(mains[0].text.startsWith(RECEIVER_NAMES[worse.state]), mains[0].text);
  }
});

test('rejection needed: a radar is only attenuated in the states where it sends', () => {
  // A 5G cell at 300 m with a low emission fails every carrier in every state, so every radar is searched.
  const s = site({ interferers: [full('macro5g', { distanceM: 300, oobeDbmPerMHz: -60 }), ...twoRadars().interferers.slice(1)] });
  const runs = Object.fromEntries(stateNames(s).map((st) => [st, runSite(s, st)])), memo = new Map();
  rejectionNeeded(s, 'c1', { runs, memo });
  for (const key of memo.keys()) {
    const [st, id] = key.split('|');
    if (id !== 'macro5g') assert.ok(stateRadars(st).some((c) => c.split('.')[0] === id), key);
  }
  assert.ok([...memo.keys()].some((k) => k.startsWith('side:a.p2|a|')), 'the ASR-11 is searched in its own pulses');
});

test('step 6: two CW signals make an im3 at 4020 MHz that costs the carrier there margin', () => {
  // Carrier 1 moved from 4040 to 4020 MHz to sit on 2·3960 − 3900. Feed levels typed at -60 dBm each.
  const carriers = DEFAULT_SITE.carriers.map((c, k) => (k === 0 ? { ...c, fMHz: 4020 } : c));
  const cw = (id, fMHz) => ({ id, type: 'cw', fMHz, bwMHz: 0, feedDbm: -60, distanceM: 2000, bearingDeg: 90, heightM: 30 });
  const clean = runSite(site({ carriers }), 'clear');
  const r = runSite(site({ carriers, interferers: [cw('cwA', 3900), cw('cwB', 3960)] }), 'clear');
  assert.ok(r.nodes.lnaOut.blocks.some((b) => b.kind === 'im3' && Math.abs(b.fHz - 4020e6) < 1));
  assert.ok(r.carriers[0].marginDb < clean.carriers[0].marginDb - 1, `${r.carriers[0].marginDb} vs ${clean.carriers[0].marginDb}`);
});

test('review focus 1: an empty site gives empty rows and no NaN anywhere', () => {
  const s = site({ carriers: [], interferers: [] });
  const r = runSite(s, 'clear');
  assert.deepEqual(r.carriers, []);
  const walk = (v, path) => {
    if (typeof v === 'number') assert.ok(!Number.isNaN(v), path);
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };
  walk(r, 'r');
  walk(siteVerdict(s), 'v');
  assert.equal(siteVerdict(s).pass, true);
});

test('review focus 1: a carrier at the LO or with a non-finite feed gives a flagged lost row, not a throw', () => {
  const carriers = [...DEFAULT_SITE.carriers, { ...DEFAULT_SITE.carriers[0], fMHz: 2450 }, { ...DEFAULT_SITE.carriers[1], feedDbm: -Infinity }];
  const s = site({ carriers });
  const rows = runSite(s, 'clear').carriers;
  for (const r of rows.slice(3)) {
    assert.equal(r.noSignal, true);
    assert.equal(r.cDbm, -Infinity);
    assert.equal(r.state, 'lost');
    assert.ok(!Number.isNaN(r.esN0Db) && !Number.isNaN(r.marginDb));
  }
  assert.ok(rows.slice(0, 3).every((r) => r.noSignal === false));
  const v = siteVerdict(s);
  assert.deepEqual(v.carriers.slice(3).map((c) => c.pass), [false, false]);
  assert.equal(v.pass, false);
});

test('review focus 5: with the OOBE limiting a carrier, reason is oobe and not a dB value', () => {
  const s = site({ interferers: [full('macro5g', { distanceM: 200, oobeDbmPerMHz: 10 })] });
  const id = runSite(s, 'clear').carriers.find((c) => c.state !== 'locked').id;
  for (const e of rejectionNeeded(s, id)) {
    assert.equal(e.reason, 'oobe');
    assert.equal(e.dB, null);
  }
});

test('rejection needed finds a dB value for a filterable interferer', () => {
  const s = site({ interferers: [full('macro5g', { distanceM: 300, oobeDbmPerMHz: -60 })] });
  const id = runSite(s, 'clear').carriers.find((c) => c.state !== 'locked').id;
  const [e] = rejectionNeeded(s, id);
  assert.ok(e.dB > 0 && e.dB <= 120, `${e.dB}`);
  assert.equal(e.reason, null);
  // The threshold is pinned: e.dB restores Locked, one bisection step less does not.
  const locked = (dB) => runSite(s, 'clear', { atten: { id: 'macro5g', dB } }).carriers.find((c) => c.id === id).state === 'locked';
  assert.ok(locked(e.dB), `${e.dB} dB restores Locked`);
  assert.ok(!locked(e.dB - REJECTION_STEP_DB), `${e.dB - REJECTION_STEP_DB} dB does not`);
});

test('siteVerdict and rejectionNeeded give the same results with precomputed runs and a shared memo', () => {
  const carriers = [...DEFAULT_SITE.carriers, { ...DEFAULT_SITE.carriers[0], fMHz: 4020 }];
  const s = site({ carriers, interferers: [full('macro5g', { distanceM: 300, oobeDbmPerMHz: -60 }), full('asr9', { distanceM: 1000 })] });
  const runs = Object.fromEntries(stateNames(s).map((st) => [st, runSite(s, st)]));
  const v = siteVerdict(s);
  assert.deepEqual(siteVerdict(s, runs), v);
  const memo = new Map(), failing = v.carriers.filter((c) => !c.pass);
  assert.ok(failing.length >= 2, 'two failing carriers share the memo');
  for (const c of failing) assert.deepEqual(rejectionNeeded(s, c.id, { runs, memo }), rejectionNeeded(s, c.id));
  assert.ok(memo.size > 0);
});
