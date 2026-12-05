# Link Budget Lab Rework Implementation Plan (part 3, piece 4)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Link Budget Lab opens on a 17-step Learn tab that runs on the real sliders, keeps today's page whole as a Calculator tab with 12 rewritten experiments, and joins the concept walk.

**Architecture:** `linkbudget/src/steps.js` holds the Learn steps as data (a params `setup`, a pure `done(view, seen)`, `show` and `hide` lists, concept tags), plus `fullSetup`, `shownRows` and a pure `learnView(params)` built on `budget()`, so every check, every quoted number and every live text is testable in node. The page's pure pieces move out of `main.js`: control definitions to `src/controls.js`, table and Result text to `src/readouts.js`, the two canvases and the backoff note to `src/plots.js`. `src/address.js` turns the address into a tab and a step. `main.js` keeps two parameter sets, `S.learn` and `S.calc`, and mounts `lib/learn.js`'s runner. Elements carry `data-row` names, and in Learn an element shows only once a step up to the current one lists it (the Mixer's pattern).

**Tech Stack:** Vanilla JS ES modules, Vite, `node --test`. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-05-linkbudget-rework-design.md` (commit 0e9dac4; stand-in brainstorm and design review: `.superpowers/sdd/linkbudget-brainstorm.md`; umbrella: `docs/superpowers/specs/2026-12-03-part3-audience-rework-design.md`).

## Global Constraints

- Work on branch `auto/linkbudget`. Do not switch branches and do not push.
- No new simulation. `linkbudget/src/model.js` does not change. The only additions are the `data-row` hooks, the ladder's `{ stages, noise }` option, a step-level `hide` list, the Learn panel's place on the page, and the pure modules this plan moves code into.
- Every number a Learn step or an experiment states is pinned by a test against `model.js`. A reading the screen shows is quoted at the screen's precision (one decimal for dB, dBW, dBi, dB/K and dB-Hz, two for degrees). A difference the text states is the difference of the two readings as the screen shows them.
- Learner text rules (`lib/learner-text.js` and the writing standard): no semicolons, "the noise floor" only for the analyzer screen and "the receiver’s noise" for the link (never "the noise" alone), no "the noise line" or "the noise in" (name the level diagram's line "the pink dashed line, named Noise at the receiver in the legend"), say where an element is by naming its box (never "on the left/right"), repeat the noun instead of "it" or "its". Each step part (What's happening, Do, What happened) and each rendered experiment is at most 600 characters, measured on rendered text.
- A step part is a string or a function of the live view, `(v) => string`. Every part that reads a live value is guarded for every state the step's shown controls reach: no other carrier, overdriven, margin below 0, no MODCOD fits (`best` null), a backoff best point at the edge or none reachable, pointing that closes past a beamwidth, and a MODCOD change. One sweep harness, `linkbudget/test/sweep.test.js`, covers every live text: steps, experiments, the backoff note, the Result values and the table.
- No step passes on arrival. Each check waits for a value its setup does not have, and a test runs every `done` on its setup view with nothing seen.
- A check that waits for a named slider value uses `near(p, key, value)`: within half that slider's step. A check with a threshold holds it half-way between slider steps (step 7: 0.25 dB, step 16: 0.32 dB), never on a value one step can land on.
- Every step's setup is `LEARN_BASE` plus its own changes. Nothing a learner does in one step or in the Calculator reaches another step or tab.
- Any canvas draw returns at once on a 0-size canvas (the backoff plot is hidden in Learn until step 16).
- `render()` runs in this order: mark rows (Learn), then draw, then the tables and Result, then the Learn panel, then `lesson.check(seen)` last, all from one `budget()` of the active tab's current parameters. `applySetup` sets parameters only and never renders or checks, so no check reads the previous step's state.
- No network, clock or random value in Learn.
- Inbound links keep working: `/linkbudget/` opens Learn step 1, `/linkbudget/?lesson=N` opens Learn step N, `?tab=calculator&lesson=N` opens experiment N. `linkbudget/src/lessons.js` keeps its name, its `LESSONS` export and the link `/mixers/?scene=satTx&lesson=3` (read by `mixers/test/address.test.js`). No new link goes into Interference, DVB-S2 or the Troubleshooter.
- Files on this branch have CRLF line endings in the working copy (`core.autocrlf=true`). Keep each file's endings, and write new files with CRLF.
- `npm test` is the whole suite. It passes 719 tests before this plan and takes about 3 minutes, so give it a 6-minute timeout. `linkbudget/test/sweep.test.js` alone runs in under 30 s.
- Commit messages end with these two lines:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  `Claude-Session: https://claude.ai/code/session_01WSfxwHokgJsYvHMGSZ6C6M`
  Write the message to a scratch file outside the repo and run `git commit -F <file>`. PowerShell here-strings on standard input fail.

## Review Focus

1. Learn → Calculator → Learn in the middle of a step, and the reverse: each tab comes back on its own parameters, step or experiment, and spotlight, and the address names the tab now showing. Expected: nothing crosses. Pinned by Task 2's `main.js` structure test (only `params()` is written by a control, `S.calc` only by `applyLesson`, `S.learn` only by the Learn hooks) and its browser check.
2. A learner keeps moving sliders after a step passes, to a slider end or into overdrive. Expected: What happened still reads true, with no "NaN", "–" or a sentence about a term that is gone (step 11 with no MODCOD that fits, step 13 at 15 dB of rain, step 16 overdriven, step 15 back to 0 carriers). Pinned by the step sweep in Task 2, which Tasks 3 and 4 inherit.
3. The backoff plot appears for the first time at step 16, or after a phone-width resize while hidden. Expected: no error while the canvas is 0 px, and the plot draws as soon as the step shows it. Pinned by Task 1's 0-size test and Task 2's render-order test.
4. `?lesson=17` opened directly, Back to 16, Next to 17 again, and Restart on step 7 or 11 after Part 1. Expected: each opens from its own setup with the hidden controls at setup values (one other carrier, satellite G/T 3 dB/K), and Restart clears the step's seen events. Pinned by Task 4's step 17 tests and Task 2's restart test.
5. Step 13 reached Marginal without rain (a denser MODCOD or a smaller dish), and step 17 closed by lowering the rain. Expected: neither passes. Pinned by Task 4's step 13 and 17 tests.

---

### Task 1: Page hooks and pure readouts, with the Calculator unchanged

**Files:**
- Create: `linkbudget/src/controls.js`, `linkbudget/src/readouts.js`, `linkbudget/src/plots.js`, `linkbudget/test/page.test.js`, `linkbudget/test/sweep.test.js`
- Modify: `linkbudget/index.html` (ids and `data-row` only), `linkbudget/src/main.js`, `linkbudget/src/lessons.js` (`row:` names only)

**Interfaces:**
- Produces, in `controls.js`: `GROUPS` and `CONTROLS`, moved unchanged from `main.js:13-19` (`[id, name, min, max, step, unit, decimals]`), plus `stepOf(id): number`.
- Produces, in `readouts.js` (pure, no DOM):
  - `num(v, unit = 'dB', d = 1)`, moved from `main.js:11`.
  - `budgetRows(b): { key, name, value, strong }[]`, today's `renderTable` array with a key per row: `txPower`, `txLoss`, `txGain`, `txPoint`, `eirpUp`, `upPath`, `upAtm`, `satGt`, `cn0Up`, `ibo`, `obo`, `eirpDown`, `eirpOther` (only with a neighbour), `downPath`, `downAtm`, `rxPoint`, `rxGt`, `cn0Down`, `cim0`, `dist0` (only when finite), `cn0`.
  - `ROW_KEYS`, those 21 keys in that order.
  - `resultValues(b): Record<'rEs'|'rNeed'|'rMargin'|'rCn0'|'rCn'|'rEb'|'rMer'|'rRate'|'rLimit'|'rBest'|'rRain'|'rPoint', string>`, today's `renderResult` `set`.
  - `linkState(b): 'Overdriven' | 'Link closes' | 'Marginal' | 'Link does not close'` and `stateClass(b): 'good' | 'warn' | 'bad'`, today's rule at `main.js:185-187`.
- Produces, in `plots.js`:
  - `LADDER_STAGES = ['HPA', 'Uplink EIRP', 'At satellite', 'Downlink EIRP', 'At dish', 'After antenna']` and `ladderPoints(b): [name, dBW][]`.
  - `ladderScale(b): { hi, lo }`, from every stage and `b.noiseInRsDbw`, today's rule.
  - `drawLadder(canvas, b, { stages = null, noise = true, ring = [] } = {})`. `stages` is a `Set` of stage names to draw, or `null` for all. `noise` draws the noise line, its label and the gap line. `ring` lists stage names to ring. The scale is always `ladderScale(b)`.
  - `backoffNote(b, curve): string`, today's two `backoffNote` texts.
  - `drawBackoff(canvas, b, curve)`.
  - Both draws return right after `prepare` when `w` or `h` is 0.
- `index.html` gains: `data-row` on `#ladderBox`, `#backoffBox`, `#backoffNote`, `#lessonBox`, `#reset`, `#rState`, and on each Result `dt` and `dd` (the `dd`'s id on both). The table section gets `id="budgetBox"`. The level legend spans get `legend:carrier`, `legend:noise`, `legend:ringed`; the backoff legend spans `legend:bo-up`, `legend:bo-down`, `legend:bo-im`, `legend:bo-dist`, `legend:bo-total`, `legend:bo-dashed`.
- `main.js`: each slider `<label>` gets `dataset.row = id` and the MODCOD label `dataset.row = 'modcod'`. Each `tr` gets `dataset.row = 'row:' + key`. `spotTargets` maps `row:<key>` to `$('table').querySelector('[data-row="row:<key>"]')`. `drawLadder` rings the experiment's `stage:` names through `ring`.
- `lessons.js`: every `row:<label>` in a `show` list becomes `row:<key>` (the uplink "Atmosphere and rain" is `row:upAtm`).

- [ ] **Step 1: Capture today's table.** Before changing code, copy the `rows` array from `main.js:164-170` into a scratch node script, run it on `budget(DEFAULTS)` and `budget({ ...DEFAULTS, otherCarriers: 0 })`, and paste the two `[name, value, strong]` lists into `page.test.js` as `GOLDEN_ONE` and `GOLDEN_NONE`.

- [ ] **Step 2: Write the failing tests.** `page.test.js` reads `index.html`, `src/main.js` and `src/lessons.js` as text and sets `globalThis.window = { devicePixelRatio: 1 }`. A fake canvas is `{ clientWidth: w, clientHeight: h, width: 0, height: 0, getContext: () => ctx }` with a Proxy `ctx` that logs `arc` calls as `[x, y]`.

```js
const STATIC = ['ladderBox', 'backoffBox', 'backoffNote', 'lessonBox', 'reset', 'rState', 'rEs', 'rNeed', 'rMargin', 'rCn0', 'rCn', 'rEb', 'rMer', 'rRate', 'rLimit', 'rBest', 'rRain', 'rPoint',
  'legend:carrier', 'legend:noise', 'legend:ringed', 'legend:bo-up', 'legend:bo-down', 'legend:bo-im', 'legend:bo-dist', 'legend:bo-total', 'legend:bo-dashed'];
test('every planned row is on the page', () => { for (const r of STATIC) assert.match(html, new RegExp(`data-row="${r}"`), r); });
test('each Result row names both halves', () => {
  for (const id of STATIC.filter((r) => /^r[A-Z]/.test(r) && r !== 'rState')) assert.match(html, new RegExp(`<dt data-row="${id}">[^<]+</dt><dd id="${id}" data-row="${id}">`), id);
});
test('sliders, the MODCOD list and table rows carry their row names', () => {
  assert.match(main, /label\.dataset\.row = id/); assert.match(main, /dataset\.row = 'modcod'/); assert.match(main, /dataset\.row = `row:\$\{key\}`/);
});
test('the table keeps today\'s rows and values, now with keys', () => {
  const rows = (b) => budgetRows(b).map(({ name, value, strong }) => [name, value, !!strong]);
  assert.deepEqual(rows(budget(DEFAULTS)), GOLDEN_ONE); assert.deepEqual(rows(budget({ ...DEFAULTS, otherCarriers: 0 })), GOLDEN_NONE);
  assert.deepEqual(budgetRows(budget(DEFAULTS)).map((r) => r.key), ROW_KEYS);
});
test('experiments spotlight table rows by key', () => {
  for (const l of LESSONS) for (const k of l.show ?? []) if (k.startsWith('row:')) assert.ok(ROW_KEYS.includes(k.slice(4)), k);
});
test('the ladder scale does not move as stages appear', () => {
  const ys = (opts) => { const log = []; drawLadder(fake(600, 320, log), budget(DEFAULTS), opts); return log; };
  assert.deepEqual(ys({ stages: new Set(['HPA']), noise: false })[0], ys({})[0]); // the HPA point sits at the same height
});
test('the canvases draw nothing on a 0-size canvas', () => {
  const log = []; drawLadder(fake(0, 0, log), budget(DEFAULTS)); drawBackoff(fake(0, 0, log), budget(DEFAULTS), backoffCurve(DEFAULTS));
  assert.deepEqual(log, []);
});
test('the state line keeps today\'s rule', () => {
  assert.equal(linkState(budget(DEFAULTS)), 'Link closes'); assert.equal(linkState(budget({ ...DEFAULTS, downRainDb: 6.5, otherCarriers: 0 })), 'Marginal');
  assert.equal(linkState(budget({ ...DEFAULTS, downRainDb: 8 })), 'Link does not close'); assert.equal(linkState(budget({ ...DEFAULTS, txPowerW: 400 })), 'Overdriven');
});
```

`sweep.test.js` starts the one shared harness:
- `values(id)`: the control's min, max, `DEFAULTS[id]` and every value in `NAMED[id]`, where `NAMED = { txPowerW: [10, 25, 31, 40, 68, 120], txDishM: [7.6], txElDeg: [10], rxDishM: [0.6, 0.7, 1.5, 1.7, 1.8, 2.4], rxTempK: [55, 220], rsMsps: [2.5, 3, 10, 15], satGtDb: [-3], downRainDb: [6, 6.5, 7, 7.5, 8], rxPointDeg: [0.38, 0.4], otherCarriers: [0, 1, 2, 3, 4, 5] }`. `modcod` takes every key of `MODCODS`.
- `grid(base, ids, pairs = true)`: `base`, each id at each of its values, and, when `pairs`, every pair of two different ids at their values.
- `clean(t, at)`: `t` is a string, `learnerTextFaults(t)` is empty, `t.length <= 600`, and `t` has no `NaN`, `undefined`, `Infinity` or `–`.

```js
test('the page texts read clean in every state the Calculator reaches', () => {
  for (const p of grid(DEFAULTS, [...CONTROLS.map((c) => c[0]), 'modcod'], false)) {
    const b = budget(p), at = JSON.stringify(p);
    assert.doesNotMatch(backoffNote(b, backoffCurve(p)), /NaN|undefined|Infinity/, at);
    for (const v of Object.values(resultValues(b))) assert.doesNotMatch(v, /NaN|undefined|Infinity/, at);
    for (const r of budgetRows(b)) assert.doesNotMatch(r.value, /NaN|undefined|Infinity/, at);
  }
});
```

- [ ] **Step 3: Run** `node --test linkbudget/test/page.test.js linkbudget/test/sweep.test.js`. Expected: FAIL, the modules do not exist.
- [ ] **Step 4: Move the code and add the hooks.** Move `GROUPS`/`CONTROLS`, `num`, the table rows, the Result values, the state rule, `drawLadder`, `drawBackoff` and the note into the three new modules, change `main.js` to import them, and add the `data-row` attributes, keys and `ring` option. Change nothing the Calculator shows.
- [ ] **Step 5: Run** `npm test`. Expected: PASS, 719 + the new tests.
- [ ] **Step 6: Commit** `linkbudget/` as "refactor(linkbudget): page row names, table keys and pure readouts".
- [ ] **Step 7 (controller): Browser check.** All 12 walkthrough steps look as on `main`: the same sliders, ringed stages, spotlit table rows (step 5 spotlights the neighbour row), backoff plot and note, and Result. Resize to 390 px and back.

---

### Task 2: Tabs, addresses, Learn's own state, the Learn panel, and step 1

**Files:**
- Create: `linkbudget/src/steps.js`, `linkbudget/src/address.js`, `linkbudget/test/steps.test.js`, `linkbudget/test/address.test.js`
- Modify: `linkbudget/index.html` (header tabs, Learn panel, CSS), `linkbudget/src/main.js`, `lib/learn.js` (`render`), `lib/learn.test.js`, `linkbudget/test/sweep.test.js`, `linkbudget/test/page.test.js`

**Interfaces:**
- Consumes: `mountLearn`, `lessonFromSearch` from `lib/learn.js`, `parseLesson`, `writeLesson` from `lib/suite.js`, everything Task 1 produces, `budget`, `bestModcod`, `backoffCurve`, `rainMarginDb`, `pointingToleranceDeg`, `DEFAULTS` from `model.js`.
- Changes `mountLearn`'s `render()`: each of `what`, `do` and `after` may be a function, called with `view()`. A string part renders as today, so no analyzer, Peaker or Mixer step changes.
- Produces, in `linkbudget/src/steps.js` (pure, no DOM):
  - `LEARN_BASE = { ...DEFAULTS, otherCarriers: 0 }`.
  - `fullSetup(setup = {}) => ({ ...LEARN_BASE, ...setup })`, a complete params object.
  - `near(p, key, value): boolean`, `Math.abs(p[key] - value) < stepOf(key) / 2`.
  - `shownRows(steps, i): Set<string>`: the union of `show` for steps `0..i`, minus `steps[i].hide ?? []`.
  - `NEVER_IN_LEARN = ['reset', 'lessonBox', 'txPointDeg', 'upRainDb', 'rxElDeg', 'sfdDbWm2', 'satEirpDbw', 'rBest']`.
  - `VIRTUAL = /^(stage|ladder):/`: row names that are not on the page (`stage:<LADDER_STAGES name>` draws or rings a ladder point, `ladder:noise` draws the noise line).
  - `learnView(p, start = null)` returns `{ p, b: budget(p), state: linkState(b), start }` with lazy getters `best` (`bestModcod(p)`), `curve` (`backoffCurve(p)`), `rain` (`rainMarginDb(p)`) and `point` (`pointingToleranceDeg(p)`), so a text that does not read them costs one budget.
  - `part(step, key, v)`: the part as text, `typeof x === 'function' ? x(v) : x`.
  - `STEPS: Step[]`, `Step = { id, title, what, do, after, setup, done(v, seen): boolean, show: string[], hide?: string[], events?(v): string[], introduces: string[], uses: string[], tab?, see? }`. Every step has a `setup` object (`{}` for the base), so the runner always applies it.
- Produces, in `linkbudget/src/address.js`: `TABS = ['learn', 'calculator']` and `startFromSearch(search): { tab, lesson }`. `tab` is `?tab=` when it is in `TABS`, else `'learn'`. `lesson` (zero-based) is `lessonFromSearch(search, STEPS)` for Learn and `parseLesson(search, LESSONS.length)` for the Calculator.
- Seen events, recorded only in Learn: `modcod` when the MODCOD list changes, and each string a step's `events(v)` returns after a render.
- `main.js` state: `S = { tab: 'learn', learn: { ...LEARN_BASE }, calc: { ...DEFAULTS }, lesson: 0 }` and `params = () => (S.tab === 'learn' ? S.learn : S.calc)`. Sliders and the MODCOD list write `params()[id]`.
  - `render()`: `const p = params(), b = budget(p)`, then in Learn `markRows()`, then `syncControls`, `drawLadder` (Learn: `{ stages: <shown stage: names>, noise: shown.has('ladder:noise'), ring: <this step's stage: names> }`, Calculator: `{ ring: <experiment's stage: names> }`), the table, the backoff plot and note, Result, then in Learn `for (const e of lesson.step.events?.(v) ?? []) seen.add(e); lesson.render(); lesson.check(seen);` with `v = learnView(p, learnStart)`, and in the Calculator `renderLesson(b)` and the spotlight.
  - `markRows()`: every `[data-row]` gets `.shown` when `shown.has(el.dataset.row)`.
  - Learn hooks: `apply: (setup) => { S.learn = fullSetup(setup); }`, `snapshot: () => structuredClone(S.learn)`, `restore: (snap) => { S.learn = structuredClone(snap); }`, `begin: (l) => { seen.clear(); shown = shownRows(STEPS, STEPS.indexOf(l)); learnStart = learnView(S.learn); render(); }`, `view: () => learnView(S.learn, learnStart)`, `active: () => S.tab === 'learn'`, `openTab: show`.
  - `applyLesson(i)`: `S.lesson = i`, `writeLesson(i, { tab: 'calculator' })`, `S.calc = { ...DEFAULTS, ...LESSONS[i].set }`, `render()`.
  - `show(t)`: returns if `t === S.tab`. Sets `S.tab`, `body.dataset.tab` and each `tab-<x>` button's `aria-pressed`, clears the spotlight and `suite.related(null, false)`. Learn writes `writeLesson(lesson.i)` and Calculator `writeLesson(S.lesson, { tab: 'calculator' })`, then `render()`. Neither re-applies a setup: each tab comes back as the learner left it.
  - Startup: `const start = startFromSearch(location.search)` first. `S.lesson = start.tab === 'calculator' ? start.lesson : 0`, `S.calc = { ...DEFAULTS, ...LESSONS[S.lesson].set }`, `body.dataset.tab = 'learn'`, `lesson.open(start.tab === 'learn' ? start.lesson : 0)`, then `show('calculator')` when asked.
  - `mountSuite` jumps: `[[['learnBox', 'lessonBox'], 'Lesson'], ['ladderBox', 'Levels'], ['resultBox', 'Result'], ['controlsStart', 'Controls']]`.

- [ ] **Step 1: Write the failing tests.**

`lib/learn.test.js`:
```js
test('a step part may be a function of the view', () => {
  const { lesson, $ } = mount([step({ what: (v) => `x${v.n}`, do: 'd', after: (v) => `a${v.n}`, done: () => true })], { view: () => ({ n: 7 }) });
  lesson.open(0); assert.equal($('lWhat').text, 'x7'); lesson.check(new Set()); assert.equal($('lAfter').text, 'a7');
});
```
(Extend the file's `mount` helper with an optional `view` and record what `text` writes, if it does not already.)

`linkbudget/test/address.test.js`:
```js
// Learn cases past step 1 (?lesson=3, ?lesson=rain, ?lesson=17) are added in Task 4.
const cases = [['', 'learn', 0], ['?lesson=arrive', 'learn', 0], ['?lesson=99', 'learn', 0], ['?lesson=nope', 'learn', 0], ['?tab=learn', 'learn', 0],
  ['?tab=calculator', 'calculator', 0], ['?tab=calculator&lesson=11', 'calculator', 10], ['?tab=calculator&lesson=13', 'calculator', 0], ['?tab=bogus&lesson=1', 'learn', 0]];
test('every address opens the tab and step the plan names', () => { for (const [q, tab, lesson] of cases) assert.deepEqual(startFromSearch(q), { tab, lesson }, q); });
test('the links into this lab still open Learn', () => {
  for (const f of ['index.html', 'lib/suite.js', 'interference/src/lessons.js']) assert.match(readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8'), /["']\/linkbudget\/["']/, f);
  assert.match(readFileSync(new URL('../src/lessons.js', import.meta.url), 'utf8'), /\/mixers\/\?scene=satTx&lesson=3/);
});
```

`linkbudget/test/steps.test.js` keeps `by(id)`, `arrive(step) = learnView(fullSetup(step.setup))`, `moved(step, change) = learnView({ ...fullSetup(step.setup), ...change }, arrive(step))`, `seenAlong(step, changes)` (applies each change in turn and collects `events` into a `Set`), and `textOf(step, change)` (What and Do at arrival, What happened at `moved(step, change)`):
```js
test('every setup is the base plus the step\'s own changes', () => {
  for (const s of STEPS) assert.deepEqual(fullSetup(s.setup), { ...DEFAULTS, otherCarriers: 0, ...s.setup }, s.id);
  assert.deepEqual(STEPS.map((s) => s.setup), SETUPS); // SETUPS grows with each task, from the table in Task 4
});
test('no step passes on arrival', () => { for (const s of STEPS) assert.equal(s.done(arrive(s), new Set(s.events?.(arrive(s)) ?? [])), false, s.id); });
test('shownRows adds each step to the ones before and drops the step\'s own hide list', () => {
  const steps = [{ show: ['a', 'b'] }, { show: ['c'], hide: ['a'] }, { show: ['d'] }];
  assert.deepEqual([...shownRows(steps, 1)], ['b', 'c']); assert.deepEqual([...shownRows(steps, 2)], ['a', 'b', 'c', 'd']);
});
test('every row a step shows exists, and no step shows a never-row', () => {
  const exists = (r) => VIRTUAL.test(r) || CONTROLS.some((c) => c[0] === r) || r === 'modcod' || (r.startsWith('row:') && ROW_KEYS.includes(r.slice(4))) || html.includes(`data-row="${r}"`);
  for (const s of STEPS) for (const r of [...s.show, ...(s.hide ?? [])]) { assert.ok(exists(r), `${s.id}: ${r}`); assert.ok(!NEVER_IN_LEARN.includes(r), `${s.id} shows ${r}`); }
});
test('every shown row sits in a shown section', () => {
  const box = (r) => (/^(stage|ladder):|^legend:(carrier|noise|ringed)$/.test(r) ? 'ladderBox' : /^legend:bo-|^backoffNote$/.test(r) ? 'backoffBox' : null);
  STEPS.forEach((s, i) => { const shown = shownRows(STEPS, i); for (const r of shown) if (box(r)) assert.ok(shown.has(box(r)), `${s.id}: ${r} needs ${box(r)}`); });
});
test('step 1 passes at 10 W, not one slider step either side', () => {
  assert.equal(by('arrive').done(moved(by('arrive'), { txPowerW: 10 }), new Set()), true);
  for (const w of [9, 11]) assert.equal(by('arrive').done(moved(by('arrive'), { txPowerW: w }), new Set()), false, w);
});
```
Plus the numbers test, as in the Mixer plan: `PINNED[id]` lists every number string a step states. The test renders `textOf(step, PASS[id])`, where `PASS[id]` is the change the Do asks for, asserts each pinned string is in it, removes them longest first, then removes `step N`, `steps N`, `Part N`, `lab N`, every MODCOD name, `Es/N0`, `Eb/N0`, `C/N0`, `C/IM0`, `C/D0`, `N0`, `DVB-S2`, `SatLab-1` and `3 dB bandwidth`, and asserts no digit is left. Each pinned model value is checked against `budget` in the same test. Step 1: `PASS.arrive = { txPowerW: 10 }`, pinned `20 W`, `13.0 dBW`, `10 W`, `10.0 dBW`, `3 dB`, `0 dBW`, `1 W`, `30 dBm`, with `budget(...).txPowerDbw` checked at 20 and 10 W.

`sweep.test.js` gains, using `grid`:
```js
test('every Learn part reads clean in every state its shown controls reach', () => {
  STEPS.forEach((s, i) => {
    const ids = [...shownRows(STEPS, i)].filter((r) => r === 'modcod' || CONTROLS.some((c) => c[0] === r));
    const start = learnView(fullSetup(s.setup));
    for (const p of grid(fullSetup(s.setup), ids)) for (const key of ['what', 'do', 'after']) clean(part(s, key, learnView(p, start)), `${s.id}.${key} ${JSON.stringify(p)}`);
  });
});
```

`page.test.js` gains:
```js
test('render marks rows before drawing and checks last, and the setup hook never renders', () => {
  const body = main.match(/\nfunction render\(\) \{([\s\S]*?)\n\}/)[1];
  assert.ok(body.indexOf('markRows()') < body.indexOf('drawLadder('));
  const check = body.lastIndexOf('lesson.check(seen)');
  for (const call of ['drawLadder(', 'drawBackoff(', 'renderResult(', 'lesson.render()']) assert.ok(body.lastIndexOf(call) < check, call);
  assert.match(main, /apply: \(setup\) => \{ S\.learn = fullSetup\(setup\); \}/);
});
test('a control writes only the active tab\'s parameters', () => {
  assert.match(main, /params\(\)\[id\] = \+input\.value/); assert.match(main, /params\(\)\.modcod = select\.value/);
  assert.equal((main.match(/S\.calc = /g) ?? []).length, 2); // applyLesson and startup
});
test('Learn hides a section with nothing shown, and the Learn panel only in the Calculator', () => {
  assert.match(html, /body\[data-tab=learn\] \[data-row\]:not\(\.shown\) \{ display:none !important; \}/);
  assert.match(html, /body\[data-tab=learn\] section:not\(\.shown\):not\(:has\(\.shown\)\) \{ display:none !important; \}/);
  assert.match(html, /body:not\(\[data-tab=learn\]\) #learnBox \{ display:none; \}/); assert.match(html, /<h2>Guided experiment<\/h2>/);
});
```

- [ ] **Step 2: Run** `node --test lib/learn.test.js linkbudget/test/`. Expected: FAIL, `steps.js` and `address.js` do not exist.

- [ ] **Step 3: Write `steps.js` with step 1 and `address.js`, and change `lib/learn.js`.** Step 1:
  - id `arrive`, title "Will the carrier arrive?", setup `{}`, done `(v) => near(v.p, 'txPowerW', 10)`.
  - show `['txPowerW', 'ladderBox', 'stage:HPA', 'legend:carrier', 'legend:ringed']`.
  - introduces `['link-budget', 'dbw']`, uses `['power-db', 'hpa', 'gain']`.
  - The text starts from the C-band site's ready-made margin and asks how an engineer knows before the station is built. A link budget adds every gain and loss in dB. The HPA's 20 W is 13.0 dBW. After: half the power is 3 dB less, 10 W is 10.0 dBW, and 0 dBW is 1 W, or 30 dBm.

- [ ] **Step 4: Run** the same tests. Expected: PASS.

- [ ] **Step 5: Build the shell in `index.html`.**
  - Header buttons `tab-learn` and `tab-calculator` ("Learn", "Calculator") with `aria-pressed`, and `<body data-tab="learn">`.
  - At the top of the right column, a `<div id="learnBox">` (a `div`, so Learn's section rule cannot hide it) with the Mixer's `lBody` markup: `lTitle`, `lWhat`, `lDo`, `lAfterBox`, `lAfter`, `lFoot`, and `lBtns` with `lRestart`, `lBack`, `lNext`. Style it as a section.
  - `#lessonBox`'s heading becomes "Guided experiment".
  - CSS: the three rules the page test names. `body[data-tab=learn] #backoffBox { order:-1; }` in the centre column. In the 1180 px query, Learn's order is `#learnBox` 1, `#backoffBox` 2, `#ladderBox` 3, the shown sliders and note 4, `#resultBox` 5, `#budgetBox` 6, all under `body[data-tab=learn]`. The Calculator keeps today's order.

- [ ] **Step 6: Wire `main.js`** as in Interfaces. The MODCOD `change` handler adds `modcod` to `seen` when `S.tab === 'learn'`. The resize handler calls `render()`.

- [ ] **Step 7: Run** `npm test`. Expected: PASS.
- [ ] **Step 8: Commit** as "feat(linkbudget): Learn and Calculator tabs, with step 1".
- [ ] **Step 9 (controller): Browser check.**
  - `/linkbudget/` opens Learn step 1: Power at the HPA, the Level through the link box with only the HPA point ringed, the Carrier and Ringed legend items, the SatLab-1 note. No other slider, table or Result. It passes at 10 W.
  - `?tab=calculator&lesson=11` opens "What backoff should I run?" with every control, and a refresh stays there.
  - Review Focus 1: set 30 W in Learn, open the Calculator, set 200 W and pick experiment 5, go back to Learn (30 W, step 1, no spotlight, address `?lesson=1`), then the Calculator (200 W, experiment 5, address `?tab=calculator&lesson=5`).
  - Restart in step 1 returns to 20 W. Ruling (stand-in): returning to Learn keeps the learner's state with no re-applied setup, and Restart gives a clean start (setup values, seen events cleared).
  - Open one Mixer Learn step (`/mixers/?lesson=3`): it renders unchanged after the `lib/learn.js` change.
  - Phone width 390 px: the Learn panel, then the level diagram, then Power at the HPA. The Lesson jump goes to the Learn panel in Learn and to the Guided experiment box in the Calculator.

---

### Task 3: Learn steps 2 to 9, and the noise wording rule

**Files:**
- Modify: `linkbudget/src/steps.js`, `linkbudget/test/steps.test.js`, `lib/learner-text.js`, `lib/concepts.test.js`

**Interfaces:**
- Consumes: `fullSetup`, `near`, `learnView`, `part`, the rows and the seen events from Task 2.
- Changes `learnerTextFaults`: ` temperature| density` join the allow list after "the noise".
- Produces steps 2 to 9, all with setup `{}`.

| # | id | done(v, seen) | show | events | introduces | uses |
|---|---|---|---|---|---|---|
| 2 | `eirp` | `near(v.p, 'txDishM', 7.6)` | `txLossDb`, `txDishM`, `stage:Uplink EIRP`, `row:txPower`, `row:txLoss`, `row:txGain`, `row:eirpUp` | | eirp | antenna-gain, cable-loss |
| 3 | `path` | `near(v.p, 'txElDeg', 10)` | `txElDeg`, `stage:At satellite`, `row:upPath`, `row:upAtm` | | free-space-path-loss, atmospheric-loss | geostationary-orbit, look-angles |
| 4 | `transponder` | `near(v.p, 'txPowerW', 40)` | `stage:Downlink EIRP`, `row:ibo`, `row:obo`, `row:eirpDown` | | sfd | transponder, twta, backoff, saturation, compression, dbw, eirp |
| 5 | `downlink` | `near(v.p, 'rxDishM', 0.6)` | `rxDishM`, `stage:At dish`, `stage:After antenna`, `row:downPath`, `row:downAtm` | | | eirp, free-space-path-loss, antenna-gain |
| 6 | `noise` | `near(v.p, 'rxTempK', 220)` | `rxTempK`, `ladder:noise`, `legend:noise` | | thermal-noise | tsys, cn, 3db-bandwidth, symbol-rate, noise |
| 7 | `gt` | `seen.has('cold') && seen.has('match')` | `row:rxGt` | `near(v.p, 'rxTempK', 55)` gives `cold`; `near(v.p, 'rxTempK', 110) && Math.abs(v.b.gtDbK - GT_COLD) <= 0.25` gives `match` | g-t | antenna-gain, tsys |
| 8 | `cn0` | `near(v.p, 'rsMsps', 10)` | `rsMsps`, `row:cn0Down` | | cn0 | noise-marker, thermal-noise |
| 9 | `uplinknoise` | `near(v.p, 'satGtDb', -3)` | `satGtDb`, `row:satGt`, `row:cn0Up` | | | g-t, cn0 |

`GT_COLD = budget({ ...LEARN_BASE, rxTempK: 55 }).gtDbK` (24.76), exported from `steps.js`.

Text requirements from the spec (each Do names the box or group that holds the control, such as Transmit site or the Level through the link box):
- Step 2: twice as wide. The text reads "5.7 dB, a little short of the 6 dB that twice the diameter gives in theory", because the Ruze term makes a bigger dish hold its surface less accurately (said in plain words). Waveguide loss is lab 1's cable loss in a metal pipe.
- Step 3: the satellite is 2,400 km further away at 10°, and the path crosses more air. Recalls look angles and the geostationary orbit from Peaker.
- Step 4: SFD and saturated EIRP are given as values, with dBW/m² explained as power per square meter. IBO falls 3.0 dB, the downlink EIRP rises only 2.2 dB: the Mixer Lab's compression, in the TWTA. Says the Mixer Lab's tube numbers differ.
- Step 5: −6.0 dB at the last point, near −125 dBW (about −95 dBm). 14.25 GHz up loses 1.1 dB more than 12.5 GHz down.
- Step 6: k·T·B. The noise bandwidth is lab 1's 3 dB bandwidth, equal to the symbol rate, which is why the label reads "noise in 5 MHz". The gap is the downlink C/N.
- Step 7: Part 1 sets 55 K. Part 2 puts System temperature back to 110 K and raises the receive Dish diameter until Receive G/T matches Part 1. Either order passes.
- Step 8: Downlink C/N0 stays at 89.5 dB-Hz while the noise label moves 3.0 dB. Explains dB-Hz and ties it to lab 1's noise marker.
- Step 9: Uplink C/N0 falls 6 dB, the pink dashed line does not move. Uplink noise is added at the satellite and relayed down with the carrier. A satellite's G/T is low because its antenna covers a wide area and looks at the warm Earth.

`PINNED` and `PASS` for steps 2 to 9, each model value checked with `t = (v) => v.toFixed(1).replace('-', '−')` against `budget(fullSetup(step.setup))` and `budget({ ...fullSetup(step.setup), ...PASS[id] })`:

| id | PASS | pinned strings | model values |
|---|---|---|---|
| eirp | `{ txDishM: 7.6 }` | `3.8 m`, `7.6 m`, `53.0 dBi`, `58.7 dBi`, `5.7 dB`, `6 dB`, `65.1 dBW`, `1 dB` | `txGainDbi` at both, the difference of the two one-decimal readings (58.7 − 53.0), `eirpUpDbw`, `txLossDb` |
| path | `{ txElDeg: 10 }` | `35°`, `10°`, `38,181 km`, `40,586 km`, `2,400 km`, `207.2 dB`, `207.7 dB`, `0.2 dB`, `0.7 dB` | `upRangeKm` (rounded, `en-US`), the range difference to the nearest 100 km, `upPathDb`, `upAtmDb` |
| transponder | `{ txPowerW: 40 }` | `−88 dBW/m²`, `50 dBW`, `40 W`, `9.8 dB`, `6.8 dB`, `3.0 dB`, `4.6 dB`, `2.4 dB`, `45.4 dBW`, `47.6 dBW`, `2.2 dB` | `iboDb`, `oboDb`, `eirpDownDbw` at 20 and 40 W, both differences |
| downlink | `{ rxDishM: 0.6 }` | `1.2 m`, `0.6 m`, `42.2 dBi`, `206.0 dB`, `−118.7 dBW`, `−124.7 dBW`, `6.0 dB`, `−125 dBW`, `−95 dBm`, `14.25 GHz`, `12.5 GHz`, `1.1 dB` | `rxGainDbi`, `downPathDb`, `rxCarrierDbw` at both, `upPathDb − downPathDb` |
| noise | `{ rxTempK: 220 }` | `110 K`, `220 K`, `5 MHz`, `−141.2 dBW`, `−138.2 dBW`, `3.0 dB`, `22.5 dB` | `noiseInRsDbw` at both, `rxCarrierDbw − noiseInRsDbw` at 110 K |
| gt | `{ rxTempK: 110, rxDishM: 1.7 }` | `55 K`, `110 K`, `1.2 m`, `21.8 dB/K`, `24.8 dB/K`, `1.7 m` | `gtDbK` at base, at 55 K, at 1.7 m |
| cn0 | `{ rsMsps: 10 }` | `5 Msym/s`, `10 Msym/s`, `89.5 dB-Hz`, `3.0 dB` | `cn0DownDbHz` at both, `noiseInRsDbw` difference |
| uplinknoise | `{ satGtDb: -3 }` | `3 dB/K`, `−3 dB/K`, `89.3 dB-Hz`, `83.3 dB-Hz`, `6 dB` | `cn0UpDbHz` at both |

A step may state a number this table does not list only if the implementer pins it the same way.

- [ ] **Step 1: Write the failing tests.** For each of steps 2 to 9 except 7: passes at the PASS value, fails one slider step short and one past (step 5: past only, since 0.6 m is the slider's minimum). Plus:

```js
test('step 7 passes in either order, and not one dish step either side', () => {
  const s = by('gt'), go = (...changes) => s.done(moved(s, changes.at(-1)), seenAlong(s, changes));
  assert.equal(go({ rxTempK: 55 }, { rxTempK: 110, rxDishM: 1.7 }), true);
  assert.equal(go({ rxDishM: 1.7 }, { rxDishM: 1.7, rxTempK: 55 }, { rxDishM: 1.7, rxTempK: 110 }), true);
  for (const d of [1.6, 1.8]) assert.equal(go({ rxTempK: 55 }, { rxTempK: 110, rxDishM: d }), false, d);
  assert.equal(go({ rxTempK: 110, rxDishM: 1.7 }), false); // Part 1 not done
});
test('steps 2 to 9 show the rows and carry the tags from the plan table', ...);
test('the steps name the noise line by its legend name', () => {
  for (const s of STEPS) assert.doesNotMatch(textOf(s, PASS[s.id] ?? {}), /the noise line|the noise in\b/, s.id);
});
```

In `lib/concepts.test.js`: `test('the learner text rule takes the noise temperature and density, and still rejects the noise line', ...)` asserting `learnerTextFaults('the noise temperature')` and `('the noise density')` are `[]`, and `('the noise line')` and `('the noise in 5 MHz')` each give `['say "the noise floor"']`.

Extend `SETUPS`, `PINNED` and `PASS`.

- [ ] **Step 2: Run** `node --test linkbudget/test/steps.test.js lib/concepts.test.js`. Expected: FAIL.
- [ ] **Step 3: Add steps 2 to 9 and the allow-list words.**
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** as "feat(linkbudget): Learn steps 2 to 9".
- [ ] **Step 6 (controller): Browser walk** of steps 1 to 9 at 1280×800. Each passes when done as its text says and not before. Each step's points appear on the level diagram as the step adds them, without the scale jumping. The noise line, label and gap appear at step 6. Whatever a step's Do names is in view without scrolling, and the Learn panel has no scrollbar.

---

### Task 4: Learn steps 10 to 17, with step 17's hide list

**Files:**
- Modify: `linkbudget/src/steps.js`, `linkbudget/test/steps.test.js`, `linkbudget/test/address.test.js`

**Interfaces:**
- Consumes: as Task 3.
- Produces steps 10 to 17. Step 14 has `see: { href: '/peaker/', text: 'Practice peaking: Peaker' }`. Step 16 has `see: { href: '/mixers/?scene=satTx&lesson=3', text: 'See the tube saturate: Mixer Lab' }`. Step 17 has `tab: 'calculator'`, so the runner shows "Open the Calculator tab" once done.

| # | id | setup | done(v, seen) | show | introduces | uses |
|---|---|---|---|---|---|---|
| 10 | `esn0` | `{}` | `near(v.p, 'rxDishM', 2.4)` | `rEs`, `rLimit`, `rCn0`, `row:dist0`, `row:cn0` | es-n0, nonlinear-distortion | cn0, compression |
| 11 | `modcod` | `{ rxDishM: 0.6, rsMsps: 15 }` | `seen.has('modcod') && v.p.modcod === v.best` | `modcod`, `rNeed`, `rMargin`, `rState`, `rRate` | modcod, fec, throughput | link-margin, c-n-i, es-n0 |
| 12 | `quality` | `{}` | `v.p.modcod === 'QPSK 1/2'` | `rCn`, `rEb`, `rMer` | eb-n0, mer | roll-off, occupied-bandwidth, channel-power, es-n0, modcod |
| 13 | `rain` | `{}` | `v.state === 'Marginal' && v.p.downRainDb > 0` | `downRainDb`, `rRain` | rain-fade | tsys, link-margin, es-n0 |
| 14 | `pointing` | `{}` | `near(v.p, 'rxPointDeg', 0.4)` | `rxPointDeg`, `row:rxPoint`, `row:txPoint`, `rPoint` | | pointing-loss, beamwidth, peaking |
| 15 | `sharing` | `{}` | `v.p.otherCarriers === 1` | `otherCarriers`, `row:eirpOther`, `row:cim0` | shared-transponder | intermodulation, backoff, transponder, es-n0 |
| 16 | `backoff` | `{ otherCarriers: 1, txPowerW: 120 }` | `!!v.curve.best && !v.curve.bestAtEdge && Math.abs(v.b.iboDb - v.curve.best.iboDb) <= 0.32` | `backoffBox`, `legend:bo-up`, `legend:bo-down`, `legend:bo-im`, `legend:bo-dist`, `legend:bo-total`, `legend:bo-dashed`, `backoffNote` | | backoff, intermodulation, nonlinear-distortion, es-n0, shared-transponder |
| 17 | `close` | `{ otherCarriers: 1, downRainDb: 8 }` | `near(v.p, 'downRainDb', 8) && v.p.modcod === '16APSK 3/4' && v.state === 'Link closes'` | (none); hide `txLossDb`, `txElDeg`, `satGtDb`, `otherCarriers`, `rxPointDeg` | | link-margin, rain-fade, modcod, shared-transponder, hpa |

Step 13's `downRainDb > 0` is this plan's call: the spec's anti-goal bars a pass without doing the thing the step teaches, and steps 11 and 12 already showed the MODCOD list and the dish.

Text requirements from the spec:
- Step 10: the downlink C/N rose 5.9 dB but Es/N0 only 1.8 dB (21.0 − 19.2 as the Result panel shows them), because the uplink now sets most of the noise. The noise powers add as fractions, as today's `noiseAddsUp` shows, in at most 600 characters. Does not name MODCOD or 16APSK 3/4. C/D0 is explained per hertz, like N0 in step 8.
- Step 11: says the setup moved the receive dish to 0.6 m and the symbol rate to 15 Msym/s. Explains all four state words. Throughput is symbol rate × bits per symbol × code rate, approximate because framing takes a few percent. What happened reads the live `best`, its margin and rate, and says so when no MODCOD fits.
- Step 12: Part 1 reads C/N in the occupied bandwidth, about 0.8 dB under Es/N0, from lab 1's roll-off. Part 2: Eb/N0 equals Es/N0 for QPSK 1/2, one data bit per symbol. The modem's own noise caps MER near 28 dB. First place that says the nonlinear distortion depends on the MODCOD, and denser MODCODs suffer more.
- Step 13: points at the state line at the top of the Result panel. Rain absorbs the carrier and the wet air raises Tsys from 110 K (live in What happened, 323 K at 6.5 dB). Margin is bought mostly for rain. Downlink rain it survives reads 7.2 dB.
- Step 14: 1.1 dB at 0.40°, past the common 1 dB target at 0.38°. Loss grows with the square of the error, and a bigger dish narrows the beam. The live sentence on where the link stops closing keeps today's past-a-beamwidth branch.
- Step 15: uses today's `sharing()` sentence. IBO 6.8, OBO 2.4, intermodulation 24.6 dB, Es/N0 17.4 dB, each carrier 44.6 dBW. What happened reads live values and has a branch for 0 carriers and for 2 to 5.
- Step 16: says the setup added one other carrier and set 120 W, IBO 1.3 dB, Es/N0 12.6 dB. Explains every line, the dot, the dashed line and the shaded "out of reach" area. What happened reads the live dot and has branches for a dot at the edge and for no reachable point.
- Step 17: says the setup added one other carrier and 8 dB of rain, margin −1.8 dB. More power alone cannot close it (step 16 showed why), and a power change needs the operator's agreement. Points at a bigger receive dish, a lower symbol rate at a lower throughput, or more power with a bigger dish, without giving a value.

`PINNED` and `PASS`, checked against `budget`, `bestModcod`, `backoffCurve`, `rainMarginDb` and `pointingToleranceDeg` as in Task 3:

| id | PASS | pinned strings |
|---|---|---|
| esn0 | `{ rxDishM: 2.4 }` | `1.2 m`, `2.4 m`, `22.3 dB`, `22.5 dB`, `32.6 dB`, `19.2 dB`, `28.4 dB`, `5.9 dB`, `21.0 dB`, `1.8 dB`, `5 Msym/s` (the `5.9 dB` and `1.8 dB` checks use the difference of the two one-decimal readings) |
| modcod | `{ modcod: '8PSK 3/4' }` | `0.6 m`, `15 Msym/s`, `10.7 dB`, `1 dB`, `10.2 dB`, `0.5 dB`, `7.9 dB`, `2.8 dB`, and the `mbps` of both at `t` |
| quality | `{ modcod: 'QPSK 1/2' }` | `0.8 dB`, `19.3 dB`, `18.8 dB`, `18.5 dB`, `28 dB` |
| rain | `{ downRainDb: 6.5 }` | `110 K`, `323 K`, `1 dB`, `7.2 dB` |
| pointing | `{ rxPointDeg: 0.4 }` | `0.40°`, `1.1 dB`, `1 dB`, `0.38°`, `1.19°` |
| sharing | `{ otherCarriers: 1 }` | `1`, `20 W`, `6.8 dB`, `2.4 dB`, `24.6 dB`, `17.4 dB`, `44.6 dBW` |
| backoff | `{ txPowerW: 28 }` | `120 W`, `1.3 dB`, `12.6 dB`, `6.0 dB`, `17.7 dB` |
| close | `{ rxDishM: 1.8 }` | `8 dB`, `16APSK 3/4`, `−1.8 dB`, `1 dB` |

- [ ] **Step 1: Write the failing tests.** For steps 10, 12, 14 and 15: passes at PASS, fails one slider step short and one past (step 12: any other MODCOD fails). Plus:

```js
test('step 11 waits for a MODCOD change and checks the live best', () => {
  const s = by('modcod'), on = (change, seen) => s.done(moved(s, change), new Set(seen));
  assert.equal(on({ rxDishM: 0.7 }, []), false); // the setup's MODCOD becomes the best, but nothing was chosen
  assert.equal(on({ modcod: '8PSK 3/4' }, ['modcod']), true); assert.equal(on({ modcod: '16APSK 3/4' }, ['modcod']), false);
  assert.equal(on({ rxDishM: 0.7, modcod: '16APSK 3/4' }, ['modcod']), true);
});
test('step 13 passes on Marginal from rain only', () => {
  for (const [r, ok] of [[6, false], [6.5, true], [7, true], [7.5, false]]) assert.equal(by('rain').done(moved(by('rain'), { downRainDb: r }), new Set()), ok, r);
  assert.equal(by('rain').done(moved(by('rain'), { rxDishM: 0.6, rsMsps: 15 }), new Set()), false); // Marginal (0.5 dB) with no rain: Review Focus 5
});
test('step 16 passes from 25 to 31 W and not at 24 or 32 W', () => {
  for (let w = 20; w <= 36; w++) assert.equal(by('backoff').done(moved(by('backoff'), { txPowerW: w }), new Set()), w >= 25 && w <= 31, w);
});
test('step 17 passes on the station\'s own fixes and on nothing else', () => {
  const ok = (c) => by('close').done(moved(by('close'), c), new Set());
  for (const c of [{ rxDishM: 1.8 }, { rsMsps: 2.5 }, { txPowerW: 40, rxDishM: 1.5 }]) assert.equal(ok(c), true, JSON.stringify(c));
  for (const c of [{ rxDishM: 1.7 }, { rsMsps: 3 }, { downRainDb: 0 }, { rxDishM: 2.4, modcod: '8PSK 3/4' }, { rxDishM: 2.4, txPowerW: 400 }]) assert.equal(ok(c), false, JSON.stringify(c));
  for (let w = 1; w <= 400; w++) assert.equal(ok({ txPowerW: w }), false, `${w} W`);
});
test('step 17 shows exactly the seven controls a station uses', () => {
  const i = STEPS.findIndex((s) => s.id === 'close'), controls = [...shownRows(STEPS, i)].filter((r) => r === 'modcod' || CONTROLS.some((c) => c[0] === r));
  assert.deepEqual(controls.sort(), ['downRainDb', 'modcod', 'rsMsps', 'rxDishM', 'rxTempK', 'txDishM', 'txPowerW']);
});
test('there are 17 steps in the spec order', () => assert.deepEqual(STEPS.map((s) => s.id),
  ['arrive', 'eirp', 'path', 'transponder', 'downlink', 'noise', 'gt', 'cn0', 'uplinknoise', 'esn0', 'modcod', 'quality', 'rain', 'pointing', 'sharing', 'backoff', 'close']));
test('the links and the closing button', () => {
  assert.equal(by('pointing').see.href, '/peaker/'); assert.equal(by('backoff').see.href, '/mixers/?scene=satTx&lesson=3'); assert.equal(STEPS.at(-1).tab, 'calculator');
  for (const s of STEPS) assert.doesNotMatch(s.see?.href ?? '', /interference|dvbs2|troubleshoot/);
});
test('steps 10 to 17 show the rows and carry the tags from the plan table', ...);
```

Extend `SETUPS` to `[{}, ×10, { rxDishM: 0.6, rsMsps: 15 }, {}, {}, {}, {}, { otherCarriers: 1, txPowerW: 120 }, { otherCarriers: 1, downRainDb: 8 }]`, and `PINNED` and `PASS`.

In `address.test.js` add `['?lesson=3', 'learn', 2]`, `['?lesson=rain', 'learn', 12]`, `['?lesson=17', 'learn', 16]` and `['?tab=learn&lesson=17', 'learn', 16]`.

- [ ] **Step 2: Run** `node --test linkbudget/test/`. Expected: FAIL.
- [ ] **Step 3: Add steps 10 to 17.**
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** as "feat(linkbudget): Learn steps 10 to 17".
- [ ] **Step 6 (controller): Browser walk** of steps 10 to 17 at 1280×800, as in Task 3. Also: every Result row a step's text names is in view below the Learn panel. Measure, for steps 10 to 17, the longest What's happening plus Do that keeps the named rows in view, and give the implementer that character count. If a named control falls below the fold, the step hides controls it does not need, as step 17 does, and the change is recorded in the commit message. Open `?lesson=17` directly, Back, Next: the Satellite group is gone and one other carrier stays. Step 16 shows the backoff plot above the level diagram with its note. Step 17's "Open the Calculator tab" opens the Calculator on its own experiment.
- [ ] **Step 7: Pin the fit.** Add `test('steps 10 to 17 fit What\'s happening and Do above the Result rows they name', ...)` asserting `what + do` (rendered at arrival) is at most the measured count for each of those steps. Run it, then `npm test`. Expected: PASS. Commit as "test(linkbudget): pin the Learn panel fit at 1280×800".

---

### Task 5: The 12 experiments, rewritten and tagged

**Files:**
- Modify: `linkbudget/src/lessons.js`, `linkbudget/test/sweep.test.js`
- Create: `linkbudget/test/lessons.test.js`

**Interfaces:**
- Consumes: the concept ids from Tasks 2 to 4, `ROW_KEYS`.
- Produces: every `LESSONS[k]` keeps `title`, `set`, `text({ b })` and `see`, and gains `introduces: []` and `uses`. `show` is still a spotlight list and may gain the ids the rewrite names. Order and count stay (12).

Ruling (stand-in): the `uses` lists below are minimums.

| # | Becomes | show adds | uses (minimum) |
|---|---|---|---|
| 1 | A tour of the Calculator page, on the default carrier with one other carrier. Keeps the "Other labs use simplified versions of SatLab-1" sentence. | `backoffBox`, `budgetBox` | link-budget, eirp, es-n0, modcod, link-margin |
| 2 | Variant of Learn 2 with the model's figure. Try: what HPA power gives the 7.6 m dish's EIRP on the 3.8 m dish? | | eirp, antenna-gain, hpa, dbw |
| 3 | Variant of Learn 3. Try: why does the uplink lose more than the downlink? | | free-space-path-loss, atmospheric-loss |
| 4 | Variant of Learn 7 and 9. | | g-t, tsys, antenna-gain |
| 5 | Variant of Learn 4 and 15, and the first to name and spotlight `sfdDbWm2` and `satEirpDbw`. Try: lower SFD by 3 dB and predict IBO. | | sfd, transponder, backoff, shared-transponder |
| 6 | Variant of Learn 5 and 6, without "the noise in the same bandwidth". | `ladder:noise` is not a spotlight id, so name the line by its legend name | free-space-path-loss, thermal-noise, eirp |
| 7 | Today's four-term `noiseAddsUp`, with intermodulation, variant of Learn 10, at most 600 characters. | | es-n0, intermodulation, nonlinear-distortion |
| 8 | Keeps the analyzer (C+N)/N conversion. "Constellation" keeps the inline gloss with no tag. "the floor" becomes "the noise floor". | | cn0, cn, es-n0, eb-n0, mer, channel-power |
| 9 | Variant of Learn 13, and the first to name and spotlight `upRainDb`. | `upRainDb` | rain-fade, tsys, link-margin |
| 10 | Variant of Learn 14, with transmit pointing, `see` to Peaker kept. | `txPointDeg`, `row:txPoint` | pointing-loss, beamwidth, peaking |
| 11 | Variant of Learn 16, `see` to `/mixers/?scene=satTx&lesson=3` kept exactly. | | backoff, intermodulation, nonlinear-distortion, es-n0, shared-transponder |
| 12 | Variant of Learn 11, with Fastest MODCOD with 1 dB spare. Adaptive coding in plain words: "have the modem step down to a slower MODCOD during a fade". | | modcod, throughput, link-margin, rain-fade |

Experiments 2 to 12 name their Learn step ("Learn step 7") and those marked Try end in one question. The implementer may add a concept to `uses` that the text relies on, and drops one only when the rewrite drops the idea.

- [ ] **Step 1: Write the failing tests** in `lessons.test.js`, with `rendered(k, change = {}) = LESSONS[k].text({ b: budget({ ...DEFAULTS, ...LESSONS[k].set, ...change }) })`:

```js
test('every experiment repeats the noun, names boxes, and introduces nothing', () => {
  LESSONS.forEach((l, k) => { assert.doesNotMatch(rendered(k), /\b(it|its)\b|on the (left|right)/i, `experiment ${k + 1}`); assert.deepEqual(l.introduces, []); assert.ok(l.uses.length > 0); });
});
test('variants name their Learn step', () => {
  for (const [k, n] of [[1, 2], [2, 3], [3, 7], [4, 4], [5, 5], [6, 10], [8, 13], [9, 14], [10, 16], [11, 11]]) assert.match(rendered(k), new RegExp(`Learn step ${n}\\b`), `experiment ${k + 1}`);
});
test('the experiment count, order and outbound links stay', () => {
  assert.equal(LESSONS.length, 12); assert.equal(LESSONS[9].see.href, '/peaker/'); assert.equal(LESSONS[10].see.href, '/mixers/?scene=satTx&lesson=3');
  assert.doesNotMatch(rendered(1), /adds 6 dB/); assert.match(rendered(0), /simplified versions of SatLab-1/);
});
test('every concept an experiment uses appears in the experiment text', ...); // by CONCEPTS[id].name, case-insensitive
test('every number an experiment states is pinned to the model', ...);       // PINS[k](b) => strings, as the Mixer's lessons test
```

The 600-character, `learnerTextFaults` and no-`NaN` checks live in `sweep.test.js`, whose grid includes each experiment's own setup. (No shared helper file: `node --test` runs every `.js` file under a `test/` folder.) `sweep.test.js` gains:

```js
test('every experiment reads clean with each control at each of its values', () => {
  LESSONS.forEach((l, k) => { for (const p of grid({ ...DEFAULTS, ...l.set }, [...CONTROLS.map((c) => c[0]), 'modcod'], false)) clean(l.text({ b: budget(p) }), `experiment ${k + 1} ${JSON.stringify(p)}`); });
});
```

- [ ] **Step 2: Run** `node --test linkbudget/test/lessons.test.js linkbudget/test/sweep.test.js`. Expected: FAIL (experiment 7 and 8 are over 600 characters, and several texts use "it").
- [ ] **Step 3: Rewrite the experiments** and add the tags.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** as "feat(linkbudget): the 12 experiments rewritten for the new audience, with concept tags".
- [ ] **Step 6 (controller): Browser check** on the Calculator: walk all 12 experiments. Each spotlight lands on what its text names, Reset this step restores the experiment, and the last one shows the next-lab link.

---

### Task 6: Concepts, glossary, and the walk

**Files:**
- Modify: `lib/concepts.js`, `lib/concepts.test.js`, `lib/suite.js` (`TERMS['Es/N0']`)

**Interfaces:**
- Consumes: the tags from Tasks 2 to 5.
- Produces, in `CONCEPTS` under `// Lab 4, Link Budget Lab.`:
  - `fromTerm`: `dbw` ('dBW'), `eirp` ('EIRP'), `sfd` ('SFD'), `g-t` ('G/T'), `cn0` ('C/N0'), `es-n0` ('Es/N0'), `modcod` ('MODCOD'), `fec` ('FEC'), `eb-n0` ('Eb/N0'), `mer` ('MER').
  - Plain `{ name, def }`, one sentence or two, each passing `learnerTextFaults` and agreeing with the step that introduces it:
    - `link-budget`: 'Every gain and loss from the transmitter to the receiver, added in dB, to find whether the carrier arrives far enough above the receiver’s noise.'
    - `free-space-path-loss`: the spreading of the power over distance, which nothing absorbs.
    - `atmospheric-loss`: what the air absorbs on the way, small in clear sky.
    - `thermal-noise`: noise power k·T·B, which rises with temperature and with bandwidth.
    - `nonlinear-distortion`: 'Noise-like damage a tube near saturation does to a carrier’s own shape. The damage grows as the tube is driven harder.'
    - `throughput`: the data rate, symbol rate × bits per symbol × code rate, approximate because framing takes a few percent.
    - `rain-fade`: rain absorbs the carrier and the wet air adds noise, so C/N falls twice.
    - `shared-transponder`: one tube's output is shared, so the power one carrier takes comes from the others.
  - `link-margin.def` becomes 'How many dB a carrier’s C/(N+I) sits above the value the carrier’s MODCOD needs, such as the Need column on the C-band site or Needed in the Link Budget Lab.' Before editing, confirm with a repo search that no lab's UI renders concept text.
- Glossary: `TERMS['Es/N0']` becomes 'Energy per symbol divided by noise density. It equals C/N measured in a bandwidth equal to the symbol rate, and DVB-S2 thresholds are given in it.'
- The walk: `REWORKED.linkbudget` in `lib/concepts.test.js`:

```js
linkbudget: () => [
  ...LINK.map((l) => ({ where: `linkbudget learn ${l.id}`, ...l })),
  ...LINK_LESSONS.map((l, k) => ({ where: `linkbudget experiment ${k + 1}`, ...l })),
],
```

- [ ] **Step 1: Write the failing tests.** Import `STEPS as LINK` from `../linkbudget/src/steps.js` and `LESSONS as LINK_LESSONS` from `../linkbudget/src/lessons.js`, add `linkbudget` to `REWORKED`, and:

```js
test('the Link Budget Lab takes Learn, then the experiments', () => {
  const w = path().map((s) => s.where).filter((x) => x.startsWith('linkbudget'));
  assert.equal(w.findIndex((x) => !x.startsWith('linkbudget learn')), LINK.length); assert.equal(w.length, LINK.length + LINK_LESSONS.length);
});
test('Es/N0 no longer leans on matched filtering, and link margin names both labs', () => {
  assert.doesNotMatch(TERMS['Es/N0'], /matched filtering/); assert.equal(CONCEPTS['es-n0'].def, TERMS['Es/N0']);
  assert.match(CONCEPTS['link-margin'].def, /Need column on the C-band site or Needed in the Link Budget Lab/);
});
test('the Link Budget Lab introduces Es/N0, MODCOD and FEC, as the Mixer design promised', () => {
  for (const id of ['es-n0', 'modcod', 'fec']) assert.ok(LINK.some((s) => s.introduces.includes(id)), id);
});
```

- [ ] **Step 2: Run** `node --test lib/concepts.test.js`. Expected: FAIL with "unknown concept link-budget" and similar.
- [ ] **Step 3: Add the concepts, the Es/N0 text and the link-margin text.**
- [ ] **Step 4: Run** `npm test`. Expected: PASS. If `checkPath` reports a fault, the tables in Tasks 2 to 5 are the authority. Fix it with a tag move or one added sentence in the step or experiment text, and record the fix as a ruling in the commit message.
- [ ] **Step 5: Commit** as "feat(linkbudget): concepts and glossary wording, the Link Budget Lab joins the concept walk".
- [ ] **Step 6 (controller): Browser check.** The Terms dialog's Es/N0 entry reads the new text in this lab and in the Mixer Lab.

---

### Task 7: Subtitle and docs

**Files:**
- Modify: `linkbudget/index.html` (header `<span>`), `linkbudget/test/page.test.js`, `docs/superpowers/specs/2026-12-05-linkbudget-rework-design.md`, `README.md:12` and `:19`, `docs/ROADMAP.md`, `docs/auto-run/progress.md`

- [ ] **Step 1: Subtitle.** Add to `page.test.js`: `assert.match(html, /<span>How much of the carrier reaches the receiver above the receiver’s noise, and how to choose backoff and MODCOD<\/span>/)`. Run it, see it fail, change the header, see it pass.
- [ ] **Step 1b: Design doc figures.** In `docs/superpowers/specs/2026-12-05-linkbudget-rework-design.md`, change +5.65 to +5.7 and 1.85 to 1.8 wherever the text quotes them (stand-in plan review), and add the spec to this task's commit.
- [ ] **Step 2: README.** Line 12: the Link Budget Lab opens on a 17-step Learn tab, then a Calculator tab with today's page and 12 experiments. Line 19: the Link Budget Lab opens a tab with `?tab=learn` or `?tab=calculator`, and an experiment with `?tab=calculator&lesson=N`.
- [ ] **Step 3: ROADMAP.** In the part 3 line: piece 4 is done, the Link Budget Lab's Learn and Calculator tabs, rewritten experiments, and the lab in the concept walk, with the design at `superpowers/specs/2026-12-05-linkbudget-rework-design.md`. The Interference Lab is next. Update the Link Budget Lab's table row to mention the Learn tab.
- [ ] **Step 4: For the owner.** Add the spec's four owner items to "For the owner" in `docs/auto-run/progress.md`: the Es/N0 glossary rewording (every lab's Terms dialog), old `?lesson=N` bookmarks now opening Learn step N, throughput still ignoring framing overhead, and SatLab-1 and the TWTA staying separate across labs. Add any hide-list change Task 4's browser walk made. Keep whatever else the file already holds.
- [ ] **Step 5: Run** `npm test`. Expected: PASS.
- [ ] **Step 6: Commit** `linkbudget/index.html linkbudget/test/page.test.js docs/superpowers/specs/2026-12-05-linkbudget-rework-design.md README.md docs/ROADMAP.md docs/auto-run/progress.md` as "docs: Link Budget Lab tabs, subtitle and roadmap".
