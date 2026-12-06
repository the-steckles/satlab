# SatLab roadmap

SatLab is one repo and one static site at [satlab.steckley.xyz](https://satlab.steckley.xyz), with each simulator on its own page. Code moves into `lib/` only once a second simulator needs it.

Audience (since 2026-11-30): anyone with very basic RF fundamentals, building step by step up to a working technician's level, with clear links between ideas. Explain concepts plainly, and keep equations available without requiring them.

The change of audience is a three-part effort:

1. **Part 1, done:** the Peaker analyzer controls, so Peaker's analyzer behaves like the real one the new lab teaches: Auto RBW, click to center, drag to zoom and azimuth labels. Deployed on 2026-12-02 in PR #1.
2. **Part 2, done:** the Spectrum Analyzer Lab, the first lab written for the new audience, now lab 1. Deployed on 2026-12-02 in PR #1.
3. **Part 3, in progress:** reworking the other labs, which were written for working RF and satcom technicians, so each builds on the one before with no gaps. Its design is `superpowers/specs/2026-12-03-part3-audience-rework-design.md`. Piece 1 is done: the concept map in `lib/concepts.js`, with the Spectrum Analyzer Lab tagged, and a test that walks the learning path and fails when a step uses a concept no earlier step introduced. Piece 2 is done: the Learn engine moved to `lib/learn.js`, Peaker's Learn tab and Experiments, and Peaker in the concept walk. Its design is `superpowers/specs/2026-12-04-peaker-rework-design.md`. Piece 3 is done: the Mixer Lab's Learn tab, Scenes and C-band site tabs, rewritten experiments, and the Mixer Lab in the concept walk. Its design is `superpowers/specs/2026-12-04-mixer-rework-design.md`. Piece 4 is done: the Link Budget Lab’s Learn and Calculator tabs, rewritten experiments, and the lab in the concept walk. Its design is `superpowers/specs/2026-12-05-linkbudget-rework-design.md`. Piece 5 is done: the Interference Lab’s Learn, Experiments, Diagnose and Sandbox tabs, rewritten experiments, and the lab in the concept walk with the tickets. Its design is `superpowers/specs/2026-12-05-interference-rework-design.md`. Piece 6 is done: the DVB-S2 Overlay Lab’s Learn and Simulator tabs, rewritten experiments and expert text, and the lab in the concept walk. Its design is `superpowers/specs/2026-12-05-dvbs2-rework-design.md`. Piece 7 is done: the Field Troubleshooter’s Learn tab, Tickets and Interference report tabs, tickets and expert text rewritten, the per-fault rule, the fixed analyzer scale, framed rates in this lab, and the lab in the concept walk. Its design is `superpowers/specs/2026-12-05-troubleshoot-rework-design.md`.

Between parts 2 and 3, the Mixer Lab gained a C-band receive site with 5G and radar interference (PRs #3 to #5). That scene is written in the new style.

Bugs and inaccuracies are tracked as [GitHub issues](https://github.com/the-steckles/satlab/issues). Every lab links there from its header.

## Labs

Each lab sets up the next. Part 3, the audience rework described above, is under way.

| # | Lab | Status | What it adds |
|---|-----|--------|--------------|
| 1 | Spectrum Analyzer Lab | Live | What every analyzer setting does: RBW, VBW, detectors, attenuation, preamp, swept and FFT, with a bench, a station to troubleshoot and a transponder to watch |
| 2 | Peaker | Live | Learn tab, pointing, peaking, side lobes, auto-peak, step-track, daily satellite motion |
| 3 | Mixer Lab | Live | Mixing products, images, spurs, compression and intermodulation through a full link, a Learn tab, and a C-band receive site with 5G and radar interference |
| 4 | Link Budget Lab | Live | A Learn tab, then where Es/N0 comes from before anything disturbs it, and choosing backoff and MODCOD |
| 5 | Interference Lab | Live | A Learn tab, then interference types, power robbing, ALC, rain, mispointing, cross-pol, adjacent satellites and the operator's response |
| 6 | DVB-S2 Overlay Lab | Live | A Learn tab, then receiver lock states, capture by a stronger signal, monitoring and content authentication |
| 7 | Field Troubleshooter | Live, still in work | A Learn tab, then every earlier lab applied to a modem that will not lock and to an interference report |

Planned, not yet in the lab order on the site:

| Lab | Status | What it adds |
|-----|--------|--------------|
| Photonics Lab, after the Mixer Lab | Basic design approved, waiting on part 3 | Analog RF photonic downconversion, upconversion and translation through two MZMs in series, an EDFA and an optical filter, with a 4-channel RF synthesizer for the LOs, the optical and RF spectra, and a side-by-side comparison of unwanted products against a diode mixer |

The Photonics Lab's steps, text and depth are set after the part 3 rework, so the lab starts where the reworked Mixer Lab ends. Its basic design is `superpowers/specs/2026-12-03-photonics-lab-design.md`.

Field Troubleshooter is marked "Still in work" on the site because it has had known bugs. Both are now fixed, and clearing the flag is the owner’s. The flag is `inWork` in `lib/suite.js`, with a matching badge in the root `index.html`.

Design notes for the larger labs are in `mixers-plan.md`, `interference-plan.md` and `dvbs2-plan.md`. The Spectrum Analyzer Lab, the Peaker analyzer controls, the Mixer Lab's C-band site and the planned Photonics Lab have their designs in `superpowers/specs/`, and the built ones have their plans in `superpowers/plans/`. The public documents behind the C-band site's radar values are in `sources/`, and the site's modeling limits are listed in the main README. Independent reviews and their fixes are in `reviews/`.

## Known open items

Still open, from the [second review round](reviews/2026-11-22-round-2/README.md) unless noted:

- Interference: each Diagnose cause has one evidence answer.
- Mixer: the TWTA plot has no Psat line or IBO and OBO markers.
- Spectrum Analyzer Lab, from the QA reviews of 2026-12-02:
  - The Station never warns to mute the HPA before its output is opened.
  - In Watch, a report on the wrong carrier long after a drop still counts as "right event, wrong carrier", not as an extra.
- Mixer C-band site: carrier labels on the spectrum can overlap when carriers sit close together, and the radar elevation curve is read by eye from a chart (about ±2 dB). Its full list of modeling limits is in the main README.
- All labs, from the Link Budget Lab QA of 2026-12-05: on a phone, a wide slider such as Power at the HPA (1 to 400 W) is too coarse to land on an exact value with a finger, and phones have no arrow keys. A finer touch control, shared by every lab, is still to come.
- SatLab-1 and the TWTA are not unified across labs. Their differences are stated on screen.
- Not tested on real hardware, real phones or screen readers.

`lib/receiver.js` holds the one receiver lock rule that Interference, DVB-S2 and Troubleshooter share.

## Safety limits for the Interference and DVB-S2 labs

These labs teach how links fail and how operators defend them. They are simulators, not transmit tools.

- Use fictional satellites and transponders, never Peaker's real catalog.
- Model DVB-S2 at the symbol and receiver-state level, with no real bitstream encoder.
- No IQ export, SDR output, or anything else that could drive a transmitter.
- No target selection or procedures for attacking a real service.
- Teach detection, location and mitigation alongside every effect.
- State that unauthorized transmission is illegal.

## Ideas

- Rain fade, polarization skew and adjacent-satellite interference in Peaker.
- LO phase noise on the constellation, adaptive coding during a fade, and uplink power control.
- A Psat line and IBO and OBO markers on Mixer Lab's TWTA plot.
- A phone-friendly layout for every new simulator from the start, reusing Peaker's pinned dock approach.
