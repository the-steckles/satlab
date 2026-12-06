// The Learn tab's steps. Pure: no DOM, so the tests can arrive at every step.
import { part } from '../../lib/learn.js';
import { MODCODS } from '../../lib/modcods.js';
import { analyzerLevels, buildReport, captureRangeMHz, CHECK_NAMES, lBandMHz, LEARN_REPORT, LEARN_SIGNALS, LEARN_START, MIN_LEVEL_DBM, modemState, SITE_FLOOR_DBM, UNPOWERED_DROP_DB } from './model.js';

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

// Learn's carrier, and a level or reading signed as the screen signs it.
const SIG = LEARN_SIGNALS.clear, sign = (x) => `${x}`.replace('-', '−'), d1 = (x) => sign(x.toFixed(1));
const POWER_OFF = 'LNB power is off, so the Modem box reads No signal. Tick LNB power on again, in the Modem box.';
const RESTART = (check, fix) => `Press Restart step, choose ${check} in Your diagnosis, then ${fix}.`;

// Step 2: the tick tests the cause only while Your diagnosis reads LNB power and signal level.
const POWER_DO = 'Tick LNB power on, in the Modem box, and watch the noise floor on the analyzer.';
function powerDo(v) {
  const d = v.diagnosis, again = RESTART('LNB power and signal level', 'tick LNB power on');
  if (v.cfg.lnbPower && v.seen.has('cleared:power')) return POWER_DO;
  if (v.cfg.lnbPower) {
    const why = d === 'power' ? 'LNB power and signal level was chosen after the tick' : d ? `Your diagnosis reads ${CHECK_NAMES[d]}` : 'Your diagnosis is empty';
    return `LNB power is on, but ${why}, so the tick tested no cause. ${again}`;
  }
  if (d === 'power') return POWER_DO;
  const first = 'with No signal, no carrier reaches the modem, so LNB power comes first. Choose LNB power and signal level again in Your diagnosis, or press Restart step.';
  return d ? `${CHECK_NAMES[d]} comes later: ${first}` : `Your diagnosis is empty, but ${first}`;
}

// Step 3: the retune tests the cause only while Your diagnosis reads Frequency.
const FREQUENCY_DO = 'Part 1: choose Frequency in Your diagnosis, in the Modem box, while the Modem box reads Searching. Part 2: work out the L-band frequency from the Carrier RF and the LNB LO in the Site record box, check the answer against Carrier center, in the What you can measure box, and type the answer into Receive frequency, in the Modem box.';
function frequencyDo(v) {
  const d = v.diagnosis, inside = 'The carrier now sits inside the shaded band, but', again = RESTART('Frequency', 'retune');
  if (!v.cfg.lnbPower) return POWER_OFF;
  if (v.seen.has('cleared:frequency')) return FREQUENCY_DO;
  if (v.r.failing === 'frequency') {
    return d && d !== 'frequency' ? `Your diagnosis reads ${CHECK_NAMES[d]}, but the carrier sits outside the shaded band, so Frequency is the check that fails. Choose Frequency in Your diagnosis, in the Modem box.` : FREQUENCY_DO;
  }
  if (!v.seen.has('missed:frequency')) return `${inside} the retune was made while the Modem box reported another check, so the retune tested no cause. ${again}`;
  if (d === '') return `${inside} no cause was chosen first. Press Restart step, choose the cause in Your diagnosis, then retune.`;
  if (d === 'frequency') return `${inside} Frequency was chosen after the retune, so the retune tested no cause. ${again}`;
  return `${inside} Your diagnosis reads ${CHECK_NAMES[d]}, not Frequency, so the retune tested no cause. ${again}`;
}

// Step 4: a lock freezes Your diagnosis, so a lock before the choice leaves the list frozen.
const SYMBOL_DO = 'Part 1: choose Symbol rate in Your diagnosis, in the Modem box. Part 2: set Symbol rate, in the Modem box, to the symbol rate the −3 dB width shows.';
function symbolDo(v) {
  const d = v.diagnosis, again = RESTART('Symbol rate', 'set Symbol rate');
  if (!v.cfg.lnbPower) return POWER_OFF;
  if (v.r.failing === 'frequency') return `The carrier sits outside the shaded band again. Set Receive frequency, in the Modem box, back to ${SIG.freqMHz} MHz.`;
  if (v.seen.has('cleared:symbolRate')) return SYMBOL_DO;
  if (v.diagnosisFrozen) {
    if (d === '') return `Your diagnosis was still empty when the modem locked, and a lock freezes Your diagnosis. ${again}`;
    if (v.seen.has('missed:symbolRate')) return `Symbol rate was set while Your diagnosis read ${CHECK_NAMES[d]}, so the fix tested no cause. ${again}`;
    return `Symbol rate was set while the Modem box reported another check, so the fix tested no cause. ${again}`;
  }
  return d && d !== 'symbolRate' ? `Your diagnosis reads ${CHECK_NAMES[d]}, but the carrier sits inside the shaded band, so Symbol rate is the check that fails. Choose Symbol rate in Your diagnosis.` : SYMBOL_DO;
}
const margin = (SIG.esN0Db.toFixed(1) - MODCODS[LEARN_START.modcod].toFixed(1)).toFixed(1);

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
  {
    id: 'power', title: 'Test the cause, front of the chain first', setup: { diagnosis: 'power' },
    what: 'The Modem box reads No signal, and Your diagnosis reads LNB power and signal level, the cause step 1 chose. The LNB, at the dish, takes DC up the coax from the modem, as the Station’s LNA took DC up the LNA’s receive cable in lab 1. With LNB power off, the LNB has no gain. The analyzer taps the same line through a DC block, as the note under the analyzer says. Total carrier power, new in the What you can measure box, has no reading without a carrier.',
    do: powerDo,
    ...fixed(['lnbPower'], `The noise floor on the analyzer rose about ${UNPOWERED_DROP_DB} dB, from about ${sign(SITE_FLOOR_DBM - UNPOWERED_DROP_DB)} to about ${sign(SITE_FLOOR_DBM)} dBm: the powered LNB’s gain lifts the LNB’s own noise above the analyzer’s, a quick sign the LNB has power. A carrier appeared, and Total carrier power, in the What you can measure box, reads ${d1(SIG.levelDbm)} dBm, far above the ${sign(MIN_LEVEL_DBM)} dBm minimum the checklist gives, so the level check passes. The Modem box now reads Searching: fixing the first fault showed the next one.`,
      (v, seen) => v.cfg.lnbPower && seen.has('cleared:power')),
    show: ['lnbPower', 'specNote', 'mLevel'],
    introduces: ['lnb-power'], uses: ['lnb', 'lna', 'dc-block', 'gain', 'noise-floor', 'channel-power', 'power-db'],
  },
  {
    id: 'frequency', title: 'The next check: frequency and the search range', setup: { cfg: { lnbPower: true } },
    what: `The Modem box reads Searching. Frequency is next in the Work the checks in this order box. The Site record box gives Carrier RF ${SIG.rfMHz} MHz and LNB LO ${SIG.loMHz} MHz. On the analyzer, the modem searches the shaded band, ±${captureRangeMHz(LEARN_START.rsMsps).toFixed(1)} MHz around the dashed line, the tuned frequency: a quarter of the ${LEARN_START.rsMsps} Msym/s the modem was told, in this model. The carrier sits far outside the band.`,
    do: frequencyDo,
    ...fixed(['freqMHz', 'diagnosis'], `${SIG.rfMHz} − ${SIG.loMHz} = ${lBandMHz(SIG.rfMHz, SIG.loMHz)} MHz, and Carrier center, in the What you can measure box, agrees. When the two disagree, as after an LNB swap, the measurement wins. The analyzer zoomed in, because this view sets the span to show the carrier and the search band. The carrier sits inside the shaded band, yet the Modem box still reads Searching, so the next check fails. The old ${LEARN_START.freqMHz} MHz was right for a ${SIG.rfMHz - LEARN_START.freqMHz} MHz LO: a copied template.`,
      (v, seen) => seen.has('cleared:frequency') && !['power', 'frequency'].includes(v.r.failing)),
    show: ['freqMHz', 'siteBox', 'sRf', 'sLo', 'siteNote'],
    introduces: ['search-range'], uses: ['l-band', 'lo', 'sum-difference', 'frequency-conversion', 'symbol-rate', 'center-frequency'],
  },
  {
    id: 'symbolrate', title: 'Measure, do not trust the paperwork', setup: { cfg: { lnbPower: true, freqMHz: 1500 } },
    what: `The carrier sits inside the shaded band, and the Modem box still reads Searching. The next check in the Work the checks in this order box is Symbol rate. Symbol rate, in the Modem box, reads ${LEARN_START.rsMsps} Msym/s, from an old work order. The −3 dB width, in the What you can measure box, reads ${SIG.rsMsps.toFixed(1)} MHz, and lab 1 showed that the −3 dB width equals the symbol rate at any roll-off. The new Es/N0, Detected MODCOD and Ideal threshold rows, in the same box, read needs demod lock until the demodulator locks.`,
    do: symbolDo,
    ...fixed(['rsMsps', 'diagnosis'], `The Modem box reads Locked. Es/N0, in the What you can measure box, reads ${SIG.esN0Db.toFixed(1)} dB against an Ideal threshold of ${MODCODS[LEARN_START.modcod].toFixed(1)} dB for ${LEARN_START.modcod}, the Detected MODCOD the modem read from the PLHEADER, so the link has ${margin} dB of margin. On the analyzer, the shaded band widened to ±${captureRangeMHz(SIG.rsMsps).toFixed(1)} MHz, a quarter of the new symbol rate. The work order was wrong: confirm the measured value with whoever transmits the carrier, and correct the order.`,
      (v, seen) => seen.has('cleared:symbolRate') && v.r.state === 'locked'),
    show: ['rsMsps', 'mWidth', 'mEs', 'mModcod', 'mNeed'],
    introduces: [], uses: ['symbol-rate', '3db-bandwidth', 'roll-off', 'es-n0', 'modcod', 'link-margin', 'plheader'],
  },
];
