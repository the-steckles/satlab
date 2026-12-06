# Field Troubleshooter Rework Implementation Plan (part 3, piece 7)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Field Troubleshooter opens on a 6-step Learn tab that walks Training Site L through the troubleshooting method on the real controls with its own state, keeps today's two modes whole as the Tickets and Interference report tabs, applies one clearing rule to Learn and every ticket, fixes the analyzer scale and the framing overhead, rewrites the text experts see, and joins the concept walk.

**Architecture:** `troubleshoot/src/model.js` gains the fixed analyzer scale, the span, `faultsOf`, and one pure `advance(st, sig, change)` that applies a change, records which check cleared under which diagnosis, and freezes the diagnosis at lock. Tickets and Learn both call `advance`. `lib/modcods.js` gains `framedThroughputMbps`, used by this lab only. `troubleshoot/src/steps.js` holds the Learn steps as data (`setup`, pure `done(v, seen)`, `show`, `hide`, tags) plus `fullSetup`, `learnView`, `eventsOf`, `fixed` and `shownRows`. `troubleshoot/src/plots.js` holds the analyzer drawing. `troubleshoot/src/address.js` turns the address into a tab and a step. `main.js` mounts `lib/learn.js`'s runner, and every element carries a `data-row` name, shown in Learn only once a step up to the current one lists it (the Mixer, Link Budget, Interference and DVB-S2 pattern).

**Tech Stack:** Vanilla JS ES modules, Vite, `node --test`. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-05-troubleshoot-rework-design.md` (approved at 4cffc95; stand-in brainstorm and review `.superpowers/sdd/troubleshoot-brainstorm.md`; umbrella `docs/superpowers/specs/2026-12-03-part3-audience-rework-design.md`). The closest finished build: `docs/superpowers/plans/2026-12-05-dvbs2-rework.md` and its ledger `.superpowers/sdd/2026-12-05-dvbs2-rework/`.

## Global Constraints

- Work on branch `auto/troubleshoot`. Do not switch branches, push, open a browser, spawn subagents or kill processes. The controller does every browser step.
- **The "Still in work" flag (`inWork`) stays.** `inWork: true` in `lib/suite.js`, the banner on every tab including Learn, the root `index.html` badge, the README line and the roadmap's "Live, still in work" stay.
- **The fictional satellites and the safety limits stay.** Training Site L and every ticket site are made up, the report example stays "SatLab-1 (fictional), TP 7", no transmit control, IQ output or bitstream is added, the report fields stay in the browser tab and are never sent, the last escalation step says not to transmit anything to counter interference, and Learn step 6 says unauthorized transmission to a satellite is illegal.
- **No finished lab's numbers change. `framedThroughputMbps` is used by the Troubleshooter only.** `throughputMbps` and its `shortcut:` comment stay as they are. The only edits to other labs' files are the three link hrefs and their four tests (Task 2).
- **No new simulation**, except Learn's two model-data signals (`LEARN_SIGNALS`), Learn's start (`LEARN_START`) and report values (`LEARN_REPORT`). `modemState`, `analyzerLevels`, `buildReport`, `captureRangeMHz` and every ticket's `signal` and `start` keep their values.
- **Learner text:** no semicolons; "the noise floor" only for the analyzer screen; elements and controls located by naming their box ("Receive frequency, in the Modem box"); nouns repeated instead of "it" or "its" (and "they"). Each part is at most 600 characters, and What's happening plus Do at most 700, in every reachable state. `learnerTextFaults` runs over Learn, the tickets (title, story, solved note, every locked line), the checklist, the notes, the diagnosis label, the report labels and the escalation list.
- **The Restart note costs 107 characters.** "These readings are from the step’s setup with the Do done. Restart step and do the step again to see them." is appended with a space, so a What happened built with `fixed()` is at most 493 characters before the note.
- **Every live branch is true in every state the shown controls reach**, including LNB power turned back off at any step from 2 on, the input limits (900 and 2200 MHz, 0.1 and 60 Msym/s), the window edges (1498.9, 1499.0, 1501.0, 1501.1 MHz and 5.93, 5.94, 6.06, 6.07 Msym/s), every MODCOD, the frozen empty diagnosis, and every step-6 field emptied, invalid or valid.
- **At 1280×800, with the step passed and What happened open, every element a step's text names ends at 785 px or less. The controller measures this in the browser.** Implementers may estimate only to pick a first cut. `HIDE` and `FIT` take the controller's numbers, and each entry's comment records the measured bottom edge.
- **No step passes on arrival, on leftover state or by a shortcut.** Every setup sets the whole of `S.learn` (settings, signal, diagnosis, freeze, failing check, cleared record, report values), `begin` clears `seen`, and a check that teaches a fix waits for the event `advance` records at the moment the check clears with Your diagnosis reading that check.
- **Every number is pinned to the model**, at the screen's one decimal (`t1`). A margin the text states is the difference of the Es/N0 and Ideal threshold rows as the screen shows them. Drawn levels (the 8 dB and 1 dB moves, about −87 and −79 dBm) are quoted as "about". No text or check reads a drawn pixel, a clock or a random value.
- **A view copies its state.** `learnView` copies `cfg` and the report values. Canvas draws return before drawing when the canvas is 0 wide or high. No code assigns `className` to an element that carries `data-row` (toggle classes instead).
- **Tests check behaviour.** A source-text regex is allowed only for the render order, the `className` rule, hook names and the CSS rules, where no DOM exists in node.
- **The test budget (firm, plan review):** npm test under 230 s (1031 tests in 218 to 224 s at the DVB-S2 merge), all of `troubleshoot/test/` under 10 s, and the Troubleshooter sweep alone under 30 s. This lab has no receiver clock, so its whole suite should add only a few seconds. Over budget, cut the sweep's full product to one control at a time against every diagnosis first, never a named value. Give `npm test` a 6-minute timeout.
- **Each commit step runs npm test and the lab's sweep alone, puts both times in the message, and commits with a message file and `git commit -F`**, the file written to the scratchpad outside the repo, ending with:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  `Claude-Session: https://claude.ai/code/session_01WSfxwHokgJsYvHMGSZ6C6M`
- **New files use the same line endings as their neighbours.** In the working copy `troubleshoot/src/*.js` are CRLF, so new `src/` files are CRLF. `troubleshoot/index.html` and `troubleshoot/test/model.test.js` are LF, so new `test/` files and `troubleshoot/pins.js` are LF. Keep each edited file's endings.
- **A rename experts see is applied everywhere**, tests and docs included. Plans, specs, reviews and `.superpowers/` are history and are not edited.

## Review Focus

1. **Typed report text across tabs.** Type into three report-tab fields, open Learn step 6, edit a field, press Restart step, go back to the Interference report tab. Expected: the report tab shows exactly what was typed there, and Learn step 6 shows Learn's own values (Training Site L, "this morning", 1500) after Restart. Pinned by Task 2's state-separation tests and the Task 2 controller walk.
2. **Fix first, switch, or detour through LNB power.** In Learn steps 3 to 5 and ticket 7: fix with no diagnosis, choose the right check then switch before the fix, or turn LNB power off and on around the fix. Expected: no pass, no solve, and a Do (Learn) or locked line (tickets) that says why and names Restart. Pinned by Task 1's `advance` and ticket tests and Task 3's step tests.
3. **Typed entries out of range.** Receive frequency typed empty, "abc", 899, 2201 or 1500.0, Symbol rate 0.05 or 61. Expected: an out-of-range or empty entry puts back the last value and records nothing, 1500.0 is 1500. Pinned by Task 1's `parseEntry` test.
4. **Hidden analyzer and the dock.** The analyzer hidden at Learn step 6 and on the report tab, a window resize while hidden, then back to step 5 or Tickets. Expected: no draw on a 0-size canvas, the trace draws once shown, and the phone jump dock is hidden on the report tab and at Learn step 6 only. Pinned by Task 1's 0-size test and Task 2's dock test.
5. **Old links.** `/troubleshoot/`, an outside `?lesson=5` and `?lesson=7`, `?lesson=quality`, `?tab=tickets&lesson=7`, `?tab=tickets&lesson=8`, `?tab=report&lesson=3`, `?tab=bogus&lesson=3`, and the Mixer, DVB-S2 and Interference links. Expected: Learn 1, Learn 5, Learn 1, Learn 5, ticket 7, ticket 1, the report, Learn 3, tickets 5 and 6 and the report. Pinned by Task 2's address tests.

---

### Task 1: The model, one clearing rule, the fixed scale, framed rates and the page hooks

**Files:**
- Modify: `lib/modcods.js`, `troubleshoot/src/model.js`, `troubleshoot/src/main.js`, `troubleshoot/index.html`, `troubleshoot/test/model.test.js`
- Create: `troubleshoot/src/plots.js`, `troubleshoot/pins.js`, `troubleshoot/test/page.test.js`, `troubleshoot/test/sweep.test.js`

**Interfaces:**
- Produces, in `lib/modcods.js`: `framedThroughputMbps(modcod, symbolRateMsps)`: `(KBCH[rate] − 80) / (64800 / bits + 90) × symbolRateMsps`, with `KBCH = { '1/2': 32208, '2/3': 43040, '3/4': 48408 }` (EN 302 307-1, normal frames, no pilots). The comment names the three overheads (the PLHEADER, the BCH check bits, an 80-bit header on each frame's data), the frame type, that pilots would take about 2% more, and that only the Troubleshooter uses this.
- Produces, in `model.js`:
  - `ANALYZER_TOP_DBM = -50`, `ANALYZER_BOTTOM_DBM = -100`, `ANALYZER_DB_PER_DIV = 10`, `UNPOWERED_DROP_DB = 8`, and `SITE_FLOOR_DBM` exported (−79).
  - `analyzerSpan(sig, cfg)`: `{ lo, hi }`, today's span formula from `drawAnalyzer`, unchanged.
  - `bestModcod(esN0Db, rsMsps)` ranks by `framedThroughputMbps`.
  - `CHECK_IDS = CHECKS.map(([id]) => id)` and `CHECK_NAMES` (id → name).
  - `clearedCheck(prev, now)`: `prev` when `prev` is not null and `now` is null or later in `CHECK_IDS`, else `null` (Review ruling 1: a move to an earlier check clears nothing).
  - `recordClear(cleared, check, diagnosis)`: `cleared` unchanged when `check` is null or `cleared[check] === check` (a fault cleared once under its own diagnosis stays counted), else `{ ...cleared, [check]: diagnosis }`.
  - `advance(st, sig, change = {})`: returns `{ st: next, check }`. `next` is `st` with `cfg = { ...st.cfg, ...change.cfg }`, `diagnosis` = `change.diagnosis ?? st.diagnosis` unless `st.diagnosisFrozen`, `failing` = `modemState(cfg, sig).failing`, `diagnosisFrozen` = `st.diagnosisFrozen || locked`, `cleared = recordClear(st.cleared, check, diagnosis)`, and `check = clearedCheck(st.failing, failing)`. Every other key of `st` is kept, so tickets pass `S` and Learn passes `S.learn`.
  - `faultsOf(ticket)`: the checks `modemState` reports along the fix path, fixing each reported check to the signal in turn (power on, `sig.freqMHz`, `sig.rsMsps`, `isInverted(...)`, `bestModcod(...)`).
  - `ticketVerdict(ticket, cfg, cleared)`: `{ solved, text }`. `text` is null unless `modemState` reads Locked. Solved when Locked, every fault in `faultsOf` has `cleared[f] === f`, and, when the faults include `quality`, `cfg.modcod === bestModcod(...)`. Otherwise the first fault in order that fails picks the line: `cleared[f] === undefined` → UNREPORTED, `''` → NONE, another check → OTHER, then SLOWER for a slower MODCOD. Solved reads `Solved. ${ticket.fixed}`. The exact lines are in Task 5's "Text experts see" table, and Task 1 writes them as given there.
  - `parseEntry(raw, min, max)`: the number, or `null` for empty, non-finite or out-of-range text (today's handler check, moved).
- Produces, in `plots.js`: `drawAnalyzer(canvas, sig, cfg)`, moved from `main.js`, returning right after `prepare` when `w` or `h` is 0, drawing −50 to −100 dBm at 10 dB per division from the constants, the unpowered trace at `floorDbm - UNPOWERED_DROP_DB`, and sampling the frequencies from `traceXs(pw, lo, hi, centerMHz)`: every 2 px plus the pixel nearest the carrier's center, sorted, no duplicates.
- Produces, in `troubleshoot/pins.js`: `t1(x)` (one decimal, U+2212 minus) and `stripNames(t)` (removes `step N`, `Part N`, `lab 1`, `Ticket N`, `Es/N0`, `DVB-S2`, `L-band`, `Ku-band`, `C-band`, `−3 dB width`, `Interference start time (UTC)`, `Downlink RF center (MHz)`, `SatLab-1`, `TP 7`, every MODCOD name, longest first).
- `index.html` gains `data-row` names. A control's `<label>` takes the control id: `lnbPower`, `freqMHz`, `rsMsps`, `inverted`, `diagnosis`, `requestModcod`. Buttons take their ids: `sendRequest`, `restart`, `hint`, `useNow`, `fillExample`, `clearReport`, `copyReport`, and `copyNote` on its note. Each `dt`/`dd` pair takes the `dd`'s id on both halves: `mCenter`, `mWidth`, `mLevel`, `mEs`, `mModcod`, `mNeed`, `sRf`, `sLo`. Others: `modemState`, `requestNote` on both the request `h2` and its note (both inside a new `<div id="requestBox">` with the select and button), `siteNote`, `modemNote` (the "A simplified modem with fictional sites" note), `specNote`, `legendSignal`, `legendSearch`, `reportNote` ("What you type stays in this browser tab"), `reportMissing`. Sections: `modemBox`, `siteBox`, `specBox`, `measureBox`, `checkBox`, `lessonBox`, and in the report view `reportFields` (Report details), `reportText` (Report) and `escalation` (Who to call). Each report field's `<label>` built in `wire()` takes `f-<id>`. The site and measure sections gain ids `siteBox` and `measureBox`.

- [ ] **Step 1: Write the failing tests.** `model.test.js` gains:

```js
test('framed rates pin the six efficiencies and leave the plain formula alone', () => {
  assert.deepEqual(Object.keys(MODCODS).map((m) => framedThroughputMbps(m, 1).toFixed(3)), ['0.989', '1.487', '1.981', '2.228', '2.967', '3.703']);
  assert.deepEqual(['QPSK 1/2', 'QPSK 3/4', '8PSK 2/3'].map((m) => t1(framedThroughputMbps(m, 6))), ['5.9', '8.9', '11.9']);
  assert.deepEqual(['8PSK 3/4', '8PSK 2/3', 'QPSK 3/4', 'QPSK 1/2'].map((m) => t1(framedThroughputMbps(m, 5))), ['11.1', '9.9', '7.4', '4.9']);
  assert.equal(throughputMbps('8PSK 2/3', 6), 12); // Link Budget's formula is untouched
  assert.deepEqual(TICKETS.map((t) => bestModcod(t.signal.esN0Db, t.signal.rsMsps)), TODAY_BEST); // computed with throughputMbps before the change, pasted
});
test('the analyzer scale is fixed and every ticket sits at least 5 dB inside', () => {
  assert.deepEqual([ANALYZER_TOP_DBM, ANALYZER_BOTTOM_DBM, ANALYZER_DB_PER_DIV, UNPOWERED_DROP_DB], [-50, -100, 10, 8]);
  for (const t of TICKETS) { const a = analyzerLevels(t.signal); assert.ok(a.peakDbm + 1.1 <= ANALYZER_TOP_DBM - 5 && a.floorDbm - UNPOWERED_DROP_DB - 1.1 >= ANALYZER_BOTTOM_DBM + 5, t.title); }
});
test('the span is today\'s on every ticket', () => {
  assert.deepEqual(TICKETS.map((t) => { const s = analyzerSpan(t.signal, t.start); return [+s.lo.toFixed(2), +s.hi.toFixed(2)]; }),
    [[1742, 1758], [1245, 1758], [1748, 1754.7], [1738, 1762], [1192, 1208], [1742, 1758], [1095, 1208]]);
});
test('faultsOf follows the fix path', () => {
  assert.deepEqual(TICKETS.map(faultsOf), [['power'], ['frequency'], ['frequency'], ['symbolRate'], ['inversion'], ['quality'], ['frequency', 'inversion']]);
});
test('a check clears only on a move to a later check or to Locked', () => {
  assert.equal(clearedCheck('frequency', 'symbolRate'), 'frequency'); assert.equal(clearedCheck('quality', null), 'quality');
  assert.equal(clearedCheck('symbolRate', 'power'), null); assert.equal(clearedCheck('frequency', 'frequency'), null); assert.equal(clearedCheck(null, 'power'), null);
  assert.deepEqual(recordClear({ frequency: 'frequency' }, 'frequency', 'power'), { frequency: 'frequency' });
});
```
Plus the ticket paths, with `play(t, changes)` starting from `{ cfg: t.start, diagnosis: '', diagnosisFrozen: false, failing: firstFault(t), cleared: {} }` and folding `advance` over `{ cfg }` and `{ diagnosis }` changes:
- Tickets 1 to 6, as today: the first fault chosen, then the fix → solved. No diagnosis → NONE. Another check chosen → OTHER naming both. Ticket 6 on 8PSK 2/3, QPSK 3/4 and QPSK 1/2 → SLOWER with "at 11.1 Mbit/s against 9.9", "7.4" and "4.9".
- Tickets 2 to 6, the second changed path (plan review ruling 1): the first fault chosen, LNB power off, the fix, LNB power on → Locked, UNREPORTED naming that fault, not solved. The same with the fault chosen after the fix and before LNB power on.
- Ticket 7 (Correction 3, Review rulings 1 and 2): Frequency, fix, Spectral sense, fix → solved. Fix the frequency with no diagnosis, then choose Frequency, then Spectral sense and fix the sense → NONE (Frequency cleared under `''`). Tick Spectrum inverted first, choose Frequency, fix the frequency → Locked, UNREPORTED for Spectral sense. Choose Frequency, LNB power off, LNB power on, choose Spectral sense, fix the frequency, fix the sense → OTHER: "Frequency was fixed while Your diagnosis read Spectral sense".
- The diagnosis freezes at lock: a `{ diagnosis }` change after lock changes nothing, and undoing the fix does not reopen it.
- `parseEntry`: `''`, `'abc'`, `'899'`, `'2201'` give null on 900 to 2200, `'1500.0'` gives 1500, `'0.05'` and `'61'` give null on 0.1 to 60.

`page.test.js` reads `index.html`, `src/main.js` and `src/plots.js` as text, sets `globalThis.window = { devicePixelRatio: 1 }`, and copies Interference's fake canvas:
```js
const ROWS_ON_PAGE = ['modemBox', 'modemState', 'lnbPower', 'freqMHz', 'rsMsps', 'inverted', 'diagnosis', 'requestNote', 'requestModcod', 'sendRequest', 'restart',
  'siteBox', 'sRf', 'sLo', 'siteNote', 'modemNote', 'specBox', 'legendSignal', 'legendSearch', 'specNote', 'measureBox', 'mCenter', 'mWidth', 'mLevel', 'mEs', 'mModcod', 'mNeed',
  'lessonBox', 'checkBox', 'hint', 'reportFields', 'useNow', 'fillExample', 'clearReport', 'reportNote', 'reportText', 'reportMissing', 'copyReport', 'copyNote', 'escalation'];
test('every planned row is on the page', () => { for (const r of ROWS_ON_PAGE) assert.match(html, new RegExp(`data-row="${r}"`), r); });
test('each measured pair and the request heading carry the row name twice', () => { for (const r of ['mCenter', 'mWidth', 'mLevel', 'mEs', 'mModcod', 'mNeed', 'sRf', 'sLo', 'requestNote']) assert.equal((html.match(new RegExp(`data-row="${r}"`, 'g')) ?? []).length, 2, r); });
test('the analyzer draws nothing on a 0-size canvas', () => { const log = []; drawAnalyzer(fake(0, 0, log), TICKETS[0].signal, TICKETS[0].start); assert.deepEqual(log.filter((c) => c !== 'setTransform'), []); });
test('the trace samples the carrier center in ticket 2\'s 513 MHz span', () => { const xs = traceXs(600, 1245, 1758, 1750); assert.ok(xs.includes(Math.round((1750 - 1245) / 513 * 600))); assert.deepEqual(xs, [...new Set(xs)].sort((a, b) => a - b)); });
test('the unpowered drop is the model constant', () => assert.match(plots, /floorDbm - UNPOWERED_DROP_DB/));
test('the report field labels take their row names', () => assert.match(main, /dataset\.row = `f-\$\{id\}`/));
test('no code overwrites the class of a row element', () => assert.deepEqual(main.match(/\S+\.className =/g), ['li.className ='])); // \S+, so $('modemState').className = is caught too
```
(`modemState` and `reportMissing` now carry `data-row`, so `renderModem` and `renderReport` toggle `good`, `warn` and `bad` with `classList.toggle`. The checklist's `li` carries no row name and keeps its assignment.)

`sweep.test.js` starts the shared harness: `clean(t, at)` (a string, `learnerTextFaults` empty, at most 600 characters, no `NaN`, `undefined`, `Infinity` or `–`) and `cleanLearn(t, at)` (`clean` plus no `/\b(it|its|they)\b/i`), a self-check that both throw where they should, and a first test: every `ticketVerdict` text over every ticket, every `faultsOf` combination of `cleared` values (`undefined`, `''`, each check id) and every MODCOD is `clean`. (The tickets' `cleanLearn` sweep waits for Task 5's rewrite.)

- [ ] **Step 2: Run** `node --test troubleshoot/test/`. Expected: FAIL, the exports and rows do not exist.
- [ ] **Step 3: Write the model, `plots.js` and `framedThroughputMbps`** to the Interfaces. In `TODAY_BEST`, paste what `bestModcod` returns for each ticket before the change.
- [ ] **Step 4: Wire `main.js`.** `S` gains `failing` and `cleared: {}`, reset with the ticket. Every control handler builds a change and calls `Object.assign(S, advance(S, sig, change).st)` before `renderModem()`, the number handlers through `parseEntry`. `renderModem` takes `ticketVerdict(t, S.cfg, S.cleared)` for the locked text and the solved count, `S.diagnosisFrozen` from `advance`, and draws with `drawAnalyzer($('spectrum'), sig, cfg)`. Add the hooks to `index.html`. Nothing else the page shows changes in this task, apart from the fixed scale, the framed rates and the new locked lines.
- [ ] **Step 5: Run** `npm test` (6-minute timeout) and `node --test troubleshoot/test/sweep.test.js`. Expected: PASS.
- [ ] **Step 6: Commit** `lib/modcods.js troubleshoot/` as "refactor(troubleshoot): one clearing rule, fixed analyzer scale, framed rates and row names", with both times, via a message file and `git commit -F`.
- [ ] **Step 7 (controller): Browser check.** All 7 tickets solve the way today's notes say, ticket 6 reads −50 to −100 dBm, ticket 2's carrier shows as a spike, the report mode is unchanged. Ticket 7 refuses the fix-first path with the NONE line (Frequency cleared under no diagnosis), and the power detour with the OTHER line.

---

### Task 2: Tabs, addresses, Learn's own state, the report save, the Learn panel and layout, and step 1

**Files:**
- Create: `troubleshoot/src/steps.js`, `troubleshoot/src/address.js`, `troubleshoot/test/steps.test.js`, `troubleshoot/test/address.test.js`
- Modify: `troubleshoot/index.html` (nav, `colLearn`, CSS), `troubleshoot/src/main.js`, `troubleshoot/src/model.js` (Learn data), `troubleshoot/test/page.test.js`, `troubleshoot/test/sweep.test.js`, `mixers/src/lessons.js:101`, `mixers/test/lessons.test.js:88`, `dvbs2/src/lessons.js:79`, `dvbs2/test/address.test.js:21`, `dvbs2/test/lessons.test.js:31`, `interference/src/lessons.js:150`, `interference/test/lessons.test.js:25`

**Interfaces:**
- Consumes: `mountLearn`, `lessonFromSearch`, `tabFromSearch`, `part` from `lib/learn.js` (unchanged; it builds "Open the Tickets tab" from `tab: 'tickets'`), `parseLesson`, `writeLesson`, `mountSuite` from `lib/suite.js`, and everything Task 1 produces.
- Produces, in `model.js` (model data, checked against the scenario table):
  - `LEARN_SIGNALS = { clear: carrier({ rfMHz: 12100, loMHz: 10600, freqMHz: 1500, rsMsps: 6, esN0Db: 12 }), rain: carrier({ …the same, esN0Db: 6, floorDbm: SITE_FLOOR_DBM + 1 }) }`.
  - `LEARN_START = config({ lnbPower: false, freqMHz: 1350, rsMsps: 4 })` (8PSK 2/3, Spectrum inverted off).
  - `LEARN_REPORT = { ...REPORT_EXAMPLE, location: 'Training Site L', sites: 'Site L and one other site both affected', frequency: '1500', start: 'this morning' }` (Correction 7).
- Produces, in `steps.js` (pure, no DOM):
  - `IDS = ['lnbPower', 'freqMHz', 'rsMsps', 'inverted', 'modcod', 'diagnosis']` and `valueOf(v, id)`: `v.diagnosis` for `diagnosis`, else `v.cfg[id]`.
  - `fullSetup(setup = {})`: `cfg = { ...LEARN_START, ...setup.cfg }`, `sig = setup.sig ?? 'clear'`, returns `{ sig, cfg, diagnosis: setup.diagnosis ?? '', diagnosisFrozen: false, failing: modemState(cfg, LEARN_SIGNALS[sig]).failing, cleared: {}, report: { ...LEARN_REPORT, ...setup.report } }`. A setup is `{ sig?, cfg?, diagnosis?, report? }`.
  - `eventsOf(check, diagnosis)`: `[]` for no check, `['cleared:<check>']` when `diagnosis === check`, else `['missed:<check>']`.
  - `learnView(L, start = null, seen = new Set())`: `{ sig, cfg, diagnosis, diagnosisFrozen, r: modemState(cfg, sig), a: analyzerLevels(sig), values, report: buildReport(values), start, seen }`, with `sig = LEARN_SIGNALS[L.sig]` and `cfg` and `values` copies.
  - `fixed(own, text, done)`: `{ own, done, after }`, as DVB-S2's without the C/N option: `after(v)` appends the Restart note once an id in `IDS` outside `own` differs between `v` and `v.start`, or `done(v, v.seen)` is false.
  - `ALWAYS = ['modemNote']`, `NEVER_IN_LEARN = ['lessonBox', 'restart', 'hint', 'inverted', 'fillExample', 'clearReport', 'copyReport', 'copyNote']`, `MODEM_ROWS` (every modem-view row name from Task 1, `ALWAYS` included).
  - `shownRows(steps, i)`: the union of `show` for steps `0..i`, plus `ALWAYS`, minus `steps[i].hide ?? []`.
  - `STEPS: Step[]`, `Step = { id, title, what, do, after, setup, done(v, seen), show, hide?, introduces, uses, tab? }`.
- Produces, in `address.js`: `TABS = ['learn', 'tickets', 'report']` and `startFromSearch(search): { tab, lesson }`, DVB-S2's copy: Learn through `lessonFromSearch(search, STEPS)`, Tickets through `parseLesson(search, TICKETS.length)`, the report always 0.
- `main.js`:
  - State: `S` keeps today's ticket keys (`ticket`, `cfg`, `diagnosis`, `diagnosisFrozen`, `hint`, `solved`, `failing`, `cleared`), and gains `tab: 'learn'`, `learn: fullSetup()` and `report: {}`. `st = () => (S.tab === 'learn' ? S.learn : S)` and `sigNow = () => (S.tab === 'learn' ? LEARN_SIGNALS[S.learn.sig] : TICKETS[S.ticket].signal)`. Every modem control writes through `advance(st(), sigNow(), change)`. In Learn the returned `check` adds `eventsOf(check, next.diagnosis)` to `seen`, then `render()`.
  - `renderModemView(sig, cfg, diagnosis, frozen, hint)`: today's modem rendering without the ticket box, shared by both. `renderTicket()` adds the ticket box, verdict and spotlight. `render()` in Learn: `markRows()`, `renderModemView(...)` from `S.learn`, then `lesson.render()` and `lesson.check(seen)` last.
  - The report fields: `fieldsOf = () => (S.tab === 'learn' ? S.learn.report : S.report)`. Every input, Started just now, Fill fictional example and Clear write `fieldsOf()`, and `writeFields(values)` puts values into the 18 inputs. `show(t)` and `begin` call `writeFields(fieldsOf())`, so the DOM is a view of whichever tab is open and nothing typed is lost (Risk 5).
  - Learn hooks: `apply: (setup) => { S.learn = fullSetup(setup); }`, `snapshot: () => structuredClone(S.learn)`, `restore: (snap) => { S.learn = structuredClone(snap); }`, `begin: (l) => { seen.clear(); shown = shownRows(STEPS, STEPS.indexOf(l)); learnStart = learnView(S.learn); writeFields(S.learn.report); dock(); render(); }`, `view: () => learnView(S.learn, learnStart, seen)`, `active: () => S.tab === 'learn'`, `openTab: show`.
  - `show(t)`: returns if `t === S.tab`. Sets `S.tab`, `body.dataset.tab`, each `tab-<x>` button's `aria-pressed` and `active` class, moves `#checkBox` after `#modemBox` in Learn and back after `#lessonBox` otherwise, writes the fields, calls `dock()`, then: Learn clears the spotlight and `suite.related(null, false)`, writes `writeLesson(lesson.i)` and renders. Tickets write `writeLesson(S.ticket, { tab: 'tickets' })` and `renderTicket()`. The report writes `?tab=report` with `history.replaceState` and `renderReport()`. Every tab resumes as left.
  - `applyTicket(i, write = true)` writes `writeLesson(i, { tab: 'tickets' })` (Risk 2).
  - `dock()`: `.suiteJump` hidden when `S.tab === 'report'` or Learn is on step `report`, in place of `setMode`'s one line (Risk 7).
  - `markRows()`: every `[data-row]` toggles `shown` on `shown.has(el.dataset.row)`.
  - `mountSuite` jumps: `[[['learnBox', 'lessonBox'], 'Lesson'], ['specBox', 'Analyzer'], ['modemBox', 'Modem'], ['checkBox', 'Checklist']]`.
  - Startup: `const start = startFromSearch(location.search)` first. `applyTicket(start.tab === 'tickets' ? start.lesson : 0, false)`, `body.dataset.tab = 'learn'`, `lesson.open(start.tab === 'learn' ? start.lesson : 0)`, then `show(start.tab)` when the address asked for another tab.
  - Resize re-renders the open tab.
- `index.html`:
  - The nav: buttons `tab-learn`, `tab-tickets`, `tab-report` ("Learn", "Tickets", "Interference report") with `aria-pressed`, and `<body data-tab="learn">`. `modeModem` and `modeReport` go.
  - `<aside class="col" id="colLearn">` after both views in `main`, holding `<div id="learnBox">` with Interference's markup: `lBody`, `lTitle`, `lWhat`, `lDo`, `lAfterBox`, `lAfter`, `lFoot`, `lBtns` with `lRestart`, `lBack`, `lNext`. Styled as a section, hidden outside Learn. `#lessonBox` and `#lessonText` stay the Tickets box.
  - The modem view's three columns get ids `colModem`, `colSpec`, `colTicket`.
  - CSS: `body[data-tab=learn] [data-row]:not(.shown) { display:none !important; }`, `body[data-tab=learn] section:not(.shown):not(:has(.shown)) { display:none !important; }`, `body[data-tab=learn] .view:not(:has(.shown)) { display:none !important; }`, `body:not([data-tab=learn]) #colLearn { display:none; }`. In Learn, both views are unhidden and `main` is a grid `minmax(0,1fr) 370px` with the views in the first column and `#colLearn` in the second. The modem view is `280px minmax(0,1fr)` (`#colModem`: the Modem box, the checklist, the Site record; `#colSpec`: the analyzer, What you can measure), `#colTicket` hidden, `#spectrum` about 240 px tall. The report view is `280px minmax(0,1fr)` with Report details over Who to call on the left and the Report box in the centre (grid areas). Tickets and the report tab keep today's layout. Under 1180 px in Learn the order is the Learn panel, the Modem box, the analyzer, What you can measure, the checklist, then the Site record (Report details, Report, Who to call at step 6).

Step 1, `symptom`, "Read the symptom": setup `{}`, `done: (v) => v.diagnosis === 'power'`, show `['modemBox', 'modemState', 'diagnosis', 'checkBox', 'specBox', 'legendSignal', 'legendSearch', 'measureBox', 'mCenter']`, introduces `['troubleshooting-method']`, uses `['lock-state', 'acquisition', 'fec', 'plheader', 'carrier', 'noise-floor', 'spectrum']`.
- What's happening: the spec's sample (595 characters) word for word.
- Do: the spec's sample (79). When Your diagnosis reads another check, the Do is that check's line, at most 105 characters, so What's happening plus Do stays under 700. Each line says which check was chosen, why the check is not first, and what to do instead, in one shape (plan review: the old shape ran 107 for Spectral sense): "`${CHECK_NAMES[d]}` comes later: no carrier reaches the modem yet. Choose the check No signal points to." (Frequency 94, Symbol rate 96, Spectral sense 99, Demod and FEC 98, each checked by `learnerTextFaults`). The test checks all four are different, each names the chosen check, and each is under 106.
- What happened (plain string): No signal points to the front of the chain, the first check. Choosing the cause before touching anything is the habit, because the next change then tests that cause. No number.

- [ ] **Step 1: Write the failing tests.**

`address.test.js`:
```js
const cases = [['', 'learn', 0], ['?lesson=5', 'learn', 4], ['?lesson=7', 'learn', 0], ['?lesson=nope', 'learn', 0], ['?lesson=quality', 'learn', 4], ['?lesson=report', 'learn', 5],
  ['?tab=learn&lesson=6', 'learn', 5], ['?tab=tickets', 'tickets', 0], ['?tab=tickets&lesson=7', 'tickets', 6], ['?tab=tickets&lesson=8', 'tickets', 0],
  ['?tab=report', 'report', 0], ['?tab=report&lesson=3', 'report', 0], ['?tab=bogus&lesson=3', 'learn', 2]];
test('every address opens the tab and step the plan names', () => { assert.deepEqual(TABS, ['learn', 'tickets', 'report']); for (const [q, tab, lesson] of cases) assert.deepEqual(startFromSearch(q), { tab, lesson }, q); });
test('the in-repo links open the ticket or tab their text names', () => {
  const at = (href) => startFromSearch(href.slice(href.indexOf('?')));
  assert.deepEqual(at(MIXER.bench[11].see.href), { tab: 'tickets', lesson: 4 }); assert.equal(TICKETS[4].title, 'A C-band site that will not lock');
  assert.deepEqual(at(DVB[4].see.href), { tab: 'tickets', lesson: 5 }); assert.equal(TICKETS[5].title, 'No data during a storm');
  assert.equal(INTF[17].see.href, '/troubleshoot/?tab=report'); assert.match(INTF[17].see.text, /report/);
  for (const f of ['index.html', 'lib/suite.js', 'README.md']) assert.match(read(f), /\/troubleshoot\/["')]/, f);
});
```
The four other labs' tests now expect `'/troubleshoot/?tab=tickets&lesson=5'` (mixers:88), `'/troubleshoot/?tab=tickets&lesson=6'` (dvbs2 address:21 and lessons:31) and `'/troubleshoot/?tab=report'` (interference:25).

`steps.test.js` defines `by(id)`, `arrive(s) = learnView(fullSetup(s.setup))`, `play(s, changes)` (from `fullSetup(s.setup)`, each `{ cfg }` or `{ diagnosis }` change through `advance` with `eventsOf` into a `Set`, each `{ report }` change merged into `L.report`), `moved(s, changes)` (the view after `play`, with `arrive(s)` as start and the collected seen), and `textOf(s, changes)`:
```js
test('every setup is the base plus the step\'s own changes and sets the whole Learn state', () => {
  for (const s of STEPS) { const L = fullSetup(s.setup); assert.deepEqual([L.diagnosisFrozen, L.cleared, L.report.location], [false, {}, 'Training Site L'], s.id); assert.equal(L.failing, modemState(L.cfg, LEARN_SIGNALS[L.sig]).failing, s.id); }
  assert.deepEqual(STEPS.map((s) => s.setup), SETUPS); // grows with each task
  assert.deepEqual(fullSetup().cfg, LEARN_START); assert.equal(LEARN_START.lnbPower, false); // setups copy, never write through
});
test('no step passes on arrival', () => { for (const s of STEPS) assert.equal(s.done(arrive(s), new Set()), false, s.id); });
test('a view copies the Learn state', () => { const L = fullSetup(), v = learnView(L); L.cfg.freqMHz = 1500; L.report.frequency = '12100'; assert.equal(v.cfg.freqMHz, 1350); assert.equal(v.values.frequency, '1500'); });
test('the Learn data is the scenario table', () => {
  const c = LEARN_SIGNALS.clear, r = LEARN_SIGNALS.rain;
  assert.deepEqual([c.rfMHz, c.loMHz, c.freqMHz, c.rsMsps, c.esN0Db, t1(c.levelDbm), t1(r.levelDbm), analyzerLevels(r).floorDbm], [12100, 10600, 1500, 6, 12, '−49.2', '−54.2', -78]);
  const a = buildReport(LEARN_REPORT); assert.deepEqual([a.missing, a.invalid, /L-band/.test(a.warning)], [[], ['Interference start time (UTC)'], true]);
  for (const s of [c, r]) { const l = analyzerLevels(s); assert.ok(l.peakDbm + 1.1 <= ANALYZER_TOP_DBM - 5 && l.floorDbm - UNPOWERED_DROP_DB - 1.1 >= ANALYZER_BOTTOM_DBM + 5); } // the spec's scale test covers Learn too
});
test('shownRows adds each step to the ones before, keeps the always rows, and drops the step\'s own hide list', () => { /* as DVB-S2's */ });
test('every row a step shows exists, sits in a section the step shows, and no step shows a never-row', () => { /* BOX below */ });
test('step 1 passes on LNB power and signal level and on nothing else, in any order of wrong picks', () => {
  for (const d of CHECK_IDS) assert.equal(by('symptom').done(moved(by('symptom'), [{ diagnosis: d }]), new Set()), d === 'power', d);
  assert.equal(by('symptom').done(moved(by('symptom'), CHECK_IDS.slice().reverse().map((d) => ({ diagnosis: d }))), new Set()), true);
});
test('step 1 gives each wrong pick its own Do line, under 106 characters', () => { /* four distinct lines, each naming the chosen check */ });
test('fixed notes a moved control and a Do undone', () => { /* as DVB-S2's, without the C/N case */ });
```
`BOX` (read from `index.html` by hand): `modemState`, `lnbPower`, `freqMHz`, `rsMsps`, `diagnosis`, `requestNote`, `requestModcod`, `sendRequest` → `modemBox`; `sRf`, `sLo`, `siteNote` → `siteBox`; `legendSignal`, `legendSearch`, `specNote` → `specBox`; `m*` → `measureBox`; `f-*`, `useNow`, `reportNote` → `reportFields`; `reportMissing` → `reportText`.

The numbers test, as DVB-S2's: `PINNED[id]` lists every number string a step states. It renders `textOf(s, PASS[id])` plus each `BRANCHES[id]` text, asserts each pin is present, removes the pins longest first, and asserts `stripNames(t)` has no digit. Step 1 pins: none.

`page.test.js` gains (source regexes): the four Learn CSS rules, the three tab buttons, `const st = () => (S.tab === 'learn' ? S.learn : S)`, `const fieldsOf = () => (S.tab === 'learn' ? S.learn.report : S.report)`, exactly two `S.learn = ` (apply and restore), the render order (`markRows()` before `renderModemView(`, and `lesson.render()` before the last `lesson.check(seen)`), `begin` clearing `seen` and calling `writeFields(S.learn.report)`, `writeLesson(i, { tab: 'tickets' })`, and `dock()` hiding `.suiteJump` for the report tab and Learn's `report` step.

`sweep.test.js` gains the Learn sweep: for each step, every combination of each shown control in `IDS` over its values (`VALUES`: `lnbPower` both, `freqMHz` `[900, 1350, 1498.9, 1499, 1500, 1501, 1501.1, 2200]`, `rsMsps` `[0.1, 4, 5.93, 5.94, 6, 6.06, 6.07, 60]`, `modcod` every MODCOD, `diagnosis` `''` and every check), both `diagnosisFrozen` values and every `SEENS[id]` entry, plus for step 6 the report values in `REPORTS` (Task 4). It builds the view directly, runs `cleanLearn` on all three parts, checks What's happening plus Do at most 700, and reports the longest What happened with `t.diagnostic`, which the controller measures. The full product is about 44 000 states (step 5 alone 2 × 8 × 8 × 6 × 6 × 2 × 4 = 36 864), each a pure text render, so no cut is needed while the sweep stays under 30 s.

- [ ] **Step 2: Run** `node --test troubleshoot/test/ mixers/test/lessons.test.js dvbs2/test/ interference/test/lessons.test.js`. Expected: FAIL.
- [ ] **Step 3: Write the Learn data, `steps.js` with step 1, `address.js`, and the three link hrefs.**
- [ ] **Step 4: Run** the same tests. Expected: PASS.
- [ ] **Step 5: Build the shell** in `index.html` and `main.js`, as in Interfaces.
- [ ] **Step 6: Run** `npm test` and the sweep alone. Expected: PASS.
- [ ] **Step 7: Commit** as "feat(troubleshoot): Learn, Tickets and Interference report tabs, with step 1", with both times.
- [ ] **Step 8 (controller): Browser check and measure.**
  - `/troubleshoot/` opens Learn step 1: the Modem box with the state and Your diagnosis only, the checklist under the Modem box with no hint button, the analyzer and legend, Carrier center, the fictional-sites note. No ticket box, Site record, request box, report view or Spectrum inverted. It passes on LNB power and signal level only.
  - `?tab=tickets&lesson=5` opens ticket 5, Next writes `?tab=tickets&lesson=6`, and a refresh stays there. `?tab=report` opens the report. Mixer Bench 12, DVB-S2 experiment 5 and Interference experiment 18 open ticket 5, ticket 6 and the report.
  - Review Focus 1: type into three report-tab fields, Learn, Tickets, back to the report tab: the text is there. Ticket 3 with a diagnosis chosen, Learn, back: ticket 3 resumes with the diagnosis.
  - Measure step 1 at 1280×800 passed (`modemState`, `diagnosis`, the checklist's last item, the analyzer with the legend, `mCenter`). Send the numbers to the implementer, who records them in the `HIDE`/`FIT` comments (no entry when everything ends at 785 px or less).

---

### Task 3: Learn steps 2 to 4

**Files:**
- Modify: `troubleshoot/src/steps.js`, `troubleshoot/index.html` (Learn CSS only), `troubleshoot/test/steps.test.js`, `troubleshoot/test/sweep.test.js` (`SEENS`)

**Interfaces:**
- Consumes: Task 2's `steps.js` helpers, `advance`, `eventsOf`, `UNPOWERED_DROP_DB`, `MIN_LEVEL_DBM`, `captureRangeMHz`, `CHECK_NAMES`.
- Produces steps 2 to 4, and `HIDE`, `FIT` for them in `steps.test.js`.

| # | id | title | setup | done(v, seen) | show | What happened | introduces | uses |
|---|---|---|---|---|---|---|---|---|
| 2 | `power` | Test the cause, front of the chain first | `{ diagnosis: 'power' }` | `v.cfg.lnbPower && seen.has('cleared:power')` | `lnbPower`, `specNote`, `mLevel` | `fixed(['lnbPower'], …)` | lnb-power | lnb, lna, dc-block, gain, noise-floor, channel-power, power-db |
| 3 | `frequency` | The next check: frequency and the search range | `{ cfg: { lnbPower: true } }` | `seen.has('cleared:frequency') && !['power', 'frequency'].includes(v.r.failing)` | `freqMHz`, `siteBox`, `sRf`, `sLo`, `siteNote` | `fixed(['freqMHz', 'diagnosis'], …)` | search-range | l-band, lo, sum-difference, frequency-conversion, symbol-rate, center-frequency |
| 4 | `symbolrate` | Measure, do not trust the paperwork | `{ cfg: { lnbPower: true, freqMHz: 1500 } }` | `seen.has('cleared:symbolRate') && v.r.state === 'locked'` | `rsMsps`, `mWidth`, `mEs`, `mModcod`, `mNeed` | `fixed(['rsMsps', 'diagnosis'], …)` | | symbol-rate, 3db-bandwidth, roll-off, es-n0, modcod, link-margin, plheader |

Texts follow the spec's step table, each element located by its box:
- Step 2: What's happening and Do as the spec's row. What happened (at most 493): the noise floor rose about 8 dB, from about −87 to about −79 dBm, the powered LNB's gain lifting the LNB's own noise above the analyzer's, a quick sign the LNB has power. A carrier appeared, Total carrier power reads −49.2 dBm, far above the −75 dBm minimum the checklist gives, so the level check passes, and the Modem box now reads Searching: fixing the first fault showed the next one. Do branches (Correction 4): Your diagnosis switched to another check before the tick → that check's name, why LNB power comes first, and Restart step; LNB power ticked under another check (`missed:power`) → the fix was made while Your diagnosis read that check, press Restart step.
- Step 3: Do is the spec's sample (331), so What's happening is at most 369. What happened (at most 493): 12100 − 10600 = 1500 MHz and Carrier center agrees, the measurement wins when the two disagree, the analyzer zoomed in because this view sets the span to show the carrier and the search band, the carrier sits inside the band yet the Modem box still reads Searching, so the next check fails, and 1350 MHz was right for a 10750 MHz LO: a copied template. Do branches: LNB power off → tick LNB power on again; another check chosen while Frequency fails → why Frequency comes first; `missed:frequency` with `''` → the spec's 144-character sample; `missed:frequency` under another check → names that check; Frequency passes with neither event (the power detour) → the fix was made while the Modem box reported another check, press Restart step.
- Step 4: What's happening per the spec's row, including that Es/N0, Detected MODCOD and Ideal threshold read needs demod lock until the demodulator locks (Correction 6). What happened (at most 493): Locked, Es/N0 12.0 dB against an Ideal threshold of 6.6 dB for 8PSK 2/3, the MODCOD the modem read from the PLHEADER, so 5.4 dB of margin, the shaded band widened to ±1.5 MHz, a quarter of the new symbol rate, confirm the measured value with whoever transmits the carrier and correct the order. Do branches: LNB power off; Receive frequency moved off the band (Frequency failing) → set Receive frequency back to 1500 MHz; `missed:symbolRate` with `''` or another check; a lock with the diagnosis frozen empty → Your diagnosis locked empty at lock, press Restart step; Locked with neither `cleared:symbolRate` nor `missed:symbolRate` (Symbol rate set while LNB power was off or Receive frequency was off the band) → the fix was made while the Modem box reported another check, press Restart step (plan review: without this branch the learner sees the base Do with both parts done and no pass).

`PASS` and `PINNED` (every model value checked with `t1` in "steps 2 to 4 quote the model"):

| id | PASS | pinned strings | model values |
|---|---|---|---|
| power | `[{ cfg: { lnbPower: true } }]` | `8 dB`, `−87`, `−79 dBm`, `−49.2 dBm`, `−75 dBm` | `UNPOWERED_DROP_DB` 8, `SITE_FLOOR_DBM` −79 and −87 below it, `LEARN_SIGNALS.clear.levelDbm` −49.22, `MIN_LEVEL_DBM` −75, then `failing` frequency |
| frequency | `[{ diagnosis: 'frequency' }, { cfg: { freqMHz: 1500 } }]` | `12100 MHz`, `10600 MHz`, `4 Msym/s`, `±1.0 MHz`, `12100 − 10600 = 1500 MHz`, `1350 MHz`, `10750 MHz` | `captureRangeMHz(4)` 1.0, 12100 − 10750 = 1350, `analyzerSpan` 1346 to 1509.6 before and 1490.4 to 1509.6 after, then `failing` symbolRate |
| symbolrate | `[{ diagnosis: 'symbolRate' }, { cfg: { rsMsps: 6 } }]` | `4 Msym/s`, `6.0 MHz`, `12.0 dB`, `6.6 dB`, `5.4 dB`, `±1.5 MHz` | `rsMsps.toFixed(1)` 6.0, `esN0Db` 12.0, `MODCODS['8PSK 2/3']` 6.6, margin 5.38, `captureRangeMHz(5.94)` and `(6.06)` both 1.5 |

- [ ] **Step 1: Write the failing tests.**

```js
const ok = (id, cs) => { const v = moved(by(id), cs); return by(id).done(v, v.seen); };
test('step 2 passes on LNB power on under LNB power and signal level only (Correction 4)', () => {
  assert.equal(ok('power', PASS.power), true);
  for (const d of CHECK_IDS.slice(1)) assert.equal(ok('power', [{ diagnosis: d }, { cfg: { lnbPower: true } }]), false, d);
  assert.equal(ok('power', [{ diagnosis: 'frequency' }, { diagnosis: 'power' }, { cfg: { lnbPower: true } }]), true);
});
test('step 3 passes from 1499.0 to 1501.0 MHz after the choice, and not otherwise', () => {
  for (const [f, want] of [[1499, true], [1500, true], [1501, true], [1498.9, false], [1501.1, false], [900, false], [2200, false]]) assert.equal(ok('frequency', [{ diagnosis: 'frequency' }, { cfg: { freqMHz: f } }]), want, f);
  assert.equal(ok('frequency', [{ cfg: { freqMHz: 1500 } }, { diagnosis: 'frequency' }]), false); // fix first
  assert.equal(ok('frequency', [{ diagnosis: 'frequency' }, { diagnosis: 'symbolRate' }, { cfg: { freqMHz: 1500 } }]), false); // switched
  assert.equal(ok('frequency', [{ diagnosis: 'frequency' }, { cfg: { lnbPower: false } }, { cfg: { freqMHz: 1500 } }, { cfg: { lnbPower: true } }]), false); // the power detour
  assert.equal(ok('frequency', [{ cfg: { freqMHz: 1500 } }, { cfg: { freqMHz: 1350 } }, { diagnosis: 'frequency' }, { cfg: { freqMHz: 1500 } }]), true); // undo, choose, redo
});
test('step 4 passes from 5.94 to 6.06 Msym/s after the choice, and not otherwise', () => {
  for (const [r, want] of [[5.94, true], [6, true], [6.06, true], [5.93, false], [6.07, false], [0.1, false], [60, false]]) assert.equal(ok('symbolrate', [{ diagnosis: 'symbolRate' }, { cfg: { rsMsps: r } }]), want, r);
  assert.equal(ok('symbolrate', [{ cfg: { rsMsps: 6 } }, { diagnosis: 'symbolRate' }]), false); // locked first, so the list froze empty
  assert.equal(moved(by('symbolrate'), [{ cfg: { rsMsps: 6 } }, { diagnosis: 'symbolRate' }]).diagnosis, '');
  assert.equal(ok('symbolrate', [{ diagnosis: 'symbolRate' }, { diagnosis: 'frequency' }, { cfg: { rsMsps: 6 } }]), false); // switched
  assert.equal(ok('symbolrate', [{ diagnosis: 'symbolRate' }, { cfg: { lnbPower: false } }, { cfg: { rsMsps: 6 } }, { cfg: { lnbPower: true } }]), false); // the power detour
});
test('steps 3 and 4 record no event for the step\'s own check when LNB power goes off and on while that check fails', () => {
  for (const [id, check] of [['frequency', 'frequency'], ['symbolrate', 'symbolRate']]) assert.deepEqual([...moved(by(id), [{ diagnosis: check }, { cfg: { lnbPower: false } }, { cfg: { lnbPower: true } }]).seen], ['missed:power'], id);
});
test('steps 2 to 4 give a Do line for each way past the pass', () => { /* BRANCHES: each named state gives its own line, and none is the base Do */ });
test('steps 2 to 4 show the rows and carry the tags from the plan table', () => { /* TABLE: [id, show, introduces, uses, HIDE[id]] */ });
test('the Restart note shows on a moved outside control and on a Do undone, never on a live part', () => { /* step 3 with rsMsps moved, step 2 with LNB power back off */ });
```
Extend `SETUPS`, `PASS`, `PINNED`, `BRANCHES`, and `SEENS` (`[[], ['cleared:<check>'], ['missed:<check>'], ['missed:power']]` per step). `HIDE` starts as `{}` and Task 4 adds `report: MODEM_ROWS`.

The named-row test, as DVB-S2's, for every step with a `hide` list: no hidden row's name or short form appears in any text the step can show (`textOf` at `PASS`, every `BRANCHES` Do and What happened). Names and short forms:
```js
const NAMES_OF = { modemState: 'No signal|Searching|Demod locked|FEC failing|Locked|state at the top', diagnosis: 'Your diagnosis', lnbPower: 'LNB power on', freqMHz: 'Receive frequency',
  rsMsps: 'Symbol rate, in the Modem box', requestNote: 'Request to the transmit side', requestModcod: 'Ask for MODCOD', sendRequest: 'Send request',
  siteBox: 'Site record', sRf: 'Carrier RF', sLo: 'LNB LO', siteNote: 'Site record', specNote: 'DC block|Teaching view', legendSignal: 'Received signal', legendSearch: 'Where the modem is searching',
  checkBox: 'Work the checks in this order|checklist|next check', mCenter: 'Carrier center', mWidth: '−3 dB width', mLevel: 'Total carrier power', mEs: 'Es/N0', mModcod: 'Detected MODCOD', mNeed: 'Ideal threshold',
  modemBox: 'Modem box', specBox: 'analyzer|noise floor|shaded band|dashed line', measureBox: 'What you can measure' };
const PAST = { report: ['siteBox', 'sRf'] }; // step 6's Do quotes the Carrier RF the Site record box gave at step 3 (Correction 8)
```

- [ ] **Step 2: Run** `node --test troubleshoot/test/`. Expected: FAIL.
- [ ] **Step 3: Add steps 2 to 4.**
- [ ] **Step 4: Run** `npm test` and the sweep alone. Expected: PASS.
- [ ] **Step 5: Commit** as "feat(troubleshoot): Learn steps 2 to 4", with both times.
- [ ] **Step 6 (controller): Browser walk and measure** of steps 2 to 4 at 1280×800. Each passes when done as the text says and not before: step 3 refuses a fix before the choice and the power detour, step 4 refuses 5.93 and a lock before the choice. Measure with each step passed and What happened open on the sweep's longest state: step 2 `lnbPower`, the analyzer, `specNote`, `mLevel`; step 3 `freqMHz`, `diagnosis`, `sRf`, `sLo`, `mCenter`, the analyzer; step 4 `rsMsps`, `diagnosis`, `mWidth`, `mEs`, `mNeed`, the checklist. Send every bottom edge to the implementer.
- [ ] **Step 7: Pin the fit.** For each named element past 785 px, add a step-level hide in the spec's order: `specNote` after step 2, `siteBox` (and its rows) at step 4, then any other element the step's text does not name, never a named one. Then cut the step's text, pinned by `FIT[id]` (What's happening plus Do at arrival), never below what the Do needs. Only if both fail, the step scrolls and the controller adds an owner note in `docs/auto-run/progress.md` naming the step, the element and how far past 785 px the element ends. Update `TABLE`, add `test('steps on the fit list fit What\'s happening and Do above the rows they name', …)`, run `npm test` and the sweep, and commit as "fix(troubleshoot): fit Learn steps 2 to 4 at 1280x800", listing each hide list and `FIT` value, with both times. The controller re-measures.

---

### Task 4: Learn steps 5 and 6

**Files:**
- Modify: `troubleshoot/src/steps.js`, `troubleshoot/index.html` (Learn CSS only), `troubleshoot/test/steps.test.js`, `troubleshoot/test/address.test.js`, `troubleshoot/test/sweep.test.js` (`REPORTS`)

**Interfaces:**
- Consumes: as Task 3, plus `framedThroughputMbps`, `buildReport`, `REPORT_FIELDS`, `LEARN_REPORT`.
- Produces steps 5 and 6. Step 6 has `tab: 'tickets'`, so the runner shows "Open the Tickets tab" once done. Neither step carries a `see` link.

| # | id | title | setup | done(v, seen) | show | hide | introduces | uses |
|---|---|---|---|---|---|---|---|---|
| 5 | `quality` | Settings right, data failing | `{ sig: 'rain', cfg: { lnbPower: true, freqMHz: 1500, rsMsps: 6 } }` | `seen.has('cleared:quality') && v.r.state === 'locked' && v.cfg.modcod === 'QPSK 3/4'` | `requestNote`, `requestModcod`, `sendRequest` | measured | | rain-fade, es-n0, modcod, fec, plheader, link-margin, throughput, lock-state, noise-floor, bch |
| 6 | `report` | Write the report | `{}` | `v.report.missing.length === 0 && v.report.invalid.length === 0 && Math.abs(Number(v.values.frequency) - 12100) <= 0.05` | `reportFields`, every `f-<id>`, `useNow`, `reportNote`, `reportText`, `reportMissing`, `escalation` | `MODEM_ROWS`, plus measured `f-<id>` | noc, escalation | interference-path, geolocation, polarization, c-i, rbw, span, beacon, transponder, l-band |

Texts:
- Step 5: What's happening per the spec's row (weeks later, heavy rain, Demod locked, FEC failing, the earlier checks pass with Total carrier power −54.2 dBm, 5.0 dB under step 4 but far above −75, the carrier inside the band, the noise floor about 1 dB higher, Es/N0 6.0 dB under the 6.6 dB that 8PSK 2/3 needs, only the transmit side changes the MODCOD, so the Request to the transmit side box, in the Modem box, sends a request). Do: Part 1 choose Demod and FEC in Your diagnosis, Part 2 ask for the fastest MODCOD that leaves at least 1 dB of margin and press Send request. What happened: the spec's sample (422) through `fixed(['modcod', 'diagnosis'], …)`, so 529 with the note. Do branches: Locked on QPSK 1/2 → QPSK 1/2 locks but is not the fastest MODCOD that keeps 1 dB; a MODCOD still failing → that MODCOD's threshold (to one decimal) is above 6.0 dB; `missed:quality`, or a lock with the list frozen empty → Restart step; LNB power off, or Receive frequency or Symbol rate moved so an earlier check fails → name the control and its setup value.
- Step 6: Do is the spec's sample (357), so What's happening is at most 343. The Do may locate Started just now "in the same box" in place of the second "in the Report details box" (347, so 353 for What's happening), the only change allowed to the sample (plan review: a draft of the content below ran 367, so the cut is real work, and `FIT` cannot loosen it): the cause is not at your site, so the last part of the method is a report someone else can act on, suppose a week later this carrier fails in clear sky and the NOC, the network operations center, finds another site fails too, so the cause is on the satellite and the report goes to the satellite operator, the Report box shows the report as the operator reads the report, and Who to call, in order, is the escalation. What happened is live (Correction 9, never the Restart note): the operator does not know your LNB's LO, so an L-band frequency points to the wrong place, UTC lines up reports across time zones, the capture span and RBW let the operator compare levels, capture evidence before changing anything, never transmit anything to counter interference, and "Unauthorized transmission to a satellite is illegal." Its last sentence reads the note under the Report box: when the note names no problem, the note reads "All required fields are filled in."; otherwise the sentence names the first field the note lists, to fix in the Report details box. Do branches: none, the Do lists both problems and the note names what is left.

`PASS` and `PINNED`:

| id | PASS | pinned strings | model values |
|---|---|---|---|
| quality | `[{ diagnosis: 'quality' }, { cfg: { modcod: 'QPSK 3/4' } }]` | `−54.2 dBm`, `5.0 dB`, `−75`, `about 1 dB`, `6.0 dB`, `6.6 dB`, `1 dB`, `4.0 dB`, `2.0 dB`, `11.9`, `8.9 Mbit/s`, `6 Msym/s`, `2 bits`, `9.0 Mbit/s`, `1%`, `5.9 Mbit/s` | `LEARN_SIGNALS.rain.levelDbm` −54.22, clear less rain 5.0, floors −78 against −79, `MODCODS` 6.62 and 4.03, margin 1.97, `framedThroughputMbps` 11.89, 8.92 and 5.93 at 6, `throughputMbps('QPSK 3/4', 6)` 9.0, overhead 0.84 to 1.25%, `bestModcod(6, 6)` QPSK 3/4 |
| report | `[{ report: { start: '2026-03-14 09:20', frequency: '12100' } }]` | `2026-03-14 09:20`, `1500`, `12100 MHz` | `buildReport` at `LEARN_REPORT`: invalid start, L-band warning. With the PASS values: missing, invalid and warning empty. `LEARN_SIGNALS.clear.rfMHz` 12100 |

`REPORTS` for the sweep and the step 6 tests: `start` in `['', 'this morning', '2026-03-14 09:20', '2026-03-14 09:20 UTC', '2026-02-30 09:20']` × `frequency` in `['', '1500', '12100', '12100.04', '12101', 'banana']`, and each of the other 16 fields emptied one at a time at the PASS values.

- [ ] **Step 1: Write the failing tests.**

```js
test('step 5 passes on QPSK 3/4 after the choice only', () => {
  for (const m of Object.keys(MODCODS)) assert.equal(ok('quality', [{ diagnosis: 'quality' }, { cfg: { modcod: m } }]), m === 'QPSK 3/4', m);
  assert.equal(ok('quality', [{ diagnosis: 'quality' }, { cfg: { modcod: 'QPSK 1/2' } }, { cfg: { modcod: 'QPSK 3/4' } }]), true);
  assert.equal(ok('quality', [{ cfg: { modcod: 'QPSK 3/4' } }, { diagnosis: 'quality' }]), false); // sent first: the list froze empty
  assert.equal(ok('quality', [{ diagnosis: 'quality' }, { diagnosis: 'symbolRate' }, { cfg: { modcod: 'QPSK 3/4' } }]), false);
  assert.equal(ok('quality', [{ diagnosis: 'quality' }, { cfg: { lnbPower: false } }, { cfg: { modcod: 'QPSK 3/4' } }, { cfg: { lnbPower: true } }]), false); // the power detour
});
test('step 5 quotes the rain readings for every MODCOD the model gives', () => {
  assert.deepEqual(Object.keys(MODCODS).map((m) => [modemState({ ...fullSetup(by('quality').setup).cfg, modcod: m }, LEARN_SIGNALS.rain).state, t1(6 - Number(MODCODS[m].toFixed(1)))]),
    [['locked', '5.0'], ['locked', '2.0'], ['fecFail', '−0.6'], ['fecFail', '−1.9'], ['fecFail', '−4.2'], ['fecFail', '−6.7']]);
});
test('step 6 passes on a valid UTC time and 12100 MHz only', () => {
  const at = (report) => ok('report', [{ report }]);
  assert.equal(at({ start: '2026-03-14 09:20', frequency: '12100' }), true); assert.equal(at({ start: '2026-03-14 09:20 UTC', frequency: '12100.04' }), true);
  for (const bad of [{}, { start: 'this morning', frequency: '12100' }, { start: '2026-03-14 09:20' }, { start: '2026-03-14 09:20', frequency: '12101' }]) assert.equal(at(bad), false, JSON.stringify(bad));
  for (const [id, , required] of REPORT_FIELDS) if (required) assert.equal(at({ start: '2026-03-14 09:20', frequency: '12100', [id]: '' }), false, id);
});
test('step 6 What happened reads the note live', () => { /* PASS → "All required fields are filled in."; a field emptied after the pass → that field's label, never the filled-in sentence */ });
test('step 6 shows no modem-view row, and steps 1 to 5 no report-view row', () => { /* via shownRows and MODEM_ROWS */ });
test('there are 6 steps in the spec order, and the last opens the Tickets tab', () => {
  assert.deepEqual(STEPS.map((s) => s.id), ['symptom', 'power', 'frequency', 'symbolrate', 'quality', 'report']);
  assert.equal(STEPS.at(-1).tab, 'tickets'); assert.ok(STEPS.every((s) => !s.see)); assert.match(textOf(by('report'), PASS.report), /Unauthorized transmission to a satellite is illegal\./);
});
test('the cross-step references point at the steps they name', () => { /* REFS from the texts: step 1 → step 3's band, step 5 → step 4's readings */ });
```
Extend `SETUPS`, `PASS`, `PINNED`, `BRANCHES` (step 5 on QPSK 1/2, 8PSK 3/4, sent first, LNB power off), `HIDE` with `report: MODEM_ROWS`.

- [ ] **Step 2: Run** `node --test troubleshoot/test/`. Expected: FAIL.
- [ ] **Step 3: Add steps 5 and 6**, with the report view's Learn layout from Task 2.
- [ ] **Step 4: Run** `npm test` and the sweep alone. Expected: PASS.
- [ ] **Step 5: Commit** as "feat(troubleshoot): Learn steps 5 and 6", with both times.
- [ ] **Step 6 (controller): Browser walk and measure** of steps 5 and 6, the expected misses, first. Step 5: `sendRequest`, `requestModcod`, `mEs`, `mModcod`, `mNeed`, `mLevel`, `modemState`. Step 6: `f-start`, `f-frequency`, `useNow`, `reportMissing`, the last item of Who to call. Walk: step 5 refuses QPSK 1/2 and a MODCOD sent before the choice, step 6 refuses "this morning" and 1500, passes with Started just now and 12100, and "Open the Tickets tab" opens ticket 1 (or the ticket left open). Fill fictional example and Clear do not show in Learn, and the jump dock hides at step 6 at 390 px.
- [ ] **Step 7: Pin the fit**, as Task 3 Step 7, in the spec's order: at step 5 the checklist, `mCenter`, `mWidth` and the legend, then `siteBox`. At step 6 the 16 report fields the text does not name (every `f-<id>` but `f-start` and `f-frequency`; the Report box still lists their values). Commit as "fix(troubleshoot): fit Learn steps 5 and 6 at 1280x800". The controller re-measures all 6 steps.

---

### Task 5: The tickets and the text experts see

**Files:**
- Modify: `troubleshoot/src/model.js` (`TICKETS`, `CHECKS`, `ESCALATION`, the locked lines), `troubleshoot/index.html` (notes, diagnosis label), `troubleshoot/src/main.js` (diagnosis option text only if needed), `troubleshoot/test/model.test.js`, `troubleshoot/test/sweep.test.js`

**Interfaces:**
- Consumes: the concept ids from Tasks 2 to 4, `ticketVerdict`, `framedThroughputMbps`.
- Produces: every ticket keeps `title`, `show`, `signal`, `start`, `story` and `fixed`, and gains `introduces: []` and `uses`. Order and count (7), every `signal` and `start` stay exactly (`TICKETS[5]` and `TICKETS.at(-1)` stay pinned by today's tests). Ticket text has no Try.

| # | uses |
|---|---|
| 1 | lnb-power, lnb, noise-floor, dc-block, troubleshooting-method |
| 2 | l-band, lo, sum-difference, search-range |
| 3 | lo, lnb, search-range, symbol-rate |
| 4 | symbol-rate, 3db-bandwidth, roll-off, occupied-bandwidth, search-range |
| 5 | spectral-inversion, high-side-lo, l-band, lnb |
| 6 | rain-fade, es-n0, modcod, fec, plheader, link-margin, throughput, lock-state, overlay, service-identity, noise-floor, channel-power |
| 7 | lo, l-band, spectral-inversion, high-side-lo, troubleshooting-method |

`REPORT_TAGS = { introduces: [], uses: ['interference-path', 'geolocation', 'polarization', 'c-i', 'rbw', 'span', 'beacon', 'transponder', 'l-band', 'noc', 'escalation'] }` in `model.js`, beside `REPORT_FIELDS`.

**Text experts see** (for the stand-in's review; owner item 5 points here). Every old string is replaced by the new one, and no old string is left in `troubleshoot/` or its tests. Each new string was checked on 2026-12-05: `learnerTextFaults` is empty, no "it", "its" or "they", and the length is in brackets.

| Where | Today | New |
|---|---|---|
| Tab | Carrier won’t lock | Tickets (and a new first tab, Learn) |
| Diagnosis label | Your diagnosis, before you fix it: which check failed first? | Your diagnosis, before each fix: which check fails? (51) |
| Request note | A DVB-S2 receiver detects the MODCOD from the PLHEADER. Only the transmit side can change it. | A DVB-S2 receiver detects the MODCOD from the PLHEADER. Only the transmit side can change the MODCOD. (101) |
| Site record note | You configure frequency, symbol rate, LNB supply and spectral sense when it is not automatic. Some links also need a stream or scrambling setting. The receiver detects MODCOD, frame size and pilots. | You set the frequency, the symbol rate, LNB power, and the spectral sense when the modem does not detect the spectral sense. The receiver reads the MODCOD from each frame’s PLHEADER. (182) |
| Analyzer note | Teaching view with automatic span. On a real line that carries LNB power, put a DC block before the analyzer. Also confirm the satellite, polarization, any 10 MHz reference and the carrier identity, because a modem can lock to the wrong carrier. | Teaching view with automatic span. On a real line that carries LNB power, put a DC block before the analyzer. Also confirm the satellite, the polarization and the service identity once FEC locks, because a modem can lock to the wrong carrier. (242) |
| Check, power | Is the LNB powered, and is the input above the modem’s minimum level? | Is the LNB powered, and is the input above the modem’s minimum level, −75 dBm in this model? (92) |
| Check, symbol rate | Does the configured rate match the carrier? Its −3 dB width is about the symbol rate at any roll-off. Confirm the value against the carrier plan. | Does the configured rate match the carrier? The carrier’s −3 dB width is about the symbol rate at any roll-off. Confirm the value against the carrier plan. (155) |
| Check, spectral sense | Is the LNB LO above the RF? If so, the spectrum is inverted. | Is the LNB LO above the RF? If so, the spectrum is inverted (spectral inversion). (81) |
| Check, demod and FEC | Once the demodulator locks, is Es/N0 above the threshold for the MODCOD it detected? | Once the demodulator locks, is Es/N0 above the threshold for the MODCOD the modem read from the PLHEADER? (105) |
| Report note (`reportNote`, shown at Learn step 6) | What you type stays in this browser tab. It is not saved or sent anywhere. | What you type stays in this browser tab. The text is not saved or sent anywhere. (80, plan review: the old note fails the "it" rule) |
| Escalation 3 | They can confirm your carrier’s status and whether other customers are affected. | The NOC can confirm your carrier’s status and whether other customers are affected. (83) |
| Escalation 4 | … If every site is affected, it is probably on the satellite. | … If every site is affected, the cause is probably on the satellite. (184) |
| Escalation 6 | … Do not transmit anything to counter it. | … Do not transmit anything to counter the interference. (161) |
| Ticket 1 story | An installer finished a new site and reports that the dish is peaked. The modem has never locked. | An installer finished a new site and reports that the dish is peaked. The modem has never locked. Start from the state at the top of the Modem box. (147) |
| Ticket 1 solved | The LNB draws its power up the coax from the modem. With DC off, nothing arrives, so nothing else can be judged yet. Check LNB power first, because it is quick and common. | The LNB draws power up the coax from the modem. With LNB power off, nothing arrives, so nothing else can be judged yet. With LNB power on, the noise floor on the analyzer rose about 8 dB, the sign that the LNB has power. Check LNB power first, because the check is quick and the fault is common. (295) |
| Ticket 2 story | The work order gives the carrier’s RF frequency. The modem was set up from a template used at another site. | The work order gives the carrier’s RF frequency, in the Site record box. The modem was set up from a template used at another site. (131) |
| Ticket 3 title | It worked until the LNB was replaced | The modem worked until the LNB was replaced (43) |
| Ticket 3 story | A narrow carrier locked for months, then dropped the day a technician swapped the LNB. | A narrow carrier locked for months, then dropped the day a technician swapped the LNB. Compare the carrier on the analyzer with the shaded search band. (151) |
| Ticket 3 solved | An LNB’s LO can be off by a megahertz or more, and a narrow carrier has a narrow search range. Retune to the true center on the analyzer, then watch it for a while. A drifting LO needs a better LNB or a locked reference. | A new LNB’s LO can sit a megahertz or more from the label, which moves the carrier as much at L-band. At 2 Msym/s the search range is ±0.5 MHz in this model, so 1.5 MHz is too far. Retune to Carrier center, in the What you can measure box. If the carrier wanders later, the LO is drifting and the LNB needs replacing. (317) |
| Ticket 4 story | The modem matches the work order, and the carrier sits inside the search band. | The modem matches the work order, and the carrier sits inside the shaded search band on the analyzer. (101) |
| Ticket 4 solved | The −3 dB width equals the symbol rate at any roll-off, here about 7.5 MHz. Occupied width depends on roll-off, so it is a weaker estimate. Confirm the value with whoever transmits the carrier. | The −3 dB width, in the What you can measure box, equals the symbol rate at any roll-off, here 7.5 MHz. Occupied width depends on roll-off, so occupied width is a weaker estimate. Confirm the value with whoever transmits the carrier. (233) |
| Ticket 5 story | Frequency and symbol rate match the work order for this C-band carrier, and the level is healthy. | Frequency and symbol rate match the work order for this C-band carrier, and Total carrier power, in the What you can measure box, is healthy. The Site record box gives the RF and the LNB LO. (190) |
| Ticket 5 solved | … Many modems detect this automatically, but one set manually must match. | … Many modems detect the flip automatically, but a modem set by hand must match. (237) |
| Ticket 6 story | It is raining hard at this site, and customers report no data. Find what the modem can still tell you. | Rain is falling hard at this site, and customers report no data. Find what the Modem box and the What you can measure box can still tell you. (141) |
| Ticket 6 solved | The demodulator reads the MODCOD from the PLHEADER, so you do not set it here. … At a good Es/N0, suspect a stream or scrambling mismatch instead. … verify its identity too. | The spec's sample (Correction 2, 493), word for word. |
| Ticket 7 story | A C-band site was rebuilt from an old Ku-band configuration. Fix one problem at a time and watch which check fails next. | A C-band site was rebuilt from an old Ku-band configuration. Work the checks in the order the Work the checks in this order box gives, and choose Your diagnosis before each fix. (177) |
| Ticket 7 solved | The modem can only report the first thing stopping it. … | The modem can only report the first thing stopping the modem. Fixing the frequency revealed the spectral sense problem. That is why you work the checks in order. (161) |
| Locked, NONE | Locked, but no diagnosis was recorded first. Restart this ticket and choose your diagnosis before you fix it. | Locked, but no diagnosis was chosen before the fix. Press Restart this ticket, in the Modem box, and choose Your diagnosis before you fix the fault. (148) |
| Locked, OTHER | Locked, but that diagnosis is not what stopped this modem first. Restart the ticket and watch which check fails. | Locked, but ${fault} was fixed while Your diagnosis read ${diagnosis}. Choose the check the Modem box reports before each fix. Press Restart this ticket, in the Modem box, and work the checks again. (the spec's sample, 201 with Spectral sense and Frequency) |
| Locked, UNREPORTED | (new) | Locked, but ${fault} was set right while the Modem box reported another check, so no diagnosis tested that fix. Press Restart this ticket, in the Modem box, and fix one reported check at a time. (200 with Spectral sense) |
| Locked, SLOWER | … at ${throughputMbps(best)} Mbit/s against ${throughputMbps(cfg.modcod)}. | the same words, the two rates from `framedThroughputMbps` (Correction 1) |

Approved by the stand-in at plan review, with the Report note row added. Every new string re-checked: `learnerTextFaults` empty, no "it", "its" or "they", lengths as given.

The ticket titles 1, 2, 4, 5, 6 and 7, ticket 2's solved note, today's ticket 5 solved note apart from its last sentence, the state names, "Solved." and the report labels, placeholders and example keep today's wording.

- [ ] **Step 1: Write the failing tests** in `model.test.js`:

```js
test('the tickets keep their order, signals and starts, and every check is practised', () => { /* TODAY: [title-or-new-title, signal, start] copied from today's model.js, and today's "every check" test still passes */ });
test('every ticket introduces nothing and uses the concepts from the plan table', () => { TICKETS.forEach((t, k) => { assert.deepEqual(t.introduces, []); assert.deepEqual(t.uses, USES[k]); }); });
test('the text experts see is the approved table', () => { /* EXPERT: [old, new] pairs. Each new string is what model.js, index.html or ticketVerdict gives, and no old string remains in troubleshoot/ */ });
test('ticket 6 tells rain from a second signal by the level, as the model gives', () => {
  assert.ok(TICKETS[5].signal.levelDbm < TICKETS[0].signal.levelDbm - 3); assert.ok(analyzerLevels(TICKETS[5].signal).floorDbm > analyzerLevels(TICKETS[0].signal).floorDbm);
  assert.match(TICKETS[5].fixed, /Total carrier power barely moves/); assert.doesNotMatch(TICKETS[5].fixed, /stream|scrambling/);
});
test('the numbers the tickets state are the model\'s', () => { /* ticket 1: UNPOWERED_DROP_DB 8; ticket 2: 12500 − 10750 = 1750; ticket 3: captureRangeMHz(2) 0.5 and 1751.5 − 1750 = 1.5; ticket 4: t1(7.5); ticket 5: 5150; stripNames leaves no digit after the pins */ });
```
`sweep.test.js` gains: every ticket's title, story, solved note and every `ticketVerdict` text (the Task 1 combinations) is `cleanLearn`, and so are each `CHECKS` question, `CHECK_NAMES`, each `ESCALATION` entry, each `REPORT_FIELDS` label, and the five notes (`requestNote`, `siteNote`, `specNote`, `modemNote`, `reportNote`) and the diagnosis label read from `index.html`.

- [ ] **Step 2: Run** `node --test troubleshoot/test/`. Expected: FAIL.
- [ ] **Step 3: Rewrite the tickets and the expert text** to the table.
- [ ] **Step 4: Rename check.** `git grep -n "Carrier won’t lock\|locked reference\|scrambling\|10 MHz reference\|before you fix it\|counter it\|They can confirm\|It worked until\|It is not saved" -- . ':!docs/reviews' ':!docs/superpowers' ':!.superpowers' ':!dist'` finds nothing in `troubleshoot/`, its tests, `README.md` or `docs/ROADMAP.md`.
- [ ] **Step 5: Run** `npm test` and the sweep alone. Expected: PASS.
- [ ] **Step 6: Commit** as "feat(troubleshoot): the tickets and the text experts see, rewritten for the new audience", with both times.
- [ ] **Step 7 (controller): Browser check** on the Tickets tab: all 7 solve with the right diagnosis, each story's named box is on screen, ticket 6's not-best line reads 11.1 against 9.9 on 8PSK 2/3, ticket 7 refuses Spectrum inverted ticked first with the UNREPORTED line, and the report tab and checklist read the new text.

---

### Task 6: Concepts and the walk

**Files:**
- Modify: `lib/concepts.js`, `lib/concepts.test.js`

**Interfaces:**
- Consumes: the tags from Tasks 2 to 5, `REPORT_TAGS`.
- Produces, in `CONCEPTS` under `// Lab 7, Field Troubleshooter.`, in the spec's order:
  - `troubleshooting-method`: 'A fixed order for finding a fault: read the symptom, check levels and settings in signal-flow order, form a cause, test that cause by changing one thing, then write the report.'
  - `lnb-power`: 'The DC voltage a modem sends up the coax to run the LNB. With the LNB power off, the LNB has no gain, and no carrier reaches the modem.'
  - `search-range`: 'How far from the tuned frequency a modem looks for a carrier. The symbol rate the modem expects sets the range, so a narrow carrier leaves little room for a frequency error.'
  - `noc`: `fromTerm('NOC')`.
  - `escalation`: 'The order in which a site raises a fault the site cannot fix: capture evidence, make local checks, call the NOC, compare sites, then report to the satellite operator.'
- The walk: `REWORKED.troubleshoot = () => [...TS.map((l) => ({ where: \`troubleshoot learn ${l.id}\`, ...l })), ...TS_TICKETS.map((t, k) => ({ where: \`troubleshoot ticket ${k + 1}\`, ...t })), { where: 'troubleshoot report tab', ...TS_REPORT }]`.

- [ ] **Step 1: Write the failing tests.** Import `STEPS as TS`, `TICKETS as TS_TICKETS` and `REPORT_TAGS as TS_REPORT`, add `troubleshoot` to `REWORKED`, and:

```js
test('the Field Troubleshooter takes Learn, then the tickets, then the report tab', () => {
  const w = path().map((s) => s.where).filter((x) => x.startsWith('troubleshoot'));
  assert.equal(w.findIndex((x) => !x.startsWith('troubleshoot learn')), TS.length); assert.equal(w.length, TS.length + TS_TICKETS.length + 1); assert.equal(w.at(-1), 'troubleshoot report tab');
});
test('the Field Troubleshooter introduces the five concepts, all in Learn', () => {
  for (const id of ['troubleshooting-method', 'lnb-power', 'search-range', 'noc', 'escalation']) assert.ok(TS.some((s) => s.introduces.includes(id)), id);
  assert.ok(TS_TICKETS.every((t) => t.introduces.length === 0)); assert.deepEqual(TS_REPORT.introduces, []);
});
```
The existing walk tests then check each new definition's text, that none is introduced twice, and that no new name matches a glossary term.

- [ ] **Step 2: Run** `node --test lib/concepts.test.js`. Expected: FAIL with "unknown concept troubleshooting-method" and similar.
- [ ] **Step 3: Add the five concepts.** A definition that fails `learnerTextFaults` or says "it" or "its" is reworded within the spec's meaning and the change recorded in the commit message.
- [ ] **Step 4: Run** `npm test` and the sweep alone. Expected: PASS. If `checkPath` reports a fault, the step and ticket tables are the authority: fix it with a tag move or one sentence in the text, and record it as a ruling in the commit message.
- [ ] **Step 5: Commit** as "feat(troubleshoot): five concepts, and the Field Troubleshooter joins the concept walk", with both times.

---

### Task 7: Docs

**Files:**
- Modify: `README.md:15` and the address line, `docs/ROADMAP.md`, `docs/auto-run/progress.md`

- [ ] **Step 1: README.** Line 15: the Field Troubleshooter opens on a 6-step Learn tab, then the Tickets tab with 7 tickets and the Interference report tab. Keep "still in work". The address line gains `?tab=learn|tickets|report` and a ticket with `?tab=tickets&lesson=N`.
- [ ] **Step 2: ROADMAP.** In the part 3 line: piece 7 is done (the Learn tab, the tickets and expert text rewritten, the per-fault rule, the fixed analyzer scale, framed rates in this lab, the lab in the concept walk, design at `superpowers/specs/2026-12-05-troubleshoot-rework-design.md`). The lab's row keeps "Live, still in work" and mentions the Learn tab. Line 39 keeps the flag sentence and says both known bugs are fixed and clearing the flag is the owner's.
- [ ] **Step 3: For the owner.** The spec's 13 items are already in `docs/auto-run/progress.md`. Add only what the build changed: the hide lists, `FIT` caps and any scrolling step from Tasks 2 to 4's measures, any ruling from Task 6, and the plan calls listed under Self-review for the stand-in.
- [ ] **Step 4: Run** `npm test` and the sweep alone. Expected: PASS.
- [ ] **Step 5: Commit** `README.md docs/ROADMAP.md docs/auto-run/progress.md` as "docs: Field Troubleshooter tabs and roadmap", with both times.
- [ ] **Step 6 (controller): Phone check** at 390 px: in Learn the order is the Learn panel, the Modem box, the analyzer, What you can measure, the checklist, then the Site record, with no sideways scroll. At step 6 the report view stacks Report details, the Report box and Who to call, and the jump dock is hidden. The Lesson jump goes to the Learn panel in Learn and to the ticket box in Tickets.

---

## Self-review

**Spec coverage.** Tabs and addresses, `address.js`, the old-links table and its four tests: Task 2. State (`S.learn`, nothing crossing, every tab resuming, the report save and restore, Learn's base, whole-state setups, Restart through the snapshot): Task 2. Scenario table: Task 2's data test and Tasks 3 and 4's pins. Tickets table: Task 1's span, scale and fault tests. Corrections 1 and 2: Tasks 1 and 5. 3: Task 1's `advance` and `ticketVerdict`. 4: step 2's check. 5: step 3 shows no Symbol rate and has no Locked branch. 6: step 4's show list. 7: `LEARN_REPORT`. 8: step 6 shows no `siteBox`, and `PAST` lets the Do quote the Carrier RF. 9: step 6's live What happened. 10: `framedThroughputMbps`'s comment and step 5's text. Also fixed: step 1 names Carrier center and the band, Total carrier power from step 2, step 3's cross-check, the three "it/its/They" strings. Shortcut review, each row: the step 1 to 6 tests, the power-detour tests, Fill fictional example in `NEVER_IN_LEARN`, the arrival test, and Task 1's ticket 7 paths. Learn steps 1 to 6: Tasks 2 to 4. Show rules and how hiding works: Tasks 1 and 2, with `MODEM_ROWS` closing the `:has(.shown)` gap at step 6. Layout and the measure table: Task 2's CSS and the controller steps in Tasks 2 to 4. Phone width: Tasks 2 and 7. Tickets, the per-fault rule and the rewritten text: Tasks 1 and 5. Concepts and the walk: Task 6. Bug A: Task 1. Bug B, the span and the center sample: Task 1. Text rules and the Restart note: Global Constraints and Task 2's `fixed`. Links and the subtitle (unchanged): Task 4's `tab: 'tickets'` and Task 2's link test. Risks 1 to 12: 1 and 6 in Task 1, 2, 3, 5 and 7 in Task 2, 4 in the freeze tests, 8 in `NEVER_IN_LEARN`, 9 in Task 1, 10 in Task 2, 11 in Task 5's sweep, 12 in the budget. Testing list: Tasks 1 to 6.

**Plan calls the spec leaves open, listed for the stand-in:**
- One pure `advance(st, sig, change)` in `model.js` holds the clearing rule, the freeze and the cleared record for both Learn and the tickets, so the tests run the page's own path.
- Live lines in Learn replace the Do, as in DVB-S2, not the runner's unused `progress` foot. Step 1's wrong-pick lines are capped at 105 characters, because the spec's What's happening (595) and Do (79) leave 105 of the 700.
- The Request to the transmit side box is a `<div id="requestBox">` inside the Modem box, with three rows (`requestNote`, `requestModcod`, `sendRequest`). No new section.
- In Learn, `#checkBox` moves in the DOM after `#modemBox`, and back after `#lessonBox` on Tickets. CSS alone cannot move the checklist between columns.
- `ALWAYS = ['modemNote']`, the fictional-sites note, and step 6 hides the whole modem view with `MODEM_ROWS`.
- Ticket 3's title becomes "The modem worked until the LNB was replaced", and the diagnosis label "Your diagnosis, before each fix: which check fails?", because both used "it".
- A fourth locked line, UNREPORTED, covers a fault set right while the modem reported another check. Under Review ruling 1 this also changes tickets 2 to 6 on one path today's tests do not take: fixing the fault while LNB power is off, then turning power on, no longer solves, even with the right check chosen first. Approved at plan review, pinned in Task 1, and an owner item.
- Drawing moves to `plots.js` (`drawAnalyzer`, `traceXs`) so the 0-size and center-sample tests run in node, and the entry check moves to `parseEntry`.

**Type consistency.** `advance`, `clearedCheck`, `recordClear`, `faultsOf`, `ticketVerdict`, `parseEntry`, `analyzerSpan`, `framedThroughputMbps`, `ANALYZER_TOP_DBM`, `ANALYZER_BOTTOM_DBM`, `ANALYZER_DB_PER_DIV`, `UNPOWERED_DROP_DB`, `SITE_FLOOR_DBM`, `CHECK_IDS`, `CHECK_NAMES`, `LEARN_SIGNALS`, `LEARN_START`, `LEARN_REPORT`, `REPORT_TAGS`, `drawAnalyzer(canvas, sig, cfg)`, `traceXs(pw, lo, hi, centerMHz)`, `fullSetup`, `learnView(L, start, seen)`, `eventsOf`, `fixed(own, text, done)`, `IDS`, `valueOf`, `shownRows`, `ALWAYS`, `NEVER_IN_LEARN`, `MODEM_ROWS`, `startFromSearch`, `TABS`, `st()`, `sigNow()`, `fieldsOf()`, `writeFields`, `dock()`, `t1` and `stripNames` are named the same in every task that uses them. The event names are `cleared:<check>` and `missed:<check>` with the check ids `power`, `frequency`, `symbolRate`, `inversion`, `quality`.

**Proportion.** The spec runs 412 lines and this plan about 525, under 1.3 times the spec, with code only for test assertions, the model data the spec fixes and the approved text table.
