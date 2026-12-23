// The illustrated panels of the prologue (the dry floor, a huge leaf, Pip, the growing bead, the falling drop)
// and of the ending (clouds, first rain, the leaf umbrella, Pip and the fireflies).
import { Audrey, Pip, drawPip } from './characters.js';
import { drawBead, drawDrop } from './drop.js';
import { plantSprite } from './plants.js';
import { HOURS } from './palette.js';
import { TAU, blurred, clamp, drawSoft, litLeaf, rng } from './recipes.js';
import { finish, paintWorld, scaleOf } from './scenes.js';
import { paintPerch } from './board.js';

const ease = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };

function cracks(ctx, x0, y0, x1, y1, seed, density = 1) {
  const r = rng(seed);
  ctx.save();
  ctx.lineCap = 'round';
  const n = Math.round(((x1 - x0) * (y1 - y0)) / 5000 * density);
  for (let i = 0; i < n; i += 1) {
    let x = x0 + r() * (x1 - x0);
    let y = y0 + r() * (y1 - y0);
    const sc = (y - y0) / (y1 - y0) + 0.3;
    ctx.strokeStyle = 'rgba(22,12,6,.7)';
    ctx.lineWidth = 1 + sc * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 5; k += 1) { x += (r() - 0.5) * 70 * sc; y += (r() - 0.2) * 34 * sc; ctx.lineTo(x, y); if (r() > 0.7) { ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 60 * sc, y + r() * 22 * sc); ctx.moveTo(x, y); } }
    ctx.stroke();
  }
  ctx.restore();
}

function ladybird(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,25,20,.35)';
  ctx.beginPath(); ctx.ellipse(0, 20, 28, 6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1A1A1A';
  ctx.beginPath(); ctx.arc(0, -16, 12, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(-8, -4, 2, 0, 4, 30);
  g.addColorStop(0, '#FF6A5A'); g.addColorStop(0.6, '#D6342C'); g.addColorStop(1, '#7A0F12');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, 4, 26, 24, 0, Math.PI, TAU); ctx.lineTo(26, 6); ctx.bezierCurveTo(26, 28, -26, 28, -26, 6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, 24); ctx.stroke();
  ctx.fillStyle = '#111';
  for (const [a, b, c] of [[-13, -2, 5], [13, -2, 5], [-14, 12, 4], [14, 12, 4], [-5, 18, 3], [5, 18, 3]]) { ctx.beginPath(); ctx.arc(a, b, c, 0, TAU); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(-12, -8, 7, 3, -0.6, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-5, -26); ctx.quadraticCurveTo(-14, -40, -22, -36); ctx.moveTo(5, -26); ctx.quadraticCurveTo(14, -40, 22, -36); ctx.stroke();
  ctx.restore();
}

function clouds(ctx, W, H, hour, alpha) {
  const c = blurred((g) => {
    const r = rng(14);
    for (let i = 0; i < 26; i += 1) {
      const x = r() * W; const y = r() * H * 0.34 + H * 0.02; const rad = 60 + r() * 150;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(120,110,160,.9)'); gr.addColorStop(1, 'rgba(120,110,160,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rad * 1.6, rad * 0.6, 0, 0, TAU); g.fill();
    }
  }, W, H, 3);
  ctx.save(); ctx.globalAlpha = alpha; drawSoft(ctx, c, 0, 0, W, H); ctx.restore();
}


/**
 * Dry earth in perspective, painted: soft mottled soil, irregular fissures that fork and thin out (a dark core with a lit lip),
 * grit, tiny stones and a few curled flakes. No tiles: nothing here is a polygon.
 */
function crackedEarth(ctx, W, H, gy, seed, S) {
  const r = rng(seed);
  const g = ctx.createLinearGradient(0, gy, 0, H);
  g.addColorStop(0, '#BC9C72'); g.addColorStop(0.35, '#926F49'); g.addColorStop(1, '#35210F');
  ctx.fillStyle = g; ctx.fillRect(0, gy, W, H - gy);
  const depthAt = (y) => Math.pow(Math.max(0, (y - gy) / (H - gy)), 0.9);
  // mottling: broad, soft patches of lighter and darker earth, bigger toward the viewer
  ctx.save();
  ctx.beginPath(); ctx.rect(0, gy, W, H - gy); ctx.clip();
  for (let i = 0; i < 90; i += 1) {
    const y = gy + Math.pow(r(), 1.3) * (H - gy); const d = depthAt(y); const rad = (30 + d * 190) * S;
    const x = r() * W; const light = r() > 0.5;
    const mg = ctx.createRadialGradient(x, y, 0, x, y, rad);
    mg.addColorStop(0, light ? 'rgba(226,196,150,.30)' : 'rgba(54,32,14,.30)'); mg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.ellipse(x, y, rad, rad * 0.4, 0, 0, TAU); ctx.fill();
  }
  // fissures: random walks that fork, thicker and longer near the viewer
  const fissure = (x, y, ang, len, w, depthK) => {
    const pts = [[x, y]]; let px = x; let py = y; let a = ang;
    const steps = Math.max(4, Math.round(len / (14 * S)));
    for (let i = 0; i < steps; i += 1) { a += (r() - 0.5) * 1.1; const st = len / steps; px += Math.cos(a) * st; py += Math.sin(a) * st * 0.55; pts.push([px, py]); if (r() < 0.09 && w > 0.9) fissure(px, py, a + (r() > 0.5 ? 0.9 : -0.9), len * 0.5, w * 0.6, depthK); }
    for (const [col, lw, dy] of [['rgba(236,206,160,.45)', w * 1.9, -1.6 * depthK], ['rgba(18,9,3,.88)', w, 0]]) {
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.6, lw); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); pts.forEach(([qx, qy], i) => (i ? ctx.lineTo(qx, qy + dy) : ctx.moveTo(qx, qy + dy))); ctx.stroke();
    }
  };
  for (let i = 0; i < 30; i += 1) {
    const y = gy + Math.pow(r(), 1.5) * (H - gy); const d = depthAt(y);
    fissure(r() * W, y, (r() - 0.5) * 2.6 + (r() > 0.5 ? 0 : Math.PI), (50 + d * 330) * S * (0.5 + r()), (0.8 + d * 5.2) * S, 0.4 + d * 2.2);
  }
  // grit, small stones and a few curled flakes
  for (let i = 0; i < 1500; i += 1) {
    const y = gy + r() * (H - gy); const d = depthAt(y);
    ctx.fillStyle = r() > 0.5 ? `rgba(240,214,170,${0.18 + r() * 0.2})` : `rgba(30,16,6,${0.2 + r() * 0.2})`;
    ctx.beginPath(); ctx.arc(r() * W, y, (0.6 + r() * 1.6 + d * 2.2) * S, 0, TAU); ctx.fill();
  }
  for (let i = 0; i < 22; i += 1) {
    const y = gy + 20 * S + Math.pow(r(), 1.2) * (H - gy - 20 * S); const d = depthAt(y); const x = r() * W; const sz = (4 + d * 20) * S;
    ctx.fillStyle = 'rgba(20,10,4,.4)'; ctx.beginPath(); ctx.ellipse(x + sz * 0.15, y + sz * 0.3, sz * 1.1, sz * 0.4, 0, 0, TAU); ctx.fill();
    const sg = ctx.createLinearGradient(x - sz, y - sz * 0.5, x + sz, y + sz * 0.5); sg.addColorStop(0, '#CDB48E'); sg.addColorStop(1, '#7C6445');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(x, y, sz, sz * 0.55, r() - 0.5, 0, TAU); ctx.fill();
  }
  ctx.restore();
  // a haze at the horizon where the earth meets the pale air
  const hz = ctx.createLinearGradient(0, gy - 8, 0, gy + (H - gy) * 0.22);
  hz.addColorStop(0, 'rgba(236,222,196,.6)'); hz.addColorStop(1, 'rgba(236,222,196,0)');
  ctx.fillStyle = hz; ctx.fillRect(0, gy - 8, W, (H - gy) * 0.3);
}

export function paintPanel(ctx, W, H, kind, i, G) {
  const S = scaleOf(W, H);
  const portrait = H >= W;
  if (kind === 'prologue') {
    if (i === 0) {
      // the dry season: a pale sky, wilted leaves, plates of cracked earth with a lit edge and a dark one, dust in the air
      paintWorld(ctx, W, H, { hour: 'dawn', flavor: 1, seed: 71, sunX: W * 0.3, sunY: H * 0.1 });
      ctx.fillStyle = 'rgba(196,186,160,.5)'; ctx.fillRect(0, 0, W, H);
      const gy = H * (portrait ? 0.56 : 0.5);
      crackedEarth(ctx, W, H, gy, 5, S);
      // wilted leaves hang from the top corners, brown at their tips
      const wl = rng(12);
      for (const [x, y, a, len] of [[-0.02, -0.03, 1.2, 0.5], [0.12, -0.05, 1.45, 0.42], [0.94, -0.03, 1.9, 0.5], [1.02, 0.04, 2.1, 0.4], [0.82, -0.06, 1.7, 0.36]]) {
        ctx.save(); ctx.translate(W * x, H * y); ctx.rotate(a); ctx.translate(Math.max(W, H) * len * 0.5, 0);
        litLeaf(ctx, { len: Math.max(W, H) * len, wid: Math.max(W, H) * len * 0.3, seed: Math.floor(wl() * 99), shadow: true, deep: '#2A3A1C', mid: '#6A7A3A', lit: '#B8B466', light: -1, veins: 10, vein: 0.5, wet: false, tip: 0.3 });
        ctx.restore();
      }
      // drooping seedlings, near ones larger
      const r = rng(9);
      for (let k = 0; k < 7; k += 1) {
        const x = W * (0.08 + k * 0.13 + (r() - 0.5) * 0.05); const y = gy + (H - gy) * (0.18 + r() * 0.55); const s2 = (0.6 + (y - gy) / (H - gy)) * 70 * S;
        ctx.save(); ctx.translate(x, y); ctx.strokeStyle = '#8A9A5A'; ctx.lineWidth = Math.max(3, s2 * 0.08); ctx.lineCap = 'round';
        ctx.fillStyle = 'rgba(20,10,4,.35)'; ctx.beginPath(); ctx.ellipse(0, 2, s2 * 0.4, s2 * 0.08, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(0, -s2 * 0.6, s2 * 0.5, -s2 * 0.4); ctx.stroke();
        for (const sd of [-1, 1]) { ctx.save(); ctx.translate(s2 * 0.4 * (sd > 0 ? 1.2 : 0.4), -s2 * 0.4); ctx.rotate(sd * 0.5 + 1.5); litLeaf(ctx, { len: s2 * 0.8, wid: s2 * 0.3, seed: k + sd + 5, shadow: false, veins: 3, vein: 0.3, wet: false, deep: '#4A5A2A', mid: '#7A8A44', lit: '#B5B86A' }); ctx.restore(); }
        ctx.restore();
      }
      // dust hanging in the low light
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const dg = ctx.createLinearGradient(0, gy - H * 0.14, 0, gy + H * 0.06);
      dg.addColorStop(0, 'rgba(255,225,180,0)'); dg.addColorStop(0.6, 'rgba(255,225,180,.22)'); dg.addColorStop(1, 'rgba(255,225,180,0)');
      ctx.fillStyle = dg; ctx.fillRect(0, gy - H * 0.14, W, H * 0.2);
      ctx.restore();
      finish(ctx, W, H, HOURS.dawn);
    } else if (i === 1) {
      paintWorld(ctx, W, H, { hour: 'morning', flavor: 3, seed: 72 });
      ctx.save(); ctx.translate(W * 0.5, H * 0.78); ctx.rotate(-0.12);
      litLeaf(ctx, { len: W * 1.5, wid: H * 0.72, seed: 12, deep: '#0A4A38', mid: '#1FA56B', lit: '#C2EC6A', light: -1, veins: 18, wet: true, shadow: true });
      ctx.restore();
      finish(ctx, W, H, HOURS.morning);
    } else if (i === 2) {
      paintWorld(ctx, W, H, { hour: 'morning', flavor: 3, seed: 73 });
      ctx.save(); ctx.translate(W * 0.55, H * 1.0); ctx.rotate(0.1);
      litLeaf(ctx, { len: W * 1.5, wid: H * 0.7, seed: 18, deep: '#0A4A38', mid: '#1FA56B', lit: '#C2EC6A', light: -1, veins: 18, wet: true });
      ctx.restore();
      finish(ctx, W, H, HOURS.morning);
    } else if (i === 3) {
      paintWorld(ctx, W, H, { hour: 'noon', flavor: 3, seed: 74 });
      // a dew leaf close-up
      ctx.save(); ctx.translate(W * (portrait ? 0.5 : 0.42), H * (portrait ? 0.3 : 0.2)); ctx.rotate(portrait ? 1.0 : 0.5);
      litLeaf(ctx, { len: Math.max(W, H) * 1.1, wid: Math.min(W, H) * 0.7, seed: 25, deep: '#0A4A38', mid: '#1FA56B', lit: '#D8F27A', light: -1, veins: 16, wet: true, tip: 0.35 });
      ctx.restore();
      finish(ctx, W, H, HOURS.noon);
    } else {
      paintWorld(ctx, W, H, { hour: 'morning', flavor: 1, seed: 75 });
      const gy = H * 0.74;
      const g = ctx.createLinearGradient(0, gy, 0, H);
      g.addColorStop(0, '#6A4A30'); g.addColorStop(0.3, '#46301F'); g.addColorStop(1, '#1B110B');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, gy); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, gy + Math.sin(x * 0.012) * 7); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      cracks(ctx, 0, gy + 4, W, H, 6, 0.7);
      paintPerch(ctx, W * 0.55, W + 40, H * 0.12, 26 * S);
      ctx.save(); ctx.translate(W * 0.64, H * 0.14); ctx.rotate(0.16); ctx.translate(W * 0.18, 0);
      litLeaf(ctx, { len: W * 0.4, wid: W * 0.12, seed: 31, deep: '#0C4B3E', mid: '#1FA56B', lit: '#C2EC6A', light: -1, veins: 10, tip: 0.3 });
      ctx.restore();
      finish(ctx, W, H, HOURS.morning);
    }
  } else if (i < 4) {
    const hour = i === 0 ? 'dusk1' : i === 1 ? 'dusk2' : i === 2 ? 'afternoon' : 'night';
    paintWorld(ctx, W, H, { hour: i === 0 ? 'dusk1' : i === 1 ? 'morning' : i === 2 ? 'morning' : 'night', flavor: i === 3 ? 5 : 1, seed: 80 + i, sunX: W * 0.5, sunY: -H * 0.1 });
    if (i === 0) { ctx.fillStyle = 'rgba(70,50,120,.28)'; ctx.fillRect(0, 0, W, H); clouds(ctx, W, H, 'dusk1', 0.9); }
    else if (i <= 2) { ctx.fillStyle = 'rgba(70,90,110,.42)'; ctx.fillRect(0, 0, W, H); clouds(ctx, W, H, 'morning', 0.95); }
    const gy = H * (i === 2 ? 0.9 : 0.86);
    const g = ctx.createLinearGradient(0, gy, 0, H);
    g.addColorStop(0, i === 3 ? '#1F5A32' : '#3F8A3C'); g.addColorStop(1, '#0C2418');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, gy); for (let x = 0; x <= W; x += 18) ctx.lineTo(x, gy + Math.sin(x * 0.012) * 8); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    if (i === 1) {
      // a broad leaf in the rain: the first drops land on it
      ctx.save(); ctx.translate(W * (portrait ? 0.5 : 0.5), H * 0.78); ctx.rotate(-0.08);
      litLeaf(ctx, { len: W * (portrait ? 1.1 : 0.8), wid: H * 0.3, seed: 33, deep: '#0A4A38', mid: '#1FA56B', lit: '#B8EC6A', light: -1, veins: 14, wet: true });
      ctx.restore();
    }
    finish(ctx, W, H, HOURS[hour] || HOURS.dusk1);
  }
  }

export function createPanelLive(G, kind) {
  let idx = 0;
  const audrey = new Audrey();
  const pip = new Pip();
  const rain = Array.from({ length: 60 }, (_, k) => ({ x: (k * 97) % 1000 / 1000, y: (k * 53) % 1000 / 1000, v: 0.8 + (k % 5) * 0.1 }));
  const flies = Array.from({ length: 16 }, (_, k) => ({ x: (k * 131) % 1000 / 1000, ph: k * 1.7, y: 0.5 + ((k * 71) % 400) / 1000 }));
  let t = 0;
  let fall = 0;
  return {
    set(i) { idx = i; t = 0; fall = 0; if (kind === 'prologue') { audrey.set(i === 0 ? 'crouching' : 'idle'); pip.set(i === 0 ? 'asleep' : 'idle'); } else { audrey.set(idx === 2 ? 'carrying' : idx === 3 ? 'glad' : 'idle'); audrey.set(idx === 2 ? 'carrying' : 'listening'); pip.set(idx === 3 ? 'glad' : 'idle'); } },
    foreground(i) { return { hour: kind === 'prologue' ? (i === 3 ? 'noon' : 'morning') : 'dusk2', seed: 5 + i, heavy: kind === 'ending' && i === 1 }; },
    draw(ctx, dt, time) {
      t += dt;
      const W = G.W; const H = G.H; const S = scaleOf(W, H);
      const portrait = H >= W;
      audrey.update(dt, G.reduced); pip.update(dt, G.reduced);
      if (kind === 'prologue') {
        if (idx === 0) {
          // Audrey kneels by a sprout and Pip sleeps in the shade of a leaf: the story is about the two of them from the first picture
          audrey.draw(ctx, W * (portrait ? 0.3 : 0.2), H * (portrait ? 0.74 : 0.76), (H * 0.27) / 100);
          pip.draw(ctx, W * (portrait ? 0.74 : 0.8), H * (portrait ? 0.78 : 0.8), 2.1 * S);
        } else if (idx === 1) {
          const ax = W * (portrait ? 0.5 : 0.62); const ay = H * (portrait ? 0.7 : 0.62);
          audrey.draw(ctx, ax, ay, 2.6 * S);
          ladybird(ctx, ax - 120 * S, ay - 6 * S, 1.5 * S);
        } else if (idx === 2) {
          const eyeOpen = ease(t / 1.2);
          const p = pip.pose;
          drawPip(ctx, W * (portrait ? 0.5 : 0.36), H * (portrait ? 0.78 : 0.86), 5.2 * S * (portrait ? 0.9 : 1), 1, { ...p, breath: 0.5 + 0.5 * Math.sin(t * 2.6), lift: 0, squash: 1, eye: 0.08 + 0.55 * eyeOpen, eye2: 0, t, dir: { x: 1, y: -1 }, look: { x: 0, y: 0 }, crouch: 1, point: 0, thought: 0, mouth: 0, sac: 0, brow: 0, tilt: 0 });
        } else if (idx === 3) {
          const tip = { x: W * (portrait ? 0.5 : 0.62), y: H * (portrait ? 0.62 : 0.55) };
          const R = Math.min(W, H) * 0.12 * (0.7 + 0.3 * ease(t / 3.5));
          drawBead(ctx, { x: tip.x, y: tip.y + R * 1.2, R, swell: ease(t / 3.5), neck: 1, bg: G.stage.bitmap, dpr: G.dpr, shiver: t > 3.2 ? time : 0 });
        } else if (idx === 4) {
          fall += dt;
          const sx = W * (portrait ? 0.5 : 0.56); const gy = H * 0.74;
          const tipY = H * 0.2; const R = Math.min(W, H) * 0.045;
          const f = fall - 0.6;
          const yy = f < 0 ? tipY + R : Math.min(gy - R * 1.4, tipY + R + 420 * S * f * f * 1.4);
          if (yy < gy - R * 1.5 - 1) drawDrop(ctx, { x: sx - W * 0.02, y: yy, R, vx: 0, vy: Math.min(7, Math.max(0, f) * 10), bg: G.stage.bitmap, dpr: G.dpr });
          const k = ease((fall - 1.7) / 2.2);
          const sp = plantSprite('heliconia', 46 * S, k > 0.5 ? 1 : k > 0.15 ? 0.5 : 0, { stem: 30 * S, tender: false, dpr: G.dpr });
          ctx.drawImage(sp.canvas, sx - sp.ox - W * 0.02, gy + 6 - 30 * S - sp.oy, sp.w, sp.h);
          if (fall > 1.5 && fall < 2.4) { ctx.strokeStyle = `rgba(215,255,250,${1 - (fall - 1.5) / 0.9})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(sx - W * 0.02, gy, 10 + (fall - 1.5) * 90 * S, 4 + (fall - 1.5) * 25 * S, 0, 0, TAU); ctx.stroke(); }
        }
      } else {
        if (idx >= 1) {
          ctx.save();
          ctx.strokeStyle = 'rgba(210,235,245,.5)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
          for (const r of rain) {
            const y = ((r.y + t * 0.7 * r.v) % 1.1) * H;
            const x = ((r.x * W + (y * 0.12)) % W);
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 22 * S); ctx.stroke();
          }
          ctx.restore();
        }
        if (idx === 0 || idx === 1) {
          // she listens, and Pip waits, small in the foreground
          audrey.set(idx === 0 ? 'listening' : 'glad');
          audrey.draw(ctx, W * (portrait ? 0.3 : 0.22), H * 0.92, (H * 0.3) / 100);
          pip.draw(ctx, W * (portrait ? 0.62 : 0.34), H * 0.92, 1.6 * S);
        }
        if (idx === 1) {
          for (let k = 0; k < 6; k += 1) {
            const ph = ((t * 0.9 + k * 0.37) % 1);
            const rx = W * (portrait ? 0.5 : 0.5) + Math.sin(k * 2.7) * W * 0.22;
            const ry = H * 0.77 + Math.cos(k * 1.9) * H * 0.03;
            ctx.strokeStyle = `rgba(215,255,250,${0.8 * (1 - ph)})`; ctx.lineWidth = 2.2 * (1 - ph) + 0.6;
            ctx.beginPath(); ctx.ellipse(rx, ry, 8 + ph * 46 * S, 3 + ph * 14 * S, -0.08, 0, TAU); ctx.stroke();
          }
        }
        if (idx === 2) {
          audrey.draw(ctx, W * (portrait ? 0.5 : 0.46), H * 0.9, 2.8 * S);
          pip.draw(ctx, W * (portrait ? 0.5 : 0.46) + 46 * S, H * 0.9 - 190 * S, 0.75 * S);
        } else if (idx === 3) {
          const p = pip.pose;
          drawPip(ctx, W * (portrait ? 0.5 : 0.4), H * 0.9, 5 * S * (portrait ? 0.9 : 1), 1, { ...p, breath: 0.5 + 0.5 * Math.sin(t * 2.4), lift: 0, squash: 1, eye: 1.18, t, dir: { x: 1, y: -1 }, look: { x: 0.4, y: -0.3 }, crouch: 0, point: 0, thought: 0, mouth: 0.4, sac: 0.5, brow: 0, tilt: 0 });
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (const f of flies) {
            const fy = ((f.y - t * 0.05 * (0.5 + (f.ph % 1))) % 1 + 1) % 1;
            const fx = f.x * W + Math.sin(t * 0.8 + f.ph) * 30 * S;
            const a = 0.5 + 0.5 * Math.sin(t * 2 + f.ph);
            const g = ctx.createRadialGradient(fx, fy * H, 0, fx, fy * H, 22 * S);
            g.addColorStop(0, `rgba(243,255,138,${0.9 * a})`); g.addColorStop(1, 'rgba(243,255,138,0)');
            ctx.fillStyle = g; ctx.fillRect(fx - 24 * S, fy * H - 24 * S, 48 * S, 48 * S);
          }
          ctx.restore();
        }
      }
    },
    destroy() {},
  };
}
