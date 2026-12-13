# Text card run: summary for the owner's review

Branch `auto/text-card` in the SatLab repo, cut from `overnight/simulators-auto` at ae2d085. It is pushed and not merged anywhere. Nothing went to production.

Preview: https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/

## What changed everywhere

- **One text card on every page that explains things:** What's happening, Do, and What you'll see in teal. Lines are at most 68 characters wide, and a card is as tall as its text.
- **Shaded words name things on screen.** Hover previews the element. Click scrolls to it and outlines it. An arrow on the word shows where an off-screen element is, and the window edge glows only while such a word is hovered.
- **The automatic outline boxes are gone**, including the yellow outlines on the analyzer's front-panel keys and the rings on Link Budget's level diagram.
- **Cards stay in place** while the boxes beside or under them scroll. At 1180 px and narrower, nothing is pinned and the card comes first.
- **Experiments, scenes and tickets** have the same Restart, Back, "n of N" and Next. Tabs sit directly after the lab name.

## Look at these first

These layouts differ from the mockups you approved. In each case, a control and the readout it changes no longer fitted on a laptop screen together.

| Page | What differs | Link |
|---|---|---|
| Interference Learn 6 and 7 | The IQ plot is in the left column, not under the card | [Learn 6](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/interference/?lesson=6), [Learn 7](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/interference/?lesson=7) |
| Interference Diagnose | Site comparison and the IQ plot are in the left column | [Diagnose](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/interference/?tab=diagnose) |
| DVB-S2, both tabs | Simulator truth and Monitoring position are in the left column | [Learn 8](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/?lesson=8), [Simulator 5](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/?tab=simulator&lesson=5) |
| Field Troubleshooter | The card may grow past 60% of the column, so the whole Do shows when a step opens | [Learn 3](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/?lesson=3) |

## Per lab

### Peaker
- The card is on the left, on Learn and Pointing. The right column is intact, so Beacon level and Pointing show together.
- Pointing's experiment list is a picker. The fixed explanations in the right column are pop-ups. Auto control's and Daily satellite motion's notes stayed, because they are live lines or a plot key.
- Learn text changed in [step 5](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/peaker/?lesson=5) and [step 12](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/peaker/?lesson=12): scroll hints removed.
- Other page: [Pointing](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/peaker/?tab=pointing)

### Spectrum Analyzer
- Learn keeps its text on top in two columns. Station and Watch have the card on the left. Bench is unchanged.
- Learn text changed in [step 1](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?lesson=1) and [step 2](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?lesson=2): they explained the old outlines.
- Other pages: [Station](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?tab=station), [Watch](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?tab=watch)

### Mixer Lab
- No Learn text changed. All 28 Scenes and Bench experiments are split into parts. The C-band Site keeps its layout.
- In Bench 11, the Do goes away when the plot has no dots to find.
- Pages: [Learn](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/mixers/?lesson=1), [Scenes](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/mixers/?tab=scenes), [Bench 11](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/mixers/?tab=scenes&scene=bench&lesson=11), [C-band Site](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/mixers/?tab=site)

### Link Budget
- Learn and Calculator have the card on the right, with Result under it. The level diagram's points are shaded words.
- Learn text changed in [step 1](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?lesson=1): "ringed" removed.
- Calculator text changed in [experiment 3](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?tab=calculator&lesson=3) and [experiment 7](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?tab=calculator&lesson=7): they now name the sliders and rows.

### Interference
- All four tabs have the card on the right. Diagnose's answers are in their own "Your answer" box.
- Learn text changed in [step 5](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/interference/?lesson=5), [step 6](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/interference/?lesson=6) and [step 14](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/interference/?lesson=14): location phrases only.
- The table and the IQ note no longer jump during sweeps. Ticket tables all have the same height, so height gives no clue.

### DVB-S2
- No step text changed, except that messages say "Press Restart" instead of "Restart step".
- [Learn 11](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/?lesson=11) and [Learn 12](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/?lesson=12) now hide the rows that steps 5 to 10 hide.
- In experiments 3, 5 and 8, one sentence each now comes after the Try.

### Field Troubleshooter
- Still marked "Still in work". Learn and Tickets have the card on the right, and the Interference report's list is a card.
- Learn text changed in [step 1](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/?lesson=1), [step 2](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/?lesson=2) and [step 3](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/?lesson=3).
- [Ticket 1](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/?tab=tickets&lesson=1) gained one sentence from the approved mockup.

## Clarity reviews

One review per lab, by an agent that did not build the lab. Only faults in the new card and shaded words were fixed. Everything else is yours to decide. The reviews ran before the last fixes, so some "card and shaded words" findings are already fixed.

| Lab | Critical | Important | Minor | File |
|---|---|---|---|---|
| Peaker | 1 | 8 | 8 | [clarity-peaker.md](clarity-peaker.md) |
| Spectrum Analyzer | 0 | 11 | 8 | [clarity-analyzer.md](clarity-analyzer.md) |
| Mixer Lab | 0 | 7 | 8 | [clarity-mixers.md](clarity-mixers.md) |
| Link Budget | 0 | 9 | 12 | [clarity-linkbudget.md](clarity-linkbudget.md) |
| Interference | 0 | 9 | 11 | [clarity-interference.md](clarity-interference.md) |
| DVB-S2 | 0 | 5 | 8 | [clarity-dvbs2.md](clarity-dvbs2.md) |
| Field Troubleshooter | 0 | 4 | 10 | [clarity-troubleshoot.md](clarity-troubleshoot.md) |

The one Critical is in Peaker: Learn's status line disappears in steps [9](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/peaker/?lesson=9), [11](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/peaker/?lesson=11) and [14](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/peaker/?lesson=14). It was there before this run and is not fixed.

## Decisions for you

1. **"Click PL framing" wording.** In some steps the name of the thing to click is itself a shaded word. Clicking the word outlines the element but does not press it, so a learner may think the step is done. This affects several labs.
2. **Interference, cross-polarized ticket.** On opposite pol reads +15.0 dB before the answer, and "no leak" on every other ticket. It was like this before the run.
3. **Scores after Restart.** On Diagnose, the score keeps the first answer. In the Troubleshooter, the solved count survives a Restart.
4. **Cards without a Do or a What you'll see.** Troubleshooter tickets 2, 4 and 5, seven Mixer scenes and several experiments only describe, or ask a question and never answer it.
5. **Long steps.** These run past 700 characters for What's happening plus Do, and were not shortened:
   - Peaker Learn 2, 3, 4, 5, 7, 10, 11, 12, 13, 14
   - Analyzer Learn 1, 3, 4, 6, 7, 8, 9, 12, 13, and 15 to 23
   - Mixer Learn 1, 4, 5, 7, 10, 11, 14, and C-band Site 1, 2, 5
6. **DVB-S2 experiment 5** says "press Back, then Next", which Restart now does. Experiment 4's Try never names the MODCOD list.
7. **Glossary links in ticket text** stay on before the answer, as before.

## Known limits

- **Testing:** everything ran in headless Edge. No real phone, touch screen, screen reader or other browser was used.
- **Peaker Pointing:** at 1440 × 900 the lower 41 px of the waterfall is hidden behind the box below it. It measures the same before this run, so it was left alone.
- **Analyzer:** the screen shrinks when a long Learn step finishes, to 335 px at the smallest (step 17). It was 568 px before. Watch's card scrolls inside itself at 900 px window height. Bench at 900 px wide still has generator fields under PRESET and UNDO.
- **DVB-S2:** a few Learn steps still need a page scroll of up to 66 px on laptop screens. The card and slider stay in place. In Learn 5 to 12, the first third of the video row is empty.
- **Interference:** at 1280 × 800, experiments 2, 4, 6 and 12 still need a short scroll for one readout, and so does Diagnose's IQ plot.
- **Phones:** a slider and its readouts often do not fit together, as before. The Mixer header takes 155 px at 390 px wide.
- **Troubleshooter:** putting the pointer straight on the dashed line does not clear the shaded band's outline.

## Small faults left as they are

From the reviews. Some were fixed in later rounds.

- Task 2: minor (deferred): refs.js:241 stale-ref check scans hidden elements too (require getClientRects)
- Task 2: minor (deferred): refs.js:197-203 sideways table below window shows → and no glow (vertical should win)
- Task 2: minor (deferred): refs.js:251/285 pointer clearing right after click/keyboard is fragile (ignore pointerover ~600 ms after click)
- Task 2: minor (deferred): suite.js:505 arrows not refreshed on skipped frames when layout moves without scroll
- Task 2: minor (deferred): suite.js:564 popup() replaces label children (document text-only label)
- Task 2: minor (deferred): suite.js:500 written map pruned only on allow()
- Task 2: minor (deferred): no unit test for mountRefs/write; Task 4 browser check must cover hover/click/clearing
- Task 4: minor (deferred): guide.js What's happening holds instructions in exp 1/3; exp 2 order of "check which lobe" vs Do — left for clarity review
- Task 4: minor (deferred): jog pop-up title "Jog mode" vs labels "Jog speed"/"Step"
- Task 4: minor (deferred): new key line "Dashed line: ITU-R S.580 envelope." and "dot appears after Reveal offset" moved into pop-up
- Task 4: minor (deferred): lessons.test.js:743 source-scraping tests brittle (export BELOW_HORIZON)
- Task 4: minor (deferred): card.test.js Learn skips the 700 cap silently (comment it)
- Task 4: minor (deferred): refs.js:57 first displayed dock wins, not topmost
- Task 2b: minor (deferred): card.js:44 comment says scroll padding, code uses scroll margin; open()/allow() have no unit tests
- Task 5: minor (deferred): Bench at 900 px wide has generator fields under PRESET/UNDO; spec keeps Bench unchanged
- Task 6: minor (deferred): arrow observer uses window edge, not the phone dock top; marked pulse clipped in .pinUnder; Outage column not rechecked at 1280/390
- Task 7: minor (deferred): row-keeping test matches source text; unused show-list entries in exps 4,5,9,10,12; exp 11 recomputes backoffCurve 5x per event
- Task 8: minor (deferred): C-Band Site commit() renders in a later timeout than suite.open, so a verdict could count as first appearance (no effect today)
- Final: minor (deferred): an outline whose target the click scrolled under the pointer does not clear on movement within it, only on leaving and re-entering, click or Escape (refs.js:176); Enter/Space with a resting mouse over the scrolled target drops the outline at once; mountRefs comment sits above passPointer

## Rulings I made

Each is a decision taken without you, with what it costs if it is wrong.

### In the labs

1. Peaker Pointing's below-horizon paragraph goes into the banner, not into Find the beacon's What's happening. The banner adds it (Preset in the Ground station box back to Washington, DC, or another satellite, and that a new satellite or station restarts the experiments) only on Pointing and only while the satellite is below the horizon — it is advice for one situation, and the banner is the line that names that situation, so every experiment's card stays free of it — cost if wrong: a learner who misses the banner gets no advice in the card, one sentence to move back into experiment 1.
2. Peaker Pointing's card has the standard nav row under the Done when foot: Restart (starts the current experiment again), Back, "n of 5" and Next, and keeps the picker above the parts (review fix round 1: the spec's one navigation order applies to every card). Next never takes the "ready" highlight, because a finished experiment advances on its own, so the shown experiment is never in a done state — cost if wrong: a highlight rule, if experiments ever stop advancing on their own.
3. choosing an experiment in the Pointing picker starts it from scratch (its evidence clears, as when the one before finishes). A sixth option, "All 5 experiments done", is added only once the last one is done (guidePicks in guide.js), since iOS ignores a hidden option — the old list was display-only, a picker invites a choice — cost if wrong: disable the picker's other options.
4. Peaker's pop-ups take the static explanation paragraphs only: C/N in 3 kHz, Fixed dish would read, Lobe check (Beacon level), True offset and the jog-mode line (Pointing, on the Jog speed and Step labels, heading "Jog mode"), Doppler and the S.580 line (Antenna pattern). Auto control's lines (cycle note, status line, next-cycle line) and Daily satellite motion's note under the plot are live readouts that Learn steps name and reveal, so they stay as notes. Daily satellite motion's "● Satellite now." and "Circle: your 3 dB beam." are the plot's key and stay visible, restyled from .note to .key. The S.580 pop-up opens from a new key line under the pattern readouts, "Dashed line: ITU-R S.580 envelope.", because the paragraph had no row label of its own — the spec counted every .note in those five boxes, but turning live readouts or a plot key into pop-ups would hide what Learn's text points at — cost if wrong: Auto control and Daily satellite motion keep a few short lines the spec expected to fold away.
5. the test for "no .note in the five right-column boxes" asserts no .note with static text (live notes, empty in index.html, are allowed) — follows from the ruling above — cost if wrong: rename three live notes' class.
6. the 700-character What's happening plus Do cap is tested for the Pointing experiments only. Learn's parts were already split before this run, and 10 of its 14 steps run past 700 (up to 1086, step 14). Cutting them is new editing beyond this run's allowed edits — cost if wrong: the owner may want Learn trimmed, which is a content task.
7. Learn's scroll hints went: step 5 "below (scroll down)" and "(scroll back up for Beacon level)", step 12 "scroll this column down to Daily satellite motion" became "look at Daily satellite motion". "Restart step" in step 12's Do became "Restart", to match the renamed button — cost if wrong: two words.
8. lib/refs.js treats a lab's own phone dock marked `.refDock` like `.suiteJump` (the glow and arrows stop at its top), and Peaker sets `:root { scroll-padding-bottom: calc(var(--dock) + 8px) }` in its touch layout. Peaker's dock is 152 px tall, so a clicked reference otherwise landed its target under the dock at 390 × 844 — cost if wrong: none expected, other labs have no .refDock.
9. no existing Peaker test asserted spotlight boxes. The tests that read Peaker's moved notes (nOffset, nFixed, nLobe, pointingIntro, pointingIntro2, guideBox) now read POPUPS, the Pointing card note and the banner advice. GUIDE[i].text assertions now read the parts (a gtext helper joins what, do and done).
10. clarity findings are left for the owner, except where a finding exposes a defect in what this run built (the reference feature or card layout). Those get fixed in shared code so every lab benefits: Peaker I1 (references outline the first element of a multi-element row, not the named one) and I3 (Next and What you'll see hidden in the card's own scroll area). Why: the owner asked for findings unfixed, but these are bugs in the new feature, not writing decisions. Cost if wrong: two small shared changes the owner can revert. Peaker C1 (status line hidden by setStatus replacing className) predates this run and is left for the owner.
11. the Analyzer's Learn steps no longer outline the step's front-panel keys in yellow. That outline was an automatic `.spot` box, and the spec says no outline appears until the learner hovers or clicks a reference. The keys are named in the text, so each is a reference. Step 1's sentences about yellow and white outlines became one sentence on clicking a shaded word, and step 2 lost "outlined in white" — both described boxes that are gone — cost if wrong: one line in panel.js and two calls in main.js.
12. the Analyzer's one `notes` screen spot became three, `overload`, `uncal` and `realsweep`, one per orange note. With one spot, "MEAS UNCAL" would be shaded and point at a Real sweep note — cost if wrong: none expected.
13. a row name carries its menu for a softkey (`sk:DET:Average`, `sk:TRACE:Average`), because the same label sits in several menus. The bare words a text uses for a softkey are matched only where the text presses or chooses one — cost if wrong: a softkey word stays plain.
14. the overlays over the analyzer screen let the pointer through, so a click on the screen still moves the center and a drag still zooms. The screen passes a pointer that reaches the outlined label on to its overlay, which clears the outline — cost if wrong: none expected.
15. Learn's card strip scrolls inside itself, under its title row, only where the analyzer screen would otherwise drop below 300 px. At 1440 × 900 no step reaches that, so every card there is as tall as its text — cost if wrong: one max-height.
16. the Station card may use the whole column, not 60%, because only the HPA output box and the Check result sit under it — cost if wrong: one max-height.
17. the Station's HPA output box and the Check result moved to a small box under the card, and Log reading moved above the reading log (as in the mockup), because the card holds only text, the case picker and New variant — cost if wrong: moving two rows.
18. the Station card's nav row is the case picker and New variant, with no Restart, Back or Next, as the plan and the approved mockup say — cost if wrong: three buttons.
19. no curated list exists for the Station's cases, so they open with suite.open(null), and a test checks that no row name matches any part, test point or pick, and that each case's references are only controls, keys, screen labels and panels — cost if wrong: a list per case.
20. How to work a case and the Watch instructions moved from index.html into station.js (HOWTO) and watch.js (WATCH_PARTS), so their references render. How to work a case's Reading paragraph split into Connecting, Cable loss and Logging to stay under 600 characters a part, and Watch's two sentences on carrier numbers moved from Set up to Watch for for the same reason. Location hints that the new layout made false were corrected ("at the bottom-left of the page", "to the right of these instructions") — cost if wrong: wording.
21. on phones the Hide button folds the text card only (Bench: the generator). The reading log, level plot and Watch reports now follow the screen and softkeys instead of sitting above them — they are no longer part of the text — cost if wrong: one order rule.
22. a softkey shorter than two lines shows its value beside its label, because a long Learn step now leaves 27 px a key in the MKR and TRACE menus — cost if wrong: one CSS rule.
23. the screen's label line, when it wraps onto a second line (Watch's narrower screen, phones), starts that line at the plot's left edge where it fits, because it touched the top power label — cost if wrong: one line in annotationLayout.
24. shared code gained suite.refresh() (writes text again after a softkey menu or a screen label appears or goes) and lib/card.js now reveals a new part under a nav that sits on the title row. The Station's nav and focus rule also cover `summary` — cost if wrong: none for the other labs, nothing else calls refresh and their navs are at the bottom.
25. tests changed because the behaviour went: "every step points at screen elements that exist" (spots) became card.test.js's checks that each named label, key and softkey resolves to a live target and that each step still names the labels it used to box, and "an outline never starts above the canvas top" went with the canvas outline — cost if wrong: none.
26. at 1366 × 768 the Station’s front panel ran 2 px past the window (as before this run), so on windows up to 800 px tall its keys are 21 px instead of 23 px and the whole panel fits — cost if wrong: one media rule.
27. the analyzer screen labels every other frequency line, without the unit, whenever a label is wider than a division, not only under 500 px. The Station’s and Watch’s narrower screens ran labels into each other — cost if wrong: one condition in gridLabels.
28. the Mixer’s Scenes experiments carry their outcome part as `after`, as Learn and the C-band Site do, because `see` already holds the related-lab link there — cost if wrong: a rename.
29. only three of the 28 Scenes experiments describe an outcome, so only those three show What you’ll see (Bench 5, Bench 11, Satellite downlink 3). Seven only describe the screen and have no Do at their own setup — cost if wrong: the owner may want a Do or an outcome there, which is new text.
30. when the learner changes a setting an experiment needs, the “Turn … back on” sentence shows in the Do, not inside What’s happening. Bench 5’s “Turn Filters in circuit off … so every product reaches the output” moved the same way. Satellite downlink 3’s Power robbing sentence moved from the end of the text to the end of What’s happening, and Satellite downlink 1’s last sentence moved in front of its Do — cost if wrong: sentence order.
31. the Mixer’s show lists now hold ROW_NAMES keys directly, so no mapping is needed, and each list gained every row its text names (boxes, chips, columns), because the text locates controls by them and no scene hides an answer. Satellite receive 3 tells Image filter the chip from the Image filter its Do picks in the Filter response box — cost if wrong: trim the lists.
32. a Mixer word with two meanings is told apart in ROW_NAMES by the words around it: Third-order IM, Wanted and Image the legend entries against the readouts, Spectrum the readout against the Spectrum box, Center in the Filter response box against Center in the Spectrum box, and Two tones the checkbox against “Two tones at 1200 MHz” — cost if wrong: one pattern.
33. on the C-band Site, C/(N+I) is a reference only where the text reads a carrier’s value, and Spectral regrowth stays a glossary term next to its “spectrum legend” reference, so each term keeps its definition link — cost if wrong: one pattern each.
34. the C-band Site’s scroll hints went: step 1 “Scroll the Carriers table right if the State column is off screen.” and step 5 “scroll the Carriers table to the right to the Outage column, which reads” became “look at the Outage column in the Carriers table, where the cells read”. Ground downlink 2 lost “scrolling down if needed” — cost if wrong: a few words.
35. shared code: writeParts keeps its paragraphs while the labels stay the same, since Scenes writes its live text on every slider move and rebuilding would drop a hovered reference. suite.text(el, text, false) writes glossary links only, for notes beside the controls and formula lines. pickTarget ignores a trailing “card”, so “5G macro cell 1 card” finds that card — cost if wrong: none for the other labs.
36. Mixer tests that asserted spotlight boxes or exact show lists (address, lessons, site-lessons) now assert the row lists and the parts. card.test.js checks that each list holds every row its text names — cost if wrong: none.
37. arrows are worked out again when a target crosses the edge of the window or of its scroll area without a scroll (one IntersectionObserver on the current targets, and one ResizeObserver on the page), because a card that grows or a canvas that redraws moves targets without a scroll — cost if wrong: one observer in lib/refs.js.
38. a table column with more than a quarter of its width past the table’s edge gets → too. At 1440 × 900 the Carriers table’s State column is cut to “Sta”, and the hint that told the learner to scroll is gone — cost if wrong: one condition in refDir.
39. under the pinned card, a whole box is outlined inside its edge, and a clicked target stops 8 px from the edge, because the scrolling area cut the outline off on the left, right and top. This applies to every lab — cost if wrong: two CSS rules in lib/suite.js.
40. Bench 11 always shows its three parts with two tones on. While the plot measures, What you’ll see holds “The Output against input box marks both compression points once the plot has measured.”, so the finished plot no longer scrolls the card past its title — cost if wrong: one sentence’s place.
41. the C-band Site’s stage panel has one row per stage, so “Downconverter panel” stays plain until the learner opens the Downconverter — cost if wrong: one line in site/ui.js.
42. the Analyzer’s “No Expected column” (Station cases 4 and 5) stays plain, because the phrase says the column is missing — cost if wrong: one pattern.
43. only Calculator experiments 7 and 11 describe an outcome, so only those two show What you’ll see, and experiments 1, 6 and 8 only describe the screen, so they have no Do — cost if wrong: the owner may want a Do or an outcome there, which is new text.
44. Calculator experiment 7’s “off each highlighted row in The budget box, at the page bottom” became the names of those rows (“off Uplink C/N0, Downlink C/N0, Intermodulation C/IM0 and Nonlinear distortion C/D0 in The budget box”), because no row is highlighted any more and a click now finds the row — cost if wrong: one sentence.
45. Link Budget Learn’s “Restart step and do the step again” became “Press Restart and do the step again”, to match the renamed button. “Reset experiment, under the Carrier box” keeps its place words, because they name the box — cost if wrong: a few words.
46. a Link Budget word on two controls or rows (Dish diameter, Pointing error, Elevation, Waveguide loss, Satellite G/T, Atmosphere and rain) is told apart in ROW_NAMES by the words around it. “Both Elevation sliders” and “the two C/N0 rows” name two things, so they stay plain, as do MODCOD, Es/N0 and C/N where the text means the idea and not the reading — cost if wrong: one pattern.
47. the points on Link Budget’s level diagram (HPA point, At dish point) stay plain words. The plot rings them, the legend explains the rings, and the box beside each name is a reference. The plot lines and dashed lines point at their legend entries — cost if wrong: six overlays on one canvas.
48. each control box, The budget and Result in Link Budget got a data-row, and Learn hides a box only when nothing in the box is shown, so no step’s show list had to change — cost if wrong: one CSS rule.
49. The budget keeps its row elements between renders, because rebuilding the rows on each slider move dropped the outline the learner had just asked for — cost if wrong: none expected.
50. Link Budget tests that read an experiment’s single text now read its parts joined in card order, and the length sweeps check each part and the 700 cap — cost if wrong: none. No Learn step or experiment exceeds 700 characters for What’s happening plus Do.
51. in the Interference Lab’s Learn tab the IQ constellation box and the power box now scroll under the card, as the spec’s placement table says, instead of sitting under the controls and under the spectrum. In Learn, Site comparison comes first under the card, because most steps read that box. Two location phrases went with the move: “under the Simulated interference box” became “in the IQ constellation box” (step 6), and “under the spectrum” went (step 14). Steps 6 and 7 now need the IQ plot and Site comparison from one scrolling area — cost if wrong: one function in main.js to put the two boxes back, and two phrases.
52. each Interference experiment’s Do starts at “Try this yourself”, except experiment 1 (Open the Field guide), 15 (Set Polarization, the first instruction) and 17 (the two numbered ways out). Only experiment 1 has What you’ll see, as in the approved mockup. No sentence was reordered — cost if wrong: where one sentence sits.
53. a Diagnose ticket shows What’s happening and Do until the answer, then What’s happening and What you’ll see (the verdict and the reason). What’s happening stays the whole time. The mockup’s “site table” is written “Site comparison table”, “what it is” became “what the problem is”, and the Do names the Your answer box, also after the cause is picked (“Choose your evidence in the Your answer box.”), because the buttons left the card — cost if wrong: a few words.
54. a ticket may point only at the Spectrum box, the test points as a group, the waterfall, the IQ constellation box, the Site comparison box and the Your answer box (TICKET_SHOW in ticket.js). Until the answer, the text does not depend on the ticket, so every ticket shades the same words. No single table row, single test point, Polarization list or control of a cause is in the list, also after the answer — cost if wrong: one list.
55. Restart on a Diagnose ticket opens the same ticket again without the answer. The score keeps the first answer, because the learner has read the reason — cost if wrong: one line.
56. the Sandbox has no Restart, Back or Next, because the page has no steps and Reset sandbox already starts again. The live readings are What’s happening and hold no reference, and the fixed instruction is the Do, so a moving sweep never rebuilds a reference — cost if wrong: one hidden nav row.
57. Interference names match as the screen writes them (nameFlags ''), not in any case, so “the margin”, “the noise floor”, “Locked” and “Your carrier now reads” stay plain, as do a MODCOD and an Es/N0 in general. ALC, Beacon, MER and FEC keep their glossary links — cost if wrong: one pattern each.
58. the waterfall and its label are one target, and the test points are a row (views) that Learn always shows. Learn’s waterfall is as tall as on the other tabs, because the power box it made room for has left that column — cost if wrong: one CSS rule.
59. shared code: lib/learn.js writes the Learn title only when the title changes. Labs that render every frame replaced the title each frame inside a live region — cost if wrong: none expected.
60. Interference tests that read an experiment’s single text now read its parts joined in card order, and the sweeps check each part and the 700 cap. The exact show lists in lessons.test.js went, because card.test.js checks each list against the names in the text. The Site comparison fit test now allows for the scrollbar of the area under the card — cost if wrong: none. No Learn step or experiment exceeds 700 characters for What’s happening plus Do.
61. in the DVB-S2 Lab’s Learn tab the shown controls and readouts leave their left column and scroll under the card, so both tabs have the same two columns, as the spec’s placement table and the mockup show — cost if wrong: one grid rule and the old column order.
62. each DVB-S2 experiment’s Do is the Try. Only experiment 3 describes an outcome (the dots spread out, then merge), so only that one has What you’ll see, after the Do. While a ramp runs, the card shows one part, the ramp caption, as before — cost if wrong: where one sentence sits.
63. two DVB-S2 sentences moved from before the Try to the end of the Do, because both are instructions for after the Try: experiment 8’s “Afterwards, set Overlay relative to carrier to +12 dB and press Ramp up” (the box is now named earlier in the same Do, or in What’s happening) and experiment 5’s “To repeat the Try, press Back, then Next.” The second lost “in the Guided experiment box”, a box that no longer has that heading — cost if wrong: two sentences’ places.
64. DVB-S2 Learn’s “Restart step” became “Restart”, and “Restart step and do the step again” became “Press Restart and do the step again”, to match the renamed button — cost if wrong: one word.
65. DVB-S2 names match as the screen writes them (nameFlags ''), so receiver states (Locked, Lost, Unknown signal), colours, “needed” and a MODCOD or content authentication in general stay plain. “The two Es/(N+I) rows” names two rows and stays plain. The MER row is told apart by the box the sentence names — cost if wrong: one pattern each.
66. each block of the DVB-S2 signal chain is its own target, and each chain row with its label is one target. The plot’s dashed and dotted lines and its three traces point at their legend entries, as in the Link Budget Lab. The pink line into the Satellite block stays plain next to its Satellite block reference — cost if wrong: one data-row.
67. the DVB-S2 experiments’ show lists hold exactly the rows their texts name in any state. The Try names the row its answer shows on, so no list hides an answer — cost if wrong: trim the lists.
68. DVB-S2 tests that read an experiment’s single text now read its parts joined in card order, and the exact show lists in lessons.test.js went, because card.test.js checks each list against the text. The hide-list test keeps its wide word list (any case) in steps.test.js — cost if wrong: none. No Learn step or experiment exceeds 700 characters for What’s happening plus Do.
69. a reference shows ↓ or ↑, and the hover glow, while less than half of its target shows in the target’s scroll area, or in the window. A target taller than its area counts as in view once it fills half of the area. This replaces the 4 px rule in every lab (Mixer clarity finding 7) — cost if wrong: one condition in refDir.
70. a part that writeParts adds or brings back no longer scrolls the card. Only a Learn step’s What you’ll see does. Calculator experiments 11 and 12 lose their Do while no backoff or MODCOD qualifies, and its return moved the card at 1366 × 768. Such a part comes and goes as the learner moves a control, also in the Mixer’s Scenes — cost if wrong: a Do that appears below the card’s edge is not scrolled to.
71. every Troubleshooter ticket may point at the same six places (TICKET_SHOW in model.js): the Modem, Site record, analyzer, What you can measure and Work the checks in this order boxes, and Your diagnosis. The old list per ticket went, because the lists named the failing check’s own readings and controls (Receive frequency and Symbol rate in ticket 4, Es/N0 and Ideal threshold in ticket 6). A control, a reading or a mark on the analyzer stays plain in every ticket, also after the answer — cost if wrong: one list.
72. glossary links stay in ticket text before the answer, as before this run. The link goes on a glossary term’s first use in any text on the site, so the link says nothing about the ticket. Only tickets 3 (LNB) and 5 (symbol rate, LNB, LO) have any — cost if wrong: those four links.
73. a ticket shows What’s happening and Do until the modem locks, then What’s happening and What you’ll see (the verdict). Ticket 1’s Do has the approved mockup’s second sentence (“Work the checks in order, and before each fix choose which check fails in Your diagnosis.”), the only text added. Tickets 2, 4 and 5 only describe the fault, so they have no Do — cost if wrong: the owner may want that sentence in every ticket.
74. “Restart this ticket” left the Modem box, because the card’s nav row now has Restart. The verdicts say “Press Restart and …” instead of “Press Restart this ticket, in the Modem box, and …”. The count of solved tickets keeps a ticket that was solved before Restart, as before — cost if wrong: one button and a few words.
75. in Troubleshooter Learn, Work the checks in this order moved from under the Modem box to under the card, so step 1 lost “, under the Modem box,”. In step 6, Report details and What to do, in order scroll under the card, as the placement table says, and the Report box takes the rest of the page. In the report tab the same two boxes become the left column and the full-height card — cost if wrong: one function (place) in main.js.
76. the Troubleshooter’s pinned column is 30 px shorter than in the other labs, the height of the Still in work line above it, so its end stays in the window before the page scrolls — cost if wrong: one CSS rule, to remove with the banner.
77. the shaded band and the dashed line on the Troubleshooter’s analyzer are two targets over the plot, at least 6 px and 4 px wide, placed by the same function that draws them. Learn points at them, tickets never do — cost if wrong: two elements.
78. Troubleshooter names match as the screen writes them (nameFlags ''), so modem states (No signal, Searching, Locked), checks (Frequency, Symbol rate as a check), “the noise floor” and a MODCOD in general stay plain — cost if wrong: one pattern each.
79. Troubleshooter tests changed because the behaviour went: the exact `show` list of ticket 6, the box and row places, and lengths that held “Restart step” or “Restart this ticket, in the Modem box”. The hide-list test keeps its wide word list in steps.test.js. No Learn step exceeds 700 characters for What’s happening plus Do — cost if wrong: none.
80. What you’ll see comes into view the first time it appears since the card was opened, also when writeParts adds the part, as after a Diagnose answer or a solved Troubleshooter ticket. Once shown, the part never moves the card again, and neither does a Do. suite.open starts over, and so does a Learn step whose Restart hides the part. This replaces “a part that writeParts adds no longer scrolls the card” above — cost if wrong: one set in lib/card.js.
81. a target that passes the half-in-view rule in its scroll area is checked against the window only by the part that area shows, so a tall box scrolled as far as it goes has no arrow or glow — cost if wrong: one line in lib/refs.js.
82. “readouts the learner needs together” outranks the placement table in the Interference Lab. At 1280 × 800 Learn 6 has 348 px under the card, and Site comparison and the IQ plot need 544 px. At 1440 × 900 there are 448 px. No order fits both, so Learn’s IQ plot sits in the left column under the controls, as before this run. On Diagnose, Site comparison and the IQ plot sit there too, because Your answer alone fills the area under the card. The table is first, beside the spectrum — cost if wrong: one function (boxPlaces in readouts.js).
83. in Experiments and the Sandbox, Site comparison comes first under the card, then the IQ plot, the power box and the Field guide. Experiments 7 and 8 put the IQ plot first, and 10, 11 and 12 the power box, because their Do watches that box. This replaces the order in the placement table, where the Field guide came first — cost if wrong: one word per experiment (first in lessons.js).
84. “a separate Occupied width slider” in Learn 8 is a reference only to the Wideband slider, so the words stay plain while another Type is chosen — cost if wrong: one lookbehind.
85. while a sweep runs, the Site comparison table has fixed columns and its lock-state rows and the IQ note keep room for their longest text, so nothing below moves. Every Diagnose ticket has that room, because taller rows on one ticket would point at the swept one — cost if wrong: three CSS lines.
86. “readouts the learner needs together” outranks the placement table in the DVB-S2 Lab too. With What you’ll see open there are 322 px under the card at 1440 × 900 and 276 px at 1280 × 800. Learn 8 needed 401 px, Learn 10 467 px, and experiments up to 551 px. Simulator truth directly under Simulation would still not fit Learn 10 or experiment 5 at 1280 × 800, and Monitoring position did not fit with the slider in Learn 9 and 12 or in experiments 6, 8, 10 and 11. So both boxes sit side by side in the left column: after the Es/(N+I) over time box in Learn, before the pictures in the Simulator. Only Simulation, the safety note and the sources scroll under the card. This replaces the DVB-S2 ruling on Learn’s readouts above — cost if wrong: one wrapper and two CSS rules.
87. DVB-S2 Learn 11 and 12 also hide the transmit row, both sent videos, the block note and the pink-line key, which their texts never name, so the readouts they watch stay beside the slider. Learn’s Es/(N+I) over time plot is 116 px tall, not 130, so step 9’s Service identity row shows at 1280 × 800 — cost if wrong: two hide lists and one height.
88. “pink line” in DVB-S2 Learn 4 points at its entry in the key under the chain. This replaces the part of the ruling above that kept the words plain — cost if wrong: one pattern.
89. the Troubleshooter’s card may grow until 170 px stay for the box under the card (236 px in Learn 6, for three report fields), not 60% of the column. At 60%, the Do of Learn 3, 4 and 5 ended 42 to 84 px below the card’s edge when the step opened, at 1280 × 800 and 1366 × 768, and solved ticket 3 scrolled its title away. Every reading a step uses sits in the left columns, so only the checklist scrolls — cost if wrong: two CSS lines.
90. once Troubleshooter ticket 6 has locked on a MODCOD slower than needed, the verdict may also point at Request to the transmit side and Send request, the two places the text names. No other ticket state does — cost if wrong: one list in ticketVerdict.
91. the points of Link Budget’s level diagram are references, through a target over each dot, and the automatic ring around named points went, with its legend entry, its accent colour and the word “ringed” in Learn 1. The owner asked for no automatic highlights, and the clarity review found the points unshaded — cost if wrong: restore one drawing call.
92. Learn’s Restart keeps an outline and the scroll position, while other pages’ Restart clears both. Left as is — cost if wrong: one suite.open call.
93. when a lab puts its own text in a place the suite wrote, such as Peaker’s Pointing headings in the empty lab, the suite forgets its old text instead of writing it back. Fixed once in lib/suite.js, not per lab — cost if wrong: one condition.
94. a tap on a reference shows no preview, only a click’s outline. The preview on focus needs the keyboard (:focus-visible) — cost if wrong: one condition.
95. punctuation that follows a shaded or glossary word stays on its line. An opening bracket or quote before the word is not handled, because no review found one at a line’s end — cost if wrong: one more pattern in lib/suite.js.
96. in the Mixer, “the LNA” and “the HPA” point at the chip where the step shows one, and “the satellite’s HPA” and “HPA power” stay glossary terms — cost if wrong: two patterns.
97. Mixer Bench experiment 11 loses its Do only once the sweep has finished without a P1dB or 2-tone dot, as at the RF in test point. While the plot measures, the Do stays — cost if wrong: one condition.
98. Link Budget experiment 3 asks to set “Elevation in the Transmit site box and Elevation in the Receive site box” to 90°, not “both Elevation sliders”, because one reference points at one slider. The question and its numbers are the same — cost if wrong: one sentence.
99. “symbol rate” points at the slider only in Learn 17’s Do, where the text tells the learner to lower it. Elsewhere the words mean the quantity and keep the glossary link — cost if wrong: one pattern.
100. five Link Budget experiments dropped level-diagram points from their show lists, because the list only fed the ring and their text does not name the points — cost if wrong: one list each.
101. the Yours, Other and Beacon labels on the Interference spectrum are references through targets placed by the function that draws them, and so is the Interference entry of the power legend. “Switch back to Yours” in Learn 13 means the Polarization choice and stays plain. Diagnose’s list did not change, so tickets shade nothing new — cost if wrong: four patterns.
102. while a sweep runs in Interference Learn, the Site comparison table’s labels and lock states wrap, as on the other tabs, instead of the first column growing to 52%. A wider first column would leave the two sites too narrow for “Demod locked, FEC failing”, which by calculation already ran past its column — cost if wrong: one CSS line.
103. once a Troubleshooter ticket is solved, or a Diagnose ticket answered, the words of the explanation that name a row on the page are shaded too, and the list goes back to the shared places on Restart, Back or Next. On Diagnose “noise floor”, “beacon” and “opposite-polarization row” point at Noise floor beside carrier, Beacon level and On opposite pol only in those explanations — cost if wrong: one function per lab (ticketShow) and three patterns.
104. in Peaker, “How it works” points at the panel’s heading, not at the list of stage labels, which is empty until a run starts. In every lab, an element with no height is a target only when its row has nothing taller, so “Running az/el cycle” and “note under the plot” stay shaded while their lines are still empty — cost if wrong: one row name, and one condition in lib/learn.js.
105. while the Mixer’s Output against input plot measures again, the card keeps the last finished measurement for about 0.2 s. Before, Bench 11 at the RF in test point brought its Do back at each change of the LO or the filters, and the box under the card moved 88 px down and up — cost if wrong: one field in mixers/src/main.js.

### About how the run was done

1. Ruling 1: the SDD workspace ledger, this file, tracks task progress. `docs/text-card-run/progress.md` is the committed, owner-facing record of rulings and completions, and it is mirrored at each task end. Why: the plan names both. Cost if wrong: duplicate bookkeeping only.
2. Ruling 2: Task 11's grep test matches the CSS class with `/\.spot(?![\w-])/` and the strings `spotlight(` and `spotGlow`. Why: a bare `.spot` would match `l.spots`. Cost if wrong: a false failure, fixed by narrowing the regex.
3. Ruling 3: Task 2's browser smoke test injects a temporary test DOM into a running lab page through CDP `Runtime.evaluate`. No temporary file goes in the repo. Why: the scratchpad can't be served by Vite. Cost if wrong: none.
4. Ruling 4: for Diagnose and tickets, the Step B test asserts that the curated `show` list excludes the rows that would reveal the answer (the fix or cause rows the case data names). It also asserts that the rendered references are a subset of `show`. Why: the subset check alone is tautological. Cost if wrong: weaker leak protection.
5. Task 2: Ruling: review Important #2 (no step-change clearing for Learn) — contract instead of code: every lab calls suite.allow(...) from its step/experiment open hook (mountLearn's existing `opening(n)` for Learn, the experiment/ticket/scene open for others), never per frame; allow() clears marks and re-renders. Carried into every lab dispatch. Cost if wrong: a stale outline on a lab that forgets — caught by cardcheck.
6. Session restarted: Task 2b (shared fixes I1, I3) had not landed, tree clean at 826bf74; re-dispatched. Ruling: commit trailers are now only the Co-Authored-By line (harness attribution rule changed).
7. Task 2b: Ruling: split the API. `suite.open(rows|null)` = a step/experiment/ticket/scene opened (sets allow-list, clears outline, cards to top, re-renders), called once per open. `suite.allow(rows|null)` = idempotent allow-list update, a no-op when the list is unchanged, never moves a card; safe in render functions. This REPLACES the Task 2 contract ruling (labs call allow() from open hooks). Cost if wrong: rename across labs.
8. Ruling: plan, lab-procedure and Task 5 brief edited to the suite.open/suite.allow split (plan edit uncommitted, to go in with Task 5's commit).
9. Task 5: Ruling: analyzer lessons' `spots` arrays are deleted, not turned into allow-lists — spec "Settled" item 1 says Learn tabs have no allow-list. Cost if wrong: restore from git.
10. Task 5: Ruling: later labs also check 1366x768 and 1280x800 (lab-procedure Step G and plan edited). Why: this defect sat between the two checked widths.
11. Ruling: Task 6 starts coding while the analyzer clarity review holds the browser; it must not open a browser or upload the preview until told.
12. Task 9: Ruling: the spec's anti-goal "readouts the learner needs together get split apart" outranks its placement table. Browser round: measure first; if any named pair doesn't fit at 1440x900 or 1280x800, put Simulator truth directly under Simulation in .pinUnder; if a pair still doesn't fit, move Simulator truth to the top of what the left column offers beside the pinned slider. Same test applies to Interference Learn 6/7 (IQ plot + Site comparison). Why: the owner asked for exactly this on Peaker (beacon level and pointing together). Cost if wrong: one section's position in index.html.
13. Task 10: Ruling: glossary links stay in ticket text before the answer, as before this run. Why: they link every glossary term wherever it appears and don't single out the cause; removing them is a behaviour change nobody asked for. Cost if wrong: one option in suite.text. Owner item.
14. Task 7: review of 8765f4e, e8cb430, ad27715: 1 Important (tall target under the card keeps its arrow after a click) + regraded Minor (verdicts no longer brought into view). Both sent to the Task 8 implementer as shared fixes in its browser round. Ruling: first-time What you'll see since open scrolls into view; returning parts and Do never move the card.
15. Task 9: browser round done (0377c53..3cea543: f68fd1f, 24e05e5, 3cea543). Ruling: Simulator truth AND Monitoring position moved to the left column (276-322 px under the card, pairs needed up to 551 px). Learn 11/12 hide extra rows, plot 116 px. Re-review dispatched. Interference cardcheck 5 failures: none real.
16. Task 12: final review: 0 Critical, 4 Important, 7 Minor (W/final-review.md). Ruling: one fix wave with the list in W/final-fix-list.md (I1-I4, M1-M7, C1-C7).
17. Ruling: Link Budget's level diagram points become references and the automatic ring around named points goes. Why: the owner asked for no automatic highlights, and the clarity review found the points unshaded. Cost if wrong: restore one drawing call.
18. Final: unruled behaviour noted by the review: Learn's Restart keeps an outline and scroll, other pages' Restart clears both. Ruling: leave it. Cost if wrong: one suite.open call.
