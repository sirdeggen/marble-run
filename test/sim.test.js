import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { DT, G, MAT, create, over, run, step, won } from '../src/games/marble-run/sim.js';
import { PUZZLES } from '../src/games/marble-run/data/puzzles.js';
import SOLS from '../src/games/marble-run/data/solutions.js';

const byId = (id) => PUZZLES.find((p) => p.id === id);
const field = (extra = {}) => ({ sources: [{ x: 1, y: 1, drops: 1 }], targets: [], fixed: [], ...extra });
const strip = (e) => JSON.stringify(e);

test('the shipped simulator is the proved one (docs/design/sim.mjs)', () => {
  const a = fs.readFileSync(new URL('../docs/design/sim.mjs', import.meta.url), 'utf8');
  const b = fs.readFileSync(new URL('../src/games/marble-run/sim.js', import.meta.url), 'utf8');
  assert.equal(a, b);
  const p1 = fs.readFileSync(new URL('../docs/design/place.mjs', import.meta.url), 'utf8').replace('./sim.mjs', './sim.js');
  assert.equal(p1, fs.readFileSync(new URL('../src/games/marble-run/place.js', import.meta.url), 'utf8'));
});

test('two runs give equal events (deterministic)', () => {
  const pz = byId('long-way-down');
  const sol = SOLS[pz.id].solutions[0];
  assert.equal(strip(run(pz, sol, {}).events), strip(run(pz, sol, {}).events));
});

test('stepping by hand equals the batch run', () => {
  const pz = byId('softly');
  const sol = SOLS[pz.id].solutions[0];
  const S = create(pz, sol);
  for (let i = 0; i < 700 && !won(S); i += 1) step(S);
  const r = run(pz, sol, {});
  assert.ok(won(S) && r.won);
  assert.equal(strip(S.events), strip(r.events));
});

test('on a leaf at 30 degrees the acceleration follows g (sin t - mu cos t)', () => {
  const t = (30 * Math.PI) / 180;
  const expect = G * (Math.sin(t) - MAT.leaf.mu * Math.cos(t));
  const pz = field({ sources: [{ x: 2.2, y: 1.2, drops: 1 }] });
  const S = create(pz, [{ id: 'a', kind: 'longleaf', x: 3, y: 3, a: 30 }]);
  let onAt = null;
  let v0 = null;
  for (let i = 0; i < 600; i += 1) {
    step(S);
    const d = S.drops.find((q) => !q.bead && !q.dead);
    if (!d) break;
    if (d.on && onAt === null) onAt = S.t;
    if (onAt !== null && v0 === null && S.t - onAt >= 0.3) v0 = { t: S.t, v: Math.hypot(d.vx, d.vy) };
    if (v0 && S.t - v0.t >= 0.5) {
      const acc = (Math.hypot(d.vx, d.vy) - v0.v) / (S.t - v0.t);
      assert.ok(Math.abs(acc - expect) < expect * 0.05, `acceleration ${acc} vs ${expect}`);
      return;
    }
  }
  assert.fail('drop never rode the leaf');
});

test('moss at 20 degrees stalls and sinks; at 35 degrees it crawls', () => {
  const flat = run(field({ sources: [{ x: 2.6, y: 1, drops: 1 }] }), [{ id: 'm', kind: 'moss', x: 3, y: 3, a: 20 }], { seconds: 12, stopOnWin: false });
  assert.ok(flat.events.some((e) => e.type === 'sink'), 'sinks');
  const steep = run(field({ sources: [{ x: 2.6, y: 1, drops: 1 }] }), [{ id: 'm', kind: 'moss', x: 3.5, y: 3, a: 35 }], { seconds: 6, trace: true, stopOnWin: false });
  const hits = steep.events.filter((e) => e.type === 'hit' && e.mat === 'moss');
  assert.ok(hits.length > 0);
});

test('merge conserves mass', () => {
  const r = run(byId('heavy-enough'), SOLS['heavy-enough'].solutions[0], {});
  const merge = r.events.find((e) => e.type === 'merge');
  assert.ok(merge && Math.abs(merge.m - 2) < 1e-9);
});

test('the log tips for a heavy drop and throws its bead; a small drop alone does not tip it', () => {
  const pz = byId('tip-the-log');
  const r = run(pz, SOLS[pz.id].solutions[0], {});
  assert.ok(r.events.some((e) => e.type === 'tip') && r.won);
  const single = { ...byId('heavy-enough'), sources: [{ x: 1, y: 0.8, drops: 1 }] };
  const q = run(single, SOLS['heavy-enough'].solutions[0], {});
  assert.ok(!q.events.some((e) => e.type === 'tip'), 'one small drop never tips');
  const S = create(pz, SOLS[pz.id].solutions[0]);
  let top = 99;
  const bead = S.drops[0];
  const y0 = bead.y;
  for (let i = 0; i < 1200 && !won(S); i += 1) { step(S); top = Math.min(top, bead.y); }
  assert.ok(y0 - top >= 1.2, `bead rose ${y0 - top}`);
});

test('the wheel carries a drop for at least 2 s', () => {
  const pz = byId('one-scoop');
  const S = create(pz, SOLS[pz.id].solutions[1]); // the wheel is p0 in this one
  let riding = 0;
  for (let i = 0; i < 1500 && !won(S); i += 1) { step(S); if (S.drops.some((d) => !d.dead && d.on === 'p0' && d.m >= 1)) riding += DT; }
  assert.ok(riding >= 2, `rode ${riding}`);
});

test('edges and ground fire their events', () => {
  assert.ok(run(field(), [], { seconds: 4, stopOnWin: false }).events.some((e) => e.type === 'soil'));
  const away = run(field({ sources: [{ x: 9, y: 1, drops: 1 }] }), [{ id: 'a', kind: 'leaf', x: 9, y: 2, a: 45 }], { seconds: 6, stopOnWin: false });
  assert.ok(away.events.some((e) => e.type === 'away'));
});

test('every stored solution runs 30 s without NaN', () => {
  for (const pz of PUZZLES) {
    for (const sol of SOLS[pz.id].solutions) {
      const S = create(pz, sol);
      for (let i = 0; i < 30 / DT && !over(S); i += 1) {
        step(S);
        if (i % 60 === 0) for (const d of S.drops) assert.ok(Number.isFinite(d.x + d.y + d.vx + d.vy), pz.id);
      }
    }
  }
});
