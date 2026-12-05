# Link Budget Lab: part 3 rework design

Status: approved by the stand-in on 2026-12-05, after the four changes in its design review (`.superpowers/sdd/linkbudget-brainstorm.md`). Answers marked "stand-in" come from the stand-in's brainstorm (`.superpowers/sdd/linkbudget-brainstorm.md`). Calls marked "my call" are the drafter's, mostly where the brainstorm met the code. It follows the umbrella design, `2026-12-03-part3-audience-rework-design.md`, and copies the shape of the Peaker and Mixer designs. Every number below was run through `linkbudget/src/model.js` on 2026-12-04.

## Intent

The Link Budget Lab is the lab after the Mixer Lab. A learner arrives from the C-band site, where each carrier's C/(N+I) and margin came ready-made in a table. Today the lab opens on a full calculator: 17 sliders in four groups, the level diagram, the backoff plot, the budget table and a Result panel, all at once. Its 12-step guided walkthrough starts with "A link budget adds up every gain and loss" and then names EIRP, G/T, SFD, Es/N0 and MODCOD faster than a new learner can follow. Some of its sentences are not true of the model, such as "Doubling the dish diameter adds 6 dB".

This rework answers the learner's next question: before a station is built, how does an engineer know the carrier will arrive above the noise with margin to spare? The answer is built left to right along the level diagram, from the HPA to the demodulator.

## Goals

- A Learn tab first: a 17-step ramp from "will the carrier arrive?" to closing a shared-transponder link in 8 dB of rain.
- Today's page stays whole as a Calculator tab. All 12 walkthrough steps stay, as experiments rewritten to the writing standard.
- The Link Budget Lab joins the concept walk. Every new concept is introduced before use, and every earlier concept it uses was introduced in lab 1, Peaker or the Mixer Lab.
- Learn runs on the real sliders, through the shared `lib/learn.js`.

## Non-goals

- New simulation. The only additions are the `data-row` hooks, one level-diagram option, a step-level `hide` list and the Learn panel's place on the page.
- Unifying SatLab-1 and the TWTA across labs (a roadmap open item).
- Fixing the throughput's missing framing overhead. The umbrella gives that to the Troubleshooter piece.
- Adaptive coding and uplink power control. Both would be new simulation.

## Anti-goals

- A Learn step that shows a slider, row, legend item or plot it hasn't explained.
- A step that passes on arrival, or without the learner doing the thing it teaches.
- Anything a learner does in Learn leaking into the Calculator, or the reverse.
- A number in the text that the model does not give.
- An inbound link that stops opening something sensible.

## Approaches considered

**Tabs (stand-in):**
- **`Learn | Calculator` (chosen).** Learn uses the lab's real sliders with `show` lists, as Peaker and the Mixer Lab do. The Calculator is today's page with every control, and its guided box holds the experiments. "Calculator" is the umbrella design's word for this lab.
- Fake simplified controls in Learn. Rejected for Peaker's reason: the learner would relearn the controls.
- A second tool tab for the backoff plot. Rejected, because the page has no scenes and splitting it breaks the shared state an expert relies on.

**Hiding in Learn (stand-in, the Mixer's pattern):** each element gets a `data-row` name, and `body[data-tab=learn] [data-row]:not(.shown)` hides it. A step's `show` list adds to everything earlier steps showed. Today's lessons use `show` only to spotlight, so nothing can be hidden yet.

**Step 17's crowded controls (my call):**
- **A step-level `hide` list (chosen).** By step 17 the cumulative `show` lists hold 11 sliders and the MODCOD list. With today's CSS a slider takes about 46 px and a group header about 43 px, so the left column runs to about 860 px, past the bottom of an 800 px window. Step 17 hides the five controls a station cannot or need not use for the fix, and keeps seven. Details are in the step table and under "Step 17's controls".
- A compact one-row slider layout in Learn. It fits more, but it is a second layout to test, and it still leaves the learner choosing among 12 controls where 7 do the job.
- Letting the left column scroll. It breaks the rule that whatever a step's Do names is in view.

## Decided

### Tabs and addresses (stand-in)

- `?tab=learn|calculator` picks the tab. A `tab` always wins.
- No address opens Learn at step 1.
- `?lesson=N` or `?lesson=<id>` alone opens Learn step N, which matches the analyzer, Peaker and the Mixer Lab. An unknown step opens step 1.
- `?tab=calculator&lesson=N` opens experiment N. The Calculator writes that address, so a refresh lands in the same tab. Experiments keep today's order, so the old walkthrough step N is now experiment N.
- Learn writes `?lesson=N` through `lib/learn.js`.
- The Calculator opens on experiment 1 with today's defaults, one other carrier included.

| Link | Opens |
|---|---|
| `index.html` tool card, `lib/suite.js` LABS and next-lab links: `/linkbudget/` | Learn step 1 |
| Interference lesson 1, "See where this Es/N0 comes from": `/linkbudget/` | Learn step 1 |
| An outside bookmark to `/linkbudget/?lesson=N` | Learn step N, not walkthrough step N (owner item 2) |

A repo-wide search finds no in-repo link to `/linkbudget/?lesson=N`. `mixers/test/address.test.js` reads `linkbudget/src/lessons.js` for the `/mixers/?scene=satTx&lesson=3` link, so that file keeps its name, its `LESSONS` export and that link.

### State (stand-in)

- Learn and the Calculator each keep their own parameters, `S.learn` and `S.calc`. A control writes only to the active tab's parameters. Switching tabs renders that tab's own state.
- Learn's base is `DEFAULTS` with `otherCarriers: 0`. A lone carrier has no intermodulation term and no neighbour row, so the early steps have only the terms they explain.
- **Every step's setup is the base plus its own changes (my call).** A step never inherits a learner's moves from the step before, so every number the text quotes holds on arrival. This is the Mixer's `fullSetup` rule.
- Nothing else crosses either: not the spotlight, the ringed stages, the experiment's `see` link, nor the address.

### Scenario (stand-in, checked against the model)

| Quantity | Value from `model.js` (lone carrier unless noted) |
|---|---|
| HPA | 20 W = 13.0 dBW. 10 W = 10.0 dBW |
| Transmit dish | 3.8 m, 53.0 dBi. 7.6 m gives 58.7 dBi, +5.65 dB, not 6, because the Ruze term in the antenna model makes a bigger dish hold its surface less accurately |
| Uplink EIRP | 65.1 dBW (20 W, 1 dB waveguide loss) |
| Uplink path | 38,181 km at 35°, 207.2 dB, plus 0.2 dB of air. At 10°: 40,586 km, 207.7 dB, plus 0.7 dB of air |
| Transponder | SFD −88 dBW/m², saturated EIRP 50 dBW. At 20 W: IBO 9.8 dB, OBO 4.6 dB, downlink EIRP 45.4 dBW. At 40 W: IBO 6.8 dB, OBO 2.4 dB, downlink EIRP 47.6 dBW (+2.2 for +3.0 in) |
| Downlink | 206.0 dB path, 0.2 dB air. 1.2 m dish 42.2 dBi. After antenna −118.7 dBW. With a 0.6 m dish −124.7 dBW |
| Receiver noise | 110 K in 5 MHz: −141.2 dBW. 220 K: −138.2 dBW. Downlink C/N 22.5 dB |
| Receive G/T | 21.75 dB/K. 55 K gives 24.76. At 110 K a 1.6 m dish gives 24.22, 1.7 m gives 24.74 and 1.8 m gives 25.23 |
| C/N0 | Downlink 89.5 dB-Hz, unchanged at 10 Msym/s, while the noise line rises 3.0 dB |
| Satellite G/T | 3 dB/K gives uplink C/N0 89.3 dB-Hz. −3 dB/K gives 83.3 |
| Noise terms in 5 Msym/s | uplink 22.3, downlink 22.5, nonlinear distortion 32.6 dB. Es/N0 19.2 dB. Largest noise source: Uplink |
| 2.4 m receive dish | downlink C/N 28.4 (+5.9), Es/N0 21.0 (+1.85). Largest noise source stays Uplink |
| MODCOD | 16APSK 3/4 needs 10.2 dB, margin 9.0 dB, 15 Mbit/s |
| Step 11 setup (0.6 m dish, 15 Msym/s) | Es/N0 10.7 dB. 16APSK 3/4 margin 0.48 dB (Marginal). 8PSK 3/4 margin 2.80 dB, the fastest with 1 dB spare. At 0.7 m the fastest becomes 16APSK 3/4 |
| QPSK 1/2 | Es/N0 19.3, Eb/N0 19.3 (one data bit per symbol), MER 18.8, C/N occupied 18.5 dB |
| Downlink rain, 0.5 dB steps | margin 1.28 at 6.0 dB, 0.73 at 6.5, 0.19 at 7.0, −0.35 at 7.5. Tsys 323 K at 6.5 dB. Survives 7.2 dB |
| Receive pointing | 0.40° costs 1.11 dB. 0.38° costs 1.00 dB. Closes to 1.19° |
| One other carrier (default 20 W) | IBO 6.8, OBO 2.4, downlink EIRP 44.6 dBW each, C/IM 24.6 dB, Es/N0 17.4 dB |
| Backoff, from 120 W | IBO 1.3 dB, Es/N0 12.6 dB. The dot sits at 6.0 dB IBO, Es/N0 17.7 dB. IBO is within 0.32 dB of the dot from 25 to 31 W |
| Step 17 (one other carrier, 8 dB rain) | margin −1.79 dB. Power alone peaks at +0.75 dB (68 W). 40 W gives +0.15. A 1.7 m receive dish gives +0.86, 1.8 m gives +1.27, 2.4 m gives +3.22. 2.5 Msym/s gives +1.05, 3.0 gives +0.31. 40 W with a 1.5 m dish gives +1.72 |

Corrections to the brainstorm (my call):
- **Step 16's window is 25 to 31 W, not "about 26 to 34 W".** The model puts IBO within 0.5 dB of the dot from 23 to 33 W, but 23 W sits 0.03 dB inside that edge and 34 W 0.02 dB outside it. A 1 W step moves IBO about 0.09 dB, so the threshold goes half-way between steps: 0.32 dB, which 25 to 31 W reach.
- **Steps 2, 5 and 10 wait for the exact value the text names.** The brainstorm gave ranges (7.5 to 7.7 m and so on), but its own rule says a check waits for the one value the text names, within half a slider step. The +5.65 dB of step 2 holds only at 7.6 m.
- **Step 11 also waits for a MODCOD change.** Moving the dish to 0.7 m makes 16APSK 3/4, the setup's MODCOD, the fastest with 1 dB spare. The step would then pass without the learner choosing a MODCOD.
- **Step 17 hides five controls.** See "Step 17's controls".

### Learn steps (stand-in, 17)

Each step has What's happening, Do and What happened, and passes only when the screen shows the result. "Shows" lists what the step adds to everything earlier steps showed. Row names are the `data-row` names under "Show rules". "Base" is Learn's base: today's `DEFAULTS` with no other carrier.

| # | Step | Setup | Shows | Do | Check | Introduces / uses |
|---|---|---|---|---|---|---|
| 1 | **Will the carrier arrive?** | base | `txPowerW`, `ladderBox` with `stage:HPA`, `legend:carrier`, `legend:ringed` | The text starts from the C-band site's ready-made margin and says a link budget adds every gain and loss in dB. Set Power at the HPA to 10 W. What happened: half the power is 3 dB less, 10 W is 10.0 dBW, and 0 dBW is 1 W, or 30 dBm. | Power at the HPA is 10 W. | `link-budget`, `dbw` / `power-db`, `hpa`, `gain` |
| 2 | **Uplink EIRP** | base | `txLossDb`, `txDishM`, `stage:Uplink EIRP`, `row:txPower`, `row:txLoss`, `row:txGain`, `row:eirpUp` | Set the transmit Dish diameter to 7.6 m, twice as wide. What happened gives the model's +5.65 dB and says why it falls short of 6 dB. Waveguide loss is lab 1's cable loss, in a metal pipe. | Transmit dish is 7.6 m, within half a slider step. | `eirp` / `antenna-gain`, `cable-loss` |
| 3 | **Free-space path loss** | base | `txElDeg`, `stage:At satellite`, `row:upPath`, `row:upAtm` | Lower the transmit Elevation to 10°. What happened: the satellite is 2,400 km further away, and the path crosses more air. The text recalls look angles and the geostationary orbit from Peaker. | Transmit Elevation is 10°. | `free-space-path-loss`, `atmospheric-loss` / `geostationary-orbit`, `look-angles` |
| 4 | **Through the transponder** | base | `stage:Downlink EIRP`, `row:ibo`, `row:obo`, `row:eirpDown` | SFD and saturated EIRP are given as values, and their sliders stay hidden. Step 4's text explains dBW/m² as power per square meter. Set Power at the HPA to 40 W. What happened: IBO falls 3.0 dB, but the downlink EIRP rises only 2.2 dB. That is the Mixer Lab's compression, in the TWTA. The text says the Mixer Lab's TWTA numbers differ. | Power at the HPA is 40 W. | `sfd` / `transponder`, `twta`, `backoff`, `saturation`, `compression`, `dbw`, `eirp` |
| 5 | **The downlink** | base | `rxDishM`, `stage:At dish`, `stage:After antenna`, `row:downPath`, `row:downAtm` | Set the receive Dish diameter to 0.6 m. What happened: −6.0 dB at the last point, so the carrier reaches the receiver near −125 dBW (about −95 dBm). The text compares the two path losses: 14.25 GHz up loses 1.1 dB more than 12.5 GHz down. | Receive dish is 0.6 m, within half a slider step. | — / `eirp`, `free-space-path-loss`, `antenna-gain` |
| 6 | **Noise at the receiver** | base | `rxTempK`, `ladder:noise` (the noise line, its label and the gap line), `legend:noise` | Raise System temperature from 110 K to 220 K. What happened: k·T·B, so doubling T raises the noise power 3.0 dB. The noise bandwidth is lab 1's 3 dB bandwidth, equal to the symbol rate, which is why the line reads "noise in 5 MHz". The gap is the downlink C/N. | System temperature is 220 K. | `thermal-noise` / `tsys`, `cn`, `3db-bandwidth`, `symbol-rate`, `noise` |
| 7 | **G/T: one number for a receiver** | base | `row:rxGt` | Part 1: set System temperature to 55 K. Part 2: put it back to 110 K and raise the receive Dish diameter until Receive G/T matches Part 1 (1.7 m). | Both seen, in either order: 55 K, and 110 K with Receive G/T within 0.25 dB of 24.76 dB/K. The nearest dish steps miss by 0.54 and 0.47 dB. | `g-t` / `antenna-gain`, `tsys` (my call) |
| 8 | **C/N0: noise per hertz** | base | `rsMsps`, `row:cn0Down` | Set Symbol rate to 10 Msym/s. What happened: Downlink C/N0 stays at 89.5 dB-Hz while the noise line rises 3.0 dB. C/N0 describes the link before a bandwidth is chosen. Step 8's text explains dB-Hz and links it to lab 1's noise marker, which reads per hertz. | Symbol rate is 10 Msym/s. | `cn0` / `noise-marker`, `thermal-noise` (my call) |
| 9 | **The uplink has noise too** | base | `satGtDb`, `row:satGt`, `row:cn0Up` | Set the satellite's Receive G/T to −3 dB/K. What happened: Uplink C/N0 falls 6 dB, but the noise line does not move. That uplink noise is added at the satellite and relayed down with the carrier. A satellite's G/T is low because its antenna covers a wide area and looks at the warm Earth. | Satellite G/T is −3 dB/K. | — / `g-t`, `cn0` |
| 10 | **Noise adds up: Es/N0** | base | `rEs`, `rLimit`, `rCn0`, `row:dist0`, `row:cn0` | Raise the receive Dish diameter to 2.4 m. What happened: the downlink C/N rose 5.9 dB but Es/N0 only 1.85 dB, because the uplink now sets most of the noise. The noise powers add as fractions, as today's `noiseAddsUp` shows. Step 10's text does not name MODCOD or the 16APSK 3/4 setting. The C/D0 row is explained per hertz, like N0 in step 8. | Receive dish is 2.4 m, within half a slider step. | `es-n0`, `nonlinear-distortion` / `cn0`, `compression` |
| 11 | **MODCOD and margin** | base, 0.6 m receive dish, 15 Msym/s. The text says so. | `modcod`, `rNeed`, `rMargin`, `rState`, `rRate` | Choose the fastest MODCOD that leaves at least 1 dB of margin. The text explains all four state words: Link closes, Marginal, Link does not close and Overdriven. | The MODCOD was changed since the step opened, and it equals `bestModcod` of the live state. A learner who also moves the dish still passes. | `modcod`, `fec`, `throughput` / `link-margin`, `c-n-i`, `es-n0` |
| 12 | **Other ways to read the same quality** | base | `rCn`, `rEb`, `rMer` | Part 1 reads C/N in the occupied bandwidth: about 0.8 dB under Es/N0, from lab 1's roll-off. Part 2: choose QPSK 1/2. What happened: Eb/N0 equals Es/N0, because QPSK 1/2 carries one data bit per symbol. MER is the modem's reading, and the modem's own noise caps MER near 28 dB. What happened is the first place the text says the nonlinear distortion depends on the MODCOD: QPSK 1/2 changes the distortion term, and denser MODCODs suffer more. | The MODCOD is QPSK 1/2. | `eb-n0`, `mer` / `roll-off`, `occupied-bandwidth`, `channel-power`, `es-n0`, `modcod` |
| 13 | **Rain** | base | `downRainDb`, `rRain` | Raise Downlink rain until the state line, at the top of the Result panel, reads Marginal. What happened: rain absorbs the carrier, and the wet air also raises Tsys from 110 K to about 323 K. Margin is bought mostly for rain. | The state line reads Marginal, by the state line's own rule (0 ≤ margin < 1). Rain 6.5 and 7.0 dB pass, 6.0 and 7.5 dB do not. | `rain-fade` / `tsys`, `link-margin`, `es-n0` |
| 14 | **How close to peak is good enough?** | base | `rxPointDeg`, `row:rxPoint`, `row:txPoint`, `rPoint` | Set the receive Pointing error to 0.40°. What happened: 1.11 dB, past the common 1 dB target at 0.38°. Loss grows with the square of the error, and a bigger dish narrows the beam. The text keeps the Peaker link. | Receive pointing error is 0.40°. | — / `pointing-loss`, `beamwidth`, `peaking` |
| 15 | **Sharing the transponder** | base | `otherCarriers`, `row:eirpOther`, `row:cim0` | Set Other carriers to 1. What happened: the second carrier halves your share, IBO falls to 6.8 and OBO to 2.4, intermodulation appears at 24.6 dB, and Es/N0 drops to 17.4. The text uses today's `sharing()` sentence: the operator, not your station, sets uplink power. | Other carriers is 1. | `shared-transponder` / `intermodulation`, `backoff`, `transponder`, `es-n0` |
| 16 | **Choosing a backoff** | base, one other carrier, 120 W | `backoffBox`, every `legend:bo-*` item, `backoffNote` | Move Power at the HPA until the dashed line sits on the dot. The text explains every line, the dot, the dashed line and the shaded area. It keeps the "See the tube saturate" link to `/mixers/?scene=satTx&lesson=3`. | IBO is within 0.32 dB of the live dot (25 to 31 W). | — / `backoff`, `intermodulation`, `nonlinear-distortion`, `es-n0`, `shared-transponder` |
| 17 | **Close the link in the rain** | base, one other carrier, 8 dB downlink rain. Margin −1.79 dB. | nothing new. Hides `txLossDb`, `txElDeg`, `satGtDb`, `otherCarriers`, `rxPointDeg` | Keep 8 dB of rain and 16APSK 3/4, and change what your own station controls until the state line reads Link closes, which needs 1 dB of margin. The text says more power alone cannot do it, and that a power change needs the operator's agreement. The closing text shows "Open the Calculator tab". | Rain is 8 dB, the MODCOD is 16APSK 3/4, the state line reads Link closes, and the carrier is not overdriven. | — / `link-margin`, `rain-fade`, `modcod`, `shared-transponder`, `hpa` |

**No step passes on arrival.** Each check waits for a value its setup does not have, and a test runs every `done` on its setup view and expects false.

**Checks pass only at what the text asks for, in any sensible order (stand-in).**
- Where the text names one value, the check waits for that value, within half a slider step.
- Step 7 takes its two parts in either order.
- Step 11 checks against the live `bestModcod`.
- Steps 13 and 17 check the state line's own rule, so the check and the word on screen always agree.
- Step 17 accepts any fix that keeps the rain and the MODCOD.

### Step 17's controls (my call)

Step 17 adds a `hide` list: `txLossDb`, `txElDeg`, `satGtDb`, `otherCarriers` and `rxPointDeg`. It removes those rows from the shown set for that step only.

- **Why these five.** The satellite's G/T and the other carrier belong to the satellite and the operator, not your station. Waveguide loss and Elevation are fixed by the site. Receive pointing starts at 0°, so it can only make things worse. None of them closes the link alone, so hiding them takes no fix away.
- **What stays.** Power at the HPA, the transmit Dish diameter, the receive Dish diameter, System temperature, Downlink rain, Symbol rate and MODCOD: seven controls. The Satellite group hides, since none of its labels shows. The left column comes to about 630 px.
- **What it closes.** Hidden controls keep their setup values, so the learner cannot close the link by removing the other carrier or improving the satellite.
- **The fixes the text points at.** A bigger receive dish (1.8 m gives +1.27 dB), a lower symbol rate (2.5 Msym/s gives +1.05 dB, at a lower throughput), or more power with a bigger dish. More power alone peaks at +0.75 dB, which step 16 explains.

### Show rules (stand-in, checked against `index.html` and `main.js`)

**Hidden for all of Learn:**
- Reset this step (Learn has the engine's Restart) and the guided-experiment box, `#lessonBox`.
- The sliders `txPointDeg`, `upRainDb`, `rxElDeg`, `sfdDbWm2` and `satEirpDbw`.
- `rBest`, Fastest MODCOD with 1 dB spare.

**How hiding works:**
- Each slider `<label>` gets `data-row` set to its control id, and the MODCOD label gets `modcod`.
- Each Result `dt`/`dd` pair gets the `dd`'s id on both halves (`rEs`, `rNeed` and so on), and `#rState` gets `rState`.
- Each table row gets `row:<key>`: `txPower`, `txLoss`, `txGain`, `txPoint`, `eirpUp`, `upPath`, `upAtm`, `satGt`, `cn0Up`, `ibo`, `obo`, `eirpDown`, `eirpOther`, `downPath`, `downAtm`, `rxPoint`, `rxGt`, `cn0Down`, `cim0`, `dist0`, `cn0`. The two rows labelled "Atmosphere and rain" get distinct keys. Today's `spotTargets` finds rows by label, so it would only ever find the uplink one. It switches to the keys, and the experiments' `row:` names follow.
- Level-diagram legend items get `legend:carrier`, `legend:noise` and `legend:ringed`. Backoff legend items get `legend:bo-up`, `legend:bo-down`, `legend:bo-im`, `legend:bo-dist`, `legend:bo-total` and `legend:bo-dashed`.
- **Section containers are shown by the first step that shows something inside them.** The rule `body[data-tab=learn] section:not(.shown):not(:has(.shown))` hides a section with nothing shown, as in the Mixer Lab. No step lists a section on its own, except `ladderBox` and `backoffBox`, whose canvases have no row. So a slider group appears with its first slider, the budget table at step 2 and the Result panel at step 10.

**The level diagram (build adds an option).** `drawLadder` takes `{ stages, noise }`.
- Learn draws only the stages shown so far. It draws the noise line, its label and the gap line from step 6 (`ladder:noise`).
- The scale always uses every stage and the noise, so points don't jump as they appear.
- Learn rings the stages the current step adds. The Calculator rings the experiment's stages, as today.
- The Calculator draws everything, as today.

**Other elements:**
- The state line appears at step 11, where all four words are explained.
- The backoff plot appears at step 16, with every legend item and its note. Its shaded "out of reach" area is explained at step 16, because the learner can reach it from there by changing Other carriers.
- The SatLab-1 note ("SatLab-1 is fictional…") shows throughout.
- In Learn, the backoff plot sits above the level diagram in the centre column, so at step 16 the plot, its note and Power at the HPA stay in view. The Calculator keeps today's order.

**Learn panel.** The Learn panel uses the Mixer's `lBody` markup (`lTitle`, `lWhat`, `lDo`, `lAfterBox`, `lFoot`, Back, Next, Restart). It sits at the top of the right column, above Result, in the Learn tab only. `#lessonBox` becomes the Calculator's "Guided experiment" box.

**Fit at 1280×800 (stand-in, with my estimates).** Whatever a step's Do names must be in view without scrolling.
- The left column holds 11 sliders and the MODCOD list from step 14. From today's CSS, the receive Pointing error (step 14) sits near 650 px and Downlink rain (step 13) near 700 px, both in view. Step 17 drops to seven controls.
- Every step whose text names a Result row (steps 10 to 17) keeps that row in view at 1280×800 with the Learn panel above it. The builder measures the cap on What's happening plus Do in the browser and pins it in a test.
- The browser check covers every step at 1280×800. If a named control falls below the fold, the step hides controls it does not need, as step 17 does, and the change is listed in the plan.

**Phone width (stand-in).** The order is the Learn panel, the level diagram (or the backoff plot at step 16), the shown sliders, Result, then the table. `mountSuite`'s jump list gains the Learn panel. Check at QA.

### Calculator tab and experiments (stand-in)

- The Calculator is today's page, whole: every slider group, the level diagram, the backoff plot, the budget table, the Result panel, Reset this step and the guided box, now headed "Guided experiment".
- All 12 lessons stay in `linkbudget/src/lessons.js` as `LESSONS`. Learn goes in a new `src/steps.js` as `STEPS`, the Mixer Lab's split.
- Experiments take the Mixer experiments' shape: `show` (a spotlight here, since the Calculator shows everything), `set`, `introduces: []` and `uses`. Text may end in a "Try this yourself" question. They have no pass check.
- Where an experiment repeats a Learn step, it becomes a variant on the Calculator's own numbers (one other carrier) with a new question.

| # | Today | Becomes |
|---|---|---|
| 1 | What a link budget is | A tour of the Calculator page: where each box is, on the default carrier with one neighbour. It keeps the "SatLab-1 is simplified in other labs" sentence. |
| 2 | Uplink EIRP | A variant of Learn 2. The false "Doubling the dish diameter adds 6 dB" becomes the model's figure. Try: what HPA power gives the 7.6 m dish's EIRP on the 3.8 m dish? |
| 3 | Free-space path loss | A variant of Learn 3. Try: why the uplink loses more than the downlink. |
| 4 | G/T | A variant of Learn 7 and 9. |
| 5 | Through the transponder | A variant of Learn 4 and 15, and the first experiment that names and spotlights the SFD and Saturated EIRP sliders. Try: lower SFD by 3 dB and predict IBO. |
| 6 | The downlink | A variant of Learn 5 and 6. Its "the noise in the same bandwidth" is reworded. |
| 7 | Noise adds up | Today's four-term `noiseAddsUp`, with intermodulation, a variant of Learn 10. |
| 8 | C/N, Es/N0, Eb/N0 and MER | Keeps the analyzer (C+N)/N conversion as expert content. "Constellation" keeps its inline gloss with no tag, because DVB-S2 introduces it. "the floor" becomes "the noise floor". |
| 9 | Rain | A variant of Learn 13, and the first experiment that names Uplink rain. |
| 10 | How close to peak | A variant of Learn 14, with transmit pointing. It keeps the Peaker link. |
| 11 | What backoff should I run? | A variant of Learn 16. It keeps the Mixer link exactly. |
| 12 | Choosing a MODCOD | A variant of Learn 11, with Fastest MODCOD with 1 dB spare. Adaptive coding is said in plain words: "have the modem step down to a slower MODCOD during a fade". |

**Left to the experiments (stand-in):** transmit pointing, uplink rain and the receive Elevation. The SFD and Saturated EIRP sliders. More than one other carrier, and a transponder the neighbours alone overdrive (the empty backoff plot). The analyzer's (C+N)/N reading. Fastest MODCOD with 1 dB spare, which would give step 11's answer away, and adaptive coding.

### Concepts and glossary (stand-in, with my calls)

**New in the Link Budget Lab, all from Learn:**

| id | Step | Source |
|---|---|---|
| `link-budget` | 1 | new: "Every gain and loss from the transmitter to the receiver, added in dB, to find whether the carrier arrives far enough above the noise." Builder wording may differ, but it must pass `learnerTextFaults`. |
| `dbw` | 1 | `fromTerm('dBW')` |
| `eirp` | 2 | `fromTerm('EIRP')` |
| `free-space-path-loss` | 3 | new: the spreading of the power over distance, which nothing absorbs |
| `atmospheric-loss` | 3 | new: what the air absorbs on the way, small in clear sky |
| `sfd` | 4 | `fromTerm('SFD')`. Step 4's text explains dBW/m² |
| `thermal-noise` | 6 | new: noise power k·T·B, which rises with temperature and with bandwidth |
| `g-t` | 7 | `fromTerm('G/T')` |
| `cn0` | 8 | `fromTerm('C/N0')`. Step 8's text explains dB-Hz |
| `es-n0` | 10 | `fromTerm('Es/N0')`, with the glossary reworded (below) |
| `nonlinear-distortion` | 10 | new: "Noise-like damage a tube near saturation does to a carrier's own shape. It grows as the tube is driven harder." |
| `modcod` | 11 | `fromTerm('MODCOD')` |
| `fec` | 11 | `fromTerm('FEC')` |
| `throughput` | 11 | new: the data rate, symbol rate × bits per symbol × code rate. It is approximate, because framing takes a few percent |
| `eb-n0` | 12 | `fromTerm('Eb/N0')` |
| `mer` | 12 | `fromTerm('MER')` |
| `rain-fade` | 13 | new: rain absorbs the carrier and its wet air adds noise, so C/N falls twice |
| `shared-transponder` | 15 | new: one tube's output is shared, so the power one carrier takes comes from the others. Interference builds power robbing on this |

This keeps the Mixer design's promise that Link Budget introduces Es/N0, MODCOD and FEC. Crest factor, PRF and polarization loss stay with Interference.

**Used from earlier labs:**
- Lab 1: `power-db`, `noise`, `hpa`, `gain`, `cable-loss`, `cn`, `3db-bandwidth`, `symbol-rate`, `noise-marker`, `roll-off`, `occupied-bandwidth`, `channel-power`, `intermodulation`.
- Peaker: `geostationary-orbit`, `look-angles`, `antenna-gain`, `beamwidth`, `pointing-loss`, `peaking`.
- Mixer: `transponder`, `twta`, `backoff`, `saturation`, `compression`, `tsys`, `c-n-i`, `link-margin`.

**Glossary changes:**
- **Reword `Es/N0`.** Today it reads "With matched filtering it equals C/N in the symbol-rate bandwidth." Matched filtering is never taught. New text: "Energy per symbol divided by noise density. It equals C/N measured in a bandwidth equal to the symbol rate, and DVB-S2 thresholds are given in it." `fromTerm` then takes it. This is owner item 1.
- **No glossary terms are added.** No new concept's name matches a term, so the test's "use fromTerm" rule holds.
- **EIRP stays as it is.** Step 2's text adds the waveguide loss, and the term is not wrong.

**`link-margin` broadened (stand-in).** It says "C/(N+I) minus the value in the Need column", the C-band site's wording. It becomes: "How many dB a carrier's C/(N+I) sits above the value the carrier's MODCOD needs, such as the Need column on the C-band site or Needed in the Link Budget Lab." Concept text shows in no lab's UI, so no site step changes. The builder confirms that before editing.

**`learnerTextFaults` (stand-in).** This lab needs "the noise temperature" and "the noise density", which today's rule rejects. ` temperature| density` joins the allow list in `lib/learner-text.js`, with a test. The rule still rejects "the noise line" and "the noise in", so the texts name the level diagram's line by its legend name ("the pink dashed line, named Noise at the receiver in the legend"), and today's "the noise in the same bandwidth" is reworded.

**The walk.** `linkbudget` joins `REWORKED` in `lib/concepts.test.js`, with Learn's 17 steps first and then the 12 experiments. A test checks that Learn comes before the experiments.

### Text rules (stand-in, lessons from Peaker and the Mixer Lab)

- **Every quoted number is pinned to the model.** Tests render each part from the model and match its numbers, as the scenario table does. That includes the 5.65 dB dish figure.
- **Every text that reads a live value is guarded for every state the shown controls can reach**, including:
  - No other carrier: no neighbour row, no intermodulation.
  - Overdriven.
  - Margin below 0.
  - No MODCOD fits (`bestModcod` null).
  - A backoff plot with its best point at the edge, or with no reachable point.
  - Pointing that closes past a beamwidth.
  - A MODCOD change, which changes the distortion term.
- **Each part is at most 600 characters**, on rendered text.
- **Links.** Keep the Peaker link (step 14 and experiment 10) and the Mixer link `/mixers/?scene=satTx&lesson=3` (step 16 and experiment 11). Step 17 shows the "Open the Calculator tab" button. No links go into Interference, DVB-S2 or the Troubleshooter, because their lesson numbers may move.
- **Header subtitle.** Reworded for the new audience, for example "How much of the carrier reaches the receiver above the noise, and how to choose backoff and MODCOD".

### Testing (my call, from the Peaker and Mixer runs)

In `linkbudget/test/`, beside today's `model.test.js`:

- **`steps.test.js`**
  - 17 steps in the order above, each with three parts and its `introduces` and `uses` from the step table. This pins the `uses` lists, including the design review's additions to steps 4, 11, 12, 13, 15, 16 and 17.
  - Every setup is the base plus its own changes, and sets nothing the step's text does not account for.
  - No step passes on arrival: every `done` on its setup view, with nothing seen, is false.
  - Each check passes at the value asked and fails one slider step short and one past. That covers 10 W, 7.6 m, 10°, 40 W, 0.6 m, 220 K, 10 Msym/s, −3 dB/K, 2.4 m, 0.40° and 1 carrier.
  - Step 7 passes in both orders, and fails at 1.6 m or 1.8 m.
  - Step 11 fails on a dish move alone, and passes on the live `bestModcod` after a MODCOD change, at 0.6 m and at 0.7 m.
  - Step 13 passes at 6.5 and 7.0 dB, and fails at 6.0 and 7.5 dB.
  - Step 16 passes from 25 to 31 W, and fails at 24 and 32 W.
  - Step 17 passes on a 1.8 m dish, on 2.5 Msym/s, and on 40 W with a 1.5 m dish. It fails at 1.7 m, at 3.0 Msym/s, on any power alone, with the rain lowered, with the MODCOD changed, and when overdriven.
  - Every number a part states is pinned to the model, step by step.
- **The sweep, one test.** For each step, it builds a grid of every control that step shows, minus its `hide` list. Each control takes its min, its max, its setup value and every value the text names, one at a time and in pairs. Every MODCOD and Other carriers 0 to 5 are added where shown. For each state it renders all three parts and checks:
  - `learnerTextFaults` is empty.
  - Each part is at most 600 characters.
  - The text holds no "NaN", "undefined", "Infinity" or "–".

  The same sweep runs over every experiment, one control at a time, with every control.
- **Show rules.**
  - Every row a step shows exists in the page as a `data-row`.
  - No step shows a never-row.
  - Every shown row sits in a section that the same step shows.
  - `shownRows` adds each step to the ones before and drops the step's own `hide` list.
  - Step 17 shows exactly the seven controls named above.
- **Page.**
  - The Calculator shows every control, row and legend item, and its table matches today's rows and values.
  - Learn and the Calculator keep separate parameters. A change in one tab leaves the other's parameters, spotlight and address alone.
  - The addresses in the link table open what it says.
  - The ladder's `{ stages, noise }` scale does not change as stages appear.
- **Concepts.** The walk passes with `linkbudget` added. The Es/N0 term no longer says "matched filtering". The allow list takes "the noise temperature" and "the noise density" and still rejects "the noise line".
- **Browser.** Every step at 1280×800 with the named controls in view, and every Result row a step names is in view. Phone width at QA.

### Order of work (my call)

1. The `data-row` hooks, the table row keys, `spotTargets` on keys, the ladder's `{ stages, noise }` option, and tests that the Calculator looks the same.
2. The tab shell, the addresses, Learn's own state, the Learn panel in the right column, the Learn order of the centre column, the phone order and the jump list.
3. The 17 steps in `src/steps.js`, `shownRows` with `hide`, the concepts, the Es/N0 and `link-margin` text, the `learnerTextFaults` allow list, and the walk adding the Link Budget Lab.
4. The 12 experiments rewritten, the header subtitle, and the docs. This step adds the owner items below to "For the owner" in `docs/auto-run/progress.md`.

### Open roadmap items (stand-in)

- **"SatLab-1 and the TWTA are not unified across labs":** not folded in. Unifying them changes the Mixer, Interference and Troubleshooter numbers. Step 4's text says the Mixer Lab's tube numbers differ, as the screen already does.
- **Throughput ignores framing overhead:** this is the Troubleshooter's open item, and `throughputMbps` lives in shared `lib/modcods.js`. The umbrella gives the fix to the Troubleshooter piece. Learn calls the throughput approximate and names the few percent framing takes, so nothing taught is wrong.
- **Safety limits:** none apply. This is not the Interference or DVB-S2 lab. SatLab-1 stays fictional, and the "the operator sets your uplink power" sentence is kept.

## For the owner

1. **Glossary: `Es/N0` reworded** to drop "With matched filtering", so the concept can take the term's text. It changes text in every lab's Terms dialog. The conservative choice, a separate concept text, fails the concept test, as with IP3 in the Mixer Lab.
2. **Old `?lesson=N` bookmarks** open Learn step N, not walkthrough step N. The walkthrough lives on as Calculator experiments at `?tab=calculator&lesson=N`, in the same order. No in-repo link is affected, and the convention matches the other three reworked labs.
3. **Throughput still ignores framing overhead** in this lab, the Interference Lab and the Troubleshooter (shared `lib/modcods.js`). It is left to the Troubleshooter piece, as the umbrella design assigns. Learn's text calls it approximate and names the overhead.
4. **SatLab-1 and the TWTA stay separate across labs** (roadmap open item). Unifying them would change other labs' numbers.

## Constraints

- The writing standard and `learnerTextFaults` apply to Learn and all 12 experiments. Step text is built from live numbers, so the tests run on rendered text, not on the template source.
- 600 characters per step part, with a fit check of the Learn panel at 1280×800.
- No semicolons in any learner text.
- No network, clock or random value in Learn. Every step is the same for everyone, every time.

## Left to the builder

- The exact `seen` events for step 7 and step 11.
- How `shownRows` takes the `hide` list, as long as it applies to its own step only.
- Each step's exact text and setup view, written to the writing standard and checked against the screen.
- The cap on What's happening plus Do for the steps that name a Result row, measured in the browser.
- The exact rewording of each experiment, its question and its `uses` list.
