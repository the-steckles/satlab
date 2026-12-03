# Mixer Lab C-band Site and EMI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a C-band site scene to the Mixer Lab. Users place 5G and radar interferers around a ground station and see compression, in-band products and spurs, per-carrier C/(N+I), lock state, and the filter rejection that would fix it.

**Architecture:**
- A new behavioral cascade engine in `mixers/src/site/`. Signals are flat-spectrum **blocks** (center, bandwidth, average and peak power), passed stage by stage through filters, amplifiers and a mixer.
- Nonlinear stages use the `lib/tones.js` soft-limiter curve, worked out analytically, and list second- and third-order products and mixer spurs as new blocks.
- The scene has its own panel on the Mixer page, opened by a "C-band site" scene button. The tone-engine scenes are untouched.

**Tech Stack:** Vanilla JS ES modules, Vite, Canvas 2D, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-02-mixer-cband-emi-design.md` (approved 2026-12-02). Read it before any task. Its "Calls made after the builder check" and "Site verdict with radar" sections are binding.

## Global Constraints

- **Chain:**
  - receive band 3400–4200 MHz;
  - downconverter LO 2450 MHz, low-side, not inverting;
  - IF 950–1750 MHz;
  - image band 700–1500 MHz.
- **Filters in front of the LNA:** none, 3.4–4.2 GHz, 3.6–4.2 GHz, and 4.0–4.2 GHz (the "5G filter", SES/Intelsat mask, about 60 dB rejection at 3980 MHz).
- **LNA defaults:** gain 60 dB, noise 35 K, output P1dB +10 dBm, OIP3 = P1dB + 10 dB. All can be edited.
- **Dish default:** 3.7 m. Gain comes from `gainDbi(offAxisDeg, diameterM, freqHz)` at each block's own frequency.
- **Feed:** WR-229 waveguide, cutoff 2577 MHz.
- **Verdict:**
  - A carrier passes when `receiverState` is `'locked'` in both the `sidePulse` and `clear` states.
  - The `mainPulse` state is reported as an outage, with dwell = beamwidth / 360 × scan period, and never fails the site.
- **Presets:** 5G macro cell, 5G small cell, ASR-9, ASR-11 and WSR-88D.
  - Each number is cited in a code comment with its source, or marked `// assumption:`.
  - The 5G macro EIRP must be checked against eCFR 47 CFR 27.50(j).
  - The 5G out-of-band emission default must be checked against 47 CFR 27.53.
- **Code and text rules:**
  - No new runtime dependencies.
  - Every result can show its formula and inputs.
  - Learner text follows the suite's rules: say where each element is, no semicolons, "the noise floor", repeat nouns instead of pronouns.
  - Safety: receive-side only. Nothing helps anyone transmit.
- **Layout:** follow the Mixer page's existing layout, which uses scrolling sections with the suite's jump links, not a no-scroll screen. At 390 px wide there must be no sideways scroll.

## Review Focus

These are inputs the spec implies but no task's tests exercise. Each is pinned by a test in the task named.

1. **Empty or extreme sites.** Zero interferers, zero carriers, a carrier outside 3400–4200 MHz, or an interferer at 1 m or 1000 km. The model must return finite numbers or a clear "outside the receive band" flag, never NaN. Task 5 pins this.
2. **Interferer exactly on a carrier**, or a block whose bandwidth exceeds the whole band. Overlap fractions must stay between 0 and 1. Task 2 pins this.
3. **A stage driven 30 dB past P1dB.** Gains must stay positive and finite, and products must not exceed the limiter's saturated output. Task 3 pins this.
4. **Old or hand-edited addresses.** An address with unknown keys, missing keys, wrong types or a truncated string must open the default site without throwing. Task 6 pins this.
5. **Rejection search with no fix.** When out-of-band emission or a second interferer limits the carrier, the search must report "a filter at the site can't fix this", not 120 dB. Task 5 pins this.

---

### Task 1: Move shared antenna and path-loss code into `lib/`

The ROADMAP open item says to move this code once a third lab needs it, and this is the third.

**Files:**
- Create: `lib/antenna.js`, holding the full contents of `peaker/src/antenna.js`.
- Create: `lib/path.js`, holding `fsplDb` and `atmosphericLossDb` from `peaker/src/link.js`, plus `slantRangeKm` from `linkbudget/src/model.js`.
- Modify: `peaker/src/antenna.js` becomes `export * from '../../lib/antenna.js';`.
- Modify: `peaker/src/link.js` and `linkbudget/src/model.js` import from `lib/path.js` and re-export the same names, so their callers don't change.
- Test: `lib/path.test.js`.

**Interfaces:**
- Produces:
  - `lib/antenna.js`: `gainDbi(offAxisDeg, diameterM, freqHz) → dBi`, `offAxisDeg(az1, el1, az2, el2) → deg`, `peakGainDbi`, `beamwidthDeg`.
  - `lib/path.js`: `fsplDb(rangeKm, freqMHz)`, `atmosphericLossDb(freqMHz, elDeg)`, `slantRangeKm(elDeg)`.

- [ ] **Step 1:** Write `lib/path.test.js`.
  - `fsplDb(1, 1000)` equals 92.45 within 0.01.
  - `slantRangeKm(90)` equals 35786 within 1.
  - `slantRangeKm(30)` is between 37000 and 38000.
- [ ] **Step 2:** Run `node --test lib/path.test.js`. Expected: FAIL, module not found.
- [ ] **Step 3:** Move the code as listed under Files. The moved functions are byte-for-byte the same.
- [ ] **Step 4:** Run `npm test`. Expected: every existing test still passes, plus the new ones.
- [ ] **Step 5:** Commit with the message "lib: move shared antenna and path-loss code into lib (third user: Mixer C-band site)".

---

### Task 2: Blocks, filters and the feed (`mixers/src/site/blocks.js`)

**Files:**
- Create: `mixers/src/site/blocks.js`
- Test: `mixers/test/site-blocks.test.js`

**Interfaces:**
- Produces:
  - `dbmToMw(dbm)`, `mwToDbm(mw)`.
  - `block({ id, kind, label, fHz, bwHz, avgDbm, peakDbm = avgDbm, noiseLike = false, origin = null }) → Block`. The `kind` is one of `'carrier'`, `'interferer'`, `'oobe'`, `'im3'`, `'im2'`, `'self'`, `'spur'`, `'image'`. A CW block uses `bwHz = 1e3`.
  - `overlapFraction(b, loHz, hiHz) → 0..1`, the fraction of b's flat power that falls inside [lo, hi].
  - `PRE_FILTERS`: `{ none, band34, band36, band40 }`. Each has `{ name, lossAtDb(fHz) }`.
    - `band34` and `band36` use `filterLossAtDb` from `mixers/src/model.js`, with geometric center and width giving 3 dB edges at 3400/4200 and 3600/4200 MHz, 5 poles, 0.3 dB loss.
    - `band40` uses a mask table interpolated linearly in dB: `[[3900, 60], [3980, 60], [3985, 30], [4000, 0.5], [4200, 0.5], [4215, 30], [4300, 60]]`, with 60 dB beyond both ends. A comment cites the SES (Jul 2020) and Intelsat BPF-4000 specs.
    - All filters cap at loss + 80 dB, the `STOPBAND_DB` from `mixers/src/model.js`.
  - `blockLossDb(lossAtDb, b) → dB`: the power-averaged loss across the block, using 21 slices when `bwHz > 1e6`, else the center frequency.
  - `waveguideLossDb(fHz, { cutoffHz = 2577e6, lengthM = 0.3 }) → dB`: 0 above cutoff. Below cutoff it is `8.686 · (2π fc / c) · sqrt(1 − (f/fc)²) · lengthM`.
  - `lnaOutOfBandDb(fHz, { loHz = 3400e6, hiHz = 4200e6, slopeDbPerGHz = 20, maxDb = 40 }) → dB`: the gain lost outside the band, linear in distance from the nearest band edge, capped. Mark it `// assumption:`.

- [ ] **Step 1:** Write the tests.
  - An overlap of a 100 MHz block at 3950 MHz with [4000, 4200] MHz is exactly 0. Shifted to 3990 MHz, it is 0.4.
  - An overlap of a block wider than the window is between 0 and 1. A window entirely inside a 200 MHz block gives window / 200.
  - `PRE_FILTERS.band40.lossAtDb(3980e6) ≥ 60` and `lossAtDb(4100e6) ≤ 1`.
  - `PRE_FILTERS.band36.lossAtDb(3500e6) > PRE_FILTERS.band34.lossAtDb(3500e6) + 10`.
  - `blockLossDb` for a 100 MHz block centered on the band40 edge (3990 MHz) is greater than the loss at 4000 MHz and less than the loss at 3980 MHz.
  - `waveguideLossDb(2800e6) === 0`, and `waveguideLossDb(2000e6) > 30`.
  - `lnaOutOfBandDb(3800e6) === 0`, `lnaOutOfBandDb(2800e6) ≈ 12`, and `lnaOutOfBandDb(1e9) === 40`.
- [ ] **Step 2:** Run `node --test mixers/test/site-blocks.test.js`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement the functions as specified under Interfaces.
- [ ] **Step 4:** Run the test file. Expected: PASS.
- [ ] **Step 5:** Commit with the message "Mixer C-band site: blocks, pre-LNA filters, feed cutoff and LNA out-of-band roll-off".

---

### Task 3: Nonlinear stage math (`mixers/src/site/nonlinear.js`)

**Files:**
- Create: `mixers/src/site/nonlinear.js`
- Test: `mixers/test/site-nonlinear.test.js`

**Interfaces:**
- Consumes: `block`, `dbmToMw`, `mwToDbm` (Task 2).
- Produces:
  - `limiterScale(p1dbOutDbm, gainDb) → s`, the input-referred limiter level in volts for `f(x) = x / sqrt(1 + x²/s²)`, chosen so that one sinusoid compresses exactly 1 dB at the input that gives P1dB out. Find the scale-free ratio r₁ once, numerically.
  - `stageGains({ s, drive }) → { largeDb, smallDb }`, the gain change in dB relative to small-signal gain (≤ 0).
    - `drive` is `{ type: 'sine' | 'gauss', volts }`.
    - `largeDb` is the describing-function gain of the drive itself.
    - `smallDb` is the gain seen by a weak signal at another frequency: the mean of f′ over a sinusoid's phase, or over a Gaussian with that RMS.
    - Use 256-point quadrature.
  - `driveOf(blocks, { pulse }) → drive`.
    - Total average power for noise-like blocks. With `pulse = true`, use each pulsed block's peak power.
    - The type is `'sine'` when one non-noise-like block carries more than 90% of the power, else `'gauss'`.
  - `thirdOrderProducts(blocks, iip3Dbm) → Block[]`, all input-referred:
    - pairs: `2fi − fj` at `2Pi + Pj − 2·IIP3`, bandwidth `2Bi + Bj`, `kind 'im3'`;
    - triples `fi + fj − fk` (distinct i, j, k) at `Pi + Pj + Pk − 2·IIP3 + 6`, bandwidth `Bi + Bj + Bk`;
    - self-regrowth for each noise-like block wider than 1 MHz, `kind 'self'`. Its total third-order power is calibrated in Step 1's multi-tone test. It is split into three blocks of width B at f − B, f and f + B, holding 1/6, 2/3 and 1/6 of the total. That split is exact for flat noise, from the Irwin–Hall distribution with n = 3.
    - Products and spurs are never used as sources. Only carriers, interferers, OOBE and image blocks are.
    - Drop products below −200 dBm.
  - `secondOrderProducts(blocks, iip2Dbm) → Block[]`: `fi + fj` and `|fi − fj|` at `Pi + Pj − IIP2`, and `2fi` at `2Pi − IIP2 − 6`, with `kind 'im2'`.
  - `mixBlocks(blocks, { loHz = 2450e6, convGainDb, spurTable, refRfDbm }) → Block[]`.
    - Wanted conversion: `f − LO`, when `f > LO`.
    - Image conversion: `LO − f`, with kind `'image'`, when `f < LO`.
    - Spurs `|m·LO ± n·f|` for 1 ≤ n ≤ 5, 0 ≤ m ≤ 5, excluding (m, n) = (1, 1), only for blocks above −80 dBm.
    - Spur level = IF level + `spurTable[m][n]` (dBc at `refRfDbm`) + (n − 1)·(P_RF − refRfDbm).
    - Bandwidth = n·B.
    - Export `SPUR_TABLE`, a typical double-balanced chart with LO +7 dBm and RF −10 dBm, cited in a comment.

- [ ] **Step 1:** Write the tests.
  - **P1dB:** with `s = limiterScale(10, 60)` and a sine drive at the input for +10 dBm output, `stageGains(...).largeDb` equals −1.0 within 0.05.
  - **Anchor against `lib/tones.js`, one strong tone plus one weak tone.**
    - Build the tone engine with `amplifier(sig, { gainDb: 60, oip3Dbm: 20 })` on tones at 3900 MHz (−55 dBm) and 4100 MHz (−100 dBm).
    - The weak tone's gain drop from the tone engine matches `stageGains` `smallDb` with a sine drive within 1 dB.
    - Repeat with the strong tone at −45 dBm.
  - **Anchor against `lib/tones.js`, two-tone third-order product.**
    - Two −60 dBm tones at 3900 and 3910 MHz, gain 60, OIP3 20.
    - The 2f1 − f2 level from `thirdOrderProducts` plus gain matches the tone engine within 1 dB.
  - **Slope:** raising both tones 10 dB raises the product 30 dB, within 0.1 dB.
  - **Self-regrowth calibration.** This test also fixes the constant.
    - Nine equal tones spread across 100 MHz at 3930 MHz with random phases (seeded), total −45 dBm, go through the tone engine.
    - The tone engine's power in 3980–4030 MHz matches `thirdOrderProducts` `'self'` power in that window within 2 dB.
    - Pick the constant that passes, and record its derivation in a comment.
  - **Review Focus 3:** a sine drive 30 dB past P1dB gives finite `largeDb` and `smallDb`, both below 0, and `smallDb` is less than `largeDb`.
  - **Mixer:**
    - `mixBlocks` maps 4100 MHz to 1650 MHz.
    - It maps 1000 MHz to 1450 MHz with kind `'image'`.
    - It produces no (1, 1) spur.
    - A spur of order n rises (n − 1) dB per dB of RF drive.
- [ ] **Step 2:** Run `node --test mixers/test/site-nonlinear.test.js`. Expected: FAIL.
- [ ] **Step 3:** Implement the functions as specified under Interfaces.
- [ ] **Step 4:** Run the test file. Expected: PASS.
- [ ] **Step 5:** Commit with the message "Mixer C-band site: limiter gains, products, self-regrowth and mixer spurs, anchored to the tone engine".

---

### Task 4: Sources, presets and feed levels (`mixers/src/site/sources.js`)

**Files:**
- Create: `mixers/src/site/sources.js`
- Test: `mixers/test/site-sources.test.js`

**Interfaces:**
- Consumes: `gainDbi`, `offAxisDeg` (`lib/antenna.js`), `fsplDb`, `atmosphericLossDb`, `slantRangeKm` (`lib/path.js`), `block` (Task 2), `MODCODS` (`lib/modcods.js`).
- Produces:
  - `DEFAULT_SITE`:

    ```js
    {
      dish: { diameterM: 3.7, azDeg: 180, elDeg: 30, heightM: 5, antTempK },
      preFilter: 'none',
      lna: { gainDb: 60, tempK: 35, p1dbDbm: 10, oip3Dbm: 20, oip2Dbm: 40, oobSlopeDbPerGHz: 20 },
      cableLossDb,
      dc: { imageFilter: true, convGainDb, nfDb, p1dbDbm, iip3Dbm },
      carriers: [...],
      interferers: [],
    }
    ```

    - Values not pinned by the spec are typical and marked `// assumption:`.
    - **Carriers:** three in 4000–4200 MHz with different symbol rates and MODCODs. Each is `{ fMHz, rsMsps, rolloff: 0.2, modcod, eirpDbw | feedDbm }`.
    - Choose carrier EIRPs so that the clean default site gives every carrier a margin of 2–8 dB.
  - `PRESETS`: `{ macro5g, small5g, asr9, asr11, wsr88d }`. Each is a partial interferer:

    ```js
    { type: '5g' | 'radar' | 'cw', fMHz, bwMHz, peakEirpDbm, crestDb?, oobeDbmPerMHz?,
      pulseUs?, prfHz?, scanPeriodS?, beamwidthDeg?, sidelobeDb?, towardSiteDb }
    ```

    - A full interferer adds the site-specific fields `{ id, preset, distanceM: 2000, bearingDeg: 90, heightM: 30, extraLossDb: 0, polLossDb: 3, feedDbm?: number }`. The defaults are marked `// assumption:`, and a typed `feedDbm` overrides the computed level.
    - The values come from the spec's preset table, each cited.
    - The radar `sidelobeDb` default is −25 and marked `// assumption:`.
  - `carrierFeedDbm(carrier, site) → dBm`.
    - With `feedDbm`, return it.
    - Otherwise return `eirpDbw + 30 − fsplDb(slantRangeKm(el), f) − atmosphericLossDb(f, el) + gainDbi(0, D, f)`.
  - `interfererFeed(intf, site, state) → { avgDbm, peakDbm, offAxisDeg, dishGainDbi, pathDb }`.
    - The state is `'clear'`, `'sidePulse'` or `'mainPulse'`.
    - The arrival elevation is `atan2(heightM − dishHeightM, distanceM)`.
    - The level is `EIRP_toward_site − fsplDb − extraLossDb − polLossDb + gainDbi(offAxis, D, f)`, from spec §Interferers.
    - For a radar, the level is −Infinity in `'clear'`, uses `sidelobeDb` in `'sidePulse'`, and uses 0 in `'mainPulse'`.
    - For a radar the average power is peak + 10·log10(duty), where duty = pulseUs · 1e-6 · prfHz. During a pulse state the peak is used as the drive.
    - A typed `feedDbm` overrides the computed level.
  - `oobeBlock(intf, site) → Block | null`: for 5G only, a 200 MHz block at 4100 MHz with power `oobeDbmPerMHz + 23.0` (10·log10(200)), through the same path and gains.
  - `radarOutage(intf) → { dwellMs, everyS }`, with dwell = beamwidthDeg / 360 × scanPeriodS × 1000.
  - `stateNames(site) → ['clear']`, plus `'sidePulse'` and `'mainPulse'` when any radar is present. All radars pulse together in a pulse state. Note this pessimistic simplification in a comment.

- [ ] **Step 1:** Write the tests.
  - Each preset has every required field, and every number is finite.
  - **ASR-11 duty:** peak − average is within 1 dB of 10·log10(25 / 2.1).
  - `radarOutage(asr9)`: dwell ≈ 1.4 / 360 × 4.8 s ≈ 18.7 ms, within 0.5 ms.
  - Doubling an interferer's distance lowers its feed level by 6.02 dB.
  - A source on the dish axis (az 180°, el 30°) gets `dishGainDbi = gainDbi(0, 3.7, f)`.
  - `carrierFeedDbm` for the default carriers is between −120 and −80 dBm.
  - A 5G preset gives a non-null `oobeBlock`, and a radar gives null.
  - **Review Focus 1:** at 1 m and at 1000 km the feed level is finite, and a carrier at 3000 MHz is flagged `outOfBand: true`.
- [ ] **Step 2:** Run `node --test mixers/test/site-sources.test.js`. Expected: FAIL.
- [ ] **Step 3:** Implement the functions. Before writing the 5G numbers, check the 5G macro EIRP against eCFR 27.50(j) and the OOBE default against 47 CFR 27.53. Cite both, or mark each `// assumption:` with the reason.
- [ ] **Step 4:** Run the test file. Expected: PASS.
- [ ] **Step 5:** Commit with the message "Mixer C-band site: carriers, interferer presets (5G macro and small cell, ASR-9, ASR-11, WSR-88D) and feed levels".

---

### Task 5: Cascade, results and verdict (`mixers/src/site/cascade.js`, `mixers/src/site/verdict.js`)

**Files:**
- Create: `mixers/src/site/cascade.js`, `mixers/src/site/verdict.js`
- Test: `mixers/test/site-cascade.test.js`

**Interfaces:**
- Consumes: Tasks 2–4, and `receiverState` (`lib/receiver.js`).
- Produces:
  - `runSite(site, state) → { nodes: { feed, lnaOut, ifOut }, stages: [{ id, name, inDbm, p1dbInDbm, pastP1dB, peakPastP1dB, smallGainDropDb }], tsysK, carriers: [Row] }`.
  - Each node is `{ blocks: Block[], noiseDbmPerHz }`. The `Row` is `{ id, fMHz, cDbm, nDbm, iDbm, esN0Db, needDb, marginDb, state, iBreakdown: [{ label, dBm }], outOfBand }`.
  - Order of the chain:
    1. feed, where `waveguideLossDb` is applied per block;
    2. the pre-filter, applying `blockLossDb`;
    3. the LNA: `lnaOutOfBandDb` as input loss, then the drive, the gains, the products, and gain applied with `smallDb` to the carriers and noise and `largeDb` to the driving block;
    4. the cable;
    5. the downconverter, with optional image filter (band40-like on 3400–4200, 80 dB stopband), drive, products, `mixBlocks`, and IF gain.
  - **Noise:** the noise density is carried as dBm/Hz.
    - Each stage scales the incoming density by its small-signal gain with compression, and adds `k·Te·G`, where Te comes from the noise temperature or the NF.
    - It starts from `k·(antTempK + 290·(L_feedAndFilter − 1))`.
    - `tsysK` is referred to the feed.
  - **Carrier rows:**
    - C is the carrier's power at `ifOut`.
    - N is the noise density × Rs.
    - I is the sum over every non-carrier block at `ifOut` (including the other carriers' products, but not the other carriers themselves) of `avg × overlapFraction(block, f ± Rs(1 + α)/2) × Rs / (Rs(1 + α))`.
    - `esN0Db` is C/(N+I), `needDb` is `MODCODS[modcod]`, and `state` is `receiverState(esN0Db, needDb)`.
  - `siteVerdict(site) → { pass, carriers: [{ id, pass, byState: { clear, sidePulse?, mainPulse? }, outage? }] }`.
    - A carrier passes when its state is `'locked'` in `'clear'` and, when present, in `'sidePulse'`.
    - The main-beam result produces the `outage` text only.
  - `rejectionNeeded(site, carrierId) → [{ interfererId, dB | null, reason }]`.
    - Each interferer is searched on its own, by bisection over 0–120 dB to 0.5 dB.
    - The search adds attenuation to that interferer's blocks at the feed, before the LNA. It never applies to `oobe` blocks.
    - It returns `null` with `reason: 'oobe'` when the carrier still fails at 120 dB and an OOBE block is that carrier's largest I term.
    - Otherwise it returns `null` with `reason: 'other'`.

- [ ] **Step 1:** Write the tests.
  - **Clean default site:** every carrier is `'locked'`, with a margin of 2–8 dB.
  - **Friis anchor:** with interferers removed, `tsysK` equals `antTemp + feed/filter loss term + 35 + later stages / 1e6`, within 1 K.
  - **Desensitization step 2:** a 5G macro preset at 3750 MHz, 300 m away and in the dish's side lobes, puts the LNA within 3 dB of P1dB. The carriers' C/N change by less than 1 dB from compression alone, compared with a run where products are disabled (a test hook option `{ noProducts: true }`). This pins spec call 1.
  - **5G filter step 3:**
    - The same site with the `band40` pre-filter lowers the LNA drive by at least 40 dB.
    - With 5G at 3900–3980 MHz and `band40`, `'self'` blocks overlapping 4000–4040 MHz shrink by ≥ 3× the filter's rejection in dB (within 1 dB per dB), because self-regrowth is cubic.
  - **OOBE step 4:** a 5G preset 200 m away with a high OOBE gives one carrier failing whose `rejectionNeeded` entry for that interferer is `{ dB: null, reason: 'oobe' }`.
  - **Radar step 5:**
    - With ASR-9 at 2800 MHz, 2 km away, `stateNames` gives three states.
    - `mainPulse` is worse than `sidePulse`, which is worse than `clear`.
    - `siteVerdict` ignores `mainPulse` and gives an `outage` with dwell ≈ 18.7 ms.
  - **Third-order product step 6:** two CW interferers at 3900 and 3960 MHz put a `'im3'` block at 4020 MHz, and the carrier there loses margin.
  - **Review Focus 1:** a site with zero interferers and zero carriers returns empty rows and no NaN anywhere. A recursive check runs over the result.
  - **Review Focus 5:** with the OOBE limiting a carrier, `reason` is `'oobe'`, not a dB value.
- [ ] **Step 2:** Run `node --test mixers/test/site-cascade.test.js`. Expected: FAIL.
- [ ] **Step 3:** Implement `runSite`, `siteVerdict` and `rejectionNeeded`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit with the message "Mixer C-band site: cascade, carrier C/(N+I), site verdict and rejection needed".

---

### Task 6: Site in the page address (`mixers/src/site/url.js`)

**Files:**
- Create: `mixers/src/site/url.js`
- Test: `mixers/test/site-url.test.js`

**Interfaces:**
- Consumes: `DEFAULT_SITE`, `PRESETS` (Task 4).
- Produces:
  - `encodeSite(site) → string`: base64url of the JSON of the differences from `DEFAULT_SITE`. Interferers are stored as `{ preset, ...changedFields }`.
  - `decodeSite(str) → site`. It merges onto `DEFAULT_SITE`, drops unknown keys, coerces numbers, clamps them to the controls' ranges, and returns `DEFAULT_SITE` on any parse error.
  - The address shape is `?scene=site&lesson=N&site=<encoded>`.

- [ ] **Step 1:** Write the tests.
  - **Round trip:** a site with two interferers (one ASR-11, one edited 5G macro), the `band36` filter and a changed LNA P1dB gives a deep-equal site after `decodeSite(encodeSite(site))`.
  - `encodeSite(DEFAULT_SITE)` is the empty string or a string under 8 characters.
  - **Review Focus 4:** `decodeSite` returns `DEFAULT_SITE` for each of these inputs:
    - `'%%%'`;
    - a truncated valid string;
    - `{"lna":{"gainDb":"x"}}`, which keeps the default gain;
    - an unknown preset name, which is dropped;
    - `{"zzz":1}`.

    None of them throws.
- [ ] **Step 2:** Run `node --test mixers/test/site-url.test.js`. Expected: FAIL.
- [ ] **Step 3:** Implement `encodeSite` and `decodeSite`.
- [ ] **Step 4:** Run the test file. Expected: PASS.
- [ ] **Step 5:** Commit with the message "Mixer C-band site: whole site setup in the page address".

---

### Task 7: The C-band site panel (`mixers/src/site/ui.js`, `mixers/index.html`, `mixers/src/main.js`)

**Files:**
- Create: `mixers/src/site/ui.js`, `mixers/src/site/plots.js`
- Modify:
  - `mixers/index.html`: add a `<section id="siteBox" hidden>` with the panel's sections, plus CSS. The tone sections hide while `body[data-scene=site]` is set.
  - `mixers/src/main.js`: add a "C-band site" button after the `SCENES` buttons. `?scene=site` starts it, and leaving it restores the tone scene.

**Interfaces:**
- Consumes: Tasks 4–6, `drawSpectrum` from `mixers/src/plots.js` (or the same drawing conventions in `site/plots.js`), and `lib/plot.js`.
- Produces: `mountSite({ suite, onLessonChange }) → { enter(lessonIndex), leave() }`.

**The panel:**

1. **Chain row:**
   - Feed → Pre-filter (select: none, 3.4–4.2, 3.6–4.2, 4.0–4.2 GHz) → LNA → Cable → Downconverter.
   - Clicking a stage edits its values.
   - A stage that is past P1dB shows a warning badge.
   - When a stage's OIP3 differs from P1dB + 10 dB by more than 15 dB, the stage shows the note "Real parts seldom have OIP3 this far from P1dB + 10 dB" (spec call 3).
2. **Carriers table:**
   - Add and remove carriers.
   - Columns: f, Rs, MODCOD, EIRP or feed level, C, N, I, C/(N+I), need, margin, state for each time state, and outage.
3. **Interferers list:**
   - Add from a preset or blank, and edit every field.
   - Shows the computed feed level, the off-axis angle and the dish gain.
   - Shows the level at the LNA output, so the effect of the assumed LNA out-of-band roll-off can be seen (spec call 2).
4. **Spectra:**
   - Feed, LNA output and IF, chosen with a select. The feed view spans 2500–4500 MHz.
   - Blocks are drawn as bands, colored by kind.
   - Radar time-state tabs sit above the spectrum.
5. **Products and spurs list:** origin label, frequency, bandwidth, level, and "lands on carrier X".
6. **Rejection needed:** per failing carrier, with the `'oobe'` text "A filter at your site can't fix this. The emission is inside your receive band, so it must be reduced at the source".
7. **Formulas:** every number in the tables has a `title` and a tap-to-expand showing its formula with values, for example "I = −98.2 dBm (2·5G − radar product, 40% overlap)".

- [ ] **Step 1:** Write a headless browser check script in the scratchpad (not committed), using the existing labdrive tool.
  - Open `/mixers/?scene=site`, add an ASR-9 preset, choose `band40`, and refresh. The same site comes back.
  - Every table cell is finite text.
  - `scrollWidth ≤ 390` at 390×844.
  - The console is clean.
  - Switching back to "Ground downlink" restores the tone scene's controls.
- [ ] **Step 2:** Run it. Expected: FAIL, no site button.
- [ ] **Step 3:** Implement the panel.
- [ ] **Step 4:** Run the check and `npm test`. Expected: PASS. Take screenshots at 1536×740 and 390×844 and look at them.
- [ ] **Step 5:** Commit with the message "Mixer C-band site: panel with chain, carriers, interferers, spectra, products and rejection needed".

---

### Task 8: Guided steps, glossary and docs

**Files:**
- Create: `mixers/src/site/lessons.js`
- Modify:
  - `mixers/src/site/ui.js`, to show the lesson box for the site.
  - `lib/suite.js` TERMS, adding desensitization, spectral regrowth, crest factor, out-of-band emission, duty cycle and waveguide cutoff.
  - `README.md`: add the C-band site to the Mixer line, plus a "Mixer Lab C-band site limits" list. The list covers pulse states as steady, all radars pulsing together, no products above third order, no products of products, the LNA out-of-band roll-off as an assumption, and no terrain model.
  - `docs/ROADMAP.md`: tick off the lib move open item.
- Test: `mixers/test/site-lessons.test.js`.

**Interfaces:**
- Consumes: `runSite`, `siteVerdict`, `rejectionNeeded`, `PRESETS`, `DEFAULT_SITE`.
- Produces: `SITE_LESSONS: [{ title, set(site) → site, text({ site, results }) → string, show: [elementIds] }]`.

The 6 steps follow the spec's list:
1. clean site;
2. 5G macro next door, with the LNA near compression. The text must state spec call 1: compression alone barely moves C/N, and the harm comes from regrowth and products;
3. adding the 4.0–4.2 GHz filter;
4. the out-of-band emission no site filter fixes;
5. ASR-9 against ASR-11 sweeping past, with the three states and the outage line;
6. two interferers making an in-band third-order product.

- [ ] **Step 1:** Write the tests.
  - For each step, the numbers the text quotes come from the live results. The text contains no "NaN" or "undefined".
  - Step 2 leaves every carrier locked.
  - Step 4's text contains "can't fix".
  - Step 5's text contains the outage dwell in ms.
  - Every step's text passes the suite's learner-text rules, reusing the semicolon, noise-floor and pronoun checks from `analyzer/test/lessons.test.js` as a shared helper if needed.
  - Every new glossary term has a definition.
- [ ] **Step 2:** Run `node --test mixers/test/site-lessons.test.js`. Expected: FAIL.
- [ ] **Step 3:** Write the steps, the terms and the docs.
- [ ] **Step 4:** Run `npm test`. Then walk all 6 steps in the browser at 1536×740 and 390×844. Each step's numbers must match the tables on screen.
- [ ] **Step 5:** Commit with the message "Mixer C-band site: six guided steps, glossary terms, README limits and ROADMAP".
