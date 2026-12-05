// The Learn tab's steps. Pure: no DOM, so the tests can arrive at every step.
import { CHOICES, KIND_NAMES, SLIDERS, val } from './controls.js';
import { DEFAULTS, evaluate, liveState, lockShare, usableShare } from './model.js';
import { marginText, num } from './readouts.js';

// Today's defaults, with the interference off until a step turns the interference on.
export const LEARN_BASE = structuredClone(DEFAULTS);

// A change and a setup are { p?, view?, pol?, paused?, t? }. Both copy, so nothing writes through to the base.
export const mergeState = (L, change) => ({ ...L, ...change, p: { ...L.p, ...change.p, interferer: { ...L.p.interferer, ...change.p?.interferer } } });
// Every setup opens at the test point, on Yours, unpaused, at t = 0.
export const fullSetup = (setup = {}) => mergeState({ p: LEARN_BASE, view: 'A', pol: 'co', paused: false, t: 0 }, setup);
export const I = (x) => ({ interferer: { on: true, path: 'uplink', ...x } });
// Within half of every Learn slider's 0.5 step.
export const near = (a, b) => Math.abs(a - b) < 0.25;

export const ALWAYS = ['sourcesBox', 'safetyNote'];
export const NEVER_IN_LEARN = ['lessonBox', 'answers', 'evidence', 'sandboxReset', 'iOn', 'iSource', 'neighborOn', 'neighborWrap', 'rsMHz', 'bwMHz', 'sweep', 'iqSite', 'signatureBox'];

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
      return other(v) || !done(v, v.seen) ? `${t} These readings are from the step’s setup with the Do done. Restart step and do the step again to see them.` : t;
    },
  };
}
// The guard for every step whose Type list shows: the Types the step's text describes, the one to set back, and why.
export const typeGuard = (kinds, back = kinds.at(-1), why = 'to see the readings this step quotes') => ({ kinds, back, why });

const LEVEL = 'Level relative to nominal carrier, in the Simulated interference box,';
const RETRY = 'Site A read Locked at the moment you paused. Press Resume, above the spectrum, and pause again while the Receiver row for Site A reads anything other than Locked.';

function cliffAfter(v) {
  if (v.A.margin >= 0) return 'The Level now leaves margin above zero again. Raise the Level past −11.5 dB to see the cliff.';
  return `The Receiver row for Site A now reads ${v.A.state}, with a margin of ${marginText(v.A.margin)}. Only 4 dB more interference took the margin from 2.5 dB to below zero, and Marginal held only from −12.5 to −11.5 dB. Error correction works almost perfectly until the margin is gone, then fails abruptly. So trend Es/N0: a falling Es/N0 warns before service drops. From +2 dB the Receiver row reads Lost, the C-band site’s word for a receiver that no longer finds the carrier.`;
}

// Where the tone lands: on your carrier, on the other carrier (within 2.5 MHz, where a tone still lands in part), or on neither.
// A strong tone also robs power from every carrier, wherever the tone lands.
function frequencyAfter(v) {
  const A = v.A, onYours = Number.isFinite(A.iDb), onOther = Math.abs(v.p.interferer.offsetMHz - v.p.neighborMHz) <= 2.5;
  if (onYours) return `The C/I row reads ${num(A.iDb)}, so the tone still lands on your carrier. Drag Center onto the other carrier, at +8 MHz.`;
  if (onOther) {
    if (A.neighborMargin >= 0) return `The tone lands on the other carrier, but the Other carrier row still reads ${A.neighborState}, ${marginText(A.neighborMargin)}. Raise the Level to see the other carrier fail.`;
    const reads = `Your carrier reads ${A.state}, ${marginText(A.margin)}, and the Other carrier row reads ${A.neighborState}, ${marginText(A.neighborMargin)}.`;
    // 6.1 dB is your margin with the setup's tone on the other carrier. Below that reading, the tone is also robbing power.
    if (A.margin >= 6.05) return `${reads} A tone hurts only the carrier the tone lands on. When one carrier fails and the neighbour is fine, suspect something narrow on that frequency.`;
    return `${reads} The tone lands only on the other carrier, yet your carrier fell below 6.1 dB too, because a tone this strong takes the satellite’s power from every carrier, which step 14 explains. Lower the Level to see the tone hurt the other carrier alone.`;
  }
  if (A.margin < 0 && A.neighborMargin < 0) return 'Every carrier fell, though no interference lands on either carrier, and the C/I row shows a dash. A tone this strong takes the satellite’s power from every carrier, which step 14 explains. Lower the Level to see the tone hit one carrier only.';
  return 'No interference lands on either carrier now, so the C/I row shows a dash. Drag Center onto the other carrier, at +8 MHz.';
}

export const STEPS = [
  {
    id: 'sites',
    title: 'Two sites, one satellite',
    what: 'Link Budget followed one carrier. SatLab-1 is a fictional satellite with one 36 MHz transponder, two carriers and two receive sites. In the Spectrum box, Yours is your carrier at −8 MHz, Other is another station’s carrier at +8 MHz, and Beacon is a steady line from the satellite, outside the transponder. The vertical axis is density in a 100 kHz RBW, with zero dB at the top of your carrier. In the Site comparison box, C/N uplink 22.0 dB, C/N downlink 20.0 dB and C/IM 22.8 dB combine into Es/N0 16.7 dB, as in Link Budget. 16APSK 3/4 needs 10.2 dB, so the Margin row reads 6.5 dB.',
    do: 'In the Spectrum box, press Site B receiver to move the analyzer to the second receive site.',
    after: 'Site B receiver shows the same healthy picture, and the Receiver row in the Site comparison box reads Locked at both sites. This lab uses simpler link constants, such as a 150 K receive system, so the numbers here differ from Link Budget’s. Comparing sites comes back in step 10.',
    setup: {},
    done: (v) => v.view === 'B',
    show: ['specBox', 'view:A', 'view:B', 'siteBox', 'site:receiver', 'site:es', 'site:margin', 'site:cnUp', 'site:cnDown', 'site:cim'],
    introduces: [],
    uses: ['satellite-relay', 'transponder', 'carrier', 'spectrum', 'rbw', 'beacon', 'es-n0', 'cn', 'intermodulation', 'modcod', 'link-margin', 'lock-state'],
  },
  {
    id: 'adds',
    title: 'Interference adds to noise',
    what: 'On the Mixer Lab’s C-band site, interference was any unwanted signal that lands in a receiver’s band. This step turns on a simulated tone, like the test tone from lab 1. The tone sits on your carrier, at −8 MHz, 30 dB below your carrier. The new slider, Level relative to nominal carrier, is in the Simulated interference box in the left column. Nominal means your carrier at the carrier’s normal clear-sky level, so the Level slider counts dB above or below that. The new C/I row, in the Site comparison box, reads 30.0 dB. C/I is the carrier power divided by the interference power, in dB.',
    do: `Raise ${LEVEL} to −15 dB.`,
    ...fixed(['icDb'], 'The C/I row now reads 15.0 dB. In the Site comparison box, Es/N0 fell from 16.5 to 12.7 dB, and Margin fell from 6.3 to 2.5 dB. The demodulator cannot tell interference from noise, so the interference power adds to the noise power. That sum is the C/(N+I) of the C-band site. An operator usually spots interference first as a falling Es/N0 and a falling margin.',
      (v) => near(v.p.interferer.icDb, -15)),
    setup: { p: I({ kind: 'cw', icDb: -30, offsetMHz: -8 }) },
    show: ['interfererBox', 'icDb', 'site:ci'],
    introduces: ['interference', 'c-i'],
    uses: ['c-n-i', 'test-tone', 'es-n0', 'link-margin'],
  },
  {
    id: 'cliff',
    title: 'The cliff',
    what: 'The setup keeps the tone from step 2, where the Margin row, in the Site comparison box, reads 2.5 dB and the Receiver row reads Locked. The margin is what keeps the link working through a fade or more interference. When the margin runs low, the Receiver row reads Marginal, and once the margin is gone the error correction stops correcting.',
    do: `Raise ${LEVEL} until the Receiver row for Site A, in the Site comparison box, no longer reads Locked or Marginal.`,
    after: cliffAfter,
    done: (v) => v.A.margin < 0,
    setup: { p: I({ kind: 'cw', icDb: -15, offsetMHz: -8 }) },
    show: [],
    introduces: [],
    uses: ['lock-state', 'fec', 'link-margin'],
  },
  {
    id: 'tone',
    title: 'A tone on the analyzer',
    what: 'The setup moves the tone between the two carriers, with a tenth of your carrier’s power. Yet the tone’s line tops out at about +7 dB, above your carrier. CW, continuous wave, is a single unmodulated tone. The new Center slider, in the Simulated interference box, sets where the tone sits. The new waterfall, under the spectrum, draws the spectrum over time, newest at the top, with colour for level. The new Pause button, above the spectrum, freezes the trace and the waterfall.',
    do: `Set ${LEVEL} to −17 dB, and compare the top of the tone’s line with the flat top of your carrier. Pause helps, since the trace is noisy.`,
    ...fixed(['icDb'], 'The line now reaches about 0 dB, the height of your carrier’s flat top, though the tone’s power is −17 dB relative to your carrier. The plot shows density: the tone’s whole power sits in one 0.1 MHz slice, while your carrier spreads over 5 MHz, about 50 slices, which is about 17 dB. So compare power with the C/I row, never by height. On the waterfall a tone is a steady vertical stripe.',
      (v) => near(v.p.interferer.icDb, -17)),
    setup: { p: I({ kind: 'cw', icDb: -10, offsetMHz: 0 }) },
    show: ['offsetMHz', 'cwNote', 'waterfall', 'pause'],
    introduces: ['cw', 'waterfall'],
    uses: ['test-tone', 'rbw', 'channel-power', 'spectrum'],
  },
  {
    id: 'frequency',
    title: 'Frequency decides who is hit',
    what: 'The setup puts a stronger tone back on your carrier. The Margin row, in the Site comparison box, reads −3.8 dB, and the Receiver row reads Demod locked, FEC failing at both sites. The new Other carrier row shows the other station’s carrier at each site: the receiver state, then the margin. The Other carrier row reads Locked, 6.1 dB.',
    do: 'Drag Center, in the Simulated interference box, onto the other carrier, at +8 MHz.',
    after: frequencyAfter,
    done: (v) => Math.abs(v.p.interferer.offsetMHz - 8) <= 2.5 && !Number.isFinite(v.A.iDb) && v.A.neighborMargin < 0,
    setup: { p: I({ kind: 'cw', icDb: -7, offsetMHz: -8 }) },
    show: ['site:other'],
    introduces: [],
    uses: ['carrier', 'c-i'],
  },
  {
    id: 'rings',
    title: 'The IQ plot: a tone makes rings',
    what: 'The new IQ plot, under the Simulated interference box, shows the symbols Site A receives. Each dot is one received symbol, and each white cross is a position the modulation may send. QPSK has four positions, so the pattern is easy to read, and the setup chose QPSK 3/4, which needs 4.0 dB. The tone is back on your carrier, but weak: Es/N0 reads 15.0 dB and the Margin row 11.0 dB.',
    do: `Raise ${LEVEL} to −9 dB, and watch the dots on the IQ plot.`,
    ...fixed(['icDb'], 'Each cluster of dots became a ring. A tone adds a fixed-size arrow to every symbol, and the arrow turns against the symbols, so each cluster spreads into a circle. Es/N0 reads 8.2 dB and the Margin row 4.2 dB, still Locked. The MER under the IQ plot reads about the same as Es/N0, as in Link Budget. On the IQ plot, rings point to a tone.',
      (v) => near(v.p.interferer.icDb, -9)),
    setup: { p: { modcod: 'QPSK 3/4', ...I({ kind: 'cw', icDb: -20, offsetMHz: -8 }) } },
    show: ['iqBox', 'iqNote'],
    introduces: ['iq', 'constellation'],
    uses: ['symbol-rate', 'modcod', 'mer', 'es-n0'],
  },
  {
    id: 'cloud',
    title: 'A signal with width makes a cloud',
    what: 'The setup keeps the tone from step 6. The new Type list, in the Simulated interference box, picks the kind of interference. CW (single tone) is the tone. Narrowband (modulated) is a modulated signal with width, here 3 MHz, set by the new Occupied width slider. Swept is a tone that moves, Partial-band is a block over part of the transponder, and Wideband spreads over the whole transponder. Swept, Partial-band and Wideband come in later steps.',
    do: 'Change Type, in the Simulated interference box, to Narrowband (modulated), and watch the spectrum and the IQ plot.',
    ...fixed(['iKind'], 'The same power, now modulated across 3 MHz, shows as a block with width on the spectrum, and as round clouds instead of rings on the IQ plot. Es/N0 reads 8.3 dB, about the same as with the tone. On the IQ plot, rings point to a tone, and clouds point to noise or a modulated signal.',
      (v) => v.p.interferer.kind === 'narrow', typeGuard(['cw', 'narrow'], 'narrow', 'to compare the cloud with the rings')),
    setup: { p: { modcod: 'QPSK 3/4', ...I({ kind: 'cw', icDb: -9, offsetMHz: -8, narrowMHz: 3 }) } },
    show: ['iKind', 'narrowMHz'],
    introduces: ['modulated-interference'],
    uses: ['cw', 'iq', 'occupied-bandwidth', 'noise'],
  },
  {
    id: 'spread',
    title: 'Spreading the same power',
    what: 'The setup puts a stronger tone back on your carrier, so the Margin row, in the Site comparison box, reads −3.8 dB, and the Receiver row reads Demod locked, FEC failing. Two new rows compare each site with the clear link. Noise floor beside carrier is read on the analyzer just outside your carrier. In-carrier N+I is noise plus interference inside your carrier.',
    do: 'Change Type, in the Simulated interference box, to Wideband, and watch the spectrum and the Site comparison box.',
    ...fixed(['iKind'], 'Wideband spreads the same power across 36 MHz, so only about a seventh lands on your 5 MHz carrier. The C/I row rose from 6.8 to 15.5 dB, and the Margin row reads 2.8 dB, Locked. But the wideband signal also reaches the other carrier, which keeps only 3.0 dB of margin, and the Noise floor beside carrier row rose 3.8 dB. On the analyzer the wideband signal looks like a raised noise floor across the transponder, not a distinct signal.',
      (v) => v.p.interferer.kind === 'barrage', typeGuard(['cw', 'barrage'], 'barrage', 'to compare the spread signal with the tone')),
    setup: { p: I({ kind: 'cw', icDb: -7, offsetMHz: -8 }) },
    show: ['wideMHz', 'site:floor', 'site:inCarrier'],
    introduces: [],
    uses: ['noise-floor', 'c-i', 'modulated-interference'],
  },
  {
    id: 'swept',
    title: 'Swept interference',
    what: 'The setup turns on a swept tone as strong as your carrier. A swept tone moves across the transponder and back every 8 s, so the swept tone crosses each carrier twice per sweep. After a hit that loses the carrier, a receiver needs time to find the carrier again, so service stays down after the tone has passed. Meanwhile the Receiver row reads Reacquiring.',
    do: (v) => `Watch the Receiver row for Site A, at the top of the Site comparison box. Press Pause, above the spectrum, while that Receiver row reads anything other than Locked.${v.paused && v.liveA === 'Locked' ? ` ${RETRY}` : ''}`,
    // The shares do not depend on the pause, so the What happened holds whenever no control has moved.
    ...fixed([], 'The link is above threshold 81% of each sweep, but the time to find the carrier again after each hit leaves the link usable only about 72% of the time. On the waterfall the sweep is a diagonal track. Errors that repeat on a fixed period are a clue that a view over time, like the waterfall, catches and a single trace can miss.',
      () => true, typeGuard(['swept'])),
    done: (v) => v.paused && v.liveA !== 'Locked',
    setup: { p: I({ kind: 'swept', icDb: 0, offsetMHz: 0, spanMHz: 32, sweepS: 8 }) },
    show: [],
    introduces: ['swept-interference', 'reacquisition'],
    uses: ['waterfall', 'lock-state'],
  },
];
