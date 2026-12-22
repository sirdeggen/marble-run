import assert from 'node:assert/strict';
import test from 'node:test';
import { KEY, createStore, defaults, hasProgress, migrate, parseSave, startOver } from '../src/games/marble-run/save.js';

const PROBES = [undefined, null, '', 'not json', '12', '[]', 'null', '{"v":99,"x":[1,', '{"v":2,"chapter":"zz","done":7,"progress":null}', '{"v":2,"story":7,"woken":[],"pieces":3,"free":"x","settings":null}', '"str"', 'true'];

function memory(over = {}) {
  const data = new Map();
  return { data, getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => { data.set(k, String(v)); }, removeItem: (k) => { data.delete(k); }, ...over };
}

test('defaults', () => {
  const d = defaults();
  assert.equal(d.v, 2);
  assert.equal(d.story.puzzle, 'first-drop');
  assert.deepEqual(d.free.slots, [null, null, null]);
  assert.equal(KEY, 'sparkle-marble-run');
  assert.ok(!hasProgress(d));
});

test('every broken probe gives a valid save without throwing', () => {
  for (const raw of PROBES) assert.deepEqual(parseSave(raw), defaults(), String(raw));
});

test('unknown ids dropped, bad pieces dropped, over-count pieces dropped', () => {
  const raw = JSON.stringify({
    v: 2,
    story: { puzzle: 'nope', prologue: 'yes', ending: true },
    woken: { 'first-drop': { curl: 1 }, 'nope': { curl: 0 }, 'both-sides': { curl: 0, plants: { calathea: 0, ginger: 1, zzz: 1 } } },
    pieces: {
      'first-drop': [{ id: 'a', kind: 'leaf', x: 2, y: 4.5, a: 15 }, { id: 'b', kind: 'leaf', x: 5, y: 3, a: 0 }, { id: 'c', kind: 'moss', x: 2, y: 2, a: 0 }],
      softly: [{ id: 'a', kind: 'leaf', x: 99, y: 99, a: 400 }],
      'over-the-root': [{ id: 'a', kind: 'leaf', x: 4.6, y: 5, a: 0 }],
    },
    free: { slot: 9, slots: [{ pieces: [{ kind: 'leaf', x: 2, y: 2, a: 7 }], dews: [{ x: 1, y: 9, drops: 9, mass: 5 }], seedlings: [{ x: 5, y: 5, vmax: 2 }] }, 'x', null, null, null] },
    settings: { voice: 'loud', calm: 1 },
  });
  const s = parseSave(raw);
  assert.equal(s.story.puzzle, 'over-the-root', 'first not woken');
  assert.equal(s.story.prologue, false);
  assert.equal(s.story.ending, true);
  assert.deepEqual(Object.keys(s.woken).sort(), ['both-sides', 'first-drop']);
  assert.equal(s.woken['both-sides'].curl, 1);
  assert.deepEqual(s.woken['both-sides'].plants, { calathea: 0, ginger: 1 });
  assert.equal(s.pieces['first-drop'].length, 1, 'tray count and kind');
  assert.ok(!s.pieces.softly, 'off the board and clamped pieces vanish when illegal');
  assert.ok(!s.pieces['over-the-root'], 'across the root');
  assert.equal(s.free.slots.length, 3);
  assert.equal(s.free.slot, 0);
  assert.equal(s.free.slots[0].pieces[0].a, 0);
  assert.deepEqual(s.free.slots[0].dews[0], { x: 1, y: 3.5, drops: 3, mass: 1 });
  assert.equal(s.free.slots[0].seedlings[0].vmax, 3.4);
  assert.equal(s.free.slots[1], null);
  assert.deepEqual(s.settings, { voice: 'on', calm: false });
});

test('round trip is equal', () => {
  const s = defaults();
  s.story = { puzzle: 'softly', prologue: true, ending: false };
  s.woken = { 'first-drop': { curl: 0 }, 'both-sides': { curl: 1, plants: { calathea: 0, ginger: 1 } } };
  s.pieces = { softly: [{ id: 'p1', kind: 'leaf', x: 2.5, y: 1.5, a: 15 }] };
  s.free.slots[1] = { pieces: [{ id: 'p0', kind: 'seesaw', x: 4, y: 4, rest: 'L' }], dews: [{ x: 1, y: 1, drops: 2, mass: 2 }], seedlings: [{ x: 8, y: 7, vmax: 99 }] };
  s.settings = { voice: 'sound', calm: true };
  assert.deepEqual(parseSave(JSON.stringify(s)), s);
  assert.ok(hasProgress(s));
});

test('storage that throws never throws out', () => {
  const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
  const store = createStore(boom);
  const s = store.load();
  assert.deepEqual(s, defaults());
  s.story.prologue = true;
  store.touch();
  store.flush();
  store.startOver();
});

test('writes at once, then at most one per 250 ms, and flush writes now', () => {
  const mem = memory();
  let t = 1000;
  const waiting = [];
  const store = createStore(mem, { now: () => t, later: (fn) => { waiting.push(fn); return waiting.length; } });
  store.load();
  store.save.story.prologue = true;
  store.touch();
  assert.equal(JSON.parse(mem.data.get(KEY)).story.prologue, true);
  store.save.story.ending = true;
  t += 100;
  store.touch();
  assert.equal(JSON.parse(mem.data.get(KEY)).story.ending, false, 'held back');
  assert.equal(waiting.length, 1);
  store.flush();
  assert.equal(JSON.parse(mem.data.get(KEY)).story.ending, true);
});

test('the pegboard save migrates: two woken, both-sides next, one leaf in canopy 1, backup once', () => {
  const old = { progress: { done: ['cup', 'bell'], free: [{ id: 'a', kind: 'ramp', col: 2, row: 2, tilt: 'R' }, { id: 'b', kind: 'curve', col: 4, row: 4 }] }, drafts: { cup: [] } };
  const s = migrate(old);
  assert.deepEqual(Object.keys(s.woken), ['first-drop', 'over-the-root']);
  assert.equal(s.story.puzzle, 'both-sides');
  assert.equal(s.story.prologue, true);
  assert.equal(s.free.slots[0].pieces.length, 1);
  assert.equal(s.free.slots[0].pieces[0].kind, 'leaf');
  const mem = memory();
  mem.data.set(KEY, JSON.stringify(old));
  const store = createStore(mem);
  const loaded = store.load();
  assert.equal(loaded.story.puzzle, 'both-sides');
  store.touch();
  assert.equal(mem.data.get('sparkle-marble-run:backup-v1'), JSON.stringify(old));
  assert.equal(JSON.parse(mem.data.get(KEY)).v, 2);
  mem.data.set('sparkle-marble-run:backup-v1', 'x');
  store.save.story.ending = true;
  store.flush();
  store.touch();
  assert.equal(mem.data.get('sparkle-marble-run:backup-v1'), 'x', 'backup is written only once');
});

test('New game keeps settings and free canopies, backs up the old payload', () => {
  const mem = memory();
  const store = createStore(mem);
  const s = store.load();
  s.settings.voice = 'off';
  s.woken['first-drop'] = { curl: 0 };
  s.free.slots[2] = { pieces: [], dews: [{ x: 1, y: 1, drops: 1, mass: 1 }], seedlings: [] };
  store.touch();
  const fresh = store.startOver();
  assert.equal(fresh.settings.voice, 'off');
  assert.deepEqual(fresh.woken, {});
  assert.equal(fresh.free.slots[2].dews.length, 1);
  assert.ok(!hasProgress(fresh), 'canopies alone are not progress');
  assert.ok(JSON.parse(mem.data.get('sparkle-marble-run:backup-new')).woken['first-drop']);
  assert.deepEqual(startOver(defaults()), defaults());
});
