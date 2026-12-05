// The Learn tab's steps. Pure: no DOM, so the tests can arrive at every step.
import { IDS } from './controls.js';
import { DEFAULTS, levels, monitor, NORMAL_MER_DB, settle, videoState } from './model.js';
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
];
