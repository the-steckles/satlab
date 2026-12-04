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
    what: 'The Spectrum box holds the spectrum analyzer from lab 1. The analyzer is connected at the RF in test point in the Signal chain box, where a C-band satellite’s signal arrives. A C-band satellite sends at 3.7 to 4.2 GHz, and this carrier is at 3950 MHz. Cable loss grows with frequency, as lab 1 showed, so a long cable would lose much of the carrier. A modem also tunes only L-band, 950 to 2150 MHz. So the carrier has to move to a lower frequency. Moving a signal to another frequency is called frequency conversion.',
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
    what: 'The analyzer in lab 1 had a mixer as the first stage, and this lab uses the same part on purpose. A mixer multiplies the input by a steady signal from a local oscillator, the LO, and so creates new products. Each chip in the Signal chain box is a test point, with the name and the carrier level at that point. The plot names each strong product, such as F1 for the input carrier and F1 + LO. The note under the spectrum says every test point shares one level scale, and the view follows the carrier across the mixer.',
    do: 'The LO is at 2500 MHz. In the Mixer box, set LO frequency to 2800 MHz. Then click the Mixer chip in the Signal chain box to look just after the mixer.',
    after: 'After the mixer the carrier sits at a new, lower frequency, and the view followed the carrier there. The note under the chips in the Signal chain box describes the stage at the chosen test point. The next step looks at the products the mixer made.',
    setup: { node: 'input', params: { loMHz: 2500 }, span: { centerMHz: 3950, spanMHz: 200 } },
    done: (v) => v.loMHz === 2800 && v.node === 'mixer',
    show: ['loSection', 'loMHz', 'chain:mixer', 'stageNote', 'specNote'],
    introduces: ['lo'],
    uses: ['mixer', 'test-tone', 'frequency-conversion', 'spectrum'],
  },
  {
    id: 'sumdiff',
    title: 'Sum and difference',
    what: 'A mixer makes two main products from F1 and the LO, the sum F1 + LO and the difference F1 − LO. Here the difference is at 1150 MHz and the sum at 6750 MHz. The Spectrum box now shows every product the mixer makes.',
    do: 'In the Mixer box, change LO frequency by 100 MHz or more, up or down. Watch both products in the Spectrum box.',
    after: 'The sum and the difference moved in opposite directions. A higher LO raises F1 + LO and lowers F1 − LO, and a lower LO does the reverse. Fit all products, in the Spectrum box, brings every product back into view. Hovering over a product, or tapping a product, shows the product’s name, frequency and level.',
    setup: { node: 'mixer', span: 'all' },
    done: (v) => Math.abs(v.loMHz - v.start.loMHz) >= 100 && (v.sumMHz - v.start.sumMHz) * (v.diffMHz - v.start.diffMHz) < 0,
    show: ['viewAll', 'hover'],
    introduces: ['sum-difference'],
    uses: ['lo', 'mixer'],
  },
  {
    id: 'loss',
    title: 'Conversion loss',
    what: 'This mixer has no amplifier inside, so the wanted product comes out weaker than the input. The drop is called conversion loss. In the Signal box, Level per tone sets the input carrier, now at −10 dBm. In the Measured at this point box, Wanted carrier reads the wanted product at the chosen test point. In the legend under the spectrum, Wanted marks the same product.',
    do: 'In the Signal box, move Level per tone down 10 dB, to −20 dBm. Watch Wanted carrier in the Measured at this point box.',
    after: 'Wanted carrier followed the input dB for dB, so a fall of 10 dB in Level per tone gave a fall of 10 dB in Wanted carrier. The gap between the input and the wanted product stayed 6.9 dB. That gap is the conversion loss of this mixer.',
    setup: { node: 'mixer', span: 'all' },
    done: (v) => v.rfDbm <= v.start.rfDbm - 10,
    show: ['signalBox', 'rfDbm', 'measuredBox', 'mCarrier', 'legend:wanted'],
    introduces: ['conversion-loss'],
    uses: ['mixer', 'sum-difference'],
  },
  {
    id: 'filter',
    title: 'Keep one product',
    what: 'Only one product is wanted. Every other product is a spur, an unwanted signal. The Output filter after the mixer follows the wanted product and blocks the rest. The Output filter chip in the Signal chain box reads bypassed while the filters are out. Wanted product, in the Mixer box, picks the product to keep, here F1 − LO.',
    do: 'Part 1: in the Options box, turn Filters in circuit on, and watch the sum in the Spectrum box. Part 2: read the Products at this point box, and Worst unwanted in the Measured at this point box. Keep Wanted product on F1 − LO.',
    after: 'Part 1: the sum, F1 + LO, fell to −97.4 dBm, 80 dB below the wanted product, at the filter’s stopband limit. Part 2: the table’s four columns give each product’s name, frequency in MHz, level in dBm, and level in dBc. dBc means dB relative to the carrier, so a product below the wanted product reads negative. Worst unwanted reads the strongest spur left, 2·LO − F1 at −58.6 dBc.',
    setup: { node: 'ifFilter', span: 'all' },
    done: (v) => v.filtersOn && v.product === 'rfMinusLo',
    show: ['optionsBox', 'filtersOn', 'chain:ifFilter', 'product', 'productsBox', 'mWorst', 'legend:spur'],
    introduces: ['spur', 'dbc'],
    uses: ['filter', 'sum-difference', 'conversion-loss'],
  },
  {
    id: 'if',
    title: 'The IF',
    what: 'The frequency after the mixer is called the IF, the intermediate frequency. A modem tunes L-band, so here the IF has to land between 950 and 2150 MHz. The setup moved the LO to 3500 MHz, which puts the wanted product at 450 MHz, below L-band.',
    do: 'In the Mixer box, change LO frequency, and Wanted product if needed, until the wanted product lands between 950 and 2150 MHz. An LO below F1 works, and so does an LO above F1.',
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
    what: 'A signal at 1650 MHz sits as far below the LO as F1 sits above the LO. The mixer moves that signal onto the same 1150 MHz output as the carrier, so 1650 MHz is called the image frequency. The Frequency plan and image box draws the input, the LO, the image and the output on one line.',
    do: 'In the Options box, turn on Signal at the image frequency. Then raise Image level to −10 dBm, the same level as the carrier.',
    after: 'The image reached 0 dBc, as strong as the carrier and on the same 1150 MHz. The Output filter cannot help, because after the mixer the image and the carrier share one frequency. The image has to be stopped before the mixer, and step 15 shows how.',
    setup: { node: 'ifFilter', params: { filtersOn: true }, span: 'near' },
    done: (v) => v.imageOn && v.imageDbc >= -0.5,
    show: ['imageOn', 'imageDbm', 'planBox', 'legend:image'],
    introduces: ['image'],
    uses: ['lo', 'dbc', 'filter'],
  },
  {
    id: 'leakage',
    title: 'LO leakage and the balanced mixer',
    what: 'Some of the LO leaks through a mixer to the output, as a line at the LO frequency. A single-ended mixer has nothing to stop the LO. A balanced mixer uses matched diodes whose LO currents cancel at the output. A single-balanced mixer cancels part of the LO, and a double-balanced mixer cancels more. In the legend under the spectrum, LO leakage marks the LO line.',
    do: 'The setup chose Single-ended for Mixer type, in the Mixer box. In the Mixer box, switch Mixer type to Double-balanced. Single-balanced on the way is fine.',
    after: 'At the Mixer test point, the Single-ended mixer’s LO line read −3.0 dBm, 13.9 dB above the wanted product. The Double-balanced mixer’s LO line reads −33.0 dBm, below the wanted product. Less LO reaches the output, so the Output filter has less to remove.',
    setup: { node: 'mixer', params: { mixerType: 'single' }, span: 'all' },
    done: (v) => v.mixerType === 'double' && v.loLineDbm <= v.start.loLineDbm - 20,
    show: ['mixerType', 'legend:lo'],
    introduces: ['lo-leakage', 'balanced-mixer'],
    uses: ['lo', 'dbc', 'spur'],
  },
];
