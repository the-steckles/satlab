// The Learn tab's steps. Pure: no DOM, so the tests can arrive at every step.
import { SCENES, summarize } from './model.js';

// Learn's own settings for each scene, on top of the scene's defaults, so no step inherits one from Scenes.
export const LEARN_BASE = {
  bench: { rfMHz: 3950, loMHz: 2800, rfDbm: -10, loDbm: 7, twoTone: false, unevenTones: false, imageOn: false, imageDbm: -60, mixerType: 'double', filtersOn: false, product: 'rfMinusLo', holdOutput: false },
  groundDown: { rfMHz: 3950, loMHz: 5150, product: 'loMinusRf', holdOutput: false, imageOn: false, imageDbm: -85, unevenTones: false, filters: { imageFilter: { centerMHz: 3950, bwMHz: 1000 } } },
  groundUp: { unevenTones: false },
};

export const fullSetup = (setup = {}) => {
  const scene = setup.scene ?? 'bench';
  return { scene, node: setup.node ?? 'input', span: setup.span ?? 'all', params: { ...SCENES[scene].defaults, filters: {}, ...LEARN_BASE[scene], ...setup.params } };
};

export const shownRows = (steps, i) => new Set(steps.slice(0, i + 1).flatMap((s) => s.show));

export const NEVER_IN_LEARN = ['lessonBox', 'reset', 'filterBox', 'holdOutput', 'spacingMHz', 'rfMHz', 'mP1Two', 'mIbo', 'mObo', 'rbw', 'specRef', 'specRange', 'viewNear', 'viewLevel'];
export const VIRTUAL_ROWS = ['hover']; // hover turns on the product labels under the pointer

// The analyzer's center after the carrier crosses the mixer from fromHz to toHz. The page uses this too.
// Retune only if the carrier left the screen, as an operator would. A carrier that was on the screen keeps its offset
// from center (mirrored when inverted), and one that was already off the screen lands in the center.
export function crossCenterHz({ centerHz, spanHz }, fromHz, toHz, inverted) {
  if (Math.abs(toHz - centerHz) < spanHz / 2) return centerHz;
  const offset = Math.abs(centerHz - fromHz) < spanHz / 2 ? centerHz - fromHz : 0;
  return toHz + (inverted ? -offset : offset);
}

// What a step's done() sees.
export function learnView({ result, nodeIndex, view, slope }, start = null) {
  const p = result.params, node = result.nodes[nodeIndex], out = result.nodes.at(-1), s = summarize(out), im3 = summarize(node).im3;
  const mixerAt = result.scene.stages.findIndex((x) => x.id === 'mixer');
  return {
    node: nodeIndex ? result.scene.stages[nodeIndex - 1].id : 'input',
    rfDbm: p.rfDbm, loMHz: p.loMHz, loDbm: p.loDbm, twoTone: p.twoTone, imageOn: p.imageOn, filtersOn: p.filtersOn, product: p.product, mixerType: p.mixerType,
    wantedMHz: result.wantedMHz, sumMHz: p.rfMHz + p.loMHz, diffMHz: Math.abs(p.rfMHz - p.loMHz), inverted: result.inverted,
    centerHz: view.centerHz, spanHz: view.spanHz,
    im3OnScreen: !!im3 && Math.abs(im3.hz - view.centerHz) <= view.spanHz / 2,
    imageDbc: s.imageDbc,
    loLineDbm: mixerAt < 0 ? null : summarize(result.nodes[mixerAt + 1]).lo?.dbm ?? null,
    convLossDb: p.rfDbm - s.carrier?.dbm, iip3Dbm: out.iip3Dbm, smallGainDb: out.gainDb, actualGainDb: s.carrier?.dbm - p.rfDbm,
    slopeReady: !!slope, start,
  };
}

export const STEPS = [
  {
    id: 'carrier',
    title: 'A 4 GHz carrier the modem can’t take',
    what: 'The Spectrum box holds the spectrum analyzer from lab 1. The analyzer is connected at the RF in test point in the Signal chain box, where a C-band satellite’s signal arrives. A test point is a place in the chain where the analyzer looks. A C-band satellite sends at 3.7 to 4.2 GHz, and this carrier is at 3950 MHz. Cable loss grows with frequency, as lab 1 showed, so a long cable would lose much of the carrier. A modem also tunes only L-band, 950 to 2150 MHz. So the carrier has to move to a lower frequency. Moving a signal to another frequency is called frequency conversion.',
    do: 'The analyzer is set to Center 3000 MHz and Span 200 MHz, so the carrier is off the screen. In the Spectrum box, set Center to 3950 MHz to bring the carrier onto the screen.',
    after: 'The carrier stands up at 3950 MHz, well above the L-band the modem tunes. The next steps build the circuit that moves the carrier down to L-band, the mixer.',
    setup: { node: 'input', params: { loMHz: 2500 }, span: { centerMHz: 3000, spanMHz: 200 } },
    done: (v) => v.node === 'input' && Math.abs(v.centerHz - 3950e6) <= v.spanHz / 2 && v.spanHz <= 1e9,
    show: ['chainBox', 'chain:input', 'specBox', 'specCenter', 'specSpan'],
    introduces: ['frequency-conversion', 'l-band'],
    uses: ['spectrum', 'center-frequency', 'span', 'carrier', 'cable-loss', 'noise-floor'],
  },
  {
    id: 'lo',
    title: 'The local oscillator',
    what: 'The analyzer in lab 1 had a mixer as the first stage, and this lab uses the same part on purpose. A mixer multiplies the input by a steady signal from a local oscillator, the LO, and so creates new signals, called products. Each chip in the Signal chain box is a test point, with the name and the carrier level at that point. The plot names each strong product, such as F1 for the input carrier and F1 − LO.',
    do: 'The LO is at 2500 MHz. In the Mixer box, set LO frequency to 2800 MHz. Then click the Mixer chip in the Signal chain box to look just after the mixer. If the carrier leaves the screen, set Center to the carrier’s new frequency, 1150 MHz, in the Spectrum box.',
    after: 'After the mixer the carrier sits at a new, lower frequency, 1150 MHz. The note under the chips in the Signal chain box describes the stage at the chosen test point. The note under the spectrum says every test point shares one level scale, and the view follows the carrier across the mixer. The next step looks at the products the mixer made.',
    setup: { node: 'input', params: { loMHz: 2500 }, span: { centerMHz: 3950, spanMHz: 200 } },
    done: (v) => v.loMHz === 2800 && v.node === 'mixer' && Math.abs(v.centerHz - v.wantedMHz * 1e6) <= v.spanHz / 2,
    show: ['loSection', 'loMHz', 'chain:mixer', 'stageNote', 'specNote'],
    introduces: ['lo'],
    uses: ['mixer', 'test-tone', 'frequency-conversion', 'spectrum'],
  },
  {
    id: 'sumdiff',
    title: 'Sum and difference',
    what: 'A mixer makes two main products from F1 and the LO, the sum F1 + LO and the difference F1 − LO. Here the difference is at 1150 MHz and the sum at 6750 MHz. The Spectrum box now shows 0 to 8000 MHz. The weaker lines are products made with multiples of the LO or F1, such as 3·LO − F1. The lines named LO and F1 are the LO and the carrier leaking through the mixer. Step 5 deals with the weaker products, and step 8 deals with the LO line.',
    do: 'In the Mixer box, change LO frequency by 500 MHz, up or down. Keep LO frequency below F1, the carrier at 3950 MHz. Watch both products in the Spectrum box.',
    after: 'The sum and the difference moved in opposite directions. A higher LO raises F1 + LO and lowers F1 − LO, and a lower LO does the reverse. Fit all products, in the Spectrum box, brings every product back into view. Hovering over a product, or tapping a product, shows the product’s name, frequency and level.',
    setup: { node: 'mixer', span: { centerMHz: 4000, spanMHz: 8000 } },
    done: (v) => Math.abs(v.loMHz - v.start.loMHz) >= 100 && (v.sumMHz - v.start.sumMHz) * (v.diffMHz - v.start.diffMHz) < 0,
    show: ['viewAll', 'hover'],
    introduces: ['sum-difference'],
    uses: ['lo', 'mixer'],
  },
  {
    id: 'loss',
    title: 'Conversion loss',
    what: 'The wanted product is the product the modem needs, here the difference F1 − LO at 1150 MHz. This mixer has no amplifier inside, so the wanted product comes out weaker than the input. The drop is called conversion loss. In the Signal box, Level per tone sets the input carrier, now at −10 dBm. Per tone matters from step 9, when a second tone joins. In the Measured at this point box, Wanted carrier reads the wanted product at the chosen test point. In the legend under the spectrum, Wanted marks the same product.',
    do: 'In the Signal box, move Level per tone down 10 dB, to −20 dBm. Drag the slider, or click the slider’s handle and press the left arrow key. Each press moves 0.5 dB. Watch Wanted carrier in the Measured at this point box.',
    after: 'Wanted carrier followed the input dB for dB, so Wanted carrier fell by as many dB as Level per tone. At −20 dBm Wanted carrier reads −26.9 dBm. The gap between the input and the wanted product stayed 6.9 dB at both levels. That gap is the conversion loss of this mixer.',
    setup: { node: 'mixer', span: 'all' },
    done: (v) => v.rfDbm <= v.start.rfDbm - 10,
    show: ['signalBox', 'rfDbm', 'measuredBox', 'mCarrier', 'legend:wanted'],
    introduces: ['conversion-loss'],
    uses: ['mixer', 'sum-difference'],
  },
  {
    id: 'filter',
    title: 'Keep one product',
    what: 'Only one product is wanted. Every other product is a spur, an unwanted signal. The Output filter after the mixer follows the wanted product and blocks the rest. The Output filter chip in the Signal chain box reads bypassed while the filters are out. Wanted product, in the Mixer box, picks the product to keep, here F1 − LO. dBc means dB relative to the carrier, here the wanted product, so a product below the wanted product reads negative. In the legend under the spectrum, Other spur marks the spurs. The orange LO line is the LO itself, and step 8 explains the LO line.',
    do: 'Part 1: in the Options box, turn Filters in circuit on, and watch the sum in the Spectrum box. Part 2: read the Products at this point box, and Worst unwanted in the Measured at this point box. Keep Wanted product on F1 − LO.',
    after: 'Part 1: the sum, F1 + LO, fell to −97.4 dBm, 80 dB below the wanted product, the most this filter can block. Part 2: the table’s four columns give each product’s name, frequency in MHz, level in dBm, and level in dBc. Worst unwanted reads the strongest spur left, 2·LO − F1 at −58.6 dBc.',
    setup: { node: 'ifFilter', span: 'all' },
    done: (v) => v.filtersOn && v.product === 'rfMinusLo',
    show: ['optionsBox', 'filtersOn', 'chain:ifFilter', 'product', 'productsBox', 'mWorst', 'legend:spur'],
    introduces: ['spur', 'dbc'],
    uses: ['filter', 'sum-difference', 'conversion-loss'],
  },
  {
    id: 'if',
    title: 'The IF',
    what: 'The wanted product’s frequency after the mixer is called the IF, the intermediate frequency. A modem tunes L-band, so here the IF has to land between 950 and 2150 MHz. The setup moved the LO to 3500 MHz, which puts the wanted product at 450 MHz, below L-band.',
    do: 'In the Mixer box, change LO frequency until the wanted product lands between 950 and 2150 MHz. Wanted product, in the Mixer box, shows the wanted product’s frequency, now F1 − LO = 450 MHz. Wanted product follows the LO by itself. An LO below F1 works, and so does an LO above F1.',
    after: 'The wanted product now sits in L-band, where a modem can tune the wanted product. With the LO below F1 the IF is F1 − LO, and with the LO above F1 the IF is LO − F1.',
    setup: { node: 'ifFilter', params: { loMHz: 3500, filtersOn: true }, span: 'all' },
    done: (v) => v.wantedMHz >= 950 && v.wantedMHz <= 2150,
    show: [],
    introduces: ['if'],
    uses: ['l-band', 'lo', 'sum-difference'],
  },
  {
    id: 'image',
    title: 'The image',
    what: 'The setup put the LO back at 2800 MHz, 1150 MHz below F1. A signal at 1650 MHz sits as far below the LO as F1 sits above the LO. The mixer moves that signal onto the same 1150 MHz output as the carrier, so 1650 MHz is called the image frequency. The Frequency plan and image box draws the input, the LO, the image and the output on one line. In the legend under the spectrum, Image marks the image. Once the image signal is on, Worst unwanted, in the Measured at this point box, names the image product with IMG, here LO − IMG.',
    do: 'In the Options box, turn on Signal at the image frequency. Then raise Image level, under the Signal at the image frequency checkbox, to −10 dBm, the same level as the carrier.',
    after: 'At −10 dBm the image reached 0 dBc, as strong as the carrier and on the same 1150 MHz. The Output filter cannot help, because after the mixer the image and the carrier share one frequency. The image has to be stopped before the mixer, and step 15 shows how.',
    setup: { node: 'ifFilter', params: { filtersOn: true }, span: 'near' },
    done: (v) => v.imageOn && v.imageDbc >= -0.5,
    show: ['imageOn', 'imageDbm', 'planBox', 'legend:image'],
    introduces: ['image'],
    uses: ['lo', 'dbc', 'filter'],
  },
  {
    id: 'leakage',
    title: 'LO leakage and the balanced mixer',
    what: 'Some of the LO leaks through a mixer to the output, as a line at the LO frequency. A single-ended mixer has nothing to stop the LO. A balanced mixer uses matched diodes, the switching parts inside the mixer, whose LO currents cancel at the output. A single-balanced mixer cancels part of the LO, and a double-balanced mixer cancels more. In the legend under the spectrum, LO leakage marks the LO line.',
    do: 'The setup chose Single-ended for Mixer type, in the Mixer box. In the Products at this point box, read the LO row, now −3.0 dBm. Then, in the Mixer box, switch Mixer type to Double-balanced. Trying Single-balanced first is fine.',
    after: 'In the Products at this point box, the LO row read −3.0 dBm with the Single-ended mixer, 13.9 dB above the wanted product. With the Double-balanced mixer the LO row reads −33.0 dBm, below the wanted product. Less LO reaches the output, so the Output filter has less to remove.',
    setup: { node: 'mixer', params: { mixerType: 'single' }, span: 'all' },
    done: (v) => v.mixerType === 'double' && v.loLineDbm <= v.start.loLineDbm - 20,
    show: ['mixerType', 'legend:lo'],
    introduces: ['lo-leakage', 'balanced-mixer'],
    uses: ['lo', 'dbc', 'spur'],
  },
  {
    id: 'twotone',
    title: 'Two tones',
    what: 'Lab 1 showed intermodulation, the false tones an overdriven mixer makes from two tones. A real link carries many carriers at once, so a two-tone test measures intermodulation with two equal tones, F1 and F2, 1 MHz apart. The strongest intermodulation products are the third-order products. Third-order means the product uses the tones three times in all, such as 2·F1 − F2, which lands 1 MHz below F1. In the legend under the spectrum, Third-order IM marks the third-order products. The setup lowered Level per tone to −20 dBm.',
    do: 'In the Signal box, turn on Two tones. Watch the Spectrum box, then read Third-order IM in the Measured at this point box.',
    after: 'A small third-order product appeared 1 MHz outside each tone, and Third-order IM reads −70.0 dBc. After the mixer the plot names 2·F1 − F2 as 2·F1 − F2 − LO, 1 MHz below F1 − LO. The Output filter is in circuit and still passes the products. No filter can remove third-order products, because the products sit right next to the carriers, closer than any filter edge.',
    setup: { node: 'ifFilter', params: { filtersOn: true, rfDbm: -20 }, span: 'near' },
    done: (v) => v.twoTone && v.im3OnScreen,
    show: ['twoTone', 'mIm3', 'legend:im3'],
    introduces: ['two-tone-test'],
    uses: ['intermodulation', 'dbc', 'filter'],
  },
  {
    id: 'ip3',
    title: 'The 3:1 slope and the intercept point',
    what: 'The Output against input box plots output level against Level per tone. The dashed lines are the ideal slopes, the white line marks your level, and the white dot, IP3, is where the dashed lines meet. The Third-order line can sit below the bottom of the plot at low levels and rises into view as Level per tone goes up. At IP3 a third-order product would be as strong as each tone, if both kept their ideal slopes. A real mixer never gets that far, because the output stops rising first, as step 11 shows. When the setup changes, the plot reads measuring… for a moment.',
    do: 'Part 1: in the Signal box, raise Level per tone 10 dB, from −20 dBm to −10 dBm, and watch the Spectrum box and the dBm column in the Products at this point box. Part 2: once the plot has measured, read Input IP3 and Output IP3 in the Measured at this point box. The 1:1 dashed line runs under the tone lines and shows only near IP3.',
    after: 'Part 1: from −20 dBm to −10 dBm the tones rose 9.9 dB and the third-order products rose 29.8 dB, close to 10 dB and 30 dB. Third-order products rise three times as fast as the tones, a 3:1 slope, so at −10 dBm Third-order IM reads −50.1 dBc. Part 2: Input IP3 reads 15.0 dBm and Output IP3 reads 7.6 dBm, the input and output levels of the IP3 dot. A higher IP3 means the mixer makes less intermodulation at the same level.',
    setup: { node: 'ifFilter', params: { filtersOn: true, rfDbm: -20, twoTone: true }, span: 'near' },
    done: (v) => v.twoTone && v.rfDbm >= v.start.rfDbm + 10 && v.slopeReady,
    show: ['slopeBox', 'slopeLegend', 'mIip3', 'mOip3'],
    introduces: ['ip3'],
    uses: ['two-tone-test', 'intermodulation', 'dbc'],
  },
  {
    id: 'compression',
    title: 'Compression, P1dB and saturation',
    what: 'Back to one tone. Near a mixer’s limit the output rises less than the input, which is called compression. In the Measured at this point box, Small-signal gain is the gain at a low level, here −7.4 dB. A negative gain is a loss: the mixer’s 6.9 dB plus the Output filter’s 0.5 dB. Actual gain is the gain at your level. The input level where Actual gain falls 1 dB below Small-signal gain is called the input P1dB.',
    do: 'In the Signal box, push Level per tone up until Actual gain reads at least 1 dB below Small-signal gain. To move Level per tone, drag the slider, or click the slider’s handle and press the right arrow key. Watch the One tone line in the Output against input box. Input P1dB, one tone, in the Measured at this point box, and the P1dB dot on the One tone line already show the answer, so check Input P1dB against the level you find.',
    after: 'Actual gain fell 1 dB below Small-signal gain once Level per tone passed 6.1 dBm. Input P1dB, one tone, in the Measured at this point box reads 6.1 dBm, and the P1dB dot marks the point on the One tone line. At +8 dBm Actual gain reads −8.8 dB against −7.4 dB. Pushed further, the One tone line flattens out. The level where the output stops rising is called saturation.',
    setup: { node: 'ifFilter', params: { filtersOn: true }, span: 'near' },
    done: (v) => !v.twoTone && v.actualGainDb <= v.smallGainDb - 1 && v.slopeReady,
    show: ['mGain', 'mGainActual', 'mP1'],
    introduces: ['compression', 'p1db', 'saturation'],
    uses: ['gain', 'conversion-loss', 'ip3'],
  },
  {
    id: 'lodrive',
    title: 'LO drive',
    what: 'A diode mixer needs a strong LO to switch the diodes fully on and off. The LO level is called LO drive, and LO drive sits in the Mixer box, here at +7 dBm. With too little LO drive the diodes switch slowly, so the mixer converts less of the signal and distorts sooner.',
    do: 'In the Mixer box, lower LO drive to −3 dBm. Wait for the Output against input box to measure, then read Actual gain and Input IP3 in the Measured at this point box.',
    after: 'At −3 dBm of LO drive, Actual gain reads −11.4 dB and Small-signal gain reads −11.1 dB. The further 0.3 dB is compression, because with a weak LO the mixer already starts to compress at −10 dBm. Small-signal gain fell from −7.4 dB to −11.1 dB, so the mixer’s conversion loss rose from 6.9 dB to 10.6 dB. The Output filter still adds 0.5 dB. With the weak LO, Input IP3 reads 5.0 dBm, down from 15.0 dBm, so the mixer distorts at lower levels too. In the field, high conversion loss with a correct input level often points to a weak LO.',
    setup: { node: 'ifFilter', params: { filtersOn: true }, span: 'near' },
    done: (v) => v.loDbm <= -3 && v.slopeReady && v.convLossDb >= v.start.convLossDb + 2.5 && v.iip3Dbm <= v.start.iip3Dbm - 7,
    show: ['loDbm'],
    introduces: ['lo-drive'],
    uses: ['lo', 'conversion-loss', 'ip3', 'compression'],
  },
  {
    id: 'highside',
    title: 'High-side LO and spectral inversion',
    what: 'An LO above F1 is called a high-side LO. With a high-side LO the wanted product is LO − F1, and the order of frequencies flips, so a tone at a higher frequency than F1 comes out below the wanted product. The flip is called spectral inversion. In the Signal box, the setup turned on Make F2 6 dB weaker, so F2, the higher tone, is easy to tell apart. In the Measured at this point box, Spectrum reads Normal or Inverted.',
    do: 'In the Mixer box, set LO frequency to 5150 MHz. Wanted product switches to LO − F1 by itself, at 1200 MHz. In the Spectrum box, set Center to 1200 MHz. Then click the RF in chip and the Output filter chip in the Signal chain box, and compare the two tones.',
    after: 'At RF in the weaker tone, F2, sits above F1. At the Output filter the weaker tone sits below, and Spectrum reads Inverted. A modem has a setting for spectral inversion, so the modem can undo the flip.',
    setup: { node: 'mixer', params: { filtersOn: true, twoTone: true, unevenTones: true, rfDbm: -20 }, span: 'near' },
    done: (v, seen) => {
      // Remember the inverted tones seen at the Output filter, so the two chips can come in either order.
      if (v.inverted && v.node === 'ifFilter' && Math.abs(v.centerHz - v.wantedMHz * 1e6) <= v.spanHz / 2) seen.add('inverted:ifFilter');
      return v.inverted && seen.has('chain:input') && seen.has('inverted:ifFilter');
    },
    show: ['unevenTones', 'mSense', 'chain:last'],
    introduces: ['high-side-lo', 'spectral-inversion'],
    uses: ['lo', 'if', 'two-tone-test'],
  },
  {
    id: 'lnb',
    title: 'Inside an LNB',
    what: `The setup switched to a new signal chain, a C-band LNB, the low-noise block downconverter at the dish. The Scenes tab’s Ground downlink scene has the same stages, set up for a Ku-band LNB with the carrier at ${SCENES.groundDown.defaults.rfMHz} MHz. The carrier arrives at 3950 MHz, and a high-side LO at 5150 MHz moves the carrier to L-band. The C-band site tab, later, uses a 2450 MHz low-side LO, an LO below F1, for the same band, and both LOs reach L-band. Noise figure, from lab 1, says how much a stage raises the noise floor.`,
    do: 'In the Signal chain box, click each chip in turn, from the Feed chip, the point where the dish focuses the signal, to the IF amp chip. Watch Wanted carrier, Small-signal gain and Noise figure in the Measured at this point box. Small-signal gain and Noise figure both read the whole chain, from the Feed to the chosen test point.',
    after: 'The carrier went from −95 dBm at the Feed to −40 dBm after the LNA, −48.4 dBm after the LNB mixer, and −23.9 dBm at 1200 MHz out of the IF amp. The whole LNB has 71.1 dB of gain and a noise figure of 0.8 dB, the same as the LNA alone. The LNA comes first, so the LNA’s gain makes every later stage add almost nothing to the noise figure.',
    setup: { scene: 'groundDown', node: 'input', span: 'near' },
    done: (v, seen) => ['lna', 'imageFilter', 'mixer', 'ifFilter', 'ifAmp'].every((id) => seen.has('chain:' + id)),
    show: ['mNf', 'chain:lna', 'chain:imageFilter', 'chain:ifAmp'],
    introduces: ['lnb'],
    uses: ['lna', 'noise-figure', 'gain', 'high-side-lo', 'if', 'filter'],
  },
  {
    id: 'imagefilter',
    title: 'The image filter goes before the mixer',
    what: 'The setup added a signal at the image frequency at −85 dBm. With the high-side LO at 5150 MHz, 1200 MHz above F1, the image sits 1200 MHz above the LO, at 6350 MHz. The Frequency plan and image box draws the image on the far side of the LO from F1. The test point is the IF amp, the LNB output. In the LNB, the Image filter sits before the mixer, where the image is still at a different frequency from the carrier.',
    do: 'In the Options box, turn Filters in circuit off. Look at the Image filter chip in the Signal chain box, at the IMG − LO row, the image product, in the Products at this point box, and at Noise figure in the Measured at this point box. Then turn Filters in circuit back on.',
    after: 'With the filters out, the Image filter chip read bypassed and the image reached +10.0 dBc, stronger than the carrier. Worst unwanted named the LO, at +14.4 dBc, because the Output filter went out too. Noise figure rose to 3.8 dB, because the LNA’s own noise at the image frequency also reached the mixer and landed on the carrier. With the filters back in, the IMG − LO row leaves the table, which lists only products near or above the noise floor. Worst unwanted still reports the image product’s level, −49.0 dBc. This is the fix step 7 promised.',
    setup: { scene: 'groundDown', node: 'ifAmp', params: { imageOn: true }, span: 'near' },
    done: (v, seen) => seen.has('filters:off') && v.filtersOn && v.imageDbc <= -40,
    show: [],
    introduces: ['image-filter'],
    uses: ['image', 'lnb', 'dbc', 'noise-figure', 'noise-floor'],
  },
  {
    id: 'buc',
    title: 'Up to the satellite: the BUC',
    what: 'The setup switched to a new signal chain, a Ku-band uplink around 14 GHz, the Scenes tab’s Ground uplink scene. A BUC, a block upconverter, moves the modem’s L-band IF up for the dish. Two tones at 1200 MHz meet an LO at 13050 MHz, and the sum, F1 + LO, at 14250 MHz is the wanted product. The Tx band filter, the transmit band filter, passes only F1 + LO. A BUC’s LO is fixed, so the modem picks the uplink frequency by moving the modem’s IF, and the BUC output moves with the IF. Wanted product, in the Mixer box, reads F1 + LO (LO 13050), which names the BUC’s fixed LO.',
    do: 'In the Signal chain box, click the BUC mixer chip, then the HPA chip. Watch the tones move up in frequency and grow.',
    after: 'The BUC mixer put the tones at 14250 MHz, and the HPA, the high-power amplifier, raised each tone to +36.4 dBm for the antenna. Third-order IM reads −42.2 dBc at the HPA. That ends Learn. The Scenes tab holds every scene with all the controls, and the C-band site tab puts a receive site next to cell towers and radars.',
    setup: { scene: 'groundUp', node: 'input', span: 'near' },
    done: (v, seen) => seen.has('chain:mixer') && seen.has('chain:hpa'),
    show: ['chain:rfFilter', 'chain:hpa'],
    introduces: ['buc'],
    uses: ['hpa', 'frequency-conversion', 'if', 'lo'],
    tab: 'scenes',
    see: { href: '?tab=site', text: 'Open the C-band site tab' },
  },
];
