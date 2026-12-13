# Clarity review: Field Troubleshooter

Version reviewed: commit fb4e2b3. Preview: https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/

**Counts: Critical 0, Important 4, Minor 10**

**Verdict.** A learner can finish all six Learn steps and all seven tickets. The numbers match the screen, and the recovery messages after a wrong diagnosis are clear. The main problems are that ticket 5's text hands over the answer, step 6 teaches the report and the escalation thinly, and step 3 packs its one new idea into a single hard sentence. Every shaded word I clicked pointed at the right thing, and the shading gives no ticket away.

## Critical

None.

## Important

**1. Ticket 5, A C-band site that will not lock** (text)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/?tab=tickets&lesson=5
- **Quote:** "Frequency and symbol rate match the work order … Total carrier power … is healthy … Spectrum inverted, in the Modem box, sets the spectral sense."
- **Problem:** The text clears checks 1, 2 and 3, then names the one control to change. The learner can solve the ticket without comparing the LO with the RF. The last sentence seems to be there because "spectral sense" and Spectrum inverted are never explained in Learn. Step 4 only says the check "passed too".
- **Fix:** In Learn 4, say what spectral sense means and that Spectrum inverted sets it. Then cut ticket 5 to the symptom: "This C-band carrier shows on the analyzer, but the modem has never locked."

**2. Learn 6, Write the report** (text)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/?lesson=6
- **Quote:** "replace 'this morning' … with a UTC date and time, such as 2026-03-14 09:20."
- **Problem:** Nothing on the page says when the interference began, so the learner copies the sample or makes up a time. That is the wrong habit in a step about accurate evidence.
- **Fix:** Put the fact in What's happening, for example "The first capture shows the interference at 09:20 UTC on 14 March 2026", and ask the learner to enter that time.

**3. Learn 6, Write the report** (text)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/?lesson=6
- **Quote:** "What to do, in order, is the escalation."
- **Problem:** This step introduces escalation, but the sentence only renames the list. It doesn't say what escalation means. The list starts below the visible area on desktop, and neither the Do nor What you'll see sends the learner there.
- **Fix:** "Escalation means passing a fault you cannot fix to the next team. What to do, in order, lists who to involve and when." Then ask for one action that uses the list, such as finding who to call before the satellite operator.

**4. Learn 3, The next check: frequency and the search range** (text)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/?lesson=3
- **Quote:** "The modem searches only the shaded band around the dashed line, the search range, ±1.0 MHz, a quarter of the 4 Msym/s the modem was told, in this model."
- **Problem:** The step's new idea arrives as four stacked phrases. The 4 Msym/s refers to the Symbol rate setting, which is hidden until step 4. The same band is also called "search range", "search band" and, in the legend, "Where the modem is searching".
- **Fix:** Split the sentence: "The shaded band is the search range, the only frequencies where the modem looks for a carrier. Here it reaches 1.0 MHz each side of the dashed line. In this model, that is a quarter of the symbol rate set in the modem, 4 Msym/s." Use one name throughout.

## Minor

**1. Ticket 3, The modem worked until the LNB was replaced** (text)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/?tab=tickets&lesson=3
- **Quote:** "Compare the carrier on the analyzer with the shaded search band."
- **Problem:** Only the Frequency check uses the shaded band, so the Do names the failing check.
- **Fix:** "Work the checks in order, and choose Your diagnosis before each fix."

**2. Ticket 3, checklist item 2** (text)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/?tab=tickets&lesson=3
- **Quote:** "Is the carrier's center in the shaded band? Is Receive frequency the difference of the RF and the LNB LO?"
- **Problem:** Here the first answer is no and the second is yes (12500 − 10750 = 1750), so the check seems to pass and fail at once.
- **Fix:** Add "If the two disagree, trust the analyzer."

**3. Ticket 2, Carrier is on the analyzer, modem is searching** (text)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/?tab=tickets&lesson=2
- **Quote:** "L-band is RF minus LO."
- **Problem:** This is stated as a general rule, but tickets 5 and 7 need LO minus RF.
- **Fix:** "Here the LO is below the RF, so L-band is RF minus LO."

**4. Tickets 2, 4 and 5 have no Do** (text)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/?tab=tickets&lesson=4
- **Problem:** The card only describes the fault. A learner who fixes ticket 4 before choosing a diagnosis gets a lock that doesn't count and must restart. Only ticket 1's card and the small label on Your diagnosis warn of this.
- **Fix:** Give every ticket the same short Do, as in finding 1 above.

**5. Solved tickets 3, 4, 6 and 7** (card and shaded words)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/?tab=tickets&lesson=6
- **Problem:** After the answer, these names stay unshaded although they are on screen:
  - Carrier center and Receive frequency in ticket 3;
  - −3 dB width in ticket 4;
  - Total carrier power and Es/N0 in ticket 6;
  - "shaded band" in ticket 7.

  Ticket 6's solved card has no shaded word at all.
- **Fix:** Once a ticket is solved, allow shading for every row the text names.

**6. Learn 5, Settings right, data failing** (text)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/?lesson=5
- **Quotes:** "the noise floor on the analyzer about 1 dB, so Es/N0, in the same box" and "so the link is not Marginal".
- **Problem:** "The same box" reads as the analyzer, but Es/N0 is in the What you can measure box. This modem also never shows a Marginal state.
- **Fix:** Name the box. Write "at least 1 dB of margin, the reserve earlier labs called Locked rather than Marginal", or drop the clause.

**7. Learn 4, Measure, do not trust the paperwork** (text)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/?lesson=4
- **Quote:** "Ideal threshold, the Link Budget Lab's Needed, reads 6.6 dB for 8PSK 2/3, the Detected MODCOD read from the PLHEADER, so…"
- **Problem:** "Needed" reads like a stray verb, and the sentence carries four facts.
- **Fix:** "Ideal threshold is the Es/N0 this MODCOD needs, called Needed in the Link Budget Lab. It reads 6.6 dB, so the link has 5.4 dB of margin."

**8. Learn 2, Test the cause, front of the chain first** (text)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/?lesson=2
- **Quote:** "takes DC up the coax from the modem, as the LNA on the Station tab of the Spectrum Analyzer Lab took DC up the LNA's receive cable."
- **Problem:** The long comparison hides the point that the modem powers the LNB.
- **Fix:** "The modem powers the LNB by sending DC up the same coax that brings the signal down. The LNA in the Spectrum Analyzer Lab was powered the same way."

**9. Learn 6, the report's fields and the Interference report tab** (text)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/?lesson=6
- **Quote:** "The Report details box holds what the site's captures and the NOC found."
- **Problem:** The box shows 3 of the 18 fields, while the rest appear only in the Report box. Nothing tells the learner that the full blank form is on the Interference report tab.
- **Fix:** "The Report box shows the whole report. Report details shows three of its fields." End with a pointer to the Interference report tab.

**10. Learn 3, punctuation after a shaded word** (card and shaded words)
https://text-card-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/?lesson=3
- **Problem:** At 1440 px wide, the comma after "dashed line" starts the next line on its own: ", the search range".
- **Fix:** Keep punctuation on the same line as the shaded word before it.

## What was checked

**Live:**
- **Learn 1 to 6:** all completed at 1440 × 900, with the shaded words in each opening text clicked at 1280 × 800. I also tried wrong, empty and late diagnoses, an out-of-range frequency, and wrong report entries.
- **Tickets 1 to 7:** all solved.
  - Wrong diagnoses: Symbol rate in ticket 3 and Frequency in ticket 4.
  - Other mistakes: an empty diagnosis in ticket 4, slower MODCODs in ticket 6, and fixes out of order in ticket 7.
  - The hint was opened in ticket 7.
- **Interference report:** filled in once, with GHz, L-band and "6 MHz" entries rejected correctly. Started just now worked. Copy was blocked in the headless browser, so only its fallback message was seen.
- **Phone width (390 px):** ticket 3 and Learn 6 were viewed, not worked.

**Read only, or not checked:**
- Values were entered by script, not by physical key presses.
- The hover preview and edge glow were only read in the code.
- Shaded words in tickets, and those that appear only in What you'll see, were checked by reading, not clicked.
- Fill fictional example and Clear were not pressed.

## Clean

- Learn 1.
- Ticket 1.
- Ticket 7, apart from the unshaded "shaded band" once solved.
- The Interference report tab: its form, error messages and What to do, in order.
