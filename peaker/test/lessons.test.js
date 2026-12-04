import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NEVER_IN_LEARN, STEPS, fullSetup, readingsView, record, shownRows } from '../src/lessons.js';
import { learnerTextFaults } from '../../lib/learner-text.js';
import { GUIDE, GUIDE_DONE } from '../src/guide.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('fullSetup fills every default', () => {
  assert.deepEqual(fullSetup({ sat: 'g13', point: 'exact' }),
    { sat: 'g13', point: 'exact', centerMHz: 11700.5, rate: 1, jog: { mode: 'hold', step: 0.1 }, program: false, fixedRef: false, dishM: 2.4 });
});

test('rows add up step by step', () => {
  const rows = shownRows(STEPS, 0);
  assert.ok(rows.has('center'));
  assert.ok(!rows.has('azel'));
});

// Every row in the plan's table.
const PLANNED = ['spectrum', 'center', 'span', 'rbw', 'avg', 'rate', 'motion', 'azel', 'predicted', 'jog', 'goPredicted', 'level', 'cn',
  'dish', 'band', 'beacon', 'gain', 'beamwidth', 'beam', 'expected', 'offset', 'reveal', 'lobe', 'sideLobe', 'status', 'pattern',
  'mispoint', 'autoPeak', 'scanPattern', 'trackSettings', 'stages', 'fixed', 'advice', 'program', 'stepTrack', 'nextCycle', 'history', 'cycleNote'];

test('every row a step shows exists on the page, and no step shows a never-row', () => {
  const rows = new Set([...PLANNED, ...NEVER_IN_LEARN, ...shownRows(STEPS, STEPS.length - 1)]);
  for (const r of rows) assert.ok(html.includes(`data-row="${r}"`), `no data-row="${r}"`);
  for (const s of STEPS) for (const r of s.show) assert.ok(!NEVER_IN_LEARN.includes(r), `${s.id} shows ${r}`);
});

test('every step has a setup, three texts within 600 characters, and clean learner text', () => {
  for (const s of STEPS) {
    assert.ok(s.setup, `${s.id} has no setup`);
    for (const part of ['what', 'do', 'after']) {
      assert.ok(s[part] && s[part].length <= 600, `${s.id}.${part} length`);
      assert.deepEqual(learnerTextFaults(s[part]), [], `${s.id}.${part}`);
    }
  }
});

test('step 1 passes at 11701 MHz and not at 11690', () => {
  const s = STEPS[0];
  assert.equal(s.done({ centerHz: 11701e6 }, new Set()), true);
  assert.equal(s.done({ centerHz: 11690e6 }, new Set()), false);
});

// main.js clears its readings when a step opens, so until a fresh sweep the view must carry no levels.
test('a step that just opened has no readings, so no level check can pass on stale data', () => {
  const v = readingsView(null, -100);
  assert.deepEqual(v, { cnDb: undefined, levelDbm: undefined, expectedDbm: undefined, lobe: undefined, fixedLossDb: 0 });
  assert.equal(v.levelDbm >= v.expectedDbm - 1, false);
  assert.deepEqual(readingsView({ cnDb: 20, levelDbm: -110, expectedDbm: -109, lobe: 'main lobe' }, -112),
    { cnDb: 20, levelDbm: -110, expectedDbm: -109, lobe: 'main lobe', fixedLossDb: 2 });
  assert.equal(readingsView({ cnDb: 20, levelDbm: -110, expectedDbm: -109, lobe: 'main lobe' }, null).fixedLossDb, 0);
});

const by = (id) => STEPS.find((s) => s.id === id);

test('steps 2 to 7 open on the pinned setups', () => {
  assert.deepEqual(STEPS.slice(1, 7).map((s) => [s.id, s.setup.point, s.setup.jog?.step ?? null]),
    [['geo', 'mispoint', null], ['angles', 'mispoint', null], ['predicted', 'mispoint', null], ['gain', 'exact', null], ['beam', 'exact', 0.05], ['loss', 'predicted', null]]);
  assert.deepEqual(by('beam').setup.jog, { mode: 'step', step: 0.05 });
  for (const s of STEPS.slice(1, 7)) assert.equal(s.setup.sat, 'g16');
});

test('steps 2 to 7 show the rows from the plan table', () => {
  assert.deepEqual(STEPS.slice(1, 7).map((s) => s.show), [['rate', 'motion'], ['azel', 'predicted', 'jog'], ['goPredicted', 'level', 'cn'],
    ['dish', 'band', 'beacon', 'gain'], ['beamwidth', 'beam'], ['expected', 'offset', 'reveal']]);
});

test('steps 2 to 7 carry their concept tags', () => {
  assert.deepEqual(STEPS.slice(1, 7).map((s) => [s.introduces, s.uses]), [
    [['geostationary-orbit'], []],
    [['look-angles'], ['geostationary-orbit']],
    [[], ['look-angles', 'beacon', 'noise-floor', 'cn', 'rbw']],
    [['antenna-gain'], ['beacon', 'look-angles']],
    [['beamwidth', 'main-lobe'], ['antenna-gain', 'look-angles', 'beacon']],
    [['pointing-loss'], ['beacon', 'look-angles']],
  ]);
});

test('step 2 needs 600x for two simulated hours with the satellite still', () => {
  const d = by('geo').done;
  assert.equal(d({ rate: 600, simS: 7200, satMoveDeg: 0.02 }, new Set()), true);
  assert.equal(d({ rate: 60, simS: 7200, satMoveDeg: 0.02 }, new Set()), false);
  assert.equal(d({ rate: 600, simS: 7100, satMoveDeg: 0.02 }, new Set()), false);
  assert.equal(d({ rate: 600, simS: 7200, satMoveDeg: 0.2 }, new Set()), false);
});

test('step 3 needs a 2 degree step in azimuth, across north too', () => {
  const d = by('angles').done, v = { jogMode: 'step', jogStep: 2, azRead: 172.8, start: { azRead: 170 } };
  assert.equal(d(v, new Set()), true);
  assert.equal(d({ ...v, azRead: 359.2, start: { azRead: 1.5 } }, new Set()), true);
  assert.equal(d({ ...v, jogStep: 0.5 }, new Set()), false);
  assert.equal(d({ ...v, jogMode: 'hold' }, new Set()), false);
  assert.equal(d({ ...v, azRead: 171 }, new Set()), false);
});

// the step passes only once the dish has arrived and the beacon has risen, so What happened matches the screen.
test('step 4 needs Go to predicted, the dish arrived and the beacon well out of the noise floor', () => {
  const d = by('predicted').done;
  assert.equal(d({ cnDb: 25, arrived: true }, new Set(['goPredicted'])), true);
  assert.equal(d({ cnDb: 25, arrived: false }, new Set(['goPredicted'])), false);
  assert.equal(d({ cnDb: 25, arrived: true }, new Set(['jog'])), false);
  assert.equal(d({ cnDb: 6.3, arrived: true }, new Set(['goPredicted'])), false);
  assert.equal(d({ cnDb: undefined, arrived: true }, new Set(['goPredicted'])), false);
});

test('step 5 needs 1.2 m tried and 2.4 m back', () => {
  const d = by('gain').done;
  assert.equal(d({ diameterM: 2.4 }, new Set(['dish:1.2', 'dish:2.4'])), true);
  assert.equal(d({ diameterM: 1.2 }, new Set(['dish:1.2'])), false);
  assert.equal(d({ diameterM: 2.4 }, new Set()), false);
});

test('step 6 passes on an elevation-only 3 dB drop', () => {
  const v = { levelDbm: -103, expectedDbm: -100, azRead: 200, elRead: 40.35, start: { azRead: 200, elRead: 40 } };
  assert.equal(by('beam').done(v, new Set()), true);
  assert.equal(by('beam').done({ ...v, azRead: 200.1 }, new Set()), false);
  assert.equal(by('beam').done({ ...v, levelDbm: -102 }, new Set()), false);
  assert.equal(by('beam').done({ ...v, elRead: 40 }, new Set()), false);
});

test('step 7 needs Reveal offset', () => {
  assert.equal(by('loss').done({}, new Set(['reveal'])), true);
  assert.equal(by('loss').done({}, new Set(['goPredicted'])), false);
});

test('the step texts say what the stand-in rulings ask', () => {
  const t = (id, part) => by(id)[part];
  assert.match(t('geo', 'do'), /600/);
  assert.match(t('angles', 'what'), /Predicted Az/);
  assert.match(t('angles', 'do'), /Hold to move/);
  assert.match(t('predicted', 'what'), /3 kHz/);
  assert.match(t('predicted', 'what'), /RBW/);
  assert.match(t('predicted', 'do'), /climb past 20 dB/); // the check waits for C/N of 20 dB
  assert.match(t('gain', 'what'), /differ a little from Predicted Az/);
  assert.match(t('beam', 'what'), /half the 3 dB beamwidth, about 0\.35°/);
  assert.match(t('loss', 'what'), /match Predicted Az and Predicted El, yet the beacon is still a few dB down/);
  assert.match(t('loss', 'what'), /about 0\.4° off/);
  assert.match(t('loss', 'do'), /lab-only/);
});

// Every number the texts state, checked against the model at the Learn start.
test('the numbers in steps 2 to 7 match the model', async () => {
  const { beamwidthDeg, gainDbi, offAxisDeg, peakGainDbi } = await import('../src/antenna.js');
  const { look, makeSatrec } = await import('../src/orbit.js');
  const { beaconEirpDbw, noiseDbm, receivedDbm, systemTempK } = await import('../src/link.js');
  const { LEARN_BIAS, LEARN_MISPOINT, LEARN_SATS, LEARN_START, LEARN_STATION, offsetPoint } = await import('../src/scenario.js');
  const f = 11701e6, sat = makeSatrec(LEARN_SATS.g16.omm);
  const at = (s) => look(sat, LEARN_STATION, new Date(LEARN_START + s * 1000)), l = at(0);
  const rx = (g) => receivedDbm({ eirpDbw: beaconEirpDbw(true), rangeKm: l.rangeKm, freqMHz: 11701, elDeg: l.el, gainDbi: g });
  const p = offsetPoint(l, LEARN_BIAS), off = offAxisDeg(p.az, p.el, l.az, l.el);
  const near = (x, want, tol) => assert.ok(Math.abs(x - want) <= tol, `${x} is not about ${want}`);
  const has = (id, part, s) => assert.ok(by(id)[part].includes(s), `${id}.${part} lacks "${s}"`);

  let move = 0; for (let t = 0; t <= 7200; t += 60) move = Math.max(move, offAxisDeg(l.az, l.el, at(t).az, at(t).el));
  assert.ok(move < 0.03); has('geo', 'after', 'The dot moved far less than one 0.2° grid square.');
  // jog() turns a sky step into azimuth at the dish's elevation, and step 3's dish starts at the mispoint.
  near(2 / Math.cos((offsetPoint(l, LEARN_MISPOINT).el * Math.PI) / 180), 2.9, 0.05); has('angles', 'after', 'about 2.9°');
  near(l.az, 171, 0.5); near(l.el, 44, 0.5); has('angles', 'after', 'about 171° azimuth and 44° elevation');
  near(rx(gainDbi(off, 2.4, f)) - noiseDbm(systemTempK(11701), 3000), 26, 0.5); has('predicted', 'after', 'about 26 dB');
  near(rx(gainDbi(off, 2.4, f)), -118, 0.5); has('predicted', 'after', 'about -118 dBm');
  near(peakGainDbi(2.4, f), 47.5, 0.05); near(peakGainDbi(1.2, f), 41.6, 0.05); has('gain', 'after', 'from 47.5 dBi to 41.6 dBi, about 6 dB');
  near(beamwidthDeg(2.4, f), 0.69, 0.005); has('beam', 'what', 'about 0.69°');
  near(peakGainDbi(2.4, f) - gainDbi(0.35, 2.4, f), 3, 0.1); has('beam', 'after', 'about 7 steps');
  near(off, 0.39, 0.005); has('loss', 'after', 'about 0.39°');
  near(peakGainDbi(2.4, f) - gainDbi(off, 2.4, f), 4, 0.1); has('loss', 'after', 'about 4 dB below Expected on-axis');
});

test('steps 12 to 14 run at 600× on Galaxy 13 from their own setup', () => {
  for (const s of STEPS.slice(11)) assert.deepEqual([s.setup.sat, s.setup.rate], ['g13', 600], s.id);
});
test('the last step sends the learner to the Pointing tab', () => assert.equal(STEPS.at(-1).tab, 'pointing'));
test('there are 14 steps in the spec order', () => assert.deepEqual(STEPS.map((s) => s.id),
  ['beacon', 'geo', 'angles', 'predicted', 'gain', 'beam', 'loss', 'peak', 'sidelobe', 'mainlobe', 'autopeak', 'inclined', 'program', 'steptrack']));

test('steps 8 to 14 open on the pinned setups', () => {
  assert.deepEqual(STEPS.slice(7).map((s) => { const p = fullSetup(s.setup); return [s.id, p.sat, p.point, p.rate, p.program, p.fixedRef, p.jog.mode, p.jog.step]; }), [
    ['peak', 'g16', 'predicted', 1, false, false, 'step', 0.05],
    ['sidelobe', 'g16', 'exact', 1, false, false, 'hold', 0.1],
    ['mainlobe', 'g16', 'sidelobe', 1, false, false, 'step', 0.1],
    ['autopeak', 'g16', 'exact', 1, false, false, 'hold', 0.1],
    ['inclined', 'g13', 'exact', 600, false, true, 'hold', 0.1],
    ['program', 'g13', 'exact', 600, false, true, 'hold', 0.1],
    ['steptrack', 'g13', 'exact', 600, true, true, 'hold', 0.1],
  ]);
});

test('steps 8 to 14 show the rows from the plan table', () => {
  assert.deepEqual(STEPS.slice(7).map((s) => s.show), [[], ['lobe', 'sideLobe', 'status', 'pattern'], [],
    ['mispoint', 'autoPeak', 'scanPattern', 'trackSettings', 'stages'], ['fixed', 'advice'], ['program'], ['stepTrack', 'nextCycle', 'history', 'cycleNote']]);
});

test('steps 8 to 14 carry their concept tags', () => {
  assert.deepEqual(STEPS.slice(7).map((s) => [s.introduces, s.uses]), [
    [['peaking'], ['beamwidth', 'beacon', 'look-angles']],
    [['side-lobe'], ['main-lobe', 'beacon']],
    [[], ['side-lobe', 'main-lobe', 'peaking', 'beacon']],
    [['auto-peak'], ['peaking', 'main-lobe', 'side-lobe', 'beamwidth']],
    [['inclined-orbit'], ['geostationary-orbit', 'beamwidth', 'main-lobe', 'look-angles', 'beacon']],
    [['program-track'], ['inclined-orbit', 'look-angles', 'peaking', 'auto-peak', 'beacon']],
    [['step-track'], ['inclined-orbit', 'peaking', 'program-track', 'auto-peak']],
  ]);
});

test('step 8 needs a hand peak within 0.3 dB', () => {
  const d = by('peak').done, v = { ctlKind: null, levelDbm: -114.1, expectedDbm: -113.9 };
  assert.equal(d(v, new Set(['jog'])), true);
  assert.equal(d(v, new Set()), false);
  assert.equal(d({ ...v, levelDbm: -115.5 }, new Set(['jog'])), false);
  assert.equal(d({ ...v, ctlKind: 'peak' }, new Set(['jog'])), false);
  assert.equal(d({ ...v, levelDbm: undefined }, new Set(['jog'])), false);
});

// Beacon level is smoothed and lags the dish by 1 to 2 s, so the step also waits for the level to settle near the side lobe.
test('step 9 needs Go to a side lobe, the dish arrived, Lobe check saying so and Beacon level settled', () => {
  const d = by('sidelobe').done, v = { lobe: 'side lobe or far off', arrived: true, levelDbm: -134.6, expectedDbm: -113.9 };
  assert.equal(d(v, new Set(['goSideLobe'])), true);
  assert.equal(d({ ...v, arrived: false }, new Set(['goSideLobe'])), false); // mid-slew
  assert.equal(d({ ...v, levelDbm: -122.9 }, new Set(['goSideLobe'])), false); // arrived, but only 9 dB down
  assert.equal(d({ ...v, lobe: 'main lobe' }, new Set(['goSideLobe'])), false);
  assert.equal(d(v, new Set(['jog'])), false);
});

test('step 10 needs a jog back to the main lobe within 0.3 dB', () => {
  const d = by('mainlobe').done, v = { lobe: 'main lobe', levelDbm: -114.1, expectedDbm: -113.9 };
  assert.equal(d(v, new Set(['jog'])), true);
  assert.equal(d(v, new Set()), false);
  assert.equal(d({ ...v, lobe: 'main lobe, off peak' }, new Set(['jog'])), false);
  assert.equal(d({ ...v, levelDbm: -116 }, new Set(['jog'])), false);
});

test('step 11 needs New mispoint, then a clean Auto-peak within 1 dB', () => {
  const d = by('autopeak').done, v = { levelDbm: -114.2, expectedDbm: -113.9 };
  assert.equal(d(v, new Set(['mispoint', 'peaked'])), true);
  assert.equal(d(v, new Set(['peaked'])), false);
  assert.equal(d(v, new Set(['mispoint'])), false);
  assert.equal(d({ ...v, levelDbm: -116 }, new Set(['mispoint', 'peaked'])), false);
});

// Auto-peak, then New mispoint, must not pass until a second Auto-peak reaches Peaked.
test('step 11 does not pass on an Auto-peak from before New mispoint', () => {
  const d = by('autopeak').done, v = { levelDbm: -114.2, expectedDbm: -113.9 }, seen = new Set();
  record(seen, 'peaked');
  record(seen, 'mispoint');
  assert.equal(d(v, seen), false);
  record(seen, 'peaked');
  assert.equal(d(v, seen), true);
});


test('step 13 needs an Auto-peak and Program track on the peak with the fixed dish 1 dB behind', () => {
  const d = by('program').done, v = { program: true, fixedLossDb: 1.5, levelDbm: -114.6, expectedDbm: -114.3 }, peaked = new Set(['peaked']);
  assert.equal(d(v, peaked), true);
  assert.equal(d(v, new Set()), false); // Program track alone, on the starting peak
  assert.equal(d({ ...v, program: false }, peaked), false);
  assert.equal(d({ ...v, fixedLossDb: 0.5 }, peaked), false);
  assert.equal(d({ ...v, levelDbm: -116 }, peaked), false);
});

// keep the order, say why, and give the way out.
test('step 13 says to tick Program track first and how to recover a short peak', () => {
  assert.match(by('program').do, /^Tick Program track[^]*then press Auto-peak[^]*press Auto-peak again/);
  assert.doesNotMatch(by('program').do, /Go to predicted/);
});

// box names place the controls on every layout, page positions do not hold on a phone.
test('the steps and the experiments name boxes, not page positions', () => {
  const page = /on the right|on the left|top right|bottom right|in the middle of the page|analyzer in the middle/;
  for (const s of STEPS) for (const part of ['what', 'do', 'after']) assert.doesNotMatch(s[part], page, `${s.id}.${part}`);
  for (const g of GUIDE) assert.doesNotMatch(g.text, page, g.title);
});

test('step 14 needs full Step-track cycles, holding on the peak, with Program track off', () => {
  const d = by('steptrack').done, v = { program: false, ctlKind: 'track', cycles: 3, trackWallS: 10, waiting: true, levelDbm: -114.6, expectedDbm: -114.3 };
  assert.equal(d(v, new Set()), true);
  assert.equal(d({ ...v, program: true }, new Set()), false);
  assert.equal(d({ ...v, ctlKind: 'peak' }, new Set()), false);
  assert.equal(d({ ...v, cycles: 0 }, new Set()), false);
  assert.equal(d({ ...v, waiting: false }, new Set()), false);
  assert.equal(d({ ...v, levelDbm: -116 }, new Set()), false);
});

test('the texts of steps 8 to 14 say what the spec and the rulings ask', () => {
  const t = (id, part) => by(id)[part];
  assert.match(t('peak', 'do'), /◀ or ▶[^]*Then[^]*▲ and ▼/); // azimuth, then elevation
  assert.match(t('sidelobe', 'after'), /below Expected on-axis/);
  assert.match(t('sidelobe', 'after'), /Lobe check reads side lobe or far off/);
  assert.match(t('sidelobe', 'after'), /analyzer/);
  for (const c of ['Auto-peak pattern', 'How it works', 'Spiral search', 'Refine', 'Peaked']) assert.match(t('autopeak', 'what'), new RegExp(c));
  assert.match(t('inclined', 'what'), /now Galaxy 13/);
  assert.match(t('inclined', 'what'), /already 600×/);
  assert.match(t('inclined', 'what'), /long, thin figure-8 across the sky each day, which shows as a line on the Daily satellite motion plot/);
  assert.match(t('inclined', 'what'), /note under/);
  assert.match(t('inclined', 'do'), /Fixed dish would read/);
  assert.doesNotMatch(t('inclined', 'do'), /set Simulation speed/i);
  assert.match(t('steptrack', 'what'), /Pointing history, in the How it works panel/);
  assert.match(t('steptrack', 'do'), /orange[^]*green/);
  assert.match(t('steptrack', 'after'), /Open the Pointing tab/);
});

test('the texts name controls as the page does and say only what the screen shows', () => {
  const t = (id, part) => by(id)[part];
  assert.equal(t('geo', 'title'), 'Galaxy 16 stays still in the sky');
  for (const s of STEPS) for (const part of ['what', 'do', 'after']) assert.doesNotMatch(s[part], /Step size/, `${s.id}.${part}`);
  assert.match(t('angles', 'do'), /set the Step list to 2\.00°/);
  for (const id of ['beam', 'peak', 'mainlobe']) assert.match(t(id, 'do'), /Step list, under the Hold to move and Step buttons/, id);
  assert.match(t('autopeak', 'do'), /Simulation speed, in the Pointing box,/);
  assert.match(t('inclined', 'after'), /falls about 3\.5 dB/);
  assert.match(html.match(/id="nLobe"[^>]*>(.*?)</)[1], /no signal/);
});

// Every number the texts of steps 8 to 14 state, checked against the model at the Learn start.
test('the numbers in steps 8 to 14 match the model', async () => {
  const { beamwidthDeg, firstSideLobe, gainDbi, offAxisDeg, peakGainDbi } = await import('../src/antenna.js');
  const { dailyMotion, look, makeSatrec } = await import('../src/orbit.js');
  const { LEARN_BIAS, LEARN_NEW_MISPOINT, LEARN_SATS, LEARN_START, LEARN_STATION, offsetPoint } = await import('../src/scenario.js');
  const near = (x, want, tol) => assert.ok(Math.abs(x - want) <= tol, `${x} is not about ${want}`);
  const has = (id, part, s) => assert.ok(by(id)[part].includes(s), `${id}.${part} lacks "${s}"`);
  const f16 = 11701e6, f13 = 11700.5e6, loss = (off, f) => peakGainDbi(2.4, f) - gainDbi(off, 2.4, f);
  const at = (k, s) => look(makeSatrec(LEARN_SATS[k].omm), LEARN_STATION, new Date(LEARN_START + s * 1000));
  const l16 = at('g16', 0), l13 = at('g13', 0);

  const p = offsetPoint(l16, LEARN_BIAS);
  near(loss(offAxisDeg(p.az, p.el, l16.az, l16.el), f16), 4, 0.1); has('peak', 'what', 'about 4 dB below Expected on-axis');
  near(beamwidthDeg(2.4, f16), 0.69, 0.005); has('peak', 'what', '0.69°');
  assert.equal(Math.round(LEARN_BIAS.azSky / 0.05), 6); assert.equal(Math.round(-LEARN_BIAS.el / 0.05), 5);
  has('peak', 'after', 'about 6 steps in azimuth and 3 to 5 in elevation');

  const sl = firstSideLobe(2.4, f16);
  near(sl.offDeg, 1.1, 0.01); has('sidelobe', 'after', 'about 1.1°'); has('mainlobe', 'what', 'about 1.1°');
  near(-sl.relDb, 21, 0.3); has('sidelobe', 'after', 'about 21 dB below Expected on-axis'); has('mainlobe', 'after', 'about 21 dB');
  near(Math.hypot(LEARN_NEW_MISPOINT.azSky, LEARN_NEW_MISPOINT.el), 1.5, 0.001); has('autopeak', 'do', '1.5°');

  near(LEARN_SATS.g13.omm.INCLINATION, 1.8, 0.05); has('inclined', 'what', 'about 1.8°');
  near(dailyMotion(makeSatrec(LEARN_SATS.g13.omm), LEARN_STATION, new Date(LEARN_START)).peakDeg, 1.95, 0.005); has('inclined', 'what', '1.95°');
  const fixedLoss = (s) => { const l = at('g13', s); return loss(offAxisDeg(l13.az, l13.el, l.az, l.el), f13); };
  near(fixedLoss(3600), 3.5, 0.1); has('inclined', 'after', 'about 3.5 dB in the first lab hour, 6 seconds on screen');
});

// main.js's controlTick in miniature: the dish slews at 3°/s (SLEW_DEG_S for this beam) and the controller reads only on arrival.
test('a full Auto-peak from Learn\'s New mispoint takes about 50 s on screen at step 11\'s Real time, and Raster under two minutes', async () => {
  const { beamwidthDeg, gainDbi, offAxisDeg } = await import('../src/antenna.js');
  const { look, makeSatrec } = await import('../src/orbit.js');
  const { noiseDbm, receivedDbm, systemTempK } = await import('../src/link.js');
  const { controlTicks, createAutoPeak } = await import('../src/track.js');
  const { LEARN_NEW_MISPOINT, LEARN_SATS, LEARN_START, LEARN_STATION, offsetPoint } = await import('../src/scenario.js');
  const f = 11701e6, l = look(makeSatrec(LEARN_SATS.g16.omm), LEARN_STATION, new Date(LEARN_START));
  const bw = beamwidthDeg(2.4, f), noise = noiseDbm(systemTempK(11701), 3000), slew = Math.max(3, Math.min(12, bw * 3));
  const { ticks, tickS } = controlTicks(fullSetup(by('autopeak').setup).rate, 1 / 30);
  for (const pattern of ['spiral', 'raster']) {
    let p = offsetPoint(l, LEARN_NEW_MISPOINT), n = 0;
    const c = createAutoPeak({ az: p.az, el: p.el, beamwidthDeg: bw, radiusDeg: bw * 5, noiseDbm: noise, dwell: 1, pattern });
    while (!['done', 'notfound'].includes(c.phase) && n++ < 1e5) {
      const t = c.target(), m = slew * tickS, dAz = ((t.az - p.az + 540) % 360) - 180, dEl = t.el - p.el;
      p = { az: p.az + Math.max(-m, Math.min(m, dAz)), el: p.el + Math.max(-m, Math.min(m, dEl)) };
      if (Math.abs(dAz) > m || Math.abs(dEl) > m) continue;
      const rx = receivedDbm({ eirpDbw: 14, rangeKm: l.rangeKm, freqMHz: 11701, elDeg: l.el, gainDbi: gainDbi(offAxisDeg(p.az, p.el, l.az, l.el), 2.4, f) });
      c.update(10 * Math.log10(10 ** (rx / 10) + 10 ** (noise / 10)));
    }
    assert.equal(c.phase, 'done', pattern);
    const screenS = n / ticks / 30; // 30 sweeps a second
    if (pattern === 'spiral') assert.ok(Math.abs(screenS - 50) <= 5, `spiral: ${screenS} s`); // Spiral is the default
    else assert.ok(screenS <= 120, `raster: ${screenS} s`);
  }
  assert.match(by('autopeak').do, /The run takes about 50 seconds\./);
});

test('the experiments and the notes follow the writing rules', () => {
  for (const g of GUIDE) {
    assert.deepEqual(learnerTextFaults(g.text), [], g.title);
    assert.ok(g.text.length <= 600, `${g.title} length`);
  }
  assert.deepEqual(learnerTextFaults(GUIDE_DONE), []);
  assert.deepEqual(GUIDE.map((g) => g.title), ['Find the beacon', 'Confirm the main lobe', 'Peak it', 'Keep it peaked: Step-track', 'Keep it peaked: Program track']);
  assert.doesNotMatch(GUIDE_DONE, /polari[sz]ation|skew/i);
  assert.match(GUIDE_DONE, /stayed peaked with Step-track and with Program track/);
  assert.match(GUIDE[1].text, /main lobe/); assert.match(GUIDE[1].text, /side lobe or far off/);
  assert.match(GUIDE[0].text, /0\.2 °\/s/);
  assert.match(GUIDE[2].text, /^First move the dish off the peak/);
  // Each experiment ends with its completion sentence.
  for (const g of GUIDE) assert.match(g.text, /This experiment completes when,? [^]*\.$/, g.title);
});

// The Pointing clarity picks: each pin guards a fact or a fix.
test('the experiment texts say what the Pointing clarity picks ask', async () => {
  const { beamwidthDeg } = await import('../src/antenna.js');
  // Pointing's default 2.4 m dish on Ku has a 0.69° beam, which 0.2 °/s crosses in about 3 s.
  const bw = beamwidthDeg(2.4, 11.7e9);
  assert.ok(Math.abs(bw - 0.69) < 0.01 && Math.abs(bw / 0.2 - 3) < 0.5);
  assert.ok(GUIDE[0].text.startsWith('On the 2.4 m dish in the Ku band, Jog speed 0.2 °/s crosses the 0.69° beam in about 3 seconds'));
  assert.ok(GUIDE[0].text.indexOf('By hand') < GUIDE[0].text.indexOf('Go to predicted'), 'the practice comes before the shortcut');
  assert.match(GUIDE[0].text, /no pointing error, unlike Learn's/);
  assert.match(GUIDE[1].text, /^If you were searching by hand, finish the search first/);
  assert.match(GUIDE[1].text, /still for 2 seconds/);
  // The move-off route presses until Beacon level is more than 1 dB down, which sets experiment 3's dip on any beam.
  // Every learner moves off first, so experiment 3 always has a rule to follow and its dip check always gets a dip.
  assert.match(GUIDE[2].text, /^First move the dish off the peak: press Step[^]*set the Step list to 0\.10°[^]*press ▶ until Beacon level is more than 1 dB below Expected on-axis\./);
  assert.doesNotMatch(GUIDE.map((g) => g.text).join(' ') + GUIDE_DONE, /already on the peak/);
  assert.doesNotMatch(GUIDE[2].text, /▶ \d+ times/, 'a fixed count is too few on a wide beam');
  const { gainDbi, peakGainDbi } = await import('../src/antenna.js');
  for (const [d, f] of [[2.4, 11.7e9], [1.2, 11.7e9], [2.4, 4e9]]) {
    const loss = (off) => peakGainDbi(d, f) - gainDbi(off, d, f);
    let k = 1;
    while (loss(0.1 * k) <= 1 && k < 100) k++;
    // Few enough presses, and the dish is still on the main lobe (under 3 dB down), so peaking back is easy.
    assert.ok(k <= 12 && loss(0.1 * k) < 3, `${d} m at ${f / 1e9} GHz: ${k} presses, ${loss(0.1 * k).toFixed(2)} dB`);
  }
  assert.doesNotMatch(GUIDE[2].text + GUIDE_DONE, /New mispoint/, 'New mispoint can land with nothing to peak');
  assert.match(GUIDE[3].text, /completes when Step-track first holds the peak\.$/);
  // A click on a ticked box unticks it, so experiment 5 never says to tick Program track. The guard must be able to fail.
  const tickOrder = /\btick Program track/i;
  assert.match('Tick Program track, then', tickOrder); assert.match('then tick Program track', tickOrder);
  assert.doesNotMatch('ticks Program track. Make sure Program track is ticked', tickOrder);
  assert.doesNotMatch(GUIDE[4].text, tickOrder);
  assert.match(GUIDE[4].text, /Make sure Program track is ticked\./);
  assert.match(GUIDE[4].text, /With slight inclination or a wide beam, Fixed dish would read can take a minute or more to fall\./);
  assert.match(GUIDE[3].text, /untick Program track, so that Step-track alone keeps the dish on the satellite\./);
  assert.match(GUIDE[4].text, /Simulation speed, in the Pointing box,/);
  assert.match(GUIDE[4].text, /outside the Americas, first set Preset, in the Ground station box, to Denver\. Type Galaxy 13 in Name or NORAD ID, in the Satellite box, and choose GALAXY 13 \(HORIZONS-1\)\./);
  assert.deepEqual(GUIDE[3].uses, ['step-track']);
  assert.deepEqual(GUIDE[4].uses, ['program-track', 'inclined-orbit']);
});

// Pointing opens on any satellite, so a beam width is only an example, and the learner reads the real one off the page.
test('the experiments read the beam from 3 dB beamwidth', () => {
  for (const g of GUIDE) assert.doesNotMatch(g.text.replace(/crosses the 0\.69° beam/g, ''), /[\d.]+° beam/, g.title);
  assert.match(GUIDE[0].text, /For another dish or band, set Jog speed to a third of 3 dB beamwidth \(in the Antenna pattern box\) per second\./);
});

// Each note sits by its readout and hides with that readout's row in Learn.
const NOTES = { nNorad: 'satellite', nElements: 'satellite', nOffset: 'offset', nLobe: 'lobe', nCn: 'cn', nFixed: 'fixed', nS580: 'patternNote', nDoppler: 'doppler', pointingIntro: 'pointingIntro', nOrbit: 'satellite', nWaterfall: 'waterfall', nRecenter: 'recenter', pointingIntro2: 'pointingIntro', nReview: 'review' };
test('each learner-trap note is on the page with clean text', () => {
  for (const [id, row] of Object.entries(NOTES)) {
    const m = html.match(new RegExp(`<p class="note" id="${id}" data-row="${row}">(.*?)</p>`));
    assert.ok(m, `${id} with data-row="${row}"`);
    const text = m[1].replace(/<[^>]*>/g, '').replace(/&\w+;/g, '’'); // entities are quote marks, not semicolons
    assert.deepEqual(learnerTextFaults(text), [], id);
    assert.ok(text.length <= 300, `${id} is one line`);
  }
  assert.match(html.match(/id="nOffset"[^>]*>(.*?)</)[1], /hidden[^]*Reveal offset/);
  const intro = html.match(/id="pointingIntro"[^>]*>(.*?)</)[1];
  assert.match(intro, /Ground station box \(Washington, DC to start\)/);
  assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /CITIES = \[\s*\['Washington, DC'/, 'the first preset, which Pointing starts on');
  assert.match(html, /id="nOrbit"[^>]*>Orbit: Inclined GEO \(geostationary\)/);
});

// the motion plot frames the whole path plus the beam, so the dot and the circle stay inside it.
test('the motion plot reaches past the peak swing plus the beam radius', async () => {
  const { motionReach } = await import('../src/display.js');
  const { dailyMotion, makeSatrec } = await import('../src/orbit.js');
  const { LEARN_SATS, LEARN_START, LEARN_STATION } = await import('../src/scenario.js');
  const m = dailyMotion(makeSatrec(LEARN_SATS.g13.omm), LEARN_STATION, new Date(LEARN_START));
  assert.ok(motionReach(m.rows, 0.69) >= m.peakDeg + 0.345);
  assert.ok(motionReach([{ x: 0, y: 0 }], 0.69) >= 0.69 * 0.75, 'a still satellite keeps room for the beam');
});

// in minutes the five labels overlap, so every other one is drawn.
test('the history axis drops every other label in minutes', async () => {
  const { historyLabels } = await import('../src/display.js');
  assert.deepEqual(historyLabels(30), ['−30 s', '−22.5 s', '−15 s', '−7.5 s', 'now']);
  assert.deepEqual(historyLabels(18000), ['−300 min', '', '−150 min', '', 'now']);
});

test('Learn beacons carry only the fields Learn reads', async () => {
  const { LEARN_SATS } = await import('../src/scenario.js');
  for (const k of ['g16', 'g13']) assert.deepEqual(Object.keys(LEARN_SATS[k].beacon), ['freqMHz', 'pol', 'beam']);
});

test('How it works no longer uses the id learn', () => {
  assert.doesNotMatch(html, /id="learn"|#learn\b/);
  assert.match(html, /<details id="howItWorks" open>\s*<summary>How it works<\/summary>/);
  assert.match(html, /<section id="guideBox" data-row="experiments">\s*<h2>Experiments<\/h2>/);
});

// Clarity round 1: the checks wait for what What happened describes, and the texts say what the screen shows.
test('steps 8 and 10 pass only within 0.3 dB of Expected on-axis', () => {
  const v = { ctlKind: null, lobe: 'main lobe', levelDbm: -114.1, expectedDbm: -113.9 }, jog = new Set(['jog']);
  for (const id of ['peak', 'mainlobe']) {
    assert.equal(by(id).done(v, jog), true, id);
    assert.equal(by(id).done({ ...v, levelDbm: -114.4 }, jog), false, id);
  }
});

test('step 12 passes once Lobe check reads side lobe or far off', () => {
  const d = by('inclined').done;
  assert.equal(d({ lobe: 'side lobe or far off' }, new Set()), true);
  assert.equal(d({ lobe: 'main lobe, off peak' }, new Set()), false);
});

test('step 14 needs three finished Step-track cycles', () => {
  const d = by('steptrack').done, v = { program: false, ctlKind: 'track', cycles: 3, trackWallS: 10, waiting: true, levelDbm: -114.6, expectedDbm: -114.3 };
  assert.equal(d(v, new Set()), true);
  assert.equal(d({ ...v, cycles: 2 }, new Set()), false);
});

// At 600× three cycles take about 0.15 s on screen, too short to see Pointing history fill.
test('step 14 waits for 10 s on screen of Step-track, which What happened states', () => {
  const d = by('steptrack').done, v = { program: false, ctlKind: 'track', cycles: 3, trackWallS: 10, waiting: true, levelDbm: -114.6, expectedDbm: -114.3 };
  assert.equal(d({ ...v, trackWallS: 9.9 }, new Set()), false);
  assert.equal(d({ ...v, trackWallS: undefined }, new Set()), false);
  const rate = fullSetup(by('steptrack').setup).rate;
  assert.equal((10 * rate) / 60, 100); // 10 s on screen at 600× is 100 lab minutes
  assert.match(by('steptrack').after, /In Pointing history, about 100 lab minutes of the strip, 10 seconds on screen, have filled in mostly green\./);
});

test('step 11 runs in Real time', () => assert.equal(fullSetup(by('autopeak').setup).rate, 1));

test('the clarity round 1 texts say what the picks ask', async () => {
  const t = (id, part) => by(id)[part];
  const { trackingAdvice } = await import('../src/guide.js');
  assert.match(t('beacon', 'after'), /The marker, from lab 1, sits on the highest point of the trace near the beacon frequency\. Here the marker reads only noise\./);
  assert.ok(by('beacon').uses.includes('marker'));
  assert.match(t('angles', 'do'), /After you press Step, the Step list replaces Jog speed\./);
  assert.match(t('predicted', 'what'), /A ground station has a second receiver, the tracking receiver, which measures only the beacon, through its own narrow filter\. Beacon level/);
  assert.doesNotMatch(t('gain', 'what'), /beam/);
  assert.match(t('beam', 'do'), /Use ▼ only\. As step 3 showed, azimuth degrees are not degrees across the sky, but elevation degrees are\.$/);
  assert.doesNotMatch(t('loss', 'what'), /That is why/);
  assert.match(html.match(/id="nOffset"[^>]*>(.*?)</)[1], /^True offset stays hidden until you press Reveal offset, below the arrow buttons, because a real dish cannot know its own pointing error\.$/);
  assert.doesNotMatch(t('autopeak', 'what'), /time between cycles|time measured at each point/);
  assert.match(t('autopeak', 'do'), /^Simulation speed, in the Pointing box, is set to Real time here, so you can watch each stage\./);
  assert.match(trackingAdvice(1.95, 0.69), /mostly north and south, which the plot shows as a slanted line unless the satellite is due south\./);
  assert.match(t('inclined', 'what'), /names program track and step-track, which the next two steps teach\./);
  assert.match(t('steptrack', 'what'), /The dish starts peaked on Galaxy 13, and Program track holds the dish there until you take over\./);
  assert.match(t('steptrack', 'what'), /Track interval[^.]*start of one cycle to the start of the next[^]*Time per point[^.]*each point/);
  assert.doesNotMatch(t('steptrack', 'do'), /spans/);
});

// The scan rule and the window sentence, checked against the model.
test('the clarity round 1 numbers match the model', async () => {
  const { firstSideLobe, gainDbi, peakGainDbi } = await import('../src/antenna.js');
  const f = 11701e6, loss = (off) => peakGainDbi(2.4, f) - gainDbi(Math.abs(off), 2.4, f), sl = firstSideLobe(2.4, f);
  assert.ok(loss(sl.offDeg - 0.2) > loss(sl.offDeg), 'the right way first drops into the dip');
  assert.ok(loss(sl.offDeg - 0.8) < 3, '8 presses of 0.10° the right way reach the main lobe');
  for (let k = 1; k <= 8; k++) assert.ok(loss(sl.offDeg + 0.1 * k) > 21, 'the wrong way never climbs above the side lobe');
  assert.ok(loss(sl.offDeg - 1.1) < 0.3, 'step 10 can reach 0.3 dB on its 0.10° grid');
});

// Only the pins that guard a fact (a number, a direction, the dish position) or a removed word.
test('the clarity round 2 texts say what the picks ask', () => {
  const t = (id, part) => by(id)[part];
  assert.match(t('beam', 'after'), /the dot now sits on the edge of the circle/);
  assert.doesNotMatch(t('loss', 'what'), /Reveal offset/);
  assert.match(t('loss', 'after'), /the mount's 0\.4° error means the dish really points 0\.39° away/);
  for (const [id, part] of [['peak', 'do'], ['peak', 'after'], ['mainlobe', 'do'], ['mainlobe', 'after']]) assert.match(t(id, part), /within 0\.3 dB of Expected on-axis/, `${id}.${part}`);
  assert.match(t('mainlobe', 'do'), /If Lobe check still reads no signal after 8 presses/);
  assert.doesNotMatch(t('autopeak', 'what'), /Track interval|Time per point/);
  assert.match(t('inclined', 'what'), /11700\.5 MHz/);
  assert.doesNotMatch(t('program', 'after'), /well-set/);
  assert.match(t('steptrack', 'do'), /blue \(Search\) only during Auto-peak/);
});

test('the clarity round 3 texts say what the picks ask', () => {
  const t = (id, part) => by(id)[part];
  assert.match(t('program', 'what'), /Without Program track, a peak starts to decay as soon as Auto-peak ends, because Galaxy 13 keeps moving\. Program track keeps the dish moving with Galaxy 13, so the peak holds\./);
  assert.doesNotMatch(t('program', 'what'), /lands short|has to be peaked while/);
  assert.equal(t('program', 'do'), 'Tick Program track (follow orbit), under Go to a side lobe, then press Auto-peak, so no time is lost between the peak and the tracking. If Beacon level is more than 1 dB below Expected on-axis after Peaked, press Auto-peak again. Watch Beacon level stay up while Fixed dish would read falls.');
  assert.match(t('inclined', 'do'), /^Watch Fixed dish would read, under Expected on-axis,[^]*Then scroll this column down to Daily satellite motion: the dot has left the circle that shows the 3 dB beamwidth\. Restart step plays the step again if you want to watch the dot from the start\./);
  assert.doesNotMatch(t('steptrack', 'do'), /only a moment/);
  assert.match(t('program', 'after'), /Program track needs an accurate orbit prediction\.$/);
  assert.match(t('sidelobe', 'after'), /^The dish is now about 1\.1° off[^]*On the analyzer the beacon is still a small bump above the noise floor\. Beacon level is about 21 dB below Expected on-axis, and Lobe check reads side lobe or far off\. The status line, in the Auto control box, warns that small moves here would make the side lobe look like a peak\./);
  assert.match(t('peak', 'after'), /The last step or two would gain under 0\.3 dB, so the step ends there\./);
  assert.match(t('geo', 'what'), /Up on the plot is higher in the sky\. The bottom axis, Cross-elevation from average, is degrees across the sky, with west to the right \(Az \+\) and east to the left \(Az −\)\./);
  assert.match(t('angles', 'after'), /at about 46° elevation, where the dish points now/);
  assert.match(t('gain', 'what'), /^This step points the dish exactly at Galaxy 16\. The readouts then differ a little from Predicted Az and Predicted El, for a reason step 7 shows\./);
  assert.match(t('beam', 'do'), /Note Beacon level now, about -113\.9 dBm\. Press ▼ until Beacon level is 3 dB lower, about -117 dBm\./);
  assert.match(t('beam', 'do'), /Use ▼ only/);
  assert.match(t('loss', 'after'), /The pair after sat, in parentheses, is where Galaxy 16 really is\./);
  assert.match(t('autopeak', 'after'), /The search kept its strongest point/);
  assert.ok(by('steptrack').show.includes('cycleNote'));
  assert.match(html, /id="cycleNote"[^>]*data-row="cycleNote"/);
  // guards against a reword dropping an instruction a step depends on
  assert.match(GUIDE[3].text, /untick Program track/);
  assert.match(t('autopeak', 'do'), /ignore Track interval and Time per point until step 14/);
  assert.match(t('loss', 'do'), /lab-only/);
  assert.match(GUIDE[2].text, /back within 1 dB of Expected on-axis, with the dish still\.$/);
});

test('the clarity round 3 numbers match the model', async () => {
  const { gainDbi, peakGainDbi } = await import('../src/antenna.js');
  const { look, makeSatrec } = await import('../src/orbit.js');
  const { beaconEirpDbw, receivedDbm } = await import('../src/link.js');
  const { LEARN_BIAS, LEARN_MISPOINT, LEARN_SATS, LEARN_START, LEARN_STATION, offsetPoint } = await import('../src/scenario.js');
  const f = 11701e6, l = look(makeSatrec(LEARN_SATS.g16.omm), LEARN_STATION, new Date(LEARN_START));
  const rx = (off) => receivedDbm({ eirpDbw: beaconEirpDbw(true), rangeKm: l.rangeKm, freqMHz: 11701, elDeg: l.el, gainDbi: gainDbi(off, 2.4, f) });
  const loss = (off) => peakGainDbi(2.4, f) - gainDbi(off, 2.4, f);
  // Step 6 starts on the satellite: about -113.9 dBm, and 3 dB lower is about -117.
  assert.ok(Math.abs(rx(0) - -113.9) <= 0.05, `${rx(0)}`); assert.ok(Math.abs(rx(0) - 3 - -117) <= 0.1);
  // Step 8: azimuth takes 6 steps of 0.05°. With azimuth peaked, elevation passes the 0.3 dB check 2 steps short of the 5.
  assert.equal(Math.round(LEARN_BIAS.azSky / 0.05), 6);
  const left = (k) => Math.abs(-LEARN_BIAS.el - k * 0.05);
  assert.ok(loss(left(2)) > 0.3 && loss(left(3)) < 0.3, 'passes at 3 elevation steps, not 2');
  // Step 3's dish starts at the mispoint, about 46° up.
  assert.ok(Math.abs(offsetPoint(l, LEARN_MISPOINT).el - 46) < 0.5);
});

test('the clarity round 2 numbers match the model', async () => {
  const { firstSideLobe, gainDbi, offAxisDeg } = await import('../src/antenna.js');
  const { look, makeSatrec } = await import('../src/orbit.js');
  const { beaconEirpDbw, noiseDbm, receivedDbm, systemTempK } = await import('../src/link.js');
  const { lobeCheck } = await import('../src/guide.js');
  const { LEARN_BIAS, LEARN_SATS, LEARN_START, LEARN_STATION, offsetPoint, readPoint } = await import('../src/scenario.js');
  const f = 11701e6, l = look(makeSatrec(LEARN_SATS.g16.omm), LEARN_STATION, new Date(LEARN_START));
  const rx = (off) => receivedDbm({ eirpDbw: beaconEirpDbw(true), rangeKm: l.rangeKm, freqMHz: 11701, elDeg: l.el, gainDbi: gainDbi(off, 2.4, f) });
  const noise = noiseDbm(systemTempK(11701), 3000), lobe = (off) => lobeCheck(rx(off), rx(0), rx(off) - noise);
  const sl = firstSideLobe(2.4, f);
  assert.equal(lobe(sl.offDeg + 0.8), 'no signal', 'the wrong way reads no signal after 8 presses');
  assert.equal(lobe(sl.offDeg - 0.8), 'main lobe', 'the right way reads main lobe after 8 presses');
  // Az + is increasing azimuth: from about 171°, toward 270°, the west.
  assert.ok(l.az > 90 && l.az < 270);
  // Step 6: 7 steps of 0.05° put the satellite 0.35° from the dish, on the 0.69° circle's edge.
  assert.ok(Math.abs(7 * 0.05 - 0.69 / 2) < 0.01); assert.match(by('beam').after, /about 7 steps/);
  // Step 7: Go to predicted reads the prediction exactly, while the dish points 0.39° away.
  const p = offsetPoint(l, LEARN_BIAS), r = readPoint(p, l, LEARN_BIAS);
  assert.ok(Math.abs(r.az - l.az) < 1e-9 && Math.abs(r.el - l.el) < 1e-9);
  assert.ok(Math.abs(offAxisDeg(p.az, p.el, l.az, l.el) - 0.39) < 0.005);
  assert.equal(LEARN_SATS.g13.beacon.freqMHz, 11700.5);
});

test('axis labels that would overlap are skipped, keeping the ends', async () => {
  const { spacedLabels } = await import('../src/display.js');
  assert.deepEqual(spacedLabels([0, 100, 200, 300, 400], 40), [0, 1, 2, 3, 4]);
  assert.deepEqual(spacedLabels([0, 30, 60, 90, 120], 40), [0, 2, 4]);
});

test('a caption wider than the plot falls back to the short caption', async () => {
  const { fitCaption } = await import('../src/display.js');
  const measure = (s) => s.length * 6;
  assert.equal(fitCaption(['long caption here', 'short'], measure, 200), 'long caption here');
  assert.equal(fitCaption(['long caption here', 'short'], measure, 60), 'short');
});

test('the clarity round 4 texts say what the picks ask', () => {
  const t = (id, part) => by(id)[part];
  assert.match(t('inclined', 'after'), /Lobe check soon reads side lobe or far off\. Lobe check reads that for anything more than 8 dB down, even on the edge of the main lobe\. Beacon level keeps falling until Lobe check reads no signal, then rises and falls as Galaxy 13 crosses the side lobes\./);
  assert.match(t('steptrack', 'do'), /Window, above the plot, counts seconds on screen, so at 600× the 30 s window holds 300 lab minutes\./);
  assert.match(t('steptrack', 'do'), /The line under the status line reads Running az\/el cycle… at 600×\. At this speed that line never shows the wait between cycles, so watch the strip instead\.$/);
  assert.match(t('steptrack', 'do'), /Step-track holds a little over half the time, so the strip is mostly green\./);
  assert.match(t('mainlobe', 'do'), /Past the dip, Lobe check can read side lobe or far off for two or three presses\. Keep going while Beacon level rises\./);
  assert.match(t('autopeak', 'what'), /three stage labels, which light up in turn/);
  assert.doesNotMatch(t('autopeak', 'what'), /stage buttons/);
  assert.match(t('beacon', 'do'), /set Center \(MHz\) to 11701 and press Enter\./);
  assert.match(t('beacon', 'what'), /sends a beacon at 11701 MHz, to this lab's ground station in Denver\./);
  assert.match(t('angles', 'after'), /like lines of latitude near a pole\. So one degree of azimuth covers less sky at about 46° elevation, where the dish points now, than at the horizon\./);
  assert.match(t('gain', 'do'), /^Note Peak gain, in the Antenna pattern box below[^]*and Beacon level\. [^]*set Dish diameter \(m\) to 1\.2 and read both again \(scroll back up for Beacon level\)\. Then set Dish diameter \(m\) back to 2\.4\.$/);
  assert.match(t('gain', 'what'), /Band list[^]*Ku, the satellite band around 12 GHz[^]*Beacon list[^]*V and Conus[^]*polarization and coverage area[^]*\.$/);
  assert.doesNotMatch(t('gain', 'after'), /Band list|Beacon list/);
  assert.match(t('sidelobe', 'after'), /Elevation differs from Predicted El by about 1\.35°, more than 1\.1°, because the readouts carry the mount's error from step 7\. The 3 dB circle has left the Daily satellite motion plot, because the beam now points 1\.1° away\./);
  assert.match(t('inclined', 'what'), /Tilted about 1\.8°, Galaxy 13 moves up to 1\.95° either side of its average position/);
  assert.match(t('inclined', 'do'), /a dish left where the dish started/);
  assert.doesNotMatch(t('inclined', 'do'), /last peak/);
  const s14 = by('steptrack');
  assert.ok(s14.what.length + s14.do.length + s14.after.length <= 1375, 'step 14 must not grow past what fit at 1280×800');
});

test('the clarity round 5 texts say what the picks ask, and only what the screen shows', async () => {
  const t = (id, part) => by(id)[part];
  assert.match(t('mainlobe', 'do'), /If Lobe check still reads no signal after 8 presses, press the other arrow and keep going past the side lobe you started on\. Getting back to the main lobe that way takes about 20 presses\./);
  assert.doesNotMatch(t('mainlobe', 'do'), /far side/);
  assert.match(t('steptrack', 'what'), /moves to the top, then holds until the next cycle starts\. Track interval is the time from the start of one cycle to the start of the next\./);
  assert.match(t('loss', 'what'), /because the mount, the motorized stand that turns the dish, is itself about 0\.4° off\./);
  assert.match(t('beam', 'after'), /out to the first dip in gain, which step 9 shows on the Antenna pattern plot\./);
  assert.match(t('sidelobe', 'what'), /^Off the main lobe, a dish still picks up a little signal in weaker lobes called side lobes, the smaller bumps on both sides of the main lobe on the Antenna pattern plot/);
  assert.equal(t('sidelobe', 'what').match(/Antenna pattern plot/g).length, 1, 'the plot is described once');
  assert.doesNotMatch(t('sidelobe', 'what'), /rings/);
  assert.match(t('inclined', 'what'), /moves up to 1\.95° either side of its average position/);
  // Before any peak the readout says "no peak yet" (main.js), so the note claims nothing about an unpeaked dish.
  assert.match(html.match(/id="nFixed"[^>]*>(.*?)</)[1], /^Fixed dish would read is the level a dish left still at your last peak would read now\. That level shows what tracking saves\.$/);
  assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /S\.fixedDb === null \? 'no peak yet'/);
  assert.match(t('inclined', 'what'), /either side of its average position, as seen from Denver\./);
  assert.match(t('mainlobe', 'do'), /Beacon level first dips deeply/);
  assert.match(t('steptrack', 'after'), /The Pointing tab has the full page, with any satellite and station\./);
  assert.match(t('steptrack', 'do'), /The dashed orange line on the Beacon lane is Fixed dish would read\./);
  assert.match(t('gain', 'what'), /reads 11701\.000 MHz V \(Conus\)/);
  assert.match(t('gain', 'do'), /read both again \(scroll back up for Beacon level\)/);
  assert.match(t('geo', 'after'), /The dot moved far less than one 0\.2° grid square\./);
  assert.doesNotMatch(t('geo', 'after'), /0\.03°/);
  assert.match(t('program', 'do'), /^Tick Program track \(follow orbit\), under Go to a side lobe/);
  for (const id of ['mainlobe', 'inclined', 'steptrack']) {
    const s = by(id), n = s.what.length + s.do.length + s.after.length;
    assert.ok(n <= { mainlobe: 1228, inclined: 1353, steptrack: 1364 }[id], `${id} grew to ${n}`);
  }
  // What the screen shows: the history's dashed Fixed line is orange (C.hold), the Beacon list text, the label, and the motion grid.
  const display = readFileSync(new URL('../src/display.js', import.meta.url), 'utf8');
  assert.match(display, /hold: '#e8a33d'/); assert.match(display, /if \(lane\.alt\) line\(lane\.alt, C\.hold, \[5, 4\]\);/); assert.match(display, /name: 'Beacon \(dBm\)'/);
  assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /beaconText = \(b\) => `\$\{b\.freqMHz\.toFixed\(3\)\} MHz/);
  assert.match(html, /<input id="program" type="checkbox" \/>Program track \(follow orbit\)<\/label>/);
  const { motionReach } = await import('../src/display.js');
  const { dailyMotion, makeSatrec } = await import('../src/orbit.js');
  const { LEARN_SATS, LEARN_START, LEARN_STATION } = await import('../src/scenario.js');
  const reach = motionReach(dailyMotion(makeSatrec(LEARN_SATS.g16.omm), LEARN_STATION, new Date(LEARN_START)).rows, 0.69);
  assert.ok(reach > 0.3 && reach <= 0.8, 'drawMotion draws 0.2° grid squares at this reach');
  assert.match(display, /const tick = reach > 2 \? 1 : reach > 0\.8 \? 0\.5 : reach > 0\.3 \? 0\.2 : 0\.1;/);
});

test('the clarity round 4 numbers match the model', async () => {
  const { beamwidthDeg, firstSideLobe, gainDbi, offAxisDeg } = await import('../src/antenna.js');
  const { dailyMotion, look, makeSatrec } = await import('../src/orbit.js');
  const { beaconEirpDbw, noiseDbm, receivedDbm, systemTempK } = await import('../src/link.js');
  const { lobeCheck } = await import('../src/guide.js');
  const { motionReach } = await import('../src/display.js');
  const { controlTicks, dwellTicks } = await import('../src/track.js');
  const { LEARN_BIAS, LEARN_SATS, LEARN_START, LEARN_STATION, readPoint } = await import('../src/scenario.js');
  const lobeAt = (f, l) => (off) => {
    const rx = (o) => receivedDbm({ eirpDbw: beaconEirpDbw(true), rangeKm: l.rangeKm, freqMHz: f / 1e6, elDeg: l.el, gainDbi: gainDbi(o, 2.4, f) });
    const noise = noiseDbm(systemTempK(f / 1e6), 3000), lv = 10 * Math.log10(10 ** (rx(off) / 10) + 10 ** (noise / 10));
    return lobeCheck(lv, rx(0), lv - noise);
  };
  // Step 10: past the dip (deepest 0.2° in from the side lobe), 0.8°, 0.7° and 0.6° off read side lobe or far off, then 0.5° reads main lobe, off peak.
  const g16 = look(makeSatrec(LEARN_SATS.g16.omm), LEARN_STATION, new Date(LEARN_START)), f16 = 11701e6, sl = firstSideLobe(2.4, f16), lobe = lobeAt(f16, g16);
  assert.deepEqual([3, 4, 5, 6].map((k) => lobe(sl.offDeg - 0.1 * k)), ['side lobe or far off', 'side lobe or far off', 'side lobe or far off', 'main lobe, off peak']);
  assert.equal(Math.round((sl.offDeg + 0.8) / 0.1), 19); // from 8 presses the wrong way back to the main lobe
  // Step 9: the readouts add the mount's elevation error to the 1.1°, and the circle leaves a plot this wide.
  const r = readPoint({ az: g16.az, el: g16.el + sl.offDeg }, g16, LEARN_BIAS);
  assert.ok(Math.abs(r.el - g16.el - 1.35) < 0.01, `${r.el - g16.el}`);
  const reach = motionReach(dailyMotion(makeSatrec(LEARN_SATS.g16.omm), LEARN_STATION, new Date(LEARN_START)).rows, beamwidthDeg(2.4, f16));
  assert.ok(sl.offDeg - beamwidthDeg(2.4, f16) / 2 > reach);
  // Step 12: the fixed dish passes 8 dB, falls to no signal, then climbs back onto the first side lobe.
  const sat13 = makeSatrec(LEARN_SATS.g13.omm), at = (s) => look(sat13, LEARN_STATION, new Date(LEARN_START + s * 1000)), l13 = at(0);
  const seq = [];
  for (let s = 0; s <= 4 * 3600; s += 60) {
    const l = at(s), v = lobeAt(11700.5e6, l)(offAxisDeg(l13.az, l13.el, l.az, l.el));
    if (seq.at(-1) !== v) seq.push(v);
  }
  assert.deepEqual(seq.slice(0, 5), ['main lobe', 'main lobe, off peak', 'side lobe or far off', 'no signal', 'side lobe or far off']);
  // Step 14: at 600× a cycle takes 6 dwells of Time per point, start to start every Track interval, so Step-track holds a little over half the time.
  const { tickS } = controlTicks(600, 1 / 30), cycleS = dwellTicks(+html.match(/id="trackDwell"[^>]*value="([\d.]+)"/)[1], tickS) * tickS * 6;
  const hold = 1 - cycleS / +html.match(/id="trackInterval"[^>]*value="(\d+)"/)[1];
  assert.ok(hold > 0.5 && hold < 0.6, `${hold}`);
});

// Pointing clarity round 5: the picked words, and the facts behind them.
test('the Pointing round 5 texts say what the picks ask', async () => {
  const note = (id) => html.match(new RegExp(`id="${id}"[^>]*>(.*?)<`))[1].replace(/&rsquo;/g, "'");
  // A station outside the Americas can leave the satellite below the horizon: the intro says what to do.
  assert.match(note('pointingIntro'), /A new station keeps that satellite\.$/);
  assert.equal(note('pointingIntro2'), 'If the banner then says the satellite is below the horizon, set Preset back to Washington, DC, or type a satellite your station can see in Name or NORAD ID. A new satellite or station starts the experiments again, unless you are on the last one, which may ask for a new satellite.');
  assert.match(html, /id="pointingIntro2" data-row="pointingIntro"/);
  assert.ok(html.indexOf('id="pointingIntro"') < html.indexOf('id="pointingIntro2"'));
  assert.match(GUIDE[0].text, /This experiment completes when, after you move the dish, C\/N in 3 kHz, in the Beacon level box, reaches 6 dB, clearly above noise\.$/);
  assert.match(GUIDE[1].text, /finish the search first: Azimuth to Predicted Az, then Elevation to Predicted El\./);
  assert.match(GUIDE[2].text, /\(0\.50° if 3 dB beamwidth is over 2°, smaller on a very narrow beam\)/);
  assert.match(GUIDE[2].text, /Then peak it: step back the way Beacon level rises, and stop when Beacon level is within 1 dB of Expected on-axis\./);
  assert.match(GUIDE[2].text, /If Beacon level stops rising before that, do the same with ▲ or ▼\./); // an azimuth-only peak can stall short of 1 dB
  assert.match(GUIDE[4].text, /choose GALAXY 13 \(HORIZONS-1\)\./);
  // The review note sits with the review bar, which Learn hides.
  assert.equal(note('nReview'), "Pause freezes the lab so you can step back through a controller's readings with ◀ and ▶. Choosing a stage label also pauses. The arrow buttons don't move the dish until you press Resume.");
  assert.match(html, /id="nReview" data-row="review"/);
  assert.ok(NEVER_IN_LEARN.includes('review'));
  assert.equal(note('nElements'), 'Elements is the time of the orbit data that Predicted Az and Predicted El come from. On a real station, older orbit data predicts the satellite less well. This lab treats the orbit data as exact.');
  // The Step list advice on a grid of the dishes (0.3 to 35 m) and bands the page allows: 0.50° over a 2° beam, else 0.10°, smaller on a very
  // narrow beam. Works means: within 12 presses Beacon level passes 1 dB down while Lobe check still reads main lobe (under 8 dB), so one
  // press back is within 1 dB.
  const { beamwidthDeg, gainDbi, isModelReliable, peakGainDbi } = await import('../src/antenna.js');
  const { BANDS } = await import('../src/frequencies.js');
  const works = (loss, s) => { let k = 1; while (loss(s * k) <= 1 && k < 100) k++; return k <= 12 && loss(s * k) < 8; };
  const fails = [];
  for (const { gen } of Object.values(BANDS)) for (const mhz of gen) for (const d of [0.3, 0.45, 0.6, 0.9, 1.2, 1.8, 2.4, 3.7, 4.5, 6, 9, 13, 18, 26, 35]) {
    const f = mhz * 1e6, bw = beamwidthDeg(d, f), loss = (off) => peakGainDbi(d, f) - gainDbi(off, d, f);
    const step = bw > 2 ? 0.5 : 0.1;
    if (works(loss, step)) continue;
    // "smaller on a very narrow beam": a smaller Step list choice works there.
    if (bw < 0.4 && [0.05, 0.01].some((s) => works(loss, s))) continue;
    fails.push(bw);
    assert.ok(!isModelReliable(d, f), `${d} m at ${mhz} MHz fails, and the page does not warn`);
  }
  // The advice holds up to about a 20° beam, which includes a 0.3 m dish in the C band. It fails only on wider beams (small VHF, UHF, L and
  // S dishes, which the page already flags as unreliable), where 0.50° needs more than 12 presses.
  const c03 = beamwidthDeg(0.3, 3.7e9);
  assert.ok(c03 > 15 && c03 < 20 && works((off) => peakGainDbi(0.3, 3.7e9) - gainDbi(off, 0.3, 3.7e9), 0.5), `0.3 m C band: ${c03.toFixed(1)}°`);
  assert.ok(fails.length > 0 && Math.min(...fails) > 20, `fails at ${fails.map((b) => b.toFixed(1)).join(', ')}°`);
  const { describeController } = await import('../src/explain.js');
  assert.match(describeController({ kind: 'peak', pattern: 'spiral', phase: 'refine', scan: { axis: 'az', point: 0 }, pass: 1 }).text, /shaped almost like a smooth curve with one top \(a parabola\)/);
});
