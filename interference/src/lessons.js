// The Experiments tab. Each sets a scenario, then explains the scenario in parts (what, do, and after where the text has an outcome) with the readings at the start, so the text stays true once the learner acts.
// show lists the rows the text may point at (ROW_NAMES keys).
// A Try question quotes the start too, and the answer shows on screen once the learner makes the change.
import { DEFAULTS, evaluate, lockShare, SYSTEM_TEMP_K, usableShare } from './model.js';
import { SLIDERS } from './controls.js';
import { marginText, num, sign } from './readouts.js';
import { I, mergeState } from './steps.js';
import { throughputMbps } from '../../lib/modcods.js';

const pct = (v) => `${Math.round(v * 100)}%`;
const LEVEL = 'Level relative to nominal carrier, in the Simulated interference box';
const TRY = 'Try this yourself: ';

// The parameters an experiment opens with: the setup over today's defaults, as main.js applies them.
export function lessonParams(k) {
  const set = LESSONS[k].set;
  return { ...DEFAULTS, ...set, interferer: { ...DEFAULTS.interferer, ...set.interferer } };
}
// The readings at the start of experiment k, with an optional change.
const start = (k, change = {}) => evaluate(mergeState({ p: lessonParams(k) }, { p: change }).p);

// Experiment 17 reads the live view: still failing, on the other carrier, or Locked.
function respondNow(r) {
  const a = r.sites.A, on = r.params.interferer.on, hit = on && Number.isFinite(a.iDb); // an overlapping other carrier also gives a finite C/I
  if (!['Locked', 'Off'].includes(a.neighborState)) return `The Other carrier row reads ${a.neighborState}, so this change hurts another station. A fix must not cost the other carrier margin.`;
  if (a.state !== 'Locked' && !on) return `The Receiver row reads ${a.state}, with the interference off, so another change took the margin. Undo that change, or pick a more robust MODCOD.`;
  if (!on) return 'Enabled, in the Simulated interference box, is unticked. Real interference does not switch off, so tick Enabled again.';
  // A sweep crosses your carrier only now and then, so read the whole sweep. A move helps only if a Position slider end, with the other carrier where it is, holds Locked.
  if (on && r.params.interferer.kind === 'swept' && lockShare(r.params) < 1) {
    const clear = SLIDERS.carrierMHz.slice(0, 2).some((x) => lockShare({ ...r.params, carrierMHz: x }) === 1);
    return `The Receiver row does not hold Locked through the sweep. ${clear ? 'Move Position in transponder, in the Your carrier box, to a slot the sweep never reaches, or pick a more robust MODCOD.' : 'No Position in transponder, in the Your carrier box, holds Locked through the sweep, so pick a more robust MODCOD.'}`;
  }
  // C/IM floors at 9.0 dB deep in saturation, so claim the fall only when the row shows one.
  const cimFalls = () => a.cim < evaluate({ ...r.params, trimDb: 0 }).sites.A.cim - 0.05;
  if (a.state !== 'Locked' && r.params.trimDb > 0 && !r.params.alc) return `The Receiver row reads ${a.state}. Carrier power lifts your carrier but drives the tube ${cimFalls() ? 'toward saturation, so the C/IM row falls' : 'harder'}. Set Carrier power to 0 dB.`;
  if (a.state !== 'Locked' && !hit) return `The Receiver row reads ${a.state}, though the interference misses your carrier. Read the Margin row, then pick a more robust MODCOD.`;
  if (a.state !== 'Locked') return `The Receiver row reads ${a.state}. Move Position in transponder, in the Your carrier box, off the interference, or pick a more robust MODCOD.`;
  if (r.params.trimDb > 0) return `Your carrier now reads Locked, ${marginText(a.margin)}, but Carrier power above 0 dB ${r.params.neighborOn ? 'robs the other carrier' : 'would rob other carriers sharing the tube'}, so set Carrier power back to 0 dB.`;
  return `Your carrier now reads Locked, ${marginText(a.margin)}, at about ${throughputMbps(r.params.modcod, r.params.rsMHz).toFixed(1)} Mbit/s${hit ? ', with the interference still on your carrier' : ''}.`;
}

export const LESSONS = [
  {
    title: 'A healthy link', show: ['carrierBox', 'interfererBox', 'conditionsBox', 'iOn', 'specBox', 'siteBox', 'powerBox', 'signatureBox', 'site:es', 'site:margin'], set: {}, view: 'A',
    see: { href: '/linkbudget/', text: 'See where this Es/N0 comes from: Link Budget Lab' },
    what: () => `SatLab-1 is a fictional satellite with one 36 MHz transponder. The Your carrier, Simulated interference and Site A conditions boxes hold the controls. Enabled, in the Simulated interference box, turns the interference on and off. The Spectrum box is the analyzer, and the Site comparison box reads each site. The Where the transponder’s power goes box shows how the tube’s output splits.`,
    do: () => 'Open the Field guide for each problem’s signs.',
    after: () => { const s = start(0), A = s.sites.A;
      return `At the start Es/N0 reads ${num(A.esn0)}, and ${s.params.modcod} needs ${num(s.need)}, so the Margin row reads ${marginText(A.margin)}. With a ${SYSTEM_TEMP_K} K receive system, the numbers differ from Link Budget’s.`; },
    introduces: [], uses: ['transponder', 'carrier', 'spectrum', 'es-n0', 'modcod', 'link-margin', 'lock-state', 'link-budget', 'tsys'],
  },
  {
    title: 'Interference adds to noise', show: ['icDb', 'interfererBox', 'siteBox', 'site:ci', 'site:es', 'site:margin', 'specBox', 'site:receiver'], set: I({ kind: 'cw', icDb: -20, offsetMHz: -8 }), view: 'A',
    what: () => { const A = start(1).sites.A;
      return `This is Learn step 2 again. At the start a CW tone sits on your carrier at −20 dB, set by ${LEVEL}. In the Site comparison box, the C/I row reads ${num(A.iDb)}, Es/N0 ${num(A.esn0)} and the Margin row ${marginText(A.margin)}. Interference power adds to noise power. The tone’s line hides among the noisy peaks of your carrier’s flat top, then climbs far above the Level on the analyzer, because the analyzer shows density in each RBW.`; },
    do: () => `${TRY}raise the Level. What does the C/I row read at the last Level where the Receiver row for Site A reads Locked?`,
    introduces: [], uses: ['interference', 'c-i', 'c-n-i', 'cw', 'rbw', 'es-n0', 'link-margin', 'lock-state', 'spectrum'],
  },
  {
    title: 'The cliff', show: ['site:receiver', 'siteBox', 'site:es', 'icDb', 'interfererBox'], set: I({ kind: 'cw', icDb: -11, offsetMHz: -8 }), view: 'A',
    what: () => { const A = start(2).sites.A;
      return `This is Learn step 3, from the far side of the cliff. At the start the tone sits at −11 dB, and the Receiver row for Site A, in the Site comparison box, reads ${A.state}, with a margin of ${marginText(A.margin)}. Links with error correction barely degrade until the margin runs out, then fail abruptly, so watch Es/N0 over time to get a warning before service drops. The start Level, −11 dB, is the lowest that reads FEC failing.`; },
    do: () => `${TRY}lower ${LEVEL}. How many dB below −11 dB is the highest Level that reads Locked?`,
    introduces: [], uses: ['lock-state', 'fec', 'link-margin', 'c-i', 'es-n0'],
  },
  {
    title: 'Frequency decides who is hit', show: ['siteBox', 'site:receiver', 'site:margin', 'site:other', 'neighborOn', 'txBox', 'neighborModcod'], tx: true, set: I({ kind: 'cw', icDb: -7, offsetMHz: 8 }), view: 'A',
    what: () => { const A = start(3).sites.A;
      return `This is Learn step 5. At the start the tone sits at +8 MHz, on the other carrier. In the Site comparison box, the Receiver row reads ${A.state}, the Margin row ${marginText(A.margin)}, and the Other carrier row reads ${A.neighborState}, ${marginText(A.neighborMargin)}. When one carrier fails and the neighbour is fine, suspect something narrow on that frequency. The other station could harden that carrier with the controls under Second carrier, in the Transmit site box.`; },
    do: () => `${TRY}leaving Second carrier ticked, change MODCOD under Second carrier. Which MODCODs bring the Other carrier row to Locked, and with what margin?`,
    introduces: [], uses: ['carrier', 'c-i', 'modcod', 'lock-state', 'link-margin', 'cw'],
  },
  {
    title: 'Spreading the same power', show: ['siteBox', 'site:ci', 'site:margin', 'site:other', 'site:floor', 'specBox', 'wideMHz', 'interfererBox'], set: I({ kind: 'barrage', icDb: -7, offsetMHz: -8, wideMHz: 36 }), view: 'A',
    what: () => { const A = start(4).sites.A;
      return `This is Learn step 8 again. At the start a wideband signal covers both carriers. In the Site comparison box, the C/I row reads ${num(A.iDb)}, the Margin row ${marginText(A.margin)}, the Other carrier row ${marginText(A.neighborMargin)}, and the Noise floor beside carrier row ${sign(A.floorDeltaDb, 'dB')}. The same power spread wider puts less in each MHz: 3 dB less for each doubling of the width. On the analyzer the wideband signal looks like a raised noise floor.`; },
    do: () => `${TRY}Occupied width, in the Simulated interference box, starts at 36 MHz. Before you set Occupied width to 60 MHz, less than one doubling, what do you predict the C/I row will read?`,
    introduces: [], uses: ['modulated-interference', 'c-i', 'noise-floor', 'link-margin'],
  },
  {
    title: 'Swept interference', show: ['specBox', 'waterfall', 'tpNote', 'spanMHz', 'interfererBox', 'sweepS'], set: I({ kind: 'swept', icDb: 0, offsetMHz: 0, spanMHz: 32, sweepS: 8 }), view: 'A',
    see: { href: '/dvbs2/?tab=simulator&lesson=8', text: 'See the steps a receiver takes to reacquire: DVB-S2 Overlay Lab' },
    what: () => { const p = lessonParams(5);
      return `This is Learn step 9 again. At the start a swept tone as strong as your carrier crosses the transponder and back every 8 s, a diagonal track on the Spectrum box’s waterfall, and the note under the Site comparison table reads ${pct(lockShare(p))} above threshold and ${pct(usableShare(p))} usable. Above threshold means Es/N0 meets the MODCOD’s need. Usable is less, as after each hit a receiver needs relock time to find the carrier. Sweep span, in the Simulated interference box, sets how far the tone travels, and Sweep period the time for one round trip.`; },
    do: () => `${TRY}set only Sweep period to 16 s. What happens to each share?`,
    introduces: [], uses: ['swept-interference', 'reacquisition', 'waterfall', 'lock-state'],
  },
  {
    title: 'Reading the IQ plot: a tone', first: 'iqBox', show: ['siteBox', 'site:es', 'site:margin', 'iqBox', 'iqSite'], set: { modcod: 'QPSK 3/4', ...I({ kind: 'cw', icDb: -9, offsetMHz: -8 }) }, view: 'A',
    what: () => { const s = start(6), A = s.sites.A;
      return `This is Learn step 6 again. At the start a tone sits on your ${s.params.modcod} carrier at −9 dB, and in the Site comparison box Es/N0 reads ${num(A.esn0)} and the Margin row ${marginText(A.margin)}. A tone adds a fixed-size arrow that points a different way on every symbol, so each cluster on the IQ plot becomes a ring. The MER under the IQ plot reads about the same as Es/N0.`; },
    do: () => `${TRY}set Site, in the IQ constellation box, to B. Are the rings there too?`,
    introduces: [], uses: ['iq', 'constellation', 'cw', 'mer', 'es-n0', 'interference-path'],
  },
  {
    title: 'Reading the IQ plot: a modulated signal', first: 'iqBox', show: ['siteBox', 'site:es', 'site:margin', 'iqBox', 'narrowMHz', 'interfererBox', 'specBox'], set: { modcod: 'QPSK 3/4', ...I({ kind: 'narrow', narrowMHz: 3, icDb: -12, offsetMHz: -8 }) }, view: 'A',
    what: () => { const s = start(7), A = s.sites.A;
      return `This is Learn step 7 again. At the start a modulated signal 3 MHz wide sits on your ${s.params.modcod} carrier at −12 dB. In the Site comparison box, Es/N0 reads ${num(A.esn0)} and the Margin row ${marginText(A.margin)}. Any modulated signal behaves like extra noise, because the modulation gives the added arrow a new length and direction on every symbol, so each cluster on the IQ plot becomes a round cloud instead of a ring.`; },
    do: () => `${TRY}lower Occupied width, in the Simulated interference box, to 0.1 MHz, where the signal looks almost like a tone in the Spectrum box. Do the clouds turn into rings?`,
    introduces: [], uses: ['iq', 'modulated-interference', 'occupied-bandwidth', 'es-n0', 'noise'],
  },
  {
    title: 'Uplink or downlink?', show: ['iPath', 'interfererBox', 'siteBox', 'specBox', 'views'], set: I({ kind: 'cw', path: 'downlink', icDb: -7, offsetMHz: -8 }), view: 'A',
    what: () => { const { A, B } = start(8).sites;
      return `This is Learn step 10 again, seen from the sites. At the start Enters on, in the Simulated interference box, reads Downlink (Site A only), so the tone joins at the Site A antenna. In the Site comparison box, Site A reads ${A.state}, with a margin of ${marginText(A.margin)}, while Site B reads ${B.state}, ${marginText(B.margin)}. Comparing two sites is one of the fastest ways to find where interference enters.`; },
    do: () => `${TRY}the Spectrum box has four test points. Press each one. Which test points show the tone?`,
    introduces: [], uses: ['interference-path', 'lock-state', 'cw', 'link-margin'],
  },
  {
    title: 'Why a transponder shares power', first: 'powerBox', show: ['powerBox', 'neighborOn', 'neighborTrimDb', 'txBox'], tx: true, set: {}, view: 'output',
    what: () => { const sh = start(9).shares;
      return `A transponder has one output tube, shared by every signal in the transponder’s band. The tube has a fixed maximum output, so near that maximum all signals draw from one fixed budget. The bar in the Where the transponder’s power goes box shows the split. At the start your carrier has ${pct(sh.carrier)}, the other carrier ${pct(sh.neighbor)} and uplink noise ${pct(sh.noise)}. The tube cannot tell signal from noise, so uplink noise uses power too. The controls under Second carrier set the other station’s carrier.`; },
    do: () => `${TRY}raise Power, under Second carrier in the Transmit site box, to +3 dB. What share does your carrier keep?`,
    introduces: [], uses: ['shared-transponder', 'twta', 'transponder', 'saturation'],
  },
  {
    title: 'Power robbing', first: 'powerBox', show: ['powerBox', 'site:carrier', 'siteBox', 'site:margin', 'trimDb', 'txBox'], tx: true, set: I({ kind: 'cw', icDb: 10, offsetMHz: 0 }), view: 'output',
    see: { href: '/mixers/?scene=satTx&lesson=3', text: 'Review compression in the TWTA: Mixer Lab' },
    what: () => { const s = start(10), A = s.sites.A;
      return `This is the robbing tone of Learn step 14. At the start a strong uplink tone sits between the carriers and overlaps neither, yet takes ${pct(s.shares.interference)} of the output, as the bar in the Where the transponder’s power goes box shows. Near saturation the tube’s output barely grows, so a strong tone’s share comes out of the carriers’ share. At the start the Carrier change row, in the Site comparison box, reads ${num(A.carrierDeltaDb)} at both sites, and the Margin row ${marginText(A.margin)}.`; },
    do: () => `${TRY}raise Carrier power, in the Transmit site box, to +10 dB. What share does your carrier get, and does the Margin row reach zero?`,
    introduces: [], uses: ['power-robbing', 'saturation', 'twta', 'compression', 'intermodulation', 'interference-path'],
  },
  {
    title: 'Physics or protection?', first: 'powerBox', show: ['alc', 'txBox', 'powerBox', 'site:carrier', 'site:cim', 'icDb', 'interfererBox'], tx: true, set: { alc: true, ...I({ kind: 'cw', icDb: 5, offsetMHz: 0 }) }, view: 'output',
    what: () => { const s = start(11), fixed = start(11, { alc: false });
      return `This is Learn step 16. ALC protects the tube from overdrive by turning the drive down. Without ALC, robbing is pure physics: the tube runs out of power. At the start Transponder ALC, in the Transmit site box, applies ${num(s.tp.alcDb)}, as the Where the transponder’s power goes box notes. Carrier change reads ${num(s.sites.A.carrierDeltaDb)}, as the tone also takes a share. Backing off saturation lifts C/IM to ${num(s.sites.A.cim)}, from ${fixed.sites.A.cim.toFixed(1)} dB with ALC off, and the margin to ${marginText(s.sites.A.margin)}, from ${marginText(fixed.sites.A.margin)}.`; },
    do: () => `${TRY}raise ${LEVEL}, to +20 dB. What does ALC apply now, and why no more?`,
    introduces: [], uses: ['alc', 'power-robbing', 'intermodulation', 'saturation'],
  },
  {
    title: 'When ALC helps', show: ['trimDb', 'txBox', 'powerBox', 'siteBox', 'site:carrier', 'site:es', 'site:cnUp', 'alc', 'site:receiver'], tx: true, set: { alc: true, trimDb: -8, neighborTrimDb: -8 }, view: 'output',
    what: () => { const s = start(12), A = s.sites.A;
      return `This is Learn step 15 with a deeper fade. At the start both uplinks are 8 dB faded, as Carrier power in the Transmit site box shows, and ALC adds ${sign(s.tp.alcDb, 'dB')} of gain, as the Where the transponder’s power goes box notes. In the Site comparison box, Carrier change reads only ${num(A.carrierDeltaDb)} and Es/N0 ${num(A.esn0)}. ALC cannot lift the C/N uplink row, ${num(A.cnUp)}, because ALC amplifies the uplink noise along with the carrier. The tradeoff is Learn step 16: ALC cannot tell a fade from a strong signal.`; },
    do: () => `${TRY}turn Transponder ALC, in the Transmit site box, off. What does the Receiver row for Site A read?`,
    introduces: [], uses: ['alc', 'rain-fade', 'cn', 'es-n0'],
  },
  {
    title: 'Rain is not interference', show: ['rainDb', 'conditionsBox', 'siteBox', 'site:carrier', 'site:beacon', 'site:margin', 'mispointDb'], set: { rainDb: 10 }, view: 'A',
    see: { href: '/peaker/', text: 'See how a beacon is measured: Peaker' },
    what: () => { const A = start(13).sites.A;
      return `This is Learn step 11 with a heavier fade. At the start Rain fade, in the Site A conditions box, reads 10 dB. In the Site comparison box, Carrier change and Beacon level both read ${num(A.beaconDeltaDb)} at Site A, and the Margin row ${marginText(A.margin)}. Site B is untouched. The beacon is sent outside the transponder’s band, so only rain or pointing moves the beacon.`; },
    do: () => `${TRY}note each Site A reading, then set Rain fade to 0 dB and Antenna mispointing loss, also in the Site A conditions box, to 10 dB. Which row, measured just outside your carrier, rises with rain but falls with mispointing?`,
    introduces: [], uses: ['rain-fade', 'pointing-loss', 'beacon', 'noise-floor', 'thermal-noise'],
  },
  {
    title: 'Uplink feed or receive feed?', show: ['site:margin', 'siteBox', 'site:opp', 'pol', 'specBox', 'iPath', 'interfererBox'], set: I({ source: 'xpol', kind: 'partial', icDb: -3, offsetMHz: -6, bwMHz: 8 }), view: 'A',
    what: () => { const A = start(14).sites.A;
      return `This is Learn step 13. At the start the Margin row, in the Site comparison box, reads ${marginText(A.margin)} and On opposite pol ${sign(A.oppositePolDb, 'dB')} at both sites. The block is a carrier on the other polarization leaking into yours.`; },
    do: () => `Set Polarization, in the Spectrum box, to Opposite, and at every site the block rises while the other carrier sinks into the noise floor. A leak can enter at the uplink feed or at a receive feed. Enters on calls a receive-feed leak Downlink. ${TRY}set Enters on, in the Simulated interference box, to Downlink (Site A only). What does the On opposite pol row read at each site?`,
    introduces: [], uses: ['polarization', 'cross-polarization', 'interference-path'],
  },
  {
    title: 'Adjacent satellite or local?', show: ['conditionsBox', 'rainDb', 'mispointDb', 'siteBox', 'site:ci', 'site:margin', 'site:beacon'], set: { mispointDb: 2, ...I({ source: 'asi', kind: 'partial', path: 'downlink', icDb: -14, offsetMHz: -8, bwMHz: 10 }) }, view: 'A',
    what: () => { const A = start(15).sites.A;
      return `This is Learn step 12, with rain. At the start only Site A is hit, and in the Site A conditions box Rain fade reads 0 dB and Antenna mispointing loss 2 dB. In the Site comparison box, the C/I row reads ${num(A.iDb)}, the Margin row ${marginText(A.margin)} and Beacon level ${sign(A.beaconDeltaDb, 'dB')}. With no rain, a beacon drop says this antenna is off peak. Off peak, the dish’s beam also reaches a neighbouring satellite. That satellite’s signal comes down through the same sky as your carrier. A local emitter would leave the beacon alone.`; },
    do: () => `${TRY}raise Rain fade to 6 dB. Does the C/I row change, and does the Margin row?`,
    introduces: [], uses: ['adjacent-satellite-interference', 'rain-fade', 'c-i', 'beacon', 'pointing-loss', 'main-lobe'],
  },
  {
    title: 'Responding: move or harden', show: ['alc', 'txBox', 'site:margin', 'siteBox', 'site:receiver', 'carrierMHz', 'carrierBox', 'modcod', 'trimDb', 'site:other', 'site:cim', 'iOn', 'interfererBox'], tx: true, set: I({ kind: 'cw', icDb: -7, offsetMHz: -8 }), view: 'A',
    what: () => `This is Learn step 18. At the start Transponder ALC, in the Transmit site box, is off and the Margin row, in the Site comparison box, reads ${marginText(start(16).sites.A.margin)}.`,
    do: ({ r }) => { const s = start(16), alc = start(16, { alc: true, trimDb: 10 }).sites.A;
      return `Part 1, move or harden: ${respondNow(r)} Part 2, more power: with ALC on, Carrier power at +10 dB brings your carrier to ${alc.state}, ${marginText(alc.margin)}, but robs the other carrier, whose margin falls from ${s.sites.A.neighborMargin.toFixed(1)} to ${marginText(alc.neighborMargin)}. ${TRY}with ALC off, can Carrier power alone bring your carrier to Locked?`; },
    introduces: [], uses: ['modcod', 'throughput', 'power-robbing', 'alc', 'link-margin', 'c-i'],
  },
  {
    title: 'Responding: report it', show: ['specBox', 'view:input', 'bwMHz', 'interfererBox'],
    see: { href: '/troubleshoot/?tab=report', text: 'Build a report: Field Troubleshooter' }, set: I({ kind: 'partial', icDb: 3, offsetMHz: -8, bwMHz: 10 }), view: 'input',
    what: () => `At a real station, note the time, frequency, bandwidth and affected sites, then contact the satellite operator. Operators compare the signal through two satellites to locate the source. Most interference is accidental: misconfigured ground stations, polarization errors or faulty equipment. Intentional interference is illegal. The Spectrum box opens at Satellite input, where a block covers your carrier.`,
    do: () => `${TRY}hover over or tap each block edge. From the edges, what centre frequency and bandwidth would you report, and does Occupied width, in the Simulated interference box, agree?`,
    introduces: [], uses: ['geolocation', 'interference-path', 'spectrum', 'cross-polarization'],
  },
];
