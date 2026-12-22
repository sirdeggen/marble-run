import assert from 'node:assert/strict';
import test from 'node:test';
import { inside, valid } from '../src/games/marble-run/place.js';
import { PUZZLES } from '../src/games/marble-run/data/puzzles.js';
import SOLS from '../src/games/marble-run/data/solutions.js';

const byId = (id) => PUZZLES.find((p) => p.id === id);

test('stored solutions are valid placements; empty is valid', () => {
  for (const pz of PUZZLES) {
    assert.ok(valid(pz, []));
    for (const s of SOLS[pz.id].solutions) assert.ok(valid(pz, s), pz.id);
  }
});

test('pieces may not rest off the board, on scenery or on each other', () => {
  const pz = byId('over-the-root');
  assert.ok(!valid(pz, [{ id: 'a', kind: 'leaf', x: 0.2, y: 3, a: 0 }]));
  assert.ok(!inside({ kind: 'leaf', x: 5, y: 7.6, a: 0 }));
  assert.ok(!valid(pz, [{ id: 'a', kind: 'leaf', x: 4.6, y: 5, a: 0 }]), 'across the root');
  assert.ok(!valid(pz, [{ id: 'a', kind: 'leaf', x: 2, y: 3, a: 0 }, { id: 'b', kind: 'leaf', x: 2.5, y: 3.05, a: 0 }]));
  assert.ok(valid(pz, [{ id: 'a', kind: 'leaf', x: 2, y: 3, a: 0 }, { id: 'b', kind: 'leaf', x: 2, y: 4.5, a: 0 }]));
});
