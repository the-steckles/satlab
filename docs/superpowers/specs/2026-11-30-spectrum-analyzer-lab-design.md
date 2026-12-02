# Spectrum Analyzer Lab: design

Status: approved and built. Merged to main in PR #1 and deployed on 2026-12-02. Later changes from QA are in `2026-12-01-analyzer-lab-qa-fixes-design.md` and the PR description. A builder check was done before approval.

This is part one of a three-part effort:
1. The Peaker analyzer controls (`2026-11-30-peaker-analyzer-controls-design.md`).
2. This lab.
3. Reworking all six existing labs for the broader audience. That gets its own design later.

## Intent

The lab teaches what every setting on a real spectrum analyzer does, how it changes what is on the screen, and why. By the end, a learner can set up an analyzer for four jobs:

1. **Wide search:** looking for a signal across a large bandwidth.
2. **CW power measurement:** measuring a CW test signal's power accurately and repeatably.
3. **Transponder watch:** keeping spectral awareness of activity on a satellite transponder. The user treats this and "satcom monitoring" as the same job.
4. **Signal-flow troubleshooting:** finding a faulty cable, connector or component in a satcom station by comparing levels.

**Audience.** Anyone with very basic RF knowledge, building step by step up to working-tech level, with clear connections between ideas. This is the new audience for the whole suite.

**Place in the suite.** It becomes lab 1, ahead of Peaker, because Peaker already assumes you can read a spectrum display. The new learning path is:

| # | Lab |
|---|---|
| 1 | Spectrum Analyzer |
| 2 | Peaker |
| 3 | Mixer |
| 4 | Link Budget |
| 5 | Interference |
| 6 | DVB-S2 |
| 7 | Troubleshooter |

## Goals

- Every concept is demonstrated hands-on. A step moves on when the learner makes the change and the analyzer shows the result. Each step has a line or two of text, not paragraphs.
- It looks and behaves like a current benchtop analyzer: hard keys, softkey menus, a knob, a keypad with unit keys, and on-screen annotations. The style is close to Keysight's, with no brand name or logo.
- It is honest about its model. The learner can always find out what the simulation does and does not model, and the screen says so whenever a simplification affects what they see.

## Anti-goals

These count as failures even if every feature works:

- It is text-heavy.
- It feels like an overcomplicated slideshow.
- It doesn't feel like a real analyzer.

## Non-goals

- Signal-level (sample-by-sample) simulation. See the approaches below.
- Real-time spectrum analysis (gap-free capture), vector signal analysis, demodulation, phase-noise and noise-figure measurement modes, or tracking generators.
- Saving or exporting trace data to files. The SAVE key stores reference traces in memory only.
- IQ export or SDR output of any kind. This follows the suite's standing safety limit.

## Constraints

- **Stack:** the existing suite stack: vanilla JS, Vite multi-page, Canvas 2D, `node --test`, and the shared header from `lib/suite.js` (lab number, the "Report an issue" link, the in-work flag).
- **Laptop fit:** the whole page fits a 1080p laptop at Windows' default 125% scaling, which leaves about 1536 × 740 CSS pixels of page, with no scrolling. It also works on phones (see Layout).
- **Fictional satellites:** the satellites and station are fictional, as in the Interference and DVB-S2 labs.
- **Safety teaching:** two damage cases are taught: DC on an L-band line, and connecting to an HPA's direct RF output instead of its coupler sample port.

## Approaches considered

1. **An equation-based analyzer model in a new lab (chosen).** Each screen point is computed from a list of signals with standard equations. The trace draws at the real sweep speed. It is fast on phones and testable. The cost is that every effect is modeled on purpose and nothing emerges on its own. The user chose this, on the condition that learners understand its limits.
2. **Extending Peaker's analyzer code into a shared module.** Rejected. Peaker's model is deliberately rough and instant, so reworking it risks breaking Peaker's peaking and tracking. Only small display helpers, such as frequency-axis formatting, may be shared.
3. **Signal-level simulation.** Rejected. It needs samples at the span's rate, so a 1 GHz wide search would be 10 to 50 times too slow for JavaScript on a laptop, and out of reach on phones. A hybrid (signal-level on the bench, equations elsewhere) was also rejected: two models would have to agree exactly at the switch-over.

## Design decided with the user

### Layout (desktop and laptop)

A front-panel layout (layout A in the 2026-11-30 mockups).

- **Header:** the shared SatLab header with tabs for Learn, Bench, Station, Watch and Glossary.
- **Left:** the analyzer screen.
  - Annotations above the graticule: reference level, attenuation, dB per division, detector, trace mode.
  - The marker readout in the upper right.
  - Below the graticule: center, span, RBW, VBW and sweep time, plus the sweep type (Swept or FFT).
- **Beside the screen:** a column of softkeys. Their labels change with the last hard key pressed.
- **Right, full height:** the hard keys, grouped by job:
  - Frequency: FREQ, SPAN, AMPTD.
  - Setup: BW, SWEEP, TRACE, DET, MEAS, SAVE.
  - Marker: MKR, PEAK, MKR→.
  - Then the knob, a keypad with unit keys (GHz, MHz, kHz, Hz, dBm, Bk Sp), and PRESET and UNDO at the bottom.
- **Under the screen and softkeys:** the lesson row, holding the step text and the Back and Next buttons.

On the **Station tab** (station layout A), the station diagram runs the full width across the top. The analyzer screen is shorter, and the case text and reading log sit in the row under it. The hard-key column stays the full height on the right.

On a **phone**:
- The lesson becomes a collapsible bar at the top.
- The softkeys become a row under the screen.
- The hard keys and keypad follow below, with scrolling allowed.

### Analyzer controls

Every control has an Auto setting where real analyzers have one, and Auto is the default.

- **Frequency:** center, span, start and stop, plus Full Span and Last Span softkeys. Zero span is left to the builder (see below).
- **Amplitude:**
  - reference level and dB per division;
  - input attenuation, Auto or manual;
  - the preamp, on or off.
- **Bandwidth:**
  - **RBW:** Auto is Span ÷ 100, rounded to the 1–3–10 steps, matching the approved Peaker rule.
  - **VBW:** Auto keeps VBW:RBW = 1.
  - The Span:RBW and VBW:RBW ratios are editable.
- **Sweep:**
  - Sweep time is Auto or manual. Manual times faster than the RBW allows produce an uncalibrated warning and a low peak reading.
  - Sweep type is Auto, Swept or FFT.
  - Single and continuous sweep.
- **Detector:** peak, sample and average. Average defaults to power (RMS) averaging. Log averaging is offered so the lab can show noise reading about 2.5 dB low.
- **Trace:**
  - Modes: clear/write, max hold, min hold and trace average with a count.
  - Up to three traces.
  - A stored reference trace from SAVE.
- **Markers:**
  - Normal and delta markers.
  - A noise marker in dBm/Hz.
  - Peak search, next peak, and marker to center (Mkr→CF).
- **MEAS:** channel power over a set bandwidth.
- **PRESET and UNDO:** Preset returns the analyzer to its defaults. Undo reverses the last setting change.
- **Click and drag on the screen:** works as approved for Peaker. A click sets the center frequency, and a drag box zooms in. Real analyzers with touchscreens do the same.

### Swept and FFT

Both are modeled, as real analyzers do. Auto chooses FFT for narrow RBW and swept otherwise, and the screen always shows which type is in use. The lab demonstrates what each trades off:

- **Speed:**
  - With a narrow span or RBW, FFT is far faster.
  - With a wide span, FFT must capture the span in segments and stitch them, and the lab draws the segments as they are captured.
- **Strong and weak signals together:**
  - In FFT mode, one segment shares one input range, so a strong signal in the segment raises the floor and can hide a weak neighbor.
  - Swept mode shows that neighbor, unless the front end itself is overloaded.
- **Signals that come and go:**
  - Swept mode misses bursts away from where it is tuned at that moment.
  - FFT mode catches bursts inside the segment it is capturing, but misses gaps between captures.
  - Max hold helps with both.
- **Changing signals:** a signal that changes during an FFT capture smears.

### Realism the model must show

- Displayed noise rises by 10 dB for every tenfold increase in RBW.
- VBW smooths noise but doesn't move the average floor.
- Attenuation:
  - Too much attenuation raises the noise floor.
  - Too little, with a strong signal, compresses it and creates false intermodulation products, with an overload warning.
- The preamp lowers the noise floor and overloads sooner.
- Sweep time:
  - Auto sweep time follows about 2.5 × Span ÷ RBW² for swept mode, and VBW slows it when VBW < RBW.
  - Faster manual sweeps read low and show the uncalibrated warning.
- The trace draws left to right at the real sweep speed. Display time is capped at about 10 seconds per sweep. When the cap applies, the screen says the real analyzer would take longer, and gives the real time.

### Honesty about the model

- An "About this analyzer" panel, one tap from the header, lists in plain words:
  - what is modeled;
  - what is simplified (equations rather than real signal processing, the sweep-time cap, one generic filter shape, no internal spurs or residuals beyond those taught, no temperature drift);
  - what a real analyzer does that this one doesn't.
- When a simplification affects the screen, a one-line note appears on the screen, the way the sweep-time cap note does. Text is kept short.
- The README lists the same limits.

### Learn mode

Learn mode is a set of guided steps from nothing to working level. Each step:

- highlights the keys it is about;
- gives one or two lines of instruction;
- waits for the learner to do it;
- confirms what changed on the screen, and why, in one line.

Steps build from basics to working level:

- what the screen shows;
- frequency;
- amplitude and attenuation;
- RBW;
- sweep time;
- VBW;
- detectors;
- trace modes;
- markers;
- channel power;
- Swept versus FFT;
- the two damage cases;
- then one short guided run of each of the four jobs.

Learn mode doesn't explain anything the learner can't try on the analyzer.

### Bench tab

A sandbox with a signal generator. It has:
- one adjustable CW tone;
- a second tone that can be moved close in, for resolution tests;
- an optional modulated carrier and an optional burst source.

Every control is free to use.

### Station tab: signal-flow troubleshooting

A fictional loopback station:
- Ku-band RF, with uplink near 14 GHz and downlink near 11.7 GHz.
- L-band IF (950–2150 MHz).

The signal path is:

> Modem IF out → cable → upconverter → cable → HPA input → HPA → HPA output (⚠ high power; connecting the analyzer here damages it) → coupler sample port (stated coupling, e.g. −40 dB) → cable → loop translator → cable → LNA inject port (stated coupling) → LNA → Rx RF out → cable → downconverter → cable → modem IF in.

- **Test points:** at each component's input and output, and at the far end of each cable leaving an output. The learner clicks a test point to connect the analyzer.
- **The task:** inject a test CW at the modem IF out. Follow it through the chain. Compare measured levels to find faulty cables, connectors or components.
- **Couplers:** readings taken through couplers must have the coupling added back.
- **Reading log:** records each reading.
- **Expected levels come in steps:**
  - Early cases give a level diagram, so the log shows an Expected column.
  - Later cases show only component specs: gain, coupling value, cable loss. The specs appear when a component is hovered over or tapped. The learner works out the expected levels, and the Expected column is blank.
- **LNA power:** the station's LNA is one of two types, chosen per case and shown in its specs. One type is powered over its output cable, so the Rx RF out cable carries DC. The other type has a separate DC cable. The user chose this so the DC risk sits where learners probe.
- **Faults:** one or more planted faults per case: a lossy cable, an intermittent connector, a component with low gain. Random variants allow repeat practice.

### Transponder watch

A fictional transponder with several carriers. Over time:
- a carrier drops out;
- a level slips;
- an unknown carrier appears;
- a short burst comes and goes.

The learner:
- picks a span, RBW, VBW and averaging that make the changes visible;
- saves a reference trace and compares the live trace against it;
- uses max hold to catch bursts;
- notes what changed and when.

Diagnosing the cause is left to the Interference Lab, and this lab points there.

### Damage cases

- **DC on an RF line:** connecting without a DC block to a cable that carries DC power.
  - **In the station:** this is the Rx RF out cable, and only when the station's LNA is powered over its output cable. Some LNAs are powered that way. Others get DC on a separate cable, so their output cable carries none.
  - **The LNA's type** is listed in its component specs and varies between cases. The lesson is to check which type is installed before connecting.
  - **The DC block:** an option the learner adds when connecting the analyzer at a test point. It has a small stated insertion loss, which must be accounted for in the reading.
  - Learn mode also has a step that teaches this before the station cases.
- **HPA direct output:** connecting to the HPA's direct RF output instead of its coupler sample port. Real techs have destroyed cables and analyzers this way.

The lab shows the analyzer's maximum input ratings. A damage event:
- shows what would have happened;
- explains why, in one line;
- resets the instrument, without punishing the learner.

## Calls made after the builder check

These are my calls, not the user's, and the user can overrule any of them.

- **Order:** the Peaker analyzer controls ship first. Peaker's `RBWS` list already uses 1–3–10 steps, so "nearest step" is one rule in both labs. That rule is a shared helper in `lib/`, created by the Peaker work and reused here.
- **Mockups:** the chosen layouts are in `docs/superpowers/specs/mockups/`. The front panel is `2026-11-30-analyzer-front-panel.html`/`.png` and the station view is `2026-11-30-analyzer-station.html`/`.png`. In each file, option A is the chosen one.
- **Transponder watch:** gets its own tab, so the header tabs are Learn, Bench, Station, Watch and Glossary. The Watch layout is the Learn layout, with the lesson row holding the case text and an event log. Each run's events are random in timing and choice, and runs can be repeated.
- **Bench layout:** the lesson row holds the signal generator controls. The front panel layout is unchanged.
- **Reporting findings:** these follow the Troubleshooter's convention of committing to a diagnosis before the reveal.
  - On Station, the learner picks the faulty item from a list of the station's cables, connectors and components, then presses Check. Right answers are confirmed. Wrong ones get a one-line hint about which reading disagrees. A case is done when every planted fault is named.
  - On Watch, the learner picks each event they saw (dropout, level slip, new carrier, burst) and roughly when, from a list. The lab then shows the true event timeline.

## Suite changes this lab brings

- `lib/suite.js` LABS gets the new lab first. Every lab's "Lab N of M" updates automatically.
- The root `index.html` learning path gets the new card at the top and renumbers the rest. Peaker's "Start here" moves to the new lab.
- README.md and docs/ROADMAP.md list the new lab and its limits.

## Left to the builder

- The directory and URL (suggested: `analyzer/`, `/analyzer/`) and the lab's display name (suggested: "Spectrum Analyzer Lab").
- The exact number and order of Learn steps within the outline above.
- The generic analyzer's frequency range and input ratings, kept realistic. For example: 9 kHz to 26.5 GHz, +30 dBm maximum, and a stated DC limit.
- Exact station levels, gains, cable losses and coupling values, kept realistic.
- The FFT segment width, and the RBW at which Auto switches to FFT.
- Whether zero span is included. It is useful for bursts, but not required by the four jobs. Leave it out unless it is cheap.
- Visual styling, within the mockups' direction.

## Tests (minimum)

The model's tests check that:
- noise moves 10 dB per decade of RBW;
- VBW leaves the average floor unchanged;
- log averaging reads noise about 2.5 dB low;
- Auto RBW rounds Span ÷ 100 to the steps;
- the sweep-time rule holds, and a too-fast sweep reads low;
- attenuation and the preamp move the floor and overload points correctly;
- in FFT mode a strong signal hides a weak neighbor that swept mode shows;
- the station's expected levels add up along the chain;
- each planted fault shows up at the right test point;
- connecting to the HPA's direct output, or to a cable carrying DC without a DC block, triggers damage;
- with the DC block fitted, the reading drops by its insertion loss.
