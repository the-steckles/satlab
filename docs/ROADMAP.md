# SatLab roadmap

SatLab is one repo and one static site at [satlab.steckley.xyz](https://satlab.steckley.xyz), with each simulator on its own page. Code moves into `lib/` only once a second simulator needs it.

Audience (since 2026-11-30): anyone with very basic RF fundamentals, building step by step up to a working technician's level, with clear links between ideas. Explain concepts plainly, and keep equations available without requiring them. The Spectrum Analyzer Lab is written this way. The other labs were written for working RF and satcom technicians, and part 3 reworks them.

Bugs and inaccuracies are tracked as [GitHub issues](https://github.com/the-steckles/satlab/issues). Every lab links there from its header.

## Labs

Each lab sets up the next. Next is part 3: reworking all the labs for the broader audience.

| # | Lab | Status | What it adds |
|---|-----|--------|--------------|
| 1 | Spectrum Analyzer Lab | Live | What every analyzer setting does: RBW, VBW, detectors, attenuation, preamp, swept and FFT, with a bench, a station to troubleshoot and a transponder to watch |
| 2 | Peaker | Live | Pointing, peaking, side lobes, auto-peak, step-track, daily satellite motion |
| 3 | Mixer Lab | Live | Mixing products, images, spurs, compression and intermodulation through a full link, and a C-band receive site with 5G and radar interference |
| 4 | Link Budget Lab | Live | Where Es/N0 comes from before anything disturbs it, and choosing backoff and MODCOD |
| 5 | Interference Lab | Live | Interference types, power robbing, ALC, rain, mispointing, cross-pol, adjacent satellites and the operator's response |
| 6 | DVB-S2 Overlay Lab | Live | Receiver lock states, capture by a stronger signal, monitoring and content authentication |
| 7 | Field Troubleshooter | Live, still in work | Applies every earlier lab to a modem that will not lock and to an interference report |

Planned, not yet in the lab order on the site:

| Lab | Status | What it adds |
|-----|--------|--------------|
| Photonics Lab, after the Mixer Lab | Basic design approved, waiting on part 3 | Analog RF photonic downconversion, upconversion and translation through two MZMs in series, an EDFA and an optical filter, with a 4-channel RF synthesizer for the LOs, the optical and RF spectra, and a side-by-side comparison of unwanted products against a diode mixer |

The Photonics Lab's steps, text and depth are set after the part 3 rework, so the lab starts where the reworked Mixer Lab ends. Its basic design is `superpowers/specs/2026-12-03-photonics-lab-design.md`.

Field Troubleshooter is marked "Still in work" on the site because it has known bugs. The flag is `inWork` in `lib/suite.js`, with a matching badge in the root `index.html`.

Design notes for the larger labs are in `mixers-plan.md`, `interference-plan.md` and `dvbs2-plan.md`. The Spectrum Analyzer Lab and the Peaker analyzer controls have their designs in `superpowers/specs/` and their build plans in `superpowers/plans/`. Independent reviews and their fixes are in `reviews/`.

## Known open items

Still open, from the [second review round](reviews/2026-11-22-round-2/README.md) unless noted:

- Interference: the Other carrier row does not show Reacquiring, and each Diagnose cause has one evidence answer.
- Mixer: the TWTA plot has no Psat line or IBO and OBO markers.
- Troubleshooter: throughput ignores framing overhead, and the analyzer scale changes between tickets.
- Spectrum Analyzer Lab, from the QA reviews of 2026-12-02:
  - In very narrow spans the frequency labels at the left edge of the screen can run together.
  - The Station never warns to mute the HPA before its output is opened.
  - In Watch, a report on the wrong carrier long after a drop still counts as "right event, wrong carrier", not as an extra.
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
