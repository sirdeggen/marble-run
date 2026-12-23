// The title illustration: dawn in the rain forest, the name lettered into a hanging leaf sign,
// a dewdrop that gathers at its tip and falls into a broad leaf, Pip asleep, Audrey under a leaf umbrella.
import { Audrey, Pip } from './characters.js';
import { drawBead, drawDrop } from './drop.js';
import { branch, litLeaf, mossBranch, TAU, clamp, lerp, tracePts, vine, rng } from './recipes.js';
import { titleLayout } from '../layout.js';
import { paintPerch } from './board.js';
import { finish, paintShafts, paintWorld, scaleOf } from './scenes.js';
import { HOURS } from './palette.js';
import { plantSprite } from './plants.js';

const FONT = "800 100px Grandstander, 'Andika', sans-serif";

export function titleGeom(W, H, T) {
  const portrait = H >= W;
  const S = scaleOf(W, H);
  const f1 = portrait ? Math.min(112, W * 0.15) : Math.min(128, W * 0.1);
  const f2 = f1 * 0.75;
  const pw = portrait ? W * 0.9 : Math.min(W * 0.56, f1 * 5.9);
  const ph = (f1 + f2) * 1.28 + f1 * 0.62;
  const px0 = portrait ? W * 0.05 : W * 0.06;
  const phone = Math.min(W, H) < 600;
  const py0 = portrait ? H * (phone ? 0.095 : 0.03) : H * 0.05;
  const sign = { x: px0, y: py0, w: pw, h: ph, f1, f2, tipX: px0 + pw / 2, tipY: py0 + ph };
  const leafLen = portrait ? W * 0.5 : W * 0.28;
  const leaf = portrait
    ? { cx: W * 0.5, cy: sign.tipY + (H * 0.07 + 90 * S), len: leafLen, wid: leafLen * 0.42, ang: -0.05 }
    : { cx: Math.max(sign.tipX, W * 0.27) + W * 0.03, cy: H * 0.62, len: leafLen, wid: leafLen * 0.4, ang: -0.06 };
  leaf.cx = sign.tipX + (portrait ? 0 : W * 0.01);
  const audrey = portrait ? { x: W * 0.15, y: H * 0.93, s: (H * 0.27) / 100 } : { x: W * 0.12, y: H * 0.9, s: (H * 0.3) / 100 };
  const pip = { x: leaf.cx - leaf.len * 0.34, y: leaf.cy - leaf.wid * 0.02, s: 1.75 * S };
  return { portrait, S, sign, leaf, audrey, pip, sun: { x: W * 0.8, y: H * 0.1 } };
}

function drawSign(ctx, g) {
  const { x, y, w, h } = g.sign;
  const hang = (px, py) => { ctx.strokeStyle = '#2E6B34'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px, -10); ctx.bezierCurveTo(px + 8, py * 0.3, px - 8, py * 0.7, px, py); ctx.stroke(); };
  hang(x + w * 0.2, y + h * 0.06);
  hang(x + w * 0.8, y + h * 0.06);
  ctx.save();
  // plaque: a shield of leaf with a pointed bottom tip
  const cub = (p0, p1, p2, p3, t) => { const u = 1 - t; return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]; };
  const pts = [];
  const N = 30;
  const TL = [x, y + h * 0.1];
  const TR = [x + w, y + h * 0.1];
  const TIP = [x + w / 2, y + h];
  for (let i = 0; i <= N; i += 1) { const t = i / N; pts.push([lerp(TL[0], TR[0], t), TL[1] - Math.sin(t * Math.PI) * h * 0.08 + Math.sin(t * 40) * 0.8]); }
  for (let i = 1; i <= N; i += 1) pts.push(cub(TR, [x + w * 1.02, y + h * 0.62], [x + w * 0.66, y + h * 0.8], TIP, i / N));
  for (let i = 1; i < N; i += 1) pts.push(cub(TIP, [x + w * 0.34, y + h * 0.8], [x - w * 0.02, y + h * 0.62], TL, i / N));
  ctx.shadowColor = 'rgba(0,30,25,.55)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 14;
  const gr = ctx.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, '#3FB070');
  gr.addColorStop(0.45, '#17835A');
  gr.addColorStop(1, '#0A4A38');
  ctx.fillStyle = gr;
  tracePts(ctx, pts);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.save();
  tracePts(ctx, pts);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  const gl = ctx.createRadialGradient(x + w * 0.7, y + h * 0.1, 0, x + w * 0.7, y + h * 0.1, w * 0.6);
  gl.addColorStop(0, 'rgba(255,240,170,.5)');
  gl.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = gl;
  ctx.fillRect(x, y, w, h);
  ctx.globalCompositeOperation = 'source-over';
  // veins running to the tip
  ctx.strokeStyle = 'rgba(210,255,150,.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.lineWidth = 1.4;
  for (let i = -6; i <= 6; i += 1) {
    if (!i) continue;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + h * 0.1 + Math.abs(i) * h * 0.04);
    ctx.quadraticCurveTo(x + w / 2 + i * w * 0.05, y + h * 0.4, x + w / 2 + i * w * 0.085, y + h * (0.42 + Math.abs(i) * 0.03));
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(210,255,150,.75)';
  ctx.lineWidth = 3;
  tracePts(ctx, pts);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,40,30,.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
  // lettering
  const fit = (text, size) => { ctx.font = FONT.replace('100px', `${size}px`); return ctx.measureText(text).width; };
  let f1 = g.sign.f1;
  const maxW = w * 0.82;
  const m1 = fit('Dewdrop', f1);
  if (m1 > maxW) f1 *= maxW / m1;
  const f2 = f1 * 0.75;
  const cy1 = y + h * 0.34;
  const cy2 = cy1 + (f1 + f2) * 0.5 * 0.88;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [text, size, cy] of [['Dewdrop', f1, cy1], ['Run', f2, cy2]]) {
    ctx.font = FONT.replace('100px', `${size}px`);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0A3B3A';
    ctx.lineWidth = Math.max(6, size * 0.06);
    ctx.shadowColor = 'rgba(0,30,25,.6)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 4;
    ctx.strokeText(text, x + w / 2, cy);
    ctx.shadowColor = 'transparent';
    const lg = ctx.createLinearGradient(0, cy - size * 0.5, 0, cy + size * 0.5);
    lg.addColorStop(0, '#FFFBE0');
    lg.addColorStop(1, '#FFF1A8');
    ctx.fillStyle = lg;
    ctx.fillText(text, x + w / 2, cy);
    // lime inner glow
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.strokeStyle = 'rgba(190,240,90,.55)';
    ctx.lineWidth = size * 0.05;
    ctx.strokeText(text, x + w / 2, cy);
    ctx.restore();
  }
  // bromeliads tucked into the lower corners and a vine
  vine(ctx, x + w * 0.04, y + h * 0.35, h * 0.55, 3, 1);
  vine(ctx, x + w * 0.96, y + h * 0.3, h * 0.6, 8, -1);
  for (const sx of [x + w * 0.1, x + w * 0.9]) {
    ctx.save();
    ctx.translate(sx, y + h * 0.62);
    for (let i = 0; i < 7; i += 1) {
      ctx.save();
      ctx.rotate(-3 + i * 0.42);
      ctx.translate(14, 0);
      litLeaf(ctx, { len: 40, wid: 11, seed: i + 4, shadow: false, tip: 0.4, veins: 2, vein: 0.4, wet: false, deep: '#7A0F12', mid: '#D6342C', lit: '#FF9A5A' });
      ctx.restore();
    }
    ctx.restore();
  }
}

export function paintTitle(ctx, W, H) {
  const g = titleGeom(W, H);
  const hr = HOURS.dawn;
  paintWorld(ctx, W, H, { hour: 'dawn', flavor: 1, seed: 31, sunX: g.sun.x, sunY: g.sun.y });
  // the huge kapok trunk at the right edge
  const tw = W * (g.portrait ? 0.2 : 0.24);
  const tg = ctx.createLinearGradient(W - tw, 0, W, 0);
  tg.addColorStop(0, '#9AA08A');
  tg.addColorStop(0.45, '#C8C9B0');
  tg.addColorStop(1, '#6E7260');
  ctx.save();
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(W - tw * 0.8, -10);
  ctx.bezierCurveTo(W - tw * 0.95, H * 0.5, W - tw * 1.4, H * 0.82, W - tw * 1.9, H + 10);
  ctx.lineTo(W + 10, H + 10);
  ctx.lineTo(W + 10, -10);
  ctx.closePath();
  ctx.fill();
  ctx.clip();
  const r = rng(5);
  ctx.strokeStyle = 'rgba(40,50,40,.28)';
  for (let i = 0; i < 14; i += 1) { ctx.lineWidth = 2 + r() * 5; ctx.beginPath(); const x0 = W - tw * (0.7 - r() * 0.7); ctx.moveTo(x0, -10); ctx.bezierCurveTo(x0 - 20, H * 0.5, x0 - 60 - r() * 60, H * 0.85, x0 - 90 - r() * 120, H + 10); ctx.stroke(); }
  for (let i = 0; i < 10; i += 1) { ctx.fillStyle = 'rgba(70,60,50,.4)'; const x0 = W - tw * (0.6 - r() * 0.6); const y0 = r() * H * 0.9; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + 14, y0 + 6); ctx.lineTo(x0, y0 + 14); ctx.closePath(); ctx.fill(); }
  const shade = ctx.createLinearGradient(W - tw * 1.8, 0, W, 0);
  shade.addColorStop(0, 'rgba(10,50,40,.0)');
  shade.addColorStop(1, 'rgba(10,50,40,.35)');
  ctx.fillStyle = shade;
  ctx.fillRect(W - tw * 2, 0, tw * 2, H);
  ctx.restore();
  // the sun glow at the top right, nothing over it
  const sg = ctx.createRadialGradient(g.sun.x, g.sun.y, 0, g.sun.x, g.sun.y, H * 0.34);
  sg.addColorStop(0, 'rgba(255,236,170,.9)');
  sg.addColorStop(0.3, 'rgba(255,214,140,.38)');
  sg.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, W, H);
  // shafts of the low sun, falling across the sign and the little leaf Pip sleeps on
  paintShafts(ctx, g.sun.x, g.sun.y, g.portrait ? [1.75, 1.95, 2.15, 2.35] : [1.95, 2.15, 2.35, 2.55, 2.75], H * 1.25, H * 0.11, '#FFE2A8', 0.2);
  // ground mist and ground
  const m = ctx.createLinearGradient(0, H * 0.55, 0, H * 0.8);
  m.addColorStop(0, 'rgba(251,227,216,0)');
  m.addColorStop(0.5, 'rgba(251,227,216,.35)');
  m.addColorStop(1, 'rgba(251,227,216,0)');
  ctx.fillStyle = m;
  ctx.fillRect(0, H * 0.55, W, H * 0.25);
  // the ground: low mossy floor
  const gy = g.portrait ? H * 0.9 : H * 0.84;
  const gg = ctx.createLinearGradient(0, gy - 40, 0, H);
  gg.addColorStop(0, '#5FA23C');
  gg.addColorStop(0.2, '#3C6E2C');
  gg.addColorStop(1, '#10261C');
  ctx.fillStyle = gg;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 14) ctx.lineTo(x, gy + Math.sin(x * 0.012) * 10 + Math.sin(x * 0.04) * 3);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  // the floor: ferns, small mushrooms with a faint glow, and a few fallen leaves
  {
    const fr = rng(17);
    const hillY = (x) => gy + Math.sin(x * 0.012) * 10 + Math.sin(x * 0.04) * 3;
    for (const fx of [0.3, 0.46, 0.62, 0.8, 0.93]) {
      const x = W * fx;
      const y = hillY(x) + 6;
      ctx.save();
      ctx.translate(x, y);
      for (let i = 0; i < 7; i += 1) {
        ctx.save();
        ctx.rotate(-1.57 + (i - 3) * 0.34 + (fr() - 0.5) * 0.1);
        ctx.translate(30 * g.S, 0);
        litLeaf(ctx, { len: (70 + (i % 3) * 26) * g.S, wid: 20 * g.S, seed: i + 60, shadow: false, tip: 0.3, veins: 6, vein: 0.45, wet: false, deep: '#0C4B3E', mid: '#1B8F5E', lit: '#9BE060' });
        ctx.restore();
      }
      ctx.restore();
    }
    for (const mx of [0.38, 0.55, 0.7, 0.86]) {
      const x = W * mx + (fr() - 0.5) * 30;
      const y = hillY(x) + 14 + fr() * 24;
      const r = (8 + fr() * 8) * g.S * 1.4;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#E9E0C8';
      ctx.fillRect(-r * 0.22, -r * 0.8, r * 0.44, r * 0.8);
      const cg = ctx.createRadialGradient(-r * 0.3, -r * 1.2, 0, 0, -r * 0.9, r * 1.2);
      cg.addColorStop(0, '#FF8A7A'); cg.addColorStop(1, '#C2342C');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.ellipse(0, -r * 0.85, r, r * 0.62, 0, Math.PI, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      for (const [dx, dy] of [[-0.4, -1.1], [0.2, -1.25], [0.55, -0.95]]) { ctx.beginPath(); ctx.arc(dx * r, dy * r, r * 0.12, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
  }
  // a mossy log under the buttons, so that they sit in the picture
  {
    const T = titleLayout(W, H, { top: 0, right: 0, bottom: 0, left: 0 }, { hasSave: true });
    const ly = T.freePlay.y + T.freePlay.h + 26 * g.S;
    const lx = T.primary.x - 56 * g.S;
    mossBranch(ctx, g.portrait ? lx : lx, ly, W + 50, ly + 12 * g.S, 34 * g.S, 33);
    for (const [fx, a2] of [[0.78, -0.4], [0.9, 0.3]]) { ctx.save(); ctx.translate(W * fx, ly + 4 * g.S); for (let i = 0; i < 4; i += 1) { ctx.save(); ctx.rotate(-1.57 + (i - 1.5) * 0.4 + a2 * 0.3); ctx.translate(20 * g.S, 0); litLeaf(ctx, { len: 52 * g.S, wid: 15 * g.S, seed: 70 + i, shadow: false, tip: 0.3, veins: 5, vein: 0.45, wet: false, deep: '#0C4B3E', mid: '#1B8F5E', lit: '#9BE060' }); ctx.restore(); } ctx.restore(); }
  }
  // warm colour against all the green: an orange heliconia and a pink orchid standing on the log beside the buttons
  {
    const T = titleLayout(W, H, { top: 0, right: 0, bottom: 0, left: 0 }, { hasSave: true });
    const ly = T.freePlay.y + T.freePlay.h + 26 * g.S + 6 * g.S;
    for (const [id, fx, ws] of [['heliconia', g.portrait ? 0.885 : 0.975, 14], ['slipper-orchid', g.portrait ? 0.385 : (T.primary.x - 78) / W, 12]]) {
      const w = ws * g.S * 1.5; const stem = w * (id === 'heliconia' ? 3.4 : 3.0);
      const sp = plantSprite(id, w, 1, { stem, tender: false, dpr: 2 });
      ctx.save(); ctx.shadowColor = 'rgba(0,30,20,.45)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
      ctx.drawImage(sp.canvas, W * fx - sp.ox, ly - stem - sp.oy, sp.w, sp.h);
      ctx.restore();
    }
  }
  // the broad leaf the drop falls into
  const lf = g.leaf;
  ctx.save();
  ctx.translate(lf.cx, lf.cy);
  ctx.rotate(lf.ang);
  litLeaf(ctx, { len: lf.len, wid: lf.wid, seed: 21, deep: '#0C4B3E', mid: '#1FA56B', lit: '#C2EC6A', light: -1, veins: 12, wet: true });
  ctx.restore();
  drawSign(ctx, g);
  // Audrey's branch
  paintPerch(ctx, 0, g.portrait ? W * 0.3 : W * 0.24, g.audrey.y + 4, 22 * g.S);
  finish(ctx, W, H, hr);
}

export function createTitleLive(G) {
  const audrey = new Audrey();
  const pip = new Pip();
  audrey.set('carrying');
  pip.set('asleep');
  const ripples = [];
  let landed = false;
  const geom = () => titleGeom(G.W, G.H);
  return {
    resize() {},
    draw(ctx, dt, time) {
      const g = geom();
      const cycle = 6;
      const ph = time % cycle;
      const tip = { x: g.sign.tipX, y: g.sign.tipY - 2 };
      const R = 11 * g.S * 1.4;
      const fallDist = g.leaf.cy - g.leaf.wid * 0.15 - tip.y - R * 2;
      if (ph < 1.7) {
        landed = false;
        const k = ph / 1.7;
        drawBead(ctx, { x: tip.x, y: tip.y + R * 1.2 * (1 + 0.15 * k), R, swell: k, neck: 1, bg: G.stage.bitmap, dpr: G.dpr, shiver: k > 0.9 && !G.reduced ? time : 0 });
      } else if (ph < 2.5) {
        const f = (ph - 1.7);
        const y = tip.y + R * 1.2 + 0.5 * 9 * g.S * 60 * f * f;
        const yy = Math.min(y, tip.y + fallDist);
        drawDrop(ctx, { x: tip.x, y: yy, R, vx: 0, vy: Math.min(7, f * 14), bg: G.stage.bitmap, dpr: G.dpr });
        if (yy >= tip.y + fallDist - 1 && !landed) { landed = true; ripples.push({ x: tip.x, y: g.leaf.cy - g.leaf.wid * 0.1, t: 0 }); G.sounds.fall?.(); }
      } else if (ph < 3.4) {
        // the bead regrows from the tip
        drawBead(ctx, { x: tip.x, y: tip.y + R * 0.5, R: R * clamp((ph - 2.5) / 0.9, 0.05, 0.3), swell: 0, neck: 1, bg: G.stage.bitmap, dpr: G.dpr });
      }
      for (const r of ripples) {
        r.t += dt;
        const k = r.t / 1.2;
        ctx.strokeStyle = `rgba(215,255,250,${0.8 * (1 - k)})`;
        ctx.lineWidth = 2.4 * (1 - k) + 0.6;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, 10 + k * 70 * g.S, 4 + k * 22 * g.S, g.leaf.ang, 0, TAU);
        ctx.stroke();
      }
      while (ripples.length && ripples[0].t > 1.2) ripples.shift();
      audrey.update(dt, G.reduced);
      pip.update(dt, G.reduced);
      pip.draw(ctx, g.pip.x, g.pip.y, g.pip.s);
      audrey.draw(ctx, g.audrey.x, g.audrey.y, g.audrey.s);
      // drifting wisps of mist
      if (!G.reduced) {
        for (let i = 0; i < 6; i += 1) {
          const x = ((time * 6 + i * (G.W / 6)) % (G.W + 300)) - 150;
          const y = G.H * (0.5 + 0.05 * Math.sin(i * 2)) + Math.sin(time * 0.2 + i) * 6;
          const gr = ctx.createRadialGradient(x, y, 0, x, y, 120);
          gr.addColorStop(0, 'rgba(251,227,216,.10)');
          gr.addColorStop(1, 'rgba(251,227,216,0)');
          ctx.fillStyle = gr;
          ctx.fillRect(x - 120, y - 120, 240, 240);
        }
      }
    },
    destroy() {},
  };
}
