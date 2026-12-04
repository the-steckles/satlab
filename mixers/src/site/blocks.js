import { filterLossAtDb, STOPBAND_DB } from '../model.js';

const C = 299792458;

export const dbmToMw = (dbm) => 10 ** (dbm / 10);
export const mwToDbm = (mw) => 10 * Math.log10(mw);

// A block is a flat-spectrum signal. A CW tone is a block with bwHz = 1e3.
export const block = ({ id, kind, label, fHz, bwHz, avgDbm, peakDbm = avgDbm, noiseLike = false, origin = null }) =>
  ({ id, kind, label, fHz, bwHz, avgDbm, peakDbm, noiseLike, origin });

export function overlapFraction(b, loHz, hiHz) {
  const lo = Math.max(loHz, b.fHz - b.bwHz / 2), hi = Math.min(hiHz, b.fHz + b.bwHz / 2);
  return Math.min(1, Math.max(0, (hi - lo) / b.bwHz));
}

// The rows of the Products and spurs table: what reaches the modem's 950 to 1750 MHz band, within 20 dB of the noise floor, strongest first.
export const productList = (node) => node.blocks.filter((b) => !['carrier', 'interferer', 'oobe'].includes(b.kind) && overlapFraction(b, 950e6, 1750e6) > 0)
  .filter((b) => b.avgDbm >= node.noiseDbmPerHz + 10 * Math.log10(b.bwHz) - 20)
  .sort((a, b) => b.avgDbm - a.avgDbm).slice(0, 40);

// Inverts filterEdges: the 3 dB edges are geometric around the center and bwMHz apart.
// assumption: 0.3 dB passband loss and 5 poles are typical for a C-band cavity filter, not taken from a datasheet.
const LOSS_DB = 0.3;
const bandpass = (loMHz, hiMHz) => ({ lossDb }) => {
  const s = { centerMHz: Math.sqrt(loMHz * hiMHz), bwMHz: hiMHz - loMHz, poles: 5, lossDb };
  return (fHz) => filterLossAtDb(s, fHz / 1e6);
};

// SES (Jul 2020) and Intelsat BPF-4000 filter specs: [MHz, dB], linear in dB, 60 dB beyond both ends.
// assumption: the 0.5 dB passband loss is a typical value for such a filter, not read from either spec.
const BAND40_MASK = [[3900, 60], [3980, 60], [3985, 30], [4000, 0.5], [4200, 0.5], [4215, 30], [4300, 60]];
// An edit sets the passband loss and scales the stopband points by rejectionDb / 60, the spec's 3980 MHz value.
const band40 = ({ lossDb, rejectionDb }) => {
  const mask = BAND40_MASK.map(([f, l]) => [f, l === 0.5 ? lossDb : (l * rejectionDb) / 60]), last = mask.length - 1;
  return (fHz) => {
    const m = fHz / 1e6;
    if (m <= mask[0][0]) return mask[0][1];
    if (m >= mask[last][0]) return mask[last][1];
    const i = mask.findIndex(([f]) => f > m), [f0, l0] = mask[i - 1], [f1, l1] = mask[i];
    return l0 + ((l1 - l0) * (m - f0)) / (f1 - f0);
  };
};

// The editable values of each filter. stopDb is the deepest rejection, measured from the passband loss.
export const PRE_FILTER_EDIT = {
  band34: { lossDb: LOSS_DB, stopDb: STOPBAND_DB },
  band36: { lossDb: LOSS_DB, stopDb: STOPBAND_DB },
  band40: { lossDb: 0.5, stopDb: STOPBAND_DB, rejectionDb: 60 },
};
const SHAPES = { band34: ['3400 to 4200 MHz', bandpass(3400, 4200)], band36: ['3600 to 4200 MHz', bandpass(3600, 4200)], band40: ['4000 to 4200 MHz', band40] };
const NONE = { name: 'No filter', lossAtDb: () => 0 };

export function preFilterOf(key, edit = {}) {
  if (!Object.hasOwn(SHAPES, key)) return NONE;
  const e = { ...PRE_FILTER_EDIT[key], ...edit }, [name, shape] = SHAPES[key], loss = shape(e);
  return { name, lossAtDb: (fHz) => Math.min(loss(fHz), e.lossDb + e.stopDb) };
}

export const PRE_FILTERS = { none: NONE, band34: preFilterOf('band34'), band36: preFilterOf('band36'), band40: preFilterOf('band40') };

// Power-averaged loss, because a wide block loses more power on the filter skirt than at its center.
export function blockLossDb(lossAtDb, b) {
  if (b.bwHz <= 1e6) return lossAtDb(b.fHz);
  const n = 21;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += 10 ** (-lossAtDb(b.fHz - b.bwHz / 2 + ((i + 0.5) * b.bwHz) / n) / 10);
  return -10 * Math.log10(sum / n);
}

// Cutoff 2577 MHz is the WR-229 TE10 cutoff (inner width 58.17 mm). assumption: a 0.3 m feed run is typical, not measured.
export function waveguideLossDb(fHz, { cutoffHz = 2577e6, lengthM = 0.3 } = {}) {
  if (fHz >= cutoffHz) return 0;
  return 8.686 * ((2 * Math.PI * cutoffHz) / C) * Math.sqrt(1 - (fHz / cutoffHz) ** 2) * lengthM;
}

// assumption: the LNA gain falls 20 dB per GHz outside its band up to 40 dB, because no datasheet gives the skirt.
export function lnaOutOfBandDb(fHz, { loHz = 3400e6, hiHz = 4200e6, slopeDbPerGHz = 20, maxDb = 40 } = {}) {
  const away = Math.max(loHz - fHz, fHz - hiHz, 0);
  return Math.min(maxDb, (away / 1e9) * slopeDbPerGHz);
}
