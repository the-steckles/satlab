// Number formats shared by the C-band site's tables, plots and step text, so they always read the same.
export const fmt = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d).replace('-', '−') : '—');
export const pctText = (v) => (v > 0 && v * 100 < 1e-4 ? 'less than 0.0001%' : `${v * 100 >= 1 ? (v * 100).toFixed(1) : (v * 100).toPrecision(2)}%`);
