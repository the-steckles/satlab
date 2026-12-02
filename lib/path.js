// Path-loss helpers shared by the Peaker, Link Budget and Mixer labs.
const EARTH_KM = 6378, GEO_ALT_KM = 35786;

export const fsplDb = (rangeKm, freqMHz) => 32.45 + 20 * Math.log10(freqMHz) + 20 * Math.log10(rangeKm);

// shortcut: clear-sky zenith loss by frequency, replace with ITU-R P.676 if weather is ever modeled.
export function atmosphericLossDb(freqMHz, elDeg) {
  const zenith = freqMHz < 10000 ? 0.05 : freqMHz < 15000 ? 0.12 : 0.4;
  return zenith / Math.sin((Math.max(elDeg, 3) * Math.PI) / 180);
}

export function slantRangeKm(elDeg) {
  const s = Math.sin((elDeg * Math.PI) / 180);
  return Math.sqrt((EARTH_KM * s) ** 2 + 2 * EARTH_KM * GEO_ALT_KM + GEO_ALT_KM ** 2) - EARTH_KM * s;
}
