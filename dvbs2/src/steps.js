// The Learn tab's steps. Pure: no DOM, so the tests can arrive at every step.
import { IDS } from './controls.js';
import { DEFAULTS, isDecoding, levels, monitor, NORMAL_MER_DB, settle, STATES, videoState } from './model.js';
import { num } from './readouts.js';

// Today's defaults (Link C/N 16 dB, 8PSK 2/3, authentication off), with the overlay off until a step turns the overlay on.
export const LEARN_BASE = { ...DEFAULTS, overlayOn: false };

// A setup is { p?, block? }. The overlay at ratioDb, plus any other parameter.
export const O = (ratioDb, extra = {}) => ({ p: { overlayOn: true, ratioDb, ...extra } });
// Every setup is the base plus the step's own changes, settled, unpaused, at t = 0, with a clear history and the normal MER baseline.
export function fullSetup(setup = {}) {
  const p = { ...LEARN_BASE, ...setup.p };
  return { p, rx: settle(p), block: setup.block ?? 'demod', paused: false, t: 0, history: [], merBase: NORMAL_MER_DB };
}
// The receiver is kept: a change moves the receiver only through frames, as on the page.
export const mergeState = (L, change) => ({ ...L, ...change, p: { ...L.p, ...change.p } });
// Within half of every Learn slider's 0.5 step.
export const near = (a, b) => Math.abs(a - b) < 0.25;
export const cn16 = (v) => near(v.p.cnDb, 16);

export const ALWAYS = ['sourcesBox', 'safetyNote'];
export const NEVER_IN_LEARN = ['lessonBox', 'overlayOn', 'ramp', 'rampDown', 'restart'];

export function shownRows(steps, i) {
  const shown = new Set([...ALWAYS, ...steps.slice(0, i + 1).flatMap((s) => s.show)]);
  for (const r of steps[i].hide ?? []) shown.delete(r);
  return shown;
}

// What a step's texts and done() see. A copy: the page's controls write S.learn in place, and a start view must keep the step's start.
export function learnView(L, start = null, seen = new Set()) {
  const p = { ...L.p }, rx = { ...L.rx };
  return { p, rx, block: L.block, paused: L.paused, t: L.t, merBase: L.merBase, l: levels(p), m: monitor(p, rx, null, L.merBase), video: videoState(rx, p), start, seen };
}

// Asks for Link C/N back at 16 dB, the value a step's check and readings are built on.
export const cnLine = (v) => `Link C/N, in the Simulation box, reads ${num(v.p.cnDb)}. Set Link C/N back to 16 dB, because this step’s check and readings need 16 dB.`;

// A What happened that quotes the setup's readings. Once a control outside the step's own list has moved, or the Do has left the pass,
// the screen shows other readings, so the text says so. With cn, a Link C/N off 16 dB replaces the text with cnLine.
export function fixed(own, text, done, { cn = false } = {}) {
  const other = (v) => v.start && IDS.some((id) => !own.includes(id) && v.p[id] !== v.start.p[id]);
  return {
    own, done,
    after: (v) => {
      if (cn && !cn16(v)) return cnLine(v);
      const t = typeof text === 'function' ? text(v) : text;
      return other(v) || !done(v, v.seen) ? `${t} These readings are from the step’s setup with the Do done. Restart step and do the step again to see them.` : t;
    },
  };
}

// The margin as the screen shows it: Es/(N+I) carrier less Needed to decode, each to one decimal.
const diff1 = (a, b) => Number((Number(a.toFixed(1)) - Number(b.toFixed(1))).toFixed(1));
const margin = (v) => num(diff1(v.l.carrierEs, v.l.need));
const STATE = (v) => STATES[v.rx.state];
const OVERLAY = 'Overlay relative to carrier, in the Simulation box,';

// Step 2: Marginal is the goal, Demod locked, FEC failing an overshoot, Locked a step raised back.
function receiveDo(v) {
  if (v.rx.state === 'fecFail') return 'Demod locked, FEC failing is step 3’s state. Raise Link C/N one step at a time until the Receiver row reads Marginal.';
  return 'Lower Link C/N, in the Simulation box, until the Receiver row, in the Decoded video box, reads Marginal.';
}
function receiveAfter(v) {
  if (v.rx.state === 'fecFail') return 'The Receiver row reads Demod locked, FEC failing, which step 3 explains. Raise Link C/N, in the Simulation box, one step at a time to see the Marginal state again.';
  if (v.rx.state !== 'degraded') return `The Receiver row reads ${STATE(v)} again, because raising Link C/N brought the margin back. Lower Link C/N until the Receiver row reads Marginal to see this step’s state again.`;
  return `The margin is now ${margin(v)}, Link C/N less the 6.6 dB needed, so the Receiver row reads Marginal. In the Signal chain box the bar under the FEC decoder turned amber, yet the Decoded video box still shows a clean picture. LDPC, the inner code, is nearly error-free above threshold, and BCH, the outer code, cleans up the few errors LDPC leaves. So the picture gives no warning, and only the margin does.`;
}

// Step 3 reads the margin, which the Receiver row follows within one frame.
function fecAfter(v) {
  if (diff1(v.l.carrierEs, v.l.need) >= 0) return 'The margin is above zero again, so the FEC decoder corrects every error and the picture comes back. Lower Link C/N, in the Simulation box, to 6.5 dB to see FEC fail again.';
  const from = near(v.p.cnDb, 6.5) ? 'Half a dB' : `Lowering Link C/N to ${num(v.p.cnDb)}`;
  return `${from} took the margin from 0.4 dB to ${margin(v)}. The Receiver row, in the Decoded video box, reads Demod locked, FEC failing. In the Signal chain box, the bar under the FEC decoder turned red and the arrows after the FEC decoder broke, but the bar under the Demodulator kept the Working colour, because the robust PLHEADER still marks every frame. The picture froze and broke into blocks, then showed NO DECODED STREAM, because a compressed picture loses whole areas with each error. On a real receiver, this split says the RF is present and the problem is signal quality.`;
}

// Steps 5 to 7: the receiver has let go of the carrier only once the overlay was stronger.
const leftCarrier = (v) => v.rx.source !== 'carrier' || v.rx.state === 'lost';
const TAKEN = 'The overlay is now stronger than the carrier, and the receiver has let go of the carrier, which step 8 explains. Press Restart step to bring back the setup’s overlay at −10 dB.';
const LET_GO = 'The receiver let go of the carrier while the overlay was stronger, which step 8 explains. Press Restart step to bring back the setup’s overlay at −10 dB.';
const takenLine = (v) => (v.l.overlayEs > v.l.carrierEs ? TAKEN : LET_GO);

const cliffDone = (v) => v.rx.source === 'carrier' && v.rx.state === 'fecFail' && cn16(v);
const cliffFixed = fixed(['ratioDb'], 'The Receiver row read Marginal from −8 dB, with 0.7 dB of margin, and Demod locked, FEC failing from −7 dB, at −0.2 dB, as the Carrier line crossed the dashed line. One dB of overlay past Marginal at −8 dB took the channel off air. The demodulator still holds the carrier, as in step 3, because the PLHEADER still marks every frame. So watch the Carrier line close on the dashed line: the plot warns before the picture fails.', cliffDone, { cn: true });

// Step 6's first sentence reads the alarm sign and where the overlay sits against the carrier.
function levelAfter(v) {
  if (!cn16(v)) return cnLine(v);
  const r = v.p.ratioDb, where = r < 0 ? `${num(-r)} below the carrier` : r > 0 ? `${num(r)} above the carrier` : 'at the carrier’s level';
  const first = v.m.levelAlarm ? `Total output vs normal reads +${v.l.totalDb.toFixed(1)} dB ⚠, with the overlay ${where}.` : 'Total output vs normal no longer shows the alarm sign.';
  return `${first} The level alarm, set at +1.0 dB in this model, needed 4.5 dB more overlay than the 7 dB below the carrier that took the service down. Powers add, and the satellite’s tube near saturation compresses what is added, as in power robbing, so the total level hardly moves. The MER row fell far below the normal 16.0 dB long before the level alarm. So a monitoring position must watch MER and whether the service decodes, not only the level.`;
}

const hardenDone = (v) => isDecoding(v.rx) && v.rx.source === 'carrier' && near(v.p.ratioDb, -3) && cn16(v);
function hardenDo(v) {
  if (!near(v.p.ratioDb, -3)) return `Overlay relative to carrier now reads ${v.p.ratioDb > 0 ? '+' : ''}${num(v.p.ratioDb)}. Set ${OVERLAY} back to −3 dB, then choose a MODCOD that decodes your channel.`;
  if (v.start && v.p.modcod !== v.start.p.modcod && v.l.carrierEs < v.l.need) return `${v.p.modcod} needs more than the 2.7 dB of the Es/(N+I) carrier row, as the value in brackets in the MODCOD list shows. Choose a MODCOD, in the Simulation box, that needs less.`;
  return 'Choose a MODCOD, in the Simulation box, that decodes your channel with the overlay still at −3 dB.';
}
function hardenAfter(v) {
  if (!hardenDone(v)) return `The Receiver row, in the Decoded video box, now reads ${STATE(v)}. This step’s readings are for QPSK 1/2 with ${OVERLAY} at −3 dB. Restart step and do the step again to see them.`;
  const then = v.rx.state === 'locked' ? '' : ', then Locked a moment later';
  return `The Receiver row, in the Decoded video box, reads ${STATE(v)}${then}. QPSK 1/2 decodes your channel with ${margin(v)} of margin. QPSK 1/2 carries one data bit per symbol where 8PSK 2/3 carried two, so your channel now carries half the data. QPSK 3/4 still fails, at −1.3 dB. Hardening helps only while your carrier is the stronger signal: once the overlay is stronger, no MODCOD decodes your carrier.`;
}

export const STEPS = [
  {
    id: 'channel',
    title: 'A TV channel inside a carrier',
    what: 'In Link Budget a carrier carried data at a MODCOD. Here the data is one TV channel, SatLab-1’s test pattern, shown in the Carrier video (sent) box. The top row of the Signal chain box, Uplink and satellite, turns the picture into a carrier, one block at a time:\nVideo encoder compresses the picture.\nTransport stream packs video, audio and the channel’s name into packets.\nBCH + LDPC is the FEC, which step 2 opens.\nSymbol mapper places bits on the constellation.\nPulse shaping is the transmit filter, with the 20% roll-off from lab 1.\nUpconvert + HPA and Satellite are the uplink.',
    do: 'Click PL framing, in the top row of the Signal chain box, and read the block’s note under the chain.',
    // A plain string: the block note quoted here does not depend on any control.
    after: 'Every frame starts with a PLHEADER, sent in a very robust modulation. The PLHEADER marks where the frame starts and which MODCOD the frame carries, so a receiver finds frames even when the data inside is too damaged to decode. Why that matters comes back in step 3.',
    setup: { block: 'source' },
    done: (v) => v.block === 'framing',
    show: ['chainBox', 'chainTx', 'blockNote', 'srcCarrier'],
    introduces: ['transport-stream', 'plheader'],
    uses: ['carrier', 'modcod', 'fec', 'constellation', 'roll-off', 'occupied-bandwidth', 'hpa', 'transponder', 'satellite-relay'],
  },
  {
    id: 'receive',
    title: 'The receive chain',
    what: 'The bottom row of the Signal chain box, Receive site, undoes the top row. Dish + LNB receives the downlink. The Demodulator finds frames by the PLHEADER, recovers frequency and phase, and draws the Received IQ plot, eight crosses for 8PSK. The FEC decoder corrects errors, Demux + auth picks the channel out of the transport stream, and the Video decoder rebuilds the picture. The bar under each block shows the block’s health. Link C/N, in the Simulation box, reads 16 dB, the Es/N0 from Link Budget. Needed to decode, in the Monitoring position box, reads 6.6 dB.',
    do: receiveDo,
    after: receiveAfter,
    setup: {},
    done: (v) => v.rx.state === 'degraded',
    show: ['chainRx', 'key:ok', 'key:warn', 'key:bad', 'decoded', 'rxState', 'iq', 'mer', 'cnDb', 'esNeed'],
    introduces: ['ldpc', 'bch'],
    uses: ['lnb', 'iq', 'constellation', 'es-n0', 'cn', 'link-margin', 'lock-state', 'mer', 'transport-stream', 'plheader'],
  },
  {
    id: 'fec',
    title: 'When FEC fails',
    what: 'Link C/N, in the Simulation box, reads 7.0 dB, which leaves 0.4 dB of margin. The Receiver row, in the Decoded video box, reads Marginal, and the picture is still clean. Watch the bars under the Demodulator and the FEC decoder, in the Signal chain box, and the Decoded video box.',
    do: 'Lower Link C/N, in the Simulation box, one more step, to 6.5 dB.',
    after: fecAfter,
    setup: { p: { cnDb: 7 } },
    done: (v) => v.rx.state === 'fecFail',
    show: [],
    introduces: [],
    uses: ['lock-state', 'plheader', 'ldpc', 'fec', 'link-margin'],
  },
  {
    id: 'overlay',
    title: 'A second signal on your frequency',
    what: 'Another uplink now sends a second DVB-S2 signal, the overlay, on your frequency, 15 dB below the carrier. The overlay’s own picture is in the Overlay video (sent) box, and the pink line into the Satellite block, in the Signal chain box, is the overlay’s uplink. The satellite relays both, because a transponder cannot tell one uplink from another. The new Simulator truth box shows what real equipment cannot, because the two signals sit on top of each other. There, the Es/(N+I) carrier row is Es/N0 with the overlay counted as noise, the C/(N+I) idea in Es terms, and reads 12.4 dB.',
    do: 'Raise Overlay relative to carrier, in the Simulation box, to −10 dB, and watch the dots in the Received IQ box.',
    ...fixed(['ratioDb'], 'The Es/(N+I) carrier row reads 9.0 dB, 2.4 dB above the 6.6 dB needed, and the Receiver row reads Locked, with a clean picture. In the Received IQ box the dots spread into round clouds, as Interference’s modulated signal did: the overlay runs on the overlay’s own symbol clock, so the overlay lands between your symbols at a new size each time. A spectrum analyzer would show one carrier shape about 0.2 dB taller, so an overlay hides on an analyzer and shows on the IQ plot and in MER.',
      // The text says Locked, so the note shows until the carrier is Locked again, such as while re-acquiring after the overlay took the receiver.
      (v) => near(v.p.ratioDb, -10) && v.rx.state === 'locked' && v.rx.source === 'carrier'),
    done: (v) => near(v.p.ratioDb, -10),
    setup: O(-15),
    show: ['ratioDb', 'srcOverlay', 'key:overlayUp', 'esCarrier'],
    introduces: ['overlay', 'es-n-i'],
    uses: ['interference', 'c-n-i', 'es-n0', 'modulated-interference', 'iq'],
  },
  {
    id: 'cliff',
    title: 'The overlay’s cliff',
    what: 'The new Es/(N+I) over time box plots the last seconds. Carrier, in green, follows the Es/(N+I) carrier row, and Overlay, in pink, the overlay’s own Es/(N+I). Measured MER, in grey, follows the MER row. The dashed line is the FEC threshold, the Needed to decode value, and the dotted line is the level the demodulator needs to acquire a signal, which step 10 uses. Overlay relative to carrier reads −10 dB.',
    do: (v) => (!cn16(v) ? cnLine(v) : leftCarrier(v) ? takenLine(v) : `Raise ${OVERLAY} one step at a time until the Receiver row, in the Decoded video box, no longer reads Locked or Marginal.`),
    after: (v) => (cn16(v) && leftCarrier(v) ? takenLine(v) : cliffFixed.after(v)),
    own: cliffFixed.own,
    done: cliffDone,
    setup: O(-10),
    show: ['history'],
    hide: ['chainTx', 'srcCarrier', 'srcOverlay', 'blockNote', 'key:overlayUp'],
    introduces: [],
    uses: ['lock-state', 'link-margin', 'ldpc', 'mer', 'overlay', 'es-n-i'],
  },
  {
    id: 'level',
    title: 'Service died, but the level barely moved',
    what: 'The overlay is 6.5 dB below the carrier, and the picture is gone. In the Monitoring position box, Total output vs normal reads +0.5 dB. Total output is what a level meter at a monitoring position sees: the carrier and the overlay together. The alert line, at the bottom of the Monitoring position box, says the service is down while the total level moved only +0.5 dB. In the Simulator truth box, Real carrier vs normal reads −0.4 dB. The MER row, in the Monitoring position box, shows the measured MER beside the normal 16.0 dB.',
    do: (v) => (cn16(v) ? `Raise ${OVERLAY} until the Total output vs normal row, in the Monitoring position box, shows the alarm sign ⚠.` : cnLine(v)),
    after: levelAfter,
    setup: O(-6.5),
    done: (v) => v.m.levelAlarm && cn16(v),
    show: ['monLevel', 'monMer', 'monAlert', 'monCarrier'],
    introduces: ['service-monitoring'],
    uses: ['compression', 'saturation', 'twta', 'power-robbing', 'mer'],
  },
  {
    id: 'harden',
    title: 'Harden the carrier',
    what: 'Overlay relative to carrier reads −3 dB. The Es/(N+I) carrier row, in the Simulator truth box, reads 2.7 dB, and the Receiver row, in the Decoded video box, reads Demod locked, FEC failing. A more robust MODCOD needs less, as in Interference. The new MODCOD list, in the Simulation box, shows the need of each MODCOD in brackets.',
    do: hardenDo,
    after: hardenAfter,
    setup: O(-3),
    done: hardenDone,
    show: ['modcod'],
    hide: ['cnDb'],
    introduces: [],
    uses: ['modcod', 'throughput', 'link-margin', 'es-n-i'],
  },
];
