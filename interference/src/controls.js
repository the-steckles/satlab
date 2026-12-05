// The page's controls as data, so tests and later steps can reach every value a learner can set.
import { MODCODS } from './model.js';

// [min, max, step] for every slider on the page.
export const SLIDERS = {
  carrierMHz: [-15, 15, 0.5], iboDb: [-12, 15, 0.5], rsMHz: [1, 30, 0.5], trimDb: [-10, 10, 0.5],
  neighborMHz: [-15, 15, 0.5], neighborRsMHz: [1, 30, 0.5], neighborTrimDb: [-10, 10, 0.5],
  icDb: [-30, 20, 0.5], offsetMHz: [-18, 18, 0.5], narrowMHz: [0.1, 3, 0.1], bwMHz: [1, 36, 0.5], wideMHz: [10, 60, 1],
  spanMHz: [1, 36, 0.5], sweepWidthMHz: [0, 6, 0.1], sweepS: [0.5, 30, 0.5], rainDb: [0, 20, 0.5], mispointDb: [0, 20, 0.5],
};

export const CHOICES = {
  modcod: Object.keys(MODCODS), neighborModcod: Object.keys(MODCODS),
  iKind: ['cw', 'narrow', 'swept', 'partial', 'barrage'], iPath: ['uplink', 'downlink'], iSource: ['none', 'xpol', 'asi'], sweepShape: ['triangle', 'saw'],
  alc: [false, true], iOn: [false, true], neighborOn: [false, true],
};

// Control ids that set a field of params.interferer, and the field each sets.
export const I_KEY = { iOn: 'on', iKind: 'kind', iPath: 'path', iSource: 'source', icDb: 'icDb', offsetMHz: 'offsetMHz', narrowMHz: 'narrowMHz', bwMHz: 'bwMHz', wideMHz: 'wideMHz', spanMHz: 'spanMHz', sweepWidthMHz: 'sweepWidthMHz', sweepS: 'sweepS', sweepShape: 'sweepShape' };

export const val = (p, id) => (id in I_KEY ? p.interferer[I_KEY[id]] : p[id]);
export const withVal = (p, id, x) => (id in I_KEY ? { ...p, interferer: { ...p.interferer, [I_KEY[id]]: x } } : { ...p, [id]: x, interferer: { ...p.interferer } });

export const KIND_NAMES = { cw: 'CW (single tone)', narrow: 'Narrowband (modulated)', swept: 'Swept', partial: 'Partial-band', barrage: 'Wideband' };
