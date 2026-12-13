# SatLab

Interactive browser simulators for learning satellite communications. They are for anyone with very basic RF fundamentals and build step by step to a working technician's level. The Spectrum Analyzer Lab is already written for that audience. The other labs still assume a working technician and are being reworked.

**Try it: [satlab.steckley.xyz](https://satlab.steckley.xyz)**

The labs build on each other, so work through them in order:

1. [Spectrum Analyzer Lab](https://satlab.steckley.xyz/analyzer/) (`analyzer/`): learn what every setting on a spectrum analyzer does by using one. 23 guided steps, a bench with signal generators, a satellite station to troubleshoot, and a transponder to watch for changes. The front panel has ▲/▼ step keys for big moves and a knob for fine ones, as on a bench analyzer.
2. [Peaker](https://satlab.steckley.xyz/peaker/) (`peaker/`): point and peak a ground antenna on a real satellite. Find its beacon on a spectrum analyzer and waterfall, check for side lobes, and step through how auto-peak and step-track work. See [peaker/README.md](peaker/README.md).
3. [Mixer Lab](https://satlab.steckley.xyz/mixers/) (`mixers/`): follow signals through a bench mixer and a full satellite link. It opens on a 16-step Learn tab, then a Scenes tab with the five tone scenes and 28 experiments, and a C-band site tab. See images, spurs, spectral inversion, compression and third-order products on a movable spectrum analyzer. The C-band site tab puts a receive site next to 5G cells and airport or weather radars, and shows which carriers stay locked and how much filtering would help.
4. [Link Budget Lab](https://satlab.steckley.xyz/linkbudget/) (`linkbudget/`): follow one carrier from the HPA to the demodulator. It opens on a 17-step Learn tab, then a Calculator tab with today’s page and 12 experiments. See where Es/N0 comes from, how the noise terms add, and how to choose backoff, margin and MODCOD.
5. [Interference Lab](https://satlab.steckley.xyz/interference/) (`interference/`): see how CW, modulated, swept, partial-band and wideband interference affect a fictional satellite link, and how rain, mispointing, cross-pol, adjacent satellites and power robbing differ. It opens on a 19-step Learn tab, then Experiments (18), Diagnose (11 trouble tickets) and Sandbox tabs.
6. [DVB-S2 Overlay Lab](https://satlab.steckley.xyz/dvbs2/) (`dvbs2/`): follow video through a full broadcast chain, then watch a second signal degrade the receiver, break lock and capture it, and see how operators detect and defend against it. It opens on a 12-step Learn tab, then a Simulator tab with 11 guided experiments. Simulated signals only.
7. [Field Troubleshooter](https://satlab.steckley.xyz/troubleshoot/) (`troubleshoot/`): opens on a 6-step Learn tab, then a Tickets tab with 7 tickets on a modem that will not lock, and an Interference report tab to write a clear report and learn who to call. This lab is still in work and has known bugs.

Each lab has guided steps whose shaded words point at what they name on the screen, a glossary of terms, and links to related steps in other labs. The Interference and DVB-S2 labs list their sources.

Links can open every lab except Peaker at a given step with `?lesson=N`, for example `/mixers/?lesson=3`. The Spectrum Analyzer Lab also opens a tab with `?tab=bench`, `?tab=station` or `?tab=watch`, and keeps that address when you refresh. The Mixer Lab opens a tab with `?tab=learn`, `?tab=scenes` or `?tab=site`, and an experiment with `?scene=<id>&lesson=N`. The Link Budget Lab opens a tab with `?tab=learn` or `?tab=calculator`, and an experiment with `?tab=calculator&lesson=N`. The Interference Lab opens a tab with `?tab=learn`, `?tab=experiments`, `?tab=diagnose` or `?tab=sandbox`, and an experiment with `?tab=experiments&lesson=N`. The DVB-S2 Overlay Lab opens a tab with `?tab=learn` or `?tab=simulator`, and an experiment with `?tab=simulator&lesson=N`. The Field Troubleshooter opens a tab with `?tab=learn`, `?tab=tickets` or `?tab=report`, and a ticket with `?tab=tickets&lesson=N`.

## Spectrum Analyzer Lab limits

This analyzer is a simulation. It works out each point from equations, so some real behaviour is simplified. It models the RBW filter shape and noise, VBW and the detectors (with noise adding in voltage and samples counted by dwell time, so a VBW-limited too-fast sweep reads low), attenuation, preamp, mixer compression, third-order intermod and IF OVERLOAD, Ref Lvl Offset, trace View, Save State + Traces and Recall State + Traces (per tab, this session only, no files), Channel Power, swept and FFT timing, FFT dynamic range, and input damage. It simplifies the rest:

- The trace comes from equations, not real signal processing. Each screen update covers all the time since the last one, so a burst that was on at any moment in that time shows at full level. On a slow display a short burst can look longer than it was.
- Next Pk Right and Next Pk Left skip peaks less than 12 dB above the noise floor. That stands in for the peak threshold a real analyzer lets you set.
- Every RBW filter has one Gaussian shape.
- The display never takes more than 10 s to sweep. When a real sweep would, scenario time runs faster.
- Sweeping too fast gives a low reading but no frequency shift.
- There are no internal spurs, residuals, phase noise or temperature drift, and FFT smearing of a changing signal is approximated.
- The Watch transponder noise is a flat band 36 MHz wide. Real transponder noise has sloped edges.
- Auto switches to FFT at RBW of 3 kHz or less. That is this lab's own rule.
- The noise floor rises at microwave frequencies: the noise figure steps up by 4 dB above 3.6 GHz and 8 dB above 13.6 GHz, a simplified version of a real analyzer's rising floor.
- Auto RBW tops out at 3 MHz. The 4 and 8 MHz settings are manual only.
- The Station uses ideal parts with exact gains and wanted products only (no LO leakage, images or spurs).
- Station faults are a lossy cable, a low-gain part or a loose input connector, one per case (two in case 6). New variant moves the fault to another part of the same kind. A real station fails in more ways.
- Station cables lose a fixed dB per 100 ft at each of three frequencies (1.2, 11.95 and 14.25 GHz), so you work out a cable's loss from its length. Real coax loss changes smoothly with frequency.
- Channel Power and the noise marker force the Average detector with power averaging. Avg Type Auto picks Log otherwise (Power when you force it).
- In the Station, Log reading runs a peak search for you.
- In the Station, a DC-over-coax LNA is fed 15 V by the downconverter's bias tee. Opening the Rx line to connect the analyzer unpowers the LNA, so measure through the inline test tees (one at each end of the Rx cable) with a DC block.
- The input is DC-coupled at 0 V (real analyzers may offer AC coupling), and damage is a hard +30 dBm whatever the attenuation.
- The Watch clock can slow on a very slow display.
- Real analyzers also have negative-peak and quasi-peak detectors, real-time and zero-span modes, tracking generators and demodulation.
- Input ratings vary by instrument, so check the label next to the input connector.

## Mixer Lab C-band site limits

The C-band site works out average power in blocks of spectrum, not waveforms. It simplifies the rest:

- Each radar time state is modeled as steady. A microsecond pulse counts the same as a steady signal at the pulse's peak, which is pessimistic, because real FEC can often ride through a short pulse.
- Radars pulse one at a time, plus "Two radars at once" states for each pair: side lobes overlapping, one radar's main beam with the other's side lobe, and both main beams. The overlap figures assume the pulse timings and the rotations drift past each other. Two locked radars with the same PRF would overlap always or never. Overlaps and main-beam passes are reported, and never fail the site.
- Three or more radars pulsing at once are not modeled, since each pair is already rare.
- Each radar sets how many rotations make up its scan cycle and how many of those sweep the dish. Airport radars sweep the dish on every rotation with their tall fan beam. The WSR-88D preset uses 2 of 17 rotations, the two 0.5° rotations of VCP 212 (Radar Operations Center VCP sheet), at 16 s each, so a volume takes 4.5 minutes. The main-beam model is all or nothing: a rotation either sweeps the dish fully or misses it.
- Radar values come from NTIA's 2700–2900 MHz spectrum compendium band report (March 2014), the NOAA/NWS Radar Functional Requirements (September 2015), NTIA Technical Memorandum TM-13-489 (which quotes NTIA Manual 5.5), the Kratos ASR-11 antenna sheet and the Radar Operations Center's NEXRAD pages. Every radar EIRP takes off the 2 dB of typical transmitter insertion loss given in NTIA's 2700–2900 MHz band report.
- The side-lobe pulse uses one radar side-lobe level for every direction the radar is not pointing at the site. That level is the NTIA Manual 5.5 Criterion D limit for fixed radars in 2.7–2.9 GHz: a rotating antenna's median gain in the horizontal plane is −10 dBi or less. That puts an ASR-11's side lobes 43.5 dB below its peak and a WSR-88D's 55.5 dB below. The WSR-88D's −55.5 dB is within 0.5 dB of the NOAA radar requirements, whose two-way −110 dB at 20° is −55 dB one way. The limit is a ceiling, so real side lobes may be lower. The dish side lobe toward the radar comes from the dish pattern at the real off-axis angle.
- The radar's elevation pattern sets how much of the main beam reaches the dish, from the angle between the radar's tilt and the dish. Airport radars use the low-beam elevation curve from the Kratos ASR-11 antenna sheet, read by eye from the chart, about ±2 dB. The ASR-9 borrows that curve, because no ASR-9 antenna sheet was found. A fan beam's vertical shape also lowers its side lobes. The WSR-88D uses a round pencil beam: −12·(angle ÷ beamwidth)² dB, then the NOAA one-way side-lobe envelope of −35 dB to 2°, −48 dB at 6° and −55 dB at 20°.
- Radar presets start at typical tower heights from NTIA's band report: about 14 m for an ASR and 27 m for a WSR-88D. Links shared before this change that left a radar at the old default height of 30 m now open at the preset's height.
- A radar on a tall tower can miss a low dish with its main beam. With the default 5 m dish, an ASR-9 on a 30 m tower never breaks lock, because the dish sits on the radar's steep lower beam edge. The same radar on a 15 m tower 700 m away does.
- An ASR-11 sends a short pulse on one frequency and then a long pulse on a second frequency at least 30 MHz away (NTIA band report). The model gives each pulse its own channel and time states: a 1 µs pulse with 5.1 MHz emission bandwidth, and an 80 µs pulse 30 MHz higher with 2.8 MHz. The two pulses take turns, so they never mix with each other. They share the radar's power, beam and rotation. The 30 MHz spacing is the minimum, an assumption. Any radar can be given a second pulse on its card.
- Noise-like signals such as 5G are treated as Gaussian. That puts a 2·A − B product 3 dB above the two-tone formula when A is noise-like. The mixer spur table does not add that correction.
- No products above third order are modeled, except the mixer spurs.
- Products do not mix again with each other. There are no products of products.
- The cubic formulas overstate products past P1dB. Each product is capped at the stage's saturation level, which bounds the error.
- The LNA gain roll-off outside 3400 to 4200 MHz is an assumption, because LNAs are seldom specified outside their band. The roll-off can be edited on the LNA.
- The mixer spur table uses typical values for a double-balanced mixer, not a specific part.
- The path is free-space loss plus an extra loss you set. There is no terrain model.
- The 5G out-of-band emission level uses the FCC conducted limit as if it were EIRP. That is an assumption, because the rule gives no EIRP limit inside 4000 to 4200 MHz.
- LNA damage from strong pulses is not modeled. The ASR-9 main beam in step 5, 700 m away on a 15 m tower, puts a peak of about +4 dBm on the LNA input connector, near or above the damage rating of a real C-band LNA. The LNA input on the panel reads lower, because the model applies the LNA out-of-band roll-off before that reading.

## Report a problem

Found a bug, or something that is wrong or unclear? Use **Report an issue** at the top of any lab, or [open an issue](https://github.com/the-steckles/satlab/issues/new). The lab's link fills in the lab and step you were on.

## Safety

The Interference and DVB-S2 labs teach how links fail and how operators find and fix the cause. They use a fictional satellite and relative levels, have no real bitstream encoder, and produce no IQ files or anything that could drive a transmitter. Interfering with satellite communications is illegal.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:5173/. `npm test` runs every lab's tests, and `npm run build` creates the static site in `dist/`. `npm run data` refreshes Peaker's satellite data (see [peaker/README.md](peaker/README.md)).

## Layout

- One folder per lab, each with `index.html`, `src/` and `test/`.
- `lib/` holds code shared by more than one lab: the suite header and glossary, the text card (`card.js`) and the shaded words that point at the screen (`refs.js`), the receiver lock rule, the TWTA model, MODCOD thresholds, constellations, plotting helpers, and the spectrum analyzer helpers that Peaker and the Spectrum Analyzer Lab share (Auto RBW, click to center, drag to zoom). `lib/concepts.js` is the concept map for the part 3 rework: every concept the suite teaches, with a test that walks the reworked labs' steps in order and fails when a step uses a concept no earlier step introduced.
- `public/data/` holds Peaker's satellite, beacon and transponder snapshots.
- `docs/` holds the [roadmap](docs/ROADMAP.md), each lab's design plan and the independent review reports. Newer designs and build plans are in `docs/superpowers/specs/` and `docs/superpowers/plans/`.

## Deploy

The site is static and served by Cloudflare Workers.

```sh
npm run build
npx wrangler@4 deploy
```

To try a change before it goes live, upload a preview version instead. It gets its own address and leaves the live site alone:

```sh
npm run build
npx wrangler@4 versions upload --preview-alias <name>
```

`redirects/` holds the small Worker that sends the old `peaker.steckley.xyz` address to `/peaker/`.

## Data sources

Peaker uses orbital elements from [CelesTrak](https://celestrak.org), beacon and transponder plans from [Frequency Plan Satellites](http://frequencyplansatellites.altervista.org/), and transmitters from [SatNOGS DB](https://db.satnogs.org). The Spectrum Analyzer Lab's formulas follow Keysight (Agilent) Application Note 150, "Spectrum Analysis Basics". The other labs use fictional satellites.
