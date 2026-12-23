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
  const POD = phone ? 92 : 104;
  const T = free ? (phone ? 64 : portrait ? 72 : 68) : B; // basket tile
  const PW = phone ? 84 : B; // a text pod is a little wider than tall on a phone, so that its word keeps 15 px type
  const out = { w, h, phone, portrait, orientation: portrait ? 'portrait' : 'landscape', btn: B, tile: T, pw: PW };
  if (!portrait) {
    // two narrow columns of pods, a band for the speech on top and one for the basket below, so the board gets the rest
    const L = phone ? 100 : 112;
    const R = phone ? 100 : 112;
    const topH = phone ? 56 : 66; // the speech row
    const bandH = phone ? 84 : 108; // the basket row (and the soil it sits in)
    const availW = w - L - R - 16 - ins.left - ins.right;
    const top = ins.top + (phone ? 6 : 8) + topH + 4;
    let Hb = h - ins.bottom - bandH - top;
    let Wb = 1.25 * Hb;
    if (Wb > availW) { Wb = availW; Hb = 0.8 * Wb; }
    const bx = ins.left + L + 8 + (availW - Wb) / 2;
    out.board = { x: bx, y: top, w: Wb, h: Hb, u: Wb / 10 };
    const lx = ins.left + (L - B) / 2;
    const rx = w - ins.right - R + (R - B) / 2;
    out.home = rect(lx, ins.top + 10, B, B);
    out.hint = rect(lx, ins.top + 10 + (B + 10), B, B);
    out.undo = rect(lx, ins.top + 10 + 2 * (B + 10), B, B);
    out.visit = rect(lx, ins.top + 10 + 3 * (B + 10), B, B);
    const gap = free ? 4 : 12;
    const fallX = w - ins.right - R + (R - POD) / 2;
    const startMin = ins.left + (free ? 212 : 0);
    const Tu = Math.max(64, Math.min(T, Math.floor((fallX - 8 - startMin - (tiles - 1) * gap) / tiles)));
    const rowY = h - ins.bottom - 8 - Tu;
    const rowW = tiles * Tu + (tiles - 1) * gap;
    const fx = Math.max(startMin, bx + (Wb - rowW) / 2);
    out.tiles = [];
    for (let i = 0; i < tiles; i += 1) out.tiles.push(rect(fx + i * (Tu + gap), rowY, Tu, Tu));
    const py = top;
    out.panel = { turnLeft: rect(rx, py, B, B), turnRight: rect(rx, py + B + 8, B, B), swap: rect(rx, py + 2 * (B + 8), B, B), pickUp: rect(rx, py + 3 * (B + 8), B, B) };
    out.fall = rect(w - ins.right - R + (R - POD) / 2, h - ins.bottom - 8 - POD, POD, POD);
    const SL = 64;
    let sright = w - ins.right - R - 4;
    if (free) {
      out.clear = rect(sright - SL, ins.top + 8, SL, SL);
      out.slots = [0, 1, 2].map((i) => rect(out.clear.x - 8 - (3 - i) * SL - (2 - i) * 8, ins.top + 8, SL, SL));
      sright = out.slots[0].x - 8;
    }
    const sx = ins.left + L + 4;
    out.speech = rect(sx, ins.top + (phone ? 6 : 8), Math.max(200, sright - sx), topH);
    out.sign = rect(bx + Wb / 2 - 160, ins.top + 6, 320, 52);
    out.audrey = { x: ins.left + (phone ? 50 : 64), y: h - ins.bottom - 14, s: phone ? 1.5 : Math.min(2.8, (h * 0.28) / 100) };
    out.pip = { x: ins.left + (phone ? 120 : free ? 168 : 212), y: h - ins.bottom - 14, s: phone ? 0.8 : free ? 0.85 : 1.3 };
    out.hang = rect(ins.left, ins.top, phone ? 150 : 250, h);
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
    out.visit = rect(ins.left + 14 + PW + (phone ? 6 : 10), bandY, PW, B);
    out.speech = rect(ins.left + 14, bandY + B + 6, Wmax, speechH);
    const signX = out.visit.x + PW + 10;
    out.sign = rect(signX, bandY + 4, Math.max(0, out.hint.x - 10 - signX), B - 8);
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
      const SS = 72;
      if (phone) {
        out.slots = [0, 1, 2].map((i) => rect(w / 2 - total / 2 + i * (B + 8) + 40, py + B + 8, B, B));
        out.clear = rect(w / 2 - total / 2 - B / 2 - 8, py + B + 8, B, B);
      } else {
        const span = 3 * SS + 16 + 8 + SS;
        const x1 = mid.x + (mid.w - span) / 2;
        out.slots = [0, 1, 2].map((i) => rect(x1 + i * (SS + 8), bandY + (B - SS) / 2, SS, SS));
        out.clear = rect(x1 + 3 * (SS + 8) + 8, bandY + (B - SS) / 2, SS, SS);
      }
    }
    out.fall = rect(w - ins.right - 12 - POD, by, POD, POD);
    out.audrey = { x: ins.left + (phone ? (free ? 36 : 58) : 62), y: h - ins.bottom - 14, s: phone ? (free ? 1.3 : 1.85) : Math.min(2.8, (h * 0.245) / 100) };
    out.pip = phone ? { x: w - ins.right - POD / 2 - 12, y: h - ins.bottom - 14, s: free ? 0.6 : 0.9 } : { x: ins.left + 236, y: h - ins.bottom - 14, s: 1.3 };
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
  const list = [['home', L.home], ['hint', L.hint], ['undo', L.undo], ['visit', L.visit], ['fall', L.fall]];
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
  const SW = phone ? 98 : 116; // the small pods are wider than tall so that their words keep clear of the frame
  const GAP = phone ? 6 : 10;
  const out = { portrait, home: rect(ins.left + 14, ins.top + 10, B, B), sound: rect(w - ins.right - 14 - SW, ins.top + 10, SW, B), grownups: rect(w - ins.right - 14 - SW, h - ins.bottom - 14 - B, SW, B) };
  const bigW = phone ? 220 : 260;
  const bigH = phone ? 112 : 120;
  const names = hasSave ? ['newGame', 'freePlay', 'forest'] : ['freePlay'];
  const colW = Math.max(bigW, 3 * SW + 2 * GAP);
  let x;
  let y;
  if (portrait) { x = ins.left + w * 0.28 + (w * 0.68 - ins.left - colW) / 2; y = h * 0.585; } else { x = ins.left + w * 0.58 + (w * 0.4 - ins.right - colW) / 2; y = h * 0.34; }
  x = Math.min(x, w - ins.right - 12 - colW); // the row never touches the screen edge
  out.primary = rect(x + (colW - bigW) / 2, y, bigW, bigH);
  const yy = y + bigH + 14;
  const small = hasSave ? 3 : 1;
  const rowW = small * SW + (small - 1) * GAP;
  names.forEach((n, i) => { out[n] = rect(x + (colW - rowW) / 2 + i * (SW + GAP), yy, SW, B); });
  out.sign = portrait ? rect(w * 0.06, h * 0.04, w * 0.88, h * 0.26) : rect(w * 0.08, h * 0.08, w * 0.5, h * 0.3);
  return out;
}
