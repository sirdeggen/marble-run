import { normalizePiece } from './grid.js';
import { JOBS } from './jobs.js';
import { freshProgress } from './logic.js';

export const SAVE_KEY = 'sparkle-marble-run';

const JOB_IDS = new Set(JOBS.map((job) => job.id));

function plain(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

function cleanPieces(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const pieces = [];
  for (const item of raw) {
    const piece = normalizePiece(item);
    if (!piece || piece.fixed || seen.has(piece.id)) continue;
    seen.add(piece.id);
    pieces.push(piece);
  }
  return pieces;
}

export function freshSession() {
  return { progress: freshProgress(), drafts: {} };
}

export function parseSave(raw) {
  const session = freshSession();
  let data = null;
  if (typeof raw === 'string') {
    try {
      data = JSON.parse(raw);
    } catch {
      return session;
    }
  }
  const root = plain(data);
  if (!root) return session;
  const progress = plain(root.progress) || root;
  const done = [];
  if (Array.isArray(progress.done)) {
    for (const id of progress.done) {
      if (typeof id === 'string' && JOB_IDS.has(id) && id !== 'free' && !done.includes(id)) done.push(id);
    }
  }
  session.progress = { done, free: cleanPieces(progress.free) };
  const drafts = plain(root.drafts) || {};
  for (const job of JOBS) {
    if (job.id === 'free' || !Array.isArray(drafts[job.id])) continue;
    session.drafts[job.id] = cleanPieces(drafts[job.id]);
  }
  return session;
}

export function saveSession(session, storage = globalThis.localStorage) {
  try {
    storage?.setItem(SAVE_KEY, JSON.stringify({
      progress: {
        done: session.progress?.done || [],
        free: session.progress?.free || [],
      },
      drafts: session.drafts || {},
    }));
  } catch {
    // A full iPad should not stop the run.
  }
}

export function loadSession(storage = globalThis.localStorage) {
  try {
    return parseSave(storage?.getItem(SAVE_KEY) ?? null);
  } catch {
    return freshSession();
  }
}
