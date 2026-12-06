# DVB-S2 Overlay Lab: part 3 rework design

Status: reviewed by the stand-in on 2026-12-05 (see "Stand-in design review" after the corrections), with the rulings and fixes edited in. Answers marked "stand-in" come from the stand-in's brainstorm (`.superpowers/sdd/dvbs2-brainstorm.md`). Calls marked "my call" are the drafter's, mostly where the brainstorm met the code or the model. It follows the umbrella design, `2026-12-03-part3-audience-rework-design.md`, and copies the shape of the Interference design, `2026-12-05-interference-rework-design.md`, including what that build learned: the 1280×800 fit measured with What happened open, per-step hide lists pinned in the test, the Restart note's trigger, live branches true in every reachable state, and a single answer for every Do and every Try. Every number below was run through `dvbs2/src/model.js` on 2026-12-05 (`levels`, `settle`, `monitor`, `videoState`, and `stepReceiver` at 80 ms frames, the page's frame time) and is quoted as the screen shows it, to one decimal. Where the brainstorm and the model disagree, the model wins, and "Corrections to the brainstorm" lists each case.

## Intent

The DVB-S2 Overlay Lab is the lab after Interference. A learner arrives knowing Es/N0, MODCOD, FEC and margin from Link Budget, and from Interference the receiver states (Locked, Marginal, Demod locked, FEC failing, Lost), the IQ plot and the constellation, clouds for a modulated signal, reacquisition time, power robbing and geolocation. In Interference, every interferer looked different from the carrier: a tone, a block, a sweep, a signal on the other polarization.

Today the lab opens on a "Guided walkthrough" of 11 paragraphs beside the full simulation, with no hands-on check. Lesson 1 names the whole transmit and receive chain in one sentence. The chain, three video panels, the IQ plot, the history plot, two readout boxes and the Ramp buttons are all on screen from the start, and none is explained before a lesson leans on it.

This rework answers the operator's question for the one interferer the learner has not met: what happens when the interferer looks exactly like my carrier? It first opens up the carrier itself, a TV channel, so the learner knows what a receiver must find inside a DVB-S2 signal. Then a second DVB-S2 signal arrives on the same frequency. It degrades the channel, takes the channel down while the level barely moves, and, once stronger, takes the receiver over. Every effect comes with how an operator sees it and answers it. The Learn ramp ends where the Simulator's experiments make sense: every receiver state, every monitor row and the defence have had their own step.

## Goals

- A Learn tab first: a 12-step ramp from "a TV channel inside a carrier" to restoring the channel and reporting the overlay.
- Today's page stays whole as the Simulator tab, with its walkthrough as 11 experiments rewritten to the writing standard.
- The DVB-S2 Overlay Lab joins the concept walk. Every new concept is introduced before use, and every earlier concept it uses was introduced in lab 1, Peaker, the Mixer Lab, Link Budget or Interference.
- Learn runs on the real controls, through the shared `lib/learn.js`.

## Non-goals

- New simulation. The additions are the `data-row` hooks, the tabs and Learn's own state, the Learn layout, the address module, the block notes, alert lines, chain key and ramp captions rewritten to the standard, and the two glossary rewordings.
- Changing the safety limits. Learn keeps every one and adds nothing that could aim or drive a transmitter.
- Unifying SatLab-1 and the TWTA across labs (a roadmap open item).
- Fixing the throughput's missing framing overhead. The umbrella gives that to the Troubleshooter piece.
- Changing the Simulator's cumulative experiment setup (owner item 8).
- Teaching crest factor and PRF (owner item 2).

## Anti-goals

- A Learn step that shows a control, row, button or plot the learner hasn't been told about.
- A step that passes on arrival, or without the learner doing the thing it teaches, including by moving a different shown control.
- Anything a learner does in Learn leaking into the Simulator, or the reverse.
- A number in the text that the model does not give, or a text or check that reads a random value.
- A live sentence that is false in any state the shown controls can reach.
- A Do or a Try with more than one right answer.
- A step that teaches an effect without saying how an operator recognizes it and answers it.
- Anything in Learn that reads as a recipe for capturing a real receiver.
- An inbound link that stops opening something sensible.

## Constraints

- **Safety limits**, as `docs/ROADMAP.md` states them under "Safety limits for the Interference and DVB-S2 labs":

  > These labs teach how links fail and how operators defend them. They are simulators, not transmit tools.
  >
  > - Use fictional satellites and transponders, never Peaker's real catalog.
  > - Model DVB-S2 at the symbol and receiver-state level, with no real bitstream encoder.
  > - No IQ export, SDR output, or anything else that could drive a transmitter.
  > - No target selection or procedures for attacking a real service.
  > - Teach detection, location and mitigation alongside every effect.
  > - State that unauthorized transmission is illegal.

- **Fictional satellites.** The umbrella: "the Interference and DVB-S2 labs keep fictional satellites and their safety limits." SatLab-1 is the only satellite, and SATLAB-1 / CH 1 the only channel. The carrier's test pattern ("SATLAB CH 1") and the overlay's "SIMULATED OVERLAY" picture are drawn locally by `video.js`. No real satellite, channel, broadcaster or frequency appears in Learn or the experiments. The overlay is set only relative to the carrier. `model.js` keeps its header: "There is deliberately no bitstream, encoder, IQ export or transmit path." The page's safety note stays word for word and shows at every step in both tabs: "A simulator with a fictional satellite, random symbols and locally drawn pictures. It generates no real DVB-S2 signal and has no transmit path. Unauthorized transmission to a satellite is illegal."
- The writing standard and `learnerTextFaults` apply to Learn, all 11 experiments, the block notes, the alert lines, the chain key, the IQ canvas labels, the ramp captions and the page's notes. Step text is built from live numbers, so the tests run on rendered text, not on the template source.
- Learner text: no semicolons. "The noise floor" only for the analyzer screen, and this lab has no analyzer, so no text says "floor" or "the noise". Elements are located by naming their box, such as "the Service identity row, in the Monitoring position box". Nouns are repeated instead of "it" or "its". Each part is at most 600 characters, and What's happening plus Do at most 700, on rendered text, in every live Do.
- No network, clock or random value in any Learn text or check. The IQ dots, the measured MER and the picture's broken blocks stay random in the drawing (owner item 9).
- Stack and phone width as the umbrella states.

## Approaches considered

**Tabs (stand-in):**
- **`Learn | Simulator` (chosen).** Today's page has one mode, a guided box beside the full simulation. That page becomes the Simulator tab, whole. "Simulator" is the page's own word: the controls box is headed "Simulation", and the safety note starts "A simulator with a fictional satellite". `lib/learn.js` builds "Open the Simulator tab" from the id.
- A split into Experiments and Sandbox, as Interference did. Rejected: Interference split because its experiments hide the source picker and the transmit controls. Here every experiment only spotlights, and all use the same five controls, so a second tool tab would be the same page twice.
- Fake simplified controls in Learn. Rejected for Peaker's reason: the learner would relearn the controls.

**Hiding in Learn (stand-in, the Mixer, Link Budget and Interference pattern):** each element gets a `data-row` name, and `body[data-tab=learn] [data-row]:not(.shown)` hides it. A step's `show` list adds to everything earlier steps showed, and a step-level `hide` list removes rows for that step only, as Interference's `HIDE` does.

**Learn's state (stand-in):**
- **Its own (chosen).** `S.learn` holds Learn's parameters, receiver, history, Normal MER baseline, time, pause and chosen block. The Simulator keeps today's `S`.
- One shared state, as today. Rejected: a ramp, a pause, a block or a captured receiver would leak between tabs.

## Decided

### Tabs and addresses (stand-in)

- **Simulator** is today's page, whole: the chain, the three video panels, the IQ plot, the history plot, every control, the Monitoring position and Simulator truth boxes, Ramp up, Ramp down, Pause and Reset lab with their captions, and the guided box, now headed "Guided experiment" (owner item 7).
- `?tab=learn|simulator` picks the tab. A `tab` always wins.
- No address opens Learn at step 1.
- `?lesson=N` or `?lesson=<id>` alone opens Learn step N, as in the five reworked labs. An unknown step opens step 1.
- `?tab=simulator&lesson=N` opens experiment N. The Simulator writes that address, so a refresh lands in the same tab. Experiments keep today's order, so old lesson N is experiment N.
- Learn writes `?lesson=N` through `lib/learn.js`.
- A new `dvbs2/src/address.js`, a copy of Interference's `startFromSearch` with `TABS = ['learn', 'simulator']`, and its test.
- The Simulator opens on experiment 1 with today's defaults.

**Old links.** A repo-wide search for `/dvbs2/` finds:

| Link | Today | After |
|---|---|---|
| `index.html` tool card, `lib/suite.js` LABS and next-lab links, `README.md`: `/dvbs2/` | lesson 1 | Learn step 1 |
| `interference/src/lessons.js:75`, Interference experiment 6: `/dvbs2/?lesson=8` ("See the steps a receiver takes to reacquire: DVB-S2 Overlay Lab") | lesson 8, Capture | rewritten to `/dvbs2/?tab=simulator&lesson=8`, the same experiment. `interference/test/lessons.test.js:24` pins the href and changes with it |
| An outside bookmark to `/dvbs2/?lesson=N` | lesson N | Learn step N (owner item 1) |

The in-repo link goes to the experiment, not a Learn step, because an experiment stands on its own and a Learn step leans on the steps before it. `docs/superpowers/plans/2026-12-05-interference-rework.md` names the old link too, but plans are history and are not edited.

**Links out stay:** experiment 3 to `/interference/?tab=experiments&lesson=2`, experiment 9 to `/interference/?tab=experiments&lesson=6`, experiment 5 to `/troubleshoot/?lesson=6`. No Learn step links into Interference or the Troubleshooter.

**Files.** `interference/test/address.test.js` reads `dvbs2/src/lessons.js` as text for both Interference hrefs, asserts no `/interference/?lesson=` in it, and imports its `LESSONS`, expecting exactly those two `/interference/` links, in that order. So the experiments stay in `src/lessons.js` as `LESSONS`, and Learn goes in a new `src/steps.js` as `STEPS`, the Mixer, Link Budget and Interference split.

### State (stand-in)

- `S.learn` holds Learn's parameters, receiver, history, Normal MER baseline, time, pause and chosen block. The Simulator keeps today's `S` (parameters, receiver, history, `merBase`, time, pause, ramp, block, `kept`, lesson).
- Only the active tab's receiver runs. Leaving a tab freezes that tab's receiver, and returning resumes the receiver as the learner left it. Restart (Learn) and Reset lab (Simulator) give a clean start.
- Nothing crosses between the tabs: not the parameters, the receiver, the history, the spotlight, the block, the ramp, the pause or the address.
- **Learn's base** is today's `DEFAULTS` (Link C/N 16 dB, 8PSK 2/3, authentication off) with the overlay off until step 4. Every step's setup is the base plus the step's own changes (the Link Budget `fullSetup` rule), so every number the text quotes holds on arrival. A setup also sets the receiver with `settle(p, peak)`, clears the history, resets the Normal MER baseline to 16.0 dB, picks the block, and unpauses.

### Scenario (stand-in, checked against the model)

SatLab-1 is fictional. One TV channel, SATLAB-1 / CH 1, on 8PSK 2/3, which needs 6.6 dB. This lab sets Link C/N directly, at 16 dB, so its numbers differ from Link Budget's and Interference's, as today's lesson 1 already says. The overlay is the same kind of signal on the same MODCOD from another uplink, set relative to the carrier, as the safety limits require. The demodulator holds a signal down to −3.0 dB and acquires one from −1.5 dB (`lib/receiver.js`, illustrative). Monitoring alarms are this lab's illustrative settings: the level alarm at +1.0 dB of total output, the MER alarm 3 dB under the normal 16.0 dB.

There is no margin row on this page. Where a text states a margin, it is the difference of the two readings as the screen shows them (Es/(N+I) and Needed to decode, each to one decimal).

| Quantity | Value from `model.js` |
|---|---|
| Clear channel | Es/(N+I) 16.0 dB, needs 6.6, margin 9.4. Locked, picture clean |
| Link C/N lowered, no overlay | 10 dB: margin 3.4, Locked. 8 dB: 1.4, Locked. 7.5 dB: 0.9, Marginal. 7.0 dB: 0.4, Marginal, picture still clean (errors only under 0.2 dB). 6.5 dB: −0.1, Demod locked, FEC failing, picture breaks into blocks, then NO DECODED STREAM. 6.0 dB: −0.6, the same. The slider stops at 6 dB, so noise alone never reaches Lost |
| Overlay −25 dB | Es/(N+I) 15.5 |
| Overlay −15 dB | 12.4, 5.8 above. Total output +0.1 dB |
| Overlay −10 dB | 9.0, 2.4 above, Locked. Total output +0.2 dB |
| The overlay's cliff, 0.5 dB steps | Locked to −8.5 dB (7.8, 1.2 on the readings). Marginal at −8 dB (7.3, 0.7) and −7.5 dB (6.9, 0.3). FEC failing from −7 dB (6.4, −0.2). The model's threshold is −7.2 dB, between slider steps. Total output at −7 dB +0.4 dB, real carrier −0.3 dB |
| Overlay −6.5 dB (settled) | Es/(N+I) 6.0, 0.6 below. Demod locked, FEC failing on the carrier. Total output +0.5 dB, no level alarm. Real carrier vs normal −0.4 dB |
| Level alarm | first at −2.5 dB: total +1.0 dB, real carrier −0.9 dB. At −3 dB total +0.9, no alarm. So the alarm needs 4.5 dB more overlay than the outage (−2.5 against −7) |
| Overlay −3 dB, each MODCOD | Es/(N+I) 2.7, overlay −3.1. QPSK 1/2 (needs 1.0) 1.7, decodes. QPSK 3/4 (4.0) −1.3. 8PSK 2/3 −3.9. Every denser MODCOD fails |
| Strongest overlay each MODCOD survives (C/N 16) | QPSK 1/2 −1.5 dB, QPSK 3/4 −4.5, 8PSK 2/3 −7.5, 8PSK 3/4 −9, 16APSK 3/4 −12, 32APSK 3/4 −16 |
| No overlay, C/N 16 and 12 | 16APSK 3/4: 5.8 at 16, 1.8 at 12 (Locked). 32APSK 3/4: 3.3 at 16, −0.7 at 12 (fails) |
| Equal power, 0 dB (settled) | both Es/(N+I) −0.2. Demod locked, FEC failing on the carrier. Total +1.4 dB, real carrier −1.6 dB |
| 0 → +3 dB, at 80 ms frames | carrier −3.1 (below −3.0), overlay 2.8. Lost from the first frame for about 0.7 s, Searching about 0.9 s, Frame sync on the overlay about 0.6 s, Carrier lock 0.4 s, then Demod locked, FEC failing on the overlay, about 2.6 s in all. Tracking reads None through Lost, Searching and Frame sync, then Unknown signal from Carrier lock. Service identity reads waiting for FEC throughout |
| +3 dB (settled) | FEC failing on the overlay, Tracking Unknown signal |
| Capture | the overlay decodes from +7.5 dB (7.1, 0.5, Marginal, picture clean) and reads Locked from +8.5 dB (8.0, 1.4 on the readings). At +10 dB: overlay 9.3, 2.7 above, Locked. Total output +1.9 dB with the level alarm, real carrier −8.5 dB, Service identity UNEXPECTED with the identity alarm |
| Captured (peak +10), then lowered | stays on the overlay at −1.5, −2 and −2.5 dB (overlay −1.6, −2.1, −2.6, all FEC failing). At −2 dB the carrier reads 1.8, stronger. At −3 dB (overlay −3.1) the demodulator lets go: Lost, Searching, Frame sync and Carrier lock on the carrier, then FEC failing on the carrier (2.7), about 2.6 s after the move |
| Captured (peak +10), then −15 dB, at 80 ms frames | one frame of FEC failing, Lost from 0.16 s, Searching from about 0.9 s, Frame sync on the carrier from about 1.8 s, Carrier lock from about 2.3 s, FEC lock at about 2.7 s (identity SATLAB-1 / CH 1 from here), Locked at about 3.1 s. Carrier 12.4 |
| Captured, authentication on | Decoded video BLOCKED: NOT AUTHENTIC, Content signature FAILED, identity still UNEXPECTED, Receiver Locked on the overlay. Lowered to −15 dB: Content signature waiting, then verified from FEC lock with the identity |

### Corrections to the brainstorm (my call, from the model)

1. **The last Locked step of the cliff, −8.5 dB, shows 1.2 dB on the readings, not 1.1.** Es/(N+I) reads 7.8 and Needed to decode 6.6. The model's margin, 1.13, would round to 1.1, but the page has no margin row, and the brainstorm's own rule quotes the difference of the readings.
2. **Capture reads Locked from +8.5 dB with 1.4 dB on the readings, not 1.3.** The overlay reads 8.0 against 6.6. The model's 1.35 would round to 1.3.
3. **Step 7's QPSK 1/2 reads Marginal for one 80 ms frame, then Locked from the second**, not "Locked within one frame". From FEC failing, the receiver's first move on a margin at or above zero is Marginal. The check, which waits for decoding, passes on the first frame either way, and What happened quotes the state live.
4. **Restoring from capture takes about 2.7 s to FEC lock and about 3.1 s to Locked, not 2.6 and 3.0.** Lowered from +10 to −15 dB, the receiver spends one frame in FEC failing before Lost (so not "Lost at once"), then FEC lock at 2.72 s and Locked at 3.12 s after the move. Step 12's "about 3 s after the overlay left" still holds. The 0 → +3 dB timeline (2.6 s) and the −2 → −3 dB release (2.6 s to FEC failing) match the brainstorm.
5. **Step 5's check could pass by lowering Link C/N.** Link C/N shows from step 2, and at −10 dB of overlay a C/N of 6.5 dB alone puts the carrier in FEC failing. The check adds "Link C/N as the setup left it" (16 dB). The same holds for step 10: at −2 dB, lowering Link C/N to 6 dB pulls the overlay's Es/(N+I) under −3.0 dB and releases the receiver without the overlay moving, so step 10's release counts only with Link C/N at 16 dB. Steps 6, 11 and 12 cannot be passed through Link C/N (checked against the model). **Stand-in fix:** steps 8 and 9 can. From step 8's 0 dB setup, Link C/N 6 dB lets the receiver lose the carrier and take the overlay at +2 dB (8 dB: +2.5 dB), so the text's "the carrier fell to −3.1 dB" is false there. At Link C/N 20 or 24 dB, step 9's overlay decodes from +7 dB, below the +7.5 dB the text and test use. So **every check from step 5 on requires Link C/N at the setup's 16 dB**. In steps 6, 11 and 12 the pin changes nothing, and one rule is simpler to build and test than a list.
6. **Step 5's "One more dB of overlay took the channel off air"** holds from Marginal at −8 dB. From the last Locked step, −8.5 dB, it is 1.5 dB. The text names the step it counts from.
7. **Experiment 3's Try "with Ramp up, at what level does the picture first fail?" has no single answer.** The ramp moves about 0.12 dB per frame and the model's threshold, −7.2 dB, sits between slider steps, so the reading at failure varies. The Try becomes: watch the failure with Ramp up, then find with the slider the highest Overlay relative to carrier that still decodes (−7.5 dB, at Link C/N 16 dB and 8PSK 2/3).
8. **Experiment 4's answer, −12 dB for 16APSK 3/4, and experiment 2's, 16APSK 3/4 at C/N 12, hold only at the C/N and MODCOD they assume.** The Simulator applies setups cumulatively and keeps whatever C/N and MODCOD the learner left (owner item 8). Every Try therefore names each control its answer depends on, so each Try has one answer whatever state the Simulator is in.

Every other number in the brainstorm holds on the model, including the 4.5 dB level-alarm gap, the per-MODCOD survival levels, the 2.6 s capture timeline and the hysteresis readings.

### Stand-in design review (2026-12-05)

Corrections 1 to 4 and 6 to 8 were re-run on `model.js` with scratch scripts and hold: 7.8 against 6.6 at −8.5 dB (model margin 1.13), 8.0 against 6.6 at +8.5 dB (1.35), QPSK 1/2 Marginal on the first 80 ms frame and Locked on the second, the restore at 0.08 s FEC failing, 0.16 s Lost, 2.72 s FEC lock and 3.12 s Locked, the cliff (Marginal −8, failing −7), the per-MODCOD survival levels, and the experiment 2, 3, 4 and 6 answers (16APSK 3/4 at 1.8 dB, −7.5 dB, −12 dB, +0.0 dB). Correction 5 was incomplete, and is fixed in place (steps 8 and 9). The rulings below are edited into the sections they touch.

1. **Learn layout at 1280×800.** The controller measures every step in the browser, not by estimate (the Interference estimates were 20 to 140 px off), with the step passed, What happened open on the step's longest live text, and every element the step's text names ending at 785 px or less. Steps 6, 9, 10 and 12 are expected misses, so measure them first. When a step misses, in this order: (a) hide unnamed elements by the hide order under "Layout"; (b) cut the step's text, pinned by its `FIT` cap, never below what the Do needs; (c) only if (a) and (b) cannot fit, let the learner scroll for that step, and add an owner note naming the step, the element and how far below 785 px it ends.
2. **Try questions for experiments 1, 5 and 7 to 11.** The plan decides each one: the question, the controls it names with their values, and the answer, pinned in a test against the model under exactly those conditions. Each has exactly one answer, read from one value on screen. An experiment with no sensible Try says so in the plan, rather than taking a Try with two answers. The stand-in reviews them at plan review.
3. **Wording experts see** (the 14 block notes, the alert lines, the chain key, the IQ canvas labels and the ramp captions). The builder drafts them to `learnerTextFaults`, keeping every fact today's text states. The plan lists every one in a table, "Text experts see", with today's text beside the new text, and the stand-in approves that table at plan review. Owner item 7 points to that table, so the owner reads the whole change in one place.
4. **Step 10's hold seen on arrival breaks the rule.** The step teaches the hold, and with the hold counted at arrival, a learner who lowers the overlay to −3 dB at once passes without seeing the hold. Fixed: step 10's setup is the overlay at +10 dB, captured, as step 9 ends. Part 1 asks the learner to lower the overlay to −2 dB and compare the two Es/(N+I) rows, Part 2 to lower it to −3 dB. The hold records on the slider's input event and on every rendered frame, with the receiver on the overlay, the overlay from −1.5 to −2.5 dB and Link C/N at 16 dB. On arrival the overlay is at +10 dB, so nothing records. What happened quotes the two rows at the level where the hold was recorded.
5. **Step 12 passing on Marginal is rejected.** A learner who stops at −8 dB, where the carrier reads Marginal, has not done the Do (−15 dB, the other uplink switched off) and has not seen the restore the step teaches. Fixed: the check is the carrier decoding (FEC lock, Locked or Marginal, the moment Service identity reads SATLAB-1 / CH 1) with the overlay at −15 dB or lower and Link C/N at 16 dB. "Or lower" admits a learner who takes the slider to −30 dB as "switched off", and every level from −15 dB down restores the carrier the same way.

Also fixed: step 4's analyzer sentence from the brainstorm, dropped without a correction, is restored (an overlay hides on a spectrum analyzer, the "how an operator recognizes it" half of step 4). The header subtitle loses "its". Step 12 gains a guard for authentication unticked.

### Learn steps (stand-in, 12)

Each step has What's happening, Do and What happened, and passes only when the screen shows the result. "Shows" lists what the step adds to everything earlier steps showed, and "Hides" what that step alone removes. Names are the `data-row` names under "Show rules". "Base" is Learn's base. Every number is the model's, as the scenario table gives it. The Do column summarizes all three parts. The builder writes each part to the writing standard, checked against the screen.

| # | Step | Setup | Shows (hides) | What the learner does, and the text | Check | Introduces / uses |
|---|---|---|---|---|---|---|
| 1 | **A TV channel inside a carrier** | base, block Video source | `chainBox` with `chainTx` (the Uplink and satellite row and its label), `blockNote`, `srcCarrier` | What's happening starts from Link Budget: a carrier carries data at a MODCOD, and here the data is one TV channel, SatLab-1's test pattern in the Carrier video (sent) box. It walks the top row of the Signal chain box, one line per block: the Video encoder compresses the picture, the Transport stream packs video, audio and the channel's name into packets, BCH + LDPC is the FEC (step 2 opens it), the Symbol mapper places bits on the constellation, Pulse shaping is the transmit filter with lab 1's 20% roll-off, and Upconvert + HPA and the Satellite are the uplink. Do: click PL framing, in the top row, and read the block's note under the chain. What happened: every frame starts with a PLHEADER, sent in a very robust modulation, which marks where the frame starts and which MODCOD the frame carries, so a receiver finds frames even when the data inside is too damaged to decode. Step 3 shows why that matters. | The chosen block is PL framing. | `transport-stream`, `plheader` / `carrier`, `modcod`, `fec`, `constellation`, `roll-off`, `occupied-bandwidth`, `hpa`, `transponder`, `satellite-relay` |
| 2 | **The receive chain** | base | `chainRx` (Receive site row and label), `key:ok`, `key:warn`, `key:bad`, `decoded`, `rxState`, `iq`, `mer`, `cnDb`, `esNeed` | The bottom row reverses the top: Dish + LNB, the Demodulator (finds frames by their PLHEADER, recovers frequency and phase, and draws the Received IQ plot, eight crosses for 8PSK), the FEC decoder, Demux + auth (picks the channel out of the transport stream, and the auth check is step 11's), and the Video decoder. The coloured bar under each block is the block's health. Link C/N is 16 dB, and with nothing else on the link Link C/N is the Es/N0 from Link Budget. Needed to decode reads 6.6 dB. Do: lower Link C/N until the Receiver row reads Marginal. What happened, live: the margin (0.9 or 0.4 dB), the FEC decoder bar amber, the picture still perfect. LDPC, the inner code, is nearly error-free above threshold, and BCH, the outer code, cleans up what LDPC leaves. So the picture gives no warning, and only the margin does. | The Receiver row reads Marginal (Link C/N 7.5 or 7.0 dB). | `ldpc`, `bch` / `lnb`, `iq`, `constellation`, `es-n0`, `cn`, `link-margin`, `lock-state`, `mer`, `transport-stream`, `plheader` |
| 3 | **When FEC fails** | base, Link C/N 7.0 dB | nothing new | 0.4 dB of margin, Marginal, a clean picture. Do: lower Link C/N one more step, to 6.5 dB. What happened: half a dB took the margin from 0.4 to −0.1 dB. The FEC decoder bar turned red and the arrows after the FEC decoder broke, but the Demodulator kept the Working colour, because the robust PLHEADER still marks every frame. The picture froze and broke into blocks, because a compressed picture loses whole areas per error, then showed NO DECODED STREAM. On a real receiver this split says the RF is there and the problem is signal quality. | The Receiver row reads Demod locked, FEC failing (6.5 or 6.0 dB). | — / `lock-state`, `plheader`, `ldpc`, `fec`, `link-margin` |
| 4 | **A second signal on your frequency** | base, overlay on at −15 dB | `ratioDb`, `srcOverlay`, `key:overlayUp`, `esCarrier` (with the Simulator truth box heading) | Another uplink sends a second DVB-S2 signal, the overlay, on the same frequency, with the overlay's own picture in the Overlay video (sent) box. The pink line into the Satellite block is the overlay's uplink. The satellite relays both, because a transponder cannot tell one uplink from another. Es/(N+I) is Es/N0 with the interference counted as noise, the C/(N+I) idea in Es terms: 12.4 dB. The Simulator truth box shows what real equipment cannot, because the two signals sit on top of each other. Do: raise Overlay relative to carrier to −10 dB and watch the IQ dots. What happened: 9.0 dB, 2.4 above the 6.6 needed, still Locked and a clean picture. The dots spread into round clouds, as Interference's modulated signal did: the overlay runs on the overlay's own symbol clock, so the overlay lands between your symbols at a different size every time. A spectrum analyzer would show one carrier shape, about 0.2 dB taller (`levels().totalDb`, 0.24), so the overlay hides on an analyzer and shows on the IQ plot and in MER (stand-in, restored from the brainstorm). | Overlay relative to carrier is −10 dB. | `overlay`, `es-n-i` / `interference`, `c-n-i`, `es-n0`, `modulated-interference`, `iq` |
| 5 | **The overlay's cliff** | base, overlay −10 dB | `history` (the plot and the legend paragraph) | Names every line in the Es/(N+I) over time box: Carrier, Overlay, Measured MER, the dashed FEC threshold, and the dotted level the demodulator needs to acquire a signal, which step 10 uses. Do: raise the overlay until the Receiver row no longer reads Locked or Marginal. What happened: Marginal from −8 dB (0.7 dB of margin), failing from −7 dB (−0.2 dB), as the carrier's line crossed the dashed line. One dB of overlay past Marginal took the channel off air (Correction 6). The demodulator still holds the carrier, as in step 3. | The receiver is on the carrier with FEC failing, and Link C/N is 16 dB (overlay −7 to +2.5 dB, Correction 5). | — / `lock-state`, `link-margin`, `ldpc`, `mer`, `overlay`, `es-n-i` |
| 6 | **Service died, but the level barely moved** | base, overlay −6.5 dB | `monLevel`, `monMer`, `monAlert`, `monCarrier` | The picture is gone. In the Monitoring position box, Total output vs normal reads +0.5 dB, and the alert line says the service is down while the level moved only +0.5 dB. In the Simulator truth box, Real carrier vs normal reads −0.4 dB. Do: raise the overlay until Total output vs normal shows the alarm sign. What happened: the level alarm needed +1.0 dB of total output, 4.5 dB more overlay than it took to kill the service. Powers add, and the tube near saturation compresses what is added, as in power robbing, so the total hardly moves. MER fell far below its normal 16.0 dB much earlier. A monitor must watch MER and whether the service decodes, not only the level. | The level alarm is on (from −2.5 dB), the same flag that draws the sign. | `service-monitoring` / `compression`, `saturation`, `twta`, `power-robbing`, `mer` |
| 7 | **Harden the carrier** | base, overlay −3 dB | `modcod` (hides `cnDb`) | Es/(N+I) 2.7 dB, FEC failing. A more robust MODCOD needs less, as Interference's step 18 showed, and the MODCOD list shows each need in brackets. Do: choose a MODCOD that decodes your channel with the overlay at −3 dB. What happened, live: QPSK 1/2 decodes with 1.7 dB of margin, carrying one data bit per symbol where 8PSK 2/3 carried two, so half the data. QPSK 3/4 still fails (−1.3). Hardening helps only while your carrier is the stronger signal. | The receiver decodes the carrier, with the overlay at −3 dB and Link C/N at 16 dB. Only QPSK 1/2 passes. | — / `modcod`, `throughput`, `link-margin`, `es-n-i` |
| 8 | **Lost, and found again** | base, overlay 0 dB | `esOverlay`, `rxSource`, `trueSource`, `pause` | Equal power: both signals read −0.2 dB, far under 6.6, so FEC decodes neither, yet the Receiver row reads Demod locked, FEC failing. The PLHEADER holds the demodulator down to −3.0 dB in this model. Explains Tracking (what a real receiver knows) beside Signal being tracked (simulator truth), and Pause. Do: raise the overlay to +3 dB and watch the Receiver and Tracking rows. Pause helps. What happened: the carrier fell to −3.1 dB, so the demodulator lost the frame headers and the phase: Lost, and the IQ plot smeared into one large ring (no phase lock), unlike a tone's small ring round each point. Then Searching, Frame sync on the strongest headers, the overlay's, Carrier lock, and FEC failing again, in about 2.6 s. Tracking reads Unknown signal: nothing tells whose signal the receiver follows until FEC decodes. | The receiver tracks the overlay at Carrier lock or later (overlay +3 dB and up), with Link C/N at 16 dB (stand-in fix to Correction 5). | `acquisition` / `plheader`, `reacquisition`, `lock-state`, `iq`, `cw` |
| 9 | **Capture** | base, overlay +3 dB | `monId`, `key:taken` | FEC failing on the overlay, Tracking Unknown signal, Service identity waiting for FEC. Do: raise the overlay to +10 dB. What happened, live: FEC locked on the overlay. The Decoded video box shows the overlay's picture, the chain turns pink, Tracking reads Unexpected service, and Service identity reads UNEXPECTED, with the alarm line telling the operator to escalate. The receiver worked as designed, because DVB-S2 alone does not prove who sent a valid signal. A receiver follows only a signal that matches the receiver's settings, so most strong co-channel interference just denies service. | The receiver decodes the overlay (from +7.5 dB), with Link C/N at 16 dB (stand-in fix to Correction 5). | `capture`, `service-identity` / `acquisition`, `overlay`, `modcod`, `transport-stream` |
| 10 | **Why the demodulator stays on it** | base, overlay +10 dB, captured (stand-in ruling 4) | nothing new | The overlay is at +10 dB and the receiver decodes the overlay, as at the end of step 9. Do: Part 1, lower the overlay to −2 dB and compare the two Es/(N+I) rows: the receiver still tracks the overlay, FEC failing. Part 2, lower the overlay to −3 dB and watch the Receiver row. What happened: at the level where the hold was recorded (at −2 dB, the overlay read −2.1 dB and the carrier 1.8 dB) the carrier was stronger, yet the demodulator kept the overlay: keeping lock takes −3.0 dB, acquiring takes −1.5 dB, the dotted line. That gap is hysteresis. Live: the overlay row now reads under −3.0 dB, so the demodulator lost the overlay and found the carrier. A receiver switched on at −2 dB would have taken the carrier at once. FEC has no such memory. | The hold was seen after the learner lowered the overlay (receiver on the overlay, overlay −1.5 to −2.5 dB, so the overlay's Es/(N+I) is from −3.0 up to under −1.5 dB, recorded on the slider's input event and on every frame), then the release (receiver on the carrier), in that order, with Link C/N at 16 dB (Correction 5). The +10 dB setup cannot record the hold. | `hysteresis` / `acquisition`, `reacquisition`, `lock-state`, `es-n-i` |
| 11 | **Defend the content** | base, overlay +10 dB, captured | `authOn`, `monAuth` | The overlay's picture is on air. Content authentication is a signature check: the channel's owner signs the content, and the receiver shows only content that passes. DVB-S2 does not do this itself. Real broadcast standards such as ATSC 3.0 sign their signalling, as the Sources box lists. Do: tick Content authentication, in the Simulation box. What happened: Content signature reads FAILED, and the Decoded video box reads BLOCKED: NOT AUTHENTIC, so viewers never see the injected picture. But the receiver still decodes the overlay, and viewers still have no programme: authentication protects the content, not the link. | Content authentication is ticked and the picture reads BLOCKED (the receiver decodes the overlay). | `content-authentication` / `capture`, `service-identity` |
| 12 | **Restore and report** | base, overlay +10 dB, captured, authentication on | nothing new | Identity UNEXPECTED, signature FAILED. Restoring the channel means the other uplink must stop. Do: lower the overlay to −15 dB or lower, as when the operator has the other uplink switched off, and watch Service identity and Content signature. What happened: Service identity read waiting for FEC through Lost, Searching, Frame sync and Carrier lock, then SATLAB-1 / CH 1 and verified once FEC locked, about 3 s after the overlay left: reacquisition time, as in Interference. Identity sits inside the decoded stream, so the identity is evidence, not proof. A Carrier ID (CID) names a cooperating transmitter, and a hostile signal will not usefully name itself. Report the time, frequency, identity and levels to the satellite operator, who geolocates the uplink. Unauthorized transmission to a satellite is illegal. The closing text shows "Open the Simulator tab". | The receiver decodes the carrier again (FEC lock, Locked or Marginal, the moment Service identity reads SATLAB-1 / CH 1), with the overlay at −15 dB or lower and Link C/N at 16 dB (stand-in ruling 5: a Marginal carrier at −8 dB does not pass). | `cid` / `service-identity`, `service-monitoring`, `reacquisition`, `geolocation`, `content-authentication` |

**No step passes on arrival.** Each check waits for a state or value its setup does not have, and a test runs every `done` on its setup view, with nothing seen, and expects false. Step 10's setup is the overlay at +10 dB, captured, outside the hold's −1.5 to −2.5 dB window, so neither the hold nor the release is met on arrival (stand-in ruling 4).

**Checks pass only at what the text asks for, in any sensible order (stand-in, with Correction 5):**
- Where the text names one value, the check waits for that value, within half a slider step: step 4 (−10 dB). Step 7 waits for decoding with the overlay unchanged at −3 dB and Link C/N at 16 dB, which only QPSK 1/2 gives.
- Steps 2, 3, 5, 8 and 9 check the receiver state the text names, by the same state the Receiver row shows, so the check and the screen always agree. Step 12 checks that the carrier decodes, the same flag that turns Service identity to SATLAB-1 / CH 1, with the overlay at −15 dB or lower (stand-in ruling 5).
- Step 6 checks the level alarm, the same flag that draws the alarm sign.
- Step 10 records the hold, then the release, because the release cannot come first. The setup is +10 dB, captured, so the hold records only after the learner lowers the overlay into −1.5 to −2.5 dB. The hold records on the slider's input event as well as on rendered frames, so a drag that passes through −2 dB between frames still counts. Arriving, Back and Restart clear the record (stand-in ruling 4).
- Step 1 checks the chosen block. Step 11 checks the box and the blocked picture.
- **Every check from step 5 on also requires Link C/N at the setup's 16 dB**, so a different shown control cannot stand in for the overlay (Correction 5, with the stand-in's fix for steps 8 and 9).
- **Checks run every frame in Learn**, because the receiver moves on its own. The Pause handler checks too, and a paused receiver does not move.

**One answer per Do.** Every Do above has one right action: one block (1), one state reached by one control (2, 3, 5, 8, 9), one restore by lowering the overlay to −15 dB or lower (12), one value (4), one flag (6), one MODCOD (7), one box (11), one hold-then-release (10).

**Sample text (my call, each part checked by `learnerTextFaults`, with no "it" or "its", and under 600 characters).** These set the voice and the box-naming the builder follows.

- Step 3, What happened (573 characters): "Half a dB took the margin from 0.4 dB to −0.1 dB. The Receiver row, in the Decoded video box, reads Demod locked, FEC failing. In the Signal chain box, the bar under the FEC decoder turned red and the arrows after the FEC decoder broke, but the bar under the Demodulator kept the Working colour, because the robust PLHEADER still marks every frame. The picture froze and broke into blocks, then showed NO DECODED STREAM, because a compressed picture loses whole areas with each error. On a real receiver, this split says the RF is present and the problem is signal quality."
- Step 6, What’s happening (529 characters): "The overlay is 6.5 dB below the carrier, and the picture is gone. In the Monitoring position box, Total output vs normal reads +0.5 dB. Total output is what a level meter at a monitoring position sees: the carrier and the overlay together. The alert line, at the bottom of the Monitoring position box, says the service is down while the total level moved only +0.5 dB. In the Simulator truth box, Real carrier vs normal reads −0.4 dB. The MER row, in the Monitoring position box, shows the measured MER beside the normal 16.0 dB."
- Step 6, Do (151 characters, 680 with What’s happening): "Raise Overlay relative to carrier, in the Simulation box, until the Total output vs normal row, in the Monitoring position box, shows the alarm sign ⚠."
- Step 6, What happened (517 characters): "Total output vs normal reads +1.0 dB ⚠, with the overlay 2.5 dB below the carrier. The level alarm, set at +1.0 dB in this model, needed 4.5 dB more overlay than the 7 dB below the carrier that took the service down. Powers add, and the satellite’s tube near saturation compresses what is added, as in power robbing, so the total level hardly moves. The MER row fell far below the normal 16.0 dB long before the level alarm. So a monitoring position must watch MER and whether the service decodes, not only the level."
- Step 8, Do (276 characters): "Raise Overlay relative to carrier, in the Simulation box, to +3 dB. Then watch the Receiver and Tracking rows, in the Decoded video box, and the Signal being tracked row, in the Simulator truth box. Press Pause, in the Simulation box, to hold a moment while you read the rows."
- Step 10, What happened, with the hold recorded at −2 dB and the release live (573 characters; the first sentence reads the recorded level, so at −2.5 dB it quotes −2.6 and 2.3, at −1.5 dB −1.6 and 1.3): "At −2 dB the Es/(N+I) overlay row read −2.1 dB and the Es/(N+I) carrier row read 1.8 dB, so the carrier was stronger, yet the demodulator kept the overlay. In this model, keeping lock takes −3.0 dB and acquiring a signal takes −1.5 dB, the dotted line on the Es/(N+I) over time plot. That gap is hysteresis. The Es/(N+I) overlay row now reads −3.1 dB, under −3.0 dB, so the demodulator lost the overlay, searched, and found the carrier. A receiver switched on at −2 dB would have taken the carrier at once. FEC has no such memory, because FEC decodes each frame separately."
- Step 11, What happened (494 characters): "The Content signature row, in the Monitoring position box, reads FAILED, and the Decoded video box shows BLOCKED: NOT AUTHENTIC, so viewers never see the injected picture. The Signal being tracked row, in the Simulator truth box, still reads Overlay: the receiver still decodes the overlay, and viewers still have no programme. Content authentication protects the content, not the link. DVB-S2 does not authenticate content by itself. Restoring the service still needs the other uplink to stop."
- Step 5, the live line when the overlay has taken the receiver (176 characters): "The overlay is now stronger than the carrier, and the receiver has let go of the carrier, which step 8 explains. Press Restart step to bring back the setup’s overlay at −10 dB."

**Left out of Learn, for the experiments and the Simulator (stand-in):** Ramp up and Ramp down with their captions, Reset lab, Overlay signal present, C/N and MODCOD together, the per-MODCOD constellations, the MER-reads-high trap, the frame-by-frame acquisition caught with the ramp, and the hysteresis replay with its own MODCOD (`only`, `peakDb`). These suit people who already have the basics.

### Show rules (stand-in, checked against `index.html` and `main.js`)

**Hidden for all of Learn:** the guided box `#lessonBox`, Overlay signal present (`overlayOn`, the setup owns it), Ramp up (`ramp`), Ramp down (`rampDown`), Reset lab (`restart`), and the phone dock's Ramp button. The overlay moves only by the slider in Learn, so the learner causes every state change.

**How hiding works:**
- Each control's `<label>` takes its control id as `data-row` (`ratioDb`, `cnDb`, `modcod`, `authOn`, `overlayOn`). The buttons take `ramp`, `rampDown`, `pause` and `restart`.
- Each `dt`/`dd` pair takes the `dd`'s id on both halves: `rxState`, `rxSource`, `mer`, `esNeed`, `monLevel`, `monMer`, `monId`, `monAuth`, `trueSource`, `esCarrier`, `esOverlay`, `monCarrier`.
- The two chain rows, built in `wire()`, take `chainTx` and `chainRx`, each with the label above it. The chain key's five spans take `key:ok`, `key:warn`, `key:bad`, `key:taken` and `key:overlayUp`.
- `blockNote`, `monAlert`, the three video sections (`srcCarrier`, `srcOverlay`, `decoded`), the Received IQ section (`iq`) and the history section (`history`, the plot with the legend paragraph) take their own names. The safety note takes `safetyNote`.
- A section with nothing shown hides, by the `section:not(.shown):not(:has(.shown))` rule. `sourcesBox` and `safetyNote` are always shown, at every step, in both tabs.

**Timing of what shows:** each row and control appears at the step that explains it, as in the step table. The Monitoring position box first appears at step 2 with Needed to decode alone. Its alert line waits for step 6, because at step 2 the line can already say "Warning: under 1 dB of margin." The Simulator truth box first appears at step 4, and step 4's text says what the heading means. Link C/N hides at step 7 only (a step-level `hide`), so the MODCOD is the one way out there, and comes back at step 8.

**Learn panel.** The Learn panel uses Interference's `lBody` markup (`lTitle`, `lWhat`, `lDo`, `lAfterBox`, `lFoot`, Back, Next, Restart). `#lessonBox` and `#lessonText` stay the Simulator's guided box, so `mountSuite`'s `#lessonText` hook keeps working.

### Layout at 1280×800 (stand-in, measured in the browser)

**The rule:** whatever a step's text names must be in view without scrolling, with What happened open on the step's longest rendered text and the step passed. Every named element ends at 785 px or less, the Interference bound. The controller measures every step in the browser, not by estimate: the Interference estimates were 20 to 140 px off. Steps 6, 9, 10 and 12 are the expected misses and are measured first (stand-in ruling 1).

- Today's two columns do not fit: the right column would stack the Learn panel (about 500 px with three long parts), the controls, Monitoring position and Simulator truth, so Total output vs normal at step 6 and Service identity at step 9 fall near or past 800 px.
- So Learn uses three columns at 1180 px and wider. Left: the Simulation box, Monitoring position and Simulator truth, holding only shown rows, so they stay short. Centre: the Signal chain box, the video row and the Es/(N+I) over time box. Right: the Learn panel.
- In Learn only, the IQ plot is shorter (about 220 px against 300) and the history plot shorter (about 130 px against 170), as Interference shrank its waterfall.
- The Simulator keeps today's layout.

**What the builder measures,** in the browser at 1280×800, each step passed, What happened open on its longest live text:

| Step | Bottom edge to measure |
|---|---|
| 1 | `blockNote`, the Carrier video (sent) box |
| 2, 3 | the Receiver row, the Decoded video box, the Received IQ box, Needed to decode, Link C/N |
| 4 | the Overlay video (sent) box, the Satellite block, `esCarrier`, the IQ box |
| 5 | the Es/(N+I) over time box with the legend paragraph |
| 6 | `monAlert`, `monLevel`, `monMer`, `monCarrier` |
| 7 | MODCOD, the Receiver row |
| 8 | `esOverlay`, `trueSource`, the Tracking row, Pause, the IQ box |
| 9 | `monId`, the Decoded video box, the chain key |
| 10 | both Es/(N+I) rows, the Receiver row, the history plot's dotted line |
| 11 | `authOn`, `monAuth`, the Decoded video box |
| 12 | `monId`, `monAuth`, the Receiver row |

**When a named element falls below the fold,** the step gets a step-level `hide` list, in this order (stand-in):
1. the transmit row of the chain (`chainTx`) from step 5, since no later step names a transmit block;
2. the two sent-video sections where the step's text does not name them;
3. unnamed Simulator truth rows, then any other element the step's text does not name;
4. never a named element. If the step still misses, its text is cut, pinned by the step's `FIT` cap, but never below what the Do needs to be done without guessing (the owner: "too concise was detrimental");
5. only if hiding and cutting cannot fit the step, the learner scrolls for that step, and the controller adds an owner note in `progress.md` naming the step, the element and how far past 785 px it ends (stand-in ruling 1).

Each list is pinned as `HIDE` in the steps test, and each step whose named rows sit under the Learn panel's text gets a `FIT` cap on What's happening plus Do, as in Interference (the named-row fit test, under Testing).

**Phone width (stand-in):** the Learn panel, the chain, the decoded video and the IQ plot, the shown controls, Monitoring position, Simulator truth, the history plot, then the sent videos. `mountSuite`'s jump list gains the Learn panel, and the Ramp action button shows and acts only in the Simulator. Check at QA.

### Experiments (stand-in)

**Keep all 11, all rewritten to the writing standard, none cut.** The umbrella keeps the existing steps, "kept, not thrown away". Interference links to experiment 8, and experiments 3, 5 and 9 link out to tests that pin them. Every one adds something Learn does not: the ramp, other MODCODs or C/N, or an expert view.

- They take the Interference experiments' shape: `show` (a spotlight here, since the Simulator shows everything), `set`, `see`, `introduces: []` and `uses`, with text that may end in a "Try this yourself" question, and no pass check. Today's `only` and `peakDb` stay.
- Each text stays live, built from the receiver, and is guarded for every MODCOD, C/N and receiver state, because the Simulator applies the sets cumulatively, as today (owner item 8).
- **Every Try has one answer**, and names each control its answer depends on (Correction 8).
- Two texts run past 600 characters today: lesson 7 at 728 and lesson 9 at 691 (rendered on their own setups). Both are cut to 600.

| # | Today | Becomes | Kept, rewritten or cut |
|---|---|---|---|
| 1 | A healthy broadcast | In place: a tour of the Simulator page, where each box is, the Ramp buttons and Reset lab. (Built: "this lab sets C/N directly, so its numbers differ from Link Budget" was dropped at clarity review because it contradicted Learn step 2, and the setup also sets Link C/N 16 dB and 8PSK 2/3.) | Kept, rewritten in place |
| 2 | What the IQ plot shows | Variant: denser constellations. At C/N 16 and no overlay, choose 16APSK 3/4 (5.8) and 32APSK 3/4 (3.3). Try: at Link C/N 12 dB with no overlay, what is the densest MODCOD that still reads Locked? (16APSK 3/4, 1.8. 32APSK 3/4 fails, −0.7.) | Kept, rewritten as a variant |
| 3 | A second signal appears | Variant of Learn 4. Keeps the Interference link `/interference/?tab=experiments&lesson=2` exactly (a test pins it). Try: at Link C/N 16 dB on 8PSK 2/3, watch the failure with Ramp up, then find with the slider the highest Overlay relative to carrier that still decodes (−7.5 dB, Correction 7). | Kept, rewritten as a variant |
| 4 | Near the cliff | Variant of Learn 5, on another MODCOD. Try: at Link C/N 16 dB on 16APSK 3/4, what is the strongest overlay the channel survives? (−12 dB.) | Kept, rewritten as a variant |
| 5 | Demod locked, FEC failing | In place. Keeps the Troubleshooter link `/troubleshoot/?lesson=6` and the expert point that nearest-point MER reads too high below threshold. | Kept, rewritten in place |
| 6 | Service died, but the level barely moved | Variant of Learn 6, with C/N: the same outage from a fade moves Total output vs normal not at all (+0.0 dB at Link C/N 6.5 dB with no overlay). | Kept, rewritten as a variant |
| 7 | Neither signal decodes | Variant of Learn 8, cut to 600. "Step 9 shows where history matters" becomes "experiment 9". | Kept, rewritten as a variant |
| 8 | Capture | In place, with Ramp up to watch every acquisition state. Interference experiment 6 links here. | Kept, rewritten in place |
| 9 | Why the demod stays on it | In place, a near-variant of Learn 10 that keeps `only` (8PSK 2/3 at 16 dB), `peakDb: 12` and the Interference link `/interference/?tab=experiments&lesson=6` exactly (a test pins it). Cut to 600. | Kept, rewritten in place |
| 10 | What monitoring sees | In place: every monitor row together, the per-signal rows as simulator truth, CID. | Kept, rewritten in place |
| 11 | Defense: authenticate content | Variant of Learn 11 and 12. Keeps the list of what authentication cannot protect, and the "illegal" sentence. Shows the next-lab link, as the last experiment does today. (Built: "Encryption alone does not prove origin" was dropped at clarity review, because the path never teaches encryption. The text says a signature "protects the content, not the link" instead.) | Kept, rewritten as a variant |

The ramp captions (`rampCaption`) are learner text too and are rewritten to the same standard. The plan lists, for each experiment, the setup, each number the text quotes, the Try and its answer, and the `uses` list, so the stand-in reviews them at plan review. The Try answers this design gives (experiments 2, 3, 4 and 6) are fixed.

**Try questions for experiments 1, 5 and 7 to 11 (stand-in ruling 2).** The plan decides each: the question, every control its answer depends on with that control's value, and the answer, pinned in a test against the model under exactly those conditions. Each has exactly one answer, read from one value on screen. An experiment with no sensible single-answer Try says so in the plan and has none.

**Wording experts see (stand-in ruling 3).** The 14 block notes, the alert lines, the chain key, the IQ canvas labels and the ramp captions are drafted by the builder to `learnerTextFaults`, keeping every fact today's text states. The plan lists every one in a table headed "Text experts see", today's text beside the new, and the stand-in approves the table at plan review. Owner item 7 points to that table.

### Concepts and glossary (stand-in)

**New in the DVB-S2 Overlay Lab, all from Learn, in order of first use:**

| id | Step | Source |
|---|---|---|
| `transport-stream` | 1 | new: "The stream of packets that carries a channel’s video, audio and service information, including the IDs a receiver uses to find the channel." |
| `plheader` | 1 | `fromTerm('PLHEADER')`, reworded (below) |
| `ldpc` | 2 | `fromTerm('LDPC')` |
| `bch` | 2 | `fromTerm('BCH')` |
| `overlay` | 4 | new: "A second signal of the same kind sent on the same frequency as a carrier, from another uplink, which the satellite relays along with the carrier." |
| `es-n-i` | 4 | `fromTerm('Es/(N+I)')`. Interference left it a term with no concept, and this lab shows it on four readouts |
| `service-monitoring` | 6 | new: "Watching whether a service decodes and how clean the service’s signal is, such as MER, not only the service’s level, because an overlay can take a service down while the level barely moves." |
| `acquisition` | 8 | new: "The steps a receiver takes to lock onto a signal: search for frame headers, frame sync, carrier lock, then FEC lock." Builds on Interference's `reacquisition`, the time these steps take |
| `capture` | 9 | new: "A receiver locking onto a stronger signal of the same kind instead of the wanted carrier. Until FEC decodes the stream, the receiver cannot tell whose signal the receiver follows." |
| `service-identity` | 9 | new: "The channel name and IDs carried inside the decoded stream, which show whose channel a receiver is decoding. They can be read only after FEC locks, and a label is evidence, not proof." |
| `hysteresis` | 10 | `fromTerm('Hysteresis')` |
| `content-authentication` | 11 | new: "A signature check on decoded content, so a receiver shows only content the channel’s owner signed. It keeps injected content off screen but cannot restore the service." |
| `cid` | 12 | `fromTerm('CID')`, reworded (below) |

Builder wording may differ, but every new definition must pass `learnerTextFaults`, and no new name may match a glossary term. None does: Transport stream, Overlay, Service monitoring, Acquisition, Capture, Service identity and Content authentication are not terms in `lib/suite.js`. Every concept in "Used from earlier labs" already exists in `lib/concepts.js` (checked 2026-12-05), and none of the 13 new ids does.

**Glossary (owner item 3):**
- **Reword `PLHEADER`.** Today: "The DVB-S2 physical-layer header. It marks each frame and carries its MODCOD in very robust modulation." New: "The DVB-S2 physical-layer header. It marks the start of each frame and carries the frame’s MODCOD, sent in a very robust modulation." The "its" is ambiguous for a new learner.
- **Reword `CID`.** Today: "Carrier ID. A low-level identifier added to a cooperating carrier, so an operator can tell who is transmitting it." "Low-level" means nothing to a new learner. New: "Carrier ID. A weak identifying signal sent with a cooperating carrier, so an operator can tell who is transmitting the carrier."
- `LDPC`, `BCH`, `Es/(N+I)` and `Hysteresis` read true and use only ideas taught by their step. "Inner" and "outer" in LDPC and BCH are explained in step 2's text.
- `QEF` and `NOC` stay glossary terms with no concept. No step needs them.
- No new terms.

**Crest factor and PRF (the Interference owner item): not introduced here either** (owner item 2). This lab's model has no pulsed signal and no peak-to-average modelling: the overlay is a steady DVB-S2 signal, and the TWTA works on average drive. Teaching crest factor here would state something the screen does not show. Both already have an honest home as the C-band site's field notes and glossary entries. Neither is a concept, so the walk needs nothing.

**Used from earlier labs:**
- Floor: `noise`, `satellite-relay`.
- Lab 1: `carrier`, `roll-off`, `occupied-bandwidth`, `hpa`, `cn`.
- Mixer: `lnb`, `transponder`, `twta`, `compression`, `saturation`, `c-n-i`, `link-margin`, `lock-state`.
- Link Budget: `es-n0`, `modcod`, `fec`, `throughput`, `mer`.
- Interference: `interference`, `cw`, `iq`, `constellation`, `modulated-interference`, `reacquisition`, `power-robbing`, `geolocation`.

**The walk.** `dvbs2` joins `REWORKED` in `lib/concepts.test.js`, with Learn's 12 steps first, then the 11 experiments, plus a test of that order and a test that this lab introduces `overlay`, `capture`, `hysteresis` and `content-authentication`.

### Text rules (stand-in, the earlier labs' lessons applied from the start)

- **No step passes on arrival**, and a test proves it for all 12.
- **Every quoted number is pinned to the model**, at the screen's one decimal. A difference the text states is the difference of the two readings as the screen shows them (step 6's 4.5 dB is −2.5 against −7, and Corrections 1 and 2).
- **No text or check reads a random value.** The IQ samples, the measured MER and the picture's broken blocks are random each frame. Texts quote `levels`, `settle`, `monitor`, `videoState` and the receiver state, which are not. MER is quoted only as "far below its normal 16.0 dB" or "about".
- **The receiver's timings are quoted as "about"**, to the tenth of a second the model gives at 80 ms frames (2.6 s, 2.7 s, 3.1 s, "about 3 s"), because a slow frame stretches them.
- **Every text that reads a live value is guarded for every state the shown controls can reach.** A live sentence is written per branch, and every branch is true in the state that selects it. That includes:
  - every receiver state on either signal: Locked, Marginal, Demod locked, FEC failing, Lost, Searching, Frame sync, Carrier lock, FEC lock, and no source;
  - step 2 overshot to FEC failing (a live Do line: the Receiver row reads Demod locked, FEC failing, which is step 3's state, so raise Link C/N one step);
  - the overlay pushed past +3 dB in steps 4 to 7, which leaves the carrier (the step 5 sample line, with Restart step);
  - Link C/N moved in any step from 5 on (a live line: set Link C/N back to 16 dB, Correction 5);
  - step 7 with a MODCOD that does not decode, and with the overlay moved off −3 dB;
  - step 8 or 9 overshot to a full capture;
  - step 9 passed anywhere from +7.5 dB, so What happened quotes the overlay's reading live, never a +10 dB number;
  - step 10 lowered past −3 dB before Part 1 was read, or lowered far past −3 dB (the release sentence reads the overlay row live);
  - step 11 with the overlay lowered first, so the carrier's content verifies;
  - step 12 lowered only to a level where the carrier is Marginal (not passed: a live Do line asks for −15 dB or lower), and step 12 with Content authentication unticked (Content signature reads off);
  - step 10 lowered from +10 dB but stopped above −1.5 dB, where the receiver still decodes or fails on the overlay outside the window;
  - Link C/N at the 6 and 24 dB ends of the slider.
- **The Restart note (the Interference `fixed()` trigger).** A What happened that quotes the setup's readings appends "These readings are from the step’s setup with the Do done. Restart step and do the step again to see them." whenever a shown control outside the step's own list has moved, or the step's `done` no longer holds. Because `done` reads the receiver, a receiver that has since left the expected signal triggers the note too. A part written live for every state never takes the note, so the note never sits beside a sentence that already describes the screen.
- **Each part is at most 600 characters**, and What's happening plus Do at most 700, on rendered text, in every live Do.
- **The writing rules in Constraints** hold for every part.
- **Links.** Keep the three outbound links (experiments 3, 5 and 9) exactly. Step 12 shows "Open the Simulator tab" (`tab: 'simulator'`). Learn steps carry no links into other labs, because their lesson numbers may move.
- **Header subtitle.** Reworded for the new audience, for example "What a DVB-S2 receiver does when a second signal lands on the receiver's channel, how operators spot the overlay, and how operators defend the service" (no "it" or "its", stand-in).

### Safety in Learn (stand-in)

Learn keeps every limit and adds nothing that could aim or drive a transmitter:
- The overlay is set only relative to the carrier. No step names a transmit power, an EIRP, a frequency, a location or a real satellite.
- `model.js` keeps its header: no bitstream, encoder, IQ export or transmit path. Learn adds no simulation, so nothing new could drive a transmitter.
- Every effect step's What happened says how an operator recognizes the effect or what to do: the margin before the picture (2), the demod and FEC split (3), clouds on the IQ plot (4), the history plot (5), MER and service alarms over the level alarm (6), a robust MODCOD (7), Tracking and Unknown signal (8), the identity alarm (9), hysteresis delaying recovery (10), authentication (11), restore, report and geolocation (12).
- Capture is taught as receiver behaviour and its detection, never as a recipe. Step 9 says a receiver follows only a signal that matches the receiver's settings, so most co-channel interference just denies service, as today's lesson 8 does. No text lists what an overlay must match (owner item 5).
- Ramp up and Ramp down stay out of Learn.
- Step 12 says unauthorized transmission to a satellite is illegal, and the safety note shows at every step, in both tabs.

### Open roadmap items (stand-in)

- **SatLab-1 and the TWTA are not unified across labs:** not folded in. Step 2 says this lab sets C/N directly, so its numbers differ, as today's lesson 1 does.
- **Throughput ignores framing overhead:** left to the Troubleshooter piece. Step 7 compares data bits per symbol, not Mbit/s, so nothing it says depends on the overhead.
- **The Troubleshooter's analyzer scale:** not this lab's.

### Risks in the current code (stand-in)

1. **One state, no tabs.** `S` holds the parameters, receiver, history, `merBase`, time, pause, ramp, block and `kept`, and `applyLesson` applies every earlier `set` cumulatively. Learn needs its own copy of each, and every setup must set them all, or a pause, a ramp or a block leaks into the next step.
2. **The receiver is a time-driven state machine.** A step's state depends on history, so every setup uses `settle(p, peak)`, and every check runs on every frame (`learn.check` in `loop`) and on Pause. Today `loop` re-renders the lesson only on a state change (`shownState`). Dragging the slider fast skips levels, which is why step 10 records its hold rather than requiring a slow drag.
3. **The default block is the Demodulator.** At step 1 its note would describe a hidden row. The setup sets the block.
4. **`merBase` ratchets up.** The C/N handler sets it to `Math.max(merBase, cnDb)`, so a learner who raises C/N to 24 at step 2 would move Normal MER for the rest of Learn. Every Learn setup resets it to 16.0 dB.
5. **The phone dock's Ramp button clicks `#ramp`** whatever the tab. In Learn it would start a ramp on Learn's state. It must show and act only in the Simulator.
6. **`ratioDb` is disabled while the overlay is off.** Learn hides Overlay signal present, so every setup from step 4 sets the overlay on, and a test checks the slider is enabled wherever it shows.
7. **`mountSuite` hooks `#lessonText`** for the related-link line. The Simulator keeps `#lessonBox` and `#lessonText`, and the Learn panel uses its own `lFoot`.
8. **Learner text faults and length.** Lessons 7 (728 characters) and 9 (691) pass 600. The 14 block notes are fragments. The IQ canvas labels ("tracking: expected service", "no phase lock"), the chain key, the alert lines and the ramp captions are learner text too. All run through `learnerTextFaults` and the caps in the tests.
9. **Tests read this lab's files as text.** `interference/test/address.test.js` reads `dvbs2/src/lessons.js` for both Interference links and imports its `LESSONS`, and `interference/test/lessons.test.js` pins `/dvbs2/?lesson=8`. The file keeps its name, its export and its links, and the Interference test changes with its own link.
10. **Fit.** Today's IQ plot is 300 px, the history 170 px, and each chain row wraps to two lines at the centre column's width. With What happened open, steps 6, 9, 10 and 12 are the likely misses.
11. **A blocked picture colours blocks oddly.** `blockHealth` returns `id === 'demux' ? 'bad' : 'bad'`, so Demux + auth and the Video decoder both turn red when authentication blocks content. Step 11's text names only the Decoded video box and Content signature, so the text does not depend on which blocks turn red. The builder removes the dead ternary and keeps both red, so the expert view does not change (my call).
12. **The history legend is one `<p>`**, so the legend shows whole from step 5, and step 5's text explains every item, including the dotted line used at step 10.
13. **No step may quote a frame-timed value as exact.** The lock timelines in steps 8, 10 and 12 come from `RELOCK_STEPS` and the 0.7 s Lost hold, but real frame times vary, so the texts say "about".
14. **The sweep's size.** Each grid state needs `settle` (about 90 receiver steps) and a short run of frames to reach the state the shown controls lead to. The sweep samples the receiver states rather than running every path, and the full suite stays under its 4-minute budget.
15. **The C/N loophole** (Correction 5). Link C/N moves both Es/(N+I) values, so a lower C/N can reach a state early (step 8 at +2 dB) and a higher C/N can reach one at a weaker overlay (step 9 at +7 dB). Every check from step 5 on pins Link C/N at 16 dB.

### Testing (my call, from the Peaker, Mixer, Link Budget and Interference runs)

In `dvbs2/test/`, beside today's `model.test.js`:

- **`steps.test.js`**
  - 12 steps in the order above, each with three parts and its `introduces` and `uses` from the step table.
  - Every setup is the base plus its own changes, sets the receiver by `settle`, clears the history, resets Normal MER to 16.0 dB, picks the block and unpauses, and sets nothing the step's text does not account for.
  - No step passes on arrival: every `done` on its setup view, with nothing seen, is false.
  - Step 2 passes at Link C/N 7.5 and 7.0 dB, and fails at 8.0 and 6.5 dB. Step 3 passes at 6.5 and 6.0, fails at 7.0.
  - Step 4 passes at −10 dB, fails at −10.5 and −9.5.
  - Step 5 passes at −7, −3 and +2.5 dB on the carrier, fails at −7.5 dB, fails once the receiver tracks the overlay, and fails at −10 dB with Link C/N 6.5 dB (Correction 5).
  - Step 6 passes at −2.5 dB and above, fails at −3 dB.
  - Step 7 passes on QPSK 1/2 only, fails on every other MODCOD, and fails on QPSK 1/2 with the overlay moved off −3 dB.
  - Every check from step 5 on fails with Link C/N moved off 16 dB.
  - Step 8 passes once the receiver reaches Carrier lock on the overlay after a move to +3 dB, run frame by frame at 80 ms, and fails during Lost, Searching and Frame sync. It fails at +2 dB with Link C/N 6 dB, though the receiver takes the overlay there.
  - Step 9 passes from +7.5 dB, fails at +7 dB, and fails at +7 dB with Link C/N 24 dB, though the overlay decodes there.
  - Step 10 records nothing on arrival at +10 dB, fails on the release alone (+10 dB straight to −3 dB with no input event in the window), passes on hold then release (an input event or a frame at −2 dB, then −3 dB), fails with the release caused by Link C/N 6 dB, and clears its record on arrival, Back and Restart.
  - Step 11 passes with the box ticked while captured, fails with the box ticked after the overlay was lowered.
  - Step 12 passes at −15 dB and at −30 dB once the carrier reaches FEC lock (about 2.7 s at 80 ms frames), fails before FEC lock, and fails at −8 dB, where the carrier reads Marginal.
  - The Restart note shows when a shown control outside the step's own list moves, or `done` stops holding, and never on a live part.
- **Pins against the model.** Every number a part states is rendered from the model and pinned, step by step, at the screen's one decimal. That covers every row of the scenario table, including the corrected figures: 1.2 at −8.5 dB, 1.4 at +8.5 dB, Marginal then Locked for QPSK 1/2, and the about 2.7 s and 3.1 s restore timeline, run frame by frame at 80 ms. The timings are pinned to the tenth of a second the text quotes.
- **The length sweep, one test.** For each step, it builds a grid of every control that step shows, minus its `hide` list. Each control takes its min, its max, its setup value and every value the text names, one at a time and in pairs. Every MODCOD, authentication on and off, and Paused or not are added where shown. For each grid state the receiver is settled, then run a short burst of frames, sampling every reachable receiver state on either signal (risk 14). For each state it renders all three parts and checks:
  - `learnerTextFaults` is empty;
  - each part is at most 600 characters, and What's happening plus Do at most 700;
  - the text holds no "NaN", "undefined", "Infinity" or "–".

  The same sweep runs over every experiment, one control at a time, with every control, the ramp captions, the 14 block notes, the alert lines, the chain key and the IQ canvas labels.
- **The experiments, applied cumulatively.** Applying experiments 1 to N with no learner input reaches the state each text describes: experiment 8 captures, experiment 9 holds on the overlay at −2.5 dB. Each Try answer this design fixes (experiments 2, 3, 4 and 6) is pinned against the model under the conditions its Try names.
- **Show rules.**
  - Every row a step shows exists in the page as a `data-row`.
  - No step shows a row from the "hidden for all of Learn" list.
  - Every shown row sits in a section that the same step shows.
  - `shownRows` adds each step to the ones before and drops the step's own `hide` list. Step 7 hides `cnDb`, and step 8 shows `cnDb` again.
  - `ratioDb` is enabled wherever the step shows it.
  - `sourcesBox` and `safetyNote` show at every step.
- **The named-row fit test (the Interference `HIDE` and `FIT` pair).** `HIDE` pins each step-level hide list the 1280×800 measure needs, and a test checks each list hides nothing the step's text names. `FIT` pins, per step whose named rows sit low, the largest What's happening plus Do length the measure allowed, and a test checks every rendered What's happening plus Do stays under that cap. A comment above each entry records the measured bottom edge, as Interference does.
- **Page.**
  - The Simulator looks and behaves as today's page, apart from the rewritten texts and the "Guided experiment" heading.
  - Learn and the Simulator keep separate parameters, receivers, histories, Normal MER, pause, block and address. A change in one tab leaves the other alone, and a frozen tab resumes as left.
  - The Ramp dock button shows and acts only in the Simulator.
  - The addresses in the link table open what it says, and Interference experiment 6's rewritten link opens experiment 8.
- **`address.test.js`**, a copy of Interference's, for `TABS = ['learn', 'simulator']`.
- **Concepts, the walk.** The walk passes with `dvbs2` added: Learn's 12 steps, then the 11 experiments, and a test checks that order. Every new concept is introduced once, every glossary-backed concept takes the term's text (with the two rewordings), and no new name matches a glossary term.
- **Browser.** Every step at 1280×800, passed, with What happened open on the longest text, and every element in the measure table ending at 785 px or less. Phone width at QA.

### Order of work (my call)

1. The `data-row` hooks on controls, rows, chain rows, key spans, notes and sections. The `blockHealth` tidy. Tests that the Simulator looks the same.
2. The tab shell (`learn`, `simulator`), `address.js`, Learn's own state and receiver loop, the Learn panel and the three-column Learn layout, the phone order, the jump list and the dock button rule. Interference experiment 6's link and test.
3. The 12 steps in `src/steps.js`, `shownRows` with `hide`, the concepts, the two glossary rewordings, and the walk adding the DVB-S2 Overlay Lab. The 1280×800 measure, `HIDE` and `FIT`.
4. The 11 experiments rewritten, the ramp captions, block notes, alert lines, chain key and IQ labels, the header subtitle, and the docs. The owner items below go under "For the owner" in `docs/auto-run/progress.md` at the design review.

## For the owner

1. **Old `?lesson=N` bookmarks** open Learn step N, not walkthrough step N, as in the five reworked labs. The walkthrough lives on at `?tab=simulator&lesson=N`, in the same order. Interference experiment 6's link is rewritten to that form, with its test, which changes a finished lab's file.
2. **Crest factor and PRF are still not concepts.** This lab has no pulsed or peaky signal either. They stay as the C-band site's field notes and glossary entries. Making them concepts means tagging a C-band site step in the finished Mixer Lab. Decide whether that is worth doing.
3. **Glossary rewording:** `PLHEADER` ("its MODCOD" becomes "the frame’s MODCOD") and `CID` ("a low-level identifier" becomes "a weak identifying signal sent with a cooperating carrier"). Both change the Terms dialog in every lab.
4. **Content authentication is not part of DVB-S2.** Step 11 says so and points to ATSC 3.0, as the Sources box does. Check that the step does not read as a DVB-S2 feature.
5. **Safety framing in Learn.** Learn now teaches capture to beginners, with the overlay moved by the learner. Each effect is framed by how it is recognized and answered, no step lists what an overlay must match to capture a receiver, and the ramp buttons stay out of Learn. Check that this reads as defence, not technique.
6. **Learn layout:** three columns in Learn only, a shorter IQ plot and history plot, and per-step hide lists (the transmit row from step 5, sent videos where unnamed). Where hiding and cutting text cannot fit a step, that step scrolls, and the controller adds a note naming it. You might prefer every panel shown, with the learner scrolling.
7. **Text experts see changes.** The 14 block notes ("Compresses the video…", "Selects the service…") are fragments today and become sentences. The alert lines, the chain key, the IQ canvas labels and the ramp captions are rewritten to the same standard, and the guided box is headed "Guided experiment". Every old and new string is listed side by side in the plan's "Text experts see" table.
8. **The Simulator keeps today's cumulative experiment setup** (each experiment applies every earlier `set`, and `only` lends a MODCOD and gives the learner's back), where the other reworked labs apply each setup fresh. Keeping it avoids changing an expert tool. Every Try therefore names the C/N and MODCOD its answer assumes. You might prefer fresh setups.
9. **Random drawing in Learn.** The IQ dots, the measured MER and the broken picture blocks stay random each frame, as today. No text or check reads them.
10. **Illustrative thresholds quoted to beginners.** The demodulator's −3.0 dB hold and −1.5 dB acquire, the +1.0 dB level alarm and the 3 dB MER alarm are this lab's settings, not a real modem's. The steps say "in this model". You might want a real modem's figures instead.

The existing "For the owner" items on throughput and on SatLab-1 and the TWTA already cover this lab, so they gain no new entry.

## Left to the builder

- Each step's exact text and setup view, written to the writing standard and checked against the screen. The sample texts set the voice.
- How step 10 records the hold and the release, within the rule above (hold first, recorded on the slider's input event and on frames after the learner lowers the overlay from +10 dB, cleared on arrival, Back and Restart).
- How `shownRows` takes the step-level `hide` list, and each `HIDE` and `FIT` entry, from the 1280×800 measure.
- The exact column widths of the Learn layout and the Learn heights of the IQ and history plots, as long as every measured element ends at 785 px or less.
- The exact rewording of each experiment, its Try and its `uses` list, listed in the plan for the stand-in's review. The Try answers fixed here stay.
- The exact wording of the new concept definitions, within `learnerTextFaults`. The block notes, alert lines, chain key, IQ labels and ramp captions are drafted by the builder but listed in the plan's "Text experts see" table for the stand-in's approval (ruling 3).
- The sample density of the length sweep's receiver states, within the suite's 4-minute budget.
