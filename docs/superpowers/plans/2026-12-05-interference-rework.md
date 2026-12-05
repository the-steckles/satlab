# Interference Lab Rework Implementation Plan (part 3, piece 5)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Interference Lab opens on a 19-step Learn tab that runs on the real controls, keeps today's three modes whole as Experiments, Diagnose and Sandbox tabs with 18 rewritten experiments, and joins the concept walk with its 11 Diagnose tickets.

**Architecture:** `interference/src/steps.js` holds the Learn steps as data (a `setup` of Learn state, a pure `done(v, seen)`, `show` and `hide` lists, concept tags) plus `fullSetup`, `mergeState`, `shownRows` and a pure `learnView(L, start, seen)` built on `evaluate()`, so every check, quoted number and live text is testable in node. Learn state is `{ p, view, pol, paused, t }`, its own copy, beside the tool tabs' state. The site table rows, number formats and control ranges move to pure `src/readouts.js` and `src/controls.js`. `src/address.js` turns the address into a tab and a step. `main.js` mounts `lib/learn.js`'s runner. Every element carries a `data-row` name, and in Learn an element shows only once a step up to the current one lists it (the Mixer and Link Budget pattern).

**Tech Stack:** Vanilla JS ES modules, Vite, `node --test`. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-05-interference-rework-design.md` (commit 8b7600b; stand-in brainstorm: `.superpowers/sdd/interference-brainstorm.md`; umbrella: `docs/superpowers/specs/2026-12-03-part3-audience-rework-design.md`).

## Global Constraints

- Work on branch `auto/interference`. Do not switch branches and do not push.
- No new simulation. `model.js` changes only in: `liveState` judging the other carrier, the two evidence strings, and `introduces`/`uses` on `CASES`. The display changes are the `data-row` hooks, the row rename "Noise floor beside carrier", the tab renames, the signed margin format, the margin beside the Other carrier state, and the Learn layout.
- Safety limits stay word for word: SatLab-1 only, levels relative to the carrier, no IQ export or SDR output, detection with every effect, and the page note "SatLab-1 is fictional, and levels are relative to the carrier. Interfering with satellite communications is illegal. This simulator is for learning to recognize and resolve it." shows at every Learn step and in every tab.
- Every number a Learn step or an experiment states is pinned by a test against `model.js`, at the screen's one decimal. A difference the text states is the difference of the two readings as the screen shows them. A trace height is quoted as "about N dB", where N is `Math.round(+x.toFixed(1))` of the model's `spectrum()` value (9.48 shows 9.5 and is quoted "about 10 dB").
- No text quotes a random value: no MER number, no noisy trace value. Texts read `evaluate`, `lockShare`, `usableShare` and `spectrum` only.
- Learner text rules (`lib/learner-text.js` and the writing standard): no semicolons, "the noise floor" only for the analyzer screen (the site row is "the Noise floor beside carrier row"), each element located by naming its box ("the C/I row, in the Site comparison box"), the noun repeated instead of "it" or "its", no "on the left/right". Each step part and each rendered experiment is at most 600 characters, measured on rendered text.
- A step part is a string or `(v) => string`. Every part that reads a live value is guarded for every state the step's shown controls reach: no interference on your carrier (C/I is `Infinity`, the screen shows "–", the text says "no interference lands on your carrier"), Lost, a Type the setup did not choose, the tone on neither or both carriers, the carrier at a band edge or on the other carrier, ALC at ±15 dB, a margin that shows "−0.0 dB" or "0.0 dB", a pause while Locked, and both Site A sliders above 0.
- No step passes on arrival, and none on the previous step's state: every step has a `setup`, `apply` replaces the whole Learn state, and `begin` clears the seen events.
- A check that waits for a named slider value uses `near(a, b)`: `Math.abs(a - b) < 0.25`, half of every Learn slider's 0.5 step.
- A view copies its state, never a reference: `learnView` copies `p` and `p.interferer`.
- Canvas draws (`drawTrace`, `drawConstellation`) return right after `prepare` when `w` or `h` is 0.
- `render()` runs in this order: mark rows (Learn), then sync controls, then the site table, power box, IQ plot and spectrum, then in Learn the seen events, `lesson.render()` and `lesson.check(seen)` last. `apply` sets state only and never renders.
- No code assigns `className` to an element that carries `data-row` (Learn's `shown` class lives there). Toggle classes instead.
- Inbound links: `/interference/` opens Learn step 1, `?lesson=N` or `?lesson=<id>` opens Learn step N, `?tab=experiments&lesson=N` opens experiment N. `src/lessons.js` keeps its name, its `LESSONS` export, `'/linkbudget/'` and `/mixers/?scene=satTx&lesson=3`. Learn steps carry no `see` links.
- Files have CRLF line endings in the working copy (`core.autocrlf=true`). Keep each file's endings, and write new files with CRLF.
- `npm test` is the whole suite: 806 tests pass before this plan, in 2 min 20 s (stand-in, measured 2026-12-05). Give it a 6-minute timeout. Budget (stand-in, plan review): the full `npm test` stays under 4 minutes, and `node --test interference/test/sweep.test.js` alone under 60 s. Every task's "Run `npm test`" step reports both times in its commit message. Over budget, cut the sweep's random-state counts first, never a `NAMED` value or the pairs grid. (For scale: one `evaluate` takes about 0.004 ms, one `spectrum` 0.09 ms, `lockShare` plus `usableShare` 1.7 ms.)
- Commit messages end with these two lines:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  `Claude-Session: https://claude.ai/code/session_01WSfxwHokgJsYvHMGSZ6C6M`
  Write the message to a scratch file outside the repo and run `git commit -F <file>`.

## Review Focus

1. Learn → Experiments → Learn in the middle of step 9 while paused, and the reverse. Expected: Learn comes back paused on its own state and step, the Experiments tab is unpaused on its own experiment, and the address names the tab showing. Pinned by Task 2's structure test and Task 3's pause test.
2. A learner keeps moving controls after a step passes: Level to +20 dB, Center to ±18 MHz, Type to Swept or Partial-band, Position onto the other carrier. Expected: What happened stays true, with no "NaN", "Infinity", "–" or a zero-looking margin. Pinned by the grid and seeded random sweeps in Task 2, which Tasks 3 to 5 extend.
3. Step 9 left paused, then Next, Back or Restart. Expected: the next step opens unpaused at `t = 0` and does not pass. Pinned by Task 3's step 9 tests.
4. The IQ plot first shown at step 6, the power box at step 14, or a resize to phone width while either is hidden. Expected: no error on a 0-size canvas, and the plot draws once shown. Pinned by Task 1's 0-size test and Task 2's render-order test.
5. Old links: an outside `?lesson=11` bookmark, the Mixer Lab's link, `?lesson=report`, `?tab=experiments&lesson=19`, `?tab=bogus`. Expected: Learn step 11, experiment 11, Learn step 19, experiment 1, Learn step 1. Pinned by Task 2's and Task 4's address tests.

---

### Task 1: Page hooks, renames, the other carrier's live state, and pure readouts

**Files:**
- Create: `interference/src/controls.js`, `interference/src/readouts.js`, `interference/test/page.test.js`, `interference/test/sweep.test.js`
- Modify: `interference/index.html`, `interference/src/main.js`, `interference/src/model.js` (`liveState`, `EVIDENCE`), `interference/src/plots.js`, `lib/constellation.js`, `interference/test/model.test.js`

**Interfaces:**
- Produces, in `controls.js`:
  - `SLIDERS: Record<id, [min, max, step]>`, matching every `type="range"` in `index.html`: `carrierMHz [-15,15,0.5]`, `iboDb [-12,15,0.5]`, `rsMHz [1,30,0.5]`, `trimDb [-10,10,0.5]`, `neighborMHz [-15,15,0.5]`, `neighborRsMHz [1,30,0.5]`, `neighborTrimDb [-10,10,0.5]`, `icDb [-30,20,0.5]`, `offsetMHz [-18,18,0.5]`, `narrowMHz [0.1,3,0.1]`, `bwMHz [1,36,0.5]`, `wideMHz [10,60,1]`, `spanMHz [1,36,0.5]`, `sweepWidthMHz [0,6,0.1]`, `sweepS [0.5,30,0.5]`, `rainDb [0,20,0.5]`, `mispointDb [0,20,0.5]`.
  - `CHOICES: Record<id, value[]>`: `modcod` and `neighborModcod` (keys of `MODCODS`), `iKind ['cw','narrow','swept','partial','barrage']`, `iPath ['uplink','downlink']`, `iSource ['none','xpol','asi']`, `sweepShape ['triangle','saw']`, `alc`, `iOn`, `neighborOn` (`[false, true]`).
  - `I_KEY = { iOn: 'on', iKind: 'kind', iPath: 'path', iSource: 'source', icDb: 'icDb', offsetMHz: 'offsetMHz', narrowMHz: 'narrowMHz', bwMHz: 'bwMHz', wideMHz: 'wideMHz', spanMHz: 'spanMHz', sweepWidthMHz: 'sweepWidthMHz', sweepS: 'sweepS', sweepShape: 'sweepShape' }`.
  - `val(p, id)`: `id in I_KEY ? p.interferer[I_KEY[id]] : p[id]`, and `withVal(p, id, x)`: a new params object with that one value set (interferer copied).
  - `KIND_NAMES = { cw: 'CW (single tone)', narrow: 'Narrowband (modulated)', swept: 'Swept', partial: 'Partial-band', barrage: 'Wideband' }`, the Type list's option texts.
- Produces, in `readouts.js` (pure, no DOM):
  - `num(v, unit = 'dB')` and `sign(v, unit)`, moved from `main.js:13-14` unchanged (the zero rule: under 0.05 shows `0.0`).
  - `marginText(m)`: the sign kept, `−0.0 dB` for −0.03, `0.0 dB` for +0.02, `6.5 dB`, `−3.8 dB`. Unicode minus.
  - `SITE_ROWS: { key, name, value(s, site, r, t), cls?(s, site, r, t), secret?: boolean }[]`, today's `ROWS` with keys `receiver`, `es`, `margin`, `beacon`, `opp`, `carrier`, `floor`, `inCarrier`, `cnUp`, `cnDown`, `cim`, `ci`, `other`. Changes: `margin` uses `marginText`, `floor` is named "Noise floor beside carrier", and `other` reads `${liveState(r.params, site, t, 'other')}, ${marginText(s.neighborMargin)}` (just `Off` with no neighbour). `secret` is today's fourth field.
  - `siteCell(row, r, site, t, masked)`: the cell text, where `masked` (Diagnose, unanswered) drops the margin from the `other` row and leaves the state.
  - `sandboxText(r)`: today's Sandbox sentence, with `marginText` for the margin.
- Produces, in `model.js`: `liveState(params, siteName, tS, which = 'own')`. `'other'` judges `neighborMargin`, `neighborState` and `neighborEsn0` the same way, and returns `'Off'` with no neighbour.
- `EVIDENCE.floorUp` becomes "Beacon down, noise floor beside the carrier up", `floorFlat` "Beacon down, noise floor beside the carrier flat".
- `index.html` gains `data-row` (each control's `<label>` takes the control id):
  - Sections: `carrierBox`, `txBox`, `interfererBox`, `conditionsBox`, `specBox`, `lessonBox`, `signatureBox`, `iqBox`, `siteBox`, `powerBox`, `sourcesBox`.
  - Labels: `carrierMHz`, `modcod`, `iboDb`, `rsMHz`, `trimDb`, `neighborOn`, `alc`, `iOn`, `iKind`, `iPath`, `iSource` (on `#iSourceWrap`), `icDb`, `offsetMHz` (on `#offsetWrap`), `narrowMHz` (on `#narrowWrap`), `bwMHz` (on `#bwWrap`), `wideMHz` (on `#wideWrap`), `rainDb`, `mispointDb`, `pol`, `iqSite`.
  - Others: `neighborWrap`, `sweep` (on `#sweepWrap`), `sandboxReset`, `rateNote`, `cwNote`, `pause`, `waterfall` (on the canvas and on `.waterLabel`), `iqNote`, `tpNote`, `answers`, `evidence`, and `safetyNote` on the page note, which gains `id="safetyNote"`.
  - The three `.col` divs get ids `colLeft`, `colCentre`, `colRight`.
- `main.js`: `buildSites` gives each `tr` `dataset.row = 'site:' + key` (and keeps `id="beaconRow"`), `wire()` gives each test-point button `dataset.row = 'view:' + id`, and the nav buttons read "Learn" is not added yet: "Guided experiments" becomes "Experiments", "Diagnose it" becomes "Diagnose".

- [ ] **Step 1: Capture today's table.** Before changing code, run today's `ROWS` from `main.js:19-34` in a scratch node script on `evaluate(CASES[k].set)` for all 11 tickets and on `evaluate({})`, and paste the `[name, A, B]` lists into `page.test.js` as `GOLDEN`. In the golden copy, change only the two expected differences: the row name "Noise floor beside carrier", and the Other carrier cell, which gains `, <margin>`.

- [ ] **Step 2: Write the failing tests.** `page.test.js` reads `index.html` and `src/main.js` as text and sets `globalThis.window = { devicePixelRatio: 1 }`. The fake canvas is Link Budget's: `{ clientWidth: w, clientHeight: h, width: 0, height: 0, getContext: () => ctx }` with a Proxy `ctx` that logs every call.

```js
const ROWS_ON_PAGE = ['carrierBox', 'txBox', 'interfererBox', 'conditionsBox', 'specBox', 'lessonBox', 'signatureBox', 'iqBox', 'siteBox', 'powerBox', 'sourcesBox',
  'carrierMHz', 'modcod', 'iboDb', 'rsMHz', 'trimDb', 'neighborOn', 'alc', 'iOn', 'iKind', 'iPath', 'iSource', 'icDb', 'offsetMHz', 'narrowMHz', 'bwMHz', 'wideMHz',
  'rainDb', 'mispointDb', 'pol', 'iqSite', 'neighborWrap', 'sweep', 'sandboxReset', 'rateNote', 'cwNote', 'pause', 'waterfall', 'iqNote', 'tpNote', 'answers', 'evidence', 'safetyNote'];
test('every planned row is on the page', () => { for (const r of ROWS_ON_PAGE) assert.match(html, new RegExp(`data-row="${r}"`), r); });
test('site rows and test-point buttons carry their row names', () => {
  assert.match(main, /dataset\.row = `site:\$\{row\.key\}`/); assert.match(main, /dataset\.row = `view:\$\{id\}`/);
  assert.deepEqual(SITE_ROWS.map((r) => r.key), ['receiver', 'es', 'margin', 'beacon', 'opp', 'carrier', 'floor', 'inCarrier', 'cnUp', 'cnDown', 'cim', 'ci', 'other']);
});
test('the slider table matches the page', () => {
  for (const [id, [min, max, step]] of Object.entries(SLIDERS)) assert.match(html, new RegExp(`id="${id}" type="range" min="${min}" max="${max}" step="${step}"`), id);
  assert.equal((html.match(/type="range"/g) ?? []).length, Object.keys(SLIDERS).length);
});
test('the site table keeps today\'s readings, with the two planned changes', () => {
  // GOLDEN: [setName, [[name, A, B], …]] for {} and each ticket, from Step 1.
  for (const [name, set, rows] of GOLDEN) { const r = evaluate(set); assert.deepEqual(SITE_ROWS.map((row) => [row.name, siteCell(row, r, 'A', 0, false), siteCell(row, r, 'B', 0, false)]), rows, name); }
});
test('a margin keeps the sign of the margin, and every other row keeps the zero rule', () => {
  assert.equal(marginText(-0.03), '−0.0 dB'); assert.equal(marginText(0.02), '0.0 dB'); assert.equal(marginText(-3.83), '−3.8 dB');
  assert.equal(num(-0.03), '0.0 dB'); assert.equal(sign(-0.03, 'dB'), '0.0 dB');
  const r = evaluate({ iboDb: 0 }); // margin −0.026
  assert.equal(siteCell(SITE_ROWS.find((x) => x.key === 'margin'), r, 'A', 0, false), '−0.0 dB');
  assert.match(siteCell(SITE_ROWS.find((x) => x.key === 'other'), r, 'A', 0, false), /, −0\.0 dB$/); assert.match(sandboxText(r), /−0\.0 dB/);
});
test('Diagnose keeps the other carrier\'s margin hidden until answered', () => {
  assert.equal(siteCell(SITE_ROWS.find((x) => x.key === 'other'), evaluate(CASES[0].set), 'A', 0, true), 'Demod locked, FEC failing');
});
test('the tool tabs keep their names, with the two renames', () => {
  assert.match(html, />Experiments</); assert.match(html, />Diagnose</); assert.doesNotMatch(html, /Guided experiments|Diagnose it</);
  assert.match(html, /<p class="note" id="safetyNote" data-row="safetyNote">SatLab-1 is fictional, and levels are relative to the carrier\. Interfering with satellite communications is illegal\. This simulator is for learning to recognize and resolve it\.<\/p>/);
});
test('the canvases draw nothing on a 0-size canvas', () => {
  const log = []; drawTrace(fake(0, 0, log), { db: new Float64Array(8), lowMHz: -26, highMHz: 26, centerMHz: 12500, topDb: 40, bottomDb: -40, carriers: [], hoverX: null });
  drawConstellation(fake(0, 300, log), { samples: [], ideal: [] }); assert.deepEqual(log.filter((c) => c !== 'setTransform' && c !== 'fillRect'), []);
});
test('no code overwrites the class of a row element', () => {
  assert.deepEqual(main.match(/\w+\.className = /g), ['td.className = ']);
});
```

`model.test.js` gains:
```js
test('the Other carrier row reads Reacquiring after a sweep crosses the other carrier', () => {
  const p = withI({ kind: 'swept', icDb: 0, offsetMHz: 0, spanMHz: 32, sweepS: 8 }), at = (t) => liveState(p, 'A', t, 'other');
  const states = Array.from({ length: 160 }, (_, k) => at(k * 0.05));
  assert.ok(states.includes('Reacquiring')); assert.ok(states.includes('Locked'));
  assert.equal(liveState({}, 'A', 0, 'other'), 'Locked'); assert.equal(liveState({ neighborOn: false }, 'A', 0, 'other'), 'Off');
});
test('the evidence strings pass the text rules', () => { for (const t of [...Object.values(EVIDENCE), ...Object.values(ANSWERS)]) assert.deepEqual(learnerTextFaults(t), [], t); });
```

`sweep.test.js` starts the one shared harness (no shared helper file: `node --test` runs every `.js` under `test/`):
- `values(id)`: for a slider, its min, max, `DEFAULTS` value and every value in `NAMED[id]`. For a choice, every value. `NAMED = { icDb: [-30, -20, -17, -15, -13, -12.5, -12, -11.5, -11, -9, -7, -3, 0, 2, 3, 5, 10, 20], offsetMHz: [-8, -6, 0, 5, 5.5, 8, 10.5, 11], carrierMHz: [-11, -10.5, -5.5, -5, 0, 3, 3.5, 8, 12.5, 13], iboDb: [-3, -2.5, 0, 3], trimDb: [-5, 5.5, 6, 6.5, 8], neighborTrimDb: [-5, 3], rainDb: [3, 6, 10], mispointDb: [0.5, 2, 6, 10], wideMHz: [36, 60], narrowMHz: [3], sweepS: [8, 16] }`.
- `grid(base, ids, pairs = true)`: `base`, each id at each of its values, and, when `pairs`, every pair of two different ids at their values. Values are set with `withVal`.
- `rng(seed)`: mulberry32. `randomStates(base, ids, n, seed)`: `n` states, each with every id set to a random value on that control's slider grid (min + k·step) or choice list.
- `clean(t, at)`: `t` is a string, `learnerTextFaults(t)` is empty, `t.length <= 600`, no `NaN`, `undefined`, `Infinity` or `–`, and no zero-looking margin: `/margin[^.]{0,40}(?<![\d.])[−-]?0\.0 dB|(?<![\d.])[−-]?0\.0 dB of margin/i` does not match (the lookbehind keeps "10.0 dB" out).

```js
test('the Sandbox text and the site table read clean in every state the Sandbox reaches', () => {
  const ids = [...Object.keys(SLIDERS), ...Object.keys(CHOICES)];
  for (const p of [...grid(SANDBOX, ids, false), ...randomStates(SANDBOX, ids, 400, 1)]) {
    const r = evaluate(p), at = JSON.stringify(p);
    clean(sandboxText(r), at);
    for (const row of SITE_ROWS) for (const site of ['A', 'B']) assert.doesNotMatch(siteCell(row, r, site, 0, false), /NaN|undefined/, at);
  }
});
```
(`SANDBOX = { ...DEFAULTS, interferer: { ...DEFAULTS.interferer, on: true } }`, today's `applySandbox`.)

- [ ] **Step 3: Run** `node --test interference/test/`. Expected: FAIL, the modules do not exist.
- [ ] **Step 4: Move the code and add the hooks.** Move `num`, `sign` and `ROWS` into `readouts.js` with keys, add `marginText`, `siteCell` and `sandboxText`, add `controls.js`, the `liveState` option, the evidence strings, the `data-row` attributes, the column ids, the renames, and the 0-size returns in `drawTrace` and `drawConstellation`. `renderSites` keeps `tr.hidden` for Diagnose. Change nothing else the tool tabs show.
- [ ] **Step 5: Run** `npm test`. Expected: PASS, 806 + the new tests.
- [ ] **Step 6: Commit** `interference/ lib/constellation.js` as "refactor(interference): row names, renames, the other carrier's live state and pure readouts".
- [ ] **Step 7 (controller): Browser check.** All 18 guided experiments, two Diagnose tickets and the Sandbox look as on `main`, apart from the renames, the signed margin and the margin beside the Other carrier state. Start a swept experiment (6) and watch the Other carrier row read Reacquiring after each crossing. Resize to 390 px and back.

---

### Task 2: Tabs, addresses, Learn's own state, the Learn panel and layout, and step 1

**Files:**
- Create: `interference/src/steps.js`, `interference/src/address.js`, `interference/test/steps.test.js`, `interference/test/address.test.js`
- Modify: `interference/index.html` (nav, Learn panel, CSS), `interference/src/main.js`, `interference/test/page.test.js`, `interference/test/sweep.test.js`, `mixers/src/lessons.js:171`, `mixers/test/lessons.test.js:89`, `dvbs2/src/lessons.js:43` and `:69`

**Interfaces:**
- Consumes: `mountLearn`, `lessonFromSearch`, `tabFromSearch`, `part` from `lib/learn.js` (unchanged: it already takes function parts and builds "Open the Diagnose tab" from `tab: 'diagnose'`), `parseLesson`, `writeLesson` from `lib/suite.js`, everything Task 1 produces.
- Produces, in `steps.js` (pure, no DOM):
  - `LEARN_BASE`: a deep copy of `DEFAULTS` (interference off).
  - `mergeState(L, change)`: `{ ...L, ...change, p: { ...L.p, ...change.p, interferer: { ...L.p.interferer, ...change.p?.interferer } } }`. A change and a setup have the shape `{ p?: Partial<params>, view?, pol?, paused?, t? }`.
  - `fullSetup(setup = {})`: `mergeState({ p: LEARN_BASE, view: 'A', pol: 'co', paused: false, t: 0 }, setup)`, so every setup sets the test point, Yours, unpaused, at `t = 0`.
  - `I(x)`: `{ interferer: { on: true, path: 'uplink', ...x } }`.
  - `near(a, b)`: `Math.abs(a - b) < 0.25`.
  - `learnView(L, start = null, seen = new Set())` returns `{ p, view, pol, paused, t, r, A, B, start, seen }` with `p` a copy (`{ ...L.p, interferer: { ...L.p.interferer } }`), `r = evaluate(p, t)`, `A = r.sites.A`, `B = r.sites.B`, and lazy getters `liveA` (`liveState(p, 'A', t)`), `lock` (`lockShare(p)`) and `usable` (`usableShare(p)`).
  - `fixed(own, text, done, guard = null)` returns `{ own, done, after }`, Link Budget's rule: once a control outside `own` (compared with `val` over every id in `SLIDERS` and `CHOICES`) differs from `v.start`, or `done(v)` is false, `after` appends "These readings are from the step’s setup with the Do done. Restart step and do the step again to see them." When `guard = { kinds, back, why }` and the interference is on with a Type outside `kinds`, `after` is only `Type now reads ${KIND_NAMES[kind]}. Set Type back to ${KIND_NAMES[back]} ${why}.`
  - `shownRows(steps, i)`: the union of `show` for steps `0..i`, plus `ALWAYS`, minus `steps[i].hide ?? []`.
  - `ALWAYS = ['sourcesBox', 'safetyNote']`.
  - `NEVER_IN_LEARN = ['lessonBox', 'answers', 'evidence', 'sandboxReset', 'iOn', 'iSource', 'neighborOn', 'neighborWrap', 'rsMHz', 'bwMHz', 'sweep', 'iqSite', 'signatureBox']`.
  - `STEPS: Step[]`, `Step = { id, title, what, do, after, setup, done(v, seen): boolean, show: string[], hide?: string[], events?(v): string[], introduces: string[], uses: string[], tab? }`. Every step has a `setup` object.
- Produces, in `address.js`: `TABS = ['learn', 'experiments', 'diagnose', 'sandbox']` and `startFromSearch(search): { tab, lesson }`. `tab` is `tabFromSearch(search, TABS)`. `lesson` is `lessonFromSearch(search, STEPS)` for Learn, `parseLesson(search, LESSONS.length)` for Experiments, and 0 for the other two.
- `main.js` state: `S = { tab: 'learn', learn: fullSetup(), tool: { p: fresh(), view: 'A', pol: 'co', paused: false, t: 0, iqSite: 'A' }, lesson: 0, …Diagnose fields as today }` and `st = () => (S.tab === 'learn' ? S.learn : S.tool)`. Every control, the test-point buttons, Polarization, Pause, the animation loop and the draws read and write `st()`. In Learn the IQ plot reads Site A. Today's `S.mode === 'learn'` becomes `S.tab === 'experiments'`.
  - `render()`: `const L = st(), r = evaluate(L.p, L.t)`, then in Learn `markRows()`, then `syncControls`, `renderSites`, `renderPower`, `renderIq`, `drawFrame(false)`, then in Learn `const v = learnView(L, learnStart, seen); for (const e of lesson.step.events?.(v) ?? []) seen.add(e); lesson.render(); lesson.check(seen);`, else `renderLesson(r)`. Every control, the test-point buttons, Polarization and Pause call `render()`.
  - `syncControls` keeps today's `hidden` rules, with the `txBox` rule now `!(S.tab === 'learn' || S.tab === 'sandbox' || (S.tab === 'experiments' && LESSONS[S.lesson].tx))`, so Learn's CSS decides there.
  - `markRows()`: every `[data-row]` toggles `shown` on `shown.has(el.dataset.row)`.
  - `placeBoxes(tab)`: in Learn, `#iqBox` goes after `#conditionsBox` in `#colLeft` and `#powerBox` after `#specBox` in `#colCentre`. In a tool tab both go back to today's places in `#colRight` (`iqBox` after `signatureBox`, `powerBox` after `siteBox`).
  - Learn hooks: `apply: (setup) => { S.learn = fullSetup(setup); }`, `snapshot: () => structuredClone(S.learn)`, `restore: (snap) => { S.learn = structuredClone(snap); }`, `begin: (l) => { seen.clear(); shown = shownRows(STEPS, STEPS.indexOf(l)); learnStart = learnView(S.learn); waterfall.clear(); render(); }`, `view: () => learnView(S.learn, learnStart, seen)`, `active: () => S.tab === 'learn'`, `openTab: show`.
  - `show(t)`: returns if `t === S.tab`. Sets `S.tab`, `body.dataset.tab`, each `tab-<x>` button's `aria-pressed` and `active` class, `placeBoxes(t)`, clears the spotlight and `suite.related(null, false)`. Learn writes `writeLesson(lesson.i)` and renders as left. Experiments calls `applyLesson(S.lesson)` (writes `?tab=experiments&lesson=N`), Diagnose today's shuffle and `applyCase(0)` (writes `?tab=diagnose`), Sandbox `applySandbox()` (writes `?tab=sandbox`): each tool tab resets on entry, as today. `writeTab(t)` is `history.replaceState(null, '', '?tab=' + t)`.
  - Startup: `const start = startFromSearch(location.search)` first. `S.lesson = start.tab === 'experiments' ? start.lesson : 0`, `body.dataset.tab = 'learn'`, `lesson.open(start.tab === 'learn' ? start.lesson : 0)`, then `show(start.tab)` when it is not Learn.
  - `mountSuite` jumps: `[[['learnBox', 'lessonBox'], 'Lesson'], ['siteBox', 'Sites'], ['specBox', 'Spectrum'], ['iqBox', 'IQ'], [['carrierBox', 'interfererBox', 'conditionsBox'], 'Controls']]`.

- [ ] **Step 1: Write the failing tests.**

`address.test.js`:
```js
const cases = [['', 'learn', 0], ['?lesson=sites', 'learn', 0], ['?lesson=99', 'learn', 0], ['?lesson=nope', 'learn', 0], ['?tab=learn', 'learn', 0],
  ['?tab=experiments', 'experiments', 0], ['?tab=experiments&lesson=11', 'experiments', 10], ['?tab=experiments&lesson=19', 'experiments', 0],
  ['?tab=diagnose', 'diagnose', 0], ['?tab=sandbox', 'sandbox', 0], ['?tab=bogus&lesson=1', 'learn', 0]];
test('every address opens the tab and step the plan names', () => { for (const [q, tab, lesson] of cases) assert.deepEqual(startFromSearch(q), { tab, lesson }, q); });
test('the in-repo links open experiments, and the links out of this lab stay', () => {
  const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
  assert.match(read('mixers/src/lessons.js'), /'\/interference\/\?tab=experiments&lesson=11'/);
  assert.match(read('dvbs2/src/lessons.js'), /'\/interference\/\?tab=experiments&lesson=2'/); assert.match(read('dvbs2/src/lessons.js'), /'\/interference\/\?tab=experiments&lesson=6'/);
  assert.doesNotMatch(read('mixers/src/lessons.js') + read('dvbs2/src/lessons.js'), /\/interference\/\?lesson=/);
  for (const f of ['index.html', 'lib/suite.js']) assert.match(read(f), /["']\/interference\/["']/, f);
});
```
`mixers/test/lessons.test.js:89` now expects `'/interference/?tab=experiments&lesson=11'`.

`steps.test.js` keeps `by(id)`, `arrive(s) = learnView(fullSetup(s.setup))`, `moved(s, change, seen = new Set()) = learnView(mergeState(fullSetup(s.setup), change), arrive(s), seen)`, `seenAlong(s, changes)` (applies each change in turn to the running state, collecting `events` into a `Set`), and `textOf(s, change)` (What's happening and Do at arrival, What happened at `moved(s, change, seenAlong(s, [change]))`):
```js
test('every setup is the base plus the step\'s own changes, at Yours, unpaused, at t = 0', () => {
  for (const s of STEPS) { const L = fullSetup(s.setup); assert.equal(L.pol, 'co', s.id); assert.equal(L.paused, false, s.id); assert.equal(L.t, 0, s.id); assert.ok(s.setup, s.id); }
  assert.deepEqual(STEPS.map((s) => s.setup), SETUPS); // grows with each task, from the tables below
});
test('no step passes on arrival', () => { for (const s of STEPS) { const v = arrive(s); assert.equal(s.done(v, new Set(s.events?.(v) ?? [])), false, s.id); } });
test('a view copies the Learn state', () => {
  const L = fullSetup(STEPS[0].setup), v = learnView(L); L.p.interferer.icDb = 5; L.p.modcod = 'QPSK 1/2'; L.view = 'B';
  assert.equal(v.p.interferer.icDb, DEFAULTS.interferer.icDb); assert.equal(v.p.modcod, DEFAULTS.modcod); assert.equal(v.view, 'A');
});
test('shownRows adds each step to the ones before, keeps the always rows, and drops the step\'s own hide list', () => {
  const steps = [{ show: ['a', 'b'] }, { show: ['c'], hide: ['a'] }, { show: ['d'] }];
  assert.deepEqual([...shownRows(steps, 1)].sort(), ['b', 'c', ...ALWAYS].sort()); assert.deepEqual([...shownRows(steps, 2)].sort(), ['a', 'b', 'c', 'd', ...ALWAYS].sort());
});
test('every row a step shows exists, and no step shows a never-row', () => {
  for (const s of STEPS) for (const r of [...s.show, ...(s.hide ?? [])]) {
    assert.ok(html.includes(`data-row="${r}"`) || /^(site|view):/.test(r), `${s.id}: ${r}`); assert.ok(!NEVER_IN_LEARN.includes(r), `${s.id} shows ${r}`);
  }
});
// BOX: the section that holds each row, read from index.html by hand: carrierMHz, modcod, rateNote, iboDb → carrierBox; trimDb, alc → txBox;
// iKind, iPath, icDb, offsetMHz, cwNote, narrowMHz, wideMHz → interfererBox; rainDb, mispointDb → conditionsBox; site:*, tpNote → siteBox;
// view:*, pol, pause, waterfall → specBox; iqNote → iqBox.
test('every shown row sits in a shown section, and no shown control section is empty', () => {
  STEPS.forEach((s, i) => {
    const shown = shownRows(STEPS, i), rowBox = (r) => BOX[r] ?? BOX[r.split(':')[0] + ':*'];
    for (const r of shown) if (rowBox(r)) assert.ok(shown.has(rowBox(r)), `${s.id}: ${r} needs ${rowBox(r)}`);
    for (const box of ['carrierBox', 'txBox', 'interfererBox', 'conditionsBox']) if (shown.has(box)) assert.ok([...shown].some((r) => rowBox(r) === box), `${s.id}: ${box} is empty`);
  });
});
test('step 1 passes on Site B receiver and on nothing else', () => {
  for (const [view, ok] of [['B', true], ['A', false], ['input', false], ['output', false]]) assert.equal(by('sites').done(moved(by('sites'), { view }), new Set()), ok, view);
});
```
Plus the numbers test, as in Link Budget: `PINNED[id]` lists every number string a step states. The test renders `textOf(s, PASS[id])`, asserts each pinned string is in it, removes them longest first, then removes `step N`, `steps N`, `Part N`, `lab 1`, every MODCOD name, `Es/N0`, `C/N`, `C/IM`, `C/I`, `C/(N+I)`, `N+I`, `SatLab-1` and `DVB-S2`, and asserts no digit is left. Each model value behind a pinned string is checked in the same test with `t1 = (x) => x.toFixed(1).replace('-', '−')`.

Step 1 row: `PASS.sites = { view: 'B' }`. Pinned: `36 MHz`, `−8 MHz`, `+8 MHz`, `100 kHz`, `150 K`, `16.7 dB`, `22.0 dB`, `20.0 dB`, `22.8 dB`, `10.2 dB`, `6.5 dB`. Model: `A.esn0`, `A.cnUp`, `A.cnDown`, `A.cim`, `r.need`, `A.margin` and `B.margin` of `evaluate({})`.

`page.test.js` gains:
```js
test('render marks rows before drawing and checks last, and the setup hook never renders', () => {
  const body = main.match(/\nfunction render\(\) \{([\s\S]*?)\n\}/)[1], check = body.lastIndexOf('lesson.check(seen)');
  assert.ok(body.indexOf('markRows()') < body.indexOf('renderIq(')); assert.ok(body.indexOf('markRows()') < body.indexOf('drawFrame('));
  for (const call of ['renderSites(', 'renderPower(', 'renderIq(', 'drawFrame(', 'lesson.render()']) assert.ok(body.lastIndexOf(call) < check, call);
  assert.match(main, /apply: \(setup\) => \{ S\.learn = fullSetup\(setup\); \}/); assert.match(main, /begin: \(l\) => \{ seen\.clear\(\);/);
});
test('Learn and the tool tabs keep separate state', () => {
  assert.match(main, /const st = \(\) => \(S\.tab === 'learn' \? S\.learn : S\.tool\)/);
  assert.doesNotMatch(main, /S\.(params|view|pol|paused|t)\b/); // all through st()
  assert.equal((main.match(/S\.learn = /g) ?? []).length, 2); // apply and restore
});
test('Learn hides rows and empty sections, and each panel shows only in its own tabs', () => {
  assert.match(html, /body\[data-tab=learn\] \[data-row\]:not\(\.shown\) \{ display:none !important; \}/);
  assert.match(html, /body\[data-tab=learn\] section:not\(\.shown\):not\(:has\(\.shown\)\) \{ display:none !important; \}/);
  assert.match(html, /body:not\(\[data-tab=learn\]\) #learnBox \{ display:none; \}/);
  for (const t of TABS) assert.match(html, new RegExp(`id="tab-${t}"`));
});
```

`sweep.test.js` gains the Learn sweep:
```js
// Controls a step shows: the shown rows that are sliders or choices. Test point, polarization and pause join when shown.
test('every Learn part reads clean in every state its shown controls reach', () => {
  STEPS.forEach((s, i) => {
    const shown = shownRows(STEPS, i), ids = [...shown].filter((r) => r in SLIDERS || r in CHOICES), start = learnView(fullSetup(s.setup));
    const swept = s.setup.p?.interferer?.kind === 'swept', base = fullSetup(s.setup).p;
    const ps = [...grid(base, ids, !swept), ...randomStates(base, ids, swept ? 40 : 200, i + 1)];
    const extras = [{}, ...['A', 'B', 'input', 'output'].filter((x) => shown.has(`view:${x}`)).map((view) => ({ view })), ...(shown.has('pol') ? [{ pol: 'x' }] : []),
      ...(shown.has('pause') ? [{ paused: true }, { paused: true, t: 1 }, { paused: true, t: 1.5 }] : [])];
    // Step 11 reads its seen events, so its texts run with each record state.
    const seens = s.id === 'beacon' ? [[], ['rain'], ['point'], ['rain', 'point']] : [[]];
    for (const p of ps) for (const x of extras) for (const seen of seens) {
      const v = learnView({ ...fullSetup(s.setup), ...x, p }, start, new Set(seen));
      for (const key of ['what', 'do', 'after']) clean(part(s[key], v), `${s.id}.${key} ${JSON.stringify({ ...x, p, seen })}`);
    }
  });
});
```

- [ ] **Step 2: Run** `node --test interference/test/ mixers/test/lessons.test.js`. Expected: FAIL, `steps.js` and `address.js` do not exist and the links are old.

- [ ] **Step 3: Write `steps.js` with step 1, `address.js`, and the three links.** Step 1:
  - id `sites`, title "Two sites, one satellite", setup `{}`, done `(v) => v.view === 'B'`.
  - show `['specBox', 'view:A', 'view:B', 'siteBox', 'site:receiver', 'site:es', 'site:margin', 'site:cnUp', 'site:cnDown', 'site:cim']`.
  - introduces `[]`, uses `['satellite-relay', 'transponder', 'carrier', 'spectrum', 'rbw', 'beacon', 'es-n0', 'cn', 'intermodulation', 'modcod', 'link-margin', 'lock-state']`.
  - Text from the spec's step table: SatLab-1 is fictional, one 36 MHz transponder, Yours at −8 MHz and Other at +8 MHz, the beacon, the vertical axis as density in a 100 kHz RBW with 0 dB at the top of your carrier. The three noise rows add to Es/N0 16.7 dB, 16APSK 3/4 needs 10.2 dB, margin 6.5 dB. This lab uses simpler link constants, such as a 150 K receive system, so its numbers differ from Link Budget's. What happened: Locked at both sites, and comparing sites comes back in step 10.

- [ ] **Step 4: Run** the same tests. Expected: PASS.

- [ ] **Step 5: Build the shell in `index.html`.**
  - The nav becomes buttons `tab-learn`, `tab-experiments`, `tab-diagnose`, `tab-sandbox` ("Learn", "Experiments", "Diagnose", "Sandbox") with `aria-pressed`, and `<body data-tab="learn">`.
  - At the top of `#colRight`, a `<div id="learnBox">` (a `div`, so Learn's section rule cannot hide it) with Link Budget's markup: `lTitle`, `lWhat`, `lDo`, `lAfterBox`, `lAfter`, `lFoot`, and `lBtns` with `lRestart`, `lBack`, `lNext`. Style it as a section.
  - CSS: the three rules the page test names. In the 1180 px query, Learn's order is `#learnBox` 1, `#specBox` 2, `#siteBox` 3, the shown controls 4, `#iqBox` 5, `#powerBox` 6, all under `body[data-tab=learn]`. The tool tabs keep today's order.
- [ ] **Step 6: Wire `main.js`** as in Interfaces, and the three in-repo links.
- [ ] **Step 7: Run** `npm test`. Expected: PASS.
- [ ] **Step 8: Commit** as "feat(interference): Learn, Experiments, Diagnose and Sandbox tabs, with step 1".
- [ ] **Step 9 (controller): Browser check.**
  - `/interference/` opens Learn step 1: the spectrum with Site A and Site B receiver buttons, Site comparison with six rows, the safety note and Sources. No control, IQ plot, power box, Pause or Polarization. It passes on Site B receiver.
  - `?tab=experiments&lesson=11` opens Power robbing with the transmit controls, and a refresh stays there. The Mixer Lab's Sat downlink experiment 3 link opens it too.
  - Review Focus 1: in Learn set Site B, open Experiments, pick experiment 6 and pause, go back to Learn (Site B, step 1, unpaused, no spotlight, address `?lesson=1`), then Experiments (experiment 6 reset and running, address `?tab=experiments&lesson=6`).
  - Measure at 1280×800: the Learn panel and all six site rows in view without scrolling. Phone width 390 px: the Learn panel, the spectrum, then Site comparison.

---

### Task 3: Learn steps 2 to 9

**Files:**
- Modify: `interference/src/steps.js`, `interference/src/main.js` (Pause and the loop), `interference/test/steps.test.js`

**Interfaces:**
- Consumes: Task 2's `steps.js` helpers and the `render()` order.
- Produces steps 2 to 9. Pause toggles `st().paused` and calls `render()`. While Learn shows a swept interferer, the loop also runs `renderSites`, `lesson.render()` and `lesson.check(seen)` on each frame.

| # | id | setup | done(v, seen) | show | fixed own / guard | introduces | uses |
|---|---|---|---|---|---|---|---|
| 2 | `adds` | `{ p: I({ kind: 'cw', icDb: -30, offsetMHz: -8 }) }` | `near(v.p.interferer.icDb, -15)` | `interfererBox`, `icDb`, `site:ci` | `['icDb']` | interference, c-i | c-n-i, test-tone, es-n0, link-margin |
| 3 | `cliff` | `{ p: I({ kind: 'cw', icDb: -15, offsetMHz: -8 }) }` | `v.A.margin < 0` | | live (below) | | lock-state, fec, link-margin |
| 4 | `tone` | `{ p: I({ kind: 'cw', icDb: -10, offsetMHz: 0 }) }` | `near(v.p.interferer.icDb, -17)` | `offsetMHz`, `cwNote`, `waterfall`, `pause` | `['icDb']` | cw, waterfall | test-tone, rbw, channel-power, spectrum |
| 5 | `frequency` | `{ p: I({ kind: 'cw', icDb: -7, offsetMHz: -8 }) }` | `Math.abs(v.p.interferer.offsetMHz - 8) <= 2.5 && !Number.isFinite(v.A.iDb) && v.A.neighborMargin < 0` | `site:other` | live (below) | | carrier, c-i |
| 6 | `rings` | `{ p: { modcod: 'QPSK 3/4', ...I({ kind: 'cw', icDb: -20, offsetMHz: -8 }) } }` | `near(v.p.interferer.icDb, -9)` | `iqBox`, `iqNote` | `['icDb']` | iq, constellation | symbol-rate, modcod, mer, es-n0 |
| 7 | `cloud` | `{ p: { modcod: 'QPSK 3/4', ...I({ kind: 'cw', icDb: -9, offsetMHz: -8, narrowMHz: 3 }) } }` | `v.p.interferer.kind === 'narrow'` | `iKind`, `narrowMHz` | `['iKind']`, guard `{ kinds: ['cw', 'narrow'], back: 'narrow', why: 'to compare the cloud with the rings' }` | modulated-interference | cw, iq, occupied-bandwidth, noise |
| 8 | `spread` | `{ p: I({ kind: 'cw', icDb: -7, offsetMHz: -8 }) }` | `v.p.interferer.kind === 'barrage'` | `wideMHz`, `site:floor`, `site:inCarrier` | `['iKind']`, guard `{ kinds: ['cw', 'barrage'], back: 'barrage', why: 'to compare the spread signal with the tone' }` | | noise-floor, c-i, modulated-interference |
| 9 | `swept` | `{ p: I({ kind: 'swept', icDb: 0, offsetMHz: 0, spanMHz: 32, sweepS: 8 }) }` | `v.paused && v.liveA !== 'Locked'` | | `[]`, done `() => true` (the shares do not depend on the pause), guard `{ kinds: ['swept'], back: 'swept', why: 'to see the readings this step quotes' }` | swept-interference, reacquisition | waterfall, lock-state |

Every later step whose Type list shows uses the same guard, with `kinds` the setup's own Type and `why` "to see the readings this step quotes".

Live texts and branches:
- Step 3, What happened: reads `v.A.state` and `marginText(v.A.margin)`, then the fixed lines (4 dB more took margin from 2.5 dB to below zero, Marginal held only from −12.5 to −11.5 dB, error correction fails abruptly, trend Es/N0). A Level back above zero margin says "The Level now leaves margin above zero again. Raise the Level past −11.5 dB to see the cliff." Lost (from +2 dB) names Lost as the C-band site's word.
- Step 5, What happened, four branches on the live view: the tone on your carrier (C/I finite) reads C/I, the tone on the other carrier (`neighborMargin < 0` and no C/I) reads "your carrier reads Locked, 6.1 dB" from `A.state` and `marginText`, the tone on neither says no interference lands on either carrier, and power robbing at a high Level (both failing, no C/I) says every carrier fell though nothing lands on them, which step 14 explains.
- Step 9, Do: the base text, plus the retry line from the spec, only when `v.paused && v.liveA === 'Locked'`.
- Steps 2 to 9 What's happening and Do: plain strings with the setup's numbers, from the spec's step table and sample texts (step 2's three sample parts are used as written).

`PASS` and `PINNED`:

| id | PASS | pinned strings | model values |
|---|---|---|---|
| adds | `{ p: I({ icDb: -15 }) }` | `30 dB`, `−8 MHz`, `30.0 dB`, `15.0 dB`, `16.5 to 12.7 dB`, `6.3 to 2.5 dB`, `−15 dB` | `A.iDb`, `A.esn0`, `A.margin` at −30 and −15 |
| cliff | `{ p: I({ icDb: -11 }) }` | `2.5 dB`, `4 dB`, `−12.5`, `−11.5 dB`, `+2 dB` | margin 2.5 at −15, the first Level in 0.5 dB steps with margin < 0 is −11 (4 dB up), `Marginal` exactly at −12.5, −12, −11.5, `Lost` first at +2 |
| tone | `{ p: I({ icDb: -17 }) }` | `about +7 dB`, `a tenth`, `−17 dB`, `about 0 dB`, `0.1 MHz`, `5 MHz`, `about 50`, `about 17 dB` | `spectrum(p, 'A', 0).db` at the 0 MHz bin: 6.84 at −10, −0.03 at −17, your flat top at −8 MHz 0.06. `10*log10(5 / (52/511))` = 16.9 → 17, `5 / (52/511)` = 49.1 → 50 |
| frequency | `{ p: I({ offsetMHz: 8 }) }` | `−3.8 dB`, `+8 MHz`, `6.1 dB` | `A.margin` at −8, `A.margin` and `A.neighborMargin` at +8 |
| rings | `{ p: I({ icDb: -9 }) }` | `4.0 dB`, `15.0 dB`, `11.0 dB`, `−9 dB`, `8.2 dB`, `4.2 dB` | `r.need` for QPSK 3/4, `A.esn0`, `A.margin` at −20 and −9 |
| cloud | `{ p: I({ kind: 'narrow' }) }` | `3 MHz`, `8.3 dB` | `A.esn0` on Narrowband |
| spread | `{ p: I({ kind: 'barrage' }) }` | `−3.8 dB`, `36 MHz`, `5 MHz`, `a seventh`, `6.8 to 15.5 dB`, `2.8 dB`, `3.0 dB`, `3.8 dB` | `A.iDb` both, `A.margin`, `A.neighborMargin`, `A.floorDeltaDb` on Wideband. 5/36 = 0.139 → "about a seventh" |
| swept | `{ paused: true, t: 1 }` | `8 s`, `81%`, `72%` | `Math.round(lockShare(p) * 100)` = 81, `Math.round(usableShare(p) * 100)` = 72 |

- [ ] **Step 1: Write the failing tests.** For steps 2, 4 and 6: passes at the PASS Level, fails one slider step short and one past (−15.5 and −14.5, and so on). For 7 and 8: passes on its Type only. Plus:

```js
test('step 3 passes once the margin is gone, Lost included', () => {
  for (const [l, ok] of [[-11.5, false], [-11, true], [2, true], [20, true]]) assert.equal(by('cliff').done(moved(by('cliff'), { p: I({ icDb: l }) }), new Set()), ok, l);
});
test('step 5 passes with the tone on the other carrier and on nothing else', () => {
  for (const [o, ok] of [[5.5, true], [8, true], [10.5, true], [5, false], [11, false], [-8, false], [0, false]]) assert.equal(by('frequency').done(moved(by('frequency'), { p: I({ offsetMHz: o }) }), new Set()), ok, o);
  assert.equal(by('frequency').done(moved(by('frequency'), { p: I({ offsetMHz: 0, icDb: 10 }) }), new Set()), false); // robbing fails both, but the tone is on neither
});
test('step 7 and later guard a Type the setup did not choose', () => {
  for (const k of ['swept', 'partial', 'barrage']) assert.equal(part(by('cloud').after, moved(by('cloud'), { p: I({ kind: k }) })), `Type now reads ${KIND_NAMES[k]}. Set Type back to Narrowband (modulated) to compare the cloud with the rings.`);
  assert.match(part(by('cloud').after, moved(by('cloud'), PASS.cloud)), /8\.3 dB/);
});
test('step 9 passes only on a pause while Site A is not Locked, and asks again after a pause while Locked', () => {
  const s = by('swept'), at = (x) => moved(s, x);
  assert.equal(s.done(at({ paused: true, t: 1 }), new Set()), true); // Demod locked, FEC failing
  assert.equal(s.done(at({ paused: true, t: 1.5 }), new Set()), true); // Reacquiring
  assert.equal(at({ t: 1.5 }).liveA, 'Reacquiring');
  for (const x of [{ paused: true, t: 0 }, { t: 1 }]) assert.equal(s.done(at(x), new Set()), false, JSON.stringify(x));
  const retry = 'Site A read Locked at the moment you paused.';
  assert.ok(part(s.do, at({ paused: true, t: 0 })).includes(retry)); for (const x of [{}, { paused: true, t: 1 }, { t: 0 }]) assert.ok(!part(s.do, at(x)).includes(retry), JSON.stringify(x));
});
test('the step after step 9 opens unpaused and does not pass', () => {
  const next = STEPS[STEPS.indexOf(by('swept')) + 1]; assert.equal(fullSetup(next.setup).paused, false); assert.equal(fullSetup(next.setup).t, 0);
});
test('steps 2 to 9 show the rows and carry the tags from the plan table', () => {
  // TABLE: [id, show, introduces, uses] copied from the table above, one entry per step.
  for (const [id, show, introduces, uses] of TABLE) assert.deepEqual([by(id).show, by(id).introduces, by(id).uses], [show, introduces, uses], id);
});
```
`page.test.js` gains: the Pause handler body matches `/st\(\)\.paused = !st\(\)\.paused;[\s\S]*render\(\)/`, and the loop body contains `lesson.check(seen)` inside a branch on the swept Type.

Extend `SETUPS`, `PINNED` and `PASS`.

- [ ] **Step 2: Run** `node --test interference/test/`. Expected: FAIL.
- [ ] **Step 3: Add steps 2 to 9, the Pause render and the loop check.**
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** as "feat(interference): Learn steps 2 to 9".
- [ ] **Step 6 (controller): Browser walk** of steps 1 to 9 at 1280×800. Each passes when done as its text says and not before. Steps 6 and 7: the IQ plot sits under the Simulated interference box in view, and draws on first show. Step 9: pause while Locked shows the retry line, pause on a crossing passes, Next opens step 10 running. Whatever a step's Do names is in view without scrolling, and the Learn panel has no scrollbar.

---

### Task 4: Learn steps 10 to 19, with step 18's hide list and the 1280×800 fit

**Files:**
- Modify: `interference/src/steps.js`, `interference/index.html` (Learn CSS only), `interference/test/steps.test.js`, `interference/test/address.test.js`

**Interfaces:**
- Consumes: as Task 3.
- Produces steps 10 to 19. Step 19 has `tab: 'diagnose'`, so the runner shows "Open the Diagnose tab" once done.

| # | id | setup | done(v, seen) | show / hide | introduces | uses |
|---|---|---|---|---|---|---|
| 10 | `path` | `{ p: I({ kind: 'cw', icDb: -7, offsetMHz: -8 }) }` | `v.p.interferer.path === 'downlink' && v.view === 'output'` | `iPath`, `view:input`, `view:output` | interference-path | satellite-relay, transponder, interference |
| 11 | `beacon` | `{}` | `seen.has('rain') && seen.has('point')` | `conditionsBox`, `rainDb`, `mispointDb`, `site:beacon`, `site:carrier` | | rain-fade, pointing-loss, beacon, noise-floor, tsys |
| 12 | `neighbour` | `{ p: { mispointDb: 2, ...I({ source: 'asi', kind: 'partial', path: 'downlink', icDb: -14, offsetMHz: -8, bwMHz: 10 }) } }` | `near(v.p.mispointDb, 0)` | | adjacent-satellite-interference | beamwidth, main-lobe, pointing-loss, peaking, beacon, geostationary-orbit |
| 13 | `pol` | `{ p: I({ source: 'xpol', kind: 'partial', icDb: -3, offsetMHz: -6, bwMHz: 8 }) }` | `v.pol === 'x'` | `pol`, `site:opp` | polarization, cross-polarization | interference-path |
| 14 | `robbing` | `{ p: I({ kind: 'cw', icDb: 0, offsetMHz: 0 }), view: 'output' }` | `near(v.p.interferer.icDb, 10)` | `powerBox`, `tpNote` (+ hide, measured) | power-robbing | shared-transponder, saturation, twta, interference-path |
| 15 | `alc` | `{ p: { trimDb: -5, neighborTrimDb: -5 }, view: 'output' }` | `v.p.alc` | `txBox`, `trimDb`, `alc` (+ hide, measured) | alc | twta, rain-fade, shared-transponder |
| 16 | `alcrob` | `{ p: I({ kind: 'cw', icDb: 10, offsetMHz: 0 }), view: 'output' }` | `v.p.alc` | (+ hide, measured) | | power-robbing, alc, intermodulation, saturation |
| 17 | `overdrive` | `{}` | `near(v.p.iboDb, -3)` | `carrierBox`, `iboDb` (+ hide, measured) | | backoff, saturation, spectral-regrowth, intermodulation |
| 18 | `respond` | `{ p: I({ kind: 'cw', icDb: -7, offsetMHz: -8 }) }` | `v.A.state === 'Locked' && v.A.neighborState === 'Locked' && SAME.every((k) => JSON.stringify(v.p[k]) === JSON.stringify(v.start.p[k]))` with `SAME = ['interferer', 'trimDb', 'neighborTrimDb', 'alc', 'iboDb', 'rainDb', 'mispointDb']` | show `carrierMHz`, `modcod`, `rateNote`. hide `icDb`, `offsetMHz`, `iKind`, `iPath`, `rainDb`, `mispointDb`, `trimDb`, `alc`, `iboDb`, `cwNote`, `narrowMHz`, `wideMHz`, `interfererBox`, `conditionsBox`, `txBox` | | modcod, throughput, link-margin, c-i, power-robbing |
| 19 | `report` | `{ p: I({ kind: 'partial', icDb: 3, offsetMHz: -8, bwMHz: 6 }) }` | `v.view === 'input'` | | geolocation | interference-path, spectrum, waterfall |

The three section names and `cwNote`, `narrowMHz`, `wideMHz` in step 18's hide list are this plan's call: step 18 hides every row of those boxes, the page test rejects a shown control section with no shown row, and the sweep must not move a slider the learner cannot see.

Step 11's events: `near(v.p.rainDb, 6) && near(v.p.mispointDb, 0)` gives `rain`, `near(v.p.rainDb, 0) && near(v.p.mispointDb, 6)` gives `point`. Its Do adds "Set one of the two sliders back to 0, so only one cause acts at a time." while both sit above 0, and otherwise, after one part is recorded, names the part still to do (from `v.seen`).

Step 18's What happened reads the live view, with branches: moved clear (no C/I, Locked) quotes `marginText(A.margin)` and `throughputMbps(modcod, 5)` and says report the interferer anyway, hardened (C/I finite, Locked) quotes the MODCOD, margin and rate, still failing names the next try, and the carrier on the other carrier (`neighborState` not Locked) says the move took the other carrier's slot. Rates are "about", before framing overhead. Step 18's What's happening says more power is not offered, because more power takes power from the other carriers (step 14).

Steps 10 to 17 and 19 use `fixed()` with `own` the control the Do moves (`['iPath']` for 10, `['rainDb', 'mispointDb']` for 11, `['mispointDb']`, `[]` for 13, `['icDb']`, `['alc']`, `['alc']`, `['iboDb']`, `[]` for 19), and the Type guard where Type shows and the interference is on (10, 12, 13, 14, 16). The `done` passed to `fixed` is the step's own, except where the quoted readings do not depend on the test point, polarization or pause: steps 9, 13 and 19 pass `() => true`, step 10 passes `(v) => v.p.interferer.path === 'downlink'`, and step 11 passes `(v) => v.seen.has('rain') && v.seen.has('point')`. Step 1's What happened is a plain string.

`PASS` and `PINNED`:

| id | PASS | pinned strings | model values |
|---|---|---|---|
| path | `{ p: I({ path: 'downlink' }), view: 'output' }` | `6.5 dB`, `−3.7 dB` | `B.margin`, `A.margin` on Downlink |
| beacon | `[{ p: { rainDb: 6 } }, { p: { rainDb: 0, mispointDb: 6 } }]` (the What happened view is the last) | `6 dB`, `6.0 dB`, `1.2 dB`, `−0.4 dB`, `2.0 dB`, `2.7 dB` | at rain 6: `A.carrierDeltaDb`, `A.beaconDeltaDb`, `A.floorDeltaDb`, `A.margin`. At mispointing 6: `A.floorDeltaDb`, `A.margin`, `A.state` Locked |
| neighbour | `{ p: { mispointDb: 0 } }` | `9.0 dB`, `−2.1 dB`, `−2.0 dB`, `9.0 to 17.0 dB`, `2 dB`, `6 dB`, `3.6 dB` | `A.iDb`, `A.margin`, `A.beaconDeltaDb` at 2. At 0: `A.iDb`, `A.margin`. The carrier's 2.0 dB rise and the neighbour's 6.0 dB fall: (17.0 − 9.0) − 2.0 |
| pol | `{ pol: 'x' }` | `−5.1 dB`, `about 1`, `about 10 dB`, `about 0`, `about −14 dB`, `+15.0 dB`, `15 dB`, `30 dB` | `A.margin`, `B.margin`, `A.oppositePolDb`. `spectrum(p, 'A', 0, 512, 26, 0, pol)` at −6 MHz: 0.75 co, 9.48 opposite. At +8 MHz: −0.38 co, −13.56 opposite |
| robbing | `{ p: I({ icDb: 10 }) }` | `31%`, `37%`, `1%`, `10.8 dB`, `−4.2 dB`, `83%`, `94%` | `r.shares` at 0, `A.carrierDeltaDb`, `B.carrierDeltaDb`, `A.margin`, `r.inputShare`, `r.shares.interference` at +10. At Satellite input your carrier's flat top reads about 0 dB (0.03) |
| alc | `{ p: { alc: true } }` | `−5.0 dB`, `−3.7`, `13.6`, `4.7 dB`, `−0.3`, `14.5`, `17.0`, `±15 dB` | `A.carrierDeltaDb`, `A.esn0` both ways, `r.tp.alcDb`, `A.cnUp` both ways |
| alcrob | `{ p: { alc: true } }` | `−10.8 dB`, `7.8 dB`, `1.9 dB`, `9.0 dB`, `9.0 to 23.0 dB`, `6.0 to 10.4 dB` | `A.carrierDeltaDb` both ways, `r.tp.alcDb`, `-r.outputDb`, `A.cim`, `A.esn0`, state Marginal |
| overdrive | `{ p: { iboDb: -3 } }` | `6 dB`, `−3 dB`, `1.9 dB`, `−1.6 dB`, `22.8 to 9.0 dB`, `8.6 dB` | `A.carrierDeltaDb`, `A.margin`, `B.margin`, `A.neighborMargin`, `A.cim`, `A.floorDeltaDb` |
| respond | `{ p: { carrierMHz: 0 } }`, and a second render at `{ p: { modcod: 'QPSK 3/4' } }` | arrival `−3.8 dB`. Moved `6.1 dB`, `15.0 Mbit/s`. Hardened `2.4 dB`, `7.5 Mbit/s` | `A.margin`, `throughputMbps` |
| report | `{ view: 'input' }` | (none, or `−2.6 dB` if the text quotes Es/N0) | `A.esn0` |

- [ ] **Step 1: Write the failing tests.** For steps 12, 14 and 17: passes at PASS, fails one slider step short and one past (12: fails at 0.5). Plus:

```js
test('step 10 passes on Downlink with Transponder output, in either order', () => {
  const s = by('path'), go = (...c) => s.done(moved(s, c.reduce((a, x) => ({ ...a, ...x, p: { ...a.p, ...x.p } }), {})), new Set());
  assert.equal(go({ view: 'output' }, { p: I({ path: 'downlink' }) }), true); assert.equal(go({ p: I({ path: 'downlink' }) }, { view: 'output' }), true);
  assert.equal(go({ p: I({ path: 'downlink' }) }), false); assert.equal(go({ view: 'output' }), false);
});
test('step 11 passes on both parts in either order, and not on one part or both sliders up', () => {
  const s = by('beacon'), run = (cs) => s.done(moved(s, cs.at(-1), seenAlong(s, cs)), seenAlong(s, cs));
  assert.equal(run([{ p: { rainDb: 6 } }, { p: { rainDb: 0, mispointDb: 6 } }]), true); assert.equal(run([{ p: { mispointDb: 6 } }, { p: { rainDb: 6, mispointDb: 0 } }]), true);
  for (const cs of [[{ p: { rainDb: 6 } }], [{ p: { mispointDb: 6 } }], [{ p: { rainDb: 6, mispointDb: 6 } }]]) assert.equal(run(cs), false, JSON.stringify(cs));
  const both = 'Set one of the two sliders back to 0';
  assert.ok(part(s.do, moved(s, { p: { rainDb: 6, mispointDb: 6 } })).includes(both)); assert.ok(!part(s.do, moved(s, { p: { rainDb: 6 } })).includes(both));
});
test('step 18 passes on a clear slot or a robust MODCOD, and on nothing else', () => {
  const s = by('respond'), ok = (p) => s.done(moved(s, { p }), new Set());
  for (const c of [-15, -11, -5, 0, 3, 13, 15]) assert.equal(ok({ carrierMHz: c }), true, c);
  for (const c of [-10.5, -5.5, 3.5, 8, 12.5]) assert.equal(ok({ carrierMHz: c }), false, c);
  for (const [m, pass] of [['QPSK 3/4', true], ['QPSK 1/2', true], ['8PSK 2/3', false]]) assert.equal(ok({ modcod: m }), pass, m);
  for (const p of [{ carrierMHz: 0, trimDb: 1 }, { carrierMHz: 0, alc: true }, { carrierMHz: 0, iboDb: 5.5 }, { carrierMHz: 0, ...I({ icDb: -7.5 }) }, { trimDb: 10, alc: true }]) assert.equal(ok(p), false, JSON.stringify(p));
});
test('step 18 shows exactly Position in transponder, MODCOD and the rate note among the controls', () => {
  const i = STEPS.indexOf(by('respond')), shown = shownRows(STEPS, i);
  assert.deepEqual([...shown].filter((r) => r in SLIDERS || r in CHOICES || BOX[r] === 'carrierBox').sort(), ['carrierMHz', 'modcod', 'rateNote']);
  for (const r of ['interfererBox', 'conditionsBox', 'txBox']) assert.ok(!shown.has(r), r); assert.ok(shownRows(STEPS, i + 1).has('icDb'));
});
test('there are 19 steps in the spec order, and the last opens Diagnose', () => {
  assert.deepEqual(STEPS.map((s) => s.id), ['sites', 'adds', 'cliff', 'tone', 'frequency', 'rings', 'cloud', 'spread', 'swept', 'path', 'beacon', 'neighbour', 'pol', 'robbing', 'alc', 'alcrob', 'overdrive', 'respond', 'report']);
  assert.equal(STEPS.at(-1).tab, 'diagnose'); assert.ok(STEPS.every((s) => !s.see));
  assert.match(part(by('report').after, moved(by('report'), PASS.report)), /illegal/);
});
test('ALC at the end of the range reads true', () => assert.equal(evaluate({ alc: true, ...I({ kind: 'cw', icDb: 20, offsetMHz: 0 }) }).tp.alcDb.toFixed(1), '-15.0'));
test('steps 10 to 19 show the rows and carry the tags from the plan table', () => {
  // TABLE grows with steps 10 to 19 (hide lists included as a fifth field), copied from the table above.
  for (const [id, show, introduces, uses, hide = undefined] of TABLE) assert.deepEqual([by(id).show, by(id).introduces, by(id).uses, by(id).hide], [show, introduces, uses, hide], id);
});
```

In `address.test.js` add `['?lesson=11', 'learn', 10]`, `['?lesson=report', 'learn', 18]`, `['?lesson=19', 'learn', 18]` and `['?tab=learn&lesson=19', 'learn', 18]`.

Extend `SETUPS`, `PINNED` and `PASS`.

- [ ] **Step 2: Run** `node --test interference/test/`. Expected: FAIL.
- [ ] **Step 3: Add steps 10 to 19.**
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** as "feat(interference): Learn steps 10 to 19".
- [ ] **Step 6 (controller): Browser walk and measure** of steps 10 to 19 at 1280×800, as in Task 3. For each of steps 14 to 17, with the step's longest rendered text and What happened shown, measure (the longest text: have the Learn sweep record the longest rendered part per step and the state that gave it, and set that state with the step's shown controls), the bottom of every Site comparison row and `tpNote` the step's text names, and the power bar at step 14.
  - If a named row falls below 800 px, add a step-level `hide` of site rows the text does not name, taken in this order until the rows fit: `site:opp`, `site:beacon`, `site:inCarrier`, `site:cnDown`, `site:cnUp`, `site:floor`, `site:ci`, `site:es` (never a row the step names). If they still do not fit, cut the step's text. The right column and the page never scroll to reach a named row.
  - If the power box falls below the fold at step 14, give `body[data-tab=learn] #waterfall` a smaller height before anything else moves.
  - Record each hide list and the waterfall height in the commit message and in the step 18 test's neighbour, `test('steps 14 to 17 hide only rows their texts do not name', …)`, which asserts each hide list and that no hidden `site:` row's name appears in that step's rendered text.
  - Open `?lesson=18` directly, Back, Next: the hidden boxes are gone and the setup's tone is on. Step 19's "Open the Diagnose tab" opens a shuffled ticket.
- [ ] **Step 7: Pin the fit.** Add `test('steps 14 to 17 fit What\'s happening and Do above the rows they name', …)` asserting `what + do` (rendered at arrival) is at most the measured character count for each of those steps, plus the hide lists from Step 6. Run it, then `npm test`. Expected: PASS. Commit as "test(interference): pin the Learn panel fit at 1280×800".

---

### Task 5: The 18 experiments rewritten, and the Diagnose tickets tagged

**Files:**
- Modify: `interference/src/lessons.js`, `interference/src/model.js` (`CASES` tags only), `interference/test/sweep.test.js`
- Create: `interference/test/lessons.test.js`

**Interfaces:**
- Consumes: the concept ids from Tasks 2 to 4, `marginText`, `KIND_NAMES`.
- Produces: every `LESSONS[k]` keeps `title`, `show` (a spotlight list), `set`, `view`, `tx`, `see` and `text({ r })`, and gains `introduces: []` and `uses`. Order and count stay (18). Every `CASES[k]` gains `introduces: []` and `uses`. Ticket `why` texts do not change.

Experiments (`I` as in `steps.js`; all at `view: 'A'` unless named). The stand-in reviews this table at plan review. Every figure is the model's at one decimal, checked 2026-12-05.

| # | Title | set / view / extras | Text states (pinned) | Try and its answer (pinned) | uses (minimum) |
|---|---|---|---|---|---|
| 1 | A healthy link | `{}`. Tour: names the Your carrier, Simulated interference, Site A conditions, spectrum, Site comparison, IQ and power boxes | Es/N0 16.7 dB, 16APSK 3/4 needs 10.2 dB, margin 6.5 dB, 150 K, the "numbers differ from Link Budget" sentence. `see` `/linkbudget/` kept | none | transponder, carrier, spectrum, es-n0, modcod, link-margin, lock-state, link-budget |
| 2 | Interference adds to noise | `I({ kind: 'cw', icDb: -20, offsetMHz: -8 })`. Learn steps 2 and 4 | C/I 20.0 dB, Es/N0 15.0 dB, margin 4.8 dB. Interference power adds to the noise power (no "combines with the noise") | What is the highest Level that still reads Locked? −13 dB (margin 1.2 dB, Marginal at −12.5) | interference, c-i, c-n-i, cw, rbw, es-n0, link-margin, lock-state |
| 3 | The cliff | `I({ kind: 'cw', icDb: -11, offsetMHz: -8 })`. Learn step 3 | Demod locked, FEC failing, margin −0.3 dB | Lower the Level until the Receiver row reads Locked. How many dB separate Locked and failing? 2 dB (−13 dB Locked, −11 dB failing) | lock-state, fec, link-margin, c-i |
| 4 | Frequency decides who is hit | `I({ kind: 'cw', icDb: -7, offsetMHz: 8 })`, `tx: true`, spotlight `neighborModcod`. Learn step 5 | yours Locked, 6.1 dB. Other carrier FEC failing, −3.8 dB | What is the fastest MODCOD for the other carrier that reads Locked? QPSK 3/4, 2.4 dB (8PSK 2/3 fails at −0.2 dB) | carrier, c-i, modcod, lock-state, link-margin |
| 5 | Spreading the same power | `I({ kind: 'barrage', icDb: -7, offsetMHz: -8, wideMHz: 36 })`, spotlight `wideMHz`. Learn step 8 | C/I 15.5 dB, margin 2.8 dB, other carrier 3.0 dB, Noise floor beside carrier +3.8 dB | Predict C/I at 60 MHz before you set it. 17.7 dB, 2.2 dB more, 10·log10(60 / 36) = 2.2 | modulated-interference, c-i, noise-floor, link-margin |
| 6 | Swept interference | `I({ kind: 'swept', icDb: 0, offsetMHz: 0, spanMHz: 32, sweepS: 8 })`, in place. `see` `/dvbs2/?lesson=8` kept | above threshold 81%, usable about 72% (live `lockShare`/`usableShare`) | Set Sweep period to 16 s. What happens to each share? 81% stays, usable rises to 77% (each crossing costs the same relock time, and there are half as many) | swept-interference, reacquisition, waterfall, lock-state, power-robbing |
| 7 | Reading the IQ plot: a tone | `{ modcod: 'QPSK 3/4', ...I({ kind: 'cw', icDb: -12, offsetMHz: -8 }) }`, spotlight `iqSite`. Learn step 6 | Es/N0 10.7 dB, margin 6.6 dB. MER "about the same as Es/N0", no number | Set Site, above the IQ plot, to B. Are the rings there too? Yes, Es/N0 10.7 dB at Site B, because the tone entered on the uplink | iq, constellation, cw, mer, es-n0, interference-path |
| 8 | Reading the IQ plot: a modulated signal | `{ modcod: 'QPSK 3/4', ...I({ kind: 'narrow', narrowMHz: 3, icDb: -12, offsetMHz: -8 }) }`, spotlight `narrowMHz`. Learn step 7 | Es/N0 10.7 dB, margin 6.7 dB | Lower Occupied width to 0.1 MHz. Do the clouds turn into rings? No: the clouds stay and Es/N0 stays 10.7 dB, because modulation, not width, makes the cloud | iq, modulated-interference, occupied-bandwidth, es-n0, noise |
| 9 | Uplink or downlink? | `I({ kind: 'cw', path: 'downlink', icDb: -7, offsetMHz: -8 })`, spotlight `views`. Learn step 10 | Site A FEC failing, −3.7 dB. Site B Locked, 6.5 dB | Which test points show the tone? Only Site A receiver | interference-path, lock-state, cw |
| 10 | Why a transponder shares power | `{}`, view `output`, `tx: true`, spotlight `powerBox`, `neighborTrimDb`. In place | 49%, 49%, 2% | Raise the second carrier's Power to +3 dB. What share does your carrier keep? 33% (other 66%), margin 5.0 dB | shared-transponder, twta, transponder, saturation |
| 11 | Power robbing | `I({ kind: 'cw', icDb: 10, offsetMHz: 0 })`, view `output`, `tx: true`. In place, names Learn step 14. `see` `/mixers/?scene=satTx&lesson=3` kept exactly | 83% of the input, 94% of the output, carriers −10.8 dB, margin −4.2 dB | none | power-robbing, saturation, twta, compression, intermodulation, interference-path |
| 12 | Physics or protection? | `{ alc: true, ...I({ kind: 'cw', icDb: 5, offsetMHz: 0 }) }`, view `output`, `tx: true`. Learn step 16 | ALC −4.2 dB, carriers still 5.0 dB down, C/IM 14.7 to 23.0 dB, margin 3.5 dB (fixed gain 1.3 dB) | Raise the Level to +20 dB. What does ALC apply now? −15.0 dB, the end of the ±15 dB range, and both carriers fail | alc, power-robbing, intermodulation, saturation |
| 13 | When ALC helps | `{ alc: true, trimDb: -8, neighborTrimDb: -8 }`, view `output`, `tx: true`. Learn step 15. "The tradeoff is experiment 12" | ALC +7.4 dB, Carrier change −0.5 dB, Es/N0 12.5 dB, C/N uplink 14.0 dB | Turn Transponder ALC off. What does the Receiver row read? Marginal, Es/N0 10.8 dB | alc, rain-fade, cn, es-n0 |
| 14 | Rain is not interference | `{ rainDb: 10 }`, spotlight `beaconRow`, `mispointDb`. Learn step 11. `see` `/peaker/` kept | Carrier change −10.0 dB, Beacon level −10.0 dB, Noise floor beside carrier +1.4 dB, margin −4.6 dB, Site B untouched | Set Rain fade to 0 and Antenna mispointing loss to 10 dB. Which row tells the two apart? Noise floor beside carrier, −2.5 dB (margin −0.7 dB) | rain-fade, pointing-loss, beacon, noise-floor |
| 15 | Cross-pol or a co-pol signal? | `I({ source: 'xpol', kind: 'partial', icDb: -3, offsetMHz: -6, bwMHz: 8 })`, spotlight `pol`, `iPath`. Learn step 13 | margin −5.1 dB at both sites, On opposite pol +15.0 dB at both | Set Enters on to Downlink. Which sites still show the leak? Site A only, +15.0 dB. Site B reads "not seen" and Locked, 6.5 dB: a skewed receive feed | polarization, cross-polarization, interference-path |
| 16 | Adjacent satellite or local? | `{ mispointDb: 2, ...I({ source: 'asi', kind: 'partial', path: 'downlink', icDb: -14, offsetMHz: -8, bwMHz: 10 }) }`, spotlight `rainDb`. Learn step 12 | C/I 9.0 dB, margin −2.1 dB, Beacon level −2.0 dB | Raise Rain fade to 6 dB. Does C/I change? No, C/I stays 9.0 dB, because rain fades the neighbour's signal with yours. Margin falls to −4.8 dB | adjacent-satellite-interference, rain-fade, c-i, beacon, pointing-loss |
| 17 | Responding: move or harden | `I({ kind: 'cw', icDb: -7, offsetMHz: -8 })`, `tx: true`, spotlight `carrierMHz`, `modcod`, `trimDb`. Learn step 18. Says why ALC on is not a fix: with ALC on, Carrier power +10 dB reads Locked, 4.8 dB, but the other carrier falls to 1.5 dB, so the power comes from the other carrier's share | arrival margin −3.8 dB. Live branches as Learn step 18 | With Transponder ALC off, can Carrier power alone bring your carrier to Locked? No: the best is Marginal, 0.1 dB, from +5.5 to +6.5 dB, and from +8 dB the other carrier fails too (−0.3 dB) | modcod, throughput, power-robbing, alc, link-margin |
| 18 | Responding: report it | `I({ kind: 'partial', icDb: 3, offsetMHz: -8, bwMHz: 6 })`, view `input`. In place. `see` `/troubleshoot/` kept, and the "illegal" sentence | none | none | geolocation, interference-path, spectrum |

Experiments 2 to 5, 7 to 9 and 12 to 17 name their Learn step ("Learn step 6"), and 11 names Learn step 14. Each Try ends in one question, and the text never states the Try's answer. The implementer may add a concept to `uses` that the text relies on, and drops one only when the rewrite drops the idea.

Diagnose tickets, `introduces: []` and `uses` from each `why` and evidence:

| id | uses |
|---|---|
| rain | rain-fade, noise-floor, beacon, thermal-noise, pointing-loss |
| mispoint | pointing-loss, peaking, beacon, noise-floor |
| uplinkI | interference-path, modulated-interference, link-margin, spectrum, geolocation |
| uplinkTone | interference-path, cw, waterfall, spectrum |
| sweptI | swept-interference, waterfall, spectrum |
| xpolI | cross-polarization, polarization, interference-path |
| asiI | adjacent-satellite-interference, beacon, main-lobe, peaking |
| healthy | lock-state, link-margin, carrier, spectrum |
| downlinkI | interference-path, carrier, lnb |
| overdrive | saturation, intermodulation, backoff, spectral-regrowth, transponder |
| robbing | power-robbing, twta, carrier |

- [ ] **Step 1: Write the failing tests** in `lessons.test.js`, with `rendered(k, change = {})` = `LESSONS[k].text({ r: evaluate(mergeState({ p: setOf(k) }, { p: change }).p) })` and `setOf(k)` today's `applyLesson` merge:

```js
test('every experiment repeats the noun, names boxes, and introduces nothing', () => {
  LESSONS.forEach((l, k) => { assert.doesNotMatch(rendered(k), /\b(it|its)\b|on the (left|right)/i, `experiment ${k + 1}`); assert.deepEqual(l.introduces, []); assert.ok(l.uses.length > 0); });
});
test('variants name their Learn step', () => {
  for (const [k, n] of [[1, 2], [2, 3], [3, 5], [4, 8], [6, 6], [7, 7], [8, 10], [10, 14], [11, 16], [12, 15], [13, 11], [14, 13], [15, 12], [16, 18]]) assert.match(rendered(k), new RegExp(`Learn step ${n}\\b`), `experiment ${k + 1}`);
});
test('the experiment count, order and links stay', () => {
  assert.equal(LESSONS.length, 18); assert.equal(LESSONS[0].see.href, '/linkbudget/'); assert.equal(LESSONS[5].see.href, '/dvbs2/?lesson=8');
  assert.equal(LESSONS[10].see.href, '/mixers/?scene=satTx&lesson=3'); assert.equal(LESSONS[13].see.href, '/peaker/'); assert.equal(LESSONS[17].see.href, '/troubleshoot/');
  assert.match(rendered(17), /illegal/); assert.match(rendered(12), /experiment 12/); assert.doesNotMatch(rendered(1), /combines with the noise/);
});
test('every number an experiment states is pinned to the model', () => {
  // PINS[k]: the "Text states" strings of the table, each built from the model with t1 as in steps.test.js.
  LESSONS.forEach((l, k) => {
    let t = rendered(k);
    for (const s of [...PINS[k]].sort((a, b) => b.length - a.length)) { assert.ok(t.includes(s), `experiment ${k + 1}: ${s}`); t = t.replaceAll(s, ''); }
    // strip(t): the steps numbers test's removal list, copied into this file, plus "Learn step N", "experiment N" and the `see` link text.
    assert.doesNotMatch(strip(t), /\d/, `experiment ${k + 1} states an unpinned number`);
  });
});
test('every Try answer holds in the model', () => {
  const m = (k, change) => evaluate(mergeState({ p: setOf(k) }, { p: change }).p).sites.A;
  assert.equal(m(1, I({ icDb: -13 })).state, 'Locked'); assert.equal(m(1, I({ icDb: -12.5 })).state, 'Marginal');
  assert.equal(m(2, I({ icDb: -13 })).state, 'Locked'); assert.ok(m(2, I({ icDb: -11 })).margin < 0);
  assert.equal(m(3, { neighborModcod: 'QPSK 3/4' }).neighborState, 'Locked'); assert.equal(m(3, { neighborModcod: 'QPSK 3/4' }).neighborMargin.toFixed(1), '2.4');
  for (const mc of ['8PSK 2/3', '8PSK 3/4', '16APSK 3/4', '32APSK 3/4']) assert.ok(m(3, { neighborModcod: mc }).neighborMargin < 0, mc); // QPSK 3/4 is the fastest that locks
  assert.equal(evaluate(setOf(6)).sites.B.esn0.toFixed(1), '10.7'); // experiment 7: the rings are at Site B too
  assert.equal(m(7, I({ narrowMHz: 0.1 })).esn0.toFixed(1), '10.7'); // experiment 8: still a cloud, same Es/N0
  const tone = (v) => spectrum(setOf(8), v, 0).db[Math.round((-8 + 26) / (52 / 511))]; // experiment 9: 10.3 at Site A, about 0 elsewhere
  assert.ok(tone('A') > 5); for (const v of ['input', 'output', 'B']) assert.ok(tone(v) < 1, v);
  assert.equal(m(4, I({ wideMHz: 60 })).iDb.toFixed(1), '17.7');
  assert.equal(Math.round(usableShare(mergeState({ p: setOf(5) }, { p: I({ sweepS: 16 }) }).p) * 100), 77);
  assert.equal(m(9, { neighborTrimDb: 3 }).margin.toFixed(1), '5.0');
  assert.equal(evaluate(mergeState({ p: setOf(11) }, { p: I({ icDb: 20 }) }).p).tp.alcDb.toFixed(1), '-15.0');
  assert.equal(m(12, { alc: false }).state, 'Marginal');
  assert.equal(m(13, { rainDb: 0, mispointDb: 10 }).floorDeltaDb.toFixed(1), '-2.5');
  assert.equal(evaluate(mergeState({ p: setOf(14) }, { p: I({ path: 'downlink' }) }).p).sites.B.oppositePolDb, null);
  assert.equal(m(15, { rainDb: 6 }).iDb.toFixed(1), '9.0');
  for (let t = -10; t <= 10; t += 0.5) assert.notEqual(m(16, { trimDb: t }).state, 'Locked', t); // ALC off: power alone never locks
  assert.equal(m(16, { trimDb: 6 }).state, 'Marginal'); assert.equal(m(16, { trimDb: 6 }).margin.toFixed(1), '0.1'); assert.equal(m(16, { trimDb: 8 }).neighborMargin.toFixed(1), '-0.3');
});
test('every ticket is tagged and keeps the text', () => {
  for (const c of CASES) { assert.deepEqual(c.introduces, []); assert.ok(c.uses.length > 0, c.id); }
});
```

`sweep.test.js` gains:
```js
test('every experiment reads clean with each control at each of its values, and on random states', () => {
  const ids = [...Object.keys(SLIDERS), ...Object.keys(CHOICES)];
  LESSONS.forEach((l, k) => {
    const base = setOf(k), swept = base.interferer.kind === 'swept';
    for (const p of [...grid(base, ids, false), ...randomStates(base, ids, swept ? 30 : 150, 100 + k)]) clean(l.text({ r: evaluate(p) }), `experiment ${k + 1} ${JSON.stringify(p)}`);
  });
});
test('the Diagnose texts read clean', () => {
  for (const c of CASES) clean(c.why, c.id); for (const t of [...Object.values(EVIDENCE), ...Object.values(ANSWERS)]) clean(t, t);
});
```

- [ ] **Step 2: Run** `node --test interference/test/lessons.test.js interference/test/sweep.test.js`. Expected: FAIL.
- [ ] **Step 3: Rewrite the experiments and tag the tickets.**
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** as "feat(interference): the 18 experiments rewritten for the new audience, and the tickets tagged".
- [ ] **Step 6 (controller): Browser check** on the Experiments tab: walk all 18. Each spotlight lands on what the text names, Next and Back reset each experiment, and the last shows the Troubleshooter link.

---

### Task 6: Concepts and the walk

**Files:**
- Modify: `lib/concepts.js`, `lib/concepts.test.js`

**Interfaces:**
- Consumes: the tags from Tasks 2 to 5.
- Produces, in `CONCEPTS` under `// Lab 5, Interference Lab.`, in this order:
  - `interference`: 'Any unwanted signal that lands in a receiver’s band. The demodulator counts that power together with the receiver’s noise.' (The spec's "with the noise." fails `learnerTextFaults`, checked 2026-12-05. This wording passes.)
  - `c-i`: `fromTerm('C/I')`. `cw`: `fromTerm('CW')`. `iq`: `fromTerm('IQ')`. `constellation`: `fromTerm('Constellation')`. `alc`: `fromTerm('ALC')`.
  - `waterfall`: 'A plot of the spectrum over time, newest at the top, with colour for level, which shows signals that come and go.'
  - `modulated-interference`: 'Interference with width, a modulated signal, which acts like extra noise on the carrier and shows as a block on the analyzer.'
  - `swept-interference`: 'Interference that moves across the band and back, hurting each carrier only while crossing that carrier.'
  - `reacquisition`: 'The time a receiver needs to find a carrier again after losing the carrier, so service stays down after the cause has passed.'
  - `interference-path`: 'Where interference enters: on the uplink the interference reaches every site, and on the downlink only the site where the interference is received.'
  - `adjacent-satellite-interference`: 'Carriers from a neighbouring satellite that a small or mispointed dish receives. Repeaking lowers them faster than the carrier rises.'
  - `polarization`: 'The orientation of a radio wave. A satellite reuses each frequency on two polarizations, and a feed is aligned to receive one.'
  - `cross-polarization`: 'A carrier on the other polarization leaking into yours, through the feed’s isolation, often from a badly aligned feed.'
  - `power-robbing`: 'A strong signal taking a shared tube’s output, so every other carrier falls though nothing lands on the other carriers.'
  - `geolocation`: 'Finding where an uplink is, by comparing the uplink’s signal through two satellites. Satellite operators do this.'
- `test-tone` keeps `seeAlso: 'CW'`. No glossary change.
- The walk: `REWORKED.interference` in `lib/concepts.test.js`:

```js
interference: () => [
  ...INTF.map((l) => ({ where: `interference learn ${l.id}`, ...l })),
  ...INTF_LESSONS.map((l, k) => ({ where: `interference experiment ${k + 1}`, ...l })),
  ...INTF_CASES.map((c) => ({ where: `interference ticket ${c.id}`, ...c })),
],
```

- [ ] **Step 1: Write the failing tests.** Import `STEPS as INTF` from `../interference/src/steps.js`, `LESSONS as INTF_LESSONS` from `../interference/src/lessons.js` and `CASES as INTF_CASES` from `../interference/src/model.js`, add `interference` to `REWORKED`, and:

```js
test('the Interference Lab takes Learn, then the experiments, then the tickets', () => {
  const w = path().map((s) => s.where).filter((x) => x.startsWith('interference'));
  assert.equal(w.findIndex((x) => !x.startsWith('interference learn')), INTF.length);
  assert.equal(w.findIndex((x) => x.startsWith('interference ticket')), INTF.length + INTF_LESSONS.length); assert.equal(w.length, INTF.length + INTF_LESSONS.length + INTF_CASES.length);
});
test('the Interference Lab introduces IQ, Constellation and polarization, and every ticket introduces nothing', () => {
  for (const id of ['iq', 'constellation', 'polarization', 'cross-polarization', 'power-robbing']) assert.ok(INTF.some((s) => s.introduces.includes(id)), id);
  for (const c of INTF_CASES) assert.deepEqual(c.introduces, [], c.id);
  assert.equal(CONCEPTS['test-tone'].seeAlso, 'CW');
});
```

- [ ] **Step 2: Run** `node --test lib/concepts.test.js`. Expected: FAIL with "unknown concept interference" and similar.
- [ ] **Step 3: Add the concepts.**
- [ ] **Step 4: Run** `npm test`. Expected: PASS. If `checkPath` reports a fault, the tables in Tasks 2 to 5 are the authority. Fix it with a tag move or one added sentence in the step or experiment text, and record the fix as a ruling in the commit message.
- [ ] **Step 5: Commit** as "feat(interference): concepts, and the Interference Lab joins the concept walk".

---

### Task 7: Subtitle and docs

**Files:**
- Modify: `interference/index.html` (header `<span>`), `interference/test/page.test.js`, `README.md:13` and the address line, `docs/ROADMAP.md`, `docs/auto-run/progress.md`

- [ ] **Step 1: Subtitle.** Add to `page.test.js`: `assert.match(html, /<span>What interference does to a satellite link, how to tell the causes apart, and how operators respond<\/span>/)`. Run it, see it fail, change the header, see it pass.
- [ ] **Step 2: README.** Line 13: the Interference Lab opens on a 19-step Learn tab, then Experiments (18), Diagnose (11 tickets) and Sandbox tabs. The address line: `?tab=learn|experiments|diagnose|sandbox`, and an experiment with `?tab=experiments&lesson=N`.
- [ ] **Step 3: ROADMAP.** In the part 3 line: piece 5 is done, the Interference Lab's Learn, Experiments, Diagnose and Sandbox tabs, rewritten experiments, and the lab in the concept walk with the tickets, design at `superpowers/specs/2026-12-05-interference-rework-design.md`. DVB-S2 is next. Update the Interference Lab's table row to mention the Learn tab. Remove "the Other carrier row does not show Reacquiring" from the open items, and keep "each Diagnose cause has one evidence answer".
- [ ] **Step 4: For the owner.** The spec's eight items are already in `docs/auto-run/progress.md`. Update only what the build changed: the hide lists and waterfall height from Task 4's measure, the margin now shown beside the Other carrier state (this plan's call, which answer 6's "the Other carrier row's margin" needs), and any ruling from Task 6.
- [ ] **Step 5: Run** `npm test`. Expected: PASS.
- [ ] **Step 6: Commit** `interference/index.html interference/test/page.test.js README.md docs/ROADMAP.md docs/auto-run/progress.md` as "docs: Interference Lab tabs, subtitle and roadmap".
- [ ] **Step 7 (controller): Phone check** at 390 px: in Learn the order is the Learn panel, the spectrum, Site comparison, the shown controls, the IQ plot, then the power box. The Lesson jump goes to the Learn panel in Learn and to the guided box in Experiments.

---

## Self-review

**Spec coverage.** Tabs and addresses: Task 2. Old links table: Task 2 (three in-repo links, Mixer test), Task 4 (`?lesson=N` past step 1). Files split (`steps.js`, `LESSONS` kept): Task 2. State (`S.learn`, nothing crosses, Restart, base, setup sets view, pol, pause): Task 2, with Task 3's pause tests. Scenario table and corrections 1 to 13: pinned in Tasks 2 to 5. Answers 1 (steps 10, 11): Task 4. Answer 2 (step 9 and retry line): Task 3. Answer 3 (fit, hide lists): Task 4, Steps 6 and 7. Answer 4 (nominal): Task 3's step 2 text. Answer 5 (Type guard): Task 2's `fixed` guard, Task 3's step 7 test, later steps in Tasks 3 and 4. Answer 6 (signed margin): Task 1. Answer 7 (experiment and ticket numbers and lists): Task 5's tables. Learn steps 1 to 19: Tasks 2 to 4. Show rules, hidden-for-Learn list, `data-row` names, `ALWAYS`, timing of `tpNote`: Tasks 1, 2 and 4. Learn panel and layout, phone order, jump list: Task 2, measured in Tasks 2 to 4, phone in Task 7. Experiments: Task 5. Tickets walked: Tasks 5 and 6. Concepts and glossary: Task 6. Text rules and the length sweep: Task 2's harness, extended in Tasks 3 to 5. Safety in Learn: Global Constraints, step 19's `illegal` test in Task 4. Open roadmap items: Reacquiring row in Task 1, the rest in Task 7. Risks 1 to 16: 1 and 3 in Task 2, 2 in Task 2's `txBox` rule, 4 in Task 1, 5 in Tasks 1 and 5, 6 by `tpNote` showing at step 14, 7 in `clean()`, 8 in Global Constraints, 9 in Task 3, 10 in Task 4's step 13 pins, 11 in Tasks 2 and 5, 12 in Task 2, 13 in Task 4, 14 in Task 2's `ALWAYS`, 15 in the sweep's smaller swept samples, 16 in Task 4's step 18 test. Header subtitle and docs: Task 7.

**Plan calls the spec leaves open, listed for the stand-in:** the margin shown beside the Other carrier state (answer 6 and step 5's −3.8 need it on screen, and Diagnose hides it until answered), step 18's hide list naming the three emptied sections and the three rows left inside them, the `interference` definition reworded because the spec's version fails `learnerTextFaults`, step 5's check keeping the tone within 2.5 MHz of the other carrier so power robbing alone does not pass, the trace-height rounding rule (`Math.round(+x.toFixed(1))`, so 9.48 is "about 10"), and every experiment's numbers and Try in Task 5.

**Stand-in rulings (plan review, 2026-12-05):** all five calls approved as written: the margin beside the Other carrier state, masked in Diagnose until answered; step 18's hide list with the three emptied sections and `cwNote`, `narrowMHz`, `wideMHz`; step 5's 2.5 MHz window; trace heights as `Math.round(+x.toFixed(1))`; and the `interference` text "…together with the receiver’s noise." Every experiment and step number in Tasks 3 to 5 was re-run against `model.js`. Added: the test-time budget in Global Constraints, the concrete show-and-tag tests, the experiments' no-unpinned-number test, and Try pins for experiments 4, 7, 8, 9 and 17.

**Type consistency.** `fullSetup`, `mergeState`, `learnView(L, start, seen)`, `near(a, b)`, `I(x)`, `fixed(own, text, done, guard)`, `shownRows`, `ALWAYS`, `NEVER_IN_LEARN`, `SLIDERS`, `CHOICES`, `val`, `withVal`, `KIND_NAMES`, `marginText`, `siteCell`, `SITE_ROWS`, `liveState(…, which)`, `startFromSearch`, `TABS` and `st()` are named the same in every task that uses them.
