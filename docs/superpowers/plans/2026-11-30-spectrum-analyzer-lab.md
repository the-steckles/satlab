# Spectrum Analyzer Lab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new lab 1, `/analyzer/`, that teaches a generic benchtop spectrum analyzer hands-on. It has four tabs, Learn, Bench, Station and Watch, plus the shared glossary.

**Architecture:** Pure models with no DOM, each tested with `node --test`:
- `settings.js`: auto coupling and timing.
- `engine.js`: computes trace points from a list of signals with closed-form equations.
- `markers.js`: marker readings and measurements.
- `station.js`: the loopback station, its faults and damage.
- `watch.js`: the transponder event timeline.
- `bench.js`: the signal generator.
- `lessons.js`: Learn steps with `done(state)` checks.

Two DOM modules sit on top:
- `panel.js`: hard keys, softkey menus, knob and keypad.
- `screen.js`: canvas drawing.

`main.js` owns the state, the progressive sweep clock and the tabs. It reuses `lib/analyzer.js` from the Peaker plan.

**Tech Stack:** vanilla JS (ES modules), Canvas 2D, inline SVG for the station diagram, Vite multi-page, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-30-spectrum-analyzer-lab-design.md`

**Mockups:** `docs/superpowers/specs/mockups/2026-11-30-analyzer-front-panel.{html,png}` and `…-analyzer-station.{html,png}`. In each, option A is the chosen layout.

**Formula sources (checked 2026-11-30)**

Agilent/Keysight *Spectrum Analysis Basics*, Application Note 150 (5952-0292). Page numbers are the note's own.

- **Sweep time:** `ST = k·Span/RBW²`, with k = 2 to 3 for near-Gaussian filters (p. 23). With VBW below RBW, `ST ≈ k·Span/(RBW·VBW)` (p. 36).
- **Fast sweeps:** sweeping too fast lowers the displayed amplitude and shifts the indicated frequency (Fig. 2-14). The analyzer shows "Meas Uncal" when the display is uncalibrated (p. 23).
- **VBW and detectors:** with the peak detector, narrowing VBW lowers the displayed noise. With the average detector, the noise level stays constant (p. 36).
- **Noise averaging:**
  - Log averaging shows noise 2.5 dB too low. Power averaging needs no correction (pp. 66–68).
  - Noise-power bandwidth is 1.05 to 1.13 × RBW for near-Gaussian filters (p. 67). The plan uses 1.065, the ideal-Gaussian value.
- **Third-order products:** they rise 3 dB per dB of input, and the intercept is defined at the mixer (pp. 74–77).
- **Mixer compression:** 1 dB compression is typically at a mixer level of −5 to +5 dBm (p. 79). A digital IF shows "IF Overload" when its ADC is over-ranged (p. 79).
- **Swept autoranging:** in swept mode, autoranging gives the ADC very wide dynamic range (p. 41). That is what FFT segments lack.

**Derived here, not quoted:**

| Formula | Where it comes from |
|---|---|
| Log-averaged noise reads 2.51 dB low | The mean of 10·log10 of an exponential is −10·γ/ln10 = −2.507 dB, which matches the note's 2.5 dB. |
| The scatter of log-detected noise is 5.57 dB (standard deviation) | `(π/√6)·10/ln10` |
| `peakLossDb = 5·log10(1 + (0.441·μ)²)` | The peak response of an ideal Gaussian filter to a linear chirp. 0.441 = 2·ln2/π, and μ = Span/(ST·RBW²). At k = 2.5 the loss is 0.03 dB, consistent with the note's calibrated-sweep rule. |
| FFT capture time ≈ 2/RBW | Capture time is the window's noise bandwidth in bins ÷ RBW, which is inversely proportional (NI RFSA documentation). 2 is a typical window factor. |

**The lab's own rule, not taken from any source:** Auto switches to FFT at RBW ≤ 3 kHz. Real analyzers use their own rules, and the About panel says so.

**Prerequisite:** the Peaker plan (`2026-11-30-peaker-analyzer-controls.md`) is done. `lib/analyzer.js` exists.

## Global Constraints

- **Laptop fit:** the whole page fits 1536 × 740 CSS px (a 1080p laptop at 125%) with no scrolling, on every tab. Phones (≤ 720 px wide) may scroll.
- **Text:**
  - Each Learn step has one or two lines of instruction and a one-line result.
  - A step moves on only when its `done(state)` is true. Next is disabled until then, and Back always works.
  - Nothing is explained that can't be tried on the analyzer.
- **Instrument style:** generic, Keysight-style. No brand name or logo anywhere.
- **Fiction and safety:** fictional satellites and station. No IQ export, no SDR output, and no file export of traces.
- **Auto RBW:** `autoRbwHz(spanHz, RBW_STEPS, spanRbwRatio)` from `lib/analyzer.js`. The default ratio is 100.
- **Model honesty:**
  - Every simplification that affects the screen has a one-line on-screen note while it applies.
  - The About panel lists all simplifications.
  - The README repeats them.
- **Fit check:** run before every commit that touches layout. Open the page in the headless driver (`tools/labdrive.mjs` in the session scratchpad, or any CDP driver) at 1536×740 and assert `document.documentElement.scrollHeight <= 740`.
- **Commits:** local commits on `overnight/simulators`. Push, merge and deploy wait for the user's go-ahead. Message trailers as in the Peaker plan.
- **Instrument constants:** all live in `analyzer/src/settings.js` and are imported everywhere else.
  - `FREQ_MIN_HZ = 9e3`, `FREQ_MAX_HZ = 26.5e9`.
  - `MAX_INPUT_DBM = 30`, `MAX_DC_V = 0`. The generic analyzer's input is DC-coupled, rated 0 V DC. The About panel says real ratings vary, so check the label on your instrument.
  - `NF_DB = 24` with the preamp off. `PREAMP_GAIN_DB = 20`, `PREAMP_NF_DB = 9`.
  - `MIXER_TARGET_DBM = -10` (auto attenuation aims here), `MIXER_P1DB_DBM = -3`, `MIXER_IIP3_DBM = 10`.
  - `ATTEN_MIN_AUTO_DB = 10`, `ATTEN_MAX_DB = 70`, with 2 dB attenuation steps.
  - `MIN_SWEEP_S = 1e-3`, `SWEEP_K = 2.5`.
  - `DISPLAY_CAP_S = 10`.
  - `FFT_SEG_HZ = 10e6`, `FFT_DR_DB = 70`, `FFT_AUTO_MAX_RBW_HZ = 3e3`, `FFT_OVERHEAD_S = 2e-3`.
  - `POINTS = 1001`.
  - `RBW_STEPS`: 1 Hz … 3 MHz in 1–3–10 steps, plus 8 MHz.
  - `VBW_STEPS`: the same list.

## Review Focus

1. **Settings that don't make sense:**
   - Center or span past the instrument's range. These clamp to `FREQ_MIN_HZ`…`FREQ_MAX_HZ`.
   - A keypad entry with no unit. It uses the parameter's default unit: MHz for frequency, dBm for level, dB for attenuation, ms for sweep.
   - A negative span or RBW. Rejected, with the field unchanged.

   Tested in Task 2 (`clampSettings`) and Task 7 (`parseEntry`).
2. **Switching tab mid-sweep, or pressing PRESET during a capped 10 s sweep.** The sweep restarts cleanly, with no half-old trace left in max hold. Tested in Task 8 with the `restartSweep` contract.
3. **Connecting at the HPA output or a DC-carrying cable while a sweep runs.** Damage triggers once. The instrument resets to preset, and the learner's reading log is kept. Tested in Task 11 (`connect`) and checked in Task 12.
4. **An intermittent-connector fault.** It must show on repeated readings at its own point and downstream points only, never upstream. Tested in Task 11.
5. **Phone layout with the on-screen keypad open.** The keypad must not cover the value being edited. Checked in the browser in Task 14 at 390×844.

---

### Task 1: Register the lab and scaffold the page

**Files:**
- Create: `analyzer/index.html`, `analyzer/src/main.js`
- Modify:
  - `lib/suite.js` LABS: insert `{ id: 'analyzer', name: 'Spectrum Analyzer Lab', href: '/analyzer/' }` first.
  - `lib/suite.test.js:11`: the expected ids start with `'analyzer'`.
  - `vite.config.js`: add `analyzer/index.html` to `input`.
  - root `index.html`: add the new card first as "1. Spectrum Analyzer Lab". Its text: "Learn what every setting on a spectrum analyzer does by using one: find signals, measure power, watch a transponder and trace a fault through a station." Its builds-line: "Start here." Renumber the other cards 2–7. Peaker's builds-line becomes "Builds on: reading a spectrum analyzer."

**Interfaces:**
- Produces:
  - DOM ids that later tasks fill: `screen` (canvas), `softkeys`, `hardkeys`, `knob`, `keypad`, `lessonRow`, `stationBar`, `aboutBtn`, `aboutDialog`.
  - Tab buttons `tab-learn`, `tab-bench`, `tab-station`, `tab-watch`.
  - `body[data-tab]` set to the active tab.

- [ ] **Step 1: Update the suite test.** Change the expected ids in `lib/suite.test.js` to `['analyzer','peaker','mixers','linkbudget','interference','dvbs2','troubleshoot']`.
- [ ] **Step 2: Run the suite test and check it fails.** Run `node --test lib/suite.test.js`. Expected: FAIL on the LABS ids.
- [ ] **Step 3: Make the changes above.** In `analyzer/index.html`, build the CSS grid from the front-panel mockup:
  - Columns: `1fr 120px 300px`. Rows: `1fr auto`.
  - The header carries the tabs and an "About this analyzer" button.
  - On the Station tab, `body[data-tab=station]` adds a 200 px `stationBar` row above the grid.
  - Theme tokens: copy the `:root` variables from `interference/index.html`.
  - `main.js` calls `mountSuite('analyzer')` and switches tabs.
- [ ] **Step 4: Run the tests and check they pass.** Run `npm test`. Expected: all pass. Peaker now shows "Lab 2 of 7".
- [ ] **Step 5: Run the fit check** at 1536×740. Expected: `scrollHeight <= 740`, with no console errors.
- [ ] **Step 6: Commit** with the message "Spectrum Analyzer Lab: register as lab 1 and scaffold the front panel".

### Task 2: Settings and auto coupling

**Files:**
- Create: `analyzer/src/settings.js`
- Test: `analyzer/test/settings.test.js`

**Interfaces:**
- Produces:
  - The constants listed in Global Constraints.
  - `DEFAULTS`, a frozen settings object:
    - frequency: `centerHz: 1e9`, `spanHz: 100e6`;
    - amplitude: `refDbm: 0`, `dbPerDiv: 10`, `attenAuto: true`, `attenDb: 10`, `preamp: false`;
    - bandwidth: `rbwAuto: true`, `rbwHz: 1e6`, `vbwAuto: true`, `vbwHz: 1e6`, `spanRbwRatio: 100`, `vbwRbwRatio: 1`;
    - sweep: `sweepAuto: true`, `sweepS: 0`, `sweepType: 'auto'` (one of `'auto'|'swept'|'fft'`), `continuous: true`;
    - detector: `detector: 'peak'` (one of `'peak'|'sample'|'average'`), `avgType: 'power'` (one of `'power'|'log'`);
    - traces: `traces: [{ mode: 'write', count: 10, show: true }, { mode: 'write', count: 10, show: false }, { mode: 'write', count: 10, show: false }]`, where `mode` is one of `'write'|'max'|'min'|'avg'`;
    - markers: `markers: []`;
    - measurement: `meas: null` or `{ kind: 'chp', bwHz }`.
  - `clampSettings(next, prev) → s`: it clamps frequencies to the instrument range, keeping the span. A non-positive or non-finite span, RBW, VBW or sweep time keeps `prev`'s value. The minimum span is 10 Hz.
  - `couple(s) → { rbwHz, vbwHz, attenDb, type: 'swept'|'fft', sweepS, minSweepS, uncal: boolean, mu: number, peakLossDb: number, segments: number, displaySweepS: number, capped: boolean }`

**Rules (the decisions the tests pin):**
- **RBW:** `rbwHz = rbwAuto ? autoRbwHz(spanHz, RBW_STEPS, spanRbwRatio) : rbwHz`.
- **VBW:** `vbwHz = vbwAuto ? nearestStep(rbw * vbwRbwRatio, VBW_STEPS) : vbwHz`.
- **Attenuation:** `attenDb = attenAuto ? clamp(ceilTo2(refDbm − MIXER_TARGET_DBM), ATTEN_MIN_AUTO_DB, ATTEN_MAX_DB) : attenDb`.
- **Sweep time:**
  - Swept minimum: `max(MIN_SWEEP_S, SWEEP_K · span / (rbw · min(rbw, vbw)))`.
  - FFT time: `segments · (2 / rbw + FFT_OVERHEAD_S)`, with `segments = ceil(span / FFT_SEG_HZ)`.
- **Sweep type:** `'auto'` picks `'fft'` when `rbw ≤ FFT_AUTO_MAX_RBW_HZ`, otherwise `'swept'`.
- **Manual sweep time** (swept only):
  - `uncal = sweepS < minSweepS`.
  - `mu = span / (sweepS · rbw²)`.
  - `peakLossDb = 5 · log10(1 + (0.441 · mu)²)`. This is the Gaussian-filter chirp loss. At Auto sweep, `mu = 0.4` gives about 0.03 dB.
- **Display:** `displaySweepS = min(sweep time, DISPLAY_CAP_S)`, and `capped` is true when the real time is longer.

- [ ] **Step 1: Write the failing tests**

```js
test('defaults couple to Span/100 RBW, VBW=RBW and 10 dB attenuation', () => {
  const c = couple(DEFAULTS);
  assert.equal(c.rbwHz, 1e6); assert.equal(c.vbwHz, 1e6); assert.equal(c.attenDb, 10);
  assert.equal(c.type, 'swept'); assert.equal(c.uncal, false);
});
test('narrow RBW in auto switches to FFT and is fast', () => {
  const c = couple({ ...DEFAULTS, spanHz: 1e6, rbwAuto: false, rbwHz: 100 });
  assert.equal(c.type, 'fft'); assert.ok(c.sweepS < 0.05);
  assert.ok(couple({ ...DEFAULTS, spanHz: 1e6, rbwAuto: false, rbwHz: 100, sweepType: 'swept' }).sweepS > 200);
});
test('VBW below RBW slows the sweep', () => {
  const a = couple({ ...DEFAULTS, spanHz: 10e6 }), b = couple({ ...DEFAULTS, spanHz: 10e6, vbwAuto: false, vbwHz: 1e3 });
  assert.ok(Math.abs(b.sweepS / a.sweepS - 100) < 1);
});
test('a manual sweep 10x too fast is uncal and reads about 3 dB low', () => {
  const s = { ...DEFAULTS, spanHz: 10e6, sweepAuto: false };
  const min = couple(s).minSweepS, c = couple({ ...s, sweepS: min / 10 });
  assert.equal(c.uncal, true); assert.ok(Math.abs(c.peakLossDb - 3.07) < 0.1);
});
test('auto attenuation follows reference level', () => {
  assert.equal(couple({ ...DEFAULTS, refDbm: 20 }).attenDb, 30);
  assert.equal(couple({ ...DEFAULTS, refDbm: -40 }).attenDb, 10);
});
test('a 28 s real sweep is displayed in 10 s and flagged', () => {
  const c = couple({ ...DEFAULTS, spanHz: 100e6, rbwAuto: false, rbwHz: 3e3, sweepType: 'swept' });
  assert.equal(c.displaySweepS, 10); assert.equal(c.capped, true);
});
test('clampSettings keeps frequencies inside the instrument range and rejects nonsense', () => {
  const prev = { ...DEFAULTS, spanHz: 20e6 };
  const s = clampSettings({ ...prev, centerHz: 40e9, spanHz: -5 }, prev);
  assert.ok(s.centerHz + s.spanHz / 2 <= FREQ_MAX_HZ); assert.equal(s.spanHz, 20e6);
});
```

- [ ] **Step 2: Run the tests and check they fail.** Run `node --test analyzer/test/settings.test.js`. Expected: FAIL, because the module cannot be found.
- [ ] **Step 3: Implement `settings.js`** to the rules above.
- [ ] **Step 4: Run the tests and check they pass.** Run `node --test analyzer/test/settings.test.js`. Expected: PASS, 7 tests.
- [ ] **Step 5: Commit** with the message "Analyzer: settings and auto coupling".

### Task 3: Engine, part 1: noise, signals, detectors, VBW

**Files:**
- Create: `analyzer/src/engine.js`
- Test: `analyzer/test/engine.test.js`

**Interfaces:**
- Consumes: `settings.js`.
- Produces:
  - **Signal shapes** (plain objects):
    - `{ kind: 'cw', freqHz, dbm }`
    - `{ kind: 'carrier', freqHz, dbm, symbolRateHz, rolloff = 0.2 }`
  - **Input:** `{ signals, extNoiseDbmHz = -Infinity, dcVolts = 0 }`. `extNoiseDbmHz` is noise arriving at the input, for example an LNA output.
  - `mulberry32(seed) → () => number`
  - `ENBW = 1.065`: the Gaussian filter's noise bandwidth ÷ RBW. It is used everywhere noise or power density meets the RBW: here, and in Task 5's noise marker and channel power.
  - `noiseDbm(s, c, extNoiseDbmHz) → number` is the mean noise power in the RBW. It is the power sum of the analyzer's own noise, `−174 + NF + attenDb + 10·log10(ENBW·rbw)` (preamp on: `PREAMP_NF_DB`, and attenuation counts before the preamp), and the external noise `extNoiseDbmHz + 10·log10(ENBW·rbw)`.
  - `signalDbmAt(fHz, signals, rbwHz) → number` is the deterministic power through the RBW filter at `fHz`.
    - CW: Gaussian, `dbm − 3.01·(Δ/(rbw/2))²`, with a floor of −400.
    - Carrier: when `rbw ≤ symbolRate/10`, root-raised-cosine power density × `ENBW·rbw`. Otherwise, 64 equal-spaced sub-tones across ±(1+α)·Rs/2, weighted by that density and summed as CW.
  - `pointDbm(fHz, binHz, s, c, input, rand) → number` is one displayed point, with detector and VBW applied.

**Detector math** (decided here so the work stays O(points), with no per-sample loops):
- **Samples per point:** `m = max(1, round(binHz / rbw))` independent noise samples. Noise power samples are exponential with mean N. The signal power is added before detection.
- **Video averaging:** `k = vbw < rbw ? rbw / vbw : 1`, done in the log domain on each sample. The dB value becomes normal with `mean = 10·log10(P) − 2.51` and `sd = 5.57/√k`, applied only when `k > 1`. With `k = 1`, use the raw exponential draw.
- **Peak:** the max of the m smoothed samples. For `k = 1`, draw the max of m exponentials by inverse CDF: `−ln(1 − u^(1/m))`.
- **Sample:** one smoothed sample.
- **Average, power:** the mean of m in linear power. For `m > 30`, use the normal approximation with `sd = mean/√m`.
- **Average, log:** the mean of m in dB, which reads 2.51 dB below power for noise.

- [ ] **Step 1: Write the failing tests.** Use seeded `rand` and average 2001 points over a flat empty span.

```js
test('noise moves 10 dB per decade of RBW', () => { /* mean of power-average points at rbw 10k vs 100k: 10 ± 0.3 dB */ });
test('VBW smooths noise without moving the average floor', () => { /* sample detector: sd drops >5x at vbw=rbw/100; mean in dB changes < 0.3 dB */ });
test('log averaging reads noise 2.51 dB below power averaging', () => { /* 2.51 ± 0.2 */ });
test('peak detector reads noise above the sample detector', () => { /* m = 10: peak mean > sample mean + 5 dB */ });
test('with the peak detector, narrowing VBW lowers the displayed noise; the average detector does not move', () => { /* AN150 p.36: peak mean drops > 3 dB from vbw=rbw to vbw=rbw/100; power-average mean changes < 0.3 dB */ });
test('a CW reads its level at its frequency and falls 3 dB at ±RBW/2', () => { /* -20 dBm tone, no noise: -20 ± 0.01 and -23.01 ± 0.01 */ });
test('a carrier integrates to its total power across its width', () => { /* sum of linear point powers × bin/(1.065 rbw) = dbm ± 0.3, for rbw both < and > Rs/10 */ });
```

  Each comment states the assertion to write. The values are exact.
- [ ] **Step 2: Run the tests and check they fail.** Run `node --test analyzer/test/engine.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement the functions above** in `engine.js`.
- [ ] **Step 4: Run the tests and check they pass.** Run `node --test analyzer/test/engine.test.js`. Expected: PASS, 7 tests.
- [ ] **Step 5: Commit** with the message "Analyzer engine: noise, RBW response, detectors and VBW".

### Task 4: Engine, part 2: attenuation, preamp, overload, FFT

**Files:**
- Modify: `analyzer/src/engine.js`
- Test: `analyzer/test/engine.test.js`

**Interfaces:**
- Produces:
  - `mixerDbm(signals, s, c) → number` is the total signal power at the mixer: input − atten + (preamp ? `PREAMP_GAIN_DB` : 0), referred back to the input for display.
  - `frontEnd(signals, s, c) → { signals: Signal[], overload: boolean, compressDb: number }`.
    - When the mixer level > `MIXER_P1DB_DBM − 10`, set `overload`.
    - Above `MIXER_P1DB_DBM`, compress every signal by `0.5 · (mixer − P1dB)` dB.
    - For the two strongest CW or carrier signals f1 and f2, add CW products at `2f1−f2` and `2f2−f1`. Their level, referred to the input, is `3·Pm − 2·MIXER_IIP3_DBM` at the mixer, where Pm is the mean mixer power of the pair.
  - `sweepRange(s, c, input, i0, i1, rand, tS) → Float32Array` returns points i0..i1−1.
    - In FFT mode, the segment containing each point gets the floor `max(noise, strongest signal in segment − FFT_DR_DB)`.
    - Swept mode gets no floor raise.
    - **FFT smearing:** a signal may carry `q` (0–1), the fraction of the current capture window it was on. In FFT mode, a signal with `q < 1` is shown at `dbm + 10·log10(q)`, with its RBW shape widened to `max(rbw, 1/(q · acqS))`, where `acqS = 2/rbw`. Sources set `q` from the capture window passed to them (see `setInputSource` in Task 8).
  - `checkInput(input, connection: { dcBlock: boolean }) → null | { cause: 'dc' | 'power', text: string }`.
    - Damage when the total input > `MAX_INPUT_DBM`.
    - Damage when `dcVolts > MAX_DC_V` and there's no DC block.

- [ ] **Step 1: Write the failing tests**

```js
test('each 10 dB of attenuation raises the floor 10 dB and leaves a tone unchanged', …);
test('the preamp lowers the floor about 15 dB and overloads 20 dB sooner', …);
test('too little attenuation on two strong tones shows IM3 products and an overload flag', …); // two -5 dBm tones 1 MHz apart, atten 0 → products at ±1 MHz outside, overload true; atten 30 → products below floor
test('in FFT a strong carrier hides a weak neighbor that swept mode shows', …); // -20 dBm carrier at 1.000 GHz, -95 dBm CW at 1.003 GHz, span 10 MHz, rbw 1 kHz, ref 0: no overload; FFT point at 1.003 GHz within 3 dB of the raised floor (-90); swept point ≥ 12 dB above its floor (-110)
test('in FFT a burst on for part of a capture reads low and wide', …); // q = 0.25: level -6.02 ± 0.1 dB, -3 dB width ≥ 1/(q·acqS)
test('more than +30 dBm or DC without a block damages the input', …);
```

- [ ] **Step 2: Run the tests and check they fail.** Expected: FAIL on the new tests.
- [ ] **Step 3: Implement the functions above.**
- [ ] **Step 4: Run the tests and check they pass.** Run `node --test analyzer/test/engine.test.js`. Expected: PASS, 13 tests.
- [ ] **Step 5: Commit** with the message "Analyzer engine: attenuation, preamp, overload, FFT dynamic range, input damage".

### Task 5: Markers and channel power

**Files:**
- Create: `analyzer/src/markers.js`
- Test: `analyzer/test/markers.test.js`

**Interfaces:**
- Produces:
  - `peakIndex(trace) → number`
  - `nextPeakIndex(trace, fromIdx, excursionDb = 6) → number | -1`: the highest point lower than `trace[fromIdx]` that rises at least `excursionDb` above the lowest point between them.
  - `freqOf(idx, s) → Hz`
  - `noiseMarkerDbmHz(trace, idx, s, c) → number`: the linear mean over idx ± 5, minus `10·log10(1.065·rbw)`, plus 2.51 when `detector === 'sample'` or `avgType === 'log'`.
  - `channelPowerDbm(trace, s, c, centerHz, bwHz) → number`: `10·log10(Σ lin · binHz / (1.065·rbw))` over the points inside the channel.
  - Marker objects: `{ idx, mode: 'normal' | 'delta' | 'noise', refIdx? }`.

- [ ] **Step 1: Write the failing tests:**
  - peak and next peak on two tones, −20 and −30 dBm, 1 MHz apart;
  - the noise marker on empty power-averaged noise reads `−174 + NF + atten` ± 0.5;
  - channel power of a −30 dBm, 1 Msym/s carrier with a 1.2 MHz channel reads −30 ± 0.5.

  Build the traces with `engine.sweepRange` and a seeded `rand`.
- [ ] **Step 2: Run the tests and check they fail.**
- [ ] **Step 3: Implement the functions above.**
- [ ] **Step 4: Run the tests and check they pass.** Run `node --test analyzer/test/markers.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** with the message "Analyzer: markers, noise marker, channel power".

### Task 6: The screen

**Files:**
- Create: `analyzer/src/screen.js`

**Interfaces:**
- Consumes: `freqOf`, `couple` results.
- Produces: `drawScreen(canvas, view)`, where `view` is `{ s, c, traces: Float32Array[] (by trace slot, null if hidden), sweepIdx: number | null, markers, readout: string[], notes: string[], segments: number[] | null, box: { fromFrac, toFrac } | null }`.
  - **Graticule:** 10 × 10.
  - **Top annotation line:** Ref, Atten, dB/div, Det, and each shown trace's mode.
  - **Bottom lines:** Center and Span, then RBW, VBW, Sweep and Swept/FFT.
  - **Markers:** a diamond with its number. The readout sits top-right, in `#ffd35c`.
  - **The sweep:** a thin vertical line at `sweepIdx`.
  - **FFT segments:** captured segments drawn with faint boundaries while an FFT sweep is in progress.
  - **Notes:** in amber across the top of the graticule, one per line, for example "MEAS UNCAL: sweeping faster than the RBW allows", "IF OVERLOAD", or "Real sweep: 16 min. Shown in 10 s".
  - Exports `PLOT = { left, right, top, bottom }` margins for `attachPlotPointer`.

- [ ] **Step 1: Implement `drawScreen`.** Feed it a fixed view from `main.js` behind `?demo=screen`.
- [ ] **Step 2: Check in the browser** at 1536×740 against the mockup screenshot. Expected: the annotations don't overlap at the default values or at the longest values, such as `Center 26.499999 GHz`. No console errors.
- [ ] **Step 3: Commit** with the message "Analyzer: screen drawing".

### Task 7: The front panel

**Files:**
- Create: `analyzer/src/panel.js`
- Test: `analyzer/test/panel.test.js` (pure parts only)

**Interfaces:**
- Produces:
  - `parseEntry(text: string, unitKey: 'GHz'|'MHz'|'kHz'|'Hz'|'dBm'|'dB'|'s'|'ms'|null, param: Param) → number | null`.
  - `MENUS: Record<HardKey, Softkey[]>`, where `HardKey ∈ FREQ, SPAN, AMPTD, BW, SWEEP, TRACE, DET, MEAS, SAVE, MKR, PEAK, MKR→`.
    - A softkey is `{ label, show(s, c) → string, param?: Param, toggle?: (s) => s, act?: (state) => void }`.
    - A `Param` is `{ key, unit, defaultUnit, min, max, knobStep(s) }`.
  - `createUndo(limit = 50) → { push(s), pop() → s | null }`
  - `mountPanel({ onChange(nextSettings), onAction(name) }) → { setActive(paramKey), highlight(keyIds[]) }`
  - Keyboard: digits, `.`, `-`, Backspace, Enter, and arrow keys to turn the knob on the active parameter.

**Menus:**

| Hard key | Softkeys |
|---|---|
| FREQ | Center, Start, Stop, CF Step |
| SPAN | Span, Full Span, Last Span |
| AMPTD | Ref Level, dB/div, Atten (Auto/Man), Preamp |
| BW | Res BW (Auto/Man), Video BW (Auto/Man), Span:RBW, VBW:RBW |
| SWEEP | Sweep Time (Auto/Man), Sweep Type (Auto/Swept/FFT), Single, Continuous |
| TRACE | Trace 1/2/3 select, Clear/Write, Max Hold, Min Hold, Average + count, Show/Hide |
| DET | Peak, Sample, Average, Avg Type (Power/Log) |
| MEAS | Channel Power + Channel BW, Off |
| SAVE | Save Ref Trace, Show Ref, Clear Ref |
| MKR | Marker 1–4 select, Normal, Delta, Noise, Off |
| PEAK | (acts at once) peak search on the active marker. Its softkeys: Next Peak |
| MKR→ | Mkr→CF, Mkr→Ref Lvl |

PRESET sets `DEFAULTS` and pushes undo. UNDO pops. A knob drag or mouse wheel steps the active parameter by `knobStep`.

- [ ] **Step 1: Write the failing tests:**
  - `parseEntry('14.25', 'GHz', freqParam) === 14.25e9`;
  - `parseEntry('5', null, freqParam) === 5e6`, since frequency defaults to MHz;
  - `parseEntry('-3', 'MHz', spanParam) === null`;
  - an undo round-trip of three changes;
  - every MENUS key matches a hard key, and every `param.key` exists in `DEFAULTS`.
- [ ] **Step 2: Run the tests and check they fail.**
- [ ] **Step 3: Implement `panel.js`.**
- [ ] **Step 4: Run the tests and check they pass.** Run `node --test analyzer/test/panel.test.js`. Expected: PASS.
- [ ] **Step 5: Run the fit check, then commit** with the message "Analyzer: front panel, menus, keypad, knob, preset and undo".

### Task 8: The live analyzer loop

**Files:**
- Modify: `analyzer/src/main.js`

**Interfaces:**
- Consumes: Tasks 2–7, and `attachPlotPointer`, `freqAt`, `boxView` from `lib/analyzer.js`.
- Produces:
  - `state = { tab, s, c, input, connection, sweep: { idx, startedAt, simTimeS }, traces, ref, markers, log }`.
  - `restartSweep()`: clears the in-progress sweep and the max, min and average accumulators, and resets `idx` to 0.
  - `setInputSource(fn: (simTimeS, windowS) => input)`: Tasks 9, 12 and 13 use it to feed signals. `windowS` is the FFT capture length, or 0 for swept. Sources with bursts set each signal's `q` to its on-fraction over `[simTimeS, simTimeS + windowS]`.

**The loop:**
- Each animation frame advances the wall time.
- **Swept:** compute the points between the last and current `idx = floor(frac · POINTS)`, with `frac = elapsed / displaySweepS`. Evaluate signals at `simTimeS`. When the display is capped, simulated time runs at `sweepS / displaySweepS` times the wall clock. Mark that with `// shortcut: compresses scenario time during capped sweeps; upgrade if Watch timing needs to stay wall-clock`.
- **FFT:** whole segments appear at once, one every `2/rbw + FFT_OVERHEAD_S` of display time.
- **Trace modes** combine per point when a point is written. Average uses the running mean over `count` sweeps, in power or dB per `avgType`.
- Any settings change calls `couple`, then `restartSweep`.
- A click or drag on the screen uses the same rules as Peaker. A click sets the center. A box zooms, clamped to `[10 Hz, FREQ_MAX_HZ − FREQ_MIN_HZ]`.
- Notes come from `c.uncal`, `c.capped`, `frontEnd().overload`, and `c.type === 'fft'` during capture.

- [ ] **Step 1: Implement the loop.** Bench signals are stubbed until Task 9: one −20 dBm CW at 1 GHz.
- [ ] **Step 2: Add the `restartSweep` contract test.** Put the accumulator logic in a pure `combine(mode, prev, next, n, avgType)` in `engine.js`. Test in `engine.test.js` that max, min and average handle `prev = null` as a fresh start.
- [ ] **Step 3: Run the tests.** Run `npm test`. Expected: PASS.
- [ ] **Step 4: Check in the browser:**
  - The trace draws left to right.
  - 100 MHz span with 1 MHz RBW: about 1 ms per sweep, so it looks live.
  - 10 MHz span with manual 1 kHz RBW, swept: a 10 s display with the capped note.
  - The same with FFT: fast, with visible segment captures.
  - PRESET mid-sweep restarts cleanly.
  - No console errors.
- [ ] **Step 5: Commit** with the message "Analyzer: progressive sweep, trace modes, click and drag".

### Task 9: Bench tab and signal generator

**Files:**
- Create: `analyzer/src/bench.js`
- Test: `analyzer/test/bench.test.js`
- Modify: `analyzer/index.html` (the generator controls in `lessonRow` when `data-tab=bench`), `analyzer/src/main.js`.

**Interfaces:**
- Produces:
  - `BENCH_DEFAULTS = { tone1: { on: true, freqHz: 1e9, dbm: -20 }, tone2: { on: false, offsetHz: 20e3, dbm: -20 }, carrier: { on: false, freqHz: 1.01e9, dbm: -30, symbolRateHz: 1e6 }, burst: { on: false, freqHz: 0.99e9, dbm: -40, periodS: 4, onS: 0.05 }, dcVolts: 0 }`
  - `benchInput(gen, simTimeS, windowS = 0) → input`. The burst is on when `simTimeS mod periodS < onS`. With `windowS > 0`, it carries `q` = its on-fraction over the window.

- [ ] **Step 1: Write the failing test.** Check that `benchInput` includes tone2 at tone1 + offset, and that the burst is present only inside its on-window.
- [ ] **Step 2: Run it and check it fails.**
- [ ] **Step 3: Implement `bench.js`** and the generator row: number inputs with unit labels, and on/off checkboxes.
- [ ] **Step 4: Run the tests** (expected PASS), then the fit check at 1536×740 on the Bench tab.
- [ ] **Step 5: Commit** with the message "Analyzer: bench signal generator".

### Task 10: Learn mode

**Files:**
- Create: `analyzer/src/lessons.js`
- Test: `analyzer/test/lessons.test.js`
- Modify: `analyzer/src/main.js`

**Interfaces:**
- Produces: `LESSONS: Array<{ id, title, text, keys: HardKey[], setup?: (state) => partialState, done: (state, seen) => boolean, result: string }>`.
  - `seen` is a per-step `Set` of event names that `main.js` records, for example `'overload'`, `'uncal'`, `'det:sample'`, `'det:average'`, `'type:fft'`, `'type:swept'`, `'damage:dc'`.
  - The step's `text` goes through `suite.text`, so glossary terms link.
  - The step's `keys` are passed to `panel.highlight`.
  - When `done` becomes true, the `result` line shows and Next lights up.
  - The URL `?lesson=N` uses `parseLesson` and `writeLesson`.

**Steps, in order.** Each has `setup`, `done` and one or two lines of text, written to the anti-goal: hands-on, no slideshow.

| # | Step | Setup | Done when |
|---|---|---|---|
| 1 | Find the tone | | a marker is within one bin of the tone's peak, after PEAK |
| 2 | Center it | | `abs(center − tone) < span/20` |
| 3 | Zoom in | | span ≤ 1 MHz with the tone in view |
| 4 | Reference level | tone at +5 dBm, ref −20 | the trace peak ≤ ref |
| 5 | Attenuation raises the floor | | manual atten ≥ 30 |
| 6 | Overload | two −5 dBm tones | `seen.has('overload')` and the overload has since cleared |
| 7 | Preamp | tone at −115 dBm | preamp on and the tone ≥ 6 dB above the floor |
| 8 | RBW sets the noise floor | | rbw ≤ the step's starting rbw / 10 |
| 9 | RBW resolves close tones | tone2 on, 20 kHz offset | a dip ≥ 3 dB between the two peaks |
| 10 | Sweep time | | `seen.has('uncal')` |
| 11 | VBW smooths | | vbw ≤ rbw/30. The result line says the noise got smoother and, with the default Peak detector, lower too. It is still the same noise, and step 12 shows that with the Average detector. |
| 12 | Detectors | | `seen` has `det:sample` and `det:average` |
| 13 | Log versus power averaging | | `seen` has `avg:log` and `avg:power` |
| 14 | Catch a burst | burst on | the max-hold trace holds the burst ≥ 10 dB above the floor |
| 15 | Delta and noise markers | | a delta marker and a noise marker are both active |
| 16 | Channel power | carrier on | channel power active and channel BW within 20% of 1.2 × Rs |
| 17 | Swept versus FFT speed | rbw 100 Hz | `seen` has `type:swept` and `type:fft` |
| 18 | FFT hides a weak neighbor | Task 4's test pair | `seen` has both types and a marker on the weak tone in swept |
| 19 | DC on the line | `dcVolts: 15` | connected with the DC block on. A connection without it triggers the damage overlay and retries the step. |
| 20 | Never the HPA output | a two-choice connect dialog: HPA out, coupler sample port | connected to the sample port |
| 21 | Job: wide search | full span, one hidden −90 dBm tone at a random frequency | a marker within 100 kHz of it |
| 22 | Job: CW power measurement | | three marker readings within 0.5 dB, tone ≥ 20 dB above the floor, and neither uncal nor overload while measuring |
| 23 | Job: transponder watch | | a reference trace saved and max hold on. The step then points to the Watch tab. |
| 24 | Job: signal flow | | points to the Station tab |

- [ ] **Step 1: Write the failing tests.** For each lesson, build a minimal state that satisfies `done` and one that doesn't, and assert both. Also assert every `keys` entry is a `MENUS` key, and every `text` is at most 220 characters.
- [ ] **Step 2: Run them and check they fail.**
- [ ] **Step 3: Implement `lessons.js`** and the Learn wiring.
- [ ] **Step 4: Run the tests** (expected PASS), then the fit check. Walk steps 1–5 in the browser.
- [ ] **Step 5: Commit** with the message "Analyzer: hands-on Learn steps".

### Task 11: Station model

**Files:**
- Create: `analyzer/src/station.js`
- Test: `analyzer/test/station.test.js`

**Interfaces:**
- Produces:
  - `CHAIN`, an ordered list of items `{ id, kind: 'source'|'cable'|'component'|'coupler', name, gainDb, freq: { inHz, outHz }, specs: string }`. Its values:

    | Item | Value |
    |---|---|
    | modem IF out | −25 dBm CW at 1.200 GHz |
    | IF cable | −3 dB |
    | upconverter | LO 13.05 GHz, +18 dB → 14.25 GHz |
    | cable | −4 dB |
    | HPA | +60 dB, so +46 dBm at its direct output (damage) |
    | coupler sample port | −40 dB |
    | cable | −2 dB |
    | loop translator | LO 2.3 GHz → 11.95 GHz, −50 dB |
    | cable | −2 dB |
    | LNA inject coupler | −30 dB |
    | LNA | +55 dB, NF 1 dB, output noise −118 dBm/Hz |
    | Rx cable | −10 dB |
    | downconverter | LO 10.75 GHz → 1.200 GHz, +15 dB |
    | IF cable | −3 dB |
    | modem IF in | |

    The values close the loop near −25 dBm. The builder may tune any of them by ±3 dB, but `expectedLevels` must still add up.
  - `TEST_POINTS`: `{ id, itemId, where: 'in'|'out'|'cableEnd', danger?: 'hpa' }` for each item's input, output and the far end of each cable.
  - `expectedLevels(caseObj) → Map<pointId, dbm>`.
  - `makeCase(template, rand) → caseObj = { id, faults: Fault[], lnaType: 'dcOverCoax'|'separate', showExpected: boolean }`.
  - `Fault = { itemId, kind: 'cableLoss'|'connector'|'lowGain', db }`. The `connector` kind is intermittent: its extra loss jumps between 0 and `db`, changing every 1.5–4 s of simulation time.
  - `connect(caseObj, pointId, { dcBlock }, simTimeS) → { input, damage: null | { cause, text } }`.
    - The input is a CW at that point's level and frequency, plus `extNoiseDbmHz` after the LNA.
    - `dcVolts = 15` on the Rx cable's points when `lnaType === 'dcOverCoax'`.
    - The DC block costs 0.5 dB.
    - `damage` comes from `checkInput`.
  - `checkAnswer(caseObj, pickedItemIds) → { correct: string[], wrong: string[], hint: string | null, done: boolean }`. The hint names the first test-point pair whose readings disagree, for example "Compare the upconverter's output with the far end of its cable."
  - `CASES`: 6 templates.

    | Case | Expected column | Fault | LNA type |
    |---|---|---|---|
    | 1 | shown | IF cable loss of 6–10 dB | |
    | 2 | shown | upconverter low gain of 8–12 dB | |
    | 3 | shown | intermittent connector at the translator input | |
    | 4 | hidden | Rx cable loss | DC over coax |
    | 5 | hidden | LNA low gain | separate |
    | 6 | hidden | two faults from the above | random |

- [ ] **Step 1: Write the failing tests:**
  - With no faults, `expectedLevels` adds up along the chain, and modem IF in = modem IF out ± 3 dB.
  - Each fault kind changes readings at its own point and every point downstream, never upstream. For the connector, check over 20 simulated seconds.
  - Connecting at the HPA output damages the analyzer.
  - Connecting on the Rx cable with `dcOverCoax` and no block damages it. With a block, the reading is the expected level − 0.5.
  - With a `separate` LNA, no block is needed.
  - `checkAnswer` gets right and wrong picks right, and `done` is true only when every fault is named.
- [ ] **Step 2: Run them and check they fail.**
- [ ] **Step 3: Implement `station.js`.**
- [ ] **Step 4: Run the tests and check they pass.** Run `node --test analyzer/test/station.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** with the message "Analyzer: loopback station model, faults and damage".

### Task 12: Station tab

**Files:**
- Modify: `analyzer/index.html` (`stationBar` SVG and the log and case row), `analyzer/src/main.js`

**Interfaces:**
- Consumes: Task 11, and `setInputSource` from Task 8.

- [ ] **Step 1: Build the diagram** from `CHAIN` and `TEST_POINTS`, as inline SVG laid out like the station mockup (layout A).
  - Test points are buttons with `aria-label`s.
  - The HPA's direct output is red with ⚠.
  - Hovering over or tapping a component shows its `specs`, including the LNA type.
  - A "DC block" checkbox sits beside the probe.
  - Clicking a point calls `connect`. When `damage` is set, show the damage overlay: what would have happened, one line on why, and an "OK" button that presets the instrument and keeps the log.
- [ ] **Step 2: Build the case row.**
  - It holds a case picker (1–6), a "New variant" button, the case text, and the log table: Point, Read, Expected (shown only if `showExpected`).
  - "Log reading" copies the active marker's value. If no marker is on, it runs peak search first.
  - The fault pick-list and Check button call `checkAnswer`.
- [ ] **Step 3: Check in the browser.** Run the fit check at 1536×740 on the Station tab. Work case 1 to done, trigger both damage causes once, and check the log survives. No console errors.
- [ ] **Step 4: Commit** with the message "Analyzer: Station tab".

### Task 13: Watch model and tab

**Files:**
- Create: `analyzer/src/watch.js`
- Test: `analyzer/test/watch.test.js`
- Modify: `analyzer/src/main.js`, `analyzer/index.html`

**Interfaces:**
- Produces:
  - `TRANSPONDER`: center 1168 MHz, an L-band monitor port, 36 MHz wide, a floor of `extNoiseDbmHz = −135`, and 5 carriers at 1, 2, 4, 6 and 8 Msym/s with levels −50 to −40 dBm, non-overlapping.
  - `makeTimeline(rand, durationS = 180) → Event[]` gives 3–4 events at distinct times ≥ 20 s apart.
    - `Event = { type: 'drop'|'slip'|'new'|'burst', atS, carrierId?, db?, durS? }`.
    - A slip is 3–6 dB. A burst lasts 0.05–0.3 s and repeats every 15–30 s from `atS`.
  - `watchInput(timeline, simTimeS) → input`
  - `checkReport(timeline, picks: { type, approxS }[]) → { matched, missed, extra }`. A pick matches the same type within ±20 s.

- [ ] **Step 1: Write the failing tests:**
  - Timelines are seeded and repeatable.
  - Each event type changes `watchInput` only from `atS` on.
  - A burst is present only in its on-windows.
  - `checkReport` matches within ±20 s and flags extras.
- [ ] **Step 2: Run them and check they fail.**
- [ ] **Step 3: Implement `watch.js`** and the Watch tab. The case row holds a start and restart control, an elapsed timer, the event pick-list with times, and Check. The reveal shows the true timeline.
- [ ] **Step 4: Run the tests** (expected PASS), then the fit check. Run one timeline in the browser.
- [ ] **Step 5: Commit** with the message "Analyzer: transponder Watch tab".

### Task 14: About panel, glossary, phone layout, docs

**Files:**
- Modify:
  - `analyzer/index.html`: the `aboutDialog` content and the phone media query.
  - `lib/suite.js` TERMS: add VBW, Span, Reference level, Attenuation, Preamp, Detector, Sweep time, FFT analysis, Max hold, Marker, Noise marker, Channel power, DC block, Coupler, DANL, UNCAL, Overload.
  - `README.md`, `docs/ROADMAP.md`.

- [ ] **Step 1: Write the About panel's three lists in plain words.**
  - **Modeled:**
    - the RBW filter shape and noise;
    - VBW and detectors;
    - attenuation, preamp and overload;
    - swept and FFT timing;
    - FFT dynamic range;
    - input damage.
  - **Simplified:**
    - equations rather than real signal processing;
    - one Gaussian filter shape;
    - the 10 s display cap, during which scenario time runs faster;
    - no frequency shift from sweeping too fast;
    - no internal spurs, residuals or phase noise;
    - no temperature drift;
    - FFT smearing of changing signals is approximated.
  - **Real analyzers also have:**
    - other detectors (normal, negative peak, quasi-peak);
    - real-time and zero-span modes;
    - tracking generators;
    - demodulation.
  - Also: input ratings vary, so check your instrument's label.
- [ ] **Step 2: Add the TERMS.** Each definition is one sentence, for the new audience. Run `npm test`. Expected: PASS, because the suite test checks the term pattern compiles.
- [ ] **Step 3: Phone layout** (≤ 720 px):
  - The lesson becomes a collapsible bar at the top.
  - The softkeys become a horizontal scroll row under the screen.
  - Then the hard keys and keypad.
  - The keypad entry line sits above the keypad, so the edited value is never covered.
  - Check at 390×844 with touch emulation (Review Focus item 5).
- [ ] **Step 4: Update the docs.**
  - **README:** add the lab as #1 with its live link, renumber, and add a "Spectrum Analyzer Lab limits" paragraph mirroring the About panel.
  - **ROADMAP:** add the lab row as Live, and note part 3 (the audience rework of all labs) as next.
- [ ] **Step 5: Run the final verification:**
  - `npm test`, all pass;
  - `npx vite build`, no errors;
  - the fit check on every tab at 1536×740;
  - phone check at 390×844;
  - no console errors on any tab;
  - Peaker still shows "Lab 2 of 7", and its analyzer still works.
- [ ] **Step 6: Commit** with the message "Analyzer: About panel, glossary terms, phone layout, docs".
