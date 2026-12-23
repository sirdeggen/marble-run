// The Forest: the picture of what she has woken. It is also the resting scene (rest) and the puzzle picker (pick).
import { CHAPTERS, PUZZLE_LINES } from '../data/story.js';
import { PUZZLES } from '../data/puzzles.js';
import { LIMBS, SPECIES, SPECIES_IDS, PUZZLE_OF, noteOf } from '../data/species.js';
import { Audrey, Pip } from '../render/characters.js';
import { HOURS } from '../render/palette.js';
import { STEM, plantSprite } from '../render/plants.js';
import { TAU, blurred, clamp, drawSoft, frond, makeCanvas, mix, rgba, rng } from '../render/recipes.js';
import { finish, paintLight, paintWorld, scaleOf } from '../render/scenes.js';
import { drawVisitor } from '../render/visitors.js';
import { met } from '../rules.js';
import { icon } from '../ui/icons.js';
import { h, place, pod, speechLeaf } from '../ui/pods.js';
import { isCurled } from '../rules.js';

const HOUR_OF_CHAPTER = ['dawn', 'morning', 'noon', 'afternoon', 'dusk1'];

function frame(G) {
  const portrait = G.H >= G.W;
  return { portrait, fw: portrait ? 75 : 100, fh: portrait ? 100 : 75 };
}
/** The foot of a species in screen px, and the height of the plant in px. */
export function footOf(G, id) {
  const sp = SPECIES[id];
  const f = frame(G);
  const [ax, ay, size] = f.portrait ? sp.port : sp.land;
  return { x: (ax / f.fw) * G.W, y: (ay / f.fh) * G.H, size: size * G.H };
}
function plantParams(id, size) {
  const stemU = STEM[id] || 2;
  const w = size / (stemU + 4.2);
  return { w, stem: stemU * w };
}

function wokenIds(save) {
  const out = new Set();
  for (const p of PUZZLES) if (save.woken[p.id]) for (const t of p.targets) out.add(t.id);
  return out;
}

const frameOf = (W, H) => { const portrait = H >= W; return { portrait, key: portrait ? 'port' : 'land', fw: portrait ? 75 : 100, fh: portrait ? 100 : 75 }; };

/** The kapok's trunk in px: where it stands, how wide it is at the top, and where the ground meets it. */
export function kapokGeom(W, H) {
  const f = frameOf(W, H);
  return { cx: W * 0.5, base: H * (f.portrait ? 0.7 : 0.68), tw: W * (f.portrait ? 0.1 : 0.06) };
}
/** The tap area of the great kapok: its trunk above the ground, clear of the buttons and the speech leaf. */
export function kapokRect(W, H) {
  const k = kapokGeom(W, H);
  return { x: k.cx - k.tw * 1.3, y: H * 0.16, w: k.tw * 2.6, h: k.base - H * 0.16 };
}

/** The great tree: always there, a pale ghost while it sleeps, in its own colours (and with its blossoms) once it has drunk. */
function kapokTree(ctx, W, H, hr, awake) {
  const { cx, base: gy, tw } = kapokGeom(W, H);
  ctx.save();
  ctx.globalAlpha = awake ? 1 : 0.3;
  const g = ctx.createLinearGradient(cx - tw * 2, 0, cx + tw * 2, 0);
  g.addColorStop(0, mix('#8E8F7E', hr.sky[2], 0.3)); g.addColorStop(0.5, mix('#DAD8C4', hr.sky[2], 0.12)); g.addColorStop(1, mix('#797A68', hr.sky[2], 0.3));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - tw * 0.6, -20);
  ctx.bezierCurveTo(cx - tw * 0.5, gy * 0.5, cx - tw * 1.2, gy * 0.85, cx - tw * 3.6, gy + 16);
  ctx.lineTo(cx + tw * 3.6, gy + 16);
  ctx.bezierCurveTo(cx + tw * 1.2, gy * 0.85, cx + tw * 0.5, gy * 0.5, cx + tw * 0.6, -20);
  ctx.closePath();
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = 'rgba(40,50,40,.28)'; ctx.lineWidth = 3;
  for (let i = -3; i <= 3; i += 1) { ctx.beginPath(); ctx.moveTo(cx + i * tw * 0.18, 0); ctx.bezierCurveTo(cx + i * tw * 0.3, gy * 0.5, cx + i * tw * 0.7, gy * 0.8, cx + i * tw * 1.2, gy + 10); ctx.stroke(); }
  // the sunlit side
  const lg = ctx.createLinearGradient(cx - tw * 3, 0, cx + tw * 3, 0);
  lg.addColorStop(0.55, 'rgba(255,248,200,0)'); lg.addColorStop(0.8, 'rgba(255,248,200,.34)'); lg.addColorStop(1, 'rgba(255,248,200,0)');
  ctx.fillStyle = lg; ctx.fillRect(cx - tw * 4, 0, tw * 8, gy + 20);
  ctx.fillStyle = 'rgba(70,60,50,.42)';
  const r = rng(3);
  for (let i = 0; i < 20; i += 1) { const y = r() * gy * 0.85; const w = tw * (0.5 + y / gy * 1.2); const x = cx + (r() - 0.5) * w * 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 8, y + 3); ctx.lineTo(x, y + 8); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  if (!awake) return;
  // the crown reaches off the top: pink-white blossoms among the highest leaves
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    const x = cx + Math.cos(a) * W * (H >= W ? 0.3 : 0.2) * (0.5 + (i % 3) * 0.3);
    const y = H * 0.06 + Math.sin(a) * H * 0.07 + (i % 3) * 14;
    ctx.save(); ctx.translate(x, y);
    for (let p = 0; p < 5; p += 1) { ctx.save(); ctx.rotate((p / 5) * TAU); const gr = ctx.createLinearGradient(0, 0, 26, 0); gr.addColorStop(0, '#F7C6D6'); gr.addColorStop(1, '#FFF3F6'); ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(14, 0, 14, 7, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    ctx.fillStyle = '#F4D06A'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

export function limbCurve(W, H, i) {
  const f = frameOf(W, H);
  const [x0, y0, cx, cy, x1, y1] = LIMBS[f.key][i];
  const sx = W / f.fw; const sy = H / f.fh;
  return [x0 * sx, y0 * sy, cx * sx, cy * sy, x1 * sx, y1 * sy];
}

/** A real branch: tapering bark with creases, a lit upper edge, a pad of moss, young ferns, hanging vines. */
export function drawLimb(ctx, W, H, i, S, hr, seed, curve) {
  const [x0, y0, cx, cy, x1, y1] = curve || limbCurve(W, H, i);
  const r = rng(seed);
  const N = 56;
  const pts = [];
  for (let k = 0; k <= N; k += 1) {
    const t = k / N;
    const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
    const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
    const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx);
    const dy = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy);
    const d = Math.hypot(dx, dy) || 1;
    const th = (46 - 32 * Math.pow(t, 0.8)) * S + Math.sin(t * 17 + seed) * 1.6 * S;
    pts.push({ x, y, nx: -dy / d, ny: dx / d, th });
  }
  ctx.save();
  ctx.shadowColor = 'rgba(0,25,18,.5)'; ctx.shadowBlur = 16 * S; ctx.shadowOffsetY = 7 * S;
  const dir = pts[0].nx;
  const up = (p, k) => [p.x - p.nx * p.th * k * Math.sign(p.ny || 1), p.y - p.ny * p.th * k * Math.sign(p.ny || 1)];
  // outline: the upper edge is the one with the smaller y
  const topSide = (p) => (p.y - p.ny * p.th / 2 < p.y + p.ny * p.th / 2 ? -1 : 1);
  const edge = (k) => pts.map((p) => [p.x + topSide(p) * p.nx * p.th * k, p.y + topSide(p) * p.ny * p.th * k]);
  const upper = edge(0.5); const lower = edge(-0.5);
  const bg = ctx.createLinearGradient(0, Math.min(y0, y1) - 20 * S, 0, Math.max(y0, y1) + 20 * S);
  bg.addColorStop(0, mix('#9A6A40', hr.sky[2], 0.12)); bg.addColorStop(0.5, '#5A3A24'); bg.addColorStop(1, '#2A180C');
  ctx.fillStyle = bg;
  ctx.beginPath();
  upper.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  for (let k = lower.length - 1; k >= 0; k -= 1) ctx.lineTo(lower[k][0], lower[k][1]);
  ctx.closePath(); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.save(); ctx.clip();
  // bark creases along the grain
  ctx.lineCap = 'round';
  for (const k of [-0.34, -0.18, 0, 0.16, 0.3]) {
    ctx.strokeStyle = 'rgba(30,15,6,.42)'; ctx.lineWidth = 1.6 * S;
    ctx.beginPath();
    pts.forEach((p, n) => { const f = topSide(p) * k * p.th; const x = p.x + p.nx * f + Math.sin(n * 0.9 + k * 9) * S; const y = p.y + p.ny * f; if (n) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.stroke();
  }
  // knots and flakes
  for (let n = 0; n < 24; n += 1) { const p = pts[Math.floor(r() * N)]; ctx.fillStyle = 'rgba(20,10,4,.35)'; ctx.beginPath(); ctx.ellipse(p.x + (r() - 0.5) * p.th * 0.6, p.y + (r() - 0.5) * p.th * 0.6, 3 * S + r() * 3 * S, 1.6 * S, r(), 0, TAU); ctx.fill(); }
  // the light along the upper edge
  ctx.strokeStyle = 'rgba(255,238,170,.55)'; ctx.lineWidth = 2.6 * S;
  ctx.beginPath(); edge(0.42).forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
  ctx.restore();
  // a cushion of moss on top, with lit tips
  for (let n = 0; n < 150; n += 1) {
    const k = Math.floor(r() * N); const p = pts[k];
    const f = topSide(p) * (0.38 + r() * 0.22) * p.th;
    const x = p.x + p.nx * f; const y = p.y + p.ny * f;
    ctx.fillStyle = `rgba(${90 + r() * 60 | 0},${150 + r() * 60 | 0},${36 + r() * 40 | 0},.9)`;
    ctx.beginPath(); ctx.arc(x, y, (2.5 + r() * 5) * S, 0, TAU); ctx.fill();
    if (r() > 0.6) { ctx.fillStyle = 'rgba(205,245,120,.8)'; ctx.beginPath(); ctx.arc(x, y - 2 * S, (1 + r()) * S, 0, TAU); ctx.fill(); }
  }
  // young ferns sprouting, and vines hanging from below
  for (const t of [0.12, 0.5, 0.82]) {
    const p = pts[Math.round(t * N)]; const f = topSide(p) * 0.48 * p.th;
    for (const a of [-1.15, -0.7, -0.3]) { ctx.save(); ctx.translate(p.x + p.nx * f, p.y + p.ny * f); ctx.rotate(-1.57 + a * 0.5 + (i ? 0.2 : -0.2)); frond(ctx, 56 * S, 'rgba(40,130,70,.95)', r); ctx.restore(); }
  }
  ctx.strokeStyle = 'rgba(40,110,60,.8)'; ctx.lineWidth = 2 * S;
  for (const t of [0.3, 0.68]) {
    const p = pts[Math.round(t * N)]; const f = -topSide(p) * 0.4 * p.th; const x = p.x + p.nx * f; const y = p.y + p.ny * f;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + 4 * S, y + 30 * S, x - 6 * S, y + 50 * S, x + 2 * S, y + 80 * S); ctx.stroke();
    ctx.fillStyle = 'rgba(70,170,80,.9)';
    for (let n = 1; n < 5; n += 1) { ctx.beginPath(); ctx.ellipse(x + (n % 2 ? 5 : -5) * S, y + n * 16 * S, 6 * S, 3 * S, 0.6, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
  return pts;
}

/** A small dry seed-mound on the ground: dry crust, a crack or two, a seed with a glint. */
function seedMound(ctx, x, y, S, seed) {
  const r = rng(seed);
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(30,18,8,.35)';
  ctx.beginPath(); ctx.ellipse(0, 3 * S, 19 * S, 5 * S, 0, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(-4 * S, -7 * S, 1, 0, -2 * S, 19 * S);
  g.addColorStop(0, '#D0AC78'); g.addColorStop(0.6, '#A07A4C'); g.addColorStop(1, '#6A4C2E');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(-18 * S, 2 * S); ctx.bezierCurveTo(-13 * S, -14 * S, 13 * S, -14 * S, 18 * S, 2 * S); ctx.quadraticCurveTo(0, 7 * S, -18 * S, 2 * S); ctx.fill();
  ctx.strokeStyle = 'rgba(50,28,12,.6)'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
  for (let k = 0; k < 4; k += 1) { let cx = (r() - 0.5) * 22 * S; let cy = -2 * S - r() * 6 * S; ctx.beginPath(); ctx.moveTo(cx, cy); for (let j = 0; j < 3; j += 1) { cx += (r() - 0.5) * 8 * S; cy += (r() - 0.2) * 3 * S; ctx.lineTo(cx, cy); } ctx.stroke(); }
  ctx.fillStyle = '#E8D6A0'; ctx.beginPath(); ctx.ellipse(0, -9 * S, 4.2 * S, 2.8 * S, -0.3, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(70,40,10,.6)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(-1.2 * S, -10 * S, 1.4 * S, 0.8 * S, -0.3, 0, TAU); ctx.fill();
  ctx.restore();
}
/** The same for a sleeper that lives on a branch: a pad of dry moss with a seed in it. */
function seedPad(ctx, x, y, S, seed) {
  const r = rng(seed);
  ctx.save();
  ctx.translate(x, y);
  for (let k = 0; k < 16; k += 1) { ctx.fillStyle = `rgba(${130 + r() * 40 | 0},${130 + r() * 40 | 0},${60 + r() * 30 | 0},.95)`; ctx.beginPath(); ctx.arc((r() - 0.5) * 22 * S, -r() * 6 * S, (2.4 + r() * 3) * S, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#E8D6A0'; ctx.beginPath(); ctx.ellipse(0, -7 * S, 3.6 * S, 2.5 * S, 0.2, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(70,40,10,.6)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(-1 * S, -8 * S, 1.2 * S, 0.7 * S, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

export function paintForest(ctx, W, H, G, o) {
  const woken = o.dry ? new Set() : wokenIds(G.save);
  const hourKey = o.hour || 'morning';
  const hr = HOURS[hourKey];
  const S = scaleOf(W, H);
  const f = frameOf(W, H);
  const dryness = 1 - Math.min(1, woken.size / 12);
  paintWorld(ctx, W, H, { hour: hourKey, flavor: 3, seed: 91, sunX: W * 0.8, sunY: -H * 0.05 });
  kapokTree(ctx, W, H, hr, woken.has('great-kapok'));
  paintLight(ctx, W, H, hourKey, null);
  // two limbs carry the epiphytes
  drawLimb(ctx, W, H, 0, S, hr, 41);
  drawLimb(ctx, W, H, 1, S, hr, 52);
  // the forest floor in perspective: a hazy far hill, the middle bank, then the near soil with roots
  const horizon = H * (f.portrait ? 0.64 : 0.645);
  const dry = (a, b) => mix(a, b, dryness * 0.9);
  const ridge = (y0, amp, k, ph) => (x) => y0 + Math.sin(x * k + ph) * amp + Math.sin(x * k * 2.7 + ph * 2) * amp * 0.35;
  const hill = (fn, top, bot, alpha) => {
    ctx.save(); ctx.globalAlpha = alpha;
    const g = ctx.createLinearGradient(0, fn(W / 2) - 20, 0, H);
    g.addColorStop(0, top); g.addColorStop(1, bot);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, fn(0));
    for (let x = 0; x <= W; x += 10) ctx.lineTo(x, fn(x));
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill(); ctx.restore();
  };
  hill(ridge(horizon - 6 * S, 7 * S, 0.006, 1.2), mix(dry('#7FC070', '#A89868'), hr.mist[0], 0.35), mix(dry('#3C7A3A', '#7A6340'), hr.mist[0], 0.2), 0.95);
  const mid = ridge(horizon + 14 * S, 6 * S, 0.009, 3);
  hill(mid, dry('#5FB04A', '#8E7A4A'), dry('#2C6030', '#5C4630'), 1);
  // mid-bank grass blades and pebbles
  const gr = rng(17);
  ctx.save();
  for (let i = 0; i < W / 3; i += 1) {
    const x = gr() * W; const y = mid(x) + 3 * S + gr() * (H - mid(x)) * 0.5;
    ctx.strokeStyle = gr() > 0.5 ? `rgba(${160 + gr() * 60 | 0},${210},${90},.55)` : 'rgba(30,80,40,.5)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + (gr() - 0.5) * 6 * S, y - 7 * S, x + (gr() - 0.5) * 10 * S, y - (9 + gr() * 8) * S); ctx.stroke();
  }
  ctx.restore();
  // the near soil: the bank the buttons stand on, with big roots running across it
  const near = ridge(H * (f.portrait ? 0.865 : 0.835), 5 * S, 0.012, 0.4);
  hill(near, dry('#4C3626', '#6A4C30'), '#120A06', 1);
  ctx.save();
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, near(0)); for (let x = 0; x <= W; x += 10) ctx.lineTo(x, near(x)); ctx.lineTo(W, H); ctx.closePath(); ctx.clip();
  const rr0 = rng(23);
  for (let k = 0; k < 5; k += 1) {
    const x0 = W * (k / 5 + rr0() * 0.12); const y0 = near(x0) + 4 * S;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2A190C'; ctx.lineWidth = (16 + rr0() * 12) * S;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.bezierCurveTo(x0 + 60 * S, y0 + 20 * S, x0 + 120 * S, y0 - 6 * S, x0 + (170 + rr0() * 90) * S, y0 + 30 * S); ctx.stroke();
    ctx.strokeStyle = 'rgba(190,140,80,.42)'; ctx.lineWidth = 3 * S;
    ctx.beginPath(); ctx.moveTo(x0, y0 - 5 * S); ctx.bezierCurveTo(x0 + 60 * S, y0 + 14 * S, x0 + 120 * S, y0 - 12 * S, x0 + 170 * S, y0 + 22 * S); ctx.stroke();
  }
  for (let i = 0; i < W / 4; i += 1) { const x = rr0() * W; const y = near(x) + 6 * S + rr0() * (H - near(x)); ctx.fillStyle = rr0() > 0.5 ? 'rgba(10,5,2,.3)' : 'rgba(210,160,100,.12)'; ctx.beginPath(); ctx.ellipse(x, y, 2 + rr0() * 5, 1.5 + rr0() * 3, rr0(), 0, TAU); ctx.fill(); }
  ctx.restore();
  // a moss lip along the top of the near soil
  ctx.save(); ctx.strokeStyle = dry('#7CC85A', '#A89860'); ctx.lineWidth = 5 * S; ctx.lineCap = 'round';
  ctx.beginPath(); for (let x = 0; x <= W; x += 10) (x ? ctx.lineTo(x, near(x)) : ctx.moveTo(x, near(x))); ctx.stroke(); ctx.restore();
  // cracks in the dry earth, fewer as the forest wakes
  if (dryness > 0.15) {
    ctx.save(); ctx.globalAlpha = dryness; ctx.strokeStyle = 'rgba(25,14,8,.55)'; ctx.lineWidth = 1.5;
    const r = rng(7);
    for (let i = 0; i < 80 * dryness; i += 1) { let x = r() * W; let y = horizon + 30 * S + r() * (H - horizon - 30 * S); ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 4; k += 1) { x += (r() - 0.5) * 44 * S; y += (r() - 0.2) * 20 * S; ctx.lineTo(x, y); } ctx.stroke(); }
    ctx.restore();
  }
  // the trickle across the bottom right
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(190,245,245,.3)'; ctx.lineWidth = 6 * S; ctx.beginPath(); ctx.moveTo(W * 0.55, H); ctx.bezierCurveTo(W * 0.7, H * 0.93, W * 0.85, H * 0.91, W, H * 0.86); ctx.stroke(); ctx.restore();
  // a sleeper that has not drunk yet: a small dry seed-mound (or a dry moss pad with a seed on its branch)
  for (const id of SPECIES_IDS) {
    if (woken.has(id) || id === 'great-kapok') continue;
    const ft = footOf(G, id);
    if (SPECIES[id].limb !== undefined) seedPad(ctx, ft.x, ft.y - 4 * S, S, Math.round(ft.x * 7 + ft.y));
    else seedMound(ctx, ft.x, ft.y, S, Math.round(ft.x * 7 + ft.y));
  }
  if (o.strip) {
    // under the three choices: soil, so that the plants above it stay clear of the buttons
    const sg = ctx.createLinearGradient(0, H * 0.8, 0, H);
    sg.addColorStop(0, 'rgba(8,4,2,0)'); sg.addColorStop(1, 'rgba(8,4,2,.5)');
    ctx.fillStyle = sg; ctx.fillRect(0, H * 0.8, W, H * 0.2);
  }
  finish(ctx, W, H, hr);
}

export function createForest(G, { mode: mode0, chapter, next, ending }) {
  let mode = mode0;
  const save = G.save;
  const ui = G.stage.ui;
  const audrey = new Audrey();
  const pip = new Pip();
  audrey.set('listening');
  const speech = speechLeaf(() => G.repeatLine(), 'bark');
  const pause = mode === 'rest' ? G.pause.rest() : false;
  const hourKey = mode === 'rest' && chapter ? (ending ? 'morning' : HOUR_OF_CHAPTER[Math.min(4, chapter - 1)]) : 'morning';
  const hourForest = hourKey === 'dusk1' ? 'afternoon' : hourKey;
  const woken = wokenIds(save);
  const visitors = [...woken].map((id, i) => ({ id, ph: i * 1.3 }));
  const rain = Array.from({ length: 60 }, (_, k) => ({ x: ((k * 97) % 1000) / 1000, y: ((k * 53) % 1000) / 1000, v: 0.8 + (k % 5) * 0.1 }));
  const rainOn = () => save.story.ending && !save.settings.calm;
  let cardEl = null;
  let t0 = 0;
  const buttons = [];
  const add = (b) => { ui.append(b); buttons.push(b); return b; };

  const home = add(pod({ icon: 'home', label: 'Home', name: 'home', onPress: () => { G.sounds.press(); G.exit(); } }));
  const soundPod = add(pod({ icon: 'sound', label: 'Sound', name: 'sound', onPress: () => cycle() }));
  function cycle() {
    const order = ['on', 'sound', 'off'];
    const nxt = order[(order.indexOf(save.settings.voice) + 1) % 3];
    G.setVoiceMode(nxt); G.sounds.press(); syncSound();
  }
  function syncSound() {
    const m = save.settings.voice;
    soundPod.innerHTML = soundPod.innerHTML.replace(/<svg class="ico".*?<\/svg>/s, icon(m === 'on' ? 'sound' : m === 'sound' ? 'soundOnly' : 'silent', 40));
    soundPod.querySelector('.w').textContent = m === 'on' ? 'Voice' : m === 'sound' ? 'Sound' : 'Silent';
  }
  syncSound();
  let calmPod = null;
  if (save.story.ending) {
    calmPod = add(pod({ icon: 'bead', label: save.settings.calm ? 'Rain' : 'Calm', aria: save.settings.calm ? 'Let the rain fall' : 'Calm: stop the rain', name: 'calm', onPress: () => { save.settings.calm = !save.settings.calm; G.touchSave(); calmPod.querySelector('.w').textContent = save.settings.calm ? 'Rain' : 'Calm'; G.sounds.press(); G.sounds.setBedHour(rainOn() ? 'rain' : 'morning'); } }));
  }
  const stay = add(pod({ icon: 'eye', label: 'Stay and look', name: 'stay', big: true, onPress: () => { G.sounds.press(); mode = 'forest'; setup(); G.say('g-rest', { speak: false }); } }));
  const nextCh = add(pod({ icon: 'next', label: ending ? 'Puzzles' : 'Next chapter', name: 'next', big: true, onPress: () => { G.sounds.press(); if (ending) G.go('pick'); else G.go('play', { puzzleId: next }); } }));
  const freeP = add(pod({ icon: 'free', label: 'Free play', name: 'freePlay', big: true, onPress: () => { G.sounds.press(); G.go('free'); } }));
  const puzzlesP = add(pod({ icon: 'puzzles', label: 'Puzzles', name: 'puzzles', onPress: () => { G.sounds.press(); G.go('pick'); } }));
  const goOn = add(pod({ icon: 'next', label: 'Go on', name: 'continue', onPress: () => { G.sounds.press(); G.go('play', { puzzleId: save.story.puzzle }); } }));
  const freeS = add(pod({ icon: 'free', label: 'Free play', name: 'freePlay', onPress: () => { G.sounds.press(); G.go('free'); } }));
  const back = add(pod({ icon: 'back', label: 'Back', name: 'close', onPress: () => { G.sounds.press(); G.go('forest'); } }));
  ui.append(speech.el);
  const grid = h('div', { class: 'pickgrid hidden' });
  ui.append(grid);
  const slotsEl = h('div', { class: 'canopies' });
  ui.append(slotsEl);

  function setup() {
    const rest = mode === 'rest';
    const pick = mode === 'pick';
    stay.classList.toggle('hidden', !rest);
    nextCh.classList.toggle('hidden', !rest);
    freeP.classList.toggle('hidden', !rest);
    puzzlesP.classList.toggle('hidden', mode !== 'forest');
    goOn.classList.toggle('hidden', mode !== 'forest');
    freeS.classList.toggle('hidden', mode !== 'forest');
    back.classList.toggle('hidden', !pick);
    grid.classList.toggle('hidden', !pick);
    slotsEl.classList.toggle('hidden', pick);
    soundPod.classList.toggle('hidden', pick);
    calmPod?.classList.toggle('hidden', pick);
    speech.el.classList.toggle('hidden', pick);
    if (pick) buildGrid();
    buildSlots();
    layout();
    G.paintBg();
  }
  function buildGrid() {
    grid.replaceChildren();
    const list = met(save);
    list.forEach((p) => {
      const sp = SPECIES[PUZZLE_LINES[p.id].species];
      const cur = p.id === save.story.puzzle;
      const b = h('button', { type: 'button', class: `frame ${cur ? 'cur' : ''}`, 'aria-label': PUZZLE_LINES[p.id].name, 'data-id': p.id });
      const size = cur ? 112 : 96;
      const cv = document.createElement('canvas');
      cv.width = size * 2; cv.height = size * 2; cv.style.cssText = `width:${size}px;height:${size}px`;
      const c = cv.getContext('2d'); c.scale(2, 2);
      const k = !!save.woken[p.id] ? 1 : 0;
      const id = PUZZLE_LINES[p.id].species;
      const w = size * 0.26;
      const spr = plantSprite(id, w, k, { stem: w * 0.9, tender: false, dpr: 2 });
      c.save(); c.beginPath(); c.arc(size / 2, size / 2, size * 0.44, 0, TAU); c.clip();
      const bgc = c.createRadialGradient(size / 2, size * 0.4, 4, size / 2, size / 2, size * 0.5); bgc.addColorStop(0, '#2FA070'); bgc.addColorStop(1, '#0A3B3A'); c.fillStyle = bgc; c.fillRect(0, 0, size, size);
      c.drawImage(spr.canvas, size / 2 - spr.ox, size * 0.56 - spr.oy, spr.w, spr.h);
      c.restore();
      b.append(cv);
      b.style.width = b.style.height = `${size}px`;
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('click', () => { G.sounds.press(); G.go('play', { puzzleId: p.id }); }); // on release, so a swipe that starts on a tile opens nothing
      grid.append(h('div', { class: 'pcell' }, b, h('div', { class: 'plabel' }, PUZZLE_LINES[p.id].name)));
    });
  }
  function buildSlots() {
    slotsEl.replaceChildren();
    save.free.slots.forEach((s, i) => {
      if (!s || mode === 'pick') return;
      const b = h('button', { type: 'button', class: 'canopy', 'aria-label': `My canopy ${i + 1}`, 'data-i': i });
      b.innerHTML = icon('free', 40);
      b.addEventListener('pointerdown', (e) => { e.stopPropagation(); G.sounds.press(); G.go('free', { slot: i }); });
      slotsEl.append(b);
    });
  }
  function layout() {
    const L = G.layout();
    const B = L.btn;
    const ins = G.ins;
    const portrait = L.portrait;
    place(home, { x: L.home.x, y: L.home.y, w: L.pw, h: B });
    const PW = L.pw;
    place(soundPod, { x: G.W - ins.right - 14 - PW, y: ins.top + 10, w: PW, h: B });
    if (calmPod) place(calmPod, { x: G.W - ins.right - 14 - 2 * PW - 10, y: ins.top + 10, w: PW, h: B });
    const sw = 112;
    const rowY = G.H - ins.bottom - 20 - sw;
    if (mode === 'rest') {
      const items = [stay, nextCh, freeP];
      if (portrait) items.forEach((b, i) => place(b, { x: (G.W - 3 * sw - 2 * 20) / 2 + i * (sw + 20), y: rowY, w: sw, h: sw }));
      else items.forEach((b, i) => place(b, { x: (G.W - 3 * sw - 2 * 24) / 2 + i * (sw + 24), y: rowY, w: sw, h: sw }));
      const topLeft = (calmPod ? G.W - ins.right - 14 - 2 * PW - 10 : G.W - ins.right - 14 - PW) - 12;
      const sx = portrait ? 14 : G.W * 0.14;
      place(speech.el, { x: sx, y: portrait ? ins.top + B + 18 : ins.top + 14, w: portrait ? G.W - 28 : Math.min(G.W * 0.68, topLeft - sx), h: L.phone ? 100 : 76 });
    } else if (mode === 'forest') {
      const row = [puzzlesP, goOn, freeS];
      row.forEach((b, i) => place(b, { x: G.W - ins.right - 14 - PW - i * (PW + 12), y: G.H - ins.bottom - 14 - B, w: PW, h: B }));
      place(speech.el, { x: portrait ? 14 : G.W * 0.14, y: ins.top + (portrait ? B + 18 : 14), w: portrait ? G.W - 28 : G.W * 0.58, h: L.phone ? 100 : 76 });
    } else {
      place(back, { x: G.W - ins.right - 14 - PW, y: G.H - ins.bottom - 14 - B, w: PW, h: B });
    }
    place(slotsEl, { x: G.W / 2 - 150, y: ins.top + (portrait ? B + 100 : 100), w: 300, h: 84 });
    slotsEl.style.display = 'flex';
    const cols = portrait ? 4 : 5;
    place(grid, { x: G.W * 0.08, y: ins.top + B + 30, w: G.W * 0.84, h: G.H - B - 140 - ins.top });
    grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    return L;
  }
  function showCard(id) {
    cardEl?.remove();
    const sp = SPECIES[id];
    const curl = isCurledAny(id);
    cardEl = h('div', { class: 'card forestcard' });
    const note = noteOf(id);
    cardEl.append(h('div', { class: 'name' }, sp.name), h('div', { class: 'note' }, note));
    const spk = h('button', { type: 'button', class: 'pod spkc', 'aria-label': 'Hear it' });
    spk.innerHTML = icon('speaker', 32);
    spk.addEventListener('pointerdown', (e) => { e.stopPropagation(); G.speakLine(note); });
    cardEl.append(spk);
    if (curl) {
      const pid = PUZZLE_OF[id];
      const g = pod({ icon: 'drop', label: 'Give it a gentle drop', name: 'gentle', onPress: () => { G.go('play', { puzzleId: pid }); } });
      g.classList.add('gentle');
      cardEl.append(g);
    }
    const f = id === 'great-kapok' ? { x: kapokRect(G.W, G.H).x + kapokRect(G.W, G.H).w / 2, y: G.H * 0.5, size: G.H * 0.2 } : footOf(G, id);
    const wcard = Math.min(G.W - 28, 440);
    place(cardEl, { x: clamp(f.x - wcard / 2, 14, G.W - wcard - 14), y: clamp(f.y - f.size - 120, 90, G.H - 260), w: wcard, h: curl ? 190 : 120 });
    cardEl.onpointerdown = (e) => e.stopPropagation();
    ui.append(cardEl);
    G.line = note;
    G.speakLine(note);
  }
  function isCurledAny(id) {
    const pid = PUZZLE_OF[id];
    return !!pid && isCurled(save, pid, id);
  }
  G.stage.input.onpointerdown = (e) => {
    if (mode === 'pick') return;
    cardEl?.remove(); cardEl = null;
    // a bloomed plant? the nearest foot within its size
    let best = null; let bd = 1e9;
    for (const id of SPECIES_IDS) {
      if (id === 'great-kapok') continue;
      const f = footOf(G, id);
      const cx = f.x; const cy = f.y - f.size * (woken.has(id) ? 0.5 : 0.1);
      const d = Math.hypot(e.clientX - cx, e.clientY - cy);
      const reach = woken.has(id) ? Math.max(40, f.size * 0.45) : 40;
      if (d < reach && d < bd) { bd = d; best = id; }
    }
    // the great kapok has its own tap area: the whole trunk
    if (!best) {
      const kr = kapokRect(G.W, G.H);
      if (e.clientX >= kr.x && e.clientX <= kr.x + kr.w && e.clientY >= kr.y && e.clientY <= kr.y + kr.h) best = 'great-kapok';
    }
    if (!best) return;
    if (woken.has(best)) { showCard(best); pip.set('glad'); } else { pip.set('hop'); G.say('g-notyet'); }
  };

  const sprites = new Map();
  const hazed = new Map();
  /** How far back a sleeper stands: 0 at the horizon, 1 on the near soil (limbs count as far and middle). */
  function depthOf(id) {
    const sp = SPECIES[id];
    if (sp.limb !== undefined) return sp.limb === 0 ? 0.04 : 0.3;
    const f = footOf(G, id);
    return clamp((f.y / G.H - 0.66) / 0.16, 0, 1);
  }
  function spriteFor(id) {
    const f = footOf(G, id);
    const { w, stem } = plantParams(id, f.size);
    const key = `${id}|${Math.round(w)}`;
    if (!sprites.has(key)) sprites.set(key, plantSprite(id, w, 1, { stem, tender: false, dpr: G.dpr, crown: id === 'great-kapok' ? G.H * 0.7 : undefined }));
    const base = sprites.get(key);
    // atmospheric haze: the far ones are paler and bluer
    const haze = Math.round((1 - depthOf(id)) * 0.42 * 20) / 20;
    let s2 = base;
    if (haze > 0.01) {
      const hk = `${key}|${haze}`;
      if (!hazed.has(hk)) {
        const c = makeCanvas(base.canvas.width, base.canvas.height);
        const g = c.getContext('2d');
        g.drawImage(base.canvas, 0, 0);
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = rgba(HOURS[hourForest].mist[0], haze);
        g.fillRect(0, 0, c.width, c.height);
        hazed.set(hk, { ...base, canvas: c });
      }
      s2 = hazed.get(hk);
    }
    return { s: s2, w, stem, f };
  }
  /** A point on the trunk which no other plant would catch. */
  function kapokTapPoint() {
    const kr = kapokRect(G.W, G.H);
    const cx = kr.x + kr.w / 2;
    let best = { x: cx, y: kr.y + kr.h * 0.3 }; let bestD = -1;
    for (let k = 0; k < 24; k += 1) {
      const y = kr.y + 30 + (k / 23) * (kr.h - 60);
      let m = 1e9;
      for (const id of SPECIES_IDS) { if (id === 'great-kapok') continue; const f = footOf(G, id); m = Math.min(m, Math.hypot(cx - f.x, y - (f.y - f.size * 0.5)) - Math.max(40, f.size * 0.45)); }
      if (m > bestD) { bestD = m; best = { x: cx, y }; }
    }
    return best;
  }
  const order = [...SPECIES_IDS].sort((a, b) => footOf(G, a).y - footOf(G, b).y);
  return {
    busy: true,
    layout,
    resize() { sprites.clear(); hazed.clear(); layout(); },
    paintBg: (ctx, W, H) => {
      paintForest(ctx, W, H, G, { hour: hourForest, strip: mode === 'rest' });
      if (mode === 'pick') { const small = blurred((g) => g.drawImage(ctx.canvas, 0, 0, W, H), W, H, 5); drawSoft(ctx, small, 0, 0, W, H); ctx.fillStyle = 'rgba(6,36,34,.5)'; ctx.fillRect(0, 0, W, H); }
    },
    foreground: () => ({ hour: hourForest, seed: 9, heavy: false }),
    live(ctx, dt, t) {
      t0 += dt;
      if (mode === 'pick') return;
      const S = scaleOf(G.W, G.H);
      for (const id of order) {
        if (!woken.has(id) || id === 'great-kapok') continue;
        const { s, f, stem } = spriteFor(id);
        const sway = G.reduced ? 0 : Math.sin(t * TAU * 0.3 + f.x) * 0.026;
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(sway);
        ctx.drawImage(s.canvas, -s.ox, -stem - s.oy, s.w, s.h);
        ctx.restore();
        const v = visitors.find((q) => q.id === id);
        const sp = SPECIES[id];
        if (v) {
          const vs = (id === 'cecropia' ? 1.0 : 1.5) * S * (f.size / 140 + 0.4);
          const vx = f.x + Math.sin(t * 0.7 + v.ph) * 34 * S * (sp.visitor === 'bee' || sp.visitor === 'moth' || sp.visitor === 'morpho' || sp.visitor === 'hummingbird' ? 1.6 : 0.7);
          const vy = f.y - f.size * 0.75 + Math.cos(t * 0.9 + v.ph) * 12 * S;
          drawVisitor(ctx, sp.visitor, vx, vy, vs, t + v.ph);
        }
      }
      // fireflies drift over the floor once enough of it is awake
      if (!G.reduced && woken.size >= 4) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const n = Math.min(24, 4 + woken.size);
        for (let i = 0; i < n; i += 1) {
          const x = (((i * 0.6180339 + 0.1) % 1) + Math.sin(t * 0.13 + i) * 0.03) * G.W;
          const y = (0.3 + ((i * 0.3819) % 0.5) + Math.sin(t * 0.21 + i * 1.7) * 0.025) * G.H;
          const a = 0.5 + 0.5 * Math.sin(t * 1.3 + i * 2.1);
          const R = 14 * S;
          const gg = ctx.createRadialGradient(x, y, 0, x, y, R);
          gg.addColorStop(0, `rgba(243,255,150,${0.8 * a})`); gg.addColorStop(1, 'rgba(243,255,150,0)');
          ctx.fillStyle = gg; ctx.fillRect(x - R, y - R, 2 * R, 2 * R);
        }
        ctx.restore();
      }
      if (rainOn()) {
        ctx.save(); ctx.strokeStyle = 'rgba(210,235,245,.4)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
        for (const r of rain) { const y = ((r.y + t * 0.7 * r.v) % 1.1) * G.H; const x = (r.x * G.W + y * 0.12) % G.W; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 22 * S); ctx.stroke(); }
        ctx.restore();
      }
      audrey.update(dt, G.reduced); pip.update(dt, G.reduced);
      const L = G.L;
      const ax = G.W * (L.portrait ? 0.17 : 0.095);
      const ay = G.H * (L.portrait ? 0.93 : 0.9);
      audrey.draw(ctx, ax, ay, (G.H * 0.27) / 100);
      // in portrait the three choices fill the middle of the bottom strip, so Pip waits on the right of them
      const pipX = L.portrait && mode === 'rest' ? G.W * 0.9 : ax + (L.portrait ? 0.17 * G.W : 130 * S);
      pip.draw(ctx, pipX, ay, 1.6 * S);
    },
    start() {
      setup();
      G.sounds.setBedHour(rainOn() ? 'rain' : hourForest);
      if (G.save.settings.voice !== 'off') G.sounds.startBed();
      if (mode === 'rest') {
        if (pause) { pip.set('thinking'); G.say('g-pause'); }
        else if (ending) G.say('g-rest');
        else G.say(CHAPTERS[chapter - 1].close[0].id);
        if (pause) buttons.push(home);
      } else if (mode === 'forest') G.say('g-rest', { speak: false });
    },
    destroy() { G.stage.input.onpointerdown = null; cardEl?.remove(); },
    hookState: () => ({ buttons: {}, plants: [...woken].map((id) => { if (id === 'great-kapok') return { id, ...kapokTapPoint() }; const f = footOf(G, id); return { id, x: f.x, y: f.y - f.size * 0.5 }; }), kapok: kapokRect(G.W, G.H) }),
    hookScene: () => mode,
    setLine: (l) => speech.set(l),
  };
}
