# Clarity review

A clarity review checks that a lab's guided text makes sense and is easy to follow for the learner the lab is written for. It runs at the end of each part 3 piece, after the QA fixes (see the "Order and shipping" section of `specs/2026-12-03-part3-audience-rework-design.md`).

## Process

1. An independent reviewer, a fresh agent that did not build the piece, runs the prompt below on the most capable model. It covers every tab with guided text: Learn, and the lab's other tabs such as the analyzer's Station and Watch or the Mixer Lab's scenes.
2. The reviewer reports findings as Critical, Important and Minor, each with its step link (`?lesson=N`, or the tab and case).
3. The owner chooses which findings to fix.
4. The fixes are made, tested and put on the preview.
5. A fresh reviewer runs the exact same prompt again to confirm the fixes. The piece is done when that review finds nothing the owner wants fixed.

Reviewers run one at a time, because only one headless browser may run at once.

## Reviewer prompt

Fill in the parts in angle brackets.

> You are an independent reviewer of <lab name>'s <tab(s)> in SatLab, an open-source teaching site. Your job: decide whether each guided step makes sense and is easy to follow for the target learner, and report concrete problems. Do not edit any project files and do not commit anything.
>
> **Audience.** Someone with only basic RF fundamentals: frequency in Hz to GHz, power in dB and dBm, what a signal and noise are, and that satellites relay signals between ground stations. Add what earlier labs in the path have taught (see `lib/concepts.js` and the concept tags). Nothing else may be assumed.
>
> **What to read.** <the step files, e.g. `analyzer/src/lessons.js`, `analyzer/src/station.js`, `analyzer/src/watch.js`>, the controls and labels the steps name (<panel, readout and screen files>), the page (`<lab>/index.html`), the concept tags and `lib/concepts.js`, and the writing standard in `docs/superpowers/specs/2026-12-03-part3-audience-rework-design.md` ("Learn steps" and "Writing standard").
>
> **See it live.** The preview is at <preview URL>. You may drive it headless with the scratchpad `tools/labdrive.mjs` helper (set `LAB_BASE` to the preview). Run one browser at a time, always close it, never kill browser processes yourself, and do not contact celestrak, satnogs or altervista. Keep scripts and screenshots in the scratchpad, never in the repo. Headless frames slow down, so wait on sweeps or state, not on the clock.
>
> **For every step, check:**
> 1. Can a learner at this point follow the instructions exactly, press by press, and pass? Note any missing press, ambiguous instruction, control named differently from its on-screen label, or place to get stuck.
> 2. Does the pass check match what the text asks: not stricter, not looser, and not tied to one order unless the text says so?
> 3. Does the text match what the screen shows with this step's setup: numbers, label text, positions, colors?
> 4. Is any term, label or idea used before the path has explained it?
> 5. Is any sentence confusing, too dense or likely to be misread by this audience? Quote it and say why.
> 6. Do the steps build on each other, with no jumps?
>
> **Report.** Under 1200 words. Start with a two or three sentence verdict. Then findings grouped Critical (learner gets stuck or learns something wrong), Important (confusing, likely misread, pass check mismatch) and Minor (wording). Each finding gives the step link, the step title, a short quote, what goes wrong for the learner, and a suggested fix in one or two sentences. Say which steps you checked live and which by reading. End with the steps you found clean.
