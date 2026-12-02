# Spectrum Analyzer Lab: QA fixes, round 1

Sources:
- The user's QA pass on the preview build (2026-12-01).
- Three follow-up reviews against the scoped intent: a beginner walking Learn, a senior RF tech checking realism, and a new tech working Station, Watch and Bench. Their reports and evidence are in the session scratchpad under `qa-review/`.

This doc builds on `2026-11-30-spectrum-analyzer-lab-design.md`; everything there still holds unless changed here. All of it is delivered in one round.

## Why

- The steps are too thin for the stated audience (basic RF knowledge, working up to tech level).
- Several screens hide the thing the step is about.
- Several behaviors don't match a real Keysight-style analyzer or a real station.
- A few exercises can be passed without doing the skill.

Anti-goals stay: no slideshow, and every idea is shown on the analyzer.

Steps are named by id below. Removing two steps renumbers the rest, so the plan, tests and URLs use ids.

## A. Learn steps

1. **Before / do / after text.** Every step has three parts:
   - *What's happening*: what is on screen and why it matters.
   - *Do*: the keys to press.
   - *What happened*: what changed, and the physical reason.

   Each part is as long as it needs to be for someone with basic RF knowledge. Every on-screen label and term is explained at the step where it first appears, or is kept off screen until then. This covers the annotation fields in step `find`, `#` for a manual setting, IF, MEAS UNCAL ("uncalibrated"), FFT, VBW, the forced detector "(Noise Mkr)/(Ch Pwr)", dBm/Hz, symbol rate and the 1.2× roll-off, and the display-time cap note. Steps `preamp` and `rbw` run Swept until FFT is introduced.
2. **The `dc` and `hpa` steps move to Station** (section D). Learn has 22 steps. The `flow` step points to Station for the hazards, the meter and Ref Lvl Offset. The Learn-only plug/connect code and its damage wording are removed.
3. **The floor stays on screen.**
   - Each step's setup chooses the Ref Level, dB/div or signal level so that:
     - the noise floor is at least one division above the bottom;
     - every signal is below the top line;
     - both hold when the step opens and after the learner does what it asks.
   - For `fftspeed` and `fftweak`, both conditions hold in both sweep types.
   - A test computes the expected floor from the engine and checks every step.
4. **Steps can't be passed without seeing the effect.**
   - `detectors`, `avgtype`, `fftspeed`: each mode needs at least one completed sweep. In `fftspeed` the learner watches Swept for at least about 3 s.
   - `overload`: passes only when the false tones are down in the noise, not just when the warning clears. The text says they are still false until they reach the noise.
   - `burst`: the text says Max Hold also keeps the noise's peaks, so the floor rises a few dB. Max Hold set on a hidden trace shows that trace.
5. **Per-step fixes.**
   - **`ref`:**
     - Says first that the tone is too strong for the analyzer: +5 dBm in, and −5 dBm at the mixer after 10 dB of auto attenuation, against a comfortable −10 dBm.
     - Says that Ref Level is coupled to the attenuator, and asks the learner to watch Atten in the top line while turning.
     - Uses Mkr→Ref Lvl.
   - **`detectors`:**
     - Explains "screen point": 1001 points across 100 MHz, so each point is 100 kHz, or 10 RBW-widths.
     - The tone sits off a point, so Sample visibly misses it or reads it low.
   - **`avgtype`:** the step sets 2 dB/div, so the 2.5 dB change is visible. The annotation shows the average type, for example "Det Avg Log".
   - **`preamp`:**
     - The weak tone is strong enough to stand clearly out once the preamp is on.
     - The learner presses PEAK to read it.
   - **`sweep`:** the learner reads the tone with PEAK before and after, so the drop is a number.
   - **`vbw`:** the text says narrowing VBW lengthens the sweep.
   - **`markers`:**
     - Delta acts on the *selected* marker. "1R" is left at the marker, and Δ1 starts on top of it reading 0 Hz / 0 dB, then moves with the knob.
     - The learner moves Marker 2 onto the noise before choosing Noise.
     - Done requires the noise marker to be several RBWs away from any tone.
   - **`chpower`:**
     - The learner also presses PEAK and compares the marker with Ch Pwr.
     - The text explains the 1.2× channel width.
   - **`fftspeed`:**
     - Explains swept against FFT in plain words: one narrow filter moving across the span, against a slice captured at once and computed.
     - Explains why narrow RBWs favor FFT.
     - Says that the FFT floor limit shown next is what happens when the analyzer can't narrow the FFT width; a modern analyzer usually does this for you.
   - **`search`:** starts at a tidy full span (center and span with no stray digits).
   - **`cw`:** see section B.3.
   - **`watch`:** the three-trace method (section C.2).
6. **Untaught keys are folded into existing steps.** No new slides.
   - dB/div: `avgtype`.
   - Back to Auto after a manual change: the end of `rbw`, `resolve` and `atten`.
   - Next Peak: `resolve` or `fftweak`.
   - Mkr→Ref Lvl: `ref`.
   - Single/Continuous: `fftspeed`.
   - Trace Average and Avg Count: `watch`.
   - Show/Hide traces: `watch`.
   - Marker Off: `markers`.
7. **Panel state resets per step.** Opening or restarting a step resets:
   - the selected marker to 1 and the selected trace to 1;
   - the menu to the step's first key;
   - the active function.

   After PEAK, the knob moves the marker, as on a Keysight.
8. **Restart step.**
   - A "Restart step" button sits next to Back/Next. It reapplies the step's start: the analyzer settings, the signals, the panel state, and cleared traces and markers.
   - Opening a step starts a fresh UNDO history for Learn, so UNDO stops at the step's start. Restart can be undone.
   - A step without its own setup saves its start when first opened, and Restart returns to that saved start.

## B. Analyzer model and controls

1. **Graticule labels.**
   - Amplitude: a dBm value at each horizontal division on the left.
   - Frequency: a value at each vertical division below the graticule. On a narrow screen, only every other division is labeled.
   - The plot margins grow to fit, and the 1536×740 fit still holds.
2. **Selected marker visible.**
   - The selected marker's softkey is highlighted.
   - On screen, the selected marker is drawn larger with a ring.
   - Its readout line is marked ▶.
3. **Noise adds to a tone in voltage.**
   - A CW plus noise in the RBW is |√S + n|², with n complex Gaussian. Readings therefore wander realistically at low SNR, about ±0.6 dB at 20 dB SNR, and are steady at high SNR.
   - No generator drift.
   - The `cw` step:
     - Starts at full span with the tone a few dB above the noise in the auto RBW, so marker readings jump.
     - Narrowing the span and RBW makes them settle.
     - Passes on three readings from three different completed sweeps, within 0.5 dB, with the tone at least 20 dB above the floor and no UNCAL or OVERLOAD.
     - Shows a reading counter ("Readings: 2 of 3, spread 0.3 dB").
4. **Sweep time and VBW count in averaging.**
   - The Average and Peak detectors use the number of independent samples per point, about max(bin/RBW, dwell·RBW) with dwell = sweep time / points. A slower sweep therefore steadies Average readings, Channel Power and the noise marker.
   - VBW smooths in the average-type domain for Power averaging too.
5. **A VBW-limited sweep that is too fast reads low.** The UNCAL amplitude loss uses min(RBW, VBW) when VBW is narrower than RBW.
6. **Ref Lvl Offset.**
   - AMPTD → Ref Lvl Offset shifts the display and the markers.
   - The annotation shows "Offst 40.0 dB".
   - Station teaches it at the coupler ports.
7. **Keysight-style preset and detectors.**
   - Preset gives full span.
   - The detector is Auto, which selects Normal; a Normal detector is added.
   - Avg Type is Auto: Log-Pwr for viewing, Power for Channel Power and the noise marker.
   - Avg Count is 100.
   - Trace Average with the detector on Auto selects Average.
   - Learn steps set what they need in their setups.
8. **Annotation additions.**
   - "#Atten" when attenuation is manual.
   - "PA On" when the preamp is on.
   - "Avg n/N" while any trace averages.
9. **Auto RBW tops out at 3 MHz.** 4 MHz and 8 MHz are manual only.
10. **The noise floor rises at microwave frequencies.** The noise figure steps up by +4 dB above 3.6 GHz and +8 dB above 13.6 GHz, roughly as on a real analyzer.
11. **Channel Power shows its band.** The channel width is shaded, with edge lines and a "Ch BW" label.
12. **SAVE and TRACE.**
    - SAVE: Save State + Traces and Recall State + Traces. Kept per tab, for this session only.
    - TRACE modes: Clear/Write, Max Hold, Min Hold, Average, and **View**. View freezes the trace's current data and shows it. Selecting View on a hidden trace shows it.
    - View traces survive setting changes and sweep restarts.
    - "Save Ref Trace", "Show Ref" and the gray ref line are removed.

**Not changed:** a signal above the top line does not raise an overload by itself. Overload depends on the power reaching the mixer for the attenuation set, not on where the Ref Level sits. This is correct as built.

## C. Watch tab

1. **Check only at the end.**
   - The run stops at 03:00 and then asks for Check.
   - Before then, Check is disabled.
2. **The three-trace method.**
   - Trace 1: Clear/Write (live).
   - Trace 2: Average, about 20 sweeps, until it settles, then View. This is the frozen normal.
   - Trace 3: Max Hold, to catch anything brief.

   The instructions say why Max Hold sits a few dB above the averaged normal, and suggest watching Trace 1 averaged, or with a lower VBW, so a 3 dB level drop shows clearly.
3. **Reports must name the right carrier.** For drop and slip events the carrier must match, or the result says "right event, wrong carrier". The result shows the learner's pick next to each event.

## D. Station tab

1. **DC model: a bias tee in the downconverter.**
   - The downconverter sends 15 V up the Rx cable to a DC-over-coax LNA. The DC sits on the connected line between them.
   - Unplugging the Rx cable at either end to connect the analyzer unpowers the LNA, so there's no signal. The screen says why.
   - The safe way to read the LNA's level is an inline tee or coupler on the connected line, through a DC block.
   - LNAs with a separate supply have no DC on the Rx cable, so the type of LNA matters.
2. **Multimeter.** A meter tool reads DC volts at a test point: 15.0 V on the live, connected Rx line of a DC-over-coax LNA, and 0.0 V elsewhere. It reads DC volts only.
3. **Couplers drawn as couplers.**
   - The HPA coupler has a main line on to "antenna / load" and a side "sample −40 dB" port.
   - The LNA inject coupler has a main line from the feed to the LNA and a side "inject −30 dB" port.
   - Test points are named for the port ("HPA coupler sample port").
   - High-power points carry "≈ +46 dBm (40 W) nominal" next to the ⚠.
4. **The HPA hazard and the HPA power.**
   - Connecting to the HPA output still trips the damage dialog.
   - One case asks the learner to report the HPA's output power, graded to ±1 dB. The way to get it is Ref Lvl Offset 40 dB at the sample port.
5. **The learner works out the frequency.**
   - Cases 1 and 2 tune the analyzer for you at each point.
   - From case 3 on, the analyzer stays where it is, and the learner works out the frequency after each conversion from the specs.
6. **Level diagram.**
   - A small level plot shows the expected staircase along the chain, with the learner's logged points on it.
   - In the specs-only cases the learner types their own expected level per point, and the plot draws theirs.
7. **Log reading refuses bad readings.**
   - No tone within a bin or two of the expected CW, or the tone less than 10 dB above the floor: "Tone not found above the noise: narrow the span or RBW."
   - OVERLOAD or UNCAL showing: "Clear OVERLOAD/UNCAL first."
   - For the intermittent case, the log keeps the min and max over several sweeps.
8. **Hints only after a wrong pick.** Hints refer only to points the learner has logged.
9. **Coupler wording fixed.** Expected already allows for the coupling; add it back (or use the offset) only to know the real line level.
10. **First-visit "How to work a case"** in a collapsible panel: click a ○ to connect, Log reading, the meter, the DC block, ticking the faulty part, Check. The new hookup, meter and level plot must fit 1536×740 without scrolling. The plan settles the layout and checks it in the browser.
11. **Phone layout.**
    - Station at ≤ 720 px draws the chain vertically, one part per row, with test points as buttons, and the spec line on its own row.
    - Bench's generator uses one column.
    - The phone toggle names the panel per tab.
12. **Smaller fixes.**
    - "Modem IF input input" becomes "Modem IF input".
    - Tone 2's offset is clamped so the tone stays in range.
    - A short "Try:" line on Bench links each control to its Learn step.
    - A low-gain LNA puts out proportionally less noise.

## E. About panel

Add the following:
- Mixer compression and third-order intermod are modeled.
- Station parts are ideal (exact gains, wanted products only: no LO leakage, images or spurs).
- Log reading runs a peak search.
- The input is DC-coupled at 0 V, and real analyzers may offer AC coupling.
- The damage threshold is a hard +30 dBm whatever the attenuation.
- The Watch clock can slow on a very slow display.

## F. Round 2 QA (owner, 2026-12-02): Learn writing rules and on-screen pointers

The owner's QA of the round-1 preview found that the Learn text still reads like a slide. It refers to things on the analyzer screen without saying where they are, and it uses words a beginner can't tie to anything on screen. These rules apply to every Learn step, and to Station and Watch text too.

1. **Say where every on-screen element is, and point at it.**
   - Whenever text names a label or readout on the analyzer screen, it says where that label is, in plain words. For example: "the Res BW value, at the bottom-left of the analyzer screen", or "the Atten value, in the line of labels at the top-left of the analyzer screen".
   - The step also highlights that element on the screen with an accent outline, the same way hard keys are highlighted today.
   - Never write "above the grid", "below the grid" or "the middle line". Write "the top-left of the analyzer screen", "the bottom-right of the analyzer screen", "the center of the analyzer screen", and so on.
   - Softkeys are named as softkeys, with their place: "the Res BW Auto/Man softkey, in the column of softkeys right of the screen".
2. **Clarity over concision.**
   - No semicolons in learner text.
   - Repeat the term instead of using "it" or "they" when a new learner could lose track of what it refers to.
   - Write in plain, connected sentences, not slide fragments.
3. **Use exact terms.** Always write "the noise floor", never "the floor", "the noise" or "the noise band", when that is what is meant.
4. **Tie "What's happening" to the screen.** The "What's happening" part describes what the learner can see right now and where to look, not a general paragraph. Every concept it names is either visible and pointed at, or not mentioned yet.
5. **Explain a value as a value.** For example, the noise figure is a number for how much noise a piece of equipment adds, and the analyzer adds about 24 dB. Never write it as if it were a readout the learner should find.
6. **Two actions, two parts.** A step that teaches two separate things (for example Delta marker, then Noise marker) labels them as Part 1 and Part 2 in "Do", so they don't read as two steps toward one goal.
7. **Never state something the screen doesn't show.** For example, a step must not say "a steady tone reads the same in both" unless a steady tone is visible. Name detector settings as settings ("the Peak detector, set in the DET menu") so they can't be confused with the PEAK key, which runs a peak search.
8. **Next Pk Left and Next Pk Right.** The PEAK menu gains Next Pk Left and Next Pk Right next to Next Peak, as on Keysight analyzers. The two-tone step teaches moving between peaks in both directions.
9. **Link to the Mixer Lab.** The overload step's "What happened" part points to the Mixer Lab (`/mixers/`) for more on mixers and intermodulation.

## My calls (correct me)

- The multimeter reads DC volts only.
- Saved states last only for the session.
- Preset matches Keysight Mode Preset, and Learn steps override it in their setups.
- LO feedthrough near 0 Hz, Zero Span, Display Line, Peak Threshold and Marker Table are left out. They are nice to have, and none of the four jobs needs them.

## Out of scope

- The rework of the other six labs for the broader audience.
- The deferred minors from the first build.
