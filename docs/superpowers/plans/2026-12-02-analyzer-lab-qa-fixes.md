# Spectrum Analyzer Lab QA Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix every issue from the owner's QA pass and the three follow-up reviews. That covers more realistic analyzer physics and controls, Learn steps a beginner can follow, a Station tab that teaches real signal-flow work safely, and an honest Watch exercise.

**Architecture:** The same vanilla-JS lab in `analyzer/`. Physics stays in `engine.js` and `settings.js`; keys and menus in `panel.js`; drawing in `screen.js`; the live loop, tabs and Learn wiring in `main.js`; lesson content in `lessons.js`; the Station model in `station.js`, its UI in `stationui.js`; Watch in `watch.js`. Model work comes first, then controls, then Learn, Watch and Station on top of them.

**Tech Stack:** Vanilla JS ES modules, Vite multi-page, Canvas 2D, SVG, `node --test`. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-01-analyzer-lab-qa-fixes-design.md`, which builds on `docs/superpowers/specs/2026-11-30-spectrum-analyzer-lab-design.md`. Review evidence is in the session scratchpad at `qa-review/{learner,realism,jobs}-report.md`.

## Global Constraints

- **Laptop fit:** the whole page fits 1536 × 740 CSS px with no page scroll, on every tab, and the Learn text box never needs its own scrollbar at that size. Phones (≤ 720 px wide) may scroll vertically but never horizontally.
- **Not a slideshow:** every idea is shown on the analyzer. Text explains what the learner is doing and seeing.
- **Text audience:** someone with basic RF knowledge (dB, dBm, frequency). Every term or screen label is explained where it first appears, or kept off screen until then.
- **Instrument style:** generic, Keysight-style. No brand name or logo anywhere.
- **Fiction and safety:** fictional satellites and station. No IQ export, no SDR output, no file export of traces.
- **Model honesty:** every simplification that affects the screen has a one-line on-screen note while it applies. The About panel lists them all, and the README repeats them.
- **Constants:** instrument constants live in `analyzer/src/settings.js` and are imported everywhere else.
- **Lessons by id:** steps are named by id, never by number, in code, tests and commit messages.
- **Code style:** comment only the why. A known limit gets `// shortcut: <the limit>, <when to upgrade>`. Keep code minimal.
- **Overload:** depends only on the power at the mixer for the attenuation set (`frontEnd`). A signal above the top line does not raise an overload by itself. Do not change this.
- **Commits:** local only, on `overnight/simulators`. Never push, merge or deploy. Every commit message ends with:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01WSfxwHokgJsYvHMGSZ6C6M
  ```

## Review Focus

1. **Tab switch with a View trace:** a frozen trace belongs to its tab. It survives leaving and returning, and never shows on another tab. Test in Task 4.
2. **Ref Lvl Offset round trip:** with an offset on, the Ref Level key, the keypad entry, Mkr→Ref Lvl, the graticule labels and the marker readout all agree, and auto attenuation follows the input-referred level. Test in Task 3.
3. **Restart step after UNDO, or after a damage dialog:** the step returns to exactly its start, with the panel reset and no UNDO entries from earlier steps. Test in Task 5.
4. **Knob after PEAK:** the arrow keys or knob move the marker, not the center. Test in Task 3.
5. **Watch Restart mid-run:** Check locks again and the clock restarts. Test in Task 7.

---

### Task 1: Noise physics

**Files:**
- Modify: `analyzer/src/settings.js`, `analyzer/src/engine.js`
- Test: `analyzer/test/engine.test.js`, `analyzer/test/settings.test.js`

**Interfaces:**
- Produces:
  - `noiseDbm(s, c, extNoiseDbmHz = -Infinity, fHz = s.centerHz)`
  - `nfStepDb(fHz) → 0 | 4 | 8`, exported from `settings.js`
  - `AUTO_RBW_MAX_HZ = 3e6`
  - `couple(s).mu`, which now uses `min(rbw, vbw)`
  - `pointDbm` keeps its signature

- [ ] **Step 1: Write the failing tests** in `engine.test.js` and `settings.test.js`:
  - `CW in noise wanders by voltage addition`: Sample detector, a CW 20 dB above the noise in the RBW. Over 2000 draws at one point, the dB standard deviation is between 0.45 and 0.8. At 40 dB, it is below 0.1.
  - `a slower sweep steadies the Average detector`: noise only, span 1 MHz, RBW 10 kHz, VBW auto, Average detector with power averaging. The point-to-point sd at a manual 1 s sweep is ≤ 1/3 of the sd at auto sweep.
  - `VBW smooths power averaging`: the same, with sweep auto; VBW 100 Hz gives an sd ≤ 1/3 of VBW auto.
  - `a VBW-limited sweep that is too fast reads low`: span 1 MHz, RBW 10 kHz, VBW 100 Hz, manual sweep 100 ms. `couple` gives `uncal: true` and `peakLossDb > 3`, and the swept CW peak reads at least 3 dB under its level.
  - `the floor rises at microwave frequencies`: `noiseDbm` at 14.25 GHz is 8 dB above 1 GHz, at 12 GHz it is 4 dB above, and at 3 GHz the same.
  - `auto RBW tops out at 3 MHz`: `couple({...DEFAULTS, spanHz: 26.5e9}).rbwHz === 3e6`. A manual RBW of 8 MHz still works.
  - Keep the existing absolute noise test passing at 1 GHz.

- [ ] **Step 2: Run them and watch them fail.** Run `node --test analyzer/test/engine.test.js analyzer/test/settings.test.js`. Expected: the new tests fail.

- [ ] **Step 3: Implement.**
  - **`settings.js`:**
    - `nfStepDb(f) = f > 13.6e9 ? 8 : f > 3.6e9 ? 4 : 0`.
    - `AUTO_RBW_MAX_HZ = 3e6`. Auto RBW uses `RBW_STEPS.filter((x) => x <= AUTO_RBW_MAX_HZ)`.
    - `mu = span / (sweepS * rbwHz * Math.min(rbwHz, vbwHz))`.
  - **`engine.js`, `noiseDbm`:** add `nfStepDb(fHz)` to both the preamp and the mixer noise figures. `pointDbm` passes the point frequency.
  - **`engine.js`, the `pointDbm` noise model:**
    - **CW plus noise:** one raw sample is `|√S + √(N/2)·(g1 + i·g2)|²`, with g1 and g2 standard normals. Pure noise (S = 0) is still Exp(1)·N.
    - **Peak, k = 1:** `max(one CW+noise draw, N · (max of n−1 exponentials, closed form))`.
    - **Log domain (VBW branch and log averaging):** replace `frac`. The sd in dB is `S === 0 ? LOG_SD_DB : Math.min(LOG_SD_DB, 4.343 * Math.sqrt(2 * N / S + (N / S) ** 2))`, and is then divided by √k or √n.
    - **Independent samples per point:** swept uses `n = max(m, round(c.sweepS / POINTS * c.rbwHz))`; FFT keeps `n = m`.
      - Peak draws over n.
      - Average averages over `max(n, k)`, where k = RBW/VBW when VBW < RBW. This applies to Power and Log averaging alike.
    - Replace the "VBW is a log-domain filter, so power averaging ignores it" comment with the reason for the new rule.

- [ ] **Step 4: Run the whole suite.** Run `npm test`. Expected: all pass. If an existing test encoded the old steadiness, re-derive its expected value from the new physics and say so in your report.

- [ ] **Step 5: Commit** with the message "Analyzer: noise adds to a CW in voltage; dwell and VBW steady the average; VBW-limited UNCAL; NF rises with frequency; auto RBW ≤ 3 MHz".

### Task 2: Keysight-style preset and detectors

**Files:**
- Modify: `analyzer/src/settings.js`, `analyzer/src/engine.js`, `analyzer/src/panel.js`, `analyzer/src/screen.js`
- Test: `analyzer/test/engine.test.js`, `analyzer/test/settings.test.js`, `analyzer/test/panel.test.js`

**Interfaces:**
- Consumes: the Task 1 engine.
- Produces:
  - `DEFAULTS` gains `detector: 'auto'`, `avgType: 'auto'`, a centered full span, and a trace count of 100.
  - `couple(s).detector` is one of `'normal' | 'peak' | 'sample' | 'average'` (never `'auto'`).
  - `couple(s).avgType` is one of `'log' | 'power'`.
  - `couple(s).detAuto` (boolean) and `couple(s).avgAuto` (boolean).
  - `fmtHz` and `fmtCenter` print tidy full-span values.

- [ ] **Step 1: Write the failing tests:**
  - `preset is a full span`:
    - `DEFAULTS.spanHz === FREQ_MAX_HZ - FREQ_MIN_HZ`, and center is the midpoint.
    - `fmtCenter(DEFAULTS.centerHz, DEFAULTS.spanHz) === '13.250 GHz'`.
    - `fmtHz(DEFAULTS.spanHz) === '26.5 GHz'`.
    - `fmtHz(1.5e6) === '1.5 MHz'` is unchanged.
  - `auto detector picks Normal, or Average while a trace averages`:
    - With DEFAULTS, `couple().detector === 'normal'`.
    - With trace 1 in mode `avg`, it is `'average'`.
    - With `detector: 'peak'`, it is `'peak'`.
  - `auto avg type is Log, and Power when forced`:
    - With DEFAULTS, `couple().avgType === 'log'`.
    - With a noise marker, it is `'power'` and `detForcedBy === 'Noise Mkr'`.
  - `trace avg count defaults to 100`.
  - `Normal shows a tone at its level and noise between sample and peak`:
    - Noise only, 100 MHz span, RBW 10 kHz. The median of 1001 Normal points sits strictly between the Sample median and the Peak median.
    - A −40 dBm CW in a bucket reads −40 ± 0.5 dB with Normal.
  - `DET menu has Auto, Normal, Peak, Sample, Average and Avg Type Auto/Log/Power`: check the labels.

- [ ] **Step 2: Run them and watch them fail.**

- [ ] **Step 3: Implement.**
  - **`engine.js`, the Normal detector (Rosenfell):**
    - If the bucket holds a signal at least as strong as the noise (S plus carrier power ≥ N), it reads like Peak.
    - Otherwise, even-numbered points (by index) read Peak and odd ones read the negative peak.
    - The negative peak of n exponentials is `N · Exp(1) / n`.
    - Pass the point index into `pointDbm` as a new last parameter, `i = 0`.
  - **`settings.js`, `couple` resolves `auto`:**
    - The detector: a forced detector wins. Otherwise, any shown trace in `avg` mode gives `'average'`, and otherwise `'normal'`.
    - The avg type: a forced one gives `'power'`, and otherwise `'log'`.
  - **`panel.js` menus:**
    - DET: `Auto`, `Normal`, `Peak`, `Sample`, `Average`, and `Avg Type` cycling auto → log → power. Each shows "on" for the stored value; Auto also shows what it picked.
    - TRACE: `Avg Count` defaults to 100.
  - **`screen.js` formatting:**
    - `fmtCenter` uses at least 3 decimals instead of 6.
    - `fmtHz` uses GHz at or above 1e9, as `toPrecision(6)` trimmed of trailing zeros.

- [ ] **Step 4: Run `npm test`.** Expected: all pass. Update tests that assumed the old preset, adding explicit settings where the old preset was assumed.

- [ ] **Step 5: Commit** with the message "Analyzer: Keysight-style preset, Auto/Normal detector, Auto avg type".

### Task 3: Screen, markers and Ref Lvl Offset

**Files:**
- Modify: `analyzer/src/screen.js`, `analyzer/src/panel.js`, `analyzer/src/settings.js`, `analyzer/src/main.js`, `analyzer/src/markers.js`
- Test: `analyzer/test/panel.test.js`, `analyzer/test/markers.test.js`, a new `analyzer/test/screen.test.js`

**Interfaces:**
- Produces:
  - `DEFAULTS.refOffsetDb = 0`. Traces stay input-referred inside the engine, and the offset is added only for display, readouts and Learn readings.
  - `displayDbm(v, s) = v + s.refOffsetDb`, exported from `settings.js`.
  - `PARAMS.refOffset` is in the AMPTD menu as `Ref Lvl Offset`.
  - `PARAMS.ref` get and set work in displayed terms: `get = refDbm + refOffsetDb`, and `set v → refDbm = v − refOffsetDb`.
  - Panel API additions: `selection() → { marker, trace }`, `resetUi(menuKey)`, `clearUndo(tab)`.
  - `createUndo` gains `clear(key)`.
  - `gridLabels(s, widthPx) → { amp: string[11], freq: (string|null)[11] }`, exported from `screen.js` and pure.
  - `PLOT` margins grow to fit the labels.

- [ ] **Step 1: Write the failing tests:**
  - `gridLabels gives a dBm value per division from the displayed Ref Level`:
    - Ref −20, 10 dB/div, offset 0: `amp[0] === '-20'` and `amp[10] === '-120'`.
    - With offset 40: `amp[0] === '20'`.
    - `freq[5]` is the center.
    - At a width under 500 px, odd divisions are `null`.
  - `Ref Lvl Offset round trip`:
    - With offset 40, setting `PARAMS.ref` to 46 stores `refDbm` 6, and `couple` attenuation follows `refDbm` 6.
    - `PARAMS.ref.get` returns 46.
  - `Delta starts on the marker at 0 Hz / 0 dB`: toggling Delta on marker 1 at idx 300 gives `{ mode: 'delta', idx: 300, refIdx: 300 }`.
  - `PEAK makes the marker frequency the knob's job`: in a fake DOM like `lib/analyzer.test.js`, or by exporting the hard-key handler logic as a pure function `afterHardKey(key, ui, s) → ui`, after PEAK `ui.active === PARAMS.mkrFreq`.
  - `the selected marker's softkey is pressed`: `MENUS.MKR` key `Marker 2` reports `selected: true` when `ui.marker === 1`. Each key gets a `pressed(s, c, ui)` function, and `render` uses it for `aria-pressed`.
  - `undo clear empties one tab's history`.
  - `channel power band`: `channelBand(s, meas) → { fromFrac, toFrac }` from `screen.js`. At center 1 GHz, span 10 MHz and bw 1.2 MHz, it gives 0.44 and 0.56.

- [ ] **Step 2: Run them and watch them fail.**

- [ ] **Step 3: Implement.**
  - **`screen.js`:**
    - Amplitude labels in the left margin, and frequency labels under the graticule, above the Center/Span line.
    - The selected marker drawn 1.5× larger with a ring.
    - A ▶ before the selected marker's readout line.
    - The Channel Power band shaded (the same rgba as the box), with edge lines and "Ch BW" at its top.
    - The annotation shows:
      - `#Atten` when attenuation is manual;
      - `PA On` when the preamp is on;
      - `Offst 40.0 dB` when the offset isn't 0;
      - `Avg n/N` while any shown trace averages (n is `min(sweeps done, count)`);
      - `Det <name>`, with the avg type when the detector is Average (`Det Avg Log`, `Det Avg Pwr`), and `(Auto)` when it is automatic.
  - **`main.js` `draw`:**
    - Passes `selected: panel.selection().marker`, plus the averaging progress.
    - Marker readouts, Ch Pwr and the noise marker add `s.refOffsetDb`.
    - `mkrToRef` sets the displayed ref.
  - **`panel.js`:**
    - Delta keeps `idx` equal to `refIdx`.
    - The PEAK hard key sets `ui.active = PARAMS.mkrFreq`.
    - `resetUi(menuKey)` sets marker 0, trace 0, the menu, the menu's first param as active, and empty entry and flash.

- [ ] **Step 4: Run `npm test`, build, and check in the browser.**
  - Run `npx vite build`, then preview on port 5210 (see the browser checks in the dispatch).
  - At 1536×740 on the Learn tab, take a screenshot showing the graticule labels, a selected marker and a channel power band.
  - `scrollHeight <= 740`, and no console errors.

- [ ] **Step 5: Commit** with the message "Analyzer: graticule labels, visible marker selection, Delta at 0/0, Ref Lvl Offset, Ch BW band, richer annotation".

### Task 4: SAVE state and the View trace mode

**Files:**
- Modify: `analyzer/src/engine.js` (`combine`), `analyzer/src/panel.js`, `analyzer/src/main.js`, `analyzer/src/screen.js`, `analyzer/src/stationui.js` (drop `state.ref`)
- Test: `analyzer/test/engine.test.js`, a new `analyzer/test/traces.test.js`

**Interfaces:**
- Produces:
  - Trace mode `'view'`. `combine('view', prev, next) → prev`.
  - `restartSweep()` leaves View traces untouched, and `write()` skips them.
  - Pure helpers in a new `analyzer/src/traces.js`:
    - `setTraceMode(s, n, mode) → s'`. Selecting `'view'` also sets `show: true`.
    - `saveState(s, traces) → { s, traces: Float32Array[] }`, which copies the data.
    - `recallState(saved) → { s, traces }`. Shown traces come back in mode `'view'`, as on Keysight.
  - Per-tab trace data: `main.js saved[tab]` holds `{ s, traces }`, and `show()` restores both.
  - SAVE menu: `Save State + Traces`, `Recall State + Traces`. Kept per tab, for the session only.
  - `state.ref`, `state.showRef`, the `saveRef`, `showRef` and `clearRef` actions, and the gray ref line are removed. In Learn's view object, `ref` is gone; Task 6 rewrites the `watch` step that used it.

- [ ] **Step 1: Write the failing tests** in `traces.test.js`:
  - `combine view keeps the old value`.
  - `setTraceMode view shows a hidden trace`.
  - `recall restores settings and puts shown traces in View`.
  - `saveState copies the data, so later sweeps do not change it`.

- [ ] **Step 2: Run them and watch them fail.**

- [ ] **Step 3: Implement.**
  - The TRACE menu gains `View`, using `setTraceMode`.
  - `restartSweep` and `write` skip View traces.
  - `show(tab)` saves and restores `{ s, traces }` per tab. A tab never sees another tab's View data; on first entry, its View traces start empty.

- [ ] **Step 4: Run `npm test`, and check in the browser.** On Bench, set Trace 2 to View, change the span, switch to Learn and back. Trace 2 is unchanged on Bench, and not shown on Learn. No console errors.

- [ ] **Step 5: Commit** with the message "Analyzer: View trace mode; SAVE stores state and traces; per-tab trace data".

### Task 5: Learn infrastructure

**Files:**
- Modify: `analyzer/src/main.js`, `analyzer/src/lessons.js` (structure only), `analyzer/index.html`, `analyzer/test/lessons.test.js`
- Test: `analyzer/test/lessons.test.js`, a new `analyzer/test/learn.test.js` for pure helpers

**Interfaces:**
- Consumes: from Task 3, `panel.resetUi`, `panel.clearUndo` and `displayDbm`.
- Produces:
  - Lesson shape: `L(id, title, keys, { what, do, after }, done, extra)`. `extra` may hold:
    - `setup(st, seed) → { s, gen }`;
    - `target` (a settings patch that stands for "after the learner did it", used by tests);
    - `hint`;
    - `tab`.
  - Lessons `dc` and `hpa` are removed. `LESSONS.length === 22`.
  - Seen events on every completed sweep (only on the Learn tab):
    - `sweep:det:<detector>`
    - `sweep:avg:<avgType>`
    - `sweep:type:<type>`
  - `state.sweep.total`, a counter that never resets.
  - Learn readings are `{ dbm (displayed), hz, binHz, sweepNo }`.
  - `learnStart` snapshot: `{ s, gen, start }`, taken when a step is first opened.
  - `restartStep()`:
    - reapplies the snapshot through `panel.commit`, so it can be undone;
    - clears the traces, markers and readings;
    - calls `panel.resetUi(firstKey)`.
  - Opening a step:
    - calls `panel.clearUndo('learn')` before applying the setup;
    - calls `panel.resetUi(firstKey)`, where `firstKey` is the step's first key, or `'FREQ'` when it has none.
  - `?lesson=` accepts a lesson id as well as a number. Use a local parse in `main.js`, falling back to the shared `parseLesson`.
  - `floorCheck(setupS, gen, rand) → { floorDiv, topOk }` in `learn.js`:
    - It runs a real `sweepRange` with `benchInput(mergeGen(BENCH_DEFAULTS, gen), 0)`.
    - `floorDiv` is the median floor's height in divisions above the bottom line.
    - `topOk` is true when every signal is at or below the displayed Ref Level.

- [ ] **Step 1: Write the failing tests:**
  - `there are 22 lessons with what, do and after text`. Update the CASES table: remove `dc` and `hpa`.
  - `a completed sweep records its detector, avg type and sweep type` (a pure `sweepEvents(c) → string[]` in `learn.js`).
  - `restart returns the snapshot, not the learner's changes` (a pure `restartPlan(snapshot) → { s, gen }`).
  - `lesson id or number in the URL` (a pure `lessonFromSearch(search, LESSONS)`).
  - `floorCheck`:
    - A setup with Ref −30 and a noise-only RBW of 10 kHz gives `floorDiv ≥ 1`.
    - With Ref −90, `floorDiv < 1`.

- [ ] **Step 2: Run them and watch them fail.**

- [ ] **Step 3: Implement.**
  - Remove the `plug`/`connect` path, `learn.connected`, `state.connection` and its `DC_BLOCK_LOSS_DB` import, and the Learn wording in the damage dialog.
  - Add a "Restart step" button in `#lBtns`, before Back.
  - Render the step as three blocks:
    - **What's happening** (`what`);
    - **Do** (`do`);
    - **What happened** (`after`, shown once done).
  - `what` and `do` show from the start. `after` replaces nothing. Keep the hint line.
  - Give `#lessonRow` the height the longest step needs at 1536×740. `#screenBox` shrinks to match. The page must not scroll, and `#lBody` must not overflow.
  - Copy each existing step's text into the new fields unchanged (Task 6 rewrites them), so this task's diff is structure only.

- [ ] **Step 4: Run `npm test`, then check in the browser at 1536×740.**
  - Open each step via `?lesson=<id>`.
  - On each: `scrollHeight <= 740`, and `#lBody.scrollHeight <= #lBody.clientHeight`.
  - Press UNDO many times: it stops at the step's start.
  - Press Restart: back to the start.
  - No console errors.

- [ ] **Step 5: Commit** with the message "Analyzer Learn: before/do/after layout, Restart step, per-step UNDO and panel reset, sweep events, dc/hpa moved out".

### Task 6: Learn content rewrite

**Files:**
- Modify: `analyzer/src/lessons.js`, `analyzer/src/main.js` (reading counter only), `analyzer/test/lessons.test.js`
- Test: `analyzer/test/lessons.test.js`

**Interfaces:**
- Consumes:
  - from Task 5: the lesson shape, the sweep events, `floorCheck`, and readings with `sweepNo`;
  - from Tasks 1–4: the physics, the Auto/Normal detector, `refOffsetDb`, the View mode and the panel menus.
- Produces: final texts, setups, targets and done conditions for all 22 steps.

Requirements per step, from spec section A, items 1 and 3 to 6:
- **Text and terms:**
  - Every step has `what`, `do` and `after`, each as long as the idea needs for a beginner.
  - Each term or screen label is explained where it first appears. That includes the step `find` annotation fields, `#`, IF, MEAS UNCAL, FFT, VBW, the forced detector, dBm/Hz, symbol rate and the 1.2× roll-off, and the display-time cap.
  - `preamp` and `rbw` force `sweepType: 'swept'` until `fftspeed` introduces FFT.
- **Floor and top line:**
  - Every setup, and its `target`, passes `floorCheck`: `floorDiv ≥ 1` and `topOk`.
  - For `fftspeed` and `fftweak`, both sweep types pass.
  - Choose the Ref Level, the dB/div, or the signal level to make this hold.
- **Done conditions:**
  - `detectors`, `avgtype`, `fftspeed`: use the `sweep:` events for each mode. `fftspeed` also needs at least 3 s in Swept; count `sweep.elapsed` or sim time in main and expose it in the view.
  - `overload`: done when no IM product shows above the floor (use `frontEnd` products against `noiseDbm`), not just when the warning clears.
  - `markers`: the noise marker sits at least 5 RBWs from every tone.
  - `cw`:
    - Three readings from three different `sweepNo` values, within 0.5 dB.
    - The tone at least 20 dB above the floor, and no UNCAL or OVERLOAD.
    - The setup starts at full span with the tone level chosen so its SNR in the auto RBW is 5–10 dB. Compute it from `noiseDbm` with RBW 3 MHz at the tone frequency, and put that calculation in a comment.
- **Per-step content:** as spec A.5. Briefly:
  - `ref`: say that the mixer sees −5 dBm, and use Mkr→Ref Lvl.
  - `detectors`: explain the screen point, with the tone half a point off center.
  - `avgtype`: set 2 dB/div.
  - `preamp`: use a stronger weak tone, then PEAK.
  - `sweep`: PEAK before and after.
  - `vbw`: the sweep gets longer.
  - `markers`:
    - Delta on the selected marker, starting at 0/0.
    - Move Marker 2 onto the noise before Noise.
    - Marker Off.
  - `chpower`: PEAK, compare with Ch Pwr, and explain 1.2×.
  - `fftspeed`: explain swept against FFT, with the caveat about the FFT width; use Single.
  - `search`: starts from the tidy preset.
  - `watch`: the three-trace method:
    - Trace 1 Clear/Write.
    - Trace 2 Average, then View.
    - Trace 3 Max Hold.
    - Done when trace 2 is in View with an average of at least 10 sweeps behind it, and trace 3 is in Max Hold.
  - `flow`: points to the Station tab for the DC hazard, the meter, the HPA sample port and Ref Lvl Offset.
- **Folded keys:** as spec A.6. Each step's `do` names its key.
- **Reading counter:** while on `cw`, the step shows `Readings: n of 3, spread x dB` (main renders it).

- [ ] **Step 1: Write the failing tests:**
  - `every step's setup and target keep the floor and the signals on screen`: loop over all steps, `floorCheck` on the setup and on `{ ...setup, ...target }`. For `fftspeed` and `fftweak`, run with `sweepType` swept and fft.
  - `cw needs readings from three sweeps`: three readings with the same `sweepNo` do not pass.
  - `the cw tone starts 5–10 dB above the auto-RBW floor at full span`.
  - `markers rejects a noise marker on the tone`.
  - `detectors needs a completed sweep in each detector`.
  - `the detectors tone sits off a screen point`: the tone frequency is not within 0.1 bin of any point.
  - `every lesson key is a hard key, and each do text names its keys` (adapt the old test).
  - Update CASES for each changed done().

- [ ] **Step 2: Run them and watch them fail.**

- [ ] **Step 3: Write the content and setups.**

- [ ] **Step 4: Run `npm test`, then walk every step in the browser at 1536×740.** Use `?lesson=<id>` and do what the step says, with screenshots before and after. Check that:
  - the result text matches the numbers on screen;
  - the floor is visible;
  - the page doesn't scroll, and the text box doesn't overflow.

  Put the screenshot paths in your report.

- [ ] **Step 5: Commit** with the message "Analyzer Learn: rewrite all steps for beginners; steps show their effect before passing".

### Task 7: Watch fixes

**Files:**
- Modify: `analyzer/src/watch.js`, `analyzer/index.html` (Watch text)
- Test: `analyzer/test/watch.test.js`

**Interfaces:**
- Produces:
  - `RUN_S = 180`.
  - `checkReport(timeline, picks)` matches drop and slip events only when `pick.carrierId === ev.carrierId`. A same-type pick in time with the wrong carrier is listed under `wrongCarrier: [{ event, pick }]`.
  - `canCheck(elapsedS) → elapsedS >= RUN_S`.

- [ ] **Step 1: Write the failing tests:**
  - `a drop reported on the wrong carrier is not a match`.
  - `Check unlocks at 3:00`.
  - `the result lists each pick next to its event` (a pure `resultLines(timeline, report)` gives the event text plus "you: mm:ss carrier n").

- [ ] **Step 2: Run them and watch them fail.**

- [ ] **Step 3: Implement.**
  - The clock stops at 03:00, and the message says "Watch over: press Check".
  - Check is disabled until then. Restart locks it again.
  - Replace the Watch instruction with the three-trace method (spec C.2), as before / do text. Mention that Max Hold sits a few dB above the averaged normal.
  - Watch's first visit sets trace 2 to Average with count 20, and trace 3 to Max Hold, both shown. Trace 1 stays Clear/Write.

- [ ] **Step 4: Run `npm test`, and check in the browser** that Check stays disabled before 03:00. Use the Watch debug path: call the pure functions in tests rather than waiting three minutes in the browser.

- [ ] **Step 5: Commit** with the message "Analyzer Watch: check at the end, right-carrier matching, three-trace method".

### Task 8: Station model

**Files:**
- Modify: `analyzer/src/station.js`
- Test: `analyzer/test/station.test.js`

**Interfaces:**
- Produces:
  - **New test point `rxt:out`:** an inline −20 dB test tee on the connected Rx line just after the LNA. It is a CHAIN item `{ id: 'rxt', kind: 'tee', name: 'Rx line test tee', gainDb: 0, coupling: -20 }`. The main line passes unchanged, and the tee port reads the main line − 20 dB.
  - **`connect(c, pointId, { dcBlock }, t) → { input, damage, note }`:**
    - With `lnaType === 'dcOverCoax'`, connecting at `lna:out`, `rxc:end` or `dnc:in` breaks the line, so the LNA loses power. The input has no CW, and the note is "The line is open, so the LNA has no power".
    - Only `dnc:in` (the downconverter's bias tee) carries 15 V DC.
    - `rxt:out` carries 15 V DC and the live signal.
    - With `lnaType === 'separate'`, nothing carries DC, and breaking the line doesn't unpower the LNA.
  - **`meterVolts(c, pointId) → number`:** 15 at `lna:out`, `rxc:end`, `dnc:in` and `rxt:out` on a DC-over-coax LNA with the line connected; 0 elsewhere.
  - **Point labels:** `pointLabel(id)` gives:
    - `cpl:out` → "HPA coupler sample port";
    - `lci:in` → "LNA inject port";
    - `lci:out` → "Inject coupler to LNA".

    `modem:in` is "Modem IF input" (fixes "input input").
  - **`readingProblem({ overload, uncal, toneDbm, floorDbm, peakHz, expectHz, binHz }) → string | null`:**
    - "Clear OVERLOAD/UNCAL first."
    - "Tone not found above the noise: narrow the span or RBW." This applies when the peak is more than 2 bins from the expected frequency, or less than 10 dB above the floor.
  - **`checkAnswer(c, picked, loggedIds) → { correct, wrong, hint, done }`:** a hint appears only when `wrong.length > 0`.
    - It names the first pair of consecutive logged points (in chain order) whose expected-versus-faulty level jumps by more than 1 dB.
    - Otherwise: "Log more points along the path."
  - **Cases:**
    - Each case has `autoTune: true` for cases 1 and 2 only.
    - `askHpa: true` on case 2.
    - Case 1 and 2 text drops "add it back".
  - **`hpaOutputDbm(c)`:** the faulty-chain level at `hpa:out`.
  - **`checkHpa(c, dbm) → boolean`:** within ±1 dB.
  - **LNA noise:** a low-gain LNA's output noise drops by the gain fault.

- [ ] **Step 1: Write the failing tests:**
  - `unplugging the Rx line unpowers a DC-over-coax LNA`.
  - `the downconverter input carries DC and no signal`.
  - `the test tee reads the live LNA level minus 20 dB with DC`.
  - `the meter reads 15 V only on the live DC line`.
  - `a separate-supply LNA has no DC anywhere`.
  - `readingProblem refuses overload, buried tones and off-frequency peaks`.
  - `no hint without a wrong pick`.
  - `hint uses only logged points`.
  - `HPA output check within 1 dB`.
  - `low-gain LNA lowers its noise`.
  - Update the existing station tests for the new point list.

- [ ] **Step 2: Run them and watch them fail.**

- [ ] **Step 3: Implement.**

- [ ] **Step 4: Run `npm test`.**

- [ ] **Step 5: Commit** with the message "Analyzer Station model: bias-tee DC, test tee, meter, honest log readings, hints after wrong picks, HPA report".

### Task 9: Station UI

**Files:**
- Modify: `analyzer/src/stationui.js`, `analyzer/index.html`, `analyzer/src/main.js` (wiring only)
- Test: browser checks. Pure helpers, if any, go in `station.js` with tests.

**Interfaces:**
- Consumes: Task 8, plus Task 3's `refOffsetDb` and `displayDbm`.

Requirements (spec D.1–D.11):
- **Couplers drawn as couplers:**
  - HPA coupler: the main line continues to a drawn "Antenna / load" end, and the sample port is a side branch labelled "sample −40 dB".
  - LNA inject coupler: the main line runs from a drawn "Feed" to the LNA, and the inject port is a side branch "inject −30 dB" fed from the translator cable.
  - The Rx test tee is drawn on the Rx line.
- **High-power labels:** next to the ⚠: "≈ +46 dBm (40 W) nominal".
- **Hookup in the footer:** a small drawing of the analyzer lead, with the DC block drawn inline when it is on. The meter tool is a toggle button: while it is on, clicking a test point reads `meterVolts` into the status ("Meter: 15.0 V DC") instead of connecting.
- **Auto-tune:** cases with `autoTune` tune the analyzer for you. Other cases leave it alone, and the status says "Tune the analyzer to the frequency you expect here."
- **Log reading:**
  - Uses `readingProblem`.
  - Logs the displayed reading together with the offset in use, and the Expected column adds the same offset.
  - Keeps the min and max per point across presses.
- **HPA report:** on `askHpa` cases, a "HPA output (dBm)" field plus Check, graded by `checkHpa`.
- **How to work a case:** a collapsible panel, open on the first visit and closed after. It covers clicking a ○, Log reading, the meter, the DC block, the offset, ticking, and Check.
- **The line-open note** from `connect` shows in the status.
- **Fit:** 1536×740 with no page scroll, on every case.

- [ ] **Step 1: Implement**, re-using `svg()` and the existing grid.
- [ ] **Step 2: Build and check in the browser at 1536×740.**
  - Take a screenshot of case 1, case 4 with the meter on the Rx line, and the HPA report.
  - `scrollHeight <= 740`, and no console errors.
  - Connecting at `rxc:end` on case 4 shows the line-open note and no signal.
- [ ] **Step 3: Commit** with the message "Analyzer Station UI: real couplers, hookup and meter, honest logging, HPA report, how-to".

### Task 10: Level diagram and phone Station

**Files:**
- Modify: `analyzer/src/stationui.js`, `analyzer/index.html`, `analyzer/src/station.js`
- Test: `analyzer/test/station.test.js` for `levelPlotPoints`

**Interfaces:**
- Produces:
  - `levelPlotPoints(c, log, typedExpected) → { expected: [{ id, dbm }], measured: [{ id, min, max }] }`. Expected comes from the Expected column when the case shows it, and otherwise from the learner's typed values.

Requirements (spec D.6, D.11):
- **Level plot:** a small SVG plot of level against the chain position. It shows the expected staircase line, plus the logged points as dots, or as min–max bars for an intermittent point.
- **Typed Expected:** in specs-only cases, each log row has a number input where the learner types an expected level, and the plot draws theirs.
- **Laptop fit:** at 1536×740 the plot and the log share the log column, with no page scroll.
- **Phone, ≤ 720 px:**
  - The chain is drawn vertically, one part per row, with each test point as a button at least 32 px tall.
  - The spec line goes on its own row.
  - No horizontal scroll.

- [ ] **Step 1: Write the failing test** `levelPlotPoints uses typed expected levels when the case hides Expected`.
- [ ] **Step 2: Run it and watch it fail.** Then implement it, and run `npm test`.
- [ ] **Step 3: Check in the browser.**
  - At 1536×740 on cases 1 and 5: no scroll, and the plot is visible.
  - At 390×844: `scrollWidth <= 390`, and the test points can be tapped.
  - Take screenshots.
- [ ] **Step 4: Commit** with the message "Analyzer Station: level diagram, typed expected levels, phone layout".

### Task 11: Bench, phone, About and docs

**Files:**
- Modify: `analyzer/src/bench.js`, `analyzer/index.html`, `analyzer/src/main.js` (toggle names), `README.md`
- Test: `analyzer/test/bench.test.js`

Requirements (spec D.12, E, and the phone notes):
- **Tone 2 offset:** clamped so that Tone 1 plus the offset stays within `FREQ_MIN_HZ..FREQ_MAX_HZ`. Test: `tone 2 offset cannot leave the analyzer's range`.
- **Bench "Try:" line:** each control links to its Learn step by `?lesson=<id>`.
- **Bench on a phone:** the generator uses one column at ≤ 720 px, and `scrollWidth <= 390` at 390×844.
- **Phone toggle names:** "Hide lesson", "Hide generator", "Hide case" or "Hide report", per tab.
- **About panel:** add the six items from spec E.
  - Remove "Other detectors: normal…" from "Real analyzers also have"; keep negative peak and quasi-peak.
  - Add Ref Lvl Offset, View traces and Save State to Modeled.
  - Note that the noise floor rises at microwave frequencies.
- **README:** the "Spectrum Analyzer Lab limits" section mirrors the About panel.

- [ ] **Step 1: Write the failing bench test, watch it fail, then implement everything.**
- [ ] **Step 2: Run `npm test`, build, and check in the browser.**
  - At 1536×740: no scroll on any tab.
  - At 390×844: Bench has no horizontal scroll.
  - The About dialog opens, and its Close button is visible.
- [ ] **Step 3: Commit** with the message "Analyzer: bench limits and hints, phone fixes, About and README updated".
