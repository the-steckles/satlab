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
const ROWS = [
  ['tone1', 'Tone 1', [['freqHz', 'MHz', 1e6, ...FREQ], ['dbm', 'dBm', 1, ...LVL]]],
  ['tone2', 'Tone 2', [['offsetHz', 'offset kHz', 1e3, -Infinity, Infinity], ['dbm', 'dBm', 1, ...LVL]]],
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
        const v = Number(input.value) * scale;
        if (input.value.trim() === '' || !Number.isFinite(v) || v < min || v > max) input.value = +(gen[key][prop] / scale).toPrecision(9);
        else { gen[key][prop] = v; onChange(); }
      });
      const label = document.createElement('label');
      label.append(`${unit} `, input);
      row.append(label);
    }
    root.append(row);
  }
}
