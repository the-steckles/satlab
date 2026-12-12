// The words that name each row (its data-row key), shared by Learn, which boxes the rows a step names, and the hide-list test.
import { REPORT_FIELDS } from './model.js';

export const ROW_NAMES = { modemState: 'No signal|Searching|Demod locked|FEC failing|Locked|state at the top', diagnosis: 'Your diagnosis', lnbPower: 'LNB power on', freqMHz: 'Receive frequency',
  rsMsps: 'Symbol rate, in the Modem box', requestNote: 'Request to the transmit side', requestModcod: 'Ask for MODCOD', sendRequest: 'Send request',
  siteBox: 'Site record', sRf: 'Carrier RF', sLo: 'LNB LO', siteNote: 'Site record', specNote: 'DC block|Teaching view', legendSignal: 'Received signal', legendSearch: 'Where the modem is searching',
  checkBox: 'Work the checks in this order|checklist|next check', mCenter: 'Carrier center', mWidth: '−3 dB width', mLevel: 'Total carrier power', mEs: 'Es/N0', mModcod: 'Detected MODCOD', mNeed: 'Ideal threshold',
  modemBox: 'Modem box', specBox: 'analyzer|noise floor|shaded band|dashed line', measureBox: 'What you can measure',
  requestBox: 'Request to the transmit side', modemNote: 'simplified modem|fictional sites',
  ...Object.fromEntries(REPORT_FIELDS.map(([id, label]) => [`f-${id}`, label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')])) }; // each field row by its label
