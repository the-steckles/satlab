# Auto run: progress

The owner's request (2026-12-04): finish the analyzer, then rework every remaining part 3 lab with no owner input, on `overnight/simulators-auto`. A stand-in agent acts as the owner (`stand-in-brief.md`). The return point is `overnight/simulators` at a1c1a94.

## Rules

- Branches: `overnight/simulators-auto` is the run's branch. Each lab works on `auto/<lab>`, merged back when the lab is done. Pushing these branches is approved. No pull requests to `main`, and no deploys to satlab.steckley.xyz.
- Previews: one alias per lab, `auto-<lab>-qa`.
- The Photonics Lab is skipped and left for the owner.
- Per lab, in order:
  1. Brainstorm the lab's rework with the stand-in, and write its design doc. The stand-in reviews and approves it.
  2. Write the build plan. The stand-in reviews it and approves an execution method.
  3. Execute the plan.
  4. Fix loop: a code review of the work, the stand-in's QA, and the stand-in's list of fixes. Fix, then repeat until a round finds nothing critical or important. The cap is 5 rounds.
  5. Clarity loop: a clarity review, the stand-in picks fixes, fix, then a fresh confirming review. Repeat until a confirming review is clean. The cap is 5 rounds.
  6. A ponytail review after every commit.
  7. Update the docs (README, roadmap, this file, the summary), merge `auto/<lab>` into `overnight/simulators-auto`, and push.
- Reviewers and QA run one at a time (one browser at a time).
- Anything the stand-in may not decide goes under "For the owner".

## Lab order

1. Spectrum Analyzer Lab: finish the clarity loop (Learn, Station, Watch).
2. Peaker (also moves the Learn engine into `lib/`).
3. Mixer Lab.
4. Link Budget Lab.
5. Interference Lab.
6. DVB-S2 Overlay Lab.
7. Field Troubleshooter.

## Status

- Spectrum Analyzer Lab: done. Both clarity loops reached their cap of 5 rounds. Merged into `overnight/simulators-auto`. Summary in `summary.md`.
- Peaker: done. Built in 7 tasks (subagent-driven), a whole-branch review and one fix wave, 3 QA rounds (the third found nothing to fix), then both clarity loops (Learn and Pointing) to their cap of 5 rounds. Merged into `overnight/simulators-auto`. Preview: https://auto-peaker-qa-satlab.restless-rice-0a8b.workers.dev/peaker/
- Mixer Lab: done. Branch `auto/mixer` (58a8898..518ba70, 719 tests) merged into `overnight/simulators-auto`. Learn | Scenes | C-band site tabs, 16 Learn steps, 28 rewritten experiments, 7 site steps. Functional QA closed after 3 rounds, and the clarity loops for Learn, Scenes and the site each ran to the 5-round cap. Preview: https://auto-mixer-qa-satlab.restless-rice-0a8b.workers.dev/mixers/
- Link Budget Lab: done. Branch `auto/linkbudget` (b62e171..6fa2fdf, 804 tests) merged into `overnight/simulators-auto`. Learn | Calculator tabs, 17 Learn steps, 12 experiments. Design approved by the stand-in (0e9dac4, after 4 changes), plan after 2. Built in 7 tasks (subagent-driven), a whole-branch review and one fix wave, 2 QA rounds, then both clarity loops (Learn and Calculator) to the 5-round cap. Preview: https://auto-linkbudget-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/
- Analyzer history:
  - Learn round 3: the stand-in picked 15 of 16 findings. It skipped #11 because the owner chose "also called the noise bandwidth or effective bandwidth". All 15 are fixed on `auto/analyzer`.
  - Station and Watch round 3: the stand-in picked all 15 findings, including carrier numbers on the Watch screen, a wider margin for Log reading, the five-part how-to, and "set the Span first". All are fixed and pushed.
  - Learn round 4: a confirming review found 2 important and 10 minor items. The stand-in picked 11 and skipped one, lesson 16's looser check, under the owner's any-sensible-order rule. All 11 are fixed. Their browser checks and the upload wait for the Station and Watch round 4 review, which is running.
  - Station and Watch round 4: all 16 fixed, including a Watch Set up that averages Trace 1 after freezing Trace 2, and the open-line note at a DC-fed Rx line.
  - Learn round 5, the cap: 4 important and 10 minor findings. The stand-in fixed 12, skipped 1 and gave 2 to the owner. Lesson 17's pass margin widened to ±1.5 dB, and lesson 18 gained a recovery hint.
  - Note: one reviewer was stopped by low memory. Keep browser sessions short.

## For the owner

**Interference Lab** (design review, `docs/superpowers/specs/2026-12-05-interference-rework-design.md`):

- Interference Lab, bookmarks: an old `?lesson=N` link now opens Learn step N, not guided experiment N. The experiments live on at `?tab=experiments&lesson=N`, in the same order. The three in-repo links are rewritten to that form: the Mixer Lab's Sat downlink experiment 3 (with its test, a finished lab's file) and DVB-S2's two "see" links.
- Interference Lab, labels experts see: "Floor beside carrier" becomes "Noise floor beside carrier", and the two evidence buttons become "Beacon down, noise floor beside the carrier up" and "… flat", because `learnerTextFaults` rejects a bare "floor". "Guided experiments" becomes "Experiments", and "Diagnose it" becomes "Diagnose".
- Interference Lab, concepts: IQ and Constellation are introduced here, not in DVB-S2 as the Link Budget design noted. DVB-S2's rework then uses them.
- Interference Lab, crest factor and PRF: not introduced here, though the Mixer and Link Budget designs said Interference would, because this lab has no pulsed or peaky signal. Polarization is introduced. Decide whether DVB-S2, or a C-band site step, should teach crest factor and PRF.
- Interference Lab, safety framing: Learn now teaches swept and wideband effects to beginners, each framed by how it is recognized and answered. Step 9's task is catching the fault, not tuning the sweep, and no sweep control shows in Learn. Check that this reads as defence, not technique.
- Interference Lab, Diagnose: each cause still accepts one evidence answer (roadmap open item). Accepting several would change the expert tab's scoring.
- Interference Lab, random drawing: the trace noise and the IQ dots stay random each frame in Learn. No text or check reads them, and texts quote trace heights as "about", to the whole dB.
- Interference Lab, margin display (stand-in): a negative margin keeps its sign, so −0.03 dB shows "−0.0 dB" beside FEC failing instead of "0.0 dB", in every tab, including the Sandbox and Diagnose tables. You might prefer a text guard alone, which leaves the expert display as it is.
- Interference Lab, step 9 (stand-in): the sweep keeps its 8 s period, so Site A is not Locked for about 1.15 s at each crossing, and a pause while Locked shows a retry line. You might prefer a slower sweep, which would change the 81% and 72% shares the step quotes.
- Interference Lab, Learn layout (stand-in): if Site comparison does not fit under the Learn panel at 1280×800 in steps 14 to 17, those steps hide the site rows their text does not name, and the rows return at the next step. You might prefer every row shown throughout, with shorter text instead.
- Interference Lab, Type list in Learn (stand-in): from step 7 the Type list offers all five types, including Swept and Partial-band, whose sliders Learn hides. Text guards cover them. You might prefer Learn's Type list to offer only the types taught so far.
- Interference Lab, Other carrier row (stand-in, plan review): the row now shows the other carrier's margin beside its state, such as "Demod locked, FEC failing, −3.8 dB", in every tab. Diagnose hides the margin until the ticket is answered, as it hides the Margin row. Learn step 5 needs the number on screen. You might prefer the state alone in the expert tabs.

- Link Budget Lab, glossary (stand-in): `Es/N0` is reworded to drop “With matched filtering”, so the concept can take the term’s text. It changes text in every lab’s Terms dialog. The approved text keeps two “it”s. A separate concept text would fail the concept test, as IP3 did in the Mixer Lab.
- Link Budget Lab, bookmarks: an old `?lesson=N` link now opens Learn step N, not walkthrough step N. The walkthrough lives on as Calculator experiments at `?tab=calculator&lesson=N`, in the same order. No link in the repo is affected.
- Link Budget Lab, throughput: it still ignores framing overhead here, in the Interference Lab and in the Troubleshooter, because they share `lib/modcods.js`. It is left to the Troubleshooter piece. Learn’s text calls it approximate and names the overhead.
- Link Budget Lab, SatLab-1 and the TWTA: they stay separate across labs, as the roadmap lists. Unifying them would change other labs’ numbers.
- Link Budget Lab, phone sliders: on a phone, Power at the HPA moves about 1.25 W per px (0.8 px per W), so steps 1 and 4 (10 W and 40 W) may be hard to finish by finger. The keyboard arrows work on a desktop. The shared fine-adjust control is on the roadmap.
- Link Budget Lab, slider label (stand-in, Learn clarity round 2): the Satellite box slider was renamed from "Receive G/T" to "Satellite G/T" in both tabs, so "Receive G/T" means only the ground receiver. This is a label change on the expert Calculator. The slider's id stays `satGtDb`, and the slider now matches the Satellite G/T row in The budget box.
- Link Budget Lab Learn, clarity round 5 (cap): left without a fix, each for lack of room under the 600 and 700 limits. (1) Step 5 does not say the second Atmosphere and rain row, under Downlink path loss, is the downlink's. (2) Step 11 does not place the state line at the top of the Result panel until step 13. (3) Step 12 does not explain why Eb/N0 sits 4.8 dB under Es/N0 until What happened. The round 5 fixes, including Margin defined in step 11 and step 6 no longer pointing to the Symbol rate slider before it shows, were made without a fresh review. Picks: `.superpowers/sdd/2026-12-05-linkbudget-rework/clarity-learn-5-picks.md`.
- Link Budget Lab Calculator, clarity round 5 (cap): every finding was picked, so nothing from the review was left. Two smaller choices were made instead. Experiment 11 says Es/N0 "reads about Best Es/N0" and drops the review's note about the plot's 0.5 dB steps, because that note would not fit under 600 characters. Experiment 10's answer can also change if the transmit Dish diameter is moved, and that control is not highlighted there. The round 5 fixes, all text plus 3 highlighted rows, and with ponytail-11's dish-size freeze, were made without a fresh review. Picks: `.superpowers/sdd/2026-12-05-linkbudget-rework/clarity-calc-5-picks.md`.

- Mixer Lab, C-band site (stand-in): the site already in the new style gets small text swaps so the concept walk passes. Site step 1 now introduces C/(N+I) and link margin, and Es/N0, MODCOD and FEC become plain words. The glossary entries for IP3, Compression and Saturation are reworded so the concepts can take their text. Step 1 also swaps "its" for "the carrier's", and two glossary `about` strings were reworded in Task 1. All of these change text you approved earlier.
- Mixer Lab, C-band site: the step texts for steps 2, 4, 5 and 6 render at about 870, 930, 1490 and 890 characters, over the suite's 600-character limit. They were long before the rework. Done in clarity round 1: each step now has three parts of at most 600 characters each.
- Mixer Lab, C-band site, clarity round 1 (stand-in): the site changes more than "tags and the smallest text fixes". Each site step gets What's happening, Do and What you'll see parts, with no pass check, and the text is built from the step's setup, not the live site. Every step gets a Do. Step 5's ASR-11 comparison becomes a new step 7, added at the end so `?scene=site&lesson=1..6` links keep their steps. EIRP gets a field note, and the `lock-state` concept now says Lost depends on C/(N+I) itself. Picks: `.superpowers/sdd/2026-12-04-mixer-rework/clarity-site-1-picks.md`.
- Mixer Lab Learn, clarity round 5 (cap): left without a fix. (1) Step 5 passes once Part 1 is done, so What happened shows Part 2's answers before the learner reads the table. (2) Step 11 shows Input P1dB and the P1dB dot on arrival. The text now says to check the reading against the search, but hiding them until the step passes is a behavior change with no confirming review left. (3) Step 10's 1:1 dashed line lies under the tone lines. The text now says so, but drawing the dashed lines on top needs a look on screen. The round-5 fixes were made without a fresh review. Picks: `.superpowers/sdd/2026-12-04-mixer-rework/clarity-learn-5-picks.md`.
- Mixer Lab Scenes, clarity round 5 (cap): left without a fix. (1) Positive dBm values have a + in the texts but not on screen. (2) Sat downlink 3 shows output backoff larger than input backoff with no sentence saying why. Sat downlink 2 now limits the 6 dB rule to "well below saturation", but Sat downlink 3 has no room under 600 characters. (3) Bench 6 does not give the earlier F1 value. (4) Sat downlink 3's Try still gives the answer in the next sentence. The round 5 fixes were made without a fresh review. Picks: `.superpowers/sdd/2026-12-04-mixer-rework/clarity-scenes-5-picks.md`.
- Mixer Lab C-band site, clarity round 5 (cap): left without a fix. (1) Step 5's I column reads "None" in the Main-beam pulse state, not a level in dBm. Showing "—" is a UI change, and step 5's What has no room under 600 characters. (2) Step 3's interferer card shows the same level at the Feed and the LNA output, because the filter loss and the LNA gain cancel (optional, the tooltip explains it). The round 5 fixes, including step 7's new reason why c3 stays Locked and three cuts to keep step 7 under 600 characters, were made without a fresh review. Picks: `.superpowers/sdd/2026-12-04-mixer-rework/clarity-site-5-picks.md`.
- Peaker Pointing, clarity round 5 (cap): a station change outside the Americas keeps a satellite that is below the horizon there. The fix made is text only: the intro now says to go back to Washington, DC or type a visible satellite. Decide whether Pointing should instead re-pick the highest visible satellite on a station change, which would change today's expert behavior. The round-5 fixes were made without a fresh review.

- Peaker Learn, clarity round 5 (cap): left without a fix. (1) Step 4's What's happening introduces Go to predicted, the tracking receiver, Beacon level and C/N in 3 kHz in one paragraph. A Part 1/Part 2 split would help, but it is a restructure with no confirming review left. (2) Step 7 could mention that the button then reads "Hide offset", and could point to the beam circle sitting off the dot. The round-5 text fixes were made without a fresh review.

- Spectrum Analyzer Lab, lesson 15: when Δ1 sits close to 1R, the "Δ1" and "1R" labels overlap. Moving labels needs someone to look at the screen, and the Learn loop had reached its cap.
- Spectrum Analyzer Lab, lesson 21: typing a Center at full span shows Center 13.240 GHz and Start 9 kHz, which looks odd. This is instrument behavior, and changing it should be reviewed on screen.
- Spectrum Analyzer Lab, Learn round 5 and Station/Watch round 5: the fixes made after each loop's final (5th) review were checked by tests and the builder's browser runs, but no fresh reviewer has read them. The biggest is the Watch tab's new two-column layout (instructions left, report list above results right). It fits at 1500×1100, but at 1280×900 the instructions scroll by about 90 px.
- Peaker, Pointing experiment 3 on very wide beams: on beams over about 20° (small VHF, UHF, L and S dishes) the move-off advice cannot reach 1 dB down in a few presses, and 180° beams never drop 1 dB, so experiment 3 cannot complete there. The page already warns that its side-lobe model is unreliable for all of these beams, and a test pins the limit. Decide whether experiment 3 should skip the move-off, or say to pick a bigger dish, on such beams.
- Peaker, Learn at 1280×800: the right column (Beacon level, the Pointing box, Auto control) scrolls on its own in later steps, so some readouts a step names sit below the fold. Fixing it means reworking the three-column page Pointing shares, which the design rules out. The stand-in sent it to the roadmap.
- Peaker, Pointing tab: the clarity review suggested giving Pointing a random mount error on each mispoint, as Learn has, so that Go to predicted leaves a few dB to peak. It would change today's expert model, which the brief forbids, so the stand-in left it out. The experiments now say Pointing's mount has no error. Decide whether you want a mount-error option on Pointing (roadmap).
- Spectrum Analyzer Lab, Station round 5: the earlier round's widening of the Watch instructions squeezed the results column to about 45 px. That regression was the builder's, and round 5 fixed it.
