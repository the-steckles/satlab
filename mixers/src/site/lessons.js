// Guided steps for the C-band site. Each step builds a full site, and its text quotes the live results.
import { RECEIVER_NAMES } from '../../../lib/receiver.js';
import { runSite } from './cascade.js';
import { preFilterOf } from './blocks.js';
import { channelsOf, dutyOf, oobeBlock, radarOutage, stateNames } from './sources.js';
import { decodeSite, interfererDefault } from './url.js';
import { fmt, pctText } from './format.js';
import { rejectionNeeded, siteVerdict } from './verdict.js';

const KIND_WORDS = { spur: 'a mixer spur', im3: 'a third-order product', triple: 'a triple beat', self: 'spectral regrowth', oobe: 'out-of-band emission', im2: 'a second-order product' };
const kindWords = (k) => KIND_WORDS[k] ?? 'interference';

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

// Interferers carry the same defaults as the Add button, so the page address stays short.
const add = (site, preset, n, change) => ({ ...site, interferers: [...site.interferers, { ...interfererDefault(preset, n), ...change }] });
// Geometry chosen so each step shows what its text says: the macro cell is at P1dB near 4 km, and the ASR-9 main beam
// breaks lock at 700 m from a 15 m tower. From a 30 m tower the dish sits too far down the radar's lower beam edge.
const nextDoor = (site) => add(site, 'macro5g', 1, { distanceM: 4000 });
const filtered = (site) => ({ ...nextDoor(site), preFilter: 'band40' });

export const SITE_LESSONS = [
  {
    title: 'A clean site',
    introduces: ['c-n-i', 'link-margin', 'lock-state'],
    uses: ['lna', 'p1db', 'compression', 'carrier', 'cn', 'frequency-conversion'],
    stage: 'lna',
    show: ['siteChainBox', 'siteCarrierBox'],
    set: (site) => site,
    text: ({ site, results }) => {
      const L = results.runs.clear.stages[0], rows = results.runs.clear.carriers;
      return `This receive site has a ${fmt(site.dish.diameterM)} m dish, a feed, an LNA, a cable and a downconverter, shown left to right in the C-band site chain box. `
        + `Three satellite carriers arrive with nothing else on the air. The Carriers table compares each carrier's C/(N+I) with the value in the Need column, which is what that carrier's MODCOD (the carrier's modulation and coding setting) needs to decode cleanly. `
        + `Carrier ${rows.map((c) => `${c.id} has ${fmt(c.marginDb)} dB of margin`).join(', ')}, so ${allLocked(results) ? 'every carrier is Locked' : 'not every carrier is Locked'}. `
        + `The LNA input is ${fmt(L.inDbm)} dBm, ${vsP1(L)}, so the LNA is far from compression.`;
    },
  },
  {
    title: 'A 5G macro cell next door',
    introduces: ['desensitization', 'spectral-regrowth'],
    uses: ['spur', 'noise-figure', 'lna', 'p1db', 'gain', 'compression', 'cn', 'c-n-i', 'intermodulation', 'link-margin', 'lock-state'],
    stage: 'lna',
    show: ['siteChainBox', 'siteStage', 'siteCarrierBox'],
    set: nextDoor,
    text: ({ site, results }) => {
      const g = site.interferers.find((i) => i.type === '5g'), clean = siteResults(decodeSite(''));
      const [L, D] = results.runs.clear.stages, c1 = row(results, 'c1'), c2 = row(results, 'c2');
      const hit = c1?.iBreakdown[0];
      return `A 5G macro cell now transmits from ${fmt(g.distanceM / 1000)} km away, at ${g.fMHz - g.bwMHz / 2} to ${g.fMHz + g.bwMHz / 2} MHz, just below the satellite carriers. `
        + `The LNA box in the chain shows the LNA input at ${fmt(L.inDbm)} dBm, ${vsP1(L)}, and the LNA panel under the chain says a weak carrier's gain drops ${fmt(L.smallGainDropDb, 2)} dB. `
        + `That gain drop alone barely moves C/N, because the drop lowers each carrier and the LNA's own noise together. Carrier c2's C/(N+I) is ${fmt(c2.esN0Db)} dB, against ${fmt(row(clean, 'c2').esN0Db)} dB on the clean site. `
        + `The harm comes from four other effects: the 5G block's spectral regrowth, products and spurs, noise from later stages once the LNA gain drops, and later stages compressing too. `
        + `Here the downconverter input is ${fmt(Math.abs(D.inDbm - D.p1dbInDbm))} dB ${D.inDbm > D.p1dbInDbm ? 'past' : 'below'} the downconverter's input P1dB`
        + `${hit ? `, and ${kindWords(hit.kind)} puts ${fmt(c1.iDbm)} dBm of interference on c1` : ''}. `
        + `Carrier c1's margin falls from ${fmt(row(clean, 'c1').marginDb)} dB to ${fmt(c1.marginDb)} dB, so ${allLocked(results) ? 'every carrier is still Locked, with less to spare' : 'not every carrier is Locked'}.`;
    },
  },
  {
    title: 'Add the 4000 to 4200 MHz filter',
    introduces: [],
    uses: ['filter', 'insertion-loss', 'noise-floor', 'lna', 'p1db', 'link-margin'],
    stage: 'pre',
    show: ['sitePreFilter', 'siteStage', 'siteCarrierBox'],
    set: filtered,
    text: ({ site, results }) => {
      const L = results.runs.clear.stages[0], before = siteResults(nextDoor(decodeSite(''))), clean = siteResults(decodeSite(''));
      const c1 = row(results, 'c1'), c2 = row(results, 'c2');
      const g = site.interferers.find((i) => i.type === '5g'), loss = preFilterOf(site.preFilter, site.preFilterEdit[site.preFilter]).lossAtDb(g.fMHz * 1e6);
      return `The Pre-filter box in the chain now holds a 4000 to 4200 MHz filter in front of the LNA. The Pre-filter panel under the chain shows a filter loss of ${fmt(loss)} dB at ${g.fMHz} MHz, the 5G frequency. `
        + `The LNA input falls from ${fmt(before.runs.clear.stages[0].inDbm)} dBm to ${fmt(L.inDbm)} dBm, ${vsP1(L)}. `
        + `Interference on c1 falls from ${fmt(row(before, 'c1').iDbm)} dBm to ${fmt(c1.iDbm)} dBm, and c1's margin is now ${fmt(c1.marginDb)} dB. `
        + `The filter is not free. The filter's ${fmt(site.preFilterEdit.band40.lossDb)} dB insertion loss sits in front of the LNA, where every tenth of a dB adds noise, so the noise floor rises. `
        + `Carrier c2's margin falls from ${fmt(row(clean, 'c2').marginDb)} dB on the clean site to ${fmt(c2.marginDb)} dB.`;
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
    text: ({ site, results }) => {
      const g = site.interferers.find((i) => i.type === '5g'), L = results.runs.clear.stages[0], w = worst(results);
      return `The 5G macro cell is now ${fmt(g.distanceM, 0)} m away, on a nearby rooftop. The filter still keeps the main 5G block weak, and the LNA input is only ${fmt(L.inDbm)} dBm. `
        + `But a 5G transmitter also leaks a little power outside the transmitter's own block. The model puts ${fmt(g.oobeDbmPerMHz)} dBm per MHz, the FCC limit for conducted power used here as if the limit were EIRP, across 4000 to 4200 MHz, right on the carriers. `
        + `The 5G card in the Interferers section shows ${fmt(oobeBlock(g, site).avgDbm)} dBm of out-of-band emission at the feed. Carrier ${w.id} now has ${fmt(w.iDbm)} dBm of interference and ${fmt(w.marginDb)} dB of margin, so ${w.id} is ${RECEIVER_NAMES[w.state]}. `
        + `A filter at the site can't fix this. The emission sits on the same frequencies as the carriers, so any filter that passes the carriers passes the emission too, and the Rejection needed list says so. `
        + `The emission must be reduced at the 5G transmitter, or the site needs more distance or a barrier such as a building between the 5G antenna and the dish.`;
    },
  },
  {
    title: 'An airport radar sweeping past',
    introduces: ['radar-time-states', 'duty-cycle'],
    uses: ['main-lobe', 'side-lobe', 'lna', 'p1db', 'gain', 'lock-state', 'link-margin'],
    stage: 'lna',
    show: ['siteTabsBox', 'siteCarrierBox'],
    set: (site) => add(site, 'asr9', 1, { distanceM: 700, heightM: 15 }),
    text: ({ site, results }) => {
      const r9 = site.interferers.find((i) => i.type === 'radar'), out = results.verdict.carriers.flatMap((c) => c.events).find((e) => e.kind === 'main');
      const sideKey = `side:${r9.id}`, side = results.runs[sideKey].stages[0], main = results.runs[`main:${r9.id}`].stages[0], o = radarOutage(r9), duty = dutyOf;
      const alt = { ...site, interferers: site.interferers.map((i) => (i === r9 ? { ...interfererDefault('asr11', 1), distanceM: r9.distanceM, bearingDeg: r9.bearingDeg, heightM: r9.heightM } : i)) };
      // The ASR-11 sends a short and a long pulse in turn, each its own channel, so its main beam is the worse of the two.
      const r11 = alt.interferers.find((i) => i.preset === 'asr11'), altRes = siteResults(alt), ch = channelsOf(r11);
      const altMain = ch.map((c) => worst(altRes, `main:${c.id}`)).reduce((a, b) => (a.marginDb <= b.marginDb ? a : b));
      const longUs = Math.max(...ch.map((c) => c.pulseUs)), duty11 = ch.reduce((d, c) => d + duty(c), 0);
      return `An ASR-9 airport radar on a ${fmt(r9.heightM, 0)} m tower ${fmt(r9.distanceM, 0)} m away sweeps the radar beam past the site once every ${r9.scanPeriodS} s. The Radar time state tabs above the spectrum split each sweep into three states. Click each tab to see the chain and the Carriers table in that state. `
        + `Between pulses the radar sends nothing. During a side-lobe pulse the LNA input reaches ${fmt(side.inDbm)} dBm, and ${allLocked(results, sideKey) ? 'every carrier stays Locked' : 'not every carrier stays Locked'}. `
        + `For about ${Math.round(o.dwellMs)} ms per sweep the main beam points at the dish, and the LNA input reaches ${fmt(main.inDbm)} dBm, ${vsP1(main)}. `
        + `The LNA gain collapses, noise from later stages takes over, and the Outage column in the Carriers table reads "${out ? out.text : 'None'}". `
        + `The site still ${results.verdict.pass ? 'passes' : 'fails'}, because a main-beam pass never fails the site. The model treats each state as steady, which is pessimistic for a short pulse that the receiver's error correction can often ride through. `
        + `An ASR-11 in the same place peaks ${fmt(r9.peakEirpDbm - r11.peakEirpDbm)} dB lower, so the ASR-11 main beam leaves ${altMain.id} ${RECEIVER_NAMES[altMain.state]} with ${fmt(altMain.marginDb)} dB of margin. `
        + `But the long ASR-11 pulse lasts ${longUs} µs against ${r9.pulseUs} µs, so ASR-11 pulses fill ${pctText(duty11)} of the time against ${pctText(duty(r9))} for the ASR-9. `
        + "A long ASR-11 pulse wipes out many more symbols in a row, so a long pulse is much harder for the receiver's error correction to ride through. The model treats every pulse as steady, so the tables do not show that difference. "
        + `To see the ASR-11 tables, remove the ASR-9 in the Interferers section, add an ASR-11, and set the ASR-11 distance to ${fmt(r9.distanceM, 0)} m and height to ${fmt(r9.heightM, 0)} m.`;
    },
  },
  {
    title: 'Two cells make an in-band product',
    introduces: [],
    uses: ['intermodulation', 'two-tone-test', 'ip3', 'lna', 'filter', 'link-margin', 'lock-state'],
    stage: 'lna',
    show: ['siteProductBox', 'siteCarrierBox', 'siteRejectionBox'],
    set: (site) => add(add(site, 'macro5g', 1, { distanceM: 8000 }), 'macro5g', 2, { distanceM: 8000, fMHz: 3925 }),
    text: ({ site, results }) => {
      const [a, b] = site.interferers, c2 = row(results, 'c2'), fp = 2 * b.fMHz - a.fMHz;
      const alone = site.interferers.every((i) => siteVerdict({ ...site, interferers: [i] }).pass);
      const origin = `2·${b.id} − ${a.id}`, made = results.runs.clear.nodes.ifOut.blocks.filter((x) => x.origin === origin).sort((p, q) => q.avgDbm - p.avgDbm);
      const name = (i) => `5G macro cell ${site.interferers.indexOf(i) + 1}`;
      const rej = c2 && !results.verdict.carriers.find((c) => c.id === 'c2').pass ? rejectionNeeded(site, 'c2', { runs: results.runs }).find((x) => x.interfererId === b.id) : null;
      return `Two 5G macro cells ${fmt(a.distanceM / 1000)} km away transmit at ${a.fMHz} and ${b.fMHz} MHz, both below the satellite carriers. `
        + `${alone ? 'Either cell alone leaves every carrier Locked.' : 'Even alone, one of the cells costs a carrier the lock.'} Together the two cells mix in the LNA and the downconverter. `
        + `The third-order product 2 × ${b.fMHz} − ${a.fMHz} lands at ${fp} MHz, inside the receive band${made[0] ? `, and spreads ${fmt(made[0].bwHz / 1e6, 0)} MHz wide across the carriers` : ''}. `
        + `${made.length ? `The Products and spurs table lists 2·${name(b)} − ${name(a)} at ${made.map((x) => `${fmt(x.avgDbm)} dBm from the ${x.id.startsWith('lna:') ? 'LNA' : 'downconverter'}`).join(' and ')}. ` : ''}`
        + `Carrier c2 now has ${fmt(c2.iDbm)} dBm of interference and ${fmt(c2.marginDb)} dB of margin, so c2 is ${RECEIVER_NAMES[c2.state]}. `
        + `A product that lands on the carriers can't be filtered out after the product forms. `
        + `${rej?.dB ? `The Rejection needed list shows that ${fmt(rej.dB)} dB more rejection at ${b.fMHz} MHz, in front of the LNA, restores Locked on c2. ` : ''}`
        + 'A filter in front of the LNA weakens both cells before the cells mix, like the 4000 to 4200 MHz filter from step 3.';
    },
  },
];

export const lessonSite = (i) => SITE_LESSONS[i].set(decodeSite(''));
