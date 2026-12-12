# Clarity review: Peaker Learn (14 steps) and Pointing (5 experiments), text-card preview

**Verdict.** The ramp is well built: every Learn step can be passed press by press, and the numbers in the text match the screen almost everywhere. One bug breaks the text on three steps: the status line vanishes in Learn as soon as anything writes to it, so steps 9, 11 and 14 point at a line the learner cannot see. Beyond that, the problems are wrong reference targets, one stuck-prone instruction in step 8, a few overloaded paragraphs, and Pointing experiments whose "What's happening" part does not do its job.

Base: `https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/peaker/`

## Critical

**C1. The status line disappears in Learn.** [?lesson=9](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/peaker/?lesson=9) "Side lobes", [?lesson=11](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/peaker/?lesson=11) "Auto-peak", [?lesson=14](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/peaker/?lesson=14) "Step-track".
Quotes: "The status line, in the Auto control box, warns that small moves here would make the side lobe look like a peak" (9). "The status line reads Peaked" (11). "The line under the status line reads Running az/el cycle…" (14).
What goes wrong: `setStatus()` in `main.js` assigns `className` ('warn', 'ok' or ''), which wipes the `shown` class, so `#status` is hidden. I confirmed this live: after Go to a side lobe, during and after Auto-peak, and during Step-track, `#status` holds its text but has no layout box. On step 9 the whole Auto control box is gone, because the status line is its only shown row. The text then describes a warning that isn't on screen and a box that doesn't exist, and "status line" stays unshaded.
Fix: have `setStatus` (and the line-571/575 writes) toggle only `ok`/`warn`/`bad` with `classList`, so `shown` survives.

## Important

**I1. References outline the wrong element.** Steps 3, 4, 6, 8, 10 (and Pointing 1 and 3).
"set the Step list to 2.00°", "at the Jog speed", "Hold to move", "watch the Azimuth and Elevation readouts", "Predicted El".
What goes wrong: references resolve to the first element of a row. "Step list", "Jog speed" and "Hold to move" all outline the arrow pad, "Elevation" outlines the Azimuth label, and "Predicted El" outlines the Predicted Az label (clicked and checked live). A learner who clicks to find the Step list is shown the arrows.
Fix: split the `jog`, `azel` and `predicted` rows into separate keys (for example jogMode, jogStep, jogSpeed, el, predEl), or resolve to the element whose text matches the word.

**I2. Step 8 can strand a learner on the wrong azimuth.** [?lesson=8](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/peaker/?lesson=8) "Peak by hand".
"press ◀ or ▶ … until Beacon level stops rising" and "When one more step makes Beacon level fall, step back once."
What goes wrong: the right way is ◀ (6 presses, checked live). A learner who presses ▶ first sees Beacon level fall, steps back once as told, and moves on to elevation. Elevation alone cannot get within 0.3 dB, because about 2 dB of azimuth loss remains, so the learner is stuck with no hint. Beacon level is also smoothed, so judging right after a press misleads.
Fix: add "If the first press makes Beacon level fall, press the opposite arrow instead. Wait a second after each press for Beacon level to settle."

**I3. On long steps, Next and "What you'll see" are hidden inside the card's scroll area.** ?lesson=9, 10, 14 at 1500×1100.
What goes wrong: the card is capped at 60% of the column. When the step passes, the teal part and the Next button (or "Open the Pointing tab" on step 14) appear below the card's fold, and only a thin scrollbar shows it. The learner can't tell the step is done.
Fix: keep the nav row pinned at the bottom of the card, or scroll the card to "What you'll see" when the step passes.

**I4. Step 4 packs five new ideas into one paragraph.** [?lesson=4](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/peaker/?lesson=4) "Point at the prediction".
"A ground station has a second receiver, the tracking receiver, which measures only the beacon, through its own narrow filter … That filter is separate from the analyzer's RBW."
What goes wrong: Go to predicted, the tracking receiver, Beacon level, smoothing, and C/N in its own 3 kHz filter all arrive before the learner presses anything.
Fix: keep Go to predicted and Beacon level in "What's happening", and move the tracking receiver and 3 kHz filter explanation to "What you'll see", once the numbers are on screen.

**I5. Step 5 mixes in off-topic labels.** [?lesson=5](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/peaker/?lesson=5) "Antenna gain in dBi".
"The Beacon list, under Dish diameter (m), reads 11701.000 MHz V (Conus): V and Conus are the beacon's polarization and coverage area, which later labs teach."
What goes wrong: the band, polarization and coverage sentences, plus "for a reason step 7 shows", crowd out the one idea, gain.
Fix: cut the step to gain and dish size, and give the Band and Beacon lists a short pop-up instead.

**I6. Step 14's Do is a legend, not an action.** [?lesson=14](https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/peaker/?lesson=14).
"Window, above the plot, counts seconds on screen, so at 600× the 30 s window holds 300 lab minutes … At this speed that line never shows the wait between cycles, so watch the strip instead."
What goes wrong: there are eight sentences after the two presses, and the action gets lost.
Fix: keep the two presses and the strip colours in Do, and move Window and the Running line to "What you'll see".

**I7. Pointing: one press finishes experiments 1 and 2.** Pointing, experiments 1–2.
What goes wrong: Go to predicted lands on the peak, so experiment 2 ("dish still 2 s on main lobe") passes about 2 s later. Live, the picker jumped from 1 of 5 to 3 of 5, and "Confirm the main lobe" was never readable.
Fix: say in experiment 1 that Go to predicted also completes experiment 2, or make experiment 2 ask for a Lobe check reading after a hand search.

**I8. Pointing: "What's happening" holds instructions or no purpose.** Experiments 1, 3 and 5.
Exp 3's What starts "First move the dish off the peak: press Step…", and its Do starts "Then peak it". Exp 1's What gives a jog-speed rule without saying why speed matters. Exp 5's What is only "With slight inclination or a wide beam, Fixed dish would read can take a minute or more to fall."
What goes wrong: a learner who reads Do first misses the first action in exp 3, and exp 1 and exp 5 never say what the experiment shows.
Fix: move exp 3's first action into Do as Part 1. Give exp 1 and exp 5 one sentence of purpose, for example "Program track keeps the level while a fixed dish loses it."

## Minor

- **M1. ?lesson=3**, "Press Step, set the Step list…": two things are labelled "Step" (the mode button and the list's label), and "Step" is never shaded. Write "the Step button, beside Hold to move" and "the list labelled Step".
- **M2. ?lesson=12**, Do: "the dot has left the circle" states the result before it happens. Use "watch the dot leave the circle".
- **M3. ?lesson=12**: "Tilted about 1.8°, Galaxy 13 moves up to 1.95° either side". A larger swing than the tilt puzzles the learner. Drop the 1.8° or say why the swing is larger.
- **M4. ?lesson=2**: "watch the dot … for two simulated hours". No clock is shown. Add "Next lights up after two simulated hours."
- **M5. Unshaded names:** "Pointing box", "Auto control box", "Antenna and beacon box", "Window" (14), and in Pointing exp 5 "Orbit", "Satellite box", "Preset", "Name or NORAD ID". Exp 5 is the one experiment that sends the learner to these controls.
- **M6. Pointing exp 5**: "If not, and you are outside the Americas" reads as the learner's own location. Write "If the station in the Ground station box is outside the Americas".
- **M7. Pop-ups:** the "Jog mode" pop-up on the Jog speed and Step labels ("Arrow keys and the buttons follow the selected jog mode") doesn't explain either label, and Learn never mentions keyboard arrows.
- **M8. ?lesson=4**: when the check passes, Beacon level still reads about −119 dBm and C/N about 24 dB while the level climbs. It settles at −117.8 and 25.6. Say "settles at about".

## How checked

All 14 Learn steps were opened and driven to a pass live (headless, 1500×1100). Steps 2, 11 and 14 run several times slower headless, so I didn't check their on-screen durations (12 s, 50 s, 10 s). Pointing experiments 1–4 were driven live on the opening satellite (ICO G1, Inclined GEO, 2.18° beam), and the Galaxy 13 search in experiment 5 was checked, but I didn't run experiment 5 to its pass. The pop-ups, concept tags and pass checks were checked by reading. No step uses an untaught concept.

## Clean

Steps 1, 2, 6, 7, 10, 12 (apart from M2/M3) and 13 read clearly, pass as written and match the screen. Step 10's ▲ branch was verified: no signal after 8 presses, then about 20 presses back.
