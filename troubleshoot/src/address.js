// Which tab and step an address opens. Read once at startup, before anything rewrites the address.
import { lessonFromSearch, tabFromSearch } from '../../lib/learn.js';
import { parseLesson } from '../../lib/suite.js';
import { TICKETS } from './model.js';
import { STEPS } from './steps.js';

export const TABS = ['learn', 'tickets', 'report'];

// The report takes no lesson.
export function startFromSearch(search) {
  const tab = tabFromSearch(search, TABS);
  return { tab, lesson: tab === 'learn' ? lessonFromSearch(search, STEPS) : tab === 'tickets' ? parseLesson(search, TICKETS.length) : 0 };
}
