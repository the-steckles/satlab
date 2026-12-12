// The site table and the Sandbox text as pure text, so tests can read them without a page.
import { liveState } from './model.js';

// Which boxes sit in the left column under the controls, and the order under the card. What a learner reads together must show together:
// Learn's IQ plot beside Site comparison, and a ticket's Site comparison and IQ plot beside the spectrum and the answers.
export function boxPlaces(tab, first = 'siteBox') {
  const left = { learn: ['iqBox'], diagnose: ['siteBox', 'iqBox'] }[tab] ?? [];
  return { left, under: [...new Set([first, 'siteBox', 'iqBox', 'powerBox'])].filter((id) => !left.includes(id)) };
}

// Under 0.05 shows 0.0, so a reading never flickers between −0.0 and 0.0.
export const sign = (v, unit) => (Math.abs(v) < 0.05 ? `0.0 ${unit}` : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)} ${unit}`);
export const num = (v, unit = 'dB') => (Number.isFinite(v) ? `${(Math.abs(v) < 0.05 ? 0 : v).toFixed(1).replace('-', '−')} ${unit}` : '–');
// A margin keeps its sign, because −0.0 dB means the link has just failed.
export const marginText = (m) => `${m < 0 ? '−' : ''}${Math.abs(m).toFixed(1)} dB`;

const stateClass = (state) => state.split(' ')[0]; // 'Demod locked, FEC failing' styles as Demod.
const otherState = (s, site, r, t) => liveState(r.params, site, t, 'other');

// secret marks rows that would give away a Diagnose ticket.
export const SITE_ROWS = [
  { key: 'receiver', name: 'Receiver', value: (s, site, r, t) => liveState(r.params, site, t), cls: (s, site, r, t) => stateClass(liveState(r.params, site, t)) },
  { key: 'es', name: 'Es/N0', value: (s) => num(s.esn0), secret: true },
  { key: 'margin', name: 'Margin', value: (s) => marginText(s.margin), secret: true },
  { key: 'beacon', name: 'Beacon level', value: (s) => sign(s.beaconDeltaDb, 'dB') },
  { key: 'opp', name: 'On opposite pol', value: (s) => (s.oppositePolDb === null ? 'no leak' : sign(s.oppositePolDb, 'dB')) },
  { key: 'carrier', name: 'Carrier change', value: (s) => sign(s.carrierDeltaDb, 'dB'), secret: true },
  { key: 'floor', name: 'Noise floor beside carrier', value: (s) => sign(s.floorDeltaDb, 'dB'), secret: true },
  { key: 'inCarrier', name: 'In-carrier N+I', value: (s) => sign(s.inCarrierDeltaDb, 'dB'), secret: true },
  { key: 'cnUp', name: 'C/N uplink', value: (s) => num(s.cnUp), secret: true },
  { key: 'cnDown', name: 'C/N downlink', value: (s) => num(s.cnDown), secret: true },
  { key: 'cim', name: 'C/IM', value: (s) => num(s.cim), secret: true },
  { key: 'ci', name: 'C/I', value: (s) => num(s.iDb), secret: true },
  { key: 'other', name: 'Other carrier', value: (s, site, r, t) => (s.neighborMargin === null ? 'Off' : `${otherState(s, site, r, t)}, ${marginText(s.neighborMargin)}`), cls: (...a) => stateClass(otherState(...a)) },
];

// masked is Diagnose before an answer: the other carrier shows its state without its margin.
export const siteCell = (row, r, site, t, masked) => (masked && row.key === 'other' ? otherState(null, site, r, t) : row.value(r.sites[site], site, r, t));

// The what changes with every sweep frame, so the rows to point at are all named in the do.
export const sandboxParts = (r) => ({
  what: `Your carrier needs ${num(r.need)} and has ${num(r.sites.A.esn0)} at Site A, so its margin is ${marginText(r.sites.A.margin)}.`,
  do: 'Set up the transmit site, the second carrier and the interference, then watch the spectrum, IQ plot and site table respond.',
});
