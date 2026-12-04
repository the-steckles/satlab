import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEntry, createUndo, MENUS, PARAMS, HARD_KEYS, afterHardKey, stepOf, nextFn } from '../src/panel.js';
import { DEFAULTS, couple, displayDbm, FREQ_MIN_HZ, FREQ_MAX_HZ, POINTS } from '../src/settings.js';

test('parseEntry applies units, default units and rejects out-of-range', () => {
  assert.equal(parseEntry('14.25', 'GHz', PARAMS.center), 14.25e9);
  assert.equal(parseEntry('5', null, PARAMS.center), 5e6);
  assert.equal(parseEntry('-3', 'MHz', PARAMS.span), null);
  assert.equal(parseEntry('5', 'dBm', PARAMS.center), null); // wrong unit family
  assert.equal(parseEntry('1.2.3', 'MHz', PARAMS.center), null);
  assert.equal(parseEntry('-20', null, PARAMS.ref), -20);
  assert.equal(parseEntry('500', 'ms', PARAMS.sweep), 0.5);
});

test('keypad: a bare sweep time is ms; center and span past the range clamp; a negative span or RBW is rejected', () => {
  assert.equal(parseEntry('1', null, PARAMS.sweep), 1e-3);
  assert.equal(parseEntry('30', 'GHz', PARAMS.center), FREQ_MAX_HZ);
  assert.equal(parseEntry('1', 'Hz', PARAMS.center), FREQ_MIN_HZ);
  assert.equal(parseEntry('30', 'GHz', PARAMS.span), FREQ_MAX_HZ - FREQ_MIN_HZ);
  assert.equal(parseEntry('-3', 'MHz', PARAMS.span), null);
  assert.equal(parseEntry('-10', 'kHz', PARAMS.rbw), null);
});

test('undo round trip of three changes', () => {
  const u = createUndo(); const a = { v: 1 }, b = { v: 2 }, c = { v: 3 };
  u.push(a); u.push(b); u.push(c);
  assert.equal(u.pop(), c); assert.equal(u.pop(), b); assert.equal(u.pop(), a); assert.equal(u.pop(), null);
  const small = createUndo(2); small.push(a); small.push(b); small.push(c);
  assert.equal(small.pop(), c); assert.equal(small.pop(), b); assert.equal(small.pop(), null);
});

test('undo keeps one history per tab', () => {
  const u = createUndo(); const a = { v: 1 }, b = { v: 2 };
  u.push(a, 'bench'); u.push(b, 'learn');
  assert.equal(u.pop('station'), null);
  assert.equal(u.pop('bench'), a);
  assert.equal(u.pop('learn'), b);
});

test('every menu key is a hard key in the page and every param key is a setting', () => {
  assert.deepEqual(Object.keys(MENUS).sort(), HARD_KEYS.flatMap(([, k]) => k).sort());
  for (const menu of Object.values(MENUS)) for (const k of menu) if (k.param) assert.ok(k.param.key in DEFAULTS, k.param.key);
});

test('Sweep Time to Man seeds the manual value from the coupled one', () => {
  const key = MENUS.SWEEP.find((k) => k.label === 'Sweep Time Auto/Man');
  const s = { ...DEFAULTS, spanHz: 10e6 };
  const next = key.toggle(s, couple(s));
  assert.equal(next.sweepAuto, false);
  assert.equal(next.sweepS, couple(s).sweepS);
  assert.ok(next.sweepS > 0);
  assert.equal(key.toggle(next, couple(next)).sweepAuto, true);
});

test('Ref Lvl Offset round trip', () => {
  const s = { ...DEFAULTS, refOffsetDb: 40 };
  const next = PARAMS.ref.set(s, 46);
  assert.equal(next.refDbm, 6);
  assert.equal(PARAMS.ref.get(next), 46);
  assert.equal(couple(next).attenDb, couple({ ...DEFAULTS, refDbm: 6 }).attenDb); // auto atten follows the input-referred ref
  assert.equal(displayDbm(-30, s), 10);
  assert.ok(MENUS.AMPTD.some((k) => k.label === 'Ref Lvl Offset' && k.param === PARAMS.refOffset));
});

test('Delta starts on the marker at 0 Hz / 0 dB', () => {
  const s = { ...DEFAULTS, markers: [{ mode: 'normal', idx: 300, trace: 0 }] };
  const delta = MENUS.MKR.find((k) => k.label === 'Delta');
  const m = delta.toggle(s, couple(s), { marker: 0 }).markers[0];
  assert.deepEqual({ mode: m.mode, idx: m.idx, refIdx: m.refIdx }, { mode: 'delta', idx: 300, refIdx: 300 });
});

test('PEAK makes the marker frequency the knob\'s job', () => {
  const ui = afterHardKey('PEAK', { menu: 'FREQ', active: PARAMS.center, entry: '12', marker: 2 }, { ...DEFAULTS, markers: [] });
  assert.equal(ui.active, PARAMS.mkrFreq);
  assert.equal(ui.marker, 0); // the selected marker is off, so marker 1
  assert.equal(ui.menu, 'PEAK');
  assert.equal(ui.entry, '');
  assert.equal(afterHardKey('BW', ui, DEFAULTS).active, PARAMS.rbw);
});

test('the selected marker\'s softkey is pressed', () => {
  const key = (label) => MENUS.MKR.find((k) => k.label === label);
  const c = couple(DEFAULTS);
  assert.equal(key('Marker 2').pressed(DEFAULTS, c, { marker: 1 }), true);
  assert.equal(key('Marker 1').pressed(DEFAULTS, c, { marker: 1 }), false);
  assert.equal(key('Mkr Freq').pressed(DEFAULTS, c, { active: PARAMS.mkrFreq }), true);
  assert.equal(key('Delta').pressed(DEFAULTS, c, { marker: 0 }), false);
  const tr = (label) => MENUS.TRACE.find((k) => k.label === label);
  assert.equal(tr('Trace 2').pressed(DEFAULTS, c, { trace: 1 }), true);
  assert.equal(tr('Trace 1').pressed(DEFAULTS, c, { trace: 1 }), false);
  for (const menu of Object.values(MENUS)) for (const k of menu) assert.equal(typeof k.pressed, 'function', k.label);
});

test('undo clear empties one tab\'s history', () => {
  const u = createUndo(); const a = { v: 1 }, b = { v: 2 };
  u.push(a, 'learn'); u.push(b, 'bench');
  u.clear('learn');
  assert.equal(u.pop('learn'), null);
  assert.equal(u.pop('bench'), b);
});

test('DET menu has Auto, Normal, Peak, Sample, Average and Avg Type Auto/Log/Power', () => {
  assert.deepEqual(MENUS.DET.map((k) => k.label), ['Auto', 'Normal', 'Peak', 'Sample', 'Average', 'Avg Type']);
  const at = (label, s) => MENUS.DET.find((k) => k.label === label).show(s, couple(s));
  assert.equal(at('Auto', DEFAULTS), 'on (Normal)');
  assert.equal(at('Normal', DEFAULTS), '');
  assert.equal(at('Peak', { ...DEFAULTS, detector: 'peak' }), 'on');
  const avgType = MENUS.DET.find((k) => k.label === 'Avg Type');
  assert.equal(at('Avg Type', DEFAULTS), 'Auto (Log)');
  let s = DEFAULTS;
  const seen = [];
  for (let i = 0; i < 3; i++) { s = avgType.toggle(s, couple(s)); seen.push(s.avgType, at('Avg Type', s)); }
  assert.deepEqual(seen, ['log', 'Log', 'power', 'Power', 'auto', 'Auto (Log)']);
});

test('the knob moves a marker one screen point, and the step keys one column', () => {
  const s = { ...DEFAULTS, spanHz: 5e6 };
  assert.equal(PARAMS.mkrFreq.knobStep(s), 5e6 / (POINTS - 1));
  assert.equal(PARAMS.mkrFreq.stepKey(s), 5e6 / 10);
  // center: the knob is fine (span/100), the step keys use CF Step (Auto = one column, span/10)
  assert.equal(stepOf(PARAMS.center, s, false), 5e4);
  assert.equal(stepOf(PARAMS.center, s, true), 5e5);
  assert.equal(stepOf(PARAMS.center, { ...s, cfStepHz: 36e6 }, true), 36e6);
  // ref level: the knob is 1 dB, the step keys one division
  assert.equal(stepOf(PARAMS.ref, s, false), 1);
  assert.equal(stepOf(PARAMS.ref, { ...s, dbPerDiv: 5 }, true), 5);
  // other settings: the step keys move as far as the knob
  assert.equal(stepOf(PARAMS.atten, s, true), PARAMS.atten.knobStep(s));
  assert.equal(nextFn(PARAMS.rbw, true), PARAMS.rbw.next);
  assert.equal(stepOf(PARAMS.mkrFreq, s, false), PARAMS.mkrFreq.knobStep(s));
  assert.equal(stepOf(PARAMS.mkrFreq, s, true), 5e5);
});

test('span: the knob steps a fine round ladder, the step keys 1-2-5', () => {
  const knob = nextFn(PARAMS.span, false), keys = nextFn(PARAMS.span, true);
  assert.deepEqual([100e6, 1.2e6, 1e6].map((v) => knob(v, -1)), [80e6, 1e6, 0.8e6]);
  assert.deepEqual([1e6, 2.5e6].map((v) => knob(v, 1)), [1.2e6, 3e6]);
  // 100 MHz to 1 MHz takes five step-key presses: 50, 20, 10, 5, 2, 1
  const down = []; let v = 100e6; while (v > 1e6) { v = keys(v, -1); down.push(v / 1e6); }
  assert.deepEqual(down, [50, 20, 10, 5, 2, 1]);
  assert.equal(keys(1.5e6, -1), 1e6, 'from an off-ladder span, the next lower 1-2-5 value');
});
