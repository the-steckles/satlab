import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS, mergeGen } from '../src/lessons.js';
import { MENUS } from '../src/panel.js';
import { DEFAULTS, couple, POINTS } from '../src/settings.js';
import { BENCH_DEFAULTS } from '../src/bench.js';

const F = 1.0312e9;
const idx = (f, s) => Math.round(((f - (s.centerHz - s.spanHz / 2)) / s.spanHz) * (POINTS - 1));
const flat = (db = -80) => new Float32Array(POINTS).fill(db);
const tone = (freqHz, dbm) => ({ tone1: { on: true, freqHz, dbm } });

// The lesson view main.js builds each frame, with neutral defaults.
function make({ s: so = {}, gen = {}, ...rest } = {}) {
  const s = { ...DEFAULTS, ...so };
  return { s, c: couple(s), traces: [flat(), flat(), flat()], gen: mergeGen(BENCH_DEFAULTS, gen), ref: null, overload: false, connected: false, readings: [], start: couple(DEFAULTS), ...rest };
}
const put = (st, f, db, k = 0) => { st.traces[k][idx(f, st.s)] = db; return st; };
const mk = (st, f, mode = 'normal') => ({ mode, idx: idx(f, st.s), trace: 0 });
const withMarkers = (st, fs) => { st.s = { ...st.s, markers: fs.map((f) => mk(st, f)) }; return st; };
const set = (...xs) => new Set(xs);

// [satisfying, not satisfying] as [view, seen]; null means the step has no failing state.
const CASES = {
  find: () => {
    const g = { gen: tone(F, -30) };
    return [[withMarkers(make(g), [F]), set('peak')], [withMarkers(make(g), [F]), set()]];
  },
  center: () => [[make({ gen: tone(F, -30), s: { centerHz: F } }), set()], [make({ gen: tone(F, -30) }), set()]],
  zoom: () => [[make({ gen: tone(F, -30), s: { centerHz: F, spanHz: 1e6 } }), set()], [make({ gen: tone(F, -30), s: { centerHz: F + 2e6, spanHz: 1e6 } }), set()]],
  ref: () => {
    const v = (refDbm, overload = false) => put(make({ gen: tone(F, 5), s: { centerHz: F, spanHz: 1e6, refDbm }, overload }), F, 5);
    return [[v(10), set()], [v(-20, true), set()]];
  },
  atten: () => [[make({ s: { attenAuto: false, attenDb: 30 } }), set()], [make({ s: { attenAuto: true, attenDb: 30 } }), set()]],
  overload: () => [[make(), set('overload')], [make({ overload: true }), set('overload')]],
  preamp: () => {
    const v = (preamp) => { const st = make({ gen: tone(F, -115), s: { centerHz: F, spanHz: 100e3, preamp } }); st.traces[0] = flat(-125); return put(st, F, -116); };
    return [[v(true), set()], [v(false), set()]];
  },
  rbw: () => [[make({ s: { rbwAuto: false, rbwHz: 100 }, start: { rbwHz: 1e3 } }), set()], [make({ s: { rbwAuto: false, rbwHz: 300 }, start: { rbwHz: 1e3 } }), set()]],
  resolve: () => {
    const v = (mid) => {
      const st = make({ gen: { ...tone(F, -20), tone2: { on: true, offsetHz: 20e3, dbm: -20 } }, s: { centerHz: F + 10e3, spanHz: 200e3 } });
      const a = idx(F, st.s), b = idx(F + 20e3, st.s);
      st.traces[0].fill(mid, a + 1, b); st.traces[0][a] = st.traces[0][b] = -20;
      return st;
    };
    return [[v(-25), set()], [v(-21), set()]];
  },
  sweep: () => [[make(), set('uncal')], [make(), set()]],
  vbw: () => {
    const v = (vbwHz) => make({ s: { rbwAuto: false, rbwHz: 10e3, vbwAuto: false, vbwHz } });
    return [[v(300), set()], [v(1e3), set()]];
  },
  detectors: () => [[make(), set('det:sample', 'det:average')], [make(), set('det:sample')]],
  avgtype: () => [[make(), set('avg:log', 'avg:power')], [make(), set('avg:log')]],
  burst: () => {
    const v = (mode) => put(make({ gen: { burst: { on: true } }, s: { traces: [{ ...DEFAULTS.traces[0], mode }, ...DEFAULTS.traces.slice(1)] } }), BENCH_DEFAULTS.burst.freqHz, -40);
    return [[v('max'), set()], [v('write'), set()]];
  },
  markers: () => {
    const v = (modes) => make({ s: { markers: modes.map((mode, i) => ({ mode, idx: 100 + i, refIdx: 50, trace: 0 })) } });
    return [[v(['delta', 'noise']), set()], [v(['delta']), set()]];
  },
  chpower: () => {
    const v = (bwHz) => make({ gen: { tone1: { on: false }, carrier: { on: true } }, s: { centerHz: 1.01e9, spanHz: 5e6, meas: { bwHz } } });
    return [[v(1.2e6), set()], [v(0.5e6), set()]];
  },
  fftspeed: () => [[make(), set('type:swept', 'type:fft')], [make(), set('type:fft')]],
  fftweak: () => {
    const v = (sweepType) => {
      const st = make({ gen: { ...tone(1.003e9, -95), carrier: { on: true, freqHz: 1e9, dbm: -20 } }, s: { centerHz: 1e9, spanHz: 10e6, rbwAuto: false, rbwHz: 1e3, vbwAuto: false, vbwHz: 1e3, sweepType }, start: { type: 'fft' } });
      st.c = couple(st.s);
      return withMarkers(st, [1.003e9]);
    };
    return [[v('swept'), set('type:swept')], [v('fft'), set('type:swept', 'type:fft')]];
  },
  dc: () => [[make({ connected: true }), set()], [make(), set('damage:dc')]],
  hpa: () => [[make({ connected: true }), set()], [make(), set('damage:power')]],
  search: () => {
    const v = (off) => withMarkers(make({ gen: tone(1.5e9, -90), s: { centerHz: 1.5e9, spanHz: 1e6 } }), [1.5e9 + off]);
    return [[v(50e3), set()], [v(200e3), set()]];
  },
  cw: () => {
    const R = (dbm, hz = 1.2345e9) => ({ dbm, hz, binHz: 1e3 });
    const v = (readings) => put(make({ gen: tone(1.2345e9, -37.3), s: { centerHz: 1.2345e9, spanHz: 1e6 }, readings }), 1.2345e9, -37.3);
    return [[v([R(-36), R(-37.3), R(-37.1), R(-37.4)]), set('peak')], [v([R(-37.3), R(-37.1), R(-80, 1.2345e9 + 300e3)]), set('peak')]];
  },
  watch: () => {
    const v = (ref) => make({ ref, s: { traces: [{ ...DEFAULTS.traces[0], mode: 'max' }, ...DEFAULTS.traces.slice(1)] } });
    return [[v(flat()), set()], [v(null), set()]];
  },
  flow: () => [[make(), set()], null],
};

test('there are 24 lessons, each with a test case', () => {
  assert.equal(LESSONS.length, 24);
  assert.deepEqual(LESSONS.map((l) => l.id), Object.keys(CASES));
});

for (const l of LESSONS) {
  test(`lesson ${l.id}: done only when the learner has done it`, () => {
    const [yes, no] = CASES[l.id]();
    assert.equal(l.done(...yes), true, 'satisfying state');
    if (no) assert.equal(l.done(...no), false, 'non-satisfying state');
  });
}

test('lesson keys are hard keys, and texts fit two lines', () => {
  for (const l of LESSONS) {
    for (const k of l.keys) assert.ok(k in MENUS, `${l.id}: ${k}`);
    assert.ok(l.text.length <= 220, `${l.id} text is ${l.text.length}`);
    assert.ok(l.result.length <= 220, `${l.id} result is ${l.result.length}`);
  }
});

test('the cw job needs three readings within 0.5 dB', () => {
  const l = LESSONS.find((x) => x.id === 'cw');
  const [[st, seen]] = CASES.cw();
  const R = (dbm) => ({ dbm, hz: 1.2345e9, binHz: 1e3 });
  assert.equal(l.done({ ...st, readings: [R(-37), R(-37.6), R(-37.2)] }, seen), false);
  assert.ok(l.hint, 'cw has the readings-restart hint');
});

test('setups give the step its signals and the first step has one', () => {
  assert.ok(LESSONS[0].setup);
});

test('the wide search tone is seeded per visit: -75 dBm in 0.5-2.5 GHz', () => {
  const l = LESSONS.find((x) => x.id === 'search');
  const at = (seed) => mergeGen(BENCH_DEFAULTS, l.setup(null, seed).gen).tone1;
  assert.deepEqual(at(7), at(7));
  assert.notEqual(at(7).freqHz, at(8).freqHz);
  for (let k = 1; k <= 50; k++) { const t = at(k); assert.equal(t.dbm, -75); assert.ok(t.freqHz >= 0.5e9 && t.freqHz <= 2.5e9, `${t.freqHz}`); }
});

test('the detector steps open with 10 or more RBWs per screen point, so the detectors differ', () => {
  for (const id of ['detectors', 'avgtype']) {
    const { s } = LESSONS.find((x) => x.id === id).setup();
    assert.ok(s.spanHz / (POINTS - 1) / s.rbwHz >= 10 && s.rbwAuto === false && s.vbwAuto === undefined, id);
  }
});

test('the markers step opens in Clear/Write with no burst, so Max Hold from the burst step cannot inflate the noise marker', () => {
  const p = LESSONS.find((x) => x.id === 'markers').setup?.();
  assert.ok(p, 'markers step has its own setup');
  const s = { ...DEFAULTS, ...p.s };
  assert.ok(s.traces.filter((t) => t.show).every((t) => t.mode !== 'max'));
  assert.equal(mergeGen(BENCH_DEFAULTS, p.gen).burst.on, false);
});

test('steps 3 and 5 open with the tone centered', () => {
  for (const id of ['zoom', 'atten']) assert.equal(LESSONS.find((x) => x.id === id).setup().s.centerHz, 1.0312e9, id);
});
