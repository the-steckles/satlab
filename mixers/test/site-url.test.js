import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeSite, decodeSite, RANGES } from '../src/site/url.js';
import { DEFAULT_SITE, PRESETS } from '../src/site/sources.js';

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
