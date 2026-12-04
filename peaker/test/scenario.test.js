import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beamwidthDeg, gainDbi, offAxisDeg, peakGainDbi } from '../src/antenna.js';
import { dailyMotion, look, makeSatrec } from '../src/orbit.js';
import { beaconEirpDbw, noiseDbm, receivedDbm, systemTempK } from '../src/link.js';
import { LEARN_BIAS, LEARN_DISH_M, LEARN_MISPOINT, LEARN_NEW_MISPOINT, LEARN_SATS, LEARN_START, LEARN_STATION, offsetPoint } from '../src/scenario.js';

const sat = (k) => makeSatrec(LEARN_SATS[k].omm);
const fHz = (k) => LEARN_SATS[k].beacon.freqMHz * 1e6;
const at = (k, dtS = 0) => look(sat(k), LEARN_STATION, new Date(LEARN_START + dtS * 1000));
const off = (p, l) => offAxisDeg(p.az, p.el, l.az, l.el);
const bw = beamwidthDeg(LEARN_DISH_M, fHz('g16'));

test('both Learn satellites are well up from Denver at the frozen start', () => {
  for (const k of ['g16', 'g13']) assert.ok(at(k).el > 20, `${k} el ${at(k).el}`);
});

test('the Learn mispoint hides the beacon under the noise floor', () => {
  const l = at('g16'), b = LEARN_SATS.g16.beacon;
  const gain = gainDbi(off(offsetPoint(l, LEARN_MISPOINT), l), LEARN_DISH_M, fHz('g16'));
  const carrier = receivedDbm({ eirpDbw: beaconEirpDbw(true), rangeKm: l.rangeKm, freqMHz: b.freqMHz, elDeg: l.el, gainDbi: gain });
  assert.ok(carrier < noiseDbm(systemTempK(b.freqMHz), 10e3), `carrier ${carrier}`);
});

test('Go to predicted leaves about 0.4°, a few dB down', () => {
  const l = at('g16'), o = off(offsetPoint(l, LEARN_BIAS), l);
  const loss = peakGainDbi(LEARN_DISH_M, fHz('g16')) - gainDbi(o, LEARN_DISH_M, fHz('g16'));
  assert.ok(o >= 0.35 && o <= 0.45, `offset ${o}`);
  assert.ok(loss >= 2 && loss <= 6, `loss ${loss}`);
});

test('Learn New mispoint is inside the Auto-peak search', () => {
  const l = at('g16'), o = off(offsetPoint(l, LEARN_NEW_MISPOINT), l);
  assert.ok(o >= 2 * bw && o < 5 * bw, `offset ${o}, beamwidth ${bw}`);
});

test('Galaxy 16 stays put and Galaxy 13 swings far past the beam', () => {
  assert.ok(off(at('g16'), at('g16', 7200)) < 0.1);
  assert.ok(dailyMotion(sat('g13'), LEARN_STATION, new Date(LEARN_START)).peakDeg > beamwidthDeg(LEARN_DISH_M, fHz('g13')));
});

test('a fixed dish on Galaxy 13 loses 1 dB within one simulated hour', () => {
  const fixed = at('g13'), peak = peakGainDbi(LEARN_DISH_M, fHz('g13'));
  let worst = 0;
  for (let t = 0; t <= 3600; t += 60) worst = Math.max(worst, peak - gainDbi(off(fixed, at('g13', t)), LEARN_DISH_M, fHz('g13')));
  assert.ok(worst >= 1, `worst loss ${worst}`);
});

test('the scenario carries its own elements and reads no data file', () => {
  const src = readFileSync(new URL('../src/scenario.js', import.meta.url), 'utf8');
  assert.ok(!src.includes('fetch') && !src.includes('data/'));
});
