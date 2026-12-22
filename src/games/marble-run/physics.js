/**
 * Rigid marbles on wooden rails. matter.js does the colliding and the spinning.
 * The world is the one from src/kit/physics.js: a fixed step, no score, no miss.
 * A marble that leaves the pegboard is only on its way to the basket.
 */

import Matter from 'matter-js';
import { createWorld } from '../../kit/physics.js';
import { clampFrame } from '../../kit/motion.js';
import { COLS, ROWS } from './grid.js';
import {
  MARBLE_R,
  cupShape,
  funnelLines,
  partsOf,
  plankPose,
  seesawPose,
} from './geometry.js';

const { Body, Bodies, Composite, Constraint } = Matter;

/** Pixels per pegboard cell. Large enough that matter's solver stays calm. */
const CELL = 72;

/** Gentle pull. The kit's scale is 0.001, so this is a wooden-toy fall, not a drop. */
const GRAVITY = 1.55;

const MAX_CELLS_PER_SEC = 7.5;
const SEE_LIMIT = 0.42;

/** A cell coordinate, with one cell of padding so nothing sits on the origin. */
function px(cells) {
  return (cells + 1) * CELL;
}

/** A length. Not a position: the padding in `px` must not fatten a rail. */
function size(cells) {
  return cells * CELL;
}

function cell(pixels) {
  return pixels / CELL - 1;
}

function clonePiece(piece) {
  const turn = Math.round(Number(piece.turn));
  return {
    id: piece.id,
    kind: piece.kind,
    col: piece.col,
    row: piece.row,
    tilt: piece.tilt === 'L' ? 'L' : 'R',
    turn: Number.isFinite(turn) ? ((turn % 4) + 4) % 4 : 0,
    lean: piece.lean === 'L' ? 'L' : 'R',
    note: piece.note || 0,
    fixed: Boolean(piece.fixed),
    angle: Number.isFinite(piece.angle) ? piece.angle : undefined,
    spin: Number.isFinite(piece.spin) ? piece.spin : 0,
  };
}

function blankMarble(marble) {
  return {
    id: marble.id || 'm',
    x: Number(marble.x) || 0,
    y: Number(marble.y) || 0,
    vx: Number(marble.vx) || 0,
    vy: Number.isFinite(marble.vy) ? marble.vy : 0,
    angle: Number(marble.angle) || 0,
    spin: Number(marble.spin) || 0,
    prevX: Number.isFinite(marble.prevX) ? marble.prevX : (Number(marble.x) || 0),
    prevY: Number.isFinite(marble.prevY) ? marble.prevY : (Number(marble.y) || 0),
    hue: Number.isFinite(marble.hue) ? marble.hue : 0,
    chimed: { ...(marble.chimed || {}) },
    passed: { ...(marble.passed || {}) },
    tipped: { ...(marble.tipped || {}) },
    ticked: { ...(marble.ticked || {}) },
    caught: marble.caught || null,
  };
}

function signatureOf(pieces) {
  return pieces.map((piece) => (
    `${piece.id}:${piece.kind}:${piece.col}:${piece.row}:${piece.tilt}:${piece.turn}:${piece.lean}:${piece.note}`
  )).join('|');
}

function cellsPerSec(body) {
  const velocity = Body.getVelocity(body);
  return {
    x: (velocity.x / CELL) * 60,
    y: (velocity.y / CELL) * 60,
  };
}

function applyVelocity(body, vx, vy) {
  Body.setVelocity(body, {
    x: (vx * CELL) / 60,
    y: (vy * CELL) / 60,
  });
}

function capVelocity(body) {
  const velocity = cellsPerSec(body);
  const speed = Math.hypot(velocity.x, velocity.y);
  if (speed > MAX_CELLS_PER_SEC) {
    const scale = MAX_CELLS_PER_SEC / speed;
    applyVelocity(body, velocity.x * scale, velocity.y * scale);
  }
}

function relativeSpeed(a, b) {
  const va = Body.getVelocity(a);
  const vb = Body.getVelocity(b);
  return (Math.hypot(va.x - vb.x, va.y - vb.y) / CELL) * 60;
}

function makePlank(part, piece) {
  const pose = plankPose(part);
  const body = Bodies.rectangle(px(pose.cx), px(pose.cy), size(pose.len), size(pose.thickness), {
    isStatic: true,
    angle: pose.angle,
    friction: 0.22,
    frictionStatic: 0.28,
    restitution: 0.02,
    chamfer: { radius: Math.min(size(pose.thickness) * 0.42, size(pose.len) * 0.2) },
    gameMeta: {
      role: 'piece',
      id: piece.id,
      tag: part.tag,
      note: piece.note || 0,
    },
  });
  return { body, pieceId: piece.id, kind: piece.kind };
}

function makeSeesaw(part, piece) {
  const body = Bodies.rectangle(px(part.cx), px(part.cy), size(part.len), size(part.thickness), {
    angle: part.angle,
    friction: 0.4,
    frictionStatic: 0.5,
    restitution: 0.02,
    density: 0.006,
    frictionAir: 0.06,
    chamfer: { radius: size(part.thickness) * 0.35 },
    gameMeta: {
      role: 'piece',
      id: piece.id,
      tag: 'seesaw',
      note: piece.note || 0,
    },
  });
  if (piece.spin) Body.setAngularVelocity(body, piece.spin / 60);
  const constraint = Constraint.create({
    bodyA: body,
    pointA: { x: 0, y: 0 },
    pointB: { x: px(part.cx), y: px(part.cy) },
    stiffness: 0.9,
    damping: 0.25,
    length: 0,
  });
  return { body, constraint, pieceId: piece.id, kind: 'seesaw' };
}

function makeMarble(marble) {
  const body = Bodies.circle(px(marble.x), px(marble.y), size(MARBLE_R), {
    restitution: 0.22,
    friction: 0.28,
    frictionStatic: 0.34,
    frictionAir: 0.0015,
    density: 0.0028,
    slop: 0.02,
    sleepThreshold: Infinity,
    gameMeta: { role: 'marble', id: marble.id },
  });
  Body.setAngle(body, marble.angle || 0);
  applyVelocity(body, marble.vx || 0, marble.vy || 0);
  if (marble.spin) Body.setAngularVelocity(body, marble.spin / 60);
  if (marble.caught) Body.setStatic(body, true);
  return body;
}

/**
 * One pegboard. Call `syncPieces` when the child moves a rail, `syncMarbles`
 * when a new marble is let go, and `step` from the frame loop.
 */
export function createTable() {
  const sim = createWorld({
    width: px(COLS + 1),
    height: px(ROWS + 2),
    gravity: GRAVITY,
    floor: false,
  });
  sim.engine.enableSleeping = false;
  sim.engine.positionIterations = 12;
  sim.engine.velocityIterations = 8;

  const marbles = new Map();
  let built = [];
  let pieces = [];
  let signature = '';
  const pending = [];

  const unsubscribe = sim.onContact((pair) => {
    pending.push(pair);
  });

  function clearPieces() {
    for (const item of built) {
      sim.remove(item.body);
      if (item.constraint) Composite.remove(sim.world, item.constraint);
    }
    built = [];
  }

  function liveAngles() {
    const angles = new Map();
    for (const item of built) {
      if (item.kind !== 'seesaw') continue;
      angles.set(item.pieceId, {
        angle: item.body.angle,
        spin: Body.getAngularVelocity(item.body) * 60,
      });
    }
    return angles;
  }

  function syncPieces(next) {
    const list = (next || []).map(clonePiece);
    const sig = signatureOf(list);
    if (sig === signature && built.length) {
      pieces = list.map((piece) => {
        const live = built.find((item) => item.pieceId === piece.id && item.kind === 'seesaw');
        if (!live) return piece;
        return { ...piece, angle: live.body.angle, spin: Body.getAngularVelocity(live.body) * 60 };
      });
      return;
    }
    const keep = liveAngles();
    clearPieces();
    signature = sig;
    pieces = list.map((piece) => {
      const saved = keep.get(piece.id);
      if (!saved || piece.kind !== 'seesaw') return piece;
      return { ...piece, angle: saved.angle, spin: saved.spin };
    });
    for (const piece of pieces) {
      for (const part of partsOf(piece)) {
        const made = part.type === 'seesaw' ? makeSeesaw(part, piece) : makePlank(part, piece);
        Composite.add(sim.world, made.body);
        if (made.constraint) Composite.add(sim.world, made.constraint);
        built.push(made);
      }
    }
  }

  function syncMarbles(list) {
    const want = new Set();
    for (const raw of list || []) {
      const marble = blankMarble(raw);
      want.add(marble.id);
      if (marbles.has(marble.id)) continue;
      const body = makeMarble(marble);
      Composite.add(sim.world, body);
      marbles.set(marble.id, { body, state: marble });
    }
    for (const [id, entry] of marbles) {
      if (want.has(id)) continue;
      sim.remove(entry.body);
      marbles.delete(id);
    }
  }

  function readPieces() {
    return pieces.map((piece) => {
      if (piece.kind !== 'seesaw') return { ...piece };
      const item = built.find((entry) => entry.pieceId === piece.id && entry.kind === 'seesaw');
      if (!item) return { ...piece };
      const angle = item.body.angle;
      let lean = piece.lean;
      if (angle > 0.08) lean = 'R';
      else if (angle < -0.08) lean = 'L';
      return {
        ...piece,
        angle,
        spin: Body.getAngularVelocity(item.body) * 60,
        lean,
      };
    });
  }

  function catchMarble(entry, piece, events) {
    const state = entry.state;
    if (state.caught) return;
    const cup = cupShape(piece);
    state.caught = piece.id;
    state.x = cup.rest.x;
    state.y = cup.rest.y;
    state.vx = 0;
    state.vy = 0;
    state.spin = 0;
    Body.setPosition(entry.body, { x: px(cup.rest.x), y: px(cup.rest.y) });
    Body.setVelocity(entry.body, { x: 0, y: 0 });
    Body.setAngularVelocity(entry.body, 0);
    Body.setStatic(entry.body, true);
    events.push({ type: 'cup', id: piece.id, col: piece.col, row: piece.row });
  }

  function handleContacts(events) {
    for (const pair of pending) {
      const a = pair.bodyA?.gameMeta;
      const b = pair.bodyB?.gameMeta;
      if (!a || !b) continue;
      if (a.role === 'marble' && b.role === 'marble') {
        events.push({ type: 'clack', speed: relativeSpeed(pair.bodyA, pair.bodyB) });
        continue;
      }
      const marbleMeta = a.role === 'marble' ? a : b.role === 'marble' ? b : null;
      const other = marbleMeta === a ? b : marbleMeta === b ? a : null;
      if (!marbleMeta || !other) continue;
      const entry = marbles.get(marbleMeta.id);
      if (!entry || entry.state.caught) continue;
      if (other.tag === 'bell' && !entry.state.chimed[other.id]) {
        entry.state.chimed[other.id] = true;
        events.push({ type: 'chime', id: other.id, note: other.note || 0 });
      }
      const speed = relativeSpeed(pair.bodyA, pair.bodyB);
      if ((other.tag === 'rail' || other.tag === 'seesaw' || other.tag === 'bell') && speed > 1.4 && !entry.state.ticked[other.id]) {
        entry.state.ticked[other.id] = true;
        events.push({ type: 'tick', id: other.id, speed });
      }
    }
    pending.length = 0;
  }

  function sense(events) {
    const gone = [];
    for (const [id, entry] of marbles) {
      const state = entry.state;
      if (state.caught) continue;
      const here = cellPoint(entry.body);
      state.x = here.x;
      state.y = here.y;
      const velocity = cellsPerSec(entry.body);
      state.vx = velocity.x;
      state.vy = velocity.y;
      state.angle = entry.body.angle;
      state.spin = Body.getAngularVelocity(entry.body) * 60;

      if (!Number.isFinite(state.x) || !Number.isFinite(state.y) || state.y > ROWS + 0.45 || state.x < -0.7 || state.x > COLS + 0.7) {
        events.push({ type: 'basket' });
        gone.push(id);
        continue;
      }

      for (const piece of pieces) {
        if (piece.kind === 'cup' && !state.caught) {
          const mouth = cupShape(piece).mouth;
          if (state.x > mouth.left && state.x < mouth.right && state.y > mouth.top && state.y < mouth.bottom) {
            catchMarble(entry, piece, events);
            break;
          }
        }
        if (piece.kind === 'funnel' && !state.passed[piece.id]) {
          const neck = funnelLines(piece).neck;
          if (Math.abs(state.x - neck.x) < neck.reach && state.y > neck.y && state.y < piece.row + 2.15) {
            state.passed[piece.id] = true;
            events.push({ type: 'funnel', id: piece.id });
          }
        }
        if (piece.kind === 'seesaw' && !state.tipped[piece.id]) {
          const pose = seesawPose(piece);
          const crossed = (state.prevX - pose.cx) * (state.x - pose.cx) < 0;
          if (crossed && Math.abs(state.y - pose.cy) < 0.9) {
            state.tipped[piece.id] = true;
            events.push({ type: 'seesaw', id: piece.id });
          }
        }
      }
      state.prevX = state.x;
      state.prevY = state.y;
    }
    for (const id of gone) {
      const entry = marbles.get(id);
      if (!entry) continue;
      sim.remove(entry.body);
      marbles.delete(id);
    }
  }

  function clampSeesaws() {
    for (const item of built) {
      if (item.kind !== 'seesaw') continue;
      if (item.body.angle > SEE_LIMIT) {
        Body.setAngle(item.body, SEE_LIMIT);
        Body.setAngularVelocity(item.body, 0);
      } else if (item.body.angle < -SEE_LIMIT) {
        Body.setAngle(item.body, -SEE_LIMIT);
        Body.setAngularVelocity(item.body, 0);
      }
    }
  }

  function step(ms) {
    const events = [];
    pending.length = 0;
    const frame = clampFrame(Number(ms) || 0);
    if (frame > 0) {
      sim.step(frame);
      for (const entry of marbles.values()) {
        if (!entry.state.caught) capVelocity(entry.body);
      }
      clampSeesaws();
    }
    handleContacts(events);
    sense(events);
    const list = [];
    for (const entry of marbles.values()) {
      const state = entry.state;
      list.push({
        id: state.id,
        x: state.x,
        y: state.y,
        vx: state.vx,
        vy: state.vy,
        angle: state.angle,
        spin: state.spin,
        prevX: state.prevX,
        prevY: state.prevY,
        hue: state.hue,
        chimed: state.chimed,
        passed: state.passed,
        tipped: state.tipped,
        ticked: state.ticked,
        caught: state.caught,
      });
    }
    return { marbles: list, pieces: readPieces(), events, lost: false };
  }

  return {
    syncPieces,
    syncMarbles,
    step,
    destroy() {
      unsubscribe();
      clearPieces();
      for (const entry of marbles.values()) sim.remove(entry.body);
      marbles.clear();
      sim.destroy();
    },
  };
}

function cellPoint(body) {
  return { x: cell(body.position.x), y: cell(body.position.y) };
}

function runTable(pieces, marbles, steps, { record = false } = {}) {
  const table = createTable();
  table.syncPieces(pieces);
  table.syncMarbles(marbles);
  const events = [];
  const frames = [];
  let last = { marbles: [], pieces: pieces || [], events: [], lost: false };
  const count = Math.max(0, steps | 0);
  try {
    for (let i = 0; i < count; i += 1) {
      last = table.step(1000 / 60);
      events.push(...last.events);
      if (!last.marbles.length) {
        return { marbles: [], pieces: last.pieces, events, frames, lost: false };
      }
      if (record && i % 2 === 0) {
        const marble = last.marbles[0];
        frames.push({ x: marble.x, y: marble.y, caught: marble.caught || null });
      }
      if (last.marbles.every((marble) => marble.caught)) break;
    }
  } finally {
    table.destroy();
  }
  return { marbles: last.marbles, pieces: last.pieces, events, frames, lost: false };
}

/** One gentle step. `dt` is seconds. A test step is one 60fps tick. */
export function stepWorld(world, dt = 1 / 60) {
  const seconds = Math.min(Math.max(Number(dt) || 0, 0), 0.05);
  return runTable(world?.pieces || [], world?.marbles || [], seconds > 0 ? 1 : 0);
}

/** Step a single marble. Handy for tests and for the lever. */
export function stepMarble(marble, pieces, dt = 1 / 60) {
  if (marble?.caught) {
    return { marble: { ...marble }, events: [], pieces: pieces || [], lost: false };
  }
  const next = stepWorld({ marbles: [marble], pieces }, dt);
  return {
    marble: next.marbles[0] || null,
    events: next.events,
    pieces: next.pieces,
    lost: false,
  };
}

/** Run until the marble rests in a cup, rolls home, or time is up. */
export function runMarble(pieces, spawn, steps = 900) {
  const done = runTable(pieces, [{
    id: spawn?.id || 'm',
    x: spawn?.x,
    y: spawn?.y,
    vx: spawn?.vx || 0,
    vy: spawn?.vy ?? 0.2,
  }], steps, { record: true });
  return {
    marble: done.marbles[0] || null,
    events: done.events,
    pieces: done.pieces,
    frames: done.frames,
    lost: false,
  };
}

/** The marble after exactly `steps` frames, or sooner if it has already settled. */
export function rollFor(pieces, spawn, steps) {
  const done = runTable(pieces, [{
    id: 'm',
    x: spawn?.x,
    y: spawn?.y,
    vx: spawn?.vx || 0,
    vy: spawn?.vy ?? 0.2,
  }], steps);
  return { marbles: done.marbles, pieces: done.pieces, events: done.events, lost: false };
}

export function canLose() {
  return false;
}

export { MARBLE_R };
