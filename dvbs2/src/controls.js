// The page's controls as data, so tests and later steps can reach every value a learner can set.
import { MODCODS } from './model.js';

// [min, max, step] for every slider on the page.
export const SLIDERS = { ratioDb: [-30, 15, 0.5], cnDb: [6, 24, 0.5] };

export const CHOICES = { modcod: Object.keys(MODCODS), authOn: [false, true], overlayOn: [false, true] };

export const IDS = [...Object.keys(SLIDERS), ...Object.keys(CHOICES)];
