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
];
