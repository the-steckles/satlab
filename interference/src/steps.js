// The Learn tab's steps. Pure: no DOM, so the tests can arrive at every step.
import { CHOICES, KIND_NAMES, SLIDERS, val } from './controls.js';
import { DEFAULTS, evaluate, liveState, lockShare, usableShare } from './model.js';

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
];
