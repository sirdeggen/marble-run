import assert from 'node:assert/strict';
import test from 'node:test';
import { PUZZLES } from '../src/games/marble-run/data/puzzles.js';
import SOLS from '../src/games/marble-run/data/solutions.js';
import { CHAPTERS, PUZZLE_LINES, allLines } from '../src/games/marble-run/data/story.js';
import { robust, run } from '../src/games/marble-run/sim.js';
import { valid } from '../src/games/marble-run/place.js';

const wide = { dxs: [-0.06, 0, 0.06], vxs: [-0.12, 0, 0.12] };

test('at least 12 puzzles in at least 4 chapters, ids unique, chapters in order', () => {
  assert.ok(PUZZLES.length >= 12);
  assert.ok(new Set(PUZZLES.map((p) => p.chapter)).size >= 4);
  assert.equal(new Set(PUZZLES.map((p) => p.id)).size, PUZZLES.length);
  for (let i = 1; i < PUZZLES.length; i += 1) assert.ok(PUZZLES[i].chapter >= PUZZLES[i - 1].chapter);
  for (const c of CHAPTERS) {
    const mine = PUZZLES.filter((p) => p.chapter === c.n);
    assert.equal(mine.length, 3, `chapter ${c.n}`);
    assert.ok(mine.at(-1).diff >= mine[0].diff);
  }
});

test('every stored solution is valid, wins, uses only tray pieces and survives spawn jitter; an empty board never wins', () => {
  for (const pz of PUZZLES) {
    const entry = SOLS[pz.id];
    assert.equal(entry.solutions.length, 2, `${pz.id} has two stored solutions`);
    for (const sol of entry.solutions) {
      assert.ok(valid(pz, sol), `${pz.id} valid`);
      assert.ok(run(pz, sol, {}).won, `${pz.id} wins`);
      assert.ok(robust(pz, sol, wide).ok, `${pz.id} robust`);
      const used = {};
      for (const p of sol) { assert.ok(p.kind in pz.tray, `${pz.id} ${p.kind} in tray`); used[p.kind] = (used[p.kind] || 0) + 1; }
      for (const [k, n] of Object.entries(used)) assert.ok(n <= pz.tray[k]);
      for (const m of pz.must || []) assert.ok(run(pz, sol, {}).events.some((e) => e.type === m), `${pz.id} shows ${m}`);
    }
    assert.ok(!run(pz, [], {}).won, `${pz.id} empty`);
  }
});

test('every piece kind of the tray is used somewhere; tender and hardy plants follow the chapters', () => {
  const kinds = new Set();
  for (const pz of PUZZLES) for (const k of Object.keys(pz.tray)) kinds.add(k);
  for (const k of ['leaf', 'longleaf', 'moss', 'cap', 'seesaw', 'wheel']) assert.ok(kinds.has(k), k);
  for (const pz of PUZZLES) {
    const tender = [2, 4, 5].includes(pz.chapter);
    for (const t of pz.targets) assert.equal(t.vmax < 90, tender, `${pz.id}/${t.id}`);
  }
});

test('every puzzle has lines; every line has at most 12 words, a known speaker, no exclamation mark', () => {
  for (const pz of PUZZLES) assert.ok(PUZZLE_LINES[pz.id], pz.id);
  for (const l of allLines()) {
    assert.ok(l.text.trim().split(/\s+/).length <= 12, l.id);
    assert.ok(['narrator', 'audrey'].includes(l.who), l.id);
    assert.ok(!/!/.test(l.text), l.id);
  }
});
