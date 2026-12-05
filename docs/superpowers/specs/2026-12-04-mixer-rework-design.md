# Mixer Lab: part 3 rework design

Status: approved by the stand-in on 2026-12-04, drafted in the automated run (see `docs/auto-run/`). Answers marked "stand-in" come from the stand-in's brainstorm and design review (`.superpowers/sdd/mixer-brainstorm.md`). Calls marked "my call" are the drafter's, mostly where the brainstorm met the code. It follows the umbrella design, `2026-12-03-part3-audience-rework-design.md`, and copies the shape of `2026-12-04-peaker-rework-design.md`. Every number below was run through `mixers/src/model.js` on 2026-12-04.

## Intent

The Mixer Lab is lab 3. A learner arrives from the analyzer, where a mixer was only the analyzer's first stage, and from Peaker, where they brought a beacon up on screen. Today the lab opens on its Bench scene with the line "Multiplying 2000 MHz by a 1700 MHz LO creates a difference at 300 MHz and a sum at 3700 MHz", before the learner knows what a mixer is for. Its 28 guided steps are expert experiments, and the C-band site sits in the same scene picker.

## Goals

- A Learn tab first: a 16-step ramp from "a 4 GHz carrier the modem can't take" to the inside of a C-band LNB and a BUC.
- The tone scenes stay whole as a Scenes tab, and the C-band site gets its own tab. All 28 guided steps stay, as experiments rewritten to the writing standard.
- The Mixer Lab joins the concept walk. Every new concept is introduced before use, and every lab 1 or lab 2 concept it uses was introduced there.
- Learn runs on the real controls, through the shared `lib/learn.js`.

## Non-goals

- New simulation. The only additions are `show` hooks and two small plot options, named under "Hiding in Learn".
- Changing the C-band site's content beyond concept tags and the smallest text fixes.
- Satellite translation plans, TWTA backoff, chain noise figure, image noise and two-tone compression in Learn. They stay in the experiments.

## Anti-goals

- A Learn step that shows a control, row, legend item or plot marker it hasn't explained.
- A step that passes without the learner doing the thing it teaches.
- Anything a learner does in Learn leaking into the Scenes tab, or the reverse.
- An inbound link that stops opening what it opened before.

## Approaches considered

**Tabs (stand-in: A, with a variant):**
- **`Learn | Scenes | C-band site` (chosen).** Learn uses the Bench's real controls with `show` lists. Scenes keeps today's `#scenes` picker (Bench, Ground up, Sat receive, Sat downlink, Ground down) with every control visible. The tab is called Scenes, not Bench, because the picker already has a scene called Bench. The site leaves the picker for its own tab, which makes its place in the walk plain.
- Fake simplified controls in Learn. Rejected for Peaker's reason: the learner would relearn the controls.
- A tab per scene. That splits one page for no gain and breaks the shared view state an expert relies on.

**Hiding in Learn (my call, Peaker's pattern):** each element gets a `data-row` name, and `body[data-tab=learn] [data-row]:not(.shown)` hides it. A step's `show` list adds to everything earlier steps showed, as Peaker's `shownRows` does. Today the Mixer's `show` lists only spotlight, so nothing can be hidden yet.

## Decided

### Scenario (stand-in, checked against the model)

Learn's state is its own, separate from the Scenes tab's (stand-in). Steps 1 to 13 run on the Bench scene, step 14 and 15 on Ground down, step 16 on Ground up. Each step's setup sets the scene, the controls and the analyzer view, so RBW, Ref level and Range never need explaining.

| Quantity | Value from `model.js` |
|---|---|
| Carrier | 3950 MHz, −10 dBm, the top of the 3.7 to 4.2 GHz band |
| LO | 2800 MHz at +7 dBm, Double-balanced |
| Difference, sum, image | F1 − LO 1150 MHz, F1 + LO 6750 MHz, image 1650 MHz |
| Conversion loss | 6.9 dB at the Mixer test point, 7.4 dB at the Output filter (its 0.5 dB loss) |
| Filters in circuit | the sum falls to −97.4 dBm, 80 dB down at the stopband limit. Worst unwanted is 2·LO − F1 at 1650 MHz, −58.6 dBc |
| Image at −10 dBm | lands on 1150 MHz at 0 dBc |
| LO line at the Mixer test point | Single-ended −3.0 dBm (+13.9 dBc, above the wanted product), Single-balanced −18.0 dBm, Double-balanced −33.0 dBm (−16.1 dBc) |
| Two tones, 1 MHz apart | at −20 dBm per tone IM3 is −70.0 dBc. At −10 dBm the tones rise 9.9 dB and IM3 29.8 dB, to −50.1 dBc |
| Intercepts | Input IP3 15.0 dBm. Output IP3 7.6 dBm at the Output filter, 8.1 dBm at the Mixer |
| Input P1dB, one tone | 6.1 dBm. At +8 dBm Actual gain is −8.8 dB against −7.4 dB small-signal |
| LO drive −3 dBm | conversion loss 11.4 dB (+4.0), Input IP3 5.0 dBm (−10), Input P1dB −3.9 dBm |
| LO 5150 MHz, LO − F1 | 1200 MHz, inverted, image 6350 MHz. LO 5150 is the C-band LNB of Learn steps 13 and 14. The site uses a 2450 MHz low-side downconverter |
| Ground down, C-band | −95 dBm at the feed, −40 at the LNA, −48.4 after the LNB mixer, −23.9 dBm at 1200 MHz out. Gain 71.1 dB, noise figure 0.8 dB |
| Image −85 dBm at 6350 MHz | filters in: −49.0 dBc. Filters out: +10.0 dBc, and the noise figure rises to 3.8 dB |
| Ground up (defaults) | two −30 dBm tones at 1200 MHz, LO 13050 MHz, 14250 MHz out. IF amp −10.0, BUC mixer −17.5, Tx band filter −18.5, HPA +36.4 dBm per tone. IM3 −42.2 dBc |

Corrections and additions to the brainstorm (my call):
- **Step 6 needs its own LO.** Step 2's 2800 MHz LO already puts the difference at 1150 MHz, inside L-band, so step 6 would pass on arrival. Step 6's setup moves the LO to 3500 MHz (difference 450 MHz). L-band is reachable with F1 − LO for an LO of 1800 to 3000 MHz, or LO − F1 for 4900 to 6100 MHz. F1 + LO never reaches it.
- **Step 14 sets the image filter.** Band filters don't follow the signal, so Ground down's image filter stays at its Ku-band design unless the setup sets `filters: { imageFilter: { centerMHz: 3950, bwMHz: 1000 } }`, as today's Ground down experiment 4 does.
- **Step 4 moves down.** From −10 dBm, +10 dB already compresses 0.24 dB. The text suggests going down to −20 dBm, and the check takes a 10 dB move either way while Level per tone stays at or below 0 dBm.
- **Step 15 uses Filters in circuit.** The per-filter switch, "This filter in circuit", sits in the Filter response box, which stays hidden in Learn. Filters in circuit also removes the output filter and lets the LO leak through, so the text points at the Image filter chip, which reads "bypassed", and at the image row in the table.
- **Step 16 changes band.** Ground up is a Ku-band uplink, not C-band. The text says the same mixer idea runs the other way, at Ku-band.

### Learn steps (stand-in, 16)

Each step has What's happening, Do and What happened, and passes only when the screen shows the result. "Shows" lists what the step adds. Row names are the element ids, or the `data-row` names below.

| # | Step | Introduces | Shows | Do, and what the check waits for |
|---|---|---|---|---|
| 1 | A 4 GHz carrier the modem can't take | `frequency-conversion`, `l-band` | `chain:input`, `specBox` with `specCenter`, `specSpan`, the spectrum and `specTitle` | The setup puts Center at 3000 MHz, Span 200 MHz. Set Center to 3950 MHz. Passes when 3950 MHz is on screen at the RF in test point. The text recalls cable loss and says a modem tunes L-band. |
| 2 | The local oscillator | `lo` | `loMHz`, `chain:mixer`, `stageNote`, `specNote` | Set LO frequency to 2800 MHz, then click the Mixer chip. Passes on both. The text explains the chips, the product names on the plot, and the spectrum note. |
| 3 | Sum and difference | `sum-difference` | `viewAll`, product hover | Change LO by 100 MHz or more. Passes when the sum moved up and the difference moved down, or the reverse. |
| 4 | Conversion loss | `conversion-loss` | `rfDbm`, `mCarrier`, `legend:wanted` | Move Level per tone 10 dB. Passes on a 10 dB move with the level at or below 0 dBm. |
| 5 | Keep one product | `spur`, `dbc` | `filtersOn`, `chain:ifFilter`, `product`, the products table, `mWorst`, `legend:spur` | Part 1: turn Filters in circuit on. Part 2: read the table. Passes with filters on and F1 − LO selected. |
| 6 | The IF | `if` | nothing new | The setup moves LO to 3500 MHz. Choose any LO and Wanted product that land between 950 and 2150 MHz. |
| 7 | The image | `image` | `imageOn`, `imageDbm`, `planBox`, `legend:image` | Turn on Signal at the image frequency and raise Image level. Passes when the image product at the output is within 10 dB of the carrier. The fix waits for step 15, and the text says so. |
| 8 | LO leakage and the balanced mixer | `lo-leakage`, `balanced-mixer` | `mixerType`, `legend:lo` | The setup sets Single-ended at the Mixer chip. Switch to Double-balanced. Passes when both were seen and the LO line dropped. Single-balanced on the way is fine. |
| 9 | Two tones | `two-tone-test` | `twoTone`, `mIm3`, `legend:im3` | The setup sets −20 dBm. Turn Two tones on. Passes when third-order products are on screen. The text says why no filter can remove them. |
| 10 | The 3:1 slope and the intercept point | `ip3` | `slopeBox`, its legend, `mIip3`, `mOip3` | Part 1: raise Level per tone by 10 dB, and IM3 rises about 30 dB. Part 2: read Input IP3 and Output IP3. Passes on the raise. |
| 11 | Compression, P1dB and saturation | `compression`, `p1db`, `saturation` | `mGain`, `mGainActual`, `mP1`, the P1dB marker | One tone. Raise Level per tone, by slider or number, until Actual gain is 1 dB or more below Small-signal gain (about +6.1 dBm). |
| 12 | LO drive | `lo-drive` | `loDbm` | Lower LO drive to about −3 dBm. Passes when the conversion loss rose and Input IP3 fell. |
| 13 | High-side LO and spectral inversion | `high-side-lo`, `spectral-inversion` | `unevenTones`, `mSense`, `chain:last` | Set LO to 5150 MHz. Wanted product switches to LO − F1 by itself. Passes when Spectrum reads Inverted and both RF in and the last chip were opened. |
| 14 | Inside an LNB | `lnb` | `mNf`, Ground down's chips | The setup switches to Ground down at 3950 MHz and 5150 MHz. Click through the test points. Passes when every chip was opened. Noise figure is explained from lab 1. |
| 15 | The image filter goes before the mixer | `image-filter` | nothing new | With the image on, turn Filters in circuit off, then on. Passes when the image product falls with the filters back in. This closes step 7. |
| 16 | Up to the satellite: the BUC | `buc` | Ground up's chips | The setup switches to Ground up. Open the BUC mixer and HPA chips. Passes on both. The closing text sends the learner to the Scenes tab, then the C-band site. |

Uses (stand-in): step 1 uses `spectrum`, `center-frequency`, `span`, `carrier`, `cable-loss`, `noise-floor`. Step 2 uses `mixer`, `test-tone`. Step 5 uses `filter`. Step 9 uses `intermodulation`. Step 11 uses `gain`. Step 14 uses `lna`, `noise-figure`. Step 16 uses `hpa`. `reference-level` is not used, because Ref level stays hidden.

Order (stand-in): step 13 comes before the LNB on purpose. The C-band LNB is high-side, so the learner meets inversion on the Bench first.

### Hiding in Learn (stand-in rules, checked against `index.html`)

Hidden for all of Learn: the scene picker, `reset`, `filterBox`, `holdOutput`, `spacingMHz`, `rfMHz` (my call, the setup owns the carrier), `mP1Two`, `mIbo`, `mObo`, `rbw`, `specRef`, `specRange`, `viewNear`, `viewLevel`. The stage-values note may show throughout.

What can be hidden today, and what the build adds:
- **Plain markup.** Sections with an id (`specBox`, `planBox`, `filterBox`, `chainBox`) get a `data-row`. The Products, Measured and Output against input sections and the spectrum note have no id and get one. Each control's `<label>` gets one. Measured rows are bare `dt`/`dd` pairs, so both halves get the same name. The slope legend's five spans each get one, and all show at step 10.
- **Built in JS.** Chips from `renderChain` get `chain:<stage id>`, with `chain:input` first. Spectrum legend items from `KINDS` in `wire()` get `legend:<kind>`, so the legend filters per item and the brainstorm's fallback (hide it until step 5) is not needed.
- **Slope markers (build adds an option).** `drawSlope` always draws the P1dB dot and a "2-tone" dot. The brainstorm named only P1dB, but the "2-tone" marker is just as unexplained, since two-tone compression stays out of Learn. `drawSlope` takes `marks: { p1dB, p1dBTwoTone }`. Learn shows P1dB from step 11 and never shows 2-tone. Scenes shows both.
- **Product hover (build adds an option).** Hover and tap set `S.hoverX`. In Learn before step 3, the page leaves `hoverX` null. Dragging the spectrum stays, because the spectrum note in step 2 explains it.
- **Product names on the plot (my call).** `drawSpectrum` always names the strongest products. Step 1 shows only "F1", and step 2 explains the naming, so no option is needed.
- **Stage note (my call).** `#stageNote` shows from step 2. The Bench mixer's "weaker harmonics" becomes "weaker products", since harmonics are never taught.
- **The table's dBc column** shows with the table at step 5, and nothing shows dBc before then.

### Concepts (stand-in, with my calls)

**New in the Mixer Lab, from Learn:** `frequency-conversion`, `l-band`, `lo`, `sum-difference`, `conversion-loss`, `spur`, `dbc`, `if`, `image`, `lo-leakage`, `balanced-mixer`, `two-tone-test`, `ip3`, `compression`, `p1db`, `saturation`, `lo-drive`, `high-side-lo`, `spectral-inversion`, `lnb`, `image-filter`, `buc`.

**fromTerm:** `lo`, `if`, `dbc`, `p1db`, `ip3`, `compression`, `saturation`, `spectral-inversion`, `lnb`, `buc`, `twta`, and `l-band` (my call: step 1 names L-band, and the glossary has it).

**Glossary changes (my call).** The concept test requires a concept named like a glossary term to take the term's text, so a separate plain IP3 definition fails the test. Instead the IP3 term itself is reworded in plain words, for example "Third-order intercept. The level where the third-order products would catch up with the carrier, if both kept rising at their low-level slopes. A higher IP3 means a more linear device." Compression and Saturation say "an amplifier's". Both become "an amplifier's or a mixer's", which stays true everywhere the terms show.

**`mixer` (stand-in):** lab 1's concept, broadened, with no second mixer concept. New text: "A part that multiplies a signal by a steady local signal to move the signal to new frequencies. The analyzer's first stage is one, and every mixer distorts when the signal reaching the mixer is too strong." Step 2 lists `mixer` under `uses`, not `introduces`, because lab 1 introduces it and the walk fails a second introduction. The broader text is a change to `lib/concepts.js`, not a tag. Concept text isn't shown in lab 1's UI, no analyzer step changes, and the "move to a new frequency" idea is still introduced as `frequency-conversion` in step 1.

**Experiments:** `twta` (fromTerm) at Sat downlink experiment 1, and `backoff` (covering IBO and OBO, `seeAlso: 'IBO'`) at Sat downlink experiment 2 (stand-in). My calls: `insertion-loss` at Bench experiment 3, the first to show the Filter response box. `transponder` (fromTerm) at Sat receive experiment 1, if the rewritten text keeps the word.

**C-band site tags (stand-in: tags only):**
1. A clean site: introduces `c-n-i`, `link-margin` and `lock-state` (Locked, Marginal, unlocked). Uses `lna`, `p1db`, `compression`, `carrier`, `cn`.
2. A 5G macro cell next door: introduces `spectral-regrowth` (fromTerm). Uses `spur`, `noise-figure`.
3. Add the 4000 to 4200 MHz filter: uses `filter`, `insertion-loss`, `noise-floor`.
4. Emission no site filter can remove: introduces `out-of-band-emission` (fromTerm).
5. An airport radar sweeping past: introduces `radar-time-states`, plus `duty-cycle` and `desensitization` (both fromTerm), since step 5 shows Tsys rise as the LNA gain collapses. Uses Peaker's `main-lobe` and `side-lobe`.
6. Two cells make an in-band product: uses `intermodulation`, `two-tone-test`, `ip3`.

**Link terms on the site (stand-in, design review).** Site step 1 used "C/(N+I)", "Es/N0", "MODCOD" and "FEC" with no earlier step teaching the last three. Es/N0, MODCOD and FEC belong to DVB-S2, so they are not made concepts here, and no field or column is hidden.
- **Site step 1 introduces `c-n-i`**, C/(N+I): lab 1's C/N with the interference power added to the noise. It is a column on every Carriers row. It has no glossary term, so it is not fromTerm.
- **Site step 1 introduces `link-margin`:** C/(N+I) minus the Need column, the value the carrier's setting needs.
- **Plain-word swaps, one sentence each, no other rewording:**
  - `site/lessons.js` step 1: "compares each carrier's C/(N+I) with the Es/N0 the MODCOD needs" becomes "compares each carrier's C/(N+I) with the value in the Need column, which is what that carrier's MODCOD (its modulation and coding setting) needs to decode cleanly".
  - Step 5, both places: "the FEC" becomes "the receiver's error correction".
  - `site/ui.js` `STATE_RULE`: "Below the need the FEC fails" becomes "Below the need, the receiver's error correction fails".
- **MODCOD stays a column name, not a concept.** Step 1 now names it in plain words. The Need cell's tooltip keeps "Es/N0" and the ETSI reference as expert detail behind a hover, like Peaker's S.580 note.
- **Crest factor, PRF and Polarization loss stay visible**, each with a one-line note or glossary link (Peaker's learner-trap pattern) and no concept tag, since no site step's text relies on them. A grep of the site's code finds them in four learner-visible places, and each gets the same cover: the Interferers field labels "Polarization loss (dB)" (`site/ui.js:48`), "Crest factor (dB)" (`:51`) and "PRF (Hz)" (`:52`), and the radar overlap tooltip's "PRF × PRF" formula (`:276`). The radar timeline label (`site/plots.js:104`) says "every … ms" and does not use the word. If tagging shows a site step relies on one, the same plain-word fix applies to that sentence.
- **Later labs:** Link Budget, Interference and DVB-S2 introduce Es/N0, MODCOD, FEC, crest factor, PRF and polarization loss in their own ramps, and use `c-n-i` and `link-margin` from here.

### Scenes tab and experiments (stand-in)

- All 28 stay, rewritten to the writing standard, with Bench as the default scene. An experiment counts only what the learner does after it becomes current.
- Experiments that repeat a Learn step become "try it yourself" variants with a new question, for example "find the LO that puts the image exactly on a second carrier". None is deleted.
- **Bench (12):** experiments 1, 2, 4, 5, 7, 8, 9, 10 and 12 become variants of Learn 3, 5, 7, 8, 12, 9, 10, 11 and 13. Experiment 3 teaches the Filter response box, 6 keeps the odd-order products, and 11, Two tones compress sooner, is only rewritten. 12 keeps its Troubleshooter link.
- **Ground up, Sat receive (4 each):** kept in order. They carry the overdriven HPA, chain noise figure, image noise and translation plans.
- **Sat downlink (4):** kept in order, because two labs link to experiment 3.
- **Ground down (4):** variants of Learn 14 and 15.
- The site moves to its tab unchanged. Its intro may gain one "see" link back to Learn step 13.

**Walk order:** Mixer Learn 1 to 16, then the experiments in picker order (Bench, Ground up, Sat receive, Sat downlink, Ground down), then the site's six steps.

### Addresses and inbound links (checked with a repo-wide search for `/mixers/`)

- `?tab=learn|scenes|site` picks the tab. A `tab` always wins.
- No `tab`: `?scene=site` opens the site tab, `?scene=<id>` opens Scenes on that scene, and anything else opens Learn. `?lesson=N` or `?lesson=<id>` picks the step in whichever tab opens, and an unknown step opens step 1.
- Scenes and the site keep writing `?scene=…&lesson=N` (the site adds `&site=`), so a refresh lands in the same tab.

| Link | Opens |
|---|---|
| `index.html` tool card, `lib/suite.js` LABS and next-lab links, and the analyzer's overload step: `/mixers/` | Learn step 1 |
| `interference/src/lessons.js:54` and `linkbudget/src/lessons.js:80`: `/mixers/?scene=satTx&lesson=3` | Scenes, Sat downlink, experiment 3, "Into saturation" (IBO 0.2 dB, OBO 1.3 dB at −35 dBm) |
| `README.md` example `/mixers/?lesson=3` | now Learn step 3, which matches the analyzer and Peaker. The README's lab line is updated for the tabs |
| Old `?scene=site&lesson=N&site=…` | the site tab, step N, with the shared site |

Outbound links kept: Bench 12 to `/troubleshoot/?lesson=5`, and Sat downlink 3 to `/interference/?lesson=11`. Step 16 links to the Scenes and site tabs. No new links go into labs not yet reworked.

### Order of work (my call)

1. The `data-row` hooks, the `marks` and hover options, and the tests that the Scenes tab looks the same.
2. The tab shell, the addresses, Learn's own state, and the site in its tab.
3. The 16 steps, the concepts and glossary changes, and the walk adding the Mixer Lab.
4. The 28 experiments rewritten, the site tags and text fixes, the header subtitle (for example "What a mixer does, and how a satellite link uses mixers"), and the docs. This step adds two items to the "For the owner" list in `docs/auto-run/progress.md`. Both are text changes to approved content, made under the umbrella's small-fix rule:
   - The site's plain-word swaps (step 1's Need and MODCOD sentence, step 5's two "FEC" phrases, `STATE_RULE`) and the `c-n-i` introduction at site step 1.
   - The glossary rewording of IP3, Compression and Saturation, which changes text in every lab's Terms dialog.

## Constraints

- The writing standard and `learnerTextFaults` apply to Learn, all 28 experiments and the site. Step text is built from live numbers, so the tests run on rendered text for each step's setup, not on the template source.
- 600 characters per step part, with a fit check of the Learn panel. `#lessonBox` stays the experiment panel on Scenes.
- At phone width the order stays: the lesson, then the test points, then the spectrum. Check at QA. `mountSuite`'s jump list gains the Learn panel.
- Checks pass however a sensible learner gets there (stand-in): step 6 on any product in L-band, step 8 through Single-balanced, step 11 by slider or number.

## Left to the builder

- Whether Learn reuses `#lessonBox`'s spot or Peaker's `lBody` markup, and the exact `seen` events (chip clicks, control changes).
- How Learn keeps its own `S` and restores the Scenes state when switching tabs.
- Each step's exact text and setup view, written to the writing standard and checked against the screen.
- The exact rewording of each experiment and its question.
