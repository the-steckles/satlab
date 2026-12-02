import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../src/settings.js';
import { gridLabels, channelBand } from '../src/screen.js';

test('gridLabels gives a dBm value per division from the displayed Ref Level', () => {
  const s = { ...DEFAULTS, refDbm: -20, dbPerDiv: 10, centerHz: 1e9, spanHz: 10e6 };
  const a = gridLabels(s, 1536);
  assert.equal(a.amp.length, 11);
  assert.equal(a.amp[0], '-20');
  assert.equal(a.amp[10], '-120');
  assert.equal(gridLabels({ ...s, refOffsetDb: 40 }, 1536).amp[0], '20');
  assert.equal(gridLabels({ ...s, refDbm: -20.5, dbPerDiv: 2 }, 1536).amp[1], '-22.5');
  assert.equal(a.freq[5], '1.000 GHz');
  assert.equal(a.freq.length, 11);
  const narrow = gridLabels(s, 390);
  assert.ok(narrow.freq.every((f, i) => (i % 2 ? f === null : typeof f === 'string')));
});

test('frequency labels resolve each division at full span', () => {
  const f = gridLabels(DEFAULTS, 1536).freq;
  assert.equal(new Set(f).size, 11, f.join(' | '));
});

test('channel power band', () => {
  const { fromFrac, toFrac } = channelBand({ ...DEFAULTS, centerHz: 1e9, spanHz: 10e6 }, { bwHz: 1.2e6 });
  assert.ok(Math.abs(fromFrac - 0.44) < 1e-9, `${fromFrac}`);
  assert.ok(Math.abs(toFrac - 0.56) < 1e-9, `${toFrac}`);
});
