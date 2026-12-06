// The step runner shared by every lab's Learn tab: the lab supplies hooks, the runner owns the step, its buttons and its panel.
import { parseLesson, writeLesson } from './suite.js';

export function lessonFromSearch(search, lessons) {
  const i = lessons.findIndex((l) => l.id === new URLSearchParams(search).get('lesson'));
  return i >= 0 ? i : parseLesson(search, lessons.length);
}

// ?tab= opens a listed tab. Anything else is the first tab, which keeps its ?lesson= address.
export const tabFromSearch = (search, tabs) => {
  const t = new URLSearchParams(search).get('tab');
  return tabs.includes(t) ? t : tabs[0];
};

// A step's part as the panel shows it: a function part reads the live view v.
export const part = (x, v) => (typeof x === 'function' ? x(v) : x);

// snap is the step's start, taken by the lab when the step opens; Restart returns to it.
export function mountLearn({ steps, text, $ = (id) => document.getElementById(id), write = writeLesson,
  active, opening, apply, snapshot, restore, begin, view, openTab, hinting = () => false }) {
  let i = 0, prev = -1, visits = 0, done = false, snap = null, footKey = null;

  const tabButton = (tab) => Object.assign(document.createElement('button'), {
    textContent: `Open the ${tab[0].toUpperCase()}${tab.slice(1)} tab`, onclick: () => openTab(tab),
  });

  function render() {
    const l = steps[i], last = i === steps.length - 1, foot = $('lFoot');
    const v = view?.();
    $('lTitle').textContent = `Step ${i + 1} of ${steps.length} · ${l.title}`;
    text($('lWhat'), part(l.what, v));
    text($('lDo'), part(l.do, v));
    text($('lAfter'), done ? part(l.after, v) : '');
    $('lAfterBox').hidden = !done;
    $('lBack').disabled = i === 0;
    $('lNext').disabled = !done || last;
    $('lNext').classList.toggle('ready', done && !last);
    const tab = done && l.tab, see = done && l.see;
    const line = tab || see ? '' : !done && hinting() && l.hint ? l.hint : l.progress ? l.progress(v) : '';
    // A lab that renders every frame would otherwise replace the foot's button under the learner's click and re-announce the line.
    const key = JSON.stringify([tab, see, line]);
    if (key === footKey) return;
    footKey = key;
    foot.replaceChildren();
    const button = tab ? tabButton(tab) : null;
    const link = see ? Object.assign(document.createElement('a'), { href: see.href, textContent: see.text }) : null;
    if (button) foot.append(button);
    if (button && link) foot.append(' · ');
    if (link) foot.append(link);
    if (line) foot.textContent = line;
  }

  function open(n) {
    const l = steps[n];
    opening?.(n);
    // A jump (URL, Back, retry) applies the nearest earlier setup, so every step opens with its signals.
    const setup = l.setup ?? (prev === n - 1 ? null : steps.slice(0, n).findLast((x) => x.setup)?.setup);
    if (setup) apply(setup, ++visits); // the visit number seeds any random placement
    i = n; prev = n; snap = snapshot();
    write(n);
    done = false;
    begin(l);
    render();
  }

  function restart() {
    restore(snap);
    done = false;
    begin(steps[i]);
    render();
  }

  function check(seen) {
    if (!active() || done) return;
    if (steps[i].done(view(), seen)) { done = true; render(); }
  }

  $('lRestart').addEventListener('click', restart);
  $('lBack').addEventListener('click', () => open(i - 1));
  $('lNext').addEventListener('click', () => open(i + 1));

  return {
    open, restart, render, check,
    get i() { return i; }, get done() { return done; }, get snap() { return snap; }, get step() { return steps[i]; },
  };
}
