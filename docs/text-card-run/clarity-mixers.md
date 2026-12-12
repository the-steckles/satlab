# Clarity review: Mixer Lab

**Counts:** Critical 0, Important 7, Minor 8

The path is sound. All 16 Learn steps passed when followed as written, and the numbers I compared matched the screen. The Important problems are a missing key press on the first step, a scene control that contradicts Learn, three cards whose text misleads or overloads, one unresolved idea in the C-band site, and a plot reference with no arrow when its plot is below the fold.

Links are relative to https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/mixers/

## Critical

None.

## Important

1. **`?lesson=1`, A 4 GHz carrier the modem can't take (text).**
   - Quote: "set Center to 3950 MHz".
   - Problem: with real keystrokes, typing 3950 changed nothing until I pressed Enter. The very first action can look broken. The LO frequency and Center boxes in steps 2, 3, 6 and 13 use the same change handling.
   - Fix: write "type 3950 in Center and press Enter" in step 1, and repeat it in step 2.

2. **`?lesson=16`, Up to the satellite: the BUC, and `?tab=scenes&scene=groundUp&lesson=1`, Up to Ku-band (lab's behaviour).**
   - Quote: "A BUC's LO is fixed, so the modem picks the uplink frequency by moving the modem's IF, and the BUC output moves with the IF."
   - Problem: the Ground uplink scene opens with Keep output frequency on. I changed the modem IF from 1200 to 1300 MHz. The LO moved to 12950 MHz and the output stayed at 14250 MHz, the opposite of the lesson.
   - Related: step 16's "reads F1 + LO (LO 13050), which names the BUC's fixed LO" comes from that same setting, which Learn hides.
   - Fix: open Ground uplink with Keep output frequency off, and drop the "(LO 13050)" sentence.

3. **`?tab=scenes&scene=satTx&lesson=3`, Into saturation (text).**
   - Quote: "How much does Third-order IM fall?" then "the intermodulation products about 6.1 dB, not 15 dB".
   - Problem: Third-order IM reads −12.6 dBc, then −17.5 dBc, so the learner finds 4.9 dB. The card's only answer is 6.1 dB, which is the fall in dBm. The learner will think they misread.
   - Fix: say "Third-order IM falls about 4.9 dB, because the products fall 6.1 dB while each tone falls 1.1 dB."

4. **`?tab=scenes&scene=groundUp&lesson=3`, Overdrive the HPA (text).**
   - Quote: "This experiment raises Level per tone… 15 dB, to −15.0 dBm, driving the BUC mixer and the HPA into compression."
   - Problem: after the Do, that sentence stays while the readings beside it update to +66.4 dB against +66.6 dB, and −42.2 dBc. The card then claims compression next to numbers showing almost none.
   - Fix: make the sentence follow the level, or keep the setup's numbers fixed and put the result in What you'll see.

5. **`?tab=scenes&scene=satTx&lesson=2`, Operating with backoff (text).**
   - Quote: "At saturation the tube's gain has already dropped about 6 dB. So well below saturation, OBO is about 6 dB smaller than IBO."
   - Problem: one paragraph introduces IBO, OBO, their 6 dB difference, a two-tone power sum and an intermodulation reading. The "So" skips the reasoning, and there is no Do.
   - Fix: define IBO and OBO with their two readings first. Move the 6 dB explanation and the +40.7 dBm check into What you'll see, after a Do that clicks the TWTA chip.

6. **`?tab=site&lesson=2`, A 5G macro cell next door (text).**
   - Quote: "Part 2, harm: … find 'Spectral regrowth' in the spectrum legend, the 5G block widened by the LNA."
   - Problem: regrowth is introduced under "harm" and is the largest entry in the Products and spurs table. What you'll see never mentions it and blames the mixer spur. The learner cannot tell whether regrowth hurt anything. The text also points to the legend entry, not the green block on the plot.
   - Fix: point at the green block, then say "The regrowth lands on no carrier here, so it does no harm."

7. **`?tab=scenes&scene=bench&lesson=11`, Two tones compress sooner, and `&lesson=10` (card and shaded words).**
   - Quote: "Find the P1dB and 2-tone dots in the Output against input box."
   - Problem: at 1440 × 900 only the box's heading shows under the card, with the plot almost entirely out of view. The shaded word has no ↓ because the heading counts as visible. Clicking it does reveal the plot, but in experiment 11 that scrolls away the P1dB readouts the text compares.
   - Related: `?lesson=10` and `?lesson=11` show less than half the plot, also without an arrow.
   - Fix: show the arrow whenever most of the target is out of view, and shorten or collapse the Measured box on these steps.

## Minor

1. **`?lesson=14` and `?lesson=16`; `scene=groundUp` 1 to 3; `scene=satRx` 1 and 3; `scene=groundDown` 1 and 3 (card and shaded words).** "after the LNA" and "the HPA" are only glossary links, while "BUC mixer", "LNB mixer" and "IF amp" beside them are shaded. Fix: shade LNA and HPA where they name the chip, or write "LNA chip" and "HPA chip".
2. **Seven experiments have no Do (text).** They are `groundUp` 2 and 4, `satRx` 1, 2 and 4, and `satTx` 2 and 4. `groundUp` 4 and `satRx` 4 say F2 "sits above F1 at the input and below F1 at the output", but only the output is on screen. Fix: add one "click the first chip, then the last chip" line.
3. **`?tab=scenes&scene=bench&lesson=4`, What an image is (text).** "which LO puts the image exactly on a second carrier at 2200 MHz?" No second carrier is on screen, and Around carrier shows 100 MHz, which does not confirm the answer. Fix: "Check that the Frequency plan and image box shows Image 2200."
4. **`?tab=site&lesson=6`, Two cells make an in-band product (card and shaded words).** "remove either card to check" names no location and is unshaded. It also doesn't say how to get the card back. Fix: name and shade the Interferers section, and mention Restore lesson settings.
5. **`?lesson=10`, The 3:1 slope (text).** "The 1:1 dashed line runs under the tone lines and shows only near IP3" uses "1:1" unexplained and sits in Do. Fix: move it to What's happening as "the dashed line for the tones, which rises 1 dB per 1 dB".
6. **`?lesson=14`, Inside an LNB (text).** The opening compares this LNB with a Ku-band scene and a later 2450 MHz LO before the learner has clicked anything. Fix: move both comparisons to What you'll see.
7. **`?tab=site&lesson=1`, A clean site (text).** "about 75 dB below N" comes without saying that the columns C, N and I are carrier, noise and interference. Fix: spell them out once.
8. **`?tab=site&lesson=3`, The filter in place (text).** "a rise that already includes the filter's 0.5 dB loss" is hard to parse. Fix: "The filter's 0.5 dB loss causes the whole rise."

## Coverage

- **Learn:** 16 of 16 done live. Step 1 used real keystrokes. The others used scripted control changes and clicks.
- **Scenes, including Bench:** 28 of 28 opened live, and 21 have a Do. I completed 18.
  - Not completed: Bench 2's last pick, Bench 6's hover and Bench 11's dot search. Those I judged from the source and screenshots.
  - Bench 1's LO changes were done live, but not its hover.
- **C-band site:** 7 of 7 done live.
- **Shaded words:** I clicked every one shaded on opening in all 7 site steps, Learn 10 and 11, and Bench 3, 10 and 11, and all landed on the right element. Elsewhere I checked the target names only.
- **Not checked:** phone width, hover previews and edge glow, outline clearing, and whether the preview build is exactly e35edb9. The text I saw matched the source.
- **Browser rule:** two of my headless runs overlapped twice by mistake, and no other process was touched. The first overlap shared one port, so part of steps 9 to 13 may have run in the earlier browser. Its results were consistent. One idle browser of mine had to be closed through its debug port, not the helper. None remain open.

## Clean steps

- **Learn:** 4, 5, 7, 8, 9, 12, 15. Steps 2, 3, 6 and 13 are clean apart from the Enter note.
- **Scenes:** Bench 1, 2, 3, 5, 6, 7, 8, 9, 12; Satellite downlink 1; Ground downlink 2 and 4.
- **C-band site:** 4, 5, 7.
