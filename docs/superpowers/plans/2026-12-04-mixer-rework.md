# Mixer Lab Rework Implementation Plan (part 3, piece 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Mixer Lab opens on a 16-step Learn tab that runs on the real Bench controls, keeps today's tone scenes whole as a Scenes tab with 28 rewritten experiments, moves the C-band site to its own tab, and joins the concept walk.

**Architecture:** `mixers/src/steps.js` holds the Learn steps as data (a declarative `setup`, a pure `done(view, seen)`, a `show` list, concept tags), plus `fullSetup`, `shownRows` and a pure `learnView` built from a `runScene` result, so every check and every quoted number is testable in node. `mixers/src/address.js` turns the address into a tab, a scene and a step. `main.js` mounts `lib/learn.js`'s runner. Learn always re-applies its step's setup on entry, and the Scenes tab's state is saved on leaving and restored on return. Page elements carry `data-row` names, and in Learn an element shows only once a step up to the current one lists it (Peaker's pattern).

**Tech Stack:** Vanilla JS ES modules, Vite, `node --test`. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-04-mixer-rework-design.md` (stand-in answers and design review: `.superpowers/sdd/mixer-brainstorm.md`, umbrella: `docs/superpowers/specs/2026-12-03-part3-audience-rework-design.md`).

## Global Constraints

- Work on branch `auto/mixer`. Do not switch branches and do not push.
- No new simulation. The model changes only in two `about` strings (Task 1). Every number a Learn step's text states is pinned by a test against `mixers/src/model.js`.
- Learner text rules (`lib/learner-text.js` and the writing standard): no semicolons, always "the noise floor", say where an element is by naming its box (never "on the left/right"), repeat the noun instead of "it" or "its". Every Learn step part (What's happening, Do, What happened) and every rendered experiment text is at most 600 characters.
- A Learn step never shows a control, row, legend item or plot marker before the step that explains it. Hidden for all of Learn: the scene picker, Reset scene, the Filter response box, Keep output frequency, Tone spacing, RF frequency, Input P1dB two tones, both TWTA backoff rows, RBW, Ref level, Range, Around carrier, Auto level, and the experiment panel.
- A step's check reads only the screen's current state (`learnView`) and the events recorded since the step opened. Every step's `setup` is complete: `fullSetup` rebuilds scene, every parameter, the test point and the view from scratch, so nothing from an earlier step or the Scenes tab survives.
- Learn and Scenes never share state. Learn re-applies its setup each time the Learn tab opens. Scenes keeps its scene, parameters, test point, view and experiment across tab switches.
- Inbound links keep working: `/mixers/` opens Learn step 1, `/mixers/?scene=satTx&lesson=3` opens Scenes on Sat downlink at "Into saturation", `/mixers/?scene=site&lesson=N&site=…` opens the site tab at step N with that site.
- Files on this branch have CRLF line endings. Keep each file's endings.
- `npm test` is the whole suite. It passes 612 tests before this plan.
- Commit messages end with these two lines:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  `Claude-Session: https://claude.ai/code/session_01WSfxwHokgJsYvHMGSZ6C6M`
  Write the message to a scratch file outside the repo and run `git commit -F <file>`. PowerShell here-strings on standard input fail.

## Review Focus

1. A step passes the moment it opens, or on a leftover from the step before (a Mixer chip already clicked, LO already at 2800 MHz, filters already in). Expected: no step passes on arrival. Pinned by Task 2's "no step passes on arrival" test, extended in Tasks 3 and 4 to every step.
2. Learn → Scenes → Learn in the middle of a step, and Scenes → Learn → Scenes: Scenes reopens on its own scene, parameters, test point and experiment, and Learn reopens the step from its setup. Pinned by Task 2's `fullSetup` completeness test and its browser check.
3. `?lesson=14` opened directly, then Back to 13: step 13 is on Bench again with Bench's chips, and step 14 is on Ground down. Pinned by Task 4's pinned-setups test (every step names its own scene).
4. A sensible learner takes another road: step 6 by a high-side LO (LO − F1 in L-band), step 8 through Single-balanced, step 11 by typing nothing but dragging the slider, step 3 by lowering the LO. Expected: each passes. Pinned by the alternative-path tests in Tasks 3 and 4.
5. Steps 10 to 12 read Input IP3, Output IP3 and Input P1dB, which the page fills about 180 ms after a change. Expected: the step does not pass while those rows still show "–". Pinned by Task 4's `slopeReady` tests.

---

### Task 1: Page rows and plot options, with Scenes unchanged

**Files:**
- Modify: `mixers/index.html` (ids and `data-row` attributes only)
- Modify: `mixers/src/main.js:76-102` (`renderChain`), `:338-343` (legend in `wire()`)
- Modify: `mixers/src/plots.js:156` (`drawSlope`)
- Modify: `mixers/src/model.js:13` and `:61` (two `about` strings)
- Create: `mixers/test/page.test.js`

**Interfaces:**
- Produces, in `index.html`, these new ids: `optionsBox` (the Options section), `productsBox` (Products at this point), `measuredBox` (Measured at this point), `slopeBox` (Output against input), `specNote` (the spectrum's drag-and-zoom note), `stageValues` (the "Stage values are typical" note).
- Produces these `data-row` names. A control's `data-row` sits on its `<label>` and equals the control's id. A Measured row's `dt` and `dd` both carry the `dd`'s id. A section's `data-row` equals its id.
  - Sections: `signalBox`, `loSection`, `optionsBox`, `chainBox`, `planBox`, `specBox`, `filterBox`, `productsBox`, `lessonBox`, `measuredBox`, `slopeBox`.
  - Controls: `rfMHz`, `rfDbm`, `twoTone`, `spacingMHz`, `unevenTones`, `loMHz`, `loDbm`, `product`, `holdOutput`, `mixerType`, `filtersOn`, `imageOn`, `imageDbm` (on `#imageLevelWrap`), `reset` (on the button), `rbw`, `specCenter`, `specSpan`, `specRef`, `specRange`, `viewAll`, `viewNear`, `viewLevel` (on the buttons).
  - Notes: `stageNote`, `specNote`. `stageValues` gets no `data-row`, so it shows throughout.
  - Measured: `mCarrier`, `mGain`, `mGainActual`, `mNf`, `mSense`, `mWorst`, `mIm3`, `mIip3`, `mOip3`, `mP1`, `mP1Two`, `mIbo`, `mObo`.
  - The slope legend's five spans each get `data-row="slopeLegend"`.
  - Built in JS: each chip from `renderChain` gets `dataset.row = 'chain:input'` at index 0, else `'chain:' + stage.id`. Each spectrum legend span gets `dataset.row = 'legend:' + kind` for the `KINDS` key.
- Produces `drawSlope(canvas, data, operatingPin, marks = { p1dB: true, p1dBTwoTone: true })`. A false mark skips that dot and its label. Every existing call keeps the default.
- Model text: the Bench mixer's `about` says "plus weaker products" instead of "plus weaker harmonics". The Ground down LNB mixer's `about` says "Converts the downlink to L-band" instead of "Converts Ku-band to L-band", because Learn steps 14 and 15 run that box at C-band.

- [ ] **Step 1: Write the failing test** `mixers/test/page.test.js`, reading `index.html`, `src/main.js`, `src/plots.js` and `src/model.js` as text:

```js
const ROWS = ['signalBox', 'loSection', 'optionsBox', 'chainBox', 'planBox', 'specBox', 'filterBox', 'productsBox', 'lessonBox', 'measuredBox', 'slopeBox',
  'rfMHz', 'rfDbm', 'twoTone', 'spacingMHz', 'unevenTones', 'loMHz', 'loDbm', 'product', 'holdOutput', 'mixerType', 'filtersOn', 'imageOn', 'imageDbm', 'reset',
  'rbw', 'specCenter', 'specSpan', 'specRef', 'specRange', 'viewAll', 'viewNear', 'viewLevel', 'stageNote', 'specNote', 'slopeLegend',
  'mCarrier', 'mGain', 'mGainActual', 'mNf', 'mSense', 'mWorst', 'mIm3', 'mIip3', 'mOip3', 'mP1', 'mP1Two', 'mIbo', 'mObo'];
test('every planned row is on the page', () => { for (const r of ROWS) assert.match(html, new RegExp(`data-row="${r}"`), r); });
test('each Measured row names both halves', () => {
  for (const id of ROWS.filter((r) => /^m[A-Z]/.test(r))) assert.match(html, new RegExp(`<dt data-row="${id}">[^<]+</dt><dd id="${id}" data-row="${id}">`), id);
});
test('chips and legend items carry their row names', () => {
  assert.match(main, /dataset\.row = i === 0 \? 'chain:input' : `chain:\$\{/);
  assert.match(main, /dataset\.row = `legend:\$\{/);
});
test('the slope plot can leave out each marker', () => assert.match(plots, /export function drawSlope\(canvas, data, operatingPin, marks = \{ p1dB: true, p1dBTwoTone: true \}\)/));
test('the stage notes name nothing Learn has not taught', () => {
  assert.match(model, /plus weaker products/); assert.doesNotMatch(model, /weaker harmonics|Converts Ku-band to L-band/);
});
```

- [ ] **Step 2: Run** `node --test mixers/test/page.test.js`. Expected: FAIL on the first row, `signalBox`.
- [ ] **Step 3: Add the ids and rows**, the chip and legend `dataset.row` lines, the `marks` option and the two `about` strings. Change nothing else, and keep the spectrum legend built from `KINDS` in `wire()` (one span per kind, now with its row name).
- [ ] **Step 4: Run** `npm test`. Expected: PASS, 612 + 5.
- [ ] **Step 5: Commit** `mixers/index.html mixers/src/main.js mixers/src/plots.js mixers/src/model.js mixers/test/page.test.js` as "feat(mixers): page row names and slope marker option".
- [ ] **Step 6 (controller): Browser check.** Each of the five scenes and the C-band site looks and behaves as on `main`: chips, legend, both slope markers, the experiment panel, the stage note text (except the two reworded `about` strings).

---

### Task 2: Tabs, addresses, Learn's own state, the site tab, and step 1

**Files:**
- Create: `mixers/src/steps.js`, `mixers/src/address.js`, `mixers/test/steps.test.js`, `mixers/test/address.test.js`
- Modify: `mixers/index.html` (header tabs, `#lessonRow`, CSS), `mixers/src/main.js`

**Interfaces:**
- Consumes: `mountLearn`, `lessonFromSearch` from `lib/learn.js`, `parseLesson` from `lib/suite.js`, the rows from Task 1, `runScene`, `summarize`, `SCENES` from `model.js`.
- Produces, in `mixers/src/steps.js` (pure, no DOM):
  - `LEARN_BASE = { bench: { rfMHz: 3950, loMHz: 2800, rfDbm: -10, loDbm: 7, twoTone: false, unevenTones: false, imageOn: false, imageDbm: -60, mixerType: 'double', filtersOn: false, product: 'rfMinusLo', holdOutput: false }, groundDown: { rfMHz: 3950, loMHz: 5150, product: 'loMinusRf', holdOutput: false, imageOn: false, imageDbm: -85, unevenTones: false, filters: { imageFilter: { centerMHz: 3950, bwMHz: 1000 } } }, groundUp: { unevenTones: false } }`.
  - `fullSetup(setup): { scene, node, span, params }`. `scene` defaults to `'bench'`, `node` to `'input'`, `span` to `'all'`. `params = { ...SCENES[scene].defaults, filters: {}, ...LEARN_BASE[scene], ...setup.params }`. `node` is `'input'` or a stage id. `span` is `'all'`, `'near'`, or `{ centerMHz, spanMHz }`.
  - `shownRows(steps, i): Set<string>`, the union of `show` for steps `0..i`.
  - `NEVER_IN_LEARN = ['lessonBox', 'reset', 'filterBox', 'holdOutput', 'spacingMHz', 'rfMHz', 'mP1Two', 'mIbo', 'mObo', 'rbw', 'specRef', 'specRange', 'viewNear', 'viewLevel']`.
  - `VIRTUAL_ROWS = ['hover']`: names a step may show that are not on the page (`hover` turns on product hover labels).
  - `learnView({ result, nodeIndex, view, slope }, start = null)` returns, with `p = result.params`, `node = result.nodes[nodeIndex]`, `out = result.nodes.at(-1)`:
    `{ node: nodeIndex ? result.scene.stages[nodeIndex - 1].id : 'input', rfDbm, loMHz, loDbm, twoTone, imageOn, filtersOn, product, mixerType (all from p), wantedMHz: result.wantedMHz, sumMHz: p.rfMHz + p.loMHz, diffMHz: Math.abs(p.rfMHz - p.loMHz), inverted: result.inverted, centerHz: view.centerHz, spanHz: view.spanHz, im3OnScreen, imageDbc: summarize(out).imageDbc, loLineDbm, convLossDb: p.rfDbm - summarize(out).carrier?.dbm, iip3Dbm: out.iip3Dbm, smallGainDb: out.gainDb, actualGainDb: summarize(out).carrier?.dbm - p.rfDbm, slopeReady: !!slope, start }`.
    `im3OnScreen` is true when `summarize(node).im3` exists and its `hz` lies inside `centerHz ± spanHz / 2`. `loLineDbm` is `summarize` of the node whose stage id is `'mixer'`, field `lo?.dbm`, or `null`.
  - `STEPS: Step[]`, `Step = { id, title, what, do, after, setup, done(view, seen): boolean, show: string[], introduces: string[], uses: string[], tab?, see? }`.
- Produces, in `mixers/src/address.js`: `TABS = ['learn', 'scenes', 'site']` and `startFromSearch(search): { tab, scene, lesson }`.
  - `tab`: `?tab=` when it is in `TABS`. Otherwise `?scene=site` gives `'site'`, a `?scene=` that is a key of `SCENES` gives `'scenes'`, and anything else gives `'learn'`.
  - `scene`: the `?scene=` when it is a key of `SCENES`, else `'bench'`.
  - `lesson` (zero-based): `lessonFromSearch(search, STEPS)` for Learn, `parseLesson(search, LESSONS[scene].length)` for Scenes, `parseLesson(search, SITE_LESSONS.length)` for the site.
- Seen events, recorded only while the tab is Learn: `chain:<stage id>` (or `chain:input`) on a chip click, plus `chain:last` when the clicked chip is the last, and `filters:on` / `filters:off` on a Filters in circuit change.
- `main.js` keeps one `S`. `show(tab)`:
  - Leaving Scenes saves `{ sceneId, params, filterId, nodeIndex, span, view, refDbm, rangeDb, rbw, lesson, saved }` with `structuredClone`. Entering Scenes restores that save, or on the first visit runs `setScene(startScene, startLesson)`.
  - Entering Learn calls `lesson.open(lesson.i)`. Entering the site calls `site.enter(index)` and leaving it calls `site.leave()`.
  - Sets `body.dataset.tab` and each `tab-<x>` button's `aria-pressed`. Scenes writes `writeLesson(S.lesson, { scene: S.sceneId })` as today.
- `applySetup(setup)` (Learn's `apply` and `restore`): `useScene(scene)` (the filter-pick part of today's `setScene`, now shared), `S.params = structuredClone(full.params)`, `S.nodeIndex` from `node`, `S.rbw = 100000`, `S.hoverX = null`, `S.view = null`, `S.span = 'all'`, then `render()`, then for an explicit span `S.view = { centerHz, spanHz, side: sideOf(S.nodeIndex) }` and for a preset `presetView(span)`, then `autoLevel()` and `renderSpectrum()`. `snapshot` returns the setup, `begin` clears `seen`, records `start = learnView(...)` and marks rows. `view` = `learnView({ result: S.result, nodeIndex: S.nodeIndex, view: S.view, slope: S.slope }, start)`.
- In Learn: `render()` marks rows (a chip is shown when `shown` has its `chain:<id>`, or it is the last chip and `shown` has `chain:last`), skips `renderLesson`, draws the slope with `{ p1dB: shown.has('mP1'), p1dBTwoTone: false }`, and ends with `lesson.check(seen)`. The pointer handlers leave `S.hoverX` null until `shown.has('hover')`.

- [ ] **Step 1: Write the failing tests.**

`mixers/test/address.test.js`:
```js
// Learn cases that need more than step 1 (?lesson=3, ?lesson=lo, ?scene=bogus&lesson=3) are added in Task 4.
const cases = [
  ['', 'learn', 'bench', 0], ['?lesson=carrier', 'learn', 'bench', 0], ['?lesson=99', 'learn', 'bench', 0], ['?lesson=nope', 'learn', 'bench', 0],
  ['?scene=satTx&lesson=3', 'scenes', 'satTx', 2], ['?scene=groundUp', 'scenes', 'groundUp', 0], ['?scene=bench&lesson=13', 'scenes', 'bench', 0],
  ['?scene=site&lesson=5&site=abc', 'site', 'bench', 4], ['?tab=scenes', 'scenes', 'bench', 0], ['?tab=learn&scene=satTx&lesson=1', 'learn', 'satTx', 0],
  ['?tab=site', 'site', 'bench', 0], ['?tab=bogus&scene=groundUp', 'scenes', 'groundUp', 0],
];
test('every address opens the tab, scene and step the plan names', () => {
  for (const [q, tab, scene, lesson] of cases) assert.deepEqual(startFromSearch(q), { tab, scene, lesson }, q);
});
test('the links other labs use still open the same place', () => {
  for (const f of ['interference/src/lessons.js', 'linkbudget/src/lessons.js']) assert.match(readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8'), /\/mixers\/\?scene=satTx&lesson=3/);
  assert.equal(LESSONS.satTx[startFromSearch('?scene=satTx&lesson=3').lesson].title, 'Into saturation');
  for (const f of ['index.html', 'lib/suite.js', 'analyzer/src/lessons.js']) assert.match(readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8'), /'\/mixers\/'|"\/mixers\/"/);
});
```

`mixers/test/steps.test.js` (keep a `by = (id) => STEPS.find(...)` helper, and `arrive(step)` that runs `runScene` on `fullSetup(step.setup).params`, picks the node index, uses the explicit span or a 10 GHz window, and returns `learnView({ result, nodeIndex, view, slope: null })` with that view as its own `start`):
```js
test('fullSetup sets every parameter of the scene, so no step inherits one', () => {
  for (const s of STEPS) {
    const f = fullSetup(s.setup);
    for (const k of [...Object.keys(SCENES[f.scene].defaults), 'filters', 'unevenTones']) assert.ok(k in f.params, `${s.id} lacks ${k}`);
  }
});
test('every row a step shows exists, and no step shows a never-row', () => {
  for (const s of STEPS) for (const r of s.show) {
    assert.ok(!NEVER_IN_LEARN.includes(r), `${s.id} shows ${r}`);
    if (!VIRTUAL_ROWS.includes(r) && !/^(chain|legend):/.test(r)) assert.match(html, new RegExp(`data-row="${r}"`), r);
  }
  for (const r of NEVER_IN_LEARN) assert.match(html, new RegExp(`data-row="${r}"`), r);
});
test('every step has three texts within 600 characters that follow the writing rules', () => {
  for (const s of STEPS) for (const part of ['what', 'do', 'after']) {
    assert.ok(s[part].length <= 600, `${s.id}.${part}`); assert.deepEqual(learnerTextFaults(s[part]), [], `${s.id}.${part}`);
    assert.doesNotMatch(s[part], /\b(it|its)\b|on the (left|right)/i, `${s.id}.${part}`);
  }
});
test('no step passes on arrival', () => { for (const s of STEPS) assert.equal(s.done(arrive(s), new Set()), false, s.id); });
test('step 1 passes once 3950 MHz is on screen at the RF in test point', () => {
  const v = { ...arrive(by('carrier')) };
  assert.equal(by('carrier').done({ ...v, centerHz: 3950e6 }, new Set()), true);
  assert.equal(by('carrier').done({ ...v, centerHz: 3950e6, node: 'mixer' }, new Set()), false);
  assert.equal(by('carrier').done({ ...v, centerHz: 3800e6, spanHz: 200e6 }, new Set()), false);
});
```
Plus the numbers test pattern used by Tasks 3 and 4, started here for step 1: `const PINNED = { carrier: ['3950 MHz', '3.7 to 4.2 GHz', '950 to 2150 MHz', '3000 MHz', '200 MHz'] }`. The test removes every pinned string from the step's three parts, then removes `step N`, `steps N`, `Part N`, `lab N` and the names `F1`, `F2`, `IP3`, `IM3`, `P1dB`, and asserts no digit is left. So every number a step states is pinned. Each pinned number that comes from the model is checked against `runScene` or `sweep` in the same test (none for step 1: the step's numbers are its setup and the glossary's L-band range). A step's text may state a number the plan's tables do not list only if the implementer pins it the same way, with its model check or its setup or `done` value.

- [ ] **Step 2: Run** `node --test mixers/test/steps.test.js mixers/test/address.test.js`. Expected: FAIL, the modules do not exist.

- [ ] **Step 3: Write `address.js` and `steps.js` with step 1 only.**
  - id `carrier`, title "A 4 GHz carrier the modem can't take".
  - setup `{ node: 'input', params: { loMHz: 2500 }, span: { centerMHz: 3000, spanMHz: 200 } }`. LO 2500 MHz stays off screen at the RF in test point, and step 2 asks for 2800.
  - done `v.node === 'input' && Math.abs(v.centerHz - 3950e6) <= v.spanHz / 2 && v.spanHz <= 1e9`.
  - show `['chain:input', 'specBox', 'specCenter', 'specSpan']`.
  - introduces `['frequency-conversion', 'l-band']`, uses `['spectrum', 'center-frequency', 'span', 'carrier', 'cable-loss', 'noise-floor']`.
  - The text says the analyzer in the Spectrum box is lab 1's, at the RF in test point in the Signal chain box. It says a C-band satellite sends 3.7 to 4.2 GHz, that this carrier is at 3950 MHz, that cable loss grows with frequency (lab 1), and that a modem tunes L-band, 950 to 2150 MHz. So the carrier has to move to a lower frequency, which is frequency conversion.

- [ ] **Step 4: Run** the two test files. Expected: PASS.

- [ ] **Step 5: Build the shell in `index.html`.**
  - Header buttons `tab-learn`, `tab-scenes`, `tab-site` ("Learn", "Scenes", "C-band site") with `aria-pressed`, and `<body data-tab="learn">`.
  - A full-width `#lessonRow` between `#scenes` and `main`, holding Peaker's `#learnBox` markup with the same ids (`lBody`, `lTitle`, `lWhat`, `lDo`, `lAfterBox`, `lAfter`, `lFoot`, `lBtns`, `lRestart`, `lBack`, `lNext`).
  - CSS, adapted from `peaker/index.html:115-134`: `body[data-tab=learn] [data-row]:not(.shown) { display:none !important; }`, `body[data-tab=learn] section:not(.shown):not(:has(.shown)) { display:none !important; }`, `body:not([data-tab=learn]) #lessonRow { display:none; }`, `body:not([data-tab=scenes]) #scenes { display:none; }`, and `body[data-tab=site] main { display:none; }` in place of today's `data-scene=site` rule. The lesson row's height fits the longest step at 1280 px wide. Below 1181 px it is `height:auto` and sits above `main`, so the order stays the lesson, then the test points, then the spectrum.

- [ ] **Step 6: Wire `main.js`.**
  - Remove the C-band site button from the scene picker and the `'site'` branch from `setScene`. The resize handler returns early when `body.dataset.tab === 'site'`.
  - `mountSuite`'s jumps: `[['learnBox', 'lessonBox', 'siteLessonBox'], 'Lesson']` first, the others as today.
  - Mount Learn with the hooks in Interfaces, `text: suite.text`, `active: () => tab === 'learn'`, `openTab: show`.
  - Startup: `const start = startFromSearch(location.search)` before anything writes the address. Set `tab = 'learn'` and `body.dataset.tab = 'learn'`, call `lesson.open(start.tab === 'learn' ? start.lesson : 0)`, then, when `start.tab` is not `'learn'`, `show(start.tab)`, with Scenes' first visit on `start.scene` and `start.lesson`, and the site on `start.lesson`.

- [ ] **Step 7: Run** `npm test`. Expected: PASS.
- [ ] **Step 8: Commit** as "feat(mixers): Learn, Scenes and C-band site tabs, with step 1".
- [ ] **Step 9 (controller): Browser check.**
  - Learn step 1 shows only the RF in chip, the Spectrum box with Center and Span, and the stage-values note. It passes at Center 3950.
  - Scenes looks as on `main`, on every scene. `?scene=satTx&lesson=3` opens "Into saturation". `?scene=site&lesson=2` opens the site at step 2.
  - Review Focus 2: change LO on Scenes, open Learn, change Center, go back to Scenes: Scenes' LO and experiment are as left. Back on Learn, step 1 opens from its setup.
  - Hovering the spectrum in step 1 shows no product label.
  - Phone width 390 px: the lesson row, then the chips, then the spectrum.

---

### Task 3: Learn steps 2 to 8

**Files:**
- Modify: `mixers/src/steps.js`, `mixers/test/steps.test.js`

**Interfaces:**
- Consumes: `fullSetup`, `learnView`, the seen events and the rows from Task 2.
- Produces steps 2 to 8. `start` is the view at step open. All setups are on Bench.

| # | id | setup (`params` merged on `LEARN_BASE.bench`) | done(v, seen) | show | introduces | uses |
|---|---|---|---|---|---|---|
| 2 | `lo` | `{ node:'input', params:{ loMHz:2500 }, span:{ centerMHz:3950, spanMHz:200 } }` | `v.loMHz === 2800 && v.node === 'mixer'` | `loMHz`, `chain:mixer`, `stageNote`, `specNote` | lo | mixer, test-tone, frequency-conversion, spectrum |
| 3 | `sumdiff` | `{ node:'mixer', span:'all' }` | `Math.abs(v.loMHz - start.loMHz) >= 100 && (v.sumMHz - start.sumMHz) * (v.diffMHz - start.diffMHz) < 0` | `viewAll`, `hover` | sum-difference | lo, mixer |
| 4 | `loss` | `{ node:'mixer', span:'all' }` | `Math.abs(v.rfDbm - start.rfDbm) >= 10 && v.rfDbm <= 0` | `rfDbm`, `mCarrier`, `legend:wanted` | conversion-loss | mixer, sum-difference |
| 5 | `filter` | `{ node:'ifFilter', span:'all' }` | `v.filtersOn && v.product === 'rfMinusLo'` | `filtersOn`, `chain:ifFilter`, `product`, `productsBox`, `mWorst`, `legend:spur` | spur, dbc | filter, sum-difference, conversion-loss |
| 6 | `if` | `{ node:'ifFilter', params:{ loMHz:3500, filtersOn:true }, span:'all' }` | `v.wantedMHz >= 950 && v.wantedMHz <= 2150` | (none) | if | l-band, lo, sum-difference |
| 7 | `image` | `{ node:'ifFilter', params:{ filtersOn:true }, span:'near' }` | `v.imageOn && v.imageDbc >= -10` | `imageOn`, `imageDbm`, `planBox`, `legend:image` | image | lo, dbc, filter |
| 8 | `leakage` | `{ node:'mixer', params:{ mixerType:'single' }, span:'all' }` | `v.mixerType === 'double' && v.loLineDbm <= start.loLineDbm - 20` | `mixerType`, `legend:lo` | lo-leakage, balanced-mixer | lo, dbc, spur |

Text requirements from the spec. Each Do names the box that holds each control (Mixer box, Options box, Signal box, Signal chain box, Spectrum box).
- Step 2: the analyzer's first stage was a mixer (lab 1), and this is the same part used on purpose. The text explains the test point chips (name and the carrier level under it), the product names drawn on the plot, and the spectrum note: one level scale for every test point, and the view follows the carrier across the mixer.
- Step 3: after explains that the mixer makes F1 + LO and F1 − LO, that they moved in opposite directions, and what Fit all products and hovering a product do.
- Step 4: suggests going down to −20 dBm. After: the wanted product followed the input dB for dB, and the 6.9 dB gap is the conversion loss.
- Step 5: Part 1 turns Filters in circuit on and the sum falls to −97.4 dBm, 80 dB down at the filter's stopband limit. Part 2 explains the four columns of the Products at this point table, Worst unwanted, and dBc, with Worst unwanted reading 2·LO − F1 at −58.6 dBc. Wanted product is named and stays on F1 − LO.
- Step 6: says the setup moved LO to 3500 MHz, putting the wanted product at 450 MHz. The IF is the frequency after the mixer. Any LO and Wanted product landing between 950 and 2150 MHz passes, low or high side.
- Step 7: the image at 1650 MHz lands on the 1150 MHz output, and at −10 dBm the image reaches 0 dBc. The output filter cannot help, because after the mixer the image and the carrier share one frequency. The fix comes in step 15, and the text says so.
- Step 8: at the Mixer test point a Single-ended mixer's LO line reads −3.0 dBm, 13.9 dB above the wanted product. Double-balanced reads −33.0 dBm. Single-balanced on the way is fine.

`PINNED` for steps 2 to 8, each model value checked in the numbers test with `t = (v) => v.toFixed(1).replace('-', '−')`, Bench at `fullSetup(step.setup).params` plus the change the Do asks for:

| id | pinned string | model value |
|---|---|---|
| lo | `2800 MHz`, `2500 MHz` | setup and done values |
| sumdiff | `1150 MHz`, `6750 MHz`, `100 MHz` | `wantedMHz`, `rfMHz + loMHz`, done threshold |
| loss | `6.9 dB`, `−10 dBm`, `−20 dBm`, `10 dB` | `rfDbm − summarize(mixer).carrier.dbm` at −10 and at −20 (both 6.9) |
| filter | `−97.4 dBm`, `80 dB`, `−58.6 dBc`, `2·LO − F1` | the 6750 MHz part at `ifFilter` with filters on, `STOPBAND_DB`, `summarize(ifFilter).worstDbc` and `.worst.label` |
| if | `3500 MHz`, `450 MHz`, `950 and 2150 MHz` | `wantedMHz` at LO 3500 |
| image | `1650 MHz`, `1150 MHz`, `−10 dBm`, `0 dBc`, `step 15` | `imageMHz`, `wantedMHz`, `summarize(out).imageDbc` at `imageDbm: -10` |
| leakage | `−3.0 dBm`, `13.9 dB`, `−33.0 dBm` | `summarize(mixer).lo.dbm` and `.loDbc` for single and double |

- [ ] **Step 1: Write the failing tests:** one passing and one failing view per step, plus:

```js
test('steps 2 to 8 open on the pinned setups', () => {
  assert.deepEqual(STEPS.slice(1, 8).map((s) => { const f = fullSetup(s.setup); return [s.id, f.scene, f.node, f.params.loMHz, f.params.filtersOn, f.params.mixerType]; }),
    [['lo', 'bench', 'input', 2500, false, 'double'], ['sumdiff', 'bench', 'mixer', 2800, false, 'double'], ['loss', 'bench', 'mixer', 2800, false, 'double'],
     ['filter', 'bench', 'ifFilter', 2800, false, 'double'], ['if', 'bench', 'ifFilter', 3500, true, 'double'], ['image', 'bench', 'ifFilter', 2800, true, 'double'],
     ['leakage', 'bench', 'mixer', 2800, false, 'single']]);
});
test('step 3 passes on a lower LO too', () => { /* views at LO 2700 and 2900 from start 2800 both pass, LO 2850 does not */ });
test('step 6 passes on a high-side LO', () => {
  const r = runScene('bench', { ...fullSetup(by('if').setup).params, loMHz: 5000, product: 'loMinusRf' });
  assert.equal(r.wantedMHz, 1050); assert.equal(by('if').done({ wantedMHz: r.wantedMHz }, new Set()), true);
});
test('step 8 passes through Single-balanced, not on Single-balanced alone', () => {
  // Single-balanced loLineDbm −18.0 is 15 dB down: fails. Double-balanced −33.0 after it: passes.
});
test('steps 2 to 8 show the rows and carry the tags from the plan table', ...);
```

Extend the numbers test with the `PINNED` rows above.

- [ ] **Step 2: Run** `node --test mixers/test/steps.test.js`. Expected: FAIL.
- [ ] **Step 3: Add steps 2 to 8.**
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** as "feat(mixers): Learn steps 2 to 8".
- [ ] **Step 6 (controller): Browser walk** of steps 1 to 8. Each step passes when done as its text says and not before. Each fits the lesson row at 1280×800 with What happened shown, with no scrollbar. No row, legend item or chip appears before its step. Product hover labels start at step 3.

---

### Task 4: Learn steps 9 to 16, and a closing step with two links

**Files:**
- Modify: `mixers/src/steps.js`, `mixers/test/steps.test.js`, `lib/learn.js:35-38` (`render`'s foot), `lib/learn.test.js`

**Interfaces:**
- Consumes: as Task 3.
- Produces steps 9 to 16. Step 16 has `tab: 'scenes'` and `see: { href: '?tab=site', text: 'Open the C-band site tab' }`.
- Changes `mountLearn`'s `render()`: once done, the foot shows the tab button when `step.tab` is set **and** the `see` link when `step.see` is set, separated by `' · '`. Hint and progress are unchanged. No analyzer or Peaker step has both, so their behavior does not change.

| # | id | setup | done(v, seen) | show | introduces | uses |
|---|---|---|---|---|---|---|
| 9 | `twotone` | `{ node:'ifFilter', params:{ filtersOn:true, rfDbm:-20 }, span:'near' }` | `v.twoTone && v.im3OnScreen` | `twoTone`, `mIm3`, `legend:im3` | two-tone-test | intermodulation, dbc, filter |
| 10 | `ip3` | `{ node:'ifFilter', params:{ filtersOn:true, rfDbm:-20, twoTone:true }, span:'near' }` | `v.twoTone && v.rfDbm >= start.rfDbm + 10 && v.slopeReady` | `slopeBox`, `slopeLegend`, `mIip3`, `mOip3` | ip3 | two-tone-test, intermodulation, dbc |
| 11 | `compression` | `{ node:'ifFilter', params:{ filtersOn:true }, span:'near' }` | `!v.twoTone && v.actualGainDb <= v.smallGainDb - 1 && v.slopeReady` | `mGain`, `mGainActual`, `mP1` | compression, p1db, saturation | gain, conversion-loss, ip3 |
| 12 | `lodrive` | `{ node:'ifFilter', params:{ filtersOn:true }, span:'near' }` | `v.slopeReady && v.convLossDb >= start.convLossDb + 2.5 && v.iip3Dbm <= start.iip3Dbm - 7` | `loDbm` | lo-drive | lo, conversion-loss, ip3 |
| 13 | `highside` | `{ node:'mixer', params:{ filtersOn:true, twoTone:true, unevenTones:true, rfDbm:-20 }, span:'near' }` | `v.inverted && seen.has('chain:input') && seen.has('chain:last')` | `unevenTones`, `mSense`, `chain:last` | high-side-lo, spectral-inversion | lo, if, two-tone-test |
| 14 | `lnb` | `{ scene:'groundDown', node:'input', span:'near' }` | `['lna', 'imageFilter', 'mixer', 'ifFilter', 'ifAmp'].every((id) => seen.has('chain:' + id))` | `mNf`, `chain:lna`, `chain:imageFilter`, `chain:ifAmp` | lnb | lna, noise-figure, gain, high-side-lo, if, filter |
| 15 | `imagefilter` | `{ scene:'groundDown', node:'ifAmp', params:{ imageOn:true }, span:'near' }` | `seen.has('filters:off') && v.filtersOn && v.imageDbc <= -40` | (none) | image-filter | image, lnb, dbc, noise-figure |
| 16 | `buc` | `{ scene:'groundUp', node:'input', span:'near' }` | `seen.has('chain:mixer') && seen.has('chain:hpa')` | `chain:rfFilter`, `chain:hpa` | buc | hpa, frequency-conversion, if, lo |

Text requirements from the spec:
- Step 9: says why no filter can remove third-order products: they sit right next to the carriers.
- Step 10: explains every line and the legend of the Output against input box, and that the plot needs a moment to measure. Part 1 raises Level per tone 10 dB, to −10 dBm. Part 2 reads Input IP3 and Output IP3 in the Measured box.
- Step 11: one tone. Push Level per tone by slider or number until Actual gain is at least 1 dB below Small-signal gain. Names the P1dB marker on the plot. Saturation is where the output stops rising.
- Step 12: field use: high conversion loss with a correct input level often points to a weak LO.
- Step 13: Wanted product switches to LO − F1 by itself. Explains Make F2 6 dB weaker and the Spectrum row in the Measured box. Compare the RF in and Output filter chips.
- Step 14: the setup switched to Ground down, a C-band LNB at 3950 MHz with a 5150 MHz LO, the same LNB the C-band site uses. Noise figure is explained from lab 1.
- Step 15: uses Filters in circuit in the Options box. Points at the Image filter chip, which reads "bypassed", and at the image row in the Products at this point table, and says the LO and the sum come back too because the other filters went out as well. Closes step 7.
- Step 16: says the setup switched to Ground up, a Ku-band uplink: the same mixer idea runs the other way, at Ku-band. The closing What happened sends the learner to the Scenes tab, then the C-band site tab.

`PINNED` for steps 9 to 16, checked against the model:

| id | pinned string | model value |
|---|---|---|
| twotone | `−20 dBm`, `1 MHz`, `−70.0 dBc` | `summarize(out).im3Dbc`, two tones at −20 |
| ip3 | `3:1`, `10 dB`, `30 dB`, `9.9 dB`, `29.8 dB`, `−20 dBm`, `−10 dBm`, `−50.1 dBc`, `15.0 dBm`, `7.6 dBm` | carrier and IM3 rise −20 → −10, `im3Dbc` at −10, `sweep('bench', params, 2, 21).iip3` and `.oip3` |
| compression | `1 dB`, `6.1 dBm`, `+8 dBm`, `−8.8 dB`, `−7.4 dB` | `sweep(...).p1dB.pin`, `actualGainDb` at +8, `out.gainDb` |
| lodrive | `+7 dBm`, `−3 dBm`, `11.4 dB`, `4.0 dB`, `5.0 dBm`, `15.0 dBm` | `convLossDb` and `out.iip3Dbm` at `loDbm` 7 and −3 |
| highside | `5150 MHz`, `1200 MHz`, `6 dB` | `wantedMHz` and `inverted` at LO 5150 |
| lnb | `3950 MHz`, `5150 MHz`, `−95 dBm`, `−40 dBm`, `−48.4 dBm`, `−23.9 dBm`, `1200 MHz`, `71.1 dB`, `0.8 dB` | carriers at `in`, `lna`, `mixer`, `ifAmp`, `out.gainDb`, `out.nfDb` |
| imagefilter | `6350 MHz`, `−85 dBm`, `−49.0 dBc`, `+10.0 dBc`, `3.8 dB` | `imageMHz`, `imageDbc` filters in and out, `out.nfDb` filters out |
| buc | `1200 MHz`, `13050 MHz`, `14250 MHz`, `+36.4 dBm`, `−42.2 dBc` | Ground up defaults: `wantedMHz`, `hpa` carrier, `im3Dbc` |

- [ ] **Step 1: Write the failing tests:** one passing and one failing view per step, the pinned-setups and rows-and-tags tests for 9 to 16, the `PINNED` rows above, and:

```js
test('steps 10 to 12 wait for the Measured readouts', () => {
  for (const id of ['ip3', 'compression', 'lodrive']) { /* a view that passes with slopeReady true fails with slopeReady false */ }
});
test('step 11 passes at +7 dBm on the slider', () => {
  const r = runScene('bench', { ...fullSetup(by('compression').setup).params, rfDbm: 7 });
  assert.equal(by('compression').done(learnView({ result: r, nodeIndex: 2, view: { centerHz: 1150e6, spanHz: 10e6 }, slope: {} }), new Set()), true);
});
test('step 15 needs the filters taken out first, then put back', () => {
  const d = by('imagefilter').done;
  assert.equal(d({ filtersOn: true, imageDbc: -49 }, new Set()), false);
  assert.equal(d({ filtersOn: true, imageDbc: -49 }, new Set(['filters:off'])), true);
  assert.equal(d({ filtersOn: false, imageDbc: 10 }, new Set(['filters:off'])), false);
});
test('steps 14 and 15 run on Ground down and step 16 on Ground up, each from its own setup', () => {
  assert.deepEqual(STEPS.map((s) => fullSetup(s.setup).scene), [...Array(13).fill('bench'), 'groundDown', 'groundDown', 'groundUp']);
  assert.deepEqual(fullSetup(by('lnb').setup).params.filters, { imageFilter: { centerMHz: 3950, bwMHz: 1000 } });
});
test('there are 16 steps in the spec order', () => assert.deepEqual(STEPS.map((s) => s.id),
  ['carrier', 'lo', 'sumdiff', 'loss', 'filter', 'if', 'image', 'leakage', 'twotone', 'ip3', 'compression', 'lodrive', 'highside', 'lnb', 'imagefilter', 'buc']));
test('the last step opens the Scenes tab and links the site tab', () => {
  assert.equal(STEPS.at(-1).tab, 'scenes'); assert.equal(STEPS.at(-1).see.href, '?tab=site');
});
```

In `mixers/test/address.test.js`, add the Learn cases that need all 16 steps: `['?lesson=3', 'learn', 'bench', 2]`, `['?lesson=lo', 'learn', 'bench', 1]`, `['?scene=bogus&lesson=3', 'learn', 'bench', 2]` and `['?tab=learn&scene=satTx&lesson=3', 'learn', 'satTx', 2]`. The README's `/mixers/?lesson=3` now opens Learn step 3.

In `lib/learn.test.js`: `test('a done step with both tab and see shows the button and the link', ...)`, asserting `lFoot.children` is `[button, ' · ', a]` once done and empty before.

- [ ] **Step 2: Run** `node --test mixers/test/steps.test.js lib/learn.test.js`. Expected: FAIL.
- [ ] **Step 3: Add steps 9 to 16 and the foot change.**
- [ ] **Step 4: Run** `npm test`. Expected: PASS, with no edit to any analyzer or Peaker test.
- [ ] **Step 5: Commit** as "feat(mixers): Learn steps 9 to 16".
- [ ] **Step 6 (controller): Browser walk** of steps 9 to 16, as in Task 3. Also: open `?lesson=14` directly, then Back to 13 (Bench returns with Bench's chips). Step 10 does not pass before Input IP3 shows a number. The P1dB marker appears at step 11 and the 2-tone marker never shows in Learn. Step 16's foot opens Scenes and the site tab. The analyzer's `?lesson=watch` and Peaker's last step still show their one button.

---

### Task 5: The 28 experiments, rewritten and tagged

**Files:**
- Modify: `mixers/src/lessons.js`, `mixers/src/main.js` (import `lessonParams` from `lessons.js`)
- Create: `mixers/test/lessons.test.js`

**Interfaces:**
- Consumes: the concept ids from Tasks 2 to 4.
- Produces:
  - `lessonParams(sceneId, index)` moves from `main.js` to `lessons.js`, unchanged, and is exported.
  - Every `LESSONS[scene][k]` gains `introduces` and `uses`. Titles, `set`, `span`, `show` and `see` stay unless the rewrite needs a new `show` id. Bench 12 keeps `see: { href: '/troubleshoot/?lesson=5', … }`. Sat downlink 3 keeps the title "Into saturation" and `see: { href: '/interference/?lesson=11', … }`.
  - Variants: Bench 1, 2, 4, 5, 7, 8, 9, 10 and 12 become "try this yourself" variants of Learn steps 3, 5, 7, 8, 12, 9, 10, 11 and 13. Each names its Learn step ("Learn step 7") and asks one new question ending in "?", for example Bench 4: "Which LO puts the image exactly on a second carrier at 2200 MHz?". Bench 3 teaches the Filter response box: Filter, Center, 3 dB bandwidth, Order (poles), Insertion loss, Center follows the signal, This filter in circuit, and Reset this filter. Bench 2 also explains Keep output frequency. Bench 6 keeps the odd-order products, Bench 11 is only rewritten. Ground up, Sat receive and Sat downlink keep their order and content. Ground down 1 to 4 become variants of Learn 14 and 15.

Tags (a concept in `uses` must appear in the rewritten text, and a concept the text relies on must be listed):

| Scene | Experiments 1, 2, 3, … : introduces / uses |
|---|---|
| bench | 1: – / sum-difference, lo · 2: – / sum-difference, filter, if · 3: insertion-loss / filter, spur, dbc · 4: – / image, image-filter, lo · 5: – / lo-leakage, balanced-mixer, spur, dbc · 6: – / balanced-mixer, spur, lo · 7: – / lo-drive, conversion-loss, ip3 · 8: – / two-tone-test, intermodulation, dbc · 9: – / ip3, two-tone-test, dbc · 10: – / compression, p1db, saturation · 11: – / compression, p1db, two-tone-test · 12: – / high-side-lo, spectral-inversion |
| groundUp | 1: – / buc, hpa, gain · 2: – / filter, lo-leakage, spur, dbc, hpa · 3: – / hpa, compression, intermodulation, dbc · 4: – / high-side-lo, spectral-inversion, buc |
| satRx | 1: transponder / lna, noise-figure, frequency-conversion · 2: – / image, noise-figure, dbc · 3: – / image-filter, noise-figure, lna · 4: – / high-side-lo, spectral-inversion, transponder |
| satTx | 1: twta / saturation, hpa · 2: backoff / twta, saturation, intermodulation, dbc · 3: – / twta, backoff, saturation, intermodulation, dbc · 4: – / backoff, twta, intermodulation |
| groundDown | 1: – / lnb, noise-figure, lna · 2: – / image, image-filter, dbc · 3: – / image-filter, image · 4: – / lnb, high-side-lo, spectral-inversion, image |

Sat downlink 2 explains IBO and OBO in plain words. If the Sat receive 1 rewrite drops the word "transponder", move `transponder` to Sat receive 4's `introduces`, or drop the concept if neither keeps the word.

- [ ] **Step 1: Write the failing test** `mixers/test/lessons.test.js`. `rendered(scene, k)` runs `runScene(scene, lessonParams(scene, k))`, takes the last node, `slope = sweep(scene, params, nodes.length - 1, 21)`, and returns `LESSONS[scene][k].text({ r, s: summarize(out), node: out, slope })`.

```js
test('every experiment reads clean at its own setup', () => {
  for (const [scene, list] of Object.entries(LESSONS)) list.forEach((l, k) => {
    const t = rendered(scene, k), at = `${scene} ${k + 1}`;
    assert.doesNotMatch(t, /NaN|undefined|Infinity/, at); assert.ok(t.length <= 600, `${at}: ${t.length}`);
    assert.deepEqual(learnerTextFaults(t), [], at); assert.doesNotMatch(t, /\b(it|its)\b|on the (left|right)/i, at);
    assert.ok(Array.isArray(l.introduces) && Array.isArray(l.uses), at);
  });
});
test('Bench variants name their Learn step and ask a question', () => {
  for (const [k, n] of [[0, 3], [1, 5], [3, 7], [4, 8], [6, 12], [7, 9], [8, 10], [9, 11], [11, 13]]) {
    const t = rendered('bench', k); assert.match(t, new RegExp(`Learn step ${n}\\b`), `bench ${k + 1}`); assert.match(t, /\?/, `bench ${k + 1}`);
  }
});
test('Bench 3 teaches the Filter response box', () => {
  const t = rendered('bench', 2);
  for (const w of ['Filter response', 'Order', 'Insertion loss', 'Center follows the signal', 'This filter in circuit']) assert.ok(t.includes(w), w);
  assert.ok(LESSONS.bench[2].show.includes('filterBox'));
});
test('the experiment counts and outbound links stay', () => {
  assert.deepEqual(Object.values(LESSONS).map((l) => l.length), [12, 4, 4, 4, 4]);
  assert.equal(LESSONS.bench[11].see.href, '/troubleshoot/?lesson=5');
  assert.equal(LESSONS.satTx[2].title, 'Into saturation'); assert.equal(LESSONS.satTx[2].see.href, '/interference/?lesson=11');
});
```

- [ ] **Step 2: Run** `node --test mixers/test/lessons.test.js`. Expected: FAIL on the first test (Sat downlink 2 is over 600 characters, and several texts use "it").
- [ ] **Step 3: Rewrite the experiments** and add the tags.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** as "feat(mixers): the 28 experiments rewritten for the new audience, with concept tags".
- [ ] **Step 6 (controller): Browser check** on the Scenes tab: walk all five scenes' experiments. Each spotlight lands on what its text names, and Restore lesson settings still works.

---

### Task 6: Concepts, glossary, site tags and plain-word fixes, and the walk

**Files:**
- Modify: `lib/concepts.js`, `lib/concepts.test.js`, `lib/suite.js` (`TERMS.IP3`, `.Compression`, `.Saturation`)
- Modify: `mixers/src/site/lessons.js` (tags and three text swaps), `mixers/src/site/ui.js` (`STATE_RULE`, field notes, the overlap tooltip), `mixers/test/site-lessons.test.js`

**Interfaces:**
- Consumes: the tags from Tasks 2 to 5.
- Produces, in `CONCEPTS` (Mixer Lab section):
  - `fromTerm`: `lo` ('LO'), `if` ('IF'), `dbc` ('dBc'), `p1db` ('P1dB'), `ip3` ('IP3'), `compression`, `saturation`, `spectral-inversion`, `lnb`, `buc`, `twta`, `l-band`, `transponder`, `c-n-i` ('C/(N+I)'), `desensitization`, `spectral-regrowth`, `out-of-band-emission`, `duty-cycle`.
  - Plain `{ name, def }`, one sentence each that agrees with the step that introduces it: `frequency-conversion`, `sum-difference`, `conversion-loss`, `spur`, `image`, `lo-leakage`, `balanced-mixer`, `two-tone-test`, `lo-drive`, `high-side-lo`, `image-filter`, `insertion-loss`, `link-margin` ("C/(N+I) minus the value in the Need column, the value the carrier's setting needs"), `lock-state` (Locked, Marginal and unlocked), `radar-time-states`, and `backoff` with `seeAlso: 'IBO'`.
  - `mixer.def` becomes: "A part that multiplies a signal by a steady local signal to move the signal to new frequencies. The analyzer's first stage is one, and every mixer distorts when the signal reaching the mixer is too strong."
- Glossary (`lib/suite.js`):
  - `IP3`: 'Third-order intercept. The level where the third-order products would catch up with the carrier, if both kept rising at their low-level slopes. A higher IP3 means a more linear device.'
  - `Compression`: 'When an amplifier’s or a mixer’s gain falls as its drive rises, so its output grows less than its input.'
  - `Saturation`: 'The point where an amplifier’s or a mixer’s output stops rising with more drive.'
- Site tags on `SITE_LESSONS`: 1 introduces `c-n-i`, `link-margin`, `lock-state`, uses `lna`, `p1db`, `compression`, `carrier`, `cn`. 2 introduces `spectral-regrowth`, uses `spur`, `noise-figure`. 3 uses `filter`, `insertion-loss`, `noise-floor`. 4 introduces `out-of-band-emission`. 5 introduces `radar-time-states`, `duty-cycle`, `desensitization`, uses `main-lobe`, `side-lobe`. 6 uses `intermodulation`, `two-tone-test`, `ip3`. Add any earlier concept a site text relies on to its `uses`.
- Site text swaps, no other rewording:
  - Step 1: "compares each carrier's C/(N+I) with the Es/N0 the MODCOD needs" becomes "compares each carrier's C/(N+I) with the value in the Need column, which is what that carrier's MODCOD (the carrier's modulation and coding setting) needs to decode cleanly". (The design's "its" fails the site test's pronoun rule, so the noun is repeated.)
  - Step 5, both places: "the FEC" becomes "the receiver's error correction".
  - `STATE_RULE`: "Below the need the FEC fails" becomes "Below the need, the receiver's error correction fails".
- Learner-trap notes in `ui.js`, each a `p.note` written with `suite.text` right after that field's label, so "Crest factor" links to the glossary:
  - `polLossDb`: 'Polarization loss: how much weaker the interferer arrives because the interferer’s waves are turned at a different angle from the dish’s feed.'
  - `crestDb`: 'Crest factor: how far the interferer’s peaks rise above the interferer’s average power.'
  - `prfHz`: 'PRF, the pulse repetition frequency: how many pulses the radar sends each second.'
  - The overlap tooltip's formula gains "PRF is pulses per second." after "PRF × PRF × (pulse + pulse) × beam shares = …".
- The walk: `REWORKED.mixers` in `lib/concepts.test.js`:

```js
mixers: () => [
  ...MIXER.map((l) => ({ where: `mixers learn ${l.id}`, ...l })),
  ...Object.entries(MIXER_LESSONS).flatMap(([scene, list]) => list.map((l, k) => ({ where: `mixers ${scene} experiment ${k + 1}`, ...l }))),
  ...SITE_LESSONS.map((l, k) => ({ where: `mixers site step ${k + 1}`, ...l })),
],
```

- [ ] **Step 1: Write the failing tests.** Import `STEPS as MIXER` from `../mixers/src/steps.js`, `LESSONS as MIXER_LESSONS` from `../mixers/src/lessons.js` and `SITE_LESSONS` from `../mixers/src/site/lessons.js`. Add `mixers` to `REWORKED` and:

```js
test('the Mixer Lab takes Learn, then the experiments, then the C-band site', () => {
  const w = path().map((s) => s.where).filter((x) => x.startsWith('mixers'));
  assert.equal(w.findIndex((x) => !x.startsWith('mixers learn')), MIXER.length);
  assert.equal(w.findIndex((x) => x.startsWith('mixers site')), w.length - SITE_LESSONS.length);
});
test('mixer is lab 1\'s concept, broadened, and step 2 only uses it', () => {
  assert.match(CONCEPTS.mixer.def, /move the signal to new frequencies/);
  assert.ok(MIXER.find((s) => s.id === 'lo').uses.includes('mixer'));
});
test('the reworded glossary terms are plain and true for mixers', () => {
  assert.doesNotMatch(TERMS.IP3, /extrapolated/); assert.match(TERMS.Compression, /amplifier’s or a mixer’s/); assert.match(TERMS.Saturation, /amplifier’s or a mixer’s/);
  assert.equal(CONCEPTS.backoff.seeAlso, 'IBO');
});
```

In `mixers/test/site-lessons.test.js`: change `/harder for the FEC to ride through/` to `/harder for the receiver's error correction to ride through/`, and add a test that step 1 contains "the value in the Need column", no site step text and no `ui.js` string contains "the FEC", and `ui.js` holds the three notes and "PRF is pulses per second".

- [ ] **Step 2: Run** `node --test lib/concepts.test.js mixers/test/site-lessons.test.js`. Expected: FAIL with "unknown concept frequency-conversion" and similar faults.
- [ ] **Step 3: Add the concepts, the glossary text, the site tags, swaps and notes.**
- [ ] **Step 4: Run** `npm test`. Expected: PASS. If `checkPath` reports a fault, the tables in Tasks 2 to 5 are the authority. Fix it with a tag move or one added sentence in the step text, and record the fix as a ruling in the commit message.
- [ ] **Step 5: Commit** as "feat(mixers): concepts, glossary wording and site tags, the Mixer Lab joins the concept walk".
- [ ] **Step 6 (controller): Browser check** of the site tab: the three notes sit under their fields in a 5G and a radar card, "Crest factor" opens the Terms dialog, and the Carriers state tooltip reads "the receiver's error correction".

---

### Task 7: Subtitle and docs

**Files:**
- Modify: `mixers/index.html` (header `<span>` and meta description), `README.md:11` and `:19`, `docs/ROADMAP.md`, `docs/auto-run/progress.md` (check only)

- [ ] **Step 1: Subtitle.** The header `<span>` reads "What a mixer does, and how a satellite link uses mixers". Add to `mixers/test/page.test.js`: `assert.match(html, /<span>What a mixer does, and how a satellite link uses mixers<\/span>/)`. Run it, see it fail, change the header, see it pass.
- [ ] **Step 2: README.** Line 11: the Mixer Lab opens on a 16-step Learn tab, then a Scenes tab with the five tone scenes and 28 experiments, and a C-band site tab. Line 19: `/mixers/?lesson=3` opens Learn step 3, and the Mixer Lab opens a tab with `?tab=learn`, `?tab=scenes` or `?tab=site`, and an experiment with `?scene=<id>&lesson=N`.
- [ ] **Step 3: ROADMAP.** In the part 3 line: piece 3 is done, the Mixer Lab's Learn tab, Scenes and C-band site tabs, rewritten experiments, and the Mixer Lab in the concept walk, with the design at `superpowers/specs/2026-12-04-mixer-rework-design.md`. The Link Budget Lab is next. Update the Mixer Lab's table row to mention the Learn tab, and drop "the rest of the Mixer Lab still waits for part 3".
- [ ] **Step 4: For the owner.** Confirm `docs/auto-run/progress.md` "For the owner" names both items the design's Order of work lists: the site's plain-word swaps with the `c-n-i` introduction, and the IP3, Compression and Saturation glossary rewording. The item is already there from the design stage, so add only a missing part: the step 1 noun swap ("the carrier's" in place of "its") and the two reworded `about` strings from Task 1.
- [ ] **Step 5: Run** `npm test`. Expected: PASS.
- [ ] **Step 6: Commit** `mixers/index.html mixers/test/page.test.js README.md docs/ROADMAP.md docs/auto-run/progress.md` as "docs: Mixer Lab tabs, subtitle and roadmap".
