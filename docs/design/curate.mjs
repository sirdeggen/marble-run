// node curate.mjs <puzzle-id> [restarts] [steps] [seeds]  -> merges into solutions.json
// Finds layouts by hill climbing, removes unneeded pieces, keeps those that win under wide jitter,
// and stores the two most different ones (plus how many distinct ones the search met).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { PUZZLES } from './puzzles.mjs';
import { climb, prune, signature } from './search.mjs';
import { run, robust } from './sim.mjs';
const FILE = new URL('./solutions.json', import.meta.url);
const [id, restarts = 120, steps = 500, seeds = 2] = process.argv.slice(2);
const pz = PUZZLES.find((p) => p.id === id);
const wide = { dxs: [-0.06, -0.03, 0, 0.03, 0.06], vxs: [-0.12, -0.06, 0, 0.06, 0.12] }; // spawn x +-0.06 u, speed +-0.12 u/s
const pool = new Map();
// a stored solution must use the pieces the puzzle is about, and arrive with a margin under the gentle limit
const gentle = (p) => { const r = run(pz, p, {}); return r.won && r.events.every((e) => e.type !== 'drink' || e.speed <= 0.92 * (pz.targets.find((t) => t.id === e.target)?.vmax ?? 99)); };
const mustOk = (p) => { const ev = run(pz, p, {}).events; return (pz.must || []).every((m) => ev.some((e) => e.type === m)); };
const usesOk = (p) => (pz.uses || []).every((k) => p.some((q) => q.kind === k));
for (let s = 1; s <= +seeds; s += 1) {
  for (const sol of climb(pz, { restarts: +restarts, steps: +steps, seed: s * 17 })) {
    const p = prune(pz, sol);
    if (usesOk(p) && mustOk(p) && gentle(p) && robust(pz, p, wide).ok) pool.set(signature(p), p);
  }
}
const list = [...pool.values()].map((p) => p.map(({ id: _i, ...r }, i) => ({ id: `p${i}`, ...r })));
const dist = (a, b) => { const ka = [...a].sort((x, y) => x.kind.localeCompare(y.kind)); const kb = [...b].sort((x, y) => x.kind.localeCompare(y.kind)); if (ka.length !== kb.length) return 50; return ka.reduce((s, p, i) => s + (p.kind === kb[i].kind ? Math.hypot(p.x - kb[i].x, p.y - kb[i].y) + Math.abs((p.a || 0) - (kb[i].a || 0)) / 30 : 9), 0); };
list.sort((a, b) => a.length - b.length); // the first stored solution is the shortest one
const first = list[0];
const second = first ? list.slice(1).sort((a, b) => dist(b, first) - dist(a, first))[0] : null;
const db = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
db[id] = { found: list.length, solutions: [first, second].filter(Boolean) };
writeFileSync(FILE, JSON.stringify(db, null, 1));
console.log(id, 'robust distinct', list.length, 'stored', db[id].solutions.length);
