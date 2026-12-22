// node docs/design/make-doc.mjs  -> writes docs/DESIGN.md from parts/*.md and the verified data files.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { PUZZLES } from './puzzles.mjs';
import { PROLOGUE, CHAPTERS, ENDING, PUZZLE_LINES, GENERIC } from './story.mjs';
import { run } from './sim.mjs';

const sols = JSON.parse(readFileSync(new URL('./solutions.json', import.meta.url), 'utf8'));
const part = (f) => readFileSync(new URL(`./parts/${f}`, import.meta.url), 'utf8');
const esc = (s) => String(s).replace(/\|/g, '\\|');

const meas = (() => { try { return JSON.parse(readFileSync(new URL('./measure.json', import.meta.url), 'utf8')); } catch { return {}; } })();
const n = (id) => sols[id].found;
const lim = (id) => PUZZLES.find((p) => p.id === id).targets.map((t) => t.vmax).filter((v) => v < 90)[0];
const COMMENT = {
  'first-drop': () => `A four-year-old can do it: one leaf, ${n('first-drop')} different layouts work. The sleeper is hardy. The only thing to learn is "put the leaf under the drop and tilt it toward the plant".`,
  'over-the-root': () => `Two leaves. The drop must leave a leaf end above the top of the root (y 3.4) and fly over. Learn: a drop leaving a slide keeps going. ${n('over-the-root')} robust layouts were met: it asks her to look.`,
  'both-sides': () => `Two sources (the second falls 1.2 s later), two leaves, a spare long leaf. Each leaf must slope away from the trunk. Learn: one thing at a time, then two. ${n('both-sides')} layouts met.`,
  'softly': () => `The first tender plant (limit ${lim('softly')} u/s). A free fall arrives at 7 u/s, so a drop straight from a leaf splashes and she sees the long streak and the flinch. Moss (landing on it takes most of the speed away) solves it; every stored layout uses moss. ${n('softly')} layouts met with the safety margin of section 4.1.`,
  'the-bank': () => `The tender sleeper (limit ${lim('the-bank')}) sits high on a ledge, so the water must come down and across softly. Learn: slow the drop on the way, not only at the end. ${n('the-bank')} layouts met, all using moss.`,
  'long-way-down': () => `A mound blocks the way low down, the sleeper is far away and tender (limit ${lim('long-way-down')}). Speed to clear the mound, then slow. Three or four pieces: she plans a path with two jobs. ${n('long-way-down')} layouts met.`,
  'the-jump': () => `Hardy sleeper, guess first. The source is low, on a cliff; the leaf must throw the drop across the gap. One long leaf at about 15 degrees works alone; combinations with a second leaf also work. Learn: a longer, steeper slide throws farther. ${n('the-jump')} layouts met.`,
  'springy': () => `The springy leaf bounces; its tilt aims the bounce over the wall. Every stored layout uses it. Guess first. ${n('springy')} layouts met.`,
  'double-bounce': () => `The orchid perch is high. One bounce cannot reach, so two springy leaves and a feeder leaf are used; each bounce loses a little height (e = 0.72), which she can see. Guess first. ${n('double-bounce')} layouts met.`,
  'tip-the-log': () => `The first lever, with a tender sleeper (limit ${lim('tip-the-log')}). The drop is a big drop (mass 2); landing it on the log\u2019s high end (the left end, x about 2.6 to 3.3) tips the log and the bead in the cradle is thrown up and across to the staghorn. One leaf each. Learn: a weight far from the middle pushes harder. ${n('tip-the-log')} layouts met.`,
  'heavy-enough': () => `Two small drops (mass 1 each) 0.5 s apart. One small drop does not tip the log; two that join into one do (every stored layout shows a tip, and \`measure.mjs\` runs the puzzle with a single drop to prove it). Moss makes the first wait for the second. Learn: two drops join. ${n('heavy-enough')} layouts met.`,
  'throw-far': () => `She places the log herself (the bead goes with it), so she chooses where the throw starts. A throw alone rises about 1.6 units and goes about 1.7 across, but the orchid is high and far (x 8.4, y 3.4) and tender (limit ${lim('throw-far')}): the log must sit high, the big drop must fall on its high end, and a catching leaf carries the bead the rest of the way, softly. ${n('throw-far')} layouts met.`,
  'one-scoop': () => `The first wheel. The moth orchid is tender (limit ${lim('one-scoop')} u/s) and a free fall arrives at 7; the wheel hands the drop on at 2.4 to 3.0 u/s. The wheel must sit with a scoop under the arriving drop (0.3 to 0.4 u off centre), not under an axle tip. Every stored layout uses the wheel. ${n('one-scoop')} layouts met.`,
  'up-and-down': () => `The log is fixed. The wheel hangs under the dew leaf and carries the big drop gently onto the log\u2019s high end (the stored layouts put it at the top left, x 1.5); the log tips and throws the bead; one leaf catches the bead and brings it to the tender maidenhair (limit ${lim('up-and-down')}). Two jobs, two tools. ${n('up-and-down')} layouts met.`,
  'great-kapok': () => `Two sources, two sleepers, one tray with exactly one leaf, one moss and one wheel, so every piece has a job. Left: a big drop must tip the log so the bead reaches the vanilla orchid (the leaf feeds the log). Right: two small drops (0.5 s apart) must arrive as one gulp of mass 2 at the great kapok, softly (limit ${lim('great-kapok')}): the wheel catches them high on the right so they join in a scoop, then the moss lets them down. It was built by hand from verified halves (blind search did not find it); ${n('great-kapok')} layouts are verified.`,
};

function fmtPiece(p) {
  if (p.kind === 'seesaw') return `log (${p.x}, ${p.y}) bead side ${p.rest}`;
  if (p.kind === 'wheel') return `wheel (${p.x}, ${p.y}) spin ${p.dir}`;
  if (p.kind === 'bowl') return `bowl (${p.x}, ${p.y})`;
  return `${p.kind} (${p.x}, ${p.y}) turn ${p.a}`;
}
const fmtFixed = (f) => f.type === 'seg' ? `${f.mat || 'wood'} \`${f.id}\` (${f.x1}, ${f.y1}) to (${f.x2}, ${f.y2})` : f.type === 'seesaw' ? `cradle log \`${f.id}\` at (${f.x}, ${f.y}), bead side ${f.rest}` : f.type === 'bowl' ? `dew cup at (${f.x}, ${f.y})` : JSON.stringify(f);

function puzzleSection() {
  let o = `## 4. The puzzles

Fifteen designed puzzles in five chapters. The data is in \`docs/design/puzzles.mjs\` and \`docs/design/solutions.json\`; the tables below are generated from them by \`make-doc.mjs\`, never retyped. Every stored solution was run in the reference simulator (\`sim.mjs\`) at the real step and passes with the spawn x moved by up to 0.06 units and its sideways speed by up to 0.12 u/s (a guard against floating-point differences between V8 and JavaScriptCore). An empty board never wins. Run \`node docs/design/verify.mjs\`.

### 4.1 Reading the data

* Board units (section 3.1), y down. Sleepers sit with their mouth line at \`y\` (soil sleepers at 7.3). A sleeper \`w\` is its half width; \`vmax\` its gentleness limit in u/s (99 means none); \`need\` the mass it must drink (default 1); \`minMass\` the least mass of a single gulp.
* Sources: \`drops\` beads fall, \`gap\` seconds apart (default 1), starting \`delay\` seconds after the first fall; \`mass\` 1 by default. They hang from a dew leaf at \`(x, y)\`.
* Pieces are listed top to bottom (the order the water meets them, nearly always); \`turn\` is degrees (positive: right end lower). Placement is on the 0.5 grid.
* **Difficulty** 1 to 10: 1 a four-year-old can do it at once (one piece, many right answers); 3 one idea twice; 5 needs the chapter's new idea; 7 two ideas at once or a precise placement; 8 plan a chain of two jobs; 10 an adult pauses. It is a designer's scale, not shown to her.
* **How open a puzzle is is measured, not asserted** (\`docs/design/measure.mjs\`, results in \`measure.json\`): *Layouts met* is the number of different layouts (unneeded pieces removed) that the hill-climbing search met with the safety margins below, a lower bound; *Random layouts that win* is the share of 12 000 random valid placements of the whole tray that win; *One-step neighbours* is the share of layouts one step from stored solution 1 (one piece moved 0.5 up, down, left or right, turned 15 degrees either way, or swapped) that still win: that is how forgiving the puzzle is; the last column is the necessity test: the same hill climb with a piece kind taken out of the tray (0 means that idea cannot be skipped; a small number is a fluke that exists). The stored two are the shortest found that use the puzzle\u2019s own pieces and arrive with a margin (at most 92 per cent of the gentle limit), and the one most different from the first.

### 4.2 The ladder

| # | Id | Chapter | Diff | New idea | Tray | Sleepers | Layouts met | Random layouts that win | One-step neighbours of stored 1 that win | Layouts found with a piece kind taken away |
|---|---|---|---|---|---|---|---|---|---|---|
`;
  PUZZLES.forEach((p, i) => {
    o += `| ${i + 1} | \`${p.id}\` | ${p.chapter} | ${p.diff} | ${esc(p.idea)} | ${Object.entries(p.tray).map(([k, n]) => `${n} ${k}`).join(', ')} | ${p.targets.map((t) => (t.vmax < 90 ? 'tender' : 'hardy')).join(', ')} | ${sols[p.id].found}${p.id === 'great-kapok' ? ' (hand-built)' : ''} | ${meas[p.id] ? meas[p.id].randomPct + ' %' : '-'} | ${meas[p.id] && meas[p.id].nearPct !== null ? meas[p.id].nearPct + ' % of ' + meas[p.id].nearN : '-'} | ${meas[p.id] ? (Object.entries(meas[p.id].ablation).map(([k, v]) => `no ${k}: ${v}`).join('; ') || '-') : '-'} |\n`;
  });
  o += `\nProgression: chapter 1 (1 to 3) is single ideas with many answers; chapter 2 (4 to 6) adds the gentle limit and the first real planning; chapter 3 (5 to 7) adds flight and prediction (the jump is a 5 because its first idea is simple, the bounces 6 and 7 are harder); chapter 4 (5, 6, 7) is the lever and joining; chapter 5 (7, 8, 10) is the wheel and everything together. Chapters 3 and 4 open at difficulty 5, the same as the end of chapter 2, on purpose: a new idea is hard enough by itself, so its first puzzle uses nothing else.\n\n### 4.3 The puzzles\n`;
  PUZZLES.forEach((p, i) => {
    const pl = PUZZLE_LINES[p.id];
    const e = sols[p.id];
    o += `\n#### ${i + 1}. ${p.title} (\`${p.id}\`)\n\nChapter ${p.chapter}, difficulty ${p.diff}${p.guess ? ', **guess first** (section 3.7)' : ''}. **The one new idea:** ${p.idea} Wakes: ${pl.name} (\`${pl.species}\`). ${COMMENT[p.id]()}\n\n`;
    o += `![plan of ${p.id}](design/img/${p.id}.png)\n\n`;
    o += `* Sources: ${p.sources.map((s) => `(${s.x}, ${s.y}) ${s.drops} drop${s.drops > 1 ? 's' : ''}${s.mass ? ` of mass ${s.mass}` : ''}${s.drops > 1 ? `, gap ${s.gap ?? 1}` : ''}${s.delay ? `, delay ${s.delay}` : ''}`).join('; ')}\n`;
    o += `* Sleepers: ${p.targets.map((t) => `\`${t.id}\` mouth (${t.x}, ${t.y}) half width ${t.w ?? 0.45}${t.vmax < 90 ? `, gentle limit ${t.vmax}` : ', no limit'}${t.need ? `, needs ${t.need}` : ''}${t.minMass ? `, one gulp of at least ${t.minMass}` : ''}`).join('; ')}\n`;
    o += `* Fixed scenery: ${(p.fixed || []).length ? p.fixed.map(fmtFixed).join('; ') : 'none (the art adds decoration only)'}\n`;
    o += `* Tray: ${Object.entries(p.tray).map(([k, n]) => `${n} ${k}`).join(', ')}\n`;
    e.solutions.forEach((s, k) => {
      const r = run(p, s, {});
      o += `* Stored solution ${k + 1} (${s.length} piece${s.length > 1 ? 's' : ''}): ${s.map(fmtPiece).join(' ; ')}. Result: ${r.events.filter((x) => x.type === 'drink' || x.type === 'bloom').map((x) => x.type === 'drink' ? `drinks at ${x.speed.toFixed(1)} u/s` : 'blooms').join(', ')} at ${r.t.toFixed(1)} s.\n`;
    });
    o += `* Exact data (machine form): \`${JSON.stringify(e.solutions.map((s) => s.map(({ id, ...r }) => r)))}\`\n`;
    o += `* Lines: invite "${pl.invite}"; success "${pl.success}"; hint 1 "${pl.hint1}"; field note "${pl.note}"\n`;
  });
  return o;
}

function linesSection() {
  const row = (l) => `| \`${l.id}\` | ${l.who} | ${esc(l.text)} |\n`;
  let o = '#### Prologue (five panels)\n\n| id | who | line | picture |\n|---|---|---|---|\n';
  PROLOGUE.forEach((l) => { o += `| \`${l.id}\` | ${l.who} | ${esc(l.text)} | ${esc(l.art)} |\n`; });
  o += '\n#### Chapters\n\n| id | who | line |\n|---|---|---|\n';
  CHAPTERS.forEach((c) => { [...c.intro, ...c.idea, ...c.close].forEach((l) => { o += row(l); }); });
  o += '\n#### Puzzles (spoken: invite on opening, success on blooming; hint 1 from the hint button; the field note when she taps the species card)\n\n| puzzle | species and name | invite | success | hint 1 | field note |\n|---|---|---|---|---|---|\n';
  for (const [id, p] of Object.entries(PUZZLE_LINES)) o += `| \`${id}\` | \`${p.species}\`, ${esc(p.name)} | ${esc(p.invite)} | ${esc(p.success)} | ${esc(p.hint1)} | ${esc(p.note)} |\n`;
  o += '\n#### Generic lines (used by every puzzle as the section 3 tables say)\n\n| id | who | line |\n|---|---|---|\n';
  GENERIC.forEach((l) => { o += row(l); });
  o += '\n#### Ending (four panels, then the resting scene)\n\n| id | who | line | picture |\n|---|---|---|---|\n';
  ENDING.forEach((l) => { o += `| \`${l.id}\` | ${l.who} | ${esc(l.text)} | ${esc(l.art)} |\n`; });
  o += '\nFacts taught, checked: dew and rain forest layers; kapok (Ceiba pentandra) grows over 150 ft; heliconia bracts look like lobster claws; ferns reproduce by spores, not seeds or flowers; a fiddlehead is the unrolling young frond; calathea leaves fold at night; bird\u2019s-nest ferns, staghorns, orchids, bromeliads and air plants are epiphytes (they grow on other plants and take rain, not soil); a bromeliad\u2019s rosette holds a pool of water; cecropia has large lobed leaves; passionflower climbs by tendrils; moth orchids have flat white moth-shaped flowers; slipper orchids have a pouch lip; maidenhair ferns have thin dark stems; red-eyed tree frogs sleep through the day. Physics: steeper slope is faster; rough surfaces slow a sliding thing; a lever turns about a fulcrum and a weight farther from it has more turning effect; two water drops that touch join into one because water sticks to itself; a wheel on an axle turns. Nothing says the forest "needs" a child; rain is the last thing and it is not caused by her.\n';
  return o;
}

const order = readdirSync(new URL('./parts/', import.meta.url)).sort();
let doc = '';
for (const f of order) {
  let t = part(f);
  if (f.startsWith('02')) t = t.replace('<!--LINES-->', linesSection());
  doc += t.trimEnd() + '\n\n';
  if (f.startsWith('03')) doc += puzzleSection().trimEnd() + '\n\n';
}
writeFileSync(new URL('../DESIGN.md', import.meta.url), doc.trimEnd() + '\n');
console.log('wrote docs/DESIGN.md', doc.length, 'chars');
