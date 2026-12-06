// DVB-S2 quasi-error-free Es/N0 thresholds in dB, ETSI EN 302 307-1.
export const MODCODS = {
  'QPSK 1/2': 1.0, 'QPSK 3/4': 4.03, '8PSK 2/3': 6.62, '8PSK 3/4': 7.91, '16APSK 3/4': 10.21, '32APSK 3/4': 12.73,
};

// Illustrative receiver acquisition times, shared so every lab recovers at the same pace.
export const RELOCK_STEPS = { searching: 0.8, frameSync: 0.5, carrierLock: 0.4, fecLock: 0.4 };
export const RELOCK_S = Object.values(RELOCK_STEPS).reduce((a, b) => a + b);

export const BITS = { QPSK: 2, '8PSK': 3, '16APSK': 4, '32APSK': 5 };

// shortcut: ignores DVB-S2 framing and pilot overhead of a few percent, add it if exact capacity is ever taught.
export function throughputMbps(modcod, symbolRateMsps) {
  const [mod, rate] = modcod.split(' '), [n, d] = rate.split('/').map(Number);
  return BITS[mod] * (n / d) * symbolRateMsps;
}

// BCH information bits per normal frame, EN 302 307-1.
const KBCH = { '1/2': 32208, '2/3': 43040, '3/4': 48408 };

// Net rate of DVB-S2 normal frames without pilots: each frame loses the 90-symbol PLHEADER, the BCH check bits
// and an 80-bit header on the frame's data. Pilots would take about 2% more. Only the Troubleshooter uses this.
export function framedThroughputMbps(modcod, symbolRateMsps) {
  const [mod, rate] = modcod.split(' ');
  return ((KBCH[rate] - 80) / (64800 / BITS[mod] + 90)) * symbolRateMsps;
}
