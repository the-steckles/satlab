# Clarity review: Spectrum Analyzer Lab

## Verdict

I passed all 23 Learn steps by following their text, and no step blocks a careful learner. The weak spots are a false error message (step 18), a promised explanation that never comes (steps 20 and 21), two overloaded steps (16 and 17), and Station cases that leave out the key inference and the last action. In the new card, the shaded words I clicked outlined the right element, but false "↓" arrows appear after many steps finish.

Counts: Critical 0, Important 11, Minor 8.

## Critical

None.

## Important

**1. Step 18, Swept versus FFT speed** — https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?lesson=18 — *lab's behaviour*
"FFT came too soon: press Sweep Type until it shows Swept…" shows as soon as the step opens, before any press. It was still there after 6 s of correct Swept watching.
Fix: show the line only after a real too-early FFT press, and clear it when Swept is on.

**2. Step 20, Job: wide search** — https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?lesson=20 — *text*
"Above about 13.6 GHz the noise floor steps up, and step 21 explains why." Step 21 only says the floor steps up "where the frequencies are higher". It gives no reason.
Fix: say in step 21 that the analyzer's noise figure is higher in its higher frequency bands.

**3. Step 17, 3 dB bandwidth** — https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?lesson=17 — *text*
"Δ1 jumps about 1 dB, so −2.5 to −3.5 dB is fine. Press ▼ (500 kHz a press) down the left side…" The tolerance comes before the −3 dB target. The number of ▼ presses is not given, and it depends on where PEAK landed. I needed two presses, which overshot to −11 dB, then 30 knob clicks back.
Fix: "Press ▼ until Δ1 reads below −3 dB, then turn the knob up until Δ1 reads about −3 dB. The reading jumps, so −2.5 to −3.5 dB is fine." Split Part 1 and Part 2 into paragraphs.

**4. Step 16, Channel power** — https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?lesson=16 — *text*
One paragraph introduces carrier, symbol, symbol rate, the 3 dB width, roll-off and occupied bandwidth, before channel power itself.
Fix: move the "3 dB below the carrier's flat top" sentence to step 17, which teaches it again anyway.

**5. Step 8, RBW sets the noise floor** — https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?lesson=8 — *lab's behaviour*
The text says "wait for one full sweep (about 2.5 s)", but the step passes the moment Res BW reaches 1 kHz. "The noise floor fell…" then appears beside a mostly blank plot. Step 11 (0.8 s sweep) has the same kind of check.
Fix: also require one finished sweep at the new setting.

**6. Steps 3, 8, 16, 18, 19, 20: false arrows** — e.g. https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?lesson=8 — *card and shaded words*
When "What you'll see" opens, words such as "Res BW label ↓" and "Sweep label ↓" often gain a down arrow although the label is in view. They were still there 6 s later.
Fix: recompute arrows after the analyzer screen redraws at its new height.

**7. Station, case 1 (Weak signal)** — https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?tab=station — *text*
"The level drops where the fault is… an orange dot marks a reading more than 3 dB below Expected." Every point after the fault is also low. In the default case, 13 of my 14 dots were orange.
Fix: add "Every point after the fault reads low too, so the fault is just before the first orange dot."

**8. Station, cases 1, 2, 4 and 5** — same link, case picker — *text*
The Do text stops at comparing levels. Mark fault and Check appear only in the last part of "How to work a case".
Fix: end each Do with "Then turn on Mark fault, click the faulty part and press Check."

**9. Station, cases 4, 5 and 6** — same link — *text, and shaded words*
"No Expected column: work the levels out…", then "Type your expected level… into the Expected column". The column is there, only empty. In cases 4 and 5 the phrase "No [Expected column]" is even shaded and outlines the log that holds the column.
Fix: "The Expected column is empty in this case: work the levels out and type them in."

**10. Station, case 2 (Weak signal again)** — same link — *text*
"Also report the HPA output in the HPA output box" never says how to get the number. It says to set the offset "back to 0 dB" but never to turn it on.
Fix: "At the sample port, set Ref Lvl Offset to 40 dB, read the level, type it into the HPA output box and press Check HPA."

**11. Watch, Set up** — https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?tab=watch — *text*
The first words are "Press Start." That starts a 3-minute run whose events can begin at 45 s, while three more parts are unread.
Fix: begin with "Read all four parts first. Then press Start."

## Minor

1. **Step 1** — https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?lesson=1 — *text*: "to outline the key, label or control the word names" is easy to misread. Fix: put "Click any shaded word to see where that thing is on screen" last, and say that dotted words open a definition.
2. **Step 2** — https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?lesson=2 — *text*: "If no marker shows, press PEAK first" comes after the presses that need a marker. Fix: put that sentence first.
3. **Step 4** — https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?lesson=4 — *card label*: "Go on to +10 dBm" is an instruction inside "What you'll see". Fix: "+10 dBm gives 20 dB and a little margin."
4. **Step 12** — https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?lesson=12 — *card label*: "Auto picks a fourth detector, Normal…" is explanation inside Do. Fix: move it to "What you'll see".
5. **Steps 15 and 21** — https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?lesson=21 — *shaded words*: until their menu opens, "Span softkey" and "Marker 2 softkey" carry a dotted glossary link on half the control's name. "IF OVERLOAD" and "MEAS UNCAL" are split the same way. Fix: no glossary links inside control or warning names.
6. **Steps 8, 15, 17 and 22** — https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?lesson=17 — *card*: the plot shrinks when the step passes (step 17: 541 to 331 px). Fix: use the empty left column for "What you'll see".
7. **Station, How to work a case** — https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?tab=station — *text*: it never says the bottom row runs right to left. Fix: add that to Diagram.
8. **Watch, Report** — https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/?tab=watch — *text*: the first sentence holds four actions and a long bracket ("shows typed while it holds your time"). Fix: one action per sentence, with the time-box note last.

## How I checked

- **Live, by the text's own presses:** all 23 Learn steps to a pass.
- **Station, live:** case 4 solved. Cases 1 to 3 logged in part or in full, but not answered.
- **Station, by reading:** cases 5 and 6, and the rest of 1 to 3.
- **Watch, live:** one full 3-minute run with reports and Check.
- **Shaded words:** clicked all those showing at the start of steps 1, 15 and 22. The rest I checked by target name.
- **Size:** 1440 × 900. Only steps 8 and 17 (laptop) and 3 (phone) were opened smaller.
- Part of the run used a timer instead of animation frames. The false arrows also showed without it.

## Clean

Learn steps 5, 6, 7, 9, 10, 13, 14 and 23, and Station case 3. Steps 3, 19 and 22 are clean apart from the card findings above.
