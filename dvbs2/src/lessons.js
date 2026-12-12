// The Simulator's guided experiments. Each sets the overlay level. Its card explains the live receiver, then asks a Try whose answer shows on screen.
// show lists the rows (rownames.js) an experiment's text may point at.
// Every experiment opens at Link C/N 16 dB on 8PSK 2/3, so the readings the text quotes hold at the start. Every Try still names each control its answer depends on, because the learner can change any of them.
import { DEFAULTS, DEMOD_ACQUIRE_DB, DEMOD_HOLD_DB, isDecoding, isTracking, levels, MODCODS, monitor, settle, STATES, videoState } from './model.js';
import { num } from './readouts.js';
import { diff1 } from './steps.js';
import { part } from '../../lib/learn.js';

const TRY = 'Try this yourself: ';
// What's happening and the Do. The Do is the Try's question q, then any sentence for afterwards.
// Every control sits in the Simulation box, so the Try names that box unless What's happening already has.
const tryIt = (what, q, afterwards = () => '') => ({
  what,
  do: (c) => `${TRY}${what(c).includes('Simulation box') ? '' : 'in the Simulation box, '}${part(q, c)}${afterwards(c)}`,
});
const OVERLAY = 'Overlay relative to carrier';
// A level as the slider's readout shows it.
const at = (r) => `${r > 0 ? '+' : ''}${num(r)}`;
// A reading against the need, as the screen shows both, so the gap is what a learner can subtract.
const versus = (es, need) => { const d = diff1(es, need); return d === 0 ? `${es < need ? 'just under' : 'level with'} the ${num(need)} needed` : `${num(Math.abs(d))} ${d > 0 ? 'above' : 'below'} the ${num(need)} needed`; };
const RX = (rx) => `The Receiver row, in the Decoded video box, reads ${STATES[rx.state]}`;
const carrierLine = (l) => `Es/(N+I) carrier, in the Simulator truth box, reads ${num(l.carrierEs)}, ${versus(l.carrierEs, l.need)}.`;
// What the Decoded video box shows, for every receiver state.
function picture(rx, p) {
  const v = videoState(rx, p);
  if (v.mode === 'carrier') return `${RX(rx)}, and the carrier’s picture is ${v.errors > 0 ? 'showing errors' : 'clean'}.`;
  if (v.mode === 'overlay') return `${RX(rx)}, and the Decoded video box shows the overlay’s picture.`;
  if (v.mode === 'blocked') return `${RX(rx)}, and the overlay’s content is blocked.`;
  return `${RX(rx)}, and ${isDecoding(rx) ? 'the picture follows a moment later' : 'no picture is decoded'}.`;
}
// A reading at the level an experiment sets, so a learner's move never makes the text state a Try's answer.
const fixedAt = (ratioDb) => levels({ ...DEFAULTS, overlayOn: true, ratioDb });
// Es/(N+I) of the signal the receiver follows.
const tracked = (l, rx) => (rx.source === 'overlay' ? l.overlayEs : rx.source === 'carrier' ? l.carrierEs : -Infinity);
// Held: the tracked signal sits between the hold and acquire levels, so a receiver switched on now could not take the tracked signal.
const isHeld = ({ l, rx }) => isTracking(rx) && tracked(l, rx) >= DEMOD_HOLD_DB && tracked(l, rx) < DEMOD_ACQUIRE_DB;

// Shown during the ramp, when the experiment no longer describes the screen. RAMP_SHOW is the captions' show list.
export const RAMP_SHOW = ['iq'];
export function rampCaption(rx, authOn) {
  const onOverlay = rx.source === 'overlay';
  if (rx.state === 'locked' || rx.state === 'degraded') {
    if (onOverlay) return authOn ? 'The receiver decodes the stronger signal, the overlay, but the overlay’s content failed authentication, so nothing is displayed. Viewers still have no programme.' : 'Captured. The receiver now follows the overlay, so the Received IQ plot is drawn around the overlay’s crosses, with the carrier as the spread. The overlay’s picture is on screen.';
    return rx.state === 'locked' ? 'The receiver follows the carrier. A second signal spreads the IQ dots, but FEC still corrects every error, so the picture stays clean.' : 'The margin is under 1 dB. The picture is still clean, but almost no margin is left.';
  }
  return {
    fecFail: 'The demodulator tracks the frame headers, but the errors are more than FEC can correct. Any picture still showing breaks up, freezes, then goes blank. Technicians call this state demod locked, FEC failing.',
    lost: 'The interference is now too strong for the demodulator to hold the frame headers and the phase. The label in the Received IQ box reads No phase lock. The dots already covered the plot, so only the label shows the lost phase.',
    searching: 'The receiver searches for frame headers to lock to, and no picture is decoded.',
    frameSync: 'The receiver found frame headers. Until FEC decodes the stream, nothing tells whose signal is being followed.',
    carrierLock: 'Carrier frequency and phase are recovered, so the label in the Received IQ box changes from No phase lock to Unknown signal.',
    fecLock: 'FEC corrects the stream, so the stream’s service information can finally be read.',
  }[rx.state];
}

const AT16 = levels({ ...DEFAULTS, overlayOn: false });
const margin16 = (modcod) => num(diff1(AT16.carrierEs, MODCODS[modcod]));
const EVEN = fixedAt(0), TEN = fixedAt(10), FAIL = fixedAt(-6.5);

export const LESSONS = [
  {
    title: 'A healthy broadcast', show: ['chainBox', 'monBox', 'esNeed', 'truthBox', 'esCarrier', 'controlBox', 'overlayOn', 'ramp', 'ratioDb', 'rampDown', 'restart', 'modcod', 'cnDb', 'rxState', 'decoded'], set: { overlayOn: false, ratioDb: -25, authOn: false, cnDb: 16, modcod: '8PSK 2/3' },
    ...tryIt(({ l }) => `Click a Signal chain block for a note. The Monitoring position box shows what an operator knows, such as Needed to decode, ${num(l.need)}. The Simulator truth box shows the rest, such as Es/(N+I) carrier, ${num(l.carrierEs)}. In the Simulation box, Overlay signal present adds the overlay. Ramp up sweeps ${OVERLAY} to +12 dB, Ramp down to −25 dB. Ramp captions replace this text until that slider moves. Reset lab returns here.`,
      'with Overlay signal present unticked and MODCOD 8PSK 2/3, what is the lowest Link C/N at which the Receiver row, in the Decoded video box, reads Locked?'),
    introduces: [], uses: ['carrier', 'modcod', 'es-n0', 'cn', 'fec', 'lock-state', 'iq'],
  },
  {
    title: 'Denser constellations', show: ['iq', 'esNeed', 'monBox', 'cnDb', 'controlBox', 'esCarrier', 'truthBox', 'overlayOn', 'modcod', 'rxState', 'decoded'], set: { overlayOn: false, ratioDb: -25 },
    ...tryIt(({ p }) => `In the Received IQ box each dot is a symbol, and each white cross a point ${p.modcod} may send. A denser MODCOD packs the crosses closer, and a higher code rate leaves FEC less redundancy, so Needed to decode, in the Monitoring position box, rises. At Link C/N 16 dB, in the Simulation box, with no overlay, Es/(N+I) carrier, in the Simulator truth box, reads ${num(AT16.carrierEs)}, so 16APSK 3/4 has ${margin16('16APSK 3/4')} of margin over the ${num(MODCODS['16APSK 3/4'])} needed.`,
      'with Overlay signal present unticked and Link C/N at 12 dB, what is the densest MODCOD at which the Receiver row, in the Decoded video box, reads Locked?'),
    introduces: [], uses: ['constellation', 'modcod', 'iq', 'es-n0', 'link-margin', 'lock-state'],
  },
  {
    title: 'A second signal appears', show: ['ratioDb', 'controlBox', 'esCarrier', 'truthBox', 'overlayOn', 'cnDb', 'iq'], set: { overlayOn: true, ratioDb: -15 },
    see: { href: '/interference/?tab=experiments&lesson=2', text: 'Review how interference adds to noise: Interference Lab' },
    ...tryIt(({ l, p }) => `This is Learn step 4 again. ${p.overlayOn ? `${OVERLAY}, in the Simulation box, reads ${at(p.ratioDb)}. ${carrierLine(l)}` : 'Overlay signal present, in the Simulation box, is unticked, so no overlay reaches the receiver.'}`,
      `with Overlay signal present ticked, at Link C/N 16 dB on 8PSK 2/3, raise ${OVERLAY} step by step from −15 dB. What is the highest level at which the carrier still decodes, Marginal included?`),
    after: () => 'The overlay’s symbols do not line up with the carrier’s, so in the Received IQ box the dots round each cross spread out, then merge into one thick band, not a tone’s rings.',
    introduces: [], uses: ['overlay', 'es-n-i', 'interference', 'modulated-interference', 'iq', 'cw', 'link-margin'],
  },
  {
    title: 'Near the cliff', show: ['ratioDb', 'controlBox', 'esCarrier', 'truthBox', 'rxState', 'decoded', 'overlayOn', 'cnDb'], set: { overlayOn: true, ratioDb: -8 },
    ...tryIt(({ l, p, rx }) => `This is Learn step 5 again. ${p.overlayOn ? `${OVERLAY}, in the Simulation box, reads ${at(p.ratioDb)}. ` : ''}${carrierLine(l)} ${picture(rx, p)} LDPC and BCH fix nearly every error above threshold, then fail within tenths of a dB.`,
      `with Overlay signal present ticked, at Link C/N 16 dB on 16APSK 3/4, lower ${OVERLAY} step by step from −8 dB. At what level does the carrier first decode, Marginal included?`),
    introduces: [], uses: ['overlay', 'es-n-i', 'link-margin', 'lock-state', 'modcod', 'ldpc'],
  },
  {
    title: 'Demod locked, FEC failing', show: ['esCarrier', 'truthBox', 'rxState', 'decoded', 'mer', 'controlBox', 'overlayOn', 'cnDb', 'ratioDb', 'trueSource', 'esOverlay'], set: { overlayOn: true, ratioDb: -6.5 },
    see: { href: '/troubleshoot/?tab=tickets&lesson=6', text: 'Practice this fault: Field Troubleshooter' },
    ...tryIt(({ l, rx }) => `${rx.source === 'overlay' ? `The receiver now follows the overlay. Es/(N+I) overlay, in the Simulator truth box, reads ${num(l.overlayEs)}, ${versus(l.overlayEs, l.need)}.` : carrierLine(l)} ${rx.state === 'fecFail' ? `${RX(rx)}: the PLHEADER lock holds.${rx.source === 'carrier' ? ' The MER row, in the same box, reads above Es/(N+I) carrier, as MER measures from the nearest cross, even a wrong one.' : ''}` : `${RX(rx)}, not Demod locked, FEC failing.`}`,
      `with Overlay signal present ticked, at Link C/N 16 dB on 8PSK 2/3, raise ${OVERLAY} step by step from −6.5 dB, waiting 3 s at each level. At what level does Signal being tracked, in the Simulator truth box, change to Overlay?`,
      ({ rx }) => (rx.source === 'overlay' ? ' To repeat the Try, press Back, then Next.' : '')),
    introduces: [], uses: ['lock-state', 'plheader', 'mer', 'es-n-i', 'fec'],
  },
  {
    title: 'Service died, but the level barely moved', show: ['monLevel', 'monBox', 'monCarrier', 'truthBox', 'rxState', 'decoded', 'controlBox', 'overlayOn', 'modcod', 'cnDb'], set: { overlayOn: true, ratioDb: -6.5 },
    ...tryIt(({ rx }) => `In Learn step 6, with the overlay at −6.5 dB, Total output vs normal, in the Monitoring position box, read +${FAIL.totalDb.toFixed(1)} dB. Real carrier vs normal, in the Simulator truth box, read ${num(FAIL.carrierDb)}. The TWTA compresses the added power. ${RX(rx)}, so the service ${isDecoding(rx) ? 'still decodes' : 'is down'}. A monitoring position must watch MER, not only the level.`,
      'with Overlay signal present unticked and MODCOD 8PSK 2/3, set Link C/N to 6.5 dB: a noisier receive site takes the same service down. What does Total output vs normal read?'),
    introduces: [], uses: ['service-monitoring', 'compression', 'saturation', 'twta', 'mer', 'cn'],
  },
  {
    title: 'Neither signal decodes', show: ['esCarrier', 'esOverlay', 'truthBox', 'rxState', 'decoded', 'controlBox', 'overlayOn', 'ratioDb', 'cnDb', 'iq'], set: { overlayOn: true, ratioDb: 0 },
    ...tryIt(({ l, rx }) => {
      const es = tracked(l, rx);
      const hold = `${RX(rx)}, not Lost: lock holds down to ${num(DEMOD_HOLD_DB)}.`, fresh = l.overlayEs > l.carrierEs ? 'overlay' : 'carrier'; // fresh: the signal a searching receiver takes. stepReceiver breaks a tie to the carrier, which the screen cannot show, so equal rows get their own sentence.
      // Held: the tracked signal is under the acquire level, so a receiver switched on now could not take the tracked signal.
      const now = rx.state === 'fecFail' && es >= DEMOD_ACQUIRE_DB ? `${hold} ${num(l.overlayEs) === num(l.carrierEs) ? `Both rows match, above the ${num(DEMOD_ACQUIRE_DB)} needed to acquire, so a receiver switched on now could take either. The earlier lock, not hysteresis, keeps the ${rx.source}` : `Es/(N+I) ${rx.source} is above the ${num(DEMOD_ACQUIRE_DB)} needed to acquire, ${fresh === rx.source ? `so a receiver switched on now would also take the ${rx.source}, and hysteresis plays no part` : `yet a receiver switched on now would take the ${fresh}. Only the earlier lock holds the ${rx.source}`}`} (experiment 9).`
        : rx.state === 'fecFail' && es >= DEMOD_HOLD_DB ? `${hold} Es/(N+I) ${rx.source} reads ${num(es)}, under the ${num(DEMOD_ACQUIRE_DB)} needed to acquire: hysteresis alone holds the ${rx.source} (experiment 9).`
        : isTracking(rx) ? `${RX(rx)}.` : `${RX(rx)}, and the label in the Received IQ box reads No phase lock.`;
      return `At the start of Learn step 8, Es/(N+I) carrier and Es/(N+I) overlay, in the Simulator truth box, read ${num(EVEN.carrierEs)}, against the ${num(l.need)} needed. ${now}`;
    }, `with Overlay signal present ticked and ${OVERLAY} at 0 dB, raise Link C/N to 20 dB. What does Es/(N+I) carrier read?`),
    introduces: [], uses: ['es-n-i', 'lock-state', 'iq', 'cw', 'hysteresis', 'acquisition'],
  },
  {
    title: 'Capture', show: ['esOverlay', 'truthBox', 'decoded', 'monId', 'monBox', 'controlBox', 'overlayOn', 'cnDb', 'ratioDb', 'ramp', 'rxState'], set: { overlayOn: true, ratioDb: 10 },
    ...tryIt(({ l, p, rx }) => {
      const onOverlay = rx.source === 'overlay', mode = videoState(rx, p).mode;
      const shown = mode === 'overlay' ? 'the Decoded video box shows the overlay’s picture' : mode === 'blocked' ? 'authentication blocks the overlay’s picture' : 'the overlay’s picture follows';
      const now = onOverlay && isDecoding(rx) ? `Captured: ${shown}, and Service identity, in the Monitoring position box, reads UNEXPECTED. DVB-S2 alone cannot prove the sender.`
        : onOverlay && rx.state === 'fecFail' ? 'The receiver tracks the overlay’s headers, but FEC cannot decode the overlay, so the outcome is denied service.'
        : onOverlay && rx.state === 'carrierLock' ? 'The receiver has the overlay’s phase, and FEC has not decided yet.' : `${RX(rx)}, and the receiver does not decode the overlay.`;
      return `${p.overlayOn ? `Es/(N+I) overlay, in the Simulator truth box, reads ${num(l.overlayEs)}, ${versus(l.overlayEs, l.need)}.` : 'Overlay signal present, in the Simulation box, is unticked.'} ${now}`;
    }, ({ rx }) => `with Overlay signal present ticked, at Link C/N 16 dB on 8PSK 2/3, lower ${OVERLAY} step by step from +10 dB. At what level does Service identity${rx.source === 'overlay' && isDecoding(rx) ? '' : ', in the Monitoring position box,'} stop reading UNEXPECTED?`,
    () => ` Afterwards, set ${OVERLAY} to +12 dB and press Ramp up to replay all states.`),
    introduces: [], uses: ['capture', 'acquisition', 'service-identity', 'overlay', 'iq'],
  },
  {
    title: 'Why the demodulator stays on the overlay', show: ['truthBox', 'esOverlay', 'esCarrier', 'trueSource', 'legend:acquire', 'history', 'controlBox', 'overlayOn', 'cnDb', 'ratioDb', 'rxSource', 'decoded'], set: { overlayOn: true, ratioDb: -2.5 }, peakDb: 12,
    see: { href: '/interference/?tab=experiments&lesson=6', text: 'See what reacquisition time costs: Interference Lab' },
    ...tryIt(({ l, rx }) => {
      const es = tracked(l, rx), other = rx.source === 'overlay' ? 'carrier' : 'overlay', otherEs = other === 'overlay' ? l.overlayEs : l.carrierEs;
      const limits = `Lock holds down to ${num(DEMOD_HOLD_DB)}. Acquiring needs ${num(DEMOD_ACQUIRE_DB)}, the dotted line in the Es/(N+I) over time box.`;
      return isHeld({ l, rx })
        ? `In the Simulator truth box, Es/(N+I) ${rx.source} reads ${num(es)}, Es/(N+I) ${other} ${num(otherEs)}, and Signal being tracked reads ${rx.source === 'overlay' ? 'Overlay' : 'Carrier'}. ${limits} Only the earlier lock holds the ${rx.source}, which is hysteresis. A receiver switched on now would ${otherEs >= DEMOD_ACQUIRE_DB ? `take the ${other}` : 'find no signal'}.`
        : `${limits} Hysteresis shows while a tracked signal sits between the two. ${!isTracking(rx) ? 'The Tracking row, in the Decoded video box, reads None.' : Number.isFinite(es) ? `Es/(N+I) ${rx.source}, in the Simulator truth box, reads ${num(es)}, outside that window${es < l.need ? `, and under the ${num(l.need)} needed, so the service stays down` : ''}.` :'Overlay signal present, in the Simulation box, is unticked, so the tracked overlay is gone.'}`;
    }, (c) => `with Overlay signal present ticked, at Link C/N 16 dB on 8PSK 2/3, lower ${OVERLAY} step by step from −2.5 dB, waiting 3 s at each level. At what level does Signal being tracked${isHeld(c) ? '' : ', in the Simulator truth box,'} change to Carrier?`),
    introduces: [], uses: ['hysteresis', 'acquisition', 'reacquisition', 'es-n-i', 'lock-state'],
  },
  {
    title: 'What monitoring sees', show: ['monLevel', 'monBox', 'monCarrier', 'truthBox', 'monId', 'controlBox', 'overlayOn', 'ratioDb'], set: { overlayOn: true, ratioDb: 10 },
    ...tryIt(({ p, rx }) => {
      const id = monitor(p, rx).serviceId;
      return `At +10 dB, Total output vs normal, in the Monitoring position box, reads only +${TEN.totalDb.toFixed(1)} dB ⚠, as the TWTA compresses, and Real carrier vs normal, in the Simulator truth box, ${num(TEN.carrierDb)}, unseen by real monitoring. Service identity, in the Monitoring position box, reads ${!isDecoding(rx) ? id : rx.source === 'overlay' ? `${id}. Even SATLAB-1 / CH 1 would be evidence, not proof` : `${id}, which is evidence, not proof`}. A carrier ID (CID) helps only with cooperating carriers.`;
    }, `with Overlay signal present ticked, set ${OVERLAY} to 0 dB, then lower that slider. What does Total output vs normal read at the first level without ⚠?`),
    introduces: [], uses: ['service-monitoring', 'service-identity', 'cid', 'compression', 'twta', 'mer'],
  },
  {
    title: 'Defense: authenticate content', show: ['monAuth', 'monBox', 'controlBox', 'overlayOn', 'authOn', 'cnDb', 'ratioDb', 'monId'], set: { overlayOn: true, ratioDb: 10, authOn: true },
    ...tryIt(({ p, rx }) => {
      const now = {
        off: 'Content signature, in the Monitoring position box, reads off.',
        FAILED: 'Content signature, in the Monitoring position box, reads FAILED: viewers get no programme.',
        verified: 'Content signature, in the Monitoring position box, reads verified: the content passes.',
        waiting: 'Content signature, in the Monitoring position box, reads waiting: no stream decodes.',
      }[monitor(p, rx).authResult];
      return `${now} A content signature protects the content, not the link: the service returns only when the other uplink stops or is turned well down. Satellite operators can geolocate that uplink. Unauthorized transmission to satellites is illegal.`;
    }, `with Overlay signal present and Content authentication ticked, at Link C/N 16 dB on 8PSK 2/3, set ${OVERLAY} to −15 dB. Once Content signature verifies, what does Service identity, in the Monitoring position box, read?`),
    introduces: [], uses: ['content-authentication', 'capture', 'service-identity', 'geolocation'],
  },
];

// What applyLesson reaches with no learner input: every set from the first experiment to k.
export const lessonParams = (k) => Object.assign({ ...DEFAULTS }, ...LESSONS.slice(0, k + 1).map((l) => l.set));
export const lessonRx = (k) => settle(lessonParams(k), LESSONS[k].peakDb);
