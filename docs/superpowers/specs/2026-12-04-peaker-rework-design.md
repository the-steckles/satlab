# Peaker: part 3 rework design

Status: approved by the stand-in on 2026-12-04, drafted in the automated run (see `docs/auto-run/`). The answers marked "stand-in" came from the agent standing in for the owner. It follows the umbrella design, `2026-12-03-part3-audience-rework-design.md`.

## Intent

Peaker is lab 2. A learner arrives from the Spectrum Analyzer Lab able to read and measure a signal they can already see. Peaker's job is the next problem: a satellite's beacon that can't be seen at all until the dish points at the satellite. Today Peaker opens on a full expert page: a satellite picker over a live catalog, a guided four-step box, and auto-peak and step-track controls. It assumes the learner already knows look angles, antenna gain, beamwidth and side lobes.

## Goals

- A Learn tab first. It is a 14-step ramp from "I can't see the beacon" to bringing it up from the predicted angles, peaking it by hand within 1 dB, telling the main lobe from a side lobe, running Auto-peak, and choosing program track or step-track for an inclined satellite.
- Today's page stays whole as a Pointing tab for experts and for practice. The guided first task becomes five optional experiments.
- Peaker joins the concept walk (`lib/concepts.test.js`). Every new concept is introduced before use, and every analyzer concept it uses comes from lab 1.
- The analyzer's Learn engine moves into `lib/` in this piece, as the umbrella design decided. The analyzer switches to it with no change in behavior.

## Non-goals

- Doppler, polarization, EIRP and free-space path loss. Doppler stays on the Pointing tab only. Polarization and link terms come in later labs.
- New models. The antenna, orbit, link and controller models stay as they are.
- Changing the Pointing tab's controls for experts.

## Anti-goals

- A Learn step that depends on the live catalog, the clock, geolocation or a network fetch. Learn must be the same for everyone, every time.
- A Learn step that shows a control or readout it hasn't explained yet.
- Any change to the analyzer that a learner could notice.

## Approaches considered

**Tool tabs:**
- **One Pointing tab holding today's page (chosen, stand-in).** Experts keep their one-screen workflow. "How it works", Pointing history and the jog pad share live state.
- Split into Pointing, Tracking and Antenna pattern. That is cleaner to read, but it breaks the workflow and the shared state.

**Learn engine:**
- **Move the generic step runner into `lib/learn.js` (chosen).** A lab passes in its steps, its page elements, how to apply a step's setup, and what a step's check sees. The runner owns opening, restarting, Back and Next, rendering the three parts and the footer, the done check, and the `?lesson=` and `?tab=` addresses.
- Copy the analyzer's code into Peaker. That is faster, but the umbrella design rules it out: shared code moves to `lib/` once a second lab needs it.

**Showing controls in Learn:**
- **Each step lists the page rows it reveals (chosen).** `show` works per row or per control, not per whole box, so a box can be partly shown. The same way `spots` outlines analyzer labels, a step shows only what has been introduced so far. The Pointing tab always shows everything. Range, Doppler, the ITU-R S.580 envelope and the Satellite picker's NORAD, Orbit and Elements rows stay hidden for all of Learn.
- Fake simplified controls in Learn. That is more work, and the learner then has to relearn the real controls.

## Decided

### Scenario (stand-in, checked against the snapshot)

- Learn uses a fixed, bundled scenario and ignores the live catalog, the clock and geolocation:
  - the Denver station;
  - a 2.4 m dish (Ku 3 dB beam about 0.7°);
  - Galaxy 16 (NORAD 29236, inclination 0.06°) and its Ku beacon at 11701 MHz;
  - a frozen start time.
- The steps on inclined orbits switch to Galaxy 13 / Horizons 1 (NORAD 27954, inclination 1.82°), Ku beacon 11700.5 MHz. Its daily swing is far larger than the beam.
- Each step starts from a fixed mispointing. Go to predicted leaves a fixed residual error of about 0.4°, standing in for compass and mount-levelling error.

### Learn steps (stand-in, 14)

Each step has What's happening, Do and What happened, and passes only when the screen shows the result.

1. **A beacon you cannot see.** Introduces the beacon. The setup starts Center at 11690 MHz, away from the beacon. The learner sets Center to 11701 MHz, and only the noise floor shows. The analyzer's Max hold control stays hidden, since lab 1 taught Max Hold but this step does not use it.
2. **It stays still in the sky.** Introduces the geostationary orbit. Set Simulation speed to 600×. The step passes after a set amount of simulated time (about 2 hours) with the Daily satellite motion dot staying put. The beam circle, its note and the motion advice text stay hidden until the steps that teach them.
3. **Azimuth and elevation.** Introduces look angles. Jog in Step mode at 2° until the Azimuth readout changes. A new view: the Pointing readout gains Predicted Az and Predicted El rows, which the Pointing tab shows too, as an addition for experts.
4. **Point at the prediction.** Press Go to predicted. The beacon rises out of the noise floor. The step explains Beacon level, the big number: what it measures, and why it is steadier than the trace. It also explains "C/N in 3 kHz": C/N is from lab 1, and 3 kHz is the tracking receiver's narrow filter, which is separate from the analyzer's Res BW. Expected on-axis, Fixed dish would read and Lobe check stay hidden until their steps.
5. **Antenna gain in dBi.** Introduces antenna gain. The setup points the dish exactly at the satellite, and What's happening says so, because with the 0.4° error left the widening beam would hide half the change. The learner sets the dish to 1.2 m and watches Peak gain and the beacon fall about 6 dB, then sets it back to 2.4 m. Band and Beacon show from here. Range and Doppler stay hidden.
6. **The beam.** Introduces beamwidth and the main lobe. The setup again points the dish exactly. The learner jogs in **elevation** until the level drops 3 dB. That happens at **half** the 3 dB beamwidth, about 0.35°, and the text says why. It also says an azimuth step moves the beam only about cos(elevation) as far, which is why the step uses elevation. From here the beam circle in Daily satellite motion shows, with its note.
7. **Pointing loss.** Introduces pointing loss. Expected on-axis shows from here, explained in plain words with no link-budget terms. The learner compares Beacon level with Expected on-axis, then presses Reveal offset, which the step explains is a lab-only view.
8. **Peak by hand.** Introduces peaking. In Step mode at 0.05°, peak azimuth, then elevation. The step passes within 1 dB of Expected on-axis.
9. **Side lobes.** Introduces side lobes. Lobe check shows from here. The learner presses Go to a side lobe: on the analyzer it looks like a peak, but it reads far below Expected, and Lobe check says so.
10. **Find the main lobe again.** Scan to the strongest point. The step passes when Lobe check reads main lobe, within 1 dB.
11. **Auto-peak.** Introduces auto-peak. Press New mispoint, then Auto-peak. The step passes when the controller is holding within 1 dB. Auto-peak pattern, Track interval, Time per point and the How it works panel's stages show from here, and the step explains each one it names.
12. **Inclined orbits.** Introduces the inclined orbit. The step's setup switches to Galaxy 13 itself, peaks the dish and sets the peak point, so Fixed dish would read has a value to fall from. The Satellite picker stays hidden. The learner sets Simulation speed to 600× and watches the figure-8, the motion advice text, and Fixed dish would read falling. Fixed dish would read shows from here.
13. **Program track.** Introduces program track. Turn Program track on. The step passes when Fixed dish would read is at least 1 dB below Beacon level **and** Beacon level is within 1 dB of Expected on-axis.
14. **Step-track.** Introduces step-track. Turn Program track off and start Step-track. The step passes when Step-track has finished at least one full cycle on Galaxy 13 (search, measure and hold), with the level within 1 dB of Expected on-axis. The text says where Pointing history is, in the How it works panel, and what its colors mean. The closing text sends the learner to the Pointing tab.

### Concepts (stand-in)

- **New in Peaker:** `beacon`, `geostationary-orbit`, `look-angles`, `antenna-gain`, `beamwidth`, `main-lobe`, `side-lobe`, `pointing-loss`, `peaking`, `auto-peak`, `inclined-orbit`, `program-track`, `step-track`. `antenna-gain` is separate from lab 1's `gain`, the amplifier's gain, and has `seeAlso: 'dBi'`. Glossary terms that share a name (`Beacon`, `Side lobe`, `Step-track`) use `fromTerm`.
- **Used from lab 1:** `noise-floor`, `center-frequency`, `span`, `rbw`, `cn`, `trace-average`. There is no `marker`, because Peaker has no marker. Max hold stays hidden in Learn, so there is no `max-hold` either.
- **Experiments** declare `uses` only.

### Pointing tab and experiments (stand-in)

- The Pointing tab is today's page, unchanged for experts.
- The Guided first task box becomes **Experiments**, in the same spot. Today's four steps are rewritten to the writing standard, as five experiments:
  1. find the beacon;
  2. confirm the main lobe, using Lobe check's own words;
  3. peak it;
  4. keep it peaked with step-track;
  5. keep it peaked with program track on an inclined satellite.
- Five, not four (stand-in, clarity round 1): as one experiment, step-track finished it at once and hid the program-track half, which often needs another satellite.
- Each experiment counts only what the learner does after it becomes current, so one Go to predicted cannot finish several.
- The closing GUIDE_DONE no longer names polarization skew.
- A short intro note on the Pointing tab says its default satellite depends on the time and the station.

### Learner traps to fix (stand-in)

- One-line notes or glossary links for "NORAD", "Elements", "True offset: hidden", "Lobe check", "C/N in 3 kHz", "Fixed dish would read", "ITU-R S.580 envelope" and "Doppler".
- "How it works" has the element id `learn`, which clashes with the new tab. Rename it.
- The experiment text says what a sensible jog speed is.

### Addresses

- `?tab=learn|pointing` picks the tab, and `?lesson=N` or `?lesson=<id>` picks a Learn step. Opening with no address opens Learn at step 1.
- Peaker has no lesson links in other labs today. An old `?lesson=N` opens Learn at that step if it exists, or at step 1.

### Order of work (stand-in: subagent-driven)

1. **First, on its own:** move the Learn engine into `lib/learn.js` and switch the analyzer to it. The analyzer's tests must pass unchanged, and a browser check of a few lessons and of the Station and Watch tabs must pass before any Peaker work starts.
2. The fixed Learn scenario and the tab shell in Peaker.
3. The steps, concepts and tags, and the concept walk adding Peaker.
4. The Experiments box, the learner-trap fixes and the docs.

## Notes from the stand-in's approval

- Steps 12 to 14 set Simulation speed to 600× in their own setup, so a learner who slowed the clock in an earlier step can still see Fixed dish would read fall.

## Constraints

- The writing standard and the 600-character limit per step part apply, with a fit check of Peaker's lesson panel. The same `learnerTextFaults` rules apply.
- No network in Learn. Tests and reviewers never contact CelesTrak, SatNOGS or the frequency plan site.
- Phone layout works, as it does today.

## Left to the builder

- The exact API of `lib/learn.js`.
- How Learn freezes the clock and the catalog inside Peaker's `main.js`.
- How the `show` lists map onto Peaker's sections.
- Each step's setup, check and exact text, written to the writing standard and checked against the screen.
- Whether a step's check reads Peaker's existing guide readings (`levelDbm`, `expectedDbm`, `cnDb`, `searching`, `tracking`, `stepTracking`, `fixedLossDb`) or new ones.
