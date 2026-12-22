// node measure.mjs  -> measure.json: how open each puzzle is, measured instead of asserted.
//  random: share of random valid layouts (tray pieces anywhere on the 0.5 grid, turns by 15) that win
//  near:   share of one-step neighbours of stored solution 1 (a piece moved 0.5 up/down/left/right, turned 15 either way, or swapped) that still win
//  ablation: layouts found by hill climbing when a piece kind is taken out of the tray (0 means the idea is needed)
import { readFileSync, writeFileSync } from 'node:fs';
import { PUZZLES } from './puzzles.mjs';
import { run } from './sim.mjs';
import { valid } from './place.mjs';
import { sample, climb } from './search.mjs';
const sols = JSON.parse(readFileSync(new URL('./solutions.json', import.meta.url), 'utf8'));
const only = process.argv[2];
let out = {}; try { out = JSON.parse(readFileSync(new URL('./measure.json', import.meta.url), 'utf8')); } catch { /* first run */ }
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
for (const pz of PUZZLES) {
  if (only && pz.id !== only) continue;
  const rand = rng(99);
  let valids = 0; let wins = 0;
  for (let i = 0; i < 12000; i += 1) { const p = sample(pz, rand); if (!valid(pz, p)) continue; valids += 1; if (run(pz, p, {}).won) wins += 1; }
  const sol = sols[pz.id].solutions[0];
  let nv = 0; let nw = 0;
  const tweak = (fn) => { const next = sol.map((p) => ({ ...p })); fn(next); if (!valid(pz, next)) return; nv += 1; if (run(pz, next, {}).won) nw += 1; };
  sol.forEach((p, i) => {
    for (const [dx, dy] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) tweak((n) => { n[i].x += dx; n[i].y += dy; });
    if (p.a !== undefined) for (const da of [15, -15]) tweak((n) => { n[i].a = Math.max(-60, Math.min(60, n[i].a + da)); });
    if (p.rest) tweak((n) => { n[i].rest = n[i].rest === 'L' ? 'R' : 'L'; });
    if (p.dir) tweak((n) => { n[i].dir = n[i].dir === 'L' ? 'R' : 'L'; });
  });
  const ablation = {};
  for (const kind of pz.uses || []) {
    const q = { ...pz, tray: { ...pz.tray } }; delete q.tray[kind];
    ablation[kind] = climb(q, { restarts: 70, steps: 300, seed: 5 }).length;
  }
  if (pz.id === 'heavy-enough') { const q = { ...pz, sources: [{ ...pz.sources[0], drops: 1 }] }; ablation['one small drop'] = climb(q, { restarts: 70, steps: 300, seed: 5 }).length; }
  out[pz.id] = { randomPct: +(100 * wins / Math.max(1, valids)).toFixed(2), validSampled: valids, nearPct: nv ? +(100 * nw / nv).toFixed(0) : null, nearN: nv, ablation };
  writeFileSync(new URL('./measure.json', import.meta.url), JSON.stringify(out, null, 1));
  console.log(pz.id, JSON.stringify(out[pz.id]));
}
