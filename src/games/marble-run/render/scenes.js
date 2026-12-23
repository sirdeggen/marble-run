// The world behind everything: sky, depth layers, mist, shafts, bokeh, and what is special to each chapter.
import { HOURS } from './palette.js';
import { TAU, bokeh, blurred, drawSoft, frond, grain, litLeaf, makeCanvas, mix, rgba, rng, rr, shafts, silhouetteLayer, vignette } from './recipes.js';

const REF = 886; // sqrt(1024 * 768)
export const scaleOf = (W, H) => Math.sqrt(W * H) / REF;

const FAR = ['#9BE0A8', '#7FD39B', '#B4EDB2'];
const MID = ['#1E8F68', '#147A5A', '#2DA878'];
const NEAR = ['#17855A', '#0F7050', '#27A068'];
// the dry season of the first chapter: straw, tan and dusty olive, a few leaves still green close to the seedlings
const DRY = { FAR: ['#E2CE98', '#D6BE86', '#EBDCAE'], MID: ['#A39253', '#8F7F46', '#B8A262'], NEAR: ['#7E6C34', '#6E5D2C', '#9A8541', '#4F8A45'] };

function tinted(list, hr, amount = 0.14) {
  return list.map((c) => mix(mix(c, hr.sky[2], amount), hr.sky[2], hr.dim));
}

/** Sky and the three depth layers with the mist band. `o`: hour, flavor, seed. */
export function paintWorld(ctx, W, H, o) {
  const dryWorld = o.flavor === 1;
  const hr = dryWorld ? { ...HOURS[o.hour], sky: ['#F6D5B0', '#D3AE74', '#4C3A22'], mist: ['#F0DDBB', 0.34], dim: 0 } : HOURS[o.hour];
  const FARc = dryWorld ? DRY.FAR : FAR; const MIDc = dryWorld ? DRY.MID : MID; const NEARc = dryWorld ? DRY.NEAR : NEAR;
  const S = scaleOf(W, H);
  const area = (W * H) / (1024 * 768);
  const seed = o.seed || 1;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, hr.sky[0]);
  g.addColorStop(0.45, hr.sky[1]);
  g.addColorStop(1, hr.sky[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // a source of light, off screen or a glow at the corner
  const sunX = o.sunX ?? W * 0.82;
  const sunY = o.sunY ?? H * 0.08;
  const sg = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, H * 0.7);
  sg.addColorStop(0, rgba(hr.sun, hr.night ? 0.28 : 0.6));
  sg.addColorStop(0.35, rgba(hr.sun, hr.night ? 0.1 : 0.22));
  sg.addColorStop(1, rgba(hr.sun, 0));
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, W, H);
  if (hr.night) moon(ctx, W, H, S, o);
  if (o.flavor === 3) skyGlimpse(ctx, W, H, S, hr);
  // far trunks
  const tr = rng(seed + 5);
  ctx.save();
  ctx.globalAlpha = hr.night ? 0.55 : 0.4;
  const trunks = blurred((c) => {
    for (let i = 0; i < 6; i += 1) {
      const x = (i + 0.3 + tr() * 0.5) * (W / 6);
      const w = (40 + tr() * 50) * S;
      const gg = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      gg.addColorStop(0, mix('#0C4B3E', hr.sky[2], 0.3));
      gg.addColorStop(0.6, mix('#1B6B52', hr.sky[2], 0.3 + hr.dim * 0.5));
      gg.addColorStop(1, mix('#0A3B3A', hr.sky[2], 0.3));
      c.fillStyle = gg;
      c.fillRect(x - w / 2, -10, w, H * (0.6 + tr() * 0.25));
    }
  }, W, H, 6);
  drawSoft(ctx, trunks, 0, 0, W, H);
  ctx.restore();
  const far = o.flavor === 1 ? { kind: 'frond', colors: tinted(FARc, hr), n: 12, len0: 260 * S, len1: 420 * S } : { kind: 'leaf', colors: tinted(FARc, hr), n: 26, len0: 160 * S, len1: 320 * S };
  ctx.globalAlpha = 0.9;
  drawSoft(ctx, silhouetteLayer(W, H, { ...far, n: Math.round(far.n * area), y0: H * 0.04, y1: H * 0.55, k: 6, seed: seed + 1, angle: 0.2, spread: 3 }), 0, 0, W, H);
  if (o.flavor === 1) drawSoft(ctx, silhouetteLayer(W, H, { kind: 'leaf', colors: tinted(FARc, hr), n: Math.round(14 * area), len0: 160 * S, len1: 300 * S, y0: H * 0.05, y1: H * 0.5, k: 6, seed: seed + 17, spread: 3 }), 0, 0, W, H);
  ctx.globalAlpha = 0.85;
  drawSoft(ctx, silhouetteLayer(W, H, { kind: 'leaf', colors: tinted(MIDc, hr), n: Math.round(22 * area), len0: 150 * S, len1: 300 * S, y0: H * 0.12, y1: H * 0.7, k: 1.5, seed: seed + 2, spread: 3, glow: 0.12, rim: '#F2FFC0' }), 0, 0, W, H);
  ctx.globalAlpha = 1;
  if (!hr.night) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.34;
    drawSoft(ctx, silhouetteLayer(W, H, { kind: 'leaf', colors: ['#F2FF9A', '#C8F26A'], n: Math.round(9 * area), len0: 170 * S, len1: 320 * S, y0: H * 0.0, y1: H * 0.42, k: 5, seed: seed + 6, spread: 3, glow: 0.3 }), 0, 0, W, H);
    ctx.restore();
  }
  if (o.flavor === 1) dryMidground(ctx, W, H, S, hr, seed);
  if (o.flavor === 2) bank(ctx, W, H, S, hr, seed);
  if (o.flavor === 4) fallenLog(ctx, W, H, S, hr, seed);
  if (o.flavor === 5) kapokTrunk(ctx, W, H, S, hr, seed);
  // mist band
  const m = ctx.createLinearGradient(0, H * 0.42, 0, H * 0.72);
  m.addColorStop(0, rgba(hr.mist[0], 0));
  m.addColorStop(0.5, rgba(hr.mist[0], hr.mist[1]));
  m.addColorStop(1, rgba(hr.mist[0], 0));
  ctx.fillStyle = m;
  ctx.fillRect(0, H * 0.42, W, H * 0.3);
  ctx.globalAlpha = 0.9;
  drawSoft(ctx, silhouetteLayer(W, H, { kind: 'leaf', colors: tinted(NEARc, hr), n: Math.round(16 * area), len0: 200 * S, len1: 380 * S, y0: H * 0.2, y1: H * 0.85, k: 2, seed: seed + 3, spread: 3, glow: 0.18 }), 0, 0, W, H);
  ctx.globalAlpha = 1;
  if (!hr.night) { shafts(ctx, W, H, { color: hr.shaft[0], alpha: Math.min(0.5, hr.shaft[1] * 1.7), skew: hr.shaft[2], seed: seed + 4, count: 5 }); shafts(ctx, W, H, { color: '#FFFFFF', alpha: hr.shaft[1] * 0.5, skew: hr.shaft[2], seed: seed + 14, count: 3 }); }
  else shafts(ctx, W, H, { color: hr.shaft[0], alpha: hr.shaft[1] * 0.7, skew: hr.shaft[2], seed: seed + 4, count: 2 });
  bokeh(ctx, W, H, { seed: seed + 9, n: Math.round(24 * area), alpha: hr.night ? 0.5 : 1, color: hr.night ? [200, 230, 150] : [255, 245, 170] });
  if (o.board) setPieces(ctx, W, H, S, hr, o);
}

/**
 * The dry floor's middle distance: hazy trunks of the nearer trees (darker and crisper than the far ones), lianas hanging between them,
 * and two low mist layers. The trunks sit mostly at the sides and the middle ones are pale and soft, so the play pieces stay clear.
 */
function dryMidground(ctx, W, H, S, hr, seed) {
  const r = rng(seed + 31);
  const trunkSpecs = [[0.07, 1.15, 1, 1], [0.27, 0.85, 0.85, 2.5], [0.52, 0.6, 0.5, 5], [0.74, 0.9, 0.85, 2.5], [0.93, 1.2, 1, 1]];
  for (const [fx, wd, alpha, blur] of trunkSpecs) {
    const x = W * fx + (r() - 0.5) * 30 * S;
    const w = (58 + r() * 26) * S * wd;
    const base = H * (0.74 + r() * 0.05);
    const layer = blurred((c) => {
      const gg = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      gg.addColorStop(0, '#2A2010');
      gg.addColorStop(0.5, '#54442A');
      gg.addColorStop(0.82, '#8E7440');
      gg.addColorStop(1, '#CDB06A');
      c.fillStyle = gg;
      c.beginPath();
      c.moveTo(x - w * 0.46, -10);
      c.lineTo(x + w * 0.46, -10);
      c.lineTo(x + w * 0.54, base * 0.7);
      c.quadraticCurveTo(x + w * 0.62, base * 0.95, x + w * 1.15, base + 20 * S);
      c.lineTo(x - w * 1.15, base + 20 * S);
      c.quadraticCurveTo(x - w * 0.62, base * 0.95, x - w * 0.54, base * 0.7);
      c.closePath();
      c.fill();
      // bark furrows and a few knots
      c.strokeStyle = 'rgba(30,22,8,.35)'; c.lineWidth = 2 * S;
      for (let i = 0; i < 9; i += 1) {
        const bx = x + (r() - 0.5) * w * 0.8;
        c.beginPath(); c.moveTo(bx, base * (0.05 + r() * 0.2)); c.bezierCurveTo(bx + 6 * S, base * 0.35, bx - 6 * S, base * 0.55, bx + (r() - 0.5) * 10 * S, base * (0.65 + r() * 0.2)); c.stroke();
      }
      c.fillStyle = 'rgba(40,30,12,.4)';
      c.beginPath(); c.ellipse(x - w * 0.12, base * 0.42, 7 * S, 12 * S, 0, 0, TAU); c.fill();
    }, W, H, blur);
    ctx.save();
    ctx.globalAlpha = alpha;
    drawSoft(ctx, layer, 0, 0, W, H);
    ctx.restore();
  }
  // lianas: a few thin hanging vines, each with a row of small tired leaves
  ctx.save();
  ctx.lineCap = 'round';
  for (const [fx, len] of [[0.19, 0.5], [0.4, 0.34], [0.62, 0.4], [0.82, 0.55]]) {
    const x = W * fx + (r() - 0.5) * 20 * S;
    const sway = (r() - 0.5) * 70 * S;
    ctx.strokeStyle = 'rgba(70,56,26,.6)'; ctx.lineWidth = 3.2 * S;
    ctx.beginPath(); ctx.moveTo(x, -10); ctx.bezierCurveTo(x + sway, H * len * 0.35, x - sway * 0.7, H * len * 0.7, x + sway * 0.3, H * len); ctx.stroke();
    ctx.strokeStyle = 'rgba(214,190,120,.5)'; ctx.lineWidth = 1.2 * S;
    ctx.beginPath(); ctx.moveTo(x + 2 * S, -10); ctx.bezierCurveTo(x + sway + 2 * S, H * len * 0.35, x - sway * 0.7 + 2 * S, H * len * 0.7, x + sway * 0.3 + 2 * S, H * len); ctx.stroke();
    for (let i = 1; i <= 7; i += 1) {
      const t = i / 8; const m = 1 - t;
      const px = m * m * m * x + 3 * m * m * t * (x + sway) + 3 * m * t * t * (x - sway * 0.7) + t * t * t * (x + sway * 0.3);
      const py = m * m * m * -10 + 3 * m * m * t * (H * len * 0.35) + 3 * m * t * t * (H * len * 0.7) + t * t * t * (H * len);
      ctx.save(); ctx.translate(px, py); ctx.rotate((i % 2 ? 1 : -1) * 0.9 + 1.2);
      litLeaf(ctx, { len: 26 * S, wid: 11 * S, seed: i + 3, shadow: false, deep: '#6A5A2A', mid: '#9A8A48', lit: '#D8C27A', veins: 0, wet: false, tip: 0.2 });
      ctx.restore();
    }
  }
  ctx.restore();
  // two layers of low mist drifting between the trunks
  for (const [cy, a, k] of [[0.5, 0.26, 18], [0.66, 0.3, 22]]) {
    const layer = blurred((c) => {
      c.fillStyle = hr.mist[0];
      for (let i = 0; i < 9; i += 1) { c.beginPath(); c.ellipse(W * (i / 8) + (r() - 0.5) * 80 * S, H * cy + (r() - 0.5) * 26 * S, (130 + r() * 110) * S, (16 + r() * 18) * S, 0, 0, TAU); c.fill(); }
    }, W, H, k);
    ctx.save(); ctx.globalAlpha = a; drawSoft(ctx, layer, 0, 0, W, H); ctx.restore();
  }
}

/** What makes each chapter its own place: drawn crisp at the two sides of the board, so the middle stays calm. */
function setPieces(ctx, W, H, S, hr, o) {
  const b = o.board;
  const left = b.x - 10;
  const right = b.x + b.w + 10;
  const r = rng((o.seed || 1) + 70);
  ctx.save();
  if (o.flavor === 1) {
    // tree-fern fronds arching in from the top corners, lit from behind by the dawn
    for (const [x, y, a, f] of [[-20, -10, 0.55, 1], [W + 20, -10, 2.55, 1], [left * 0.5, -30, 0.95, 0.7], [W - (W - right) * 0.5, -30, 2.2, 0.7]]) {
      for (const [col, off] of [[o.flavor === 1 ? 'rgba(78,56,26,.9)' : 'rgba(10,70,52,.9)', 0], [o.flavor === 1 ? 'rgba(206,176,104,.55)' : 'rgba(70,170,110,.55)', -3]]) {
        ctx.save(); ctx.translate(x + off, y + off); ctx.rotate(a); frond(ctx, 330 * S * f, col, r); ctx.restore();
      }
    }
  } else if (o.flavor === 2) {
    // a mossy bank rising at both sides, with stones and a glint of the trickle
    for (const side of [-1, 1]) {
      const x0 = side < 0 ? 0 : W;
      const xw = side < 0 ? left : W - right;
      const g = ctx.createLinearGradient(0, H * 0.45, 0, H);
      g.addColorStop(0, '#6FB84A'); g.addColorStop(0.4, '#3C7A34'); g.addColorStop(1, '#10261C');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x0, H); ctx.lineTo(x0, H * 0.48);
      ctx.quadraticCurveTo(x0 - side * xw * 0.5, H * 0.52, x0 - side * xw * 1.05, H * 0.72);
      ctx.lineTo(x0 - side * xw * 1.1, H); ctx.closePath(); ctx.fill();
      for (let i = 0; i < 40; i += 1) { ctx.fillStyle = r() > 0.5 ? 'rgba(170,230,90,.7)' : 'rgba(90,160,60,.7)'; ctx.beginPath(); ctx.arc(x0 - side * r() * xw, H * (0.55 + r() * 0.3), (4 + r() * 9) * S, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#8A9A98'; ctx.beginPath(); ctx.ellipse(x0 - side * xw * 0.45, H * 0.62, 26 * S, 16 * S, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(x0 - side * xw * 0.45 - 6, H * 0.6, 12 * S, 4 * S, 0, 0, TAU); ctx.fill();
    }
  } else if (o.flavor === 3) {
    // tall heliconias at the sides, their red and orange bracts catching the noon sun
    for (const [x, hh] of [[left * 0.3, 0.62], [left * 0.8, 0.5], [W - (W - right) * 0.3, 0.6], [W - (W - right) * 0.8, 0.48]]) {
      ctx.strokeStyle = '#2C8A4E'; ctx.lineWidth = 7 * S; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, H); ctx.quadraticCurveTo(x + 10 * S, H * (1 - hh * 0.5), x - 8 * S, H * (1 - hh)); ctx.stroke();
      for (let i = 0; i < 5; i += 1) {
        const py = H * (1 - hh) + i * 26 * S; const sd = i % 2 ? 1 : -1;
        ctx.save(); ctx.translate(x - 8 * S + sd * 6 * S, py); ctx.rotate(sd * 0.9 + 0.2);
        litLeaf(ctx, { len: 70 * S, wid: 28 * S, seed: i + 5, shadow: false, tip: 0.4, veins: 0, vein: 0, wet: true, deep: '#B3320E', mid: '#FF5A22', lit: '#FFC24A' });
        ctx.restore();
      }
      for (const sd of [-1, 1]) { ctx.save(); ctx.translate(x, H * 0.95); ctx.rotate(-1.57 + sd * 0.7); litLeaf(ctx, { len: 190 * S, wid: 64 * S, seed: 14, shadow: false, veins: 8, vein: 0.5, wet: false, tip: 0.2 }); ctx.restore(); }
    }
  }
  ctx.restore();
}

function moon(ctx, W, H, S, o) {
  const mx = o.moonX ?? W * 0.8;
  const my = o.moonY ?? H * 0.1;
  const r = 34 * S;
  const g = ctx.createRadialGradient(mx, my, r * 0.2, mx, my, r * 3.4);
  g.addColorStop(0, 'rgba(180,210,255,.45)');
  g.addColorStop(1, 'rgba(180,210,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(mx - r * 4, my - r * 4, r * 8, r * 8);
  const d = ctx.createRadialGradient(mx - r * 0.3, my - r * 0.3, r * 0.1, mx, my, r);
  d.addColorStop(0, '#FFFFFF');
  d.addColorStop(1, '#BFD4F2');
  ctx.fillStyle = d;
  ctx.beginPath();
  ctx.arc(mx, my, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(120,150,200,.25)';
  for (const [a, b, c] of [[-0.3, 0.2, 0.18], [0.35, -0.2, 0.12], [0.1, 0.45, 0.1]]) { ctx.beginPath(); ctx.arc(mx + a * r, my + b * r, c * r, 0, TAU); ctx.fill(); }
}

function skyGlimpse(ctx, W, H, S, hr) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.22);
  g.addColorStop(0, '#CFF6FF');
  g.addColorStop(1, rgba('#E9FBFF', 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H * 0.24);
}

function bank(ctx, W, H, S, hr, seed) {
  // a diagonal mossy bank crossing the lower background, with a thin trickle
  const g = ctx.createLinearGradient(0, H * 0.45, 0, H * 0.95);
  g.addColorStop(0, mix('#4C8B3A', hr.sky[2], 0.3));
  g.addColorStop(1, mix('#1E5A36', hr.sky[2], 0.5));
  ctx.save();
  ctx.globalAlpha = 0.8;
  const bk = blurred((c) => {
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, H * 0.78);
    c.bezierCurveTo(W * 0.3, H * 0.6, W * 0.6, H * 0.64, W, H * 0.46);
    c.lineTo(W, H);
    c.lineTo(0, H);
    c.closePath();
    c.fill();
    const r = rng(seed + 8);
    for (let i = 0; i < 70; i += 1) {
      const x = r() * W;
      c.fillStyle = r() > 0.5 ? 'rgba(150,210,70,.55)' : 'rgba(80,150,50,.55)';
      c.beginPath();
      c.arc(x, H * (0.82 - (x / W) * 0.3) + r() * H * 0.15, 10 + r() * 26, 0, TAU);
      c.fill();
    }
  }, W, H, 3);
  drawSoft(ctx, bk, 0, 0, W, H);
  ctx.restore();
  // trickle
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const t = ctx.createLinearGradient(0, H * 0.7, W, H * 0.6);
  t.addColorStop(0, 'rgba(180,240,240,0)');
  t.addColorStop(0.5, 'rgba(200,250,250,.45)');
  t.addColorStop(1, 'rgba(180,240,240,0)');
  ctx.strokeStyle = t;
  ctx.lineWidth = 5 * S;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.84);
  ctx.bezierCurveTo(W * 0.3, H * 0.74, W * 0.6, H * 0.8, W, H * 0.62);
  ctx.stroke();
  ctx.restore();
}

function fallenLog(ctx, W, H, S, hr, seed) {
  ctx.save();
  ctx.globalAlpha = 0.85;
  const lg = blurred((c) => {
    const y0 = H * 0.6;
    const y1 = H * 0.75;
    const g = c.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, mix('#8B5E3C', hr.sky[2], 0.35));
    g.addColorStop(0.5, mix('#5A3A24', hr.sky[2], 0.4));
    g.addColorStop(1, mix('#2A1A0E', hr.sky[2], 0.4));
    c.fillStyle = g;
    rr(c, -40, y0, W + 80, y1 - y0, (y1 - y0) / 2.2);
    c.fill();
    const r = rng(seed + 3);
    for (let i = 0; i < 4; i += 1) {
      const x = (i + r() * 0.8) * (W / 4);
      c.fillStyle = 'rgba(240,200,140,.55)';
      c.beginPath();
      c.ellipse(x, y0 + 14, 40 + r() * 30, 9, 0, 0, TAU);
      c.fill();
    }
  }, W, H, 3);
  drawSoft(ctx, lg, 0, 0, W, H);
  ctx.restore();
}

function kapokTrunk(ctx, W, H, S, hr, seed) {
  // the pale buttressed trunk and roots fill the right third
  ctx.save();
  const tw = W * 0.3;
  const x0 = W - tw;
  const g = ctx.createLinearGradient(x0, 0, W, 0);
  g.addColorStop(0, mix('#8E8F7E', hr.sky[2], 0.55));
  g.addColorStop(0.5, mix('#B9B9A2', hr.sky[2], 0.5));
  g.addColorStop(1, mix('#70725F', hr.sky[2], 0.6));
  ctx.globalAlpha = 0.95;
  const trunk = blurred((c) => {
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x0 + tw * 0.25, -20);
    c.bezierCurveTo(x0 + tw * 0.2, H * 0.5, x0 - tw * 0.15, H * 0.8, x0 - tw * 0.5, H + 20);
    c.lineTo(W + 40, H + 20);
    c.lineTo(W + 40, -20);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(30,40,30,.25)';
    for (let i = 0; i < 5; i += 1) { c.beginPath(); c.moveTo(x0 + tw * (0.3 + i * 0.15), -20); c.bezierCurveTo(x0 + tw * (0.25 + i * 0.1), H * 0.6, x0 + tw * (0.05 + i * 0.12), H * 0.85, x0 - tw * (0.1 - i * 0.14), H + 20); c.lineWidth = 6; c.strokeStyle = 'rgba(30,40,30,.25)'; c.stroke(); }
  }, W, H, 2);
  drawSoft(ctx, trunk, 0, 0, W, H);
  ctx.restore();
}

/** Calm plate behind the board: the world blurred again, veiled, with a feathered edge. */
export function paintPlate(ctx, W, H, r, hr, feather) {
  const f = feather;
  const reg = { x: r.x - f, y: r.y - f, w: r.w + 2 * f, h: r.h + 2 * f };
  const copy = blurred((g) => g.drawImage(ctx.canvas, 0, 0, W, H), W, H, 4);
  const tmp = makeCanvas(reg.w, reg.h);
  const tg = tmp.getContext('2d');
  tg.imageSmoothingQuality = 'high';
  tg.drawImage(copy, -reg.x, -reg.y, W, H);
  tg.fillStyle = rgba(hr.sky[2], hr.night ? 0.2 : 0.12);
  tg.fillRect(0, 0, reg.w, reg.h);
  const lift = tg.createLinearGradient(0, 0, 0, reg.h);
  lift.addColorStop(0, rgba(hr.sky[0], hr.night ? 0.04 : 0.1));
  lift.addColorStop(1, rgba(hr.sky[0], 0));
  tg.fillStyle = lift;
  tg.fillRect(0, 0, reg.w, reg.h);
  tg.globalCompositeOperation = 'destination-in';
  // a soft rectangular feather: alpha = smooth(distance to the edge / f), built at a quarter of the size
  const mk = 4;
  const mw = Math.max(2, Math.round(reg.w / mk));
  const mh = Math.max(2, Math.round(reg.h / mk));
  const mask = makeCanvas(mw, mh);
  const mg = mask.getContext('2d');
  const img = mg.createImageData(mw, mh);
  const sm = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
  for (let y = 0; y < mh; y += 1) for (let x = 0; x < mw; x += 1) {
    const dx = Math.min(x, mw - 1 - x) * mk;
    const dy = Math.min(y, mh - 1 - y) * mk;
    const a = sm(dx / f) * sm(dy / f);
    const i = (y * mw + x) * 4;
    img.data[i + 3] = Math.round(a * 255);
  }
  mg.putImageData(img, 0, 0);
  tg.imageSmoothingQuality = 'high';
  tg.drawImage(mask, 0, 0, reg.w, reg.h);
  ctx.save();
  ctx.globalAlpha = 0.6;
  ctx.drawImage(tmp, reg.x, reg.y);
  ctx.restore();
}

export function finish(ctx, W, H, hr) {
  vignette(ctx, W, H, hr.night ? 0.62 : 0.5);
  grain(ctx, W, H, 0.06, 'overlay');
}

/** The foreground bitmap: blurred near leaves at the corners (moved by CSS for sway). */
export function paintForeground(W, H, o) {
  const hr = HOURS[o.hour];
  const S = scaleOf(W, H);
  const c = makeCanvas(W * 1.04, H * 1.04);
  const g = c.getContext('2d');
  g.translate(W * 0.02, H * 0.02);
  const r = rng((o.seed || 1) + 40);
  const rims = [];
  const leaves = blurred((b) => {
    const corners = o.corners || [[0, H, -0.75, 1], [W, H, 3.85, 1], [0, 0, 0.8, 0.6], [W, 0, 2.35, 0.6]];
    for (const [cx, cy, a, sz] of corners) {
      const n = o.heavy ? 4 : 3;
      for (let i = 0; i < n; i += 1) {
        b.save();
        b.translate(cx + (r() - 0.5) * 50 * S, cy + (r() - 0.5) * 50 * S);
        b.rotate(a + (r() - 0.5) * 1.0);
        const len = (200 + r() * 170) * S * (sz || 1);
        const wid = len * 0.36;
        const gr = b.createLinearGradient(0, -wid / 2, 0, wid / 2);
        gr.addColorStop(0, mix('#3FBF7A', hr.sky[2], 0.3 + hr.dim * 0.6));
        gr.addColorStop(0.5, mix('#16804F', hr.sky[2], 0.3 + hr.dim * 0.5));
        gr.addColorStop(1, mix('#07352A', hr.sky[2], 0.3 + hr.dim * 0.3));
        b.translate(len * 0.45, 0);
        rims.push({ m: b.getTransform(), len, wid });
        b.fillStyle = gr;
        b.beginPath();
        b.ellipse(0, 0, len / 2, wid / 2, 0, 0, TAU);
        b.fill();
        b.strokeStyle = 'rgba(214,255,150,.45)';
        b.lineWidth = Math.max(3, wid * 0.05);
        b.beginPath();
        b.ellipse(0, 0, len / 2 - 2, wid / 2 - 2, 0, Math.PI * 1.05, Math.PI * 1.9);
        b.stroke();
        b.strokeStyle = 'rgba(214,255,150,.25)';
        b.lineWidth = Math.max(2, wid * 0.03);
        b.beginPath();
        b.moveTo(-len / 2, 0);
        b.lineTo(len / 2, 0);
        b.stroke();
        b.restore();
      }
    }
  }, W, H, 3);
  g.globalAlpha = 0.96;
  drawSoft(g, leaves, 0, 0, W, H);
  // a crisp specular rim on the nearest leaves: the soft body sits behind a sharp edge of light
  g.globalAlpha = 1;
  for (const { m, len, wid } of rims) {
    g.save();
    // the leaves were drawn in a canvas a third of the size: bring the recorded transform back to full size
    g.transform(m.a * 3, m.b * 3, m.c * 3, m.d * 3, m.e * 3, m.f * 3);
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(40,120,70,.35)'; g.lineWidth = Math.max(3, wid * 0.05);
    g.beginPath(); g.ellipse(0, 0, len / 2 - 1, wid / 2 - 1, 0, Math.PI * 0.05, Math.PI * 0.9); g.stroke();
    g.strokeStyle = 'rgba(240,255,176,.75)'; g.lineWidth = Math.max(2, wid * 0.03);
    g.beginPath(); g.ellipse(0, 0, len / 2 - 3, wid / 2 - 3, 0, Math.PI * 1.08, Math.PI * 1.88); g.stroke();
    g.restore();
  }
  return c;
}


/** Soft shafts of light fanned from a point (ox, oy), one per angle in radians; drawn additively. */
export function paintShafts(ctx, ox, oy, angles, len, wid, color, alpha) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const a of angles) {
    const dx = Math.cos(a); const dy = Math.sin(a);
    const g = ctx.createLinearGradient(ox, oy, ox + dx * len, oy + dy * len);
    g.addColorStop(0, rgba(color, alpha)); g.addColorStop(0.7, rgba(color, alpha * 0.35)); g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    const nx = -dy; const ny = dx;
    ctx.beginPath();
    ctx.moveTo(ox + nx * wid * 0.08, oy + ny * wid * 0.08); ctx.lineTo(ox - nx * wid * 0.08, oy - ny * wid * 0.08);
    ctx.lineTo(ox + dx * len - nx * wid, oy + dy * len - ny * wid); ctx.lineTo(ox + dx * len + nx * wid, oy + dy * len + ny * wid);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

/** One strong light for each hour, over the plate and under the ground: this is what tells the chapters apart. */
export function paintLight(ctx, W, H, hourKey, board) {
  const hr = HOURS[hourKey];
  if (!hr || hr.night) return;
  const S = scaleOf(W, H);
  const beams = (ox, oy, angles, len, wid, color, alpha) => {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const a of angles) {
      const dx = Math.cos(a); const dy = Math.sin(a);
      const g = ctx.createLinearGradient(ox, oy, ox + dx * len, oy + dy * len);
      g.addColorStop(0, rgba(color, alpha)); g.addColorStop(0.7, rgba(color, alpha * 0.35)); g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      const nx = -dy; const ny = dx;
      ctx.beginPath();
      ctx.moveTo(ox + nx * wid * 0.08, oy + ny * wid * 0.08); ctx.lineTo(ox - nx * wid * 0.08, oy - ny * wid * 0.08);
      ctx.lineTo(ox + dx * len - nx * wid, oy + dy * len - ny * wid); ctx.lineTo(ox + dx * len + nx * wid, oy + dy * len + ny * wid);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  };
  const glow = (x, y, R, color, alpha, mode = 'lighter') => {
    ctx.save(); ctx.globalCompositeOperation = mode;
    const g = ctx.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, rgba(color, alpha)); g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g; ctx.fillRect(x - R, y - R, 2 * R, 2 * R); ctx.restore();
  };
  const shade = (color, alpha, inner) => {
    ctx.save(); ctx.globalCompositeOperation = 'multiply';
    const g = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * inner, W / 2, H * 0.45, Math.max(W, H) * 0.75);
    g.addColorStop(0, rgba('#FFFFFF', 0)); g.addColorStop(1, rgba(color, alpha));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
  };
  if (hourKey === 'dawn') {
    // a low gold sun just off the left edge: long, flat shafts and a pink haze
    glow(-0.04 * W, 0.62 * H, H * 0.9, '#FFC98A', 0.36);
    beams(-0.05 * W, 0.62 * H, [-0.5, -0.32, -0.16, -0.02, 0.12], W * 1.25, 0.09 * H, '#FFD9A0', 0.15);
    shade('#0C3D3A', 0.5, 0.3);
  } else if (hourKey === 'morning') {
    // a bright morning sun shaft falling from the top left
    glow(0.2 * W, -0.08 * H, H * 0.75, '#FFF6B8', 0.34);
    beams(0.2 * W, -0.1 * H, [0.62, 0.8, 0.98, 1.16, 1.34], H * 1.3, 0.12 * H, '#FFF2A8', 0.17);
    shade('#0A4238', 0.46, 0.34);
  } else if (hourKey === 'noon') {
    // hard light from straight above: a hot spot, dark undersides, deep shadow at the edges
    glow(0.52 * W, -0.06 * H, H * 0.7, '#FFFFFF', 0.36);
    beams(0.52 * W, -0.1 * H, [1.34, 1.46, 1.57, 1.68, 1.8], H * 1.25, 0.06 * H, '#FFFFFF', 0.12);
    shade('#06322E', 0.66, 0.28);
  } else if (hourKey === 'afternoon') {
    // thick amber light from the right
    glow(1.06 * W, 0.28 * H, H * 0.95, '#FFB84A', 0.42);
    beams(1.08 * W, 0.28 * H, [Math.PI - 0.55, Math.PI - 0.34, Math.PI - 0.14, Math.PI + 0.06, Math.PI + 0.26], W * 1.2, 0.1 * H, '#FFC468', 0.16);
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = rgba('#FFB866', 0.18); ctx.fillRect(0, 0, W, H); ctx.restore();
    shade('#3A2A0E', 0.5, 0.32);
  }
}
