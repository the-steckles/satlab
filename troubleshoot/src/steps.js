// The Learn tab's steps. Pure: no DOM, so the tests can arrive at every step.
import { part } from '../../lib/learn.js';
import { BITS, framedThroughputMbps, MODCODS, throughputMbps } from '../../lib/modcods.js';
import { MARGINAL_DB } from '../../lib/receiver.js';
import { ALL_FILLED, analyzerLevels, bestModcod, buildReport, captureRangeMHz, CHECK_IDS, CHECK_NAMES, lBandMHz, LEARN_REPORT, LEARN_SIGNALS, LEARN_START, MIN_LEVEL_DBM, modemState, REPORT_FIELDS, SITE_FLOOR_DBM, UNPOWERED_DROP_DB } from './model.js';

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

const RESTART_NOTE = 'These readings are from the step’s setup with the Do done. Press Restart and do the step again to see them.';

// A What you’ll see that quotes the setup's readings. Once a control outside the step's own list has moved, or the Do has left the pass,
// the screen shows other readings, so the text says so.
export function fixed(own, text, done) {
  const other = (v) => v.start && IDS.some((id) => !own.includes(id) && valueOf(v, id) !== valueOf(v.start, id));
  return { own, done, after: (v) => { const t = part(text, v); return other(v) || !done(v, v.seen) ? `${t} ${RESTART_NOTE}` : t; } };
}

export const ALWAYS = ['modemNote'];
export const NEVER_IN_LEARN = ['lessonBox', 'hint', 'inverted', 'fillExample', 'clearReport', 'copyReport', 'copyNote', 'useNow'];
// Every row in the modem view, and the ticket's card and checklist, for the step that works the report.
export const MODEM_ROWS = ['modemBox', 'modemState', 'lnbPower', 'freqMHz', 'rsMsps', 'inverted', 'diagnosis', 'requestBox', 'requestNote', 'requestModcod', 'sendRequest',
  'siteBox', 'sRf', 'sLo', 'siteNote', 'modemNote', 'specBox', 'searchBand', 'tunedLine', 'legendSignal', 'legendSearch', 'specNote', 'measureBox', 'mCenter', 'mWidth', 'mLevel', 'mEs', 'mModcod', 'mNeed',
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
const RESTART = (check, fix) => `Press Restart, choose ${check} in Your diagnosis, then ${fix}.`;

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
  const first = 'with No signal, no carrier reaches the modem, so LNB power comes first. Choose LNB power and signal level again in Your diagnosis, or press Restart.';
  return d ? `${CHECK_NAMES[d]} comes later: ${first}` : `Your diagnosis is empty, but ${first}`;
}

// Step 3: the retune tests the cause only while Your diagnosis reads Frequency. LNB power is hidden at step 3 and set on, so no line covers power.
const FREQUENCY_DO = 'Part 1: choose Frequency in Your diagnosis, in the Modem box. Part 2: work out the L-band frequency from the Carrier RF and the LNB LO in the Site record box. Check the answer against Carrier center, in the What you can measure box. Type the answer into Receive frequency, in the Modem box, and press Enter.';
function frequencyDo(v) {
  const d = v.diagnosis, inside = 'The carrier’s center now sits inside the shaded band, but', again = RESTART('Frequency', 'retune');
  if (v.seen.has('cleared:frequency')) return FREQUENCY_DO;
  if (v.r.failing === 'frequency') {
    return d && d !== 'frequency' ? `Your diagnosis reads ${CHECK_NAMES[d]}, but the carrier’s center sits outside the shaded band, so Frequency is the check that fails. Choose Frequency in Your diagnosis, in the Modem box.` : FREQUENCY_DO;
  }
  if (d === '') return `${inside} Your diagnosis did not read Frequency then. Press Restart, choose Frequency, then retune.`; // also after a wrong pick emptied again
  if (d === 'frequency') return `${inside} Frequency was chosen after the retune, so the retune tested no cause. ${again}`;
  return `${inside} Your diagnosis reads ${CHECK_NAMES[d]}, not Frequency, so the retune tested no cause. ${again}`;
}

// Step 4: a lock freezes Your diagnosis, so a lock before the choice leaves the list frozen.
const SYMBOL_DO = 'Part 1: choose Symbol rate in Your diagnosis, in the Modem box. Part 2: set Symbol rate, in the Modem box, to the symbol rate the −3 dB width shows, and press Enter.';
function symbolDo(v) {
  const d = v.diagnosis, again = RESTART('Symbol rate', 'set Symbol rate');
  if (!v.cfg.lnbPower) return POWER_OFF;
  if (v.r.failing === 'frequency') return `The carrier’s center sits outside the shaded band again. Set Receive frequency, in the Modem box, back to ${SIG.freqMHz} MHz.`;
  if (v.seen.has('cleared:symbolRate')) return SYMBOL_DO;
  if (v.diagnosisFrozen) {
    if (d === '') return `Your diagnosis was still empty when the modem locked, and a lock freezes Your diagnosis. ${again}`;
    if (v.seen.has('missed:symbolRate')) return `Symbol rate was set while Your diagnosis read ${CHECK_NAMES[d]}, so the fix tested no cause. ${again}`;
    return `Symbol rate was set while an earlier check was still failing, so the fix tested no cause. ${again}`;
  }
  return d && d !== 'symbolRate' ? `Your diagnosis reads ${CHECK_NAMES[d]}, but the carrier’s center sits inside the shaded band, so Symbol rate is the check that fails. Choose Symbol rate in Your diagnosis.` : SYMBOL_DO;
}
const margin = (SIG.esN0Db.toFixed(1) - MODCODS[LEARN_START.modcod].toFixed(1)).toFixed(1);

// Step 5: the rain carrier. The request tests the cause only while Your diagnosis reads Demod and FEC, and a lock freezes Your diagnosis.
const RAIN = LEARN_SIGNALS.rain, BEST = bestModcod(RAIN.esN0Db, RAIN.rsMsps), es = RAIN.esN0Db.toFixed(1), mbps = (m) => framedThroughputMbps(m, RAIN.rsMsps).toFixed(1);
const [BEST_MOD, BEST_RATE] = BEST.split(' ');
const QUALITY_DO = `Part 1: choose Demod and FEC in Your diagnosis, in the Modem box. Part 2: in Request to the transmit side, in the Modem box, ask for the fastest MODCOD that leaves at least ${MARGINAL_DB} dB of margin, so the link is not Marginal, and press Send request.`;
const ASK_MODCOD = `a MODCOD with at least ${MARGINAL_DB} dB of margin in Ask for MODCOD, in Request to the transmit side, in the Modem box, and press Send request.`;
function qualityDo(v) {
  const d = v.diagnosis, m = v.cfg.modcod, tested = v.seen.has('cleared:quality'), again = RESTART('Demod and FEC', 'send the request');
  if (!v.cfg.lnbPower) return POWER_OFF;
  if (v.r.failing === 'frequency') return `The carrier’s center sits outside the shaded band again. Set Receive frequency, in the Modem box, back to ${SIG.freqMHz} MHz.`;
  if (v.r.failing === 'symbolRate') return `Symbol rate, in the Modem box, no longer matches the carrier. Set Symbol rate back to ${SIG.rsMsps} Msym/s.`;
  if (v.diagnosisFrozen && !tested) {
    if (d === '') return `Your diagnosis was still empty when the modem locked, and a lock freezes Your diagnosis. ${again}`;
    if (v.seen.has('missed:quality')) return `The request was sent while Your diagnosis read ${CHECK_NAMES[d]}, so the request tested no cause. ${again}`;
    return `The request was sent while an earlier check was still failing, so the request tested no cause. ${again}`;
  }
  if (v.r.state === 'locked') return m === BEST || !tested ? QUALITY_DO : `${m} locks, but ${m} is not the fastest MODCOD that keeps ${MARGINAL_DB} dB of margin. Ask for a faster MODCOD in Request to the transmit side, in the Modem box, and press Send request.`;
  if (d && d !== 'quality') return `Your diagnosis reads ${CHECK_NAMES[d]}, but Demod and FEC is the check that fails. Choose Demod and FEC in Your diagnosis.`;
  if (m === LEARN_START.modcod && !tested) return QUALITY_DO;
  // an empty list freezes at the next lock, so the diagnosis comes first
  if (d === '') return `Choose Demod and FEC in Your diagnosis, in the Modem box. Then choose ${ASK_MODCOD}`;
  return `${m} needs ${MODCODS[m].toFixed(1)} dB, above the Es/N0 of ${es} dB, so FEC still fails. Choose ${ASK_MODCOD}`;
}
// The share of the plain rate that framing takes, about 1% for every MODCOD.
const overhead = Math.round(100 * (1 - framedThroughputMbps(BEST, RAIN.rsMsps) / throughputMbps(BEST, RAIN.rsMsps)));

// Step 6: the last sentence reads the note under the Report box, as main.js writes the note.
const FREQUENCY_LABEL = REPORT_FIELDS.find(([id]) => id === 'frequency')[1];
const START_LABEL = REPORT_FIELDS.find(([id]) => id === 'start')[1];
const startOk = (v) => ![...v.report.missing, ...v.report.invalid].includes(START_LABEL);
const rfOk = (v) => Math.abs(Number((v.values.frequency ?? '').trim()) - SIG.rfMHz) <= 0.05 && !v.report.invalid.includes(FREQUENCY_LABEL); // Number accepts 1.21e4, the format check does not
function reportAfter(v) {
  const r = v.report, field = r.missing[0] ?? r.invalid[0] ?? (r.warning ? FREQUENCY_LABEL : null);
  return `The operator does not know your LNB’s LO, so an L-band frequency points the operator to the wrong place. UTC lines up reports from sites in other time zones, and the capture span and RBW let the operator compare levels. Capture evidence before you change anything, and never transmit anything to counter interference. Unauthorized transmission to a satellite is illegal. ${field
    ? `The note under the Report box still lists a problem: fix ${field}, in the Report details box.`
    : !rfOk(v) ? `The note under the Report box shows no problem, but ${FREQUENCY_LABEL}, in the Report details box, no longer reads the Carrier RF, ${SIG.rfMHz} MHz.`
    : `The note under the Report box now reads “${ALL_FILLED}”`}`;
}

// Each part reads its own field now: the example's wrong value to replace, done once the field is valid, or what to type (ponytail-13, Should 1).
function reportDoParts(v) {
  const kept = (id) => v.values[id] === LEARN_REPORT[id];
  const one = kept('start') ? `Part 1: in the Report details box, replace “${LEARN_REPORT.start}” in ${START_LABEL} with a UTC date and time, such as 2026-03-14 09:20.`
    : startOk(v) ? `Part 1 is done: ${START_LABEL}, in the Report details box, reads a UTC date and time.`
    : `Part 1: in the Report details box, type a UTC date and time, such as 2026-03-14 09:20, into ${START_LABEL}.`;
  const two = kept('frequency') ? `Part 2: replace ${LEARN_REPORT.frequency} in ${FREQUENCY_LABEL} with the number ${SIG.rfMHz}, the Carrier RF in MHz.`
    : rfOk(v) ? `Part 2 is done: ${FREQUENCY_LABEL} reads the Carrier RF, ${SIG.rfMHz} MHz.`
    : `Part 2: type the number ${SIG.rfMHz}, the Carrier RF in MHz, into ${FREQUENCY_LABEL}.`;
  return `${one} ${two}`;
}
// The last line is live once the note shows no problem but the RF is still wrong, since the note then names nothing to correct (QA 1, M2).
function reportDo(v) {
  const r = v.report, typed = (v.values.frequency ?? '').trim(), field = r.missing[0] ?? r.invalid[0];
  if (startOk(v) && rfOk(v) && field) return `Parts 1 and 2 are done, but the note under the Report box still lists a problem: fix ${field}, in the Report details box.`;
  if (r.missing.length || r.invalid.length || r.warning || rfOk(v)) return reportDoParts(v);
  const shown = typed.length > 20 ? `${typed.slice(0, 20)}…` : typed; // a long entry would break the 600 cap
  return `The note under the Report box shows no problem, but ${FREQUENCY_LABEL}, in the Report details box, reads ${shown}. The Carrier RF from the Site record is ${SIG.rfMHz} MHz. Replace ${shown} with ${SIG.rfMHz}.`;
}

export const STEPS = [
  {
    id: 'symptom', title: 'Read the symptom', setup: {},
    what: 'A new site has never locked. The method starts with the symptom, the state at the top of the Modem box, which reads No signal: nothing reaches the modem above the modem’s minimum level. Searching would mean a carrier arrives but a setting does not match. Demod locked, FEC failing means frames are found but data fails. Locked means data flows. The Work the checks in this order box lists the checks from the dish end to the decoder. In the What you can measure box, Carrier center reads no carrier. The analyzer shows only the noise floor. Step 3 explains the shaded band.',
    do: symptomDo,
    after: 'No signal points to the front of the chain, the first check. Choosing the cause before touching anything is the habit, because the next change then tests that cause.',
    done: (v) => v.diagnosis === 'power',
    show: ['modemBox', 'modemState', 'diagnosis', 'checkBox', 'specBox', 'searchBand', 'tunedLine', 'legendSignal', 'legendSearch', 'measureBox', 'mCenter'],
    introduces: ['troubleshooting-method'], uses: ['lock-state', 'acquisition', 'fec', 'plheader', 'carrier', 'noise-floor', 'spectrum'],
  },
  {
    id: 'power', title: 'Test the cause, front of the chain first', setup: { diagnosis: 'power' },
    what: 'The Modem box reads No signal, and Your diagnosis reads LNB power and signal level, the cause step 1 chose. The LNB, at the dish, takes DC up the coax from the modem, as the LNA on the Station tab of the Spectrum Analyzer Lab took DC up the LNA’s receive cable. With LNB power off, the LNB has no gain. A real analyzer on this line needs a DC block, as the note under the analyzer says. Total carrier power, new in the What you can measure box, has no reading without a carrier.',
    do: powerDo,
    ...fixed(['lnbPower'], `The noise floor on the analyzer rose about ${UNPOWERED_DROP_DB} dB, from about ${sign(SITE_FLOOR_DBM - UNPOWERED_DROP_DB)} to ${sign(SITE_FLOOR_DBM)} dBm: the LNB’s gain lifts the LNB’s own noise above the analyzer’s noise, the sign the LNB has power. A carrier appeared. Total carrier power, in the What you can measure box, sums the whole ${SIG.rsMsps} MHz carrier, like channel power in the Spectrum Analyzer Lab, so the reading, ${d1(SIG.levelDbm)} dBm, sits above the trace’s peak and the checklist’s ${sign(MIN_LEVEL_DBM)} dBm minimum. The level check passes, and the Modem box reads Searching, the next fault.`,
      (v, seen) => v.cfg.lnbPower && seen.has('cleared:power')),
    show: ['lnbPower', 'specNote', 'mLevel'],
    introduces: ['lnb-power'], uses: ['lnb', 'lna', 'dc-block', 'gain', 'noise-floor', 'channel-power', 'power-db'],
  },
  {
    id: 'frequency', title: 'The next check: frequency and the search range', setup: { cfg: { lnbPower: true } },
    what: `The Modem box reads Searching. Frequency is the next check. The Site record box gives Carrier RF ${SIG.rfMHz} MHz and LNB LO ${SIG.loMHz} MHz. The dashed line on the analyzer is the tuned frequency, ${LEARN_START.freqMHz} MHz. The modem searches only the shaded band around the dashed line, the search range, ±${captureRangeMHz(LEARN_START.rsMsps).toFixed(1)} MHz, a quarter of the ${LEARN_START.rsMsps} Msym/s the modem was told, in this model. At this span the band is a thin strip.`,
    do: frequencyDo,
    ...fixed(['freqMHz', 'diagnosis'], `${SIG.rfMHz} − ${SIG.loMHz} = ${lBandMHz(SIG.rfMHz, SIG.loMHz)} MHz, and Carrier center, in the What you can measure box, agrees. When the answer and Carrier center disagree, as when a new LNB’s LO sits off the LO on the LNB’s label, tune to Carrier center: the measurement wins. The analyzer zoomed in to show the carrier and the search band. The carrier’s center sits inside the shaded band, yet the Modem box still reads Searching, so the next check fails. The old ${LEARN_START.freqMHz} MHz was copied from a site whose LNB LO is ${SIG.rfMHz - LEARN_START.freqMHz} MHz.`,
      (v, seen) => seen.has('cleared:frequency') && !['power', 'frequency'].includes(v.r.failing)),
    show: ['freqMHz', 'siteBox', 'sRf', 'sLo', 'siteNote'],
    hide: ['lnbPower'], // unnamed at step 3, and the row pushed LNB LO below the fold at 1280×800
    introduces: ['search-range'], uses: ['l-band', 'lo', 'sum-difference', 'frequency-conversion', 'symbol-rate', 'center-frequency'],
  },
  {
    id: 'symbolrate', title: 'Measure, do not trust the paperwork', setup: { cfg: { lnbPower: true, freqMHz: 1500 } },
    what: `The Modem box still reads Searching, and Symbol rate is the next check. Symbol rate, in the Modem box, reads ${LEARN_START.rsMsps} Msym/s, from an old work order. The −3 dB width, in the What you can measure box, reads ${SIG.rsMsps.toFixed(1)} MHz, and the Spectrum Analyzer Lab showed the −3 dB width equals the symbol rate at any roll-off. The new Es/N0, Detected MODCOD and Ideal threshold rows, in the same box, read “needs demod lock” until the modem locks. A lock freezes Your diagnosis, to record the cause the fix tested, so choose the cause first.`,
    do: symbolDo,
    ...fixed(['rsMsps', 'diagnosis'], `The Modem box reads Locked, so ${CHECK_NAMES.inversion}, check ${CHECK_IDS.indexOf('inversion') + 1}, passed too: the LNB LO, ${SIG.loMHz} MHz, is below the Carrier RF, ${SIG.rfMHz} MHz. Es/N0, in the What you can measure box, reads ${SIG.esN0Db.toFixed(1)} dB. Ideal threshold, the Link Budget Lab’s Needed, reads ${MODCODS[LEARN_START.modcod].toFixed(1)} dB for ${LEARN_START.modcod}, the Detected MODCOD read from the PLHEADER, so the link has ${margin} dB of margin. On the analyzer, the shaded band widened to ±${captureRangeMHz(SIG.rsMsps).toFixed(1)} MHz, a quarter of the new symbol rate. Confirm the rate with the transmit side, and fix the work order.`,
      (v, seen) => seen.has('cleared:symbolRate') && v.r.state === 'locked'),
    show: ['rsMsps', 'mWidth', 'mEs', 'mModcod', 'mNeed'],
    introduces: [], uses: ['symbol-rate', '3db-bandwidth', 'roll-off', 'es-n0', 'modcod', 'link-margin', 'plheader', 'spectral-inversion'],
  },
  {
    id: 'quality', title: 'Settings right, data failing', setup: { sig: 'rain', cfg: { lnbPower: true, freqMHz: SIG.freqMHz, rsMsps: SIG.rsMsps } },
    what: `Weeks later, in heavy rain, the Modem box reads Demod locked, FEC failing. The earlier checks pass: Total carrier power, in the What you can measure box, reads ${d1(RAIN.levelDbm)} dBm, above ${sign(MIN_LEVEL_DBM)} dBm, and the carrier’s center sits in the shaded band. Rain absorbed ${(SIG.levelDbm - RAIN.levelDbm).toFixed(1)} dB of the carrier and wet air lifted the noise floor on the analyzer about ${analyzerLevels(RAIN).floorDbm - analyzerLevels(SIG).floorDbm} dB, so Es/N0, in the same box, fell from ${SIG.esN0Db.toFixed(1)} to ${es} dB, under ${LEARN_START.modcod}’s ${MODCODS[LEARN_START.modcod].toFixed(1)} dB. Only the transmit side can change the MODCOD.`,
    do: qualityDo,
    ...fixed(['modcod', 'diagnosis'], `The Modem box reads Locked, and Detected MODCOD reads ${BEST}. ${BEST} needs ${MODCODS[BEST].toFixed(1)} dB, so the Es/N0 of ${es} dB leaves ${(RAIN.esN0Db - MODCODS[BEST]).toFixed(1)} dB of margin. ${RAIN.rsMsps} Msym/s × ${BITS[BEST_MOD]} bits × ${BEST_RATE} is ${throughputMbps(BEST, RAIN.rsMsps).toFixed(1)} Mbit/s. The PLHEADER, the BCH check bits and a short header on each frame’s data take about ${overhead}%, so the data rate fell to about ${mbps(BEST)} Mbit/s, from about ${mbps(LEARN_START.modcod)} Mbit/s. QPSK 1/2 would also lock, but carries only about ${mbps('QPSK 1/2')} Mbit/s. When the rain passes, ask the transmit side for ${LEARN_START.modcod} again.`,
      (v, seen) => seen.has('cleared:quality') && v.r.state === 'locked' && v.cfg.modcod === BEST),
    show: ['requestBox', 'requestNote', 'requestModcod', 'sendRequest'],
    introduces: [], uses: ['rain-fade', 'es-n0', 'modcod', 'fec', 'plheader', 'link-margin', 'throughput', 'lock-state', 'noise-floor', 'bch'],
  },
  {
    id: 'report', title: 'Write the report', setup: {}, tab: 'tickets',
    what: 'A week later, this carrier fails in clear sky, and the NOC, the network operations center, finds a second site failing too. As the Interference Lab showed, a signal that hurts both sites is probably interference on the satellite, so the method ends with a report to the satellite operator. The Report details box holds what the site’s captures and the NOC found. Reports give times in UTC, one clock for every time zone. What to do, in order, is the escalation.',
    do: reportDo,
    after: reportAfter, // live, so never the Restart note (Correction 9)
    done: (v) => v.report.missing.length === 0 && v.report.invalid.length === 0 && rfOk(v),
    show: ['reportFields', ...REPORT_FIELDS.map(([id]) => `f-${id}`), 'reportNote', 'reportText', 'reportMissing', 'escalation'],
    // The report view alone, without the field rows the texts never name (the Report box still lists their values). Measured in the steps test's HIDE comment.
    hide: [...MODEM_ROWS, ...REPORT_FIELDS.filter(([id]) => !['start', 'frequency', 'captureSettings'].includes(id)).map(([id]) => `f-${id}`)],
    introduces: ['noc', 'escalation'], uses: ['interference-path', 'geolocation', 'polarization', 'c-i', 'rbw', 'span', 'beacon', 'transponder', 'l-band'],
  },
];
