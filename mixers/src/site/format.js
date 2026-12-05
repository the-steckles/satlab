// Number formats shared by the Mixer Lab and C-band site's tables, plots and step text, so they always read the same.
// Rounded before the sign is chosen, so a tiny value reads 0.0 rather than −0.0. A bad value reads as a dash, never as 0.0.
export const fmt = (v, d = 1) => (Number.isFinite(v) ? (+v.toFixed(d) || 0).toFixed(d).replace('-', '−') : '—');
// The Mixer Lab's dBc readouts: a product above the carrier is the unusual case, so a value that reads above 0.0 carries its +.
export const plus = (v) => (Number.isFinite(v) && +v.toFixed(1) > 0 ? '+' : '');
export const pctText = (v) => (v > 0 && v * 100 < 1e-4 ? 'less than 0.0001%' : `${v * 100 >= 1 ? (v * 100).toFixed(1) : (v * 100).toPrecision(2)}%`);
