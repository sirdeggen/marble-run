// Save schema v2, sanitising by shape, migration from the pegboard game. Pure: the storage object is passed in.
// Nothing here throws: storage may throw on any call, and a save may be any bytes at all.
import { PUZZLES } from './data/puzzles.js';
import { valid } from './place.js';

export const KEY = 'sparkle-marble-run';
const BACKUP_V1 = 'sparkle-marble-run:backup-v1';
const BACKUP_NEW = 'sparkle-marble-run:backup-new';

export const FREE_LIMITS = { leaf: 8, longleaf: 4, moss: 4, cap: 4, bowl: 4, seesaw: 2, wheel: 2 };
export const FREE_FIELD = { sources: [], targets: [], fixed: [] };
const STRAIGHT = ['leaf', 'longleaf', 'moss', 'cap'];
const KINDS = [...STRAIGHT, 'bowl', 'seesaw', 'wheel'];
const CHAPTER_ONE = ['first-drop', 'over-the-root', 'both-sides'];
const OLD_JOBS = ['cup', 'bell', 'far', 'funnel', 'seesaw'];

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v) => typeof v === 'number' && Number.isFinite(v);
const half = (v) => Math.round(v * 2) / 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const puzzleById = (id) => PUZZLES.find((p) => p.id === id) || null;

export function defaults() {
  return {
    v: 2,
    story: { puzzle: 'first-drop', prologue: false, ending: false },
    woken: {},
    pieces: {},
    free: { slot: 0, slots: [null, null, null] },
    settings: { voice: 'on', calm: false },
  };
}

function firstUnwoken(woken) {
  return (PUZZLES.find((p) => !woken[p.id]) || PUZZLES[0]).id;
}

/** One piece, by shape; null if it is not a piece. */
function cleanPiece(p, seen) {
  if (!isObj(p) || !KINDS.includes(p.kind) || !num(p.x) || !num(p.y)) return null;
  let id = typeof p.id === 'string' && p.id && p.id.length < 24 ? p.id : '';
  if (!id || seen.has(id)) { let n = seen.size; while (seen.has(`p${n}`)) n += 1; id = `p${n}`; }
  const out = { id, kind: p.kind, x: clamp(half(p.x), 0.5, 9.5), y: clamp(half(p.y), 0.5, 7), };
  if (STRAIGHT.includes(p.kind)) {
    const a = num(p.a) ? Math.round(p.a / 15) * 15 : 0;
    out.a = clamp(a, -60, 60);
  } else if (p.kind === 'seesaw') out.rest = p.rest === 'L' ? 'L' : 'R';
  else if (p.kind === 'wheel') out.dir = p.dir === 'L' ? 'L' : 'R';
  seen.add(id);
  return out;
}

/** A puzzle's own pieces: tray kinds and counts only; the whole set must be a legal placement, else none. */
export function cleanPuzzlePieces(list, puzzle) {
  if (!Array.isArray(list) || !puzzle) return [];
  const seen = new Set();
  const count = {};
  const out = [];
  for (const raw of list.slice(0, 40)) {
    const p = cleanPiece(raw, seen);
    if (!p || !(p.kind in puzzle.tray)) continue;
    count[p.kind] = (count[p.kind] || 0) + 1;
    if (count[p.kind] > puzzle.tray[p.kind]) continue;
    out.push(p);
  }
  return valid(puzzle, out) ? out : [];
}

/** Free-play pieces: the free limits; pieces which do not fit are dropped one by one. */
export function cleanFreePieces(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const count = {};
  const out = [];
  for (const raw of list.slice(0, 60)) {
    const p = cleanPiece(raw, seen);
    if (!p) continue;
    count[p.kind] = (count[p.kind] || 0) + 1;
    if (count[p.kind] > FREE_LIMITS[p.kind]) continue;
    if (valid(FREE_FIELD, [...out, p])) out.push(p);
  }
  return out;
}

function cleanSlot(s) {
  if (!isObj(s)) return null;
  const dews = (Array.isArray(s.dews) ? s.dews : []).filter((d) => isObj(d) && num(d.x) && num(d.y)).slice(0, 3).map((d) => ({
    x: clamp(half(d.x), 0.5, 9.5), y: clamp(half(d.y), 0.5, 3.5), drops: clamp(Math.round(num(d.drops) ? d.drops : 1), 1, 3), mass: d.mass === 2 ? 2 : 1,
  }));
  const seedlings = (Array.isArray(s.seedlings) ? s.seedlings : []).filter((d) => isObj(d) && num(d.x) && num(d.y)).slice(0, 3).map((d) => ({
    x: clamp(half(d.x), 0.5, 9.5), y: clamp(half(d.y), 1, 7.3), vmax: d.vmax === 99 ? 99 : 3.4,
  }));
  return { pieces: cleanFreePieces(s.pieces), dews, seedlings };
}

/** Never throws. Takes the raw text (or anything) and returns a valid save. */
export function parseSave(raw) {
  try {
    if (typeof raw !== 'string' || !raw) return defaults();
    return fromValue(JSON.parse(raw));
  } catch {
    return defaults();
  }
}

function fromValue(v) {
  if (!isObj(v)) return defaults();
  if (isLegacy(v)) return migrate(v);
  const out = defaults();
  if (isObj(v.woken)) {
    for (const pz of PUZZLES) {
      const w = v.woken[pz.id];
      if (!isObj(w)) continue;
      const entry = { curl: w.curl === 1 || w.curl === true ? 1 : 0 };
      if (isObj(w.plants)) {
        entry.plants = {};
        for (const t of pz.targets) if (t.id in w.plants) entry.plants[t.id] = w.plants[t.id] ? 1 : 0;
        if (Object.values(entry.plants).some((x) => x)) entry.curl = 1;
        if (!Object.keys(entry.plants).length) delete entry.plants;
      }
      out.woken[pz.id] = entry;
    }
  }
  const st = isObj(v.story) ? v.story : {};
  out.story.puzzle = puzzleById(st.puzzle) ? st.puzzle : firstUnwoken(out.woken);
  out.story.prologue = st.prologue === true;
  out.story.ending = st.ending === true;
  if (isObj(v.pieces)) {
    for (const pz of PUZZLES) {
      const list = cleanPuzzlePieces(v.pieces[pz.id], pz);
      if (list.length) out.pieces[pz.id] = list;
    }
  }
  if (isObj(v.free)) {
    const slots = Array.isArray(v.free.slots) ? v.free.slots.slice(0, 3) : [];
    while (slots.length < 3) slots.push(null);
    out.free.slots = slots.map(cleanSlot);
    out.free.slot = Number.isInteger(v.free.slot) && v.free.slot >= 0 && v.free.slot < 3 ? v.free.slot : 0;
  }
  if (isObj(v.settings)) {
    out.settings.voice = ['on', 'sound', 'off'].includes(v.settings.voice) ? v.settings.voice : 'on';
    out.settings.calm = v.settings.calm === true;
  }
  return out;
}

export function isLegacy(v) {
  return isObj(v) && !num(v.v) && isObj(v.progress) && Array.isArray(v.progress.done);
}

/** The pegboard game's save (no version, 8 by 7 pegs) becomes a v2 save. */
export function migrate(old) {
  const out = defaults();
  const done = (old.progress.done || []).filter((id, i, a) => OLD_JOBS.includes(id) && a.indexOf(id) === i);
  const n = Math.min(3, done.length);
  for (const id of CHAPTER_ONE.slice(0, n)) out.woken[id] = { curl: 0 };
  out.story.puzzle = firstUnwoken(out.woken);
  out.story.prologue = n > 0;
  const kept = [];
  for (const p of Array.isArray(old.progress.free) ? old.progress.free : []) {
    if (!isObj(p) || !num(p.col) || !num(p.row)) continue;
    const a = p.tilt === 'L' ? -30 : 30;
    const x = clamp(half((p.col + 1) * 1.25), 0.5, 9.5);
    const y = clamp(half((p.row + 0.5) * 1.1), 0.5, 6.5);
    if (p.kind === 'ramp') kept.push({ id: String(p.id ?? ''), kind: 'leaf', x, y, a });
    else if (p.kind === 'bell') kept.push({ id: String(p.id ?? ''), kind: 'cap', x, y, a });
    else if (p.kind === 'seesaw') kept.push({ id: String(p.id ?? ''), kind: 'seesaw', x, y, rest: p.lean === 'L' ? 'L' : 'R' });
  }
  const pieces = cleanFreePieces(kept);
  if (pieces.length) out.free.slots[0] = { pieces, dews: [], seedlings: [] };
  return out;
}

export function hasProgress(save) {
  if (Object.keys(save.woken).length) return true;
  if (Object.values(save.pieces).some((l) => l.length)) return true;
  return save.story.puzzle !== 'first-drop';
}

/** New game: story, woken forest and pieces go; settings and free-play canopies stay. */
export function startOver(save) {
  const out = defaults();
  out.settings = { ...save.settings };
  out.free = JSON.parse(JSON.stringify(save.free));
  return out;
}

function safe(fn) {
  try { return fn(); } catch { return undefined; }
}

/**
 * The store keeps the live save in memory and writes it through. Writes happen at once unless one just
 * happened (then a trailing write follows), and flush() writes now (pagehide, visibilitychange).
 */
export function createStore(storage, { now = () => Date.now(), later = (fn, ms) => setTimeout(fn, ms), gap = 250 } = {}) {
  let save = defaults();
  let legacyRaw = null;
  let last = -Infinity;
  let timer = null;
  let dirty = false;

  function load() {
    const raw = safe(() => storage.getItem(KEY));
    let parsed = null;
    if (typeof raw === 'string') parsed = safe(() => JSON.parse(raw));
    if (isLegacy(parsed)) legacyRaw = raw;
    save = parseSave(typeof raw === 'string' ? raw : '');
    return save;
  }
  function write() {
    timer = null;
    dirty = false;
    last = now();
    if (legacyRaw) {
      safe(() => storage.setItem(BACKUP_V1, legacyRaw));
      legacyRaw = null;
    }
    safe(() => storage.setItem(KEY, JSON.stringify(save)));
  }
  function touch() {
    dirty = true;
    const wait = last + gap - now();
    if (wait <= 0) write();
    else if (!timer) timer = later(write, wait);
  }
  return {
    load,
    get save() { return save; },
    set save(v) { save = v; },
    touch,
    flush() { if (dirty || timer) write(); },
    /** New game: copy the previous payload to the backup key first. */
    startOver() {
      const prev = JSON.stringify(save);
      safe(() => storage.setItem(BACKUP_NEW, prev));
      save = startOver(save);
      legacyRaw = null;
      write();
      return save;
    },
  };
}
