// Placement rules shared by the game and the search: where a piece may sit.
import { BOARD, PIECES, SEESAW, WHEEL, pieceSegs, build } from './sim.mjs';

const MARGIN = 0.12; // a piece never sits closer than this to another piece or to scenery

function segDist(a, b) {
  const pd = (px, py, s) => {
    const dx = s.x2 - s.x1; const dy = s.y2 - s.y1; const l2 = dx * dx + dy * dy || 1e-9;
    const t = Math.max(0, Math.min(1, ((px - s.x1) * dx + (py - s.y1) * dy) / l2));
    return Math.hypot(px - (s.x1 + t * dx), py - (s.y1 + t * dy));
  };
  const cross = (ax, ay, bx, by) => ax * by - ay * bx;
  const d1x = a.x2 - a.x1; const d1y = a.y2 - a.y1; const d2x = b.x2 - b.x1; const d2y = b.y2 - b.y1;
  const den = cross(d1x, d1y, d2x, d2y);
  if (Math.abs(den) > 1e-9) {
    const t = cross(b.x1 - a.x1, b.y1 - a.y1, d2x, d2y) / den;
    const u = cross(b.x1 - a.x1, b.y1 - a.y1, d1x, d1y) / den;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return 0;
  }
  return Math.min(pd(a.x1, a.y1, b), pd(a.x2, a.y2, b), pd(b.x1, b.y1, a), pd(b.x2, b.y2, a));
}

/** The shapes a piece may sweep through: a plank at both extremes, a wheel as a disc of segments. */
export function footprint(p) {
  if (p.kind === 'seesaw') {
    const out = [];
    for (const sgn of [-1, 0, 1]) {
      const phi = sgn * SEESAW.phi0; const c = Math.cos(phi); const s = Math.sin(phi);
      const ax = p.x - SEESAW.half * c; const ay = p.y - SEESAW.half * s; const bx = p.x + SEESAW.half * c; const by = p.y + SEESAW.half * s;
      out.push({ x1: ax, y1: ay, x2: bx, y2: by });
      out.push({ x1: ax, y1: ay, x2: ax + s * SEESAW.lip, y2: ay - c * SEESAW.lip });
      out.push({ x1: bx, y1: by, x2: bx + s * SEESAW.lip, y2: by - c * SEESAW.lip });
    }
    return out;
  }
  if (p.kind === 'wheel') {
    const out = [];
    for (let k = 0; k < 12; k += 1) {
      const a = (k * Math.PI) / 6;
      out.push({ x1: p.x, y1: p.y, x2: p.x + (WHEEL.r1 + 0.1) * Math.cos(a), y2: p.y + (WHEEL.r1 + 0.1) * Math.sin(a) });
    }
    return out;
  }
  return pieceSegs(p);
}

export function inside(p) {
  for (const s of footprint(p)) {
    for (const [x, y] of [[s.x1, s.y1], [s.x2, s.y2]]) {
      if (x < 0.25 || x > BOARD.w - 0.25 || y < 0.35 || y > BOARD.soil - 0.35) return false;
    }
  }
  return true;
}

/** Valid when everything is on the board and nothing touches anything else. */
export function valid(puzzle, placed) {
  const fixedFoot = [];
  for (const f of puzzle.fixed || []) {
    if (f.type === 'seg') fixedFoot.push(f);
    else if (f.type === 'bowl') fixedFoot.push(...pieceSegs({ ...f, kind: 'bowl' }));
    else fixedFoot.push(...footprint({ ...f, kind: f.type }));
  }
  const feet = placed.map((p) => ({ p, segs: footprint(p) }));
  for (const f of feet) if (!inside(f.p)) return false;
  for (let i = 0; i < feet.length; i += 1) {
    for (const a of feet[i].segs) {
      for (const b of fixedFoot) if (segDist(a, b) < MARGIN) return false;
      for (let j = i + 1; j < feet.length; j += 1) for (const b of feet[j].segs) if (segDist(a, b) < MARGIN) return false;
    }
  }
  // the dew leaf and sprouts keep their own space
  for (const f of feet) {
    for (const s of puzzle.sources || [puzzle.source]) for (const a of f.segs) if (segDist(a, { x1: s.x - 0.2, y1: s.y - 0.3, x2: s.x + 0.2, y2: s.y + 0.1 }) < 0.1) return false;
    for (const t of puzzle.targets) for (const a of f.segs) if (segDist(a, { x1: t.x - 0.5, y1: t.y - 0.3, x2: t.x + 0.5, y2: t.y + 0.3 }) < 0.05) return false;
  }
  return true;
}
