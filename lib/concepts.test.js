import test from 'node:test';
import assert from 'node:assert/strict';
import { CONCEPTS, checkPath } from './concepts.js';
import { TERMS } from './suite.js';
import { learnerTextFaults } from './learner-text.js';

const C = { f: { name: 'F', def: 'x', floor: true }, a: { name: 'A', def: 'x' }, b: { name: 'B', def: 'x' } };
const s = (where, introduces, uses) => ({ where, introduces, uses });

test('a clean path has no faults', () => {
  assert.deepEqual(checkPath([s('one', ['a'], ['f']), s('two', ['b'], ['a', 'f'])], C), []);
});
test('using a concept before it is introduced fails', () => {
  assert.deepEqual(checkPath([s('one', ['b'], ['a']), s('two', ['a'], [])], C), ['one: uses a before any step introduces it']);
});
test('a step may use what it introduces itself', () => {
  assert.deepEqual(checkPath([s('one', ['a', 'b'], ['a'])], C), []);
});
test('introducing a concept twice, or a floor concept, fails', () => {
  assert.deepEqual(checkPath([s('one', ['a', 'b'], []), s('two', ['a', 'f'], [])], C),
    ['two: introduces a again, first introduced at one', 'two: introduces f, which is known on arrival']);
});
test('an unknown concept id fails and names the step', () => {
  assert.deepEqual(checkPath([s('one', ['a', 'b'], ['nosie-floor'])], C), ['one: unknown concept nosie-floor']);
});
test('a step without both tag lists fails', () => {
  assert.deepEqual(checkPath([s('one', ['a', 'b'], ['f']), { where: 'two', introduces: [] }], C), ['two: needs introduces and uses lists']);
});
test('a concept nobody introduces fails', () => {
  assert.deepEqual(checkPath([s('one', ['a'], [])], C), ['b: never introduced']);
});
test('the floor is listed and every concept is well formed', () => {
  for (const id of ['frequency', 'power-db', 'signal', 'noise', 'satellite-relay']) assert.equal(CONCEPTS[id]?.floor, true, id);
  for (const [id, c] of Object.entries(CONCEPTS)) {
    assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/, id);
    assert.ok(c.name && c.def, id);
    if (c.term) assert.equal(c.def, TERMS[c.term], `${id} definition comes from the glossary`);
    else {
      assert.deepEqual(learnerTextFaults(c.def), [], id);
      assert.ok(!Object.keys(TERMS).some((t) => t.toLowerCase() === c.name.toLowerCase()), `${id} matches a glossary term, so use fromTerm`);
    }
  }
});
