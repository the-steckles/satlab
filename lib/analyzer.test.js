import test from 'node:test';
import assert from 'node:assert/strict';
import { attachPlotPointer, autoRbwHz, boxView, freqAt, nearestStep } from './analyzer.js';

// A stand-in canvas: 500 px wide, with a 50 px plot margin on each side.
function fakePlot() {
  const canvas = new EventTarget(), calls = [];
  Object.assign(canvas, { style: {}, getBoundingClientRect: () => ({ left: 0, width: 500 }), setPointerCapture() {} });
  attachPlotPointer(canvas, { left: 50, right: 50 }, {
    click: (f) => calls.push(['click', f]), box: (a, b) => calls.push(['box', a, b]), drag: (a, b) => calls.push(['drag', a, b]),
  });
  const fire = (type, clientX, extra = {}) => canvas.dispatchEvent(Object.assign(new Event(type), { clientX, button: 0, isPrimary: true, pointerId: 1, ...extra }));
  return { calls, fire };
}

test('a press on the axis labels outside the plot does nothing', () => {
  const { calls, fire } = fakePlot();
  fire('pointerdown', 20); fire('pointerup', 20);
  assert.deepEqual(calls, []);
});

test('a second finger does not restart the gesture', () => {
  const { calls, fire } = fakePlot();
  fire('pointerdown', 100); fire('pointerdown', 400, { isPrimary: false, pointerId: 2 }); fire('pointerup', 100);
  assert.deepEqual(calls.at(-1), ['click', 0.125]);
});

test('losing pointer capture ends the drag, so later hovering draws no box', () => {
  const { calls, fire } = fakePlot();
  fire('pointerdown', 100); fire('pointermove', 300); fire('lostpointercapture', 300);
  const n = calls.length;
  fire('pointermove', 350);
  assert.equal(calls.length, n);
  assert.deepEqual(calls.at(-1), ['drag', 0.125, null]);
});

const RBWS = [10, 30, 100, 300, 1e3, 3e3, 10e3, 30e3, 100e3, 300e3, 1e6, 3e6];

test('auto RBW is span / 100 rounded on a log scale', () => {
  assert.equal(autoRbwHz(1e6, RBWS), 10e3);
  assert.equal(autoRbwHz(5e6, RBWS), 30e3); // 50 kHz is log-nearer 30 kHz than 100 kHz
  assert.equal(autoRbwHz(1000e6, RBWS), 3e6); // clamps to the largest step
  assert.equal(nearestStep(2e3, RBWS), 3e3);
});

test('a fraction maps to a frequency across the span', () => {
  assert.equal(freqAt(0, 11.7e9, 1e6), 11.7e9 - 0.5e6);
  assert.equal(freqAt(0.75, 11.7e9, 1e6), 11.7e9 + 0.25e6);
});

test('a box zooms to its edges in either direction, clamped to the span limits', () => {
  assert.deepEqual(boxView(0.25, 0.75, 100e6, 10e6, 10e3, 1000e6), { centerHz: 100e6, spanHz: 5e6 });
  assert.deepEqual(boxView(0.75, 0.25, 100e6, 10e6, 10e3, 1000e6), { centerHz: 100e6, spanHz: 5e6 });
  assert.equal(boxView(0.5, 0.5001, 100e6, 10e6, 10e3, 1000e6).spanHz, 10e3);
});
