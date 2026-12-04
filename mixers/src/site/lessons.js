// Guided steps for the C-band site. Each step builds a full site, and the step's three parts quote the model run on
// that setup, never the live site, so the text stays whole whatever the learner changes. `after` also gets the model
// run with the step's Do applied (`apply`), so What you'll see quotes real numbers.
import { DEMOD_HOLD_DB, MARGINAL_DB, RECEIVER_NAMES } from '../../../lib/receiver.js';
import { LO_HZ, runSite } from './cascade.js';
import { PRE_FILTERS, preFilterOf, productList } from './blocks.js';
import { channelsOf, dutyOf, oobeBlock, radarOutage, stateNames, stateShare } from './sources.js';
import { decodeSite, encodeSite, interfererDefault } from './url.js';
import { fmt, pctText } from './format.js';
import { siteVerdict } from './verdict.js';

const LO_MHZ = LO_HZ / 1e6;

export const siteResults = (site) => {
  const runs = Object.fromEntries(stateNames(site).map((s) => [s, runSite(site, s)]));
  return { runs, verdict: siteVerdict(site, runs) };
};

const row = (results, id, state = 'clear') => results.runs[state].carriers.find((c) => c.id === id);
const worst = (results, state = 'clear') => [...results.runs[state].carriers].sort((a, b) => a.marginDb - b.marginDb)[0];
const vsP1 = (st) => {
  const d = st.inDbm - st.p1dbInDbm;
  return `${fmt(Math.abs(d))} dB ${d > 0 ? 'past' : 'below'} the input P1dB of ${fmt(st.p1dbInDbm)} dBm`;
};
const allLocked = (results, state = 'clear') => results.runs[state].carriers.every((c) => c.state === 'locked');
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0]);
const idsIn = (results, state) => results.runs.clear.carriers.filter((c) => c.state === state).map((c) => c.id);
// shortcut: names every interferer "5G macro cell k", as the page does while the steps place only macro cells in products.
const named = (site, text) => site.interferers.reduce((t, i, k) => t.replaceAll(i.id, `5G macro cell ${k + 1}`), text);
const FEC_CLAUSE = 'the demodulator holds the carrier, but the receiver’s error correction fails';

// Interferers carry the same defaults as the Add button, so the page address stays short.
const add = (site, preset, n, change) => ({ ...site, interferers: [...site.interferers, { ...interfererDefault(preset, n), ...change }] });
// Geometry chosen so each step shows what its text says: the macro cell is at P1dB near 4 km, and the ASR-9 main beam
// breaks lock at 700 m from a 15 m tower. From a 30 m tower the dish sits too far down the radar's lower beam edge.
const nextDoor = (site) => add(site, 'macro5g', 1, { distanceM: 4000 });
const filtered = (site) => ({ ...nextDoor(site), preFilter: 'band40' });
const radarAt = (preset) => (site) => add(site, preset, 1, { distanceM: 700, heightM: 15 });
const DO_DISTANCE_M = 300;

export const SITE_LESSONS = [
  {
    title: 'A clean site',
    introduces: ['c-n-i', 'link-margin', 'lock-state'],
    uses: ['lna', 'p1db', 'compression', 'carrier', 'cn', 'frequency-conversion', 'lo'],
    stage: 'lna',
    show: ['siteChainBox', 'siteCarrierBox'],
    set: (site) => site,
    what: ({ site, results }) => `This receive site has a ${fmt(site.dish.diameterM)} m dish, a feed, an LNA, a cable and a downconverter, shown left to right in the C-band site chain box. `
      + `The downconverter mixes with a ${LO_MHZ} MHz LO, so 3400 to 4200 MHz comes out at ${3400 - LO_MHZ} to ${4200 - LO_MHZ} MHz. `
      + 'Three satellite carriers arrive with nothing else on the air. The Carriers table gives each carrier’s C/(N+I), lab 1’s C/N with the interference power added to the noise power, '
      + `and the value in the Need column, what the carrier’s MODCOD (modulation and coding setting) needs. The LNA input is ${vsP1(results.runs.clear.stages[0])}.`,
    do: ({ results }) => {
      const id = results.runs.clear.carriers[0].id;
      return `In the Carriers table, read ${id}’s C/(N+I), Need, Margin and State. Scroll the Carriers table right if the State column is off screen.`;
    },
    after: ({ results }) => `The Margin column is C/(N+I) minus Need: ${list(results.runs.clear.carriers.map((c) => `${fmt(c.marginDb)} dB for ${c.id}`))}. `
      + `The State column, at the right end of the Carriers table, turns the margin into what the receiver does: Locked at ${MARGINAL_DB} dB or more, Marginal from 0 to ${MARGINAL_DB} dB. `
      + `Below Need, ${FEC_CLAUSE}: Demod locked, FEC failing. When C/(N+I) itself falls below ${fmt(DEMOD_HOLD_DB, 0)} dB, the receiver loses the carrier: Lost. `
      + `The site passes only when every carrier is Locked${allLocked(results) ? ', as here' : ''}.`,
  },
  {
    title: 'A 5G macro cell next door',
    introduces: ['desensitization', 'spectral-regrowth'],
    uses: ['spur', 'noise-figure', 'lna', 'p1db', 'gain', 'compression', 'cn', 'c-n-i', 'intermodulation', 'link-margin', 'lock-state'],
    stage: 'lna',
    show: ['siteChainBox', 'siteStage', 'siteCarrierBox', 'siteProductBox'],
    set: nextDoor,
    what: ({ site, results }) => {
      const g = site.interferers.find((i) => i.type === '5g'), L = results.runs.clear.stages[0];
      return `A 5G macro cell now transmits from ${fmt(g.distanceM / 1000)} km away, at ${g.fMHz - g.bwMHz / 2} to ${g.fMHz + g.bwMHz / 2} MHz, just below the satellite carriers. `
        + `The LNA box shows the LNA input at ${fmt(L.inDbm)} dBm, ${vsP1(L)}, and the LNA panel under the chain says a weak carrier’s gain drops ${fmt(L.smallGainDropDb, 2)} dB. `
        + 'Near P1dB the LNA also widens the 5G block, which is called spectral regrowth.';
    },
    do: ({ site, results }) => `Compare c2’s C, N and C/(N+I) in the Carriers table with step 1’s. Then click the Downconverter box in the C-band site chain box, `
      + `and find “${named(site, row(results, 'c1').iBreakdown[0].label)} … Lands on c1” in the Products and spurs table.`,
    after: ({ site, results }) => {
      const g = site.interferers.find((i) => i.type === '5g'), clean = siteResults(decodeSite('')), D = results.runs.clear.stages[1];
      const c1 = row(results, 'c1'), c2 = row(results, 'c2'), past = D.inDbm - D.p1dbInDbm;
      return `C and N both fall about ${fmt(row(clean, 'c2').cDbm - c2.cDbm)} dB, so c2’s C/(N+I) stays at ${fmt(c2.esN0Db)} dB. This loss of sensitivity from a strong nearby signal is called desensitization. `
        + `The LNA box’s “peaks past P1dB” badge means the 5G signal’s average sits just below P1dB, but the 5G signal’s peaks, ${fmt(g.crestDb, 0)} dB higher (Crest factor on the 5G card), go past P1dB. `
        + `The downconverter input is ${fmt(Math.abs(past))} dB ${past > 0 ? 'past' : 'below'} the downconverter’s input P1dB, and ${named(site, c1.iBreakdown[0].label)} puts ${fmt(c1.iDbm)} dBm of interference on c1. `
        + `Carrier c1’s margin falls from ${fmt(row(clean, 'c1').marginDb)} dB to ${fmt(c1.marginDb)} dB, and ${allLocked(results) ? 'every carrier stays Locked' : 'not every carrier stays Locked'}.`;
    },
  },
  {
    title: 'Add the 4000 to 4200 MHz filter',
    introduces: [],
    uses: ['filter', 'insertion-loss', 'noise-floor', 'lna', 'p1db', 'link-margin'],
    stage: 'pre',
    show: ['sitePreFilter', 'siteStage', 'siteCarrierBox'],
    set: filtered,
    what: ({ site, results }) => {
      const L = results.runs.clear.stages[0], before = siteResults(nextDoor(decodeSite(''))), c1 = row(results, 'c1');
      const g = site.interferers.find((i) => i.type === '5g'), loss = preFilterOf(site.preFilter, site.preFilterEdit[site.preFilter]).lossAtDb(g.fMHz * 1e6);
      return `The Pre-filter box in the chain now holds a 4000 to 4200 MHz filter in front of the LNA. The Pre-filter panel under the chain shows a filter loss of ${fmt(loss)} dB at ${g.fMHz} MHz, the 5G frequency. `
        + `The LNA input falls from ${fmt(before.runs.clear.stages[0].inDbm)} dBm to ${fmt(L.inDbm)} dBm, ${vsP1(L)}. `
        + `Interference on c1 falls from ${fmt(row(before, 'c1').iDbm)} dBm to ${fmt(c1.iDbm)} dBm, and c1’s margin is now ${fmt(c1.marginDb)} dB.`;
    },
    do: () => 'Set Point to LNA output, above the spectrum, to see the 5G block drop. Then read Tsys in the Feed box in the C-band site chain box.',
    after: ({ site, results }) => {
      const clean = siteResults(decodeSite(''));
      return `The filter is not free. The filter’s ${fmt(site.preFilterEdit.band40.lossDb)} dB insertion loss sits in front of the LNA, where every tenth of a dB adds noise. `
        + `The Feed box’s Tsys rises from ${fmt(clean.runs.clear.tsysK, 0)} K to ${fmt(results.runs.clear.tsysK, 0)} K, so the noise floor rises. `
        + `Carrier c2’s margin falls from ${fmt(row(clean, 'c2').marginDb)} dB on the clean site to ${fmt(row(results, 'c2').marginDb)} dB.`;
    },
  },
  {
    title: 'Emission no site filter can remove',
    introduces: ['out-of-band-emission'],
    uses: ['filter', 'lna', 'carrier', 'link-margin', 'lock-state'],
    stage: 'lna',
    show: ['siteInterfererBox', 'siteCarrierBox', 'siteRejectionBox'],
    set: (site) => {
      const s = filtered(site);
      return { ...s, interferers: s.interferers.map((i) => ({ ...i, distanceM: 150 })) };
    },
    apply: (site) => ({ ...site, interferers: site.interferers.map((i) => ({ ...i, distanceM: DO_DISTANCE_M })) }),
    what: ({ site, results }) => {
      const g = site.interferers.find((i) => i.type === '5g'), L = results.runs.clear.stages[0], w = worst(results), m = idsIn(results, 'marginal');
      return `The 5G macro cell is now ${fmt(g.distanceM, 0)} m away, on a nearby rooftop. The filter still keeps the main 5G block weak, and the LNA input is only ${fmt(L.inDbm)} dBm. `
        + 'But a 5G transmitter also leaks a little power outside the transmitter’s own block. '
        + `The model assumes ${fmt(g.oobeDbmPerMHz, 0)} dBm per MHz, a regulatory limit, across 4000 to 4200 MHz, right on the carriers. `
        + `Carrier ${w.id} now has ${fmt(w.iDbm)} dBm of interference and ${fmt(w.marginDb)} dB of margin, so ${w.id} is ${RECEIVER_NAMES[w.state]}.`
        + `${m.length ? ` ${list(m)} ${m.length > 1 ? 'are' : 'is'} only Marginal, so the site fails.` : ''}`;
    },
    do: () => `Find “Out-of-band emission at the feed” on the 5G card in the Interferers section. Then type ${DO_DISTANCE_M} in the 5G card’s Distance.`,
    after: ({ site, results, doneResults }) => {
      const g = site.interferers.find((i) => i.type === '5g'), near = oobeBlock(g, site).avgDbm, far = oobeBlock({ ...g, distanceM: DO_DISTANCE_M }, site).avgDbm, w = worst(doneResults);
      return `Out-of-band emission at the feed falls from ${fmt(near)} dBm to ${fmt(far)} dBm, and ${allLocked(doneResults) ? 'every carrier is Locked again' : 'not every carrier is Locked'}, `
        + `${w.id} with ${fmt(w.marginDb)} dB of margin. Only distance helped, and no filter can: the emission sits on the same frequencies as the carriers, so any filter that passes the carriers passes the emission too. `
        + `The Rejection needed section said so at ${fmt(g.distanceM, 0)} m. The emission must be reduced at the 5G transmitter, or the site needs more distance or a barrier such as a building between the 5G antenna and the dish.`;
    },
  },
  {
    title: 'An airport radar sweeping past',
    introduces: ['radar-time-states', 'duty-cycle'],
    uses: ['main-lobe', 'side-lobe', 'lna', 'p1db', 'gain', 'lock-state', 'link-margin'],
    stage: 'lna',
    show: ['siteTabsBox', 'siteChainBox', 'siteCarrierBox'],
    set: radarAt('asr9'),
    what: ({ site }) => {
      const r9 = site.interferers.find((i) => i.type === 'radar');
      return `The site is back to no pre-filter and no 5G cell. An ASR-9 airport radar on a ${fmt(r9.heightM, 0)} m tower ${fmt(r9.distanceM, 0)} m away sweeps the radar beam past the site once every ${r9.scanPeriodS} s. `
        + 'The Radar time state tabs above the spectrum split each sweep into three states: between pulses, a side-lobe pulse and a main-beam pulse. '
        + `The ASR-9 sends a ${r9.pulseUs} µs pulse ${r9.prfHz} times a second, so the radar sends for only ${pctText(dutyOf(r9))} of the time, the radar’s duty cycle. `
        + `The model treats each state as steady, which is pessimistic for the ASR-9’s ${r9.pulseUs} µs pulses.`;
    },
    do: () => 'Click each Radar time state tab and watch the C-band site chain box and the Carriers table. Then scroll the Carriers table to the right to the Outage column.',
    after: ({ site, results }) => {
      const r9 = site.interferers.find((i) => i.type === 'radar'), side = results.runs[`side:${r9.id}`].stages[0], main = results.runs[`main:${r9.id}`].stages[0];
      // Each Outage cell, with carriers that read the same grouped together.
      const cells = new Map();
      for (const c of results.verdict.carriers) for (const e of c.events) cells.set(e.text, [...(cells.get(e.text) ?? []), c.id]);
      const quoted = [...cells].map(([t, ids]) => `“${t}” for ${list(ids)}`);
      return `In a side-lobe pulse the LNA input reaches ${fmt(side.inDbm)} dBm, and ${allLocked(results, `side:${r9.id}`) ? 'every carrier stays Locked' : 'not every carrier stays Locked'}. `
        + `The main beam covers the dish for ${Math.round(radarOutage(r9).dwellMs)} ms each sweep, but the radar sends for only ${pctText(dutyOf(r9))} of that time, `
        + `so a main-beam pulse is present ${pctText(stateShare(site, `main:${r9.id}`))} of the time, as the tab shows. Then the LNA input reaches ${fmt(main.inDbm)} dBm. `
        + `${quoted.length ? `The Outage cells read ${list(quoted)}. ` : ''}`
        + 'The receiver recovers between passes, so the pass rule judges the steady states and lists the main beam as an outage.';
    },
  },
  {
    title: 'Two cells make an in-band product',
    introduces: [],
    uses: ['intermodulation', 'two-tone-test', 'ip3', 'lna', 'filter', 'link-margin', 'lock-state'],
    stage: 'lna',
    show: ['siteProductBox', 'siteCarrierBox', 'siteRejectionBox', 'sitePreFilter'],
    set: (site) => add(add(site, 'macro5g', 1, { distanceM: 8000 }), 'macro5g', 2, { distanceM: 8000, fMHz: 3925 }),
    apply: (site) => ({ ...site, preFilter: 'band40' }),
    what: ({ site, results }) => {
      const [a, b] = site.interferers, fp = 2 * b.fMHz - a.fMHz;
      const alone = site.interferers.every((i) => siteVerdict({ ...site, interferers: [i] }).pass), fec = idsIn(results, 'fecFail');
      return `The site is back to no pre-filter. Two 5G macro cells ${fmt(a.distanceM / 1000)} km away transmit at ${a.fMHz} and ${b.fMHz} MHz. `
        + `${alone ? 'Either cell alone leaves every carrier Locked.' : 'Even alone, one of the cells costs a carrier the lock.'} Together the two cells mix in the LNA, which shows the same “peaks past P1dB” badge as step 2. `
        + `The third-order product 2 × ${b.fMHz} − ${a.fMHz} lands at ${fp} MHz (${fp - LO_MHZ} MHz in the IF column of the Products and spurs table), right on the carriers. `
        + idsIn(results, 'lost').map((id) => `${id}’s C/(N+I) is below ${fmt(DEMOD_HOLD_DB, 0)} dB, so the receiver loses ${id} completely: Lost. `).join('')
        + `${fec.length ? `${list(fec)} ${fec.length > 1 ? 'are' : 'is'} Demod locked, FEC failing: ${FEC_CLAUSE}.` : ''}`;
    },
    do: () => `In the Pre-filter box, choose ${PRE_FILTERS.band40.name}.`,
    after: ({ site, results, doneResults }) => {
      const [a, b] = site.interferers, origin = `2·${b.id} − ${a.id}`, gone = !productList(doneResults.runs.clear.nodes.ifOut).some((x) => x.origin === origin);
      return `The filter weakens both cells before the cells mix, as in step 3, so the ${named(site, origin)} product ${gone ? 'leaves' : 'stays in'} the Products and spurs table. `
        + `${allLocked(doneResults) ? 'Every carrier is Locked again' : 'Not every carrier is Locked'}, with margins of ${list(doneResults.runs.clear.carriers.map((c) => `${fmt(c.marginDb)} dB for ${c.id}`))}. `
        + 'A product that lands on the carriers can’t be filtered out after the product forms, so the filter must sit in front of the LNA.';
    },
  },
  {
    title: 'A weaker radar with longer pulses',
    introduces: [],
    uses: ['radar-time-states', 'duty-cycle', 'main-lobe', 'side-lobe', 'lock-state', 'link-margin'],
    stage: 'lna',
    show: ['siteTabsBox', 'siteChainBox', 'siteCarrierBox'],
    set: radarAt('asr11'),
    what: ({ site }) => {
      const r11 = site.interferers.find((i) => i.type === 'radar'), r9 = radarAt('asr9')(decodeSite('')).interferers[0], [short, long] = channelsOf(r11);
      return `Step 5’s ASR-9 had ${r9.pulseUs} µs pulses. An ASR-11 airport radar now stands in the same place, ${fmt(r11.distanceM, 0)} m away on a ${fmt(r11.heightM, 0)} m tower. `
        + `The ASR-11 transmits ${fmt(r9.peakEirpDbm - r11.peakEirpDbm)} dB less peak power, but after each ${short.pulseUs} µs pulse the ASR-11 sends an ${long.pulseUs} µs pulse ${fmt(long.fMHz - short.fMHz, 0)} MHz higher. `
        + 'Each pulse gets a row of the Radar shown list in the tabs above the spectrum.';
    },
    do: ({ site }) => {
      const r9 = radarAt('asr9')(decodeSite('')).interferers[0], long = channelsOf(site.interferers[0])[1];
      return `Click the Main-beam pulse tab and read c3’s state in the Carriers table. Then click the Side-lobe pulse tab, choose the ${long.pulseUs} µs pulse in the Radar shown list, `
        + `and compare the tab’s share with the ASR-9’s ${pctText(stateShare(radarAt('asr9')(decodeSite('')), `side:${r9.id}`))} from step 5.`;
    },
    after: ({ site, results }) => {
      const r11 = site.interferers[0], ch = channelsOf(r11), long = ch[1], r9site = radarAt('asr9')(decodeSite(''));
      // The Main-beam pulse tab opens on the pulse with the lowest margin, so quote that one.
      const main = ch.map((c) => `main:${c.id}`).reduce((p, q) => (worst(results, p).marginDb <= worst(results, q).marginDb ? p : q)), c3 = row(results, 'c3', main);
      return `In the main beam the LNA input reaches ${fmt(results.runs[main].stages[0].inDbm)} dBm, and c3 is ${RECEIVER_NAMES[c3.state]} with ${fmt(c3.marginDb)} dB of margin, because the ASR-11 is weaker. `
        + `But the Side-lobe pulse tab reads ${pctText(stateShare(site, `side:${long.id}`))} of the time for the ${long.pulseUs} µs pulse, against ${pctText(stateShare(r9site, `side:${r9site.interferers[0].id}`))} for the ASR-9. `
        + `The model treats each state as steady, which is optimistic for the ASR-11’s ${long.pulseUs} µs pulses, which wipe out many symbols in a row. `
        + 'A long pulse is much harder for the receiver’s error correction to ride through.';
    },
  },
];

export const lessonSite = (i) => SITE_LESSONS[i].set(decodeSite(''));
// The site still matches step i's text when it is the step's setup, or that setup with the step's Do done.
export const matchesStep = (i, site) => { const s = lessonSite(i), apply = SITE_LESSONS[i].apply; return [s, ...(apply ? [apply(s)] : [])].some((x) => encodeSite(x) === encodeSite(site)); };

// The three parts of step i, worked out from the step's own setup unless a site is given.
export function stepText(i, site = lessonSite(i)) {
  const l = SITE_LESSONS[i], results = siteResults(site), doneResults = l.apply ? siteResults(l.apply(site)) : results;
  return { what: l.what({ site, results }), do: l.do({ site, results }), after: l.after({ site, results, doneResults }) };
}
