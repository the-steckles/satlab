import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS, mergeGen, lastReadings } from '../src/lessons.js';
import { MENUS } from '../src/panel.js';
import { DEFAULTS, couple, POINTS } from '../src/settings.js';
import { BENCH_DEFAULTS } from '../src/bench.js';
import { noiseDbm, mulberry32, signalDbmAt } from '../src/engine.js';
import { floorCheck } from '../src/learn.js';
import { SPOT_IDS } from '../src/screen.js';
import { CASES as STATION_CASES } from '../src/station.js';
import { readFileSync } from 'node:fs';
import { learnerTextFaults } from '../../lib/learner-text.js';

const F = 1.0312e9;
const idx = (f, s) => Math.round(((f - (s.centerHz - s.spanHz / 2)) / s.spanHz) * (POINTS - 1));
const flat = (db = -80) => new Float32Array(POINTS).fill(db);
const tone = (freqHz, dbm) => ({ tone1: { on: true, freqHz, dbm } });

// The lesson view main.js builds each frame, with neutral defaults.
function make({ s: so = {}, gen = {}, ...rest } = {}) {
  const s = { ...DEFAULTS, ...so };
  return { s, c: couple(s), traces: [flat(), flat(), flat()], gen: mergeGen(BENCH_DEFAULTS, gen), overload: false, readings: [], start: couple(DEFAULTS), sweptS: 0, frozenAvgSweeps: [0, 0, 0], ...rest };
}
const put = (st, f, db, k = 0) => { st.traces[k][idx(f, st.s)] = db; return st; };
const mk = (st, f, mode = 'normal') => ({ mode, idx: idx(f, st.s), trace: 0 });
const withMarkers = (st, fs) => { st.s = { ...st.s, markers: fs.map((f) => mk(st, f)) }; return st; };
const set = (...xs) => new Set(xs);

// The bw3db carrier as the analyzer draws it: raised-cosine top 10 dB above the noise floor, with a Delta pair at ±halfHz.
const FC = 1.01e9, RS = 1e6;
const rc = (df) => { const f = Math.abs(df), lo = 0.4 * RS, hi = 0.6 * RS; return f <= lo ? 1 : f > hi ? 0 : 0.5 * (1 + Math.cos(Math.PI / (0.2 * RS) * (f - lo))); };
function bwView(halfHz) {
  const st = make({ gen: { tone1: { on: false }, carrier: { on: true, dbm: -70 } }, s: { centerHz: FC, spanHz: 5e6 } });
  st.traces[0] = Float32Array.from({ length: POINTS }, (_, i) => 10 * Math.log10(10 ** -8.5 * rc(FC - st.s.spanHz / 2 + i * st.s.spanHz / (POINTS - 1) - FC) + 10 ** -9.5));
  st.s = { ...st.s, markers: [{ mode: 'delta', trace: 0, refIdx: idx(FC - halfHz, st.s), idx: idx(FC + halfHz, st.s) }] };
  return st;
}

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
  overload: () => {
    const v = (attenDb) => make({ gen: { ...tone(F, -5), tone2: { on: true, offsetHz: 1e6, dbm: -5 } }, s: { centerHz: F + 0.5e6, spanHz: 5e6, attenAuto: false, attenDb } });
    // 12 dB clears the warning but leaves the false tones well above the floor
    return [[v(30), set('overload')], [v(12), set('overload')]];
  },
  preamp: () => {
    const v = (preamp) => { const st = withMarkers(make({ gen: tone(F, -112), s: { centerHz: F, spanHz: 100e3, preamp } }), [F]); st.traces[0] = flat(-125); return [put(st, F, -112), set('peak')]; };
    return [v(true), v(false)];
  },
  rbw: () => [[make({ s: { rbwAuto: false, rbwHz: 100 }, start: { rbwHz: 1e3 } }), set()], [make({ s: { rbwAuto: false, rbwHz: 300 }, start: { rbwHz: 1e3 } }), set()]],
  resolve: () => {
    const v = (mid) => {
      const st = make({ gen: { ...tone(F, -30), tone2: { on: true, offsetHz: 20e3, dbm: -30 } }, s: { centerHz: F + 10e3, spanHz: 200e3 } });
      const a = idx(F, st.s), b = idx(F + 20e3, st.s);
      st.traces[0].fill(mid, a + 1, b); st.traces[0][a] = st.traces[0][b] = -30;
      return withMarkers(st, [F + 20e3]);
    };
    // a 6 dB dip shows (deep enough for Next Pk Left/Right), and a peak key took the marker to a tone
    return [[v(-37), set('nextPeak')], [v(-34), set('nextPeak')]];
  },
  sweep: () => {
    const v = (sweepS) => withMarkers(make({ gen: tone(F, -30), s: { centerHz: F, spanHz: 1e6, sweepAuto: false, sweepS } }), [F]);
    // 'uncal:peak' is the PEAK pressed after MEAS UNCAL lit (see the sweep step's done)
    return [[v(1e-3), set('uncal', 'uncal:seen', 'peak')], [v(25e-3), set('uncal', 'uncal:seen', 'peak')]];
  },
  vbw: () => {
    const v = (vbwHz) => make({ s: { rbwAuto: false, rbwHz: 10e3, vbwAuto: false, vbwHz } });
    return [[v(300), set()], [v(1e3), set()]];
  },
  detectors: () => [[make(), set('sweep:det:sample', 'sweep:det:average')], [make(), set('sweep:det:sample', 'det:average')]],
  avgtype: () => [[make({ s: { dbPerDiv: 2 } }), set('sweep:avg:log:2dB', 'sweep:avg:power:2dB')], [make({ s: { dbPerDiv: 2 } }), set('sweep:avg:log:2dB', 'avg:power')]],
  burst: () => {
    const v = (mode) => put(make({ gen: { burst: { on: true } }, s: { traces: [{ ...DEFAULTS.traces[0], mode }, ...DEFAULTS.traces.slice(1)] } }), BENCH_DEFAULTS.burst.freqHz, -40);
    return [[v('max'), set()], [v('write'), set()]];
  },
  markers: () => {
    const v = (noiseHz) => {
      const st = make({ gen: tone(F, -30), s: { centerHz: F, spanHz: 1e6 } });
      st.s = { ...st.s, markers: [{ ...mk(st, F + 100e3, 'delta'), refIdx: idx(F, st.s) }, mk(st, noiseHz, 'noise')] };
      return st;
    };
    return [[v(F + 200e3), set()], [v(F + 20e3), set()]];
  },
  chpower: () => {
    // A finished 1.2 MHz Channel Power sweep, then PEAK with Marker 1 on the carrier's top.
    const v = (mkHz) => {
      const st = make({ gen: { tone1: { on: false }, carrier: { on: true } }, s: { centerHz: 1.01e9, spanHz: 5e6, meas: { bwHz: 1.2e6 } } });
      st.traces[0] = flat(-95); st.traces[0].fill(-60, idx(1.0095e9, st.s), idx(1.0105e9, st.s));
      return withMarkers(st, [mkHz]);
    };
    return [[v(1.01e9), set('peak', 'sweep:chbw:1200000')], [v(1.0085e9), set('peak', 'sweep:chbw:1200000')]];
  },
  // Delta reference on the left −3 dB point and Δ1 on the right one, and Channel Power swept at both widths.
  bw3db: () => [[bwView(0.5e6), set('sweep:chbw:1200000', 'sweep:chbw:1000000')], [bwView(0.5e6), set('sweep:chbw:1200000')]],
  fftspeed: () => {
    const v = (sweptS) => make({ s: { centerHz: F, spanHz: 100e3, rbwAuto: false, rbwHz: 100, sweepType: 'fft' }, sweptS });
    return [[v(3.5), set('sweep:type:fft')], [v(1), set('sweep:type:fft', 'type:swept')]];
  },
  fftweak: () => {
    const v = (sweepType) => {
      const st = make({ gen: { ...tone(1.003e9, -94), carrier: { on: true, freqHz: 1e9, dbm: -30 } }, s: { centerHz: 1e9, spanHz: 10e6, rbwAuto: false, rbwHz: 1e3, vbwAuto: false, vbwHz: 1e3, sweepType }, start: { type: 'fft' } });
      st.c = couple(st.s);
      st.traces[0] = flat(-107); put(st, 1.003e9, -94); // the swept trace has reached the weak tone
      return withMarkers(st, [1.003e9]);
    };
    return [[v('swept'), set('type:swept')], [v('fft'), set('type:swept', 'type:fft')]];
  },
  search: () => {
    const v = (off) => withMarkers(make({ gen: tone(1.5e9, -90), s: { centerHz: 1.5e9, spanHz: 1e6 } }), [1.5e9 + off]);
    return [[v(50e3), set()], [v(200e3), set()]];
  },
  cw: () => {
    const R = (dbm, sweepNo, hz = 1.2345e9) => ({ dbm, hz, binHz: 1e3, sweepNo, aboveFloor: 32 });
    const v = (readings) => { const st = make({ gen: tone(1.2345e9, -67.5), s: { centerHz: 1.2345e9, spanHz: 1e6 }, readings }); st.traces[0] = flat(-100); return put(st, 1.2345e9, -67.5); };
    return [[v([R(-64, 1), R(-67.5, 2), R(-67.3, 3), R(-67.6, 4)]), set('peak')], [v([R(-67.5, 2), R(-67.3, 3), R(-80, 4, 1.2345e9 + 300e3)]), set('peak')]];
  },
  watch: () => {
    const T = DEFAULTS.traces, v = (n) => make({ s: { traces: [T[0], { ...T[1], mode: 'view', show: true }, { ...T[2], mode: 'max', show: true }] }, frozenAvgSweeps: [0, n, 0] });
    return [[v(20), set()], [v(12), set()]]; // the text says to wait for Avg 20/20
  },
  // the learner sets the 40 dB Ref Lvl Offset the coupler sample port needs
  flow: () => [[make({ s: { refOffsetDb: 40 } }), set()], [make(), set()]],
};

test('bw3db needs the Delta pair about one symbol rate apart, on matching −3 dB points', () => {
  const l = LESSONS.find((x) => x.id === 'bw3db'), seen = set('sweep:chbw:1200000', 'sweep:chbw:1000000');
  assert.equal(l.done(bwView(0.3e6), seen), false, 'markers on the flat top, 0.6 MHz apart');
  assert.equal(l.done(bwView(0.6e6), seen), false, 'markers at the occupied edges, 1.2 MHz apart');
  assert.equal(l.done(bwView(0.52e6), set('sweep:chbw:1150000', 'sweep:chbw:1050000')), true, 'widths within 5% count');
});

test('bw3db accepts a Delta pair read −2.5 dB from the PEAK spike, about 1.6 dB under the flat top', () => {
  const l = LESSONS.find((x) => x.id === 'bw3db'), seen = set('sweep:chbw:1200000', 'sweep:chbw:1000000');
  assert.equal(l.done(bwView(0.479e6), seen), true);
});

test('fftspeed hints how to recover when FFT comes before 3 s of Swept', () => {
  const l = LESSONS.find((x) => x.id === 'fftspeed');
  const v = (type, sweptS) => make({ s: { centerHz: F, spanHz: 100e3, rbwAuto: false, rbwHz: 100, sweepType: type }, sweptS });
  assert.match(l.progress(v('fft', 1)), /Sweep Type until it shows Swept/);
  assert.equal(l.progress(v('swept', 1)), '');
  assert.equal(l.progress(v('fft', 4)), '');
});

test('search refuses a lucky PEAK before the Res BW is lowered', () => {
  const l = LESSONS.find((x) => x.id === 'search'), [[st, seen]] = CASES.search();
  const wide = { ...st, c: { ...st.c, rbwHz: 300e3 } };
  assert.equal(l.done(wide, seen), false, 'Res BW 300 kHz');
  assert.equal(l.done(st, seen), true);
});

test('preamp passes a PEAK that noise put a few points off the tone tip', () => {
  const l = LESSONS.find((x) => x.id === 'preamp'), [[st, seen]] = CASES.preamp();
  const off = { ...st, s: { ...st.s, markers: [{ mode: 'normal', idx: st.s.markers[0].idx + 4, trace: 0 }] } };
  assert.equal(l.done(off, seen), true, 'within half the Res BW of the tone');
});

test('sweep needs a PEAK pressed after MEAS UNCAL lit, not only the first one', () => {
  const l = LESSONS.find((x) => x.id === 'sweep'), [[st]] = CASES.sweep(), seen = set('peak', 'uncal');
  assert.equal(l.done(st, seen), false, 'the first PEAK came before UNCAL');
  seen.add('peak');
  assert.equal(l.done(st, seen), true, 'PEAK again with UNCAL on');
});

test('chpower and fftweak pass only once the screen shows what the text says', () => {
  const ch = LESSONS.find((x) => x.id === 'chpower'), [[onTop]] = CASES.chpower();
  assert.equal(ch.done(onTop, set('peak')), false, 'PEAK before the Channel Power sweep finished');
  const fw = LESSONS.find((x) => x.id === 'fftweak'), [[st, seen]] = CASES.fftweak();
  const early = { ...st, traces: [flat(NaN), flat(), flat()] };
  assert.equal(fw.done(early, seen), false, 'the swept trace has not reached 1.003 GHz yet');
});

test('bw3db remembers a good Delta measurement after the marker goes back to Normal', () => {
  const l = LESSONS.find((x) => x.id === 'bw3db'), seen = set('sweep:chbw:1200000');
  const normal = (st) => ({ ...st, s: { ...st.s, markers: st.s.markers.map((m) => ({ ...m, mode: 'normal' })) } });
  assert.equal(l.done(normal(bwView(0.5e6)), set('sweep:chbw:1200000', 'sweep:chbw:1000000')), false, 'never measured with Delta');
  assert.equal(l.done(bwView(0.5e6), seen), false, 'Delta measured, Channel Power at 1 MHz still to do');
  seen.add('sweep:chbw:1000000');
  assert.equal(l.done(normal(bwView(0.5e6)), seen), true, 'then the learner sets Marker 1 back to Normal to compare with Ch Pwr');
});

test('the bw3db carrier top sits 10 dB above the noise floor, as on a satellite downlink', () => {
  const p = LESSONS.find((x) => x.id === 'bw3db').setup(), s = { ...DEFAULTS, ...p.s }, c = couple(s), car = mergeGen(BENCH_DEFAULTS, p.gen).carrier;
  const top = signalDbmAt(car.freqHz, [{ kind: 'carrier', ...car }], c.rbwHz) - noiseDbm(s, c, -Infinity, car.freqHz);
  assert.ok(Math.abs(top - 10) <= 0.5, `${top}`);
});

test('there are 23 lessons with what, do and after text', () => {
  assert.equal(LESSONS.length, 23);
  for (const l of LESSONS) for (const k of ['what', 'do', 'after']) assert.ok(typeof l[k] === 'string' && l[k].length > 0, `${l.id} ${k}`);
  assert.deepEqual(LESSONS.map((l) => l.id), Object.keys(CASES));
});

for (const l of LESSONS) {
  test(`lesson ${l.id}: done only when the learner has done it`, () => {
    const [yes, no] = CASES[l.id]();
    assert.equal(l.done(...yes), true, 'satisfying state');
    if (no) assert.equal(l.done(...no), false, 'non-satisfying state');
  });
}

test('every lesson key is a hard key, and each do text names its keys', () => {
  for (const l of LESSONS) for (const k of l.keys) { assert.ok(k in MENUS, `${l.id}: ${k}`); assert.ok(l.do.includes(k), `${l.id} do names ${k}`); }
});

const cwStep = LESSONS.find((x) => x.id === 'cw');
test('the cw job needs three readings within 0.5 dB', () => {
  const [[st, seen]] = CASES.cw();
  const R = (dbm, sweepNo) => ({ dbm, hz: 1.2345e9, binHz: 1e3, sweepNo, aboveFloor: 32 });
  assert.equal(cwStep.done({ ...st, readings: [R(-67, 1), R(-67.6, 2), R(-67.2, 3)] }, seen), false);
  assert.ok(cwStep.hint, 'cw has the readings-restart hint');
});

test('cw needs readings from three sweeps', () => {
  const [[st, seen]] = CASES.cw();
  const R = (sweepNo, aboveFloor = 32) => ({ dbm: -67.5, hz: 1.2345e9, binHz: 1e3, sweepNo, aboveFloor });
  assert.equal(cwStep.done({ ...st, readings: [R(5), R(5), R(5)] }, seen), false);
  assert.equal(cwStep.done({ ...st, readings: [R(4), R(5), R(5), R(5)] }, seen), false);
  assert.equal(cwStep.done({ ...st, readings: [R(3), R(4), R(5)] }, seen), true);
  assert.equal(cwStep.done({ ...st, readings: [R(3), R(4), R(5)], overload: true }, seen), false);
  assert.deepEqual(lastReadings([R(1), R(2), R(2), R(3), R(4)]).map((r) => r.sweepNo), [2, 3, 4]);
});

test('the cw reading counter shows count and spread, and says when the tone is too close to the floor', () => {
  const [[st]] = CASES.cw();
  assert.equal(cwStep.progress(st), 'Readings: 3 of 3, spread 0.3 dB');
  const low = { ...st, traces: [flat(-80), flat(), flat()] };
  put(low, 1.2345e9, -67.5);
  assert.match(cwStep.progress(low), /only 13 dB above the noise floor. The tone needs 20 dB/);
  assert.equal(cwStep.progress({ ...st, readings: [] }), 'Readings: 0 of 3');
});

test('cw readings taken with the tone under 20 dB above the floor do not count', () => {
  const [[st, seen]] = CASES.cw();
  const R = (sweepNo, aboveFloor) => ({ dbm: -67.5, hz: 1.2345e9, binHz: 1e3, sweepNo, aboveFloor });
  // two readings at the noisy 100 MHz span, then one clean one: not three clean readings
  assert.equal(cwStep.done({ ...st, readings: [R(1, 14), R(2, 14), R(3, 32)] }, seen), false);
  assert.equal(lastReadings([R(1, 14), R(2, 14), R(3, 32)]).length, 1);
  assert.equal(cwStep.done({ ...st, readings: [R(1, 14), R(2, 32), R(3, 32), R(4, 32)] }, seen), true);
});

test('avgtype counts only Log and Power sweeps the learner chose, at 2 dB/div or finer', () => {
  const l = LESSONS.find((x) => x.id === 'avgtype'), st = make({ s: { dbPerDiv: 2 } });
  assert.equal(l.done(st, set('sweep:avg:auto:10dB', 'sweep:avg:log:10dB', 'sweep:avg:power:2dB')), false);
  assert.equal(l.done(st, set('sweep:avg:auto:2dB', 'sweep:avg:power:2dB')), false);
  assert.equal(l.done(st, set('sweep:avg:log:1dB', 'sweep:avg:power:2dB')), true);
});

test('resolve needs Next Peak, and markers needs Delta moved off its reference', () => {
  const [[ok]] = CASES.resolve();
  assert.equal(LESSONS.find((x) => x.id === 'resolve').done(ok, set()), false);
  const [[st]] = CASES.markers(), m = st.s.markers;
  const still = { ...st, s: { ...st.s, markers: [{ ...m[0], idx: m[0].refIdx }, m[1]] } };
  assert.equal(LESSONS.find((x) => x.id === 'markers').done(still, set()), false);
});

test('the cw tone starts 5-10 dB above the auto-RBW floor at full span', () => {
  const p = cwStep.setup(), s = { ...DEFAULTS, ...p.s }, c = couple(s), t = mergeGen(BENCH_DEFAULTS, p.gen).tone1;
  assert.ok(s.spanHz >= 26e9, 'full span');
  assert.equal(c.rbwHz, 3e6);
  const snr = t.dbm - noiseDbm(s, c, -Infinity, t.freqHz);
  assert.ok(snr >= 5 && snr <= 10, `${snr}`);
});

test('markers rejects a noise marker on the tone', () => {
  const [, [onTone, seen]] = CASES.markers();
  assert.equal(LESSONS.find((x) => x.id === 'markers').done(onTone, seen), false);
});

test('detectors needs a completed sweep in each detector', () => {
  const l = LESSONS.find((x) => x.id === 'detectors');
  assert.equal(l.done(make(), set('det:sample', 'det:average')), false);
  assert.equal(l.done(make(), set('sweep:det:sample', 'sweep:det:average')), true);
});

test('the detectors tone sits off a screen point', () => {
  const p = LESSONS.find((x) => x.id === 'detectors').setup(), s = { ...DEFAULTS, ...p.s };
  const f = mergeGen(BENCH_DEFAULTS, p.gen).tone1.freqHz, x = (f - (s.centerHz - s.spanHz / 2)) / (s.spanHz / (POINTS - 1));
  assert.ok(Math.abs(x - Math.round(x)) >= 0.1, `${x}`);
});

// A step without its own setup opens with the nearest earlier one.
const setupOf = (i) => LESSONS.slice(0, i + 1).findLast((x) => x.setup).setup;

test('every step\'s setup and target keep the floor and the signals on screen', () => {
  LESSONS.forEach((l, i) => {
    const p = setupOf(i)(null, 1);
    const types = ['fftspeed', 'fftweak'].includes(l.id) ? ['swept', 'fft'] : [undefined];
    for (const sweepType of types) {
      const sw = sweepType ? { sweepType } : {};
      for (const [name, s] of [['setup', { ...p.s, ...sw }], ['target', { ...p.s, ...l.target, ...sw }]]) {
        const { floorDiv, topOk } = floorCheck(s, p.gen, mulberry32(7));
        assert.ok(floorDiv >= 1, `${l.id} ${name} ${sweepType ?? ''}: floor ${floorDiv.toFixed(2)} div`);
        // ref opens with the tone above the top line on purpose: bringing it back is the step
        if (!(l.id === 'ref' && name === 'setup')) assert.ok(topOk, `${l.id} ${name} ${sweepType ?? ''}: a signal is above the top line`);
      }
    }
  });
});

test('steps before fftspeed run Swept, so FFT stays off screen until it is taught', () => {
  const k = LESSONS.findIndex((x) => x.id === 'fftspeed');
  LESSONS.slice(0, k).forEach((l, i) => assert.equal(couple({ ...DEFAULTS, ...setupOf(i)().s, ...l.target }).type, 'swept', l.id));
});

// Measured at 1536x740: the Learn text column is 951 px wide (about 145 characters a line) and holds the title,
// the text lines and the foot. 600 characters stay within about four lines with the label, and the browser walk checks that every step fits.
test('each step text fits the lesson row', () => {
  for (const l of LESSONS) for (const k of ['what', 'do', 'after']) assert.ok(l[k].length <= 600, `${l.id} ${k}: ${l[k].length} chars`);
});

const texts = (l) => ['what', 'do', 'after'].map((k) => [k, l[k]]);

// Station case texts and the How-to and Watch paragraphs in index.html follow the same writing rules.
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const htmlText = (re) => html.match(re)[1].replace(/<[^>]+>/g, '').replace(/&rsquo;/g, '’');
const learnerTexts = () => [
  ...LESSONS.flatMap((l) => texts(l).map(([k, t]) => [`${l.id} ${k}`, t])),
  ...STATION_CASES.map((c) => [`station case ${c.id}`, c.text]),
  ['station how-to', htmlText(/<summary>How to work a case<\/summary><p>([\s\S]*?)<\/p>/)],
  ['watch instructions', htmlText(/<div id="wCaseCol">[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/)],
];

test('learner text has no semicolons, no grid or middle line, and never says just "the floor" or "the noise"', () => {
  for (const [name, t] of learnerTexts()) {
    assert.deepEqual(learnerTextFaults(t), [], name);
    assert.doesNotMatch(t, /\bgrid\b|middle line/i, name);
  }
});

test('every step points at screen elements that exist', () => {
  const view = make();
  for (const l of LESSONS) {
    const spots = typeof l.spots === 'function' ? l.spots(view) : l.spots;
    assert.ok(Array.isArray(spots), `${l.id} has spots`);
    for (const id of spots) assert.ok(SPOT_IDS.includes(id), `${l.id}: ${id}`);
  }
});

test('overload links to the Mixer Lab', () => {
  assert.equal(LESSONS.find((x) => x.id === 'overload').see?.href, '/mixers/');
});

test('the wide search tone is seeded per visit: -75 dBm in 0.5-2.5 GHz', () => {
  const l = LESSONS.find((x) => x.id === 'search');
  const at = (seed) => mergeGen(BENCH_DEFAULTS, l.setup(null, seed).gen).tone1;
  assert.deepEqual(at(7), at(7));
  assert.notEqual(at(7).freqHz, at(8).freqHz);
  for (let k = 1; k <= 50; k++) { const t = at(k); assert.equal(t.dbm, -75); assert.ok(t.freqHz >= 0.5e9 && t.freqHz <= 2.5e9, `${t.freqHz}`); }
});

test('search opens at a tidy full span', () => {
  const { s } = LESSONS.find((x) => x.id === 'search').setup(null, 1);
  for (const v of [s.centerHz, s.spanHz]) assert.equal(v % 1e7, 0, `${v}`);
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

test('zoom and atten open with the tone centered', () => {
  for (const id of ['zoom', 'atten']) assert.equal(LESSONS.find((x) => x.id === id).setup().s.centerHz, 1.0312e9, id);
});

test('watch: Max Hold sits about 10 dB up, and freezing Trace 2 restarts the others', () => {
  const w = LESSONS.find((x) => x.id === 'watch');
  // right after the freeze Max Hold is a few dB up, and it creeps up to about 10 dB (clarity review, live)
  assert.match(w.after, /starts a few dB above the frozen average and creeps up to about 10 dB/);
  assert.match(`${w.do} ${w.after}`, /restarts the other traces/);
});
