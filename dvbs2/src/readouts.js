// The block colours, the Tracking row, the IQ label and the alert line as pure text, so tests can read them without a page.
import { isDecoding, isTracking, levels, monitor, videoState } from './model.js';

export const num = (v, unit = 'dB') => (Number.isFinite(v) ? `${v.toFixed(1).replace('-', '−')} ${unit}` : '–');

// [id, zone, name, note] for each block of the signal chain. Each note is a whole sentence that names the block.
export const BLOCKS = [
  ['source', 'tx', 'Video source', 'The Video source is the programme picture, here a test pattern drawn locally in the page.'],
  ['encoder', 'tx', 'Video encoder', 'The Video encoder compresses the video, for example with H.264 or HEVC. Compression is why a small error can damage a large area of the picture.'],
  ['mux', 'tx', 'Transport stream', 'The Transport stream combines video, audio and service information into a stream of packets, including the IDs a receiver uses to find a service.'],
  ['fec', 'tx', 'BCH + LDPC', 'BCH + LDPC adds structured redundancy, so the receiver can correct errors. The code rate, such as 2/3, is the fraction of bits that are real data.'],
  ['mapper', 'tx', 'Symbol mapper', 'The Symbol mapper groups bits into symbols and places each symbol on the constellation. More points carry more data but need a cleaner signal.'],
  ['framing', 'tx', 'PL framing', 'PL framing adds a physical-layer header, the PLHEADER, which helps a receiver find each frame and learn the frame’s MODCOD.'],
  ['shaping', 'tx', 'Pulse shaping', 'Pulse shaping is a root-raised-cosine filter, which limits the occupied bandwidth without making symbols interfere with one another.'],
  ['hpa', 'tx', 'Upconvert + HPA', 'Upconvert + HPA moves the signal to the uplink frequency and amplifies the signal for the antenna.'],
  ['sat', 'space', 'Satellite', 'The Satellite is a bent-pipe transponder, which amplifies everything in the transponder’s band and shifts the band to the downlink. A transponder cannot tell one uplink from another.'],
  ['lnb', 'rx', 'Dish + LNB', 'Dish + LNB collects the downlink, amplifies the downlink signal and converts the signal to L-band.'],
  ['demod', 'rx', 'Demodulator', 'The Demodulator finds frames, recovers the carrier’s frequency and phase, and turns the waveform back into symbols, which the Received IQ plot shows.'],
  ['decoder', 'rx', 'FEC decoder', 'The FEC decoder corrects symbol errors. FEC works almost perfectly above threshold and fails abruptly below threshold.'],
  ['demux', 'rx', 'Demux + auth', 'Demux + auth selects the service from the transport stream. With Content authentication ticked, Demux + auth also checks that the content is authentic.'],
  ['display', 'rx', 'Video decoder', 'The Video decoder rebuilds the picture. Lost data shows up as blocks, freezes or a blank screen.'],
];

export const blockNote = (id) => BLOCKS.find((b) => b[0] === id)[3];

export function blockHealth(id, zone, rx, p) {
  const { state, source } = rx, onOverlay = source === 'overlay';
  if (zone !== 'rx' || id === 'lnb') return '';
  if (id === 'demod') return ['searching', 'lost'].includes(state) ? 'bad' : state === 'frameSync' ? 'warn' : onOverlay && isDecoding(rx) ? 'taken' : 'ok'; // The source is unknown before FEC locks.
  if (id === 'decoder') return ['searching', 'lost', 'frameSync', 'carrierLock', 'fecFail'].includes(state) ? 'bad' : state === 'degraded' || state === 'fecLock' ? 'warn' : onOverlay ? 'taken' : 'ok';
  const video = videoState(rx, p);
  if (video.mode === 'blocked' || video.mode === 'none' || video.mode === 'frozen') return 'bad';
  if (video.errors > 0) return 'warn';
  return onOverlay ? 'taken' : 'ok';
}

// Before FEC locks, a real receiver cannot tell whose signal it is tracking.
export const tracking = (rx) => (!isTracking(rx) ? 'None' : !isDecoding(rx) ? 'Unknown signal' : rx.source === 'overlay' ? 'Unexpected service' : 'Expected service');

const IQ_LABELS = { 'Expected service': 'Tracking the expected service', 'Unexpected service': 'Tracking an unexpected service', 'Unknown signal': 'Tracking an unknown signal' };
export const iqLabel = (rx) => (isTracking(rx) ? IQ_LABELS[tracking(rx)] : 'No phase lock');

export function alertLine(p, rx, merDb, merBase) {
  const l = levels(p), m = monitor(p, rx, merDb, merBase);
  const quietOutage = l.totalDb < 1 ? ` The total level moved only +${l.totalDb.toFixed(1)} dB, so a level alarm alone would miss this.` : '';
  return m.idAlarm ? 'Alarm: the decoded service identity does not match the expected channel. Escalate to the satellite operator.'
    : m.serviceAlarm ? `Alarm: the service is down, with no decoded stream.${quietOutage}`
    : m.merAlarm ? `Warning: MER is more than 3 dB below the normal MER.${quietOutage}`
    : m.levelAlarm ? 'Warning: the total level in the channel is above the normal level.'
    : m.lowMargin ? 'Warning: the margin is under 1 dB.' : 'Normal: no alarm.';
}
