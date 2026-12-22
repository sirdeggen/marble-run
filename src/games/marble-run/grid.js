/**
 * The pegboard. Pieces hang on a wooden grid and snap so their holes
 * land on pegs. Nothing here rolls a marble; that lives in physics.js.
 */

export const COLS = 8;
export const ROWS = 7;

/** View box around the grid, with room for the lever above and the basket below. */
export const VIEW = { x: -0.25, y: -0.55, w: COLS + 0.5, h: ROWS + 1.85 };

export const KINDS = {
  ramp: { w: 2, h: 1 },
  curve: { w: 2, h: 2 },
  funnel: { w: 3, h: 2 },
  chute: { w: 1, h: 2 },
  seesaw: { w: 2, h: 1 },
  bell: { w: 2, h: 1 },
  cup: { w: 1, h: 1 },
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * The peg under a finger. Pegs sit on the integer corners of the cells,
 * from 0 to COLS across and 0 to ROWS down.
 */
export function nearestPeg(px, py, cols = COLS, rows = ROWS) {
  return {
    col: clamp(Math.round(px), 0, cols),
    row: clamp(Math.round(py), 0, rows),
  };
}

/**
 * Where a piece's top-left peg should sit so the piece stays on the board
 * and its holes line up with pegs. `px` and `py` are the finger, in cells.
 */
export function snapToGrid(px, py, kind, cols = COLS, rows = ROWS) {
  const spec = KINDS[kind];
  if (!spec || !Number.isFinite(px) || !Number.isFinite(py)) return null;
  return {
    col: clamp(Math.round(px - spec.w / 2), 0, cols - spec.w),
    row: clamp(Math.round(py - spec.h / 2), 0, rows - spec.h),
  };
}

export function cellsOf(piece) {
  const spec = KINDS[piece.kind];
  const cells = [];
  if (!spec) return cells;
  for (let dy = 0; dy < spec.h; dy += 1) {
    for (let dx = 0; dx < spec.w; dx += 1) {
      cells.push(`${piece.col + dx},${piece.row + dy}`);
    }
  }
  return cells;
}

export function normalizePiece(raw) {
  if (!raw || !KINDS[raw.kind]) return null;
  const spec = KINDS[raw.kind];
  const col = Math.round(Number(raw.col));
  const row = Math.round(Number(raw.row));
  if (!Number.isFinite(col) || !Number.isFinite(row)) return null;
  if (col < 0 || row < 0 || col + spec.w > COLS || row + spec.h > ROWS) return null;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  const turnRaw = Math.round(Number(raw.turn));
  const noteRaw = Math.round(Number(raw.note));
  return {
    id: raw.id,
    kind: raw.kind,
    col,
    row,
    tilt: raw.tilt === 'L' ? 'L' : 'R',
    turn: Number.isFinite(turnRaw) ? ((turnRaw % 4) + 4) % 4 : 0,
    lean: raw.lean === 'L' ? 'L' : 'R',
    note: Number.isFinite(noteRaw) ? Math.max(0, Math.min(6, noteRaw)) : 0,
    fixed: Boolean(raw.fixed),
  };
}

export function fits(piece, pieces, fixed = []) {
  const spec = piece && KINDS[piece.kind];
  if (!spec) return false;
  if (piece.col < 0 || piece.row < 0) return false;
  if (piece.col + spec.w > COLS || piece.row + spec.h > ROWS) return false;
  const taken = new Set();
  for (const other of [...fixed, ...pieces]) {
    if (!other || other.id === piece.id) continue;
    for (const cell of cellsOf(other)) taken.add(cell);
  }
  return cellsOf(piece).every((cell) => !taken.has(cell));
}

export function placePiece(pieces, piece, fixed = []) {
  const clean = normalizePiece(piece);
  if (!clean || !fits(clean, pieces, fixed)) return { pieces, result: 'none' };
  const next = pieces.filter((item) => item.id !== clean.id);
  next.push(clean);
  return { pieces: next, result: 'placed' };
}

export function liftPiece(pieces, id) {
  return pieces.filter((item) => item.id !== id || item.fixed);
}

/** A tap turns a ramp, a curve, a bell, or the seesaw's starting lean. */
export function cyclePiece(piece) {
  if (!piece || piece.fixed) return piece;
  if (piece.kind === 'ramp' || piece.kind === 'bell') {
    return { ...piece, tilt: piece.tilt === 'L' ? 'R' : 'L' };
  }
  if (piece.kind === 'curve') return { ...piece, turn: (piece.turn + 1) % 4 };
  if (piece.kind === 'seesaw') return { ...piece, lean: piece.lean === 'L' ? 'R' : 'L' };
  return piece;
}

export function pieceAt(pieces, col, row) {
  for (let i = pieces.length - 1; i >= 0; i -= 1) {
    const piece = pieces[i];
    const spec = KINDS[piece.kind];
    if (!spec) continue;
    if (col >= piece.col && col < piece.col + spec.w && row >= piece.row && row < piece.row + spec.h) {
      return piece;
    }
  }
  return null;
}
