# Interference Lab: part 3 rework design

Status: approved by the stand-in on 2026-12-05, with the review's edits made in place. "Stand-in answers to the open questions" settles the builder's 7 questions. Answers marked "stand-in" come from the stand-in's brainstorm (`.superpowers/sdd/interference-brainstorm.md`). Calls marked "my call" are the drafter's, mostly where the brainstorm met the code or the model. It follows the umbrella design, `2026-12-03-part3-audience-rework-design.md`, and copies the shape of the Link Budget design, `2026-12-05-linkbudget-rework-design.md`. Every number below was run through `interference/src/model.js` on 2026-12-05 and is quoted as the screen shows it, to one decimal. Where the brainstorm and the model disagree, the model wins, and "Corrections to the brainstorm" lists each case.

## Intent

The Interference Lab is the lab after Link Budget. A learner arrives having built Es/N0 from noise alone: the uplink, the downlink, intermodulation and nonlinear distortion. They met interference once already, on the Mixer Lab's C-band site, where 5G and radar landed in a receiver's band and C/(N+I) counted that power with the noise.

Today the lab opens on "Guided experiments": 18 lessons, each one a paragraph that sets a scenario and explains it, with no hands-on check. The first lesson names Es/N0, MODCOD and margin in two sentences. Lesson 2 names CW, C/I, C/(N+I) and power density at once. The IQ plot, the waterfall, the test points, the polarization picker and the power bar are all on screen from the start, and none is explained before a lesson leans on it.

This rework answers the operator's question: something is hurting my carrier, so what is it, where does it enter, and what do I do about it? A working link has margin, and interference is one more thing that eats it. The Learn ramp ends where the Diagnose tickets make sense, because every cause and every evidence answer on a ticket has had its own step.

## Goals

- A Learn tab first: a 19-step ramp from "interference adds to noise" to responding to and reporting an interferer.
- Today's three modes stay whole as tool tabs: Experiments (today's "Guided experiments"), Diagnose and Sandbox. All 18 lessons stay, as experiments rewritten to the writing standard.
- The Interference Lab joins the concept walk, including the 11 Diagnose tickets. Every new concept is introduced before use, and every earlier concept it uses was introduced in lab 1, Peaker, the Mixer Lab or Link Budget.
- Learn runs on the real controls, through the shared `lib/learn.js`.

## Non-goals

- New simulation. The additions are the `data-row` hooks, the Learn layout, `liveState` judging the other carrier, and the row and button renames in owner item 2.
- Changing the safety limits. Learn keeps every one and adds nothing that could aim or drive a transmitter.
- Unifying SatLab-1 and the TWTA across labs (a roadmap open item).
- Fixing the throughput's missing framing overhead. The umbrella gives that to the Troubleshooter piece.
- Changing Diagnose's scoring, such as accepting more than one evidence answer per cause (owner item 6).

## Anti-goals

- A Learn step that shows a control, row, button or plot the learner hasn't been told about.
- A step that passes on arrival, or without the learner doing the thing it teaches.
- Anything a learner does in Learn leaking into the tool tabs, or the reverse.
- A number in the text that the model does not give, or a text that quotes a random value.
- A step that teaches an effect without saying how an operator recognizes it and answers it.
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

- **Fictional satellites.** The umbrella: "the Interference and DVB-S2 labs keep fictional satellites and their safety limits." The stand-in brief (`docs/auto-run/stand-in-brief.md`) may not change "the safety limits for the Interference and DVB-S2 labs (fictional satellites, no bitstream encoder, no IQ or SDR output, detection taught with every effect, unauthorized transmission stated as illegal)". SatLab-1 stays the only satellite, levels stay relative to your carrier, and the page's note stays word for word: "SatLab-1 is fictional, and levels are relative to the carrier. Interfering with satellite communications is illegal. This simulator is for learning to recognize and resolve it."
- The writing standard and `learnerTextFaults` apply to Learn, all 18 experiments, the Diagnose ticket texts and the page's notes. Step text is built from live numbers, so the tests run on rendered text, not on the template source.
- Learner text: no semicolons. "The noise floor" only for the analyzer screen. Elements are located by naming their box, such as "the C/I row, in the Site comparison box". Nouns are repeated instead of "it" or "its". Each part is at most 600 characters.
- No network, clock or random value in any Learn text or check. The trace noise and the IQ dots stay random in the drawing (owner item 7).
- Stack and phone width as the umbrella states.

## Approaches considered

**Tabs (stand-in):**
- **`Learn | Experiments | Diagnose | Sandbox` (chosen).** Today's page already has three modes in its `nav`. Each becomes a tool tab, and Learn goes first. That is the least change, and no expert loses a tool or a workflow. "Experiments" is Peaker's word for the same thing.
- Merging Experiments into Sandbox, as Link Budget's Calculator holds its experiments. Rejected: Sandbox shows the source picker and every transmit control, which the experiments hide on purpose, and Diagnose's hiding rules would tangle with it.
- Fake simplified controls in Learn. Rejected for Peaker's reason: the learner would relearn the controls.

**Hiding in Learn (stand-in, the Mixer and Link Budget pattern):** each element gets a `data-row` name, and `body[data-tab=learn] [data-row]:not(.shown)` hides it. A step's `show` list adds to everything earlier steps showed, and step 18 adds a step-level `hide` list, as Link Budget's step 17 does. Steps 14 to 17 may take one too, of site rows only, if the 1280×800 measure needs it (answer 3).

**Learn's state (stand-in):**
- **Its own (chosen).** `S.learn` holds Learn's parameters, test point, polarization and pause. The tool tabs keep today's `S.params`, which each of them already resets on entry.
- One shared state, as today. Rejected: step 9's Pause or a step's test point would leak into the next tab.

## Decided

### Tabs and addresses (stand-in)

- **Experiments** is today's "Guided experiments" mode, whole: the same page, the guided box headed "Guided experiment", and the transmit controls shown only for experiments marked `tx`.
- **Diagnose** is today's "Diagnose it", unchanged: shuffled tickets, hidden detail rows, the cause and evidence buttons. The button is renamed "Diagnose", so it matches the "Open the Diagnose tab" button that `lib/learn.js` builds from the tab id (owner item 2).
- **Sandbox** is unchanged: every control, the source picker, Reset sandbox.
- `?tab=learn|experiments|diagnose|sandbox` picks the tab. A `tab` always wins.
- No address opens Learn at step 1.
- `?lesson=N` or `?lesson=<id>` alone opens Learn step N, which matches the four reworked labs. An unknown step opens step 1.
- `?tab=experiments&lesson=N` opens experiment N. The Experiments tab writes that address, so a refresh lands in the same tab. Experiments keep today's order, so old lesson N is experiment N.
- Diagnose writes `?tab=diagnose` and Sandbox writes `?tab=sandbox`, with no `lesson`. Tickets stay shuffled per visit, as today.
- Learn writes `?lesson=N` through `lib/learn.js`.
- The Experiments tab opens on experiment 1 with today's defaults.

**Old links.** A repo-wide search for `/interference/` finds:

| Link | Today | After |
|---|---|---|
| `index.html` tool card, `lib/suite.js` LABS and next-lab links, `README.md`: `/interference/` | lesson 1 | Learn step 1 |
| `mixers/src/lessons.js:171`, Sat downlink experiment 3: `/interference/?lesson=11` ("See what this does to shared carriers: Power robbing") | lesson 11, Power robbing | rewritten to `/interference/?tab=experiments&lesson=11`, the same experiment. `mixers/test/lessons.test.js:89` pins the href and changes with it |
| `dvbs2/src/lessons.js:43`: `/interference/?lesson=2` ("Review how interference adds to noise") | lesson 2 | rewritten to `?tab=experiments&lesson=2` |
| `dvbs2/src/lessons.js:69`: `/interference/?lesson=6` ("See what reacquisition time costs") | lesson 6, Swept | rewritten to `?tab=experiments&lesson=6` |
| An outside bookmark to `/interference/?lesson=N` | lesson N | Learn step N (owner item 1) |

The three in-repo links go to experiments, not to Learn steps, because an experiment stands on its own and a Learn step leans on the steps before it. `docs/superpowers/plans/2026-12-04-mixer-rework.md` also names the old link, but plans are history and are not edited.

**Files.** Two tests read `interference/src/lessons.js` as text: `linkbudget/test/address.test.js` wants `'/linkbudget/'` in it, and `mixers/test/address.test.js` wants `/mixers/?scene=satTx&lesson=3`. So the experiments stay in `src/lessons.js` as `LESSONS`, both links stay, and Learn goes in a new `src/steps.js` as `STEPS`, the Mixer and Link Budget split.

### State (stand-in)

- `S.learn` holds Learn's parameters, test point, polarization and pause. The tool tabs keep `S.params`, `S.view`, `S.pol` and `S.paused` as today.
- Nothing crosses between Learn and the tool tabs: not the parameters, the spotlight, the test point, the polarization, nor the address.
- Returning to Learn keeps the state as the learner left it, as in Link Budget, with Restart for a clean start.
- **Learn's base** is today's `DEFAULTS`, with the interference off until step 2. Every step's setup is the base plus the step's own changes (the Link Budget `fullSetup` rule), so every number the text quotes holds on arrival. A setup also sets the test point, the polarization (Yours) and unpauses.

### Scenario (stand-in, checked against the model)

SatLab-1 is fictional: one 36 MHz transponder, your carrier at −8 MHz and another station's carrier at +8 MHz, both 5 Msym/s and 16APSK 3/4, Site A and Site B both receiving. Interference levels are relative to your carrier, as the model and the safety limits require. Step 1's text says this lab uses simpler link constants, such as a 150 K receive system, so its numbers differ from Link Budget's, as today's lesson 1 already says.

| Quantity | Value from `model.js` (Site A unless noted) |
|---|---|
| Clear link | Es/N0 16.7 dB, 16APSK 3/4 needs 10.2 dB, margin 6.5 dB, Locked at both sites. C/N uplink 22.0, C/N downlink 20.0, C/IM 22.8 dB. Output 1.9 dB below saturation. Power shares: each carrier 49%, uplink noise 2% |
| CW tone on your carrier, −30 dB | C/I 30.0, Es/N0 16.5, margin 6.3, Locked |
| CW tone, −15 dB | C/I 15.0, Es/N0 12.7, margin 2.5, Locked, at both sites |
| The cliff, 0.5 dB steps | Locked down to −13 dB (margin 1.2 at −13), Marginal from −12.5 to −11.5 dB (0.8 at −12.5, 0.1 at −11.5), Demod locked, FEC failing from −11 dB (−0.3). Lost from +2 dB (Es/N0 −3.3) |
| Tone between the carriers (0 MHz) | at −10 dB the tone's line tops out at +6.8 dB. At −17 dB the line reaches 0.0 dB, the height of your carrier's flat top (0.1 dB). One analyzer bin is 52/511 = 0.102 MHz, and 10·log10(5 / 0.102) = 16.9 dB, about 17 |
| CW −7 dB on your carrier | C/I 6.8, Es/N0 6.4, margin −3.8, Demod locked, FEC failing at both sites. Other carrier Locked, 6.1 dB |
| CW −7 dB moved to +8 MHz | yours Locked 6.1, C/I shows a dash. Other carrier FEC failing, −3.8. Up to 2 MHz off a carrier's centre the tone lands in full, at 2.5 MHz off it lands in part (−1.2), and from 3 MHz off it misses |
| QPSK 3/4, CW −20 dB on your carrier | Es/N0 15.0, margin 11.0. At −9 dB: Es/N0 8.2, margin 4.2, Locked. QPSK 3/4 needs 4.0 dB |
| QPSK 3/4, Narrowband 3 MHz at −9 dB | Es/N0 8.3, margin 4.2. Same damage as the tone, a cloud instead of rings. MER on the IQ plot averages about the same as Es/N0, but each draw is random |
| CW −7 dB changed to Wideband (36 MHz, centre −8) | C/I 15.5 (+8.7 dB on the screen's readings, and 10·log10(36 / 5) = 8.6), margin 2.8, Locked. Noise floor beside carrier +3.8 dB, In-carrier N+I +4.2 dB. The other carrier falls to 3.0 dB of margin |
| Swept, 0 dB, span 32 MHz, period 8 s | above threshold 81% of each sweep, usable about 72% after relock time. Site A is not Locked about 28% of the time. Reacquiring shows after each crossing |
| CW −7 dB, Enters on Downlink | Site A FEC failing, −3.7. Site B Locked, 6.5. Nothing changes at Transponder output |
| Rain fade 6 dB | Carrier change −6.0, Beacon level −6.0, Noise floor beside carrier +1.2, Es/N0 9.8, margin −0.4, Demod locked, FEC failing. Site B untouched |
| Antenna mispointing loss 6 dB | Carrier change −6.0, Beacon level −6.0, Noise floor beside carrier −2.0, Es/N0 12.9, margin 2.7, Locked |
| Adjacent satellite (downlink, partial 10 MHz at −8, −14 dB) with 2 dB mispointing | C/I 9.0, margin −2.1, FEC failing, Beacon level −2.0. Site B Locked. At 0 dB mispointing: C/I 17.0 (+8.0, of which +2 is your carrier and 6 dB the neighbour falling), margin 3.6, Locked |
| Cross-pol (uplink, partial 8 MHz at −6, −3 dB) | both sites FEC failing, −5.1. On opposite pol reads +15.0 dB at both sites. On Opposite, the block at −6 MHz rises from 0.8 to 9.5 dB on the trace, and the other carrier's flat top at +8 MHz falls from −0.4 to −13.6 dB. Your carrier sits under the block |
| Power robbing, CW at 0 MHz | at 0 dB: carriers −1.6 dB, input share 33%, output shares 31% each carrier, 37% tone, 1% uplink noise, margin 4.7, Locked. At +10 dB: carriers −10.8 dB at both sites, input share 83%, output share 94%, each carrier 3%, C/I shows a dash, margin −4.2, FEC failing on both carriers. C/N downlink 9.2, C/IM 9.0. At Satellite input your carrier still tops out at 0.0 dB, at Transponder output −10.3 dB |
| Both uplinks faded 5 dB | ALC off: Carrier change −3.7, Es/N0 13.6. ALC on: ALC +4.7 dB, Carrier change −0.3, Es/N0 14.5. C/N uplink stays 17.0 both ways |
| Robbing tone +10 dB, ALC on | output back to 1.9 dB below saturation, carriers still −9.0 dB, ALC −7.8 dB, C/IM 9.0 → 23.0, Es/N0 6.0 → 10.4, Marginal |
| Tube input backoff | 6 dB (default): margin 6.5. 3 dB: Carrier change +1.4, C/IM 16.8, margin 4.4. 0 dB: margin −0.03, shown as 0.0 dB beside FEC failing. −3 dB and below: Carrier change +1.9, C/IM 9.0, Noise floor beside carrier +8.6, margin −1.6 on both carriers at both sites |
| Respond to CW −7 dB | Move: Position −15 to −11 MHz, −5 to +3 MHz or +13 to +15 MHz gives Locked, 6.1 dB, with the other carrier Locked. Harden: QPSK 3/4 margin 2.4 at 7.5 Mbit/s, QPSK 1/2 margin 5.4 at 5.0 Mbit/s, against 15.0 Mbit/s for 16APSK 3/4. 8PSK 2/3 still fails (−0.2). More carrier power alone peaks at +0.1 dB, Marginal, from +5.5 to +6.5 dB, and never reaches Locked. From +8 dB the other carrier fails too |
| Report case, partial 6 MHz at −8, +3 dB | Es/N0 −2.6, Demod locked, FEC failing at both sites |

### Corrections to the brainstorm (my call, from the model)

1. **CW −7 dB on your carrier gives C/I 6.8, not 6.9**, and Wideband gives **15.5, not 15.6** (the model's 6.850 and 15.547 round down). The step 8 rise of 8.7 dB still holds on the screen's readings.
2. **The cliff's margin at −13 dB is 1.2, not 1.3.**
3. **Step 2 starts at margin 6.3, not 6.5.** The setup's −30 dB tone already takes 0.2 dB. Step 2 says "from 6.3 to 2.5", and 6.5 stays step 1's clear link.
4. **Step 4's density figure.** 10·log10(5 / 0.10) is 17.0, not 16.9. The bin is 52/511 = 0.102 MHz, which gives 16.9. The text says "about 17 dB", which also matches the −17 dB Level the step asks for.
5. **Step 5's check passes from +5.5 to +10.5 MHz**, within 2.5 MHz of +8, not 2 MHz. At 2.5 MHz off the tone lands in part, and the other carrier still fails (−1.2).
6. **Cross-pol margin is −5.1, not −5.2.**
7. **Step 13's trace change is the other carrier's, not "your carriers".** On Opposite, the other carrier's flat top falls 13.2 dB. Your own carrier sits under the block, so the trace there rises with the block.
8. **Step 18's QPSK 3/4 margin is 2.4, not 2.3.** More carrier power alone peaks at **+0.1 dB, Marginal, from +5.5 to +6.5 dB**, not "−0.06 at +5 dB". It still never reaches Locked, so the step's point holds.
9. **Step 9's check is "not Locked"** (my call). The brainstorm's check named FEC failing or Reacquiring, while its Do says "anything but Locked". The check takes `liveState` ≠ Locked at the moment of Pause, so the Do, the check and the Receiver row agree.
10. **Experiment 2's Try "what Level leaves exactly 1 dB of margin?" has no answer** on 0.5 dB steps: −13 dB gives 1.2, −12.5 dB gives 0.8. It becomes "what is the highest Level that still reads Locked?" (−13 dB).
11. **Experiment 5's Try "what width puts C/I at 20 dB?" has no good answer.** With the block centred on your carrier, the widest setting (60 MHz) reaches 17.7. With today's centre of 0 MHz, C/I is not monotonic: 20.8 at 12 MHz, 13.3 at 21 MHz and 17.9 at 60 MHz. The experiment centres the block at −8 MHz, and the Try becomes "predict C/I at 60 MHz": 17.7, +2.2 dB, and 10·log10(60 / 36) = 2.2.
12. **Experiment 16: rain leaves C/I at exactly 9.0**, not "barely moves", because the model fades the neighbour's signal with yours. Margin still falls: −2.1 at no rain, −4.8 at 6 dB.
13. **Experiment 17 shows Transponder ALC with Carrier power**, because `tx` shows the whole Transmit site box. With ALC on, Carrier power +10 dB gives Locked, 4.8 dB, with the other carrier Locked at 1.5. So the Try is "with Transponder ALC off, can power alone close it?", and the text says why ALC on is not a fix: the extra power still comes from the other carrier's share.

The stand-in re-ran all 13 against `model.js` on 2026-12-05 and each holds: 6.850 shows as 6.8 (the value is 6.8496), 15.547 as 15.5, 1.187 as 1.2, 6.267 as 6.3, −1.235 at 2.5 MHz off, −5.146 as −5.1, 2.355 as 2.4 (2.3548), the +0.144 peak at +6 dB, Marginal from +5.5 to +6.5 dB, 17.666 at 60 MHz centred at −8, 20.8, 13.3 and 17.9 centred at 0, C/I 9.0 with margin −4.8 at 6 dB of rain, and 4.8 with the other carrier at 1.5 with ALC on.

### Stand-in answers to the open questions (stand-in, design review)

1. **Steps 10 and 11, what counts as seen.**
   - Step 10 has no `seen` events. The step passes on any render where Enters on is Downlink and the test point is Transponder output at the same time. A learner who opens Transponder output first, on Uplink, sees the tone there, then sets Downlink and watches the tone vanish. That passes, and it teaches the point better than the written order does. A learner who opens Transponder output on Uplink, leaves it, then sets Downlink, must open Transponder output again, because the step is about seeing the tone gone there.
   - Step 11 records Part 1 on a render with Rain fade 6 dB and mispointing 0, and Part 2 on a render with Rain fade 0 and mispointing 6 dB, each within half a slider step. The step passes when both are recorded, in either order. Arriving at the step, Back, and Restart clear both records. While both sliders sit above 0, the Do part adds one live line: "Set one of the two sliders back to 0, so only one cause acts at a time." After one part is recorded, the Do part says which part is still to do.
2. **Step 9, pausing while the sweep crosses.** Keep the design and the 8 s period, because the 81% and 72% shares and the experiment's numbers rest on it. Site A is not Locked for about 1.15 s at each crossing, twice per sweep, so a learner who watches the Receiver row has time to press Pause. A blind press works about 28% of the time, so a retry line is needed. When the learner pauses while Site A's `liveState` is Locked, the Do part adds one live line: "Site A read Locked at the moment you paused. Press Resume, above the spectrum, and pause again while the Receiver row for Site A reads anything other than Locked." A test pins that the line shows only when paused while Locked.
3. **Learn layout at 1280×800, steps 14 to 17.** The builder measures, in the browser at 1280×800, the bottom of every Site comparison row each of steps 14 to 17 names, with the step's longest rendered text and the What happened part shown. If a named row falls below the fold:
   1. The step gets a step-level `hide` list of site rows its text does not name, such as C/N uplink, C/N downlink, On opposite pol or Beacon level. As with step 18, the hidden rows come back at the next step.
   2. If the rows still do not fit, the step's text is cut.
   3. The right column or the page never scrolls to reach a row a step names.

   The plan lists each hide list the measurement needs, and the show-rule tests cover them.
4. **"Level relative to nominal carrier."** Step 2 explains "nominal", because the slider appears there and the learner moves it at once. The sample text below says so in one sentence. Step 15 has no interference on, so it needs no word on it.
5. **Step 7, Swept or Partial-band from the Type list.** The Type list keeps all five types. The list is the real control, and trimming its options in Learn would be a fake control. Step 7's What's happening already names all five, and says swept, partial-band and wideband come in later steps. What happened guards against them: its live sentences are written for Narrowband and CW only. For any other Type, What happened shows one line: "Type now reads Swept. Set Type back to Narrowband (modulated) to compare the cloud with the rings." (with the Type's name). Every later step whose Type list shows uses the same guard for any Type its setup did not choose, as the length sweep already tests.
6. **Step 17, "0.0 dB" beside FEC failing.** A display change, which experts see too (owner item 8). Every Margin reading keeps the sign of the margin, so −0.03 shows "−0.0 dB" beside FEC failing. That covers the Margin row, the Other carrier row's margin and the Sandbox text, through one shared format, while every other row keeps today's zero rule. The text guard stays as well: no text quotes a margin that shows −0.0 or 0.0 as if the margin were zero.
7. **Experiments and Diagnose tickets, numbers and lists.** The builder decides them in the plan, not the design. The plan lists, for each of the 18 experiments, the setup, each number the text quotes, the Try and its answer, and the `uses` list, so the stand-in reviews them at plan review. Tests pin each number against the model and the walk checks each `uses`. The Try answers this design already gives (experiments 2, 3, 5, 15, 16 and 17) are fixed. Every ticket takes `introduces: []`, because Diagnose introduces nothing, and its `uses` comes from its `why` text and evidence.

### Learn steps (stand-in, 19)

Each step has What's happening, Do and What happened, and passes only when the screen shows the result. "Shows" lists what the step adds to everything earlier steps showed. Names are the `data-row` names under "Show rules". "Base" is Learn's base. Every number is the model's, as the scenario table gives it.

| # | Step | Setup | Shows | Do | Check | Introduces / uses |
|---|---|---|---|---|---|---|
| 1 | **Two sites, one satellite** | base, Site A receiver | `specBox` (spectrum only), `view:A`, `view:B`, `siteBox`, `site:receiver`, `site:es`, `site:margin`, `site:cnUp`, `site:cnDown`, `site:cim` | What's happening starts from Link Budget and the C-band site: SatLab-1 is fictional, one 36 MHz transponder, two carriers, two receive sites. It says where everything on the spectrum is: Yours, Other, Beacon, and the vertical axis as density in a 100 kHz RBW with 0 dB at the top of your carrier. Es/N0 16.7 dB adds the three noise rows, as in Link Budget, and 16APSK 3/4 needs 10.2 dB, so margin is 6.5 dB. Do: switch the spectrum to Site B receiver. What happened: the same healthy picture, Locked at both sites. Comparing sites comes back in step 10. | The test point is Site B receiver. | — / `satellite-relay`, `transponder`, `carrier`, `spectrum`, `rbw`, `beacon`, `es-n0`, `cn`, `intermodulation`, `modcod`, `link-margin`, `lock-state` |
| 2 | **Interference adds to noise** | base, CW at −8 MHz, −30 dB | `interfererBox`, `icDb`, `site:ci` | The C-band site's interference was any unwanted signal in a receiver's band. The setup turned on a simulated tone, a test tone like lab 1's, sitting on your carrier 30 dB below your carrier. C/I reads 30.0 dB. The tall spike is explained in step 4. Do: raise Level relative to nominal carrier to −15 dB. What happened: C/I 15.0 dB, Es/N0 16.5 → 12.7, margin 6.3 → 2.5 dB. The demodulator cannot tell interference from noise, so the powers add, the C/(N+I) of the C-band site. An operator spots interference first as falling Es/N0 and margin. | Level is −15 dB, within half a slider step. | `interference`, `c-i` / `c-n-i`, `test-tone`, `es-n0`, `link-margin` |
| 3 | **The cliff** | base, CW at −8 MHz, −15 dB | nothing new | Raise the Level until the Receiver row at Site A no longer reads Locked or Marginal. What happened: 4 dB more interference took margin from 2.5 dB to below zero. Marginal held only from −12.5 to −11.5 dB. Error correction works almost perfectly until the margin is gone, then fails abruptly, so trend Es/N0: a falling Es/N0 warns before service drops. Lost, past +2 dB, is the C-band site's word. | Site A margin below 0, so FEC failing and Lost both pass. | — / `lock-state`, `fec`, `link-margin` |
| 4 | **A tone on the analyzer** | base, CW at 0 MHz (between the carriers), −10 dB | `offsetMHz` (Center), `cwNote`, `waterfall`, `pause` | The tone now sits between the carriers and the tone's line tops out at about +7 dB, taller than your carrier, though the tone carries a tenth of your carrier's power. Explains CW, the waterfall below the spectrum (newest at the top, colour for level) and Pause. Do: set the Level to −17 dB and compare the top of the line with your carrier's flat top. Pause helps, since the trace is noisy. What happened: the line now reaches about 0 dB, your carrier's height, though the tone has 17 dB less power. The plot shows density: the tone puts all its power in one 0.1 MHz slice, and your carrier spreads over 5 MHz, about 50 slices, about 17 dB. Compare power with C/I, never by height. On the waterfall a tone is a steady vertical stripe. | Level is −17 dB. | `cw`, `waterfall` / `test-tone`, `rbw`, `channel-power`, `spectrum` |
| 5 | **Frequency decides who is hit** | base, CW at −8 MHz, −7 dB | `site:other` | The tone sits on your carrier: FEC failing at both sites, while the Other carrier row reads Locked. Do: drag Center onto the other carrier, at +8 MHz. What happened, read live: yours Locked, 6.1 dB, the other carrier FEC failing, −3.8. When one carrier fails and the neighbour is fine, suspect something narrow on that frequency. | No interference lands on your carrier, and the other carrier's margin is below 0: Center +5.5 to +10.5 MHz. | — / `carrier`, `c-i` |
| 6 | **The IQ plot: a tone makes rings** | base, QPSK 3/4, CW at −8 MHz, −20 dB | `iqBox`, `iqNote` | Explains IQ and the constellation: each dot is one received symbol, each white cross a position QPSK may send. QPSK has four, so the pattern is easy to read, and the setup chose QPSK 3/4, which needs 4.0 dB. Es/N0 15.0, margin 11.0. Do: raise the Level to −9 dB and watch the dots. What happened: each cluster became a ring. A tone adds a fixed-size arrow that turns against your symbols. Es/N0 8.2 dB, margin 4.2, still Locked. The MER under the plot reads about the same as Es/N0, as in Link Budget. | Level is −9 dB. | `iq`, `constellation` / `symbol-rate`, `modcod`, `mer`, `es-n0` |
| 7 | **A signal with width makes a cloud** | step 6's end: QPSK 3/4, CW at −8 MHz, −9 dB, narrow width 3 MHz | `iKind` (Type), `narrowMHz` | Names the five types in the Type list in one line each, with swept, partial-band and wideband taught later. Do: change Type to Narrowband (modulated). What happened: the same power, now modulated across 3 MHz: a block with width on the spectrum, and round clouds on the IQ plot instead of rings. Es/N0 8.3 dB, about the same. Rings point to a tone, clouds point to noise or a modulated signal. | Type is Narrowband. | `modulated-interference` / `cw`, `iq`, `occupied-bandwidth`, `noise` |
| 8 | **Spreading the same power** | base, CW at −8 MHz, −7 dB | `wideMHz`, `site:floor`, `site:inCarrier` | Margin −3.8, FEC failing. Explains the two rows: Noise floor beside carrier is read just outside your carrier on the analyzer, In-carrier N+I inside your carrier, both against the clear link. Do: change Type to Wideband. What happened: the same power across 36 MHz puts about a seventh on your 5 MHz: C/I 6.8 → 15.5 dB, margin 2.8, Locked. But the wideband signal also reaches the other carrier (3.0 dB of margin) and lifts the Noise floor beside carrier row 3.8 dB. On the analyzer the wideband signal looks like a raised noise floor across the transponder, not a distinct signal. | Type is Wideband. | — / `noise-floor`, `c-i`, `modulated-interference` |
| 9 | **Swept interference** | base, Swept, 0 dB, centre 0, span 32 MHz, period 8 s | nothing new | A tone that sweeps across the transponder and back every 8 s. Explains Reacquiring: after a hit that loses the carrier, a receiver needs time to find the carrier again. Do: press Pause while the Receiver row at Site A reads anything but Locked. What happened: the link is above threshold 81% of each sweep, but recovery after each hit leaves the link usable about 72%. On the waterfall the sweep is a diagonal track. Errors on a repeating period are a clue a time-based view catches and a single sweep can miss. | Paused, with Site A's `liveState` not Locked at that moment. Paused while Locked adds the retry line (answer 2). | `swept-interference`, `reacquisition` / `waterfall`, `lock-state` |
| 10 | **Uplink or downlink?** | base, CW at −8 MHz, −7 dB | `iPath` (Enters on), `view:input`, `view:output` | Both sites fail, so the tone is on the satellite. Explains the two new test points: Satellite input, what arrives at the satellite, and Transponder output, what the tube sends down. Do: Part 1, set Enters on to Downlink (Site A only). Part 2, click Transponder output. What happened: Site B Locked, 6.5, Site A still failing, −3.7, and the tone is gone at Transponder output. A signal at every site entered on the uplink. A signal at one site is local to that site. | Enters on is Downlink and the test point is Transponder output, at the same time, reached in either order (answer 1). | `interference-path` / `satellite-relay`, `transponder`, `interference` |
| 11 | **Rain or mispointing?** | base | `conditionsBox`, `rainDb`, `mispointDb`, `site:beacon`, `site:carrier` | Both lower one site's carrier, and the beacon is the reference, as in Peaker. The beacon has its own path from the satellite, outside the transponder, so interference leaves the beacon alone. Do: Part 1, set Rain fade to 6 dB. Part 2, set Rain fade back to 0 and set Antenna mispointing loss to 6 dB. What happened: both cut Carrier change and Beacon level 6.0 dB at Site A only. Rain raised the Noise floor beside carrier row 1.2 dB, because wet air radiates noise, and left Site A failing (−0.4). Mispointing lowered that row 2.0 dB and kept Locked (2.7). Same drop, so the noise floor beside the carrier tells them apart. | Both recorded, in either order: rain 6 with mispointing 0, and rain 0 with mispointing 6 (answer 1). | — / `rain-fade`, `pointing-loss`, `beacon`, `noise-floor`, `tsys` |
| 12 | **A neighbouring satellite** | base, adjacent satellite (downlink, partial 10 MHz at −8 MHz, −14 dB), mispointing 2 dB | nothing new | Site A only, a block with width, C/I 9.0. Type reads Partial-band, the block of set width from step 7's list, and Enters on reads Downlink. Failing (−2.1), and Beacon level −2.0. A local emitter would leave the beacon alone. A mispointed or small dish's beam reaches the next satellite along the orbit. Do: lower Antenna mispointing loss to 0. What happened: C/I 9.0 → 17.0 dB. Your carrier came back 2 dB and the neighbour's signal fell 6 dB, because the dish moved off the side of the beam that faced the neighbour. Locked, 3.6. Repeak first, then see whether the signal falls. | Mispointing is 0 dB. | `adjacent-satellite-interference` / `beamwidth`, `main-lobe`, `pointing-loss`, `peaking`, `beacon`, `geostationary-orbit` |
| 13 | **The other polarization** | base, cross-pol (uplink, partial 8 MHz at −6 MHz, −3 dB) | `pol` (Polarization), `site:opp` | Explains polarization: a satellite reuses each frequency on two polarizations, and a feed is aligned to receive one. Both sites fail (−5.1), so the signal is on the satellite, but that does not say where the signal came from. Do: set Polarization, above the spectrum, to Opposite. What happened: the block rises from about 1 to about 10 dB and the other carrier's flat top falls from about 0 to about −14 dB on the trace. On opposite pol reads +15.0 dB: the signal is a carrier on the other polarization leaking across through 15 dB of isolation, often from a badly aligned uplink feed. A good feed gives 30 dB or more. Give the operator both readings. | Polarization is Opposite. | `polarization`, `cross-polarization` / `interference-path` |
| 14 | **Power robbing** | base, CW at 0 MHz, 0 dB, Transponder output | `powerBox`, `tpNote` | The "Where the transponder's power goes" bar: carriers 31% each, the tone 37%, uplink noise 1%. The tone overlaps neither carrier. Do: raise the Level to +10 dB, then compare Satellite input and Transponder output. What happened: both carriers fall 10.8 dB at both sites and fail (−4.2), though C/I shows nothing on them. Near saturation the tube's output barely grows, so more input divides the same output: the tone takes 83% of the input and 94% of the output. A strong tone takes more than the tone's share, because the tube's limiting pushes weaker signals down. At Satellite input your carriers still arrive at full level. A strong line between carriers, with every carrier down, is the sign. | Level is +10 dB. | `power-robbing` / `shared-transponder`, `saturation`, `twta`, `interference-path` |
| 15 | **ALC holds the drive** | base, both uplinks faded 5 dB (Carrier power and the other carrier's power −5 dB), Transponder output | `txBox`, `trimDb` (Carrier power), `alc` | Carrier power reads −5.0 dB, as rain at the transmit sites might cause. Carrier change −3.7, Es/N0 13.6. Do: turn on Transponder ALC. What happened: ALC, automatic level control, measured the weak input and added 4.7 dB of gain, so Carrier change is −0.3 and Es/N0 14.5. C/N uplink stays 17.0: the noise picked up on the faded uplink is amplified with the carrier. ALC's range is ±15 dB. | ALC is on. | `alc` / `twta`, `rain-fade`, `shared-transponder` |
| 16 | **ALC cannot tell a fade from a strong signal** | base, CW at 0 MHz, +10 dB, Transponder output | nothing new | Step 14's robbing tone, ALC off: carriers −10.8, C/IM 9.0, failing. Do: turn on Transponder ALC. What happened: ALC turned everything down 7.8 dB to hold the drive, so the output is back at 1.9 dB below saturation, but the carriers still sit 9.0 dB down: ALC treats the tone's power as input to hold. Pulling the tube back from saturation raised C/IM from 9.0 to 23.0 dB, so Es/N0 rose from 6.0 to 10.4, Marginal. Fixed gain or ALC, a strong signal takes power from the neighbours. | ALC is on. | — / `power-robbing`, `alc`, `intermodulation`, `saturation` |
| 17 | **Overdrive: no new signal** | base | `carrierBox`, `iboDb` (Tube input backoff) | Tube input backoff, set by the transponder's gain, is 6 dB, as in Link Budget's backoff. Do: lower Tube input backoff to −3 dB, past saturation. What happened: Carrier change rose 1.9 dB, yet both carriers at both sites fail (−1.6). C/IM fell from 22.8 to 9.0 dB, and shoulders of spectral regrowth lifted the Noise floor beside carrier row 8.6 dB. No new signal appeared, which is what separates overdrive from power robbing. The fix is the operator restoring backoff. | Backoff is −3 dB. | — / `backoff`, `saturation`, `spectral-regrowth`, `intermodulation` |
| 18 | **Respond: move or harden** | base, CW at −8 MHz, −7 dB | `carrierMHz` (Position in transponder), `modcod`, `rateNote`. Hides `icDb`, `offsetMHz`, `iKind`, `iPath`, `rainDb`, `mispointDb`, `trimDb`, `alc`, `iboDb` | Failing, −3.8. Two ways out: move the carrier, or harden the carrier with a more robust MODCOD. Do: get your carrier back to Locked without hurting the other carrier. What happened, read live: moved, Locked 6.1 at the full 15.0 Mbit/s, but a move needs a clear slot and the operator's agreement, and leaves the interferer for the next user, so report the interferer anyway. Hardened, QPSK 3/4 is Locked with 2.4 dB at 7.5 Mbit/s: same frequency, half the data. Rates are approximate, before framing overhead. More power is not offered: more power takes power from the other carriers (step 14). | Site A Locked, Other carrier Locked, and the interference, Carrier power, ALC and backoff as the setup left them. | — / `modcod`, `throughput`, `link-margin`, `c-i`, `power-robbing` |
| 19 | **Report it** | base, partial 6 MHz at −8 MHz, +3 dB, Site A receiver | nothing new | Both sites fail. Do: switch the test point to Satellite input. What happened: the signal arrives at the satellite, so the source is an uplink inside the satellite's receive beam, which no ground station can find alone. Save a capture with the time, frequency, bandwidth, level and the sites hit, and give the capture to the satellite operator. Operators geolocate an uplink by comparing the uplink's signal through two satellites. Most interference is accidental: misconfigured terminals, cross-pol errors, faulty equipment. Intentional interference is illegal, and regulators act on it. The closing text shows "Open the Diagnose tab" (`tab: 'diagnose'`). | The test point is Satellite input. | `geolocation` / `interference-path`, `spectrum`, `waterfall` |

The Do column summarizes all three parts. The builder writes each part to the writing standard, checked against the screen. The texts above use "you" and "your carrier" as the page does.

**No step passes on arrival.** Each check waits for something its setup does not have, and a test runs every `done` on its setup view, with nothing seen, and expects false.

**Checks pass only at what the text asks for, in any sensible order (stand-in):**
- Where the text names one value, the check waits for that value, within half a slider step: steps 2, 4, 6, 12, 14 and 17.
- Steps 3, 5 and 18 check the state the text names, so any route there passes: any Level that loses the margin, any Center on the other carrier, any move or MODCOD that locks.
- Steps 10 and 11 take their two parts in either order, as answer 1 sets out.
- Step 9 checks the live receiver state at the moment of Pause, by `liveState`, so the check and the Receiver row always agree. A pause while Locked shows the retry line of answer 2.

**Sample text (my call, each part checked by `learnerTextFaults` and under 600 characters).** These set the voice and the box-naming the builder follows.

- Step 2, What's happening (591 characters, answer 4): "On the Mixer Lab's C-band site, interference was any unwanted signal that lands in a receiver's band. This step turns on a simulated tone, like the test tone from lab 1. The tone sits on your carrier, at −8 MHz, 30 dB below your carrier. The new slider, Level relative to nominal carrier, is in the Simulated interference box in the left column. Nominal means your carrier at the carrier's normal clear-sky level, so the Level slider counts dB above or below that. The new C/I row, in the Site comparison box, reads 30.0 dB. C/I is the carrier power divided by the interference power, in dB."
- Step 2, Do: "Raise Level relative to nominal carrier, in the Simulated interference box, to −15 dB."
- Step 2, What happened (361 characters): "The C/I row now reads 15.0 dB. In the Site comparison box, Es/N0 fell from 16.5 to 12.7 dB, and Margin fell from 6.3 to 2.5 dB. The demodulator cannot tell interference from noise, so the interference power adds to the noise power. That sum is the C/(N+I) of the C-band site. An operator usually spots interference first as a falling Es/N0 and a falling margin."
- Step 9, Do: "Watch the Receiver row for Site A, at the top of the Site comparison box. Press Pause, above the spectrum, while that Receiver row reads anything other than Locked."
- Step 9, Do, the retry line (answer 2): "Site A read Locked at the moment you paused. Press Resume, above the spectrum, and pause again while the Receiver row for Site A reads anything other than Locked."
- Step 13, What happened (495 characters): "On the Opposite polarization, the block at −6 MHz stands at about 10 dB instead of about 1 dB. The other carrier's flat top, at +8 MHz, falls from about 0 dB to about −14 dB. The On opposite pol row, in the Site comparison box, reads +15.0 dB at both sites. The block is a carrier on the other polarization, leaking into your polarization through only 15 dB of isolation, often from a badly aligned uplink feed. A well-aligned feed gives 30 dB or more. Give the satellite operator both readings."

**Left out of Learn, for the experiments and the Sandbox (stand-in):** partial-band width, the sweep span, width, period and shape, the second carrier's controls, Symbol rate, the source picker, a receive-feed cross-pol leak, the IQ plot's Site B, and the Diagnose field guide. These suit people who already have the basics.

### Show rules (stand-in, checked against `index.html` and `main.js`)

**Hidden for all of Learn:** the guided box `#lessonBox`, the Diagnose answers and evidence, Reset sandbox, the Enabled box (`iOn`, the setup owns it), the source picker (`iSourceWrap`), Second carrier and its four controls, Symbol rate (`rsMHz`), partial-band width (`bwMHz`), the sweep span, width, period and shape, the IQ plot's Site picker (`iqSite`), and the field guide (`signatureBox`).

**How hiding works:**
- Each control's `<label>` takes its control id as `data-row`. The test-point buttons, built in `wire()`, take `view:input`, `view:output`, `view:A` and `view:B`.
- The site rows, built in `buildSites()`, take `site:receiver`, `site:es`, `site:margin`, `site:beacon`, `site:opp`, `site:carrier`, `site:floor`, `site:inCarrier`, `site:cnUp`, `site:cnDown`, `site:cim`, `site:ci` and `site:other`.
- `tpNote`, `cwNote`, `iqNote`, `rateNote`, `pause`, `pol` and the waterfall with its label take their own names.
- A section with nothing shown hides, by the same `section:not(.shown):not(:has(.shown))` rule. `sourcesBox` and the safety note are always shown, at every step. The safety note sits outside any section today, and stays visible if it ever moves into one.
- Diagnose's own hiding (`tr.hidden` for detail rows, and the boxes `syncControls` hides) stays as it is. It only runs in Diagnose.

**Timing of what shows:** each row and control appears at the step that explains it, as in the step table. `tpNote` waits for step 14, because from step 2 the note can already say "Interference is taking … dB of output from each carrier", which step 14 explains, and during a sweep the note quotes the shares that step 9's text gives.

**Learn panel.** The Learn panel uses Link Budget's `lBody` markup (`lTitle`, `lWhat`, `lDo`, `lAfterBox`, `lFoot`, Back, Next, Restart). `#lessonBox` stays the Experiments and Diagnose box, so `mountSuite`'s `#lessonText` hook keeps working.

**Layout at 1280×800 (stand-in, the builder measures):** whatever a step's Do names must be in view without scrolling.
- Right column, in Learn: the Learn panel, then Site comparison.
- Centre column: the spectrum and waterfall, then, in Learn only, the power box below them (about 720 px together).
- Left column: the controls, then, in Learn only, the IQ box below them. At steps 6 and 7 the left column holds only the Simulated interference box, so the IQ plot sits in view. Later the IQ plot falls below the fold, and no later step names the IQ plot.
- The tool tabs keep today's layout.
- Every step is browser-checked at 1280×800. If a named element falls below the fold, the step hides what the step does not need, as step 18 does, and the plan lists the change.
- Steps 14 to 17 are the tightest: the Learn panel sits above up to 13 Site comparison rows and `tpNote`. Answer 3 sets the measure and the order of fixes: a step-level `hide` of site rows the step does not name, then shorter text, and never a scroll to reach a named row.
- The centre column's spectrum, waterfall and power box must also fit: step 14's Do names the power bar. If the power box falls below the fold, the waterfall shrinks in Learn before anything else moves.

**Phone width (stand-in).** The order is the Learn panel, the spectrum, Site comparison, the shown controls, the IQ plot, then the power box. `mountSuite`'s jump list gains the Learn panel. Check at QA.

### Experiments (stand-in)

**Keep all 18, all rewritten to the writing standard, none cut.** The umbrella keeps the existing steps, "kept, not thrown away", and three labs link to them by number. Each adds something Learn does not: its own numbers, a new question, or an expert control.

- They take the Link Budget experiments' shape: `show` (a spotlight here, since the tool tab shows everything), `set`, `view`, `tx`, `see`, `introduces: []` and `uses`, with text that may end in a "Try this yourself" question, and no pass check.
- Where an experiment repeats a Learn step, it becomes a variant on new numbers with a new question (13 of them). Five are rewritten in place, because no Learn step covers them, or they carry an expert control or an inbound link.

| # | Today | Becomes |
|---|---|---|
| 1 | A healthy link | In place: a tour of the Experiments page, where each box is. Keeps the `/linkbudget/` link (a test pins it) and the "numbers differ from Link Budget" sentence. |
| 2 | Interference adds to noise | Variant of Learn 2 and 4. "combines with the noise as C/(N+I)" breaks `learnerTextFaults` and is reworded. Try: what is the highest Level that still reads Locked? (−13 dB, Correction 10.) DVB-S2 links here. |
| 3 | The cliff | Variant of Learn 3. Try: how many dB separate Locked and failing? (−13 to −11 dB, 2 dB.) |
| 4 | Frequency decides who is hit | Variant of Learn 5, with the other carrier's MODCOD. |
| 5 | Spreading the same power | Variant of Learn 8, with the wideband width slider, centred on your carrier at −8 MHz. Try: predict C/I at 60 MHz (Correction 11). |
| 6 | Swept interference | In place. Carries the span, period, width and shape sliders and the lock and usable shares. Keeps the DVB-S2 link, and DVB-S2 links here. |
| 7 | Reading the IQ plot: a tone | Variant of Learn 6, with the IQ plot's Site B. Its "MER … is about Es/N0" quotes the model's Es/N0, not the random MER. |
| 8 | Reading the IQ plot: a modulated signal | Variant of Learn 7, with the width slider. |
| 9 | Uplink or downlink? | Variant of Learn 10. |
| 10 | Why a transponder shares power | In place: the power bar with no interference (49%, 49%, 2%) and the second carrier's power slider. |
| 11 | Power robbing | In place, a near-variant of Learn 14 that keeps the input and output comparison and the Mixer link `/mixers/?scene=satTx&lesson=3` exactly (a test pins it). The Mixer Lab links here. |
| 12 | Physics or protection? | Variant of Learn 16. |
| 13 | When ALC helps | Variant of Learn 15. "The tradeoff is the previous lesson" becomes "experiment 12", the round-2 review's finding. |
| 14 | Rain is not interference | Variant of Learn 11, with mispointing too. Keeps the Peaker link. |
| 15 | Cross-pol or a co-pol signal? | Variant of Learn 13, with the receive-feed case: set the path to Downlink, and the leak shows at Site A only (On opposite pol +15.0 at Site A, "not seen" at Site B, which stays Locked at 6.5). |
| 16 | Adjacent satellite or local? | Variant of Learn 12, with rain: rain fades the neighbour's signal with yours, so C/I stays at 9.0 while margin falls (Correction 12). |
| 17 | Responding: move or harden | Variant of Learn 18, with Carrier power shown. The Try: with Transponder ALC off, find that power alone does not close the link (Correction 13). |
| 18 | Responding: report it | In place. Keeps the Troubleshooter link `/troubleshoot/` and the "illegal" sentence. |

**The Diagnose tickets are walked too (stand-in).** Each `CASES` entry gains `introduces: []` and `uses`, as the analyzer's Station cases do, so a ticket whose `why` uses an idea Learn never taught fails the walk. Every `ANSWERS` cause and every `EVIDENCE` sign has its Learn step: healthy 1, tone 2 and 4, block 7 and 8, swept 9, downlink 10, rain and mispointing 11, adjacent satellite 12, cross-pol 13, power robbing 14, overdrive 17. The 11 ticket `why` texts already pass `learnerTextFaults` (checked 2026-12-05), and only the two evidence strings in owner item 2 fail it. The tickets' texts otherwise stay as they are, since Diagnose is unchanged.

### Concepts and glossary (stand-in)

**New in the Interference Lab, all from Learn, in order of first use:**

| id | Step | Source |
|---|---|---|
| `interference` | 2 | new: "Any unwanted signal that lands in a receiver's band. The demodulator counts the signal's power with the noise." |
| `c-i` | 2 | `fromTerm('C/I')` |
| `cw` | 4 | `fromTerm('CW')`. `test-tone` keeps `seeAlso: 'CW'` |
| `waterfall` | 4 | new: "A plot of the spectrum over time, newest at the top, with colour for level, which shows signals that come and go." |
| `iq` | 6 | `fromTerm('IQ')` |
| `constellation` | 6 | `fromTerm('Constellation')` |
| `modulated-interference` | 7 | new: "Interference with width, a modulated signal, which acts like extra noise on the carrier and shows as a block on the analyzer." |
| `swept-interference` | 9 | new: "Interference that moves across the band and back, hurting each carrier only while crossing that carrier." |
| `reacquisition` | 9 | new: "The time a receiver needs to find a carrier again after losing the carrier, so service stays down after the cause has passed." |
| `interference-path` | 10 | new: "Where interference enters: on the uplink the interference reaches every site, and on the downlink only the site where the interference is received." |
| `adjacent-satellite-interference` | 12 | new: "Carriers from a neighbouring satellite that a small or mispointed dish receives. Repeaking lowers them faster than the carrier rises." |
| `polarization` | 13 | new: "The orientation of a radio wave. A satellite reuses each frequency on two polarizations, and a feed is aligned to receive one." |
| `cross-polarization` | 13 | new: "A carrier on the other polarization leaking into yours, through the feed's isolation, often from a badly aligned feed." |
| `power-robbing` | 14 | new: "A strong signal taking a shared tube's output, so every other carrier falls though nothing lands on the other carriers." Builds on `shared-transponder`, as Link Budget promised |
| `alc` | 15 | `fromTerm('ALC')` |
| `geolocation` | 19 | new: "Finding where an uplink is, by comparing the uplink's signal through two satellites. Satellite operators do this." |

Builder wording may differ, but every new definition must pass `learnerTextFaults`, and no new name may match a glossary term (none does: checked against the 74 terms in `lib/suite.js`).

**Glossary:** no rewording and no new terms. Each of the five `fromTerm` entries reads true and uses only ideas taught by its step: `C/I`, `CW`, `IQ` (its "constellation plot" is introduced at the same step), `Constellation` and `ALC` ("the tube's drive" leans on `twta`). `Es/(N+I)` stays a glossary term with no concept.

**Earlier forward notes this changes:**
- The Link Budget design says Constellation is introduced by DVB-S2. The IQ plot is one of this lab's three diagnostic views, so this lab introduces `iq` and `constellation`, and DVB-S2 will use them (owner item 3).
- The Mixer and Link Budget designs say crest factor, PRF and polarization loss are introduced by Interference. This lab introduces `polarization` and `cross-polarization`, which cover what the C-band site's Polarization loss field needs. It has no pulsed or peaky signal, so crest factor and PRF have no honest home here and stay as the site's one-line notes (owner item 4).

**Used from earlier labs:**
- Floor: `noise`, `satellite-relay`.
- Lab 1: `spectrum`, `rbw`, `test-tone`, `channel-power`, `noise-floor`, `carrier`, `symbol-rate`, `occupied-bandwidth`, `cn`, `intermodulation`.
- Peaker: `beacon`, `geostationary-orbit`, `beamwidth`, `main-lobe`, `pointing-loss`, `peaking`.
- Mixer: `transponder`, `twta`, `backoff`, `saturation`, `c-n-i`, `link-margin`, `lock-state`, `tsys`, `spectral-regrowth`.
- Link Budget: `es-n0`, `modcod`, `fec`, `throughput`, `mer`, `rain-fade`, `shared-transponder`.

**The walk.** `interference` joins `REWORKED` in `lib/concepts.test.js`, with Learn's 19 steps first, then the 18 experiments, then the 11 Diagnose tickets, plus a test of that order.

### Text rules (stand-in, the Peaker, Mixer and Link Budget lessons applied from the start)

- **No step passes on arrival**, and a test proves it for all 19.
- **Every quoted number is pinned to the model**, at the screen's one decimal. A difference the text states is the difference of the two readings as the screen shows them.
- **No text quotes a random value.** The trace noise and the IQ samples are random. Step texts quote `evaluate`, `lockShare` and `usableShare`, which are not. Step 6's MER is "about the same as Es/N0", never a number.
- **Trace heights are quoted as "about", to the whole dB** (stand-in, design review). The drawn trace averages four random samples per bin, so the line and the hover readout swing by a dB or more from the model's value. Steps 4, 13 and 14 quote a trace height as "about +7 dB", "about 0 dB" or "about −14 dB", and the test pins the model's value to that whole dB. Site comparison rows, which are not random, keep one decimal. This also keeps the brainstorm's risk 10: step 13 quotes the On opposite pol row for the leak, never a trace difference.
- **Every text that reads a live value is guarded for every state the shown controls can reach**, including:
  - no interference on your carrier, where C/I is infinite and the screen shows a dash. The text says "no interference lands on your carrier" instead of quoting C/I.
  - Lost, from +2 dB in step 3.
  - the tone on both carriers or on neither, and the part-way landing at 2.5 MHz off, in step 5.
  - the carrier moved onto the other carrier, or to a band edge, in step 18.
  - ALC at the end of its ±15 dB range (Level +20 dB in step 16 gives −15.0 and FEC failing).
  - Reacquiring at the moment of Pause.
  - a margin that shows −0.0 dB beside FEC failing, as at 0 dB backoff in step 17 (−0.03), or 0.0 dB. A text never quotes that margin as if the margin were zero (answer 6).
  - a Type changed to anything the step's setup did not choose, in steps 7 to 17, including Swept and Partial-band, whose width and sweep sliders are hidden. What happened then shows answer 5's one line.
  - in step 9, a pause while Locked (answer 2), and in step 11, both sliders above 0 (answer 1).
- **Each part is at most 600 characters**, on rendered text.
- **The writing rules in Constraints** hold for every part: no semicolons, "the noise floor" only for the analyzer screen (the site table row is "the Noise floor beside carrier row"), each element located by naming its box, and nouns repeated instead of "it" or "its".
- **Links.** Keep the Link Budget link (experiment 1), the DVB-S2 link (experiment 6), the Mixer link `/mixers/?scene=satTx&lesson=3` (experiment 11), the Peaker link (experiment 14) and the Troubleshooter link (experiment 18). Step 19 shows "Open the Diagnose tab". Learn steps carry no links into later labs, because their lesson numbers may move.
- **Header subtitle.** Reworded for the new audience, for example "What interference does to a satellite link, how to tell its causes apart, and how operators respond".

### Safety in Learn (stand-in)

Learn keeps every limit and adds nothing that could aim or drive a transmitter:
- Levels stay relative to the carrier. No step names a transmit power, an EIRP, a location or a real satellite.
- Every effect step's What happened says how an operator recognizes the effect: falling margin, a line, a block, a moving track, one site or all, the beacon, the other polarization, a strong line between carriers, shoulders. Steps 18 and 19 teach the response.
- Step 9's Do is the defender's task, catching an intermittent fault, not tuning a sweep. The sweep controls stay in the experiments and Sandbox, as today (owner item 5).
- Step 19 says intentional interference is illegal, and the safety note shows at every step.

### Open roadmap items (stand-in)

- **"The Other carrier row does not show Reacquiring":** folded in. Step 9 shows both carriers crossed by the sweep, and the Other carrier row would read Locked or FEC failing while yours reads Reacquiring (the model confirms the row never shows Reacquiring today). `liveState` takes which carrier to judge, and the row uses it. That is a display fix, not new simulation, and a test pins it.
- **"Each Diagnose cause has one evidence answer":** not folded in. Accepting more than one evidence answer changes Diagnose's scoring, an expert tool (owner item 6).
- **"SatLab-1 and the TWTA are not unified across labs":** not folded in. Step 1 says this lab's numbers differ from Link Budget's, as today's lesson 1 does.
- **Throughput ignores framing overhead:** left to the Troubleshooter piece, as the umbrella assigns. `rateNote` already says "before framing overhead", and step 18 calls the rates approximate.

### Risks in the current code (stand-in)

1. **`S.mode === 'learn'` means the guided experiments today.** `renderLesson`, `syncControls` (the `txBox` rule and `LESSONS[S.lesson].tx`), `setMode` and the `lessonBack`/`lessonNext` handlers all branch on it. It becomes `'experiments'`, and the real Learn is new, or the two will collide.
2. **`syncControls` forces visibility on every render.** It sets `hidden` on `txBox`, `interfererBox`, `conditionsBox`, `powerBox`, `signatureBox`, `iSourceWrap`, `sandboxReset`, the `iboDb` label and the five type-specific wraps. The `txBox` rule would hide steps 15 and 16's controls in Learn. Learn's CSS hiding must sit on top of these, not fight them.
3. **One shared state.** `S.params`, `S.view`, `S.pol`, `S.iqSite`, `S.t` and `S.paused` serve every mode. Learn needs its own copy of each, and every setup must set the view, polarization and pause, or step 9's Pause leaks into the next step.
4. **Rows and buttons are built in JS.** `buildSites()` gives an id only to `beaconRow`, and `wire()` builds the test-point buttons and the answer and evidence buttons. All need `data-row` names, and `renderSites` must keep its `tr.hidden` for Diagnose.
5. **`learnerTextFaults` trips on the lab's own words.** The row label "Floor beside carrier", the evidence strings "floor beside the carrier up/flat", and lesson 2's "combines with the noise as C/(N+I)" all fail today's rule. Owner item 2 and the experiment rewrites fix them.
6. **`tpNote` says too much too early.** Its robbing sentence appears whenever an uplink interferer robs over 0.05 dB, which a −15 dB tone already reaches, and its sweep sentence repeats step 9's shares. Hence it waits for step 14.
7. **Infinite C/I.** With no interference on the carrier, `iDb` is `Infinity` and `num()` prints "–". Step texts must say "no interference lands on your carrier" instead of quoting it, and the sweep test catches "–" and "Infinity".
8. **Random draws.** `noisy()` and `iqSamples` use `Math.random`, and the IQ note prints a random MER and sometimes the "MER reads high" sentence. Texts and checks must not read them.
9. **The animation loop renders only the site table and the IQ plot.** It re-renders the site rows only for a swept interferer. Step 9's check needs `learn.check` on every frame while swept, and the Pause handler must check too.
10. **The opposite-polarization reading is a constant.** `oppositePolDb` is `XPOL_ISOLATION_DB`, 15 dB whatever the level, while the trace difference at −6 MHz is 8.7 dB (0.8 to 9.5), because your carrier adds on the co-polar trace. Step 13 quotes the row for the leak, and the trace only for the readings it names, each as "about" to the whole dB.
11. **Tests read `src/lessons.js` as text** (`linkbudget/test/address.test.js`, `mixers/test/address.test.js`), and `mixers/test/lessons.test.js` pins `/interference/?lesson=11`. The file keeps its name, its `LESSONS` export and both outbound links, and the Mixer test changes with its link.
12. **`mountSuite` hooks `#lessonText`** for the related-link line. Experiments keep `#lessonBox` and `#lessonText`, and the Learn panel uses its own `lFoot`, as in Link Budget.
13. **Fit.** Today's right column stacks the guided box, the field guide, the 280 px IQ plot, a 13-row table and the power bar, far past 800 px. The Learn layout moves the IQ plot and the power box, and the builder measures each step.
14. **Sections hidden by the empty-section rule.** `sourcesBox` would vanish in Learn unless marked always shown, and so would the safety note if it ever moved into a section.
15. **Slow helpers in the sweep test.** `lockShare` runs 96 evaluations and `usableShare` 384. A full grid over step 9 would be slow, so the grid for swept states samples fewer points.
16. **The step 18 hide list matters for correctness, not just space.** With ALC on, Carrier power at +10 dB gives a 4.8 dB margin with the other carrier still Locked (1.5), a "fix" that takes the other carrier's power. Hiding ALC and Carrier power, and checking that they and the interference are as set, keeps the step on move or harden.

### Testing (my call, from the Peaker, Mixer and Link Budget runs)

In `interference/test/`, beside today's `model.test.js`:

- **`steps.test.js`**
  - 19 steps in the order above, each with three parts and its `introduces` and `uses` from the step table.
  - Every setup is the base plus its own changes, sets the test point, the polarization (Yours) and unpauses, and sets nothing the step's text does not account for.
  - No step passes on arrival: every `done` on its setup view, with nothing seen, is false.
  - Each single-value check passes at the value asked and fails one slider step short and one past: −15 dB (step 2), −17 dB (4), −9 dB (6), 0 dB mispointing (12, fails at 0.5), +10 dB (14) and −3 dB backoff (17).
  - Step 3 passes at −11 dB and at +2 dB (Lost), and fails at −11.5 dB.
  - Step 5 passes at Center +5.5, +8 and +10.5 MHz, and fails at +5 and +11 MHz and at −8 MHz.
  - Step 9 passes when paused at a moment whose `liveState` is FEC failing or Reacquiring, and fails when paused while Locked, and when not paused. The retry line shows only when paused while Locked.
  - Step 10 passes with Transponder output opened before or after Downlink is set, and fails on Downlink at Site A, and on Transponder output with Uplink.
  - Step 11 passes in both orders, fails on either part alone and with both sliders at 6 dB, and shows the "Set one of the two sliders back to 0" line only while both sit above 0. Arriving, Back and Restart clear its records.
  - Step 7's What happened shows answer 5's line for Swept, Partial-band and Wideband, and its full text for Narrowband.
  - A margin of −0.03 dB shows "−0.0 dB" in the Margin row, the Other carrier row and the Sandbox text, and every other row keeps today's zero rule (answer 6).
  - Step 18 passes at Position −15, −11, −5, 0, +3, +13 and +15 MHz, and on QPSK 3/4 or QPSK 1/2. It fails at −10.5, −5.5, +3.5, +8 and +12.5 MHz, on 8PSK 2/3, and with Carrier power, ALC, backoff or the interference changed from the setup.
- **Pins against the model.** Every number a part states is rendered from the model and pinned, step by step, at the screen's one decimal. That covers every row of the scenario table, including the corrected figures: C/I 6.8 and 15.5, margin 1.2 at −13 dB, 6.3 on step 2's arrival, −5.1 for cross-pol, 2.4 for QPSK 3/4, the +0.1 Marginal peak for power alone, the 81% and 72% sweep shares, and step 13's trace readings (0.8, 9.5, −0.4 and −13.6 dB in the model), pinned at the whole dB the text quotes them to, as are step 4's +6.8 and 0.0.
- **The length sweep, one test.** For each step, it builds a grid of every control that step shows, minus its `hide` list. Each control takes its min, its max, its setup value and every value the text names, one at a time and in pairs. Every Type, every MODCOD, every test point, both polarizations and Paused or not are added where shown. Swept states sample fewer points (risk 15). For each state it renders all three parts and checks:
  - `learnerTextFaults` is empty.
  - each part is at most 600 characters.
  - the text holds no "NaN", "undefined", "Infinity" or "–".

  The same sweep runs over every experiment, one control at a time, with every control, and over every Diagnose ticket's `why` and the evidence and answer strings.
- **Show rules.**
  - Every row a step shows exists in the page as a `data-row`.
  - No step shows a row from the "hidden for all of Learn" list.
  - Every shown row sits in a section that the same step shows.
  - `shownRows` adds each step to the ones before and drops the step's own `hide` list.
  - Step 18 shows exactly Position in transponder, MODCOD and the rate note among the controls.
  - `sourcesBox` and the safety note show at every step.
- **Page.**
  - The Experiments, Diagnose and Sandbox tabs look and behave as today's three modes, apart from the renames in owner item 2.
  - Learn and the tool tabs keep separate parameters, test point, polarization and pause. A change in one tab leaves the other's state, spotlight and address alone.
  - The addresses in the link table open what it says, and the three rewritten in-repo links open their experiments.
  - The Other carrier row shows Reacquiring after a sweep crosses the other carrier.
- **Concepts, the walk.** The walk passes with `interference` added: Learn's 19 steps, then the 18 experiments, then the 11 tickets, and a test checks that order. Every new concept is introduced once, every glossary-backed concept takes the term's text, and no new name matches a glossary term.
- **Browser.** Every step at 1280×800 with the element its Do names in view. Phone width at QA.

### Order of work (my call)

1. The `data-row` hooks on controls, site rows, test-point buttons and notes. The renames in owner item 2. `liveState` for the other carrier. Tests that the tool tabs look the same.
2. The tab shell (`learn`, `experiments`, `diagnose`, `sandbox`), the addresses, Learn's own state, the Learn panel and the Learn layout, the phone order and the jump list. The three in-repo links and the Mixer test.
3. The 19 steps in `src/steps.js`, `shownRows` with `hide`, the concepts, the tickets' `introduces` and `uses`, and the walk adding the Interference Lab.
4. The 18 experiments rewritten, the header subtitle, and the docs. The owner items below were added to "For the owner" in `docs/auto-run/progress.md` at the design review, so this step only updates them if the build changes one.

## For the owner

1. **Old `?lesson=N` bookmarks** open Learn step N, not guided experiment N, as in the four reworked labs. The experiments live on at `?tab=experiments&lesson=N`, in the same order. The three in-repo links are rewritten to that form: the Mixer Lab's Sat downlink experiment 3 (with its test) and DVB-S2's two "see" links. The Mixer link changes a finished lab's file.
2. **Labels experts see change.** "Floor beside carrier" becomes "Noise floor beside carrier", and the two evidence buttons become "Beacon down, noise floor beside the carrier up" and "… flat", because `learnerTextFaults` rejects a bare "floor". "Guided experiments" becomes "Experiments", and "Diagnose it" becomes "Diagnose", so the tabs match `lib/learn.js`'s "Open the Diagnose tab".
3. **IQ and Constellation are introduced here, not in DVB-S2** as the Link Budget design noted, because this lab's IQ plot is a main diagnostic view. DVB-S2's rework then uses them.
4. **Crest factor and PRF are not introduced here,** though the Mixer and Link Budget designs said Interference would. This lab has no pulsed or peaky signals. Polarization is introduced, which covers the C-band site's Polarization loss field. Crest factor and PRF stay as the site's one-line notes. Decide whether DVB-S2, or a C-band site step, should teach them.
5. **Safety framing in Learn.** Learn now teaches swept and wideband effects to beginners. Each is framed by how it is recognized and answered, step 9's Do is catching the fault rather than tuning the sweep, and no sweep control shows in Learn. Check that this reads as defence, not technique.
6. **Diagnose keeps one evidence answer per cause** (roadmap open item). Accepting several would change the expert tab's scoring.
7. **Learn has random drawn noise.** The trace noise and the IQ dots are random each frame, as today, so two learners never see identical frames. Link Budget's "no random value in Learn" holds for every text and check, not for the drawing. Texts quote trace heights as "about", to the whole dB.
8. **A negative margin keeps its sign on screen** (stand-in, answer 6). A margin of −0.03 dB now shows "−0.0 dB" beside FEC failing instead of "0.0 dB", in every tab, including the Sandbox and Diagnose tables experts use. Other rows keep the zero rule.

The existing "For the owner" items on throughput and on SatLab-1 and the TWTA already name the Interference Lab, so they gain no new entry.

## Left to the builder

- How step 9's check reads the paused moment, within answer 2. Steps 10 and 11 follow answer 1.
- How `shownRows` takes the `hide` list, as long as it is step-level and applies to step 18 and, where answer 3's measure needs it, steps 14 to 17.
- Each step's exact text and setup view, written to the writing standard and checked against the screen. The sample texts set the voice.
- The cap on What's happening plus Do, measured in the browser, so the Learn panel and the Site comparison rows a step names fit at 1280×800.
- The exact rewording of each experiment, its question and its `uses` list, and each ticket's `uses`, listed in the plan for the stand-in's review (answer 7).
- The exact wording of the new concept definitions, within `learnerTextFaults`.
- The sample density of the length sweep for swept states.
