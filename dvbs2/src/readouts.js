// The block colours, the Tracking row, the IQ label and the alert line as pure text, so tests can read them without a page.
import { isDecoding, isTracking, levels, monitor, videoState } from './model.js';

export const num = (v, unit = 'dB') => (Number.isFinite(v) ? `${v.toFixed(1).replace('-', '−')} ${unit}` : '–');

// [id, zone, name, note] for each block of the signal chain.
export const BLOCKS = [
  ['source', 'tx', 'Video source', 'The program picture. Here it is a locally drawn test pattern.'],
  ['encoder', 'tx', 'Video encoder', 'Compresses the video, for example with H.264 or HEVC. Compression is why small errors can damage large areas of the picture.'],
  ['mux', 'tx', 'Transport stream', 'Combines video, audio and service information into a stream of packets, including the IDs a receiver uses to find a service.'],
  ['fec', 'tx', 'BCH + LDPC', 'Adds structured redundancy. The code rate, such as 2/3, is the fraction of bits that are real data.'],
  ['mapper', 'tx', 'Symbol mapper', 'Groups bits into symbols and places each one on the constellation. More points carry more data but need a cleaner signal.'],
  ['framing', 'tx', 'PL framing', 'Adds a physical-layer header (PLHEADER) that helps receivers find each frame and learn its MODCOD.'],
  ['shaping', 'tx', 'Pulse shaping', 'A root-raised-cosine filter limits the occupied bandwidth without making symbols interfere with one another.'],
  ['hpa', 'tx', 'Upconvert + HPA', 'Moves the signal to the uplink frequency and amplifies it for the antenna.'],
  ['sat', 'space', 'Satellite', 'A bent-pipe transponder amplifies everything in its band and shifts it to the downlink. It cannot tell one uplink from another.'],
  ['lnb', 'rx', 'Dish + LNB', 'Collects the downlink, amplifies it and converts it to L-band.'],
  ['demod', 'rx', 'Demodulator', 'Finds frames, recovers the carrier’s frequency and phase, and turns the waveform back into symbols. This is the IQ plot.'],
  ['decoder', 'rx', 'FEC decoder', 'Corrects symbol errors. It works almost perfectly above threshold and fails abruptly below it.'],
  ['demux', 'rx', 'Demux + auth', 'Selects the service from the transport stream. If enabled, it also checks that content is authentic.'],
  ['display', 'rx', 'Video decoder', 'Rebuilds the picture. Lost data shows up as blocks, freezes or a blank screen.'],
];

export const blockNote = (id) => { const [, , name, note] = BLOCKS.find((b) => b[0] === id); return `${name}: ${note}`; };

export function blockHealth(id, zone, rx, p) {
  const { state, source } = rx, onOverlay = source === 'overlay';
  if (zone !== 'rx' || id === 'lnb') return '';
  if (id === 'demod') return ['searching', 'lost'].includes(state) ? 'bad' : state === 'frameSync' ? 'warn' : onOverlay && isDecoding(rx) ? 'taken' : 'ok'; // The source is unknown before FEC locks.
  if (id === 'decoder') return ['searching', 'lost', 'frameSync', 'carrierLock', 'fecFail'].includes(state) ? 'bad' : state === 'degraded' || state === 'fecLock' ? 'warn' : onOverlay ? 'taken' : 'ok';
  const video = videoState(rx, p);
  if (video.mode === 'blocked') return 'bad';
  if (video.mode === 'none' || video.mode === 'frozen') return 'bad';
  if (video.errors > 0) return 'warn';
  return onOverlay ? 'taken' : 'ok';
}

// Before FEC locks, a real receiver cannot tell whose signal it is tracking.
export const tracking = (rx) => (!isTracking(rx) ? 'None' : !isDecoding(rx) ? 'Unknown signal' : rx.source === 'overlay' ? 'Unexpected service' : 'Expected service');

export const iqLabel = (rx) => (isTracking(rx) ? `tracking: ${tracking(rx).toLowerCase()}` : 'no phase lock');

export function alertLine(p, rx, merDb, merBase) {
  const l = levels(p), m = monitor(p, rx, merDb, merBase);
  const quietOutage = l.totalDb < 1 ? ` Total level moved only +${l.totalDb.toFixed(1)} dB, so a level alarm alone would miss this.` : '';
  return m.idAlarm ? 'Alarm: the received service does not match. Escalate to the satellite operator.'
    : m.serviceAlarm ? `Alarm: service is down, with no decoded stream.${quietOutage}`
    : m.merAlarm ? `Warning: MER is more than 3 dB below normal.${quietOutage}`
    : m.levelAlarm ? 'Warning: total level in the channel is above its normal value.'
    : m.lowMargin ? 'Warning: under 1 dB of margin.' : 'Normal.';
}
