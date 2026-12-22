/**
 * Rail shapes in pegboard cells. Physics builds rigid bodies from these
 * lines, and the picture draws the same lines, so the marble sits on the wood.
 * Y grows down the board. A plank's top face is the line a marble rolls on.
 */

import { KINDS } from './grid.js';

/** Marble radius, in cells. Small enough for the chute, big enough to see. */
export const MARBLE_R = 0.155;

/** How thick a wooden rail is, in cells. */
export const RAIL = 0.16;

const CURVES = {
  0: [[0.4, 0.1], [0.72, 0.52], [1.16, 1.0], [1.58, 1.46], [1.92, 1.9]],
  1: [[1.6, 0.1], [1.28, 0.52], [0.84, 1.0], [0.42, 1.46], [0.08, 1.9]],
  2: [[1.92, 0.22], [1.5, 0.58], [1.02, 1.02], [0.62, 1.48], [0.78, 1.92]],
  3: [[0.08, 0.22], [0.5, 0.58], [0.98, 1.02], [1.38, 1.48], [1.22, 1.92]],
};

function turnOf(piece) {
  const turn = Math.round(Number(piece?.turn) || 0);
  return ((turn % 4) + 4) % 4;
}

/**
 * A straight rail. The downhill end sticks out a little so a marble
 * can reach the next piece instead of falling in the crack.
 */
export function railLine(piece, { drop = 0.88, inset = 0.1, extend = 0.22 } = {}) {
  const spec = KINDS[piece.kind];
  const width = spec?.w || 2;
  const yHi = piece.row + (1 - drop) / 2;
  const yLo = piece.row + (1 + drop) / 2;
  const x1 = piece.col + inset;
  const x2 = piece.col + width - inset;
  const downRight = piece.tilt !== 'L';
  const y1 = downRight ? yHi : yLo;
  const y2 = downRight ? yLo : yHi;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  return {
    x1,
    y1,
    x2: x2 + (dx / len) * extend,
    y2: y2 + (dy / len) * extend,
  };
}

export function curvePoints(piece) {
  const local = CURVES[turnOf(piece)] || CURVES[0];
  return local.map(([x, y]) => [piece.col + x, piece.row + y]);
}

/** Where the seesaw board pivots, and how far it leans. */
export function seesawPose(piece) {
  const angle = Number.isFinite(piece?.angle)
    ? piece.angle
    : (piece?.lean === 'L' ? -0.26 : 0.26);
  return {
    cx: piece.col + 1,
    cy: piece.row + 0.56,
    len: 1.76,
    thickness: 0.15,
    angle,
  };
}

export function cupShape(piece) {
  const x = piece.col;
  const y = piece.row;
  return {
    x,
    y,
    left: [x + 0.1, y + 0.06, x + 0.28, y + 0.74],
    right: [x + 0.9, y + 0.06, x + 0.72, y + 0.74],
    floor: [x + 0.24, y + 0.8, x + 0.76, y + 0.8],
    rest: { x: x + 0.5, y: y + 0.64 },
    mouth: { left: x + 0.2, right: x + 0.8, top: y + 0.34, bottom: y + 0.92 },
  };
}

export function funnelLines(piece) {
  const x = piece.col;
  const y = piece.row;
  return {
    left: [x + 0.16, y + 0.08, x + 1.22, y + 1.7],
    right: [x + 2.84, y + 0.08, x + 1.78, y + 1.7],
    neck: { x: x + 1.5, y: y + 1.62, reach: 0.42 },
  };
}

export function chuteLines(piece) {
  const x = piece.col;
  const y = piece.row;
  return {
    left: [x + 0.22, y + 0.42, x + 0.22, y + 1.98],
    right: [x + 0.78, y + 0.42, x + 0.78, y + 1.98],
    flareL: [x - 0.08, y - 0.02, x + 0.22, y + 0.48],
    flareR: [x + 1.08, y - 0.02, x + 0.78, y + 0.48],
  };
}

function plank(line, tag, thickness = RAIL) {
  return { type: 'plank', tag, thickness, x1: line[0], y1: line[1], x2: line[2], y2: line[3] };
}

function plankEnds(line, tag, thickness = RAIL) {
  return {
    type: 'plank',
    tag,
    thickness,
    x1: line.x1,
    y1: line.y1,
    x2: line.x2,
    y2: line.y2,
  };
}

/**
 * Collider parts for one piece. `tag` is what a touch means
 * (a bell chimes, a cup holds).
 */
export function partsOf(piece) {
  if (!piece || !KINDS[piece.kind]) return [];
  if (piece.kind === 'ramp') {
    return [plankEnds(railLine(piece), 'rail')];
  }
  if (piece.kind === 'bell') {
    return [plankEnds(railLine(piece, { drop: 0.62, extend: 0.18 }), 'bell')];
  }
  if (piece.kind === 'curve') {
    const points = curvePoints(piece);
    const parts = [];
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      const pad = 0.06;
      parts.push({
        type: 'plank',
        tag: 'rail',
        thickness: RAIL,
        x1: a[0] - (dx / len) * pad,
        y1: a[1] - (dy / len) * pad,
        x2: b[0] + (dx / len) * pad,
        y2: b[1] + (dy / len) * pad,
      });
    }
    return parts;
  }
  if (piece.kind === 'funnel') {
    const lines = funnelLines(piece);
    return [plank(lines.left, 'rail'), plank(lines.right, 'rail')];
  }
  if (piece.kind === 'chute') {
    const lines = chuteLines(piece);
    return [
      plank(lines.flareL, 'rail', 0.14),
      plank(lines.flareR, 'rail', 0.14),
      plank(lines.left, 'rail', 0.14),
      plank(lines.right, 'rail', 0.14),
    ];
  }
  if (piece.kind === 'seesaw') {
    const pose = seesawPose(piece);
    return [{ type: 'seesaw', tag: 'seesaw', ...pose }];
  }
  if (piece.kind === 'cup') {
    const cup = cupShape(piece);
    return [
      plank(cup.left, 'cup-wall', 0.12),
      plank(cup.right, 'cup-wall', 0.12),
      plank(cup.floor, 'cup-floor', 0.12),
    ];
  }
  return [];
}

/** Center of a plank body, shifted so the top face lies on the rail line. */
export function plankPose(part) {
  const x1 = part.x1;
  const y1 = part.y1;
  const x2 = part.x2;
  const y2 = part.y2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 0.001;
  const angle = Math.atan2(dy, dx);
  const thickness = part.thickness || RAIL;
  return {
    cx: (x1 + x2) / 2 - Math.sin(angle) * thickness / 2,
    cy: (y1 + y2) / 2 + Math.cos(angle) * thickness / 2,
    angle,
    len,
    thickness,
  };
}
