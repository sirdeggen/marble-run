import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

// a context that accepts every call: enough to prove the drawing code runs without throwing
function fakeCtx() {
  const calls = [];
  const target = { canvas: { width: 100, height: 100 }, calls };
  const grad = { addColorStop() {} };
  const ctx = new Proxy(target, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad;
      if (k === 'createPattern') return () => ({});
      if (k === 'measureText') return () => ({ width: 10 });
      if (k === 'getTransform') return () => ({});
      if (k === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
      return (...a) => { calls.push(k); void a; };
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  return ctx;
}
globalThis.document = { createElement: () => { const c = { width: 10, height: 10, getContext: () => fakeCtx() }; return c; } };

const recipes = await import('../src/games/marble-run/render/recipes.js');
const plants = await import('../src/games/marble-run/render/plants.js');
const chars = await import('../src/games/marble-run/render/characters.js');
const board = await import('../src/games/marble-run/render/board.js');
const drop = await import('../src/games/marble-run/render/drop.js');
const visitors = await import('../src/games/marble-run/render/visitors.js');
const species = await import('../src/games/marble-run/data/species.js');

test('recipes run against a fake context', () => {
  const c = fakeCtx();
  recipes.litLeaf(c, { len: 120, wid: 40, seed: 2 });
  recipes.branch(c, 0, 0, 100, 20, 14);
  recipes.mossBranch(c, 0, 0, 200, 20, 20);
  recipes.stoneSlab(c, 0, 0, 100, 0, 18);
  recipes.vine(c, 10, 0, 100);
  recipes.shafts(c, 400, 300, { color: '#FFFFFF', alpha: 0.3, skew: -0.2 });
  recipes.bokeh(c, 400, 300, {});
  recipes.vignette(c, 400, 300);
  recipes.silhouetteLayer(400, 300, { kind: 'leaf', colors: ['#7FC79A'], n: 3, len0: 50, len1: 80, y0: 0, y1: 100, seed: 1 });
  recipes.silhouetteLayer(400, 300, { kind: 'frond', colors: ['#7FC79A'], n: 2, len0: 50, len1: 80, y0: 0, y1: 100, seed: 1 });
  assert.ok(c.calls.length > 50);
});

test('the pieces, the drop and the visitors draw', () => {
  const c = fakeCtx();
  for (const k of ['leaf', 'longleaf', 'moss', 'cap', 'bowl']) board.drawPiece(c, k, 60, 15);
  board.drawLog(c, 60, 0.2, 'R');
  board.drawWheel(c, 60, 0.4);
  board.tileCanvas('leaf', 84, 1);
  drop.drawDrop(c, { x: 10, y: 10, R: 14, vx: 2, vy: 3, trail: [[1, 1]] });
  drop.drawBead(c, { x: 10, y: 10, R: 14, swell: 0.5 });
  for (const v of visitors.VISITOR_KINDS) visitors.drawVisitor(c, v, 10, 10, 1, 0.3);
  assert.equal(visitors.VISITOR_KINDS.length, 13);
});

test('Pip and Audrey have every named state; each of the 17 sleepers draws asleep and awake', () => {
  assert.deepEqual(chars.PIP_STATES, ['idle', 'glad', 'thinking', 'asleep', 'pointing', 'hop', 'yawn']);
  assert.deepEqual(chars.AUDREY_STATES, ['idle', 'glad', 'thinking', 'placing', 'carrying', 'listening', 'pointing', 'crouching', 'basket', 'walking']);
  const c = fakeCtx();
  for (const s of chars.PIP_STATES) { const p = new chars.Pip(); p.set(s); p.update(0.5, false); p.draw(c, 10, 10, 1); }
  for (const s of chars.AUDREY_STATES) { const a = new chars.Audrey(); a.set(s); a.update(0.5, false); a.draw(c, 10, 10, 1); }
  assert.equal(plants.PLANT_IDS.length, 17);
  assert.deepEqual([...plants.PLANT_IDS].sort(), [...species.SPECIES_IDS].sort());
  for (const id of plants.PLANT_IDS) for (const k of [0, 1]) plants.drawPlant(c, id, 30, k, { stem: 40, tender: k === 0 });
});

test('no render code uses ctx.filter', () => {
  const dir = new URL('../src/games/marble-run/render/', import.meta.url);
  for (const f of fs.readdirSync(dir)) {
    const src = fs.readFileSync(new URL(f, dir), 'utf8');
    assert.ok(!/\.filter\s*=/.test(src), `${f} must not set ctx.filter`);
  }
});
