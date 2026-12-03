# Photonics Lab: basic design

Status: basic design only. The steps, the text and the depth are set after the audience-level rework (ROADMAP part 3), so the lab starts exactly where the reworked Mixer Lab ends and leaves no gaps in what a learner needs to know.

## Intent

Learners who know traditional RF and have never met photonics should see what happens inside an analog RF photonic converter. They should also see how its unwanted products differ from a traditional mixer's. The lab teaches by showing. Equations stay available without being required, as in the rest of SatLab.

The hardware is the most basic optical converter: two Mach-Zehnder modulators (MZMs) in series, with a conventional RF synthesizer driving the LO. The source for this layout is *Applications of Modern RF Photonics* (ISBN 9781630815240).

## Goals

- Show the chain from end to end: laser → MZM 1 (RF in) → MZM 2 (LO in) → EDFA → optical filter → photodiode → RF out.
- Show the optical spectrum after each stage, and the RF spectrum after the photodiode. The signal and the LO are seen riding on light as sidebands, then beating back to RF.
- Cover downconversion, upconversion and translation with the same chain.
- Compare the chain with a traditional diode mixer fed the same RF and LO, side by side.

## Non-goals

- Laser physics and fiber effects beyond simple loss, such as dispersion and nonlinearity.
- Real optical part numbers or a model of any specific product.
- Digital or IQ photonics.

## Anti-goals

- Assuming optics knowledge the learner doesn't have yet. Every optical idea is introduced from an RF idea the learner already knows.
- A separate math model for the diode mixer comparison. Both sides use the same engine, so the differences are real and not modeling artifacts.

## Approaches considered

- **A new Photonics Lab placed after the Mixer Lab (chosen).** It has room for the optical view, its own glossary and text written for the new audience. The cost is a new page, a lab order of 8, and README and roadmap updates.
- **A scene inside the Mixer Lab.** The diode comparison would be one click away. But the Mixer page is already the heaviest in SatLab, the optical view doesn't fit its scene layout, and the Mixer rework will restructure that page anyway.

## Decided

- **Placement.** A new lab, after the Mixer Lab in the lab order.
- **Chain.** Laser, MZM 1 driven by the RF signal, MZM 2 driven by the LO, EDFA, optical filter, photodiode.
- **MZMs.** Each has a bias control and a drive-level control. Moving off the usual quadrature bias brings the even-order products back, so the learner can see why the bias matters.
- **EDFA.** An optical amplifier that makes up for the modulators' loss. It adds ASE noise (amplified spontaneous emission), shown as a raised noise floor.
- **Optical filter.** A narrow filter that keeps the carrier and chosen sidebands, which removes whole families of products, including the image, before the photodiode. A switch widens its passband, so it only trims EDFA noise outside the signal band and leaves the products unchanged.
- **Synthesizer.** A 4-channel RF synthesizer panel. Three channels give the LOs for downconvert, upconvert and translate.
- **Comparison.** A diode-mixer panel fed the same RF and LO, so these differences show directly:
  - the photonic chain has almost no LO feedthrough;
  - even orders are suppressed at quadrature bias;
  - spur levels follow Bessel functions of the drive level, not a diode spur chart;
  - the filter can reject products optically.
- **Model.** Extend the Mixer Lab's tone engine (`lib/tones.js`) rather than writing a second engine. An MZM acts on the optical field through its cosine response. The photodiode is square-law on the field. The diode mixer comparison runs on the same engine.

## Waiting for the audience rework

- The guided steps, their order and the exact text.
- Which Mixer Lab ideas the lab can assume, which decides where the first step starts.
- New glossary terms.
- Whether the lab has a bench mode beyond the steps.
- The fourth synthesizer channel's role. One proposal is a second RF test tone for two-tone intermodulation, and another is to keep it spare.
- Default frequencies for each conversion.

## Left to the builder

- **Optical spectrum display.** Show it as offsets from the laser line, not absolute optical frequency, because RF learners read offsets naturally.
- **Complex envelope.** Representing the optical field means a complex envelope around the laser frequency. Whether that means extending `lib/tones.js` or adding a small optical layer beside it is a planning choice.
- **Default values.** The laser power, modulator Vπ, insertion losses, EDFA gain and noise figure, photodiode responsivity and filter shape should be typical values. Each one gets labeled as an assumption, or tied to a source such as the book.
