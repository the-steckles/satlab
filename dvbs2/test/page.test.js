import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { drawConstellation } from '../../lib/constellation.js';
import { SLIDERS } from '../src/controls.js';
import { DEFAULTS, settle, STATES } from '../src/model.js';
import { drawHistory } from '../src/plots.js';
import { alertLine, BLOCKS, blockHealth, blockNote, IQ_RESERVE, iqLabel, num, tracking } from '../src/readouts.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html'), main = read('../src/main.js');
globalThis.window = { devicePixelRatio: 1 };

// A canvas whose context logs the name of every call. Copied from interference/test/page.test.js.
const fake = (w, h, log) => {
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => { log.push(k); }) });
  return { clientWidth: w, clientHeight: h, width: 0, height: 0, getContext: () => ctx };
};

// The block colours, Tracking text, IQ label and alert line, captured from main.js before they moved to readouts.js. The texts take Task 5's approved wording, the colours stay.
// Each row: [name, params, settle(params), measured MER, [health of each block in BLOCKS order, Tracking, IQ label, alert]]. Normal MER is 16.
const P = (x) => ({ ...DEFAULTS, ...x });
const H = (demod, decoder, demux, display) => [...Array(10).fill(''), demod, decoder, demux, display];
const ALERT = {
  normal: 'Normal: no alarm.',
  mer: (dB) => `Warning: MER is more than 3 dB below the normal MER. The total level moved only +${dB} dB, so a level alarm alone would miss this.`,
  down: 'Alarm: the service is down, with no decoded stream.',
  downQuiet: (dB) => `Alarm: the service is down, with no decoded stream. The total level moved only +${dB} dB, so a level alarm alone would miss this.`,
  id: 'Alarm: the decoded service identity does not match the expected channel. Escalate to the satellite operator.',
};
const GOLDEN = [
  ['-25 dB, MER null', P({}), { state: 'locked', source: 'carrier', timer: 21 }, null, [H('ok', 'ok', 'ok', 'ok'), 'Expected service', 'Expected service', ALERT.normal]],
  ['-25 dB, MER 10', P({}), { state: 'locked', source: 'carrier', timer: 21 }, 10, [H('ok', 'ok', 'ok', 'ok'), 'Expected service', 'Expected service', ALERT.mer('0.0')]],
  ['-25 dB, MER 15.5', P({}), { state: 'locked', source: 'carrier', timer: 21 }, 15.5, [H('ok', 'ok', 'ok', 'ok'), 'Expected service', 'Expected service', ALERT.normal]],
  ['-25 dB, auth, MER null', P({ authOn: true }), { state: 'locked', source: 'carrier', timer: 21 }, null, [H('ok', 'ok', 'ok', 'ok'), 'Expected service', 'Expected service', ALERT.normal]],
  ['-25 dB, auth, MER 10', P({ authOn: true }), { state: 'locked', source: 'carrier', timer: 21 }, 10, [H('ok', 'ok', 'ok', 'ok'), 'Expected service', 'Expected service', ALERT.mer('0.0')]],
  ['-25 dB, auth, MER 15.5', P({ authOn: true }), { state: 'locked', source: 'carrier', timer: 21 }, 15.5, [H('ok', 'ok', 'ok', 'ok'), 'Expected service', 'Expected service', ALERT.normal]],
  ['-10 dB, MER null', P({ ratioDb: -10 }), { state: 'locked', source: 'carrier', timer: 36 }, null, [H('ok', 'ok', 'ok', 'ok'), 'Expected service', 'Expected service', ALERT.normal]],
  ['-10 dB, MER 10', P({ ratioDb: -10 }), { state: 'locked', source: 'carrier', timer: 36 }, 10, [H('ok', 'ok', 'ok', 'ok'), 'Expected service', 'Expected service', ALERT.mer('0.2')]],
  ['-10 dB, MER 15.5', P({ ratioDb: -10 }), { state: 'locked', source: 'carrier', timer: 36 }, 15.5, [H('ok', 'ok', 'ok', 'ok'), 'Expected service', 'Expected service', ALERT.normal]],
  ['-10 dB, auth, MER null', P({ ratioDb: -10, authOn: true }), { state: 'locked', source: 'carrier', timer: 36 }, null, [H('ok', 'ok', 'ok', 'ok'), 'Expected service', 'Expected service', ALERT.normal]],
  ['-10 dB, auth, MER 10', P({ ratioDb: -10, authOn: true }), { state: 'locked', source: 'carrier', timer: 36 }, 10, [H('ok', 'ok', 'ok', 'ok'), 'Expected service', 'Expected service', ALERT.mer('0.2')]],
  ['-10 dB, auth, MER 15.5', P({ ratioDb: -10, authOn: true }), { state: 'locked', source: 'carrier', timer: 36 }, 15.5, [H('ok', 'ok', 'ok', 'ok'), 'Expected service', 'Expected service', ALERT.normal]],
  ['-7 dB, MER null', P({ ratioDb: -7 }), { state: 'fecFail', source: 'carrier', timer: 15.5 }, null, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.downQuiet('0.4')]],
  ['-7 dB, MER 10', P({ ratioDb: -7 }), { state: 'fecFail', source: 'carrier', timer: 15.5 }, 10, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.downQuiet('0.4')]],
  ['-7 dB, MER 15.5', P({ ratioDb: -7 }), { state: 'fecFail', source: 'carrier', timer: 15.5 }, 15.5, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.downQuiet('0.4')]],
  ['-7 dB, auth, MER null', P({ ratioDb: -7, authOn: true }), { state: 'fecFail', source: 'carrier', timer: 15.5 }, null, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.downQuiet('0.4')]],
  ['-7 dB, auth, MER 10', P({ ratioDb: -7, authOn: true }), { state: 'fecFail', source: 'carrier', timer: 15.5 }, 10, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.downQuiet('0.4')]],
  ['-7 dB, auth, MER 15.5', P({ ratioDb: -7, authOn: true }), { state: 'fecFail', source: 'carrier', timer: 15.5 }, 15.5, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.downQuiet('0.4')]],
  ['0 dB, MER null', P({ ratioDb: 0 }), { state: 'fecFail', source: 'carrier', timer: 22.5 }, null, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.down]],
  ['0 dB, MER 10', P({ ratioDb: 0 }), { state: 'fecFail', source: 'carrier', timer: 22.5 }, 10, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.down]],
  ['0 dB, MER 15.5', P({ ratioDb: 0 }), { state: 'fecFail', source: 'carrier', timer: 22.5 }, 15.5, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.down]],
  ['0 dB, auth, MER null', P({ ratioDb: 0, authOn: true }), { state: 'fecFail', source: 'carrier', timer: 22.5 }, null, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.down]],
  ['0 dB, auth, MER 10', P({ ratioDb: 0, authOn: true }), { state: 'fecFail', source: 'carrier', timer: 22.5 }, 10, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.down]],
  ['0 dB, auth, MER 15.5', P({ ratioDb: 0, authOn: true }), { state: 'fecFail', source: 'carrier', timer: 22.5 }, 15.5, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.down]],
  ['3 dB, MER null', P({ ratioDb: 3 }), { state: 'fecFail', source: 'overlay', timer: 12.5 }, null, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.down]],
  ['3 dB, MER 10', P({ ratioDb: 3 }), { state: 'fecFail', source: 'overlay', timer: 12.5 }, 10, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.down]],
  ['3 dB, MER 15.5', P({ ratioDb: 3 }), { state: 'fecFail', source: 'overlay', timer: 12.5 }, 15.5, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.down]],
  ['3 dB, auth, MER null', P({ ratioDb: 3, authOn: true }), { state: 'fecFail', source: 'overlay', timer: 12.5 }, null, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.down]],
  ['3 dB, auth, MER 10', P({ ratioDb: 3, authOn: true }), { state: 'fecFail', source: 'overlay', timer: 12.5 }, 10, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.down]],
  ['3 dB, auth, MER 15.5', P({ ratioDb: 3, authOn: true }), { state: 'fecFail', source: 'overlay', timer: 12.5 }, 15.5, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.down]],
  ['10 dB, MER null', P({ ratioDb: 10 }), { state: 'locked', source: 'overlay', timer: 18 }, null, [H('taken', 'taken', 'taken', 'taken'), 'Unexpected service', 'Unexpected service', ALERT.id]],
  ['10 dB, MER 10', P({ ratioDb: 10 }), { state: 'locked', source: 'overlay', timer: 18 }, 10, [H('taken', 'taken', 'taken', 'taken'), 'Unexpected service', 'Unexpected service', ALERT.id]],
  ['10 dB, MER 15.5', P({ ratioDb: 10 }), { state: 'locked', source: 'overlay', timer: 18 }, 15.5, [H('taken', 'taken', 'taken', 'taken'), 'Unexpected service', 'Unexpected service', ALERT.id]],
  ['10 dB, auth, MER null', P({ ratioDb: 10, authOn: true }), { state: 'locked', source: 'overlay', timer: 18 }, null, [H('taken', 'taken', 'bad', 'bad'), 'Unexpected service', 'Unexpected service', ALERT.id]],
  ['10 dB, auth, MER 10', P({ ratioDb: 10, authOn: true }), { state: 'locked', source: 'overlay', timer: 18 }, 10, [H('taken', 'taken', 'bad', 'bad'), 'Unexpected service', 'Unexpected service', ALERT.id]],
  ['10 dB, auth, MER 15.5', P({ ratioDb: 10, authOn: true }), { state: 'locked', source: 'overlay', timer: 18 }, 15.5, [H('taken', 'taken', 'bad', 'bad'), 'Unexpected service', 'Unexpected service', ALERT.id]],
  ['Link C/N 6.5, no overlay, MER null', P({ cnDb: 6.5, overlayOn: false }), { state: 'fecFail', source: 'carrier', timer: 20.5 }, null, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.downQuiet('0.0')]],
  ['Link C/N 6.5, no overlay, MER 10', P({ cnDb: 6.5, overlayOn: false }), { state: 'fecFail', source: 'carrier', timer: 20.5 }, 10, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.downQuiet('0.0')]],
  ['Link C/N 6.5, no overlay, MER 15.5', P({ cnDb: 6.5, overlayOn: false }), { state: 'fecFail', source: 'carrier', timer: 20.5 }, 15.5, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal', ALERT.downQuiet('0.0')]],
];

const ROWS_ON_PAGE = ['overlayOn', 'ratioDb', 'cnDb', 'modcod', 'authOn', 'ramp', 'rampDown', 'pause', 'restart',
  'rxState', 'rxSource', 'mer', 'esNeed', 'monLevel', 'monMer', 'monId', 'monAuth', 'trueSource', 'esCarrier', 'esOverlay', 'monCarrier',
  'key:ok', 'key:warn', 'key:bad', 'key:taken', 'key:overlayUp', 'controlBox', 'monBox', 'truthBox', 'chainBox', 'chainTx', 'chainRx', 'blockNote', 'monAlert', 'lessonBox',
  'srcCarrier', 'srcOverlay', 'decoded', 'iq', 'history', 'safetyNote', 'sourcesBox'];
test('every planned row is on the page', () => {
  for (const r of ROWS_ON_PAGE) assert.match(html, new RegExp(`data-row="${r}"`), r);
  assert.match(html, /<div class="col" id="colMain">/); assert.match(html, /<div class="pinCol" id="rightCol">/);
});
test('each chain row is one target: the label and the blocks together', () => {
  for (const r of ['chainTx', 'chainRx']) { assert.match(html, new RegExp(`<div data-row="${r}"><div class="chainLabel">[^<]+</div><div class="chain" id="${r}"></div></div>`), r); assert.equal(html.split(`data-row="${r}"`).length, 2, r); }
});
test('each readout pair carries one row name on both halves', () => {
  for (const id of ['rxState', 'rxSource', 'mer', 'esNeed', 'monLevel', 'monMer', 'monId', 'monAuth', 'trueSource', 'esCarrier', 'esOverlay', 'monCarrier']) {
    assert.match(html, new RegExp(`<dt data-row="${id}">[^<]*</dt><dd id="${id}" data-row="${id}">`), id);
  }
});
test('the slider table matches the page', () => {
  for (const [id, [min, max, step]] of Object.entries(SLIDERS)) assert.match(html, new RegExp(`id="${id}" type="range" min="${min}" max="${max}" step="${step}"`), id);
  assert.equal((html.match(/type="range"/g) ?? []).length, Object.keys(SLIDERS).length);
});
// settle() ends only in Locked or FEC failing, so these hand-made receivers pin the acquiring and Marginal states: [name, params, receiver, [health, Tracking, IQ label]].
const ACQUIRING = [
  ['frame sync', P({}), { state: 'frameSync', source: 'carrier', timer: 0 }, [H('warn', 'bad', 'bad', 'bad'), 'None', 'No phase lock']],
  ['carrier lock', P({}), { state: 'carrierLock', source: 'carrier', timer: 0 }, [H('ok', 'bad', 'bad', 'bad'), 'Unknown signal', 'Unknown signal']],
  ['FEC lock on the carrier', P({}), { state: 'fecLock', source: 'carrier', timer: 0 }, [H('ok', 'warn', 'bad', 'bad'), 'Expected service', 'Expected service']],
  ['FEC lock on the overlay', P({ ratioDb: 10 }), { state: 'fecLock', source: 'overlay', timer: 0 }, [H('taken', 'warn', 'bad', 'bad'), 'Unexpected service', 'Unexpected service']],
  ['Marginal on the carrier', P({ cnDb: 7 }), { state: 'degraded', source: 'carrier', timer: 0 }, [H('ok', 'warn', 'ok', 'ok'), 'Expected service', 'Expected service']],
  ['Marginal on the overlay', P({ ratioDb: 10, cnDb: 7 }), { state: 'degraded', source: 'overlay', timer: 0 }, [H('taken', 'warn', 'warn', 'warn'), 'Unexpected service', 'Unexpected service']],
];
test('the readouts keep today\'s texts', () => {
  for (const [name, p, rx, merDb, rows] of GOLDEN) {
    const s = settle(p);
    assert.deepEqual([s.state, s.source], [rx.state, rx.source], name); // the state, not the settle timer
    assert.deepEqual([BLOCKS.map(([id, zone]) => blockHealth(id, zone, rx, p)), tracking(rx), iqLabel(rx), alertLine(p, rx, merDb, 16)], rows, name);
  }
  for (const [name, p, rx, rows] of ACQUIRING) assert.deepEqual([BLOCKS.map(([id, zone]) => blockHealth(id, zone, rx, p)), tracking(rx), iqLabel(rx)], rows, name);
  assert.equal(BLOCKS.length, 14);
  assert.equal(blockNote('sat'), 'The Satellite is a bent-pipe transponder, which amplifies everything in the transponder’s band and shifts the band to the downlink. A transponder cannot tell one uplink from another.');
});
// Clarity sim 3, Minor 8: a value that rounds to 0.0 never shows a minus sign, and every other value rounds as toFixed does.
test('num never shows −0.0', () => {
  assert.equal(num(-0.017), '0.0 dB'); assert.equal(num(-0.06), '−0.1 dB'); assert.equal(num(-2.64), '−2.6 dB'); assert.equal(num(0.04), '0.0 dB');
});
test('before a phase lock the Tracking row reads None and the IQ plot reads No phase lock', () => {
  for (const state of ['searching', 'lost', 'frameSync']) assert.deepEqual([tracking({ state, source: 'carrier' }), iqLabel({ state, source: 'carrier' })], ['None', 'No phase lock'], state);
});
test('IQ_RESERVE is the longest IQ label, so a longer Tracking word added later is caught', () => {
  assert.equal(IQ_RESERVE, Object.keys(STATES).flatMap((state) => ['carrier', 'overlay'].map((source) => iqLabel({ state, source }))).reduce((a, b) => (b.length > a.length ? b : a)));
});
test('every dock jump target exists, so the Video jump can fall back to the Decoded video box when Learn on a phone flattens the video row', () => {
  const ids = main.match(/jumps: (\[.*?\]), action:/)[1].match(/'(\w+)'/g).map((q) => q.slice(1, -1)).filter((x) => !['Lesson', 'Video', 'Controls'].includes(x));
  assert.ok(ids.includes('decodedBox'));
  assert.match(main, /\[\['videoRow', 'decodedBox', 'srcCarrier'\], 'Video'\]/); // step 1 hides Decoded video, so the jump ends at the Carrier video (sent) box
  for (const id of ids) assert.match(html, new RegExp(`id="${id}"`), id);
});
// [ids, classes and attributes, elements] of a selector, enough for the selectors in this page.
const specificity = (sel) => [/#/g, /[.[:]/g, /(^|[\s>])[a-z]+/g].map((re) => (sel.match(re) ?? []).length);
const beats = (a, b) => { const x = specificity(a), y = specificity(b); const k = x.findIndex((n, j) => n !== y[j]); return k >= 0 && x[k] > y[k]; };
test('Learn on a phone orders the Decoded video box, then the IQ box, ahead of the other video-row boxes', () => {
  const rule = (order) => html.match(new RegExp(`([^{}]+)\\{ order:${order}; \\}`, 'g')).map((r) => r.replace(/\{.*$/, '').trim());
  const five = html.match(/body\[data-tab=learn\] \.col > \*, ([^{]+)\{ order:5; \}/)[0].replace(/\{.*$/, '').split(',').map((x) => x.trim());
  for (const [row, order] of [['decoded', 3], ['iq', 4]]) {
    const sel = rule(order).flatMap((r) => r.split(',')).map((x) => x.trim()).find((x) => x.includes(`data-row=${row}]`));
    assert.ok(sel, row);
    for (const other of five) assert.ok(beats(sel, other), `${sel} beats ${other}`);
  }
});
test('a blocked picture keeps Demux + auth and the Video decoder red', () => {
  const p = { ...DEFAULTS, ratioDb: 10, authOn: true }, rx = settle(p);
  assert.deepEqual(['demux', 'display'].map((id) => blockHealth(id, 'rx', rx, p)), ['bad', 'bad']);
});
test('the header subtitle names capture (QA 1 fix 6)', () => {
  assert.match(html, /<span>What a DVB-S2 receiver does when a second signal lands on the receiver’s channel and captures the receiver, how operators spot the overlay, and how operators defend the service<\/span>\s*<\/header>/);
});
test('the safety note stays word for word', () => {
  assert.match(html, /<p class="note" id="safetyNote" data-row="safetyNote">A simulator with a fictional satellite, random symbols and locally drawn pictures\. It generates no real DVB-S2 signal and has no transmit path\. Unauthorized transmission to a satellite is illegal\.<\/p>/);
});
// measureText approximated at 6.5 px a character, above the 11px monospace font's 6.05 px, as mixers/test/plots.test.js does. A letter spans 11 px above the baseline to 3 below.
test('every IQ label fits the IQ canvas and keeps clear of the Q letter, from Learn\'s 170 px to a wide Simulator', () => {
  const qAt = {}, states = ['locked', 'fecFail', 'frameSync'].flatMap((state) => ['carrier', 'overlay'].map((source) => ({ state, source })));
  for (const [w, h] of [[170, 220], [250, 220], [250, 300], [260, 300], [358, 300], [600, 300]]) for (const rx of states) {
    const texts = [], label = iqLabel(rx);
    const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'fillText' ? (s, x, y) => texts.push({ s, x, y }) : k === 'measureText' ? (s) => ({ width: 6.5 * s.length }) : () => {}), set: (t, k, v) => ((t[k] = v), true) });
    drawConstellation({ clientWidth: w, clientHeight: h, width: 0, height: 0, getContext: () => ctx }, { samples: [], ideal: [], label, reserve: IQ_RESERVE });
    const box = (s) => { const t = texts.find((x) => x.s === s); return { l: t.x, r: t.x + 6.5 * s.length, top: t.y - 11, bottom: t.y + 3 }; };
    const a = box(label), q = box('Q'), at = `${w}x${h} ${label}`;
    qAt[`${w}x${h}`] ??= q.top; assert.equal(q.top, qAt[`${w}x${h}`], `${at}: the plot stays put as the label changes`);
    assert.ok(a.l >= 0 && a.r <= w, `${at} fits`);
    assert.ok(a.r <= q.l || q.r <= a.l || a.bottom <= q.top || q.bottom <= a.top, `${at} overlaps Q`);
  }
});
test('the history plot and the IQ plot draw nothing on a 0-size canvas', () => {
  const log = []; drawHistory(fake(0, 0, log), [{ t: 0, carrier: 16, overlay: -25, mer: 15, need: 6.6 }], 1);
  drawConstellation(fake(0, 220, log), { samples: [], ideal: [] }); assert.deepEqual(log.filter((c) => c !== 'setTransform' && c !== 'fillRect'), []);
});
test('the history plot draws on a sized canvas', () => {
  const log = []; drawHistory(fake(600, 170, log), [{ t: 0, carrier: 16, overlay: -25, mer: 15, need: 6.6 }, { t: 1, carrier: 15, overlay: -20, mer: 14, need: 6.6 }], 1);
  assert.ok(log.includes('lineTo') && log.includes('fillText'));
});
test('no code overwrites the class of a row element', () => assert.deepEqual(main.match(/\w+\.className = /g), ['arrow.className = ']));
test('Learn shows only its rows, keeps its panel to itself and hides the dock Ramp button', () => {
  for (const rule of ['body[data-tab=learn] [data-row]:not(section, .chain *, .legend *, .shown) { display:none !important; }', 'body[data-tab=learn] section:not(.shown):not(:has(.shown)) { display:none !important; }',
    'body:not([data-tab=learn]) #learnBox { display:none; }', 'body[data-tab=learn] #rampDock { display:none; }']) assert.ok(html.includes(rule), rule);
  assert.match(html, /<body data-tab="learn">/);
  assert.match(html, /<button id="tab-learn" aria-pressed="true">Learn<\/button>/);
  assert.match(html, /<button id="tab-simulator" aria-pressed="false">Simulator<\/button>/);
  assert.match(html, /<div class="pinCol" id="rightCol">\s*<div class="tcard" id="learnBox"/);
  for (const id of ['lTitle', 'lWhat', 'lDo', 'lAfterBox', 'lAfter', 'lFoot', 'lRestart', 'lBack', 'lNext']) assert.match(html, new RegExp(`id="${id}"`), id);
});
test('Learn renders its rows before the draws, and checks the step last', () => {
  const body = main.slice(main.indexOf('function render()'), main.indexOf('\n}', main.indexOf('function render()')));
  assert.ok(body.indexOf('markRows()') >= 0 && body.indexOf('markRows()') < body.indexOf('renderChain('));
  const check = body.lastIndexOf('if (fresh) lesson.check(seen);');
  assert.equal(body.match(/lesson\.check\(/g).length, 1); // only behind the guard
  // The guard (final review Important 1): a Learn control change makes the receiver stale, and only a receiver step, or a settled setup, makes the receiver fresh again.
  const changed = main.slice(main.indexOf('function settingChanged()'), main.indexOf('\n}', main.indexOf('function settingChanged()')));
  assert.match(changed, /^function settingChanged\(\) \{\s*if \(S\.tab === 'learn'\) fresh = false;/);
  for (const handler of ["$('ratioDb')", "$('cnDb')", "$('modcod')", "$('overlayOn')", "$('authOn')"]) assert.match(main.slice(main.indexOf(`${handler}.addEventListener`)).split('\n').slice(0, 6).join('\n'), /settingChanged\(\)/, handler);
  assert.match(main, /L\.rx = stepReceiver\(L\.rx, L\.p, dt\);\s*if \(learn\) fresh = true;/);
  // QA 1 fix 4: each tab has its own video decoder, and every Learn setup starts a new one, so no frozen picture carries into the next step.
  assert.match(main, /apply: \(setup\) => \{ S\.learn = fullSetup\(setup\); fresh = true; decoders\.learn = createDecoder\(\$\('decoded'\)\); \}/);
  assert.match(main, /restore: \(snap\) => \{ S\.learn = structuredClone\(snap\); fresh = true; decoders\.learn = createDecoder\(\$\('decoded'\)\); \}/);
  assert.match(main, /const decoders = \{ learn: createDecoder\(\$\('decoded'\)\), sim: createDecoder\(\$\('decoded'\)\) \};/);
  assert.match(main, /decoders\[S\.tab === 'learn' \? 'learn' : 'sim'\]\(videoState\(rx, p\), t\);/);
  // QA 1 fix 1: the view tells the steps when the receiver has not answered a change yet.
  assert.match(main, /view: \(\) => \(\{ \.\.\.learnView\(S\.learn, learnStart, seen\), stale: !fresh \}\),/);
  for (const call of ['syncControls(', 'renderChain(', 'renderStatus(', 'drawHistory(', 'renderVideo(', 'lesson.render()']) assert.ok(body.indexOf(call) >= 0 && body.indexOf(call) < check, call);
  assert.match(main, /const st = \(\) => \(S\.tab === 'learn' \? S\.learn : S\.sim\);/);
  for (const hook of ['apply:', 'snapshot:', 'restore:', 'begin:', 'view:', 'active:', 'openTab:']) assert.ok(main.includes(hook), hook);
  assert.match(main, /begin: \(l\) => \{ seen\.clear\(\);/);
});
const fn = (name) => main.slice(main.indexOf(`function ${name}(`), main.indexOf('\n}', main.indexOf(`function ${name}(`)));
test('each experiment and Reset lab unpause the Simulator (QA 2 fix 6)', () => {
  assert.match(fn('applyLesson'), /M\.ramping = false;\s*M\.paused = false;/);
  assert.match(main, /\$\('restart'\)\.addEventListener[\s\S]{0,200}applyLesson\(0\);/);
});
test('each experiment opens at the normal MER, and nothing borrows or keeps a MODCOD (clarity sim 1, Important 3)', () => {
  assert.match(fn('applyLesson'), /M\.merBase = NORMAL_MER_DB;/);
  assert.doesNotMatch(main, /\bM\.kept\b|\.only\b/);
});
test('Ramp up restarts from the bottom only at +12 dB or above, as experiment 8 says (clarity sim 1, Important 1)', () => {
  assert.match(main, /RAMP_TOP_DB = 12,/);
  assert.match(fn('startRamp'), /if \(dir > 0 && M\.p\.ratioDb >= RAMP_TOP_DB\) \{ M\.p\.ratioDb = RAMP_BOTTOM_DB; M\.rx = createReceiver\(\); \}/);
});
test('Ramp down at the bottom changes nothing (QA 2 fix 7)', () => {
  const body = fn('startRamp');
  assert.match(body, /if \(S\.tab === 'learn'\) return;\s*const M = S\.sim;\s*if \(dir < 0 && M\.p\.ratioDb <= RAMP_BOTTOM_DB\) return;\s*M\.ramping = /);
});
test('a tab switch starts the opened tab\'s decoder afresh, so no other tab\'s picture shows (ponytail 9 Nice 2)', () => {
  assert.match(fn('show'), /S\.tab = t;\s*decoders\[t === 'learn' \? 'learn' : 'sim'\] = createDecoder\(\$\('decoded'\)\);/);
});
