# DVB-S2 Overlay Lab Rework Implementation Plan (part 3, piece 6)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The DVB-S2 Overlay Lab opens on a 12-step Learn tab that runs on the real controls with its own state, keeps today's page whole as a Simulator tab with 11 rewritten experiments, rewrites the text experts see to the writing standard, and joins the concept walk.

**Architecture:** `dvbs2/src/steps.js` holds the Learn steps as data (a `setup`, a pure `done(v, seen)`, `show` and `hide` lists, optional `events`, concept tags) plus `fullSetup`, `mergeState`, `shownRows`, `fixed` and a pure `learnView(L, start, seen)` built on `levels`, `monitor` and `videoState`, so every check, number and live text is testable in node by stepping the receiver at 80 ms frames. Learn state is `{ p, rx, block, paused, t, history, merBase }`, its own copy beside the Simulator's. The block table, health colours, Tracking text, IQ label and alert line move to a pure `src/readouts.js`, the history plot to `src/plots.js`, and the control ranges to `src/controls.js`. `src/address.js` turns the address into a tab and a step. `main.js` mounts `lib/learn.js`'s runner, and every element carries a `data-row` name, shown in Learn only once a step up to the current one lists it (the Mixer, Link Budget and Interference pattern).

**Tech Stack:** Vanilla JS ES modules, Vite, `node --test`. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-05-dvbs2-rework-design.md` (commit 47ff0d3; stand-in brainstorm `.superpowers/sdd/dvbs2-brainstorm.md`; umbrella `docs/superpowers/specs/2026-12-03-part3-audience-rework-design.md`). The closest finished build: `docs/superpowers/plans/2026-12-05-interference-rework.md` and its ledger `.superpowers/sdd/2026-12-05-interference-rework/progress.md`.

## Global Constraints

- Work on branch `auto/dvbs2`. Do not switch branches, push, open a browser, or kill processes. The controller does every browser step.
- No new simulation. `model.js` gains one line, `export const isTracking = (rx) => TRACKING.has(rx.state);`, and nothing else. Its header ("There is deliberately no bitstream, encoder, IQ export or transmit path.") stays.
- Safety limits stay word for word. SatLab-1 and SATLAB-1 / CH 1 only, the overlay set only relative to the carrier, no IQ export, and the page note "A simulator with a fictional satellite, random symbols and locally drawn pictures. It generates no real DVB-S2 signal and has no transmit path. Unauthorized transmission to a satellite is illegal." shows at every Learn step and in the Simulator.
- Every number a Learn step or an experiment states is pinned by a test against `model.js` at the screen's one decimal (`t1`). A difference the text states is the difference of the two readings as the screen shows them (1.2 at −8.5 dB, 1.4 at +8.5 dB). Receiver timings are quoted as "about", to the tenth of a second the model gives at 80 ms frames.
- No text or check reads a network, clock or random value. The IQ samples, measured MER and broken picture blocks stay random in the drawing. Learn's view calls `monitor(p, rx, null, merBase)`, so `merAlarm` is never read. MER is quoted only as "far below the normal 16.0 dB" or "about".
- Learner text rules: `learnerTextFaults` is empty (no semicolons, no "floor", no "the noise"), no "it" or "its", no "on the left/right", each element located by naming its box ("the Service identity row, in the Monitoring position box"). Each rendered part is at most 600 characters, and What's happening plus Do at most 700, in every live Do. They apply to Learn, all 11 experiments, the ramp captions, block notes, alert lines, chain key, IQ labels and page notes.
- **The Restart note costs 107 characters.** "These readings are from the step’s setup with the Do done. Restart step and do the step again to see them." is appended with a space, so any What happened built with `fixed()` is at most 493 characters before the note. A What happened that must run longer is written live for every state and never takes the note.
- **Every live branch is true in every state the shown controls reach**, including controls left changed from earlier in the step, Pause, Content authentication ticked or not, and Link C/N at 6 and 24 dB. A setup resets every parameter, so nothing carries from an earlier step.
- **No step passes on arrival or on leftover state.** Every step has a `setup`, `apply` replaces the whole Learn state, and `begin` clears the seen events. **Every check from step 5 on also requires Link C/N at 16 dB** (`cn16(v)`: `near(v.p.cnDb, 16)`), and from step 5 on a moved Link C/N replaces the Do and What happened with one line asking for 16 dB back.
- A check that waits for a named slider value uses `near(a, b)`: `Math.abs(a - b) < 0.25`, half of every slider's 0.5 step.
- **A view copies its state.** `learnView` copies `p` and `rx`. Canvas draws return before drawing when the canvas is 0 wide or high. No code assigns `className` to an element that carries `data-row` (toggle classes instead).
- `render()` in Learn runs in this order: mark rows, sync controls, chain, status, history, video, then the seen events, `lesson.render()` and `lesson.check(seen)` last. `apply` sets state only and never renders.
- **Layout fit is measured, never estimated.** The controller measures in the browser at 1280×800, each step passed, What happened open on the step's longest rendered text (the Learn sweep reports which state gives it), and every element the step's text names must end at 785 px or less. Implementers may estimate only to pick a first cut. `HIDE` and `FIT` take the controller's numbers, and each entry's comment records the measured bottom edge. Steps 6, 9, 10 and 12 are measured first.
- **Tests check behaviour.** A source-text regex is allowed only for the render order, the `className` rule, the hook names and the CSS rules, where no DOM exists in node.
- **Test-time budget:** `npm test` passed 915 tests in about 165 s before this plan. Firm budget (stand-in, plan review): `npm test` under 200 s and `node --test dvbs2/test/sweep.test.js` alone under 30 s, so the Troubleshooter piece keeps headroom under the 4-minute ceiling. Interference's sweep ran in about 6 s, so 30 s is a ceiling, not a target. Every task's run step reports both times in its commit message. Over budget, cut the sweep's random-state counts and frame bursts first, never a `NAMED` value or the pairs grid. Give `npm test` a 6-minute timeout.
- **A rename that experts see is applied everywhere**, tests and docs included. Plans, specs, reviews and `.superpowers/` are history and are not edited.
- Files have CRLF line endings in the working copy (`core.autocrlf=true`). Keep each file's endings, and write new files with CRLF.
- Commit messages end with these two lines, written to a scratch file outside the repo and committed with `git commit -F <file>`:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  `Claude-Session: https://claude.ai/code/session_01WSfxwHokgJsYvHMGSZ6C6M`

## Review Focus

1. **Tab switch mid-action.** Simulator ramping or paused on experiment 8, then Learn, then back; and Learn paused mid-capture at step 8, then the Simulator, then back. Expected: each tab returns frozen exactly as left (the Simulator resumes, it does not reset), the other tab's parameters, receiver, history, block, pause, ramp and address are untouched. Pinned by Task 2's separate-state tests and the Task 2 controller walk.
2. **A fast drag through step 10's window.** The learner drags from +10 dB straight to −3 dB, skipping −2 dB between frames, or stops at −1 dB. Expected: no pass, a live Do line that names what to do. A drag that lands on −2 dB records the hold on the input event. Pinned by Task 4's step 10 tests.
3. **Controls moved after a pass.** Link C/N to 6 or 24 dB, another MODCOD, Content authentication toggled, Pause, the overlay pushed past +3 dB in steps 4 to 7. Expected: What happened stays true, with no "NaN", "undefined", "Infinity" or "–". Pinned by the Learn sweep in Task 2, extended in Tasks 3 and 4.
4. **Hidden canvases and the dock.** The IQ plot hidden at step 1, the history plot until step 5, a resize while hidden, and the phone dock's Ramp button pressed in Learn. Expected: no draw on a 0-size canvas, the plots draw once shown, and the Ramp button is hidden and inert in Learn. Pinned by Task 1's 0-size test and Task 2's dock tests.
5. **Old links.** `/dvbs2/`, an outside `?lesson=8`, `?lesson=capture`, `?tab=simulator&lesson=8`, `?tab=simulator&lesson=12`, `?tab=bogus&lesson=3`, and Interference experiment 6's link. Expected: Learn 1, Learn 8, Learn 9, experiment 8, experiment 1, Learn 3, experiment 8. Pinned by Task 2's address tests and Task 4's step-id cases.

---

### Task 1: Page hooks, pure readouts, and the history plot

**Files:**
- Create: `dvbs2/src/controls.js`, `dvbs2/src/readouts.js`, `dvbs2/src/plots.js`, `dvbs2/pins.js`, `dvbs2/test/page.test.js`, `dvbs2/test/sweep.test.js`
- Modify: `dvbs2/index.html`, `dvbs2/src/main.js`, `dvbs2/src/model.js` (the `isTracking` line), `dvbs2/test/model.test.js`

**Interfaces:**
- Produces, in `controls.js`: `SLIDERS = { ratioDb: [-30, 15, 0.5], cnDb: [6, 24, 0.5] }`, `CHOICES = { modcod: Object.keys(MODCODS), authOn: [false, true], overlayOn: [false, true] }`, `IDS = [...Object.keys(SLIDERS), ...Object.keys(CHOICES)]`.
- Produces, in `readouts.js` (pure, no DOM), each moved from `main.js` unchanged in this task:
  - `num(v, unit = 'dB')`.
  - `BLOCKS: [id, zone, name, note][]` (14 rows) and `blockNote(id)`, today `` `${name}: ${note}` ``.
  - `blockHealth(id, zone, rx, p)`: today's function on explicit arguments, with the dead ternary `id === 'demux' ? 'bad' : 'bad'` reduced to `'bad'` (both blocks stay red, risk 11).
  - `tracking(rx)`: `'None' | 'Unknown signal' | 'Unexpected service' | 'Expected service'`, today's `identity`, using `isTracking(rx)` and `isDecoding(rx)`.
  - `iqLabel(rx)`: today's canvas label (`` `tracking: ${tracking(rx).toLowerCase()}` `` or `'no phase lock'`).
  - `alertLine(p, rx, merDb, merBase)`: today's `monAlert` text.
- Produces, in `plots.js`: `drawHistory(canvas, history, t)`, today's function, returning right after `prepare` when `w` or `h` is 0.
- Produces, in `pins.js` (outside `test/`, so `node --test` does not run it): `t1(x)`, `stripNames(t)` (removes `step N`, `steps N`, `Part N`, `experiment N`, `Learn step N`, `lab 1`, and the names `Es/(N+I)`, `C/(N+I)`, `Es/N0`, `C/N`, `DVB-S2`, `SatLab-1`, `SATLAB-1 / CH 1`, `H.264`, `ATSC 3.0`, `L-band`, every MODCOD name, longest first), and `run(L, seconds, dt = 0.08)`: `L` with `rx` stepped by `stepReceiver` frame by frame and `t` advanced, copying, never writing through.
- `index.html` gains `data-row` names (a control's `<label>` takes the control id):
  - Labels: `overlayOn`, `ratioDb`, `cnDb`, `modcod`, `authOn`. Buttons: `ramp`, `rampDown`, `pause`, `restart`.
  - Each `dt`/`dd` pair takes the `dd`'s id on both halves: `rxState`, `rxSource`, `mer`, `esNeed`, `monLevel`, `monMer`, `monId`, `monAuth`, `trueSource`, `esCarrier`, `esOverlay`, `monCarrier`.
  - Key spans: `key:ok`, `key:warn`, `key:bad`, `key:taken`, `key:overlayUp`.
  - Others: `chainBox` (the section), `blockNote`, `monAlert`, `lessonBox`, the three video sections `srcCarrier`, `srcOverlay`, `decoded`, the Received IQ section `iq`, the history section `history`, and the page note `safetyNote` (which gains `id="safetyNote"`).
  - The two chain label divs and the two chain rows: `chainTx` on the "Uplink and satellite" label and `#chainTx`, `chainRx` on the "Receive site" label and `#chainRx`.
  - The two `.col` divs get ids `colMain` and `colSide`.

- [ ] **Step 1: Capture today's texts.** Before changing code, run today's `blockHealth`, `identity`, IQ label and `monAlert` logic from `main.js:55-148` in a scratch script over these states, and paste the results into `page.test.js` as `GOLDEN`: `settle` at Overlay −25, −10, −7, 0, +3 and +10 dB, each with authentication off and on, plus Link C/N 6.5 dB with the overlay off. Each state at `merDb` `null`, 10 and 15.5, `merBase` 16.
- [ ] **Step 2: Write the failing tests.** `page.test.js` reads `index.html` and `src/main.js` as text, sets `globalThis.window = { devicePixelRatio: 1 }`, and uses Interference's fake canvas (a Proxy context that logs each call).

```js
const ROWS_ON_PAGE = ['overlayOn', 'ratioDb', 'cnDb', 'modcod', 'authOn', 'ramp', 'rampDown', 'pause', 'restart',
  'rxState', 'rxSource', 'mer', 'esNeed', 'monLevel', 'monMer', 'monId', 'monAuth', 'trueSource', 'esCarrier', 'esOverlay', 'monCarrier',
  'key:ok', 'key:warn', 'key:bad', 'key:taken', 'key:overlayUp', 'chainBox', 'chainTx', 'chainRx', 'blockNote', 'monAlert', 'lessonBox',
  'srcCarrier', 'srcOverlay', 'decoded', 'iq', 'history', 'safetyNote'];
test('every planned row is on the page', () => { for (const r of ROWS_ON_PAGE) assert.match(html, new RegExp(`data-row="${r}"`), r); });
test('the chain labels carry the row names of the chains under them', () => {
  for (const r of ['chainTx', 'chainRx']) assert.equal((html.match(new RegExp(`data-row="${r}"`, 'g')) ?? []).length, 2, r);
});
test('the slider table matches the page', () => {
  for (const [id, [min, max, step]] of Object.entries(SLIDERS)) assert.match(html, new RegExp(`id="${id}" type="range" min="${min}" max="${max}" step="${step}"`), id);
  assert.equal((html.match(/type="range"/g) ?? []).length, Object.keys(SLIDERS).length);
});
test('the readouts keep today\'s texts', () => {
  for (const [name, p, rx, merDb, rows] of GOLDEN) assert.deepEqual([BLOCKS.map(([id, zone]) => blockHealth(id, zone, rx, p)), tracking(rx), iqLabel(rx), alertLine(p, rx, merDb, 16)], rows, name);
});
test('a blocked picture keeps Demux + auth and the Video decoder red', () => {
  const p = { ...DEFAULTS, ratioDb: 10, authOn: true }, rx = settle(p);
  assert.deepEqual(['demux', 'display'].map((id) => blockHealth(id, 'rx', rx, p)), ['bad', 'bad']);
});
test('the safety note stays word for word', () => {
  assert.match(html, /<p class="note" id="safetyNote" data-row="safetyNote">A simulator with a fictional satellite, random symbols and locally drawn pictures\. It generates no real DVB-S2 signal and has no transmit path\. Unauthorized transmission to a satellite is illegal\.<\/p>/);
});
test('the history plot and the IQ plot draw nothing on a 0-size canvas', () => {
  const log = []; drawHistory(fake(0, 0, log), [{ t: 0, carrier: 16, overlay: -25, mer: 15, need: 6.6 }], 1);
  drawConstellation(fake(0, 220, log), { samples: [], ideal: [] }); assert.deepEqual(log.filter((c) => c !== 'setTransform'), []);
});
test('no code overwrites the class of a row element', () => assert.deepEqual(main.match(/\w+\.className = /g), ['arrow.className = ']));
```

`model.test.js` gains: `isTracking` is true for `carrierLock`, `fecLock`, `locked`, `degraded`, `fecFail` and false for `lost`, `searching`, `frameSync`.

`sweep.test.js` starts the shared harness (one file, no shared test module):
- `NAMED = { ratioDb: [-25, -15, -10.5, -10, -9.5, -8.5, -8, -7.5, -7, -6.5, -3, -2.5, -2, -1.5, 0, 2, 2.5, 3, 7, 7.5, 8.5, 10, 12], cnDb: [6, 6.5, 7, 7.5, 8, 10, 12, 16, 20, 24] }`.
- `values(id)`: a slider's min, max, `DEFAULTS` value and `NAMED[id]`, a choice's every value. `grid(base, ids, pairs = true)`, `rng(seed)` (mulberry32) and `randomStates(base, ids, n, seed)` as in `interference/test/sweep.test.js`, on plain params (`{ ...p, [id]: x }`).
- `receivers(start, p)`: the distinct `{ state, source }` receivers met by `run` from `start` at `p` for 3.2 s, plus `settle(p)`, so every reachable receiver state on either signal is sampled (risk 14).
- `clean(t, at)`: a string, `learnerTextFaults(t)` empty, at most 600 characters, no `NaN`, `undefined`, `Infinity` or `–`. `cleanLearn(t, at)`: `clean` plus no `/\b(it|its)\b|on the (left|right)/i`.
- A self-check test, as Interference's: the helpers cover what they promise, `clean` throws on a semicolon, a dash and a 601-character string, and `cleanLearn` throws on "its".

- [ ] **Step 3: Run** `node --test dvbs2/test/`. Expected: FAIL, the modules and rows do not exist.
- [ ] **Step 4: Move the code and add the hooks.** `main.js` imports from `readouts.js` and `plots.js` and renders exactly what it rendered before. Change nothing the page shows, apart from both blocked blocks staying red as before.
- [ ] **Step 5: Run** `npm test` and `node --test dvbs2/test/sweep.test.js`. Expected: PASS, 915 + the new tests.
- [ ] **Step 6: Commit** `dvbs2/` as "refactor(dvbs2): row names, pure readouts and the history plot", with both times.
- [ ] **Step 7 (controller): Browser check.** All 11 walkthrough lessons, a ramp up and down, Pause and Reset lab look and behave as on `main`. Resize to 390 px and back.

---

### Task 2: Tabs, addresses, Learn's own state, the Learn panel and layout, and step 1

**Files:**
- Create: `dvbs2/src/steps.js`, `dvbs2/src/address.js`, `dvbs2/test/steps.test.js`, `dvbs2/test/address.test.js`
- Modify: `dvbs2/index.html` (nav, Learn panel, `colLearn`, CSS), `dvbs2/src/main.js`, `dvbs2/src/lessons.js` (`lessonParams`, `lessonRx`), `dvbs2/test/page.test.js`, `dvbs2/test/sweep.test.js`, `lib/suite.js` (the dock action button's id), `interference/src/lessons.js:75`, `interference/test/lessons.test.js:24`

**Interfaces:**
- Consumes: `mountLearn`, `lessonFromSearch`, `tabFromSearch`, `part` from `lib/learn.js` (unchanged: it builds "Open the Simulator tab" from `tab: 'simulator'`), `parseLesson`, `writeLesson`, `mountSuite` from `lib/suite.js`, everything Task 1 produces.
- Produces, in `steps.js` (pure, no DOM):
  - `LEARN_BASE = { ...DEFAULTS, overlayOn: false }` (Link C/N 16, 8PSK 2/3, authentication off, the overlay off).
  - `O(ratioDb, extra = {})`: `{ p: { overlayOn: true, ratioDb, ...extra } }`.
  - `fullSetup(setup = {})`: `p = { ...LEARN_BASE, ...setup.p }`, returns `{ p, rx: settle(p), block: setup.block ?? 'demod', paused: false, t: 0, history: [], merBase: NORMAL_MER_DB }`. A setup is `{ p?, block? }`.
  - `mergeState(L, change)`: `{ ...L, ...change, p: { ...L.p, ...change.p } }`. The receiver is kept: a change moves the receiver only through frames, as on the page.
  - `near(a, b)`, `cn16(v)`.
  - `learnView(L, start = null, seen = new Set())`: `{ p, rx, block, paused, t, merBase, l, m, video, start, seen }` with `p` and `rx` copies, `l = levels(p)`, `m = monitor(p, rx, null, L.merBase)`, `video = videoState(rx, p)`.
  - `fixed(own, text, done, { cn = false } = {})`: `{ own, done, after }`. `after(v)` returns the C/N line when `cn` and Link C/N is off 16 dB. Otherwise the text, with the Restart note appended once a control in `IDS` outside `own` differs from `v.start.p`, or `done(v, v.seen)` is false.
  - `cnLine(v)`: one live line, built from `num(v.p.cnDb)`, saying Link C/N, in the Simulation box, reads that value, and asking for 16 dB back because this step's check and readings need 16 dB. At most 160 characters.
  - `shownRows(steps, i)`: the union of `show` for steps `0..i`, plus `ALWAYS`, minus `steps[i].hide ?? []`.
  - `ALWAYS = ['sourcesBox', 'safetyNote']`, `NEVER_IN_LEARN = ['lessonBox', 'overlayOn', 'ramp', 'rampDown', 'restart']`.
  - `STEPS: Step[]`, `Step = { id, title, what, do, after, setup, done(v, seen), show, hide?, events?(v): string[], introduces, uses, tab? }`.
- Produces, in `lessons.js`: `lessonParams(k)`: `DEFAULTS` with every `set` from 0 to `k` applied, then `LESSONS[k].only`, what `applyLesson` reaches with no learner input. `lessonRx(k)`: `settle(lessonParams(k), LESSONS[k].peakDb)`.
- Produces, in `address.js`: `TABS = ['learn', 'simulator']` and `startFromSearch(search): { tab, lesson }`, a copy of Interference's, with `parseLesson(search, LESSONS.length)` for the Simulator.
- `lib/suite.js`: the dock's action button gets `` id = `${action.id}Dock` `` (`#rampDock` here, the only lab with an action).
- `main.js` state: `S = { tab: 'learn', learn: fullSetup(), sim: { p: { ...DEFAULTS }, rx: createReceiver(), history: [], merBase: NORMAL_MER_DB, t: 0, paused: false, ramping: false, rampDir: 1, rampView: false, block: 'demod', kept: null, lesson: 0, lastMer: null, shownState: '' } }` and `st = () => (S.tab === 'learn' ? S.learn : S.sim)`. Every control, the chain buttons, Pause, the loop and every draw read and write `st()`. Ramp up, Ramp down, Reset lab and the guided box act on `S.sim` only and return at once in Learn.
  - `render()` in Learn: `markRows()`, `syncControls()`, `renderChain()`, `renderStatus()`, `drawHistory(...)`, `renderVideo()`, then `const v = learnView(S.learn, learnStart, seen); for (const e of lesson.step.events?.(v) ?? []) seen.add(e); lesson.render(); lesson.check(seen);`. Each control's handler and Pause call `render()` in Learn, so an input event records events.
  - The loop advances only `st()`, and only when unpaused, then pushes the history row and renders. In Learn it renders through `render()` on every frame, so checks run every frame. Leaving a tab freezes that tab's receiver, and returning resumes the receiver as left.
  - `markRows()`: every `[data-row]` toggles `shown` on `shown.has(el.dataset.row)`.
  - Learn hooks: `apply: (setup) => { S.learn = fullSetup(setup); }`, `snapshot: () => structuredClone(S.learn)`, `restore: (snap) => { S.learn = structuredClone(snap); }`, `begin: (l) => { seen.clear(); shown = shownRows(STEPS, STEPS.indexOf(l)); learnStart = learnView(S.learn); render(); }`, `view: () => learnView(S.learn, learnStart, seen)`, `active: () => S.tab === 'learn'`, `openTab: show`.
  - `show(t)`: returns if `t === S.tab`. Sets `S.tab`, `body.dataset.tab`, each `tab-<x>` button's `aria-pressed` and `active` class. Learn clears the spotlight and `suite.related(null, false)`, writes `writeLesson(lesson.i)` and renders as left. The Simulator writes `writeLesson(S.sim.lesson, { tab: 'simulator' })` and renders as left (no reset, unlike Interference's tool tabs).
  - `applyLesson(i)` writes `writeLesson(i, { tab: 'simulator' })`. Reset lab resets `S.sim` only.
  - Startup: `const start = startFromSearch(location.search)` first. `S.sim.lesson = start.tab === 'simulator' ? start.lesson : 0` and the Simulator's setup applied to `S.sim` without writing the address, `body.dataset.tab = 'learn'`, `lesson.open(start.tab === 'learn' ? start.lesson : 0)`, then `show('simulator')` when the address asked for it.
  - `mountSuite` jumps: `[[['learnBox', 'lessonBox'], 'Lesson'], ['videoRow', 'Video'], ['controlBox', 'Controls']]`, action unchanged.
- `index.html`:
  - The nav: buttons `tab-learn` and `tab-simulator` ("Learn", "Simulator") with `aria-pressed`, and `<body data-tab="learn">`. The guided box's heading becomes "Guided experiment".
  - A third column `<div class="col" id="colLearn">` holding `<div id="learnBox">` with Interference's markup: `lTitle`, `lWhat`, `lDo`, `lAfterBox`, `lAfter`, `lFoot`, `lBtns` with `lRestart`, `lBack`, `lNext`. Styled as a section, hidden outside Learn.
  - CSS: `body[data-tab=learn] [data-row]:not(.shown) { display:none !important; }`, `body[data-tab=learn] section:not(.shown):not(:has(.shown)) { display:none !important; }`, `body:not([data-tab=learn]) #learnBox { display:none; }`, `body[data-tab=learn] #rampDock { display:none; }`. From 1180 px in Learn: three columns, `#colSide` (controls, Monitoring position, Simulator truth, note, Sources) first, `#colMain` (chain, video row, history) second, `#colLearn` third, with `#iq` about 220 px and `#history` about 130 px tall. The builder picks the widths, the controller's measure decides. The Simulator keeps today's layout. Under 1180 px in Learn the order is the Learn panel, the chain, the decoded video and IQ plot, the shown controls, Monitoring position, Simulator truth, the history plot, then the sent videos.

- [ ] **Step 1: Write the failing tests.**

`address.test.js`:
```js
const cases = [['', 'learn', 0], ['?lesson=8', 'learn', 7], ['?lesson=99', 'learn', 0], ['?lesson=nope', 'learn', 0], ['?tab=learn', 'learn', 0],
  ['?tab=simulator', 'simulator', 0], ['?tab=simulator&lesson=8', 'simulator', 7], ['?tab=simulator&lesson=12', 'simulator', 0], ['?tab=bogus&lesson=3', 'learn', 2]];
test('every address opens the tab and step the plan names', () => { for (const [q, tab, lesson] of cases) assert.deepEqual(startFromSearch(q), { tab, lesson }, q); });
test('the in-repo links open what the spec says', () => {
  assert.equal(INTF_LESSONS[5].see.href, '/dvbs2/?tab=simulator&lesson=8'); assert.equal(LESSONS[7].title, 'Capture');
  for (const f of ['index.html', 'lib/suite.js', 'README.md']) assert.match(read(f), /\/dvbs2\/["')]/, f);
  assert.deepEqual(LESSONS.map((l) => l.see?.href).filter(Boolean), ['/interference/?tab=experiments&lesson=2', '/troubleshoot/?lesson=6', '/interference/?tab=experiments&lesson=6']);
});
```
`interference/test/lessons.test.js:24` now expects `'/dvbs2/?tab=simulator&lesson=8'`.

`steps.test.js` defines `by(id)`, `arrive(s) = learnView(fullSetup(s.setup))`, `play(s, changes)` (each change in turn: `mergeState` for `p` and `block`, `run(L, x.frames)` for `{ frames: seconds }`, collecting `events` into a `Set` after each change and after every frame), `moved(s, changes)` (the view after `play`, with `arrive(s)` as start and the collected seen), and `textOf(s, changes)` (What's happening and Do at arrival, What happened at `moved`):
```js
test('every setup is the base plus the step\'s own changes, settled, unpaused, at t = 0', () => {
  for (const s of STEPS) { const L = fullSetup(s.setup); assert.deepEqual([L.paused, L.t, L.history, L.merBase], [false, 0, [], 16], s.id); assert.deepEqual(L.rx, settle(L.p), s.id); }
  assert.deepEqual(STEPS.map((s) => s.setup), SETUPS); // grows with each task, from the tables below
  assert.deepEqual(fullSetup().p, { ...DEFAULTS, overlayOn: false }); assert.equal(DEFAULTS.overlayOn, true); // setups copy, never write through
});
test('no step passes on arrival', () => { for (const s of STEPS) { const v = arrive(s); assert.equal(s.done(v, new Set(s.events?.(v) ?? [])), false, s.id); } });
test('a view copies the Learn state', () => {
  const L = fullSetup(O(-10)), v = learnView(L); L.p.ratioDb = 5; L.rx.state = 'lost';
  assert.equal(v.p.ratioDb, -10); assert.equal(v.rx.state, 'locked');
});
test('shownRows adds each step to the ones before, keeps the always rows, and drops the step\'s own hide list', () => { /* as Interference's */ });
test('every row a step shows exists, sits in a section the step shows, and no step shows a never-row', () => { /* BOX below */ });
test('step 1 passes on PL framing and on nothing else', () => {
  for (const id of BLOCKS.map((b) => b[0])) assert.equal(by('channel').done(moved(by('channel'), [{ block: id }]), new Set()), id === 'framing', id);
});
test('fixed notes a moved control, a Do undone, and a moved Link C/N', () => { /* as Interference's, plus { cn: true } at cnDb 15.5 returns cnLine alone */ });
```
`BOX` (read from `index.html` by hand): `ratioDb`, `cnDb`, `modcod`, `authOn`, `pause` → `controlBox`; `rxState`, `rxSource`, `mer` → `decoded`; `blockNote`, `chainTx`, `chainRx`, `key:*` → `chainBox`. Monitoring and truth rows sit in unnamed sections, which show by the `:has(.shown)` rule.

The numbers test, as Interference's: `PINNED[id]` lists every number string a step states. It renders `textOf(s, PASS[id])` plus each `ALSO[id]` branch, asserts each pin is in the text, removes them longest first, and asserts `stripNames(t)` has no digit. Each pin's model value is checked in a per-task "quotes the model" test with `t1`.

Step 1 pins: `20%` (the roll-off from lab 1). Model: `ROLLOFF` is 0.2 in `model.js` (read the file, the constant is not exported).

`page.test.js` gains (source regexes allowed here, see Global Constraints): the three Learn CSS rules and the `#rampDock` rule, the two tab buttons, the render order (`markRows()` before `renderChain(`, and every draw and `lesson.render()` before the last `lesson.check(seen)`), `const st = () => (S.tab === 'learn' ? S.learn : S.sim)`, no `S.p`, `S.rx`, `S.t`, `S.paused`, `S.block` or `S.history` outside `S.learn`/`S.sim`, exactly two `S.learn = ` (apply and restore), the ramp, rampDown and restart handlers each starting with a return in Learn, and the `begin` hook clearing `seen`. `lib/suite.test.js` gains: `mountSuite`'s action button gets the id `<action.id>Dock` (read `lib/suite.js`).

`sweep.test.js` gains the Learn sweep:
```js
test('every Learn part reads clean in every state its shown controls reach', (t) => {
  STEPS.forEach((s, i) => {
    const shown = shownRows(STEPS, i), ids = IDS.filter((id) => shown.has(id)), L0 = fullSetup(s.setup), start = learnView(L0);
    const seens = SEENS[s.id] ?? [[]]; let longest = ['', null];
    for (const p of [...grid(L0.p, ids), ...randomStates(L0.p, ids, 60, i + 1)]) for (const rx of receivers(L0.rx, p)) for (const paused of shown.has('pause') ? [false, true] : [false]) for (const seen of seens) {
      const v = learnView({ ...L0, p, rx, paused }, start, new Set(seen));
      for (const key of ['what', 'do', 'after']) cleanLearn(part(s[key], v), `${s.id}.${key} ${JSON.stringify({ p, rx, seen })}`);
      assert.ok(part(s.what, v).length + part(s.do, v).length <= 700, s.id);
      if (part(s.after, v).length > longest[0].length) longest = [part(s.after, v), { p, rx, seen }];
    }
    t.diagnostic(`${s.id} longest What happened ${longest[0].length}: ${JSON.stringify(longest[1])}`); // the controller measures this state
  });
});
```
`SEENS` lists each step's record states (step 10: `[[], ...[-2.5, -2, -1.5].flatMap((r) => [['hold', `hold:${r}`], ['hold', `hold:${r}`, 'letGo']])]`, so every quoted hold level is swept).

- [ ] **Step 2: Run** `node --test dvbs2/test/ interference/test/lessons.test.js lib/suite.test.js`. Expected: FAIL.
- [ ] **Step 3: Write `steps.js` with step 1, `address.js`, `lessonParams`, `lessonRx`, the dock id and the Interference link.** Step 1:
  - id `channel`, title "A TV channel inside a carrier", setup `{ block: 'source' }`, done `(v) => v.block === 'framing'`.
  - show `['chainBox', 'chainTx', 'blockNote', 'srcCarrier']`. introduces `['transport-stream', 'plheader']`, uses `['carrier', 'modcod', 'fec', 'constellation', 'roll-off', 'occupied-bandwidth', 'hpa', 'transponder', 'satellite-relay']`.
  - Text from the spec's step table. All three parts are plain strings. What happened does not use `fixed`, because the block note it quotes does not depend on any control.
- [ ] **Step 4: Run** the same tests. Expected: PASS.
- [ ] **Step 5: Build the shell** in `index.html` and `main.js`, as in Interfaces.
- [ ] **Step 6: Run** `npm test` and the sweep alone. Expected: PASS.
- [ ] **Step 7: Commit** as "feat(dvbs2): Learn and Simulator tabs, with step 1", with both times.
- [ ] **Step 8 (controller): Browser check and measure.**
  - `/dvbs2/` opens Learn step 1: the top chain row and its label, the note under the chain, the Carrier video (sent) box, the safety note and Sources. No control, receive row, IQ plot, history, Monitoring or truth box, ramp button or guided box. It passes on PL framing only.
  - `?tab=simulator&lesson=8` opens Capture, and a refresh stays there. Interference experiment 6's link opens it too.
  - Review Focus 1: Simulator experiment 8, Ramp up, Pause, Learn (step 1, unpaused, no spotlight, `?lesson=1`), Simulator (experiment 8, still paused mid-ramp, `?tab=simulator&lesson=8`). At 390 px the dock shows Ramp in the Simulator only, and pressing it in Learn is impossible.
  - Measure step 1 at 1280×800 passed (bottom of `blockNote` and the Carrier video (sent) box). Send the numbers to the implementer, who records them in the `HIDE`/`FIT` comments (no entry when everything ends at 785 px or less).

---

### Task 3: Learn steps 2 to 7

**Files:**
- Modify: `dvbs2/src/steps.js`, `dvbs2/index.html` (Learn CSS only), `dvbs2/test/steps.test.js`, `dvbs2/test/sweep.test.js` (`SEENS` only if needed)

**Interfaces:**
- Consumes: Task 2's `steps.js` helpers and the render order.
- Produces steps 2 to 7, and `HIDE`, `FIT` for them in `steps.test.js`.

| # | id | setup | done(v, seen) | show / hide | What happened | introduces | uses |
|---|---|---|---|---|---|---|---|
| 2 | `receive` | `{}` | `v.rx.state === 'degraded'` | `chainRx`, `key:ok`, `key:warn`, `key:bad`, `decoded`, `rxState`, `iq`, `mer`, `cnDb`, `esNeed` | live | ldpc, bch | lnb, iq, constellation, es-n0, cn, link-margin, lock-state, mer, transport-stream, plheader |
| 3 | `fec` | `{ p: { cnDb: 7 } }` | `v.rx.state === 'fecFail'` | | live | | lock-state, plheader, ldpc, fec, link-margin |
| 4 | `overlay` | `O(-15)` | `near(v.p.ratioDb, -10)` | `ratioDb`, `srcOverlay`, `key:overlayUp`, `esCarrier` | `fixed(['ratioDb'], …)` | overlay, es-n-i | interference, c-n-i, es-n0, modulated-interference, iq |
| 5 | `cliff` | `O(-10)` | `v.rx.source === 'carrier' && v.rx.state === 'fecFail' && cn16(v)` | `history` | `fixed(['ratioDb'], …, { cn: true })` plus the taken-over line | | lock-state, link-margin, ldpc, mer, overlay, es-n-i |
| 6 | `level` | `O(-6.5)` | `v.m.levelAlarm && cn16(v)` | `monLevel`, `monMer`, `monAlert`, `monCarrier` | live first sentence, `cnLine` | service-monitoring | compression, saturation, twta, power-robbing, mer |
| 7 | `harden` | `O(-3)` | `isDecoding(v.rx) && v.rx.source === 'carrier' && near(v.p.ratioDb, -3) && cn16(v)` | `modcod`, hide `cnDb` | live | | modcod, throughput, link-margin, es-n-i |

Live texts and branches (each branch true in the state that selects it):
- Step 2, What's happening: the spec's row is long. A first draft ran to 634 characters, a draft with every point at 544 (648 with the 104-character Do). Pin it with the Task 3 Step 7 `FIT`.
- Step 2, Do: the base Do, replaced when the Receiver row reads Demod locked, FEC failing by a line saying that is step 3's state and asking to raise Link C/N one step. What happened: the live margin (`t1(l.carrierEs) − t1(need)` as the screen shows them, 0.9 or 0.4 dB), the FEC decoder bar amber, the picture still clean, LDPC inner and BCH outer, so only the margin warns. Branches for Locked (raised back) and Demod locked, FEC failing (overshot after passing).
- Step 3, What happened: written live, because the spec's sample (573 characters) cannot take the Restart note and its "Half a dB … to −0.1 dB" holds only at 6.5 dB. Demod locked, FEC failing: lowering Link C/N from 7.0 dB to the live value took the margin from 0.4 dB to the live margin ("half a dB" only at 6.5 dB), then the sample's bar, arrow, PLHEADER, frozen-blocks and "RF is present" sentences. Marginal or Locked (raised back): the margin is above zero again, so FEC corrects every error.
- Step 4: What's happening at most 588 characters (the Do is 112). A draft holding every point of the spec's row measured 538, but a first draft at 594 ran to 706, so pin it. What happened with `fixed`: 9.0 dB, 2.4 dB above the 6.6 dB needed, Locked, a clean picture, round clouds on the Received IQ plot as Interference's modulated signal, the overlay's own symbol clock, and the restored analyzer sentence: one carrier shape about 0.2 dB taller, so an overlay hides on an analyzer and shows on the IQ plot and in MER. A draft of that What happened measured 479 characters (586 with the note).
- Step 5, What's happening names every line of the Es/(N+I) over time box (Carrier, Overlay, Measured MER, the dashed FEC threshold, the dotted acquire level that step 10 uses). What happened (`fixed`, at most 493): Marginal from −8 dB with 0.7 dB of margin, failing from −7 dB at −0.2 dB, as the carrier's line crossed the dashed line, "one dB of overlay past Marginal" counted from −8 dB (Correction 6), the demodulator still holding the carrier as in step 3. When the receiver has left the carrier (overlay past +2.5 dB), the Do and What happened are the spec's 176-character taken-over line.
- Step 6: What's happening and Do are the spec's samples (529 + 151 = 680). What happened is live: the spec's sample (517 characters) takes the Restart note to 624, over 600. Its first sentence quotes `+${t1(totalDb)} dB ⚠` and the overlay's live distance below the carrier, or "Total output vs normal no longer shows the alarm sign" when lowered back. The rest is the sample's: the +1.0 dB alarm in this model needed 4.5 dB more overlay than the −7 dB that took the service down, powers add and the tube compresses, MER fell far below the normal 16.0 dB first, so watch MER and decoding.
- Step 7, What happened: live on the MODCOD. QPSK 1/2 decoding: the Receiver row's live state (Marginal for one frame, then Locked, Correction 3), 1.7 dB of margin, one data bit per symbol where 8PSK 2/3 carried two, so half the data, QPSK 3/4 still failing at −1.3 dB, hardening helps only while your carrier is the stronger signal. Do when the overlay is moved off −3 dB: set the overlay back to −3 dB. Do when the chosen MODCOD fails: that MODCOD's need in brackets is above 2.7 dB.
- From step 5 on, Link C/N off 16 dB replaces the Do and What happened with `cnLine(v)` (step 7 hides Link C/N, so the line never shows there).

`PASS` and `PINNED` (every model value checked with `t1` in "steps 2 to 7 quote the model"):

| id | PASS | pinned strings | model values |
|---|---|---|---|
| receive | `[{ p: { cnDb: 7.5 } }, { frames: 0.08 }]` | `16 dB`, `6.6 dB`, `0.9 dB` | `levels(LEARN_BASE)`: `carrierEs` 16.0, `need` 6.6. At 7.5 and 7.0: 0.9 and 0.4 on the readings, state `degraded` |
| fec | `[{ p: { cnDb: 6.5 } }, { frames: 0.08 }]` | `7.0 dB`, `0.4 dB`, `6.5 dB`, `−0.1 dB` | at 6.5 and 6.0: −0.1 and −0.6, `fecFail`, `videoState` frozen |
| overlay | `[{ p: { ratioDb: -10 } }]` | `15 dB`, `12.4 dB`, `−10 dB`, `9.0 dB`, `2.4 dB`, `6.6 dB`, `about 0.2 dB` | `carrierEs` at −15 and −10, `totalDb` at −10 is 0.24 |
| cliff | `[{ p: { ratioDb: -7 } }, { frames: 0.08 }]` | `−10 dB`, `−8 dB`, `0.7 dB`, `−7 dB`, `−0.2 dB` | settled states: −8.5 Locked (7.8), −8 and −7.5 Marginal (7.3, 6.9), −7 `fecFail` (6.4) |
| level | `[{ p: { ratioDb: -2.5 } }]` | `6.5 dB`, `+0.5 dB`, `−0.4 dB`, `16.0 dB`, `+1.0 dB`, `2.5 dB`, `4.5 dB`, `7 dB` | `totalDb` +0.5 and `carrierDb` −0.4 at −6.5, +1.0 at −2.5, +0.9 at −3, `levelAlarm` false at −3 and true at −2.5 |
| harden | `[{ p: { modcod: 'QPSK 1/2' } }, { frames: 0.16 }]` | `2.7 dB`, `−3 dB`, `1.7 dB`, `−1.3 dB` | at −3: carrier 2.7, QPSK 1/2 +1.7, QPSK 3/4 −1.3. `throughputMbps` per symbol: 1 and 2 bits |

- [ ] **Step 1: Write the failing tests.**

```js
test('step 2 passes at Link C/N 7.5 and 7.0 dB, and not at 8.0 or 6.5 dB', () => {
  for (const [cn, ok] of [[7.5, true], [7, true], [8, false], [6.5, false]]) assert.equal(by('receive').done(moved(by('receive'), [{ p: { cnDb: cn } }, { frames: 0.16 }]), new Set()), ok, cn);
});
test('step 3 passes at 6.5 and 6.0 dB, and not at 7.0 dB', () => { /* same shape */ });
test('step 4 passes at −10 dB, and not at −10.5 or −9.5 dB', () => { /* same shape, no frames */ });
test('step 5 passes on the carrier failing at Link C/N 16 dB only', () => {
  const ok = (cs) => by('cliff').done(moved(by('cliff'), cs), new Set());
  for (const r of [-7, -3, 2.5]) assert.equal(ok([{ p: { ratioDb: r } }, { frames: 0.16 }]), true, r);
  assert.equal(ok([{ p: { ratioDb: -7.5 } }, { frames: 0.16 }]), false);
  assert.equal(ok([{ p: { ratioDb: 3 } }, { frames: 3 }]), false); // the receiver tracks the overlay
  assert.equal(ok([{ p: { cnDb: 6.5 } }, { frames: 0.16 }]), false); // Correction 5
});
test('step 6 passes from −2.5 dB, and not at −3 dB', () => { /* −2.5, −2, +3 pass; −3 fails; −2.5 with cnDb 16.5 fails */ });
test('step 7 passes on QPSK 1/2 at −3 dB only', () => {
  const ok = (cs) => by('harden').done(moved(by('harden'), [...cs, { frames: 0.16 }]), new Set());
  for (const m of Object.keys(MODCODS)) assert.equal(ok([{ p: { modcod: m } }]), m === 'QPSK 1/2', m);
  assert.equal(ok([{ p: { modcod: 'QPSK 1/2', ratioDb: -2.5 } }]), false);
});
test('steps 5 to 7 fail with Link C/N moved off 16 dB, and say so', () => {
  for (const id of ['cliff', 'level', 'harden']) { const v = moved(by(id), [...[PASS[id]].flat(), { p: { cnDb: 15.5 } }]); assert.equal(by(id).done(v, new Set()), false, id); }
  for (const id of ['cliff', 'level']) for (const cn of [6, 24]) { const v = moved(by(id), [{ p: { cnDb: cn } }]); assert.equal(part(by(id).do, v), cnLine(v), id); }
});
test('step 2 asks for one step back when overshot to FEC failing', () => { /* Do at cnDb 6.5 after a frame names step 3 and "raise Link C/N"; at 7.5 it does not */ });
test('step 5 says when the overlay has taken the receiver', () => { /* at +4 dB after 3 s, Do and What happened are the 176-character line */ });
test('step 7 shows MODCOD and hides Link C/N, and step 8 brings Link C/N back', () => { /* via shownRows */ });
test('steps 2 to 7 show the rows and carry the tags from the plan table', () => { /* TABLE as Interference's, with HIDE[id] as the fifth field */ });
test('the overlay slider is enabled wherever a step shows the slider', () => { STEPS.forEach((s, i) => { if (shownRows(STEPS, i).has('ratioDb')) assert.equal(fullSetup(s.setup).p.overlayOn, true, s.id); }); }); // risk 6, the spec's show rules
```

Extend `SETUPS`, `PASS`, `PINNED`. `HIDE` starts as `{ harden: ['cnDb'] }`, the spec's step 7 rule.

The named-row test, as Interference's, for every step with a `hide` list: no hidden row's name or short form appears, case-insensitive and standing alone, in any text the step can show (`textOf` at `PASS`, every live Do, and each `BRANCHES[id]` What happened). Names and short forms, state words included:
```js
const NAMES_OF = { rxState: 'Receiver|locked|marginal|lost|searching|frame sync|carrier lock|FEC lock|FEC failing', rxSource: 'Tracking|unknown signal|unexpected service|expected service',
  mer: 'MER', monMer: 'MER', esNeed: 'Needed to decode|needed', monLevel: 'Total output|level alarm|total level', monId: 'Service identity|identity|SATLAB-1 / CH 1|UNEXPECTED|waiting for FEC',
  monAuth: 'Content signature|signature|FAILED|verified', trueSource: 'Signal being tracked', esCarrier: 'Es/\\(N\\+I\\) carrier|two Es/\\(N\\+I\\) rows', esOverlay: 'Es/\\(N\\+I\\) overlay|two Es/\\(N\\+I\\) rows',
  monCarrier: 'Real carrier', monAlert: 'alert line|alarm line', blockNote: 'note under the chain|block’s note', chainTx: 'top row|Video encoder|Transport stream|BCH \\+ LDPC|Symbol mapper|PL framing|Pulse shaping|Upconvert|Satellite block',
  chainRx: 'bottom row|Dish \\+ LNB|Demodulator|FEC decoder|Demux|Video decoder', srcCarrier: 'Carrier video', srcOverlay: 'Overlay video', decoded: 'Decoded video|NO DECODED STREAM|BLOCKED',
  iq: 'IQ plot|Received IQ|dots|crosses|clouds', history: 'over time|dashed|dotted', cnDb: 'Link C/N|C/N', ratioDb: 'Overlay relative to carrier', modcod: 'MODCOD', authOn: 'Content authentication', pause: 'Pause',
  'key:ok': 'Working', 'key:warn': 'amber', 'key:bad': 'red', 'key:taken': 'pink', 'key:overlayUp': 'pink line' };
```
The self-check asserts `names('the Receiver row reads Marginal', 'rxState')`, `names('Demod locked, FEC failing', 'rxState')`, and `!names('BLOCKED: NOT AUTHENTIC', 'rxState')`, so "blocked" does not name "locked".

- [ ] **Step 2: Run** `node --test dvbs2/test/`. Expected: FAIL.
- [ ] **Step 3: Add steps 2 to 7.**
- [ ] **Step 4: Run** `npm test` and the sweep alone. Expected: PASS.
- [ ] **Step 5: Commit** as "feat(dvbs2): Learn steps 2 to 7", with both times.
- [ ] **Step 6 (controller): Browser walk and measure** of steps 2 to 7 at 1280×800. Each passes when done as the text says and not before. Measure step 6 first (`monAlert`, `monLevel`, `monMer`, `monCarrier`), then the rest of the spec's measure table, each step passed with What happened open on the sweep's longest state. Send every bottom edge to the implementer.
- [ ] **Step 7: Pin the fit.** For each named element past 785 px, add a step-level hide in the spec's order: `chainTx` from step 5, the two sent-video sections where unnamed, unnamed Simulator truth rows, then any other unnamed element, never a named one. Then cut the step's text, pinned by `FIT[id]` (What's happening plus Do at arrival), never below what the Do needs. Only if both fail, the step scrolls and the controller adds an owner note in `docs/auto-run/progress.md` naming the step, the element and how far past 785 px it ends. Update `TABLE` with the hide lists, add `test('steps on the fit list fit What\'s happening and Do above the rows they name', …)`, run `npm test`, and commit as "fix(dvbs2): fit Learn steps 2 to 7 at 1280x800", listing each hide list and `FIT` value. The controller re-measures.

---

### Task 4: Learn steps 8 to 12

**Files:**
- Modify: `dvbs2/src/steps.js`, `dvbs2/index.html` (Learn CSS only), `dvbs2/test/steps.test.js`, `dvbs2/test/address.test.js`, `dvbs2/test/sweep.test.js` (`SEENS.hold`)

**Interfaces:**
- Consumes: as Task 3, plus `isTracking`, `isDecoding`, `DEMOD_HOLD_DB`, `DEMOD_ACQUIRE_DB`.
- Produces steps 8 to 12. Step 10 has `events`. Step 12 has `tab: 'simulator'`, so the runner shows "Open the Simulator tab" once done.

| # | id | setup | done(v, seen) | show | What happened | introduces | uses |
|---|---|---|---|---|---|---|---|
| 8 | `lost` | `O(0)` | `v.rx.source === 'overlay' && isTracking(v.rx) && cn16(v)` | `esOverlay`, `rxSource`, `trueSource`, `pause` | live | acquisition | plheader, reacquisition, lock-state, iq, cw |
| 9 | `capture` | `O(3)` | `v.rx.source === 'overlay' && isDecoding(v.rx) && cn16(v)` | `monId`, `key:taken` | live | capture, service-identity | acquisition, overlay, modcod, transport-stream |
| 10 | `hold` | `O(10)` | `seen.has('hold') && seen.has('letGo') && v.rx.source === 'carrier' && cn16(v)` | | live | hysteresis | acquisition, reacquisition, lock-state, es-n-i |
| 11 | `auth` | `O(10)` | `v.p.authOn && v.video.mode === 'blocked' && cn16(v)` | `authOn`, `monAuth` | `fixed(['authOn'], …, { cn: true })` | content-authentication | capture, service-identity |
| 12 | `restore` | `O(10, { authOn: true })` | `v.rx.source === 'carrier' && isDecoding(v.rx) && v.p.ratioDb < -14.75 && cn16(v)` | | live | cid | service-identity, service-monitoring, reacquisition, geolocation, content-authentication |

Step 10's events (this plan's call for "hold, then release"): `hold` when `v.rx.source === 'overlay'`, `v.p.ratioDb` within −2.5 to −1.5 dB (`near` at both ends) and `cn16(v)`. `letGo` only once `v.seen.has('hold')`, when `v.rx.state === 'lost' && v.rx.source === 'overlay' && cn16(v) && v.l.overlayEs < DEMOD_HOLD_DB`: the demodulator losing the overlay for the overlay's own weakness, never for a lowered Link C/N. The last clause (stand-in, plan review) stops a quick Link C/N dip: lowered to 6 dB at −2 dB the receiver goes Lost on the overlay, and with Link C/N back at 16 dB inside the 0.7 s of Lost, `cn16` alone would record `letGo` with the overlay still reading −2.1 dB. The Lost state lasts about 0.7 s, so the frames catch it. Events run on every frame and on the slider's input event (Task 2's `render()`), and `begin` clears them on arrival, Back and Restart.

Live texts and branches:
- Step 8: What's happening at most 424 characters, so the spec's 276-character Do fits under 700 (a draft measured 350). What happened reads the live receiver: Carrier lock or later on the overlay quotes the carrier's fall to −3.1 dB (the reading at +3 dB, or the live reading above +3), Lost, one large ring with no phase lock unlike a tone's small rings, then Searching, Frame sync on the strongest headers, Carrier lock, about 2.6 s, Tracking Unknown signal. Overshot to decoding (from +7.5 dB): the same, plus "FEC now decodes the overlay, which step 9 explains". Do while Lost, Searching or Frame sync: keep watching. Do while still on the carrier under +3 dB: raise the overlay to +3 dB.
- Step 9: What happened quotes the overlay's Es/(N+I) live, never a +10 dB number. Locked on the overlay: the chain's bars turn pink. Marginal on the overlay (+7.5 and +8 dB): the FEC decoder bar is amber and the other receive bars pink, so the text does not say "the chain turns pink". Both: Tracking Unexpected service, Service identity UNEXPECTED with the alarm line telling the operator to escalate, DVB-S2 alone does not prove who sent a valid signal, a receiver follows only a signal that matches the receiver's settings, so most strong co-channel interference just denies service. No text lists what an overlay must match.
- Step 10: What's happening and Do measured 360 + 252 = 612 as drafted. Do lines: hold recorded → Part 2 only (181 as drafted). Receiver on the carrier with no recorded release (no hold yet, or released while Link C/N was off 16 dB) → "the receiver let go of the overlay before the hold and release were recorded … press Restart step" (259 as drafted), because the receiver cannot return to the overlay without the learner raising the overlay again. Receiver on the overlay above −1.5 dB → lower further to −2 dB. What happened is the spec's sample (573), with the first sentence reading the level where the hold was recorded (at −2.5 dB −2.6 and 2.3, at −1.5 dB −1.6 and 1.3) and the release sentence reading the overlay row live. The hold level is recorded as a second event, `hold:<ratioDb>` (−2.5, −2 or −1.5), and What happened quotes the first one recorded: `seen` is a `Set`, which keeps first-insertion order, and every recorded level is a true reading.
- Step 11: What happened `fixed` at most 493 characters. The spec's sample is 494, 601 with the Restart note, so the builder cuts at least one character. Do when the overlay was lowered first and the carrier's content verifies: raise the overlay back, or press Restart step.
- Step 12: What's happening (333 as drafted) and Do (210) from the spec. Live Do when the carrier decodes but the overlay is above −15 dB (Marginal at −8 dB, ruling 5): lower to −15 dB or lower (238 as drafted). What happened is live (a draft measured 591): Service identity read waiting for FEC through Lost, Searching, Frame sync and Carrier lock, then SATLAB-1 / CH 1, and Content signature read verified once FEC locked, about 3 s after the overlay left, reacquisition time as in Interference, identity is evidence not proof, CID names a cooperating transmitter, report time, frequency, identity and levels to the satellite operator, who can geolocate the uplink, and "Unauthorized transmission to a satellite is illegal." With Content authentication unticked, the Content signature clause reads that Content signature reads off.

`PASS` and `PINNED`:

| id | PASS | pinned strings | model values |
|---|---|---|---|
| lost | `[{ p: { ratioDb: 3 } }, { frames: 2.4 }]` | `−0.2 dB`, `6.6 dB`, `−3.0 dB`, `+3 dB`, `−3.1 dB`, `about 2.6 s` | at 0: both −0.2, `fecFail` on the carrier. 0 → +3 at 80 ms: Lost from the first frame, Searching 0.8 s, Frame sync on the overlay 1.68 s, Carrier lock 2.24 s, FEC failing 2.64 s. `tracking(rx)` None through Frame sync, Unknown signal from Carrier lock |
| capture | `[{ p: { ratioDb: 10 } }, { frames: 0.16 }]` | `+3 dB`, `+10 dB`, `9.3 dB` | +7 fails (overlay 6.6), +7.5 Marginal (7.1), +8.5 Locked (8.0, 1.4 on the readings), +10 9.3. `monitor` at +10: UNEXPECTED, `idAlarm` |
| hold | `[{ p: { ratioDb: -2 } }, { frames: 0.16 }, { p: { ratioDb: -3 } }, { frames: 3 }]` | `+10 dB`, `−3.0 dB`, `−1.5 dB`, `−2 dB`, `−3 dB`, `−2.1 dB`, `1.8 dB`, `−3.1 dB` | at −2: overlay −2.1, carrier 1.8, still `fecFail` on the overlay. At −3: overlay −3.1, Lost 0.16 s, Frame sync on the carrier 1.76 s, FEC failing on the carrier 2.72 s. `DEMOD_HOLD_DB`, `DEMOD_ACQUIRE_DB` |
| auth | `[{ p: { authOn: true } }]` | none (`ATSC 3.0` is stripped) | `monitor` FAILED, `videoState` blocked, the receiver on the overlay |
| restore | `[{ p: { ratioDb: -15 } }, { frames: 3.2 }]` | `−15 dB`, `about 3 s` | from +10: FEC failing 0.08 s, Lost 0.16 s, FEC lock 2.72 s (SATLAB-1 / CH 1, verified), Locked 3.12 s, carrier 12.4 |

- [ ] **Step 1: Write the failing tests.**

```js
test('step 8 passes from Carrier lock on the overlay, frame by frame, and not before', () => {
  const s = by('lost'), at = (sec) => moved(s, [{ p: { ratioDb: 3 } }, { frames: sec }]);
  for (const sec of [0.08, 0.8, 1.68]) assert.equal(s.done(at(sec), new Set()), false, sec); // Lost, Searching, Frame sync
  for (const sec of [2.24, 2.64, 4]) assert.equal(s.done(at(sec), new Set()), true, sec);
  assert.equal(s.done(moved(s, [{ p: { cnDb: 6, ratioDb: 2 } }, { frames: 3 }]), new Set()), false); // the receiver takes the overlay, but Link C/N moved
});
test('step 9 passes from +7.5 dB, not at +7 dB, and not at +7 dB with Link C/N 24 dB', () => { /* frames 0.16 after each move */ });
test('step 10 records the hold, then the release, and nothing else passes', () => {
  const s = by('hold'), go = (cs) => { const v = moved(s, cs); return s.done(v, v.seen); };
  assert.deepEqual([...moved(s, []).seen], []); // nothing on arrival at +10 dB
  assert.equal(go([{ p: { ratioDb: -3 } }, { frames: 3 }]), false); // the release alone
  assert.equal(go(PASS.hold), true);
  assert.equal(go([{ p: { ratioDb: -2 } }, { frames: 0.16 }, { p: { cnDb: 6 } }, { frames: 3 }, { p: { cnDb: 16 } }, { frames: 0.16 }]), false); // released by Link C/N
  assert.equal(go([{ p: { ratioDb: -1 } }, { frames: 0.16 }, { p: { ratioDb: -3 } }, { frames: 3 }]), false); // stopped above −1.5 dB
  assert.equal(go([{ p: { ratioDb: -2 } }, { frames: 0.16 }, { p: { cnDb: 6 } }, { frames: 0.16 }, { p: { cnDb: 16 } }, { frames: 3 }]), false); // a quick Link C/N dip inside Lost
});
test('step 10 records the hold on the input event even when the frames skip −2 dB', () => { /* play: one change to −2 with no frames, then −3 and frames: passes */ });
test('step 11 passes with the box ticked while captured, and not after the overlay was lowered', () => { /* lowered to −15, 3.2 s, then ticked: false */ });
test('step 12 passes at −15 and −30 dB from FEC lock, not before, and not at −8 dB', () => {
  const s = by('restore'), at = (r, sec) => s.done(moved(s, [{ p: { ratioDb: r } }, { frames: sec }]), new Set());
  assert.equal(at(-15, 2.64), false); assert.equal(at(-15, 2.72), true); assert.equal(at(-30, 2.72), true); assert.equal(at(-8, 4), false);
});
test('steps 8 to 12 fail with Link C/N moved off 16 dB', () => { /* each PASS plus cnDb 15.5 */ });
test('step 12 reads Content signature off when the box is unticked', () => { /* What happened with authOn false names "off", never "verified" */ });
test('there are 12 steps in the spec order, and the last opens the Simulator', () => {
  assert.deepEqual(STEPS.map((s) => s.id), ['channel', 'receive', 'fec', 'overlay', 'cliff', 'level', 'harden', 'lost', 'capture', 'hold', 'auth', 'restore']);
  assert.equal(STEPS.at(-1).tab, 'simulator'); assert.ok(STEPS.every((s) => !s.see)); assert.match(textOf(by('restore'), PASS.restore), /Unauthorized transmission to a satellite is illegal\./);
});
test('every step\'s What happened says how an operator recognizes or answers the effect', () => { /* one phrase per step from Safety in Learn: margin, PLHEADER, clouds, Es/(N+I) over time, MER, MODCOD, Tracking, identity, hysteresis, authentication, report */ });
test('the cross-step references point at the steps they name', () => { /* REFS from the texts, as Interference's */ });
```

`address.test.js` adds `['?lesson=capture', 'learn', 8]`, `['?lesson=restore', 'learn', 11]`, `['?lesson=12', 'learn', 11]`, `['?tab=learn&lesson=12', 'learn', 11]`.

Extend `SETUPS`, `PASS`, `PINNED`, `BRANCHES` (step 9 Marginal at +7.5 dB, step 10's three Do lines, step 12 at −8 dB and with authentication unticked).

- [ ] **Step 2: Run** `node --test dvbs2/test/`. Expected: FAIL.
- [ ] **Step 3: Add steps 8 to 12.**
- [ ] **Step 4: Run** `npm test` and the sweep alone. Expected: PASS.
- [ ] **Step 5: Commit** as "feat(dvbs2): Learn steps 8 to 12", with both times.
- [ ] **Step 6 (controller): Browser walk and measure** of steps 8 to 12. Measure steps 9, 10 and 12 first, each passed, What happened open on the sweep's longest state: step 9 `monId`, the Decoded video box, the chain key; step 10 both Es/(N+I) rows, the Receiver row, the history plot's dotted line; step 11 `authOn`, `monAuth`, the Decoded video box; step 12 `monId`, `monAuth`, the Receiver row; step 8 `esOverlay`, `trueSource`, the Tracking row, Pause, the IQ box. Walk: step 8 refuses Lost and Searching and passes at Carrier lock; step 10 refuses a straight drop to −3 dB and passes after −2 dB then −3 dB; step 12 refuses −8 dB, passes at −15 dB, and "Open the Simulator tab" opens experiment 1.
- [ ] **Step 7: Pin the fit**, as Task 3 Step 7, for steps 8 to 12, and commit as "fix(dvbs2): fit Learn steps 8 to 12 at 1280x800". The controller re-measures all 12 steps.

---

### Task 5: The 11 experiments and the text experts see

**Files:**
- Modify: `dvbs2/src/lessons.js`, `dvbs2/src/readouts.js`, `dvbs2/index.html` (chain key spans, guided box comment only), `dvbs2/test/page.test.js` (`GOLDEN` becomes the new text), `dvbs2/test/sweep.test.js`
- Create: `dvbs2/test/lessons.test.js`

**Interfaces:**
- Consumes: the concept ids from Tasks 2 to 4, `lessonParams`, `lessonRx`, `num`.
- Produces: every `LESSONS[k]` keeps `title`, `show` (a spotlight list of element ids), `set`, `see`, `only`, `peakDb` and `text({ p, l, rx })`, and gains `introduces: []` and `uses`. Order, count (11), every `set`, `only`, `peakDb` and the three `see` links stay exactly. Each text is live, guarded for every MODCOD, Link C/N, authentication, overlay ticked or not, and receiver state, and may end in one "Try this yourself:" question whose answer it never states. `blockNote(id)` returns the note alone (each note is now a whole sentence that names the block).

Experiments (the stand-in reviews this table). Numbers are the model's at the experiment's own start, `lessonParams(k)` and `lessonRx(k)`, read live:

| # | Title | Spotlight | Text states (pinned at start) | Try, every control named, and its answer (pinned) | uses |
|---|---|---|---|---|---|
| 1 | A healthy broadcast | `chainBox`, `controlBox`, `videoRow`, `esNeed`, `rxState` | A tour of the Simulator page: the chain, the three video boxes, the IQ plot, the history plot, the controls, Monitoring position and Simulator truth, Ramp up, Ramp down, Pause and Reset lab. Es/(N+I) carrier 16.0 dB, Needed to decode 6.6 dB. Keeps "this lab sets C/N directly, so its numbers differ from Link Budget" | With Overlay signal present unticked and MODCOD 8PSK 2/3, lower Link C/N one step at a time. What is the lowest Link C/N at which the Receiver row still reads Locked? **8.0 dB** (1.4 dB of margin; 7.5 dB reads Marginal) | carrier, modcod, es-n0, cn, fec, lock-state, iq, link-budget |
| 2 | Denser constellations | `iq`, `modcod`, `esNeed`, `rxState` | At Link C/N 16 dB with no overlay, 16APSK 3/4 leaves 5.8 dB and 32APSK 3/4 3.3 dB (16.0 against 10.2 and 12.7). More points per symbol, closer together | With Overlay signal present unticked and Link C/N at 12 dB, what is the densest MODCOD that still reads Locked? **16APSK 3/4** (1.8 dB. 32APSK 3/4 fails at −0.7 dB) | constellation, modcod, iq, es-n0, link-margin, lock-state |
| 3 | A second signal appears | `ratioDb`, `esCarrier`, `esNeed`, `iq` | Learn step 4. Overlay −15 dB: 12.4 dB, 5.8 dB above the 6.6 dB needed. Round clouds, unlike a tone's rings. `see` `/interference/?tab=experiments&lesson=2` kept | At Link C/N 16 dB on 8PSK 2/3, watch the failure with Ramp up, then find with the slider the highest Overlay relative to carrier that still decodes. **−7.5 dB** | overlay, es-n-i, interference, modulated-interference, iq, cw, link-margin |
| 4 | Near the cliff | `ratioDb`, `esCarrier`, `modcod`, `rxState` | Learn step 5. Overlay −8 dB: 7.3 dB, 0.7 dB above, Marginal, picture still clean | At Link C/N 16 dB on 16APSK 3/4, what is the strongest Overlay relative to carrier the channel survives? **−12 dB** | overlay, es-n-i, link-margin, lock-state, modcod, ldpc |
| 5 | Demod locked, FEC failing | `rxState`, `esCarrier`, `mer`, `iq`, `ratioDb` | Overlay −6.5 dB: 6.0 dB, 0.6 dB below. The PLHEADER keeps the demodulator tracking, nearest-point MER reads too high below threshold, RF present and quality the problem. `see` `/troubleshoot/?lesson=6` kept | With Overlay signal present ticked, at Link C/N 16 dB on 8PSK 2/3, raise Overlay relative to carrier one step at a time. At what level does the Receiver row first leave Demod locked, FEC failing? **+3 dB** (reads Lost: the carrier's Es/(N+I) falls to −3.1 dB, under the −3.0 dB hold) | lock-state, plheader, mer, es-n-i, fec |
| 6 | Service died, but the level barely moved | `monLevel`, `monMer`, `monCarrier`, `cnDb`, `overlayOn` | Learn step 6. Total output vs normal +0.5 dB, Real carrier vs normal −0.4 dB, the outage, MER far below normal | With Overlay signal present unticked and MODCOD 8PSK 2/3, set Link C/N to 6.5 dB, a fade that takes the same service down. What does Total output vs normal read? **+0.0 dB** | service-monitoring, compression, saturation, twta, mer, cn |
| 7 | Neither signal decodes | `esCarrier`, `esOverlay`, `rxState`, `iq`, `cnDb` | Learn step 8. Overlay 0 dB: both −0.2 dB against 6.6 dB, Demod locked, FEC failing held by the PLHEADER down to −3.0 dB in this model, not hysteresis yet, "experiment 9 shows where history matters". Cut to 600 | With Overlay signal present ticked and Overlay relative to carrier at 0 dB, raise Link C/N to 20 dB. What does Es/(N+I) carrier read? **−0.1 dB** (from −0.2 dB at 16 dB: the overlay, not the link, limits the signal) | es-n-i, plheader, lock-state, iq, cw, hysteresis, acquisition |
| 8 | Capture | `esOverlay`, `rxState`, `rxSource`, `monId`, `iq`, `decoded` | Overlay +10 dB: overlay 9.3 dB, 2.7 dB above. Frame sync, carrier lock, FEC lock, the injected picture, DVB-S2 alone does not prove the sender, most strong co-channel interference just denies service. Ramp up to watch each acquisition state | With Overlay signal present ticked, at Link C/N 16 dB on 8PSK 2/3, lower Overlay relative to carrier one step at a time from +10 dB. At what level does Service identity stop reading UNEXPECTED? **+7 dB** (reads waiting for FEC on the first frame. The overlay reads 6.6 dB against 6.6 dB needed, 6.598 in the model, so no text may say the overlay "reads under" the need at +7 dB) | capture, acquisition, service-identity, overlay, iq |
| 9 | Why the demod stays on it | `rxSource`, `trueSource`, `esCarrier`, `esOverlay`, `history` | Learn step 10, with `only` (8PSK 2/3 at 16 dB) and `peakDb: 12`. Overlay −2.5 dB: overlay −2.6 dB, carrier 2.3 dB, held on the overlay, −3.0 dB hold and −1.5 dB acquire. `see` `/interference/?tab=experiments&lesson=6` kept. Cut to 600 | With Overlay signal present ticked, at Link C/N 16 dB on 8PSK 2/3, lower Overlay relative to carrier one step at a time. At what level does the Receiver row first read Lost? **−3 dB** (on the first frame: the overlay's Es/(N+I) reads −3.1 dB, under the −3.0 dB hold. Signal being tracked then reads Carrier from Frame sync, about 1.7 s after the move. The question asks for Lost, not Carrier, because Carrier arrives 1.7 s late and a learner who steps on sooner would read it at −3.5 dB) | hysteresis, acquisition, reacquisition, es-n-i, lock-state |
| 10 | What monitoring sees | `monLevel`, `monCarrier`, `monMer`, `monId`, `monAlert` | Overlay +10 dB: Total output vs normal +1.9 dB with the alarm sign, Real carrier vs normal −8.5 dB, the per-signal rows are simulator truth, MER alarm, identity UNEXPECTED, identity is evidence not proof, CID | With Overlay signal present ticked, lower Overlay relative to carrier one step at a time from +10 dB. What does Total output vs normal read at the first level without the alarm sign? **+0.9 dB** (at −3 dB, at any Link C/N and MODCOD) | service-monitoring, service-identity, cid, compression, twta, mer |
| 11 | Defense: authenticate content | `authOn`, `monAuth`, `decoded`, `monId` | Learn steps 11 and 12. FAILED, BLOCKED: NOT AUTHENTIC, viewers still off air. Keeps "Encryption alone does not prove origin", the list of what authentication cannot protect, and "Unauthorized transmission to a satellite is illegal." Shows the next-lab link | With Overlay signal present and Content authentication ticked, at Link C/N 16 dB on 8PSK 2/3, lower Overlay relative to carrier to −15 dB. What does Service identity read once Content signature reads verified? **SATLAB-1 / CH 1** (about 2.7 s after the move. On 32APSK 3/4 or at Link C/N 6 dB the carrier never verifies) | content-authentication, capture, service-identity, geolocation |

Experiment 2's title changes from "What the IQ plot shows" to "Denser constellations" (this plan's call, the spec's variant). The others keep their titles.

**Text experts see** (approved by the stand-in at plan review, 2026-12-05; owner item 7 points here). Every old string is replaced by the new one, and no old string is left in `dvbs2/` or its tests.

| Where | Today | New |
|---|---|---|
| Block note, Video source | Video source: The program picture. Here it is a locally drawn test pattern. | The Video source is the programme picture, here a test pattern drawn locally in the page. |
| Block note, Video encoder | Video encoder: Compresses the video, for example with H.264 or HEVC. Compression is why small errors can damage large areas of the picture. | The Video encoder compresses the video, for example with H.264 or HEVC. Compression is why a small error can damage a large area of the picture. |
| Block note, Transport stream | Transport stream: Combines video, audio and service information into a stream of packets, including the IDs a receiver uses to find a service. | The Transport stream combines video, audio and service information into a stream of packets, including the IDs a receiver uses to find a service. |
| Block note, BCH + LDPC | BCH + LDPC: Adds structured redundancy. The code rate, such as 2/3, is the fraction of bits that are real data. | BCH + LDPC adds structured redundancy, so the receiver can correct errors. The code rate, such as 2/3, is the fraction of bits that are real data. |
| Block note, Symbol mapper | Symbol mapper: Groups bits into symbols and places each one on the constellation. More points carry more data but need a cleaner signal. | The Symbol mapper groups bits into symbols and places each symbol on the constellation. More points carry more data but need a cleaner signal. |
| Block note, PL framing | PL framing: Adds a physical-layer header (PLHEADER) that helps receivers find each frame and learn its MODCOD. | PL framing adds a physical-layer header, the PLHEADER, which helps a receiver find each frame and learn the frame’s MODCOD. |
| Block note, Pulse shaping | Pulse shaping: A root-raised-cosine filter limits the occupied bandwidth without making symbols interfere with one another. | Pulse shaping is a root-raised-cosine filter, which limits the occupied bandwidth without making symbols interfere with one another. |
| Block note, Upconvert + HPA | Upconvert + HPA: Moves the signal to the uplink frequency and amplifies it for the antenna. | Upconvert + HPA moves the signal to the uplink frequency and amplifies the signal for the antenna. |
| Block note, Satellite | Satellite: A bent-pipe transponder amplifies everything in its band and shifts it to the downlink. It cannot tell one uplink from another. | The Satellite is a bent-pipe transponder, which amplifies everything in the transponder’s band and shifts the band to the downlink. A transponder cannot tell one uplink from another. |
| Block note, Dish + LNB | Dish + LNB: Collects the downlink, amplifies it and converts it to L-band. | Dish + LNB collects the downlink, amplifies the downlink signal and converts the signal to L-band. |
| Block note, Demodulator | Demodulator: Finds frames, recovers the carrier’s frequency and phase, and turns the waveform back into symbols. This is the IQ plot. | The Demodulator finds frames, recovers the carrier’s frequency and phase, and turns the waveform back into symbols, which the Received IQ plot shows. |
| Block note, FEC decoder | FEC decoder: Corrects symbol errors. It works almost perfectly above threshold and fails abruptly below it. | The FEC decoder corrects symbol errors. FEC works almost perfectly above threshold and fails abruptly below threshold. |
| Block note, Demux + auth | Demux + auth: Selects the service from the transport stream. If enabled, it also checks that content is authentic. | Demux + auth selects the service from the transport stream. With Content authentication ticked, Demux + auth also checks that the content is authentic. |
| Block note, Video decoder | Video decoder: Rebuilds the picture. Lost data shows up as blocks, freezes or a blank screen. | The Video decoder rebuilds the picture. Lost data shows up as blocks, freezes or a blank screen. |
| Alert, identity | Alarm: the received service does not match. Escalate to the satellite operator. | Alarm: the decoded service identity does not match the expected channel. Escalate to the satellite operator. |
| Alert, service down | Alarm: service is down, with no decoded stream. | Alarm: the service is down, with no decoded stream. |
| Alert, MER | Warning: MER is more than 3 dB below normal. | Warning: MER is more than 3 dB below the normal MER. |
| Alert, quiet outage tail | ␣Total level moved only +0.5 dB, so a level alarm alone would miss this. | ␣The total level moved only +0.5 dB, so a level alarm alone would miss this. (the number live, as today) |
| Alert, level | Warning: total level in the channel is above its normal value. | Warning: the total level in the channel is above the normal level. |
| Alert, low margin | Warning: under 1 dB of margin. | Warning: the margin is under 1 dB. |
| Alert, normal | Normal. | Normal: no alarm. |
| Chain key 1 to 4 | Working · Marginal or acquiring · Failed, and red arrows after it · Following the overlay | Working · Marginal or acquiring · Failed, with red arrows after the failed block · Following the overlay |
| Chain key 5 | Pink uplink into the satellite: the overlay | Pink line into the Satellite block: the overlay’s uplink |
| IQ label, tracking | tracking: expected service · tracking: unexpected service · tracking: unknown signal | Tracking the expected service · Tracking an unexpected service · Tracking an unknown signal |
| IQ label, no lock | no phase lock | No phase lock |
| Ramp, overlay with authentication | The receiver is decoding the stronger signal, but its content failed authentication, so nothing is displayed. Viewers are still off air. | The receiver decodes the stronger signal, the overlay, but the overlay’s content failed authentication, so nothing is displayed. Viewers are still off air. |
| Ramp, overlay | Captured. The IQ plot is sharp again, but around the other signal, and the injected picture is on screen. | Captured. The Received IQ plot is sharp again, but around the overlay, and the injected picture is on screen. |
| Ramp, carrier Locked | The receiver is following the carrier. Any second signal spreads the IQ dots, but FEC still corrects every error, so the picture stays clean. | The receiver follows the carrier. A second signal spreads the IQ dots, but FEC still corrects every error, so the picture stays clean. |
| Ramp, carrier Marginal | Under 1 dB of margin. The picture is still clean, but there is almost nothing left. | The margin is under 1 dB. The picture is still clean, but almost no margin is left. |
| Ramp, FEC failing | The demodulator is tracking frame headers, but there are more errors than FEC can correct. The picture breaks up, freezes, then goes blank. This is the state technicians call “demod locked, FEC failing”. | The demodulator tracks the frame headers, but the errors are more than FEC can correct. The picture breaks up, freezes, then goes blank. Technicians call this state demod locked, FEC failing. |
| Ramp, Lost | Interference is now too strong for the demodulator to hold the frame headers and phase. Without a phase reference every point spins around the center, so the constellation smears into one large ring. A tone, by contrast, draws a small ring around each point. | The interference is now too strong for the demodulator to hold the frame headers and the phase. Without a phase reference every point spins around the centre, so the constellation smears into one large ring. A tone, by contrast, draws a small ring around each point. |
| Ramp, Searching | The receiver is searching for frame headers it can lock to, and there is no decoded picture. | The receiver searches for frame headers to lock to, and no picture is decoded. |
| Ramp, Frame sync | The receiver found frame headers. Until FEC decodes the stream, it cannot tell whose signal this is. | The receiver found frame headers. Until FEC decodes the stream, the receiver cannot tell whose signal the receiver follows. |
| Ramp, Carrier lock | Carrier frequency and phase are recovered, so the constellation snaps back into points. | (unchanged) |
| Ramp, FEC lock | FEC is correcting the stream, so its service information can finally be read. | FEC corrects the stream, so the stream’s service information can finally be read. |
| Ramp title | Overlay ramp | (unchanged) |
| Guided box heading | Guided walkthrough | Guided experiment |

Every new string was checked on 2026-12-05: `learnerTextFaults` is empty and none says "it" or "its".

- [ ] **Step 1: Write the failing tests** in `lessons.test.js`, with `start(k) = { p: lessonParams(k), rx: lessonRx(k) }`, `rendered(k, x = start(k))` = `LESSONS[k].text({ p: x.p, l: levels(x.p), rx: x.rx })`, and `after(k, change, seconds)` that runs the receiver frame by frame from the start with the change applied:

```js
test('the experiment count, order, sets and links stay', () => {
  assert.equal(LESSONS.length, 11); assert.deepEqual(LESSONS.map((l) => l.set), SETS_TODAY); // copied from today's lessons.js
  assert.deepEqual([LESSONS[8].only, LESSONS[8].peakDb], [{ modcod: '8PSK 2/3', cnDb: 16 }, 12]);
  assert.equal(LESSONS[2].see.href, '/interference/?tab=experiments&lesson=2'); assert.equal(LESSONS[4].see.href, '/troubleshoot/?lesson=6'); assert.equal(LESSONS[8].see.href, '/interference/?tab=experiments&lesson=6');
  assert.match(rendered(10), /Encryption alone does not prove origin/); assert.match(rendered(10), /Unauthorized transmission to a satellite is illegal\./); assert.match(rendered(6), /experiment 9/);
});
test('applying experiments 1 to N with no learner input reaches the state each text describes', () => {
  assert.deepEqual([lessonRx(7).state, lessonRx(7).source], ['locked', 'overlay']); assert.deepEqual([lessonRx(8).state, lessonRx(8).source], ['fecFail', 'overlay']);
  assert.equal(t1(levels(lessonParams(8)).overlayEs), '−2.6');
});
test('variants name their Learn step', () => { for (const [k, n] of [[2, 4], [3, 5], [5, 6], [6, 8], [8, 10], [10, 11]]) assert.match(rendered(k), new RegExp(`Learn step ${n}\\b`), `experiment ${k + 1}`); });
test('every number an experiment states is pinned to the model', () => { /* PINS[k] from the table, each Try's named values included; stripNames leaves no digit */ });
test('every Try answer holds in the model under exactly the conditions the Try names', () => {
  const P = (x) => ({ ...DEFAULTS, ...x }), steady = (p) => settle(p);
  assert.equal(steady(P({ overlayOn: false, cnDb: 8 })).state, 'locked'); assert.equal(steady(P({ overlayOn: false, cnDb: 7.5 })).state, 'degraded'); // 1
  assert.equal(t1(levels(P({ overlayOn: false, cnDb: 12, modcod: '16APSK 3/4' })).carrierEs - 10.2), '1.8'); assert.ok(levels(P({ overlayOn: false, cnDb: 12, modcod: '32APSK 3/4' })).carrierEs < MODCODS['32APSK 3/4']); // 2
  // 3 and 4: the last 0.5 dB step that decodes is −7.5 dB on 8PSK 2/3 and −12 dB on 16APSK 3/4, at Link C/N 16 dB.
  // 5: from lessonRx(4), stepping up 0.5 dB with 1 s at each level stays fecFail on the carrier through +2.5 dB and leaves at +3 dB, Lost; on QPSK 1/2 the answer differs.
  assert.equal(levels(P({ overlayOn: false, cnDb: 6.5 })).totalDb.toFixed(1), '0.0'); assert.equal(steady(P({ overlayOn: false, cnDb: 6.5 })).state, 'fecFail'); // 6
  assert.equal(t1(levels(P({ ratioDb: 0, cnDb: 20 })).carrierEs), '−0.1'); // 7, any MODCOD
  // 8: from lessonRx(7), stepping down 0.5 dB, serviceId stays UNEXPECTED through +7.5 dB and reads waiting for FEC at +7 dB.
  // 9: from lessonRx(8), stepping down, fecFail on the overlay at −2.5 dB, Lost on the first 80 ms frame at −3 dB (overlay −3.1), Frame sync on the carrier at 1.68 s.
  // 10: the first 0.5 dB step down from +10 with levelAlarm false is −3 dB, reading +0.9, at Link C/N 6, 16 and 24 dB.
  // 11: from settle at +10 with authOn, −15 dB reaches FEC lock on the carrier at 2.72 s with serviceId SATLAB-1 / CH 1 and authResult verified. On 32APSK 3/4, or at Link C/N 6 dB, authResult stays waiting.
});
test('every experiment introduces nothing and uses only concepts its text relies on', () => { LESSONS.forEach((l) => { assert.deepEqual(l.introduces, []); assert.ok(l.uses.length > 0); }); });
test('the text experts see is the approved table', () => { /* EXPERT: [old, new] pairs from the table; each new string is what readouts.js, rampCaption, blockNote and index.html give; no old string remains */ });
```

`page.test.js`: `GOLDEN` takes the new strings for the same states (the health colours do not change).

`sweep.test.js` gains:
```js
test('every experiment reads clean with each control at each value, in every receiver state reached', () => {
  LESSONS.forEach((l, k) => {
    const base = lessonParams(k), from = lessonRx(k);
    for (const p of [...grid(base, IDS, false), ...randomStates(base, IDS, 40, 100 + k)]) for (const rx of receivers(from, p)) cleanLearn(l.text({ p, l: levels(p), rx }), `experiment ${k + 1} ${JSON.stringify({ p, rx })}`);
  });
});
test('the ramp captions, block notes, alert lines, chain key and IQ labels read clean', () => {
  // every rampCaption over every receiver state on either signal, authentication on and off; every blockNote; alertLine over the Task 1 states at merDb null, 10 and 15.5;
  // the five chain key spans read from index.html; iqLabel over every receiver state.
});
```

- [ ] **Step 2: Run** `node --test dvbs2/test/`. Expected: FAIL.
- [ ] **Step 3: Rewrite the experiments and the expert text.** Experiments 7 and 9 are cut to 600 characters on their own setups (728 and 691 today). Every Try names each control its answer depends on, with that control's value.
- [ ] **Step 4: Rename check.** `git grep -n "Guided walkthrough\|tracking: \|no phase lock\|Pink uplink into the satellite\|under 1 dB of margin\." -- . ':!docs/reviews' ':!docs/superpowers' ':!.superpowers' ':!dist'` finds nothing in `dvbs2/`, its tests, `README.md` or `docs/ROADMAP.md`.
- [ ] **Step 5: Run** `npm test` and the sweep alone. Expected: PASS.
- [ ] **Step 6: Commit** as "feat(dvbs2): the 11 experiments and the text experts see, rewritten for the new audience", with both times.
- [ ] **Step 7 (controller): Browser check** on the Simulator: walk all 11, each spotlight lands on what the text names, Back and Next keep today's cumulative setup, each Try's answer shows on screen under the conditions it names, a ramp shows the new captions, the last shows the next-lab link.

---

### Task 6: Concepts, glossary and the walk

**Files:**
- Modify: `lib/concepts.js`, `lib/concepts.test.js`, `lib/suite.js` (`TERMS.PLHEADER`, `TERMS.CID`)

**Interfaces:**
- Consumes: the tags from Tasks 2 to 5.
- Produces, in `CONCEPTS` under `// Lab 6, DVB-S2 Overlay Lab.`, in the spec's order:
  - `transport-stream`: 'The stream of packets that carries a channel’s video, audio and service information, including the IDs a receiver uses to find the channel.'
  - `plheader`: `fromTerm('PLHEADER')`. `ldpc`: `fromTerm('LDPC')`. `bch`: `fromTerm('BCH')`. `es-n-i`: `fromTerm('Es/(N+I)')`. `hysteresis`: `fromTerm('Hysteresis')`. `cid`: `fromTerm('CID')`.
  - `overlay`: 'A second signal of the same kind sent on the same frequency as a carrier, from another uplink, which the satellite relays along with the carrier.'
  - `service-monitoring`: 'Watching whether a service decodes and how clean the service’s signal is, such as MER, not only the service’s level, because an overlay can take a service down while the level barely moves.'
  - `acquisition`: 'The steps a receiver takes to lock onto a signal: search for frame headers, frame sync, carrier lock, then FEC lock.'
  - `capture`: 'A receiver locking onto a stronger signal of the same kind instead of the wanted carrier. Until FEC decodes the stream, the receiver cannot tell whose signal the receiver follows.'
  - `service-identity`: 'The channel name and IDs carried inside the decoded stream, which show whose channel a receiver is decoding. They can be read only after FEC locks, and a label is evidence, not proof.'
  - `content-authentication`: 'A signature check on decoded content, so a receiver shows only content the channel’s owner signed. It keeps injected content off screen but cannot restore the service.'
- `TERMS.PLHEADER`: 'The DVB-S2 physical-layer header. It marks the start of each frame and carries the frame’s MODCOD, sent in a very robust modulation.' `TERMS.CID`: 'Carrier ID. A weak identifying signal sent with a cooperating carrier, so an operator can tell who is transmitting the carrier.'
- The walk: `REWORKED.dvbs2 = () => [...DVB.map((l) => ({ where: \`dvbs2 learn ${l.id}\`, ...l })), ...DVB_LESSONS.map((l, k) => ({ where: \`dvbs2 experiment ${k + 1}\`, ...l }))]`.

- [ ] **Step 1: Write the failing tests.** Import `STEPS as DVB` and `LESSONS as DVB_LESSONS`, add `dvbs2` to `REWORKED`, and:

```js
test('the DVB-S2 Overlay Lab takes Learn, then the experiments', () => {
  const w = path().map((s) => s.where).filter((x) => x.startsWith('dvbs2'));
  assert.equal(w.findIndex((x) => !x.startsWith('dvbs2 learn')), DVB.length); assert.equal(w.length, DVB.length + DVB_LESSONS.length);
});
test('the DVB-S2 Overlay Lab introduces overlay, capture, hysteresis and content authentication', () => {
  for (const id of ['overlay', 'capture', 'hysteresis', 'content-authentication']) assert.ok(DVB.some((s) => s.introduces.includes(id)), id);
});
test('the two glossary rewordings pass the text rules and keep the facts', () => {
  for (const t of [TERMS.PLHEADER, TERMS.CID]) assert.deepEqual(learnerTextFaults(t), []);
  assert.match(TERMS.PLHEADER, /the frame’s MODCOD/); assert.match(TERMS.CID, /weak identifying signal/); assert.doesNotMatch(TERMS.PLHEADER + TERMS.CID, /\bits?\b|low-level/);
});
```
The existing walk tests then check every new concept's text, that none is introduced twice, and that no new name matches a glossary term.

- [ ] **Step 2: Run** `node --test lib/concepts.test.js`. Expected: FAIL with "unknown concept transport-stream" and similar.
- [ ] **Step 3: Add the concepts and the two rewordings.** A new definition that fails `learnerTextFaults` is reworded within the spec's meaning and the change recorded in the commit message.
- [ ] **Step 4: Run** `npm test` and the sweep alone. Expected: PASS. If `checkPath` reports a fault, the step and experiment tables are the authority: fix it with a tag move or one sentence in the text, and record it as a ruling in the commit message.
- [ ] **Step 5: Commit** as "feat(dvbs2): concepts, glossary rewordings, and the DVB-S2 Overlay Lab joins the concept walk", with both times.

---

### Task 7: Subtitle and docs

**Files:**
- Modify: `dvbs2/index.html` (header `<span>`), `dvbs2/test/page.test.js`, `README.md:14` and the address line, `docs/ROADMAP.md`, `docs/auto-run/progress.md`

- [ ] **Step 1: Subtitle.** Add to `page.test.js`: `assert.match(html, /<span>What a DVB-S2 receiver does when a second signal lands on the receiver’s channel, how operators spot the overlay, and how operators defend the service<\/span>/)`. Run it, see it fail, change the header, see it pass.
- [ ] **Step 2: README.** Line 14: the DVB-S2 Overlay Lab opens on a 12-step Learn tab, then the Simulator with 11 guided experiments. The address line gains `?tab=learn|simulator`, and an experiment with `?tab=simulator&lesson=N`.
- [ ] **Step 3: ROADMAP.** In the part 3 line: piece 6 is done, the DVB-S2 Overlay Lab's Learn and Simulator tabs, rewritten experiments and expert text, and the lab in the concept walk, design at `superpowers/specs/2026-12-05-dvbs2-rework-design.md`. Update the lab's table row to mention the Learn tab. The Troubleshooter is next.
- [ ] **Step 4: For the owner.** The spec's ten items are already in `docs/auto-run/progress.md`. The stand-in added the plan-review items (the Simulator resuming as left, the approved "Text experts see" table, experiment 2's title and the block notes without "Name:"). Update only what the build changed: the hide lists, `FIT` caps and any scrolling step from Tasks 3 and 4's measures, and any ruling from Task 6.
- [ ] **Step 5: Run** `npm test` and the sweep alone. Expected: PASS.
- [ ] **Step 6: Commit** `dvbs2/index.html dvbs2/test/page.test.js README.md docs/ROADMAP.md docs/auto-run/progress.md` as "docs: DVB-S2 Overlay Lab tabs, subtitle and roadmap", with both times.
- [ ] **Step 7 (controller): Phone check** at 390 px: in Learn the order is the Learn panel, the chain, the decoded video and IQ plot, the shown controls, Monitoring position, Simulator truth, the history plot, then the sent videos, with no sideways scroll. The Lesson jump goes to the Learn panel in Learn and to the guided box in the Simulator, and the Ramp dock button shows only in the Simulator.

---

## Self-review

**Spec coverage.** Tabs and addresses, the old-links table, `address.js`: Task 2, with step ids in Task 4. Files split (`steps.js`, `LESSONS` kept, Interference's text reads of `lessons.js`): Tasks 2 and 5. State (`S.learn`, nothing crosses, freeze and resume, base, setup with `settle`, history, Normal MER, block, unpause): Task 2. Scenario table and Corrections 1 to 8: pinned in Tasks 3 to 5 (1.2 at −8.5 dB in step 5's model test, 1.4 at +8.5 dB in step 9's, Marginal then Locked in step 7's, the 2.7 s and 3.1 s restore in step 12's, the C/N loophole in each check from step 5). Stand-in rulings 1 (measure), 2 (Try questions), 3 (Text experts see), 4 (step 10 setup at +10 dB) and 5 (step 12 not on Marginal): Tasks 3 and 4's measure steps, Task 5's two tables, Task 4. The restored analyzer sentence: Task 3 step 4. Learn steps 1 to 12: Tasks 2 to 4. Show rules, never-in-Learn list, `data-row` names, `ALWAYS`, step 7's hide: Tasks 1 to 3. Learn layout, phone order, jump list, dock rule: Task 2, measured in Tasks 2 to 4, phone in Task 7. Experiments: Task 5. Concepts and glossary, crest factor not introduced: Task 6. Text rules and the length sweep: Task 1's harness, extended in Tasks 2 to 5. The Restart note: Task 2's `fixed`, sized in Global Constraints. Safety in Learn: Global Constraints and Task 4's step 12 and recognize-or-answer tests. Open roadmap items: nothing to build (step 2 says C/N is set directly, step 7 compares bits per symbol). Risks 1 to 15: 1 and 4 in Task 2's `fullSetup`, 2 and 13 in the frame-by-frame tests, 3 in step 1's setup, 5 in Task 2's dock rule, 6 by every setup from step 4 ticking the overlay (the sweep never shows `overlayOn` in Learn), 7 by keeping `#lessonText`, 8 in the sweeps, 9 in Task 2's address test, 10 in the measures, 11 in Task 1, 12 in step 5's text, 14 in `receivers`, 15 in `cn16`. Header subtitle and docs: Task 7.

**Plan calls the spec leaves open, listed for the stand-in:**
- The Try questions and answers for experiments 1, 5 and 7 to 11 (Task 5's table), each pinned under exactly the conditions it names. Experiment 2's title "Denser constellations".
- The "Text experts see" table (Task 5). Block notes become whole sentences that name the block, so the note renders alone, without "Name:".
- Step 10's two events, `hold` and `letGo`, with `letGo` recorded only after `hold` and only while Link C/N reads 16 dB, so a release by Link C/N never passes.
- What happened at steps 3 and 6 is written live, and step 11's is cut by at least one character: the spec's samples do not fit 600 with the 107-character Restart note.
- `isTracking` exported from `model.js` (one line, no new simulation), the dock action button's id `rampDock` in `lib/suite.js`, and `colLearn` as a third column so no element moves in the DOM.
- The Simulator resumes as left when the learner returns to the Simulator tab, where Interference's tool tabs reset (the spec's freeze-and-resume rule).
- Every experiment keeps today's `set`, so the cumulative setup does not change (owner item 8).
- Step ids: `channel`, `receive`, `fec`, `overlay`, `cliff`, `level`, `harden`, `lost`, `capture`, `hold`, `auth`, `restore`.

**Lessons from the Interference build, applied:** the controller measures every Learn task at 1280×800 with What happened open on the sweep's longest state, and `HIDE`/`FIT` take only measured numbers (progress.md rows 37 to 102 show estimates 20 to 140 px off); the named-row test covers state words and short forms from the start (ponytail 9, 10 and 11); shared test helpers sit in `dvbs2/pins.js` and `lessonParams` is exported (preflight F7); source regexes are limited to the four allowed kinds (preflight F8); every run step reports both times (preflight F9); a fit commit is titled `fix(...)` and updates `TABLE` (preflight F10); `textOf` takes a list of changes (preflight F11); no test needs a step a later task adds (preflight F1).

**Type consistency.** `fullSetup`, `mergeState`, `learnView(L, start, seen)`, `near`, `cn16`, `cnLine`, `O(ratioDb, extra)`, `fixed(own, text, done, { cn })`, `shownRows`, `ALWAYS`, `NEVER_IN_LEARN`, `SLIDERS`, `CHOICES`, `IDS`, `num`, `BLOCKS`, `blockNote`, `blockHealth(id, zone, rx, p)`, `tracking(rx)`, `iqLabel(rx)`, `alertLine(p, rx, merDb, merBase)`, `drawHistory(canvas, history, t)`, `lessonParams(k)`, `lessonRx(k)`, `isTracking(rx)`, `run(L, seconds, dt)`, `t1`, `stripNames`, `startFromSearch`, `TABS` and `st()` are named the same in every task that uses them.
