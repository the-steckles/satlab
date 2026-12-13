// Guided experiments for learners who have done Learn. Each sets the controls, then explains the result using live numbers.
// The text comes in the card's parts: what (What's happening), and where the text has them, do and after (What you'll see).
// show lists the ROW_NAMES rows the text may point at.
import { amplifierBackoff, filterSettings, PRODUCTS, runScene, SCENES, summarize } from './model.js';
import { fmt } from './site/format.js';

// fmt rounds before the sign is chosen, so the + goes on only what reads above 0.0.
const db = (v) => (v === null || v === undefined || !Number.isFinite(v) ? '–' : `${+v.toFixed(1) > 0 ? '+' : ''}${fmt(v)}`);
const mhz = (v) => `${+v.toFixed(3)} MHz`;
const MIXER_TYPES = { single: 'Single-ended', balanced: 'Single-balanced', double: 'Double-balanced' };
const backoffText = (r) => { const b = amplifierBackoff(r, 'twta'); return `The TWTA is ${b.iboDb < 0 ? `driven ${(-b.iboDb).toFixed(1)} dB past saturation` : `at ${b.iboDb.toFixed(1)} dB input backoff`} and at ${b.oboDb.toFixed(1)} dB output backoff`; };
const rise = (r) => r.params.rfDbm - SCENES.satTx.defaults.rfDbm; // drive added since Sat downlink experiment 2, which runs at the default level
const tubeOut = (p) => summarize(runScene('satTx', p).nodes.at(-1)); // the chain's output, where the experiments read their levels
const atImageFilter = (r) => summarize(r.nodes.find((n) => n.id === 'imageFilter'));
// The strongest product the chain output carries near a frequency, by the label the Products table shows.
// A bench experiment's own setup, read at the chain's output, so a question keeps its starting value once the learner changes a control.
const atSetup = (k) => { const p = lessonParams('bench', k); return { p, s: summarize(runScene('bench', p).nodes.at(-1)) }; };
// Every product the chain output carries near a frequency at the strongest level, by the labels the Products table shows.
const otherNear = (r, atMHz) => {
  const near = r.nodes.at(-1).products.filter((x) => Math.abs(x.hz / 1e6 - atMHz) < 1), top = Math.max(...near.map((x) => x.dbm));
  const labels = near.filter((x) => top - x.dbm < 0.05).map((x) => x.label).sort();
  return `product${labels.length > 1 ? 's' : ''}, ${labels.join(' and ') || 'none'}`;
};
const at = (r, id) => r.nodes.find((n) => n.id === id);
const rowDbc = (r, s, label) => r.nodes.at(-1).products.find((x) => x.label === label)?.dbm - s.carrier?.dbm; // NaN when the row is missing
// Joins sentences, leaving out those that do not apply.
const join = (...sentences) => sentences.filter(Boolean).join(' ');
// A sentence that reads a two-tone value renders only with two tones. Every experiment uses this one-tone branch, and the Do says what to turn back on.
const ONE_TONE = 'With one tone there is no intermodulation to measure.', TONES_ON = 'Turn Two tones back on, in the Signal box.';
// At a very low Level per tone the model draws no third-order product, and Third-order IM reads no number.
const IM3_GONE = 'At this level the third-order products are too weak to show, so Third-order IM reads no value.';
const im3Text = (s, text) => (Number.isFinite(s.im3Dbc) ? text : IM3_GONE);
const IMAGE_OFF = 'With Signal at the image frequency cleared, no image signal lands on the carrier.';
const IMAGE_ON = 'Turn Signal at the image frequency back on, in the Options box.';
// The experiments that tell F2 from F1 by level say so once the setup weakens F2, and name what to turn back on otherwise.
const UNEVEN = 'The setup turned on Make F2 6 dB weaker, in the Signal box, so F2 shows which way the spectrum faces.';
const unevenText = (p, text = '') => (p.twoTone && p.unevenTones ? join(UNEVEN, text) : '');
const unevenDo = (p) => (p.twoTone && p.unevenTones ? ''
  : `Turn ${[!p.twoTone && 'Two tones', !p.unevenTones && 'Make F2 6 dB weaker'].filter(Boolean).join(' and ')} back on, in the Signal box, to tell F2 from F1.`);
const TRY_STEP = 5; // dB, the cut Sat downlink 3's Try asks for

export const LESSONS = {
  bench: [
    {
      title: 'Sum and difference', show: ['rfMHz', 'loMHz', 'specBox', 'mCarrier', 'measuredBox'], set: {}, span: 'all',
      introduces: [], uses: ['sum-difference', 'lo'],
      what: ({ r, s }) => `Learn step 3 again, on this scene’s own numbers. F1 at ${mhz(r.params.rfMHz)} and an LO at ${mhz(r.params.loMHz)} give a difference at ${mhz(Math.abs(r.params.rfMHz - r.params.loMHz))} and a sum at ${mhz(r.params.rfMHz + r.params.loMHz)}. Wanted carrier, in the Measured at this point box, reads the wanted product at ${db(s.carrier?.dbm)} dBm.`,
      do: () => `Hover over a product in the Spectrum box, or tap a product, to read the product’s name. Try this yourself: which two LO frequencies put the difference at 500 MHz?`,
    },
    {
      title: 'You choose the product', show: ['product', 'holdOutput', 'filtersOn', 'specBox', 'loSection', 'chain:ifFilter', 'mWorst', 'measuredBox'], set: { product: 'sum', filtersOn: true }, span: 'all',
      introduces: [], uses: ['sum-difference', 'filter', 'if', 'spur', 'dbc'],
      what: ({ r, s }) => `Wanted product, in the Mixer box, picks the ${r.params.product === 'sum' ? 'sum' : 'difference'}, ${PRODUCTS[r.params.product]}${r.params.filtersOn ? ', and the Output filter keeps that product,' : ','} the IF, at ${mhz(r.wantedMHz)} and ${db(s.carrier?.dbm)} dBm.${r.params.filtersOn && s.worst?.kind === 'spur' && s.worstDbc > -60 ? ` Worst unwanted, in the Measured at this point box, shows ${s.worst.label} at ${db(s.worstDbc)} dBc, because the band the Output filter passes is wide enough for that spur too.` : ''} Normally the LO stays put and the output moves when you pick another product. Keep output frequency, in the Mixer box, holds the IF still and moves the LO instead.`,
      do: () => `Try this yourself: turn Keep output frequency on, then pick LO − F1 in Wanted product. Which LO keeps the IF at 3700 MHz?`,
    },
    {
      title: 'Filter the difference', show: ['product', 'chain:ifFilter', 'filterBox', 'mWorst', 'filterCenter', 'filterBw', 'filterPoles', 'filterLoss', 'measuredBox'], set: { product: 'rfMinusLo', filtersOn: true }, span: 'all',
      introduces: ['insertion-loss'], uses: ['filter', 'spur', 'dbc'],
      what: ({ r }) => { const f = filterSettings(r.scene.stages.find((x) => x.id === 'ifFilter'), r.scene, r.params);
        return `In the Filter response box, Center and 3 dB bandwidth set the passband, the band the filter passes. 3 dB bandwidth is the width between the points where the loss is 3 dB more than inside the passband. Order (poles) sets the edge slope, 6 dB per doubling of offset for each pole, so Order ${f.poles} gives the label’s ${6 * f.poles} dB. Insertion loss, here ${f.lossDb.toFixed(1)} dB, is the loss inside the passband.`; },
      do: ({ r }) => `Try this yourself: at Order ${filterSettings(r.scene.stages.find((x) => x.id === 'ifFilter'), r.scene, atSetup(2).p).poles}, Worst unwanted, in the Measured at this point box, reads ${db(atSetup(2).s.worstDbc)} dBc. Set Order, in the Filter response box, to 1, and read Worst unwanted again. How much more of the spur F1 + LO gets through?`,
    },
    {
      title: 'What an image is', show: ['imageOn', 'imageDbm', 'planBox', 'specBox', 'mWorst', 'measuredBox', 'viewNear', 'productsBox'], set: { imageOn: true, imageDbm: -10 }, span: 'near',
      introduces: [], uses: ['image', 'image-filter', 'lo', 'dbc'],
      what: ({ r, s }) => `Learn step 7 on this scene’s numbers. F1 at ${mhz(r.params.rfMHz)} and the image at ${mhz(r.imageMHz)} sit ${mhz(Math.abs(r.params.rfMHz - r.params.loMHz))} either side of the ${mhz(r.params.loMHz)} LO, so both convert to ${mhz(r.wantedMHz)}.${s.imageDbc === null ? '' : ` The image arrives at ${db(r.params.imageDbm)} dBm, and ${s.worst === s.image ? 'Worst unwanted, in the Measured at this point box, reads the image' : `the ${s.image.label} row of the Products at this point box reads the image`} at ${db(s.imageDbc)} dBc.`} The Frequency plan and image box draws the two equal distances. Only an image filter before the mixer can stop the image.`,
      do: () => `Try this yourself: which LO puts the image exactly on a second carrier at 2200 MHz? Set that LO, then press Around carrier, in the Spectrum box, which centers a narrow view on the wanted product.`,
    },
    {
      title: 'Why balance matters', show: ['mixerType', 'mWorst', 'specBox', 'productsBox', 'filtersOn', 'measuredBox', 'loSection', 'chain:ifFilter', 'optionsBox'], set: { mixerType: 'single', filtersOn: false, imageOn: false }, span: 'all',
      introduces: [], uses: ['lo-leakage', 'balanced-mixer', 'spur', 'dbc'],
      what: ({ r, s }) => `${join('Learn step 8 again.', !r.params.filtersOn && 'Filters in circuit is off, so every product reaches the output.')} With the ${MIXER_TYPES[r.params.mixerType]} mixer, the LO leakage, in the LO row of the Products at this point box, reads ${db(s.loDbc)} dBc. Worst unwanted, in the Measured at this point box, reads ${s.worst?.label ?? 'none'} at ${db(s.worstDbc)} dBc. A balanced mixer cancels much of the LO.`,
      do: ({ r }) => join(r.params.filtersOn && 'Turn Filters in circuit off, in the Options box, so every product reaches the output.',
        'Try this yourself: switch Mixer type, in the Mixer box, to Single-balanced, then to Double-balanced. Which spur takes over as Worst unwanted once the LO line drops?'),
      after: () => `Balance does not remove the mixer’s other main product, which only the Output filter would.`,
    },
    {
      title: 'Double-balanced mixer', show: ['mixerType', 'specBox', 'productsBox'], set: { mixerType: 'double' }, span: 'all',
      introduces: [], uses: ['balanced-mixer', 'spur', 'lo'],
      // The drop is described only while the Double-balanced mixer is chosen. Another type reads that type's own rows.
      what: ({ r, s }) => `${r.params.mixerType === 'double' ? `A Double-balanced mixer balances both the LO input and the RF input${Number.isFinite(rowDbc(r, s, 'F1')) ? `, so the F1 row drops too, to ${db(rowDbc(r, s, 'F1'))} dBc` : ''}. The LO currents cancel, so the LO row of the Products at this point box reads ${db(s.loDbc)} dBc.` : `A Double-balanced mixer balances both the LO input and the RF input. With the ${MIXER_TYPES[r.params.mixerType]} mixer chosen now, the LO row of the Products at this point box reads ${db(s.loDbc)} dBc.`} Balance also weakens the products with even multiples of the LO, such as the 2·LO − F1 the Single-ended mixer showed${r.params.mixerType === 'double' && Number.isFinite(rowDbc(r, s, '2·LO − F1')) ? `, here ${db(rowDbc(r, s, '2·LO − F1'))} dBc` : ''}. A switching mixer acts as if the LO were a square wave, a signal that snaps between two levels, which carries only odd multiples of the LO. Balance cannot cancel those, so 3·LO − F1 remains, at ${mhz(Math.abs(3 * r.params.loMHz - r.params.rfMHz))}.`,
      do: () => `Hover over the spurs in the Spectrum box to find 3·LO − F1.`,
    },
    {
      title: 'Starve the LO', show: ['loDbm', 'mCarrier', 'mIip3', 'mGain', 'mGainActual', 'measuredBox', 'loSection', 'chain:ifFilter'], set: { loDbm: -3 }, span: 'all',
      introduces: [], uses: ['lo-drive', 'conversion-loss', 'ip3'],
      // Read at the mixer, so the Output filter's loss, with Filters in circuit on, stays out of both numbers.
      what: ({ r, s, node }) => { const m = at(r, 'mixer'), squeeze = m.gainDb - (summarize(m).carrier?.dbm - r.params.rfDbm);
        // With Filters in circuit off the readouts equal the mixer's own gains, so the text names them.
        const why = `because with a weak LO the mixer already compresses at ${db(r.params.rfDbm)} dBm`;
        return `Learn step 12 on this scene’s numbers. At ${db(r.params.loDbm)} dBm of LO drive, Wanted carrier reads ${db(s.carrier?.dbm)} dBm. ${r.params.filtersOn ? `The conversion loss is ${fmt(-m.gainDb)} dB, and the Output filter adds ${fmt(filterSettings(r.scene.stages.find((x) => x.id === 'ifFilter'), r.scene, r.params).lossDb)} dB more${squeeze >= 0.05 ? `, and a further ${fmt(squeeze)} dB is compression, ${why}` : ''}`
          : `Small-signal gain, in the Measured at this point box, reads ${db(m.gainDb)} dB, a conversion loss of ${fmt(-m.gainDb)} dB${squeeze >= 0.05 ? `, and Actual gain reads ${fmt(squeeze)} dB lower, which is compression, ${why}` : ''}`}. Input IP3 reads ${db(node.iip3Dbm)} dBm. At +7 dBm of LO drive the conversion loss was 6.9 dB and Input IP3 was +15.0 dBm.${r.params.loDbm > 7 ? ' This mixer is rated for +7 dBm of LO drive, and in this model more drive than that no longer raises Input IP3.' : ''}`; },
      do: () => 'Try this yourself: raise LO drive, in the Mixer box, to +17 dBm. Does Input IP3 climb above +15.0 dBm?',
    },
    {
      title: 'Two tones reveal linearity', show: ['twoTone', 'spacingMHz', 'specBox', 'mIm3', 'measuredBox', 'signalBox', 'viewNear'], set: { loDbm: 7, twoTone: true, rfDbm: -20 }, span: 'near',
      introduces: [], uses: ['two-tone-test', 'intermodulation', 'dbc'],
      what: ({ r, s }) => !r.params.twoTone ? `Learn step 9 on this scene’s numbers. ${ONE_TONE}` : `Learn step 9 on this scene’s numbers. In this two-tone test, two ${db(r.params.rfDbm)} dBm tones ${mhz(r.params.spacingMHz)} apart give third-order intermodulation products ${mhz(r.params.spacingMHz)} outside each tone. ${im3Text(s, `Third-order IM, in the Measured at this point box, reads ${db(s.im3Dbc)} dBc.`)}`,
      do: ({ r }) => !r.params.twoTone ? TONES_ON : 'Try this yourself: Tone spacing, in the Signal box, sets the gap between F1 and F2. Set Tone spacing to 5 MHz, then press Around carrier, in the Spectrum box, to see both products. How far from each tone do the third-order products sit now?',
    },
    {
      title: 'The 3:1 rule', show: ['rfDbm', 'mIm3', 'mOip3', 'slopeBox', 'measuredBox', 'signalBox', 'twoTone'], set: { rfDbm: -10 }, span: 'near',
      introduces: [], uses: ['ip3', 'two-tone-test', 'dbc', 'intermodulation'],
      what: ({ r, s }) => `Learn step 10 on this scene’s numbers. ${r.params.twoTone ? im3Text(s, `At ${db(r.params.rfDbm)} dBm per tone, the two-tone test gives Third-order IM ${db(s.im3Dbc)} dBc, and Output IP3, in the Measured at this point box, reads ${db(s.oip3)} dBm.`) : ONE_TONE} The tones rise 1 dB for each 1 dB of input and the third-order intermodulation products rise 3 dB, so Third-order IM changes 2 dB for each 1 dB.`,
      do: ({ r }) => r.params.twoTone ? 'Try this yourself: what do you predict Third-order IM reads at −15 dBm per tone? Set Level per tone, in the Signal box, to −15 dBm to check.' : TONES_ON,
    },
    {
      title: 'Compression and saturation', show: ['rfDbm', 'mCarrier', 'mP1', 'slopeBox', 'measuredBox', 'slopeLegend', 'signalBox'], set: { twoTone: false, rfDbm: 10 }, span: 'near',
      introduces: [], uses: ['compression', 'p1db', 'saturation'],
      what: ({ r, s, node, slope }) => `Learn step 11 on this scene’s numbers. At ${db(r.params.rfDbm)} dBm in, a mixer without compression would give ${db(r.params.rfDbm + node.gainDb)} dBm, but Wanted carrier reads ${db(s.carrier?.dbm)} dBm.${slope?.p1dB ? ` Input P1dB, one tone, in the Measured at this point box, reads ${db(slope.p1dB.pin)} dBm, where the gain has dropped 1 dB.` : ''} Past P1dB the One tone line in the Output against input box bends over toward saturation.`,
      do: () => `Try this yourself: at ${db(atSetup(9).p.rfDbm)} dBm in, Wanted carrier reads ${db(atSetup(9).s.carrier?.dbm)} dBm. Raise Level per tone, in the Signal box, to +20 dBm. How much does Wanted carrier rise for those 10 dB?`,
    },
    {
      title: 'Two tones compress sooner', show: ['twoTone', 'mP1', 'mP1Two', 'slopeBox', 'measuredBox', 'signalBox'], set: { twoTone: true, rfDbm: -5 }, span: 'near',
      introduces: [], uses: ['compression', 'p1db', 'two-tone-test'],
      what: ({ r }) => join(`The two tones drift in and out of step. When the tones are in step, the tones’ voltages add, so the peak power is ${(20 * Math.log10(2)).toFixed(0)} dB above one tone, while the average power is ${(10 * Math.log10(2)).toFixed(0)} dB above one tone. Those peaks reach the mixer’s limit sooner than one steady tone does.`,
        !r.params.twoTone && ONE_TONE),
      do: ({ r, slope }) => !r.params.twoTone ? TONES_ON : slope && !slope.p1dB && !slope.p1dBTwoTone ? '' : 'Find the P1dB and 2-tone dots in the Output against input box.',
      // Never empty with two tones, so the card keeps its parts while the plot measures.
      after: ({ r, slope }) => !r.params.twoTone ? '' : !slope ? 'The Output against input box marks both compression points once the plot has measured.'
        : !slope.p1dB || !slope.p1dBTwoTone ? 'This setup has no compression to measure.' : `In the Measured at this point box, Input P1dB, one tone, reads ${db(slope.p1dB.pin)} dBm, and Input P1dB, two tones, reads ${db(slope.p1dBTwoTone.pin)} dBm per tone, ${(slope.p1dB.pin - slope.p1dBTwoTone.pin).toFixed(1)} dB lower.${slope.p1dB.pin - slope.p1dBTwoTone.pin > 10 * Math.log10(2) ? ` Both tones together make ${db(slope.p1dBTwoTone.pin + 10 * Math.log10(2))} dBm, still below the one-tone P1dB. So in a two-tone test the peaks, not the average power, cause the compression.` : ''}`,
    },
    {
      title: 'High-side LO flips the spectrum', show: ['loMHz', 'product', 'unevenTones', 'chain:input', 'chain:ifFilter', 'mSense', 'signalBox', 'measuredBox', 'chainBox', 'loSection', 'twoTone'], set: { twoTone: true, unevenTones: true, loMHz: 2300, product: 'loMinusRf', rfDbm: -20, filtersOn: true }, span: 'near',
      see: { href: '/troubleshoot/?tab=tickets&lesson=5', text: 'Practice this fault: Field Troubleshooter' },
      introduces: [], uses: ['high-side-lo', 'spectral-inversion', 'lo', 'two-tone-test'],
      what: ({ r }) => join(`Learn step 13 again. The ${mhz(r.params.loMHz)} LO sits ${r.params.loMHz > r.params.rfMHz ? 'above F1, a high-side LO' : 'below F1, a low-side LO'}, so the wanted product is ${PRODUCTS[r.params.product]} at ${mhz(r.wantedMHz)}.`, unevenText(r.params, `In this two-tone test F2 sits above F1 at RF in and ${r.inverted ? 'below' : 'above'} F1 at the Output filter.`),
        `${r.params.twoTone && r.params.unevenTones ? 'There' : 'At the Output filter'}, Spectrum, in the Measured at this point box, reads ${r.inverted ? 'Inverted. That flip is spectral inversion' : 'Normal'}.`),
      do: ({ r }) => join(unevenDo(r.params), 'Click RF in, then Output filter, in the Signal chain box, to compare. Try this yourself: set LO frequency, in the Mixer box, to 1700 MHz, a low-side LO. Does Spectrum still read Inverted?'),
    },
  ],
  groundUp: [
    {
      title: 'Up to Ku-band', show: ['chainBox', 'mCarrier', 'mGain', 'chain:mixer', 'chain:hpa', 'measuredBox', 'chain:input'], set: {}, span: 'near',
      introduces: [], uses: ['buc', 'hpa', 'gain'],
      what: ({ r, s, node }) => `The BUC mixer moves the modem’s ${mhz(r.params.rfMHz)} carrier up to ${mhz(r.wantedMHz)}, and the HPA raises each tone to ${db(s.carrier?.dbm)} dBm. Small-signal gain, in the Measured at this point box, reads ${db(node.gainDb)} dB for the whole chain, from the Modem IF test point to the HPA.`,
      do: () => `Click any chip in the Signal chain box to probe the signal at that test point.`,
    },
    {
      title: 'Why the Tx filter is there', show: ['filtersOn', 'chain:rfFilter', 'chain:hpa', 'specBox', 'mWorst', 'productsBox', 'chain:mixer', 'measuredBox', 'optionsBox'], set: { filtersOn: false }, span: 'all',
      introduces: [], uses: ['filter', 'lo-leakage', 'spur', 'dbc', 'hpa', 'buc'],
      what: ({ r, s }) => r.params.filtersOn ? 'Filters in circuit is on, so the Tx band filter stops the LO leakage before the HPA.'
        : `With Filters in circuit off, the Tx band filter no longer sits between the BUC mixer and the HPA. The HPA then amplifies the LO leakage at ${mhz(r.params.loMHz)}, in the LO row of the Products at this point box, here ${db(s.lo?.dbm)} dBm, and the other ${otherNear(r, Math.abs(r.params.loMHz - r.params.rfMHz))}, near ${mhz(Math.abs(r.params.loMHz - r.params.rfMHz))}. Worst unwanted, in the Measured at this point box, reads ${s.worst?.label ?? 'none'} at ${db(s.worstDbc)} dBc. That spur would radiate outside the uplink band from the dish and waste HPA power.`,
      do: ({ r }) => r.params.filtersOn ? 'Turn Filters in circuit off, in the Options box, to see what the HPA would amplify.' : '',
    },
    {
      title: 'Overdrive the HPA', show: ['rfDbm', 'chain:hpa', 'mIm3', 'mGainActual', 'mGain', 'signalBox', 'chain:mixer', 'measuredBox', 'twoTone'], set: { filtersOn: true, rfDbm: -15 }, span: 'near',
      introduces: [], uses: ['hpa', 'compression', 'intermodulation', 'dbc', 'buc', 'gain'],
      what: ({ r, s, node }) => { const from = SCENES.groundUp.defaults.rfDbm, to = lessonParams('groundUp', 2).rfDbm;
        return `This experiment raises Level per tone, in the Signal box, ${to - from} dB, to ${db(to)} dBm, driving the BUC mixer and the HPA into compression. Actual gain, in the Measured at this point box, reads ${db(s.carrier?.dbm - r.params.rfDbm)} dB against ${db(node.gainDb)} dB of Small-signal gain. ${r.params.twoTone ? im3Text(s, `Third-order IM, in the Measured at this point box, reads ${db(s.im3Dbc)} dBc. These products land next to the carrier, where other carriers sit, so the intermodulation, not the HPA’s maximum output, limits how hard the uplink can be driven.`) : ONE_TONE}`; },
      do: ({ r }) => join(!r.params.twoTone && TONES_ON, `Try this yourself: lower Level per tone, in the Signal box, back to ${db(SCENES.groundUp.defaults.rfDbm)} dBm. How close does Actual gain come to Small-signal gain?`),
    },
    {
      title: 'A high-side upconverter', show: ['loMHz', 'product', 'unevenTones', 'mSense', 'signalBox', 'twoTone'], set: { rfDbm: -30, unevenTones: true, loMHz: 15450, product: 'loMinusRf' }, span: 'near',
      introduces: [], uses: ['high-side-lo', 'spectral-inversion', 'buc'],
      what: ({ r, s }) => join(`A BUC does not always use F1 + LO. With a ${mhz(r.params.loMHz)} LO, a high-side LO, LO − F1 also reaches ${mhz(r.wantedMHz)}, at ${db(s.carrier?.dbm)} dBm.`, unevenText(r.params, `F2, the weaker tone, sits above F1 at the input and ${r.inverted ? 'below' : 'above'} F1 at the output.`),
        `The output then carries spectral inversion, so the modem or the receiver must be set to match. Both plans work, and the choice usually comes down to which LO is on hand and where the unwanted products fall.`),
      do: ({ r }) => unevenDo(r.params),
    },
  ],
  satRx: [
    {
      title: 'A very weak arrival', show: ['rfDbm', 'loMHz', 'chain:lna', 'mCarrier', 'mNf', 'measuredBox'], set: {}, span: 'near',
      introduces: ['transponder'], uses: ['lna', 'noise-figure', 'frequency-conversion', 'lo'],
      what: ({ r, node, s }) => `A transponder is the satellite’s chain that receives one uplink channel, converts the channel and sends the channel down. The uplink arrives at ${db(r.params.rfDbm)} dBm per tone. The LNA amplifies the uplink, then a ${mhz(r.params.loMHz)} LO moves the carrier from ${mhz(r.params.rfMHz)} to ${mhz(r.wantedMHz)}. That frequency conversion is the transponder’s core job. The carrier leaves at ${db(s.carrier?.dbm)} dBm. Noise figure, in the Measured at this point box, reads ${node.nfDb.toFixed(1)} dB, set almost entirely by the first stages, up to the LNA.`,
    },
    {
      title: 'Image on the satellite', show: ['filtersOn', 'imageOn', 'imageDbm', 'planBox', 'mNf', 'productsBox', 'mWorst', 'measuredBox', 'chain:imux', 'chain:inFilter', 'optionsBox'], set: { filtersOn: false, imageOn: true, imageDbm: -80 }, span: 'near',
      introduces: [], uses: ['image', 'noise-figure', 'dbc'],
      what: ({ r, s, node }) => `${r.params.filtersOn && r.params.imageOn ? 'Filters in circuit is on, so the Rx band filter stops the image signal.' : s.image ? `With Filters in circuit off, a ${db(r.params.imageDbm)} dBm signal at the image frequency, ${mhz(r.imageMHz)}, converts onto the carrier, in the ${s.image.label} row of the Products at this point box, at ${db(s.imageDbc)} dBc.` : 'With Signal at the image frequency cleared, no image signal converts onto the carrier.'}${s.image && s.worst?.kind === 'lo' && !r.params.filtersOn ? ' Worst unwanted, in the Measured at this point box, shows the LO leakage instead, because the Channel filter is bypassed too.' : ''} With an LO this low, the image is not a mirror across the LO. The image is the signal whose sum with the LO lands on the carrier, as the Frequency plan and image box shows.${r.params.filtersOn ? '' : ` Amplified noise at the image frequency converts onto the carrier too, so Noise figure rises from ${runScene('satRx', lessonParams('satRx', 0)).nodes.at(-1).nfDb.toFixed(1)} dB to ${node.nfDb.toFixed(1)} dB.`}`,
      do: ({ r }) => (r.params.filtersOn && r.params.imageOn ? 'Turn Filters in circuit off, in the Options box, to see the image land on the carrier.' : ''),
    },
    {
      title: 'Filters restored', show: ['filtersOn', 'chain:input', 'chain:inFilter', 'chain:lna', 'mNf', 'filterBox', 'filterPick', 'filterEnabled', 'productsBox', 'chainBox', 'mWorst', 'chain:imux', 'measuredBox', 'optionsBox', 'imageOn', 'chain:imageFilter'], set: { filtersOn: true, imageOn: true, imageDbm: -80 }, span: 'near',
      introduces: [], uses: ['image-filter', 'noise-figure', 'lna', 'image', 'filter'],
      // The question's starting Noise figure comes from the setup at the Channel filter chip, so the question keeps it once the learner unticks the Image filter.
      what: ({ r, s }) => !r.params.filtersOn ? 'Filters in circuit is off.'
        : `With Filters in circuit back on, ${!r.params.imageOn ? 'and Signal at the image frequency cleared, no image signal reaches the carrier' : `the image ${s.imageDbc === null ? 'falls below anything this model tracks' : 'leaves the table in the Products at this point box'}`}. The Image filter sits after the LNA, so the Image filter also stops the LNA’s own noise at the image frequency.`,
      do: ({ r, s }) => !r.params.filtersOn ? 'Turn Filters in circuit back on, in the Options box, to see the filters stop the image.'
        : `${s.imageDbc === null ? 'Try this yourself:' : 'Try this yourself: click Uplink, then Rx band filter, in the Signal chain box, and read Worst unwanted at each chip. How many dB does the Rx band filter take off the image? Then'} click Channel filter, pick Image filter in the Filter response box, untick This filter in circuit, and watch Noise figure, in the Measured at this point box. How much does Noise figure rise from ${runScene('satRx', lessonParams('satRx', 2)).nodes.at(-1).nfDb.toFixed(1)} dB?`,
    },
    {
      title: 'Another translation plan', show: ['loMHz', 'product', 'unevenTones', 'mSense', 'signalBox', 'twoTone'], set: { imageOn: false, unevenTones: true, loMHz: 26750, product: 'loMinusRf' }, span: 'near',
      introduces: [], uses: ['high-side-lo', 'spectral-inversion', 'transponder', 'lo'],
      what: ({ r }) => join(`Not every satellite moves the uplink with F1 − LO. Here a ${mhz(r.params.loMHz)} LO, a high-side LO, gives LO − F1 = ${mhz(r.wantedMHz)}, the same downlink from another frequency plan. With the LO above the uplink, the transponder adds spectral inversion.`, unevenText(r.params, `F2, the weaker tone, sits above F1 at the input and ${r.inverted ? 'below' : 'above'} F1 at the output.`),
        'A carrier above the channel center on the uplink lands below the channel center on the downlink, so the ground station sets the modem’s spectral inversion to match.'),
      do: ({ r }) => unevenDo(r.params),
    },
  ],
  satTx: [
    {
      title: 'What a TWTA is', show: ['chain:twta', 'chainBox'], set: {}, span: 'near',
      introduces: ['twta'], uses: ['saturation', 'hpa'],
      what: () => 'A traveling-wave tube amplifier, or TWTA, is the satellite’s HPA, the final power stage. An electron beam runs along a helix, and the RF wave on the helix takes energy from the beam. The beam’s power caps the RF the tube can give, and that cap is called saturation. This scene starts at a higher level than Satellite receive ended, because driver stages between the two, not drawn here, add gain.',
      do: () => 'Click the TWTA chip in the Signal chain box to probe the TWTA output.',
    },
    {
      title: 'Operating with backoff', show: ['mIbo', 'mObo', 'mIm3', 'chain:twta', 'measuredBox', 'twoTone', 'signalBox'], set: {}, span: 'near',
      introduces: ['backoff'], uses: ['twta', 'saturation', 'intermodulation', 'dbc'],
      // OBO is taken at the TWTA chip, before the Output filter's loss, so the per-tone level is read there too.
      what: ({ r }) => { const b = amplifierBackoff(r, 'twta'), tw = summarize(at(r, 'twta')), gap = Math.round(b.iboDb - b.oboDb), both = tw.carrier?.dbm + 10 * Math.log10(2);
        // The OBO check holds only while the two tones carry nearly all the tube's output, so the sentence goes once the products add to it.
        const check = Math.abs(b.psatDbm - both - b.oboDb) < 0.05 ? `, so both tones make ${db(both)} dBm, ${fmt(b.oboDb)} dB below ${db(b.psatDbm)} dBm` : '';
        return `Input backoff, IBO, and output backoff, OBO, are how far the drive and the output sit below saturation, where the output is ${db(b.psatDbm)} dBm${r.params.twoTone ? ' for both tones together' : ''}. TWTA input backoff and TWTA output backoff, in the Measured at this point box, show ${fmt(b.iboDb)} dB and ${fmt(b.oboDb)} dB. ${b.iboDb > 3 ? `At saturation the tube’s gain has already dropped about ${gap} dB. So well below saturation, OBO is about ${gap} dB smaller than IBO.` : `The tube is ${b.iboDb < 0 ? `driven ${fmt(-b.iboDb)} dB past saturation` : 'left with little backoff'}, so intermodulation is high.`} ${r.params.twoTone ? `At the TWTA chip each tone reads ${db(tw.carrier?.dbm)} dBm${check}. ${im3Text(tw, `Third-order IM reads ${db(tw.im3Dbc)} dBc${b.iboDb > 3 ? ', so intermodulation stays low' : ''}.`)}` : ONE_TONE}`; },
      do: ({ r }) => (r.params.twoTone ? '' : TONES_ON),
    },
    {
      title: 'Into saturation', show: ['rfDbm', 'mIbo', 'mObo', 'mIm3', 'slopeBox', 'signalBox', 'twoTone'], set: { rfDbm: -35 }, span: 'near',
      see: { href: '/interference/?tab=experiments&lesson=11', text: 'See what this does to shared carriers: Power robbing' },
      introduces: [], uses: ['twta', 'backoff', 'saturation', 'intermodulation', 'dbc'],
      what: ({ r, s }) => { const b = amplifierBackoff(r, 'twta'), two = r.params.twoTone, im = !two ? `. ${ONE_TONE}` : Number.isFinite(s.im3Dbc) ? `, and Third-order IM reads ${db(s.im3Dbc)} dBc.` : `. ${IM3_GONE}`;
        const was = tubeOut({ ...r.params, rfDbm: lessonParams('satTx', 1).rfDbm }).carrier?.dbm; // the rise since experiment 2's level
        return `${b.iboDb > 3 ? `${backoffText(r)}, so the tube is still below saturation. ${two ? 'Each tone is' : 'The tone is'} ${db(s.carrier?.dbm)} dBm${im}` : `${rise(r) > 0 ? `Raising Level per tone, in the Signal box, ${rise(r)} dB above experiment 2 raises ${two ? 'each tone' : 'the tone'} only ${fmt(s.carrier?.dbm - was)} dB. ` : ''}${backoffText(r)}, so the tube is ${b.iboDb < 0 ? 'saturated' : 'close to saturation'}. ${two ? 'Each tone is' : 'The tone is'} now ${db(s.carrier?.dbm)} dBm${im}`} Power robbing, linked below, uses a slightly different tube, so the numbers there differ.`; },
      do: ({ r }) => (r.params.twoTone ? `Try this yourself: lower Level per tone${amplifierBackoff(r, 'twta').iboDb <= 3 && rise(r) > 0 ? '' : ', in the Signal box,'} ${TRY_STEP} dB, to ${db(lessonParams('satTx', 2).rfDbm - TRY_STEP)} dBm. How much does Third-order IM fall?` : TONES_ON),
      // The Try's cut from this experiment's setup.
      after: ({ r }) => { const setup = lessonParams('satTx', 2), hi = tubeOut(setup), lo = tubeOut({ ...setup, rfDbm: setup.rfDbm - TRY_STEP });
        return r.params.twoTone ? `Near saturation the bench’s 3:1 rule no longer holds. Each tone falls only about ${fmt(hi.carrier.dbm - lo.carrier.dbm)} dB, and the intermodulation products about ${fmt(hi.im3.dbm - lo.im3.dbm)} dB, not ${3 * TRY_STEP} dB.` : ''; },
    },
    {
      title: 'Backing off', show: ['rfDbm', 'mIbo', 'mObo', 'mIm3', 'signalBox', 'measuredBox', 'twoTone'], set: { rfDbm: -62 }, span: 'near',
      introduces: [], uses: ['backoff', 'twta', 'intermodulation'],
      what: ({ r, s }) => r.params.twoTone ? `Backing off the drive, Level per tone in the Signal box, to ${db(r.params.rfDbm)} dBm gives up output power, now ${db(s.carrier?.dbm)} dBm per tone. ${im3Text(s, `In return, Third-order IM, in the Measured at this point box, reads ${db(s.im3Dbc)} dBc.`)} ${backoffText(r)}. Operators pick this trade between power and intermodulation for each TWTA.`
        : `Backing off the drive, Level per tone in the Signal box, to ${db(r.params.rfDbm)} dBm gives up output power, now ${db(s.carrier?.dbm)} dBm. ${backoffText(r)}. ${ONE_TONE}`,
      do: ({ r }) => (r.params.twoTone ? '' : TONES_ON),
    },
  ],
  groundDown: [
    {
      title: 'Inside an LNB', show: ['chainBox', 'chain:lna', 'loMHz', 'mCarrier', 'mNf', 'productsBox', 'measuredBox', 'loSection'], set: {}, span: 'all',
      introduces: [], uses: ['lnb', 'noise-figure', 'lna', 'lo', 'l-band'],
      what: ({ r, node, s }) => `Learn step 14 on a Ku-band LNB. A ${mhz(r.params.loMHz)} LO turns a ${db(r.params.rfDbm)} dBm carrier at ${mhz(r.params.rfMHz)} into ${db(s.carrier?.dbm)} dBm at ${mhz(r.wantedMHz)}. Noise figure, in the Measured at this point box, reads ${node.nfDb.toFixed(1)} dB, the LNA’s own figure, because the LNA’s gain hides the later stages.`,
      do: () => `Try this yourself: a universal LNB switches between a 9750 MHz and a 10600 MHz LO. Set each one in LO frequency, in the Mixer box. Read the new output in the F1 − LO row of the Products at this point box. Which LO puts this carrier inside L-band, 950 to 2150 MHz?`,
    },
    {
      title: 'Remove the image filter', show: ['filtersOn', 'chain:imageFilter', 'specBox', 'imageDbm', 'productsBox', 'optionsBox', 'imageOn'], set: { filtersOn: false }, span: 'near',
      introduces: [], uses: ['image', 'image-filter', 'dbc', 'lnb'],
      what: ({ r, s }) => `Learn step 15 on a Ku-band LNB. ${!s.image ? IMAGE_OFF : r.params.filtersOn ? 'Filters in circuit is on, so the Image filter stops the image signal.' : `With Filters in circuit off, the Image filter is bypassed, and a ${db(r.params.imageDbm)} dBm signal at the image frequency, ${mhz(r.imageMHz)}, lands on the carrier at ${db(s.imageDbc)} dBc. On a spectrum analyzer the image looks like interference from nowhere, though the source sits ${mhz(Math.abs(r.params.rfMHz - r.imageMHz))} from the carrier.`}`,
      do: ({ r, s }) => !s.image ? IMAGE_ON : r.params.filtersOn ? 'Turn Filters in circuit off, in the Options box, to see the image land on the carrier.'
        : 'Try this yourself: lower Image level, in the Options box. Which Image level brings the image down to −20 dBc? Read the LO − IMG row in the Products at this point box.',
    },
    {
      title: 'Restore the image filter', show: ['filtersOn', 'chain:lna', 'chain:imageFilter', 'chain:mixer', 'mWorst', 'measuredBox', 'chainBox', 'optionsBox', 'imageOn'], set: { filtersOn: true }, span: 'near',
      introduces: [], uses: ['image-filter', 'image', 'lna', 'lnb'],
      what: ({ r }) => `Learn step 15 again. ${!r.params.filtersOn ? 'Filters in circuit is off, so the Image filter is bypassed.' : 'The Image filter is back between the LNA and the LNB mixer.'} ${!r.params.imageOn ? IMAGE_OFF : atImageFilter(r).imageDbc === null ? 'The image falls below anything this model tracks.' : `At the Image filter chip, Worst unwanted, in the Measured at this point box, reads the image at ${db(atImageFilter(r).imageDbc)} dBc.`} A filter after the mixer could not remove the image, because after the mixer the image and the carrier share one frequency.`,
      do: ({ r }) => join(!r.params.filtersOn && 'Turn Filters in circuit back on, in the Options box.', !r.params.imageOn ? IMAGE_ON
        : 'Try this yourself: click the LNA chip, then the Image filter chip, in the Signal chain box, and read Worst unwanted at each chip. How far does the image drop against the carrier across the Image filter?'),
    },
    {
      title: 'A high-side C-band LNB', show: ['rfMHz', 'loMHz', 'product', 'unevenTones', 'planBox', 'mSense', 'viewNear', 'signalBox', 'measuredBox', 'specBox', 'twoTone'], set: { twoTone: true, unevenTones: true, imageOn: false, rfMHz: 3950, loMHz: 5150, product: 'loMinusRf', filters: { imageFilter: { centerMHz: 3950, bwMHz: 1000 } } }, span: 'near',
      introduces: [], uses: ['lnb', 'high-side-lo', 'spectral-inversion', 'image', 'lo', 'l-band'],
      what: ({ r, s }) => join('Learn step 14’s C-band LNB.', unevenText(r.params), `The ${mhz(r.params.loMHz)} LO sits above the 3.7 to 4.2 GHz band, a high-side LO, so LO − F1 puts the ${mhz(r.params.rfMHz)} carrier at ${mhz(r.wantedMHz)}, at ${db(s.carrier?.dbm)} dBm. The image sits at ${mhz(r.imageMHz)}, above the LO. Spectrum, in the Measured at this point box, reads ${r.inverted ? 'Inverted' : 'Normal'}, so the modem’s spectral inversion setting has to match.`),
      do: ({ r }) => join(unevenDo(r.params), 'Try this yourself: which high-side LO puts this carrier at 950 MHz, the bottom of L-band? Set that LO, then press Around carrier, in the Spectrum box, to find the new output.'),
    },
  ],
};

// Lessons build on one another, so a step's settings are the defaults plus every step up to it.
export function lessonParams(sceneId, index) {
  const params = { ...SCENES[sceneId].defaults, filters: {} };
  for (let i = 0; i <= index; i++) Object.assign(params, LESSONS[sceneId][i].set);
  return params;
}
