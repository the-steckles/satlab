import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEntry, createUndo, MENUS, PARAMS, HARD_KEYS } from '../src/panel.js';
import { DEFAULTS, couple, FREQ_MIN_HZ, FREQ_MAX_HZ } from '../src/settings.js';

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
