import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawPlan, drawSpectrum } from '../src/plots.js';

// A canvas whose 2D context accepts every call and draws nothing.
const fakeCanvas = (w, h) => {
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ width: 0 })), set: (t, k, v) => ((t[k] = v), true) });
  return { clientWidth: w, clientHeight: h, width: 0, height: 0, getContext: () => ctx };
};

test('drawSpectrum returns on a hidden canvas instead of looping forever', () => {
  globalThis.window ??= { devicePixelRatio: 1 };
  // Learn draws before a step shows the Spectrum box, so the canvas can be 0 px wide.
  drawSpectrum(fakeCanvas(0, 0), { list: [], loHz: 2900e6, hiHz: 3100e6, topDbm: 0, bottomDbm: -100, floorDbm: -100 });
  assert.ok(true);
});

test('drawPlan never prints two labels on top of each other', () => {
  globalThis.window ??= { devicePixelRatio: 1 };
  // The Ground uplink plan at a narrow width: Other product, LO and Output sit close together on the right.
  for (const w of [300, 400, 560]) {
    const texts = [];
    const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'fillText' ? (s, x, y) => texts.push({ s, x, y }) : k === 'measureText' ? (s) => ({ width: 6.5 * s.length }) : () => {}), set: (t, k, v) => ((t[k] = v), true) });
    const canvas = { clientWidth: w, clientHeight: 144, width: 0, height: 0, getContext: () => ctx };
    drawPlan(canvas, { rf: 1200, lo: 13050, out: 14250, image: 11850, product: 'sum', mode: 'upconvert' });
    const labels = texts.filter((x) => /^(Output|F1|LO|Other product) /.test(x.s)).map((x) => ({ ...x, width: 6.5 * x.s.length + 8 }));
    assert.equal(labels.length, 4);
    for (const a of labels) {
      assert.ok(a.y <= 144, `${a.s} below the canvas`);
      for (const b of labels) if (a !== b && a.y === b.y) assert.ok(Math.abs(a.x - b.x) >= (a.width + b.width) / 2, `${w}: ${a.s} overlaps ${b.s}`);
    }
  }
});
