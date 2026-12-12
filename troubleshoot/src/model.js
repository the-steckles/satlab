// A simplified receive modem and practice tickets. Frequencies are L-band MHz unless named otherwise.
// Acquisition limits are illustrative, because they differ between modem models.
import { framedThroughputMbps, MODCODS } from '../../lib/modcods.js';
import { MARGINAL_DB, receiverState } from '../../lib/receiver.js';

export const MIN_LEVEL_DBM = -75, ANALYZER_RBW_MHZ = 0.1;
export const SITE_FLOOR_DBM = -79; // The receive noise floor in the analyzer's RBW, set by the site and not by the carrier.
// One fixed analyzer scale for every ticket, so levels compare between tickets.
export const ANALYZER_TOP_DBM = -50, ANALYZER_BOTTOM_DBM = -100, ANALYZER_DB_PER_DIV = 10;
export const UNPOWERED_DROP_DB = 8; // A powered LNB raises the noise floor by its own amplified noise.
const SYMBOL_RATE_TOLERANCE = 0.01;

// A modem searches around where it is tuned, by an amount set by the symbol rate it was told to expect.
export const captureRangeMHz = (rsMsps) => 0.25 * rsMsps;
export const lBandMHz = (rfMHz, loMHz) => Math.abs(rfMHz - loMHz);
export const isInverted = (rfMHz, loMHz) => loMHz > rfMHz;

export const CHECKS = [
  ['power', 'LNB power and signal level', `Is the LNB powered, and is the input above the modem’s ${String(MIN_LEVEL_DBM).replace('-', '−')} dBm minimum in this model?`],
  ['frequency', 'Frequency', 'Is the carrier’s center in the shaded band? Is Receive frequency the difference of the RF and the LNB LO?'],
  ['symbolRate', 'Symbol rate', 'Does the set rate match the carrier? The −3 dB width equals the symbol rate at any roll-off. Confirm the rate with whoever transmits the carrier.'],
  ['inversion', 'Spectral sense', 'Is the LNB LO above the RF? Then the spectrum is inverted (spectral inversion).'],
  ['quality', 'Demod and FEC', 'Once locked, is Es/N0 above the threshold for the MODCOD read from the PLHEADER?'],
];
export const CHECK_IDS = CHECKS.map(([id]) => id);
export const CHECK_NAMES = Object.fromEntries(CHECKS.map(([id, name]) => [id, name]));

export const STATE_NAMES = {
  noSignal: 'No signal', searching: 'Searching', fecFail: 'Demod locked, FEC failing', locked: 'Locked',
};

export function modemState(cfg, sig) {
  const level = cfg.lnbPower ? sig.levelDbm : -Infinity;
  if (level < MIN_LEVEL_DBM) return { state: 'noSignal', failing: 'power' };
  // The drawn search band and this test use the same configured symbol rate.
  if (Math.abs(cfg.freqMHz - sig.freqMHz) > captureRangeMHz(cfg.rsMsps)) return { state: 'searching', failing: 'frequency' };
  if (Math.abs(cfg.rsMsps - sig.rsMsps) / sig.rsMsps > SYMBOL_RATE_TOLERANCE) return { state: 'searching', failing: 'symbolRate' };
  if (cfg.inverted !== isInverted(sig.rfMHz, sig.loMHz)) return { state: 'searching', failing: 'inversion' };
  const need = MODCODS[cfg.modcod], margin = sig.esN0Db - need, rx = receiverState(sig.esN0Db, need);
  if (rx === 'lost') return { state: 'searching', failing: 'quality', margin };
  if (rx === 'fecFail') return { state: 'fecFail', failing: 'quality', margin };
  return { state: 'locked', failing: null, margin };
}

// The fastest MODCOD this signal can carry while keeping the marginal reserve.
export function bestModcod(esN0Db, rsMsps) {
  const usable = Object.entries(MODCODS).filter(([, need]) => esN0Db >= need + MARGINAL_DB).map(([name]) => name);
  return usable.reduce((a, c) => (a === null || framedThroughputMbps(c, rsMsps) > framedThroughputMbps(a, rsMsps) ? c : a), null);
}

// Analyzer trace levels in dBm per RBW. The floor belongs to the site, and the carrier sits Es/N0 above it.
export function analyzerLevels(sig) {
  const floorDbm = sig.floorDbm ?? SITE_FLOOR_DBM, peakDbm = floorDbm + sig.esN0Db;
  return { peakDbm, floorDbm, totalDbm: peakDbm + 10 * Math.log10(sig.rsMsps / ANALYZER_RBW_MHZ) };
}

// The analyzer's automatic span: the carrier with room on each side, and the band the modem is searching.
export const analyzerSpan = (sig, cfg) => ({
  lo: Math.min(sig.freqMHz - sig.rsMsps * 1.6, cfg.freqMHz - cfg.rsMsps), hi: Math.max(sig.freqMHz + sig.rsMsps * 1.6, cfg.freqMHz + cfg.rsMsps),
});

const carrier = (over) => {
  const sig = { rfMHz: 12500, loMHz: 10750, freqMHz: 1750, rsMsps: 5, esN0Db: 14, ...over };
  return { ...sig, levelDbm: analyzerLevels(sig).totalDbm };
};
const config = (over) => ({ lnbPower: true, freqMHz: 1750, rsMsps: 5, inverted: false, modcod: '8PSK 2/3', ...over });
const dbm = (x) => x.toFixed(1).replace('-', '−');
const STORM = carrier({ esN0Db: 9.5, floorDbm: SITE_FLOOR_DBM + 1 }); // ticket 6, whose note names the MODCOD the fix asks for

// Where every ticket's text may point: the boxes every ticket is worked from, and Your diagnosis. Never a control, a reading or a mark on the analyzer,
// and the same list for every ticket, so no shaded or plain word tells which check fails.
export const TICKET_SHOW = ['modemBox', 'siteBox', 'specBox', 'measureBox', 'checkBox', 'diagnosis'];

export const TICKETS = [
  {
    title: 'New site, nothing on the modem',
    what: 'An installer finished a new site and reports that the dish is peaked. The modem has never locked.',
    do: 'Start from the state at the top of the Modem box. Work the checks in order, and before each fix choose which check fails in Your diagnosis.',
    signal: carrier(), start: config({ lnbPower: false }),
    fixed: `The LNB draws power up the coax from the modem. With LNB power off, nothing arrives, so nothing else can be judged yet. With LNB power on, the noise floor on the analyzer rose about ${UNPOWERED_DROP_DB} dB, the sign that the LNB has power. Check LNB power first, because the check is quick and the fault is common.`,
    introduces: [], uses: ['lnb-power', 'lnb', 'noise-floor', 'dc-block', 'troubleshooting-method'],
  },
  {
    title: 'Carrier is on the analyzer, modem is searching',
    what: 'The work order gives the Carrier RF, in the Site record box. The modem was set up from a template used at another site.',
    signal: carrier(), start: config({ freqMHz: 1250 }),
    fixed: 'L-band is RF minus LO: 12500 − 10750 = 1750 MHz. An L-band value worked out for another site’s LO, here 1250 MHz, is one of the most common reasons a carrier will not lock.',
    introduces: [], uses: ['l-band', 'lo', 'sum-difference', 'search-range'],
  },
  {
    title: 'The modem worked until the LNB was replaced',
    what: 'A narrow carrier locked for months, then dropped the day a technician swapped the LNB.',
    do: 'Compare the carrier on the analyzer with the shaded search band.',
    signal: carrier({ freqMHz: 1751.5, rsMsps: 2 }), start: config({ rsMsps: 2 }),
    fixed: 'A new LNB’s LO can sit a megahertz or more from the LO printed on the LNB’s label, here the 10750 MHz in the Site record box. The carrier then moves by the same amount at L-band. Carrier center, in the What you can measure box, sat 1.5 MHz from the 1750 MHz in Receive frequency, in the Modem box. At 2 Msym/s the search range is only ±0.5 MHz in this model, so the modem could not find the carrier. Retuning to within ±0.5 MHz of Carrier center fixed the fault. If the carrier wanders later, the LO is drifting and the LNB needs replacing.',
    introduces: [], uses: ['lo', 'lnb', 'search-range', 'symbol-rate'],
  },
  {
    title: 'Right frequency, still searching',
    what: 'The modem matches the work order, and the carrier sits inside the shaded search band on the analyzer.',
    signal: carrier({ rsMsps: 7.5 }), start: config(),
    fixed: 'The −3 dB width, in the What you can measure box, equals the symbol rate at any roll-off, here 7.5 MHz. Occupied bandwidth, the full width of the carrier on the analyzer, depends on roll-off, so occupied bandwidth is a weaker estimate. Confirm the value with whoever transmits the carrier.',
    introduces: [], uses: ['symbol-rate', '3db-bandwidth', 'roll-off', 'occupied-bandwidth', 'search-range'],
  },
  {
    title: 'A C-band site that will not lock',
    what: 'Frequency and symbol rate match the work order for this C-band carrier, and Total carrier power, in the What you can measure box, is healthy. The Site record box gives the RF and the LNB LO. Spectrum inverted, in the Modem box, sets the spectral sense.',
    signal: carrier({ rfMHz: 3950, loMHz: 5150, freqMHz: 1200 }), start: config({ freqMHz: 1200 }),
    fixed: 'When the LO is above the RF, L-band equals LO minus RF, so higher RF becomes lower L-band and the spectrum is flipped. C-band LNBs commonly use a 5150 MHz LO. Many modems detect the flip automatically, but a modem set by hand must match.',
    introduces: [], uses: ['spectral-inversion', 'high-side-lo', 'l-band', 'lnb'],
  },
  {
    title: 'No data during a storm',
    what: 'Rain is falling hard at this site, and customers report no data.',
    do: 'Find what the Modem box and the What you can measure box can still tell you.',
    signal: STORM, start: config({ modcod: '16APSK 3/4' }),
    fixed: `The modem reads the MODCOD from the PLHEADER, so only the transmit side can change the MODCOD. Es/N0 fell below the threshold of 16APSK 3/4, so FEC failed. Rain lowers Total carrier power, here ${dbm(analyzerLevels(STORM).totalDbm)} dBm against ${dbm(analyzerLevels(carrier()).totalDbm)} dBm in clear sky in ticket 2, and adds noise, so Es/N0 falls. A second signal on the same frequency also lowers Es/N0, but Total carrier power barely moves, so the fall in Total carrier power here points to rain. You asked for ${bestModcod(STORM.esN0Db, STORM.rsMsps)}, the fastest MODCOD that keeps ${MARGINAL_DB} dB of margin. When the rain passes, ask for 16APSK 3/4 again.`,
    introduces: [], uses: ['rain-fade', 'es-n0', 'modcod', 'fec', 'plheader', 'link-margin', 'throughput', 'lock-state', 'overlay', 'service-identity', 'noise-floor', 'channel-power'],
  },
  {
    title: 'Two things wrong',
    what: 'A C-band site was rebuilt from an old Ku-band configuration.',
    do: 'Follow the Work the checks in this order box from the top, and choose Your diagnosis before each fix.',
    signal: carrier({ rfMHz: 3950, loMHz: 5150, freqMHz: 1200 }), start: config({ freqMHz: 1100 }),
    fixed: 'After the frequency fix, the carrier sat inside the shaded band, but the Modem box still read Searching, so a later check failed: Spectral sense. The Modem box shows Searching for several checks, so you work the checks in order.',
    introduces: [], uses: ['lo', 'l-band', 'spectral-inversion', 'high-side-lo', 'troubleshooting-method'],
  },
];

export const firstFault = (ticket) => modemState(ticket.start, ticket.signal).failing;

// A check clears when the modem moves on from reporting the check to a later one or to Locked. A move back clears nothing.
export const clearedCheck = (prev, now) => (prev !== null && (now === null || CHECK_IDS.indexOf(now) > CHECK_IDS.indexOf(prev)) ? prev : null);

// Records the diagnosis a check cleared under. A fault cleared once under its own diagnosis stays counted.
export const recordClear = (cleared, check, diagnosis) => (check === null || cleared[check] === check ? cleared : { ...cleared, [check]: diagnosis });

// One learner change, a cfg change or a diagnosis, applied to a state. Every other key of st is kept.
export function advance(st, sig, change = {}) {
  const cfg = { ...st.cfg, ...change.cfg }, diagnosis = st.diagnosisFrozen ? st.diagnosis : change.diagnosis ?? st.diagnosis;
  const r = modemState(cfg, sig), check = clearedCheck(st.failing, r.failing);
  const next = { ...st, cfg, diagnosis, failing: r.failing, diagnosisFrozen: st.diagnosisFrozen || r.state === 'locked', cleared: recordClear(st.cleared, check, diagnosis) };
  return { st: next, check };
}

// The cfg change that fixes one check, matching the ticket's signal.
export const fixFor = (check, sig) => ({
  power: { lnbPower: true }, frequency: { freqMHz: sig.freqMHz }, symbolRate: { rsMsps: sig.rsMsps },
  inversion: { inverted: isInverted(sig.rfMHz, sig.loMHz) }, quality: { modcod: bestModcod(sig.esN0Db, sig.rsMsps) },
})[check];

// The checks the modem reports in turn as each reported one is fixed. A check reported again means its fix cannot clear it, so the walk stops.
export function faultsOf(ticket) {
  const out = [];
  let cfg = ticket.start;
  for (let f = firstFault(ticket); f && !out.includes(f); f = modemState(cfg, ticket.signal).failing) { out.push(f); cfg = { ...cfg, ...fixFor(f, ticket.signal) }; }
  return out;
}

const mbps = (modcod, rsMsps) => framedThroughputMbps(modcod, rsMsps).toFixed(1);

// The ticket's line once the modem locks: solved only when each fault was diagnosed as the modem reported the fault.
export function ticketVerdict(ticket, cfg, cleared) {
  const sig = ticket.signal;
  if (modemState(cfg, sig).state !== 'locked') return { solved: false, text: null };
  const faults = faultsOf(ticket), best = bestModcod(sig.esN0Db, sig.rsMsps), f = faults.find((c) => cleared[c] !== c);
  const restart = 'Press Restart';
  if (f !== undefined) {
    const by = cleared[f];
    if (by === undefined) return { solved: false, text: `Locked, but ${CHECK_NAMES[f]} was set right while an earlier check was still failing, so no diagnosis tested that fix. ${restart} and fix the checks one at a time, in order.` };
    if (by === '') return { solved: false, text: `Locked, but ${CHECK_NAMES[f]} was fixed while Your diagnosis was empty. ${restart} and choose Your diagnosis before each fix.` };
    return { solved: false, text: `Locked, but ${CHECK_NAMES[f]} was fixed while Your diagnosis read ${CHECK_NAMES[by]}. Before each fix, choose the first check that fails in the Work the checks in this order box. ${restart} and work the checks again.` };
  }
  if (faults.includes('quality') && cfg.modcod !== best) {
    // The modem has locked, so the text may point at the request it asks for.
    return { solved: false, show: ['requestBox', 'sendRequest'], text: `Locked, but this gives up throughput. ${best} is the fastest MODCOD that keeps ${MARGINAL_DB} dB of margin, at ${mbps(best, sig.rsMsps)} Mbit/s, against ${mbps(cfg.modcod, sig.rsMsps)} Mbit/s for ${cfg.modcod}. Ask for ${best} in the Request to the transmit side box, in the Modem box, and press Send request.` };
  }
  return { solved: true, text: `Solved. ${ticket.fixed}` };
}

// The ticket's card: the Do until the modem locks, then the verdict. Until then nothing in it depends on what the learner set.
export const ticketParts = (ticket, verdict) => (verdict.text === null ? { what: ticket.what, do: ticket.do } : { what: ticket.what, after: verdict.text });

// A typed number, or null for empty, non-finite or out-of-range text.
export function parseEntry(raw, min, max) {
  const v = +raw;
  return raw === '' || !Number.isFinite(v) || v < min || v > max ? null : v;
}
// The line under the field when parseEntry rejects an entry, from the input's own limits.
export const REJECTED = {
  freqMHz: (min, max) => `Receive frequency, in the Modem box, takes an L-band frequency from ${min} to ${max} MHz, so the entry was not applied. L-band is the difference between the Carrier RF and the LNB LO.`,
  rsMsps: (min, max) => `Symbol rate, in the Modem box, takes a number from ${min} to ${max} Msym/s, so the entry was not applied.`,
};

export const REPORT_FIELDS = [
  ['start', 'Interference start time (UTC)', true, '2026-03-14 09:20'], ['end', 'End time, or ongoing', true, 'ongoing'], ['satellite', 'Satellite and transponder', true, 'SatLab-1, transponder 7'],
  ['carrier', 'Affected carrier', true, 'Carrier ID or service name'], ['location', 'Receive location', true, 'Site name, lat/long'],
  ['frequency', 'Carrier downlink RF (MHz)', true, '12500.0, not L-band'], ['polarization', 'Polarization', true, 'H (horizontal) or V (vertical)'], ['bandwidth', 'Interfering signal bandwidth (MHz)', true, '6, or CW for a tone'], ['type', 'Interfering signal type and center RF', true, 'Modulated, centered 12499 MHz'],
  ['level', 'Level, or C/I', false, 'C/I 6 dB'], ['pattern', 'Time pattern', false, 'steady, or every 8 s'], ['sites', 'Sites affected and not affected', true, 'Site A yes, Site B no'], ['beacon', 'Beacon behavior', false, 'steady'],
  ['checks', 'Checks already done', true, 'pointing, cabling, LNB'], ['impact', 'Service impact', true, 'FEC failing, no traffic'], ['capture', 'Spectrum capture file names', true, 'tp7_0920.png'],
  ['captureSettings', 'Capture span and RBW', true, 'span 50 MHz, RBW 100 kHz'], ['contact', 'Your name and 24-hour contact', true, 'NOC desk phone'],
];
export const REPORT_TAGS = { introduces: [], uses: ['interference-path', 'geolocation', 'polarization', 'c-i', 'rbw', 'span', 'beacon', 'transponder', 'l-band', 'noc', 'escalation', 'cw'] };
// The note under the Report box once nothing is missing, invalid or warned. Step 6 quotes it.
export const ALL_FILLED = 'All required fields are filled in.';

export const REPORT_EXAMPLE = {
  start: '2026-03-14 09:20', end: 'ongoing', satellite: 'SatLab-1 (fictional), transponder 7', carrier: 'SATLAB CH 1', location: 'Training Site A', frequency: '12500.0', polarization: 'H (horizontal)',
  bandwidth: '6', type: 'Modulated raised block, 6 MHz wide, centered about 12499 MHz, covering most of the carrier', level: 'C/I about 6 dB', pattern: 'Steady since onset', sites: 'Sites A and B both affected', beacon: 'Steady at both sites',
  checks: 'Weather clear, pointing and cabling verified, own transmit chain off', impact: 'Demod locked, FEC failing, no traffic', capture: 'example_tp7_0920.png', captureSettings: 'Span 50 MHz, RBW 100 kHz',
  contact: 'Training NOC, 24-hour desk',
};

// Learn's fictional site, Training Site L: the carrier in clear sky, and in heavy rain with the site's noise floor 1 dB up.
export const LEARN_SIGNALS = {
  clear: carrier({ rfMHz: 12100, loMHz: 10600, freqMHz: 1500, rsMsps: 6, esN0Db: 12 }),
  rain: carrier({ rfMHz: 12100, loMHz: 10600, freqMHz: 1500, rsMsps: 6, esN0Db: 6, floorDbm: SITE_FLOOR_DBM + 1 }),
};
// The modem as an old template left it: LNB power off, the L-band of a 10750 MHz LO, and an old work order's symbol rate.
export const LEARN_START = config({ lnbPower: false, freqMHz: 1350, rsMsps: 4 });
// The example report for Training Site L, with an L-band frequency and a start time that is not UTC for step 6 to correct.
// The interferer sits 1 MHz below Learn's carrier and covers most of the carrier, as the example's does at 12500 MHz.
export const LEARN_REPORT = { ...REPORT_EXAMPLE, type: `Modulated raised block, 6 MHz wide, centered about ${LEARN_SIGNALS.clear.rfMHz - 1} MHz, covering most of the carrier`, location: 'Training Site L', sites: 'Site L and one other site both affected', frequency: '1500', start: 'this morning' };

const NUMERIC = new Set(['frequency', 'bandwidth']);

function validUtc(text) {
  const m = text.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(?::\d{2})?(?: ?(?:UTC|Z))?$/);
  if (!m) return false;
  const date = new Date(`${m[1]}T${m[2]}:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(`${m[1]}T${m[2]}`); // Rejects rollovers like February 30.
}

export function buildReport(values) {
  const missing = REPORT_FIELDS.filter(([id, , required]) => required && !values[id]?.trim()).map(([, label]) => label);
  // A single tone has no width, so the bandwidth field also takes CW.
  const wellFormed = (id, v) => (id === 'start' ? validUtc(v) : !NUMERIC.has(id) || (id === 'bandwidth' && /^cw$/i.test(v)) || (/^(\d+\.?\d*|\.\d+)$/.test(v) && Number(v) > 0));
  const invalid = REPORT_FIELDS.filter(([id]) => values[id]?.trim() && !wellFormed(id, values[id].trim())).map(([, label]) => label);
  const rf = Number(values.frequency);
  // Under 100 MHz is a GHz value typed in the MHz field. 100 to 949 MHz holds real UHF downlinks, so no warning there (clarity-tickets-5, M6).
  const warning = rf > 0 && rf < 100 ? `That frequency looks like GHz. ${REPORT_FIELDS.find(([id]) => id === 'frequency')[1]} takes MHz, such as 12500.0 for 12.5 GHz.`
    : rf >= 950 && rf <= 2150 ? 'That frequency looks like L-band, the frequency between the LNB and the modem. Report the carrier’s downlink RF, the RF the work order gives.' : '';
  const lines = ['SATELLITE INTERFERENCE REPORT', ''];
  for (const [id, label] of REPORT_FIELDS) lines.push(`${label}: ${values[id]?.trim() || 'not provided'}`);
  return { text: lines.join('\n'), missing, invalid, warning };
}
// The note under the Report box. Each format hint shows only while a field the hint covers fails (clarity-learn-5, M4).
export function reportProblems(r) {
  const bad = (id) => r.invalid.includes(REPORT_FIELDS.find(([x]) => x === id)[1]);
  const format = [`Check the format of: ${r.invalid.map((l) => `“${l}”`).join(', ')}.`, (bad('frequency') || bad('bandwidth')) && 'MHz fields take a number only, such as 12500.0.',
    bad('bandwidth') && 'For a single tone, Interfering signal bandwidth (MHz) also takes CW.', bad('start') && 'The start time takes a UTC date and time, such as 2026-03-14 09:20.'];
  return [r.missing.length && `Still needed: ${r.missing.map((l) => `“${l}”`).join(', ')}.`, r.invalid.length && format.filter(Boolean).join(' '), r.warning].filter(Boolean).join(' ');
}
// The line after Copy report: plain only while the note under the Report box lists no problem (ponytail-13, Nice 3).
export const copiedNote = (r) => (reportProblems(r) ? 'Copied, but some fields still need fixing.' : 'Copied.');

export const ESCALATION = [
  ['Capture evidence first', 'Save spectrum captures with time, frequency, span and RBW before you change anything.'],
  ['Make local checks that change nothing', 'Check weather, the beacon, your own transmit status, recent changes, and whether cabling or the LNB looks wrong. If you connect an analyzer to a powered line, use a DC block.'],
  ['Call your NOC or service provider', 'The NOC can confirm your carrier’s status and whether other customers are affected.'],
  ['Compare another site', 'With the NOC, compare sites. If only you are affected, suspect your site, pointing or interference from a transmitter on the ground near you. If every site is affected, the cause is probably interference on the satellite, from an uplink.'],
  ['Report to the satellite operator', 'Send this report to the operator’s control center. Operators can measure and geolocate an uplink signal.'],
  ['Let the operator involve regulators', 'For persistent or intentional interference, the operator or the company licensed to transmit the carrier works with the national regulator. Do not transmit anything to counter the interference.'],
];
