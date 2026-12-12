// The Calculator's guided experiments. Each sets the link, then explains the live budget in parts: what, and do and after where the text has an instruction and an outcome.
// show lists the rows the text may point at (ROW_NAMES keys), and the stage: points ringed on the level diagram.
// A Try question quotes the setup’s values as where the learner started, so its numbers hold once the learner acts.
import { backoffCurve, bestModcod, budget, DEFAULTS, pointingToleranceDeg, rainMarginDb } from './model.js';
import { num } from './readouts.js';

const n = (v, d = 1) => num(v, '', d);

// Each noise source on its own, as C/N in the symbol bandwidth: the C/N0 row's reading less the symbol rate in dB. A lone carrier has no intermodulation term.
const noiseTerms = (b) => {
  const rs = 10 * Math.log10(b.p.rsMsps * 1e6);
  return [['the uplink', b.cn0UpDbHz, 'Uplink C/N0'], ['the downlink', b.cn0DownDbHz, 'Downlink C/N0'], ['intermodulation', b.cim0DbHz, 'Intermodulation C/IM0'], ['nonlinear distortion', b.distortion0DbHz, 'Nonlinear distortion C/D0']]
    .filter(([, v]) => Number.isFinite(v)).map(([name, v, row]) => ({ name, row, db: +v.toFixed(1) - +rs.toFixed(1) }));
};
const list = (items) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : items[0]);

// The tube’s output is shared, so the neighbours move the opposite way to this carrier’s power.
export function sharing(b) {
  const nominal = budget({ ...b.p, txPowerW: DEFAULTS.txPowerW }).neighborEirpDbw, diff = b.neighborEirpDbw - nominal;
  const watts = (w) => `${Number(w.toPrecision(3))} W`, at = `At ${watts(b.p.txPowerW)}, each other carrier gets ${n(b.neighborEirpDbw)} dBW of downlink`;
  const why = 'That is why the satellite operator, not this station, sets each carrier’s uplink power, and why a station changes that power only with the operator’s agreement.';
  if (Math.abs(diff) < 0.05) return `The tube’s output is shared, so turning this carrier up would lower every other carrier’s downlink. ${why}`;
  return diff < 0
    ? `Turning this carrier up is not free for everyone else. ${at}, down from ${n(nominal)} dBW at the nominal ${watts(DEFAULTS.txPowerW)}, because the tube’s output is shared and this carrier now takes more of the output. ${why}`
    : `The tube’s output is shared, so whatever power this carrier takes comes from the others. ${at}, up from ${n(nominal)} dBW at the nominal ${watts(DEFAULTS.txPowerW)}, because this carrier now takes less of the output. ${why}`;
}

// The difference of two readings as the screen shows them, at one decimal.
const diff = (a, b) => n(+a.toFixed(1) - +b.toFixed(1));
const atSetup = (change) => budget({ ...DEFAULTS, ...change });
const others = (k) => `${k} other carrier${k > 1 ? 's' : ''}`;
const cap = (s) => s[0].toUpperCase() + s.slice(1);

const noiseSum = (b) => `This is Learn step 10’s sum ${b.p.otherCarriers ? `plus intermodulation from ${others(b.p.otherCarriers)}` : 'with no other carrier, so no intermodulation'}.`;
const noiseTake = (b) => `Take ${n(10 * Math.log10(b.p.rsMsps * 1e6))} dB, the symbol rate in dB-Hz, off ${list(noiseTerms(b).map((t) => t.row))} in The budget box.`;
function noiseAddsUp(b) {
  const terms = noiseTerms(b), [low, next] = [...terms].sort((x, y) => x.db - y.db), k = b.p.otherCarriers;
  const ratios = list(terms.map((t) => `${t.name.replace('the ', '')} ${n(t.db)} dB`));
  // The gap as the two printed readings give it, so exactly 3.0 dB counts as within 3 dB.
  const close = +(next.db - low.db).toFixed(1) <= 3
    ? `${cap(low.name)} and ${next.name} are within 3 dB, so fixing only one buys little.`
    : `${cap(low.name)}’s C/N is over 3 dB below the rest, so ${low.name.startsWith('the ') ? 'improving' : 'reducing'} ${low.name} helps most.`;
  // Name the carriers as the cause only when, without them, another source would lead.
  const why = k && b.limitedBy === 'Downlink' && budget({ ...b.p, otherCarriers: 0 }).limitedBy !== 'Downlink' ? `, as the other carrier${k > 1 ? 's share' : ' shares'} the tube’s output, lowering this carrier’s Downlink EIRP` : '';
  return `That gives each source’s C/N: ${ratios}. The noise powers add, so Es/N0 in the Result panel reads ${n(b.esN0Db)} dB, below any one C/N. Largest noise source reads ${b.limitedBy}${why}. ${close}`;
}

const BACKOFF_SETUP = { txPowerW: 120 };
// With no dot on the plot, the plot's state replaces the Try and its outcome, which Reset experiment brings back.
function noDot(b) {
  const c = backoffCurve(b.p);
  return !c.best ? 'The other carriers alone overdrive this transponder, so the Choosing a backoff box has no reachable point and no best Es/N0.'
    : c.bestAtEdge ? 'The Total Es/N0 peak is at the edge of the Choosing a backoff box, so the best backoff lies outside the plot.' : '';
}

// Experiment 12's pick, and the rain the pick survives against the setup's MODCOD, or the Carrier box's when the pick is not chosen there yet.
function fastest(b) {
  const pick = bestModcod(b.p), on = pick === b.p.modcod, than = on ? atSetup({}).p.modcod : b.p.modcod, pb = pick && budget({ ...b.p, modcod: pick });
  const rain = !pick || pick === than ? '' : ` At ${pick}, Downlink rain it survives ${on ? 'reads' : 'would read'} ${n(rainMarginDb(pb.p))} dB, against ${n(rainMarginDb({ ...b.p, modcod: than }))} dB at ${than}.`;
  return { pick, on, pb, rain };
}

// The Calculator hides the Ringed legend on an experiment that rings no point in the Level through the link box.
export const hidesRinged = (show) => !show.some((k) => k.startsWith('stage:'));

export const LESSONS = [
  {
    title: 'What a link budget is', show: ['ladderBox', 'budgetBox', 'backoffBox', 'rEs', 'rNeed', 'rMargin', 'modcod', 'resultBox', 'box:Carrier'], set: {},
    what: ({ b }) => `A link budget adds every gain and loss from the HPA to the receiver, in dB. ${['No', 'One', 'Two', 'Three', 'Four', 'Five'][b.p.otherCarriers]} other carrier${b.p.otherCarriers > 1 ? 's share' : ' shares'} the transponder. The Level through the link box draws the carrier at each stage, such as Uplink EIRP. The budget box lists each gain and loss. The Choosing a backoff box finds the best input backoff. In the Result panel, Es/N0 reads ${n(b.esN0Db)} dB and Needed reads ${n(b.needDb)} dB, the Es/N0 needed by ${b.p.modcod}, the Carrier box’s MODCOD. Margin, the link margin, reads ${n(b.marginDb)} dB, Es/N0 less Needed before rounding. ${b.p.otherCarriers ? 'Learn had no other carrier, so the numbers differ. Other labs use simpler models of SatLab-1.' : 'Other labs use simpler models of SatLab-1, so their numbers differ.'}`,
    introduces: [], uses: ['link-budget', 'eirp', 'es-n0', 'modcod', 'link-margin', 'hpa'],
  },
  {
    title: 'Uplink EIRP', show: ['txPowerW', 'txLossDb', 'txDishM', 'stage:HPA', 'stage:Uplink EIRP', 'row:txPower', 'row:txLoss', 'row:txGain', 'row:eirpUp', 'txPointDeg', 'budgetBox', 'box:Transmit site'], set: {},
    what: ({ b }) => { const s = atSetup({}), big = atSetup({ txDishM: 2 * s.p.txDishM });
      return `This is Learn step 2 again, on the Calculator’s numbers. In The budget box, ${b.p.txPowerW} W at the HPA is ${n(b.txPowerDbw)} dBW of Transmit power, Waveguide loss reads ${n(-b.p.txLossDb)} dB, the ${n(b.p.txDishM)} m dish adds ${n(b.txGainDbi)} dBi of Transmit antenna gain, and Uplink EIRP reads ${n(b.eirpUpDbw)} dBW. The ${n(big.p.txDishM)} m dish gives ${n(big.txGainDbi)} dBi against the ${n(s.p.txDishM)} m dish’s ${n(s.txGainDbi)} dBi, ${diff(big.txGainDbi, s.txGainDbi)} dB more, a little short of the 6 dB that twice the diameter gives in theory.`; },
    do: () => { const s = atSetup({}), big = atSetup({ txDishM: 2 * s.p.txDishM });
      return `Try this yourself: with Dish diameter, in the Transmit site box, at ${n(s.p.txDishM)} m, Waveguide loss at ${n(s.p.txLossDb)} dB and Pointing error at ${n(s.p.txPointDeg, 2)}°, about what Power at the HPA gives the ${n(big.p.txDishM)} m dish’s ${n(big.eirpUpDbw)} dBW of Uplink EIRP?`; },
    introduces: [], uses: ['eirp', 'antenna-gain', 'hpa', 'dbw'],
  },
  {
    title: 'Free-space path loss', show: ['txElDeg', 'rxElDeg', 'stage:At satellite', 'row:upPath', 'row:upAtm', 'row:downPath', 'budgetBox', 'box:Transmit site'], set: {},
    what: ({ b }) => `As in Learn step 3, Uplink path loss in The budget box reads ${n(-b.upPathDb)} dB at ${b.p.txElDeg}°, the Elevation in the Transmit site box, and Atmosphere and rain ${n(-(b.upAtmDb + b.p.upRainDb))} dB. Free-space path loss counts only the spreading, so atmospheric loss is in the next row, Atmosphere and rain. Downlink path loss reads ${n(-b.downPathDb)} dB at ${b.p.rxElDeg}° of Receive site Elevation.`,
    do: () => { const s = atSetup({});
      return `Try this yourself: at ${s.p.txElDeg}° on both Elevation sliders, the paths are the same length, yet Uplink path loss shows ${diff(s.upPathDb, s.downPathDb)} dB more loss. Set both Elevation sliders to 90°. Will the gap stay about the same? Uplink runs at ${s.p.upMHz / 1000} GHz and downlink at ${s.p.downMHz / 1000} GHz.`; },
    introduces: [], uses: ['free-space-path-loss', 'atmospheric-loss'],
  },
  {
    title: 'G/T: how good a receiver is', show: ['rxDishM', 'rxTempK', 'satGtDb', 'row:satGt', 'row:rxGt', 'row:cn0Up', 'row:cn0Down', 'budgetBox', 'box:Receive site', 'box:Satellite', 'reset', 'box:Carrier'], set: {},
    what: ({ b }) => `G/T, gain over temperature, rates a receiver, as in Learn step 7. Receive G/T in The budget box reads ${n(b.gtDbK)} dB/K: the ${n(b.p.rxDishM)} m dish in the Receive site box has ${n(b.rxGainDbi)} dBi of antenna gain over a Tsys of ${Math.round(b.tsysK)} K${Math.round(b.tsysK) === b.p.rxTempK ? ', the System temperature' : ''}. Satellite G/T, ${n(b.p.satGtDb)} dB/K in the Satellite box, rates the satellite’s own receiver, which Learn step 9 shows is usually low.`,
    do: () => { const s = atSetup({});
      return `Try this yourself: press Reset experiment, under the Carrier box. Uplink C/N0 then reads ${n(s.cn0UpDbHz)} dB-Hz, ${diff(s.cn0UpDbHz, s.cn0DownDbHz)} dB above Downlink C/N0’s ${n(s.cn0DownDbHz)}. Lower Satellite G/T in the Satellite box until the two C/N0 rows come closest. What will Satellite G/T read?`; },
    introduces: [], uses: ['g-t', 'tsys', 'antenna-gain', 'cn0'],
  },
  {
    title: 'Through the transponder', show: ['sfdDbWm2', 'satEirpDbw', 'otherCarriers', 'txPowerW', 'stage:Downlink EIRP', 'row:ibo', 'row:obo', 'row:eirpDown', 'row:eirpOther', 'budgetBox', 'box:Satellite', 'reset', 'box:Carrier'], set: {},
    what: ({ b }) => { const k = b.p.otherCarriers;
      const share = k ? `This shared transponder carries ${others(k)}, as in Learn step 15.` : 'With Other carriers at 0, this carrier drives the tube alone on the transponder.';
      return `As in Learn step 4, the tube saturates when the arriving power per m² reaches Saturated flux density (SFD), ${n(b.p.sfdDbWm2)} dBW/m² in the Satellite box, and gives Saturated EIRP, ${n(b.p.satEirpDbw)} dBW. ${share} In The budget box, Input backoff reads ${n(b.iboDb)} dB and Output backoff ${n(b.oboDb)} dB${b.overdriven ? ', past saturation' : ''}. Downlink EIRP reads ${n(b.eirpDownDbw)} dBW for this carrier${k ? ` and ${n(b.neighborEirpDbw)} dBW for each other carrier` : ''}.`; },
    do: () => { const s = atSetup({});
      return `Try this yourself: press Reset experiment, under the Carrier box, so Input backoff reads ${n(s.iboDb)} dB. Lower Saturated flux density to ${n(s.p.sfdDbWm2 - 3)} dBW/m². What will Input backoff read?`; },
    introduces: [], uses: ['sfd', 'transponder', 'backoff', 'shared-transponder', 'eirp'],
  },
  {
    title: 'The downlink', show: ['stage:Downlink EIRP', 'stage:At dish', 'stage:After antenna', 'row:downPath', 'row:downAtm', 'row:eirpDown', 'budgetBox', 'ladderBox', 'legend:noise'], set: {},
    what: ({ b }) => `As in Learn step 5 and Learn step 6, the satellite’s ${n(b.eirpDownDbw)} dBW of Downlink EIRP meets free-space path loss. Downlink path loss in The budget box reads ${n(-b.downPathDb)} dB, and Atmosphere and rain ${n(-(b.downAtmDb + b.p.downRainDb))} dB. In the Level through the link box, the ${n(b.rxGainDbi)} dBi rise from the At dish point to the After antenna point is the ${n(b.p.rxDishM)} m dish’s antenna gain, and the After antenna point reads ${n(b.rxCarrierDbw)} dBW, about ${n(+b.rxCarrierDbw.toFixed(1) + 30)} dBm. Thermal noise, the pink dashed line named Noise at the receiver in the legend, reads ${n(b.noiseInRsDbw)} dBW, about ${n(+b.noiseInRsDbw.toFixed(1) + 30)} dBm, from Tsys ${Math.round(b.tsysK)} K in ${n(b.p.rsMsps)} MHz, the symbol rate. That leaves a downlink C/N of ${n(b.cn0DownDbHz - 10 * Math.log10(b.p.rsMsps * 1e6))} dB.`,
    introduces: [], uses: ['free-space-path-loss', 'thermal-noise', 'eirp', 'antenna-gain', 'tsys', 'cn'],
  },
  {
    title: 'Noise adds up', show: ['rEs', 'rLimit', 'row:cn0Up', 'row:cn0Down', 'row:cim0', 'row:dist0', 'budgetBox', 'resultBox', 'row:eirpDown'], set: {},
    what: ({ b }) => noiseSum(b), do: ({ b }) => noiseTake(b), after: ({ b }) => noiseAddsUp(b),
    introduces: [], uses: ['es-n0', 'intermodulation', 'nonlinear-distortion', 'cn', 'symbol-rate'],
  },
  {
    title: 'C/N, Es/N0, Eb/N0 and MER', show: ['rCn0', 'row:cn0', 'rCn', 'rEs', 'rEb', 'rMer', 'resultBox', 'budgetBox'], set: {},
    // The analyzer's C/N leaves out C/D0, so the analyzer's C/N never reads below Es/N0, and the modem limit keeps MER below Es/N0. Far from the tube's warp and the modem limit, both read the same as Es/N0.
    what: ({ b }) => { const bits = Number((b.mbps / b.p.rsMsps).toFixed(2));
      return `The Result panel’s C/N0, ${n(b.cn0DbHz)} dB-Hz, matches Total C/N0 in The budget box. Es/N0 reads ${n(b.esN0Db)} dB, the C/N in ${n(b.p.rsMsps)} MHz, as in Learn step 10. C/N, occupied bandwidth reads ${n(b.cnOccupiedDb)} dB, lower because channel power also counts noise in the roll-off. The Lab 1 analyzer, not on this page, would find a C/N of ${n(b.analyzerCnDb)} dB, ${n(b.analyzerCnDb) === n(b.esN0Db) ? 'equal to Es/N0 as the tube’s warp is too small to show' : 'above Es/N0 because the analyzer counts the tube’s warp, which sits under the carrier, as carrier, not noise'}. Eb/N0 reads ${n(b.ebN0Db)} dB, per data bit, as ${b.p.modcod} carries ${bits} data bit${bits === 1 ? '' : 's'} per symbol. Expected MER reads ${n(b.merDb)} dB, ${n(b.merDb) === n(b.esN0Db) ? 'the same as Es/N0, as the modem’s small noise barely shows' : 'below Es/N0 because every real modem adds a little noise'}.`; },
    introduces: [], uses: ['cn0', 'cn', 'es-n0', 'eb-n0', 'mer', 'channel-power', 'roll-off'],
  },
  {
    title: 'Rain', show: ['downRainDb', 'upRainDb', 'stage:At dish', 'rMargin', 'rRain', 'row:rxGt', 'row:cn0Up', 'row:eirpDown', 'resultBox', 'budgetBox', 'box:Receive site', 'box:Transmit site'], set: { downRainDb: 4 },
    what: ({ b }) => { const p = b.p;
      const down = p.downRainDb > 0 ? `${n(p.downRainDb)} dB of Downlink rain, in the Receive site box, raises Tsys from ${p.rxTempK} K to ${Math.round(b.tsysK)} K. Receive G/T in The budget box falls from ${n(budget({ ...p, downRainDb: 0 }).gtDbK)} to ${n(b.gtDbK)} dB/K.` : `with Downlink rain, in the Receive site box, at 0.0 dB, Tsys stays at ${p.rxTempK} K and Receive G/T at ${n(b.gtDbK)} dB/K.`;
      // At or near saturation, a weaker arrival barely changes the output: tested against 1 dB more uplink rain.
      const flat = b.eirpDownDbw - budget({ ...p, upRainDb: p.upRainDb + 1 }).eirpDownDbw < 0.1;
      return `As in Learn step 13, ${down} Downlink rain it survives, in the Result panel, reads ${n(rainMarginDb(p))} dB of rain fade, counted from clear sky, before the link margin runs out. Uplink rain, in the Transmit site box, lowers Uplink C/N0, not Tsys. The carrier also reaches the tube weaker, ${flat ? 'but near saturation Downlink EIRP for this carrier barely moves' : 'so Downlink EIRP for this carrier falls'}.`; },
    do: () => 'Try this yourself: set Uplink rain to 3.0 dB and watch Uplink C/N0 and Downlink EIRP for this carrier. Which falls more?',
    introduces: [], uses: ['rain-fade', 'tsys', 'link-margin', 'cn0', 'g-t', 'eirp'],
  },
  {
    title: 'How close to peak is good enough?', show: ['rxPointDeg', 'rxDishM', 'txPointDeg', 'row:rxPoint', 'row:txPoint', 'rPoint', 'budgetBox', 'resultBox', 'box:Receive site', 'box:Transmit site'], set: { rxPointDeg: 0.4 },
    what: ({ b }) => { const t = pointingToleranceDeg(b.p);
      return `As in Learn step 14, the model gives the ${n(b.p.rxDishM)} m receive dish a ${n(b.rxBeamDeg, 2)}° beamwidth. At ${n(b.p.rxPointDeg, 2)}° of Pointing error, in the Receive site box, Receive pointing loss in The budget box reads ${n(-b.rxPointLossDb)} dB. Pointing error for 1 dB loss, in the Result panel, reads ${n(t.oneDbDeg, 2)}° for the receive dish, a common target for peaking. The model gives the ${n(b.p.txDishM)} m transmit dish a ${n(b.txBeamDeg, 2)}° beamwidth, so Pointing error in the Transmit site box costs ${b.txBeamDeg < b.rxBeamDeg ? 'more' : 'less'} per degree.`; },
    do: () => { const s = atSetup({ rxPointDeg: 0.4 });
      return `Try this yourself: with the ${n(s.p.rxDishM)} m receive dish still at ${n(s.p.rxPointDeg, 2)}°, set the transmit Pointing error to 0.10°. Which pointing loss in The budget box reads larger?`; },
    see: { href: '/peaker/', text: 'Practice peaking: Peaker' },
    introduces: [], uses: ['pointing-loss', 'beamwidth', 'peaking'],
  },
  {
    title: 'What backoff should I run?', show: ['backoffBox', 'txPowerW', 'row:ibo', 'otherCarriers', 'backoffNote', 'legend:bo-dashed', 'legend:bo-total', 'rEs', 'box:Satellite'], set: BACKOFF_SETUP,
    what: ({ b }) => { const k = b.p.otherCarriers, plot = noDot(b);
      return `As in Learn step 16, the HPA starts at ${BACKOFF_SETUP.txPowerW} W, with ${k ? `${others(k)} on the shared transponder` : 'no other carrier'}. Toward saturation, ${k ? 'intermodulation and nonlinear distortion grow' : 'nonlinear distortion grows'} faster than uplink and downlink improve. Past saturation, output stops rising, MER falls, and spectral regrowth rises, as the Mixer Lab shows.${plot && ` ${plot}`}`; },
    do: ({ b }) => { const s = backoffCurve(atSetup(BACKOFF_SETUP).p).best;
      return noDot(b) ? '' : `Try this yourself: the Choosing a backoff box’s dot started at ${n(s.iboDb)} dB input backoff and Best Es/N0 at ${n(s.esN0)} dB. Set Other carriers, in the Satellite box, to 3. Which way will the dot and Best Es/N0 move? Lower Power at the HPA to put the dashed line on the dot.`; },
    // The plot samples every 0.5 dB, so on the dot Es/N0 reads within 0.1 dB of Best Es/N0, above or below.
    after: ({ b }) => (noDot(b) ? '' : 'Es/N0 then reads about Best Es/N0.'),
    see: { href: '/mixers/?scene=satTx&lesson=3', text: 'See the tube saturate: Mixer Lab' },
    introduces: [], uses: ['backoff', 'intermodulation', 'nonlinear-distortion', 'es-n0', 'shared-transponder', 'saturation', 'mer', 'spectral-regrowth'],
  },
  {
    title: 'Choosing a MODCOD', show: ['modcod', 'rNeed', 'rMargin', 'rRate', 'rBest', 'rRain', 'downRainDb', 'resultBox', 'box:Carrier', 'box:Receive site'], set: {},
    what: ({ b }) => { const { pick, on, pb, rain } = fastest(b);
      const best = pick ? `Fastest MODCOD with 1 dB spare, in the same panel, reads ${pick}${on ? ', the MODCOD now in the Carrier box' : `, which would carry ${n(pb.mbps)} Mbit/s`}.` : 'Fastest MODCOD with 1 dB spare, in the Result panel, reads none, so no MODCOD keeps 1 dB of margin here.';
      return `As in Learn step 11, ${b.p.modcod} in the Carrier box needs ${n(b.needDb)} dB, leaves a link margin of ${n(b.marginDb)} dB and carries ${n(b.mbps)} Mbit/s, as Throughput in the Result panel reads. ${best}${rain} To ride out rain fade, keep margin to spare, or have the modem step down to a slower MODCOD.`; },
    do: ({ b }) => { const { pick, pb, rain } = fastest(b);
      return pick ? `Try this yourself: raise Downlink rain, in the Receive site box, until Fastest MODCOD with 1 dB spare changes${rain ? `, before ${n(rainMarginDb(pb.p))} dB` : ''}. Which comes next?` : ''; },
    introduces: [], uses: ['modcod', 'throughput', 'link-margin', 'rain-fade'],
  },
];
