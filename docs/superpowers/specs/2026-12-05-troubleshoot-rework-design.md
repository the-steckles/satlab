# Field Troubleshooter: part 3 rework design

Status: approved by the stand-in, 2026-12-05, with the review's fixes edited in (marked "Review ruling" and "Review fix". The review is in `.superpowers/sdd/troubleshoot-brainstorm.md`). Answers marked "stand-in" come from the stand-in's brainstorm (`.superpowers/sdd/troubleshoot-brainstorm.md`). Calls marked "my call" are the drafter's, mostly where the brainstorm met the code or the model. It follows the umbrella design, `2026-12-03-part3-audience-rework-design.md`, and copies the shape of the DVB-S2 design, `2026-12-05-dvbs2-rework-design.md`, including what the Interference and DVB-S2 builds learned: the 1280×800 fit measured with What happened open, with every named element ending at 785 px or less; per-step hide lists pinned in a test; the Restart note's trigger; live branches that are true in every reachable state, including the one-decimal display; a single answer for every Do; no step that passes on arrival or on leftover state; and every number pinned to the model. Every number below was run through `troubleshoot/src/model.js` (`modemState`, `analyzerLevels`, `bestModcod`, `buildReport`, `captureRangeMHz`) and `lib/modcods.js` on 2026-12-05 with scratch scripts, and is quoted as the screen shows it, to one decimal. Where the brainstorm and the model disagree, the model wins, and "Corrections to the brainstorm" lists each case.

## Intent

The Field Troubleshooter is the capstone, the lab after DVB-S2. A learner arrives knowing every piece the tickets use: the analyzer, the noise floor, channel power and the −3 dB width (lab 1), the LNB, the LO, L-band and spectral inversion (Mixer), Es/N0, MODCOD, FEC, margin and throughput (Link Budget), rain and the interference path (Interference), the PLHEADER and the split between demod lock and FEC (DVB-S2). What the learner lacks is a method.

Today the page opens straight on seven tickets beside the full modem, with no ramp. The tickets assume the method: read the symptom, work the checks in signal-flow order, choose a cause before changing anything, test the cause, and report what the site cannot fix. Several texts lean on ideas no lab teaches (stream and scrambling settings, frame size and pilots, a 10 MHz reference, a locked LO reference). The analyzer's scale changes from ticket to ticket, and the throughput figures ignore framing.

This rework adds a short Learn tab that walks one broken fictional site through the method, one fault at a time, and ends where the tickets make sense: every Modem box row, every analyzer mark, the diagnosis rule and the report have had their step. It keeps all seven tickets and the interference report as tool tabs, rewrites the texts that use untaught ideas, and fixes both known bugs.

## Goals

- A Learn tab first: a 6-step ramp on one site, Training Site L, from "the modem has never locked" to a report the satellite operator can act on.
- Today's two modes stay whole as the Tickets and Interference report tabs.
- The Field Troubleshooter joins the concept walk. Every new concept is introduced before use, and every earlier concept it uses was introduced in an earlier lab.
- Learn runs on the real controls, through the shared `lib/learn.js`.
- Both roadmap bugs are fixed: the analyzer scale changing between tickets, and throughput that ignores framing overhead (for this lab).

## Non-goals

- New simulation, except Learn's two model-data signals (the clear-sky and rain versions of Training Site L) and Learn's report values. The additions are the tabs and the address module, Learn's own state, the `data-row` hooks, the Learn layout, the fixed analyzer scale, the framed throughput, the per-fault diagnosis rule and the text rewrites.
- Clearing the "Still in work" flag (owner item 4).
- Moving the other labs to framed throughput (owner item 2).
- A new ticket. No ticket practises a weak level with the LNB powered, and adding one is a new feature.
- Showing interference under a carrier in the modem view. `analyzerLevels` draws the carrier at Es/N0 above the noise floor, so a lower Es/N0 always draws a lower carrier, which is rain's picture. Step 6 says "suppose" instead (owner item 7).

## Anti-goals

- A Learn step that shows a control, row, button or mark the learner hasn't been told about.
- A step that passes on arrival, on state left over from an earlier step or tab, or without the learner doing the thing it teaches, including by changing a different shown control.
- A step or ticket that passes on a cause chosen after the fix.
- Anything a learner does in Learn leaking into Tickets or the report, or the reverse, including typed report text.
- A number in the text that the model does not give, or a text or check that reads a drawn pixel, a clock or a random value.
- A live sentence that is false in any state the shown controls can reach.
- A Do with more than one right answer.
- An inbound link that stops opening something sensible.

## Constraints

- **Fictional sites and satellites.** Training Site L and its numbers are made up, like the tickets' sites. The report example stays "SatLab-1 (fictional), TP 7". No real satellite, operator, channel or location appears in Learn or the tickets.
- **The safety limits.** The Troubleshooter is not one of the two limited labs, but its report touches interference, so it keeps their spirit: the report and the escalation teach detection and reporting, the last escalation step tells the learner not to transmit anything to counter interference, and Learn step 6 adds that unauthorized transmission to a satellite is illegal. No transmit control, IQ output or bitstream is added. The report fields stay in the browser tab and are never sent, as the page's note says.
- **"Still in work" stays.** `inWork: true` in `lib/suite.js`, the banner it draws on every tab including Learn, the root `index.html` badge, the README line and the roadmap's "Live, still in work" stay until the owner clears them.
- **No finished lab's numbers change.** `throughputMbps` stays as Link Budget teaches it. The three in-repo links into this lab change their hrefs, each with its test, and owner item 1 says so.
- **Learner text rules**, on rendered text, in every live branch: no semicolons; "the noise floor" only for the analyzer screen; every element located by naming its box ("Receive frequency, in the Modem box"); nouns repeated instead of "it", "its" or "they"; each part at most 600 characters, and What's happening plus Do at most 700. `learnerTextFaults` runs over Learn, the tickets, the checklist, the notes, the report labels and the escalation list.
- Stack and phone width as the umbrella states.

## Approaches considered

**Tabs (stand-in):**
- **`Learn | Tickets | Interference report` (chosen).** Today's two modes become the two tool tabs, whole. "Tickets" is what the umbrella calls them, the box is already headed "Trouble ticket", and `lib/learn.js` builds "Open the Tickets tab" from the id. "Interference report" keeps its label, because "Report" alone would not say what kind.
- An Experiments tab, as the other labs have. Rejected: the tickets are already the guided practice, each with a story and a solved note, so a second tool tab would repeat them.
- Fake simplified controls in Learn. Rejected for Peaker's reason: the learner would relearn the controls.

**Hiding in Learn (stand-in, the Mixer, Link Budget, Interference and DVB-S2 pattern):** each element gets a `data-row` name, and `body[data-tab=learn] [data-row]:not(.shown)` hides it. A step's `show` list adds to everything earlier steps showed, and a step-level `hide` list removes rows for that step only.

**Learn's state (stand-in):**
- **Its own (chosen).** `S.learn` holds Learn's signal, modem settings, diagnosis, the diagnosis freeze, the step's seen events and Learn's report values. Tickets keep today's `S`.
- One shared state, as today. Rejected: a diagnosis, a freeze or typed report text would leak between tabs.

**Diagnosis rule (my call, from the shortcut review):**
- **The diagnosis must name each fault at the moment that fault clears (chosen).** For a ticket with one fault this is today's rule exactly. For ticket 7 it is the only rule that matches the story's "choose the diagnosis before each fix" (Correction 3).
- Today's rule, the diagnosis at lock against the first fault. Rejected: a learner who follows the rewritten ticket 7 story fails, and a learner who fixes first and diagnoses afterwards passes.

## Decided

### Tabs and addresses (stand-in)

- **Tickets** is today's "Carrier won’t lock" view: the seven tickets in today's order, Back and Next, the diagnosis list, Restart this ticket, Show which check fails, the request box and the solved count.
- **Interference report** is today's report view, unchanged: the fields, Started just now, Fill fictional example with its confirm, Clear, Copy report with its fallback, and Who to call, in order.
- `?tab=learn|tickets|report` picks the tab. A `tab` always wins.
- No address opens Learn at step 1.
- `?lesson=N` or `?lesson=<id>` alone opens Learn step N, as in the six reworked labs. An unknown step opens step 1. Step ids: `symptom`, `power`, `frequency`, `symbolrate`, `quality`, `report`.
- `?tab=tickets&lesson=N` opens ticket N. Tickets write that address on every ticket change: today `writeLesson(i)` drops any `tab`, so it becomes `writeLesson(i, { tab: 'tickets' })`.
- `?tab=report` opens the report. The report tab writes it, as Interference's `writeTab` does.
- Learn writes `?lesson=N` through `lib/learn.js`.
- A new `troubleshoot/src/address.js`, a copy of DVB-S2's `startFromSearch` with `TABS = ['learn', 'tickets', 'report']` (the report takes no lesson), and its test.

**Old links.** A repo-wide search for `/troubleshoot/` finds:

| Link | Today | After |
|---|---|---|
| `index.html` tool card, `lib/suite.js` LABS and next-lab link, `README.md`: `/troubleshoot/` | ticket 1 | Learn step 1 |
| `mixers/src/lessons.js:101`, Mixer Bench experiment 12: `/troubleshoot/?lesson=5` ("Practice this fault") | ticket 5, the C-band inversion | `/troubleshoot/?tab=tickets&lesson=5`. `mixers/test/lessons.test.js:88` pins it and changes with it |
| `dvbs2/src/lessons.js:79`, DVB-S2 experiment 5: `/troubleshoot/?lesson=6` ("Practice this fault") | ticket 6, the storm | `/troubleshoot/?tab=tickets&lesson=6`. `dvbs2/test/address.test.js:21` and `dvbs2/test/lessons.test.js:31` pin it and change with it |
| `interference/src/lessons.js:150`, Interference experiment 18: `/troubleshoot/` ("Build a report") | ticket 1, not a report | `/troubleshoot/?tab=report`, what the link text promises. `interference/test/lessons.test.js:25` changes with it |
| An outside bookmark to `/troubleshoot/?lesson=N` | ticket N | Learn step N for N up to 6, else step 1 (owner item 1) |

The in-repo links go to the ticket, not a Learn step, for the Interference reason: a ticket stands on its own, and "Practice this fault" means a ticket. A Troubleshooter test reads the three files as text and checks each link opens the ticket or tab its text names. Plans and briefs under `docs/` and `.superpowers/` name the old links too. They are history and are not edited.

### State (stand-in)

- `S.learn` holds Learn's signal, modem settings, diagnosis, freeze (`diagnosisFrozen`, declared, not set on the fly), seen events and report values. Tickets keep today's `S`: ticket, settings, diagnosis, freeze, hint, solved set, plus the new per-fault record (`cleared`, below).
- Every tab resumes as left. The report inputs are shared DOM between Learn step 6 and the report tab, so the page saves the report tab's values when the learner leaves that tab and puts them back on return, and Learn writes its own values in while step 6 shows. Losing typed text on a tab click would be data loss, so resuming is the rule here (the DVB-S2 rule, not the Interference reset, owner item 9).
- Nothing crosses between the tabs: not the settings, the diagnosis, the freeze, the solved set, the spotlight, the field values or the address.
- **Learn's base** is Training Site L in clear sky, with the modem as the old template left it: LNB power off, Receive frequency 1350 MHz, Symbol rate 4 Msym/s, 8PSK 2/3, Spectrum inverted off, the diagnosis empty and not frozen, no seen events. Every step's setup is the base plus the step's own changes (the Link Budget `fullSetup` rule), so every number the text quotes holds on arrival, and no step inherits a freeze, a diagnosis or an event from the step before. Restart returns to the setup through `mountLearn`'s snapshot, which holds all of `S.learn`, report values included.

### Scenario (stand-in, checked against the model)

A fictional Ku-band receive site. Carrier RF 12100 MHz, LNB LO 10600 MHz, so L-band 1500 MHz, not inverted. 6 Msym/s, 8PSK 2/3, Es/N0 12.0 dB in clear sky, the site's noise floor −79 dBm in the 100 kHz RBW. The modem was set up from a template made for a site whose LNB has a 10750 MHz LO (12100 − 10750 = 1350 MHz), with a symbol rate of 4 Msym/s from an old work order, and LNB power left off. Three faults, found one at a time.

The modem has no margin row. Where a text states a margin, it is the difference of the Es/N0 and Ideal threshold rows as the screen shows them, each to one decimal. For every value below, that difference and the model's margin round to the same tenth.

| Quantity | Value from the model |
|---|---|
| Arrival (power off, 1350 MHz, 4 Msym/s) | No signal, failing LNB power and signal level. Carrier center "no carrier", −3 dB width and Total carrier power "–" |
| LNB power on | Searching, failing Frequency. Total carrier power −49.2 dBm (−49.22), far above the −75 dBm minimum. Drawn noise floor about −87 dBm unpowered, about −79 dBm powered (the 8 dB in `main.js`, ±1.1 dB ripple). Search band ±1.0 MHz round 1350 (a quarter of 4). Span 1346 to 1509.6 MHz |
| Receive frequency, at 4 Msym/s | 1499.0 to 1501.0 passes Frequency, 1498.9 and 1501.1 do not. Then Searching, failing Symbol rate. Span 1490.4 to 1509.6 MHz for every passing entry |
| Symbol rate | 5.94 to 6.06 Msym/s locks, 5.93 and 6.07 do not (1% tolerance). Search band ±1.5 MHz for every locking entry, to one decimal |
| Locked, clear sky | Es/N0 12.0 dB, Ideal threshold 6.6 dB, 5.4 dB of margin (model 5.38). −3 dB width 6.0 MHz. Peak −67.0 dBm |
| Rain (step 5): Es/N0 6.0 dB, noise floor −78 dBm | Demod locked, FEC failing on 8PSK 2/3. Total carrier power −54.2 dBm, 5.0 dB under clear sky. Peak −72.0 dBm, noise floor −78.0 against −79.0 |
| Rain, each MODCOD (reading difference, model margin) | QPSK 1/2 Locked, 5.0 (5.00). QPSK 3/4 (4.0 dB) Locked, 2.0 (1.97). 8PSK 2/3 −0.6 (−0.62), 8PSK 3/4 −1.9 (−1.91), 16APSK 3/4 −4.2 (−4.21), 32APSK 3/4 −6.7 (−6.73), all Demod locked, FEC failing. `bestModcod(6, 6)` is QPSK 3/4 |
| Framed throughput at 6 Msym/s | QPSK 1/2 5.9, QPSK 3/4 8.9, 8PSK 2/3 11.9 Mbit/s (plain formula 6.0, 9.0, 12.0) |
| Step 6 report as set up | missing none, invalid Interference start time (UTC), warning "That frequency looks like L-band…" |
| Step 6 report with 12100 and a valid UTC time | missing none, invalid none, no warning |

**The tickets, unchanged in the model:**

| # | First fault | Total carrier power | Span on arrival | Today's scale |
|---|---|---|---|---|
| 1 | power | −48.0 dBm | 1742 to 1758 MHz | −50 to −100 dBm |
| 2 | frequency | −48.0 | 1245 to 1758 (513 MHz) | −50 to −100 |
| 3 | frequency (carrier at 1751.5, search ±0.5) | −52.0 | 1748 to 1754.7 | −50 to −100 |
| 4 | symbolRate (7.5 against 5) | −46.2 | 1738 to 1762 | −50 to −100 |
| 5 | inversion | −48.0 | 1192 to 1208 | −50 to −100 |
| 6 | quality (16APSK 3/4 at 9.5 dB, −0.7) | −51.5 | 1742 to 1758 | **−60 to −90** |
| 7 | frequency, then inversion | −48.0 | 1095 to 1208 (113 MHz) | −50 to −100 |

Ticket 6 at 9.5 dB: QPSK 1/2 8.5, QPSK 3/4 5.5, 8PSK 2/3 2.9, 8PSK 3/4 1.6 (all Locked), 16APSK 3/4 −0.7, 32APSK 3/4 −3.2. Best 8PSK 3/4.

### Corrections to the brainstorm (my call, from the model and the code)

1. **Ticket 6's Mbit/s are not in the solved note.** The solved note (`fixed`) quotes no rate. The numbers appear in the live "Locked, but this gives up throughput" line, which quotes the best MODCOD against the one sent. Framed, at 5 Msym/s: 8PSK 3/4 reads 11.1 Mbit/s (today 11.3) against 8PSK 2/3 9.9 (10.0), QPSK 3/4 7.4 (7.5) or QPSK 1/2 4.9 (5.0). The ranking is unchanged, so `bestModcod` picks the same MODCOD for every ticket.
2. **Ticket 6's rewrite, "at a good Es/N0, FEC failing points elsewhere, such as a second signal underneath", is false against the DVB-S2 model.** There, an overlay lowers Es/(N+I) and MER, and the level barely moves (+0.5 dB at the outage). What tells rain from an overlay is the level: rain lowers Total carrier power (ticket 6 reads −51.5 dBm against −48.0 at the clear-sky tickets) and lifts the noise floor, while a second signal under the carrier lowers Es/N0 with Total carrier power nearly unchanged. The solved note says that instead (sample below). "Stream or scrambling mismatch" still goes, because no lab teaches it.
3. **Ticket 7's rewritten story contradicts the solved rule, and the rule has a shortcut.** The story asks the learner to choose the diagnosis before each fix, but `renderModem` solves only when the diagnosis at lock equals the first fault, Frequency. A learner who chooses Spectral sense before the second fix, as told, gets "that diagnosis is not what stopped this modem first". The same rule lets a learner fix the frequency with no diagnosis, see the next fault, then choose Frequency and fix the spectral sense, and pass on a cause chosen after its fix. Fixed by the per-fault rule under "Tickets".
4. **Step 2's check, LNB power on, passes with the diagnosis changed.** The diagnosis list shows from step 1, so a learner can choose Frequency and then tick LNB power: the step passes and its What happened says the chosen cause was tested. Step 2's check adds "Your diagnosis reads LNB power and signal level", with a live line when it does not.
5. **Step 3 cannot reach Locked.** Symbol rate shows from step 4, and every step has its own setup, so Back and the address apply step 3's setup with 4 Msym/s. The brainstorm's step 3 branch for Locked and its grid item "a symbol rate set before the frequency" are dropped. Unreachable branches are dead text.
6. **Step 4's What happened quotes rows that show only from step 5.** Es/N0, Detected MODCOD and Ideal threshold (`mEs`, `mModcod`, `mNeed`) move to step 4's show list. Step 4's What's happening says the three rows read "needs demod lock" until the demodulator locks.
7. **Step 6's setup names the wrong site.** The fictional example's Receive location is "Training Site A" and Sites affected "Sites A and B both affected", but Learn's site is Training Site L. Learn's report values take the example with Receive location "Training Site L", Sites affected "Site L and one other site both affected", Downlink RF center 1500 and start time "this morning".
8. **Step 6 shows `siteBox`, which sits in the modem view, while step 6 shows only the report view.** The brainstorm says both. `siteBox` leaves step 6's list, and step 6's Do gives the Carrier RF, 12100 MHz, as the value the Site record box gave at step 3.
9. **Step 6's What happened quotes a reading.** "The note reads 'All required fields are filled in.'" is the note's state, and a learner can empty a field after passing. That sentence is live: it quotes the note when the note names no problem, and otherwise names the field to fix. The brainstorm said step 6 quotes none.
10. **The framing overhead is not "the PLHEADER and the BCH check bits".** The formula's 80 bits are a short header on each frame's data, and the BCH check bits are the gap between the LDPC block and Kbch. For QPSK 3/4 the three parts take 0.84% in all, and across the six MODCODs 0.84 to 1.25%. Step 5 names all three, as "the PLHEADER, the BCH check bits and a short header on each frame", and keeps "about 1%".

Every other number in the brainstorm holds on the model, including the arrival states, −49.2 and −54.2 dBm, the 1499.0 to 1501.0 and 5.94 to 6.06 windows, the 163.6 and 19.2 MHz spans, the six rain margins, the six framed efficiencies (0.989, 1.487, 1.981, 2.228, 2.967, 3.703 bits per symbol), every ticket's first fault and today's two scales.

**Also fixed (writing rules, not the model):**
- The brainstorm shows Carrier center and Total carrier power from step 1, but step 1's text names neither. Step 1's What's happening names Carrier center (no carrier) as part of the symptom, and Total carrier power moves to step 2, where the row first has a reading and step 2's text quotes it.
- Carrier center reads 1500 MHz from step 2, so step 3's answer can be copied instead of worked out. The analyzer shows the carrier there too, so hiding the row would not close the path. Step 3 makes the cross-check the lesson instead: work out RF minus LO from the Site record box, check the result against Carrier center, and the What happened says that when the two disagree, as in ticket 3, the measurement wins.
- `ESCALATION` says "They can confirm" and "Do not transmit anything to counter it", and `CHECKS` says "Its −3 dB width". Each takes the noun.

### Shortcut review (my call)

Every Learn check and every ticket was run against the shown controls for a pass by another route:

| Where | Route | Closed by |
|---|---|---|
| Step 1 | a pick passes with no test | Step 1's one action is reading the symptom, so the pick is the step. The pick is tested at step 2, whose check now holds the diagnosis (Correction 4). Every wrong pick gets its own live line saying why that check cannot be first |
| Step 2 | tick LNB power with another cause chosen | Correction 4 |
| Steps 3 to 5 | fix first, choose the cause after | The event records only at the moment the check clears with Your diagnosis reading that check (Review ruling 1). A fix made first leaves no event, so the step waits, and a live line asks for Restart step (owner item 6) |
| Steps 2 to 5 | choose the right check, switch to another, then fix | the same rule: the diagnosis at the moment of clearing counts, not an earlier choice (Review ruling 1) |
| Steps 2 to 5, tickets | turn LNB power off while a later check fails, so that check seems to clear | moving to an earlier check clears nothing (Review ruling 1) |
| Step 3 | widen the search band with the symbol rate | Symbol rate is hidden at step 3, and passing 150 MHz would take 600 Msym/s (the input stops at 60) |
| Step 3 | copy Carrier center | the cross-check is the lesson (Also fixed) |
| Step 4 | lock on another symbol rate | only 5.94 to 6.06 locks |
| Step 5 | lock on QPSK 1/2 | Locked, but the check waits for QPSK 3/4, with a live line |
| Step 5 | a MODCOD sent before the diagnosis | a lock freezes an empty diagnosis, and the live line asks for Restart step |
| Step 6 | Fill fictional example passes at once | the button is hidden in Learn |
| Step 6 | empty the start field | missing is not empty, so the step waits |
| Every step | pass on arrival, or on state from the step before | every setup sets the whole of `S.learn`, and a test runs every `done` on its setup view with nothing seen |
| Tickets | fix first, diagnose after (ticket 7) | the per-fault rule (Correction 3) |
| Ticket 7 | tick Spectrum inverted before the modem reports Spectral sense, then fix the frequency | every fault in `faultsOf` must clear under its own diagnosis, so the spectral sense never clears and the ticket is not solved (Review ruling 2). The solved note says fixing the frequency revealed the spectral sense, which is false on this path |
| Tickets | Show which check fails | expert behaviour, kept in Tickets and hidden in Learn |

### Learn steps (stand-in, 6, with the corrections)

Each step has What's happening, Do and What happened, and passes only when the screen shows the result. "Shows" lists what the step adds to everything earlier steps showed. Names are the `data-row` names under "Show rules". Every number is the model's, as the scenario table gives it. The text column summarizes all three parts, and the builder writes each to the writing standard, checked against the screen.

| # | Step | Setup | Shows | What the learner does, and the text | Check | Introduces / uses |
|---|---|---|---|---|---|---|
| 1 | **Read the symptom** (`symptom`) | base | `modemBox` with `modemState` and `diagnosis`, `checkBox` (the list only), `specBox` (canvas and legend), `measureBox` with `mCenter` | What's happening: a new site has never locked. The method starts with the symptom, the state at the top of the Modem box, and names the four states: No signal (nothing reaches the modem above the modem's minimum level), Searching (a carrier arrives but a setting does not match), Demod locked, FEC failing (DVB-S2's split) and Locked. The Work the checks in this order box lists the checks from the dish end to the decoder. Carrier center, in the What you can measure box, reads no carrier. The analyzer shows only the noise floor, and step 3 explains the shaded band. Do: choose, in Your diagnosis, the check that No signal points to. A wrong pick gets that check's own line (for example "Frequency cannot be first: with No signal, no carrier reaches the modem, so no setting can matter yet"). What happened: No signal points to the front of the chain. Choosing the cause before touching anything is the habit, because the next change then tests that cause. | Your diagnosis reads LNB power and signal level. | `troubleshooting-method` / `lock-state`, `acquisition`, `fec`, `plheader`, `carrier`, `noise-floor`, `spectrum` |
| 2 | **Test the cause, front of the chain first** (`power`) | base, diagnosis LNB power | `lnbPower`, `specNote`, `mLevel` | What's happening: the LNB, at the dish, takes DC up the coax from the modem, as the Station's LNA took DC up the LNA's receive cable in lab 1. The analyzer taps the same line through a DC block. Do: tick LNB power on, in the Modem box, and watch the noise floor on the analyzer. What happened: the noise floor rose about 8 dB, from about −87 to about −79 dBm, because the powered LNB's gain lifts the LNB's own noise above the analyzer's, a quick sign the LNB has power. A carrier appeared, and Total carrier power reads −49.2 dBm, far above the −75 dBm minimum the checklist gives. The level check passes, and the Modem box now reads Searching: fixing the first fault showed the next one. | LNB power is on, and the power check cleared while Your diagnosis read LNB power and signal level (Correction 4, Review ruling 1). | `lnb-power` / `lnb`, `lna`, `dc-block`, `gain`, `noise-floor`, `channel-power`, `power-db` |
| 3 | **The next check: frequency and the search range** (`frequency`) | base, LNB power on | `freqMHz`, `siteBox` (`sRf`, `sLo`, `siteNote`) | What's happening: Searching, and the checklist's next check is Frequency. The Site record box gives Carrier RF 12100 MHz and LNB LO 10600 MHz. The modem searches only near the frequency it is tuned to, the dashed line, across the shaded band: a quarter of the symbol rate the modem was told, 4 Msym/s, so ±1.0 MHz in this model. The carrier sits far outside the band. Do: Part 1, choose Frequency in Your diagnosis. Part 2, work out the L-band frequency from the Site record box, check the result against Carrier center, and type it into Receive frequency. What happened: 12100 − 10600 = 1500 MHz, and Carrier center agrees. When the two disagree, as after an LNB swap, the measurement wins. The analyzer zoomed in, because this view sets the span to show the carrier and the search band. The carrier sits inside the band, yet the Modem box still reads Searching, so the next check fails. The old 1350 MHz was right for a 10750 MHz LO: a copied template. | Frequency cleared while Your diagnosis read Frequency (a seen event, Review ruling 1), and Frequency now passes (the failing check is neither power nor frequency). | `search-range` / `l-band`, `lo`, `sum-difference`, `frequency-conversion`, `symbol-rate`, `center-frequency` |
| 4 | **Measure, do not trust the paperwork** (`symbolrate`) | base, LNB power on, 1500 MHz | `rsMsps`, `mWidth`, `mEs`, `mModcod`, `mNeed` (Correction 6) | What's happening: the carrier is in the band and the modem still searches. The next check is Symbol rate. The modem was set to 4 Msym/s from the work order. −3 dB width, in the What you can measure box, reads 6.0 MHz, and lab 1 showed the −3 dB width equals the symbol rate at any roll-off. Es/N0, Detected MODCOD and Ideal threshold read needs demod lock until the demodulator locks. Do: Part 1, choose Symbol rate in Your diagnosis. Part 2, set Symbol rate to the value the analyzer measures. What happened: Locked. Es/N0 reads 12.0 dB against an Ideal threshold of 6.6 dB for 8PSK 2/3, the MODCOD the modem read from the PLHEADER, so 5.4 dB of margin. The shaded band widened to ±1.5 MHz, a quarter of the new symbol rate. The work order was wrong: confirm the measured value with whoever transmits the carrier, and correct the order. | Symbol rate cleared while Your diagnosis read Symbol rate, and the modem reads Locked. | — / `symbol-rate`, `3db-bandwidth`, `roll-off`, `es-n0`, `modcod`, `link-margin`, `plheader` |
| 5 | **Settings right, data failing** (`quality`) | base with all three faults fixed (LNB power on, 1500 MHz, 6 Msym/s), rain signal (Es/N0 6.0 dB, noise floor −78 dBm) | `requestBox` (`requestModcod`, `sendRequest`, `requestNote`) | What's happening: weeks later, in heavy rain, the Modem box reads Demod locked, FEC failing. The earlier checks pass: Total carrier power reads −54.2 dBm, 5.0 dB under step 4 but far above −75, and the carrier sits inside the band. The noise floor rose about 1 dB: rain absorbs the carrier and the wet air adds noise. Es/N0 reads 6.0 dB, under the 6.6 dB that 8PSK 2/3 needs. Only the transmit side can change the MODCOD, so the Request to the transmit side box sends a request. Do: Part 1, choose Demod and FEC in Your diagnosis. Part 2, ask for the fastest MODCOD that leaves at least 1 dB of margin, and press Send request. What happened (sample below): QPSK 3/4, 2.0 dB of margin, 11.9 down to 8.9 Mbit/s, ask for 8PSK 2/3 back when the rain passes. | Demod and FEC cleared while Your diagnosis read Demod and FEC, and the modem reads Locked on QPSK 3/4. | — / `rain-fade`, `es-n0`, `modcod`, `fec`, `plheader`, `link-margin`, `throughput`, `lock-state`, `noise-floor`, `bch` |
| 6 | **Write the report** (`report`) | Learn's report values (Correction 7). Learn shows the report view in place of the modem view | `reportFields` (every field row, `f-start`, `f-frequency`), `useNow`, `reportText`, `reportMissing`, `escalation` | What's happening: when the cause is not at your site, the last part of the method is a report someone else can act on. Suppose that a week later this carrier fails in clear sky, and the NOC, the network operations center, finds another site fails too: the cause is on the satellite, as the Interference Lab showed, and the report goes to the satellite operator. The Report box shows the report as the operator will read it, and the note under the Report box lists what is wrong. Who to call, in order, is the escalation. Do: sample below. What happened: the operator does not know your LNB's LO, so an L-band frequency points to the wrong place. UTC lets the operator line up reports from sites in other time zones, and the capture span and RBW let the operator compare levels. Capture evidence before you change anything, and never transmit anything to counter interference: unauthorized transmission to a satellite is illegal. Live: the note now names no problem, or the field to fix (Correction 9). The closing shows "Open the Tickets tab". | Missing is empty, invalid is empty, and Downlink RF center is within 0.05 of 12100. | `noc`, `escalation` / `interference-path`, `geolocation`, `polarization`, `c-i`, `rbw`, `span`, `beacon`, `transponder`, `l-band` |

**No step passes on arrival.** Each check waits for a choice, a setting or a field its setup does not have, and a test runs every `done` on its setup view, with nothing seen, and expects false. Steps 3 to 5 start with the diagnosis empty and no seen event. Step 6's start time "this morning" is invalid on arrival.

**Checks pass only at what the text asks for, in any sensible order (stand-in, with the corrections):**
- Step 1 waits for the one right pick, in any order of wrong picks.
- **One clearing rule for steps 2 to 5 and the tickets (Review ruling 1).** A check clears when the failing check moves from that check to a later check in the checklist's order, or to none (Locked). Moving to an earlier check, as when LNB power is turned off, clears nothing. Steps 2 to 5 record a seen event when the step's check clears while Your diagnosis reads that check, as DVB-S2 step 10 records its hold. The check then waits for the state: LNB power on (2), Frequency passes (3), Locked (4), Locked on QPSK 3/4 (5). A fix made with no diagnosis, or with the diagnosis switched to another check after the right one was chosen, records nothing, so the step waits and its live line asks for Restart step (owner item 6). Undoing the fix, choosing, and fixing again records the event, which is the same as Restart step and is accepted.
- The diagnosis freezes at lock in Learn as in the tickets, so a lock reached before the choice leaves an empty, frozen list. The live line says so and names Restart step.
- Step 6 waits for no missing, no invalid and Downlink RF center within 0.05 of 12100, because the text names that value. Any valid UTC date and time passes, because the Do asks for the format, not a time.

**One answer per Do.** Step 1: one check. Step 2: one box. Step 3: 1500 MHz (1499.0 to 1501.0 accepted). Step 4: 6 Msym/s (5.94 to 6.06 accepted). Step 5: QPSK 3/4, the only MODCOD that is both Locked with 1 dB kept and the fastest. Step 6: 12100 MHz and a UTC date and time.

**Sample text (my call, each checked by `learnerTextFaults`, with no "it", "its" or "they", and counted).** These set the voice and the box naming.

- Step 1, What's happening (595 characters, Review fix: the shaded band is drawn from step 1, so step 1 names the band): "A new site has never locked. The method starts with the symptom, the state at the top of the Modem box, which reads No signal: nothing reaches the modem above the modem’s minimum level. Searching would mean a carrier arrives but a setting does not match. Demod locked, FEC failing means frames are found but data fails. Locked means data flows. The Work the checks in this order box, under the Modem box, lists the checks from the dish end to the decoder. In the What you can measure box, Carrier center reads no carrier. The analyzer shows only the noise floor. Step 3 explains the shaded band."
- Step 1, Do (79 characters, 674 with What's happening): "In Your diagnosis, in the Modem box, choose the check that No signal points to."
- Step 3, Do (331 characters): "Part 1: choose Frequency in Your diagnosis, in the Modem box, while the Modem box reads Searching. Part 2: work out the L-band frequency from the Carrier RF and the LNB LO in the Site record box, check the answer against Carrier center, in the What you can measure box, and type the answer into Receive frequency, in the Modem box."
- Step 3, the live line for a fix before a choice (144 characters): "The carrier now sits inside the shaded band, but no cause was chosen first. Press Restart step, choose the cause in Your diagnosis, then retune."
- Step 5, What happened (422 characters, "each frame’s data" so the learner does not read two headers on each frame): "The Modem box reads Locked on QPSK 3/4. QPSK 3/4 needs 4.0 dB, so the Es/N0 of 6.0 dB leaves 2.0 dB of margin. The data rate fell from about 11.9 to about 8.9 Mbit/s. 6 Msym/s × 2 bits × 3/4 is 9.0 Mbit/s, and the PLHEADER, the BCH check bits and a short header on each frame’s data take about 1%. QPSK 1/2 would also lock, but carries only about 5.9 Mbit/s. When the rain passes, ask the transmit side for 8PSK 2/3 again."
- Step 6, Do (357 characters, Started just now located by its box): "Correct the two problems the note under the Report box names. Part 1: type the start time into Interference start time (UTC), in the Report details box, as a UTC date and time such as 2026-03-14 09:20, or press Started just now, in the Report details box. Part 2: replace 1500 in Downlink RF center (MHz) with the Carrier RF from the Site record, 12100 MHz."
- Ticket 6, solved note (493 characters, Correction 2): "The demodulator reads the MODCOD from the PLHEADER, so the MODCOD is not set here. Es/N0 fell below the threshold of 16APSK 3/4, so FEC fails. Rain lowers Total carrier power and lifts the noise floor, as here. A second signal under the carrier, as in the DVB-S2 Overlay Lab, also lowers Es/N0, but Total carrier power barely moves. Ask the transmit side for a more robust MODCOD until the rain passes. Demod lock does not prove the right carrier, so check the service identity once FEC locks."
- Ticket 7, the locked line for a fault fixed under another diagnosis (201 characters): "Locked, but Spectral sense was fixed while Your diagnosis read Frequency. Choose the check the Modem box reports before each fix. Press Restart this ticket, in the Modem box, and work the checks again."

**Left out of Learn, for the tickets (stand-in):** spectral inversion (tickets 5 and 7), an LNB whose LO is off its label (ticket 3), Show which check fails, the request box on a denser MODCOD (ticket 6), two faults at once (ticket 7) and the solved count.

### Show rules (stand-in, checked against `index.html` and `main.js`)

**Hidden for all of Learn:** the ticket box (`lessonBox` with Back, Next and the position), Restart this ticket (`restart`), Show which check fails (`hint`), Spectrum inverted (`inverted`), Fill fictional example (`fillExample`), Clear (`clearReport`), Copy report (`copyReport`, with `copyNote`) and the mode buttons, replaced by the tab bar.

**How hiding works:**
- Each control's `<label>` takes its control id as `data-row` (`lnbPower`, `freqMHz`, `rsMsps`, `inverted`, `diagnosis`, `requestModcod`). The buttons take their ids.
- Each `dt`/`dd` pair takes the `dd`'s id on both halves: `mCenter`, `mWidth`, `mLevel`, `mEs`, `mModcod`, `mNeed`, `sRf`, `sLo`.
- `specNote`, `siteNote`, `requestNote` (with the request heading), the two legend items and each report field's label (`f-<id>`) take names. The sections take `modemBox`, `siteBox`, `specBox`, `measureBox`, `checkBox`, and in the report view `reportFields`, `reportText` (with `reportMissing`) and `escalation`.
- A section with nothing shown hides, by `section:not(.shown):not(:has(.shown))`.
- At step 6 every modem-view section has a step-level hide, so the modem view hides and the report view shows. Steps 1 to 5 show nothing in the report view.
- The Learn panel uses Interference's `lBody` markup (`lTitle`, `lWhat`, `lDo`, `lAfterBox`, `lAfter`, `lFoot`, `lRestart`, `lBack`, `lNext`). `#lessonBox` and `#lessonText` stay the Tickets box, so `mountSuite`'s `#lessonText` hook keeps working.

**Timing:** each row appears at the step that explains it, as in the step table. The search band is drawn from step 1, because the modem always searches, and step 1 names the band and points to step 3. Every legend item and note shows from the step that names it.

### Layout at 1280×800 (stand-in, measured in the browser)

**The rule:** whatever a step's text names must be in view without scrolling, with What happened open on the step's longest rendered text and the step passed. Every named element ends at 785 px or less. The controller measures every step in the browser, not by estimate (the Interference estimates were 20 to 140 px off).

- In Learn, the Learn panel sits in a 370 px right column outside both views, so the panel stays put when step 6 swaps the modem view for the report view.
- Steps 1 to 5: the modem view uses two columns beside the panel, left 280 px (the Modem box, then the checklist, then the Site record) and centre (the analyzer, then What you can measure). The checklist moves under the Modem box in Learn only, because under the Learn panel the checklist would fall below the fold.
- In Learn only, the analyzer canvas is shorter, about 240 px against 330, as Interference shrank its waterfall.
- Step 6: the report view uses two columns beside the panel, left 280 px (Report details, then Who to call) and centre (the Report box with the note under the Report box).
- Tickets and the report tab keep today's layout.

**What the builder measures,** each step passed, What happened open on its longest live text:

| Step | Bottom edge to measure |
|---|---|
| 1 | `modemState`, `diagnosis`, the checklist's last item, the analyzer with the legend, `mCenter` |
| 2 | `lnbPower`, the analyzer, `specNote`, `mLevel` |
| 3 | `freqMHz`, `diagnosis`, `sRf`, `sLo`, `mCenter`, the analyzer |
| 4 | `rsMsps`, `diagnosis`, `mWidth`, `mEs`, `mNeed`, the checklist (named as "the next check") |
| 5 | `sendRequest`, `requestModcod`, `mEs`, `mModcod`, `mNeed`, `mLevel`, `modemState` |
| 6 | `f-start`, `f-frequency`, `useNow`, `reportMissing`, the last item of Who to call |

Steps 5 and 6 are the expected misses: step 5 stacks the request box over the checklist in the left column, and step 6 stacks Who to call (six items at 280 px) under Report details. Measure them first.

**When a named element falls below the fold,** the step gets a step-level `hide` list, in this order (stand-in):
1. `specNote` after step 2, since no later step names the DC block;
2. `siteBox` at steps 4 and 5, which do not name the Site record;
3. at step 5, the checklist, `mCenter`, `mWidth` and the legend, none of which step 5 names;
4. at step 6, the 16 report fields the text does not name (the Report box still lists their values);
5. never a named element. If the step still misses, its text is cut, pinned by the step's `FIT` cap, never below what the Do needs;
6. only if hiding and cutting cannot fit the step, the learner scrolls for that step, and the controller adds an owner note in `progress.md` naming the step, the element and how far past 785 px the element ends.

Each list is pinned as `HIDE` in the steps test, and each step whose named rows sit under the Learn panel's text gets a `FIT` cap on What's happening plus Do, as in Interference and DVB-S2.

**Phone width (stand-in):** the Learn panel, the Modem box, the analyzer, What you can measure, the checklist, then the Site record. `mountSuite`'s jumps gain the Learn panel (a list target, so the jump goes to the first one showing). The report tab and Learn step 6 hide the jump dock, as report mode does today, by a per-tab rule in place of `setMode`'s one line. Check at QA.

### Tickets (stand-in, with Corrections 1 to 3)

**Keep all 7, in today's order, none cut. 4 kept with wording fixes, 3 rewritten.** Every check is practised at least once (the model test pins this), the two in-repo links land on tickets 5 and 6, and none repeats Learn's site. Each ticket gains `introduces: []` and `uses`, every story, solved note and locked line runs through `learnerTextFaults` and the 600-character cap, and every story names where to look ("in the Site record box", "in the What you can measure box"). Ticket text has no Try: a ticket is solved by locking the modem with the right diagnosis, which the page checks, and the solved note is the answer.

| # | Ticket | Becomes | uses |
|---|---|---|---|
| 1 | New site, nothing on the modem | Kept, wording. The solved note adds the noise floor's 8 dB rise as the sign the LNB powered up (Learn 2) | `lnb-power`, `lnb`, `noise-floor`, `dc-block`, `troubleshooting-method` |
| 2 | Carrier is on the analyzer, modem is searching | Kept, wording. "L-band is RF minus LO: 12500 − 10750 = 1750 MHz" stays | `l-band`, `lo`, `sum-difference`, `search-range` |
| 3 | It worked until the LNB was replaced | **Rewritten.** "A locked reference" is not taught. New solved note: a new LNB's LO can sit a megahertz or more from the label, which moves the carrier as much at L-band. At 2 Msym/s the search range is ±0.5 MHz in this model, so 1.5 MHz is too far. Retune to Carrier center, in the What you can measure box. If the carrier wanders later, the LO is drifting and the LNB needs replacing | `lo`, `lnb`, `search-range`, `symbol-rate` |
| 4 | Right frequency, still searching | Kept, wording. The −3 dB width line stays | `symbol-rate`, `3db-bandwidth`, `roll-off`, `occupied-bandwidth`, `search-range` |
| 5 | A C-band site that will not lock | Kept, wording: "but one set manually must match" becomes "a modem set by hand must match". Mixer Bench 12 links here | `spectral-inversion`, `high-side-lo`, `l-band`, `lnb` |
| 6 | No data during a storm | **Rewritten** (Correction 2, sample above). The not-best line quotes framed rates (Correction 1). DVB-S2 experiment 5 links here | `rain-fade`, `es-n0`, `modcod`, `fec`, `plheader`, `link-margin`, `throughput`, `lock-state`, `overlay`, `service-identity`, `noise-floor`, `channel-power` |
| 7 | Two things wrong | **Rewritten lightly**: the story says to work the checks in the box's order and to choose the diagnosis before each fix. The solved note stays. The per-fault rule makes the story true (Correction 3) | `lo`, `l-band`, `spectral-inversion`, `high-side-lo`, `troubleshooting-method` |

**The per-fault diagnosis rule (my call, Correction 3).**
- `model.js` gains `faultsOf(ticket)`: the checks the modem reports along the fix path, fixing each reported check to the signal in turn. Ticket 7 gives Frequency then Spectral sense, every other ticket gives the first fault alone. A test pins all seven.
- On every render, when the failing check changes from one of the ticket's faults to a later check in the checklist's order, or to none, the page records that fault as cleared, with the diagnosis at that moment (`S.cleared`, a map, reset with the ticket). A move to an earlier check, such as LNB power turned off, records nothing (Review ruling 1). A fault cleared once under its own diagnosis stays counted.
- Solved: Locked, every fault in `faultsOf(ticket)` has cleared under its own diagnosis, and, for a quality fault, the best MODCOD (Review ruling 2).
- The locked lines: no diagnosis at all (today's line), a fault cleared under another diagnosis (the ticket 7 sample, naming both), a fault set right before the modem reported that fault (ticket 7 only: Spectrum inverted ticked while Frequency still failed, so the frequency fix revealed nothing, with Restart this ticket), or a slower MODCOD (today's line with framed rates).
- For tickets 1 to 6 this gives today's result on every path today's tests take, because the one fault clears at the moment of lock and the diagnosis is frozen then. The one difference is a learner who changes the diagnosis between a fix that reveals a later setting the learner broke and the lock, which no ticket story invites. A check the learner breaks and mends, outside the ticket's faults, is not required.

**Other learner text a learner cannot answer from the earlier labs, all rewritten (stand-in):**
- **Site record note:** "Some links also need a stream or scrambling setting. The receiver detects MODCOD, frame size and pilots." becomes: you set the frequency, the symbol rate, LNB power, and the spectral sense when the modem does not detect it, and the receiver reads the MODCOD from each frame's PLHEADER.
- **Analyzer note:** "any 10 MHz reference" is dropped. "the carrier identity" becomes "the service identity once FEC locks".
- **Checklist:** power gains "(−75 dBm in this model)". Symbol rate's "Its −3 dB width" becomes "The carrier’s −3 dB width". Spectral sense gains "(spectral inversion)". Demod and FEC's "the MODCOD it detected" becomes "the MODCOD the modem read from the PLHEADER".
- **Request note:** "Only the transmit side can change it" becomes "change the MODCOD".
- **Escalation:** "They can confirm" becomes "The NOC can confirm", and "counter it" becomes "counter the interference".
- **Report tab:** every field and the example use only taught ideas. Nothing else changes there.

The plan lists every changed string, today's beside the new, in a "Text experts see" table, as DVB-S2's plan did, and owner item 5 points to that table.

### Concepts and glossary (stand-in)

**New in the Field Troubleshooter, all from Learn:**

| id | Step | Source |
|---|---|---|
| `troubleshooting-method` | 1 | new: "A fixed order for finding a fault: read the symptom, check levels and settings in signal-flow order, form a cause, test that cause by changing one thing, then write the report." |
| `lnb-power` | 2 | new: "The DC voltage a modem sends up the coax to run the LNB. With the LNB power off, the LNB has no gain, and no carrier reaches the modem." |
| `search-range` | 3 | new: "How far from the tuned frequency a modem looks for a carrier. The symbol rate the modem expects sets the range, so a narrow carrier leaves little room for a frequency error." |
| `noc` | 6 | `fromTerm('NOC')`. DVB-S2 left NOC a term with no concept, and step 6 and the escalation list need one |
| `escalation` | 6 | new: "The order in which a site raises a fault the site cannot fix: capture evidence, make local checks, call the NOC, compare sites, then report to the satellite operator." |

Builder wording may differ, but each new definition passes `learnerTextFaults` and has no "it" or "its", as the DVB-S2 concept test requires. No new name matches a glossary term (Troubleshooting method, LNB power, Search range and Escalation are not terms). Every concept in the `uses` lists already exists in `lib/concepts.js` (checked 2026-12-05).

**Glossary:** no new terms and no rewording. `NOC` reads true as it is.

**The walk:** `troubleshoot` joins `REWORKED` in `lib/concepts.test.js`, with Learn's 6 steps first, then the 7 tickets, then `REPORT_TAGS` for the report tab (`introduces: []`, `uses` the report's concepts), the analyzer `HOWTO_TAGS` pattern. Plus a test of that order, a test that this lab introduces the five concepts above, and a test that every ticket introduces nothing.

### The known bugs (stand-in, with Corrections 1 and 10)

**A. Throughput ignores framing overhead.**
- **The fix:** a second export in `lib/modcods.js`, `framedThroughputMbps(modcod, rs)`: (Kbch − 80) data bits over (64800 / bits per symbol + 90) symbols per frame, with Kbch 32208, 43040 and 48408 for rates 1/2, 2/3 and 3/4 (EN 302 307-1, normal frames, no pilots). That gives 0.989, 1.487, 1.981, 2.228, 2.967 and 3.703 data bits per symbol, 0.84 to 1.25% under the plain formula. The comment names the three overheads (Correction 10), the frame type, and that pilots would take about 2% more.
- **What changes:** the Troubleshooter's `bestModcod` and every rate it quotes. A test pins the six efficiencies.
- **What does not:** `throughputMbps` and its `shortcut:` comment stay, because Link Budget teaches that formula with "approximate because framing takes a few percent". The Interference "before framing overhead" lines and DVB-S2's bits-per-symbol test stay true. No finished lab's file changes for this bug (owner item 2).

**B. The analyzer scale changes between tickets.**
- **Today:** `drawAnalyzer` sets the top and bottom from each signal's levels: −50 to −100 dBm for tickets 1 to 5 and 7 and Learn's clear sky, −60 to −90 dBm for ticket 6 and Learn's rain.
- **The fix:** a fixed scale, −50 dBm at the top to −100 dBm at the bottom, 10 dB per division, for every ticket and every Learn step, held as constants in `model.js` beside `ANALYZER_RBW_MHZ`. The unpowered 8 dB drop moves from `main.js` into `model.js` as a constant too, because Learn step 2 quotes the drop. Every level fits with room: the highest carrier top −65.0 dBm, the lowest drawn level −87 dBm (LNB off), with the ±1.1 dB ripple. A test runs every ticket and Learn setup and checks the top and the unpowered noise floor sit at least 5 dB inside.
- **The span stays automatic.** The span must show the carrier and the search band wherever the learner tunes, and the note already says "Teaching view with automatic span". Step 3's What happened says why the view zooms (owner item 3).
- **Wide spans draw the carrier as a spike.** Ticket 2 opens 513 MHz wide, so the 5 MHz carrier is about 5 px, and the trace samples every 2 px. The trace always samples the carrier's center as well, so the carrier never vanishes between samples (my call, cheap, checked at QA).

### Text rules (stand-in, the earlier labs' lessons applied from the start)

- **No step passes on arrival**, and a test proves it for all 6.
- **Every quoted number is pinned to the model**, at the screen's one decimal. A margin the text states is the difference of the two rows as the screen shows them, and for every value in this design it equals the model's margin to the tenth. Drawn levels (the 8 dB and 1 dB moves, about −87 and −79 dBm) are quoted as "about", because the trace has a ±1.1 dB ripple.
- **No text or check reads a drawn pixel, a clock or a random value.** The ripple is seeded per pixel. Started just now writes the clock into a field, and the check reads only whether the field is valid.
- **Every text that reads live values is guarded for every state the shown controls reach.** A live sentence is written per branch, and every branch is true in the state that selects it. That includes:
  - LNB power turned back off at any step from 2 on (No signal, Carrier center no carrier, the request box disabled);
  - each wrong pick in step 1, each wrong or late choice in steps 2 to 5, and a lock reached before the choice (the frozen empty list);
  - a frequency typed far off, at the band's edges (1499.0 and 1501.0 pass, 1498.9 and 1501.1 do not) and at the input's limits, 900 and 2200;
  - a symbol rate just off (5.93, 6.07), at the limits 0.1 and 60, and moved after step 4 passed;
  - every MODCOD in step 5, including QPSK 1/2 (Locked, not the fastest) and a request sent before the choice;
  - in step 6, every shown field emptied, an invalid start time, a wrong RF, an L-band RF and a field emptied after passing.
- **The Restart note (the Interference `fixed()` trigger).** A What happened that quotes the setup's readings (steps 2 to 5) appends "These readings are from the step’s setup with the Do done. Restart step and do the step again to see them." whenever a shown control outside the step's own list has moved, or the step's `done` no longer holds. The own lists: step 2 `lnbPower`, step 3 `freqMHz` and `diagnosis`, step 4 `rsMsps` and `diagnosis`, step 5 `requestModcod` and `diagnosis`. Step 1 quotes no reading. Step 6's one reading is written live (Correction 9), so step 6 never takes the note. A part written live for every state never takes the note.
- **Each part is at most 600 characters**, and What's happening plus Do at most 700, on rendered text, in every live branch.
- **Links.** Step 6 shows "Open the Tickets tab" (`tab: 'tickets'`). Learn steps carry no links into other labs.
- **Header subtitle:** "Find why a carrier will not lock, then report interference clearly" stays.

### Risks in the current code (stand-in)

1. **The y-scale bug, confirmed** (B).
2. **`writeLesson(i)` replaces the whole query**, so a ticket change would drop `?tab=tickets`. Pass `{ tab: 'tickets' }`.
3. **One state, two modes.** `S` sets `diagnosisFrozen` on the fly. Learn needs its own copy, and every Learn setup clears the diagnosis, the freeze and `seen`, or a step inherits the last step's frozen list.
4. **The diagnosis freezes at lock, even when empty.** Right for tickets and Learn (Restart is the way back), so the live lines say so.
5. **The report inputs are shared DOM.** Learn step 6 and the report tab use the same 18 inputs. Without the save and restore on tab change, Learn would overwrite what the learner typed in the report tab, or the reverse.
6. **The 8 dB unpowered drop lives in `main.js`** (`floorDbm - 8`), untested (B moves it).
7. **`setMode` hides the jump dock in report mode** with one line. With three tabs this becomes a per-tab rule, and the Learn jump targets must exist.
8. **`fillExample` would pass step 6 at once**, which is why Learn hides it. Started just now stays shown, because it is a sensible way to fill a UTC time.
9. **The solved rule compares the diagnosis at lock with the first fault** (Correction 3). The per-fault rule replaces it, and the tests check tickets 1 to 6 solve exactly as today.
10. **Tests read other labs' files.** `mixers/test/lessons.test.js:88`, `dvbs2/test/address.test.js:21`, `dvbs2/test/lessons.test.js:31` and `interference/test/lessons.test.js:25` pin the old links and change with them. `troubleshoot/test/model.test.js` pins `TICKETS[5]` and `TICKETS.at(-1)`, so the ticket order must not change.
11. **Learner text faults.** No test runs `learnerTextFaults` over this lab's text today. The new tests cover Learn, the tickets, the checklist, the notes, the report labels and the escalation list.
12. **Test time.** `npm test` is at its 200 s budget. This lab's grid is small (6 steps, a few controls, no time-driven receiver), so its tests should stay under a few seconds.

### Testing (my call, from the earlier runs)

In `troubleshoot/test/`, beside today's `model.test.js`:

- **`steps.test.js`**
  - 6 steps in the order above, each with three parts and its `introduces` and `uses` from the step table.
  - Every setup is the base plus its own changes, sets the whole of Learn's state (diagnosis, freeze, seen, report values), and sets nothing the step's text does not account for.
  - No step passes on arrival: every `done` on its setup view, with nothing seen, is false.
  - Step 1 passes on LNB power and signal level only. Step 2 passes with LNB power on and the diagnosis LNB power, and fails with LNB power on and any other diagnosis (Correction 4).
  - Step 3 passes at 1499.0, 1500 and 1501.0 after the choice, fails at 1498.9 and 1501.1, and fails at 1500 when the choice came after the fix.
  - Step 4 passes at 5.94, 6 and 6.06 after the choice, fails at 5.93 and 6.07, and fails when the choice came after the lock.
  - Step 5 passes on QPSK 3/4 after the choice, fails on every other MODCOD, and fails on QPSK 3/4 sent before the choice.
  - Steps 2 to 5 each fail when the right check is chosen, the diagnosis is switched to another check, and the fix is then made. Steps 3 to 5 record nothing when LNB power is turned off and on while the step's check fails (Review ruling 1).
  - Step 6 passes with a valid UTC time and 12100 (and 12100.04), fails on arrival, with "this morning", with 1500, with 12101 and with any shown field empty.
  - The Restart note shows when a shown control outside the step's own list moves or `done` stops holding, and never on a live part.
- **Pins against the model.** Every number a part states is rendered from the model and pinned, step by step, at the screen's one decimal: every row of the scenario table, the framed rates, and ticket 6's not-best line for each MODCOD.
- **The length sweep, one test.** For each step, a grid of every control the step shows, minus its `hide` list, at its limits, its setup value and every value the text names, one at a time and in pairs, with every diagnosis value and every MODCOD. For step 6, each shown field empty, invalid and valid. For each state it renders all three parts and checks: `learnerTextFaults` is empty; each part is at most 600 characters, and What's happening plus Do at most 700; no "NaN", "undefined", "Infinity" or "–"; and no "it", "its" or "they" as words. The same checks run over every ticket's story, solved note and locked lines, the checklist, the notes, the report labels and the escalation list.
- **The tickets.** `faultsOf` gives Frequency then Spectral sense for ticket 7 and one fault for each other ticket. Ticket 7 solves when each fault clears under its own diagnosis, and fails when the frequency is fixed first and Frequency chosen afterwards, when Spectrum inverted is ticked before the frequency is fixed, and when Frequency is chosen, LNB power turned off and on, and the frequency then fixed under another diagnosis (Review rulings 1 and 2). Tickets 1 to 6 solve and fail exactly as today on the paths today's tests take. Ticket 6's best MODCOD stays 8PSK 3/4.
- **Model.** `framedThroughputMbps` pins the six efficiencies. The fixed scale holds every ticket and Learn setup at least 5 dB inside. The 8 dB constant is exported and used.
- **Show rules.** Every row a step shows exists as a `data-row`. No step shows a row from the "hidden for all of Learn" list. Every shown row sits in a section the same step shows. `shownRows` adds each step to the ones before and drops the step's own `hide` list. Step 6 shows no modem-view row.
- **The named-row fit test (`HIDE` and `FIT`).** `HIDE` pins each step-level hide list the 1280×800 measure needs, and a test checks each list hides nothing the step's text names. `FIT` pins, per step whose named rows sit low, the largest What's happening plus Do the measure allowed. A comment above each entry records the measured bottom edge.
- **Page.** Tickets and the report look and behave as today, apart from the rewritten texts, the fixed scale, the framed rates and ticket 7's rule. Learn, Tickets and the report keep separate state, and typed report text survives a trip to Learn step 6 and back. The addresses in the link table open what it says.
- **`address.test.js`**, a copy of DVB-S2's, for `TABS = ['learn', 'tickets', 'report']`.
- **Concepts, the walk.** The walk passes with `troubleshoot` added, in the order above.
- **Browser.** Every step at 1280×800, passed, with What happened open on the longest text, and every element in the measure table ending at 785 px or less. Phone width at QA.

### Order of work (my call)

1. `framedThroughputMbps`, the fixed scale and the 8 dB constant in `model.js`, `faultsOf` and the per-fault rule, with their tests. The `data-row` hooks. Tests that Tickets and the report look the same.
2. The tab shell (`learn`, `tickets`, `report`), `address.js`, Learn's own state, the report save and restore, the Learn panel and layout, the phone order, the jump list and the dock rule. The three in-repo links and their tests.
3. The 6 steps in `src/steps.js`, `shownRows` with `hide`, the five concepts, `REPORT_TAGS` and the walk. The 1280×800 measure, `HIDE` and `FIT`.
4. The ticket rewrites, the checklist, notes and escalation text, and the docs. The owner items below go under "For the owner" in `docs/auto-run/progress.md` at the design review.

## For the owner

1. **Old `?lesson=N` bookmarks** open Learn step N, not ticket N, as in the six reworked labs. The tickets live on at `?tab=tickets&lesson=N`, in the same order. Three in-repo links change, each with its test, in finished labs' files: Mixer Bench 12 and DVB-S2 experiment 5 to `?tab=tickets&lesson=5` and `6`, and Interference experiment 18 to `?tab=report`.
2. **Framing overhead is fixed for the Troubleshooter only**, with a new `framedThroughputMbps` in shared `lib/modcods.js` (normal frames, no pilots, 0.84 to 1.25% under the plain formula). Link Budget keeps teaching the plain formula with "approximate", Interference keeps "before framing overhead", and DVB-S2 is unaffected. Decide whether every lab should show framed rates: Link Budget's 45.0 and 33.8 Mbit/s would read 44.5 and 33.4, Interference's 15.0 and 7.5 would read 14.8 and 7.4, and the `throughput` concept and Link Budget's formula step would change.
3. **Analyzer scale:** fixed at −50 to −100 dBm, 10 dB per division, everywhere. Ticket 6 changes from today's −60 to −90 dBm. The span stays automatic and re-zooms when a frequency is typed. You might prefer a fixed span per ticket.
4. **"Still in work"** stays, as your rule says. After this piece both roadmap bugs are fixed, but the banner still says the lab "has known bugs that are being fixed". Clearing it is yours.
5. **Text experts see:** the tab "Carrier won’t lock" becomes "Tickets". The Site record note loses stream, scrambling, frame size and pilots, the analyzer note loses the 10 MHz reference, the checklist gains "−75 dBm in this model" and "(spectral inversion)", ticket 3 loses "a locked reference", ticket 6 loses "a stream or scrambling mismatch" and gains how to tell rain from a second signal, and the escalation loses "They" and "it". Every old and new string is in the plan's "Text experts see" table.
6. **Diagnosis first is strict in Learn** steps 3 to 5, as in the tickets: a fix before the cause is chosen asks for Restart step. This is the method itself, but stricter than "pass however a sensible learner gets there". You might prefer a lenient check with a reminder line.
7. **Learn step 6 uses a "Suppose"** (another site fails, so the cause is on the satellite), because the modem view cannot show interference under a carrier without new simulation.
8. **Illustrative modem numbers quoted to beginners:** the −75 dBm minimum level, the search range of a quarter of the symbol rate, the 1% symbol-rate tolerance and the 8 dB noise floor drop with the LNB off. The steps say "in this model". You might want a real modem's figures.
9. **Tab return:** every tab resumes as left, because the report's typed fields must not be lost. DVB-S2 resumes too, and Interference resets.
10. **Learn layout:** the Learn panel in its own right column, the checklist under the Modem box in Learn only, a shorter analyzer, and per-step hide lists. Where hiding and cutting cannot fit a step, that step scrolls, and the controller adds a note naming it. You might prefer every panel shown, with the learner scrolling.
11. **Five new concepts**, including `noc` from the glossary term NOC, which DVB-S2 had left without a concept.
12. **Ticket 7's rule changes** (Correction 3): the diagnosis must name each fault when that fault clears, so an expert who fixes the spectral sense with Frequency still chosen, or who ticks Spectrum inverted before fixing the frequency, no longer solves ticket 7, and the story now says to choose before each fix. Tickets 1 to 6 solve as today on every path today's tests take.
13. **The analyzer trace always samples the carrier's center**, so the 5 MHz carrier in ticket 2's 513 MHz span can no longer fall between the 2 px samples. Experts see a carrier spike where today one can be missing.

## Left to the builder

- Each step's exact text and setup view, written to the writing standard and checked against the screen. The sample texts set the voice.
- Each wrong-pick line for step 1, and each live line in steps 2 to 6, within the rules above.
- How `shownRows` takes the step-level `hide` list, and each `HIDE` and `FIT` entry, from the 1280×800 measure.
- The exact column widths of the Learn layout and the Learn height of the analyzer, as long as every measured element ends at 785 px or less.
- How the report tab's values are saved and restored around Learn step 6, within the rule that nothing typed is lost.
- How `faultsOf` walks the fix path, within the rule that ticket 7 gives Frequency then Spectral sense and every other ticket its first fault.
- The exact rewording of each ticket, its `uses` list and every string in "Text experts see", listed in the plan for the stand-in's review.
- The exact wording of the new concept definitions, within `learnerTextFaults` and with no "it" or "its".
