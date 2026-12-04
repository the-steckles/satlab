import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawSpectrum } from '../src/plots.js';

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
