// The Learn tab's steps. Pure: no DOM, so the tests can arrive at every step.
import { IDS } from './controls.js';
import { DEFAULTS, DEMOD_HOLD_DB, isDecoding, isTracking, levels, monitor, NORMAL_MER_DB, settle, STATES, videoState } from './model.js';
import { alertLine, num } from './readouts.js';
import { part } from '../../lib/learn.js';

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
      return other(v) || !done(v, v.seen) ? `${t} These readings are from the step’s setup with the Do done. Press Restart and do the step again to see them.` : t;
    },
  };
}

// The margin as the screen shows it: Es/(N+I) carrier less Needed to decode, each to one decimal.
export const diff1 = (a, b) => Number((Number(a.toFixed(1)) - Number(b.toFixed(1))).toFixed(1));
const margin = (v) => num(diff1(v.l.carrierEs, v.l.need));
const STATE = (v) => STATES[v.rx.state];
const OVERLAY = 'Overlay relative to carrier, in the Simulation box,';

// Step 2: Marginal is the goal, Demod locked, FEC failing an overshoot, Locked a step raised back.
function receiveDo(v) {
  if (v.rx.state === 'fecFail') return 'Too far. Raise Link C/N, in the Simulation box, 0.5 dB at a time until the Receiver row, in the Decoded video box, reads Marginal.';
  return 'Lower Link C/N, in the Simulation box, until the Receiver row, in the Decoded video box, reads Marginal.';
}
function receiveAfter(v) {
  if (v.rx.state === 'fecFail') return 'The Receiver row reads Demod locked, FEC failing, which step 3 explains. Raise Link C/N, in the Simulation box, 0.5 dB at a time to see the Marginal state again.';
  if (v.rx.state !== 'degraded') return `The Receiver row reads ${STATE(v)} again, because raising Link C/N brought the margin back. Lower Link C/N until the Receiver row reads Marginal to see this step’s state again.`;
  return `The margin is now ${margin(v)}, Link C/N less the 6.6 dB needed, so the Receiver row reads Marginal. In the Signal chain box the bar under the FEC decoder turned amber, yet the Decoded video box still shows a clean picture. LDPC, the first of the two codes the FEC decoder runs, corrects almost every error while the margin stays above zero. BCH then cleans up the few errors LDPC leaves. So the picture gives no warning. Only the margin does, shown by the Receiver row’s Marginal and the amber bar. Step 3 explains the label at the top-left of the Received IQ box, and step 6 the Monitoring position box.`;
}

// Step 3 reads the margin, which the Receiver row follows within one frame.
function fecAfter(v) {
  if (diff1(v.l.carrierEs, v.l.need) >= 0) return 'The margin is above zero again, so the FEC decoder corrects every error and the picture comes back. Lower Link C/N, in the Simulation box, to 6.5 dB to see FEC fail again.';
  const from = near(v.p.cnDb, 6.5) ? 'Half a dB' : `Lowering Link C/N to ${num(v.p.cnDb)}`;
  return `${from} took the margin from 0.4 dB to ${margin(v)}. The Receiver row, in the Decoded video box, reads Demod locked, FEC failing, and the label in the Received IQ box reads Unknown signal. In the Signal chain box, the bars from the FEC decoder onward turned red, but the Demodulator’s bar kept the Working colour, because the PLHEADER still marks every frame. The picture froze and broke into blocks, as a compressed picture loses areas with each error. Then NO DECODED STREAM showed. A working Demodulator with failed FEC says the RF is present and the problem is signal quality.`;
}

// Step 4 passes anywhere from −11 to −9 dB, all Locked, and reads the level the learner landed on. Off that range, or with Link C/N moved,
// the Restart note says the readings are the setup's, so the text then quotes the setup at −10 dB.
const overlayIn = (v) => v.p.ratioDb > -11.25 && v.p.ratioDb < -8.75;
function overlayText(v) {
  const l = overlayIn(v) && cn16(v) ? v.l : levels({ ...LEARN_BASE, overlayOn: true, ratioDb: -10 });
  return `The Es/(N+I) carrier row reads ${num(l.carrierEs)}, ${num(diff1(l.carrierEs, l.need))} above the ${num(l.need)} needed, and the Receiver row reads Locked, with a clean picture. The overlay’s symbols do not line up with yours, so each of your symbols gets a random piece of the overlay. In the Received IQ box the dots round each cross spread out and merge into one thick band, not the ring round each cross that a tone draws. A spectrum analyzer would show one carrier shape ${l.totalDb.toFixed(1)} dB taller, so an overlay hides there and shows on the IQ plot.`;
}

// Steps 5 to 7: the receiver has let go of the carrier only once the overlay was stronger.
const leftCarrier = (v) => v.rx.source !== 'carrier' || v.rx.state === 'lost';
const TAKEN = 'The overlay is now stronger than the carrier, and the receiver has let go of the carrier, which step 8 explains. Press Restart to bring back the setup’s overlay at −10 dB.';
const LET_GO = 'The receiver let go of the carrier while the overlay was stronger, which step 8 explains. Press Restart to bring back the setup’s overlay at −10 dB.';
const takenLine = (v) => (v.l.overlayEs > v.l.carrierEs ? TAKEN : LET_GO);

// The spec's range ends at +2.5 dB: a jump past it fails the carrier for one frame before the overlay takes the receiver.
const cliffDone = (v) => v.rx.source === 'carrier' && v.rx.state === 'fecFail' && cn16(v) && v.p.ratioDb < 2.75;
const cliffFixed = fixed(['ratioDb'], 'The Receiver row read Marginal from −8 dB, with 0.7 dB of margin, and Demod locked, FEC failing from −7 dB, with −0.2 dB of margin. The Es/(N+I) carrier row fell from 9.0 dB to 6.4 dB, under the 6.6 dB needed. One more dB of overlay took the channel off air. The demodulator holds the carrier, as in step 3, because the PLHEADER still marks every frame. That fall is small on the plot, so watch the Es/(N+I) carrier row close on Needed to decode: the margin warns before the picture fails.', cliffDone, { cn: true });

// Step 6's first sentence reads the alarm sign and where the overlay sits against the carrier.
function levelAfter(v) {
  if (!cn16(v)) return cnLine(v);
  const r = v.p.ratioDb, where = r < 0 ? `${num(-r)} below the carrier` : r > 0 ? `${num(r)} above the carrier` : 'at the carrier’s level';
  const first = v.m.levelAlarm ? `Total output vs normal reads +${v.l.totalDb.toFixed(1)} dB ⚠, with the overlay ${where}.` : 'Total output vs normal no longer shows the alarm sign.';
  return `${first} In step 5 the service went down with the overlay 7 dB below the carrier. The level alarm, set at +1.0 dB in this model, came only with the overlay 2.5 dB below, after 4.5 dB more overlay. Near saturation the satellite’s tube compresses the added power, so the total hardly moves, and the overlay robs some tube output, so Real carrier vs normal fell, as in power robbing. MER had already fallen far below the normal 16.0 dB in step 5. So a monitoring position must watch MER and decoding, not only the level.`;
}

const hardenDone = (v) => isDecoding(v.rx) && v.rx.source === 'carrier' && near(v.p.ratioDb, -3) && cn16(v);
function hardenDo(v) {
  if (!near(v.p.ratioDb, -3)) return `Overlay relative to carrier now reads ${v.p.ratioDb > 0 ? '+' : ''}${num(v.p.ratioDb)}. Set ${OVERLAY} back to −3 dB, then choose a MODCOD that decodes your channel.`;
  if (v.start && v.p.modcod !== v.start.p.modcod && v.l.carrierEs < v.l.need) return `${v.p.modcod} needs more than the 2.7 dB of the Es/(N+I) carrier row, as the value in brackets in the MODCOD list shows. Choose a MODCOD, in the Simulation box, that needs less.`;
  return 'Choose a MODCOD, in the Simulation box, that decodes your channel with the overlay still at −3 dB.';
}
function hardenAfter(v) {
  if (!hardenDone(v)) return `The Receiver row, in the Decoded video box, now reads ${STATE(v)}. This step’s readings are for QPSK 1/2 with ${OVERLAY} at −3 dB. Press Restart and do the step again to see them.`;
  const then = v.rx.state === 'locked' ? '' : ', then Locked a moment later';
  return `The Receiver row, in the Decoded video box, reads ${STATE(v)}${then}. QPSK 1/2 decodes your channel with ${margin(v)} of margin. QPSK 1/2 carries one data bit per symbol where 8PSK 2/3 carried two, so your channel now carries half the data. QPSK 3/4 still fails, with −1.3 dB of margin. In the Received IQ box four crosses replace the eight. The dots still spread widely, but QPSK 1/2 needs an Es/(N+I) of only 1.0 dB, so the FEC decoder copes. Hardening helps only while your carrier is the stronger signal: once the overlay is stronger, no MODCOD decodes your carrier.`;
}

// Steps 8 to 12 show MODCOD, so a need is read live. After a pass, each What happened has a line for a receiver that has left the step's signal.
const onOverlay = (v) => v.rx.source === 'overlay' && isTracking(v.rx);
// Another MODCOD moves the levels at which the overlay decodes or takes the receiver, so steps 8 and 9 pin the setup's MODCOD.
const SETUP_MODCOD = '8PSK 2/3';
const modcodLine = (v) => `MODCOD now reads ${v.p.modcod}. Set MODCOD, in the Simulation box, back to ${SETUP_MODCOD}, the setup’s MODCOD.`;
const leftLine = (v, what, r, again) => `The receiver no longer ${what}, and the Receiver row, in the Decoded video box, now reads ${STATE(v)}. ${r} ${OVERLAY} to ${again}, or press Restart.`;

// Step 8: the search is told as what the model always does, because a learner can reach the overlay by other paths.
const LOST_DO = 'Raise Overlay relative to carrier, in the Simulation box, to +3 dB, and watch the Receiver and Tracking rows, in the Decoded video box, and the Signal being tracked row, in the Simulator truth box.';
const SEARCHING = 'The receiver is re-acquiring. Watch the Receiver and Tracking rows, in the Decoded video box, and the Signal being tracked row, in the Simulator truth box. Press Pause, in the Simulation box, to hold.';
const SEARCHING_PAUSED = 'The receiver is re-acquiring. Watch the Receiver and Tracking rows, in the Decoded video box, and the Signal being tracked row, in the Simulator truth box, then press Resume, in the Simulation box.';
function lostAfter(v) {
  if (!cn16(v)) return cnLine(v);
  if (!onOverlay(v)) return leftLine(v, 'tracks the overlay', 'Raise', '+3 dB to watch the search again');
  const fell = v.l.carrierEs < DEMOD_HOLD_DB ? `The Es/(N+I) carrier row now reads ${num(v.l.carrierEs)}, under the −3.0 dB the PLHEADER needs, so the demodulator lost the carrier’s frame headers and phase.`
    : 'At +3 dB the Es/(N+I) carrier row reads −3.1 dB, under the −3.0 dB the PLHEADER needs, so a demodulator loses the carrier’s headers and phase.';
  // The model steps from Carrier lock to the next state at 2.64 s on either branch, and picks the branch by the overlay's margin, as here.
  const [next, end] = v.l.overlayEs >= v.l.need ? ['FEC lock', 'Until FEC decodes, the Tracking row reads Unknown signal. FEC can decode the overlay, which step 9 explains.']
    : ['Demod locked, FEC failing', 'The Tracking row reads Unknown signal: nothing tells whose signal the receiver follows until FEC decodes.'];
  return `${fell} The Receiver row then reads Lost, and the label in the Received IQ box reads No phase lock. The dots already covered the plot, so the label shows the lost phase. Then come Searching and Frame sync. Frame sync finds the strongest headers, here the overlay’s. Carrier lock comes about 2.2 s after Lost, then ${next} at about 2.6 s. ${end}`;
}

// Step 9 reads the overlay live, because the step passes anywhere from +7.5 dB. Marginal and FEC lock turn only the Demodulator's bar pink.
function captureAfter(v) {
  if (!cn16(v)) return cnLine(v);
  if (v.rx.source !== 'overlay' || !isDecoding(v.rx)) return leftLine(v, 'decodes the overlay', 'Raise', '+10 dB to see the capture again');
  const pic = v.video.mode === 'overlay' ? 'the Decoded video box shows the overlay’s picture' : 'the overlay’s picture reaches the Decoded video box a moment later';
  const chain = v.rx.state === 'locked' ? `The Receiver row reads Locked, in the Signal chain box the bars from the Demodulator to the Video decoder turned pink, and ${pic}.`
    : `The Receiver row reads ${STATE(v)}. In the Signal chain box the Demodulator’s bar is pink and the FEC decoder’s bar amber, and ${pic}.`;
  return `The Es/(N+I) overlay row reads ${num(v.l.overlayEs)}, above the ${num(v.l.need)} needed, so FEC decodes the overlay. ${chain} The Tracking row reads Unexpected service, the Service identity row UNEXPECTED, and the alert line tells the operator to escalate. DVB-S2 alone does not prove who sent a valid signal. A receiver follows only a signal with the receiver’s symbol rate and DVB-S2 framing, so most interference just denies service.`;
}

// Step 10 records the hold, at the level it was seen, then the release by the overlay's own weakness, never by a lowered Link C/N.
// The release also needs the overlay under the hold level: a quick Link C/N dip can leave the receiver Lost with Link C/N back at 16 dB.
// The hold needs the receiver tracking the overlay, so a Lost receiver dragged back into the window records nothing.
function holdEvents(v) {
  const out = [];
  // −2 or −2.5 dB: only once the learner reaches the level Part 1 asks for, never at −1.5 dB on the way down.
  if (onOverlay(v) && v.p.ratioDb > -2.75 && v.p.ratioDb < -1.75 && cn16(v)) out.push('hold', `hold:${v.p.ratioDb}`);
  if (v.seen.has('hold') && v.rx.state === 'lost' && v.rx.source === 'overlay' && cn16(v) && v.l.overlayEs < DEMOD_HOLD_DB) out.push('letGo');
  return out;
}
const HOLD_DO = 'Part 1: lower Overlay relative to carrier, in the Simulation box, to −2 dB, and compare the two Es/(N+I) rows. Read which signal the Signal being tracked row names. Part 2: then lower Overlay relative to carrier to −3 dB, and watch the Receiver row.';
const PART_2 = 'Part 1 is done. Part 2: lower Overlay relative to carrier, in the Simulation box, to −3 dB, and watch the Receiver row, in the Decoded video box, and the Signal being tracked row, in the Simulator truth box.';
const HOLD_RESTART = 'The receiver let go of the overlay before the hold and the release were both recorded, and the receiver cannot return to the overlay unless the overlay is raised again. Press Restart, then lower the overlay to −2 dB first and to −3 dB after.';
const FURTHER = 'The receiver still tracks the overlay. Keep lowering Overlay relative to carrier, in the Simulation box, to −2 dB, and compare the two Es/(N+I) rows.';
function holdDo(v) {
  if (!cn16(v)) return cnLine(v);
  if (!v.seen.has('letGo') && !onOverlay(v)) return HOLD_RESTART;
  if (v.seen.has('hold')) return PART_2;
  return v.p.ratioDb > -1.75 && v.p.ratioDb < 9.75 ? FURTHER : HOLD_DO;
}
const dbAt = (r) => `${String(r).replace('-', '−')} dB`;
function holdAfter(v) {
  if (!cn16(v)) return cnLine(v);
  // The first level recorded: a Set keeps the order of insertion. Before a hold the part is never shown.
  const at = [...v.seen].find((e) => e.startsWith('hold:')), r = at ? Number(at.slice(5)) : -2, l = levels({ ...v.p, ratioDb: r });
  // The ending follows the raw model, as the Receiver row does: a tie on screen (32APSK 3/4 at −15.5 dB, 12.7 against 12.7) reads just under.
  const release = v.rx.source === 'carrier' && v.l.overlayEs < DEMOD_HOLD_DB ? `The Es/(N+I) overlay row now reads ${num(v.l.overlayEs)}, under −3.0 dB, so the demodulator lost lock, searched, and found the carrier.${v.l.carrierEs < v.l.need
    ? ` The Receiver row ends on Demod locked, FEC failing, as the carrier’s ${num(v.l.carrierEs)} is ${diff1(v.l.carrierEs, v.l.need) < 0 ? 'under' : 'just under'} the ${num(v.l.need)} needed.`
    : ` The carrier’s ${num(v.l.carrierEs)} reaches the ${num(v.l.need)} needed, so the carrier decodes again.`}`
    : 'When the Es/(N+I) overlay row fell under −3.0 dB, the demodulator lost the overlay, searched, and found the carrier.';
  return `At ${dbAt(r)} the Es/(N+I) rows read ${num(l.overlayEs)} for the overlay and ${num(l.carrierEs)} for the carrier, yet the demodulator kept the weaker overlay. In this model, a demodulator acquires a signal at an Es/(N+I) of −1.5 dB, the dotted line, and keeps lock down to −3.0 dB, a gap called hysteresis. A receiver switched on at ${dbAt(r)} would have taken the carrier. ${release}`;
}

const authDone = (v) => v.p.authOn && v.video.mode === 'blocked' && v.p.modcod === SETUP_MODCOD && cn16(v);
const authFixed = fixed(['authOn'], 'The Content signature row, in the Monitoring position box, reads FAILED. In the Signal chain box the bars under Demux + auth, which does the check, and the Video decoder turned red, and the Decoded video box shows BLOCKED: NOT AUTHENTIC, so viewers never see the injected picture. The Signal being tracked row, in the Simulator truth box, reads Overlay: the receiver still decodes the overlay, and viewers still have no programme. Content authentication protects the content, not the link.', authDone, { cn: true });
function authDo(v) {
  if (!cn16(v)) return cnLine(v);
  if (v.p.modcod !== SETUP_MODCOD) return modcodLine(v);
  if (v.m.authResult === 'verified') return `Content signature reads verified, because the overlay was lowered and the receiver decodes the carrier again. Raise ${OVERLAY} back to +10 dB, or press Restart.`;
  // A ticked box shows nothing to block until the receiver decodes the overlay again.
  if (v.rx.source !== 'overlay' || !isDecoding(v.rx)) return `The Receiver row, in the Decoded video box, reads ${STATE(v)}, and the receiver no longer decodes the overlay. Raise ${OVERLAY} back to +10 dB, or press Restart.`;
  if (v.p.authOn) return 'Content authentication is ticked. Watch the Decoded video box and the Content signature row, in the Monitoring position box.';
  return 'Tick Content authentication, in the Simulation box, and watch the Decoded video box and the Content signature row.';
}

// Step 12 tells the search by the states every path from the overlay to the carrier passes, because a source changes only in Searching.
const carrierBack = (v) => v.rx.source === 'carrier' && isDecoding(v.rx);
const RESTORE_DO = 'Lower Overlay relative to carrier, in the Simulation box, to −15 dB or lower, as when the other uplink is turned well down. Watch the Service identity and Content signature rows, in the Monitoring position box.';
function restoreDo(v) {
  if (!cn16(v)) return cnLine(v);
  if (!carrierBack(v) && v.p.modcod !== SETUP_MODCOD) return modcodLine(v);
  if (carrierBack(v) && v.p.ratioDb > -14.75) return `The carrier decodes again, but the other uplink is still on air. ${RESTORE_DO}`;
  // Passed. The MER row follows the Es/(N+I) carrier row, but the page samples MER, so the readout scatters round that row: the sampled alert line
  // still warns now and then at −16.5 dB and never from −17 dB down (steps.test.js). The model's alert line at that MER catches any other warning.
  if (carrierBack(v)) return v.p.ratioDb < -16.75 && alertLine(v.p, v.rx, v.l.carrierEs, v.merBase) === 'Normal: no alarm.'
    ? `The channel is back, and the alert line, at the bottom of the Monitoring position box, reads Normal: no alarm, with the overlay ${num(-v.p.ratioDb)} below the carrier.`
    : 'The channel is back. While the overlay is on air, even 15 dB below the carrier, the overlay still lowers the MER row, in the Monitoring position box, so the alert line, at the bottom of the Monitoring position box, can still warn. Optional: lower Overlay relative to carrier, in the Simulation box, to −20 dB to see the alert line read Normal.';
  return RESTORE_DO;
}
function restoreAfter(v) {
  if (!cn16(v)) return cnLine(v);
  if (!carrierBack(v)) return leftLine(v, 'decodes the carrier', 'Lower', '−15 dB or lower to see the restore again');
  const sig = v.p.authOn ? 'Content signature reads verified' : 'Content signature reads off';
  return `Service identity read waiting for FEC through Searching, Frame sync and Carrier lock, then SATLAB-1 / CH 1, and ${sig}. The Receiver row takes about 2 s from Searching to Locked, the reacquisition time in the Interference Lab. The identity is evidence, not proof. A Carrier ID (CID) names a cooperating transmitter, and a hostile signal will not carry a CID that names the sender. Report the time, frequency, identity and levels to the satellite operator, who can geolocate the uplink. Unauthorized transmission to a satellite is illegal.`;
}

// Steps 5 to 12 hide the transmit row, both sent videos, the block note and the pink-uplink key line, which their texts never name, so the Es/(N+I) over time
// box and the readouts under that box sit higher beside the pinned card and slider. At 1280 by 800 the alert line still needs a short scroll in steps 6, 9 and 12, and Content signature in step 11.
const PLOT_UP = ['chainTx', 'srcCarrier', 'srcOverlay', 'blockNote', 'key:overlayUp'];

export const STEPS = [
  {
    id: 'channel',
    title: 'A TV channel inside a carrier',
    what: 'In the Link Budget Lab a carrier carried data. Here the data is one TV channel, shown in the Carrier video (sent) box. The top row of the Signal chain box, Uplink and satellite, turns the picture into a carrier:\nVideo encoder compresses the picture from Video source.\nTransport stream packs video, audio and the channel’s name into packets.\nBCH + LDPC is the FEC.\nSymbol mapper places bits on the constellation.\nPulse shaping is the transmit filter, with the 20% roll-off from the Spectrum Analyzer Lab.\nUpconvert + HPA sends the carrier up, and the Satellite relays the carrier down.',
    do: 'Click PL framing, in the top row of the Signal chain box, and read the block’s note under the chain.',
    // A plain string: the block note quoted here does not depend on any control.
    after: 'DVB-S2 sends the bits in blocks called frames. Every frame starts with a PLHEADER, sent in a very robust modulation. The PLHEADER marks where the frame starts and which MODCOD the frame carries, so a receiver finds frames even when the data inside is too damaged to decode. Why that matters comes back in step 3.',
    setup: { block: 'source' },
    done: (v) => v.block === 'framing',
    show: ['chainBox', 'chainTx', 'blockNote', 'srcCarrier'],
    introduces: ['transport-stream', 'plheader'],
    uses: ['carrier', 'modcod', 'fec', 'constellation', 'roll-off', 'occupied-bandwidth', 'hpa', 'transponder', 'satellite-relay'],
  },
  {
    id: 'receive',
    title: 'The receive chain',
    what: 'The Signal chain box’s bottom row, Receive site, undoes the top row. Dish + LNB receives the downlink. The Demodulator finds frames by the PLHEADER, recovers phase, and draws the Received IQ plot: crosses where 8PSK symbols should land, dots where symbols landed. The FEC decoder corrects errors, Demux + auth picks the channel, and the Video decoder rebuilds the picture. Each block’s bar shows the block’s health. Link C/N, in the Simulation box, reads 16 dB, the Es/N0 with no interference. Needed to decode, in the Monitoring position box, reads 6.6 dB for 8PSK 2/3.',
    do: receiveDo,
    after: receiveAfter,
    setup: {},
    done: (v) => v.rx.state === 'degraded' && v.m.lowMargin, // FEC failing reads Marginal for one frame on the way back up, even where the row then reads Locked
    show: ['chainRx', 'key:ok', 'key:warn', 'key:bad', 'decoded', 'rxState', 'iq', 'cnDb', 'esNeed'],
    introduces: ['ldpc', 'bch'],
    uses: ['lnb', 'iq', 'constellation', 'es-n0', 'cn', 'link-margin', 'lock-state', 'transport-stream', 'plheader'],
  },
  {
    id: 'fec',
    title: 'When FEC fails',
    what: 'Link C/N, in the Simulation box, reads 7.0 dB, which leaves 0.4 dB of margin. The Receiver row, in the Decoded video box, reads Marginal, and the picture is still clean. The label at the top-left of the Received IQ box reads Expected service, because the receiver reads the channel’s identity from the decoded stream. Until FEC decodes, the label can only read Unknown signal. Watch the bars under the Demodulator and the FEC decoder, in the Signal chain box, and the Decoded video box.',
    do: 'Lower Link C/N, in the Simulation box, by 0.5 dB, to 6.5 dB.',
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
    what: 'Link C/N is back at 16 dB, and another uplink sends a DVB-S2 signal, the overlay, on your frequency. Overlay relative to carrier, in the Simulation box, reads −15 dB. The overlay’s picture is in the Overlay video (sent) box, and the pink line into the Satellite block, in the Signal chain box, is the overlay’s uplink. The satellite relays both, since a transponder cannot tell uplinks apart. The new Simulator truth box shows what real equipment cannot. There, the Es/(N+I) carrier row reads 12.4 dB. Es/(N+I) is Es/N0 with the overlay counted as noise, the C/(N+I) of the Interference Lab.',
    do: 'Raise Overlay relative to carrier, in the Simulation box, to −10 dB, and watch the Received IQ box.',
    ...fixed(['ratioDb'], overlayText,
      // The text says Locked, so the note shows until the carrier is Locked again, such as while re-acquiring after the overlay took the receiver.
      (v) => overlayIn(v) && v.rx.state === 'locked' && v.rx.source === 'carrier'),
    done: overlayIn,
    setup: O(-15),
    show: ['ratioDb', 'srcOverlay', 'key:overlayUp', 'esCarrier'],
    hide: ['blockNote'], // unnamed here, and above the rows step 4 names, whose last one ends 43 px above the fold at 1280 by 800
    introduces: ['overlay', 'es-n-i'],
    uses: ['interference', 'c-n-i', 'es-n0', 'modulated-interference', 'iq'],
  },
  {
    id: 'cliff',
    title: 'The overlay’s cliff',
    what: 'The new Es/(N+I) over time box plots the last seconds. Carrier, in green, follows the Es/(N+I) carrier row, and Overlay, in pink, the overlay’s Es/(N+I). The new MER row, in the Decoded video box, is the measured MER, as in the Link Budget Lab, and Measured MER, in grey, follows that row. Near the cliff the grey line runs above the green one, because MER measures each dot against the nearest cross, even a wrong one. The dashed line is the FEC threshold, the Needed to decode value, and step 10 explains the dotted line.',
    do: (v) => (!cn16(v) ? cnLine(v) : leftCarrier(v) ? takenLine(v) : `Raise ${OVERLAY} 0.5 dB at a time until the Receiver row, in the Decoded video box, no longer reads Locked or Marginal.`),
    after: (v) => (cn16(v) && leftCarrier(v) ? takenLine(v) : cliffFixed.after(v)),
    own: cliffFixed.own,
    done: cliffDone,
    setup: O(-10),
    show: ['history', 'mer'],
    hide: PLOT_UP,
    introduces: [],
    uses: ['lock-state', 'link-margin', 'ldpc', 'mer', 'overlay', 'es-n-i'],
  },
  {
    id: 'level',
    title: 'Service died, but the level barely moved',
    what: 'The overlay is 6.5 dB below the carrier, and the picture is gone. In the Monitoring position box, Total output vs normal reads +0.5 dB. Total output is what a level meter sees at a monitoring position, where an operator watches the downlink: the carrier and the overlay together. The alert line, at the bottom of the Monitoring position box, says the service is down. In the Simulator truth box, Real carrier vs normal reads −0.4 dB. The MER row, in the Monitoring position box, shows the Decoded video box’s MER beside the normal 16.0 dB.',
    do: (v) => (cn16(v) ? `Raise ${OVERLAY} until the Total output vs normal row, in the Monitoring position box, shows the alarm sign ⚠.` : cnLine(v)),
    after: levelAfter,
    setup: O(-6.5),
    done: (v) => v.m.levelAlarm && cn16(v),
    show: ['monLevel', 'monMer', 'monAlert', 'monCarrier'],
    hide: PLOT_UP,
    introduces: ['service-monitoring'],
    uses: ['compression', 'saturation', 'twta', 'power-robbing', 'mer'],
  },
  {
    id: 'harden',
    title: 'Harden the carrier',
    what: 'Overlay relative to carrier reads −3 dB. The Es/(N+I) carrier row, in the Simulator truth box, reads 2.7 dB, and the Receiver row, in the Decoded video box, reads Demod locked, FEC failing. A more robust MODCOD needs a lower Es/(N+I) to decode, as in the Interference Lab. The new MODCOD list, in the Simulation box, shows the need of each MODCOD in brackets.',
    do: hardenDo,
    after: hardenAfter,
    setup: O(-3),
    done: hardenDone,
    show: ['modcod'],
    hide: ['cnDb', ...PLOT_UP],
    introduces: [],
    uses: ['modcod', 'throughput', 'link-margin', 'es-n-i'],
  },
  {
    id: 'lost',
    title: 'Lost, and found again',
    what: 'MODCOD is back at 8PSK 2/3, and Overlay relative to carrier reads 0 dB. The new Es/(N+I) overlay row and the Es/(N+I) carrier row, in the Simulator truth box, both read −0.2 dB, so FEC decodes neither signal. Yet the Receiver row reads Demod locked, FEC failing, because in this model the PLHEADER keeps the demodulator locked until Es/(N+I) drops under −3.0 dB. The new Tracking row, Unknown signal now and None with no lock, is what a real receiver knows. The Signal being tracked row is the truth.',
    do: (v) => (!cn16(v) ? cnLine(v) : v.p.modcod !== SETUP_MODCOD ? modcodLine(v) : ['lost', 'searching', 'frameSync'].includes(v.rx.state) ? (v.paused ? SEARCHING_PAUSED : SEARCHING) : LOST_DO),
    after: lostAfter,
    setup: O(0),
    done: (v) => v.rx.source === 'overlay' && isTracking(v.rx) && v.p.modcod === SETUP_MODCOD && cn16(v) && v.p.ratioDb > 2.75, // +3 dB and up: the demodulator hold keeps a capture made at Link C/N 6 dB
    show: ['esOverlay', 'rxSource', 'trueSource', 'pause'],
    hide: PLOT_UP,
    introduces: ['acquisition'],
    uses: ['plheader', 'reacquisition', 'lock-state', 'iq'],
  },
  {
    id: 'capture',
    title: 'Capture',
    what: 'The receiver tracks the overlay, as step 8 ended, with Overlay relative to carrier at +3 dB. The Receiver row, in the Decoded video box, reads Demod locked, FEC failing, and the Tracking row reads Unknown signal. The new Service identity row, in the Monitoring position box, reads waiting for FEC, because the channel’s name and IDs travel inside the decoded stream.',
    do: (v) => (!cn16(v) ? cnLine(v) : v.p.modcod !== SETUP_MODCOD ? modcodLine(v) : 'Raise Overlay relative to carrier, in the Simulation box, to +10 dB, and watch the Decoded video box and the Service identity row.'),
    after: captureAfter,
    setup: O(3),
    done: (v) => v.rx.source === 'overlay' && isDecoding(v.rx) && v.p.modcod === SETUP_MODCOD && cn16(v),
    show: ['monId', 'key:taken'],
    hide: PLOT_UP,
    introduces: ['capture', 'service-identity'],
    uses: ['acquisition', 'overlay', 'modcod', 'transport-stream', 'symbol-rate'],
  },
  {
    id: 'hold',
    title: 'Why the demodulator stays on the overlay',
    what: 'The overlay is at +10 dB, and the receiver decodes the overlay, as at the end of step 9. This step lowers the overlay in two parts. Watch the two Es/(N+I) rows, in the Simulator truth box, and the Receiver row, in the Decoded video box. The dotted line in the Es/(N+I) over time box, at −1.5 dB, just under the 0 line, is the level the demodulator needs to acquire a signal.',
    do: holdDo,
    after: holdAfter,
    events: holdEvents,
    setup: O(10),
    done: (v, seen) => seen.has('hold') && seen.has('letGo') && v.rx.source === 'carrier' && cn16(v),
    show: [],
    hide: PLOT_UP,
    introduces: ['hysteresis'],
    uses: ['acquisition', 'reacquisition', 'lock-state', 'es-n-i'],
  },
  {
    id: 'auth',
    title: 'Defend the content',
    what: 'The overlay is back at +10 dB, so the overlay’s picture is on air, in the Decoded video box. Content authentication is a signature check: the channel’s owner signs the content, and the receiver shows only content whose signature passes. DVB-S2 does not do this by itself. ATSC 3.0, a US TV standard, signs the data that tells a receiver what is on air. The new Content signature row, in the Monitoring position box, reads off.',
    do: authDo,
    ...authFixed,
    setup: O(10),
    show: ['authOn', 'monAuth'],
    hide: PLOT_UP,
    introduces: ['content-authentication'],
    uses: ['capture', 'service-identity'],
  },
  {
    id: 'restore',
    title: 'Restore and report',
    what: 'The receiver still decodes the overlay, with Content authentication ticked. In the Monitoring position box, Service identity reads UNEXPECTED and Content signature reads FAILED, and the Decoded video box stays blocked, so viewers have no programme. Restoring the channel means the other uplink must stop or turn well down.',
    do: restoreDo,
    after: restoreAfter,
    setup: O(10, { authOn: true }),
    done: (v) => v.rx.source === 'carrier' && isDecoding(v.rx) && v.p.ratioDb < -14.75 && cn16(v),
    show: [],
    hide: PLOT_UP,
    tab: 'simulator',
    introduces: ['cid'],
    uses: ['service-identity', 'service-monitoring', 'reacquisition', 'geolocation', 'content-authentication'],
  },
];

// The page checks a step only once the receiver has stepped at the new settings (main.js `fresh`), so a paused learner who changed a control is told to resume.
const PAUSED = 'The simulation is paused, so the receiver has not answered your change yet. Press Resume, in the Simulation box, to let the receiver respond.';
for (const s of STEPS) { const own = s.do; s.do = (v) => (v.paused && v.stale ? PAUSED : part(own, v)); }
