# Peaker Analyzer Controls Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Peaker gets:
- Az −/Az + labels on its daily motion plot;
- a click on the spectrum or waterfall that sets the center frequency;
- a drag box that zooms to the boxed range;
- a realistic Auto RBW (Span ÷ 100).

**Architecture:** The frequency math and the click-versus-drag gesture go in a new shared module, `lib/analyzer.js`, because the Spectrum Analyzer Lab (the next plan) reuses them. Peaker wires that module to its existing canvases in `peaker/src/main.js`. `peaker/src/display.js` draws the drag box and the Az labels.

**Tech Stack:** vanilla JS (ES modules), Canvas 2D, Vite, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-30-peaker-analyzer-controls-design.md`

## Global Constraints

- Auto RBW = Span ÷ 100, rounded on a log scale to the nearest entry of Peaker's `RBWS` list (`peaker/src/main.js:22`, 10 Hz … 3 MHz in 1–3–10 steps).
- The display stays fast. Realistic sweep time is out of scope. The existing slow-sweep warning (`resetTraces`, `peaker/src/main.js:170`) stays.
- The drag gesture only counts horizontal drags, so vertical swipes still scroll the page on phones.
- The span can be any value. Clamp a boxed span to `[SPANS[0], SPANS[SPANS.length-1]]` = 10 kHz … 1000 MHz.
- No new dependencies. Comment only the why. Known limits get a `shortcut:` comment.
- **Commits:** local commits on branch `overnight/simulators` only. Push, merge to `main` and deploy wait for the user's go-ahead for this batch.
- Every commit message ends with:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01WSfxwHokgJsYvHMGSZ6C6M
  ```

## Review Focus

1. **A drag that ends outside the canvas,** for example released over the controls. It should still zoom to the box up to the canvas edge, using pointer capture. It must not leave a stuck box.
2. **A box dragged right to left.** It should zoom exactly as a left-to-right box does.
3. **A tiny box, a few pixels wide** but beyond the click threshold. The span should clamp to 10 kHz, not to 0 or NaN.
4. **Switching RBW from manual back to Auto after a boxed custom span.** Auto should recompute from the current custom span, and the label should show the new value.
5. **A click while auto-peak or step-track is running.** The behavior should be the same as pressing Recenter today: traces reset, and the controller keeps running.

Tests for 2 and 3 are in Task 1. Items 1, 4 and 5 are checked in the browser in Task 3.

---

### Task 1: Shared analyzer helpers

**Files:**
- Create: `lib/analyzer.js`
- Test: `lib/analyzer.test.js`

**Interfaces:**
- Produces:
  - `nearestStep(value: number, steps: number[]): number` returns the entry closest on a log scale.
  - `autoRbwHz(spanHz: number, steps: number[], ratio = 100): number`
  - `freqAt(frac: number, centerHz: number, spanHz: number): number`, where `frac` is 0 at the left plot edge and 1 at the right.
  - `boxView(fracA: number, fracB: number, centerHz: number, spanHz: number, minSpanHz: number, maxSpanHz: number): { centerHz, spanHz }`
  - `CLICK_PX = 6`
  - `attachPlotPointer(canvas: HTMLCanvasElement, plot: { left: number, right: number }, handlers: { click(frac), box(fracA, fracB), drag(fracA, fracB | null) }): void`
    - `plot` gives the plot area's left and right margins in CSS px.
    - `drag(a, null)` means the drag ended or was cancelled.

- [ ] **Step 1: Write the failing tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { autoRbwHz, boxView, freqAt, nearestStep } from './analyzer.js';

const RBWS = [10, 30, 100, 300, 1e3, 3e3, 10e3, 30e3, 100e3, 300e3, 1e6, 3e6];

test('auto RBW is span / 100 rounded on a log scale', () => {
  assert.equal(autoRbwHz(1e6, RBWS), 10e3);
  assert.equal(autoRbwHz(5e6, RBWS), 30e3);   // 50 kHz: log-nearer 30k than 100k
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
```

- [ ] **Step 2: Run the tests and check they fail**

Run: `node --test lib/analyzer.test.js`
Expected: FAIL, because the module cannot be found.

- [ ] **Step 3: Implement the four pure functions and `attachPlotPointer` in `lib/analyzer.js`**

`attachPlotPointer`:
- Uses pointer events with `setPointerCapture`.
- Measures fractions against `canvas.getBoundingClientRect()` minus the `plot` margins, clamped to [0, 1].
- A press that moves less than `CLICK_PX` horizontally is a click.
- Sets `canvas.style.touchAction = 'pan-y'`, so the browser keeps vertical scrolling and hands horizontal drags to the page.
- `pointercancel` calls `drag(a, null)` and no `box`.

- [ ] **Step 4: Run the tests and check they pass**

Run: `node --test lib/analyzer.test.js`
Expected: PASS, 3 tests.

- [ ] **Step 5: Commit**

```bash
git add lib/analyzer.js lib/analyzer.test.js
git commit -m "Shared analyzer helpers: auto RBW, plot fractions, drag box"
```

### Task 2: Auto RBW in Peaker

**Files:**
- Modify: `peaker/src/main.js`:
  - `autoRbw` and `syncAnalyzer` (lines 154–165);
  - `wire` RBW and span options (660–661, 695–696);
  - state `S` (line 33).

**Interfaces:**
- Consumes: `autoRbwHz`, `nearestStep` from Task 1.
- Produces:
  - `S.rbwAuto: boolean` (default `true`).
  - `setSpan(hz: number)`: sets `S.spanHz`, adds or updates a custom `<option>` when `hz` isn't in `SPANS`, recomputes RBW if Auto, then calls `resetTraces()` and `rescale()`. Task 3 uses this.

- [ ] **Step 1: Replace `autoRbw()` with `autoRbwHz(S.spanHz, RBWS)`.** Make the first `#rbw` option `value="auto"`. Its text is `Auto (${hzLabel(rbw)})`, refreshed whenever the span changes.
- [ ] **Step 2: Change span handling.**
  - A span change recomputes RBW only when `S.rbwAuto`.
  - Choosing a numeric RBW sets `S.rbwAuto = false`. Choosing `auto` sets it back to `true` and recomputes.
  - The `span` change listener calls `setSpan(+value)`.
  - `selectBeacon`'s span reset (line 149) goes through `setSpan`.
- [ ] **Step 3: Run the full suite.** Run `npm test`. Expected: all existing tests pass. Peaker has no test on `autoRbw`.
- [ ] **Step 4: Check in the browser.**
  - Run `npx vite build` and `npx vite preview --port 5210 --strictPort --host 127.0.0.1`.
  - Open `/peaker/`.
  - Expected:
    - The default 1 MHz span shows "Auto (10 kHz)".
    - Switching to a 10 MHz span shows "Auto (100 kHz)".
    - Picking 1 kHz manually and then changing the span keeps 1 kHz, and the slow-sweep warning appears.
    - Picking Auto again shows the Auto value for the current span.
- [ ] **Step 5: Commit** with the message "Peaker: selectable Auto RBW at span / 100".

### Task 3: Click to center, drag to zoom

**Files:**
- Modify:
  - `peaker/src/display.js`: export `PLOT_MARGIN = M`. Add an optional `box: { fromFrac, toFrac } | null` to `drawSpectrum`'s options and to `waterfall.draw`'s third argument.
  - `peaker/src/main.js`: `wire()`, plus the render calls at lines 560–561.

**Interfaces:**
- Consumes:
  - from Task 1: `attachPlotPointer`, `freqAt`, `boxView`;
  - from Task 2: `setSpan`.
- Produces: `S.dragBox: { fromFrac, toFrac } | null`.

- [ ] **Step 1: Draw the box.** When `box` is set, `drawSpectrum` and `waterfall.draw` fill it across the plot height. Use `rgba(79,224,192,.15)` with a 1 px `#4fe0c0` edge, drawn after the traces.
- [ ] **Step 2: Wire the gestures.** In `wire()`, call `attachPlotPointer` on `#spectrum` and `#waterfall` with `{ left: PLOT_MARGIN.l, right: PLOT_MARGIN.r }`.
  - `click(f)` sets `S.centerHz = freqAt(f, …)` and updates `#center` the same way the Recenter handler at line 699 does, then calls `resetTraces()`.
  - `drag(a, b)` sets `S.dragBox` and marks `S.dirty`.
  - `box(a, b)` applies `boxView(a, b, S.centerHz, S.spanHz, SPANS[0], SPANS.at(-1))`: it sets the center, calls `setSpan`, and updates `#center`.
- [ ] **Step 3: Run the full suite.** Run `npm test`. Expected: PASS.
- [ ] **Step 4: Check in the browser** at 1500×1100, and at 390×844 with touch emulation.
  - **Spectrum:** a click moves the beacon to the clicked spot's offset. A drag shows the box and zooms on release. A span outside `SPANS` appears as a custom Span entry.
  - **Waterfall:** click and drag do the same.
  - **Phone:** a vertical swipe scrolls the page.
  - Review Focus items 1, 4 and 5 hold.
  - No console errors.
- [ ] **Step 5: Commit** with the message "Peaker: click to center and drag to zoom on the analyzer".

### Task 4: Az labels on the daily motion plot

**Files:**
- Modify: `peaker/src/display.js` `drawMotion`, at the x-axis tick labels (lines 449–451).

- [ ] **Step 1: Draw the labels.** Draw `Az −` left-aligned at the plot's left edge and `Az +` right-aligned at its right edge. Both go on the tick-label row, in `C.axis`, so they don't collide with the `−tick` and `+tick` labels. If the plot is narrower than 220 px, drop the `±tick` labels.
- [ ] **Step 2: Check in the browser.** Pick a geostationary satellite in `/peaker/`. Expected: the labels appear at both ends. Pressing Az + moves the beam circle toward "Az +". Nothing overlaps at 390 px width.
- [ ] **Step 3: Update `peaker/README.md` "How it works."** Add one sentence on click-to-center, drag-to-zoom and Auto RBW (Span ÷ 100).
- [ ] **Step 4: Commit** with the message "Peaker: Az direction labels on the motion plot; README".
