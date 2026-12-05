// Guided steps for the C-band site. Each step builds a full site, and the step's three parts quote the model run on
// that setup, never the live site, so the text stays whole whatever the learner changes. `after` also gets the model
// run with the step's Do applied (`apply`), so What you'll see quotes real numbers.
import { DEMOD_HOLD_DB, MARGINAL_DB, RECEIVER_NAMES } from '../../../lib/receiver.js';
import { TERMS } from '../../../lib/suite.js';
import { LO_HZ, runSite } from './cascade.js';
import { PRE_FILTERS, preFilterOf, productList } from './blocks.js';
import { channelsOf, dutyOf, oobeBlock, radarOutage, stateNames, stateShare } from './sources.js';
import { decodeSite, encodeSite, interfererDefault } from './url.js';
import { fmt, pctText } from './format.js';
import { SITE_KINDS, densityDbm } from './plots.js';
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
// How far the 5G block stands above the noise floor at the LNA output, per MHz as the spectrum draws both.
const fiveGOverFloor = (site, results) => {
  const g = site.interferers.find((i) => i.type === '5g'), n = results.runs.clear.nodes.lnaOut;
  return densityDbm(n.blocks.find((b) => b.id === g.id)) - (n.noiseDbmPerHz + 60);
};
const allLocked = (results, state = 'clear') => results.runs[state].carriers.every((c) => c.state === 'locked');
const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0]);
const idsIn = (results, state) => results.runs.clear.carriers.filter((c) => c.state === state).map((c) => c.id);
// shortcut: names every interferer "5G macro cell k", as the page does while the steps place only macro cells in products.
const named = (site, text) => site.interferers.reduce((t, i, k) => t.replaceAll(i.id, `5G macro cell ${k + 1}`), text);
// Margins read to two decimals, as the Margin column does, so a margin just under 1 dB never reads 1.0 beside Marginal.
const mdb = (x) => fmt(x, 2);
// Each Outage cell's state name, with carriers that read the same grouped together. The cell text starts with the name.
const outageCells = (results) => {
  const cells = new Map();
  for (const c of results.verdict.carriers) for (const e of c.events) {
    const name = Object.values(RECEIVER_NAMES).find((n) => e.text.startsWith(n));
    cells.set(name, [...(cells.get(name) ?? []), c.id]);
  }
  return [...cells].map(([name, ids]) => `“${name}” for ${list(ids)}`);
};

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
    what: ({ site, results }) => `This receive site has a ${fmt(site.dish.diameterM)} m dish, a feed, an empty Pre-filter box, an LNA, a cable and a downconverter, shown left to right in the C-band site chain box. `
      + `The downconverter mixes with a ${LO_MHZ} MHz LO, so 3400 to 4200 MHz comes out at ${3400 - LO_MHZ} to ${4200 - LO_MHZ} MHz. `
      + 'Three satellite carriers arrive with no interferer. The Carriers table gives each carrier’s C/(N+I), lab 1’s C/N with the interference power added to the noise power, '
      + `and the Need column, the C/(N+I) the carrier’s MODCOD (modulation and coding setting) needs. The LNA input is ${vsP1(results.runs.clear.stages[0])}.`,
    do: ({ results }) => {
      const id = results.runs.clear.carriers[0].id;
      return `In the Carriers table, read ${id}’s C/(N+I), Need, Margin and State. The I column shows only tiny products the carriers make with each other. Scroll the Carriers table right if the State column is off screen.`;
    },
    after: ({ results }) => `The Margin column is C/(N+I) minus Need: ${list(results.runs.clear.carriers.map((c) => `${mdb(c.marginDb)} dB for ${c.id}`))}. `
      + `The State column, at the right end of the Carriers table, turns the margin into what the receiver does: Locked at ${MARGINAL_DB} dB or more, Marginal from 0 to ${MARGINAL_DB} dB. `
      + 'Below Need, the demodulator, the receiver stage that recovers the symbols, still holds the carrier, but the receiver’s forward error correction (FEC) fails: Demod locked, FEC failing. '
      + `When C/(N+I) itself falls below ${fmt(DEMOD_HOLD_DB, 0)} dB, the receiver loses the carrier: Lost. `
      + `The site passes only when every carrier is Locked${allLocked(results) ? ', as here' : ''}.`,
  },
  {
    title: 'A 5G macro cell next door',
    introduces: ['desensitization', 'spectral-regrowth'],
    uses: ['spur', 'noise-figure', 'lna', 'p1db', 'gain', 'compression', 'cn', 'c-n-i', 'intermodulation', 'link-margin', 'lock-state'],
    stage: 'lna',
    show: ['siteChainBox', 'siteStage', 'siteCarrierBox', 'siteProductBox', 'siteSpecBox', 'siteInterfererBox'],
    set: nextDoor,
    what: ({ site, results }) => {
      const g = site.interferers.find((i) => i.type === '5g'), [L, D] = results.runs.clear.stages;
      return `A 5G macro cell transmits from ${fmt(g.distanceM / 1000)} km away, at ${g.fMHz - g.bwMHz / 2} to ${g.fMHz + g.bwMHz / 2} MHz, below the carriers. `
        + `The LNA box shows the LNA input at ${fmt(L.inDbm)} dBm, ${vsP1(L)}. `
        + 'A strong signal near P1dB lowers the gain for every signal passing through, so the weak carriers lose gain too. '
        + `The LNA box’s “peaks past P1dB” badge means the 5G average sits below P1dB, but the 5G peaks, ${fmt(g.crestDb, 0)} dB higher (Crest factor on the ${named(site, g.id)} card in the Interferers section), go past P1dB.`
        + `${D.inDbm > D.p1dbInDbm ? ' After the LNA’s gain, the 5G average itself is past the downconverter’s P1dB: the Downconverter box’s “past P1dB” badge.' : ''}`;
    },
    do: ({ site, results }) => {
      const c2 = row(siteResults(decodeSite('')), 'c2'), D = results.runs.clear.stages[1];
      return `Compare c2’s C, N and C/(N+I) in the Carriers table with step 1’s ${fmt(c2.cDbm)} dBm, ${fmt(c2.nDbm)} dBm and ${fmt(c2.esN0Db)} dB. `
        + `Set Point to LNA output, above the spectrum, to see the LNA widen the 5G block near P1dB, which is called spectral regrowth, “${SITE_KINDS.self.name}” in the spectrum legend. `
        + `Click the Downconverter box in the C-band site chain box, read the Downconverter panel under the chain, and note that the downconverter’s own input is ${D.inDbm > D.p1dbInDbm ? 'past' : 'below'} P1dB. `
        + `Find “${named(site, row(results, 'c1').iBreakdown[0].label)} … Lands on c1” in the Products and spurs table.`;
    },
    after: ({ site, results }) => {
      const clean = siteResults(decodeSite('')), [L, D] = results.runs.clear.stages, c1 = row(results, 'c1'), c2 = row(results, 'c2'), top = c1.iBreakdown[0];
      return `The LNA loses ${fmt(L.smallGainDropDb, 2)} dB of gain and the compressed downconverter ${fmt(D.smallGainDropDb, 2)} dB, so C and N both fall ${fmt(L.smallGainDropDb + D.smallGainDropDb)} dB, `
        + `and c2’s C/(N+I) stays at ${fmt(c2.esN0Db)} dB. The downconverter’s noise counts for little here, `
        + 'but when a strong signal takes enough LNA gain for that noise to count, the noise floor rises against the carrier, and C/(N+I) falls. '
        + 'That loss of sensitivity is called desensitization, which step 5’s radar shows. '
        + `The cost is the downconverter mixer’s spur on c1. Of the spur’s ${fmt(top.blockDbm)} dBm in the Products and spurs table, only the ${fmt(c1.iDbm)} dBm in c1’s bandwidth counts, `
        + `so c1’s margin falls from ${mdb(row(clean, 'c1').marginDb)} dB to ${mdb(c1.marginDb)} dB.`;
    },
  },
  {
    title: 'The 4000 to 4200 MHz filter in place',
    introduces: ['tsys'],
    uses: ['filter', 'insertion-loss', 'noise-floor', 'lna', 'p1db', 'link-margin'],
    stage: 'pre',
    show: ['sitePreFilter', 'siteStage', 'siteCarrierBox', 'siteSpecBox'],
    set: filtered,
    what: ({ site, results }) => {
      const L = results.runs.clear.stages[0], before = siteResults(nextDoor(decodeSite(''))), c1 = row(results, 'c1');
      const g = site.interferers.find((i) => i.type === '5g'), loss = preFilterOf(site.preFilter, site.preFilterEdit[site.preFilter]).lossAtDb(g.fMHz * 1e6);
      return `The Pre-filter box in the chain now holds a 4000 to 4200 MHz filter in front of the LNA. The Pre-filter panel under the chain shows a filter loss of ${fmt(loss)} dB at ${g.fMHz} MHz, the 5G frequency. `
        + `The LNA input falls from ${fmt(before.runs.clear.stages[0].inDbm)} dBm to ${fmt(L.inDbm)} dBm, ${vsP1(L)}. `
        + `Interference on c1 falls from ${fmt(row(before, 'c1').iDbm)} dBm to ${fmt(c1.iDbm)} dBm, and c1’s margin is now ${mdb(c1.marginDb)} dB.`;
    },
    do: ({ site, results }) => `Set Point to LNA output, above the spectrum, and find the 5G block, now ${fiveGOverFloor(site, results) >= 0 ? 'above' : 'below'} the noise floor. Then read Tsys, the system noise temperature, in the Feed box in the C-band site chain box.`,
    after: ({ site, results }) => {
      const clean = siteResults(decodeSite('')), now = fiveGOverFloor(site, results), was = fiveGOverFloor(nextDoor(decodeSite('')), siteResults(nextDoor(decodeSite(''))));
      const side = (d) => `${fmt(Math.abs(d))} dB ${d >= 0 ? 'above' : 'below'} the noise floor`;
      return `At the LNA output the 5G block now sits ${side(now)}. In step 2 the 5G block stood ${side(was)}. `
        + `The filter is not free. The filter’s ${fmt(site.preFilterEdit.band40.lossDb)} dB insertion loss sits in front of the LNA, where every tenth of a dB adds noise. `
        + `Tsys is ${TERMS.Tsys[0].toLowerCase()}${TERMS.Tsys.slice(1)} `
        + `The Feed box’s Tsys rises from ${fmt(clean.runs.clear.tsysK, 0)} K to ${fmt(results.runs.clear.tsysK, 0)} K, so the noise floor rises. `
        + `Carrier c2’s margin falls from ${mdb(row(clean, 'c2').marginDb)} dB on the clean site to ${mdb(row(results, 'c2').marginDb)} dB.`;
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
        + `Carrier ${w.id} now has ${fmt(w.iDbm)} dBm of interference and ${mdb(w.marginDb)} dB of margin, so ${w.id} is ${RECEIVER_NAMES[w.state]}.`
        + `${m.length ? ` ${m.length > 1 ? 'Carriers' : 'Carrier'} ${list(m)} ${m.length > 1 ? 'are' : 'is'} only Marginal, so the site fails.` : ''}`;
    },
    do: ({ site }) => { const card = `${named(site, site.interferers.find((i) => i.type === '5g').id)} card`;
      return `Read the Rejection needed section. Find “Out-of-band emission at the feed” on the ${card} in the Interferers section. Then type ${DO_DISTANCE_M} in the ${card}’s Distance.`; },
    after: ({ site, results, doneResults }) => {
      const g = site.interferers.find((i) => i.type === '5g'), near = oobeBlock(g, site).avgDbm, far = oobeBlock({ ...g, distanceM: DO_DISTANCE_M }, site).avgDbm, w = worst(doneResults);
      return `Out-of-band emission at the feed falls from ${fmt(near)} dBm to ${fmt(far)} dBm, and ${allLocked(doneResults) ? 'every carrier is Locked again' : 'not every carrier is Locked'}, `
        + `${w.id} with ${mdb(w.marginDb)} dB of margin. The ${named(site, g.id)} card gives the emission at the feed, and the Carriers table reads C, N and I at the IF output. Distance helped, and no filter can: the emission sits on the same frequencies as the carriers, so any filter that passes the carriers passes the emission. `
        + `The Rejection needed section said so at ${fmt(g.distanceM, 0)} m. The emission must be reduced at the 5G transmitter, or the site needs more distance or a barrier such as a building between the 5G antenna and the dish.`;
    },
  },
  {
    title: 'An airport radar sweeping past',
    introduces: ['radar-time-states', 'duty-cycle'],
    uses: ['main-lobe', 'side-lobe', 'lna', 'p1db', 'gain', 'lock-state', 'link-margin', 'desensitization', 'tsys'],
    stage: 'lna',
    show: ['siteTabsBox', 'siteChainBox', 'siteCarrierBox'],
    set: radarAt('asr9'),
    what: ({ site }) => {
      const r9 = site.interferers.find((i) => i.type === 'radar');
      return `The site is back to no pre-filter and no 5G cell. An ASR-9 airport radar on a ${fmt(r9.heightM, 0)} m tower ${fmt(r9.distanceM, 0)} m away sweeps the radar beam past the site once every ${r9.scanPeriodS} s. `
        + 'The Radar time state tabs above the spectrum split each sweep into three states: between pulses, a side-lobe pulse and a main-beam pulse. '
        + `The ASR-9 sends a ${r9.pulseUs} µs pulse ${r9.prfHz} times a second, so the radar sends for only ${pctText(dutyOf(r9))} of the time, the radar’s duty cycle. `
        + `The ASR-9 sends near ${r9.fMHz} MHz, outside the receive band, so the radar lands on no carrier and adds nothing to the I column. `
        + `Each main-beam pass covers the dish for ${Math.round(radarOutage(r9).dwellMs)} ms.`;
    },
    do: ({ results }) => {
      const quoted = outageCells(results);
      return `Click each Radar time state tab and watch the C-band site chain box and the Carriers table. Then scroll the Carriers table to the right to the Outage column${quoted.length ? `, which reads ${list(quoted)}` : ''}.`;
    },
    after: ({ site, results }) => {
      const r9 = site.interferers.find((i) => i.type === 'radar'), m = `main:${r9.id}`, main = results.runs[m].stages[0];
      const w = worst(results, m), wc = row(results, w.id), dwell = Math.round(radarOutage(r9).dwellMs);
      return `In the main beam the LNA input reaches ${fmt(main.inDbm)} dBm, ${fmt(main.inDbm - main.p1dbInDbm)} dB past the LNA’s input P1dB, so the LNA’s gain collapses. `
        + `Carrier ${w.id}’s C falls from ${fmt(wc.cDbm)} to ${fmt(w.cDbm)} dBm, and the Feed box’s Tsys jumps from ${fmt(results.runs.clear.tsysK, 0)} K to ${fmt(results.runs[m].tsysK, 0)} K: desensitization. `
        + `A main-beam pulse is present ${pctText(stateShare(site, m))} of the time, yet the Outage cells report ${dwell} ms, because the model counts the pass as one steady state. `
        + `Error correction rides through most ${r9.pulseUs} µs hits, so the steady model is pessimistic. `
        + 'The pass rule judges only the between-pulses and side-lobe states, so the site still passes. The main-beam pass shows up only in the Outage column.';
    },
  },
  {
    title: 'Two cells make an in-band product',
    introduces: [],
    uses: ['intermodulation', 'two-tone-test', 'ip3', 'lna', 'filter', 'link-margin', 'lock-state'],
    stage: 'lna',
    show: ['siteProductBox', 'siteCarrierBox', 'sitePreFilter'],
    set: (site) => add(add(site, 'macro5g', 1, { distanceM: 8000 }), 'macro5g', 2, { distanceM: 8000, fMHz: 3925 }),
    apply: (site) => ({ ...site, preFilter: 'band40' }),
    what: ({ site, results }) => {
      const [a, b] = site.interferers, fp = 2 * b.fMHz - a.fMHz, origin = `2·${b.id} − ${a.id}`;
      // The product's level in each stage, as the Products and spurs table lists the two rows.
      const lvl = (pre) => productList(results.runs.clear.nodes.ifOut).find((x) => x.origin === origin && x.id.startsWith(pre))?.avgDbm ?? -Infinity;
      const dc = lvl('dc:') > lvl('lna:') && results.runs.clear.stages[1].pastP1dB ? 'and again, more strongly, in the overdriven downconverter' : 'and again in the downconverter';
      const alone = site.interferers.every((i) => siteVerdict({ ...site, interferers: [i] }).pass), fec = idsIn(results, 'fecFail');
      return `The site is back to no pre-filter. Two 5G macro cells ${fmt(a.distanceM / 1000)} km away transmit at ${a.fMHz} and ${b.fMHz} MHz. `
        + `${alone ? 'Either cell alone leaves every carrier Locked.' : 'Even alone, one of the cells costs a carrier the lock.'} Together the two cells mix in the LNA ${dc}, so the product appears twice in the Products and spurs table. `
        + `The third-order product 2 × ${b.fMHz} − ${a.fMHz} (${named(site, origin)} in the table) lands at ${fp} MHz (${fp - LO_MHZ} MHz in the IF column), right on the carriers. `
        + idsIn(results, 'lost').map((id) => `Carrier ${id}’s C/(N+I) is below ${fmt(DEMOD_HOLD_DB, 0)} dB, so the receiver loses ${id} completely: Lost. `).join('')
        + `${fec.length ? `${fec.length > 1 ? 'Carriers' : 'Carrier'} ${list(fec)} ${fec.length > 1 ? 'are' : 'is'} Demod locked, FEC failing.` : ''}`;
    },
    do: () => `In the Pre-filter box, choose ${PRE_FILTERS.band40.name}.`,
    after: ({ site, results, doneResults }) => {
      const [a, b] = site.interferers, origin = `2·${b.id} − ${a.id}`, gone = !productList(doneResults.runs.clear.nodes.ifOut).some((x) => x.origin === origin);
      return `The filter weakens both cells before the cells mix, as in step 3, so the ${named(site, origin)} product ${gone ? 'leaves' : 'stays in'} the Products and spurs table. `
        + `${allLocked(doneResults) ? 'Every carrier is Locked again' : 'Not every carrier is Locked'}, with margins of ${list(doneResults.runs.clear.carriers.map((c) => `${mdb(c.marginDb)} dB for ${c.id}`))}. `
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
        + 'Once a pulse tab is chosen, a Radar shown list under the tabs offers each pulse.';
    },
    do: ({ site }) => {
      const r9 = radarAt('asr9')(decodeSite('')).interferers[0], long = channelsOf(site.interferers[0])[1];
      return `Click the Main-beam pulse tab and read c3’s state in the Carriers table. Then click the Side-lobe pulse tab, choose the ${long.pulseUs} µs pulse in the Radar shown list, `
        + `and compare the percentage under the tab name with the ASR-9’s ${pctText(stateShare(radarAt('asr9')(decodeSite('')), `side:${r9.id}`))} from step 5.`;
    },
    after: ({ site, results }) => {
      const r11 = site.interferers[0], ch = channelsOf(r11), long = ch[1], r9site = radarAt('asr9')(decodeSite('')), r9 = r9site.interferers[0];
      // Carriers whose margin the long side-lobe pulse moves, against between pulses.
      const hit = results.runs[`side:${long.id}`].carriers.filter((c) => mdb(c.marginDb) !== mdb(row(results, c.id).marginDb));
      // The Main-beam pulse tab opens on the pulse with the lowest margin, so quote that one.
      const main = ch.map((c) => `main:${c.id}`).reduce((p, q) => (worst(results, p).marginDb <= worst(results, q).marginDb ? p : q)), c3 = row(results, 'c3', main);
      return `In the main beam the LNA input reaches ${fmt(results.runs[main].stages[0].inDbm)} dBm, and c3 is ${RECEIVER_NAMES[c3.state]} with ${mdb(c3.marginDb)} dB of margin, because the ASR-11 is weaker. `
        + `The Side-lobe pulse tab reads ${pctText(stateShare(site, `side:${long.id}`))} for the ${long.pulseUs} µs pulse, against ${pctText(stateShare(r9site, `side:${r9site.interferers[0].id}`))} for the ASR-9. `
        + `${hit.length ? hit.map((c) => `Carrier ${c.id}’s margin falls from ${mdb(row(results, c.id).marginDb)} dB to ${mdb(c.marginDb)} dB in the side-lobe pulse. `).join('') : ''}`
        + `${Object.values(results.runs).every((run) => run.carriers.every((c) => c.state === 'locked')) ? 'This ASR-11 leaves every carrier Locked in every state, so the site passes. ' : `This ASR-11 costs a carrier the lock in some state, and the site ${results.verdict.pass ? 'passes' : 'fails'}. `}`
        + `A steady model is pessimistic when each pulse is short enough for error correction to ride through, as with step 5’s ${r9.pulseUs} µs pulses. `
        + `A steady model is optimistic when one pulse wipes out more symbols in a row than error correction can fix. Long pulses such as the ${long.pulseUs} µs pulse are the ones to watch.`;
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
