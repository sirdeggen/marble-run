// The board: fixed scenery, piece sprites, the log and the wheel, the dew leaf. Everything is drawn at the board scale u.
import { BOARD, BOWL, SEESAW, WHEEL } from '../sim.js';
import { TAU, bladePath, branch, drawSoft, grain, litLeaf, lerp, makeCanvas, mossBranch, rgba, rng, rr, silhouetteLayer, stoneSlab, tracePts } from './recipes.js';

const deg = (d) => (d * Math.PI) / 180;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smoothstep = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

/** The forest floor: the soil strip at y = 7.7 across the board, rising into low hills at the sides, down to the screen's foot. */
export function paintGround(ctx, L, o = {}) {
  const { board: b } = L;
  const u = b.u;
  const W = L.w;
  const H = L.h;
  const y0 = b.y + BOARD.soil * u;
  const flatL = b.x - 0.2 * u;
  const flatR = b.x + b.w + 0.2 * u;
  const rise = Math.min(0.11 * H, Math.max(0, y0 - 0.5 * H));
  const prof = (x) => {
    let r = 0;
    if (x < flatL) r = smoothstep((flatL - x) / Math.max(40, flatL)) * rise;
    else if (x > flatR) r = smoothstep((x - flatR) / Math.max(40, W - flatR)) * rise;
    return y0 - r + Math.sin(x * 0.037) * 2.2 + Math.sin(x * 0.011 + 1) * 3;
  };
  const r = rng(77);
  const dry = !!o.dry;
  ctx.save();
  // the back hill (mossy, a little lighter) behind the front soil
  ctx.save();
  ctx.globalAlpha = 0.85;
  const hg = ctx.createLinearGradient(0, y0 - rise - 30, 0, H);
  hg.addColorStop(0, dry ? '#A08B58' : '#5FA23C');
  hg.addColorStop(1, dry ? '#4A3A22' : '#1E5A32');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 12) ctx.lineTo(x, prof(x) - 0.28 * u - Math.sin(x * 0.02 + 2) * 0.1 * u);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.shadowColor = 'rgba(0,15,10,.55)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = -4;
  const g = ctx.createLinearGradient(0, y0 - rise, 0, H);
  const fd = clamp01((y0 + 1.0 * u - (y0 - rise)) / (H - (y0 - rise)));
  g.addColorStop(0, dry ? '#8A6842' : '#5A3F2B');
  g.addColorStop(fd * 0.35, dry ? '#6A4E32' : '#46301F');
  g.addColorStop(fd, '#13271F');
  g.addColorStop(1, '#08130F');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 12) ctx.lineTo(x, prof(x));
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.save();
  ctx.clip();
  const top = y0 - rise;
  // loam texture: crumbs, pebbles and roots
  for (let i = 0; i < W / 5; i += 1) {
    const x = r() * W;
    const y = lerp(prof(x) + 4, H, Math.pow(r(), 1.4));
    ctx.fillStyle = r() > 0.5 ? 'rgba(20,10,5,.28)' : 'rgba(200,150,100,.12)';
    ctx.beginPath();
    ctx.ellipse(x, y, 2 + r() * 5, 1.5 + r() * 3, r(), 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < W / 40; i += 1) {
    const x = r() * W;
    const y = lerp(prof(x) + 8, H - 6, r() * r());
    const sz = (3 + r() * 7) * (u / 65);
    const pg = ctx.createRadialGradient(x - sz * 0.3, y - sz * 0.3, 0, x, y, sz);
    pg.addColorStop(0, '#B0A08C');
    pg.addColorStop(1, '#3E322A');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(x, y, sz * 1.2, sz * 0.8, 0, 0, TAU);
    ctx.fill();
  }
  ctx.lineCap = 'round';
  for (let i = 0; i < W / 70; i += 1) {
    const x = r() * W;
    ctx.strokeStyle = i % 2 ? '#7B5A38' : '#4B3322';
    ctx.lineWidth = (3 + r() * 6) * (u / 65);
    ctx.beginPath();
    ctx.moveTo(x, prof(x) + 6);
    ctx.bezierCurveTo(x + (r() - 0.5) * 90, prof(x) + 30 + r() * 20, x + (r() - 0.5) * 140, prof(x) + 60, x + (r() - 0.5) * 200, prof(x) + 70 + r() * 80);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,170,.18)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  if (dry) {
    ctx.strokeStyle = 'rgba(25,14,8,.6)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < W / 30; i += 1) {
      let x = r() * W;
      let y = prof(x) + 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 5; k += 1) { x += (r() - 0.5) * 34; y += 5 + r() * 11; ctx.lineTo(x, y); if (r() > 0.7) { ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 40, y + r() * 14); ctx.moveTo(x, y); } }
      ctx.stroke();
    }
  } else {
    // a few glowing spots of moss deeper in the earth
    for (let i = 0; i < 9; i += 1) {
      const x = r() * W;
      ctx.fillStyle = 'rgba(120,190,70,.16)';
      ctx.beginPath();
      ctx.ellipse(x, lerp(prof(x) + 12, H, r()), 30 + r() * 50, 6 + r() * 8, 0, 0, TAU);
      ctx.fill();
    }
  }
  grain(ctx, W, H, 0.14, 'overlay');
  // the lit lip
  ctx.restore();
  ctx.strokeStyle = dry ? 'rgba(245,215,160,.6)' : 'rgba(200,160,110,.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 12) ctx.lineTo(x, prof(x) + 1.5);
  ctx.stroke();
  ctx.restore();
  // velvet moss along the top (dry: sparse dead grass)
  ctx.save();
  for (let i = 0; i < W / (dry ? 6 : 3); i += 1) {
    const x = r() * W;
    const yy = prof(x);
    if (dry) {
      ctx.strokeStyle = r() > 0.5 ? '#B5A460' : '#8A7A44';
      ctx.lineWidth = 1.3;
      const h = (3 + r() * 6) * (u / 65);
      ctx.beginPath();
      ctx.moveTo(x, yy + 2);
      ctx.quadraticCurveTo(x + (r() - 0.5) * 6, yy - h * 0.6, x + (r() - 0.5) * 12, yy - h);
      ctx.stroke();
    } else {
      ctx.fillStyle = `rgba(${90 + r() * 60 | 0},${170 + r() * 50 | 0},${50 + r() * 40 | 0},.9)`;
      ctx.beginPath();
      ctx.arc(x, yy - r() * 2, (2 + r() * 4) * (u / 65), 0, TAU);
      ctx.fill();
      if (r() > 0.6) {
        ctx.strokeStyle = r() > 0.5 ? '#9BE05A' : '#4CAA55';
        ctx.lineWidth = 1.6;
        const h = (5 + r() * 10) * (u / 65);
        ctx.beginPath();
        ctx.moveTo(x, yy);
        ctx.quadraticCurveTo(x + (r() - 0.5) * 6, yy - h * 0.6, x + (r() - 0.5) * 9, yy - h);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
  // small ferns on the hills either side of the board
  for (const [x, dir] of [[Math.max(12, flatL * 0.55), -1], [Math.min(W - 12, flatR + (W - flatR) * 0.45), 1], [Math.max(0, flatL * 0.15), -1], [Math.min(W, flatR + (W - flatR) * 0.85), 1]]) {
    if (x < 0 || x > W) continue;
    const yy = prof(x);
    ctx.save();
    ctx.translate(x, yy + 3);
    for (let i = 0; i < 6; i += 1) {
      ctx.save();
      ctx.rotate(-1.57 + (i - 2.5) * 0.36 + dir * 0.1);
      ctx.translate(26 * (u / 65) + (i % 2) * 6, 0);
      litLeaf(ctx, { len: (60 + (i % 3) * 22) * (u / 65), wid: 18 * (u / 65), seed: i + 70, shadow: false, tip: 0.3, veins: 6, vein: 0.4, wet: false, deep: dry ? '#4A5A2A' : '#0C4B3E', mid: dry ? '#7A8A44' : '#1B8F5E', lit: dry ? '#C2C46A' : '#9BE060' });
      ctx.restore();
    }
    ctx.restore();
  }
  // dark underbrush in front of the lower earth: it holds the controls calmly
  const S = Math.sqrt(W * H) / 886;
  const under = silhouetteLayer(W, H, { kind: 'leaf', colors: ['#0A3A2C', '#0F4A38', '#145A40'], n: Math.round(16 * (W * H) / (1024 * 768)), len0: 150 * S, len1: 320 * S, y0: Math.min(H - 10, y0 + 1.2 * u), y1: H + 30, k: 3, seed: 91, spread: 1.7, angle: -0.35, glow: 0.3, rim: '#9BE060' });
  ctx.save();
  ctx.globalAlpha = 0.95;
  drawSoft(ctx, under, 0, 0, W, H);
  ctx.restore();
  return prof;
}

/** A mossy foreground branch for Audrey and Pip to stand on. */
/**
 * The middle of the picture: two lianas hanging down the sides of the board with big leaves, and a bromeliad on a stub of branch,
 * so that the board is not only blur. Drawn after the plate, crisp, behind the pieces. `dry` (chapter 1): straw leaves, a thin vine.
 */
export function paintMidground(ctx, L, { dry = false, night = false, seed = 3 } = {}) {
  const b = L.board;
  const u = b.u;
  const r = rng(seed + 40);
  const pal = dry
    ? { vine: '#5E4A26', deep: '#5E4D26', mid: '#A38E4C', lit: '#E0CB83' }
    : night ? { vine: '#1D4A3A', deep: '#0A3A30', mid: '#1B7A58', lit: '#6FC77A' } : { vine: '#2E6B34', deep: '#0F5A40', mid: '#2BA062', lit: '#9BE060' };
  ctx.save();
  ctx.lineCap = 'round';
  for (const [fx, len, sd, side] of [[0.035, 0.52, 3, 1], [0.965, 0.42, 8, -1], [0.1, 0.24, 12, 1]]) {
    const x0 = b.x + b.w * fx;
    const pts = [[x0, b.y - 6]];
    let px = x0;
    const n = 9;
    for (let i = 1; i <= n; i += 1) { px += side * 3 + (r() - 0.5) * 0.22 * u; pts.push([px, b.y + (b.h * len * i) / n]); }
    ctx.strokeStyle = 'rgba(0,25,18,.35)'; ctx.lineWidth = 0.1 * u + 3;
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + 3, y + 2) : ctx.moveTo(x + 3, y + 2))); ctx.stroke();
    ctx.strokeStyle = pal.vine; ctx.lineWidth = 0.1 * u;
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,255,160,.35)'; ctx.lineWidth = 0.03 * u;
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x - 0.025 * u, y) : ctx.moveTo(x - 0.025 * u, y))); ctx.stroke();
    for (let i = 2; i < pts.length; i += 1) {
      const [x, y] = pts[i];
      for (const e of [1, -1]) {
        if (r() < 0.25) continue;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(e > 0 ? 0.5 + r() * 0.5 : Math.PI - 0.5 - r() * 0.5);
        ctx.translate((0.24 + r() * 0.12) * u, 0);
        ctx.shadowColor = 'rgba(0,30,22,.4)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
        litLeaf(ctx, { len: (0.56 + r() * 0.3) * u, wid: (0.27 + r() * 0.08) * u, seed: i * 3 + sd, shadow: false, vein: 0.5, veins: 5, wet: !dry, deep: pal.deep, mid: pal.mid, lit: pal.lit, tip: 0.2 });
        ctx.restore();
      }
    }
  }
  // a bromeliad on a stub of branch at the right side
  const bx = b.x + b.w * 0.985;
  const by = b.y + b.h * 0.47;
  branch(ctx, bx + 0.1 * u, by + 0.06 * u, bx - 0.85 * u, by + 0.18 * u, 0.2 * u, { seed: 21 });
  ctx.translate(bx - 0.5 * u, by + 0.02 * u);
  for (let i = 0; i < 11; i += 1) {
    ctx.save();
    ctx.rotate(-Math.PI / 2 + (i - 5) * 0.27);
    ctx.translate(0.34 * u, 0);
    litLeaf(ctx, { len: 0.82 * u, wid: 0.2 * u, seed: i + 50, shadow: false, veins: 0, vein: 0, wet: false, tip: 0.5, deep: dry ? '#6B5A2C' : '#7A1E12', mid: dry ? '#A8944E' : i % 2 ? '#C23A22' : '#2F9A5A', lit: dry ? '#E0CB83' : '#FF8A4A' });
    ctx.restore();
  }
  ctx.restore();
}

export function paintPerch(ctx, x1, x2, y, t) {
  mossBranch(ctx, x1, y + t * 0.2, x2, y + t * 0.2, t, 9);
  ctx.save();
  for (let i = 0; i < 3; i += 1) {
    ctx.save();
    ctx.translate(lerp(x1, x2, 0.15 + i * 0.35), y + t * 0.1);
    ctx.rotate(-1.57 + (i - 1) * 0.55);
    ctx.translate(t * 1.6, 0);
    litLeaf(ctx, { len: t * 3.2, wid: t * 1.0, seed: i + 90, shadow: false, tip: 0.3, veins: 5, vein: 0.5, wet: false });
    ctx.restore();
  }
  ctx.restore();
}

function lichen(ctx, x, y, w, r) {
  ctx.fillStyle = 'rgba(169,209,76,.55)';
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.ellipse(x + (r() - 0.5) * w, y + r() * 14, 6 + r() * 8, 3 + r() * 3, 0, 0, TAU);
    ctx.fill();
  }
}

/** Fixed scenery of a puzzle (branches, trunks, stones, ledges, mounds); the log is drawn live. */
export function paintScenery(ctx, L, puzzle, hr) {
  const u = L.board.u;
  const P0 = (x, y) => [L.board.x + x * u, L.board.y + y * u];
  const r = rng(5);
  const segs = (puzzle.fixed || []).filter((f) => f.type === 'seg');
  const mounds = segs.filter((f) => f.id.startsWith('mound'));
  if (mounds.length) paintMound(ctx, L, mounds);
  for (const f of segs) {
    if (f.id.startsWith('mound')) continue;
    const [x1, y1] = P0(f.x1, f.y1);
    const [x2, y2] = P0(f.x2, f.y2);
    const vertical = Math.abs(f.x1 - f.x2) < 1e-6;
    if (vertical) {
      // a trunk, root or wall: a thick bar standing on the soil, both faces are surfaces
      const t = (f.id === 'root' ? 0.4 : 0.5) * u;
      branch(ctx, x1, y1 - 0.1 * u, x2, y2 + 0.05 * u, t, { seed: Math.round(f.x1 * 7) + 3, lit: '#9A6B45', dark: '#3A2314' });
      // a rotated bar: draw is along the segment direction already (vertical): add lichen and a bromeliad-ish tuft on top
      lichen(ctx, x1, lerp(y1, y2, 0.35), t * 0.6, r);
      ctx.save();
      ctx.translate(x1, y1 - 0.1 * u);
      for (let i = 0; i < 3; i += 1) {
        ctx.save();
        ctx.rotate(-1.57 + (i - 1) * 0.5);
        litLeaf(ctx, { len: 0.7 * u, wid: 0.22 * u, seed: i + 4, shadow: false, tip: 0.2, veins: 3, vein: 0.5, wet: false });
        ctx.restore();
      }
      ctx.restore();
    } else if (f.mat === 'stone') {
      const th = Math.max(0.42 * u, 22);
      stoneSlab(ctx, x1, y1 + th / 2 + 0.04 * u, x2, y2 + th / 2 + 0.04 * u, th, Math.round(f.x1 * 10) + 6);
      grassLip(ctx, x1, y1, x2, y2, u, r);
    } else {
      const th = 0.38 * u;
      const n = Math.hypot(f.x2 - f.x1, f.y2 - f.y1);
      const nx = -(f.y2 - f.y1) / n;
      const ny = (f.x2 - f.x1) / n;
      const off = th / 2 + 0.05 * u;
      branch(ctx, x1 + nx * off * Math.sign(ny || 1), y1 + ny * off * Math.sign(ny || 1), x2 + nx * off * Math.sign(ny || 1), y2 + ny * off * Math.sign(ny || 1), th, { seed: Math.round(f.x1 * 9) + 1 });
      grassLip(ctx, x1, y1, x2, y2, u, r);
      // twig and leaf on the free end
      ctx.save();
      ctx.translate(x2, y2 + th * 0.4);
      ctx.rotate(-0.5);
      litLeaf(ctx, { len: 0.9 * u, wid: 0.3 * u, seed: 9, shadow: false, tip: 0.25, veins: 4, vein: 0.5, wet: false });
      ctx.restore();
    }
  }
}

function grassLip(ctx, x1, y1, x2, y2, u, r) {
  ctx.save();
  ctx.lineCap = 'round';
  const n = Math.round(Math.hypot(x2 - x1, y2 - y1) / 9);
  for (let i = 0; i < n; i += 1) {
    const t = r();
    const x = lerp(x1, x2, t);
    const y = lerp(y1, y2, t) + 1;
    const h = (3 + r() * 6) * (u / 65);
    ctx.strokeStyle = r() > 0.5 ? '#8DD35A' : '#4CAA55';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (r() - 0.5) * 4, y - h * 0.6, x + (r() - 0.5) * 7, y - h);
    ctx.stroke();
  }
  ctx.restore();
}

function paintMound(ctx, L, parts) {
  const u = L.board.u;
  const pts = [];
  for (const f of parts) { pts.push([L.board.x + f.x1 * u, L.board.y + f.y1 * u]); }
  const last = parts.at(-1);
  pts.push([L.board.x + last.x2 * u, L.board.y + last.y2 * u]);
  const yb = L.board.y + BOARD.soil * u + 6;
  const top = pts.reduce((m, p) => Math.min(m, p[1]), 1e9);
  const g = ctx.createLinearGradient(0, top, 0, yb);
  g.addColorStop(0, '#A3B0AE');
  g.addColorStop(0.3, '#7A8A8C');
  g.addColorStop(1, '#3E4E50');
  ctx.save();
  ctx.shadowColor = 'rgba(0,25,20,.5)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(pts[0][0] - 6, yb);
  ctx.lineTo(pts[0][0] - 2, pts[0][1] - 2);
  for (let i = 1; i < pts.length - 1; i += 1) ctx.quadraticCurveTo(pts[i][0] - 0.1 * u, pts[i][1] + 0.05 * u, pts[i][0], pts[i][1] + 0.04 * u);
  ctx.lineTo(pts.at(-1)[0] + 2, pts.at(-1)[1] - 2);
  ctx.lineTo(pts.at(-1)[0] + 6, yb);
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.clip();
  const r = rng(21);
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = 'rgba(169,209,76,.5)';
    ctx.beginPath();
    ctx.ellipse(lerp(pts[0][0], pts.at(-1)[0], r()), lerp(top + 10, yb - 10, r()), 8 + r() * 12, 3 + r() * 4, 0, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1] - 1);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1] - 1);
  ctx.stroke();
  grain(ctx, L.w, L.h, 0.1, 'overlay');
  ctx.restore();
}

/** The dew leaf: a drooping leaf on a twig from the top of the screen, its tip at the source. */
export function paintDewLeaf(ctx, L, src) {
  const u = L.board.u;
  const tx = L.board.x + src.x * u;
  const ty = L.board.y + src.y * u - 0.1 * u;
  const bx = tx - 1.6 * u;
  const by = Math.max(L.board.y + 0.1 * u, ty - 1.1 * u);
  // twig from above the screen to the leaf base
  branch(ctx, bx - 0.55 * u, -0.4 * u, bx, by, 0.2 * u, { seed: Math.round(src.x * 5) + 2, lit: '#7A5232', dark: '#33200F' });
  const ang = Math.atan2(ty - by, tx - bx);
  const len = Math.hypot(tx - bx, ty - by) * 1.1;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(ang);
  ctx.translate(len * 0.5, 0);
  litLeaf(ctx, { len, wid: 0.78 * u, seed: Math.round(src.x * 7) + 2, tip: 0.32, veins: 10, deep: '#0C4B3E', mid: '#1FA56B', lit: '#C2EC6A', light: -1, wet: true });
  ctx.restore();
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  ctx.beginPath();
  ctx.ellipse(tx - 0.12 * u, ty - 0.02 * u, 0.08 * u, 0.025 * u, 0.4, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ---- pieces -----------------------------------------------------------------------------------------------------

const BLADES = {
  leaf: { len: 2.0, thick: 0.58, deep: '#0C4B3E', mid: '#27B068', lit: '#A6E65E' },
  longleaf: { len: 3.2, thick: 0.64, deep: '#0A4636', mid: '#1B9B63', lit: '#8FDA58' },
  cap: { len: 1.6, thick: 0.52, deep: '#0E5C6A', mid: '#2FC0B0', lit: '#C8F7D8' },
};

function drawBlade(ctx, u, b, seed, taut) {
  const len = b.len * u;
  const thick = b.thick * u;
  const pts = bladePath(len, thick, seed);
  ctx.save();
  ctx.translate(0, 0.05 * u);
  ctx.shadowColor = 'rgba(0,30,25,.5)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 7;
  const g = ctx.createLinearGradient(0, 0, 0, thick);
  g.addColorStop(0, b.lit);
  g.addColorStop(0.35, b.mid);
  g.addColorStop(1, b.deep);
  ctx.fillStyle = g;
  tracePts(ctx, pts);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.clip();
  // light through the blade
  ctx.globalCompositeOperation = 'lighter';
  const gl = ctx.createRadialGradient(-len * 0.15, thick * 0.2, 0, -len * 0.15, thick * 0.2, len * 0.55);
  gl.addColorStop(0, 'rgba(220,255,120,.4)');
  gl.addColorStop(1, 'rgba(220,255,120,0)');
  ctx.fillStyle = gl;
  ctx.fillRect(-len, -thick, 2 * len, 3 * thick);
  ctx.globalCompositeOperation = 'source-over';
  // veins
  ctx.strokeStyle = 'rgba(225,255,150,.5)';
  ctx.lineWidth = Math.max(1.2, u * 0.03);
  ctx.beginPath();
  ctx.moveTo(-len * 0.5, thick * 0.3);
  ctx.quadraticCurveTo(0, thick * 0.4, len * 0.5, thick * 0.3);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(225,255,150,.28)';
  ctx.lineWidth = Math.max(0.8, u * 0.016);
  const nv = Math.round(len / (0.2 * u));
  for (let i = 1; i < nv; i += 1) {
    const x = -len / 2 + (i / nv) * len;
    ctx.beginPath();
    ctx.moveTo(x, thick * 0.33);
    ctx.lineTo(x + thick * 0.35, thick * 0.9);
    ctx.moveTo(x, thick * 0.33);
    ctx.lineTo(x + thick * 0.3, thick * 0.02);
    ctx.stroke();
  }
  // wet highlight along the lit top
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.shadowColor = 'rgba(255,255,255,.7)';
  ctx.shadowBlur = 5;
  ctx.beginPath();
  ctx.ellipse(-len * 0.14, thick * 0.12, len * 0.12, thick * 0.04, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(len * 0.2, thick * 0.1, len * 0.05, thick * 0.03, 0, 0, TAU);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  if (taut) {
    // a drum-tight leaf: a bright stretched skin with a rim and a pin at each end
    ctx.strokeStyle = 'rgba(255,255,255,.8)';
    ctx.lineWidth = Math.max(1.5, u * 0.035);
    ctx.beginPath();
    ctx.moveTo(-len * 0.46, thick * 0.1);
    ctx.lineTo(len * 0.46, thick * 0.1);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    ctx.fillRect(-len / 2, thick * 0.05, len, thick * 0.35);
  }
  grain(ctx, len, thick, 0.1, 'overlay');
  ctx.restore();
  ctx.save();
  ctx.translate(0, 0.05 * u);
  ctx.strokeStyle = 'rgba(0,40,30,.6)';
  ctx.lineWidth = 2;
  tracePts(ctx, pts);
  ctx.stroke();
  if (taut) {
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#F5FFD0';
      ctx.strokeStyle = '#2B6A55';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(s * len * 0.47, thick * 0.12, u * 0.06, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawBowl(ctx, u) {
  const h = BOWL.half * u;
  const rise = BOWL.rise * u;
  ctx.save();
  ctx.translate(0, 0.04 * u);
  ctx.shadowColor = 'rgba(0,30,25,.5)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 7;
  const g = ctx.createLinearGradient(0, -rise, 0, 0.3 * u);
  g.addColorStop(0, '#B8EC6A');
  g.addColorStop(0.4, '#22A965');
  g.addColorStop(1, '#0C4B3E');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-h * 1.08, -rise * 1.02);
  ctx.lineTo(0, 0);
  ctx.lineTo(h * 1.08, -rise * 1.02);
  ctx.bezierCurveTo(h * 0.9, 0.34 * u, -h * 0.9, 0.34 * u, -h * 1.08, -rise * 1.02);
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(0,40,30,.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(225,255,150,.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 0.04 * u);
  ctx.lineTo(0, 0.28 * u);
  ctx.stroke();
  ctx.restore();
}

export function drawLog(ctx, u, phi, rest) {
  const h = SEESAW.half * u;
  const lip = SEESAW.lip * u;
  ctx.save();
  ctx.rotate(phi);
  ctx.shadowColor = 'rgba(0,25,20,.5)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 8;
  const t = 0.3 * u;
  const g = ctx.createLinearGradient(0, 0, 0, t);
  g.addColorStop(0, '#B07A4A');
  g.addColorStop(0.4, '#7A4E2E');
  g.addColorStop(1, '#3E2616');
  ctx.fillStyle = g;
  rr(ctx, -h, 0.02 * u, 2 * h, t, t * 0.5);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  // lips
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#6A4228';
    ctx.beginPath();
    ctx.moveTo(s * h, 0.02 * u);
    ctx.quadraticCurveTo(s * h, -lip * 0.9, s * (h - 0.12 * u), -lip);
    ctx.lineTo(s * (h - 0.2 * u), 0.04 * u);
    ctx.closePath();
    ctx.fill();
  }
  ctx.save();
  rr(ctx, -h, 0.02 * u, 2 * h, t, t * 0.5);
  ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,.28)';
  ctx.lineWidth = 1;
  const r = rng(8);
  for (let i = 0; i < 24; i += 1) { const x = -h + r() * 2 * h; const y = 0.05 * u + r() * t * 0.8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 6 + r() * 16, y + (r() - 0.5) * 3); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,225,160,.35)';
  ctx.fillRect(-h, 0.03 * u, 2 * h, 2);
  ctx.restore();
  // end rings
  ctx.fillStyle = '#D9B07C';
  ctx.beginPath();
  ctx.ellipse(-h + 2, 0.02 * u + t / 2, t * 0.14, t * 0.46, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#8B5E3C';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(-h + 2, 0.02 * u + t / 2, t * 0.07, t * 0.28, 0, 0, TAU);
  ctx.stroke();
  // cradle moss in the low lip
  const lowSide = rest === 'L' ? -1 : 1;
  ctx.fillStyle = '#7FB84A';
  ctx.beginPath();
  ctx.ellipse(lowSide * (h - 0.4 * u), 0.02 * u, 0.35 * u, 0.05 * u, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // pivot stump, drawn unrotated
  ctx.save();
  const sg = ctx.createLinearGradient(-0.3 * u, 0, 0.3 * u, 0);
  sg.addColorStop(0, '#5A3A24');
  sg.addColorStop(0.5, '#9A6B45');
  sg.addColorStop(1, '#4A2E1C');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(-0.22 * u, 0.32 * u);
  ctx.lineTo(0.22 * u, 0.32 * u);
  ctx.lineTo(0.34 * u, 1.4 * u);
  ctx.lineTo(-0.34 * u, 1.4 * u);
  ctx.closePath();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fill();
  ctx.restore();
}

export function drawWheel(ctx, u, th) {
  ctx.save();
  ctx.rotate(th);
  // rim ring, hub and four scoops
  ctx.shadowColor = 'rgba(0,25,20,.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 6;
  for (let k = 0; k < 4; k += 1) {
    ctx.save();
    ctx.rotate((k * Math.PI) / 2);
    const len = (WHEEL.r1 - WHEEL.r0 + 0.1) * u;
    const w = 0.34 * u;
    ctx.fillStyle = '#6E4A2C';
    ctx.fillRect(WHEEL.r0 * u, -0.045 * u, len, 0.09 * u);
    // the scoop: a cupped leaf at the end of each spoke
    ctx.translate((WHEEL.r0 + 0.1) * u + len * 0.7, 0);
    const g = ctx.createLinearGradient(0, -w / 2, 0, w / 2);
    g.addColorStop(0, '#B8EC6A');
    g.addColorStop(1, '#0F6B48');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-len * 0.25, -w * 0.5);
    ctx.quadraticCurveTo(len * 0.45, -w * 0.55, len * 0.32, w * 0.05);
    ctx.quadraticCurveTo(len * 0.1, w * 0.35, -len * 0.25, w * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(0,40,30,.6)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
  ctx.shadowColor = 'transparent';
  const hg = ctx.createRadialGradient(-0.04 * u, -0.04 * u, 0, 0, 0, 0.22 * u);
  hg.addColorStop(0, '#E5C08C');
  hg.addColorStop(1, '#5A3A24');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(0, 0, 0.2 * u, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,20,10,.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

const spriteCache = new Map();

/** Draw a straight piece at the origin, rotated by a degrees (positive: right end lower). */
export function drawPiece(ctx, kind, u, a, id = 'p') {
  ctx.save();
  ctx.rotate(deg(a || 0));
  if (kind === 'moss') mossBranch(ctx, -u, 0.22 * u, u, 0.22 * u, 0.46 * u, 4);
  else if (kind === 'bowl') drawBowl(ctx, u);
  else {
    const b = BLADES[kind];
    drawBlade(ctx, u, b, kind === 'cap' ? 5 : kind === 'longleaf' ? 3 : 2, kind === 'cap');
  }
  ctx.restore();
}

/** A cached sprite: { canvas, ox, oy } so the piece's centre lands at (ox, oy) in the canvas (css px units). */
export function sprite(kind, a, u, dpr) {
  const key = `${kind}|${a}|${Math.round(u * 4)}|${dpr}`;
  let s = spriteCache.get(key);
  if (s) return s;
  const R = 2.2 * u;
  const c = makeCanvas(2 * R * dpr, 2 * R * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  g.translate(R, R);
  if (kind === 'seesaw') drawLog(g, u * 0.9, 0, 'R');
  else if (kind === 'wheel') drawWheel(g, u, 0);
  else drawPiece(g, kind, u, a);
  s = { canvas: c, ox: R, oy: R, w: 2 * R, h: 2 * R };
  if (spriteCache.size > 160) spriteCache.clear();
  spriteCache.set(key, s);
  return s;
}

/** The drawing for a basket tile: the piece, fitted in a square. */
export function tileCanvas(kind, size, dpr = 2) {
  const c = makeCanvas(size * dpr, size * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  g.translate(size / 2, size / 2);
  const span = { leaf: 2.0, longleaf: 3.2, moss: 2.0, cap: 1.6, bowl: 1.7, seesaw: 3.4, wheel: 1.6, dew: 1, seedling: 1 }[kind] || 2;
  const u = (size * 0.86) / span;
  if (kind === 'seesaw') { g.translate(0, -0.1 * u); drawLog(g, u, deg(-17), 'L'); }
  else if (kind === 'wheel') drawWheel(g, u, 0.3);
  else if (kind === 'dew') {
    g.rotate(-0.6);
    litLeaf(g, { len: size * 0.74, wid: size * 0.3, seed: 5, tip: 0.3, shadow: false });
  } else if (kind === 'seedling') {
    g.fillStyle = '#6FA032';
    for (const s of [-1, 1]) { g.save(); g.translate(0, size * 0.1); g.rotate(s * 0.9 - Math.PI / 2); litLeaf(g, { len: size * 0.45, wid: size * 0.2, seed: 7, shadow: false, veins: 3, wet: false }); g.restore(); }
  } else drawPiece(g, kind === 'moss' ? 'moss' : kind, u, kind === 'moss' ? 10 : -12);
  return c;
}
