import { FREQ_MIN_HZ, FREQ_MAX_HZ } from './settings.js';

export const BENCH_DEFAULTS = {
  tone1: { on: true, freqHz: 1e9, dbm: -20 },
  tone2: { on: false, offsetHz: 20e3, dbm: -20 },
  carrier: { on: false, freqHz: 1.01e9, dbm: -30, symbolRateHz: 1e6 },
  burst: { on: false, freqHz: 0.99e9, dbm: -40, periodS: 4, onS: 0.05 },
  dcVolts: 0,
};

// Seconds the burst is on in [0, x]: whole periods plus the partial one.
const onTime = (x, P, on) => Math.floor(x / P) * on + Math.min(x % P, on);

export function benchInput(gen, simTimeS, windowS = 0) {
  const { tone1, tone2, carrier, burst } = gen, signals = [];
  if (tone1.on) signals.push({ kind: 'cw', freqHz: tone1.freqHz, dbm: tone1.dbm });
  if (tone2.on) signals.push({ kind: 'cw', freqHz: tone1.freqHz + tone2.offsetHz, dbm: tone2.dbm });
  if (carrier.on) signals.push({ kind: 'carrier', freqHz: carrier.freqHz, dbm: carrier.dbm, symbolRateHz: carrier.symbolRateHz });
  if (burst.on) {
    const { periodS: P, onS } = burst, sig = { kind: 'cw', freqHz: burst.freqHz, dbm: burst.dbm };
    if (windowS > 0) {
      // capped: an on-time longer than the period just means always on
      const q = Math.min(1, (onTime(simTimeS + windowS, P, onS) - onTime(simTimeS, P, onS)) / windowS);
      if (q > 0) signals.push({ ...sig, q });
    } else if (simTimeS % P < onS) signals.push(sig);
  }
  return { signals, extNoiseDbmHz: -Infinity, dcVolts: gen.dcVolts };
}

// [key, label, unit scale, min, max] per group; invalid input reverts to the previous value.
const FREQ = [FREQ_MIN_HZ, FREQ_MAX_HZ], LVL = [-150, 30], POS = [Number.MIN_VALUE, Infinity];
// Tone 2 stays inside the analyzer's range whatever Tone 1 is.
export const tone2OffsetRange = (tone1Hz) => ({ lo: FREQ_MIN_HZ - tone1Hz, hi: FREQ_MAX_HZ - tone1Hz });
const T2 = [(g) => tone2OffsetRange(g.tone1.freqHz).lo, (g) => tone2OffsetRange(g.tone1.freqHz).hi];
const ROWS = [
  ['tone1', 'Tone 1', [['freqHz', 'MHz', 1e6, ...FREQ], ['dbm', 'dBm', 1, ...LVL]]],
  ['tone2', 'Tone 2', [['offsetHz', 'offset kHz', 1e3, ...T2], ['dbm', 'dBm', 1, ...LVL]]],
  ['carrier', 'Carrier', [['freqHz', 'MHz', 1e6, ...FREQ], ['dbm', 'dBm', 1, ...LVL], ['symbolRateHz', 'Msym/s', 1e6, ...POS]]],
  ['burst', 'Burst', [['freqHz', 'MHz', 1e6, ...FREQ], ['dbm', 'dBm', 1, ...LVL], ['periodS', 'period s', 1, ...POS], ['onS', 'on ms', 1e-3, ...POS]]],
];

export function mountGenerator(root, gen, onChange) {
  root.className = 'gen';
  for (const [key, title, fields] of ROWS) {
    const row = document.createElement('div');
    row.className = 'genRow';
    const on = document.createElement('input');
    on.type = 'checkbox'; on.checked = gen[key].on;
    on.addEventListener('change', () => { gen[key].on = on.checked; onChange(); });
    const head = document.createElement('label');
    head.append(on, ` ${title}`);
    row.append(head);
    for (const [prop, unit, scale, min, max] of fields) {
      const input = document.createElement('input');
      input.type = 'number'; input.step = 'any'; input.value = +(gen[key][prop] / scale).toPrecision(9);
      input.addEventListener('change', () => {
        const v = Number(input.value) * scale, lo = typeof min === 'function' ? min(gen) : min, hi = typeof max === 'function' ? max(gen) : max;
        if (input.value.trim() === '' || !Number.isFinite(v) || v < lo || v > hi) input.value = +(gen[key][prop] / scale).toPrecision(9);
        else { gen[key][prop] = v; onChange(); }
      });
      const label = document.createElement('label');
      label.append(`${unit} `, input);
      row.append(label);
    }
    root.append(row);
  }
  const tryRow = document.createElement('div');
  tryRow.className = 'genTry';
  tryRow.append('Try: ');
  [['Two tones', 'resolve'], ['Weak tone', 'preamp'], ['Carrier', 'chpower'], ['Burst', 'burst']].forEach(([t, id], k) => {
    const a = document.createElement('a');
    a.href = `?lesson=${id}`; a.textContent = t;
    tryRow.append(...(k ? [' · ', a] : [a]));
  });
  root.append(tryRow);
}
