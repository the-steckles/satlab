// The Calculator's guided experiments. Each sets the link, then explains the live budget. A Try question quotes the setup, so its starting value holds once the learner acts.
import { backoffCurve, bestModcod, budget, DEFAULTS, pointingToleranceDeg, rainMarginDb } from './model.js';
import { num } from './readouts.js';

const n = (v, d = 1) => num(v, '', d);

// Each noise source on its own, as C/N in the symbol bandwidth: the C/N0 row's reading less the symbol rate in dB. A lone carrier has no intermodulation term.
const noiseTerms = (b) => {
  const rs = 10 * Math.log10(b.p.rsMsps * 1e6);
  return [['the uplink', 'Uplink C/N0', b.cn0UpDbHz], ['the downlink', 'Downlink C/N0', b.cn0DownDbHz], ['intermodulation', 'Intermodulation C/IM0', b.cim0DbHz], ['nonlinear distortion', 'Nonlinear distortion C/D0', b.distortion0DbHz]]
    .filter(([, , v]) => Number.isFinite(v)).map(([name, label, v]) => ({ name, label, db: +v.toFixed(1) - +rs.toFixed(1) }));
};
const list = (items) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : items[0]);

// The tube's output is shared, so the neighbours move the opposite way to your power.
export function sharing(b) {
  const nominal = budget({ ...b.p, txPowerW: DEFAULTS.txPowerW }).neighborEirpDbw, diff = b.neighborEirpDbw - nominal;
  const watts = (w) => `${Number(w.toPrecision(3))} W`, at = `At ${watts(b.p.txPowerW)}, each other carrier gets ${n(b.neighborEirpDbw)} dBW of downlink`;
  const why = 'That is why the satellite operator, not your station, sets each carrier’s uplink power, and why a station changes that power only with the operator’s agreement.';
  if (Math.abs(diff) < 0.05) return `The tube’s output is shared, so turning your carrier up would lower every other carrier’s downlink. ${why}`;
  return diff < 0
    ? `Turning your carrier up is not free for everyone else. ${at}, down from ${n(nominal)} dBW at your nominal ${watts(DEFAULTS.txPowerW)}, because the tube’s output is shared and your carrier now takes more of the output. ${why}`
    : `The tube’s output is shared, so whatever power your carrier takes comes from the others. ${at}, up from ${n(nominal)} dBW at your nominal ${watts(DEFAULTS.txPowerW)}, because your carrier now takes less of the output. ${why}`;
}

// The difference of two readings as the screen shows them, at one decimal.
const diff = (a, b) => n(+a.toFixed(1) - +b.toFixed(1));
const atSetup = (change) => budget({ ...DEFAULTS, ...change });
const others = (k) => `${k} other carrier${k > 1 ? 's' : ''}`;
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function noiseAddsUp(b) {
  const terms = noiseTerms(b), [low, next] = [...terms].sort((x, y) => x.db - y.db), k = b.p.otherCarriers;
  const ratios = list(terms.map((t) => `${t.label} ${n(t.db)} dB`));
  const close = next.db - low.db < 3
    ? `${cap(low.name)} and ${next.name} are within 3 dB of each other, so improving only one of them buys little.`
    : `${cap(low.name)} sits more than 3 dB below the rest, so improving ${low.name} helps most.`;
  return `This is Learn step 10’s sum with ${k ? `${others(k)} added, which adds intermodulation` : 'no other carrier, so no intermodulation'}. Each spotlit per-hertz row in The budget box, less ${n(10 * Math.log10(b.p.rsMsps * 1e6))} dB, the ${n(b.p.rsMsps)} Msym/s symbol rate in dB-Hz as in Learn step 10, gives that source’s C/N alone: ${ratios}. The noise powers add, so Es/N0 in the Result panel reads ${n(b.esN0Db)} dB, lower than any one C/N. Largest noise source reads ${b.limitedBy}. ${close}`;
}

export const LESSONS = [
  {
    title: 'What a link budget is', show: ['ladderBox', 'budgetBox', 'backoffBox', 'rEs', 'rNeed', 'rMargin', 'modcod'], set: {},
    text: ({ b }) => `A link budget adds every gain and loss from the HPA to the receiver, in dB. ${b.p.otherCarriers ? `${cap(others(b.p.otherCarriers))} ${b.p.otherCarriers > 1 ? 'share' : 'shares'}` : 'No other carrier shares'} the transponder. The Level through the link box draws the carrier at each stage, such as Uplink EIRP. The budget box lists each gain and loss, and the Choosing a backoff box shows which input backoff gives the best Es/N0. In the Result panel, Es/N0 reads ${n(b.esN0Db)} dB and Needed reads ${n(b.needDb)} dB, the Es/N0 that ${b.p.modcod}, the Carrier box’s MODCOD, needs. Margin, the link margin, reads ${n(b.marginDb)} dB. Other labs use simplified versions of SatLab-1, so their numbers differ.`,
    introduces: [], uses: ['link-budget', 'eirp', 'es-n0', 'modcod', 'link-margin', 'hpa'],
  },
  {
    title: 'Uplink EIRP', show: ['txPowerW', 'txLossDb', 'txDishM', 'stage:HPA', 'stage:Uplink EIRP', 'row:txPower', 'row:txLoss', 'row:txGain', 'row:eirpUp'], set: {},
    text: ({ b }) => { const s = atSetup({}), big = atSetup({ txDishM: 2 * s.p.txDishM });
      return `This is Learn step 2 again, on the Calculator’s numbers. In The budget box, ${b.p.txPowerW} W at the HPA is ${n(b.txPowerDbw)} dBW of Transmit power, Waveguide loss reads ${n(-b.p.txLossDb)} dB, the ${n(b.p.txDishM)} m dish adds ${n(b.txGainDbi)} dBi of Transmit antenna gain, and Uplink EIRP reads ${n(b.eirpUpDbw)} dBW. The ${n(big.p.txDishM)} m dish gives ${n(big.txGainDbi)} dBi against the ${n(s.p.txDishM)} m dish’s ${n(s.txGainDbi)} dBi, ${diff(big.txGainDbi, s.txGainDbi)} dB more, a little short of the 6 dB that twice the diameter gives in theory. Try this yourself: with Dish diameter, in the Transmit site box, at ${n(s.p.txDishM)} m, what is the lowest Power at the HPA that gives the ${n(big.p.txDishM)} m dish’s ${n(big.eirpUpDbw)} dBW of Uplink EIRP?`; },
    introduces: [], uses: ['eirp', 'antenna-gain', 'hpa', 'dbw'],
  },
  {
    title: 'Free-space path loss', show: ['txElDeg', 'rxElDeg', 'stage:At satellite', 'row:upPath', 'row:upAtm', 'row:downPath'], set: {},
    text: ({ b }) => { const s = atSetup({}); return `As in Learn step 3, Uplink path loss in The budget box reads ${n(-b.upPathDb)} dB at ${b.p.txElDeg}°, the Elevation in the Transmit site box, and Atmosphere and rain ${n(-(b.upAtmDb + b.p.upRainDb))} dB. Free-space path loss counts only the spreading, so atmospheric loss is in the next row, Atmosphere and rain. Downlink path loss reads ${n(-b.downPathDb)} dB at ${b.p.rxElDeg}° of Receive site Elevation. Try this yourself: at ${s.p.txElDeg}° on both Elevation sliders, the paths are the same length, yet Uplink path loss reads ${diff(s.upPathDb, s.downPathDb)} dB more. Raise Transmit site Elevation to 90°. Will Uplink path loss come down to ${n(-s.downPathDb)} dB? Then compare the frequencies: ${s.p.upMHz / 1000} GHz up, ${s.p.downMHz / 1000} GHz down.`; },
    introduces: [], uses: ['free-space-path-loss', 'atmospheric-loss'],
  },
  {
    title: 'G/T: how good a receiver is', show: ['rxDishM', 'rxTempK', 'satGtDb', 'row:satGt', 'row:rxGt', 'row:cn0Up', 'row:cn0Down'], set: {},
    text: ({ b }) => { const s = atSetup({});
      return `G/T, gain over temperature, sets how good a receiver is, as in Learn step 7. Receive G/T in The budget box reads ${n(b.gtDbK)} dB/K: the model gives the ${n(b.p.rxDishM)} m dish in the Receive site box ${n(b.rxGainDbi)} dBi of antenna gain over a Tsys of ${Math.round(b.tsysK)} K. Satellite G/T in The budget box, ${n(b.p.satGtDb)} dB/K, comes from the Receive G/T slider in the Satellite box, the satellite’s own receiver. As in Learn step 9, a satellite’s G/T is low. Try this yourself: Uplink C/N0 reads ${n(s.cn0UpDbHz)} dB-Hz, ${diff(s.cn0UpDbHz, s.cn0DownDbHz)} dB above Downlink C/N0’s ${n(s.cn0DownDbHz)} dB-Hz. Lower the Satellite box’s Receive G/T until the two C/N0 rows come closest. What will Satellite G/T read?`; },
    introduces: [], uses: ['g-t', 'tsys', 'antenna-gain', 'cn0'],
  },
  {
    title: 'Through the transponder', show: ['sfdDbWm2', 'satEirpDbw', 'otherCarriers', 'txPowerW', 'stage:Downlink EIRP', 'row:ibo', 'row:obo', 'row:eirpDown', 'row:eirpOther'], set: {},
    text: ({ b }) => { const s = atSetup({}), k = b.p.otherCarriers;
      const share = k ? `As in Learn step 15, this shared transponder also carries ${others(k)}.` : 'With Other carriers at 0, this carrier drives the tube alone on the transponder.';
      return `As in Learn step 4, the tube saturates when the arriving power per square meter reaches Saturated flux density (SFD), ${n(b.p.sfdDbWm2)} dBW/m² in the Satellite box, and gives Saturated EIRP, ${n(b.p.satEirpDbw)} dBW. ${share} In The budget box, Input backoff reads ${n(b.iboDb)} dB and Output backoff ${n(b.oboDb)} dB${b.overdriven ? ', past saturation' : ''}. Downlink EIRP reads ${n(b.eirpDownDbw)} dBW for this carrier${k ? ` and ${n(b.neighborEirpDbw)} dBW for each other carrier` : ''}. Try this yourself: press Reset this step, so Input backoff reads ${n(s.iboDb)} dB. Lower Saturated flux density by 3 dB, to ${n(s.p.sfdDbWm2 - 3)} dBW/m². What will Input backoff read?`; },
    introduces: [], uses: ['sfd', 'transponder', 'backoff', 'shared-transponder', 'eirp'],
  },
  {
    title: 'The downlink', show: ['stage:Downlink EIRP', 'stage:At dish', 'stage:After antenna', 'row:downPath', 'row:downAtm', 'row:rxGt'], set: {},
    text: ({ b }) => `As in Learn step 5 and Learn step 6, the satellite’s ${n(b.eirpDownDbw)} dBW of Downlink EIRP meets free-space path loss. Downlink path loss in The budget box reads ${n(-b.downPathDb)} dB, and Atmosphere and rain ${n(-(b.downAtmDb + b.p.downRainDb))} dB. In the Level through the link box, the ${n(b.rxGainDbi)} dBi rise from the At dish point to the After antenna point is the ${n(b.p.rxDishM)} m dish’s antenna gain, and the After antenna point reads ${n(b.rxCarrierDbw)} dBW, about ${n(+b.rxCarrierDbw.toFixed(1) + 30)} dBm. Thermal noise sits far lower: the pink dashed line, Noise at the receiver, reads ${n(b.noiseInRsDbw)} dBW, about ${n(+b.noiseInRsDbw.toFixed(1) + 30)} dBm, from Tsys ${Math.round(b.tsysK)} K in the ${n(b.p.rsMsps)} Msym/s symbol bandwidth. That leaves a downlink C/N of ${n(b.cn0DownDbHz - 10 * Math.log10(b.p.rsMsps * 1e6))} dB.`,
    introduces: [], uses: ['free-space-path-loss', 'thermal-noise', 'eirp', 'antenna-gain', 'tsys', 'cn'],
  },
  {
    title: 'Noise adds up', show: ['rEs', 'rLimit', 'row:cn0Up', 'row:cn0Down', 'row:cim0', 'row:dist0'], set: {},
    text: ({ b }) => noiseAddsUp(b),
    introduces: [], uses: ['es-n0', 'intermodulation', 'nonlinear-distortion', 'cn', 'symbol-rate'],
  },
  {
    title: 'C/N, Es/N0, Eb/N0 and MER', show: ['rCn0', 'rCn', 'rEs', 'rEb', 'rMer'], set: {},
    text: ({ b }) => `The Result panel’s C/N0 reads ${n(b.cn0DbHz)} dB-Hz, and C/N, occupied bandwidth ${n(b.cnOccupiedDb)} dB, what channel power measures. A Lab 1 analyzer marker from the carrier top to the noise floor would read (C+N)/N, about ${n(b.analyzerDeltaDb)} dB. Taking out the noise power, C/N = 10·log10(10^(reading/10) − 1) gives ${n(b.analyzerCnDb)} dB. ${n(b.analyzerCnDb)} dB is higher than C/N, occupied bandwidth, because the marker sees only the carrier’s top, not the roll-off, the carrier’s power spread over the occupied bandwidth, nor the tube’s warp. Es/N0 reads ${n(b.esN0Db)} dB, Eb/N0 ${n(b.ebN0Db)} dB and Expected MER ${n(b.merDb)} dB. MER, measured from the received symbols, sees the warp.`,
    introduces: [], uses: ['cn0', 'cn', 'es-n0', 'eb-n0', 'mer', 'channel-power', 'roll-off'],
  },
  {
    title: 'Rain', show: ['downRainDb', 'upRainDb', 'stage:At dish', 'rMargin', 'rRain', 'row:rxGt'], set: { downRainDb: 4 },
    text: ({ b }) => { const p = b.p, s = atSetup({ downRainDb: 4 });
      const down = p.downRainDb > 0 ? `${n(p.downRainDb)} dB of Downlink rain, in the Receive site box, raises Tsys from ${p.rxTempK} K, the clear-sky System temperature, to ${Math.round(b.tsysK)} K. Receive G/T in The budget box falls from ${n(budget({ ...p, downRainDb: 0 }).gtDbK)} dB/K to ${n(b.gtDbK)} dB/K.` : `with Downlink rain, in the Receive site box, at 0.0 dB, Tsys stays at ${p.rxTempK} K.`;
      return `As in Learn step 13, ${down} Downlink rain it survives, in the Result panel, reads ${n(rainMarginDb(p))} dB of rain fade, counted from clear sky. Uplink rain, in the Transmit site box, lowers Uplink C/N0${p.upRainDb > 0 ? `, here to ${n(b.cn0UpDbHz)} dB-Hz,` : ''} but leaves Tsys alone, as the rain is far from the receiver. Try this yourself: at ${n(s.p.upRainDb)} dB of Uplink rain, Margin, the link margin, reads ${n(s.marginDb)} dB. Set Uplink rain to 3.0 dB. Will Margin fall, and will Receive G/T move?`; },
    introduces: [], uses: ['rain-fade', 'tsys', 'link-margin', 'cn0', 'g-t'],
  },
  {
    title: 'How close to peak is good enough?', show: ['rxPointDeg', 'rxDishM', 'txPointDeg', 'row:rxPoint', 'row:txPoint', 'rPoint'], set: { rxPointDeg: 0.4 },
    text: ({ b }) => { const t = pointingToleranceDeg(b.p), s = atSetup({ rxPointDeg: 0.4 });
      return `As in Learn step 14, the model gives the ${n(b.p.rxDishM)} m receive dish a ${n(b.rxBeamDeg, 2)}° beamwidth. At ${n(b.p.rxPointDeg, 2)}° of Pointing error, in the Receive site box, Receive pointing loss in The budget box reads ${n(-b.rxPointLossDb)} dB. Pointing error for 1 dB loss, in the Result panel, reads ${n(t.oneDbDeg, 2)}° for the receive dish, a common target for peaking. The model gives the ${n(b.p.txDishM)} m transmit dish a ${n(b.txBeamDeg, 2)}° beamwidth, so Pointing error in the Transmit site box costs ${b.txBeamDeg < b.rxBeamDeg ? 'more' : 'less'} per degree. Try this yourself: which costs more, 0.10° on the transmit dish or ${n(s.p.rxPointDeg, 2)}° on the receive dish? Set the transmit Pointing error to 0.10° and read Transmit pointing loss.`; },
    see: { href: '/peaker/', text: 'Practice peaking: Peaker' },
    introduces: [], uses: ['pointing-loss', 'beamwidth', 'peaking'],
  },
  {
    title: 'What backoff should I run?', show: ['backoffBox', 'txPowerW', 'row:ibo', 'otherCarriers'], set: { txPowerW: 120 },
    text: ({ b }) => { const c = backoffCurve(b.p), k = b.p.otherCarriers, s = backoffCurve(atSetup({ txPowerW: 120 }).p).best;
      // With no dot on the plot, the plot's state replaces the Try, which Reset this step brings back.
      const plot = !c.best ? 'The other carriers alone overdrive this transponder, so the Choosing a backoff box has no reachable point and no best Es/N0.'
        : c.bestAtEdge ? 'The Total Es/N0 peak is at the edge of the Choosing a backoff box, so the best backoff lies outside the plot.' : '';
      return `Learn step 16: ${b.p.txPowerW} W at the HPA and ${k ? `${others(k)} on the shared transponder` : 'no other carrier'}. Toward saturation, ${k ? 'intermodulation and nonlinear distortion grow' : 'nonlinear distortion grows'} faster than the uplink improves. Signs of overdrive: more power stops raising the output, MER falls, and spectral regrowth rises beside the carrier, as in the Mixer Lab. ${plot || `Try this yourself: the dot in the Choosing a backoff box sits at ${n(s.iboDb)} dB input backoff and Best Es/N0 is ${n(s.esN0)} dB. Set Other carriers, in the Satellite box, to 3. Will the dot move left or right, and Best Es/N0 rise or fall? Then lower Power at the HPA to put the dashed line on the dot.`}`; },
    see: { href: '/mixers/?scene=satTx&lesson=3', text: 'See the tube saturate: Mixer Lab' },
    introduces: [], uses: ['backoff', 'intermodulation', 'nonlinear-distortion', 'es-n0', 'shared-transponder', 'saturation', 'mer', 'spectral-regrowth'],
  },
  {
    title: 'Choosing a MODCOD', show: ['modcod', 'rNeed', 'rMargin', 'rRate', 'rBest', 'rRain'], set: {},
    text: ({ b }) => { const pick = bestModcod(b.p), was = atSetup({}).p.modcod, on = pick === b.p.modcod;
      const best = pick ? `Fastest MODCOD with 1 dB spare, in the Result panel, reads ${pick}, which would carry ${n(budget({ ...b.p, modcod: pick }).mbps)} Mbit/s.` : 'Fastest MODCOD with 1 dB spare, in the Result panel, reads none, so no MODCOD keeps 1 dB of margin here.';
      // Against the setup's MODCOD, or the Carrier box's when the pick is already chosen there.
      const than = on ? was : b.p.modcod, pb = pick && budget({ ...b.p, modcod: pick });
      const rain = !pick || pick === than ? '' : ` At ${pick}, Margin ${on ? 'reads' : 'would read'} ${n(pb.marginDb)} dB, and Downlink rain it survives ${on ? 'reads ' : ''}${n(rainMarginDb(pb.p))} dB, against ${n(rainMarginDb({ ...b.p, modcod: than }))} dB at ${than}. The faster the MODCOD, the less rain the link rides out.`;
      return `As in Learn step 11, ${b.p.modcod} in the Carrier box needs ${n(b.needDb)} dB, leaves a link margin of ${n(b.marginDb)} dB and carries ${n(b.mbps)} Mbit/s, as Throughput in the Result panel reads. ${best}${rain} To ride out rain fade, run a slower MODCOD with margin to spare, or have the modem step down to a slower MODCOD during a fade.`; },
    introduces: [], uses: ['modcod', 'throughput', 'link-margin', 'rain-fade'],
  },
];
