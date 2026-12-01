import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/engine.js';
import { CHAIN, TEST_POINTS, PICKS, CASES, expectedLevels, makeCase, connect, checkAnswer, freshSweep } from '../src/station.js';

const base = (extra = {}) => ({ id: 0, faults: [], lnaType: 'separate', showExpected: true, seed: 1, ...extra });
const level = (c, id, t = 0) => connect(c, id, { dcBlock: true }, t).input.signals[0].dbm + 0.5;
const ids = TEST_POINTS.map((p) => p.id);

test('expected levels add up along the chain and close the loop at -25 +/- 3 dBm', () => {
  const e = expectedLevels(base());
  assert.equal(e.size, TEST_POINTS.length);
  let lvl = e.get('src:out');
  assert.equal(lvl, -25);
  for (const it of CHAIN.slice(1)) {
    if (it.kind !== 'source') {
      if (it.kind !== 'cable') assert.equal(e.get(`${it.id}:in`), lvl);
      lvl += it.gainDb;
      if (it.id !== 'modem') assert.ok(Math.abs(e.get(it.kind === 'cable' ? `${it.id}:end` : `${it.id}:out`) - lvl) < 1e-9, it.id);
    }
  }
  assert.ok(Math.abs(e.get('modem:in') + 25) <= 3);
  assert.equal(e.get('hpa:out'), 46);
});

test('each fault changes its own point and everything downstream, never upstream', () => {
  const clean = base();
  for (const [kind, itemId, first] of [['cableLoss', 'ifc1', 'ifc1:end'], ['lowGain', 'upc', 'upc:out']]) {
    const c = base({ faults: [{ kind, itemId, db: 7 }] });
    const from = ids.indexOf(first);
    ids.forEach((id, i) => {
      const d = level(clean, id) - level(c, id);
      if (id === 'hpa:out' || id === 'cpl:in') return;
      assert.ok(Math.abs(d - (i >= from ? 7 : 0)) < 1e-9, `${kind} ${id}`);
    });
  }
  const c = base({ faults: [{ kind: 'connector', itemId: 'xlt', db: 9 }] });
  const from = ids.indexOf('xlt:in'), seen = { low: 0, ok: 0 };
  for (let t = 0; t < 20; t += 0.25) {
    ids.forEach((id, i) => {
      const d = level(clean, id) - level(c, id, t);
      if (id === 'hpa:out' || id === 'cpl:in') return;
      if (i < from) assert.ok(Math.abs(d) < 1e-9, `upstream ${id}`);
      else assert.ok(Math.abs(d) < 1e-9 || Math.abs(d - 9) < 1e-9, id);
      if (id === 'xlt:in') seen[d > 1 ? 'low' : 'ok']++;
    });
  }
  assert.ok(seen.low > 0 && seen.ok > 0, JSON.stringify(seen));
});

test('the HPA output damages the analyzer, and so does the coupler input on the same line', () => {
  assert.equal(connect(base(), 'hpa:out', { dcBlock: true }, 0).damage.cause, 'power');
  assert.equal(connect(base(), 'cpl:out', { dcBlock: false }, 0).damage, null);
});

test('DC over coax needs a block on the Rx cable; a separate LNA does not', () => {
  const dc = base({ lnaType: 'dcOverCoax' });
  assert.equal(connect(dc, 'rxc:end', { dcBlock: false }, 0).damage.cause, 'dc');
  assert.equal(connect(dc, 'lna:out', { dcBlock: false }, 0).damage.cause, 'dc');
  const ok = connect(dc, 'rxc:end', { dcBlock: true }, 0);
  assert.equal(ok.damage, null);
  assert.ok(Math.abs(ok.input.signals[0].dbm - (expectedLevels(dc).get('rxc:end') - 0.5)) < 1e-9);
  assert.equal(connect(dc, 'lna:in', { dcBlock: false }, 0).damage, null);
  assert.equal(connect(base(), 'rxc:end', { dcBlock: false }, 0).damage, null);
});

test('frequencies follow the conversions; noise appears only after the LNA', () => {
  const f = (id) => connect(base(), id, { dcBlock: true }, 0).input;
  assert.equal(f('src:out').signals[0].freqHz, 1.2e9);
  assert.equal(f('upc:out').signals[0].freqHz, 14.25e9);
  assert.equal(f('xlt:out').signals[0].freqHz, 11.95e9);
  assert.equal(f('modem:in').signals[0].freqHz, 1.2e9);
  assert.equal(f('lna:in').extNoiseDbmHz, undefined);
  assert.ok(Math.abs(f('lna:out').extNoiseDbmHz - (-118.5)) < 1e-9);
});

test('checkAnswer: right, wrong, hint and done', () => {
  const c = base({ faults: [{ kind: 'cableLoss', itemId: 'ifc1', db: 8 }, { kind: 'lowGain', itemId: 'upc', db: 10 }] });
  let r = checkAnswer(c, ['ifc1', 'hpa']);
  assert.deepEqual([r.correct, r.wrong, r.done], [['ifc1'], ['hpa'], false]);
  assert.match(r.hint, /^Compare the .* with the .*\.$/);
  r = checkAnswer(c, ['ifc1', 'upc']);
  assert.deepEqual([r.wrong, r.done, r.hint], [[], true, null]);
  assert.match(checkAnswer(c, []).hint, /IF cable/);
});

test('cases: six templates, deterministic from the random source', () => {
  assert.equal(CASES.length, 6);
  for (const t of CASES) {
    const c = makeCase(t, mulberry32(5));
    assert.deepEqual(c, makeCase(t, mulberry32(5)));
    assert.ok(c.faults.length >= 1 && c.faults.every((f) => PICKS.some((p) => p.id === (f.kind === 'connector' ? `${f.itemId}:connector` : f.itemId))));
  }
  assert.equal(makeCase(CASES[5], mulberry32(5)).faults.length, 2);
  assert.equal(makeCase(CASES[3], mulberry32(5)).lnaType, 'dcOverCoax');
  assert.equal(makeCase(CASES[0], mulberry32(5)).showExpected, true);
  assert.equal(makeCase(CASES[4], mulberry32(5)).showExpected, false);
});

test('the downconverter input is the same connection as the Rx cable end, so it carries the DC too', () => {
  const dc = base({ lnaType: 'dcOverCoax' });
  assert.equal(connect(dc, 'dnc:in', { dcBlock: false }, 0).damage.cause, 'dc');
  assert.equal(connect(dc, 'dnc:in', { dcBlock: true }, 0).damage, null);
});

test('a reading needs a whole sweep since the restart', () => {
  assert.equal(freshSweep(0), false);
  assert.equal(freshSweep(1), true);
});
