// Random search for working layouts. Positions snap to 0.5, angles to 15 degrees.
import { run, robust } from './sim.mjs';
import { valid } from './place.mjs';

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export function sample(puzzle, rand) {
  const placed = [];
  let n = 0;
  for (const [kind, count] of Object.entries(puzzle.tray)) {
    for (let i = 0; i < count; i += 1) {
      const x = Math.round((0.5 + rand() * 9) * 2) / 2;
      const y = Math.round((0.5 + rand() * 6.5) * 2) / 2;
      const base = { id: `p${n++}`, kind, x, y };
      if (kind === 'seesaw') base.rest = rand() < 0.5 ? 'L' : 'R';
      else if (kind === 'wheel') base.dir = rand() < 0.5 ? 'L' : 'R';
      else if (kind !== 'bowl') base.a = (Math.floor(rand() * 9) - 4) * 15;
      placed.push(base);
    }
  }
  return placed;
}

export function find(puzzle, { tries = 20000, seed = 1, want = 5, check = robust, pieces = null } = {}) {
  const rand = rng(seed);
  const found = [];
  let valids = 0;
  for (let i = 0; i < tries && found.length < want; i += 1) {
    const placed = pieces ? pieces(rand) : sample(puzzle, rand);
    if (!valid(puzzle, placed)) continue;
    valids += 1;
    const r = run(puzzle, placed, {});
    if (!r.won) continue;
    if (check(puzzle, placed).ok) found.push(placed);
  }
  return { found, valids };
}

/** Hill climbing for puzzles with several pieces: mutate one piece at a time, keep better scores. */
export function score(puzzle, placed) {
  const r = run(puzzle, placed, { trace: true });
  let s = 0;
  for (const t of r.targets) {
    s += 10 * Math.min(1, t.drunk / t.need);
    if (!t.done) {
      let best = 99;
      for (const f of r.frames) for (const d of f.drops) best = Math.min(best, Math.hypot(d[0] - t.x, d[1] - t.y));
      s += Math.max(0, 5 - best) * 0.5;
    }
  }
  for (const e of r.events) if (e.type === 'splash') s -= 0.2;
  return { s, r };
}

export function climb(puzzle, { restarts = 40, steps = 300, seed = 1, robustCheck = robust } = {}) {
  const rand = rng(seed);
  const found = [];
  for (let k = 0; k < restarts; k += 1) {
    let cur = null;
    for (let i = 0; i < 200 && !cur; i += 1) { const p = sample(puzzle, rand); if (valid(puzzle, p)) cur = p; }
    if (!cur) continue;
    let best = score(puzzle, cur).s;
    for (let i = 0; i < steps; i += 1) {
      if (best >= 10 * puzzle.targets.length) break;
      const next = cur.map((p) => ({ ...p }));
      const p = next[Math.floor(rand() * next.length)];
      const m = rand();
      if (m < 0.5) { p.x = Math.round((p.x + (rand() - 0.5) * 3) * 2) / 2; p.y = Math.round((p.y + (rand() - 0.5) * 3) * 2) / 2; }
      else if (p.a !== undefined) p.a = Math.max(-60, Math.min(60, p.a + (Math.floor(rand() * 5) - 2) * 15));
      else if (p.rest) p.rest = p.rest === 'L' ? 'R' : 'L';
      else if (p.dir) p.dir = p.dir === 'L' ? 'R' : 'L';
      if (!valid(puzzle, next)) continue;
      const sc = score(puzzle, next).s;
      if (sc >= best) { best = sc; cur = next; }
    }
    if (run(puzzle, cur, {}).won && robustCheck(puzzle, cur).ok) found.push(cur);
  }
  return found;
}

/** Remove every piece that the win does not need. */
export function prune(puzzle, placed, check = robust) {
  let cur = placed;
  for (let i = 0; i < cur.length; ) {
    const next = cur.filter((_, j) => j !== i);
    if (next.length < cur.length && run(puzzle, next, {}).won && check(puzzle, next).ok) cur = next;
    else i += 1;
  }
  return cur;
}

export const signature = (placed) => placed.map((p) => `${p.kind}@${p.x},${p.y},${p.a ?? p.rest ?? p.dir ?? ''}`).sort().join(' ');
