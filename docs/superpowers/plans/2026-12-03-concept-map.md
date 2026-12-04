# Concept Map Implementation Plan (part 3, piece 1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A shared concept list and a test that walks the learning path, failing when any step uses a concept no earlier step introduced, with the Spectrum Analyzer Lab tagged as the first lab on the path.

**Architecture:** `lib/concepts.js` holds `CONCEPTS` (floor plus the analyzer's concepts) and a pure `checkPath(steps)` that returns a list of faults. Tags live on the steps themselves (`introduces`, `uses`): on `LESSONS` in `analyzer/src/lessons.js`, on `CASES` in `analyzer/src/station.js`, and on one exported `WATCH_TAGS` in `analyzer/src/watch.js`. `lib/concepts.test.js` builds the path from the reworked labs, in `LABS` order, and asserts `checkPath` returns no faults.

**Tech Stack:** Vanilla JS ES modules, `node --test`. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-03-part3-audience-rework-design.md` (section "Concept map").

## Global Constraints

- The floor, known on arrival: frequency in Hz to GHz, power in dB and dBm, what a signal is and what noise is, that satellites relay signals between ground stations.
- The walk order is the `LABS` order in `lib/suite.js`, and within a lab, Learn steps first, then guided steps on the other tabs.
- The test fails when a step uses a concept that no earlier step and no floor entry introduces, when a concept is introduced twice, and when a concept in the file is never introduced.
- The test walks only labs already reworked, listed in one place in the test. Today that is only `analyzer`.
- The glossary stays in `lib/suite.js`. A concept that matches a glossary term takes its name and definition from `TERMS`, so the two always agree.
- Analyzer gaps are fixed only by the small text changes listed in Task 2, or by a tag move. No step is rewritten beyond that.
- Learner text rules: no semicolons, always "the noise floor", say where on-screen elements are, repeat the noun instead of "it".
- Commit messages end with:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_01WSfxwHokgJsYvHMGSZ6C6M`.
  Write the message to a file in the scratchpad and use `git commit -F <file>`, because PowerShell here-strings on standard input fail.

## Review Focus

1. A mistyped concept id in a tag must fail and name the step and the id, not pass silently. Tested in Task 1.
2. A new step added without tags must fail. Tested in Task 1.
3. A Station case or the Watch tab must come after every Learn step in the walk, even though the Learn steps are in a different file. Tested in Task 2.
4. A step that "introduces" a floor concept must fail. Tested in Task 1.
5. A misspelled lab id in the test's reworked list must fail, not skip that lab silently. Tested in Task 2.

---

### Task 1: The concept file and the path check

**Files:**
- Create: `lib/concepts.js`
- Create: `lib/concepts.test.js`

**Interfaces:**
- Produces:
  - `CONCEPTS: { [id: string]: { name: string, def: string, floor?: true, term?: string } }`. Ids are kebab-case.
  - `checkPath(steps: { where: string, introduces?: string[], uses?: string[] }[], concepts = CONCEPTS): string[]`. It returns fault strings, and an empty array means the path is clean.
  - `fromTerm(term: string): { name, term, def }`. It reads `TERMS[term]` from `lib/suite.js`.

- [ ] **Step 1: Write the failing tests** in `lib/concepts.test.js`, using a small fixture concept set, not `CONCEPTS`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONCEPTS, checkPath } from './concepts.js';
import { TERMS } from './suite.js';
import { learnerTextFaults } from './learner-text.js';

const C = { f: { name: 'F', def: 'x', floor: true }, a: { name: 'A', def: 'x' }, b: { name: 'B', def: 'x' } };
const s = (where, introduces, uses) => ({ where, introduces, uses });

test('a clean path has no faults', () => {
  assert.deepEqual(checkPath([s('one', ['a'], ['f']), s('two', ['b'], ['a', 'f'])], C), []);
});
test('using a concept before it is introduced fails', () => {
  assert.deepEqual(checkPath([s('one', ['b'], ['a']), s('two', ['a'], [])], C), ['one: uses a before any step introduces it']);
});
test('a step may use what it introduces itself', () => {
  assert.deepEqual(checkPath([s('one', ['a', 'b'], ['a'])], C), []);
});
test('introducing a concept twice, or a floor concept, fails', () => {
  assert.deepEqual(checkPath([s('one', ['a', 'b'], []), s('two', ['a', 'f'], [])], C),
    ['two: introduces a again, first introduced at one', 'two: introduces f, which is known on arrival']);
});
test('an unknown concept id fails and names the step', () => {
  assert.deepEqual(checkPath([s('one', ['a', 'b'], ['nosie-floor'])], C), ['one: unknown concept nosie-floor']);
});
test('a step without both tag lists fails', () => {
  assert.deepEqual(checkPath([s('one', ['a', 'b'], ['f']), { where: 'two', introduces: [] }], C), ['two: needs introduces and uses lists']);
});
test('a concept nobody introduces fails', () => {
  assert.deepEqual(checkPath([s('one', ['a'], [])], C), ['b: never introduced']);
});
test('the floor is listed and every concept is well formed', () => {
  for (const id of ['frequency', 'power-db', 'signal', 'noise', 'satellite-relay']) assert.equal(CONCEPTS[id]?.floor, true, id);
  for (const [id, c] of Object.entries(CONCEPTS)) {
    assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/, id);
    assert.ok(c.name && c.def, id);
    if (c.term) assert.equal(c.def, TERMS[c.term], `${id} definition comes from the glossary`);
    else {
      assert.deepEqual(learnerTextFaults(c.def), [], id);
      assert.ok(!Object.keys(TERMS).some((t) => t.toLowerCase() === c.name.toLowerCase()), `${id} matches a glossary term, so use fromTerm`);
    }
  }
});
```

Fault order is step order, then within a step the order of checks: missing lists, unknown ids, introductions, uses. "Never introduced" faults come last, in `CONCEPTS` key order.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test lib/concepts.test.js`
Expected: FAIL, because `lib/concepts.js` does not exist yet.

- [ ] **Step 3: Implement `lib/concepts.js`**

Write `CONCEPTS` with only the five floor concepts for now, each with `floor: true` and a one-sentence plain `def`: `frequency` ("Frequency"), `power-db` ("Power in dB and dBm"), `signal` ("Signal"), `noise` ("Noise"), `satellite-relay` ("Satellites relay signals"). Write `fromTerm` and `checkPath` with the exact fault strings from the tests. Head the file with a one-line comment saying what it is and pointing to the design doc.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test lib/concepts.test.js`
Expected: PASS, 8 tests.

- [ ] **Step 5: Commit**

```
git add lib/concepts.js lib/concepts.test.js
git commit -F <msg file>   # "feat(lib): concept list and learning-path check"
```

---

### Task 2: Tag the Spectrum Analyzer Lab and walk the path

**Files:**
- Modify: `lib/concepts.js` (add the analyzer's concepts)
- Modify: `analyzer/src/lessons.js` (tags on every `L(...)` extra object, plus four text fixes)
- Modify: `analyzer/src/station.js` (tags on every `CASES` entry, plus one text fix)
- Modify: `analyzer/src/watch.js` (export `WATCH_TAGS`)
- Modify: `lib/concepts.test.js` (the walk)
- Modify: `docs/ROADMAP.md` (part 3 status)

**Interfaces:**
- Consumes: `CONCEPTS`, `checkPath`, `fromTerm` from Task 1, `LABS` from `lib/suite.js`.
- Produces: `introduces` and `uses` on every analyzer `LESSONS` and station `CASES` entry. `export const WATCH_TAGS = { introduces: [], uses: [...] }` in `analyzer/src/watch.js`.

- [ ] **Step 1: Write the failing walk test** in `lib/concepts.test.js`

```js
import { LABS } from './suite.js';
import { LESSONS } from '../analyzer/src/lessons.js';
import { CASES as STATION } from '../analyzer/src/station.js';
import { WATCH_TAGS } from '../analyzer/src/watch.js';

// The labs already reworked for the new audience, each with its walk: Learn steps first, then guided steps on other tabs.
const REWORKED = {
  analyzer: () => [
    ...LESSONS.map((l) => ({ where: `analyzer learn ${l.id}`, ...l })),
    ...STATION.map((c) => ({ where: `analyzer station case ${c.id}`, ...c })),
    { where: 'analyzer watch tab', ...WATCH_TAGS },
  ],
};
const path = () => LABS.filter((l) => REWORKED[l.id]).flatMap((l) => REWORKED[l.id]());

test('every reworked lab is a real lab', () => {
  for (const id of Object.keys(REWORKED)) assert.ok(LABS.some((l) => l.id === id), id);
});
test('the walk takes every Learn step before any other tab', () => {
  const w = path().map((s) => s.where);
  assert.equal(w.findIndex((x) => !x.startsWith('analyzer learn')), LESSONS.length);
});
test('the learning path introduces every concept before using it', () => {
  assert.deepEqual(checkPath(path()), []);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test lib/concepts.test.js`
Expected: FAIL, because `WATCH_TAGS` is not exported and the steps have no tags.

- [ ] **Step 3: Add the analyzer's concepts to `CONCEPTS`**

Glossary-backed concepts use `fromTerm`. Their id is on the left, the `TERMS` key on the right:
`span`: Span, `rbw`: RBW, `reference-level`: Reference level, `attenuation`: Attenuation, `overload`: Overload, `marker`: Marker, `noise-figure`: Noise figure, `preamp`: Preamp, `sweep-time`: Sweep time, `uncal`: UNCAL, `vbw`: VBW, `detector`: Detector, `max-hold`: Max hold, `noise-marker`: Noise marker, `symbol-rate`: Symbol rate, `channel-power`: Channel power, `fft`: FFT analysis, `lna`: LNA, `hpa`: HPA, `coupler`: Coupler, `dc-block`: DC block.

Every other concept gets a name and a one-sentence plain definition that agrees with the step that introduces it:
`spectrum`, `trace`, `test-tone`, `noise-floor`, `peak-search`, `center-frequency`, `filter`, `auto-setting`, `mixer`, `manual-setting`, `intermodulation`, `gain`, `next-peak`, `display-point`, `log-power-average`, `db-per-div`, `burst`, `trace-mode`, `delta-marker`, `carrier`, `roll-off`, `start-stop`, `trace-average`, `ref-level-offset`, `loopback`.

- [ ] **Step 4: Tag every step**

The tags go in each `L(...)` extra object and on each `CASES` entry, as `introduces: [...]` and `uses: [...]`, exactly as follows:

| Step | introduces | uses |
|---|---|---|
| find | spectrum, trace, test-tone, noise-floor, marker, peak-search | frequency, power-db, signal, noise |
| center | center-frequency | marker, peak-search, frequency |
| zoom | filter, span, rbw, auto-setting | center-frequency, noise-floor, test-tone |
| ref | reference-level, attenuation, mixer, overload | marker, peak-search, power-db, noise-floor |
| atten | manual-setting | attenuation, noise-floor, auto-setting, test-tone |
| overload | intermodulation | attenuation, mixer, overload, noise-floor, manual-setting, test-tone |
| preamp | gain, noise-figure, preamp | noise-floor, marker, peak-search, test-tone |
| rbw | sweep-time | rbw, filter, noise-floor, manual-setting, auto-setting |
| resolve | next-peak | rbw, filter, marker, peak-search, noise-floor, manual-setting |
| sweep | uncal | sweep-time, rbw, filter, marker, peak-search, manual-setting |
| vbw | vbw | rbw, filter, sweep-time, noise-floor |
| detectors | detector, display-point | span, rbw, peak-search, test-tone |
| avgtype | log-power-average, db-per-div | detector, noise-floor |
| burst | burst, trace-mode, max-hold | trace, noise-floor |
| markers | delta-marker, noise-marker | marker, peak-search, rbw, detector, log-power-average, noise-floor |
| chpower | carrier, symbol-rate, roll-off, channel-power | vbw, detector, log-power-average, marker, peak-search, filter, rbw |
| fftspeed | fft | sweep-time, rbw, noise-floor, spectrum |
| fftweak | (none) | fft, carrier, noise-floor, marker, test-tone |
| search | start-stop | span, rbw, sweep-time, noise-floor, peak-search |
| cw | (none) | span, center-frequency, rbw, noise-floor, uncal, overload, marker, peak-search |
| watch | trace-average | trace, trace-mode, max-hold, carrier, noise-floor |
| flow | lna, hpa, coupler, dc-block, ref-level-offset | reference-level, power-db, test-tone, satellite-relay |
| station case 1 | loopback | test-tone, power-db |
| station case 2 | (none) | hpa, coupler, gain |
| station case 3 | (none) | trace, gain |
| station case 4 | (none) | lna, dc-block |
| station case 5 | (none) | gain, noise-figure |
| station case 6 | (none) | lna |
| Watch tab (`WATCH_TAGS`) | (none) | trace, trace-mode, max-hold, trace-average, burst, carrier |

- [ ] **Step 5: Make the five text fixes.** Each fix closes a gap the tagging found: the text used the concept without explaining it.

  1. `find` `what`: after "the power the analyzer measured at each frequency.", insert "A plot of power against frequency like this one is called a spectrum."
  2. `zoom` `what`: before "The resolution bandwidth is the width of the filter the analyzer looks through.", insert "A filter passes a band of frequencies and blocks the frequencies outside that band."
  3. `preamp` `what`: before "A preamp is a low-noise amplifier at the analyzer’s input.", insert "An amplifier makes a signal stronger, and the amplifier’s gain says by how many dB."
  4. `chpower` `what`: change "A carrier fills the center of the analyzer screen." to "A carrier, a signal that carries data, fills the center of the analyzer screen."
  5. Station case 1 `text`: before "The loopback signal comes back too weak.", insert "The loopback signal is a test tone that the station sends out through the transmit path, the top row of the station diagram, and back through the receive path, the bottom row." First check the diagram in `analyzer/src/stationui.js` (its label is "Tx path above, Rx path below"). If the loopback does not run that way, fix only the route words and record a ruling.

- [ ] **Step 6: Run the walk and the analyzer tests**

Run: `node --test lib/concepts.test.js analyzer/test/lessons.test.js`
Expected: PASS. The learner-text test in `lessons.test.js` covers the new sentences. If `checkPath` reports a fault, the table above is the authority. Fix the fault with a tag move, record the move as a ruling, and never edit step text beyond Step 5.

- [ ] **Step 7: Update `docs/ROADMAP.md`**

Change the part 3 line to say that part 3 is in progress. Its design is `superpowers/specs/2026-12-03-part3-audience-rework-design.md`. Piece 1 is done: the concept map in `lib/concepts.js`, with the Spectrum Analyzer Lab tagged, and a test that walks the path. Peaker is next.

- [ ] **Step 8: Run the whole suite**

Run: `npm test`
Expected: all pass. That is 478 tests before this plan plus the 11 this plan adds, so 489.

- [ ] **Step 9: Commit**

```
git add lib/concepts.js lib/concepts.test.js analyzer/src/lessons.js analyzer/src/station.js analyzer/src/watch.js docs/ROADMAP.md
git commit -F <msg file>   # "feat(analyzer): concept tags, path walk test, and five gap fixes"
```
