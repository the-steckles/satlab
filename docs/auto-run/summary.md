# Auto run: summary for the owner

The big changes from the automated part 3 run, one section per lab. The calls the stand-in made, and the items left for you, are listed in `progress.md` under "For the owner".

## Start here: decisions that cross labs

All seven labs in the run are reworked and merged into `overnight/simulators-auto`, with 1118 tests passing. The Photonics Lab was skipped and is yours. Nothing went to `main`, and nothing was deployed to satlab.steckley.xyz. Each lab has its own preview, linked in its section below.

1. **Bookmarks.** In every reworked lab, an old `?lesson=N` link now opens Learn step N. The old walkthroughs, experiments and tickets moved to `?tab=<name>&lesson=N` in the same order, and every in-repo link was rewritten with a test.
2. **Back clears a step's pass** in every Learn tab (shared `lib/learn.js`). Keep it, or keep a passed step passed?
3. **Framed throughput.** Only the Field Troubleshooter counts DVB-S2 framing. Switching every lab would move Link Budget's 45.0 and 33.8 Mbit/s to 44.5 and 33.4, and Interference's 15.0 and 7.5 to 14.8 and 7.4.
4. **"Still in work"** stays on the Field Troubleshooter, though both of its roadmap bugs are fixed. Clearing it is yours.
5. **Text experts see** changed in every lab: labels, notes, glossary entries shown in every Terms dialog, and some checks on the expert tabs (for example the Troubleshooter's report fields and ticket 7's per-fault rule). Each lab's section and owner notes list them.
6. **Two labs disagree on small rules.** A negative margin keeps its sign ("−0.0 dB") in the Interference Lab but reads "0.0 dB" in the DVB-S2 lab. Tool tabs reset on entry in the Interference Lab but resume as left in the DVB-S2 lab and the Troubleshooter. You might want one rule.
7. **Safety framing.** The Interference and DVB-S2 Learn tabs teach interference and capture to beginners, framed as recognising and answering them, inside the existing safety limits. Check that this reads as defence.
8. **Layout at 1280×800.** Each Learn tab hides what a step does not name, so every row the text names fits with What happened open. The exceptions are Peaker's right column and the Troubleshooter's step 6, which scroll.
9. **Unreviewed last rounds.** In every lab, the fixes from the 5th clarity round were made without a fresh learner review. A short read of each Learn tab is worth doing before release.
10. **Test time.** `npm test` ran 150 to 220 s through most of the run, over the 200 s budget, and about 52 s on the final merged branch. The cause of the drop was not found. The long pole was the Mixer test "every experiment reads clean with each option flipped".

## Spectrum Analyzer Lab

Branch `auto/analyzer`, merged into `overnight/simulators-auto`. Preview: https://auto-analyzer-qa-satlab.restless-rice-0a8b.workers.dev/analyzer/

This lab had already been reworked for the new audience. The run finished its clarity loops: five rounds each for Learn and for Station and Watch, which is the cap. The stand-in picked the fixes each round.

**Learn** (`?lesson=N`):
- Pass checks now match the text, and the reviewers confirmed each one refuses an early attempt:
  - lesson 7 waits for the sweep line after the preamp restarts the sweep, then allows a PEAK a few points off the tip;
  - lesson 10 needs a PEAK after MEAS UNCAL lights;
  - lesson 16 needs a finished Channel Power sweep, with Marker 1 on the carrier;
  - lesson 17 allows ±1.5 dB around −3 dB from the flat top;
  - lesson 19 needs the swept trace to have reached the weak tone;
  - lesson 20 needs the Res BW lowered;
  - lesson 22 waits for Avg 20/20;
  - lesson 23 needs the 40 dB offset (it used to pass on opening).
- Text:
  - The sweep line is named in lesson 7, where it first shows. Lesson 13 says to press Avg Type once.
  - Lesson 16 defines a symbol and names the Chan BW entry line. Lesson 17 gives step sizes and says the Δ reading jitters by about 1 dB, and its C/N arithmetic is spelled out.
  - Lesson 18 has a recovery hint for pressing FFT too soon. Lesson 22 is "Job: carrier watch" and explains the detector gap. Lesson 23 defines the modem and loop translator.
- Lesson 3 now introduces the ▲/▼ step keys (see the front panel below).

**Station** (`?tab=station`):
- Log reading:
  - names its cure for IF OVERLOAD;
  - allows the peak half a Res BW off;
  - gives the open-line note at a DC-fed Rx line instead of "Tone not found";
  - starts a log row again when the Res BW changes, so noise no longer looks like a loose connector.
- Case texts say:
  - how to tune, and to set the Span first (from case 3);
  - to undo the Ref Level and offset after the sample port, and that the offset moves the Ref Level label by itself;
  - where typed Expected levels go and how to count the inject coupler's 30 dB;
  - how to work two faults at once.
- The how-to is five labeled parts: Diagram, Reading, DC, Strong points and Answering. It explains Tx and Rx, IF, CW, test tees and the DC block, and it starts closed.
- Case 5 no longer repeats case 2's weak HPA. Case 6 really does power the LNA over its cable sometimes (that setting used to sit inside a code comment).
- The coupler input point on the 40 W line is no longer drawn.

**Watch** (`?tab=watch`):
- The five carriers on screen at Start are numbered on the screen.
- Set up freezes Trace 2, then averages Trace 1. The live Normal-detector trace sits 5 to 10 dB high, so a Level dropped would otherwise hide.
- Events start at 45 s, after the Set up presses.
- Add refuses "carrier: any" for a drop and shows its errors on its own line. A "typed" cue shows while the time box holds a typed time.
- "Extra" and "right event, wrong carrier" are explained.
- The desktop layout is two columns: instructions on the left, and the report list above the results on the right.

**Front panel, on every tab:**
- ▲/▼ step keys under the knob, also on Page Up and Page Down. The step keys take big steps and the knob fine ones: a marker moves one column or one point, the center by CF Step or span/100, the reference level by one division or 1 dB, and the span by 1-2-5 or a finer round ladder.

**Glossary, which every lab shows:** VBW, Noise figure and FFT analysis no longer use ideas the analyzer teaches later.

**Concept map:** `lib/concepts.js`, with a test that walks the analyzer's Learn steps, the Station how-to and cases, and Watch, in order.

## Peaker

Branch `auto/peaker`, merged into `overnight/simulators-auto`. Preview: https://auto-peaker-qa-satlab.restless-rice-0a8b.workers.dev/peaker/

Peaker is now lab 2 in the part 3 shape: a Learn tab first, and today's page kept whole as a Pointing tab.

**Shared Learn engine:** the analyzer's step runner moved to `lib/learn.js` (Back, Next, Restart, the `?lesson=` and `?tab=` addresses, the done check). The analyzer runs on it unchanged, and Peaker is its second user.

**Learn** (`?lesson=1` to `?lesson=14`), on a fixed scenario with no network: Denver, a 2.4 m Ku dish, Galaxy 16's 11701 MHz beacon, and Galaxy 13 for the inclined-orbit steps.
- The steps: a beacon you cannot see (1), the geostationary orbit (2), look angles (3), Go to predicted and Beacon level (4), antenna gain (5), beamwidth (6), pointing loss with a fixed mount error (7), peaking by hand (8), side lobes (9), finding the main lobe again (10), Auto-peak (11), inclined orbits (12), program track (13) and step-track (14).
- Each step shows only the rows it has explained. Range, Doppler, the S.580 envelope and the satellite picker stay hidden all through Learn.
- Pass checks wait for the screen to show the result: step 9 waits for the dish to settle on the side lobe, step 11 needs New mispoint then Auto-peak, step 13 needs Program track to keep the peak while Fixed dish would read falls, and step 14 runs Step-track about 10 s on screen so Pointing history fills.
- Steps 11 to 14 preset the simulation speed (60× for 11, 600× for 12 to 14), so their events show in seconds.

**Pointing** (`?tab=pointing`), today's page plus:
- Predicted Az and Predicted El rows, an intro note on how the first satellite is chosen, and one-line notes for NORAD, Elements, True offset, Lobe check, C/N in 3 kHz, Fixed dish would read, the S.580 envelope and Doppler.
- The Guided first task became five Experiments: find the beacon, confirm the main lobe, peak it (moving off first, by hand or Auto-peak), keep it peaked with Step-track, and keep it peaked with Program track on an inclined satellite. Each experiment counts only what happens after it becomes current, so one Go to predicted no longer completes three at once.
- Fixes for the expert page too: Pointing history marks a hold anywhere in its sample window (it was all orange at 600×), a chip click no longer freezes Learn, a failed catalog shows a clean empty page, and a late location answer no longer moves Learn's station.
- The How it works panel's id `learn` became `howItWorks`.

**Concept map:** Peaker's 13 concepts (beacon, geostationary orbit, look angles, antenna gain, beamwidth, main lobe, side lobe, pointing loss, peaking, Auto-peak, inclined orbit, program track, step-track) join the walk after the analyzer's, and every step's tags match its text.

**Calls the stand-in made that you may want to check:** five experiments instead of the design's four; Pointing keeps no mount error, so the experiments say so; steps 11 to 14 preset their speed. See "For the owner" in `progress.md`.

## Mixer Lab

Branch `auto/mixer`, merged into `overnight/simulators-auto`. Preview: https://auto-mixer-qa-satlab.restless-rice-0a8b.workers.dev/mixers/

The Mixer Lab is now lab 3 in the part 3 shape: a Learn tab first, the five tone scenes kept as a Scenes tab, and the C-band site as its own tab (Learn | Scenes | C-band site).

**Learn** (`?lesson=1` to `?lesson=16`), on a fixed C-band scenario with a 3950 MHz carrier:
- The steps: a 4 GHz carrier the modem can't take (1), the local oscillator (2), sum and difference (3), conversion loss (4), keep one product (5), the IF (6), the image (7), LO leakage and the balanced mixer (8), two tones (9), the 3:1 slope and the intercept point (10), compression, P1dB and saturation (11), LO drive (12), high-side LO and spectral inversion (13), inside an LNB (14), the image filter goes before the mixer (15) and up to the satellite: the BUC (16).
- Each step shows only the rows it has explained. RBW, Ref level, Range, the scene picker, the Filter response box and the two-tone P1dB marker stay hidden all through Learn.
- Pass checks pass only at what the text asks, wait for the Output against input plot to measure (steps 10 to 12), and accept any sensible order. Every number a step quotes is pinned to the model by a test.
- Step 16's foot offers both "Open the Scenes tab" and "Open the C-band site tab", and the site link switches tabs in place.

**Scenes** (`?tab=scenes`, or `?scene=<id>&lesson=N`): the 28 experiments were rewritten for a learner who has done Learn. Bench 1, 2, 4, 5, 7 to 10 and 12 and Ground down 1 to 4 became "Try this yourself" variants that name their Learn step and ask one new question. Bench 3 teaches the Filter response box. A test unticks every option, moves Level per tone to its ends and tries every Mixer type and Wanted product, and checks that no text prints "undefined", "NaN" or "–" as a reading.

**C-band site** (`?tab=site`, or `?scene=site&lesson=N`): each step now has What's happening, Do and What you'll see, each at most 600 characters, built from the step's own setup so an edit cannot wipe it. Every step has something to do. A new step 7 (an ASR-11 radar) was added at the end so links to steps 1 to 6 keep their steps. Margins show two decimals, so 0.955 dB no longer reads "1.0" next to Marginal. Field notes explain Polarization loss, Crest factor, PRF and EIRP. Shared links (`&site=…`) still open with their carriers and interferers.

**Shared code:** `lib/learn.js` can show a tab button and a link together in a step's foot (the analyzer and Peaker are unchanged). The glossary gains Tsys, and IP3, Compression, Saturation and Desensitization were reworded. The concept walk now covers all three Mixer tabs.

**Bugs found and fixed on the way:** any address that opened Learn froze the page, because the spectrum drew on a hidden 0 px canvas. Step 12 could pass on the previous step's measurement. Steps 2 and 13 could pass with the signal off screen. Some readings showed "−0.0".

**Calls the stand-in made that you may want to check:** the C-band site changed more than "tags and small text fixes" (three parts, a Do per step and a new step 7). Each tab's clarity loop ran to the 5-round cap, and the last round of fixes in each had no fresh review. See "For the owner" in `progress.md` for what was left.

## Link Budget Lab

Branch `auto/linkbudget`, merged into `overnight/simulators-auto`. Preview: https://auto-linkbudget-qa-satlab.restless-rice-0a8b.workers.dev/linkbudget/

The Link Budget Lab is now lab 4 in the part 3 shape: a Learn tab first, and the old page kept as a Calculator tab (Learn | Calculator).

**Learn** (`?lesson=1` to `?lesson=17`), on the fixed SatLab-1 carrier:
- The steps: will the carrier arrive? (1), uplink EIRP (2), free-space path loss (3), through the transponder (4), the downlink (5), noise at the receiver (6), G/T (7), C/N0 (8), the uplink has noise too (9), Es/N0 from every noise at once (10), choosing a MODCOD (11), C/N, Eb/N0 and MER (12), rain fade (13), how close to peak is good enough (14), sharing the transponder (15), what backoff to run (16) and close the link (17).
- Each step shows only the sliders, budget rows and results it has explained. A "Restart step" note appears when the learner changes a value the step relies on.
- Pass checks wait for what the text asks. Step 16 passes on the rounded values its note prints (25 to 31 W), and step 17 asks the learner to keep 16APSK 3/4 and 8 dB of rain while closing the link with the receive dish.
- Every number a step quotes is pinned to the model by a test, and texts that read live values have branches checked across every reachable setting.

**Calculator** (`?tab=calculator`, experiment N at `?tab=calculator&lesson=N`): the 12 old walkthrough lessons became experiments for a learner who has done Learn. Each names its Learn step, rings the budget rows it talks about, and ends with a "Try this yourself" question whose answer is on screen. A seeded random sweep checks every experiment stays under 600 characters and prints no "undefined" or "NaN".

**Shared code:** the Es/N0 glossary entry was reworded, and the Satellite box slider is now "Satellite G/T" so "Receive G/T" means only the ground receiver. The concept walk now covers both Link Budget tabs.

**Bugs found and fixed on the way:** Learn's view held a live reference, so "where the step started" moved with the sliders. A class-name overwrite hid result rows. Step 7 could pass on a leftover from step 6. The header wrapped to two lines, and budget rows sat below the fold at 800 px.

**Calls the stand-in made that you may want to check:** all 12 lessons kept as experiments rather than cut, the "Satellite G/T" label change on the expert page, and the phone slider precision on steps 1 and 4. Both clarity loops ran to the 5-round cap, and the last round of fixes in each had no fresh review. See "For the owner" in `progress.md`.

## Interference Lab

Branch `auto/interference`, merged into `overnight/simulators-auto`. Preview: https://auto-interference-qa-satlab.restless-rice-0a8b.workers.dev/interference/

The Interference Lab is now lab 5 in the part 3 shape: a Learn tab first, then today's three modes as Experiments, Diagnose and Sandbox (Learn | Experiments | Diagnose | Sandbox).

**Learn** (`?lesson=1` to `?lesson=19`), on two sites sharing one satellite:
- The steps: two sites, one satellite (1), interference adds to noise (2), the cliff (3), a tone on the analyzer (4), frequency decides who is hit (5), the IQ plot: a tone makes rings (6), a signal with width makes a cloud (7), spreading the same power (8), swept interference (9), uplink or downlink? (10), rain or mispointing? (11), a neighbouring satellite (12), the other polarization (13), power robbing (14), ALC holds the drive (15), ALC cannot tell a fade from a strong signal (16), overdrive: no new signal (17), respond: move or harden (18) and report it (19).
- Each step shows only the controls, rows and boxes it has explained, and every row a step's text names stays on screen at 1280×800 with What happened open. Steps 10, 11 and 14 accept either order. Step 9 passes when the learner pauses while Site A is not Locked, with a retry line otherwise.
- Every number a step quotes is pinned to the model, and texts that read live values are checked in every reachable state. Swept and wideband effects are taught as how to recognise and answer them, inside the existing safety limits.

**Experiments** (`?tab=experiments&lesson=N`): the 18 guided lessons were rewritten for a learner who has done Learn. Each names its Learn step, rings the controls it talks about, and ends with one "Try this yourself" question whose answer shows on screen. Seeded sweeps keep every text at 600 characters or less in every reachable state.

**Diagnose and Sandbox** keep their behaviour. The 11 tickets gained concept tags, and the Other carrier row now shows its margin (hidden in Diagnose until the ticket is answered).

**Model fixes found on the way:** another station's cross-polarised uplink no longer crosses your own carriers, and a downlink cross-pol leak shows at Site A only. Negative margins keep their sign ("−0.0 dB" beside FEC failing). The Other carrier row now reads Reacquiring during a sweep.

**Calls the stand-in made that you may want to check:** the model fixes and the "no leak" label, which experts see; the hide lists that keep Learn on one screen; step 14 as a two-part step without the 83% input share; the Pause and Polarization reset on entering a tool tab; and what was left at each clarity cap. See "For the owner" in `progress.md`.

## DVB-S2 Overlay Lab

Branch `auto/dvbs2`, merged into `overnight/simulators-auto`. Preview: https://auto-dvbs2-qa-satlab.restless-rice-0a8b.workers.dev/dvbs2/

The DVB-S2 Overlay Lab is now lab 6 in the part 3 shape: a Learn tab first, then today's page as the Simulator (Learn | Simulator).

**Learn** (`?lesson=1` to `?lesson=12`), on one carrier and the learner's own overlay slider:
- The steps: a TV channel inside a carrier (1), the receive chain (2), when FEC fails (3), a second signal on your frequency (4), the overlay's cliff (5), service died, but the level barely moved (6), harden the carrier (7), lost, and found again (8), capture (9), why the demodulator stays on the overlay (10), defend the content (11) and restore and report (12).
- Learn uses three columns and per-step hide lists, so every row a step's text names stays on screen at 1280×800 with What happened open (measured by the controller after every fix: 781 px or less). A step passes only after the receiver has stepped at the new settings, never on arrival or on leftover state.
- Capture is taught as how it is recognised and answered: the learner moves the overlay on the slider only, the Ramp buttons stay out of Learn, and no step lists what an overlay must match to capture a receiver. Content authentication is shown as not part of DVB-S2, with ATSC 3.0 named.
- Every number a step quotes is pinned to the model, and live texts are checked in every reachable state, including the one-decimal display (a text never claims a difference the rows do not show).

**Simulator** (`?tab=simulator&lesson=N`): the 11 guided experiments were rewritten for a learner who has done Learn. Each rings the controls it talks about and ends with one "Try this yourself" question whose answer shows on screen, walked in the model's 80 ms frames. Seeded sweeps keep every text at 600 characters or less. The block notes, alert lines, chain key, IQ labels and ramp captions were rewritten to the same standard, which changes text experts see.

**Fixes found on the way:** stale receiver state on the first frame after a change, notes claiming "Locked" during reacquisition, the IQ label overlapping the Q letter (moved into a band above the plot, in the shared `lib/constellation.js`), and the Learn footer being rebuilt every frame (shared `lib/learn.js`, every lab).

**Calls the stand-in made that you may want to check:** the bookmark change (`?lesson=N` now opens Learn), the glossary rewordings shown in every lab's Terms dialog, the safety framing, experiment 1 now resetting Link C/N and MODCOD, "0.0 dB" instead of "−0.0 dB" (the Interference Lab kept the sign), experiment 5's below-the-fold row, and what was left at each clarity cap (step 5's squashed history plot, experiment 9's missing way back). See "For the owner" in `progress.md`.

## Field Troubleshooter

Branch `auto/troubleshoot`, merged into `overnight/simulators-auto`. Preview: https://auto-troubleshoot-qa-satlab.restless-rice-0a8b.workers.dev/troubleshoot/ The lab stays marked "Still in work": both roadmap bugs are fixed, but clearing the flag is yours.

The capstone now has three tabs: a short Learn tab on the method, then today's tickets and report as Tickets and Interference report (Learn | Tickets | Interference report).

**Learn** (`?lesson=1` to `?lesson=6`), on one made-up site, Training Site L:
- The steps: read the symptom (1), test the cause at the front of the chain, LNB power (2), frequency and the search range (3), the symbol rate (4), rain and a MODCOD request (5), and write the report (6).
- The method is taught by doing it: the learner chooses the cause in Your diagnosis before each fix. A fix made first, a switched diagnosis, or a detour through LNB power is refused with a line that says why and how to recover. No step passes on arrival.
- Every row a step's text names ends at 785 px or less at 1280×800 with What happened open, except step 6, which scrolls about 170 px by ruling.

**Tickets** (`?tab=tickets&lesson=N`): all 7 kept, 3 rewritten (they dropped ideas no earlier lab teaches), all tagged. A diagnosis must now name each fault as that fault clears, which changes ticket 7, and tickets 2 to 6 on one LNB-power path, for experts.

**Interference report** (`?tab=report`): labels and checks were reworded (Carrier downlink RF, What to do, in order, CW accepted for bandwidth, a GHz warning, only the failing hints shown), and the fictional example now really shows interference on the carrier.

**Bug fixes:** throughput includes DVB-S2 framing in this lab only (`framedThroughputMbps`), and the analyzer keeps one −50 to −100 dBm scale for every ticket and step.

**Calls the stand-in made that you may want to check:** whether every lab should show framed rates, the strict diagnosis-first rule in Learn, the per-fault rule's effect on ticket 7 and on tickets 2 to 6, the reworded checklist and report labels experts see, the step 6 scroll, the phone order, and what was left at each clarity cap. See "For the owner" in `progress.md`.
