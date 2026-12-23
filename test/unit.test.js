import test from 'node:test';
import assert from 'node:assert/strict';

import { bucketOf, points, score } from '../src/domain/cricket.js';

function createBall(overrides = {}) {
  return {
    batter: 'Rohit',
    bowler: 'Starc',
    runs: 0,
    legal: true,
    extra: null,
    wicket: false,
    ...overrides,
  };
}

test('wides add runs but not overs', () => {
  const scorecard = score([
    createBall({ runs: 4 }),
    createBall({ runs: 1, extra: 'wd', legal: false }),
  ]);

  assert.deepEqual(
    [
      scorecard.runs,
      scorecard.overs,
      scorecard.batters.Rohit.runs,
      scorecard.batters.Rohit.balls,
    ],
    [5, '0.1', 4, 1],
  );
});

test('buckets and points', () => {
  assert.equal(bucketOf(6), '6-10');
  assert.equal(points('0-5', '0-5'), 10);
  assert.equal(points('0-5', '6-10'), 3);
  assert.equal(points('0-5', '11+'), 0);
});
