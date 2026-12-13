# Clarity review: DVB-S2 Lab

Version reviewed: commit fb4e2b3, on https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/

**Verdict.** The Learn tab works. All 12 steps can be followed as written, every pass check matches its text, and every reading I compared with the screen agreed. The Simulator experiments are weaker: the ramp instructions mislead, two experiments contradict each other on hysteresis, and most never say what the Try showed. No shaded word pointed at the wrong element.

**Counts:** Critical 0, Important 5, Minor 8

## Critical

None.

## Important

**1. Two experiments contradict each other on hysteresis** (text)
- https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/?tab=simulator&lesson=7 (Neither signal decodes)
- https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/?tab=simulator&lesson=9 (Why the demodulator stays on the overlay)
- Experiment 7: "The earlier lock, not hysteresis, keeps the carrier (experiment 9)." Experiment 9: "Only the earlier lock holds the overlay, which is hysteresis."
- The learner reads that an earlier lock is not hysteresis, then that it is. The real difference, whether the tracked signal sits below the acquire level, is buried.
- Fix: drop hysteresis from experiment 7. Say "The receiver locked to the carrier first, and nothing has broken that lock." Leave hysteresis to experiment 9.

**2. "Ramp captions replace this text until that slider moves"** (text)
- https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/?tab=simulator&lesson=1 (A healthy broadcast)
- The ramp itself moves the slider the whole time, and the captions stay. They also stay after the ramp ends. A learner who waits never gets the experiment text back, and nothing on the caption card says how. "That slider" is also vague, because the slider was named a sentence earlier.
- Fix: "Ramp captions replace this text. To bring the text back, move Overlay relative to carrier yourself, or press Restart."

**3. "Press Ramp up to replay all states"** (text and lab's behaviour)
- https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/?tab=simulator&lesson=8 (Capture)
- Not all states appear. In my live ramp, and in the lab's model at normal frame rates, FEC lock never shows. The receiver goes from Carrier lock to Demod locked, FEC failing, then Marginal.
- The captions for Searching, Frame sync, Carrier lock and FEC failing pass in about 2 seconds together, too fast to read. Pause freezes the ramp and keeps the caption, but the text never says so.
- The text also does not say that Ramp up jumps back to −25 dB first.
- Fix: "Ramp up then restarts from −25 dB. Press Pause whenever the Receiver row changes, to read the caption." Replace "all states" with "the takeover".

**4. The search is over before the learner can follow it** (text and lab's behaviour)
- https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/?lesson=8 (Lost, and found again)
- The Do asks the learner to watch three rows in two boxes. The four changes take under 3 seconds. "Press Pause, in the Simulation box, to hold" appears only after the search starts, so reading it costs the learner the event. The Do then switches back to "Raise…" when the step passes. Pause is new here, and What's happening does not mention it.
- Fix: warn in the opening Do: "The search takes about 3 seconds. Press Pause to hold a state, or Restart to see the search again."

**5. The Try's result is never explained** (text)
- https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/?tab=simulator&lesson=7 (Neither signal decodes)
- "Raise Link C/N to 20 dB. What does Es/(N+I) carrier read?" The answer is −0.1 dB, from −0.2 dB. The card does not change, so the learner never hears the point: a better link barely helps when the overlay, not the noise, sets the limit.
- The same gap affects https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/?tab=simulator&lesson=6, where the answer is +0.0 dB. Only experiment 3 has a What you'll see, and it does not cover its Try's question.
- Fix: add a one-sentence What you'll see once the Try's settings are reached, starting with experiments 6 and 7.

## Minor

**6. Clicking the shaded name does not do the step** (card and shaded words)
- https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/?lesson=1 (A TV channel inside a carrier)
- "Click PL framing" contains a shaded, clickable "PL framing". Clicking that word outlines the block but does not select it or pass the step. This is the lab's first instruction.
- Fix: "In the top row of the Signal chain box, click the PL framing block", with only "PL framing block" shaded.

**7. Two rows to compare are not shaded** (card and shaded words)
- https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/?lesson=10 (Why the demodulator stays on the overlay)
- "Compare the two Es/(N+I) rows" links only to the glossary, though these rows are the step's main evidence. The same happens in What's happening and What you'll see.
- Fix: write "the Es/(N+I) overlay and Es/(N+I) carrier rows", so each is shaded.

**8. "Each block's bar shows the block's health"** (text)
- https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/?lesson=2 (The receive chain)
- Dish + LNB, the first block listed, has no bar, and neither does the top row.
- Fix: "The bar under each block from the Demodulator on…"

**9. Three names for one number** (text)
- https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/?lesson=2 (The receive chain)
- "Link C/N… reads 16 dB, the Es/N0 with no interference" follows five block descriptions and is easy to misread as two values.
- Fix: "With no interference, Link C/N is the same number as the Es/N0 from the Link Budget Lab."

**10. "That fall is small on the plot"** (text)
- https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/?lesson=5 (The overlay's cliff)
- The fall was named three sentences earlier, and steps 2 and 4 use "plot" for the Received IQ plot.
- Fix: "On the Es/(N+I) over time box the 2.6 dB fall looks small…"

**11. "To repeat the Try, press Back, then Next"** (text)
- https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/?tab=simulator&lesson=5 (Demod locked, FEC failing)
- The card now has a Restart button, which does this in one press (checked live).
- Fix: "To repeat the Try, press Restart."

**12. The action is buried under settings that are already right** (text)
- Example: https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/?tab=simulator&lesson=5. Also experiments 3, 8, 9 and 11.
- "In the Simulation box, with Overlay signal present ticked, at Link C/N 16 dB on 8PSK 2/3, raise…" The learner hunts for settings that the experiment has already made.
- Fix: put the action first, and show the settings only when one has changed, as Learn does.

**13. "At +10 dB, Total output vs normal…"** (text)
- https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/?tab=simulator&lesson=10 (What monitoring sees)
- The text does not say what is at +10 dB, and one sentence carries two readings, a cause and a caveat.
- Fix: "With Overlay relative to carrier at +10 dB, …", then split the sentence in two.

## What was checked

- **Live at 1440 by 900:** all 12 Learn steps and all 11 experiments, following the text and comparing readings before and after. I hovered every shaded word in those cards.
- **Live extras:**
  - overshoots and recoveries in steps 2, 5, 7, 10 and 12
  - Restart in step 10 and experiment 5
  - one full Ramp up
  - the opening view of five steps and two experiments at 1280 by 800
- **By reading or calculation only:** text variants for an unusual Link C/N or MODCOD, the overlay captions with Content authentication on, and the ramp at normal frame rates (run in the lab's model, because headless frames are slow).
- **Not checked:** Ramp down, keyboard use, and phone layout beyond opening step 8. Controls were moved by script, not by mouse, so drag feel was not judged.

## Clean steps

- **Learn:** 3, 4, 6, 7, 9, 11 and 12.
- **Experiments:** 2 and 4. Experiments 3 and 11 have only finding 12.
