// The Experiments tab. Each sets a scenario, then explains the scenario with the readings at the start, so the text stays true once the learner acts.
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
  // A sweep crosses your carrier only now and then, so read the whole sweep. A move helps only if a Position slider end, with the other carrier where it is, holds Locked.
  if (on && r.params.interferer.kind === 'swept' && lockShare(r.params) < 1) {
    const clear = SLIDERS.carrierMHz.slice(0, 2).some((x) => lockShare({ ...r.params, carrierMHz: x }) === 1);
    return `The Receiver row does not hold Locked through the sweep. ${clear ? 'Move Position in transponder, in the Your carrier box, to a slot the sweep never reaches, or pick a more robust MODCOD.' : 'No Position in transponder, in the Your carrier box, holds Locked through the sweep, so pick a more robust MODCOD.'}`;
  }
  if (a.state !== 'Locked' && !hit) return `The Receiver row reads ${a.state}, though the interference misses your carrier. Read the Margin row, then pick a more robust MODCOD.`;
  if (a.state !== 'Locked') return `The Receiver row reads ${a.state}. Move Position in transponder, in the Your carrier box, off the interference, or pick a more robust MODCOD.`;
  if (r.params.trimDb > 0) return `Your carrier now reads Locked, ${marginText(a.margin)}, but Carrier power above 0 dB is more than the operator assigned your carrier, so set Carrier power back to 0 dB.`;
  return `Your carrier now reads Locked, ${marginText(a.margin)}, at about ${throughputMbps(r.params.modcod, r.params.rsMHz).toFixed(1)} Mbit/s${hit ? ', with the interference still on your carrier' : ''}.`;
}

export const LESSONS = [
  {
    title: 'A healthy link', show: ['siteBox'], set: {}, view: 'A',
    see: { href: '/linkbudget/', text: 'See where this Es/N0 comes from: Link Budget Lab' },
    text: () => { const s = start(0), A = s.sites.A;
      return `SatLab-1 is a fictional satellite with one 36 MHz transponder. The Your carrier, Simulated interference and Site A conditions boxes hold the controls. Enabled, in the Simulated interference box, turns the interference on and off. The Spectrum box is the analyzer, the Site comparison box reads each site, and the Where the transponder’s power goes box splits the tube’s output. The Field guide box lists each problem’s signs. At the start Es/N0 reads ${num(A.esn0)}, and ${s.params.modcod} needs ${num(s.need)}, so the Margin row reads ${marginText(A.margin)}. With a ${SYSTEM_TEMP_K} K receive system, the numbers differ from Link Budget’s.`; },
    introduces: [], uses: ['transponder', 'carrier', 'spectrum', 'es-n0', 'modcod', 'link-margin', 'lock-state', 'link-budget', 'tsys'],
  },
  {
    title: 'Interference adds to noise', show: ['icDb', 'specBox', 'siteBox'], set: I({ kind: 'cw', icDb: -20, offsetMHz: -8 }), view: 'A',
    text: () => { const A = start(1).sites.A;
      return `This is Learn step 2 again, at a new Level. At the start a CW tone sits on your carrier at −20 dB, set by ${LEVEL}. In the Site comparison box, the C/I row reads ${num(A.iDb)}, Es/N0 ${num(A.esn0)} and the Margin row ${marginText(A.margin)}. The interference power adds to the noise power. The tone’s line looks stronger than −20 dB because the analyzer shows density in each RBW, as in Learn step 4, so compare power with the C/I row. ${TRY}raise the Level. What does the C/I row read at the last Level where the Receiver row for Site A reads Locked?`; },
    introduces: [], uses: ['interference', 'c-i', 'c-n-i', 'cw', 'rbw', 'es-n0', 'link-margin', 'lock-state', 'spectrum'],
  },
  {
    title: 'The cliff', show: ['icDb', 'siteBox'], set: I({ kind: 'cw', icDb: -11, offsetMHz: -8 }), view: 'A',
    text: () => { const A = start(2).sites.A;
      return `This is Learn step 3 again, from the far side of the cliff. At the start the tone sits at −11 dB, and the Receiver row for Site A, in the Site comparison box, reads ${A.state}, with a margin of ${marginText(A.margin)}. Links with error correction barely degrade until the margin runs out, then fail abruptly, so watch Es/N0 over time to get a warning before service drops. ${TRY}lower ${LEVEL}, until the Receiver row reads Locked. How many dB of Level separate that Level from the lowest Level that reads FEC failing?`; },
    introduces: [], uses: ['lock-state', 'fec', 'link-margin', 'c-i', 'es-n0'],
  },
  {
    title: 'Frequency decides who is hit', show: ['neighborModcod', 'siteBox'], tx: true, set: I({ kind: 'cw', icDb: -7, offsetMHz: 8 }), view: 'A',
    text: () => { const A = start(3).sites.A;
      return `This is Learn step 5 again, with the other carrier’s MODCOD. At the start the tone sits at +8 MHz, on the other carrier. In the Site comparison box, your carrier reads ${A.state}, ${marginText(A.margin)}, and the Other carrier row reads ${A.neighborState}, ${marginText(A.neighborMargin)}. When one carrier fails and the neighbour is fine, suspect something narrow on that frequency. The other station could harden the other carrier. ${TRY}change MODCOD under Second carrier, in the Transmit site box. Which MODCODs bring the Other carrier row to Locked, and with what margin?`; },
    introduces: [], uses: ['carrier', 'c-i', 'modcod', 'lock-state', 'link-margin', 'cw'],
  },
  {
    title: 'Spreading the same power', show: ['wideMHz', 'specBox', 'siteBox'], set: I({ kind: 'barrage', icDb: -7, offsetMHz: -8, wideMHz: 36 }), view: 'A',
    text: () => { const A = start(4).sites.A;
      return `This is Learn step 8, with the width shown. At the start a wideband signal covers both carriers. In the Site comparison box, the C/I row reads ${num(A.iDb)}, the Margin row ${marginText(A.margin)}, the Other carrier row ${marginText(A.neighborMargin)}, and the Noise floor beside carrier row ${sign(A.floorDeltaDb, 'dB')}. The same power spread wider puts less in each MHz: 3 dB less for each doubling of the width. On the analyzer the wideband signal looks like a raised noise floor. ${TRY}at the start Occupied width, in the Simulated interference box, reads 36 MHz. Before you set Occupied width to 60 MHz, what do you predict the C/I row will read?`; },
    introduces: [], uses: ['modulated-interference', 'c-i', 'noise-floor', 'link-margin'],
  },
  {
    title: 'Swept interference', show: ['sweepS', 'specBox', 'siteBox'], set: I({ kind: 'swept', icDb: 0, offsetMHz: 0, spanMHz: 32, sweepS: 8 }), view: 'A',
    see: { href: '/dvbs2/?lesson=8', text: 'See the steps a receiver takes to reacquire: DVB-S2 Overlay Lab' },
    text: () => { const p = lessonParams(5);
      return `At the start, a swept tone as strong as your carrier crosses the transponder and back every 8 s, a diagonal track on the waterfall, in the Spectrum box. Sweep span, in the Simulated interference box, sets how far the tone travels, and Sweep period how long one trip there and back takes. The tone hurts most crossing a carrier. At the start the note under the Site comparison table reads ${pct(lockShare(p))} above threshold, the Es/N0 the MODCOD needs, and ${pct(usableShare(p))} usable, since after each hit a receiver must find the carrier again. ${TRY}set Sweep period to 16 s. What happens to each share?`; },
    introduces: [], uses: ['swept-interference', 'reacquisition', 'waterfall', 'lock-state', 'power-robbing'],
  },
  {
    title: 'Reading the IQ plot: a tone', show: ['iqBox', 'iqSite', 'siteBox'], set: { modcod: 'QPSK 3/4', ...I({ kind: 'cw', icDb: -12, offsetMHz: -8 }) }, view: 'A',
    text: () => { const s = start(6), A = s.sites.A;
      return `This is Learn step 6 again, at a new Level. At the start a tone sits on your ${s.params.modcod} carrier at −12 dB, and in the Site comparison box Es/N0 reads ${num(A.esn0)} and the Margin row ${marginText(A.margin)}. A tone adds a fixed-size arrow that points a different way on every symbol, so each cluster on the IQ plot becomes a ring. The MER under the IQ plot reads about the same as Es/N0. ${TRY}set Site, in the IQ constellation box, to B. Are the rings there too?`; },
    introduces: [], uses: ['iq', 'constellation', 'cw', 'mer', 'es-n0', 'interference-path'],
  },
  {
    title: 'Reading the IQ plot: a modulated signal', show: ['narrowMHz', 'iqBox', 'siteBox'], set: { modcod: 'QPSK 3/4', ...I({ kind: 'narrow', narrowMHz: 3, icDb: -12, offsetMHz: -8 }) }, view: 'A',
    text: () => { const s = start(7), A = s.sites.A;
      return `This is Learn step 7 again, with the width shown. At the start a modulated signal 3 MHz wide sits on your ${s.params.modcod} carrier at −12 dB. In the Site comparison box, Es/N0 reads ${num(A.esn0)} and the Margin row ${marginText(A.margin)}. Any modulated signal behaves like extra noise, because the modulation gives the added arrow a new length and direction on every symbol, so each cluster on the IQ plot becomes a round cloud instead of a ring. ${TRY}lower Occupied width, in the Simulated interference box, to 0.1 MHz, where the signal looks almost like a tone in the Spectrum box. Do the clouds turn into rings?`; },
    introduces: [], uses: ['iq', 'modulated-interference', 'occupied-bandwidth', 'es-n0', 'noise'],
  },
  {
    title: 'Uplink or downlink?', show: ['iPath', 'views', 'siteBox'], set: I({ kind: 'cw', path: 'downlink', icDb: -7, offsetMHz: -8 }), view: 'A',
    text: () => { const { A, B } = start(8).sites;
      return `This is Learn step 10 again, seen from the sites. At the start Enters on, in the Simulated interference box, reads Downlink, so the tone joins at the Site A antenna. In the Site comparison box, Site A reads ${A.state}, with a margin of ${marginText(A.margin)}, while Site B reads ${B.state}, ${marginText(B.margin)}. Comparing two sites is one of the fastest ways to find where interference enters. ${TRY}the Spectrum box has four test points. Press each one. Which test points show the tone?`; },
    introduces: [], uses: ['interference-path', 'lock-state', 'cw', 'link-margin'],
  },
  {
    title: 'Why a transponder shares power', show: ['powerBox', 'neighborTrimDb'], tx: true, set: {}, view: 'output',
    text: () => { const sh = start(9).shares;
      return `A transponder has one output tube, shared by every signal in the transponder’s band. The tube has a fixed maximum output, so all signals draw from one fixed budget. The bar in the Where the transponder’s power goes box shows the split. At the start your carrier has ${pct(sh.carrier)}, the other carrier ${pct(sh.neighbor)} and uplink noise ${pct(sh.noise)}. The tube cannot tell signal from noise, so uplink noise uses power too. The controls under Second carrier set the other station’s carrier. ${TRY}raise Power, under Second carrier in the Transmit site box, to +3 dB. What share does your carrier keep?`; },
    introduces: [], uses: ['shared-transponder', 'twta', 'transponder', 'saturation'],
  },
  {
    title: 'Power robbing', show: ['icDb', 'trimDb', 'views', 'powerBox', 'siteBox'], tx: true, set: I({ kind: 'cw', icDb: 10, offsetMHz: 0 }), view: 'output',
    see: { href: '/mixers/?scene=satTx&lesson=3', text: 'Review compression in the TWTA: Mixer Lab' },
    text: () => { const s = start(10), A = s.sites.A;
      return `This is the robbing tone of Learn step 14. At the start a strong uplink tone sits between the carriers and overlaps neither, yet takes ${pct(s.shares.interference)} of the output, as the power bar in the Where the transponder’s power goes box shows. Near saturation the tube’s output barely grows, so a strong tone’s share comes out of the carriers’ share. At the start the Carrier change row, in the Site comparison box, reads ${num(A.carrierDeltaDb)} at both sites, and the Margin row ${marginText(A.margin)}. ${TRY}raise Carrier power, in the Transmit site box, to +10 dB. What share of the output does your carrier get?`; },
    introduces: [], uses: ['power-robbing', 'saturation', 'twta', 'compression', 'intermodulation', 'interference-path'],
  },
  {
    title: 'Physics or protection?', show: ['alc', 'icDb', 'powerBox', 'siteBox'], tx: true, set: { alc: true, ...I({ kind: 'cw', icDb: 5, offsetMHz: 0 }) }, view: 'output',
    text: () => { const s = start(11), fixed = start(11, { alc: false });
      return `This is Learn step 16 at +5 dB. Without ALC, the protection, robbing is pure physics: the tube runs out of power. At the start Transponder ALC, in the Transmit site box, is on and applies ${num(s.tp.alcDb)} to hold the tube’s drive, as the Where the transponder’s power goes box notes. ALC turns every signal down together, so Carrier change reads ${num(s.sites.A.carrierDeltaDb)}. Backing the tube off saturation lifts C/IM to ${num(s.sites.A.cim)} and the margin to ${marginText(s.sites.A.margin)}. With ALC off they read ${fixed.sites.A.cim.toFixed(1)} and ${marginText(fixed.sites.A.margin)}. ${TRY}raise ${LEVEL}, to +20 dB. What does ALC apply now?`; },
    introduces: [], uses: ['alc', 'power-robbing', 'intermodulation', 'saturation'],
  },
  {
    title: 'When ALC helps', show: ['trimDb', 'alc', 'siteBox'], tx: true, set: { alc: true, trimDb: -8, neighborTrimDb: -8 }, view: 'output',
    text: () => { const s = start(12), A = s.sites.A;
      return `This is Learn step 15 with a deeper fade. At the start both uplinks are 8 dB faded, as Carrier power in the Transmit site box shows, and ALC adds ${sign(s.tp.alcDb, 'dB')} of gain, as the Where the transponder’s power goes box notes. In the Site comparison box, Carrier change reads only ${num(A.carrierDeltaDb)} and Es/N0 ${num(A.esn0)}. ALC cannot lift the C/N uplink row, ${num(A.cnUp)}, because ALC amplifies the uplink noise along with the carrier. The tradeoff is Learn step 16: ALC cannot tell a fade from a strong signal. ${TRY}turn Transponder ALC, in the Transmit site box, off. What does the Receiver row for Site A read?`; },
    introduces: [], uses: ['alc', 'rain-fade', 'cn', 'es-n0'],
  },
  {
    title: 'Rain is not interference', show: ['rainDb', 'mispointDb', 'beaconRow', 'siteBox'], set: { rainDb: 10 }, view: 'A',
    see: { href: '/peaker/', text: 'See how a beacon is measured: Peaker' },
    text: () => { const A = start(13).sites.A;
      return `This is Learn step 11 with a heavier fade. At the start Rain fade, in the Site A conditions box, reads 10 dB. In the Site comparison box, Carrier change and Beacon level both read ${num(A.beaconDeltaDb)} at Site A, the Noise floor beside carrier row ${sign(A.floorDeltaDb, 'dB')}, and the Margin row ${marginText(A.margin)}. Site B is untouched. The beacon is sent outside the transponder’s band, so only rain or pointing moves the beacon. ${TRY}set Rain fade to 0 dB and Antenna mispointing loss, also in the Site A conditions box, to 10 dB. Which row, read outside your carrier, rises with rain but falls with mispointing?`; },
    introduces: [], uses: ['rain-fade', 'pointing-loss', 'beacon', 'noise-floor', 'thermal-noise'],
  },
  {
    title: 'Uplink feed or receive feed?', show: ['pol', 'iPath', 'specBox', 'siteBox'], set: I({ source: 'xpol', kind: 'partial', icDb: -3, offsetMHz: -6, bwMHz: 8 }), view: 'A',
    text: () => { const A = start(14).sites.A;
      return `This is Learn step 13, with the receive feed. At the start a block reaches both sites, so the block is on the satellite. In the Site comparison box, the Margin row reads ${marginText(A.margin)} and On opposite pol ${sign(A.oppositePolDb, 'dB')} at both sites. Set Polarization, in the Spectrum box, to Opposite, and the block shows stronger. The block is a carrier on the other polarization, leaking across. A leak can enter at the uplink feed or at a receive feed, which Enters on calls Downlink. ${TRY}set Enters on, in the Simulated interference box, to Downlink. Which sites still show the leak?`; },
    introduces: [], uses: ['polarization', 'cross-polarization', 'interference-path'],
  },
  {
    title: 'Adjacent satellite or local?', show: ['mispointDb', 'rainDb', 'beaconRow', 'siteBox'], set: { mispointDb: 2, ...I({ source: 'asi', kind: 'partial', path: 'downlink', icDb: -14, offsetMHz: -8, bwMHz: 10 }) }, view: 'A',
    text: () => { const A = start(15).sites.A;
      return `This is Learn step 12 again, with rain. At the start only Site A is hit, Rain fade reads 0 dB, and Antenna mispointing loss, in the Site A conditions box, reads 2 dB. In the Site comparison box, the C/I row reads ${num(A.iDb)}, the Margin row ${marginText(A.margin)} and Beacon level ${sign(A.beaconDeltaDb, 'dB')}. With no rain, a beacon drop says this antenna is off peak, so the dish’s beam also reaches a neighbouring satellite. A local emitter would leave the beacon alone. Rain dims every signal reaching Site A, as experiment 14 showed. ${TRY}raise Rain fade, in the Site A conditions box, to 6 dB. Does the C/I row change?`; },
    introduces: [], uses: ['adjacent-satellite-interference', 'rain-fade', 'c-i', 'beacon', 'pointing-loss', 'main-lobe'],
  },
  {
    title: 'Responding: move or harden', show: ['carrierMHz', 'modcod', 'trimDb', 'siteBox'], tx: true, set: I({ kind: 'cw', icDb: -7, offsetMHz: -8 }), view: 'A',
    text: ({ r }) => { const s = start(16), alc = start(16, { alc: true, trimDb: 10 }).sites.A;
      return `This is Learn step 18. At the start the Margin row, in the Site comparison box, reads ${marginText(s.sites.A.margin)}, with the tone on your carrier. ${respondNow(r)} More Carrier power is no fix: with ALC on and Carrier power at +10 dB, your carrier reads ${alc.state}, ${marginText(alc.margin)}, by taking power the operator assigned to the other carrier, which falls from ${s.sites.A.neighborMargin.toFixed(1)} to ${marginText(alc.neighborMargin)}. ${TRY}leave ALC off. Can Carrier power alone bring the Receiver row to Locked?`; },
    introduces: [], uses: ['modcod', 'throughput', 'power-robbing', 'alc', 'link-margin', 'c-i'],
  },
  {
    title: 'Responding: report it', show: ['specBox', 'siteBox'],
    see: { href: '/troubleshoot/', text: 'Build a report: Field Troubleshooter' }, set: I({ kind: 'partial', icDb: 3, offsetMHz: -8, bwMHz: 6 }), view: 'input',
    text: () => `Note the time, the frequency and bandwidth the Spectrum box shows, and the affected sites the Site comparison box shows, then contact the satellite operator. Operators can compare the signal through two satellites to locate the source, and most interference is accidental: misconfigured ground stations, cross-polarization errors or faulty equipment. Intentional interference is illegal. The Spectrum box opens at Satellite input, on uplink frequencies. Hover over or tap each edge of the interference to read the frequency. ${TRY}what bandwidth lies between the two edges?`,
    introduces: [], uses: ['geolocation', 'interference-path', 'spectrum', 'cross-polarization'],
  },
];
