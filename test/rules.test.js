import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { PUZZLES } from '../src/games/marble-run/data/puzzles.js';
import { afterSuccess, createPause, createUndo, curlAfterSplash, frontier, guessStone, hintFor, isCurled, makePiece, matches, mendAfterDrink, met, nudge, swapped, turned, usesIdea, HINT1_KIND } from '../src/games/marble-run/rules.js';
import { defaults } from '../src/games/marble-run/save.js';

const pz = (id) => PUZZLES.find((p) => p.id === id);

test('undo walks back place, move, turn, swap and pick up, 40 deep', () => {
  const undo = createUndo();
  let placed = [];
  const log = [];
  const step = (next) => { undo.push(placed); log.push(placed); placed = next; };
  step([makePiece([], 'leaf', 2, 2)]);
  step([{ ...placed[0], x: 3 }]);
  step([turned(placed[0], 2)]);
  step([swapped({ ...placed[0], kind: 'seesaw', rest: 'R' })]);
  step([]);
  for (let i = log.length - 1; i >= 0; i -= 1) assert.deepEqual(undo.pop(), log[i]);
  assert.equal(undo.pop(), null);
  for (let i = 0; i < 50; i += 1) undo.push([{ id: `p${i}` }]);
  assert.equal(undo.size, 40);
});

test('hint ladder: level 1 is the first stored piece, level 2 the first unmatched, level 3 the whole path', () => {
  const sol = hintFor('softly', [], 3).pieces;
  assert.equal(sol.length, 3);
  // 'Try moss near the end of the path': both hints ring the first moss, not the top leaf
  const moss = sol.find((q) => q.kind === 'moss');
  const h1 = hintFor('softly', [], 1);
  assert.deepEqual(h1.at, { x: moss.x, y: moss.y });
  assert.deepEqual(hintFor('softly', [], 2).piece, moss);
  const placed = [{ id: 'a', kind: 'moss', x: moss.x + 0.5, y: moss.y, a: moss.a + 15 }];
  assert.ok(matches(placed, moss));
  assert.deepEqual(hintFor('softly', placed, 2).piece, sol[0]);
  assert.ok(!matches([{ id: 'a', kind: 'leaf', x: sol[0].x + 1, y: sol[0].y, a: sol[0].a }], sol[0]));
  assert.ok(!matches([{ id: 'a', kind: 'leaf', x: sol[0].x, y: sol[0].y, a: sol[0].a + 30 }], sol[0]));
});

test('nudge: a placement 0.1 u from a branch moves out; one with no room within 0.75 u gives null', () => {
  const field = pz('over-the-root');
  const r = nudge(field, [], { id: 'x', kind: 'leaf', x: 3.5, y: 5, a: 0 });
  assert.ok(r && r.moved && r.piece.x < 3.5);
  assert.equal(nudge(field, [], { id: 'x', kind: 'leaf', x: 4.5, y: 5, a: 0 }), null, 'a leaf across the root cannot escape within 0.75');
  assert.deepEqual(nudge(field, [], { id: 'x', kind: 'leaf', x: 2, y: 5, a: 0 }), { piece: { id: 'x', kind: 'leaf', x: 2, y: 5, a: 0 }, moved: false });
});

test('guess stone for x 3.2 is 4; the edges clamp', () => {
  assert.equal(guessStone(3.2), 4);
  assert.equal(guessStone(-1), 1);
  assert.equal(guessStone(12), 10);
});

test('a splash curls a woken plant and a gentle drink mends it', () => {
  const s = defaults();
  s.woken['both-sides'] = { curl: 0 };
  curlAfterSplash(s, 'both-sides', 'ginger');
  assert.ok(isCurled(s, 'both-sides', 'ginger'));
  assert.ok(!isCurled(s, 'both-sides', 'calathea'));
  assert.equal(mendAfterDrink(s, 'both-sides', 'ginger', true), true);
  assert.ok(!isCurled(s, 'both-sides', 'ginger'));
  assert.equal(s.woken['both-sides'].curl, 0);
});

test('the natural pause fires on the third rest of a sitting, once', () => {
  const p = createPause();
  assert.deepEqual([p.rest(), p.rest(), p.rest(), p.rest()], [false, false, true, false]);
});

test('what follows a puzzle: next, a rest after the third of a chapter, the ending after the last', () => {
  assert.deepEqual(afterSuccess(PUZZLES[0]), { kind: 'puzzle', id: 'over-the-root' });
  assert.equal(afterSuccess(PUZZLES[2]).kind, 'rest');
  assert.equal(afterSuccess(PUZZLES[14]).kind, 'ending');
  assert.equal(frontier({ 'first-drop': { curl: 0 } }), 'over-the-root');
  const s = defaults();
  assert.deepEqual(met(s).map((p) => p.id), ['first-drop']);
});

test('no scene is advanced by a timer: app.js has no setTimeout', () => {
  const dir = new URL('../src/games/marble-run/', import.meta.url);
  const src = fs.readFileSync(new URL('app.js', dir), 'utf8');
  assert.ok(!/setTimeout/.test(src), 'app.js must not use setTimeout');
});

test('usesIdea: a layout counts only if it holds every kind the puzzle teaches', () => {
  const p = pz('one-scoop');
  assert.ok(!usesIdea(p, [{ kind: 'leaf' }, { kind: 'leaf' }]));
  assert.ok(usesIdea(p, [{ kind: 'leaf' }, { kind: 'wheel' }]));
  assert.ok(usesIdea(pz('first-drop'), []));
});

test('hint 1 rings the piece its line talks about, for every puzzle, and hint 2 shows that same piece first', () => {
  for (const p of PUZZLES) {
    const h1 = hintFor(p.id, [], 1);
    const kind = HINT1_KIND[p.id];
    if (kind) assert.equal(h1.piece.kind, kind, p.id);
    assert.deepEqual(hintFor(p.id, [], 2).piece, h1.piece, p.id);
  }
});
