/**
 * Jobs, gestures, and the quiet check. A basket is the marble coming home.
 * There is no miss, no score, and no way to lose.
 */

import { KINDS } from './grid.js';
import { JOBS } from './jobs.js';

export function canLose() {
  return false;
}

export function freshProgress() {
  return { done: [], free: [] };
}

export function jobOpen(progress, id) {
  if (id === 'free') return true;
  const index = JOBS.findIndex((job) => job.id === id);
  if (index < 0) return false;
  if (index === 0) return true;
  const prev = JOBS[index - 1];
  if (!prev?.goal) return true;
  return Boolean(progress?.done?.includes(prev.id));
}

export function nextJobId(progress) {
  for (const job of JOBS) {
    if (job.goal && !progress.done.includes(job.id)) return job.id;
  }
  return 'free';
}

export function noteDone(progress, id) {
  if (!id || id === 'free' || progress.done.includes(id)) return progress;
  return { ...progress, done: [...progress.done, id] };
}

export function stockOf(job) {
  return job?.tray || {};
}

export function trayKinds(job) {
  return Object.keys(stockOf(job)).filter((kind) => KINDS[kind]);
}

export function remaining(job, pieces, kind) {
  const stock = stockOf(job)[kind] || 0;
  const used = (pieces || []).filter((piece) => piece.kind === kind && !piece.fixed).length;
  return Math.max(0, stock - used);
}

/**
 * What a finger meant. A cancelled finger never changes the board.
 * A short tap turns a piece. Erase, or a drag back to the tray, picks it up.
 */
export function gestureAction({ cancelled, fromTray, overBoard, overTray, moved, erase }) {
  if (cancelled) return 'none';
  const dragged = moved >= 12;
  if (fromTray) return overBoard && dragged ? 'place' : 'none';
  if (overTray && dragged) return 'return';
  if (!dragged && erase) return 'return';
  if (!dragged) return 'tilt';
  if (overBoard) return 'move';
  return 'none';
}

/** Picture goals. Order matters: the bell, funnel, or seesaw comes before the cup. */
export function goalMet(job, events) {
  if (!job?.goal) return false;
  const list = events || [];
  const cupAt = list.findIndex((event) => event.type === 'cup');
  const cup = list.find((event) => event.type === 'cup');
  if (job.goal.kind === 'cup') return cupAt >= 0;
  if (job.goal.kind === 'bell-cup') {
    const chime = list.findIndex((event) => event.type === 'chime');
    return chime >= 0 && cupAt > chime;
  }
  if (job.goal.kind === 'far-cup') return Boolean(cup && cup.col >= job.goal.minCol);
  if (job.goal.kind === 'funnel-cup') {
    const funnel = list.findIndex((event) => event.type === 'funnel');
    return funnel >= 0 && cupAt > funnel;
  }
  if (job.goal.kind === 'seesaw-cup') {
    const seesaw = list.findIndex((event) => event.type === 'seesaw');
    return seesaw >= 0 && cupAt > seesaw;
  }
  return false;
}
