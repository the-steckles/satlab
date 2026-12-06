// The Learn tab's steps. Pure: no DOM, so the tests can arrive at every step.
import { part } from '../../lib/learn.js';
import { analyzerLevels, buildReport, CHECK_NAMES, LEARN_REPORT, LEARN_SIGNALS, LEARN_START, modemState } from './model.js';

// The learner's controls in Learn. Spectrum inverted is never shown, but a view still carries the setting.
export const IDS = ['lnbPower', 'freqMHz', 'rsMsps', 'inverted', 'modcod', 'diagnosis'];
export const valueOf = (v, id) => (id === 'diagnosis' ? v.diagnosis : v.cfg[id]);

// A setup is { sig?, cfg?, diagnosis?, report? }. Every setup is the base plus the step's own changes, and sets the whole Learn state,
// so no step inherits a freeze, a cleared check or typed report text from the step before.
export function fullSetup(setup = {}) {
  const cfg = { ...LEARN_START, ...setup.cfg }, sig = setup.sig ?? 'clear';
  return { sig, cfg, diagnosis: setup.diagnosis ?? '', diagnosisFrozen: false, failing: modemState(cfg, LEARN_SIGNALS[sig]).failing, cleared: {}, report: { ...LEARN_REPORT, ...setup.report } };
}

// The event a cleared check leaves: cleared under its own diagnosis, or missed under any other.
export const eventsOf = (check, diagnosis) => (check ? [`${diagnosis === check ? 'cleared' : 'missed'}:${check}`] : []);

// What a step's texts and done() see. A copy: the page's controls write S.learn in place, and a start view must keep the step's start.
export function learnView(L, start = null, seen = new Set()) {
  const sig = LEARN_SIGNALS[L.sig], cfg = { ...L.cfg }, values = { ...L.report };
  return { sig, cfg, diagnosis: L.diagnosis, diagnosisFrozen: L.diagnosisFrozen, r: modemState(cfg, sig), a: analyzerLevels(sig), values, report: buildReport(values), start, seen };
}

const RESTART_NOTE = 'These readings are from the step’s setup with the Do done. Restart step and do the step again to see them.';

// A What happened that quotes the setup's readings. Once a control outside the step's own list has moved, or the Do has left the pass,
// the screen shows other readings, so the text says so.
export function fixed(own, text, done) {
  const other = (v) => v.start && IDS.some((id) => !own.includes(id) && valueOf(v, id) !== valueOf(v.start, id));
  return { own, done, after: (v) => { const t = part(text, v); return other(v) || !done(v, v.seen) ? `${t} ${RESTART_NOTE}` : t; } };
}

export const ALWAYS = ['modemNote'];
export const NEVER_IN_LEARN = ['lessonBox', 'restart', 'hint', 'inverted', 'fillExample', 'clearReport', 'copyReport', 'copyNote'];
// Every row in the modem view, for the step that shows the report view alone.
export const MODEM_ROWS = ['modemBox', 'modemState', 'lnbPower', 'freqMHz', 'rsMsps', 'inverted', 'diagnosis', 'requestBox', 'requestNote', 'requestModcod', 'sendRequest', 'restart',
  'siteBox', 'sRf', 'sLo', 'siteNote', 'modemNote', 'specBox', 'legendSignal', 'legendSearch', 'specNote', 'measureBox', 'mCenter', 'mWidth', 'mLevel', 'mEs', 'mModcod', 'mNeed',
  'lessonBox', 'checkBox', 'hint'];

export function shownRows(steps, i) {
  const shown = new Set([...ALWAYS, ...steps.slice(0, i + 1).flatMap((s) => s.show)]);
  for (const r of steps[i].hide ?? []) shown.delete(r);
  return shown;
}

// Step 1: a wrong pick says why that check cannot come first, in one shape for every check.
const symptomDo = (v) => (v.diagnosis && v.diagnosis !== 'power'
  ? `${CHECK_NAMES[v.diagnosis]} comes later: no carrier reaches the modem yet. Choose the check No signal points to.`
  : 'In Your diagnosis, in the Modem box, choose the check that No signal points to.');

export const STEPS = [
  {
    id: 'symptom', title: 'Read the symptom', setup: {},
    what: 'A new site has never locked. The method starts with the symptom, the state at the top of the Modem box, which reads No signal: nothing reaches the modem above the modem’s minimum level. Searching would mean a carrier arrives but a setting does not match. Demod locked, FEC failing means frames are found but data fails. Locked means data flows. The Work the checks in this order box, under the Modem box, lists the checks from the dish end to the decoder. In the What you can measure box, Carrier center reads no carrier. The analyzer shows only the noise floor. Step 3 explains the shaded band.',
    do: symptomDo,
    after: 'No signal points to the front of the chain, the first check. Choosing the cause before touching anything is the habit, because the next change then tests that cause.',
    done: (v) => v.diagnosis === 'power',
    show: ['modemBox', 'modemState', 'diagnosis', 'checkBox', 'specBox', 'legendSignal', 'legendSearch', 'measureBox', 'mCenter'],
    introduces: ['troubleshooting-method'], uses: ['lock-state', 'acquisition', 'fec', 'plheader', 'carrier', 'noise-floor', 'spectrum'],
  },
];
