// The shared sweep over the text the page can show. Later tasks add the Learn steps and the tickets' own text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { learnerTextFaults } from '../../lib/learner-text.js';
import { MODCODS } from '../../lib/modcods.js';
import { bestModcod, CHECK_IDS, faultsOf, isInverted, modemState, ticketVerdict, TICKETS } from '../src/model.js';

function clean(t, at) {
  assert.equal(typeof t, 'string', at);
  assert.deepEqual(learnerTextFaults(t), [], `${at}: ${t}`);
  assert.ok(t.length <= 600, `${at}: ${t.length} characters`);
  assert.doesNotMatch(t, /NaN|undefined|Infinity|–/, `${at}: ${t}`);
}

function cleanLearn(t, at) {
  clean(t, at);
  assert.doesNotMatch(t, /\b(it|its|they)\b/i, `${at}: ${t}`);
}

test('the sweep helpers throw where they should', () => {
  for (const t of [null, undefined, 'A semicolon; here.', 'Margin –', 'NaN dB', 'undefined', 'Infinity', 'x'.repeat(601), 'The noise is high.']) assert.throws(() => clean(t, 'sample'), String(t));
  clean('x'.repeat(600), 'sample');
  clean('It reads 6.5 dB.', 'sample');
  cleanLearn('The Modem box reads Locked.', 'sample');
  for (const t of ['It reads 6.5 dB.', 'The carrier and its level.', 'They lock.', 'A semicolon; here.']) assert.throws(() => cleanLearn(t, 'sample'), t);
});

// Every cleared value a fault can hold: never cleared, cleared with no diagnosis, or cleared under each check.
const CLEARED_VALUES = [undefined, '', ...CHECK_IDS];
const combos = (faults) => faults.reduce((all, f) => all.flatMap((c) => CLEARED_VALUES.map((v) => ({ ...c, [f]: v }))), [{}]);

test('every locked verdict reads clean, and an unlocked modem shows none', () => {
  for (const [k, t] of TICKETS.entries()) {
    const sig = t.signal, fixedCfg = { ...t.start, lnbPower: true, freqMHz: sig.freqMHz, rsMsps: sig.rsMsps, inverted: isInverted(sig.rfMHz, sig.loMHz), modcod: bestModcod(sig.esN0Db, sig.rsMsps) };
    for (const base of [t.start, fixedCfg]) for (const modcod of Object.keys(MODCODS)) for (const cleared of combos(faultsOf(t))) {
      const cfg = { ...base, modcod }, at = `ticket ${k + 1} ${JSON.stringify({ cfg, cleared })}`, { text } = ticketVerdict(t, cfg, cleared);
      if (modemState(cfg, sig).state === 'locked') clean(text, at); else assert.equal(text, null, at);
    }
  }
});
