import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeSite, decodeSite, RANGES } from '../src/site/url.js';
import { DEFAULT_SITE, PRESETS } from '../src/site/sources.js';
import { runSite } from '../src/site/cascade.js';

const b64 = (s) => Buffer.from(s, 'utf8').toString('base64url');
const iff = (preset, i, extra = {}) => ({ id: `${preset}-${i}`, preset, ...PRESETS[preset], distanceM: 2000, bearingDeg: 90, heightM: 30, extraLossDb: 0, polLossDb: 3, ...extra });

test('a site with edits round-trips deep-equal', () => {
  const site = structuredClone(DEFAULT_SITE);
  site.preFilter = 'band36';
  site.lna.p1dbDbm = 5;
  site.interferers = [iff('asr11', 1, { distanceM: 5000, feedDbm: -60 }), iff('macro5g', 2, { peakEirpDbm: 70, bearingDeg: 45 })];
  const str = encodeSite(site);
  assert.match(str, /^[A-Za-z0-9_-]*$/);
  assert.deepEqual(decodeSite(str), site);
});

test('the radar tilt fields round-trip, and an address from before them gets the preset values', () => {
  const site = structuredClone(DEFAULT_SITE);
  site.interferers = [iff('wsr88d', 1, { scanRotations: 9, hitRotations: 3 })];
  assert.deepEqual(decodeSite(encodeSite(site)), site);
  const old = decodeSite(b64(JSON.stringify({ interferers: [{ preset: 'wsr88d', distanceM: 3000 }] })));
  assert.deepEqual([old.interferers[0].scanRotations, old.interferers[0].hitRotations], [17, 2]);
});

test('the default site encodes to almost nothing', () => {
  assert.ok(encodeSite(DEFAULT_SITE).length < 8);
  assert.deepEqual(decodeSite(encodeSite(DEFAULT_SITE)), DEFAULT_SITE);
});

test('bad input returns the default site and never throws', () => {
  const good = encodeSite({ ...structuredClone(DEFAULT_SITE), preFilter: 'band36', cableLossDb: 5 });
  for (const s of ['%%%', good.slice(0, good.length - 4), b64('{"zzz":1}'), b64('null'), b64('[1]'), undefined, 42]) {
    assert.deepEqual(decodeSite(s), DEFAULT_SITE);
  }
  assert.deepEqual(decodeSite(b64('{"lna":{"gainDb":"x"}}')), DEFAULT_SITE);
  assert.deepEqual(decodeSite(b64('{"interferers":[{"preset":"nope"}]}')), DEFAULT_SITE);
});

test('numbers are coerced and clamped to RANGES', () => {
  const s = decodeSite(b64('{"dish":{"diameterM":"99","elDeg":-5},"interferers":[{"preset":"asr9","distanceM":0,"feedDbm":1e9}]}'));
  assert.equal(s.dish.diameterM, RANGES['dish.diameterM'][1]);
  assert.equal(s.dish.elDeg, 0);
  assert.equal(s.interferers[0].distanceM, 1);
  assert.equal(s.interferers[0].feedDbm, RANGES['interferer.feedDbm'][1]);
});

test('arrays are capped and invalid choices fall back', () => {
  const many = JSON.stringify({ preFilter: 'bogus', carriers: Array.from({ length: 30 }, () => ({ modcod: 'nope' })) });
  const s = decodeSite(b64(many));
  assert.equal(s.preFilter, 'none');
  assert.equal(s.carriers.length, 12);
  assert.equal(s.carriers[0].modcod, DEFAULT_SITE.carriers[0].modcod);
});

test('every shipped numeric default has a RANGES entry and sits inside it', () => {
  const check = (obj, prefix) => {
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v !== 'number') continue;
      const path = prefix ? `${prefix}.${k}` : k, r = RANGES[path];
      assert.ok(r, `no RANGES entry for ${path}`);
      assert.ok(v >= r[0] && v <= r[1], `${path} = ${v} outside [${r}]`);
    }
  };
  for (const k of ['dish', 'lna', 'dc']) check(DEFAULT_SITE[k], k);
  check({ cableLossDb: DEFAULT_SITE.cableLossDb }, '');
  DEFAULT_SITE.carriers.forEach((c) => check(c, 'carrier'));
  Object.values(PRESETS).forEach((p) => check(p, 'interferer'));
  check({ distanceM: 2000, bearingDeg: 90, heightM: 30, extraLossDb: 0, polLossDb: 3 }, 'interferer');
});

test('a custom CW interferer and pre-filter edits round-trip, and bad custom types are dropped', async () => {
  const { CUSTOM_TYPES } = await import('../src/site/sources.js');
  const site = structuredClone(DEFAULT_SITE);
  site.preFilter = 'band40';
  site.preFilterEdit.band40.rejectionDb = 40;
  site.preFilterEdit.band34.lossDb = 1;
  site.interferers = [{ id: 'custom-1', preset: 'custom', ...CUSTOM_TYPES.cw, distanceM: 500, bearingDeg: 90, heightM: 30, extraLossDb: 0, polLossDb: 3 }];
  const back = decodeSite(encodeSite(site));
  assert.deepEqual(back, site);
  assert.equal(back.interferers[0].type, 'cw');
  assert.deepEqual(decodeSite(b64('{"interferers":[{"preset":"custom","type":"nope"}]}')), DEFAULT_SITE);
  assert.equal(decodeSite(b64('{"preFilterEdit":{"band40":{"rejectionDb":999}}}')).preFilterEdit.band40.rejectionDb, RANGES['preFilter.rejectionDb'][1]);
});

test('pre-filter edit and custom defaults sit inside RANGES', async () => {
  const { CUSTOM_TYPES } = await import('../src/site/sources.js');
  for (const e of Object.values(DEFAULT_SITE.preFilterEdit)) for (const [k, v] of Object.entries(e)) {
    const r = RANGES[`preFilter.${k}`];
    assert.ok(r && v >= r[0] && v <= r[1], `preFilter.${k}`);
  }
  for (const t of Object.values(CUSTOM_TYPES)) for (const [k, v] of Object.entries(t)) {
    if (typeof v !== 'number') continue;
    const r = RANGES[`interferer.${k}`];
    assert.ok(r && v >= r[0] && v <= r[1], `interferer.${k}`);
  }
});

test('interferer ids that are empty, repeated or shaped like a carrier id get a fresh id', () => {
  const raw = { interferers: [
    { preset: 'custom', type: 'cw', id: 'c1', fMHz: 4040, feedDbm: -50 },
    { preset: 'asr9', id: '' },
    { preset: 'macro5g', id: 'x' },
    { preset: 'small5g', id: 'x' },
    { preset: 'macro5g', id: 'macro5g-5' },
    { preset: 'asr11', id: 'a b' },
  ] };
  const ids = decodeSite(b64(JSON.stringify(raw))).interferers.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length, `unique: ${ids}`);
  for (const id of ids) assert.match(id, /^[A-Za-z][\w-]*$/);
  assert.ok(!ids.some((id) => /^c\d+$/.test(id)), `${ids}`);
  assert.deepEqual([ids[2], ids[4]], ['x', 'macro5g-5'], 'good ids are kept');
});

test('a CW tone on c1 from the address still counts as interference on c1', () => {
  const s = decodeSite(b64(JSON.stringify({ interferers: [{ preset: 'custom', type: 'cw', id: 'c1', fMHz: 4040, feedDbm: -50 }] })));
  const c1 = runSite(s, 'clear').carriers.find((c) => c.id === 'c1');
  assert.ok(c1.marginDb < 0, `margin ${c1.marginDb}`);
});
