import test from 'node:test';
import assert from 'node:assert/strict';
import { beamwidthDeg, gainDbi, offAxisDeg } from '../src/antenna.js';
import { controlTicks, createAutoPeak, createStepTrack, dwellTicks, MAX_CONTROL_TICKS, parabolicOffset, rasterPoints, spiralPoints } from '../src/track.js';
import { guideAfterReset, guideProgress, lobeCheck, trackingAdvice } from '../src/guide.js';
import { describeController } from '../src/explain.js';

const D = 2.4, F = 11.7e9, HP = beamwidthDeg(D, F);
const NOISE = -100;

function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Beacon 35 dB over noise at peak, with exponential noise power added.
function sensor(sat, rng) {
  const peak = gainDbi(0, D, F);
  return (p) => {
    const carrier = 10 ** ((NOISE + 35 + gainDbi(offAxisDeg(p.az, p.el, sat.az, sat.el), D, F) - peak) / 10);
    const noise = 10 ** (NOISE / 10) * -Math.log(1 - rng()) * 0.25 + 10 ** (NOISE / 10) * 0.75;
    return 10 * Math.log10(carrier + noise);
  };
}

function runPeak(start, sat, seed, pattern = 'spiral') {
  const read = sensor(sat, seeded(seed));
  const c = createAutoPeak({ ...start, beamwidthDeg: HP, radiusDeg: 3, noiseDbm: NOISE, pattern });
  for (let i = 0; i < 20000 && !['done', 'notfound'].includes(c.phase); i++) c.update(read(c.target()));
  return { phase: c.phase, error: offAxisDeg(c.target().az, c.target().el, sat.az, sat.el) };
}

test('parabolic fit finds the vertex', () => {
  const f = (x) => -3 * (x - 0.1) ** 2;
  assert.ok(Math.abs(parabolicOffset(f(-0.5), f(0), f(0.5), 0.5) - 0.1) < 1e-9);
});

test('spiral covers its radius without gaps wider than the spacing', () => {
  const pts = spiralPoints(3, 0.4);
  for (let x = -2; x <= 2; x += 0.25) for (let y = -2; y <= 2; y += 0.25) {
    assert.ok(Math.min(...pts.map((p) => Math.hypot(p.x - x, p.y - y))) < 0.4);
  }
});

test('auto-peak reaches the main lobe from far starts', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const r = seeded(seed * 97);
    const sat = { az: 180, el: 35 };
    const a = r() * 2 * Math.PI, d = 0.8 + r() * 1.8;
    const start = { az: sat.az + (d * Math.cos(a)) / Math.cos((35 * Math.PI) / 180), el: sat.el + d * Math.sin(a) };
    const res = runPeak(start, sat, seed);
    assert.equal(res.phase, 'done');
    assert.ok(res.error < 0.1 * HP, `seed ${seed}: error ${res.error}, limit ${0.1 * HP}`);
  }
});

test('auto-peak escapes a first side lobe', () => {
  const sat = { az: 120, el: 40 };
  const start = { az: sat.az, el: sat.el + HP * 1.65 };
  const res = runPeak(start, sat, 5);
  assert.equal(res.phase, 'done');
  assert.ok(res.error < 0.1 * HP, `error ${res.error}`);
});

test('auto-peak reports no signal instead of inventing a peak', () => {
  const c = createAutoPeak({ az: 10, el: 20, beamwidthDeg: HP, radiusDeg: 1, noiseDbm: NOISE });
  const rng = seeded(3);
  for (let i = 0; i < 5000 && c.phase === 'search'; i++) c.update(NOISE + 10 * Math.log10(0.75 + 0.25 * -Math.log(1 - rng())));
  assert.equal(c.phase, 'notfound');
});

test('step-track holds a moving LEO target', () => {
  const rng = seeded(11);
  const sat = { az: 100, el: 30 };
  const read = (p) => sensor(sat, rng)(p);
  const t = createStepTrack({ az: 100.1, el: 30.05, beamwidthDeg: HP, noiseDbm: NOISE });
  const dt = 0.05; // 20 sweeps per second
  let worst = 0;
  for (let i = 0; i < 2400; i++) {
    sat.az += 0.15 * dt / Math.cos((sat.el * Math.PI) / 180);
    sat.el += 0.05 * dt;
    t.update(read(t.target()));
    if (i > 100) worst = Math.max(worst, offAxisDeg(t.target().az, t.target().el, sat.az, sat.el));
  }
  assert.equal(t.phase, 'tracking');
  assert.ok(worst < HP * 0.6, `worst ${worst}, beamwidth ${HP}`);
});

// Learn step 14's Do: at 600× the cycle countdown, set once per sweep, always catches a cycle starting, yet Step-track holds about half the time.
test('at 600× each sweep ends as a Step-track cycle starts, and the hold fills about half of each sweep', () => {
  const rng = seeded(7), sat = { az: 180, el: 45 }, read = sensor(sat, rng), { ticks, tickS } = controlTicks(600, 1 / 30);
  const t = createStepTrack({ az: 180, el: 45, beamwidthDeg: HP, noiseDbm: NOISE, dwell: dwellTicks(1.5, tickS), intervalS: 20 });
  let held = 0, endsWaiting = 0;
  for (let sweep = 0; sweep < 30; sweep++) {
    for (let i = 0; i < ticks; i++) { t.advance(tickS); t.update(read(t.target())); if (t.waiting) held++; }
    if (t.waiting) endsWaiting++;
  }
  assert.equal(endsWaiting, 0, 'the countdown line would show Next az/el cycle in … s');
  const share = held / (30 * ticks);
  assert.ok(share > 0.4 && share < 0.65, `held ${share}`);
});

test('step-track runs one cycle per interval and holds still between cycles', () => {
  const rng = seeded(21);
  const sat = { az: 100, el: 30 };
  const read = sensor(sat, rng);
  const t = createStepTrack({ az: 100.05, el: 30.02, beamwidthDeg: HP, noiseDbm: NOISE, dwell: 6, intervalS: 5 });
  const dt = 1 / 30;
  let moved = 0, previous = null;
  for (let i = 0; i < 30 * 21; i++) {
    t.advance(dt);
    const p = t.target();
    if (t.waiting && previous?.waiting && (p.az !== previous.az || p.el !== previous.el)) moved++;
    previous = { ...p, waiting: t.waiting };
    t.update(read(p));
  }
  assert.ok(t.cycles >= 4 && t.cycles <= 5, `cycles ${t.cycles}`);
  assert.equal(moved, 0);
});

test('explainer follows auto-peak through every phase', () => {
  const sat = { az: 180, el: 40 };
  const read = sensor(sat, seeded(8));
  const c = createAutoPeak({ az: 180.6, el: 40.5, beamwidthDeg: HP, radiusDeg: 3, noiseDbm: NOISE });
  const seen = new Set();
  for (let i = 0; i < 20000 && c.phase !== 'done'; i++) {
    seen.add(describeController(c.explain).steps[describeController(c.explain).active]);
    c.update(read(c.target()));
  }
  seen.add(describeController(c.explain).steps[describeController(c.explain).active]);
  assert.deepEqual([...seen], ['Spiral search', 'Refine', 'Peaked']);
  assert.ok(c.explain.scan.fits.az && c.explain.scan.fits.el);
  assert.ok(Number.isFinite(c.explain.measured[c.explain.bestIndex]));
});

test('explainer names each step-track point in order, then holds', () => {
  const sat = { az: 100, el: 30 };
  const read = sensor(sat, seeded(9));
  const t = createStepTrack({ az: 100, el: 30, beamwidthDeg: HP, noiseDbm: NOISE, dwell: 2, intervalS: 60 });
  const order = [];
  for (let i = 0; i < 20; i++) {
    t.advance(1 / 30);
    const d = describeController(t.explain);
    if (order.at(-1) !== d.steps[d.active]) order.push(d.steps[d.active]);
    t.update(read(t.target()));
  }
  assert.deepEqual(order, ['Az center', 'Az −', 'Az +', 'El center', 'El −', 'El +', 'Hold']);
  assert.match(describeController(t.explain).title, /Holding: next cycle in \d+ s/);
});

test('raster covers its square in connected back-and-forth rows', () => {
  const s = 0.4, pts = rasterPoints(3, s);
  for (let i = 1; i < pts.length; i++) assert.ok(Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) <= s + 1e-9);
  for (let x = -3; x <= 3; x += 0.25) for (let y = -3; y <= 3; y += 0.25) {
    assert.ok(Math.min(...pts.map((p) => Math.hypot(p.x - x, p.y - y))) <= s * Math.SQRT1_2 + 1e-9);
  }
});

test('raster auto-peak reaches the main lobe, including from a side lobe', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const sat = { az: 120, el: 40 };
    const start = { az: sat.az, el: sat.el + HP * (seed === 1 ? 1.65 : 0.5 + seed * 0.4) };
    const res = runPeak(start, sat, seed, 'raster');
    assert.equal(res.phase, 'done');
    assert.ok(res.error < 0.1 * HP, `seed ${seed}: error ${res.error}`);
  }
  const c = createAutoPeak({ az: 10, el: 40, beamwidthDeg: HP, radiusDeg: 1, noiseDbm: NOISE, pattern: 'raster' });
  assert.equal(describeController(c.explain).steps[0], 'Raster scan');
});

test('time per point sets how long a step-track cycle takes', () => {
  const read = sensor({ az: 100, el: 30 }, seeded(5));
  const sweepsPerCycle = (dwell, change) => {
    const t = createStepTrack({ az: 100, el: 30, beamwidthDeg: HP, noiseDbm: NOISE, dwell: 2, intervalS: 1000 });
    if (change) t.setDwell(dwell);
    let n = 0;
    while (t.cycles === 0 && n < 1000) { t.update(read(t.target())); n++; }
    return n;
  };
  assert.equal(sweepsPerCycle(2, false), 12);
  assert.equal(sweepsPerCycle(45, true), 270); // 1.5 s per point at 30 sweeps per second
});

test('explainer has a manual description', () => {
  assert.equal(describeController(null).title, 'Manual pointing');
});

test('step-track reports loss when the target leaves the beam', () => {
  const rng = seeded(4);
  const t = createStepTrack({ az: 100, el: 30, beamwidthDeg: HP, noiseDbm: NOISE });
  for (let i = 0; i < 40; i++) t.update(NOISE + 10 * Math.log10(0.75 + 0.25 * -Math.log(1 - rng())));
  assert.equal(t.phase, 'lost');
});

test('auto-peak rejects noise across many runs', () => {
  let found = 0;
  for (let run = 0; run < 300; run++) {
    const rng = seeded(1000 + run), c = createAutoPeak({ az: 10, el: 40, beamwidthDeg: HP, radiusDeg: HP * 5, noiseDbm: NOISE, dwell: 1 });
    for (let i = 0; i < 4000 && !['notfound', 'done'].includes(c.phase); i++) c.update(NOISE + 10 * Math.log10(-Math.log(1 - rng())));
    if (c.phase === 'done') found++;
  }
  assert.ok(found <= 3, `${found} of 300 noise-only runs reported a peak`);
});

test('step-track holds still on noise and resumes when the signal returns', () => {
  const rng = seeded(21);
  const t = createStepTrack({ az: 100, el: 30, beamwidthDeg: HP, noiseDbm: NOISE, dwell: 2 });
  const noise = () => NOISE + 10 * Math.log10(0.75 + 0.25 * -Math.log(1 - rng()));
  for (let i = 0; i < 40; i++) t.update(noise());
  assert.equal(t.phase, 'lost');
  const held = t.target();
  for (let i = 0; i < 200; i++) t.update(noise());
  assert.deepEqual(t.target(), held);
  for (let i = 0; i < 8; i++) t.update(NOISE + 25);
  assert.equal(t.phase, 'tracking');
});

test('the experiments advance one at a time and never move back', () => {
  const r = { cnDb: -5, levelDbm: -140, expectedDbm: -114, stillS: 0, seen: new Set(), holding: false, program: false, fixedLossDb: 0 };
  // Everything true at once still finishes only the current experiment.
  const all = { ...r, cnDb: 30, levelDbm: -114, stillS: 5, seen: new Set(['jog', 'step', 'peaked', 'low']), holding: true, program: true, fixedLossDb: 2 };
  for (let i = 0; i < 5; i++) assert.equal(guideProgress(i, all), i + 1);
  assert.equal(guideProgress(5, r), 5);
  assert.equal(guideProgress(0, r), 0);
  assert.equal(guideProgress(0, { ...r, cnDb: 7, levelDbm: -125, seen: new Set(['jog']) }), 1);
});

// A random start can already show the beacon, and the experiment asks for a search or Go to predicted.
test('experiment 1 needs a jog or Go to predicted since it began', () => {
  const r = { cnDb: 7, levelDbm: -125, expectedDbm: -114, seen: new Set() };
  assert.equal(guideProgress(0, r), 0);
  assert.equal(guideProgress(0, { ...r, seen: new Set(['goPredicted']) }), 1);
  assert.equal(guideProgress(0, { ...r, seen: new Set(['jog']) }), 1);
  assert.equal(guideProgress(0, { ...r, cnDb: 5, seen: new Set(['jog']) }), 0);
});

test('experiment 2 waits for the dish to stand still 2 s on the main lobe', () => {
  const r = { cnDb: 20, levelDbm: -119, expectedDbm: -114, stillS: 2, seen: new Set() };
  assert.equal(guideProgress(1, r), 2);
  assert.equal(guideProgress(1, { ...r, stillS: 1.9 }), 1);
  assert.equal(guideProgress(1, { ...r, levelDbm: -125 }), 1, 'side lobe or far off');
});

test('experiment 3 needs a Step jog or an Auto-peak since it began, and a still dish on the peak', () => {
  const r = { cnDb: 30, levelDbm: -114.5, expectedDbm: -114, stillS: 0.1, seen: new Set(['step', 'low']) };
  assert.equal(guideProgress(2, r), 3);
  assert.equal(guideProgress(2, { ...r, seen: new Set(['peaked', 'low']) }), 3);
  assert.equal(guideProgress(2, { ...r, seen: new Set(['jog', 'low']) }), 2, 'a held jog is not a Step jog');
  assert.equal(guideProgress(2, { ...r, seen: new Set(['step']) }), 2, 'one Step press on the peak never left the peak');
  assert.equal(guideProgress(2, { ...r, stillS: 0 }), 2);
  assert.equal(guideProgress(2, { ...r, levelDbm: -115.5 }), 2);
});

// New mispoint restarts only the current experiment, so experiment 3's own advice cannot send the learner back to 1.
test('New mispoint keeps the experiment, and other resets go back to 1 except from experiment 5', () => {
  for (let i = 0; i <= 5; i++) assert.equal(guideAfterReset(i, true), i);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((i) => guideAfterReset(i, false)), [0, 0, 0, 0, 4, 0]);
});

test('experiment 4 needs Step-track holding on the peak', () => {
  const r = { cnDb: 30, levelDbm: -114.5, expectedDbm: -114, seen: new Set(), holding: true };
  // A Step-track run started before experiment 4 counts: pressing Step-track again would stop it.
  assert.equal(guideProgress(3, r), 4);
  assert.equal(guideProgress(3, { ...r, holding: false }), 3, 'measuring is not holding');
  assert.equal(guideProgress(3, { ...r, levelDbm: -116 }), 3, 'holding a side lobe');
});

test('experiment 5 needs an Auto-peak with Program track and the fixed dish 1 dB behind', () => {
  const r = { cnDb: 30, levelDbm: -114.5, expectedDbm: -114, seen: new Set(['peaked']), program: true, fixedLossDb: 1.2 };
  assert.equal(guideProgress(4, r), 5);
  assert.equal(guideProgress(4, { ...r, fixedLossDb: 0.2 }), 4);
  assert.equal(guideProgress(4, { ...r, program: false }), 4);
  assert.equal(guideProgress(4, { ...r, seen: new Set() }), 4);
  assert.equal(guideProgress(4, { ...r, levelDbm: -115.5 }), 4);
});

test('step-track holds a drifting inclined satellite at every simulation speed', () => {
  for (const rate of [1, 60, 600]) {
    const rng = seeded(40 + rate), sat = { az: 180, el: 45 }, { tickS } = controlTicks(rate, 1 / 30);
    const t = createStepTrack({ az: 180, el: 45, beamwidthDeg: HP, noiseDbm: NOISE, dwell: dwellTicks(1.5, tickS), intervalS: 20 });
    const steps = Math.ceil((rate === 1 ? 300 : 3 * 3600) / tickS);
    let worst = 0;
    for (let i = 0; i < steps; i++) {
      sat.el += (0.0164 / 60) * tickS;
      sat.az += (0.008 / 60) * tickS;
      t.advance(tickS);
      const at = t.target();
      t.update(sensor(sat, rng)(at));
      if (i > steps / 10) worst = Math.max(worst, Math.hypot((at.az - sat.az) * Math.cos((sat.el * Math.PI) / 180), at.el - sat.el));
    }
    assert.notEqual(t.phase, 'lost', `${rate}x`);
    assert.ok(worst < HP * 0.45, `${rate}x worst error ${worst}`);
  }
});

test('control ticks keep simulated time and stay bounded', () => {
  assert.deepEqual(controlTicks(1, 1 / 30), { ticks: 1, tickS: 1 / 30 });
  const fast = controlTicks(600, 1 / 30);
  assert.equal(fast.ticks, MAX_CONTROL_TICKS);
  assert.ok(Math.abs(fast.ticks * fast.tickS - 20) < 1e-9);
  assert.equal(dwellTicks(1.5, fast.tickS), 3);
  assert.equal(dwellTicks(0.1, fast.tickS), 1);
});

test('the lobe check and tracking advice follow the readings', () => {
  assert.equal(lobeCheck(-115, -114, 25), 'main lobe');
  assert.equal(lobeCheck(-120, -114, 20), 'main lobe, off peak');
  assert.equal(lobeCheck(-135, -114, 8), 'side lobe or far off');
  assert.equal(lobeCheck(-140, -114, 1), 'no signal');
  assert.match(trackingAdvice(0.01, 0.7), /needs no tracking/);
  assert.match(trackingAdvice(3.3, 0.7), /needs program track or step-track/);
  assert.match(trackingAdvice(0.1, 0.69), /up to 1\.0 dB/, 'uses the peak-to-peak swing');
});

// The note follows the Orbit row: only an inclined satellite gets the figure-8 text.
test('the tracking advice calls a satellite inclined only when Orbit does', () => {
  const kept = trackingAdvice(0.02, 0.69, false);
  assert.equal(kept, "This satellite's operator still corrects the orbit, and the satellite moves up to 0.02° from its average position, against a 0.69° beam. Even peaked at one end of that swing, a fixed dish loses under 0.5 dB, so this satellite needs no tracking.");
  assert.match(trackingAdvice(0.02, 0.69, true), /inclined satellite[^]*figure-8[^]*needs no tracking/);
  assert.match(trackingAdvice(1.95, 0.69, true), /figure-8[^]*needs program track or step-track/);
  // One loss ladder for both: the middle and top tiers apply to a station-kept satellite on a narrow beam too.
  const mid = trackingAdvice(0.02, 0.1, false);
  assert.match(mid, /^This satellite's operator still corrects the orbit[^]*would lose up to 1\.9 dB at the other\. Step-track or periodic repeaking is worthwhile/);
  assert.match(trackingAdvice(0.05, 0.05, false), /^This satellite's operator still corrects the orbit[^]*needs program track or step-track/);
  for (const t of [kept, mid]) assert.doesNotMatch(t, /moves only/, 'a swing that needs tracking is not "only"');
});
