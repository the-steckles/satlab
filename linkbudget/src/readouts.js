// What the page shows for a budget, as text. Pure, so the tests can read every state.
import { bestModcod, pointingToleranceDeg, rainMarginDb } from './model.js';

export const num = (v, unit = 'dB', d = 1) => (Number.isFinite(v) ? `${v.toFixed(d).replace('-', '−')} ${unit}`.trim() : '–');

export const ROW_KEYS = ['txPower', 'txLoss', 'txGain', 'txPoint', 'eirpUp', 'upPath', 'upAtm', 'satGt', 'cn0Up', 'ibo', 'obo', 'eirpDown', 'eirpOther',
  'downPath', 'downAtm', 'rxPoint', 'rxGt', 'cn0Down', 'cim0', 'dist0', 'cn0'];

export function budgetRows(b) {
  const row = (key, name, value, strong = false) => ({ key, name, value, strong });
  return [
    row('txPower', 'Transmit power', num(b.txPowerDbw, 'dBW')), row('txLoss', 'Waveguide loss', num(-b.p.txLossDb)), row('txGain', 'Transmit antenna gain', num(b.txGainDbi, 'dBi')), row('txPoint', 'Transmit pointing loss', num(-b.txPointLossDb)),
    row('eirpUp', 'Uplink EIRP', num(b.eirpUpDbw, 'dBW'), true), row('upPath', 'Uplink path loss', num(-b.upPathDb)), row('upAtm', 'Atmosphere and rain', num(-(b.upAtmDb + b.p.upRainDb))), row('satGt', 'Satellite G/T', num(b.p.satGtDb, 'dB/K')),
    row('cn0Up', 'Uplink C/N0', num(b.cn0UpDbHz, 'dB-Hz'), true), row('ibo', 'Input backoff', num(b.iboDb)), row('obo', 'Output backoff', num(b.oboDb)), row('eirpDown', 'Downlink EIRP for this carrier', num(b.eirpDownDbw, 'dBW'), true),
    ...(b.neighborEirpDbw === null ? [] : [row('eirpOther', 'Downlink EIRP, each other carrier', num(b.neighborEirpDbw, 'dBW'))]),
    row('downPath', 'Downlink path loss', num(-b.downPathDb)), row('downAtm', 'Atmosphere and rain', num(-(b.downAtmDb + b.p.downRainDb))), row('rxPoint', 'Receive pointing loss', num(-b.rxPointLossDb)), row('rxGt', 'Receive G/T', num(b.gtDbK, 'dB/K')),
    row('cn0Down', 'Downlink C/N0', num(b.cn0DownDbHz, 'dB-Hz'), true), row('cim0', 'Intermodulation C/IM0', num(b.cim0DbHz, 'dB-Hz')),
    ...(Number.isFinite(b.distortionDb) ? [row('dist0', 'Nonlinear distortion C/D0', num(b.distortion0DbHz, 'dB-Hz'))] : []), row('cn0', 'Total C/N0', num(b.cn0DbHz, 'dB-Hz'), true),
  ];
}

export function resultValues(b) {
  const t = pointingToleranceDeg(b.p);
  return { rEs: num(b.esN0Db), rNeed: num(b.needDb), rMargin: num(b.marginDb), rCn0: num(b.cn0DbHz, 'dB-Hz'), rCn: num(b.cnOccupiedDb), rEb: num(b.ebN0Db), rMer: num(b.merDb), rRate: num(b.mbps, 'Mbit/s'), rLimit: b.limitedBy, rBest: bestModcod(b.p) ?? 'none', rRain: num(rainMarginDb(b.p)), rPoint: `${t.oneDbDeg.toFixed(2)}°` };
}

export const marginClass = (b) => (b.marginDb >= 1 ? 'good' : b.marginDb >= 0 ? 'warn' : 'bad');
export const stateClass = (b) => (b.overdriven ? 'bad' : marginClass(b));
export const linkState = (b) => (b.overdriven ? 'Overdriven' : b.marginDb >= 1 ? 'Link closes' : b.marginDb >= 0 ? 'Marginal' : 'Link does not close');
