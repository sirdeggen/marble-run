// Where everything sits, in CSS pixels, for any viewport. Pure: no DOM. Section 3.1 of docs/DESIGN.md.
// Board units: 10 wide, 8 tall; u = pixels per unit.

export const IPAD_VIEWS = [[1024, 768], [768, 1024], [1366, 1024], [744, 1133], [1180, 820], [820, 1180]];
export const PHONE_VIEWS = [[390, 844]];
export const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

const rect = (x, y, w, h) => ({ x, y, w, h });

/**
 * `tiles` is the number of basket tiles (3 at most in a puzzle, 9 in free play); `free` turns on the free-play arrangement.
 * Returns the board rect and every control rect. No two control rects overlap.
 */
export function layoutFor(w, h, ins = NO_INSETS, { tiles = 3, free = false } = {}) {
  const phone = Math.min(w, h) < 600;
  const portrait = h >= w;
  const B = phone ? 64 : 84; // main button side
  const POD = phone ? 84 : 96;
  const T = free ? (phone ? 64 : portrait ? 72 : 84) : B; // basket tile
  const PW = phone ? 84 : B; // a text pod is a little wider than tall on a phone, so that its word keeps 15 px type
  const out = { w, h, phone, portrait, orientation: portrait ? 'portrait' : 'landscape', btn: B, tile: T, pw: PW };
  if (!portrait) {
    const L = phone ? 120 : 156;
    const R = phone ? 156 : 188;
    const availW = w - L - R - 24 - ins.left - ins.right;
    let Wb = availW;
    let Hb = 0.8 * Wb;
    const maxH = h - (phone ? 40 : 64) - (phone ? 70 : 96) - ins.top - ins.bottom;
    if (Hb > maxH) { Hb = maxH; Wb = 1.25 * Hb; }
    const top = ins.top + (phone ? 8 : 64);
    const bx = ins.left + L + 12 + (availW - Wb) / 2;
    out.board = { x: bx, y: top, w: Wb, h: Hb, u: Wb / 10 };
    const lx = ins.left + (L - B) / 2;
    out.home = rect(lx, ins.top + 10, B, B);
    out.hint = rect(lx, ins.top + 10 + B + 10, B, B);
    out.undo = rect(lx, ins.top + 10 + 2 * (B + 10), B, B);
    const cx = w - ins.right - R + (R - (2 * T + 8)) / 2;
    const cols = 2;
    out.tiles = [];
    for (let i = 0; i < tiles; i += 1) out.tiles.push(rect(cx + (i % cols) * (T + 8), ins.top + 10 + Math.floor(i / cols) * (T + 8), T, T));
    const rowsUsed = Math.ceil(tiles / cols);
    const py = ins.top + 10 + rowsUsed * (T + 8) + 6;
    if (free) {
      const rowY = out.board.y + Hb + 8;
      const total = 3 * B + 16 + 18 + 4 * B + 24;
      const sx = out.board.x + (Wb - total) / 2;
      out.slots = [0, 1, 2].map((i) => rect(sx + i * (B + 8), rowY, B, B));
      const gx = sx + 3 * B + 16 + 18;
      out.panel = { turnLeft: rect(gx, rowY, B, B), turnRight: rect(gx + B + 8, rowY, B, B), swap: rect(gx + 2 * (B + 8), rowY, B, B), pickUp: rect(gx + 3 * (B + 8), rowY, B, B) };
      out.clear = rect(lx, ins.top + 10 + 3 * (B + 10), B, B);
    } else {
      out.panel = { turnLeft: rect(cx, py, B, B), turnRight: rect(cx + B + 8, py, B, B), swap: rect(cx, py + B + 8, B, B), pickUp: rect(cx + B + 8, py + B + 8, B, B) };
    }
    out.fall = rect(w - ins.right - R / 2 - POD / 2, h - ins.bottom - POD - 12, POD, POD);
    const sy = free ? out.board.y + Hb + 8 + B + 8 : out.board.y + Hb + 10;
    out.speech = rect(bx, Math.min(sy, h - ins.bottom - 70), Wb, 66);
    out.sign = rect(bx + Wb / 2 - 160, ins.top + 6, 320, 52);
    out.audrey = { x: ins.left + L * 0.4, y: h - ins.bottom - 20, s: phone ? 1.5 : Math.min(2.5, (h * 0.29) / 100) };
    out.pip = { x: ins.left + L * 0.76, y: h - ins.bottom - 20, s: phone ? 0.8 : 1.0 };
    out.hang = rect(ins.left, ins.top, L, h);
    out.centre = { x: out.board.x + Wb / 2, y: out.board.y + Hb / 2 };
  } else {
    const bandY = ins.top + 8;
    const speechH = phone ? 96 : 70;
    const Wmax = w - 28 - ins.left - ins.right;
    const bandBottom = bandY + B + 6 + speechH + 6;
    const fallX = w - ins.right - 12 - POD;
    const x0 = ins.left + (phone ? 10 : 128);
    const room = fallX - 10 - x0;
    const most = Math.max(1, Math.floor((room + 8) / (T + 8)));
    const rows = Math.max(1, Math.ceil(tiles / most));
    const perRow = Math.ceil(tiles / rows);
    const rowsH = Math.max(rows * (T + 8), POD + 8);
    const bottomNeed = (phone ? 10 : 12) + rowsH + B + 8 + 10 + (free && phone ? B + 8 : 0);
    let Wb = Wmax;
    let Hb = 0.8 * Wb;
    if (bandBottom + Hb > h - ins.bottom - bottomNeed) { Hb = h - ins.bottom - bottomNeed - bandBottom; Wb = Hb / 0.8; }
    const bx = ins.left + 14 + (Wmax - Wb) / 2;
    out.board = { x: bx, y: bandBottom, w: Wb, h: Hb, u: Wb / 10 };
    out.home = rect(ins.left + 14, bandY, PW, B);
    out.undo = rect(w - ins.right - 14 - PW, bandY, PW, B);
    out.hint = rect(w - ins.right - 14 - 2 * PW - 10, bandY, PW, B);
    out.speech = rect(ins.left + 14, bandY + B + 6, Wmax, speechH);
    out.sign = rect(ins.left + 14 + PW + 10, bandY + 4, Wmax - 2 * (PW + 10) - 2 * PW - 10 - 10, B - 8);
    const by = bandBottom + Hb + (phone ? 8 : 10);
    out.tiles = [];
    for (let i = 0; i < tiles; i += 1) {
      const r = Math.floor(i / perRow);
      const c = i % perRow;
      const n = r === rows - 1 ? tiles - perRow * (rows - 1) : perRow;
      const rw = n * T + (n - 1) * 8;
      out.tiles.push(rect(x0 + (room - rw) / 2 + c * (T + 8), by + r * (T + 8), T, T));
    }
    const py = by + rowsH;
    const gx = ins.left + (w - ins.left - ins.right - (4 * PW + 24)) / 2;
    out.panel = { turnLeft: rect(gx, py, PW, B), turnRight: rect(gx + PW + 8, py, PW, B), swap: rect(gx + 2 * (PW + 8), py, PW, B), pickUp: rect(gx + 3 * (PW + 8), py, PW, B) };
    if (free) {
      const mid = out.sign;
      const total = 3 * B + 16;
      if (phone) {
        out.slots = [0, 1, 2].map((i) => rect(w / 2 - total / 2 + i * (B + 8) + 40, py + B + 8, B, B));
        out.clear = rect(w / 2 - total / 2 - B / 2 - 8, py + B + 8, B, B);
      } else {
        out.slots = [0, 1, 2].map((i) => rect(mid.x + (mid.w - total) / 2 + i * (B + 8), bandY, B, B));
        out.clear = rect(ins.left + 14, py, PW, B);
      }
    }
    out.fall = rect(w - ins.right - 12 - POD, by, POD, POD);
    out.audrey = { x: ins.left + (phone ? 36 : 62), y: h - ins.bottom - 14, s: phone ? 1.3 : Math.min(2.8, (h * 0.245) / 100) };
    out.pip = { x: w - ins.right - POD / 2 - 12, y: h - ins.bottom - 14, s: phone ? 0.6 : 0.9 };
    out.hang = null;
    out.centre = { x: out.board.x + Wb / 2, y: out.board.y + Hb / 2 };
  }
  return out;
}

/** Where the speech leaf must not sit: the stored target region of the puzzle, in screen px. */
export function overlaps(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** Board units to screen px. */
export function px(L, x, y) {
  return { x: L.board.x + x * L.board.u, y: L.board.y + y * L.board.u };
}

/** Screen px to board units. */
export function unpx(L, x, y) {
  return { x: (x - L.board.x) / L.board.u, y: (y - L.board.y) / L.board.u };
}

/** Every control rectangle of a layout, named. */
export function controls(L) {
  const list = [['home', L.home], ['hint', L.hint], ['undo', L.undo], ['fall', L.fall]];
  L.tiles.forEach((t, i) => list.push([`tile${i}`, t]));
  for (const [k, v] of Object.entries(L.panel)) list.push([k, v]);
  return list;
}

/**
 * The title scene: the primary button (Begin or Continue), then New game / Free play / Forest, and the three corner pods.
 * Landscape: a column on the right half. Portrait: a column at x 28..96 per cent, y 48..92 per cent.
 */
export function titleLayout(w, h, ins = NO_INSETS, { hasSave = false } = {}) {
  const phone = Math.min(w, h) < 600;
  const B = phone ? 64 : 84;
  const portrait = h >= w;
  const SW = phone ? 92 : 104; // the small pods are wider than tall so that their words have room
  const out = { portrait, home: rect(ins.left + 14, ins.top + 10, B, B), sound: rect(w - ins.right - 14 - SW, ins.top + 10, SW, B), grownups: rect(w - ins.right - 14 - SW, h - ins.bottom - 14 - B, SW, B) };
  const bigW = phone ? 220 : 260;
  const bigH = phone ? 112 : 120;
  const names = hasSave ? ['newGame', 'freePlay', 'forest'] : ['freePlay'];
  const colW = Math.max(bigW, 3 * SW + 20);
  let x;
  let y;
  if (portrait) { x = ins.left + w * 0.28 + (w * 0.68 - ins.left - colW) / 2; y = h * 0.5; } else { x = ins.left + w * 0.58 + (w * 0.4 - ins.right - colW) / 2; y = h * 0.34; }
  out.primary = rect(x + (colW - bigW) / 2, y, bigW, bigH);
  const yy = y + bigH + 14;
  const small = hasSave ? 3 : 1;
  const rowW = small * SW + (small - 1) * 10;
  names.forEach((n, i) => { out[n] = rect(x + (colW - rowW) / 2 + i * (SW + 10), yy, SW, B); });
  out.sign = portrait ? rect(w * 0.06, h * 0.04, w * 0.88, h * 0.26) : rect(w * 0.08, h * 0.08, w * 0.5, h * 0.3);
  return out;
}
