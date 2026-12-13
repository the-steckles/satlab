# Clarity review: Link Budget Lab

Reviewed at commit fb4e2b3, on https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/

**Verdict.** The lab is in good shape. All 17 Learn steps pass when the text is followed as written, and the numbers I compared with the screen match, apart from one rounding slip (step 14). The main gaps are a few ideas used without explanation, and Calculator questions that never get an answer. Nearly every shaded word points at the right element, but the level diagram's named points are not shaded at all.

**Counts:** Critical 0, Important 9, Minor 12

## Critical

None.

## Important

**1. Step 4, Through the transponder** (text)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?lesson=4
- Quote: "The carrier arrives 9.8 dB below the SFD", here −88.0 dBW/m².
- Problem: Step 3 said the At satellite point "shows what reaches the satellite". That point reads −142.3 dBW, 54 dB below −88. A learner who checks the sum finds it wrong.
- Fix: Give the arriving flux, about −97.8 dBW/m². Say the At satellite point is in dBW, a different measure.

**2. Step 10, Es/N0: every noise at once** (text)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?lesson=10
- Quote: "Largest noise source in the Result panel reads Uplink, by a hair."
- Problem: The text never says that the lowest C/N0 means the most noise, so 89.3 against 89.5 looks like Uplink is the smaller noise. The paragraph also packs in C/D0, the 67.0 dB conversion, power addition, Total C/N0, Es/N0 and the largest source.
- Fix: Add "The lowest row is the strongest noise". Move the 67.0 dB conversion to step 8.

**3. Step 12, Three more views of quality** (text)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?lesson=12
- Quote: "how far the received symbols land from their ideal positions", then "pack the symbols closer together".
- Problem: Lab 1 defines a symbol only as a setting of the carrier's wave. Symbol positions are not taught before the constellation in lab 5.
- Fix: Add one sentence: each symbol is a point with its own strength and phase, and noise moves the received point.

**4. Step 15, Sharing the transponder** (text)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?lesson=15
- Quote: "Input backoff reads 6.8 dB… Es/N0 reads 17.4 dB."
- Problem: Do asks the learner to watch four readings, but What you'll see gives no starting values. It never says this carrier lost 0.8 dB of Downlink EIRP (45.4 to 44.6 dBW) or that Es/N0 fell from 19.2 dB. That loss is the point of the step.
- Fix: Give before and after values, and shorten the operator sentence to make room.

**5. Step 17, Close the link** (text)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?lesson=17
- Quote: "or more power together with a bigger receive dish".
- Problem: At 200 W the state line reads "Overdriven". Step 11 defines only Link closes, Marginal and Link does not close. At 400 W with a 3.0 m dish the link still does not close, and nothing in the card says why.
- Fix: Say that Overdriven means past saturation, and that the learner should lower the power until Input backoff is above zero.

**6. Experiment 1, What a link budget is** (text)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?tab=calculator&lesson=1
- Quote: "Learn had no other carrier, so the numbers differ."
- Problem: Learn steps 15 to 17 had one other carrier. Step 15 ended on the same 17.4 dB shown here.
- Fix: "Most Learn steps had no other carrier. These are step 15's numbers."

**7. Experiment 11, What backoff should I run?** (text)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?tab=calculator&lesson=11
- Quote: "Which way will the dot and Best Es/N0 move?"
- Problem: With 3 other carriers the dot moves from 6.0 to 3.0 dB, so the best backoff gets smaller. A learner may conclude that more carriers need less backoff, the opposite of usual practice. What you'll see says only "Es/N0 then reads about Best Es/N0."
- Fix: State the move and the reason: the other carriers alone already hold the tube at 5.0 dB, so this station cannot back off further.

**8. Experiments 2, 3, 4, 5, 9, 10 and 12** (text)
Example: https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?tab=calculator&lesson=3
- Quote: "Will the gap stay about the same?"
- Problem: Each ends on a question with no What you'll see. Learners can read a number but not the reason. In experiment 3 the gap goes from 1.2 to 1.1 dB, so some will answer "no".
- Fix: Add a one-line What you'll see with the answer and the reason.

**9. Level diagram points are never shaded** (card and shaded words)
Steps 1, 3, 5 and 6, and experiments 1 and 6. Example: https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?lesson=5
- Quote: "watch the After antenna point".
- Problem: HPA point, At satellite point, At dish point and After antenna point stay plain. These are what the learner is told to watch. In "HPA point" and experiment 1's "such as Uplink EIRP", only the glossary word is underlined.
- Fix: Give each point an overlay target and shade its name.

## Minor

1. **Experiments 4 and 5** (text): "press Reset experiment, under the Carrier box". That button is off screen at 1440 × 900 and does the same as Restart in the card. Name Restart. https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?tab=calculator&lesson=4
2. **Experiment 8** (text): seven readings in one paragraph, nothing to do, and an analyzer C/N "not on this page". Cut the analyzer sentence or add a Do. https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?tab=calculator&lesson=8
3. **Experiment 10** (text): "reads 0.38° for the receive dish, a common target for peaking". The common target is 1 dB, not 0.38°. https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?tab=calculator&lesson=10
4. **Experiment 12** (text): "until Fastest MODCOD with 1 dB spare changes, before 3.8 dB" is cryptic. Say "It changes before the rain reaches 3.8 dB." https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?tab=calculator&lesson=12
5. **Step 5** (text): "Such an antenna is smaller at a higher frequency" is easy to take for the dish. Say "this imaginary reference antenna". https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?lesson=5
6. **Step 8** (text): 89.5 dB-Hz is not tied to step 6's 22.5 dB. Add "22.5 dB plus 67.0 dB". https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?lesson=8
7. **Step 14** (text): "reads Link does not close past 1.19° off", but the state line already says so at 1.19°. Round down. https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?lesson=14
8. **Steps 2, 6 and 16** (card and shaded words): a comma or full stop after a shaded or glossary word starts the next line. Keep punctuation with the word. https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?lesson=6
9. **Steps 6, 8 and 9, and experiment 6** (card and shaded words): clicking "pink dashed line" outlines the legend label, not the line the learner is told to watch. Outline the line. https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?lesson=6
10. **Step 17, experiments 3 and 5** (card and shaded words): "symbol rate" opens the glossary instead of showing the slider, "both Elevation sliders" is plain, and "for each other carrier" does not point at its row. https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?lesson=17
11. **Step 6 onward** (lab's behaviour): on wide screens the carrier line runs through the label "noise in 5 MHz, −141.2 dBW", the number the learner must read. https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?lesson=6
12. **Experiments 2 and 4** (lab's behaviour): in a 780 px tall window, clicking the budget row scrolls the slider off the top, so the two cannot be watched together. At 900 px experiment 4 should fit (estimated). https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/?tab=calculator&lesson=2

## How it was checked

- **Live:** all 17 Learn steps at 1440 × 900, and all 12 experiments, including every "Try this yourself". Experiments 1, 6 and 8 give no task, so I checked their text and readings.
- **Controls:** mostly set by script. I tested real arrow keys only in step 1.
- **Pass checks:** I also tried wrong or reordered answers in steps 7, 11, 13, 16 and 17. All matched the text.
- **Shaded words:** every one was hovered by script. Four were clicked.
- **By reading only:** the concept map, the glossary and what earlier labs teach.
- **Not checked:** phone layout, keyboard-only use, and whether the preview build is exactly fb4e2b3 (its text matched the source).
- **Test browser:** headless Edge opened an extension tab from a signed-in profile, which stalled one run. I brought the lab page back to the front and the run finished.

## Clean

- **No findings:** Learn steps 7, 11 and 13, and experiment 7.
- **Text clean, shading or wrapping notes only:** Learn steps 1, 2, 3, 6, 9 and 16, and experiment 6.
