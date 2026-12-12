// The Learn tab's steps. Pure: no DOM, so the tests can arrive at every step.
import { stepOf } from './controls.js';
import { backoffCurve, bestModcod, budget, DEFAULTS, pointingToleranceDeg, rainMarginDb } from './model.js';
import { sharing } from './lessons.js';
import { linkState, num } from './readouts.js';

// A lone carrier: no intermodulation term and no neighbour row until a step adds them.
export const LEARN_BASE = { ...DEFAULTS, otherCarriers: 0 };
export const fullSetup = (setup = {}) => ({ ...LEARN_BASE, ...setup });
// Step 7's target: the base receiver's G/T at 55 K, which a bigger dish at 110 K must match.
export const GT_COLD = budget({ ...LEARN_BASE, rxTempK: 55 }).gtDbK;

// Within half a slider step of value, so a check waits for the one value the text names.
export const near = (p, key, value) => Math.abs(p[key] - value) < stepOf(key) / 2;

// What a Learn control change leaves in the step's seen set. A MODCOD choice counts only while no other control has moved since.
export function noteChange(seen, id) {
  if (id === 'modcod') seen.add('modcod'); else seen.delete('modcod');
}

export function shownRows(steps, i) {
  const shown = new Set(steps.slice(0, i + 1).flatMap((s) => s.show));
  for (const r of steps[i].hide ?? []) shown.delete(r);
  // The Ringed legend explains rings, so a step that rings no point leaves it out.
  if (!steps[i].show.some((r) => r.startsWith('stage:'))) shown.delete('legend:ringed');
  return shown;
}

export const NEVER_IN_LEARN = ['reset', 'lessonBox', 'txPointDeg', 'upRainDb', 'rxElDeg', 'sfdDbWm2', 'satEirpDbw', 'rBest'];
// Names that are not on the page: stage:<LADDER_STAGES name> draws or rings a ladder point, ladder:noise draws the noise line.
export const VIRTUAL = /^(stage|ladder):/;

// What a step's texts and done() see. The slower readouts are computed only when a text reads them.
export function learnView(params, start = null) {
  // A copy: the page's sliders write S.learn in place, and a start view must keep the step's start.
  const p = { ...params }, b = budget(p);
  return {
    p, b, state: linkState(b), start,
    get best() { return bestModcod(p); },
    get curve() { return backoffCurve(p); },
    get rain() { return rainMarginDb(p); },
    get point() { return pointingToleranceDeg(p); },
  };
}

// A What you’ll see that quotes the setup's readings. Once a control outside the step's own list has moved, or the step's own control has left the pass, the screen shows other readings, so the text says so.
function fixed(own, text, done) {
  const other = (v) => v.start && Object.keys(v.p).some((k) => !own.includes(k) && v.p[k] !== v.start.p[k]);
  return { own, done, after: (v) => { const t = typeof text === 'function' ? text(v) : text; return other(v) || !done(v) ? `${t} These readings are from the step’s setup with the Do done. Press Restart and do the step again to see them.` : t; } };
}

// Step 17's goal: the link closes in the setup's rain on the setup's MODCOD.
const closes = (v) => near(v.p, 'downRainDb', 8) && v.p.modcod === '16APSK 3/4' && v.state === 'Link closes';

export const STEPS = [
  {
    id: 'arrive',
    title: 'Will the carrier arrive?',
    what: 'In the Mixer Lab, each carrier’s margin came ready-made in a table. Before a station is built, how does an engineer know the carrier will arrive far enough above the receiver’s noise? A link budget adds every gain and loss from the transmitter to the receiver, in dB. The budget starts at the HPA, the amplifier that drives the transmit dish. This HPA gives 20 W, or 13.0 dBW in decibels compared with one watt. The Level through the link box shows that level as the ringed HPA point.',
    do: 'In the Transmit site box, set Power at the HPA to 10 W, half the power, and watch the ringed HPA point in the Level through the link box. Drag close, then use the arrow keys, which move 1 W per press.',
    ...fixed(['txPowerW'], 'The HPA point dropped by 3 dB. Half the power is always 3 dB less, so 10 W is 10.0 dBW. In dB, each gain or loss along the link is a number to add or subtract, which is why a link budget is written in dB. For reference, 0 dBW is 1 W, or 30 dBm.', (v) => near(v.p, 'txPowerW', 10)),
    setup: {},
    show: ['txPowerW', 'ladderBox', 'stage:HPA', 'legend:carrier', 'legend:ringed'],
    introduces: ['link-budget', 'dbw'],
    uses: ['power-db', 'hpa', 'gain'],
  },
  {
    id: 'eirp',
    title: 'Uplink EIRP',
    what: 'Between the HPA and the transmit dish, the waveguide loses 1.0 dB. Waveguide loss is lab 1’s cable loss, in a metal pipe. The dish then focuses the power toward the satellite. EIRP is the power an antenna that sends equally in every direction would need, to send as much power toward the satellite as this dish does. In The budget box, Transmit power is the HPA’s 13.0 dBW, the 3.8 m dish gives 53.0 dBi of gain, and Uplink EIRP reads 13.0 − 1.0 + 53.0 = 65.0 dBW.',
    do: 'In the Transmit site box, set Dish diameter to 7.6 m, twice as wide, and watch Transmit antenna gain in The budget box. Arrow keys fine-tune.',
    ...fixed(['txDishM'], 'Transmit antenna gain rose from 53.0 dBi to 58.7 dBi, so 5.7 dB, a little short of the 6 dB that twice the diameter gives in theory. A bigger dish is harder to build exactly, so the dish surface strays further from the ideal curve, and the model takes off a little gain for that. Uplink EIRP rose by the same amount.', (v) => near(v.p, 'txDishM', 7.6)),
    setup: {},
    show: ['txLossDb', 'txDishM', 'stage:Uplink EIRP', 'row:txPower', 'row:txLoss', 'row:txGain', 'row:eirpUp'],
    introduces: ['eirp'],
    uses: ['antenna-gain', 'cable-loss'],
  },
  {
    id: 'path',
    title: 'Free-space path loss',
    what: 'As in Peaker, the satellite sits in geostationary orbit, and a site’s look angles say where to point the dish. At 35° elevation the satellite is 38,181 km away. Spreading over that distance costs 207.2 dB, the free-space path loss. The air costs another 0.2 dB, shown as Atmosphere and rain in The budget box. Rain comes in a later step. The At satellite point in the Level through the link box shows what reaches the satellite.',
    do: 'In the Transmit site box, lower Elevation to 10° and watch Uplink path loss in The budget box. Arrow keys fine-tune.',
    ...fixed(['txElDeg'], 'At 10° the satellite is 40,586 km away, about 2,400 km further, and Uplink path loss grew from 207.2 dB to 207.7 dB. The path also crosses more air, so Atmosphere and rain grew from 0.2 dB to 0.7 dB. A site far from the satellite’s longitude sees the satellite low in the sky and pays both.', (v) => near(v.p, 'txElDeg', 10)),
    setup: {},
    show: ['txElDeg', 'stage:At satellite', 'row:upPath', 'row:upAtm'],
    introduces: ['free-space-path-loss', 'atmospheric-loss'],
    uses: ['geostationary-orbit', 'look-angles'],
  },
  {
    id: 'transponder',
    title: 'Through the transponder',
    what: 'The transponder’s TWTA amplifies the carrier and sends the carrier back down. The tube saturates when the power arriving on each square meter at the satellite reaches the SFD, saturated flux density, here −88.0 dBW/m². The carrier arrives 9.8 dB below the SFD, shown as Input backoff in The budget box. Saturated, the tube gives 50.0 dBW of EIRP. Output backoff, 4.6 dB, is how far below saturation the output sits, leaving a Downlink EIRP of 45.4 dBW.',
    do: 'In the Transmit site box, set Power at the HPA to 40 W, and watch Input backoff and Output backoff in The budget box. Arrow keys fine-tune.',
    ...fixed(['txPowerW'], 'Input backoff fell from 9.8 dB to 6.8 dB, 3.0 dB closer to saturation. Output backoff fell only from 4.6 dB to 2.4 dB, so Downlink EIRP rose from 45.4 dBW to 47.6 dBW, just 2.2 dB. This is the Mixer Lab’s compression, in the TWTA. The Mixer Lab’s tube has different numbers, but the curve bends the same way.', (v) => near(v.p, 'txPowerW', 40)),
    setup: {},
    show: ['stage:Downlink EIRP', 'row:ibo', 'row:obo', 'row:eirpDown'],
    introduces: ['sfd'],
    uses: ['transponder', 'twta', 'backoff', 'saturation', 'compression', 'dbw', 'eirp'],
  },
  {
    id: 'downlink',
    title: 'The downlink',
    what: 'The carrier comes back down through 206.0 dB of path loss. The uplink at 14.25 GHz loses 1.2 dB more than the downlink at 12.5 GHz over the same distance. Path loss is counted for an antenna that receives equally in every direction. Such an antenna is smaller at a higher frequency, so that antenna catches less of the spread power. The At dish point in the Level through the link box is the carrier arriving at the dish. The 42.2 dBi rise from the At dish point to the After antenna point is the 1.2 m dish’s gain. The After antenna point is what the receiver gets, −118.7 dBW.',
    do: 'In the Receive site box, set Dish diameter to 0.6 m and watch the After antenna point in the Level through the link box.',
    ...fixed(['rxDishM'], 'The After antenna point fell from −118.7 dBW to −124.7 dBW, 6.0 dB lower. A smaller dish collects less of the carrier. The carrier now reaches the receiver near −125 dBW, about −95 dBm.', (v) => near(v.p, 'rxDishM', 0.6)),
    setup: {},
    show: ['rxDishM', 'stage:At dish', 'stage:After antenna', 'row:downPath', 'row:downAtm'],
    introduces: [],
    uses: ['eirp', 'free-space-path-loss', 'antenna-gain'],
  },
  {
    id: 'noise',
    title: 'Noise at the receiver',
    what: 'Every receiver adds thermal noise, with power k·T·B: Boltzmann’s constant k, the system temperature T and the noise bandwidth B. In the Level through the link box, the pink dashed line, named Noise at the receiver in the legend, shows that power, −141.2 dBW at 110 K. The gap between the After antenna point and the pink dashed line is the downlink C/N, here 22.5 dB.',
    do: 'In the Receive site box, raise System temperature from 110 K to 220 K and watch the pink dashed line in the Level through the link box. Arrow keys fine-tune.',
    ...fixed(['rxTempK'], 'Doubling T raised the receiver’s noise from −141.2 dBW to −138.2 dBW, 3.0 dB, and the downlink C/N shrank by the same 3.0 dB. The noise bandwidth B is lab 1’s 3 dB bandwidth, equal to the symbol rate, here 5 Msym/s, so the receiver’s noise is counted in 5 MHz. A later step adds the Symbol rate slider.', (v) => near(v.p, 'rxTempK', 220)),
    setup: {},
    show: ['rxTempK', 'ladder:noise', 'legend:noise'],
    introduces: ['thermal-noise'],
    uses: ['tsys', 'cn', '3db-bandwidth', 'symbol-rate', 'noise'],
  },
  {
    id: 'gt',
    title: 'G/T: one number for a receiver',
    what: 'A receiver does better with more antenna gain G or a lower system temperature T. G/T, gain over temperature in dB/K, joins the two into one number. In The budget box, Receive G/T reads 21.8 dB/K, the 1.2 m dish’s 42.2 dBi from step 5 minus 110 K written in dB, 10·log10(110) = 20.4 dB.',
    do: 'Part 1: in the Receive site box, keep Dish diameter at 1.2 m, set System temperature to 55 K and note Receive G/T in The budget box. Part 2: put System temperature back to 110 K and raise Dish diameter until Receive G/T comes within a tenth of a dB of Part 1’s reading. Arrow keys fine-tune.',
    after: 'At 55 K, Receive G/T read 24.8 dB/K. At 110 K, a 1.7 m dish gives 24.7 dB/K, nearly the same. Halving T or making the dish about 1.4 times wider buys the same G/T, so G/T lets two receivers be compared whatever their dish and temperature.',
    setup: {},
    done: (v, seen) => seen.has('cold') && seen.has('match'),
    // Part 1 counts only at the setup's dish, the small cold receiver the text compares.
    events: (v) => [near(v.p, 'rxTempK', 55) && near(v.p, 'rxDishM', LEARN_BASE.rxDishM) && 'cold', near(v.p, 'rxTempK', 110) && Math.abs(v.b.gtDbK - GT_COLD) <= 0.25 && 'match'].filter(Boolean),
    show: ['row:rxGt'],
    introduces: ['g-t'],
    uses: ['antenna-gain', 'tsys'],
  },
  {
    id: 'cn0',
    title: 'C/N0: noise per hertz',
    what: 'C/N changes with the bandwidth chosen. C/N0 compares the carrier with the noise density, the receiver’s noise in one hertz, so C/N0 is in dB-Hz. Lab 1’s noise marker reads per hertz in the same way. In The budget box, Downlink C/N0 reads 89.5 dB-Hz.',
    do: 'In the Carrier box, set Symbol rate from 5.0 Msym/s to 10.0 Msym/s and watch Downlink C/N0 in The budget box and the pink dashed line in the Level through the link box.',
    ...fixed(['rsMsps'], 'The level printed on the pink dashed line rose from −141.2 dBW to −138.2 dBW, 3.0 dB, because twice the symbol rate is twice the noise bandwidth. Downlink C/N0 stayed at 89.5 dB-Hz, because the receiver’s noise per hertz did not change. C/N0 describes the link before a bandwidth is chosen.', (v) => near(v.p, 'rsMsps', 10)),
    setup: {},
    show: ['rsMsps', 'row:cn0Down'],
    introduces: ['cn0'],
    uses: ['noise-marker', 'thermal-noise'],
  },
  {
    id: 'uplinknoise',
    title: 'The uplink has noise too',
    what: 'The satellite’s receiver adds noise to the uplink as well. Satellite G/T, the slider in the Satellite box and the row of the same name in The budget box, reads 3.0 dB/K, and Uplink C/N0 is 89.3 dB-Hz. Receive G/T in The budget box is the ground receiver’s. A satellite’s G/T is low because the satellite’s antenna covers a wide area and looks at the warm Earth.',
    do: 'In the Satellite box, set Satellite G/T to −3.0 dB/K and watch Uplink C/N0 in The budget box and the pink dashed line in the Level through the link box.',
    ...fixed(['satGtDb'], 'Uplink C/N0 fell from 89.3 dB-Hz to 83.3 dB-Hz, 6.0 dB, the same as the G/T change, but the pink dashed line did not move. The pink dashed line shows only the receiver’s noise. Uplink noise is added at the satellite and relayed down together with the carrier.', (v) => near(v.p, 'satGtDb', -3)),
    setup: {},
    show: ['satGtDb', 'row:satGt', 'row:cn0Up'],
    introduces: [],
    uses: ['g-t', 'cn0'],
  },
  {
    id: 'esn0',
    title: 'Es/N0: every noise at once',
    what: 'The carrier arrives with three noises, each given per hertz in The budget box: Uplink C/N0, Downlink C/N0 and Nonlinear distortion C/D0. D is for distortion, a warp from the satellite’s tube that acts like noise. 5 MHz is 67.0 dB above 1 Hz, so each row minus 67.0 dB is that noise’s C/N. The noise powers add, not the dB numbers, so Total C/N0 in The budget box, 86.2 dB-Hz, is lower than any one row. Es/N0 in the Result panel, energy per symbol over noise density, equals the total C/N in 5 MHz and reads 19.2 dB. Largest noise source in the Result panel reads Uplink, by a hair.',
    do: 'In the Receive site box, set Dish diameter to 2.4 m and watch Es/N0 in the Result panel. Arrow keys fine-tune.',
    // The Result panel is named only while Largest noise source there agrees.
    ...fixed(['rxDishM'], (v) => `The downlink C/N rose from 22.5 dB to 28.4 dB, 5.9 dB, but Es/N0 rose only from 19.2 dB to 21.0 dB, 1.8 dB. Before, uplink and downlink noise were about equal. Now the downlink adds about a quarter of the uplink’s, so the uplink sets most of the total${v.b.limitedBy === 'Uplink' ? ', as Largest noise source in the Result panel says' : ''}. However big the dish, Es/N0 cannot pass the uplink’s 22.3 dB. Improving a part that already adds little noise buys little, so the uplink is now the part to improve.`, (v) => near(v.p, 'rxDishM', 2.4)),
    setup: {},
    show: ['rEs', 'rLimit', 'row:dist0', 'row:cn0'],
    introduces: ['es-n0', 'nonlinear-distortion'],
    uses: ['cn0', 'compression'],
  },
  {
    id: 'modcod',
    title: 'Choosing a MODCOD',
    what: 'A MODCOD is a modulation and a code rate, such as 16APSK 3/4, where 3/4 of the bits carry data. QPSK carries 2 bits per symbol, 8PSK 3, 16APSK 4 and 32APSK 5. Needed in the Result panel, and the number beside each MODCOD in the list, is the Es/N0 that MODCOD needs, 10.2 dB for 16APSK 3/4. At first, Es/N0 reads 10.7 dB, so Margin, Es/N0 minus Needed, reads 0.5 dB. Throughput reads 45.0 Mbit/s. The state line in the Result panel reads Marginal, under 1 dB of margin. Link closes needs 1 dB or more, and Link does not close means below zero.',
    do: 'In the Carrier box, choose the fastest MODCOD that shows Link closes. The list runs from slowest to fastest. Watch Margin and Throughput in the Result panel.',
    after: (v) => {
      if (!v.best) return 'No MODCOD keeps 1 dB of margin at these settings. A bigger receive dish or a lower symbol rate would bring one back.';
      const b = budget({ ...v.p, modcod: v.best });
      return `${v.best} is the fastest MODCOD with 1 dB of margin to spare here. ${v.best} needs ${num(b.needDb)}, leaves ${num(b.marginDb)} of margin and carries ${num(b.mbps, 'Mbit/s')}. A slower MODCOD carries less data but needs less Es/N0. The bits that do not carry data are FEC bits, which let the receiver correct errors. Throughput is symbol rate × bits per symbol × code rate, a little less in practice, since framing takes a few percent.`;
    },
    setup: { rxDishM: 0.6, rsMsps: 15 },
    done: (v, seen) => seen.has('modcod') && v.p.modcod === v.best,
    show: ['modcod', 'rNeed', 'rMargin', 'rState', 'rRate'],
    introduces: ['modcod', 'fec', 'throughput'],
    uses: ['link-margin', 'c-n-i', 'es-n0'],
  },
  {
    id: 'quality',
    title: 'Three more views of quality',
    what: 'The setup is back to the 1.2 m dish, 5.0 Msym/s and 16APSK 3/4. C/N, occupied bandwidth in the Result panel compares the carrier with the noise power across the whole bandwidth the carrier fills. Lab 1’s roll-off makes that bandwidth a fifth wider than the symbol rate, so C/N, occupied bandwidth reads 18.4 dB, 0.8 dB under Es/N0. Eb/N0 is the energy per data bit over the noise density, which lets MODCODs be compared. Expected MER, modulation error ratio, compares the symbols’ power with how far the received symbols land from their ideal positions. On a clean link MER sits just under Es/N0.',
    do: 'In the Carrier box, choose QPSK 1/2 and watch Es/N0, Eb/N0 and Expected MER in the Result panel.',
    ...fixed(['modcod'], 'QPSK 1/2 carries 2 × 1/2 = 1 data bit per symbol, so Eb/N0 equals Es/N0, both 19.3 dB. C/N, occupied bandwidth reads 18.5 dB, still 0.8 dB under, and Expected MER reads 18.8 dB. Es/N0 rose a little because the nonlinear distortion depends on the MODCOD. Denser MODCODs such as 16APSK 3/4 pack the symbols closer together, so the warp from the tube hurts them more.', (v) => v.p.modcod === 'QPSK 1/2'),
    setup: {},
    show: ['rCn', 'rEb', 'rMer'],
    introduces: ['eb-n0', 'mer'],
    uses: ['roll-off', 'occupied-bandwidth', 'channel-power', 'es-n0', 'modcod'],
  },
  {
    id: 'rain',
    title: 'Rain fade',
    what: 'Rain on the downlink absorbs part of the carrier, and the wet air radiates noise, which raises the system temperature Tsys at the receiver. In the Result panel, Downlink rain it survives reads 7.2 dB, the rain this link takes before the state line at the top of the Result panel reads Link does not close. Downlink rain it survives counts from clear sky, so the reading holds still as rain is added.',
    do: 'In the Receive site box, raise Downlink rain until the state line at the top of the Result panel reads Marginal. If the state line reads Link does not close, lower Downlink rain with the arrow keys or the slider until the state line reads Marginal.',
    after: (v) => (v.p.downRainDb > 0
      ? `The rain absorbed part of the carrier. The wet air raised Tsys from ${Math.round(v.p.rxTempK)} K, the clear-sky System temperature in the Receive site box, to ${Math.round(v.b.tsysK)} K, a value the page shows only as the drop in Receive G/T. Receive G/T in The budget box fell from ${num(budget({ ...v.p, downRainDb: 0 }).gtDbK, 'dB/K')} to ${num(v.b.gtDbK, 'dB/K')} to match, so the link lost on both counts: less carrier and more noise. Marginal means less than 1 dB of margin is left. A link budget keeps margin mostly for rain, and Downlink rain it survives says how much rain that margin buys.`
      : `With no rain, Tsys stays at ${Math.round(v.b.tsysK)} K. A link budget keeps margin mostly for rain, and Downlink rain it survives says how much rain that margin buys.`),
    setup: {},
    done: (v) => v.state === 'Marginal' && v.p.downRainDb > 0,
    show: ['downRainDb', 'rRain'],
    introduces: ['rain-fade'],
    uses: ['tsys', 'link-margin', 'es-n0'],
  },
  {
    id: 'pointing',
    title: 'How close to peak is good enough?',
    what: 'A dish aimed a little off the satellite loses gain. In The budget box, Transmit pointing loss and Receive pointing loss show that cost at each end, both zero while each dish is peaked. In the Result panel, Pointing error for 1 dB loss reads 0.38° for the receive dish. Keeping pointing loss under 1 dB is a common target when peaking a dish.',
    do: 'In the Receive site box, set Pointing error to 0.40° and watch Receive pointing loss in The budget box. Drag close, then use the arrow keys, which move 0.01° per press.',
    after: (v) => {
      const loss = v.b.rxPointLossDb, target = v.point.oneDbDeg.toFixed(2), deg = v.point.closesDeg.toFixed(2);
      // toleranceOf gives 0 when the link does not close even peaked, which is no angle to quote.
      const closes = v.point.closesPastBeam ? 'The link still closes at a full beamwidth off, though other satellites would then matter.'
        : v.point.closesDeg === 0 ? 'At these settings the link does not close even with the dish peaked.'
          : deg === '0.00' ? 'The link closes only within 0.01° of peak.' : `The state line reads Link does not close past ${deg}° off.`;
      const at = v.p.rxPointDeg ? `At ${v.p.rxPointDeg.toFixed(2)}° off` : 'With the dish peaked';
      return `${at}, Receive pointing loss reads ${num(loss)}, ${loss >= 1 ? `past the common 1 dB target at ${target}°` : `within the common 1 dB target at ${target}°`}. The loss grows with the square of the error, so twice the error costs four times the loss. ${closes} A bigger dish has a narrower beam, so a bigger dish needs tighter pointing.`;
    },
    setup: {},
    done: (v) => near(v.p, 'rxPointDeg', 0.4),
    show: ['rxPointDeg', 'row:rxPoint', 'row:txPoint', 'rPoint'],
    introduces: [],
    uses: ['pointing-loss', 'beamwidth', 'peaking'],
    see: { href: '/peaker/', text: 'Practice peaking: Peaker' },
  },
  {
    id: 'sharing',
    title: 'Sharing the transponder',
    what: 'A transponder usually carries carriers from several stations. In the Satellite box, Other carriers adds carriers from other sites, each at the nominal 20 W of this station. All the carriers drive the same tube, so Input backoff counts them together. Carriers passing through one tube also mix, and the mixing products land on the carriers as intermodulation. The budget box reads the intermodulation per hertz as Intermodulation C/IM0, which shows a dash until a second carrier is added.',
    do: 'In the Satellite box, set Other carriers to 1 and watch Input backoff, Downlink EIRP for this carrier and Intermodulation C/IM0 in The budget box, and Es/N0 in the Result panel.',
    after: (v) => {
      const n = v.p.otherCarriers, b = v.b;
      if (!n) return 'With no other carriers, the tube amplifies this carrier alone, so no intermodulation lands on the carrier and Intermodulation C/IM0 in The budget box shows a dash.';
      const other = num(b.neighborEirpDbw, 'dBW'), same = num(b.eirpDownDbw, 'dBW') === other, rest = sharing(b);
      // sharing() quotes the other carriers' downlink once this carrier's power has moved it, and a second quote would pass 600 characters.
      const row = same ? `The new row Downlink EIRP, each other carrier in The budget box reads ${other}, the same as this carrier. ` : rest.includes(`gets ${other}`) ? '' : `The new row Downlink EIRP, each other carrier reads ${other}. `;
      return `With ${n} other carrier${n > 1 ? 's' : ''}, Input backoff reads ${num(b.iboDb)} and Output backoff ${num(b.oboDb)}. Intermodulation alone gives a C/N of ${num(b.cimDb)} in ${v.p.rsMsps} MHz, the symbol rate, and Es/N0 reads ${num(b.esN0Db)}. ${row}${rest}`;
    },
    setup: {},
    done: (v) => v.p.otherCarriers === 1,
    show: ['otherCarriers', 'row:eirpOther', 'row:cim0'],
    introduces: ['shared-transponder'],
    uses: ['intermodulation', 'backoff', 'transponder', 'es-n0'],
  },
  {
    id: 'backoff',
    title: 'What backoff should I run?',
    what: 'The setup added one other carrier and 120 W at the HPA. The dashed line in the Choosing a backoff plot puts this link at 1.3 dB input backoff. Each line is a C/N on the vertical axis. Moving right means less uplink power. The Uplink and Downlink lines fall, and the Nonlinear distortion line rises. The Intermodulation line rises right of zero, then drops near the shaded area. The Total Es/N0 line combines all four noises and sits lowest, with a dot at the peak. Left of zero is past saturation, and the shaded area is out of reach.',
    do: 'In the Transmit site box, lower Power at the HPA until the note under the plot puts this link within 0.3 dB of the best backoff. Arrow keys fine-tune.',
    after: (v) => {
      const c = v.curve;
      if (!c.best) return 'The other carriers alone overdrive this transponder, so no backoff on the Choosing a backoff plot is reachable.';
      if (c.bestAtEdge) return `The Total Es/N0 peak is at the edge of the Choosing a backoff plot, so these settings put the best backoff outside the plot. This link is at ${num(v.b.iboDb)} input backoff.`;
      return `The dot sits at ${num(c.best.iboDb)} input backoff, where Total Es/N0 peaks at ${num(c.best.esN0)}. This link is at ${num(v.b.iboDb)}, and Es/N0 reads ${num(v.b.esN0Db)}. More power than the dot raises the uplink a little but costs more in intermodulation and distortion.`;
    },
    setup: { otherCarriers: 1, txPowerW: 120 },
    // As the note prints them, to 0.1 dB, so a note 0.3 dB off passes and 0.4 dB does not. The 1e-9 absorbs float error.
    done: (v) => !!v.curve.best && !v.curve.bestAtEdge && Math.abs(+v.b.iboDb.toFixed(1) - +v.curve.best.iboDb.toFixed(1)) <= 0.3 + 1e-9,
    show: ['backoffBox', 'legend:bo-up', 'legend:bo-down', 'legend:bo-im', 'legend:bo-dist', 'legend:bo-total', 'legend:bo-dashed', 'backoffNote'],
    introduces: [],
    uses: ['backoff', 'intermodulation', 'nonlinear-distortion', 'es-n0', 'shared-transponder'],
    see: { href: '/mixers/?scene=satTx&lesson=3', text: 'See the tube saturate: Mixer Lab' },
  },
  {
    id: 'close',
    title: 'Close the link',
    what: 'The setup added one other carrier and 8.0 dB of downlink rain. Margin in the Result panel reads −1.8 dB, and the state line reads Link does not close. The station must close the link with 1 dB to spare. The note under the Choosing a backoff plot shows the best Es/N0 that a change of HPA power alone can reach, 11.0 dB, short of 11.2 dB, Needed’s 10.2 dB plus the 1 dB to spare.',
    do: 'Change the Transmit site, Receive site and Carrier boxes until the state line in the Result panel reads Link closes. Keep MODCOD at 16APSK 3/4 and Downlink rain at 8.0 dB. Try a bigger receive dish, a lower symbol rate, which lowers Throughput, or more power together with a bigger receive dish.',
    // Present tense only while the station's fix still holds: the learner may undo the fix after the pass.
    after: (v) => `The link ${closes(v) ? 'closes' : 'closed'} in the rain with 16APSK 3/4. Every fix costs something: a bigger dish costs money, a lower symbol rate carries less data, and more power needs the operator’s agreement. A link budget lets an engineer weigh those costs before a station is built.`,
    setup: { otherCarriers: 1, downRainDb: 8 },
    done: closes,
    show: [],
    hide: ['txLossDb', 'txElDeg', 'satGtDb', 'otherCarriers', 'rxPointDeg'],
    introduces: [],
    uses: ['link-margin', 'rain-fade', 'modcod', 'shared-transponder', 'hpa'],
    tab: 'calculator',
  },
];
