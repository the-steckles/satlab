# Mixer Lab: C-band site and EMI — design

Status: approved by the user on 2026-12-02. A builder check has been done.

## Intent

EMI is a real problem for C-band satellite downlinks. Two kinds hit ground stations:

- near-band signals, such as 5G cellular in 3.3–3.98 GHz, right next to the satellite band;
- out-of-band signals, such as S-band airport (ASR) and weather radar at 2.7–3.1 GHz.

Either kind can drive the LNA toward saturation, which reduces gain for the wanted carriers. Either kind can also create intermodulation products and mixer spurs that land inside the receive band.

The user wants a ground-station downlink where they can:
- place interference sources;
- control those sources' frequency, bandwidth and burstiness;
- set the satellite carriers;
- see how reception of each carrier suffers.

It must work as a **modeling tool**, to answer "will this site work, and what fixes it?", as much as a **learning tool**.

## Goals

- **New scene.** Add a C-band site scene to the Mixer Lab, made of:
  - a dish that receives 3400–4200 MHz;
  - an optional filter in front of the LNA;
  - an LNA;
  - a cable;
  - a separate downconverter with a 2450 MHz low-side LO (not inverting), giving an IF of 950–1750 MHz.
- **Interferers from the physical situation.** Each interferer is described physically: transmit power, frequency, bandwidth, burstiness, distance and direction. The lab works out the level that reaches the feed. A feed level can also be typed in directly.
- **Presets** for the interferers people typically meet: a 5G macro cell, a 5G small cell, ASR-9 and ASR-11 airport radars, and a WSR-88D weather radar.
- **Satellite carriers** with frequency, symbol rate and MODCOD. Each carrier's level comes either from satellite EIRP and the dish, or from a typed feed level.
- **Four results:**
  1. each carrier's C/(N+I) and the modem's lock state;
  2. how far each amplifier is into compression;
  3. which intermodulation products and spurs land in band;
  4. how much filter rejection would recover each carrier.
- **Radar time states.** Results are shown for each time state of a radar: main beam during a pulse, side lobe during a pulse, and between pulses. Each state shows the fraction of time spent in it.
- **About 6 guided steps** that teach the mechanisms.
- **Shareable sites.** The whole site setup lives in the page address, so a modeled site can be saved or shared as a link.

## Non-goals

- Time-domain waveform simulation, such as real OFDM samples or pulse-by-pulse spectral regrowth.
- Products above third order in the amplifiers.
- LNA recovery time after a pulse, limiter diodes, AGC loops and modem interleaver behavior.
- Terrain and propagation models beyond free space plus a user-set extra loss.
- Changes to the existing tone-engine scenes.

## Anti-goals

These would make it a failure even if it works:

- **Hidden math.** Numbers a user can't trace. Every result can show the formula and the values behind it, because a modeling tool the user can't audit is useless for a site decision.
- **Invented specs.** Every preset value comes from a published source cited in the code, or is marked as an assumption.
- **Transmitter guidance.** This is receive-side protection. Nothing in it helps anyone transmit interference. The suite's existing safety limits apply.

## Approaches considered

- **A. Stretch the existing tone engine (`lib/tones.js`).**
  - Pros: exact product levels for tones.
  - Cons: the grid grows very fast with the number of signals, to about 4 signals at most. It only knows single-frequency tones, so bandwidth would have to be faked.
- **B. A new behavioral cascade model, chosen by the user.**
  - Each stage has gain, NF, P1dB, IIP3 and IIP2.
  - Compression comes from the total power at each stage.
  - Second- and third-order products are listed for every pair (and triple) of signals.
  - Mixer spurs come from an m×LO ± n×RF table.
  - Pros: fast for any number of signals and wide bandwidths, and every number can be explained.
  - Cons: new code, and no products above third order.
- **C. Time-domain waveform simulation.**
  - Pros: the most faithful.
  - Cons: covering 0.7–5 GHz needs about 12 GS/s, which can't run live in a browser.

## Design decided with the user

### Chain

**1. Dish.**
- Default diameter 3.7 m, receiving 3400–4200 MHz.
- Gain and side-lobe pattern come from Peaker's `peaker/src/antenna.js` (`gainDbi(offAxisDeg, diameterM, freqHz)`) at each signal's own frequency.
- The off-axis angle comes from `offAxisDeg(az1, el1, az2, el2)`.
- The dish points at the satellite's azimuth and elevation, which are user-set. The default elevation is 30°.
- Antenna noise temperature is user-set, with a typical default for that elevation.

**2. Filter in front of the LNA**, with four choices:
- **none**;
- **3.4–4.2 GHz**;
- **3.6–4.2 GHz**;
- **4.0–4.2 GHz**, the "5G filter". Its mask follows the published SES and Intelsat specs, about 60 dB of rejection at 3980 MHz. The two specs differ near 3983 MHz, so cite the one used.

Insertion loss, rejection and stopband limit can all be edited.

**3. LNA.** Defaults are typical of a C-band LNA datasheet:
- gain 60 dB;
- noise 35 K;
- output P1dB +10 dBm;
- OIP3 about P1dB + 10 dB;
- OIP2 user-set.

All values can be edited. Sources are the CPI LC-4000 and Advantech ALNA-C datasheets.

**4. Cable** to the downconverter. Loss is user-set in dB.

**5. Downconverter.**
- Optional image or band filter.
- Mixer with a 2450 MHz LO, low-side, not inverting. Its image band is 700–1500 MHz.
- An m×LO ± n×RF spur table.
- IF gain.
- IF output to the modem at 950–1750 MHz.

### Signals

Every signal, whether a carrier, an interferer, a product or a spur, is a **block**:
- center frequency;
- occupied bandwidth;
- average power;
- peak power: the crest factor for noise-like signals, or the pulse peak for radar;
- a flat spectral shape over its bandwidth.

A CW signal is a block with very small bandwidth.

### Satellite carriers

- 3 by default. Each has a frequency, symbol rate, roll-off and MODCOD (`lib/modcods.js`).
- The level at the feed is satellite EIRP minus free-space loss at the slant range from the elevation, minus clear-sky atmospheric loss, plus on-axis dish gain. As an alternative, the user types a feed level.
- Reuse Peaker's or Link Budget's path-loss code where it fits. Moving it into `lib/` is allowed, because this would be a third user, as the ROADMAP's open item says.

### Interferers

**Types:**
- **5G**: noise-like, with a crest factor.
- **Pulsed radar**: pulse width and PRF.
- **CW.**

**Settings:**
- center frequency and bandwidth;
- peak EIRP toward its main beam;
- the interferer antenna's gain toward the site, relative to its main beam:
  - a fixed sector for 5G;
  - for a scanning radar, the main beam passes once per rotation, set by the scan period and beamwidth;
- distance;
- bearing and height, which give the arrival direction and so the off-axis angle at the dish;
- extra path loss, default 0;
- polarization mismatch.

**Level at the feed:**

```
P_feed = EIRP_toward_site − FSPL(d, f) − extra path loss − polarization loss + G_dish(θ_off, D, f)
```

A typed feed level overrides this.

**5G out-of-band emission.** A 5G source also has an out-of-band emission level, in dBm/MHz EIRP, that falls inside 4.0–4.2 GHz. That emission reaches the carriers directly. No filter at the site can remove it, and the results must say so.

**Radar time states.** A radar has three:
1. main beam during a pulse, for a fraction duty × beamwidth / 360;
2. side lobe during a pulse;
3. between pulses.

### Presets

The builder must check each value against the source when writing it, and cite it in the code.

| Preset | Band | Bandwidth | Power and timing | Source |
|---|---|---|---|---|
| 5G macro cell | 3.7–3.98 GHz block (default 3.7–3.8) | 100 MHz | EIRP from 47 CFR 27.50(j) | eCFR 27.50(j). Not confirmed in research yet, so it must be checked. |
| 5G small cell | same | 100 MHz | lower EIRP, typical small-cell value | Cite a source |
| ASR-9 airport radar | 2.7–2.9 GHz | narrow pulse | about 1.1 MW peak, about 1 µs pulse, about 1 kHz PRF, 12.5 rpm, 1.4° azimuth beam | MIT Lincoln Laboratory ATC reports, Wikipedia |
| ASR-11 airport radar | 2.7–2.9 GHz | pulse-compressed | about 25 kW peak, solid state, 1.0 µs short and 80 µs long pulses, about 1000 Hz average staggered PRF, 2.1 kW average (about 8% duty), 12.5 rpm, about 1.35–1.4° azimuth beam | FAA ASR-11 program page, Kratos ASR-11 antenna datasheet, Wikipedia |
| WSR-88D weather radar | 2.7–3.0 GHz | narrow pulse | 650–750 kW peak, 1.57 µs (short) or 4.7 µs (long) pulse, PRF 318–1304 Hz, 45.5 dBi, 0.925° beam | NOAA ROC NEXRAD Technical Information |

A 2026 FCC order extends the 3.7 GHz Service toward 4.14 GHz. Add an "upper C-band 5G" preset only if the rules are final by build time.

### Model per stage

- **Filters.** Each block's power is scaled by the filter response averaged across the block's bandwidth, not only at its center. That way a 100 MHz 5G block on a filter skirt is treated fairly.
- **Amplifiers and mixer.** All the blocks at a stage's input set its drive. Use total average power for noise-like blocks. During a pulse state, use the pulse's peak power.
  - **Gain compression and desensitization:** a weak carrier's gain drops when a strong blocker drives the stage. This must follow the same soft-limiter curve as `lib/tones.js`, `limit(x, s) = x / sqrt(1 + x²/s²)` with `s` from OIP3, so the two engines agree.
  - **Third-order products:** at 2fi − fj for every pair. The input-referred level is 2Pi + Pj − 2·IIP3. The bandwidth is 2Bi + Bj.
  - **Triple beats:** at fi + fj − fk for three or more blocks, 6 dB above the pair level.
  - **Second-order products:** at fi ± fj and 2fi, with IIP2.
  - Products then pass through every later stage like any other block.
- **Mixer spurs.** Spurs come from a table of dBc levels for each (m, n) at a reference RF drive. An order-n spur scales by (n − 1) dB per dB of drive. Use |m|, |n| ≤ 5 and cite a typical double-balanced mixer spur chart.
- **Noise.** The cascade noise temperature (Friis) comes from the antenna temperature plus each stage's noise. N in each carrier's bandwidth is k·T·B.

### Site verdict with radar (chosen by the user)

- A carrier passes when it is Locked in the **side-lobe pulse** and **between-pulse** states.
- The **main-beam pass** never fails the site. It is reported as a brief outage, for example "Lost for about 19 ms once every 4.8 s". The duration is the beam dwell, beamwidth / 360 × scan period.
- The "rejection needed" search aims for the same rule: Locked in the side-lobe pulse and between-pulse states.
- Reason: each state is modeled as steady, which is pessimistic for microsecond pulses that real FEC can often ride through. Judging a site on a rare main-beam pass would ask for far more filter than a real modem needs.

### Results

**1. Carrier table.** One row per carrier and per radar time state, showing:
- C, N and I;
- C/(N+I) as Es/N0;
- the required Es/N0 for the MODCOD;
- margin;
- the state from `receiverState(esDb, needDb)` in `lib/receiver.js`.

I is the sum of every block overlapping the carrier, weighted by the fraction of overlap. The blocks counted are interferer power, products, spurs and 5G out-of-band emission.

**2. Compression.**
- For each amplifier and the mixer: input drive, distance from P1dB, and the gain drop seen by a weak carrier.
- Show a warning when a stage is past P1dB.

**3. Products and spurs list.**
- Shows each product's or spur's origin (for example "2·5G − radar" or "3·LO − 2·RF"), frequency, bandwidth and level.
- Shows whether it lands in a carrier.

**4. Rejection needed.**
- For each carrier that isn't Locked, the extra rejection at each interferer's frequency that would restore Locked, found by bisection.
- If 5G out-of-band emission dominates, say that a filter at the site can't help, and that the emission must be reduced at the source.

**5. Spectra.**
- At the feed, after the LNA and at the IF, drawn with the lab's existing plot style.
- The feed view spans at least 2.5–4.5 GHz, so the radar shows.
- A radar adds a small timeline showing its three states.

**6. Explanations.** Every number can show its formula and inputs, for example on hover or tap.

### Learning steps

About 6 steps, written for the broader audience in the suite's style:
1. a clean site;
2. a 5G macro cell next door, which brings the LNA near compression;
3. adding the 4.0–4.2 GHz filter;
4. the 5G out-of-band emission that no site filter can remove;
5. an ASR radar sweeping past, with its three states, comparing the high-peak, short-pulse ASR-9 with the low-peak, long-pulse ASR-11;
6. two interferers making an in-band third-order product.

The final wording is left to the builder, following the suite's writing rules.

### Page address

- The full site setup (chain values, carriers, interferers, filter choice) is encoded in the address, so a link reopens the same site.
- It must survive a refresh. Bad or old values fall back to the defaults.

## Constraints

- Vanilla JS, no new runtime dependencies. Use the suite header, glossary and `?lesson=` support.
- Tests with `node --test`.
- Engine anchors:
  - The behavioral model matches `lib/tones.js` within 1 dB for one strong tone plus one weak tone (desensitization), and for a two-tone IM3 case.
  - Known closed-form cascades (Friis noise, IM3 slope of 3:1) give exact results.
- Works at 1536×740 with no page scroll, and on a phone at 390 px with no sideways scroll.
- Learner text follows the suite's writing rules:
  - say where each on-screen element is;
  - no semicolons;
  - always "the noise floor";
  - repeat nouns instead of using pronouns.

## Calls made after the builder check

These are the designer's decisions, not the user's. The user can overrule any of them.

1. **How compression hurts a carrier.**
   - A blocker's gain compression lowers the carrier and the LNA's own noise together. So the gain drop alone barely moves C/N, which is what really happens.
   - The harm appears through four mechanisms, and the model and step 2 must show them, not a made-up desensitization term:
     - the blocker's own spectral regrowth (item 5);
     - products and spurs;
     - noise from later stages, which matters more once the LNA's gain drops;
     - the later stages being driven into compression themselves.
   - Step 2's text must say this plainly.
2. **Out-of-band response of the feed and LNA.**
   - The feed is WR-229 waveguide with a cutoff near 2.58 GHz. Below cutoff it rejects strongly, and above cutoff it passes. So 2.7–3.1 GHz radar reaches the LNA, as it does at real sites.
   - The dish uses `gainDbi` at the radar's own frequency.
   - The LNA has an editable out-of-band gain roll-off. The default is a typical figure, marked as an assumption, because LNAs are seldom specified outside their band.
   - The results show the radar's level at the feed and at the LNA output, so the user can see how much this assumption matters.
3. **P1dB and OIP3.**
   - P1dB sets the compression curve, using the soft limiter from `lib/tones.js`, scaled so the curve compresses 1 dB at P1dB.
   - OIP3 sets product levels. Its default is P1dB + 10 dB.
   - Both can be edited. When OIP3 is more than about 15 dB away from P1dB + 10, show a note that real parts are seldom that far off.
   - The match with the tone engine is tested at the default relationship.
4. **Self-products and crest factor.**
   - A wide block makes third-order regrowth with itself, spreading to three times its bandwidth. This counts: it is the main way a 5G block at 3.9–3.98 GHz reaches carriers above 4.0 GHz.
   - Its level uses the standard result for noise-like signals, cited.
   - The crest factor raises the peak drive used for the "past P1dB" warning only. Average power drives the compression curve.
5. **Rejection needed.**
   - Each interferer is searched alone, with the others unchanged.
   - The added rejection is a filter in front of the LNA at that interferer's frequency, so the products that interferer creates shrink with it.
   - The 5G out-of-band emission inside 4.0–4.2 GHz is never reduced by this search, because a filter at the site passes it.
6. **5G out-of-band emission.**
   - It uses the same path loss and the same antenna gains as the main 5G block.
   - Its default level is the FCC emission limit for the 3.7 GHz Service (47 CFR 27.53), checked and cited at build time and editable.

## Left to the builder

- Layout of the scene's controls and tables within the Mixer Lab page.
- The address encoding format.
- Exact defaults where no source pins them (cable loss, downconverter gain and NF, antenna temperature), chosen as typical values and noted as such.
- The spur table values, from a cited typical chart.
- How formulas are shown (hover, tap or an expandable row).
