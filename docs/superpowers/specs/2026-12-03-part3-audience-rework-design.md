# Part 3: audience rework, umbrella design

Status: draft for approval. This is the umbrella design for part 3 of the audience change (see `docs/ROADMAP.md`). Each lab then gets its own design and build in the order below. This document sets what every one of those designs must follow.

## Intent

SatLab's audience changed on 2026-11-30, from working RF and satcom technicians to anyone with basic RF fundamentals, building step by step to a working technician's level. The Spectrum Analyzer Lab (lab 1) was written for the new audience. The other six labs were not.

The owner's example of the gap: the Mixer Lab opens on its Bench, which works as a tool to visualize spurs and intermodulation, not as a learning ramp. Its first sentence is "Multiplying 2000 MHz by a 1700 MHz LO creates a difference at 300 MHz and a sum at 3700 MHz", when the learner isn't yet sure what a mixer is or what it's for.

Part 3 rebuilds the path so a learner can go from lab 1 to the Field Troubleshooter with no gaps. Every idea is introduced, from something the learner already knows, before anything uses it.

## Audience and the knowledge floor

A learner arriving at lab 1 already knows:

- what a frequency is, in Hz, kHz, MHz and GHz;
- that power can be written in dB and dBm;
- what a signal is, and what noise is;
- that satellites relay signals between ground stations.

Everything else is taught somewhere in the path. The end point is a working technician's level for the jobs each lab names.

## Goals

- Every lab opens on a Learn tab: a guided ramp that starts from zero for that lab's topic and ends where the lab's tools make sense. The Field Troubleshooter is the one exception, with a short Learn tab on its method (see Order and shipping).
- Every concept is introduced before it is used, across the whole path, and a test enforces this.
- The labs' existing tools stay, after the ramp, for people who want to explore.

## Non-goals

- New simulation features, except where a ramp step needs a view the lab doesn't have. Any such addition is named in that lab's design.
- Changing the safety limits for the Interference and DVB-S2 labs. They stay as written in the roadmap.
- Rewriting the Spectrum Analyzer Lab's content. It only gets concept tags, so it joins the checked path.

## Anti-goals

These count as failures even if everything works:

- A step uses a concept, term or on-screen element the learner hasn't been shown.
- Text reads like a slide: fragments, unexplained terms, things named without saying where they are.
- A step can be passed without doing the thing it teaches.
- An expert loses a tool they use today.

## Approaches considered

**Layout of each lab:**

- **Learn first, tools after (chosen).** A new Learn tab carries the ramp, and the existing Bench, scenes and calculators stay as tabs after it. This is the shape the Spectrum Analyzer Lab proved, and nothing is taken away from experts.
- **Rework the existing steps in place.** Less work, but the ramp stays tied to views built for experts.

**The knowledge map:**

- **Data the tests check (chosen).** A shared concept file and per-step tags, with a test that walks the path. Gaps are caught automatically, including after later edits and new labs such as the Photonics Lab.
- **A document.** Easy to write, but it drifts, and finding gaps would rely on QA passes again.

## Decided

### Layout

- Each reworked lab gets a Learn tab, shown first. Its other tabs are the lab's existing tools: for example the Mixer Bench and scenes, Peaker's live pointing, and the Link Budget calculator.
- Tabs have their own address, as the analyzer's do (`?tab=`). Opening a lab with no address opens Learn at step 1.
- The lab's existing guided steps move to its tool tabs as optional guided experiments, rewritten to the writing standard below. They are kept, not thrown away.

### Learn steps

These follow the Spectrum Analyzer Lab as it ended after its QA rounds (`2026-12-01-analyzer-lab-qa-fixes-design.md`, sections A and F):

- **Three parts per step:**
  - *What's happening:* what is on screen right now, and where to look.
  - *Do:* the controls to use.
  - *What happened:* what changed, and the physical reason.

  Each part is as long as a learner with basic RF needs. Clarity wins over concision, because the analyzer's QA found thin steps detrimental to understanding.
- **Hands-on.** A step moves on when the learner has done the thing and the screen shows the result. It can't be passed by reading.
- **Every on-screen label and term** is explained at the step where it first appears, or kept off screen until then.
- **One idea per step.** A step that teaches two separate things labels them Part 1 and Part 2 under "Do".
- **The ramp starts from a problem the learner already has.** For example, the Mixer ramp starts from a 4 GHz satellite carrier, seen in lab 1, that a cable or modem can't easily handle. The device or idea arrives as the fix.

### Writing standard

It applies to Learn steps, experiments and on-screen help text in every lab:

- **Say where every on-screen element is**, in plain words, and highlight it, for example "the Res BW value, at the bottom-left of the analyzer screen".
- **Plain, connected sentences.**
  - No slide fragments.
  - No semicolons.
  - Repeat the noun instead of "it" or "they" when a new learner could lose track.
- **Exact terms**, for example always "the noise floor".
- **A value is explained as a value**, never as a readout the learner should look for.
- **Never state something the screen doesn't show.**

`lib/learner-text.js` already tests two of these rules (no semicolons, "the noise floor"). Each lab's tests run it over all that lab's learner text.

### Concept map

- **A shared file, `lib/concepts.js`.** It lists every concept the suite teaches. Each concept has an id, a display name and a plain definition. The floor concepts above are listed too, marked as known on arrival.
- **Each Learn step declares two short lists:**
  - `introduces`: the concepts it teaches;
  - `uses`: the concepts it relies on.

  Experiments declare `uses`.
- **A suite test checks the map.** It walks the path in lab order (the `LABS` order in `lib/suite.js`), Learn steps first in each lab, then that lab's experiments. It fails when:
  - a step uses a concept that no earlier step and no floor entry introduces;
  - a concept is introduced twice;
  - a concept in the file is never introduced.
- **The map grows lab by lab (my call).** `lib/concepts.js` starts with the floor and the Spectrum Analyzer Lab's concepts. Each lab's piece adds the concepts that lab introduces. The suite test walks only the labs already reworked, listed in one place in the test. A lab not yet reworked is skipped, and its old steps aren't tagged.
- **Every tab is walked (my call).** In each reworked lab, the test walks the Learn steps first, then the guided steps on the lab's other tabs, such as the analyzer's Station and Watch, and the Mixer Lab's C-band site. A guided step on another tab may introduce a concept too. The C-band site does, for example desensitization and radar time states, both at site step 5. Its introductions count from the point it sits in the walk.
- **The glossary stays as it is for now (my call).** The Terms dialog keeps its 74 entries in `lib/suite.js`. Merging the glossary into `lib/concepts.js` waits until every lab is reworked, because most terms are only taught in later labs. Until then, a concept and a glossary term with the same name must agree, and the test checks that their names match.
- **The Spectrum Analyzer Lab gets tags** in the first piece of work, so the path is checked from lab 1. If tagging finds a gap, the fix is a small text change in the analyzer step, or the concept is tagged as introduced at the step that first explains it (my call). Each fix is listed in that piece's plan, and no step is rewritten beyond the fix.

### Order and shipping

- **Learner order:**
  1. the concept map and its test, with the analyzer's tags;
  2. Peaker;
  3. the Mixer Lab;
  4. the Photonics Lab's design resumes and is built (`2026-12-03-photonics-lab-design.md`);
  5. Link Budget;
  6. Interference;
  7. DVB-S2;
  8. the Field Troubleshooter.
- **Each lab gets its own design**, written against this document, and its own build plan. Each ships and is QA'd on its own preview alias before merging, the way the analyzer was.
- **Clarity review (owner's rule, 2026-12-03).** At the end of each piece, after the QA fixes, an independent reviewer walks every tab's guided text as the target learner would, using the prompt in `docs/superpowers/clarity-review.md`. The owner chooses which findings to fix. After the fixes, a fresh review of the exact same type confirms them. A piece is not done until that confirming review is clean.
- **The Mixer Lab's C-band site** is already written in the new style. Its six steps get concept tags in the Mixer Lab's piece and stay as a scene after the ramp.
- **The Field Troubleshooter is the capstone, so its Learn tab is short.** Its tickets apply every earlier lab, so its Learn tab does not start from zero. A few steps teach the troubleshooting method the tickets use: read the symptom, check levels in signal-flow order, form a cause, test it, and write the report. The tickets stay as the lab's main tool tab. The same piece fixes its known bugs: throughput that ignores framing overhead, and the analyzer scale changing between tickets.
- **The Field Troubleshooter stays marked "Still in work"** until the owner clears it, which that piece makes possible.
- **The Photonics Lab joins the lab order when it ships (my call).** It goes into `LABS` as lab 4, between the Mixer Lab and Link Budget. The labs after it renumber, and the next-lab links follow. Until it ships, the walk goes straight from Mixer to Link Budget, and Link Budget's ramp must not rely on photonics.
- **One shared Learn engine (my call).** The analyzer's Learn mode lives in `analyzer/src` today: step setup, done checks, highlights and `?tab=`. The roadmap rule is that code moves into `lib/` once a second lab needs it. So the Peaker piece moves the engine into `lib/` and the analyzer switches to it, before any other lab copies it.

## Constraints

- **Stack:** a static site with vanilla JS ES modules, Vite, Canvas and SVG, and `node --test`. No framework and no backend.
- **Phone layout:** every lab works at phone width, as today.
- **Fictional data:** the Interference and DVB-S2 labs keep fictional satellites and their safety limits.
- **Links:** existing lesson links (`?lesson=N`) keep opening something sensible after the rework. That lab's design says where each old link goes.

## Left to each lab's design

- The ramp itself: its steps, the problem it starts from, and where it ends.
- Which concepts the lab introduces and how finely they are split.
- Which existing guided steps become experiments, and in which tab.
- Any view the ramp needs that the lab doesn't have.

## Left to the builder

- The exact shape of a concept entry and of step tags, and where the suite test lives.
- How the glossary migrates from the 74 terms in `lib/suite.js` to `lib/concepts.js`, keeping every existing term link working.
