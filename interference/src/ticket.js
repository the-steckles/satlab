// A Diagnose ticket's text as pure data, so the tests can check that nothing in the text points at the cause.
import { namedRows } from '../../lib/learn.js';
import { ANSWERS, EVIDENCE } from './model.js';
import { ROW_NAMES } from './rownames.js';

// The rows a ticket's text may point at: the places every ticket is worked from, never a row or a control that differs with the cause.
export const TICKET_SHOW = ['specBox', 'views', 'waterfall', 'iqBox', 'siteBox', 'answers'];
// After the answer, also the rows the explanation names.
export const ticketShow = (parts) => [...TICKET_SHOW, ...(parts.after ? namedRows(parts.after, ROW_NAMES, '') : [])];

// Until the answer, the text depends only on what the learner picked, never on the ticket c.
export function ticketParts(c, picked, answered) {
  const what = 'A customer reports a problem. The Site comparison table shows who is affected.';
  if (answered) {
    const right = answered.cause === c.answer && answered.evidence === c.evidence;
    return { what, after: `${right ? 'Correct, with the right evidence.' : `Not quite. This was ${ANSWERS[c.answer]}, shown by: ${EVIDENCE[c.evidence].toLowerCase()}.`} ${c.why}` };
  }
  return { what, do: picked ? `You chose ${ANSWERS[picked]}. What did you see that shows it? Choose your evidence in the Your answer box.`
    : 'Use the spectrum, waterfall and IQ plot at each test point to work out what the problem is, choose the most likely cause in the Your answer box, then choose your evidence.' };
}
