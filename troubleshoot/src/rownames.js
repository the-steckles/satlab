// The words that name each row (its data-row key), matched as the screen writes them, so the text card points at what it talks about.
// A modem state, a check or an idea, such as Searching, Frequency or a MODCOD in general, stays plain: a lookaround,
// (?= after) or (?<=before), keeps each name to the sentences that mean the row, the control or the box.
import { namedRows } from '../../lib/learn.js';
import { REPORT_FIELDS, TICKET_SHOW } from './model.js';

export const ROW_NAMES = {
  modemBox: 'Modem box',
  modemState: 'state at the top',
  diagnosis: 'Your diagnosis',
  lnbPower: 'LNB power on',
  freqMHz: 'Receive frequency',
  rsMsps: 'Symbol rate(?=, in the Modem box| was set)|(?<=[Ss]et )Symbol rate', // the field, not the check of the same name
  requestBox: 'Request to the transmit side box|Request to the transmit side',
  requestModcod: 'Ask for MODCOD',
  sendRequest: 'Send request',
  siteBox: 'Site record box',
  sRf: 'Carrier RF',
  sLo: '(?<!whose )LNB LO', // not another site's
  specBox: '(?<!real )analyzer(?!’s)',
  specNote: 'note under the analyzer',
  searchBand: 'shaded band|search band',
  tunedLine: 'dashed line',
  measureBox: 'What you can measure box',
  mCenter: 'Carrier center',
  mWidth: '−3 dB width(?! equals)', // the reading, not the rule
  mLevel: 'Total carrier power',
  mEs: 'Es/N0',
  mModcod: 'Detected MODCOD',
  mNeed: 'Ideal threshold',
  checkBox: 'Work the checks in this order box|checks in order|checklist',
  reportFields: 'Report details box',
  reportText: 'Report box',
  reportMissing: 'note under the Report box',
  escalation: 'What to do, in order',
  ...Object.fromEntries(REPORT_FIELDS.map(([id, label]) => [`f-${id}`, label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')])), // each field row by its label
  'f-captureSettings': '[Cc]apture span and RBW',
};

// Where a ticket's text may point: TICKET_SHOW, the places a verdict sends the learner to, and, once solved, every row the verdict names.
export const ticketShow = (verdict) => [...TICKET_SHOW, ...(verdict.solved ? namedRows(verdict.text, ROW_NAMES, '') : verdict.show ?? [])];
