// The words that name each row (its data-row key), shared by Learn, which boxes the rows a step names, and the hide-list test.
import { SITE_ROWS } from './readouts.js';

// A Site comparison row is named by its name or its short form, in any case, so "the noise floor rose" names the Noise floor row.
// C/N names both C/N rows. The receiver's state words name the Receiver row too.
export const SHORT = { receiver: 'lock state|locked|marginal|reacquiring|lost', es: 'energy per symbol', carrier: 'carrier level', floor: 'noise floor', inCarrier: 'N+I', cnUp: 'C/N', cnDown: 'C/N',
  cim: 'intermodulation', ci: 'carrier-to-interference', margin: 'margin', beacon: 'beacon', opp: 'opposite pol' };
const esc = (n) => n.replace(/[/+]/g, '\\$&');

export const ROW_NAMES = {
  ...Object.fromEntries(SITE_ROWS.map((r) => [`site:${r.key}`, [r.name, SHORT[r.key]].filter(Boolean).map(esc).join('|')])),
  carrierBox: 'Your carrier', carrierMHz: 'Position in transponder', modcod: 'MODCOD', iboDb: 'Tube input backoff', txBox: 'Transmit site',
  rsMHz: 'Symbol rate', trimDb: 'Carrier power', neighborOn: 'Second carrier', alc: 'Transponder ALC|ALC', interfererBox: 'Simulated interference',
  iKind: 'Type list', iPath: 'Enters on', iSource: 'Where it comes from', icDb: 'Level relative to nominal carrier', offsetMHz: 'Center slider',
  narrowMHz: 'Occupied width', bwMHz: 'Occupied width', wideMHz: 'Occupied width', conditionsBox: 'Site A conditions', rainDb: 'Rain fade',
  mispointDb: 'Antenna mispointing loss', iqBox: 'IQ constellation|IQ plot', specBox: 'Spectrum at Site A receiver|spectrum analyzer|analyzer',
  pol: 'Polarization', pause: 'Pause', 'view:input': 'Satellite input', 'view:output': 'Transponder output', 'view:A': 'Site A receiver',
  'view:B': 'Site B receiver', waterfall: 'Waterfall', powerBox: 'Where the transponder’s power goes|power bar', siteBox: 'Site comparison',
};
