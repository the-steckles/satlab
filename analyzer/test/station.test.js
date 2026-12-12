import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { mulberry32 } from '../src/engine.js';
import { DC_BLOCK_LOSS_DB } from '../src/settings.js';
import { addReading, CHAIN, TEST_POINTS, PICKS, CASES, expectedLevels, makeCase, connect, checkAnswer, freshSweep, meterVolts, pointLabel, readingProblem, hpaOutputDbm, checkHpa, levelPlotPoints, INPUT_NOTE, HOWTO } from '../src/station.js';
import { WATCH_PARTS } from '../src/watch.js';

const textOf = (c) => [c.what, c.do, c.see].filter(Boolean).join(' ');
const pageText = [...HOWTO, ...WATCH_PARTS].map((p) => p.text).join(' ');

const base = (extra = {}) => ({ id: 0, faults: [], lnaType: 'separate', showExpected: true, seed: 1, ...extra });
const level = (c, id, t = 0) => connect(c, id, { dcBlock: true }, t).input.signals[0].dbm + 0.5;
const ids = TEST_POINTS.map((p) => p.id);
const OPEN = 'The line is open, so the LNA has no power. Read the two test tees, with the DC block in, instead';

test('expected levels add up along the chain and close the loop at -25 +/- 3 dBm', () => {
  const e = expectedLevels(base());
  assert.equal(e.size, TEST_POINTS.length);
  let lvl = e.get('src:out');
  assert.equal(lvl, -25);
  for (const it of CHAIN.slice(1)) {
    if (it.kind === 'tee') assert.equal(e.get(`${it.id}:out`), lvl - 20, it.id);
    else if (it.kind !== 'source') {
      if (it.kind !== 'cable') assert.equal(e.get(`${it.id}:in`), lvl);
      lvl += it.gainDb;
      if (it.id !== 'modem') assert.ok(Math.abs(e.get(it.kind === 'cable' ? `${it.id}:end` : `${it.id}:out`) - lvl) < 1e-9, it.id);
    }
  }
  assert.ok(Math.abs(e.get('modem:in') + 25) <= 3);
  assert.equal(e.get('hpa:out'), 46);
  assert.ok(ids.indexOf('rxt:out') === ids.indexOf('lna:out') + 1 && !ids.includes('rxt:in'));
  assert.deepEqual(ids.slice(ids.indexOf('rxc:end'), ids.indexOf('rxc:end') + 3), ['rxc:end', 'rxt2:out', 'dnc:in']);
});

test('each fault changes its own point and everything downstream, never upstream', () => {
  const clean = base();
  for (const [kind, itemId, first] of [['cableLoss', 'ifc1', 'ifc1:end'], ['lowGain', 'upc', 'upc:out']]) {
    const c = base({ faults: [{ kind, itemId, db: 7 }] });
    const from = ids.indexOf(first);
    ids.forEach((id, i) => {
      if (id === 'hpa:out' || id.endsWith(':in')) return; // input ports carry no signal
      const d = level(clean, id) - level(c, id);
      assert.ok(Math.abs(d - (i >= from ? 7 : 0)) < 1e-9, `${kind} ${id}`);
    });
  }
  const c = base({ faults: [{ kind: 'connector', itemId: 'xlt', db: 9 }] });
  const from = ids.indexOf('xlt:out'), seen = { low: 0, ok: 0 };
  for (let t = 0; t < 20; t += 0.25) {
    ids.forEach((id, i) => {
      if (id === 'hpa:out' || id.endsWith(':in')) return; // input ports carry no signal
      const d = level(clean, id) - level(c, id, t);
      if (i < from) assert.ok(Math.abs(d) < 1e-9, `upstream ${id}`);
      else assert.ok(Math.abs(d) < 1e-9 || Math.abs(d - 9) < 1e-9, id);
      if (id === 'xlt:out') seen[d > 1 ? 'low' : 'ok']++;
    });
  }
  assert.ok(seen.low > 0 && seen.ok > 0, JSON.stringify(seen));
});

test('the HPA output damages the analyzer, and the coupled sample port does not', () => {
  assert.equal(connect(base(), 'hpa:out', { dcBlock: true }, 0).damage.cause, 'power');
  assert.equal(connect(base(), 'cpl:out', { dcBlock: false }, 0).damage, null);
});

test('unplugging the Rx line unpowers a DC-over-coax LNA', () => {
  const dc = base({ lnaType: 'dcOverCoax' });
  for (const id of ['lna:out', 'rxc:end']) {
    const r = connect(dc, id, { dcBlock: false }, 0);
    assert.deepEqual([r.input.signals, r.input.dcVolts ?? 0, r.input.extNoiseDbmHz ?? -Infinity, r.damage], [[], 0, -Infinity, null], id);
    assert.equal(r.note, OPEN);
  }
  assert.equal(connect(dc, 'lci:out', { dcBlock: false }, 0).input.signals.length, 1);
  assert.equal(connect(dc, 'dnc:out', { dcBlock: false }, 0).input.signals.length, 1);
});

test('the downconverter input carries DC and no signal', () => {
  const dc = base({ lnaType: 'dcOverCoax' });
  const r = connect(dc, 'dnc:in', { dcBlock: false }, 0);
  assert.deepEqual([r.input.signals, r.input.dcVolts, r.damage.cause], [[], 15, 'dc']);
  const ok = connect(dc, 'dnc:in', { dcBlock: true }, 0);
  assert.equal(ok.damage, null);
  assert.equal(ok.note, OPEN);
});

test('the test tee reads the live LNA level minus 20 dB with DC', () => {
  const dc = base({ lnaType: 'dcOverCoax' });
  assert.equal(connect(dc, 'rxt:out', { dcBlock: false }, 0).damage.cause, 'dc');
  const r = connect(dc, 'rxt:out', { dcBlock: true }, 0);
  assert.equal(r.damage, null);
  assert.equal(r.input.dcVolts, 15);
  assert.ok(Math.abs(r.input.signals[0].dbm - (expectedLevels(dc).get('lna:out') - 20 - 0.5)) < 1e-9);
  assert.ok(r.input.extNoiseDbmHz > -Infinity);
  assert.equal(pointLabel('rxt:out'), 'LNA-end test tee port');
  assert.equal(pointLabel('rxt2:out'), 'Downconverter-end test tee port');
  assert.equal(connect(dc, 'rxt2:out', { dcBlock: true }, 0).input.dcVolts, 15);
});

test('the meter reads 15 V only on the live DC line', () => {
  const dc = base({ lnaType: 'dcOverCoax' });
  for (const p of TEST_POINTS) assert.equal(meterVolts(dc, p.id), ['lna:out', 'rxc:end', 'dnc:in', 'rxt:out', 'rxt2:out'].includes(p.id) ? 15 : 0, p.id);
});

test('a separate-supply LNA has no DC anywhere', () => {
  const c = base();
  for (const p of TEST_POINTS) {
    assert.equal(meterVolts(c, p.id), 0, p.id);
    const r = connect(c, p.id, { dcBlock: false }, 0);
    assert.equal(r.input.dcVolts ?? 0, 0, p.id);
    assert.equal(r.input.signals.length, p.id.endsWith(':in') ? 0 : 1, p.id);
    assert.equal(r.note ?? null, p.id.endsWith(':in') ? INPUT_NOTE : null, p.id);
  }
});

test('point labels name the ports', () => {
  assert.equal(pointLabel('cpl:out'), 'HPA coupler sample port');
  assert.equal(pointLabel('lci:in'), 'LNA inject port');
  assert.equal(pointLabel('lci:out'), 'Inject coupler to LNA');
  assert.equal(pointLabel('modem:in'), 'Modem IF input');
  assert.equal(pointLabel('ifc1:end'), 'IF cable far end');
});

test('frequencies follow the conversions; noise appears only after the LNA', () => {
  const f = (id) => connect(base(), id, { dcBlock: true }, 0).input;
  assert.equal(f('src:out').signals[0].freqHz, 1.2e9);
  assert.equal(f('upc:out').signals[0].freqHz, 14.25e9);
  assert.equal(f('xlt:out').signals[0].freqHz, 11.95e9);
  assert.equal(f('rxt:out').signals[0].freqHz, 11.95e9);
  assert.equal(f('ifc2:end').signals[0].freqHz, 1.2e9);
  assert.equal(f('lci:out').extNoiseDbmHz, undefined);
  assert.ok(Math.abs(f('lna:out').extNoiseDbmHz - (-118.5)) < 1e-9);
});

test('low-gain LNA lowers its noise', () => {
  const n = (c, id) => connect(c, id, { dcBlock: false }, 0).input.extNoiseDbmHz;
  const c = base({ faults: [{ kind: 'lowGain', itemId: 'lna', db: 10 }] });
  assert.ok(Math.abs(n(c, 'lna:out') - (-128)) < 1e-9);
  assert.ok(Math.abs(n(c, 'ifc2:end') - (n(base(), 'ifc2:end') - 10)) < 1e-9);
  const up = base({ faults: [{ kind: 'cableLoss', itemId: 'ifc1', db: 10 }] });
  assert.ok(Math.abs(n(up, 'lna:out') - (-118)) < 1e-9);
});

test('readingProblem refuses overload, buried tones and off-frequency peaks', () => {
  const ok = { overload: false, uncal: false, toneDbm: -40, floorDbm: -80, peakHz: 1e9, expectHz: 1e9, binHz: 1e3 };
  assert.equal(readingProblem(ok), null);
  // each warning names its own cure, so a learner at the strong sample port knows to raise the Ref Level
  assert.equal(readingProblem({ ...ok, overload: true }), 'IF OVERLOAD: raise the Ref Level until the warning clears (raising the Ref Level raises the attenuation).');
  assert.equal(readingProblem({ ...ok, uncal: true }), 'MEAS UNCAL: set Sweep Time back to Auto.');
  const lost = 'Tone not found above the noise floor: narrow the Span or Res BW.';
  assert.equal(readingProblem({ ...ok, toneDbm: -71 }), lost);
  assert.equal(readingProblem({ ...ok, peakHz: 1e9 + 2.5e3 }), lost);
  assert.equal(readingProblem({ ...ok, peakHz: 1e9 - 2e3 }), null);
});

test('checkAnswer: right, wrong and done', () => {
  const c = base({ faults: [{ kind: 'cableLoss', itemId: 'ifc1', db: 8 }, { kind: 'lowGain', itemId: 'upc', db: 10 }] });
  const r = checkAnswer(c, ['ifc1', 'hpa']);
  assert.deepEqual([r.correct, r.wrong, r.done], [['ifc1'], ['hpa'], false]);
  assert.deepEqual(checkAnswer(c, ['ifc1', 'upc']), { correct: ['ifc1', 'upc'], wrong: [], hint: null, done: true });
  assert.equal(checkAnswer(c, ['ifc1', 'upc', 'hpa']).done, false, 'marking every part must not solve the case');
  // The right part as the wrong kind of fault gets told so, both ways round.
  const conn = base({ faults: [{ kind: 'connector', itemId: 'xlt', db: 9 }] });
  assert.match(checkAnswer(conn, ['xlt']).hint, /loop translator’s input connector.*○ input point/);
  assert.match(checkAnswer(c, ['upc:connector']).hint, /upconverter itself.*box/);
});

test('source files are plain UTF-8: no byte-order mark, no garbled characters', () => {
  for (const f of readdirSync(new URL('../src/', import.meta.url))) {
    const t = readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
    assert.ok(!t.startsWith('﻿'), `${f} starts with a BOM`);
    assert.ok(!/â€|Ã.|Â./.test(t), `${f} has garbled characters`);
  }
});

test('no hint without a wrong pick', () => {
  const c = base({ faults: [{ kind: 'cableLoss', itemId: 'ifc1', db: 8 }] });
  assert.equal(checkAnswer(c, [], ['src:out', 'ifc1:end']).hint, null);
  assert.equal(checkAnswer(c, ['ifc1'], ['src:out', 'ifc1:end']).hint, null);
});

test('hint uses only logged points', () => {
  const c = base({ faults: [{ kind: 'lowGain', itemId: 'upc', db: 10 }] });
  assert.equal(checkAnswer(c, ['hpa'], []).hint, 'Log more points along the path.');
  assert.equal(checkAnswer(c, ['hpa'], ['src:out', 'ifc1:end']).hint, 'Log more points along the path.');
  assert.equal(checkAnswer(c, ['hpa'], ['cab1:end', 'src:out', 'xlt:out']).hint,
    'Your log changes between Modem IF source output and Cable to the HPA far end: look between those two points.');
  assert.equal(checkAnswer(c, ['hpa'], ['ifc1:end', 'upc:out']).hint,
    'Your log changes between IF cable far end and Upconverter output: look between those two points.');
});

test('HPA output check within 1 dB', () => {
  const c = base({ faults: [{ kind: 'lowGain', itemId: 'upc', db: 10 }] });
  assert.equal(hpaOutputDbm(c), 36);
  assert.equal(hpaOutputDbm(base()), 46);
  assert.equal(checkHpa(c, 36.9), true);
  assert.equal(checkHpa(c, 35.1), true);
  assert.equal(checkHpa(c, 37.2), false);
  assert.equal(checkHpa(c, 46), false);
});

test('New variant moves the fault to another part, except case 4, which is about the Rx cable', () => {
  const parts = (t) => new Set(Array.from({ length: 60 }, (_, s) => makeCase(t, mulberry32(s)).faults.map((f) => f.itemId).join()));
  for (const i of [0, 1, 2, 4]) assert.ok(parts(CASES[i]).size >= 3, `case ${i + 1}: ${[...parts(CASES[i])]}`);
  assert.deepEqual([...parts(CASES[3])], ['rxc']);
  for (let s = 0; s < 2000; s++) {
    const ids = makeCase(CASES[5], mulberry32(s)).faults.map((f) => f.itemId);
    assert.ok(ids.every(Boolean), `seed ${s}: a fault with no part`);
    assert.notEqual(ids[0], ids[1], 'two faults on one part');
  }
  // Each fault kind lands only on a part it fits: cable loss on a cable, low gain and a bad connector on a component.
  for (const t of CASES) for (let s = 0; s < 300; s++) for (const f of makeCase(t, mulberry32(s)).faults) {
    const kind = CHAIN.find((it) => it.id === f.itemId).kind;
    assert.equal(kind, f.kind === 'cableLoss' ? 'cable' : 'component', `${f.kind} on ${f.itemId}`);
    assert.notEqual(f.itemId, 'modem');
  }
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
  // Case 6 says the LNA may be powered over its cable, so new variants must give both supplies.
  assert.deepEqual(new Set([1, 2, 3, 4, 5, 6, 7, 8].map((n) => makeCase(CASES[5], mulberry32(n)).lnaType)), new Set(['dcOverCoax', 'separate']));
  assert.equal(makeCase(CASES[0], mulberry32(5)).showExpected, true);
  assert.equal(makeCase(CASES[4], mulberry32(5)).showExpected, false);
  assert.deepEqual(CASES.map((t) => !!t.autoTune), [true, true, false, false, false, false]);
  assert.deepEqual(CASES.map((t) => !!t.askHpa), [false, true, false, false, false, false]);
  assert.ok(CASES.every((t) => !/add it back/i.test(textOf(t))));
});

test('a reading needs a whole sweep since the restart', () => {
  assert.equal(freshSweep(0), false);
  assert.equal(freshSweep(1), true);
});

test('levelPlotPoints uses typed expected levels when the case hides Expected', () => {
  const log = [{ id: 'ifc1:end', min: -36, max: -36, off: 0 }, { id: 'src:out', min: -25, max: -25, off: 0 }];
  const hidden = levelPlotPoints(base({ showExpected: false }), log, new Map([['upc:out', -10], ['src:out', -25]]));
  assert.deepEqual(hidden.expected, [{ id: 'src:out', dbm: -25 }, { id: 'upc:out', dbm: -10 }]);
  const shown = levelPlotPoints(base(), log, new Map([['upc:out', 99]]));
  assert.deepEqual(shown.expected.map((p) => p.id), ids);
  assert.equal(shown.expected.find((p) => p.id === 'upc:out').dbm, expectedLevels().get('upc:out'));
});

test('levelPlotPoints gives measured min and max in chain order, with the offset taken out', () => {
  const log = [{ id: 'upc:out', min: -12, max: -12, off: 0 }, { id: 'cpl:out', min: 44, max: 46, off: 40 }];
  assert.deepEqual(levelPlotPoints(base(), log, new Map()).measured, [{ id: 'upc:out', min: -12, max: -12 }, { id: 'cpl:out', min: 4, max: 6 }]);
});

test('case 4: the two test tees tell an Rx cable fault from a low-gain downconverter', () => {
  const c = makeCase(CASES[3], mulberry32(5));
  assert.equal(c.lnaType, 'dcOverCoax');
  assert.match(textOf(CASES[3]), /compare the two test tees/i);
  // The readable points on a DC-over-coax station, with the DC block in.
  const readable = ids.filter((id) => connect(c, id, { dcBlock: true }, 0).input.signals.length && !connect(c, id, { dcBlock: true }, 0).damage);
  const reads = (faults) => readable.map((id) => level({ ...c, faults }, id).toFixed(2)).join();
  // Same size, so only a point between the cable and the downconverter can tell them apart.
  assert.notEqual(reads([{ kind: 'cableLoss', itemId: 'rxc', db: 7 }]), reads([{ kind: 'lowGain', itemId: 'dnc', db: 7 }]));
  const rxc = { ...c, faults: [{ kind: 'cableLoss', itemId: 'rxc', db: 6.8 }] };
  const ok = { ...c, faults: [] };
  assert.ok(Math.abs(level(ok, 'rxt:out') - level(ok, 'rxt2:out') - 10) < 1e-9);
  assert.ok(Math.abs(level(rxc, 'rxt:out') - level(rxc, 'rxt2:out') - 16.8) < 1e-9);
  assert.ok(Math.abs(level(ok, 'ifc2:end') + 25) <= 3);
});

test('an input port shows no signal; the cable end that feeds it does', () => {
  for (const id of ids.filter((x) => x.endsWith(':in') && x !== 'dnc:in')) {
    const r = connect(base(), id, { dcBlock: true }, 0);
    assert.deepEqual([r.input.signals, r.note, r.damage], [[], INPUT_NOTE, null], id);
  }
  assert.equal(TEST_POINTS.find((p) => p.id === 'cpl:in').danger, undefined);
  assert.ok(Math.abs(level(base(), 'cab2:end') - expectedLevels().get('cab2:end')) < 1e-9);
});

test('a bad input connector shows at the part output, not at the cable end feeding it', () => {
  const c = base({ faults: [{ kind: 'connector', itemId: 'xlt', db: 9 }] });
  let low = false;
  for (let t = 0; t < 20; t += 0.5) {
    assert.equal(level(c, 'cab2:end', t), level(base(), 'cab2:end'));
    low ||= level(c, 'xlt:out', t) < level(base(), 'xlt:out') - 3;
  }
  assert.ok(low, 'xlt:out reads low at some time');
});

test('cable specs give loss per 100 ft by frequency and a length that yields the line loss', () => {
  const rate = { 1.2e9: 3.0, 11.95e9: 10.0, 14.25e9: 11.1 };
  for (const it of CHAIN.filter((x) => x.kind === 'cable')) {
    assert.match(it.specs, /^\d+ ft of coax, loss per 100 ft: 3\.0 dB at 1\.2 GHz, 10\.0 dB at 11\.95 GHz, 11\.1 dB at 14\.25 GHz$/, it.id);
    const ft = Number(it.specs.split(' ')[0]);
    assert.ok(Math.abs(-it.gainDb - ft * rate[it.freq.inHz] / 100) < 0.05, it.id);
  }
  assert.deepEqual(CHAIN.filter((x) => x.kind === 'cable').map((x) => x.gainDb), [-3, -4, -2, -2, -10, -3]);
});

test('case 1 fault is at least 15 dB', () => {
  for (let s = 0; s < 50; s++) assert.ok(makeCase(CASES[0], mulberry32(s)).faults[0].db >= 15);
});

test('with every real fault marked, extra marks get no "log more points" hint', () => {
  const c = base({ faults: [{ kind: 'lowGain', itemId: 'hpa', db: 10 }] });
  const r = checkAnswer(c, ['hpa', 'upc', 'xlt'], ['src:out', 'ifc1:end']);
  assert.deepEqual([r.done, r.wrong, r.hint], [false, ['upc', 'xlt'], null]);
});

test('case 5 never repeats case 2 with a weak HPA', () => {
  for (let s = 0; s < 200; s++) assert.notEqual(makeCase(CASES[4], mulberry32(s)).faults[0].itemId, 'hpa', `seed ${s}`);
});

test('the coupler input point, on the 40 W line, is not drawn', () => {
  assert.equal(TEST_POINTS.find((p) => p.id === 'cpl:in').hidden, true);
  assert.equal(TEST_POINTS.filter((p) => p.hidden).length, 1);
});

test('case texts say how to work the case', () => {
  const t = (id) => textOf(CASES.find((c) => c.id === id));
  assert.match(t(1), /narrow the Res BW/);
  assert.match(t(2), /raise the Ref Level/);
  assert.match(t(3), /no longer tunes the analyzer/);
  assert.match(t(4), /Expected column of the reading log/);
  for (const id of [5, 6]) assert.match(t(id), /Expected column/, `case ${id}`);
  assert.doesNotMatch(CHAIN.map((it) => it.specs).join(' '), /\bLO\b/);
});

test('readingProblem allows the peak half a Res BW off, since a tone top is about one Res BW wide', () => {
  const ok = { overload: false, uncal: false, toneDbm: -40, floorDbm: -80, expectHz: 1e9, binHz: 1e3 };
  assert.equal(readingProblem({ ...ok, peakHz: 1e9 + 4e3, rbwHz: 10e3 }), null, '4 kHz off at 10 kHz RBW');
  assert.match(readingProblem({ ...ok, peakHz: 1e9 + 2.5e3, rbwHz: 1e3 }), /Tone not found/, '2.5 kHz off at 1 kHz RBW');
});

test('third clarity round: case texts', () => {
  const t = (id) => textOf(CASES.find((c) => c.id === id));
  assert.match(t(1), /starts from preset, with no Ref Lvl Offset/);
  assert.match(t(1), /about 300 Hz or less/);
  assert.match(t(2), /Points near the HPA can overload the analyzer at preset/); // round 5 replaced "When the HPA is healthy"
  assert.match(t(2), /set the Ref Lvl Offset back to 0 dB and the Ref Level back to 0 dBm/);
  assert.match(t(3), /Set the Span first/);
  assert.match(t(3), /Hover over or tap a part to see the part’s specs and frequencies/);
  assert.match(t(4), /LNA output, the Rx cable far end or the downconverter input/);
  for (const id of [4, 5, 6]) assert.match(t(id), /as in case 3/, `case ${id}`);
});

test('fourth clarity round: open-line and input-port notes, case and how-to text', () => {
  const dc = base({ lnaType: 'dcOverCoax' });
  assert.match(connect(dc, 'lna:out', { dcBlock: true }, 0).note, /Read the two test tees, with the DC block in, instead/);
  assert.equal(INPUT_NOTE, 'Input port: only noise here. Read the cable end that feeds the part');
  const t = (id) => textOf(CASES.find((c) => c.id === id));
  assert.match(t(1), /orange dot marks a reading more than 3 dB below Expected/);
  assert.match(t(2), /moves the Ref Level label from \+10 to \+50 dBm by itself/);
  assert.match(t(3), /Find the first part whose output jumps while the cable end feeding the part is steady/);
  assert.match(t(5), /as in case 4. Tune as in case 3/);
  assert.match(t(6), /Hover over the LNA/);
  const html = pageText;
  assert.match(html, /A test tee, on the Rx cable, has a test port 20 dB below the line/);
  assert.ok(html.includes('A DC block passes the signal and stops DC, at a cost of ' + DC_BLOCK_LOSS_DB + ' dB'));
  assert.match(html, /press TRACE, the Trace 1 softkey, then Average/);
  assert.match(html, /Extra means a report that matches no event/);
});

test('a reading log row keeps min and max, and starts again on a new offset or Res BW', () => {
  const log = [];
  addReading(log, { id: 'lci:out', dbm: -91.9, off: 0, rbwHz: 10e3 });
  addReading(log, { id: 'lci:out', dbm: -90.5, off: 0, rbwHz: 10e3 });
  assert.deepEqual([log[0].min, log[0].max], [-91.9, -90.5]);
  addReading(log, { id: 'lci:out', dbm: -98.6, off: 0, rbwHz: 300 });
  assert.deepEqual([log.length, log[0].min, log[0].max], [1, -98.6, -98.6], 'a narrower Res BW starts the row again');
  addReading(log, { id: 'cpl:out', dbm: 46, off: 40, rbwHz: 300 });
  assert.equal(log.length, 2);
});

test('fifth clarity round: case, how-to and Watch text', () => {
  const t = (id) => textOf(CASES.find((c) => c.id === id));
  assert.match(t(2), /The box has its own check, separate from Case solved/);
  assert.match(t(2), /Points near the HPA can overload the analyzer at preset/);
  assert.match(t(3), /^The level keeps jumping\. From this case on, connecting no longer tunes/);
  assert.match(t(4), /inject coupler’s −30 dB port/);
  assert.match(t(6), /compare how much each part changes the level/);
  const html = pageText;
  assert.match(html, /the transmit \(Tx\) path on the top row and the receive \(Rx\) path on the bottom row/);
  assert.match(html, /Unlike in Learn, average Trace 1 too/);
  assert.match(html, /Right event, wrong carrier means the time and type match but the carrier does not/);
  assert.doesNotMatch(html, /Avg 20\/20 again/);
});
