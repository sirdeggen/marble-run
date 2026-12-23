// Game rules that need no screen: the basket, snapping and nudging, undo, the hint ladder, guess stones, curls, the pause counter.
import { PUZZLES } from './data/puzzles.js';
import SOLS from './data/solutions.js';
import { PUZZLE_LINES } from './data/story.js';
import { valid } from './place.js';
import { pieceSegs } from './sim.js';
import { FREE_FIELD, FREE_LIMITS } from './save.js';

export const STRAIGHT = ['leaf', 'longleaf', 'moss', 'cap'];
export const TURNABLE = [...STRAIGHT];
export const SWAPPABLE = ['seesaw', 'wheel'];
export const PIECE_NAMES = { leaf: 'Leaf', longleaf: 'Long leaf', moss: 'Moss branch', cap: 'Springy leaf', bowl: 'Dew cup', seesaw: 'Cradle log', wheel: 'Water wheel', dew: 'Dew leaf', seedling: 'Seedling' };
export const FREE_ORDER = ['leaf', 'longleaf', 'moss', 'cap', 'bowl', 'seesaw', 'wheel', 'dew', 'seedling'];
export const FREE_ALL_LIMITS = { ...FREE_LIMITS, dew: 3, seedling: 3 };
export const puzzleAt = (i) => PUZZLES[i] || null;
export const indexOfPuzzle = (id) => PUZZLES.findIndex((p) => p.id === id);
export const snap = (v) => Math.round(v * 2) / 2;

/** The id of the sleeper(s) a puzzle wakes, in drawing order. */
export const sleepersOf = (puzzle) => puzzle.targets.map((t) => t.id);

export function chapterEnd(puzzle) {
  const i = indexOfPuzzle(puzzle.id);
  return i === PUZZLES.length - 1 || PUZZLES[i + 1].chapter !== puzzle.chapter;
}

/** What opens after the success scene of `puzzle`: the next puzzle, a resting scene, or the ending. */
export function afterSuccess(puzzle) {
  const i = indexOfPuzzle(puzzle.id);
  if (i === PUZZLES.length - 1) return { kind: 'ending' };
  if (chapterEnd(puzzle)) return { kind: 'rest', chapter: puzzle.chapter, next: PUZZLES[i + 1].id };
  return { kind: 'puzzle', id: PUZZLES[i + 1].id };
}

/** The first puzzle not yet woken (or the last one when all are). */
export function frontier(woken) {
  return (PUZZLES.find((p) => !woken[p.id]) || PUZZLES.at(-1)).id;
}

/** Puzzles she has met: the woken ones and the one she is on. */
export function met(save) {
  const on = save.story.puzzle;
  return PUZZLES.filter((p) => save.woken[p.id] || p.id === on || p.id === frontier(save.woken));
}

/** Tray of a puzzle as a list [{kind, count}] in display order. */
export function trayOf(puzzle) {
  const order = ['leaf', 'longleaf', 'moss', 'cap', 'bowl', 'seesaw', 'wheel'];
  return order.filter((k) => puzzle.tray[k]).map((k) => ({ kind: k, count: puzzle.tray[k] }));
}

export function leftInTray(puzzle, placed, kind) {
  return (puzzle.tray[kind] || 0) - placed.filter((p) => p.kind === kind).length;
}

export function newId(placed) {
  let n = placed.length;
  const ids = new Set(placed.map((p) => p.id));
  while (ids.has(`p${n}`)) n += 1;
  return `p${n}`;
}

/** A fresh piece in its default state: straight a = 0, log rest 'R', wheel dir 'R'. */
export function makePiece(placed, kind, x, y) {
  const p = { id: newId(placed), kind, x: snap(x), y: snap(y) };
  if (STRAIGHT.includes(kind)) p.a = 0;
  if (kind === 'seesaw') p.rest = 'R';
  if (kind === 'wheel') p.dir = 'R';
  return p;
}

/**
 * The nearest legal spot for `cand` within 0.75 units (grid 0.5), or null. `others` are the other placed pieces.
 * Returns { piece, moved } where moved says the piece was nudged.
 */
export function nudge(field, others, cand) {
  const ok = (p) => valid(field, [...others, p]);
  if (ok(cand)) return { piece: cand, moved: false };
  const tries = [];
  for (let dx = -1.5; dx <= 1.5; dx += 0.5) for (let dy = -1.5; dy <= 1.5; dy += 0.5) {
    const d = Math.hypot(dx, dy);
    if (d > 0 && d <= 0.75) tries.push([d, dx, dy]);
  }
  tries.sort((a, b) => a[0] - b[0]);
  for (const [, dx, dy] of tries) {
    const p = { ...cand, x: cand.x + dx, y: cand.y + dy };
    if (ok(p)) return { piece: p, moved: true };
  }
  return null;
}

/** Turn by 15 degree steps within -60..60. Returns the new piece (or the same if it cannot turn). */
export function turned(p, steps) {
  if (!TURNABLE.includes(p.kind)) return p;
  const a = Math.max(-60, Math.min(60, (p.a || 0) + 15 * steps));
  return { ...p, a };
}

export function swapped(p) {
  if (p.kind === 'seesaw') return { ...p, rest: p.rest === 'L' ? 'R' : 'L' };
  if (p.kind === 'wheel') return { ...p, dir: p.dir === 'L' ? 'R' : 'L' };
  return p;
}

// ---- undo ---------------------------------------------------------------------------------------------------------

export function createUndo(limit = 40) {
  const stack = [];
  return {
    /** Remember the placement as it was before a change. */
    push(before) { stack.push(JSON.parse(JSON.stringify(before))); if (stack.length > limit) stack.shift(); },
    pop() { return stack.pop() || null; },
    get size() { return stack.length; },
    clear() { stack.length = 0; },
  };
}

// ---- the hint ladder ------------------------------------------------------------------------------------------------

export const solutionOf = (id) => (SOLS[id]?.solutions[0] || []).map((p) => ({ ...p }));

function sameKind(a, b) {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'seesaw') return (a.rest || 'R') === (b.rest || 'R');
  if (a.kind === 'wheel') return (a.dir || 'R') === (b.dir || 'R');
  return true;
}

/** A placed piece counts as matched if one of the same kind is within 0.5 units and 15 degrees (or the same side or spin). */
export function matches(placed, want) {
  return placed.some((p) => sameKind(p, want) && Math.hypot(p.x - want.x, p.y - want.y) <= 0.5 + 1e-9 && Math.abs((p.a || 0) - (want.a || 0)) <= 15);
}

/** Which kind of piece each puzzle's first hint line talks about (the ring goes on that piece). Others use the first stored piece. */
export const HINT1_KIND = { softly: 'moss', springy: 'cap', 'double-bounce': 'cap', 'throw-far': 'seesaw', 'one-scoop': 'wheel', 'up-and-down': 'wheel', 'the-bank': 'leaf' };

/** True when the layout holds every kind of piece the puzzle exists to teach (puzzle.uses). */
export const usesIdea = (puzzle, placed) => (puzzle?.uses || []).every((k) => placed.some((p) => p.kind === k));

/** Level 1: the centre of the piece the hint line is about. Level 2: the first stored piece not matched yet. Level 3: the whole list. */
export function hintFor(puzzleId, placed, level) {
  const sol = solutionOf(puzzleId);
  if (!sol.length) return null;
  const kind = HINT1_KIND[puzzleId];
  const first = (kind && sol.find((q) => q.kind === kind)) || sol[0];
  if (level <= 1) return { level: 1, at: { x: first.x, y: first.y }, line: 'g-hint-1', piece: first };
  if (level === 2) {
    // the piece the first hint rang is shown first; once it is placed, the first one not matched yet
    if (!matches(placed, first)) return { level: 2, piece: first, at: { x: first.x, y: first.y }, line: 'g-hint-2' };
    const used = [];
    let want = null;
    for (const s of sol) {
      const i = placed.findIndex((p, k) => !used.includes(k) && matches([p], s));
      if (i >= 0) used.push(i);
      else { want = s; break; }
    }
    want = want || sol[0];
    return { level: 2, piece: want, at: { x: want.x, y: want.y }, line: 'g-hint-2' };
  }
  return { level: 3, pieces: sol, line: 'g-hint-3' };
}

export const hint1Line = (id) => PUZZLE_LINES[id]?.hint1 || '';

// ---- guessing, curls, pauses ---------------------------------------------------------------------------------------

/** Stone 1..10 under board x. */
export function guessStone(x) {
  return Math.max(1, Math.min(10, Math.floor(x) + 1));
}

/** Record a splash: the plant is curled (saved only for a plant she had already woken). */
export function curlAfterSplash(save, puzzleId, plantId) {
  const w = save.woken[puzzleId];
  if (!w) return;
  w.curl = 1;
  w.plants = { ...(w.plants || {}), [plantId]: 1 };
}

/** A gentle drink mends the plant. Returns true if there was a curl to mend. */
export function mendAfterDrink(save, puzzleId, plantId, wasCurled) {
  const w = save.woken[puzzleId];
  if (w) {
    if (w.plants) { w.plants[plantId] = 0; w.curl = Object.values(w.plants).some((v) => v) ? 1 : 0; if (!w.curl) delete w.plants; } else w.curl = 0;
  }
  return wasCurled;
}

export function isCurled(save, puzzleId, plantId) {
  const w = save.woken[puzzleId];
  if (!w || !w.curl) return false;
  return w.plants ? w.plants[plantId] === 1 : true;
}

/** The natural pause: a resting scene is shown for the third time in a sitting, once. */
export function createPause() {
  let n = 0;
  let given = false;
  return {
    /** Call when a resting scene appears: true when it is the pause. */
    rest() { n += 1; if (n >= 3 && !given) { given = true; return true; } return false; },
    get count() { return n; },
  };
}

/** The pseudo puzzle that the simulator and the placement rules use in free play. */
export function freeField(slot) {
  if (!slot) return { ...FREE_FIELD, id: 'free' };
  return {
    id: 'free',
    sources: slot.dews.map((d) => ({ x: d.x, y: d.y, drops: d.drops, mass: d.mass, gap: 0.8 })),
    targets: slot.seedlings.map((s, i) => ({ id: `s${i}`, x: s.x, y: s.y, w: 0.6, vmax: s.vmax })),
    fixed: [],
    tray: FREE_ALL_LIMITS,
  };
}

/** Everything a piece sweeps: its segments (a log and a wheel give their own footprint through place.js). */
export const segmentsOf = (p) => pieceSegs(p);

/** Distance from board point (x, y) to a placed piece's body, for picking it up. */
export function distanceTo(p, x, y) {
  const r = (a) => (a * Math.PI) / 180;
  if (p.kind === 'seesaw') return Math.max(0, Math.hypot(x - p.x, (y - p.y) * 1.2) - 1.1) * (Math.abs(x - p.x) < 1.6 ? 0.5 : 1);
  if (p.kind === 'wheel') return Math.max(0, Math.hypot(x - p.x, y - p.y) - 0.7);
  const segs = pieceSegs(p);
  let best = 1e9;
  for (const s of segs) {
    const dx = s.x2 - s.x1;
    const dy = s.y2 - s.y1;
    const l2 = dx * dx + dy * dy || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / l2));
    // the body hangs a little under the collision line
    best = Math.min(best, Math.hypot(x - (s.x1 + t * dx), y - 0.15 - (s.y1 + t * dy)));
  }
  return best;
}

export { PUZZLES };
