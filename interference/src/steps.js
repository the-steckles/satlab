// The Learn tab's steps. Pure: no DOM, so the tests can arrive at every step.
import { CHOICES, KIND_NAMES, SLIDERS, val } from './controls.js';
import { DEFAULTS, evaluate, liveState, lockShare, usableShare } from './model.js';
import { marginText, num } from './readouts.js';
import { throughputMbps } from '../../lib/modcods.js';

// Today's defaults, with the interference off until a step turns the interference on.
export const LEARN_BASE = structuredClone(DEFAULTS);

// A change and a setup are { p?, view?, pol?, paused?, t? }. Both copy, so nothing writes through to the base.
export const mergeState = (L, change) => ({ ...L, ...change, p: { ...L.p, ...change.p, interferer: { ...L.p.interferer, ...change.p?.interferer } } });
// Every setup opens at the test point, on Yours, unpaused, at t = 0.
export const fullSetup = (setup = {}) => mergeState({ p: LEARN_BASE, view: 'A', pol: 'co', paused: false, t: 0 }, setup);
export const I = (x) => ({ interferer: { on: true, path: 'uplink', ...x } });
// Within half of every Learn slider's 0.5 step.
export const near = (a, b) => Math.abs(a - b) < 0.25;

export const ALWAYS = ['sourcesBox', 'safetyNote', 'views'];
export const NEVER_IN_LEARN = ['lessonBox', 'answers', 'evidence', 'sandboxReset', 'iOn', 'iSource', 'neighborOn', 'neighborWrap', 'neighborTrimDb', 'neighborModcod', 'rsMHz', 'bwMHz', 'sweep', 'spanMHz', 'sweepS', 'iqSite', 'signatureBox'];

export function shownRows(steps, i) {
  const shown = new Set([...ALWAYS, ...steps.slice(0, i + 1).flatMap((s) => s.show)]);
  for (const r of steps[i].hide ?? []) shown.delete(r);
  return shown;
}

// What a step's texts and done() see. A copy: the page's controls write S.learn in place, and a start view must keep the step's start.
export function learnView(L, start = null, seen = new Set()) {
  const p = { ...L.p, interferer: { ...L.p.interferer } }, t = L.t, r = evaluate(p, t);
  return {
    p, view: L.view, pol: L.pol, paused: L.paused, t, r, A: r.sites.A, B: r.sites.B, start, seen,
    get liveA() { return liveState(p, 'A', t); },
    get lock() { return lockShare(p); },
    get usable() { return usableShare(p); },
  };
}

const IDS = [...Object.keys(SLIDERS), ...Object.keys(CHOICES)];
// A What happened that quotes the setup's readings. Once a control outside the step's own list has moved, or the Do has left the pass,
// the screen shows other readings, so the text says so. guard catches a Type the step's text does not describe.
export function fixed(own, text, done, guard = null) {
  const other = (v) => v.start && IDS.some((id) => !own.includes(id) && val(v.p, id) !== val(v.start.p, id));
  return {
    own, done,
    after: (v) => {
      const kind = v.p.interferer.kind;
      if (guard && v.p.interferer.on && !guard.kinds.includes(kind)) return `Type now reads ${KIND_NAMES[kind]}. Set Type back to ${KIND_NAMES[guard.back]} ${guard.why}.`;
      const t = typeof text === 'function' ? text(v) : text;
      return other(v) || !done(v, v.seen) ? `${t} These readings are from the step’s setup with the Do done. Press Restart and do the step again to see them.` : t;
    },
  };
}
// The guard for every step whose Type list shows: the Types the step's text describes, the one to set back, and why.
export const typeGuard = (kinds, back = kinds.at(-1), why = 'to see the readings this step quotes') => ({ kinds, back, why });

const LEVEL = 'Level relative to nominal carrier, in the Simulated interference box,';
const RETRY = 'Site A read Locked at the moment you paused. Press Resume, above the spectrum, and pause again while the Receiver row for Site A reads anything other than Locked.';

function cliffAfter(v) {
  if (v.A.margin >= 0) return 'The Level now leaves margin above zero again. Raise the Level past −11.5 dB to see the cliff.';
  return `The Receiver row for Site A now reads ${v.A.state}, with a margin of ${marginText(v.A.margin)}. Only 4 dB more interference took the margin from 2.5 dB to below zero, and Marginal held only from −12.5 to −11.5 dB. Error correction works almost perfectly until the margin is gone, then fails abruptly. So watch Es/N0 over time: a falling Es/N0 warns before service drops, and is often the first sign of interference. Once Es/N0 falls below −3 dB, here from a Level of +2 dB, the Receiver row reads Lost, the C-band site’s word for a receiver that no longer finds the carrier.`;
}

// Step 9 cannot pass when nothing ever takes Site A out of Locked, such as a low Level or a tone moved off your carrier.
const STUCK = 'At these settings the Receiver row for Site A never leaves Locked. Press Restart to bring back the setup’s swept tone.';
const neverLeavesLocked = (p) => Array.from({ length: 96 }, (_, k) => evaluate(p, (k / 96) * p.interferer.sweepS)).every((r) => r.sites.A.state === 'Locked');
function sweptDo(v) {
  const extra = neverLeavesLocked(v.p) ? STUCK : v.paused && v.liveA === 'Locked' ? RETRY : '';
  return `Watch the Receiver row for Site A, at the top of the Site comparison box. Press Pause, above the spectrum, while that Receiver row reads anything other than Locked.${extra && ` ${extra}`}`;
}

// The tone sits within 2.5 MHz of the other carrier, where a tone still lands in part. Step 5's check and text share it.
const onOther = (v) => Math.abs(v.p.interferer.offsetMHz - v.p.neighborMHz) <= 2.5;
// A learner who lowered the Level first lands the tone on the other carrier without failing the other carrier, so the Do says how to go on.
function frequencyDo(v) {
  const base = 'Drag Center, in the Simulated interference box, onto the other carrier, at +8 MHz.';
  return onOther(v) && v.A.neighborMargin >= 0 ? `${base} The tone lands on the other carrier, but the Other carrier row still reads ${v.A.neighborState}. Raise ${LEVEL} to −7 dB, or press Restart.` : base;
}

// Where the tone lands: on your carrier, on the other carrier, or on neither.
// A strong tone also robs power from every carrier, wherever the tone lands.
function frequencyAfter(v) {
  const A = v.A, onYours = Number.isFinite(A.iDb);
  if (onYours) return `The C/I row reads ${num(A.iDb)}, so the tone still lands on your carrier. Drag Center onto the other carrier, at +8 MHz.`;
  if (onOther(v)) {
    if (A.neighborMargin >= 0) return `The tone lands on the other carrier, but the Other carrier row still reads ${A.neighborState}, ${marginText(A.neighborMargin)}. Raise the Level to see the other carrier fail.`;
    const reads = `The Receiver row for Site A reads ${A.state}, with a margin of ${marginText(A.margin)}, and the Other carrier row reads ${A.neighborState}, ${marginText(A.neighborMargin)}.`;
    // 6.1 dB is your margin with the setup's tone on the other carrier. Below that reading, the tone is also robbing power.
    if (A.margin >= 6.05) return `${reads} A tone hurts only the carrier the tone lands on. When one carrier fails and the neighbour is fine, suspect something narrow on that frequency.`;
    return `${reads} The tone lands only on the other carrier, yet your carrier fell below 6.1 dB too, because a tone this strong takes the satellite’s power from every carrier, which step 14 explains. Lower the Level to see the tone hurt the other carrier alone.`;
  }
  if (A.margin < 0 && A.neighborMargin < 0) return 'Every carrier fell, though no interference lands on either carrier, and the C/I row shows a dash. A tone this strong takes the satellite’s power from every carrier, which step 14 explains. Lower the Level to see the tone hit one carrier only.';
  return 'No interference lands on either carrier now, so the C/I row shows a dash. Drag Center onto the other carrier, at +8 MHz.';
}

// Step 11 records each cause alone, so the two causes can be compared one at a time.
function beaconDo(v) {
  const base = 'Part 1: set Rain fade, in the Site A conditions box, to 6 dB, with Antenna mispointing loss at 0 dB. Part 2: set Rain fade to 0 dB and Antenna mispointing loss to 6 dB. Either order works.';
  // Each live line replaces the Do, so What's happening plus Do stays within 700 characters.
  if (v.p.rainDb > 0 && v.p.mispointDb > 0) return 'Both sliders, in the Site A conditions box, are above 0 dB. Set one back to 0 dB, so only one cause acts at a time: Rain fade 6 dB or Antenna mispointing loss 6 dB, with the other at 0 dB.';
  if (v.seen.has('rain') && !v.seen.has('point')) return 'Rain fade is recorded. Now set Rain fade, in the Site A conditions box, to 0 dB and Antenna mispointing loss to 6 dB.';
  if (v.seen.has('point') && !v.seen.has('rain')) return 'Mispointing is recorded. Now set Rain fade, in the Site A conditions box, to 6 dB and Antenna mispointing loss to 0 dB.';
  return base;
}

// Step 18 reads the live view: on the other carrier, still not Locked, moved clear, or hardened. Only Position and MODCOD show here.
function respondAfter(v) {
  const A = v.A, rate = (m) => `about ${throughputMbps(m, v.p.rsMHz).toFixed(1)} Mbit/s`, hit = Number.isFinite(A.iDb);
  if (A.neighborState !== 'Locked') return `Your carrier now overlaps the other carrier, so the Other carrier row reads ${A.neighborState}. A move must go to a clear slot, never onto another station’s carrier. Move Position in transponder off the other carrier.`;
  if (A.state !== 'Locked') {
    const m = Math.abs(A.margin) >= 0.05 ? `, with a margin of ${marginText(A.margin)}` : '';
    // A margin below zero means the MODCOD's need is above Es/N0, so the line is always true.
    const miss = v.start && v.p.modcod !== v.start.p.modcod && A.margin < 0 ? ` ${v.p.modcod} needs ${num(v.r.need)}, more than the Es/N0 of ${num(A.esn0)}.` : '';
    return `The Receiver row for Site A reads ${A.state}${m}.${hit ? ' The tone still lands on your carrier.' : ''}${miss} Move Position in transponder clear of the tone, or choose a more robust MODCOD.`;
  }
  if (!hit) return `Your carrier now sits clear of the tone and reads Locked, with a margin of ${marginText(A.margin)}, at ${rate(v.p.modcod)}. A move needs a clear slot and the satellite operator’s agreement, and leaves the interferer for the next user, so report the interferer anyway. Rates are approximate, before framing overhead.`;
  const same = v.start && v.p.carrierMHz === v.start.p.carrierMHz ? ' on the same frequency' : '';
  return `With ${v.p.modcod}, your carrier reads Locked${same}, with the tone still on your carrier, a margin of ${marginText(A.margin)}, at ${rate(v.p.modcod)} instead of ${rate(DEFAULTS.modcod)}. A more robust MODCOD keeps the link but carries less data. Rates are approximate, before framing overhead. Report the interferer too.`;
}

// Step 18 passes only with the interference and the power controls as the setup left them, so more power is never the fix.
const SAME = ['interferer', 'trimDb', 'neighborTrimDb', 'alc', 'iboDb', 'rainDb', 'mispointDb'];

export const STEPS = [
  {
    id: 'sites',
    title: 'Two sites, one satellite',
    what: 'SatLab-1 is a fictional satellite with one 36 MHz transponder, two carriers and two receive sites. In the Spectrum box, Yours is your carrier at −8 MHz, Other is another station’s carrier at +8 MHz, and Beacon is the satellite’s steady line, outside the transponder. Positions count from the transponder’s centre, 12500 MHz on the axis. The vertical axis is density in a 100 kHz RBW, with zero dB at the top of your carrier.\nIn the Site comparison box, C/N uplink 22.0 dB, C/N downlink 20.0 dB and C/IM 22.8 dB combine into Es/N0 16.7 dB. 16APSK 3/4 needs 10.2 dB, so the Margin row reads 6.5 dB.',
    do: 'In the Spectrum box, press Site B receiver to move the analyzer to the second receive site.',
    after: 'Site B receiver shows the same healthy picture, and the Receiver row in the Site comparison box reads Locked at both sites. This lab uses simpler link constants, such as a 150 K receive system, so the numbers here differ from Link Budget’s. Comparing sites comes back in step 10.',
    setup: {},
    done: (v) => v.view === 'B',
    show: ['specBox', 'label:Yours', 'label:Other', 'label:Beacon', 'view:A', 'view:B', 'siteBox', 'site:receiver', 'site:es', 'site:margin', 'site:cnUp', 'site:cnDown', 'site:cim'],
    introduces: [],
    uses: ['satellite-relay', 'transponder', 'carrier', 'spectrum', 'rbw', 'beacon', 'es-n0', 'cn', 'intermodulation', 'modcod', 'link-margin', 'lock-state'],
  },
  {
    id: 'adds',
    title: 'Interference adds to noise',
    what: 'On the Mixer Lab’s C-band site, interference was any unwanted signal that lands in a receiver’s band. This step turns on a simulated tone, like the Spectrum Analyzer Lab’s test tone. The tone sits on your carrier, at −8 MHz, 30 dB below your carrier. The new slider, Level relative to nominal carrier, is in the Simulated interference box. Nominal is your carrier’s normal clear-sky level. The new C/I row, in the Site comparison box, reads 30.0 dB. C/I is the carrier power divided by the interference power, in dB.',
    do: `Raise ${LEVEL} to −15 dB.`,
    ...fixed(['icDb'], 'The C/I row now reads 15.0 dB. In the Site comparison box, Es/N0 fell from 16.5 to 12.7 dB, and Margin fell from 6.3 to 2.5 dB. The demodulator cannot tell interference from noise, so the interference power adds to the noise power. That sum is the N+I in the C-band site’s C/(N+I). The tone hides among the noisy peaks of your carrier’s flat top, and step 4 moves the tone clear.',
      (v) => near(v.p.interferer.icDb, -15)),
    setup: { p: I({ kind: 'cw', icDb: -30, offsetMHz: -8 }) },
    show: ['interfererBox', 'icDb', 'site:ci'],
    hide: ['site:cnUp', 'site:cnDown', 'site:cim'],
    introduces: ['interference', 'c-i'],
    uses: ['c-n-i', 'test-tone', 'es-n0', 'link-margin'],
  },
  {
    id: 'cliff',
    title: 'The cliff',
    what: 'The setup keeps the tone from step 2, where the Margin row, in the Site comparison box, reads 2.5 dB and the Receiver row reads Locked. The margin is what keeps the link working through a fade or more interference. When the margin falls below 1 dB, the Receiver row reads Marginal, and below zero the error correction fails.',
    do: `Raise ${LEVEL} until the Receiver row for Site A, in the Site comparison box, no longer reads Locked or Marginal.`,
    after: cliffAfter,
    done: (v) => v.A.margin < 0,
    setup: { p: I({ kind: 'cw', icDb: -15, offsetMHz: -8 }) },
    show: [],
    hide: ['site:cnUp', 'site:cnDown', 'site:cim'],
    introduces: [],
    uses: ['lock-state', 'fec', 'link-margin'],
  },
  {
    id: 'tone',
    title: 'A tone on the analyzer',
    what: 'The setup moves the tone to 0 MHz, midway between Yours and Other, at a tenth of your carrier’s power. Yet the tone’s line tops out at about +7 dB. CW, continuous wave, is an unmodulated tone. The new Center slider, in the Simulated interference box, sets where the tone sits. The new waterfall, under the spectrum, draws the spectrum over time, with colour for level. The Site comparison box shows only C/I, a dash while the tone is off your carrier.',
    do: `Set ${LEVEL} to −17 dB, and compare the tone’s top with your carrier’s flat top. Point at the trace to read a level, and the new Pause button, above the spectrum, freezes the trace.`,
    ...fixed(['icDb'], 'The line now reaches about 0 dB, though the tone’s power is −17 dB relative to your carrier. The plot shows density: the tone’s power sits in one 0.1 MHz slice, while your carrier spreads over 5 MHz, 50 slices, and 50 times is 17 dB. So judge power by a number, never by height: here the Level slider, and the C/I row once the interference lands on your carrier. The C/I row shows a dash now, because the tone lands on neither carrier. On the waterfall a tone is a steady vertical stripe.',
      (v) => near(v.p.interferer.icDb, -17)),
    setup: { p: I({ kind: 'cw', icDb: -10, offsetMHz: 0 }) },
    show: ['offsetMHz', 'cwNote', 'waterfall', 'pause'],
    hide: ['site:receiver', 'site:es', 'site:margin', 'site:cnUp', 'site:cnDown', 'site:cim'],
    introduces: ['cw', 'waterfall'],
    uses: ['test-tone', 'rbw', 'channel-power', 'spectrum'],
  },
  {
    id: 'frequency',
    title: 'Frequency decides who is hit',
    what: 'The setup puts a stronger tone back on your carrier. The Margin row, in the Site comparison box, reads −3.8 dB, and the Receiver row reads Demod locked, FEC failing at both sites. The new Other carrier row shows the other station’s carrier at each site: the receiver state, then the margin. The Other carrier row reads Locked, 6.1 dB.',
    do: frequencyDo,
    after: frequencyAfter,
    done: (v) => onOther(v) && !Number.isFinite(v.A.iDb) && v.A.neighborMargin < 0,
    setup: { p: I({ kind: 'cw', icDb: -7, offsetMHz: -8 }) },
    show: ['site:other'],
    hide: ['site:cnUp', 'site:cnDown', 'site:cim'],
    introduces: [],
    uses: ['carrier', 'c-i'],
  },
  {
    id: 'rings',
    title: 'The IQ plot: a tone makes rings',
    what: 'The new IQ plot, in the IQ constellation box, shows the symbols Site A receives. Each dot is one received symbol, and each white cross is a position the modulation may send. The white crosses together are the constellation. QPSK has four positions, so the pattern is easy to read, and the setup chose QPSK 3/4, which needs 4.0 dB. The tone is back on your carrier, but weak: Es/N0 reads 15.0 dB and the Margin row 11.0 dB.',
    do: `Raise ${LEVEL} to −9 dB, and watch the dots on the IQ plot.`,
    ...fixed(['icDb'], 'Each cluster of dots became a ring. A tone adds a fixed-size arrow to every symbol, and the arrow keeps the same length but points a different way on every symbol, so each cluster spreads into a circle. Es/N0 reads 8.2 dB and the Margin row 4.2 dB, still Locked. The MER under the IQ plot reads about the same as Es/N0. On the IQ plot, rings point to a tone.',
      (v) => near(v.p.interferer.icDb, -9)),
    setup: { p: { modcod: 'QPSK 3/4', ...I({ kind: 'cw', icDb: -20, offsetMHz: -8 }) } },
    show: ['iqBox', 'iqNote'],
    hide: ['site:cnUp', 'site:cnDown', 'site:cim'],
    introduces: ['iq', 'constellation'],
    uses: ['symbol-rate', 'modcod', 'mer', 'es-n0'],
  },
  {
    id: 'cloud',
    title: 'A signal with width makes a cloud',
    what: 'The setup keeps the tone from step 6. The new Type list, in the Simulated interference box, picks the kind of interference. CW (single tone) is the tone. Narrowband (modulated) is a modulated signal with width, here 3 MHz, set by the Occupied width slider, which appears once Type reads Narrowband (modulated). Swept is a tone that moves, Partial-band is a block over part of the transponder, and Wideband spreads over the whole transponder.',
    do: 'Change Type, in the Simulated interference box, to Narrowband (modulated), and watch the spectrum and the IQ plot.',
    ...fixed(['iKind'], 'The tone’s line is gone. Spread across 3 MHz, the same power has a density about 7 dB below your carrier’s flat top, so the modulated signal hides inside your carrier. On the IQ plot the rings became round clouds. Es/N0 reads 8.3 dB, about the same as with the tone. On the IQ plot, rings point to a tone, and clouds point to noise or a modulated signal.',
      (v) => v.p.interferer.kind === 'narrow', typeGuard(['cw', 'narrow'], 'narrow', 'to compare the cloud with the rings')),
    setup: { p: { modcod: 'QPSK 3/4', ...I({ kind: 'cw', icDb: -9, offsetMHz: -8, narrowMHz: 3 }) } },
    show: ['iKind', 'narrowMHz'],
    hide: ['site:cnUp', 'site:cnDown', 'site:cim'],
    introduces: ['modulated-interference'],
    uses: ['cw', 'iq', 'occupied-bandwidth', 'noise'],
  },
  {
    id: 'spread',
    title: 'Spreading the same power',
    what: 'The setup puts a stronger tone back on your carrier, so the Margin row, in the Site comparison box, reads −3.8 dB. Two new rows compare each site with the clear link. Noise floor beside carrier is read just outside your carrier. In-carrier N+I is noise plus interference inside your carrier.',
    do: 'Change Type, in the Simulated interference box, to Wideband. Wideband has a separate Occupied width slider, here 36 MHz.',
    ...fixed(['iKind'], 'Wideband spreads the same power across 36 MHz, so only about a seventh lands on your 5 MHz carrier. The C/I row rose from 6.8 to 15.5 dB, and the Margin row reads 2.8 dB, Locked. But the wideband signal also hits the other carrier, down to 3.0 dB of margin, and the Noise floor beside carrier row rose 3.8 dB, while In-carrier N+I fell from +11.1 to +4.2 dB. On the analyzer the wideband signal looks like a raised noise floor.',
      (v) => v.p.interferer.kind === 'barrage', typeGuard(['cw', 'barrage'], 'barrage', 'to compare the spread signal with the tone')),
    setup: { p: I({ kind: 'cw', icDb: -7, offsetMHz: -8 }) },
    show: ['wideMHz', 'site:floor', 'site:inCarrier'],
    hide: ['site:cnUp', 'site:cnDown', 'site:cim', 'site:es'],
    introduces: [],
    uses: ['noise-floor', 'c-i', 'modulated-interference'],
  },
  {
    id: 'swept',
    title: 'Swept interference',
    what: 'The setup turns on a swept tone at a Level of 0 dB, moving across the transponder and back every 8 s, so the tone crosses each carrier twice per sweep. The Center slider reads Sweep center, the middle of the sweep. After a hit that loses the carrier, a receiver needs time to find the carrier again, so the Receiver row reads Reacquiring after the tone has passed.',
    do: sweptDo,
    // The shares do not depend on the pause, so the What happened holds whenever no control has moved.
    ...fixed([], 'The threshold is the Es/N0 the MODCOD needs. Worked out over a whole sweep, the link is above threshold 81% of each sweep, but the time to find the carrier again after each hit leaves the link usable only about 72% of the time. On the waterfall the sweep is a diagonal track. Errors that repeat on a fixed period are a clue that a view over time, like the waterfall, catches and a single trace can miss.',
      () => true, typeGuard(['swept'])),
    done: (v) => v.paused && v.liveA !== 'Locked' && v.p.interferer.kind === 'swept',
    setup: { p: I({ kind: 'swept', icDb: 0, offsetMHz: 0, spanMHz: 32, sweepS: 8 }) },
    show: [],
    hide: ['site:cnUp', 'site:cnDown', 'site:cim', 'site:floor', 'site:inCarrier'],
    introduces: ['swept-interference', 'reacquisition'],
    uses: ['waterfall', 'lock-state'],
  },
  {
    id: 'path',
    title: 'Uplink or downlink?',
    what: 'The setup puts the tone from step 5 back on your carrier, and the Receiver row, in the Site comparison box, reads Demod locked, FEC failing at both sites. Two new test points sit beside the site buttons in the Spectrum box. Satellite input, centred on 14250 MHz, shows what arrives at the satellite. Transponder output shows what the tube sends down. The new Enters on list picks where the interference joins the link: on the uplink, before the satellite, or on the downlink, at Site A only.',
    do: 'Part 1: set Enters on, in the Simulated interference box, to Downlink (Site A only). Part 2: press Transponder output, in the Spectrum box. End with both set, in either order.',
    // The quoted readings hold at any test point once the tone is on the downlink.
    ...fixed(['iPath'], 'Site B now reads Locked, with a margin of 6.5 dB, while Site A still fails, with a margin of −3.7 dB. At Transponder output the tone is gone, because a downlink signal never passes through the satellite. A signal seen at every site entered on the uplink. A signal seen at one site only entered that site’s downlink, from a local emitter or, as step 12 shows, a neighbouring satellite.',
      (v) => v.p.interferer.path === 'downlink', typeGuard(['cw'])),
    done: (v) => v.p.interferer.path === 'downlink' && v.view === 'output',
    setup: { p: I({ kind: 'cw', icDb: -7, offsetMHz: -8 }) },
    show: ['iPath', 'view:input', 'view:output'],
    hide: ['site:floor', 'site:inCarrier', 'site:cnUp', 'site:cnDown', 'site:cim'],
    introduces: ['interference-path'],
    uses: ['satellite-relay', 'transponder', 'interference'],
  },
  {
    id: 'beacon',
    title: 'Rain or mispointing?',
    what: 'The setup clears the interference. The new Site A conditions box holds two causes that lower every carrier at Site A only: rain on the path, and a dish pointed slightly off the satellite. Two new rows in the Site comparison box measure the drop. Carrier change compares your carrier with the clear link, and Beacon level does the same for the beacon. The beacon comes from the satellite, outside the transponder, so interference leaves the beacon alone.',
    do: beaconDo,
    ...fixed(['rainDb', 'mispointDb'], 'Both causes cut Carrier change and Beacon level by 6.0 dB at Site A. Rain raised the Noise floor beside carrier row 1.2 dB, because wet air radiates noise. Mispointing lowered the same row 2.0 dB. Rain also weakens the uplink noise the satellite relays, but the wet air adds more noise than that. Mispointing weakens relayed noise, not receiver noise, so the row falls. The drop is the same, but the Noise floor beside carrier row tells rain from mispointing.',
      (v) => v.seen.has('rain') && v.seen.has('point')),
    events: (v) => [near(v.p.rainDb, 6) && near(v.p.mispointDb, 0) && 'rain', near(v.p.rainDb, 0) && near(v.p.mispointDb, 6) && 'point'].filter(Boolean),
    done: (v, seen) => seen.has('rain') && seen.has('point'),
    setup: {},
    show: ['conditionsBox', 'rainDb', 'mispointDb', 'site:beacon', 'site:carrier'],
    hide: ['site:cnUp', 'site:cnDown', 'site:cim', 'site:ci', 'site:es', 'site:margin', 'interfererBox', 'site:inCarrier'],
    introduces: [],
    uses: ['rain-fade', 'pointing-loss', 'beacon', 'noise-floor', 'tsys'],
  },
  {
    id: 'neighbour',
    title: 'A neighbouring satellite',
    what: 'The setup turns on a block at Site A only. In the Site comparison box, the C/I row reads 9.0 dB and the Margin row for Site A reads −2.1 dB. The Noise floor beside carrier row reads +6.9 dB because the 10 MHz block reaches past your carrier’s edges. Beacon level reads −2.0 dB, the same size as Antenna mispointing loss, in the Site A conditions box. So the dish is off the satellite, and a small or mispointed dish also receives the next satellite along the orbit.',
    do: 'Lower Antenna mispointing loss, in the Site A conditions box, to 0 dB.',
    ...fixed(['mispointDb'], 'The C/I row rose from 9.0 to 17.0 dB, but Carrier change rose only 2 dB, so the neighbouring satellite’s signal fell 6 dB. Repeaking put your satellite back on the beam’s flat peak and pushed the neighbouring satellite down the beam’s steep edge. Site A reads Locked. With a block at one site and the beacon down, repeak the dish first, then check the block.',
      (v) => near(v.p.mispointDb, 0), typeGuard(['partial'])),
    setup: { p: { mispointDb: 2, ...I({ source: 'asi', kind: 'partial', path: 'downlink', icDb: -14, offsetMHz: -8, bwMHz: 10 }) } },
    show: [],
    hide: ['site:cnUp', 'site:cnDown', 'site:cim', 'site:inCarrier', 'site:es'],
    introduces: ['adjacent-satellite-interference'],
    uses: ['beamwidth', 'main-lobe', 'pointing-loss', 'peaking', 'beacon', 'geostationary-orbit'],
  },
  {
    id: 'pol',
    title: 'The other polarization',
    what: 'A satellite reuses each frequency on two polarizations, and a feed is aligned to receive one. The setup turns on a block at −6 MHz on the satellite, so the Margin row, in the Site comparison box, reads −5.1 dB at both sites. Both sites fail, so the block is on the satellite, as step 10 showed, but the source is still unknown. The new Polarization list, above the spectrum, switches the analyzer to the opposite polarization. The new On opposite pol row says how much stronger the block is on the opposite polarization than on yours. The row reads +15.0 dB now.',
    do: 'Set Polarization, above the spectrum, to Opposite.',
    // The quoted readings come from both polarizations, so they hold whichever one shows.
    ...fixed([], 'On Opposite, the block at −6 MHz stands at about 10 dB, and the other carrier, at +8 MHz, sinks into the noise floor. Switch back to Yours and the block alone is the step just right of your carrier, at about −5 dB. The On opposite pol row reads the 15 dB difference. The block is a carrier on the other polarization, often from a badly aligned uplink feed, leaking through only 15 dB of isolation, how far a feed holds out the opposite polarization. Good feeds give 30 dB or more.',
      () => true, typeGuard(['partial'])),
    done: (v) => v.pol === 'x',
    setup: { p: I({ source: 'xpol', kind: 'partial', icDb: -3, offsetMHz: -6, bwMHz: 8 }) },
    show: ['pol', 'site:opp'],
    hide: ['site:es', 'site:beacon', 'site:cnUp', 'site:cnDown', 'site:cim', 'site:inCarrier', 'site:carrier'],
    introduces: ['polarization', 'cross-polarization'],
    uses: ['interference-path'],
  },
  {
    id: 'robbing',
    title: 'Power robbing',
    what: 'The setup puts a tone at a Level of 0 dB between the two carriers, with the analyzer on Transponder output. The power bar, in the new Where the transponder’s power goes box, splits the tube’s output: the tone 37%, labelled Interference, and each carrier 31%. The new note under the Site comparison table reads 1.0 dB below saturation, and 1.6 dB of output taken from each carrier.',
    do: `Part 1: raise ${LEVEL} to +10 dB. Part 2: press Satellite input, in the Spectrum box. Either order works.`,
    // The quoted readings hold at any test point once the Level reads +10 dB.
    ...fixed(['icDb'], 'The Receiver row reads Demod locked, FEC failing at both sites. The Other carrier row reads the same, with a margin of −4.2 dB. The tone has 10 times each carrier’s power, and near saturation the tube’s output barely grows, so the tone takes 94% of the output. At Satellite input your carrier tops out at about 0 dB, so the loss is inside the tube. Power robbing shows as a strong line between carriers, with every carrier down.',
      (v) => near(v.p.interferer.icDb, 10), typeGuard(['cw'])),
    done: (v) => near(v.p.interferer.icDb, 10) && v.view === 'input',
    setup: { p: I({ kind: 'cw', icDb: 0, offsetMHz: 0 }), view: 'output' },
    show: ['powerBox', 'legend:interference', 'tpNote'],
    hide: ['site:opp', 'site:beacon', 'site:inCarrier', 'site:cnDown', 'site:cnUp', 'site:floor', 'site:es', 'site:margin', 'site:cim', 'site:ci', 'site:carrier'],
    introduces: ['power-robbing'],
    uses: ['shared-transponder', 'saturation', 'twta', 'interference-path'],
  },
  {
    id: 'alc',
    title: 'ALC holds the drive',
    what: 'The setup fades both uplinks, as rain at both transmit sites might, so the new Carrier power slider, in the Transmit site box, reads −5.0 dB, and the other carrier’s uplink fades as much. In the Site comparison box, Carrier change reads −3.7 dB, not −5 dB, because near saturation the tube’s output moves less than the tube’s input, called the drive, and Es/N0 reads 13.6 dB.',
    do: 'Turn on Transponder ALC, in the Transmit site box.',
    ...fixed(['alc'], 'ALC, automatic level control, holds the drive at one level. ALC measured the input and added 4.7 dB of gain ahead of the tube, as the Where the transponder’s power goes box notes, so Carrier change reads −0.3 dB. Yet Es/N0 rose only to 14.5 dB. The C/N uplink row stays at 17.0 dB, down from 22.0 dB on the clear link, because ALC amplifies the uplink noise along with the carrier. The stronger drive pushes the tube toward saturation, so C/IM falls from 32.4 to 23.0 dB.',
      (v) => v.p.alc),
    setup: { p: { trimDb: -5, neighborTrimDb: -5 }, view: 'output' },
    show: ['txBox', 'trimDb', 'alc'],
    hide: ['interfererBox', 'site:beacon', 'site:opp', 'site:ci', 'site:floor', 'site:inCarrier', 'waterfall', 'conditionsBox', 'site:receiver'],
    introduces: ['alc'],
    uses: ['twta', 'rain-fade', 'shared-transponder'],
  },
  {
    id: 'alcrob',
    title: 'ALC cannot tell a fade from a strong signal',
    what: 'The setup brings back the robbing tone from step 14, at +10 dB, with ALC off. In the Site comparison box, Carrier change reads −10.8 dB, C/IM reads 9.0 dB, and your carrier fails.',
    do: 'Turn on Transponder ALC, in the Transmit site box.',
    ...fixed(['alc'], 'ALC turned everything down 7.8 dB to hold the drive, as the note in the Where the transponder’s power goes box says. But Carrier change still reads −9.0 dB, because ALC holds the total input, tone included, so the tone still takes most of the output. Backing the tube off saturation raised C/IM from 9.0 to 23.0 dB, so Es/N0 rose from 6.0 to 10.4 dB, and Site A reads Marginal. Fixed gain or ALC, a strong signal takes power from the other carriers.',
      (v) => v.p.alc, typeGuard(['cw'])),
    setup: { p: I({ kind: 'cw', icDb: 10, offsetMHz: 0 }), view: 'output' },
    show: [],
    hide: ['site:opp', 'site:beacon', 'site:inCarrier', 'site:cnDown', 'site:cnUp', 'site:floor', 'site:ci', 'waterfall', 'conditionsBox'],
    introduces: [],
    uses: ['power-robbing', 'alc', 'intermodulation', 'saturation'],
  },
  {
    id: 'overdrive',
    title: 'Overdrive: no new signal',
    what: 'The new Tube input backoff slider, in the Your carrier box, is set by the transponder’s gain and reads 6 dB, the input backoff from Link Budget. Watch the spectrum beside each carrier, and the C/IM and Noise floor beside carrier rows in the Site comparison box.',
    do: 'Lower Tube input backoff, in the Your carrier box, to −3 dB. 0 dB is saturation, so −3 dB drives the tube 3 dB past saturation.',
    ...fixed(['iboDb'], 'Carrier change rose 1.9 dB, yet the Margin row and the Other carrier row read −1.6 dB at both sites. C/IM fell from 22.8 to 9.0 dB, and shoulders of spectral regrowth beside each carrier lifted the Noise floor beside carrier row 8.6 dB. No new signal appeared, which is what separates overdrive from power robbing. The fix is the satellite operator restoring the backoff.',
      (v) => near(v.p.iboDb, -3)),
    setup: {},
    show: ['carrierBox', 'iboDb'],
    hide: ['site:beacon', 'site:opp', 'site:inCarrier', 'site:cnUp', 'site:cnDown', 'site:ci', 'site:es', 'interfererBox', 'site:receiver'],
    introduces: [],
    uses: ['backoff', 'saturation', 'spectral-regrowth', 'intermodulation'],
  },
  {
    id: 'respond',
    title: 'Respond: move or harden',
    what: 'The setup puts the tone from step 5 back on your carrier, and the Margin row, in the Site comparison box, reads −3.8 dB. There are two ways out, both in the Your carrier box: move your carrier to a clear part of the transponder with Position in transponder, or harden your carrier with a more robust MODCOD. Es/N0 reads 6.4 dB, and the MODCOD list shows each need in brackets, so pick a MODCOD that needs less. More power is not offered, because more power robs the other carriers, as step 14 showed.',
    do: 'Get the Receiver row for Site A, in the Site comparison box, back to Locked without hurting the other carrier.',
    after: respondAfter,
    done: (v) => v.A.state === 'Locked' && v.A.neighborState === 'Locked' && SAME.every((k) => JSON.stringify(v.p[k]) === JSON.stringify(v.start.p[k])),
    setup: { p: I({ kind: 'cw', icDb: -7, offsetMHz: -8 }) },
    show: ['carrierMHz', 'modcod', 'rateNote'],
    hide: ['icDb', 'offsetMHz', 'iKind', 'iPath', 'rainDb', 'mispointDb', 'trimDb', 'alc', 'iboDb', 'cwNote', 'narrowMHz', 'wideMHz', 'interfererBox', 'conditionsBox', 'txBox',
      'site:beacon', 'site:opp', 'site:floor', 'site:inCarrier', 'site:cnUp', 'site:cnDown', 'site:cim'],
    introduces: [],
    uses: ['modcod', 'throughput', 'link-margin', 'c-i', 'power-robbing'],
  },
  {
    id: 'report',
    title: 'Report it',
    what: 'The setup turns on a block on your carrier, and the Receiver row, in the Site comparison box, reads Demod locked, FEC failing at both sites. A signal that hurts every site is on the satellite, as step 10 showed. Before reporting the block, confirm where the block enters.',
    do: 'Press Satellite input, in the Spectrum box.',
    // The quoted facts do not depend on the test point once the learner has seen the input.
    ...fixed([], 'At Satellite input your carrier’s slot stands 3 to 4 dB above the other carrier’s flat top. The extra is the block, already at the satellite, so the source is an uplink inside the satellite’s receive beam, which no ground station can find alone. At a real station, save a capture with the time, frequency, bandwidth, level and sites hit for the satellite operator, who can geolocate the uplink by comparing the uplink’s signal on two satellites. Most interference is accidental, from faulty equipment or a misaligned feed. Intentional interference is illegal, and regulators pursue the source.',
      () => true, typeGuard(['partial'])),
    done: (v) => v.view === 'input',
    setup: { p: I({ kind: 'partial', icDb: 3, offsetMHz: -8, bwMHz: 6 }) },
    show: [],
    hide: ['icDb', 'offsetMHz', 'iKind', 'iPath', 'rainDb', 'mispointDb', 'trimDb', 'alc', 'iboDb', 'cwNote', 'narrowMHz', 'wideMHz', 'interfererBox', 'conditionsBox', 'txBox', 'carrierBox', 'carrierMHz', 'modcod', 'rateNote',
      'powerBox', 'tpNote', 'site:beacon', 'site:opp', 'site:floor', 'site:inCarrier', 'site:cnUp', 'site:cnDown', 'site:cim', 'site:carrier'],
    introduces: ['geolocation'],
    uses: ['interference-path', 'spectrum', 'waterfall'],
    tab: 'diagnose',
  },
];
