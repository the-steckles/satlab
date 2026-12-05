// The Simulator's guided experiments. Each sets the overlay level, then explains the live receiver, and may end in a Try whose answer shows on screen.
// The Simulator applies the sets cumulatively and keeps the learner's other controls, so every Try names each control its answer depends on.
import { DEFAULTS, DEMOD_ACQUIRE_DB, DEMOD_HOLD_DB, isDecoding, isTracking, levels, MODCODS, monitor, settle, STATES, videoState } from './model.js';
import { num } from './readouts.js';
import { diff1 } from './steps.js';

const TRY = 'Try this yourself: ';
// Every control sits in the Simulation box, so the Try names that box unless the text already has.
const ask = (intro, q) => `${intro} ${TRY}${intro.includes('Simulation box') ? '' : 'in the Simulation box, '}${q}`;
const OVERLAY = 'Overlay relative to carrier';
// A level as the slider's readout shows it.
const at = (r) => `${r > 0 ? '+' : ''}${num(r)}`;
// A reading against the need, as the screen shows both, so the gap is what a learner can subtract.
const versus = (es, need) => { const d = diff1(es, need); return d === 0 ? `level with the ${num(need)} needed` : `${num(Math.abs(d))} ${d > 0 ? 'above' : 'below'} the ${num(need)} needed`; };
const RX = (rx) => `The Receiver row, in the Decoded video box, reads ${STATES[rx.state]}`;
const carrierLine = (l) => `Es/(N+I) carrier, in the Simulator truth box, reads ${num(l.carrierEs)}, ${versus(l.carrierEs, l.need)}.`;
// What the Decoded video box shows, for every receiver state.
function picture(rx, p) {
  const v = videoState(rx, p);
  if (v.mode === 'carrier') return `${RX(rx)}, and the carrier’s picture is ${v.errors > 0 ? 'showing errors' : 'clean'}.`;
  if (v.mode === 'overlay') return `${RX(rx)}, and the Decoded video box shows the overlay’s injected picture.`;
  if (v.mode === 'blocked') return `${RX(rx)}, and the overlay’s content is blocked.`;
  return `${RX(rx)}, and ${isDecoding(rx) ? 'the picture follows a moment later' : 'no picture is decoded'}.`;
}
// A reading at the level an experiment sets, so a learner's move never makes the text state a Try's answer.
const fixedAt = (ratioDb) => levels({ ...DEFAULTS, overlayOn: true, ratioDb });
// Es/(N+I) of the signal the receiver follows.
const tracked = (l, rx) => (rx.source === 'overlay' ? l.overlayEs : rx.source === 'carrier' ? l.carrierEs : -Infinity);

// Shown during the ramp, when the experiment no longer describes the screen.
export function rampCaption(rx, authOn) {
  const onOverlay = rx.source === 'overlay';
  if (rx.state === 'locked' || rx.state === 'degraded') {
    if (onOverlay) return authOn ? 'The receiver decodes the stronger signal, the overlay, but the overlay’s content failed authentication, so nothing is displayed. Viewers are still off air.' : 'Captured. The Received IQ plot is sharp again, but around the overlay, and the injected picture is on screen.';
    return rx.state === 'locked' ? 'The receiver follows the carrier. A second signal spreads the IQ dots, but FEC still corrects every error, so the picture stays clean.' : 'The margin is under 1 dB. The picture is still clean, but almost no margin is left.';
  }
  return {
    fecFail: 'The demodulator tracks the frame headers, but the errors are more than FEC can correct. The picture breaks up, freezes, then goes blank. Technicians call this state demod locked, FEC failing.',
    lost: 'The interference is now too strong for the demodulator to hold the frame headers and the phase. Without a phase reference every point spins around the centre, so the constellation smears into one large ring. A tone, by contrast, draws a small ring around each point.',
    searching: 'The receiver searches for frame headers to lock to, and no picture is decoded.',
    frameSync: 'The receiver found frame headers. Until FEC decodes the stream, the receiver cannot tell whose signal the receiver follows.',
    carrierLock: 'Carrier frequency and phase are recovered, so the constellation snaps back into points.',
    fecLock: 'FEC corrects the stream, so the stream’s service information can finally be read.',
  }[rx.state];
}

const AT16 = levels({ ...DEFAULTS, overlayOn: false });
const margin16 = (modcod) => num(diff1(AT16.carrierEs, MODCODS[modcod]));
const EVEN = fixedAt(0), TEN = fixedAt(10), FAIL = fixedAt(-6.5);

export const LESSONS = [
  {
    title: 'A healthy broadcast', show: ['chainBox', 'controlBox', 'videoRow', 'esNeed', 'rxState'], set: { overlayOn: false, ratioDb: -25, authOn: false },
    text: ({ l }) => ask(`Click a Signal chain block for a note. The video, Received IQ and Es/(N+I) over time boxes show pictures, symbols and history, and the Simulation box the controls, Ramp up, Ramp down, Pause and Reset lab. The Monitoring position box shows what an operator knows, such as Needed to decode, ${num(l.need)}, and the Simulator truth box the rest, such as Es/(N+I) carrier, ${num(l.carrierEs)}. This lab sets C/N directly, so numbers differ from Link Budget.`,
      'with Overlay signal present unticked and MODCOD 8PSK 2/3, what lowest Link C/N keeps the Receiver row, in the Decoded video box, at Locked?'),
    introduces: [], uses: ['carrier', 'modcod', 'es-n0', 'cn', 'fec', 'lock-state', 'iq', 'link-budget'],
  },
  {
    title: 'Denser constellations', show: ['iq', 'modcod', 'esNeed', 'rxState'], set: { overlayOn: false, ratioDb: -25 },
    text: ({ p }) => ask(`In the Received IQ box each dot is a symbol, and each white cross a point ${p.modcod} may send. A denser MODCOD packs the crosses closer, so Needed to decode, in the Monitoring position box, rises. With Link C/N, in the Simulation box, at 16 dB and no overlay, Es/(N+I) carrier, in the Simulator truth box, reads ${num(AT16.carrierEs)}, so 16APSK 3/4 keeps ${margin16('16APSK 3/4')} over the ${num(MODCODS['16APSK 3/4'])} needed, and 32APSK 3/4 ${margin16('32APSK 3/4')} over ${num(MODCODS['32APSK 3/4'])}.`,
      'with Overlay signal present unticked and Link C/N at 12 dB, what is the densest MODCOD at which the Receiver row, in the Decoded video box, reads Locked?'),
    introduces: [], uses: ['constellation', 'modcod', 'iq', 'es-n0', 'link-margin', 'lock-state'],
  },
  {
    title: 'A second signal appears', show: ['ratioDb', 'esCarrier', 'esNeed', 'iq'], set: { overlayOn: true, ratioDb: -15 },
    see: { href: '/interference/?tab=experiments&lesson=2', text: 'Review how interference adds to noise: Interference Lab' },
    text: ({ l, p }) => ask(`This is Learn step 4 again. ${p.overlayOn ? `${OVERLAY}, in the Simulation box, reads ${at(p.ratioDb)}. ${carrierLine(l)}` : 'Overlay signal present, in the Simulation box, is unticked, so no overlay reaches the receiver.'} On a separate symbol clock, the overlay spreads each point in the Received IQ box into a round cloud, as noise does, not a tone’s ring.`,
      `with Overlay signal present ticked, at Link C/N 16 dB on 8PSK 2/3, watch the failure with Ramp up, then find with the slider the highest ${OVERLAY} at which the carrier still decodes. What level is that?`),
    introduces: [], uses: ['overlay', 'es-n-i', 'interference', 'modulated-interference', 'iq', 'cw', 'link-margin'],
  },
  {
    title: 'Near the cliff', show: ['ratioDb', 'esCarrier', 'modcod', 'rxState'], set: { overlayOn: true, ratioDb: -8 },
    text: ({ l, p, rx }) => ask(`This is Learn step 5 again. ${p.overlayOn ? `${OVERLAY}, in the Simulation box, reads ${at(p.ratioDb)}. ` : ''}${carrierLine(l)} ${picture(rx, p)} LDPC and BCH correct nearly every error above threshold, then fail within a few tenths of a dB.`,
      `with Overlay signal present ticked, at Link C/N 16 dB on 16APSK 3/4, what is the strongest ${OVERLAY} at which the carrier still decodes?`),
    introduces: [], uses: ['overlay', 'es-n-i', 'link-margin', 'lock-state', 'modcod', 'ldpc'],
  },
  {
    title: 'Demod locked, FEC failing', show: ['rxState', 'esCarrier', 'mer', 'iq', 'ratioDb'], set: { overlayOn: true, ratioDb: -6.5 },
    see: { href: '/troubleshoot/?lesson=6', text: 'Practice this fault: Field Troubleshooter' },
    text: ({ l, rx }) => ask(`${carrierLine(l)} ${rx.state === 'fecFail' ? `${RX(rx)}: the robust PLHEADER holds lock, but FEC fails. The MER row, in the same box, can read too high, as MER scores each symbol on the nearest, often wrong, cross. RF is present, but poor.` : `${RX(rx)}, not Demod locked, FEC failing.`}`,
      `with Overlay signal present ticked, at Link C/N 16 dB on 8PSK 2/3, raise ${OVERLAY} step by step from −6.5 dB. At what level does the Receiver row leave Demod locked, FEC failing?`),
    introduces: [], uses: ['lock-state', 'plheader', 'mer', 'es-n-i', 'fec'],
  },
  {
    title: 'Service died, but the level barely moved', show: ['monLevel', 'monMer', 'monCarrier', 'cnDb', 'overlayOn'], set: { overlayOn: true, ratioDb: -6.5 },
    text: ({ rx }) => ask(`This is Learn step 6 again. With the overlay at −6.5 dB, Total output vs normal, in the Monitoring position box, reads +${FAIL.totalDb.toFixed(1)} dB, and Real carrier vs normal, in the Simulator truth box, ${num(FAIL.carrierDb)}. The TWTA compresses the added power. ${RX(rx)}, so the service ${isDecoding(rx) ? 'still decodes' : 'is down'}. A monitor must watch MER, not only the level.`,
      'with Overlay signal present unticked and MODCOD 8PSK 2/3, set Link C/N to 6.5 dB, a fade that takes the same service down. What does Total output vs normal read?'),
    introduces: [], uses: ['service-monitoring', 'compression', 'saturation', 'twta', 'mer', 'cn'],
  },
  {
    title: 'Neither signal decodes', show: ['esCarrier', 'esOverlay', 'rxState', 'iq', 'cnDb'], set: { overlayOn: true, ratioDb: 0 },
    text: ({ l, rx }) => {
      const es = tracked(l, rx);
      const hold = `${RX(rx)}, not Lost: the PLHEADER holds to ${num(DEMOD_HOLD_DB)}.`;
      // Held: the tracked signal is under the acquire level, so a receiver switched on now could not take the tracked signal.
      const now = rx.state === 'fecFail' && es >= DEMOD_ACQUIRE_DB ? `${hold} A receiver switched on now would lock too, so this is not yet hysteresis, which experiment 9 shows.`
        : rx.state === 'fecFail' && es >= DEMOD_HOLD_DB ? `${hold} Es/(N+I) ${rx.source} reads ${num(es)}, under the ${num(DEMOD_ACQUIRE_DB)} to acquire: hysteresis alone holds the ${rx.source} (experiment 9).`
        : isTracking(rx) ? `${RX(rx)}.` : `${RX(rx)}. Without a phase lock the dots in the Received IQ box smear into one large ring.`;
      return ask(`This is Learn step 8’s start. With the overlay at 0 dB and Link C/N, in the Simulation box, at 16 dB, Es/(N+I) carrier and Es/(N+I) overlay, in the Simulator truth box, read ${num(EVEN.carrierEs)}, against the ${num(l.need)} needed. ${now}`,
        `with Overlay signal present ticked and ${OVERLAY} at 0 dB, raise Link C/N to 20 dB. What does Es/(N+I) carrier read?`);
    },
    introduces: [], uses: ['es-n-i', 'plheader', 'lock-state', 'iq', 'cw', 'hysteresis', 'acquisition'],
  },
  {
    title: 'Capture', show: ['esOverlay', 'rxState', 'rxSource', 'monId', 'iq', 'decoded'], set: { overlayOn: true, ratioDb: 10 },
    text: ({ l, p, rx }) => {
      const onOverlay = rx.source === 'overlay', mode = videoState(rx, p).mode, named = onOverlay && isDecoding(rx);
      const shown = mode === 'overlay' ? 'the Decoded video box shows the injected picture' : mode === 'blocked' ? 'authentication blocks the injected picture' : 'the injected picture follows';
      const now = named ? `The receiver acquired the overlay by frame sync, carrier lock and FEC lock, so ${shown}, and Service identity, in the Monitoring position box, reads UNEXPECTED.`
        : onOverlay && rx.state === 'fecFail' ? 'The receiver tracks the overlay’s headers, but FEC cannot decode the overlay, so the outcome is denied service.'
        : onOverlay && rx.state === 'carrierLock' ? 'The receiver has the overlay’s phase, and FEC has not decided yet.' : `${RX(rx)}, and the receiver does not decode the overlay.`;
      return ask(`${p.overlayOn ? `Es/(N+I) overlay, in the Simulator truth box, reads ${num(l.overlayEs)}, ${versus(l.overlayEs, l.need)}.` : 'Overlay signal present, in the Simulation box, is unticked, so no overlay can capture the receiver.'} ${now} DVB-S2 alone does not prove the sender. Ramp up${p.overlayOn ? ', in the Simulation box,' : ''} shows each state.`,
        `with Overlay signal present ticked, at Link C/N 16 dB on 8PSK 2/3, lower ${OVERLAY} step by step from +10 dB. At what level does Service identity${named ? '' : ', in the Monitoring position box,'} stop reading UNEXPECTED?`);
    },
    introduces: [], uses: ['capture', 'acquisition', 'service-identity', 'overlay', 'iq'],
  },
  {
    title: 'Why the demod stays on it', show: ['rxSource', 'trueSource', 'esCarrier', 'esOverlay', 'history'], set: { overlayOn: true, ratioDb: -2.5 }, only: { modcod: '8PSK 2/3', cnDb: 16 }, peakDb: 12,
    see: { href: '/interference/?tab=experiments&lesson=6', text: 'See what reacquisition time costs: Interference Lab' },
    text: ({ l, rx }) => {
      const es = tracked(l, rx), other = rx.source === 'overlay' ? 'carrier' : 'overlay', otherEs = other === 'overlay' ? l.overlayEs : l.carrierEs;
      const limits = `Holding takes ${num(DEMOD_HOLD_DB)} and acquiring ${num(DEMOD_ACQUIRE_DB)}, the dotted line in the Es/(N+I) over time box.`;
      // Held: the tracked signal sits between the hold and acquire levels, so a receiver switched on now could not take the tracked signal.
      const now = isTracking(rx) && es >= DEMOD_HOLD_DB && es < DEMOD_ACQUIRE_DB
        ? `In the Simulator truth box, Es/(N+I) ${rx.source} reads ${num(es)}, Es/(N+I) ${other} ${num(otherEs)}, Signal being tracked ${rx.source === 'overlay' ? 'Overlay' : 'Carrier'}. ${limits} Only history holds the ${rx.source}: hysteresis. A receiver switched on now would ${otherEs >= DEMOD_ACQUIRE_DB ? `take the ${other}` : 'find no signal'}.`
        : `Hysteresis shows while a tracked signal sits between ${num(DEMOD_HOLD_DB)} and ${num(DEMOD_ACQUIRE_DB)}. ${limits} ${!isTracking(rx) ? 'The Tracking row, in the Decoded video box, reads None.' : Number.isFinite(es) ? `Es/(N+I) ${rx.source}, in the Simulator truth box, reads ${num(es)}, outside that window.` : 'Overlay signal present, in the Simulation box, is unticked, so the tracked overlay is gone.'}`;
      return ask(`This is Learn step 10 again. ${now}`,
        `with Overlay signal present ticked, at Link C/N 16 dB on 8PSK 2/3, lower ${OVERLAY} step by step from the start at −2.5 dB. At what level does the Receiver row, in the Decoded video box, first read Lost?`);
    },
    introduces: [], uses: ['hysteresis', 'acquisition', 'reacquisition', 'es-n-i', 'lock-state'],
  },
  {
    title: 'What monitoring sees', show: ['monLevel', 'monCarrier', 'monMer', 'monId', 'monAlert'], set: { overlayOn: true, ratioDb: 10 },
    text: ({ p, rx }) => {
      const id = monitor(p, rx).serviceId;
      return ask(`At +10 dB, Total output vs normal, in the Monitoring position box, reads +${TEN.totalDb.toFixed(1)} dB ⚠, as the TWTA compresses. Real carrier vs normal reads ${num(TEN.carrierDb)} in the Simulator truth box, which a real monitor cannot see. The Monitoring position box alarms on MER too, and Service identity there reads ${isDecoding(rx) ? `${id}, which is evidence, not proof` : id}. A carrier ID (CID) helps only with cooperating carriers.`,
        `with Overlay signal present ticked, lower ${OVERLAY} step by step from +10 dB. What does Total output vs normal read at the first level without ⚠?`);
    },
    introduces: [], uses: ['service-monitoring', 'service-identity', 'cid', 'compression', 'twta', 'mer'],
  },
  {
    title: 'Defense: authenticate content', show: ['authOn', 'monAuth', 'decoded', 'monId'], set: { overlayOn: true, ratioDb: 10, authOn: true },
    text: ({ p, rx }) => {
      const now = {
        off: 'Content signature, in the Monitoring position box, reads off.',
        FAILED: 'Content signature, in the Monitoring position box, reads FAILED: viewers stay off air.',
        verified: 'Content signature, in the Monitoring position box, reads verified: the content passes.',
        waiting: 'Content signature, in the Monitoring position box, reads waiting, as no stream decodes.',
      }[monitor(p, rx).authResult];
      return ask(`${now} Encryption alone does not prove origin (Learn step 11). Authentication cannot protect availability, the RF link, fail-open receivers or compromised keys. Geolocation finds uplinks. Unauthorized transmission to a satellite is illegal.`,
        `with Overlay signal present and Content authentication ticked, at Link C/N 16 dB on 8PSK 2/3, set ${OVERLAY} to −15 dB. Once Content signature verifies, what does Service identity, in the Monitoring position box, read?`);
    },
    introduces: [], uses: ['content-authentication', 'capture', 'service-identity', 'geolocation'],
  },
];

// What applyLesson reaches with no learner input: every set from the first experiment to k, then experiment k's own MODCOD and C/N.
export const lessonParams = (k) => Object.assign({ ...DEFAULTS }, ...LESSONS.slice(0, k + 1).map((l) => l.set), LESSONS[k].only);
export const lessonRx = (k) => settle(lessonParams(k), LESSONS[k].peakDb);
