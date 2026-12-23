import assert from 'node:assert/strict';
import test from 'node:test';
import { PUZZLES } from '../src/games/marble-run/data/puzzles.js';
import SOLS from '../src/games/marble-run/data/solutions.js';
import { CHAPTERS, PUZZLE_LINES, allLines } from '../src/games/marble-run/data/story.js';
import { robust, run } from '../src/games/marble-run/sim.js';
import { valid } from '../src/games/marble-run/place.js';
import { cleanPuzzlePieces } from '../src/games/marble-run/save.js';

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

test('One Scoop at a Time cannot be won without its wheel: the tray holds one leaf, and 40 000 seeded single-leaf layouts never win', () => {
  const pz = PUZZLES.find((p) => p.id === 'one-scoop');
  assert.deepEqual(pz.tray, { wheel: 1, leaf: 1 });
  // the layout one critic found with two leaves does not fit the tray any more
  assert.equal(cleanPuzzlePieces([{ id: 'a', kind: 'leaf', x: 6.5, y: 6.5, a: 0 }, { id: 'b', kind: 'leaf', x: 4, y: 5.5, a: 15 }], pz).length, 1, 'a second leaf is not in the tray');
  let seed = 4242;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const angles = [-60, -45, -30, -15, 0, 15, 30, 45, 60];
  let tried = 0;
  for (let i = 0; i < 40000; i += 1) {
    const leaf = { id: 'p0', kind: 'leaf', x: Math.round((0.5 + rnd() * 9) * 2) / 2, y: Math.round((0.5 + rnd() * 6.5) * 2) / 2, a: angles[Math.floor(rnd() * angles.length)] };
    if (!valid(pz, [leaf])) continue;
    tried += 1;
    assert.ok(!run(pz, [leaf], { seconds: 10 }).won, JSON.stringify(leaf));
  }
  assert.ok(tried > 5000);
});

test('the splash is reachable: with one plain leaf near the start, a fast drop frightens the sleeper in chapter 2', () => {
  for (const id of ['softly', 'the-bank', 'long-way-down']) {
    const pz = PUZZLES.find((p) => p.id === id);
    const sx = pz.sources[0].x;
    let tried = 0;
    let splashes = 0;
    for (let x = sx - 1; x <= sx + 3; x += 0.5) {
      for (let y = 1.5; y <= 3.5; y += 0.5) {
        for (const a of [15, 30, 45, 60]) {
          for (const kind of ['leaf', 'longleaf']) {
            if (!(kind in pz.tray)) continue;
            const leaf = [{ id: 'p0', kind, x, y, a }];
            if (!valid(pz, leaf)) continue;
            tried += 1;
            if (run(pz, leaf, {}).events.some((e) => e.type === 'splash')) splashes += 1;
          }
        }
      }
    }
    assert.ok(splashes / tried >= 0.04, `${id}: ${splashes} of ${tried} single-leaf layouts splash`);
  }
});
