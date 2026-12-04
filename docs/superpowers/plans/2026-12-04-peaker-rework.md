# Peaker Rework Implementation Plan (part 3, piece 2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Peaker opens on a 14-step Learn tab built on a fixed scenario, keeps today's page as a Pointing tab with four Experiments, joins the concept walk, and runs on a Learn engine shared with the Spectrum Analyzer Lab.

**Architecture:** The analyzer's step runner moves to `lib/learn.js` (`mountLearn`, `lessonFromSearch`, `tabFromSearch`). The lab passes in its steps and hooks: apply a setup, take and restore a snapshot, begin a step, and build the view a step's `done()` sees. Peaker's steps live in `peaker/src/lessons.js` as data: a declarative `setup`, a pure `done(view, seen)`, a `show` list of page rows, and concept tags. `peaker/src/scenario.js` holds the bundled Learn scenario (two satellites' elements, Denver, a frozen start time, the fixed pointing errors), so Learn never reads the catalog or the network. Page rows carry `data-row` names. In Learn, a row is visible only once a step up to the current one lists it.

**Tech Stack:** Vanilla JS ES modules, Vite, `node --test`, `satellite.js`. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-04-peaker-rework-design.md` (umbrella: `docs/superpowers/specs/2026-12-03-part3-audience-rework-design.md`).

## Global Constraints

- Work on branch `auto/peaker`. Do not switch branches and do not push.
- No network in Learn or in tests. Learn never calls `freshElements`, never reads `sats.json`, `beacons.json` or `transponders.json`, and never uses geolocation or the wall clock for its geometry. Tests and reviewers never contact CelesTrak, SatNOGS or the Frequency Plan Satellites site.
- Learner text rules, from `lib/learner-text.js` and the writing standard: no semicolons, always "the noise floor" (never "the floor" or "the noise" alone), say where on the page each element is, and repeat the noun instead of "it". Every step's What's happening, Do and What happened is at most 600 characters. The controller's browser walk checks that every step fits Peaker's lesson panel with no scrollbar.
- A Learn step never shows a control or readout before the step that explains it (spec anti-goal). Range, Doppler, the ITU-R S.580 envelope and the Satellite section stay hidden for all of Learn.
- Steps 12 to 14 set Simulation speed to 600× in their own setup (stand-in's note), so a learner who slowed the clock earlier still sees Fixed dish would read fall.
- The analyzer must behave exactly as before. Its tests pass with no edits at all.
- The Pointing tab's controls stay as they are for experts. Only additions (Predicted Az and El rows, one-line notes, the intro note) and the Experiments text change.
- Files on this branch may have CRLF line endings. Keep each file's existing endings.
- `npm test` is the whole suite. It passes 523 tests before this plan.
- Commit messages end with these two lines:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  `Claude-Session: https://claude.ai/code/session_01WSfxwHokgJsYvHMGSZ6C6M`
  Write the message to a scratch file outside the repo and run `git commit -F <file>`. PowerShell here-strings on standard input fail.

## Review Focus

1. The catalog fetch fails or is slow: Learn still opens at once and every step works, and only the Pointing tab shows the "Could not load satellite data" banner. Pinned by Task 2's scenario test (no data-file reads) and its browser check.
2. A learner changes the dish, Center, speed or Program track in one step, then goes Next, Back, or opens `?lesson=12` directly: the step still opens on its own satellite, dish, Center, speed and pointing. Pinned by Task 2's `fullSetup` test.
3. Learn → Pointing → Learn in the middle of a step: Pointing shows its own satellite and station (not Denver and Galaxy 13 left over from Learn), and Learn reopens the step from its setup with no Learn bias left on Pointing's Azimuth readout. **Pointing keeps its whole state across tab switches (stand-in ruling 9):** peak on Pointing, go to Learn, come back, and Azimuth, Elevation and Beacon level are unchanged. Browser check in Task 2.
4. Arrow keys pressed before step 3 teaches jogging: the dish must not move. Browser check in Task 2.
5. `?tab=pointing&lesson=9`, `?lesson=nope`, `?lesson=99` and `?tab=bogus`: the right tab opens, and Learn falls back to step 1 or keeps the given step. Pinned by Task 1's `lib/learn.test.js`.

---

### Task 1: Move the Learn engine into `lib/learn.js` and switch the analyzer

This task stands alone and gates all Peaker work. It is done only when the analyzer's tests pass unchanged **and** the controller's browser check below passes. The implementer does not run the browser check. The controller runs it before Task 2 starts.

**Files:**
- Create: `lib/learn.js`
- Create: `lib/learn.test.js`
- Modify: `analyzer/src/learn.js` (re-export from lib, keep `TABS`, `restartPlan`, `sweepEvents`, `floorCheck`)
- Modify: `analyzer/src/main.js:229-298` (Learn section) and the `learn.i` / `learn.snap` uses in `show`, `onChange`, `onAction`, `advance`, `draw`

**Interfaces:**
- Produces, in `lib/learn.js`:
  - `lessonFromSearch(search: string, steps: {id}[]): number`, moved unchanged from `analyzer/src/learn.js`.
  - `tabFromSearch(search: string, tabs: string[]): string`. Returns `?tab=` when it is in `tabs`, else `tabs[0]`.
  - `mountLearn(opts): Learn`, where `opts` is
    `{ steps, text(el, s), $ = (id) => document.getElementById(id), write = writeLesson, active(): boolean, opening?(i), apply(setup, visit: number), snapshot(): any, restore(snap), begin(step), view(): object, openTab(tab: string), hinting?(): boolean }`
    and `Learn` is `{ open(i), restart(), render(), check(seen: Set<string>), readonly i, readonly done, readonly snap, readonly step }`.
  - The runner owns `i`, `prev`, `visits`, `done` and `snap`, the Restart, Back and Next buttons (`lRestart`, `lBack`, `lNext`), and rendering into `lTitle`, `lWhat`, `lDo`, `lAfter`, `lAfterBox`, `lFoot`.
  - `open(i)`: `opening?.(i)`. Then the setup is `step.setup`, or else the nearest earlier step's setup unless the previous step opened was `i - 1`. If there is a setup, `apply(setup, ++visits)`. Then `snap = snapshot()`, `write(i)`, `done = false`, `begin(step)`, `render()`.
  - `restart()`: `restore(snap)`, `done = false`, `begin(step)`, `render()`.
  - `render()` is today's `renderStep`. The foot shows, in this order: the `Open the X tab` button (calls `openTab`) once done with `step.tab`, the `step.see` link once done, `step.hint` while not done and `hinting()` is true, or `step.progress(view())`.
  - `check(seen)`: when `active()` is true and the step is not done, sets done and renders if `step.done(view(), seen)`.
- Analyzer keeps: `analyzer/src/learn.js` exports `lessonFromSearch` (re-exported from lib), `TABS`, `tabFromSearch = (search) => tabFromSearch(search, TABS)` from lib, `restartPlan`, `sweepEvents`, `floorCheck`. In `main.js`, the lab-only Learn fields stay in `const learn = { readings: [], hint: false, sweptS: 0, frozenAvgSweeps: [0, 0, 0] }`, and the runner is `const lesson = mountLearn({...})`.

- [ ] **Step 1: Write the failing tests** in `lib/learn.test.js`. Use a fake `$` that returns one plain object per id (`textContent`, `hidden`, `disabled`, `classList.toggle`, `replaceChildren`, `append`, `addEventListener` storing the handler) and `write: () => {}`.

```js
test('tabFromSearch picks a listed tab, else the first', () => {
  const tabs = ['learn', 'pointing'];
  assert.equal(tabFromSearch('?tab=pointing&lesson=9', tabs), 'pointing');
  for (const bad of ['', '?lesson=3', '?tab=bogus', '?tab=']) assert.equal(tabFromSearch(bad, tabs), 'learn', bad);
});
test('lessonFromSearch takes an id or a number, else step 1', () => {
  const steps = [{ id: 'a' }, { id: 'b' }];
  assert.deepEqual(['?lesson=b', '?lesson=2', '?lesson=nope', '?lesson=99', ''].map((q) => lessonFromSearch(q, steps)), [1, 1, 0, 0, 0]);
});
test('a jump applies the nearest earlier setup, and Next does not', () => {
  // steps: 0 has setup A, 1 has none, 2 has setup C
  // open(1) from a fresh mount applies A, open(0) then open(1) applies A only once (for step 0)
});
test('done is set once by check, and only while active', () => { /* active false: no done; true: done and lAfterBox shown */ });
test('restart restores the snapshot and clears done', () => { /* restore called with the snapshot taken at open */ });
```

Write the bodies of the last three with call logs (`applied`, `restored`) and assert the logs and `learn.done`.

- [ ] **Step 2: Run** `node --test lib/learn.test.js`. Expected: FAIL, `lib/learn.js` does not exist.

- [ ] **Step 3: Implement `lib/learn.js`** by moving `learn`'s runner fields, `openStep`, `restartStep`, `tabButton`, `renderStep`, `checkStep` and the three button listeners out of `analyzer/src/main.js` into `mountLearn`. Head the file with a one-line comment saying it is the step runner shared by every lab's Learn tab.

- [ ] **Step 4: Switch the analyzer.** In `analyzer/src/main.js`, mount the runner where the Learn section is today, with these hooks: `opening` = `panel.clearUndo('learn')`. `apply` = today's setup branch (`onChange({ ...DEFAULTS, ...p.s })`, `lgen = mergeGen(...)`). `snapshot` = `{ s: state.s, gen: structuredClone(lgen), start: state.c }`. `restore` = today's `restartStep` body without `beginStep`. `begin` = today's `beginStep` body without `renderStep`, also resetting `learn`'s lab-only fields. `view` = today's `lessonView` with `start: lesson.snap.start`. `openTab` = `show`. `hinting` = `() => learn.hint`. `active` = `() => state.tab === 'learn'`. Replace `learn.i` with `lesson.i`, `LESSONS[learn.i]` with `lesson.step`, and `renderStep()` with `lesson.render()`. Startup calls `lesson.open(lessonFromSearch(...))`. Change `analyzer/src/learn.js` as in Interfaces.

- [ ] **Step 5: Run** `npm test`. Expected: PASS, 523 + the new `lib/learn.test.js` tests, with no edit to any file in `analyzer/test/`.

- [ ] **Step 6: Commit** `lib/learn.js lib/learn.test.js analyzer/src/learn.js analyzer/src/main.js` as "refactor(lib): move the Learn step runner into lib/learn.js".

- [ ] **Step 7 (controller): Browser gate.** Run `npm run dev` and open `/analyzer/`. Check that:
  - step 1 opens with the tone on screen, and its done check passes as before;
  - `?lesson=overload` shows the Mixer Lab link once done;
  - `?lesson=fftspeed` shows its progress line;
  - `?lesson=cw` shows the reading counter and the hint after an overloaded PEAK;
  - Restart can be undone with UNDO, Back and Next work, and the Next button turns green when done;
  - `?lesson=watch`, once done, shows "Open the Watch tab", and the button opens Watch;
  - the Station tab opens and runs case 1, and the Watch tab runs;
  - `?tab=station` and `?tab=watch` reopen that tab on refresh, and the lesson number stays in the address.

  Any difference from `main` is a failure, and Task 2 does not start.

---

### Task 2: Learn scenario, tab shell, page rows, and step 1

**Files:**
- Create: `peaker/src/scenario.js`, `peaker/src/lessons.js`, `peaker/test/scenario.test.js`, `peaker/test/lessons.test.js`
- Modify: `peaker/src/main.js`, `peaker/index.html`, `peaker/src/display.js:387` (`drawPattern`) and `:445` (`drawMotion`)

**Interfaces:**
- Consumes: `mountLearn`, `lessonFromSearch`, `tabFromSearch` from Task 1.
- Produces, in `peaker/src/scenario.js` (pure, no DOM, no fetch):
  - `LEARN_SATS = { g16: { omm, beacon }, g13: { omm, beacon } }`. Each `omm` is the full object for NORAD 29236 (Galaxy 16) and 27954 (Galaxy 13 / Horizons 1), copied field for field from today's `public/data/sats.json` row. `beacon` is `{ freqMHz: 11701, pol: 'V', beam: 'Conus', label: '11701.000 MHz', source: 'Frequency Plan Satellites', url: null }` for g16, and the same with `11700.5` and `'North America'` for g13.
  - `LEARN_STATION = { lat: 39.7392, lon: -104.9903, altM: 1609 }` (Denver), `LEARN_DISH_M = 2.4`, `LEARN_START = Date.parse('2026-11-21T18:00:00Z')`.
  - `LEARN_MISPOINT = { azSky: 3, el: 2 }`, the step-start error, in degrees on the sky.
  - `LEARN_BIAS = { azSky: 0.3, el: -0.25 }`, the residual of about 0.4° that Go to predicted leaves.
  - `LEARN_NEW_MISPOINT = { azSky: 1.2, el: -0.9 }`, what New mispoint does in Learn.
  - `offsetPoint(look, { azSky, el }): { az, el }`. Azimuth moves by `azSky / cos(el)`.
- Produces, in `peaker/src/lessons.js`:
  - `STEPS: Step[]` with `Step = { id, title, what, do, after, setup, done(view, seen): boolean, show: string[], introduces: string[], uses: string[], tab? }`.
  - `setup = { sat: 'g16'|'g13', point: 'mispoint'|'predicted'|'exact'|'sidelobe', centerMHz?, rate?: 1|600, jog?: { mode: 'hold'|'step', step?: number }, program?: boolean, fixedRef?: boolean }`.
  - `fullSetup(setup)` fills the defaults: `centerMHz` = that satellite's beacon, `rate: 1`, `jog: { mode: 'hold', step: 0.1 }`, `program: false`, `fixedRef: false`, `dishM: 2.4`.
  - `shownRows(steps, i): Set<string>`, the union of `show` for steps `0..i`.
  - `NEVER_IN_LEARN: string[]`, the rows no step may show.
- The view a step's `done` sees, built in `main.js` every frame (all angles in degrees, levels in dBm):
  `{ centerHz, rate, simS, satMoveDeg, jogMode, jogStep, azRead, elRead, start: { azRead, elRead }, diameterM, cnDb, levelDbm, expectedDbm, lobe, fixedDb, fixedLossDb, fixedDropDb, program, ctlKind, cycles, waiting }`.
  - `azRead` and `elRead` are the Azimuth and Elevation readouts (true pointing minus the Learn bias).
  - `simS` is the simulated seconds since the step opened. `satMoveDeg` is the largest off-axis angle between the satellite now and the satellite at step open.
  - `fixedLossDb` is Beacon level minus Fixed dish would read, or 0 when there is no fixed reading.
  - `fixedDropDb` is the peak gain minus the fixed dish's gain, noise-free, or 0 when there is no fixed reference.
  - `cycles` and `waiting` come from the step-track controller, and are 0 and false otherwise.
- Events in `seen`, added only while the tab is Learn: `jog`, `goPredicted`, `reveal`, `goSideLobe`, `mispoint`, `peaked` (an Auto-peak run that ends clean), and `dish:<metres>`.
- Row names (`data-row` in `index.html`), with the step that first shows each one:

| Step | Rows it shows |
|---|---|
| 1 | `spectrum`, `center`, `span`, `rbw`, `avg` |
| 2 | `rate`, `motion` (plot and the satellite-dot note) |
| 3 | `azel`, `predicted`, `jog` (pad, mode buttons, Jog speed, Step size, arrow-keys note) |
| 4 | `goPredicted`, `level` (big number and dock level), `cn` |
| 5 | `dish`, `band`, `beacon`, `gain` |
| 6 | `beamwidth`, `beam` (circle on the motion plot and its note) |
| 7 | `expected`, `offset`, `reveal` |
| 9 | `lobe`, `sideLobe`, `status`, `pattern` (plot, envelope off) |
| 11 | `mispoint`, `autoPeak`, `scanPattern`, `trackSettings` (interval, time per point, cycle note), `stages` |
| 12 | `fixed`, `advice` |
| 13 | `program` |
| 14 | `stepTrack`, `nextCycle`, `history` |

  `NEVER_IN_LEARN = ['experiments', 'pointingIntro', 'satellite', 'station', 'beaconSource', 'modelWarn', 'sources', 'waterfall', 'hold', 'recenter', 'review', 'range', 'doppler', 'patternNote']`. The `azel` row includes the dock's Az and El, `autoPeak` includes the dock's Auto-peak, and `review` includes the dock's Pause.

- [ ] **Step 1: Write the failing tests.**

`peaker/test/scenario.test.js`, using `look`, `makeSatrec`, `dailyMotion` from `orbit.js`, the gain and beamwidth functions from `antenna.js`, and `receivedDbm`, `noiseDbm`, `systemTempK`, `beaconEirpDbw` from `link.js`:
```js
test('both Learn satellites are well up from Denver at the frozen start', ...)      // el > 20 for g16 and g13
test('the Learn mispoint hides the beacon under the noise floor', ...)              // at offsetPoint(look, LEARN_MISPOINT), carrier < noiseDbm(T, 10e3)
test('Go to predicted leaves about 0.4°, a few dB down', ...)                       // offAxis of LEARN_BIAS in 0.35..0.45, loss 2..6 dB
test('Learn New mispoint is inside the Auto-peak search', ...)                      // offAxis >= 2 beamwidths and < 5 beamwidths
test('Galaxy 16 stays put and Galaxy 13 swings far past the beam', ...)             // g16 moves < 0.1° over 2 h, g13 dailyMotion peakDeg > beamwidth
test('a fixed dish on Galaxy 13 loses 1 dB within one simulated hour', ...)        // fixed at look(LEARN_START), loss >= 1 dB at some t <= +3600 s
test('the scenario carries its own elements and reads no data file', ...)           // readFileSync(scenario.js) has no 'fetch' and no 'data/'
```

`peaker/test/lessons.test.js`:
```js
test('fullSetup fills every default', () => {
  assert.deepEqual(fullSetup({ sat: 'g13', point: 'exact' }),
    { sat: 'g13', point: 'exact', centerMHz: 11700.5, rate: 1, jog: { mode: 'hold', step: 0.1 }, program: false, fixedRef: false, dishM: 2.4 });
});
test('rows add up step by step', ...)                     // shownRows(STEPS, 0) has 'center', lacks 'azel'
test('every row a step shows exists on the page, and no step shows a never-row', ...)  // index.html has data-row="<name>" for every show entry and every NEVER_IN_LEARN entry
test('every step has a setup, three texts within 600 characters, and clean learner text', ...)  // learnerTextFaults(...) is []
test('step 1 passes at 11701 MHz and not at 11690', () => {
  const s = STEPS[0];
  assert.equal(s.done({ centerHz: 11701e6 }, new Set()), true);
  assert.equal(s.done({ centerHz: 11690e6 }, new Set()), false);
});
```

- [ ] **Step 2: Run** `node --test peaker/test/scenario.test.js peaker/test/lessons.test.js`. Expected: FAIL, the modules do not exist.

- [ ] **Step 3: Write `scenario.js` and `lessons.js`** with step 1 only:
  - id `beacon`, title "A beacon you cannot see";
  - setup `{ sat: 'g16', point: 'mispoint', centerMHz: 11690 }`;
  - done `Math.abs(v.centerHz - 11701e6) <= 1e3`;
  - show as in the table;
  - introduces `['beacon']`, uses `['noise-floor', 'center-frequency', 'span', 'rbw', 'trace-average']`.

  The text introduces the beacon, says only the noise floor shows, and names Span, RBW and Average as the lab 1 controls they are. If a scenario test fails on a pinned value, change only that value, keep the test's intent, and record a ruling in the commit message.

- [ ] **Step 4: Run** the two test files. Expected: PASS, except "every row a step shows exists on the page", which passes after Step 5.

- [ ] **Step 5: Build the shell in `index.html`.**
  - Add header tabs `tab-learn` and `tab-pointing` with `aria-pressed`, and `body data-tab="learn"`.
  - Add a full-width `#lessonRow` between the header and `main` holding the analyzer's `#learnBox` markup (same ids), shown only on Learn.
  - Give every row in the table and in `NEVER_IN_LEARN` its `data-row`. Split today's motion note into the dot note (`motion`) and the circle note (`beam`).
  - Add the CSS `body[data-tab=learn] [data-row]:not(.shown) { display:none !important; }`.
  - Set the lesson row's height so the longest step fits at 1280 px wide. On phone width it stacks above the columns at `height:auto`.

- [ ] **Step 6: Wire Learn in `main.js`.**
  - `start()` mounts Learn from the scenario first and loads the catalog in the background. A catalog failure only affects Pointing.
  - `applySetup(fullSetup(setup))` sets the following, all without `freshElements`: the satellite through `applyOmm` and the scenario beacon (`S.data` empty, so no transponder blocks), `LEARN_STATION`, the dish, Center (span 1 MHz, RBW Auto, Average 4, Max hold off), and `S.timeOffsetMs = LEARN_START - Date.now()` (not paused). It also sets the speed, Program track, the jog mode and step, `S.bias = LEARN_BIAS`, the pointing (`mispoint`: `offsetPoint(look, LEARN_MISPOINT)`, `predicted`: `offsetPoint(look, LEARN_BIAS)`, `exact`: the look angles, `sidelobe`: elevation plus `firstSideLobe(dish, f).offDeg`), and `S.fixedRef` = the current pointing when `fixedRef` is set. It stops any controller and clears reveal, history and the run.
  - Hooks: `apply` = `applySetup`. `snapshot` returns the setup. `restore` re-applies the snapshot. `begin` clears `seen`, records `start` and the step-open sim time and look, and sets `.shown` on the rows in `shownRows`. `openTab` = `show`. `active` = tab is Learn.
  - In Learn, the Azimuth and Elevation readouts subtract `S.bias`, and Go to predicted targets `offsetPoint(look, S.bias)`. New mispoint uses `LEARN_NEW_MISPOINT` instead of a random offset. Arrow keys do nothing until the `jog` row is shown. `renderGuide` runs only on Pointing. On Pointing `S.bias` is `{ azSky: 0, el: 0 }`.
  - `drawPattern` gets `envelope = true` and `drawMotion` gets `showBeam = true`. Learn passes `envelope: false` always and `showBeam: false` until the `beam` row shows.
  - `show(tab)`: leaving Pointing saves Pointing's **whole** state, and entering Pointing restores it **without re-mispointing and without refetching** (stand-in ruling 9). The saved state covers:
    - the satellite and its elements, the station, dish, band and beacon;
    - the pointing (az and el), the sim time offset and speed;
    - Center, Span, RBW, Average and Max hold, the jog mode and speed;
    - the track settings, Program track, the fixed reference (`fixedRef`) and the pointing history.

    A controller still running when the learner leaves Pointing may be stopped, and its status line then says "Stopped when you left Pointing." `selectSatellite` and `defaultSatellite()` run only on the first visit to Pointing (`CITIES[0]`, 2.4 m). Entering Learn calls `lesson.open(lesson.i)`. The address is `writeLesson(lesson.i, tab === 'learn' ? {} : { tab })`.
  - Startup: `tabFromSearch(location.search, ['learn', 'pointing'])` and `lessonFromSearch`, read before the first `open`.

- [ ] **Step 7: Run** `npm test`. Expected: PASS.

- [ ] **Step 8: Commit** as "feat(peaker): Learn tab shell on a fixed scenario, with step 1".

- [ ] **Step 9 (controller): Browser check.** Check each item:
  - Learn step 1 shows only the rows in the table, and the beacon appears at Center 11701.
  - The Pointing tab looks as it does on `main`.
  - Review Focus 1: block `celestrak.org` and `/data/*.json`, then reload. Learn works and Pointing shows the banner.
  - Review Focus 3 and 4.
  - Phone width 390 px: the lesson row and the dock do not overlap.

---

### Task 3: Steps 2 to 7, and the Predicted Az and El rows

**Files:**
- Modify: `peaker/src/lessons.js`, `peaker/src/main.js` (Predicted rows, the `dish:` and `reveal` events), `peaker/index.html` (Predicted rows under Elevation in the Pointing readout, `data-row="predicted"`), `peaker/test/lessons.test.js`

**Interfaces:**
- Consumes: `STEPS`, the view and the events from Task 2.
- Produces: steps 2 to 7, exactly as below. "Prev." is shorthand for the matching `start` field.

| # | id | setup | done(view, seen) | introduces | uses |
|---|---|---|---|---|---|
| 2 | `geo` | `{ sat:'g16', point:'mispoint' }` | `rate === 600 && simS >= 7200 && satMoveDeg < 0.1` | geostationary-orbit | satellite-relay, beacon |
| 3 | `angles` | `{ sat:'g16', point:'mispoint' }` | `jogMode === 'step' && jogStep === 2 && \|wrap180(azRead − prev.azRead)\| >= 1.9` | look-angles | geostationary-orbit |
| 4 | `predicted` | `{ sat:'g16', point:'mispoint' }` | `seen.has('goPredicted') && cnDb >= 6` | (none) | look-angles, beacon, noise-floor, cn, rbw |
| 5 | `gain` | `{ sat:'g16', point:'exact' }` | `seen.has('dish:1.2') && diameterM === 2.4` | antenna-gain | beacon, look-angles |
| 6 | `beam` | `{ sat:'g16', point:'exact', jog:{ mode:'step', step:0.05 } }` | `levelDbm <= expectedDbm − 3 && \|azRead − prev.azRead\| < 0.001 && elRead !== prev.elRead` | beamwidth, main-lobe | antenna-gain, look-angles, beacon |
| 7 | `loss` | `{ sat:'g16', point:'predicted' }` | `seen.has('reveal')` | pointing-loss | main-lobe, beamwidth, beacon, look-angles |

Stand-in ruling 3, text:
- **Step 7's What's happening** says in plain words that Azimuth and Elevation match Predicted Az and Predicted El, yet the beacon is still a few dB down, because the mount itself is about 0.4° off. That is why the lab has Reveal offset, and why we peak.
- **Steps 5, 6 and 12 to 14** use `point:'exact'`, so their readouts differ from Predicted by the bias (0.3° az and −0.25° el). Step 5's What's happening says why the readouts no longer match Predicted.

Text requirements from the spec, which the implementer writes:
- Step 2 introduces the geostationary orbit and has the learner set Simulation speed to 600×. The text says the satellite dot in Daily satellite motion stays put.
- Step 3 says what azimuth and elevation are, where the Predicted rows are, and what Step and Hold to move do.
- Step 4 explains Beacon level (what it measures, and why it is steadier than the trace) and "C/N in 3 kHz" (C/N is from lab 1, and 3 kHz is the tracking receiver's own narrow filter, separate from the analyzer's RBW).
- Step 5's What's happening says the dish is pointed exactly at the satellite, and why: with the 0.4° error left, the widening beam would hide half the change. The learner sets 1.2 m, watches Peak gain and the beacon fall about 6 dB, then sets 2.4 m.
- Step 6's setup points exactly. The text says the 3 dB drop comes at **half** the 3 dB beamwidth, about 0.35°, and that an azimuth step moves the beam only about cos(elevation) as far, which is why the step uses elevation.
- Step 7 explains Expected on-axis in plain words, with no link-budget terms, and says Reveal offset is a lab-only view.

- [ ] **Step 1: Write the failing tests**, one per step, each with one passing and one failing view. For example:

```js
test('step 2 needs 600× for two simulated hours with the satellite still', () => {
  const d = by('geo').done;
  assert.equal(d({ rate: 600, simS: 7200, satMoveDeg: 0.02 }, new Set()), true);
  assert.equal(d({ rate: 60, simS: 7200, satMoveDeg: 0.02 }, new Set()), false);
});
test('step 6 passes on an elevation-only 3 dB drop', () => {
  const v = { levelDbm: -103, expectedDbm: -100, azRead: 200, elRead: 40.35, start: { azRead: 200, elRead: 40 } };
  assert.equal(by('beam').done(v, new Set()), true);
  assert.equal(by('beam').done({ ...v, azRead: 200.1 }, new Set()), false);
});
test('steps 2 to 7 open on the pinned setups', () => {
  assert.deepEqual(STEPS.slice(1, 7).map((s) => [s.id, s.setup.point, s.setup.jog?.step ?? null]),
    [['geo', 'mispoint', null], ['angles', 'mispoint', null], ['predicted', 'mispoint', null], ['gain', 'exact', null], ['beam', 'exact', 0.05], ['loss', 'predicted', null]]);
});
```

- [ ] **Step 2: Run** `node --test peaker/test/lessons.test.js`. Expected: FAIL.
- [ ] **Step 3: Add steps 2 to 7**, the Predicted rows (from the same `look` as Go to predicted, shown on both tabs), and the `dish:<m>` event on a dish change in Learn.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** as "feat(peaker): Learn steps 2 to 7".
- [ ] **Step 6 (controller): Browser walk** of steps 1 to 7. Each step passes when done as its text says. Each step fits the lesson panel at 1280×800 with What happened shown. No row appears before its step.

---

### Task 4: Steps 8 to 14

**Files:**
- Modify: `peaker/src/lessons.js`, `peaker/src/main.js` (the `peaked`, `goSideLobe` and `mispoint` events, `cycles` and `waiting` in the view), `peaker/test/lessons.test.js`

**Interfaces:**
- Consumes: as Task 3. `lobeCheck` strings from `guide.js`: `'main lobe'` and `'side lobe or far off'`.
- Produces: steps 8 to 14. Step 14 has `tab: 'pointing'`.

| # | id | setup | done(view, seen) | introduces | uses |
|---|---|---|---|---|---|
| 8 | `peak` | `{ sat:'g16', point:'predicted', jog:{ mode:'step', step:0.05 } }` | `seen.has('jog') && !ctlKind && levelDbm >= expectedDbm − 1` | peaking | pointing-loss, beamwidth, look-angles |
| 9 | `sidelobe` | `{ sat:'g16', point:'exact' }` | `seen.has('goSideLobe') && lobe === 'side lobe or far off'` | side-lobe | main-lobe, pointing-loss, peaking |
| 10 | `mainlobe` | `{ sat:'g16', point:'sidelobe', jog:{ mode:'step', step:0.1 } }` | `seen.has('jog') && lobe === 'main lobe' && levelDbm >= expectedDbm − 1` | (none) | side-lobe, main-lobe, peaking |
| 11 | `autopeak` | `{ sat:'g16', point:'exact' }` | `seen.has('mispoint') && seen.has('peaked') && levelDbm >= expectedDbm − 1` | auto-peak | peaking, main-lobe, side-lobe, beamwidth |
| 12 | `inclined` | `{ sat:'g13', point:'exact', rate:600, fixedRef:true }` | `fixedDropDb >= 1` | inclined-orbit | geostationary-orbit, beamwidth, pointing-loss, peaking |
| 13 | `program` | `{ sat:'g13', point:'exact', rate:600, fixedRef:true }` | `program && fixedLossDb >= 1 && levelDbm >= expectedDbm − 1` | program-track | inclined-orbit, look-angles, pointing-loss |
| 14 | `steptrack` | `{ sat:'g13', point:'exact', rate:600, fixedRef:true, program:true }` | `!program && ctlKind === 'track' && cycles >= 1 && waiting && levelDbm >= expectedDbm − 1` | step-track | inclined-orbit, peaking, program-track, auto-peak |

Text requirements from the spec:
- Step 8 peaks azimuth, then elevation.
- Step 9 says a side lobe looks like a peak on the analyzer but reads far below Expected on-axis, and that Lobe check says so.
- Step 11 explains each new control it names: Auto-peak pattern, Track interval, Time per point and the How it works stages.
- Step 12 says the satellite is now Galaxy 13 and that the speed is already 600×. It points at the figure-8, the advice text, and Fixed dish would read falling.
- Step 14 says where Pointing history is (in the How it works panel) and what its colors mean. The closing What happened sends the learner to the Pointing tab.

- [ ] **Step 1: Write the failing tests:** one passing and one failing view per step, as in Task 3, and the pinned-setups check for steps 8 to 14 (`sat`, `point`, `rate`, `program`, `fixedRef`, `jog.step`). Add:

```js
test('steps 12 to 14 run at 600× on Galaxy 13 from their own setup', () => {
  for (const s of STEPS.slice(11)) assert.deepEqual([s.setup.sat, s.setup.rate], ['g13', 600], s.id);
});
test('the last step sends the learner to the Pointing tab', () => assert.equal(STEPS.at(-1).tab, 'pointing'));
test('there are 14 steps in the spec order', () => assert.deepEqual(STEPS.map((s) => s.id),
  ['beacon', 'geo', 'angles', 'predicted', 'gain', 'beam', 'loss', 'peak', 'sidelobe', 'mainlobe', 'autopeak', 'inclined', 'program', 'steptrack']));
```

- [ ] **Step 2: Run** `node --test peaker/test/lessons.test.js`. Expected: FAIL.
- [ ] **Step 3: Add steps 8 to 14 and the events.** Emit `peaked` where `updateControlStatus` reaches a clean `done`.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** as "feat(peaker): Learn steps 8 to 14".
- [ ] **Step 6 (controller): Browser walk** of steps 8 to 14, as in Task 3. Also open `?lesson=12` directly, and go Back from 12 to 11 (Galaxy 16 returns).

---

### Task 5: Peaker's concepts and the concept walk

**Files:**
- Modify: `lib/concepts.js`, `lib/concepts.test.js`, `peaker/src/guide.js` (tags on each `GUIDE` entry)

**Interfaces:**
- Consumes: `STEPS` tags from Tasks 2 to 4.
- Produces: 13 new `CONCEPTS` entries. `beacon` is `fromTerm('Beacon')`, `side-lobe` is `fromTerm('Side lobe')` and `step-track` is `fromTerm('Step-track')`. `antenna-gain` is `{ name: 'Antenna gain', def, seeAlso: 'dBi' }`. The others get a name and a one-sentence plain definition that agrees with the step that introduces them: `geostationary-orbit`, `look-angles`, `beamwidth`, `main-lobe`, `pointing-loss`, `peaking`, `auto-peak`, `inclined-orbit`, `program-track`. `GUIDE[k]` gains `introduces: []` and `uses`, as follows: find `['beacon', 'look-angles', 'noise-floor', 'cn']`, confirm `['main-lobe', 'side-lobe', 'pointing-loss']`, peak `['peaking', 'auto-peak']`, keep `['step-track', 'program-track', 'inclined-orbit']`.

- [ ] **Step 1: Write the failing test.** Add `peaker` to `REWORKED`:

```js
peaker: () => [
  ...PEAKER.map((l) => ({ where: `peaker learn ${l.id}`, ...l })),
  ...GUIDE.map((g, k) => ({ where: `peaker experiment ${k + 1}`, ...g })),
],
```

Add `test('Peaker takes every Learn step before its experiments', ...)` and `test('antenna gain points to dBi and is not the amplifier gain', () => { assert.equal(CONCEPTS['antenna-gain'].seeAlso, 'dBi'); assert.notEqual(CONCEPTS['antenna-gain'], CONCEPTS.gain); })`.

- [ ] **Step 2: Run** `node --test lib/concepts.test.js`. Expected: FAIL with "unknown concept beacon" and similar faults.
- [ ] **Step 3: Add the concepts and the `GUIDE` tags.**
- [ ] **Step 4: Run** `npm test`. Expected: PASS. If `checkPath` reports a fault, the tables in Tasks 2 to 4 are the authority. Fix it with a tag move or one added sentence in the step text, and record the fix as a ruling in the commit message.
- [ ] **Step 5: Commit** as "feat(peaker): concepts and tags, Peaker joins the concept walk".

---

### Task 6: Experiments box and learner-trap fixes

**Files:**
- Modify: `peaker/src/guide.js`, `peaker/index.html`, `peaker/src/main.js` (the `howItWorks` id), `peaker/test/track.test.js` (it imports `guide.js`), `peaker/test/lessons.test.js`

**Interfaces:**
- Consumes: `GUIDE` tags from Task 5. `CHECKS` and `guideProgress` stay unchanged.
- Produces:
  - `#guideBox`'s heading reads "Experiments".
  - `GUIDE` titles: "Find the beacon", "Confirm the main lobe", "Peak it", "Keep it peaked". The text follows the spec. Experiment 2 quotes Lobe check's own words, 'main lobe' and 'side lobe or far off'. Experiment 4 is in two parts: Part 1, step-track, and Part 2, program track on an inclined satellite. The find and peak texts give a sensible jog speed: about 0.2 °/s to find, and Step at 0.05° to peak a 0.7° beam.
  - `GUIDE_DONE` no longer names polarization or skew.
  - The `details` id `learn` becomes `howItWorks`, with its CSS selectors.
  - One-line notes (`p.note`) with ids `nNorad`, `nElements`, `nOffset`, `nLobe`, `nCn`, `nFixed`, `nS580`, `nDoppler`, each next to its readout and carrying that readout's `data-row`. Each says what the readout means in one sentence: "True offset: hidden" means the lab hides the true error until Reveal offset, and so on.
  - A `#pointingIntro` note (`data-row="pointingIntro"`) at the top of the Pointing tab says the default satellite depends on the time and the station.

- [ ] **Step 1: Write the failing tests** in `peaker/test/lessons.test.js`:

```js
test('the experiments and the notes follow the writing rules', () => {
  for (const g of GUIDE) assert.deepEqual(learnerTextFaults(g.text), [], g.title);
  assert.deepEqual(GUIDE.map((g) => g.title), ['Find the beacon', 'Confirm the main lobe', 'Peak it', 'Keep it peaked']);
  assert.doesNotMatch(GUIDE_DONE, /polari[sz]ation|skew/i);
  assert.match(GUIDE[1].text, /main lobe/); assert.match(GUIDE[1].text, /side lobe or far off/);
  assert.match(GUIDE[3].text, /Part 1/); assert.match(GUIDE[3].text, /Part 2/);
  assert.match(GUIDE[0].text, /°\/s/);
});
test('each learner-trap note is on the page with clean text', () => {
  for (const id of ['nNorad', 'nElements', 'nOffset', 'nLobe', 'nCn', 'nFixed', 'nS580', 'nDoppler', 'pointingIntro'])
    assert.match(html, new RegExp(`id="${id}"`), id); // and the note's text passes learnerTextFaults
});
test('How it works no longer uses the id learn', () => assert.doesNotMatch(html, /id="learn"/));
```

- [ ] **Step 2: Run** `node --test peaker/test`. Expected: FAIL.
- [ ] **Step 3: Make the changes.** Update the old `guideProgress` titles in `track.test.js` only if it asserts them.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** as "feat(peaker): Experiments box, learner-trap notes, How it works id".
- [ ] **Step 6 (controller): Browser check** of the Pointing tab: the Experiments progress through all four, each note sits by its readout, Predicted Az and El show, and the notes that belong to shown rows appear in Learn too.

---

### Task 7: Docs

**Files:**
- Modify: `peaker/README.md`, `docs/ROADMAP.md`

- [ ] **Step 1: README.** Add a "Learn and Pointing" paragraph near the top. It says Peaker opens on a 14-step Learn tab with a fixed scenario (Denver, a 2.4 m dish, Galaxy 16 and later Galaxy 13, a frozen start time) that never needs the network. It mentions the `?tab=learn|pointing` and `?lesson=N|<id>` addresses, and that the Pointing tab is the full simulator with four Experiments. In "How it works", say that the Learn step runner is shared in `lib/learn.js`.
- [ ] **Step 2: ROADMAP.** In the part 3 line: piece 2 is done, covering the Learn engine moved to `lib/learn.js`, Peaker's Learn tab and Experiments, and Peaker in the concept walk, with the design at `superpowers/specs/2026-12-04-peaker-rework-design.md`. Name the next lab in `LABS` order as next. Update Peaker's row in the lab table to mention the Learn tab.
- [ ] **Step 3: Run** `npm test`. Expected: PASS, with the count from Task 6.
- [ ] **Step 4: Commit** `peaker/README.md docs/ROADMAP.md` as "docs: Peaker Learn tab, shared Learn engine, roadmap".
