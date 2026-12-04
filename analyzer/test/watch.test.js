import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/engine.js';
import { TRANSPONDER, makeTimeline, watchInput, checkReport, canCheck, resultLines, RUN_S, makePick, carrierLabels } from '../src/watch.js';

const carriers = (inp) => inp.signals.filter((s) => s.kind === 'carrier' && s.symbolRateHz < 20e6);
const dbmOf = (inp, f) => carriers(inp).find((s) => s.freqHz === f)?.dbm;

test('transponder: 5 carriers, 1-8 Msym/s, -50 to -40 dBm, no overlap', () => {
  const cs = TRANSPONDER.carriers;
  assert.deepEqual(cs.map((c) => c.symbolRateHz / 1e6), [1, 2, 4, 6, 8]);
  assert.ok(cs.every((c) => c.dbm >= -50 && c.dbm <= -40));
  cs.forEach((c, i) => {
    const half = (c.symbolRateHz * 1.2) / 2;
    assert.ok(c.freqHz - half >= TRANSPONDER.centerHz - 18e6 && c.freqHz + half <= TRANSPONDER.centerHz + 18e6);
    if (i) assert.ok(c.freqHz - half > cs[i - 1].freqHz + (cs[i - 1].symbolRateHz * 1.2) / 2);
  });
});

test('timelines are seeded, repeatable, 3-4 events 20 s apart', () => {
  for (let seed = 1; seed < 50; seed++) {
    const a = makeTimeline(mulberry32(seed)), b = makeTimeline(mulberry32(seed));
    assert.deepEqual(a, b);
    assert.ok(a.length >= 3 && a.length <= 4);
    a.forEach((e, i) => i && assert.ok(e.atS - a[i - 1].atS >= 20));
    assert.ok(a.every((e) => e.atS >= 45 && e.atS <= 170), 'first event after the Set up presses, last before 02:50');
    for (const e of a) {
      if (e.type === 'slip') assert.ok(e.db >= 3 && e.db <= 6);
      if (e.type === 'burst') assert.ok(e.durS >= 0.05 && e.durS <= 0.3 && e.periodS >= 15 && e.periodS <= 30);
    }
  }
  assert.notDeepEqual(makeTimeline(mulberry32(1)), makeTimeline(mulberry32(2)));
});

test('drop, slip and new change the input only from atS on', () => {
  const c = TRANSPONDER.carriers[2];
  const drop = [{ type: 'drop', atS: 50, carrierId: 3 }], slip = [{ type: 'slip', atS: 50, carrierId: 3, db: 4 }];
  assert.equal(dbmOf(watchInput(drop, 49.9), c.freqHz), c.dbm);
  assert.equal(dbmOf(watchInput(drop, 50), c.freqHz), undefined);
  assert.equal(dbmOf(watchInput(slip, 49.9), c.freqHz), c.dbm);
  assert.equal(dbmOf(watchInput(slip, 50), c.freqHz), c.dbm - 4);
  const nw = [{ type: 'new', atS: 50 }];
  assert.equal(carriers(watchInput(nw, 49.9)).length, 5);
  assert.equal(carriers(watchInput(nw, 50)).length, 6);
});

test('burst is present only in its on-windows', () => {
  const b = [{ type: 'burst', atS: 40, durS: 0.2, periodS: 20 }];
  const has = (t) => watchInput(b, t).signals.some((s) => s.kind === 'cw');
  assert.equal(has(39.9), false);
  assert.equal(has(40.1), true);
  assert.equal(has(40.3), false);
  assert.equal(has(60.1), true);
  assert.equal(has(50), false);
});

test('burst q over a half-overlapping window is 0.5', () => {
  const b = [{ type: 'burst', atS: 40, durS: 0.2, periodS: 20 }];
  const q = (t, w) => watchInput(b, t, w).signals.find((s) => s.kind === 'cw')?.q;
  assert.ok(Math.abs(q(39.9, 0.2) - 0.5) < 1e-9);
  assert.ok(Math.abs(q(40.1, 0.2) - 0.5) < 1e-9);
  assert.equal(q(45, 0.2), undefined);
});

test('transponder noise hump gives -135 dBm/Hz', () => {
  const h = watchInput([], 0).signals.find((s) => s.symbolRateHz === 36e6);
  assert.ok(Math.abs(h.dbm - 10 * Math.log10(36e6) + 135) < 1e-9);
});

test('checkReport: nearest pick wins, up to 20 s early or any time late; other picks are extras', () => {
  const t = [{ type: 'drop', atS: 60, carrierId: 1 }, { type: 'burst', atS: 120, durS: 0.1, periodS: 20 }, { type: 'new', atS: 150 }];
  const r = checkReport(t, [{ type: 'drop', approxS: 78, carrierId: 1 }, { type: 'burst', approxS: 99 }, { type: 'slip', approxS: 100 }, { type: 'drop', approxS: 62, carrierId: 1 }, { type: 'new', approxS: 129 }]);
  assert.deepEqual(r.matched.map((m) => [m.event.type, m.pick.approxS]), [['drop', 62]]);
  assert.deepEqual(r.repeats.map((p) => p.approxS), [78]);
  assert.deepEqual(r.missed.map((e) => e.type), ['burst', 'new']);
  assert.deepEqual(r.extra.map((p) => p.type), ['burst', 'slip', 'new']); // burst and new 21 s early, slip never happened
});

test('a drop reported a minute late still matches, and each repeat of a burst is not an extra', () => {
  const t = [{ type: 'drop', atS: 60, carrierId: 1 }, { type: 'burst', atS: 120, durS: 0.1, periodS: 20 }];
  const r = checkReport(t, [{ type: 'drop', approxS: 120, carrierId: 1 }, { type: 'burst', approxS: 121 }, { type: 'burst', approxS: 141 }]);
  assert.deepEqual(r.matched.map((m) => [m.event.type, m.pick.approxS]), [['drop', 120], ['burst', 121]]);
  assert.deepEqual(r.repeats.map((p) => p.approxS), [141]);
  assert.equal(r.extra.length, 0);
  const lines = resultLines(t, r);
  assert.match(lines[0], /you: 02:00 carrier 1 \(late\)$/);
  assert.doesNotMatch(lines[1], /late/);
  // A burst repeats, so a report of a later repeat is on time when the report follows that repeat closely.
  const b = [{ type: 'burst', atS: 120, durS: 0.1, periodS: 20 }];
  const late = (s) => /\(late\)/.test(resultLines(b, checkReport(b, [{ type: 'burst', approxS: s }]))[0]);
  assert.equal(late(165), false); // 5 s after the 160 s repeat
  assert.equal(late(105), false); // early, within MATCH_S
});

test('a drop reported on the wrong carrier is not a match', () => {
  const t = [{ type: 'drop', atS: 60, carrierId: 1 }, { type: 'new', atS: 100 }];
  const r = checkReport(t, [{ type: 'drop', approxS: 62, carrierId: 2 }, { type: 'new', approxS: 101 }]);
  assert.deepEqual(r.matched.map((m) => m.event.type), ['new']);
  assert.deepEqual(r.missed.map((e) => e.type), ['drop']);
  assert.deepEqual(r.wrongCarrier.map((w) => [w.event.carrierId, w.pick.carrierId]), [[1, 2]]);
  assert.equal(r.extra.length, 0);
  assert.equal(checkReport(t, [{ type: 'drop', approxS: 62, carrierId: 1 }]).matched.length, 1);
});

test('Check unlocks at 3:00', () => {
  assert.equal(RUN_S, 180);
  assert.equal(canCheck(179.9), false);
  assert.equal(canCheck(180), true);
});

test('the result lists each pick next to its event', () => {
  const t = [{ type: 'drop', atS: 60, carrierId: 1 }, { type: 'slip', atS: 100, carrierId: 3, db: 4 }, { type: 'new', atS: 150 }];
  const r = checkReport(t, [{ type: 'drop', approxS: 65, carrierId: 1 }, { type: 'slip', approxS: 99, carrierId: 2 }]);
  const lines = resultLines(t, r);
  assert.match(lines[0], /^01:00 Carrier dropped \(carrier 1\).*you: 01:05 carrier 1/);
  assert.match(lines[1], /right event, wrong carrier: you said carrier 2/);
  assert.match(lines[2], /\(missed\)/);
});

test('new and burst picks match even when a carrier was selected', () => {
  const t = [{ type: 'new', atS: 60 }, { type: 'burst', atS: 120, durS: 0.1, periodS: 20 }];
  const r = checkReport(t, [{ type: 'new', approxS: 62, carrierId: 3 }, { type: 'burst', approxS: 118, carrierId: 3 }]);
  assert.equal(r.matched.length, 2);
  assert.equal(r.wrongCarrier.length, 0);
});

test('a drop report needs a carrier; other reports ignore the carrier', () => {
  assert.deepEqual(makePick('drop', 75, undefined), { error: 'Pick the carrier for a Carrier dropped report.' });
  assert.deepEqual(makePick('slip', 75, undefined), { error: 'Pick the carrier for a Level dropped report.' });
  assert.deepEqual(makePick('drop', 75, 2), { type: 'drop', approxS: 75, carrierId: 2 });
  assert.deepEqual(makePick('burst', 75, 3), { type: 'burst', approxS: 75 });
});

test('the five carriers on screen at Start are labelled 1 to 5 at their centers; a new carrier has no label', () => {
  assert.deepEqual(carrierLabels().map((l) => l.text), ['1', '2', '3', '4', '5']);
  assert.deepEqual(carrierLabels().map((l) => l.hz), TRANSPONDER.carriers.map((c) => c.freqHz));
});
