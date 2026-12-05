// Which tab and step an address opens. Read once at startup, before anything rewrites the address.
import { lessonFromSearch, tabFromSearch } from '../../lib/learn.js';
import { parseLesson } from '../../lib/suite.js';
import { LESSONS } from './lessons.js';
import { STEPS } from './steps.js';

export const TABS = ['learn', 'experiments', 'diagnose', 'sandbox'];

export function startFromSearch(search) {
  const tab = tabFromSearch(search, TABS);
  return { tab, lesson: tab === 'learn' ? lessonFromSearch(search, STEPS) : tab === 'experiments' ? parseLesson(search, LESSONS.length) : 0 };
}
