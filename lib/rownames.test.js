import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { namedRows } from './learn.js';

// Every lab's Learn tab boxes the rows its step text names (lib/learn.js), through the lab's ROW_NAMES.
// The analyzer, Peaker, the Mixer Lab, Link Budget and the Interference Lab match names as the screen writes them; the others match in any case.
const LABS = [['analyzer', 'lessons.js', ''], ['peaker', 'lessons.js', ''], ['mixers', 'steps.js', ''], ['linkbudget', 'steps.js', ''],
  ['interference', 'steps.js', ''], ['dvbs2', 'steps.js', 'i'], ['troubleshoot', 'steps.js', 'i']];
const load = async (lab, file) => ({ ...(await import(`../${lab}/src/${file}`)), ...(await import(`../${lab}/src/rownames.js`)) });
const source = (lab) => ['index.html', ...['main.js', 'steps.js', 'lessons.js', 'readouts.js', 'plots.js', 'controls.js', 'model.js', 'panel.js', 'screen.js', 'site/ui.js']
  .map((f) => `src/${f}`)].map((f) => { try { return readFileSync(new URL(`../${lab}/${f}`, import.meta.url), 'utf8'); } catch { return ''; } }).join('\n');

test('every row a lab can box is a row on that lab’s page', async () => {
  for (const [lab, file] of LABS) {
    const { ROW_NAMES } = await load(lab, file), page = source(lab);
    // A row is a data-row in index.html, or a key the lab's code writes into data-row (a control id, or site:…, row:…, legend:…, key:…, sk:menu:label).
    for (const row of Object.keys(ROW_NAMES)) {
      const [, prefix = null, rest = row] = row.match(/^([a-z]+)[:-](.+)$/) ?? [];
      assert.ok([`data-row="${row}"`, `'${row}'`, `"${row}"`].some((s) => page.includes(s)) || (prefix && page.includes(prefix) && (page.includes(rest) || (prefix === 'sk' && rest.split(':').every((x) => page.includes(x))))), `${lab}: ${row}`);
    }
  }
});

test('every Learn step names at least one row it shows, so every step boxes something', async () => {
  for (const [lab, file, flags] of LABS) {
    const { ROW_NAMES, LESSONS, STEPS = LESSONS, shownRows = () => Object.keys(ROW_NAMES).filter((r) => !r.startsWith('sk:')) } = await load(lab, file); // the analyzer hides only softkeys, whose menu may be closed
    STEPS.forEach((s, i) => {
      const text = [s.what, s.do, s.after].filter((x) => typeof x === 'string').join(' ');
      const shown = new Set(shownRows(STEPS, i));
      const named = namedRows(text, ROW_NAMES, flags);
      if (!named.length && [s.what, s.do, s.after].some((x) => typeof x === 'function')) return; // a step that names its rows in live text is checked in the browser
      assert.ok(named.some((r) => shown.has(r)), `${lab} step ${i + 1} (${s.id ?? s.title}) names none of its shown rows: ${named.join(', ')}`);
    });
  }
});
