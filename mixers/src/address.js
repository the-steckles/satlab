// Which tab, scene and step an address opens. Read once at startup, before anything rewrites the address.
import { lessonFromSearch } from '../../lib/learn.js';
import { parseLesson } from '../../lib/suite.js';
import { LESSONS } from './lessons.js';
import { SCENES } from './model.js';
import { SITE_LESSONS } from './site/lessons.js';
import { STEPS } from './steps.js';

export const TABS = ['learn', 'scenes', 'site'];

// A ?tab= always wins. Without one, the old ?scene= addresses still open Scenes or the site.
export function startFromSearch(search) {
  const q = new URLSearchParams(search), asked = q.get('scene') ?? '';
  const scene = Object.hasOwn(SCENES, asked) ? asked : 'bench';
  const tab = TABS.includes(q.get('tab')) ? q.get('tab') : asked === 'site' ? 'site' : scene === asked ? 'scenes' : 'learn';
  const lesson = tab === 'learn' ? lessonFromSearch(search, STEPS) : tab === 'scenes' ? parseLesson(search, LESSONS[scene].length) : parseLesson(search, SITE_LESSONS.length);
  return { tab, scene, lesson };
}
