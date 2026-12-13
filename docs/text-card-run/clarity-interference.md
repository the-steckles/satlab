# Clarity review: Interference Lab

**Verdict.** The path is strong. Every Learn step can be followed and passed as written, and the quoted numbers matched the screen. The weak spots are Diagnose, where the instructions and the IQ plot don't fit what Learn taught, and a few explanations that disagree with the screen. Nothing blocks a learner.

**Counts:** Critical 0, Important 9, Minor 11

Base link: https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/interference/

Ticket order is random and tickets have no address of their own, so tickets are named by cause.

## Critical

None.

## Important

1. **Learn 9, Swept interference** (lab's behaviour)
   - Link: https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/interference/?lesson=9
   - Quote: "After a hit that loses the carrier, a receiver needs time to find the carrier again"
   - Problem: the carrier is never lost here. Live, the Receiver row went from Demod locked, FEC failing to Reacquiring (about 0.5 s), then Locked. Step 3 taught that Lost is the word for a receiver that no longer finds the carrier. Experiment 6 repeats the claim (…/interference/?tab=experiments&lesson=6).
   - Fix: say the error correction needs time to lock again, or raise the Level until the row reads Lost.

2. **Diagnose, all tickets** (text)
   - Link: https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/interference/?tab=diagnose
   - Quote: "Use the spectrum, waterfall and IQ plot at each test point"
   - Problem: test points don't move the IQ plot. With Site B receiver pressed, the IQ plot still showed Site A, so a learner can read a healthy Site B as broken.
   - Fix: "Use the spectrum and waterfall at each test point, and the IQ plot for each Site."

3. **Diagnose, CW tone and local interference tickets** (lab's behaviour)
   - Link: https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/interference/?tab=diagnose
   - Problem: Learn 6 teaches "rings point to a tone", using QPSK. Tickets open on 16APSK 3/4, where both tones draw one filled smear, much like the other failing tickets. A learner may rule out a tone. Switching MODCOD to QPSK 3/4 showed clear rings, but nothing suggests that.
   - Fix: open tickets on QPSK 3/4, or tell the learner to try it.

4. **Diagnose, mispointing ticket, and the Field guide** (text)
   - Links: https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/interference/?tab=diagnose and https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/interference/?tab=experiments&lesson=14
   - Quotes: "noise floor beside the carrier flat" and "the noise floor stays flat"
   - Problem: Learn 11 teaches that mispointing lowers this row by 2.0 dB. Experiment 14 asks which row "falls with mispointing" (−2.5 dB) with the Field guide on the same page. The ticket read −2.7 dB once answered.
   - Fix: use "flat or slightly down" in the evidence button and the Field guide.

5. **Diagnose, cross-polarized ticket** (card and shaded words)
   - Link: https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/interference/?tab=diagnose
   - Problem: the layout gives this ticket away. Before any answer, On opposite pol reads +15.0 dB, while the other ten tickets read "no leak". The note below says "Exact levels stay hidden until you answer." The Do never mentions the Polarization list, the tool that should find it.
   - Fix: hide the row until answered, and name Polarization in every ticket's Do.

6. **Diagnose, right cause with wrong evidence** (text)
   - Link: https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/interference/?tab=diagnose
   - Quote: "Not quite. This was Antenna mispointing at Site A"
   - Problem: this appeared after I chose Antenna mispointing at Site A. The learner is told they were wrong about the part they got right.
   - Fix: "Right cause, but the evidence is …"

7. **Learn 13, The other polarization** (text)
   - Link: https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/interference/?lesson=13
   - Quote: "the other carrier, at +8 MHz, sinks into the noise floor"
   - Problem: the learner's own carrier sinks too, but the text doesn't say so. The tall block sits under the "Yours" label, so it looks as if their carrier grew. Experiment 15 has the same gap.
   - Fix: "Both carriers sink into the noise floor, and the tall block under Yours is the leak, not your carrier."

8. **Learn 14, Power robbing** (text)
   - Link: https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/interference/?lesson=14
   - Quote: "The tone has 10 times each carrier's power … so the tone takes 94% of the output."
   - Problem: ten parts against one and one is 83%, not 94%. At the start, a tone at 0 dB, equal to each carrier, takes 37% against 31%. The missing reason is that a saturated tube also favours its strongest signal. The model includes this, but the text doesn't.
   - Fix: add that sentence.

9. **Experiment 17, Responding: move or harden** (text)
   - Link: https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/interference/?tab=experiments&lesson=17
   - Quote: "Part 2, more power: with ALC on, Carrier power at +10 dB brings your carrier to Locked, 4.8 dB, but robs the other carrier"
   - Problem: under "Do", Part 2 reports a result instead of giving an instruction, then asks a question about ALC off. What's happening never says a tone is on your carrier.
   - Fix: move the result to What's happening, say where the tone sits, and keep only actions under Do.

## Minor

1. **Learn 11** (text), …/interference/?lesson=11: "Rain also weakens the uplink noise the satellite relays, but the wet air adds more noise than that. Mispointing weakens relayed noise, not receiver noise". The text switches between the two causes four times. Finish rain, then mispointing.
2. **Learn 9** (text), …/interference/?lesson=9: "a clue that a view over time, like the waterfall, catches and a single trace can miss" is hard to parse. Split it in two.
3. **Learn 7** (card and shaded words), …/interference/?lesson=7: at 1440 px the comma after the shaded "Type list" starts the next line. Keep punctuation with the shaded word.
4. **Learn 1 and 14** (card and shaded words), …/interference/?lesson=1 and …/interference/?lesson=14: "Yours", "Other", "Beacon" and the legend entry "Interference" name things on screen but aren't shaded. Beacon gets only a glossary link. Shade them.
5. **Experiment 1** (card and shaded words), …/interference/?tab=experiments&lesson=1: the Do is to open the Field guide, but What you'll see gives Es/N0 and margin. Move those readings to What's happening. On tickets, the same label sits over the verdict, "Correct, with the right evidence."
6. **Experiment 2** (text), …/interference/?tab=experiments&lesson=2: "then climbs far above the Level on the analyzer". Level is a slider, not a line on the plot. Say the line's height in dB reads far above the Level setting.
7. **Experiment 12** (lab's behaviour), …/interference/?tab=experiments&lesson=12: at +20 dB ALC is stuck at its −15 dB limit, yet the note still says "It holds the tube's drive constant". Change the note at the limit, since the limit is the answer to the question.
8. **Diagnose, after picking a cause** (text), …/interference/?tab=diagnose: the causes disappear and nothing says how to change a misclick. Restart works, so say so.
9. **Diagnose, after answering** (card and shaded words), …/interference/?tab=diagnose: the explanation's "noise floor", "beacon" and "opposite-polarization row" aren't shaded, though their rows are now visible. The last is labelled On opposite pol. Use the on-screen names and shade them.
10. **Sandbox** (text), …/interference/?tab=sandbox: "Your carrier needs 10.2 dB and has 9.1 dB" never names Es/N0. Nor does it say a tone is already on your carrier.
11. **Spelling** (text): "neighbouring" and "centre" in Learn, but "neighboring" in tickets and "Center" on the slider. Choose one style.

## What was checked

**Live, 1440 × 900, controls set by script rather than dragged by hand:**
- **Learn:** all 19 steps passed. I also tried other routes: step 5 with the Level lowered first, step 14 in reverse order, and step 18 by five moves and two MODCODs.
- **Experiments:** all 18 opened and every Try change made, except 18's hover readout. I read those block edges from a screenshot.
- **Diagnose:** all 11 tickets solved from the plots and table, though I had already read the case list in the code. Three wrong answers were tested: wrong cause with right evidence, right cause with wrong evidence, and both wrong.
- **Sandbox:** start, swept interference, second carrier off, and reset.
- **Shaded words:** clicked on 5 Learn steps, 6 experiments, one ticket and the Sandbox. All outlined the right element. No page errors.
- **Phone width:** Learn 3 and one ticket only.

**By reading only:** shaded-word targets on the other pages, taken from each word's stored target, and Learn's recovery messages not listed above. The hover preview and edge glow were not tested. I read the source at fb4e2b3, but did not confirm the preview's exact commit.

**Clean:**
- Learn 2, 3, 4, 5, 6, 8, 10, 12, 15, 16, 17, 18, 19.
- Experiments 3, 4, 5, 7, 8, 9, 10, 11, 13, 16, 18.
- Apart from the shared Diagnose findings: the rain, uplink block, swept, overdrive, robbing, adjacent-satellite and no-fault tickets.
