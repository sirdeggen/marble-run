// node docs/design/verify.mjs  -> checks every stored solution in the real simulator and lints every line of text.
import { readFileSync } from 'node:fs';
import { PUZZLES } from './puzzles.mjs';
import { run, robust } from './sim.mjs';
import { valid } from './place.mjs';
import { allLines, PUZZLE_LINES, CHAPTERS } from './story.mjs';

const sols = JSON.parse(readFileSync(new URL('./solutions.json', import.meta.url), 'utf8'));
const wide = { dxs: [-0.06, -0.03, 0, 0.03, 0.06], vxs: [-0.12, -0.06, 0, 0.06, 0.12] }; // spawn x +-0.06 u, speed +-0.12 u/s
let bad = 0;
const fail = (m) => { bad += 1; console.log('FAIL', m); };
console.log('id | chapter | diff | tray | stored | robust alternatives found');
for (const pz of PUZZLES) {
  const entry = sols[pz.id];
  if (!entry || !entry.solutions.length) { fail(`${pz.id}: no stored solution`); continue; }
  entry.solutions.forEach((sol, i) => {
    if (!valid(pz, sol)) fail(`${pz.id} #${i}: invalid placement`);
    const r = run(pz, sol, {});
    if (!r.won) fail(`${pz.id} #${i}: does not win`);
    if (!robust(pz, sol, wide).ok) fail(`${pz.id} #${i}: not robust to jitter`);
    for (const p of sol) if (!(p.kind in pz.tray)) fail(`${pz.id} #${i}: ${p.kind} not in tray`);
    for (const k of pz.uses || []) if (!sol.some((p) => p.kind === k)) fail(`${pz.id} #${i}: should use ${k}`);
    { const ev = run(pz, sol, {}).events; for (const m of pz.must || []) if (!ev.some((e) => e.type === m)) fail(`${pz.id} #${i}: must show a ${m}`); }
    const used = {}; sol.forEach((p) => { used[p.kind] = (used[p.kind] || 0) + 1; });
    for (const [k, n] of Object.entries(used)) if (n > pz.tray[k]) fail(`${pz.id} #${i}: too many ${k}`);
  });
  const empty = run(pz, [], {});
  if (empty.won) fail(`${pz.id}: wins with nothing placed`);
  console.log(`${pz.id} | ${pz.chapter} | ${pz.diff} | ${JSON.stringify(pz.tray)} | ${entry.solutions.map((s) => s.length + ' pcs').join(', ')} | ${entry.found}`);
}
// text lint
const WHO = new Set(['narrator', 'audrey']);
for (const l of allLines()) {
  const words = l.text.trim().split(/\s+/).length;
  if (words > 12) fail(`line ${l.id} has ${words} words: ${l.text}`);
  if (!WHO.has(l.who)) fail(`line ${l.id}: unknown speaker ${l.who}`);
  if (/!/.test(l.text)) fail(`line ${l.id}: exclamation mark`);
}
for (const pz of PUZZLES) if (!PUZZLE_LINES[pz.id]) fail(`${pz.id}: no lines`);
for (const pz of PUZZLES) {
  const tender = [2, 4, 5].includes(pz.chapter);
  for (const t of pz.targets) if ((t.vmax < 90) !== tender) fail(`${pz.id}: ${t.id} should be ${tender ? 'tender' : 'hardy'} in chapter ${pz.chapter}`);
}
if (PUZZLES.length < 12 || new Set(PUZZLES.map((p) => p.chapter)).size < 4) fail('need 12 puzzles in 4 chapters');
console.log(bad ? `VERIFY FAIL (${bad})` : `VERIFY OK: ${PUZZLES.length} puzzles, ${CHAPTERS.length} chapters, ${allLines().length} lines`);
process.exit(bad ? 1 : 0);
