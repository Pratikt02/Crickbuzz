import test from 'node:test';
import assert from 'node:assert/strict';
import { inningsFacts, onlyKnownNumbers } from '../src/domain/summary.js';

test('summary has three highlights and rejects invented numbers', () => {
  const ball = { innings: 1, batter: 'Rohit', bowler: 'Starc', runs: 4, legal: true, extra: null, wicket: false };
  const facts = inningsFacts([ball]);
  assert.equal(facts.highlights.length, 3);
  assert.equal(onlyKnownNumbers('India made 4 runs.', facts), true);
  assert.equal(onlyKnownNumbers('India made 99 runs.', facts), false);
});
