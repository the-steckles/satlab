import test from 'node:test';
import assert from 'node:assert/strict';
import { block, overlapFraction, PRE_FILTERS, blockLossDb, waveguideLossDb, lnaOutOfBandDb, dbmToMw, mwToDbm } from '../src/site/blocks.js';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `expected ${b} ± ${tol}, got ${a}`);

test('dBm and mW convert both ways', () => {
  near(dbmToMw(30), 1000);
  near(mwToDbm(dbmToMw(-47)), -47);
});

test('block defaults peak to average and CW width is given by the caller', () => {
  const b = block({ id: 'a', kind: 'carrier', label: 'A', fHz: 4e9, bwHz: 1e3, avgDbm: -50 });
  assert.equal(b.peakDbm, -50);
  assert.equal(b.noiseLike, false);
  assert.equal(b.origin, null);
});

test('overlapFraction', () => {
  const at = (mhz, bw = 100e6) => block({ id: 'x', kind: 'interferer', label: 'x', fHz: mhz * 1e6, bwHz: bw, avgDbm: 0 });
  near(overlapFraction(at(3950), 4000e6, 4200e6), 0);
  near(overlapFraction(at(3990), 4000e6, 4200e6), 0.4);
  const wide = overlapFraction(at(3990, 400e6), 4000e6, 4200e6);
  assert.ok(wide > 0 && wide < 1);
  near(overlapFraction(at(4100, 200e6), 4050e6, 4150e6), 0.5);
});

test('pre-LNA filters', () => {
  assert.ok(PRE_FILTERS.band40.lossAtDb(3980e6) >= 60);
  assert.ok(PRE_FILTERS.band40.lossAtDb(4100e6) <= 1);
  assert.ok(PRE_FILTERS.band36.lossAtDb(3500e6) > PRE_FILTERS.band34.lossAtDb(3500e6) + 10);
  assert.equal(PRE_FILTERS.none.lossAtDb(3500e6), 0);
  near(PRE_FILTERS.band34.lossAtDb(3400e6), 0.3 + 3.01, 0.05);
  near(PRE_FILTERS.band36.lossAtDb(4200e6), 0.3 + 3.01, 0.05);
});

test('blockLossDb averages power across the block', () => {
  const f = PRE_FILTERS.band40.lossAtDb;
  const edge = block({ id: 'e', kind: 'interferer', label: 'e', fHz: 3990e6, bwHz: 100e6, avgDbm: 0 });
  const l = blockLossDb(f, edge);
  assert.ok(l > f(4000e6) && l < f(3980e6), `got ${l}`);
  const cw = block({ id: 'c', kind: 'carrier', label: 'c', fHz: 3990e6, bwHz: 1e3, avgDbm: 0 });
  near(blockLossDb(f, cw), f(3990e6));
});

test('waveguide cutoff and LNA out-of-band roll-off', () => {
  assert.equal(waveguideLossDb(2800e6), 0);
  assert.ok(waveguideLossDb(2000e6) > 30);
  assert.equal(lnaOutOfBandDb(3800e6), 0);
  near(lnaOutOfBandDb(2800e6), 12, 1e-6);
  assert.equal(lnaOutOfBandDb(1e9), 40);
});

test('a pre-filter edit changes loss, stopband and the 4.0-4.2 GHz rejection, and the defaults match PRE_FILTERS', async () => {
  const { preFilterOf } = await import('../src/site/blocks.js');
  for (const k of ['band34', 'band36', 'band40']) for (const f of [3000e6, 3700e6, 3982e6, 4100e6]) near(preFilterOf(k).lossAtDb(f), PRE_FILTERS[k].lossAtDb(f));
  near(preFilterOf('band40', { rejectionDb: 30 }).lossAtDb(3980e6), 30);
  near(preFilterOf('band40', { lossDb: 1.5 }).lossAtDb(4100e6), 1.5);
  near(preFilterOf('band34', { stopDb: 20 }).lossAtDb(2800e6), 20.3);
  assert.equal(preFilterOf('none', { lossDb: 5 }).lossAtDb(4100e6), 0);
});
