// The dewdrop (docs/DESIGN.md 6.3): a refractive glass bead with squash and stretch by speed.
import { TAU, clamp } from './recipes.js';

export const DRAW_SCALE = 2.15; // drawn larger than the physical radius so it can be loved and seen (about 48 px across on an iPad)
export const TRAIL_SECONDS = 0.42;

/**
 * o: x, y (screen px), R (drawn radius px), vx, vy (u/s), bg (canvas of the scene, device px), dpr, trail [[x,y]...],
 * squash {k, nx, ny} (a hit), wob (merge wobble, 0..1), cores (2 for a big drop), alpha
 */
export function drawDrop(ctx, o) {
  const { x, y, R } = o;
  if (!(R > 0.5)) return;
  const speed = Math.hypot(o.vx || 0, o.vy || 0);
  const stretch = clamp(1 + 0.14 * speed, 1, 1.9);
  const ang = speed > 0.3 ? Math.atan2(o.vy, o.vx) : 0;
  const wob = o.wob ? 1 + 0.12 * Math.sin(24 * (1 - o.wob) * 0.5) * o.wob : 1;
  let sx = stretch * wob;
  let sy = (1 / Math.sqrt(stretch)) / wob;
  if (o.squash && o.squash.k > 0) { sx *= 1 - 0.2 * o.squash.k; sy *= 1 + 0.2 * o.squash.k; }
  // a long tapering water streak that fades over TRAIL_SECONDS: o.trail is [[x, y, age]...] oldest first
  if (o.trail && o.trail.length > 2 && speed > 1.2) {
    ctx.save();
    ctx.lineCap = 'round';
    const n = o.trail.length;
    for (let i = 1; i < n; i += 1) {
      const [x0, y0, a0] = o.trail[i - 1];
      const [x1, y1] = o.trail[i];
      const k = 1 - a0 / TRAIL_SECONDS;
      if (k <= 0) continue;
      ctx.strokeStyle = `rgba(200,248,244,${0.38 * k})`;
      ctx.lineWidth = Math.max(1, R * 1.25 * k * k);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${0.35 * k * k})`;
      ctx.lineWidth = Math.max(0.8, R * 0.35 * k);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
    ctx.restore();
  }
  // a soft halo, so it reads against a busy backdrop
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(x, y, R * 0.8, x, y, R * 2.3);
  halo.addColorStop(0, 'rgba(225,255,252,.30)');
  halo.addColorStop(1, 'rgba(225,255,252,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(x - R * 2.4, y - R * 2.4, R * 4.8, R * 4.8);
  ctx.restore();
  const base = ctx.getTransform();
  ctx.save();
  ctx.globalAlpha *= o.alpha ?? 1;
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(sx, sy);
  // soft contact shadow so it reads on the leaf
  ctx.shadowColor = 'rgba(0,40,40,.35)';
  ctx.shadowBlur = R * 0.6;
  ctx.shadowOffsetY = R * 0.25;
  ctx.fillStyle = 'rgba(120,230,230,.18)';
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.clip();
  if (o.bg && R >= 6) {
    // refraction: the world upside down, squeezed into the drop
    ctx.setTransform(base);
    const k = o.dpr || 1;
    const half = R * 1.6;
    ctx.translate(x, y);
    ctx.scale(1, -1);
    try {
      ctx.drawImage(o.bg, (x - half) * k, (y - half) * k, 2 * half * k, 2 * half * k, -R * sx, -R * sy, 2 * R * sx, 2 * R * sy);
    } catch { /* source rect off the bitmap */ }
    ctx.setTransform(base);
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(sx, sy);
  }
  const g = ctx.createRadialGradient(-0.2 * R, -0.3 * R, 0, 0, 0, R);
  g.addColorStop(0, 'rgba(255,255,255,.05)');
  g.addColorStop(0.8, 'rgba(120,230,230,.18)');
  g.addColorStop(1, 'rgba(10,60,70,.55)');
  ctx.fillStyle = g;
  ctx.fillRect(-R, -R, 2 * R, 2 * R);
  // a bright caustic crescent low in the drop, where the light leaves
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(255,255,225,.6)';
  ctx.lineWidth = Math.max(1.5, R * 0.13);
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.74, 0.35, Math.PI - 0.35);
  ctx.stroke();
  // caustic
  const cores = o.cores || 1;
  for (let i = 0; i < cores; i += 1) {
    const cx = (0.15 + (cores > 1 ? (i ? 0.35 : -0.3) : 0)) * R;
    const c = ctx.createRadialGradient(cx, 0.55 * R, 0, cx, 0.55 * R, 0.55 * R);
    c.addColorStop(0, 'rgba(255,255,220,.85)');
    c.addColorStop(1, 'rgba(255,255,220,0)');
    ctx.fillStyle = c;
    ctx.fillRect(-R, -R, 2 * R, 2 * R);
  }
  ctx.restore();
  // a dark outer edge, then the bright rim
  ctx.strokeStyle = 'rgba(6,58,66,.75)';
  ctx.lineWidth = Math.max(2, 0.1 * R);
  ctx.beginPath();
  ctx.arc(0, 0, R * 1.02, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(205,250,245,.95)';
  ctx.lineWidth = Math.max(1.5, 0.07 * R);
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.97, 0, TAU);
  ctx.stroke();
  // specular
  ctx.fillStyle = 'rgba(255,255,255,.95)';
  ctx.beginPath();
  ctx.ellipse(-0.35 * R, -0.4 * R, 0.28 * R, 0.14 * R, -0.7, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0.4 * R, 0.2 * R, 0.06 * R, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** A bead hanging from the tip of the dew leaf: swell 0..1 grows it 15 per cent; neck is the thin stalk to the leaf. */
export function drawBead(ctx, o) {
  const grow = 1 + 0.15 * (o.swell || 0);
  const R = o.R * grow;
  const { x, y } = o;
  // the neck
  const neck = o.neck ?? 1;
  if (neck > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(160,235,235,.6)';
    ctx.strokeStyle = 'rgba(205,250,245,.8)';
    ctx.lineWidth = 1;
    const topY = y - R * (1.0 + 1.1 * neck);
    const w0 = R * 0.14 * (1 - 0.3 * neck);
    ctx.beginPath();
    ctx.moveTo(x - w0, topY);
    ctx.bezierCurveTo(x - w0, y - R * 1.5, x - R * 0.7, y - R * 1.15, x - R * 0.62, y - R * 0.1);
    ctx.lineTo(x + R * 0.62, y - R * 0.1);
    ctx.bezierCurveTo(x + R * 0.7, y - R * 1.15, x + w0, y - R * 1.5, x + w0, topY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  const shiver = o.shiver ? Math.sin(o.shiver * 90) * 0.6 : 0;
  drawDrop(ctx, { x: x + shiver, y, R, vx: 0, vy: 0, bg: o.bg, dpr: o.dpr, cores: o.cores });
  if (o.swell > 0.05) {
    // a window of light slides across as it gathers
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath();
    ctx.arc(x + shiver, y, R * 0.9, 0, TAU);
    ctx.clip();
    const sx = x - R * 0.5 + R * 0.4 * (o.swell || 0);
    const g = ctx.createRadialGradient(sx, y - R * 0.1, 0, sx, y - R * 0.1, R * 0.5);
    g.addColorStop(0, 'rgba(255,255,230,.45)');
    g.addColorStop(1, 'rgba(255,255,230,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - R, y - R, 2 * R, 2 * R);
    ctx.restore();
  }
}

/** Spray and soak particles: [{x,y,vx,vy,life,max,r}] in px. Updated by the caller. */
export function drawSpray(ctx, list) {
  ctx.save();
  for (const p of list) {
    const a = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = `rgba(205,250,245,${0.85 * a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (0.5 + 0.5 * a), 0, TAU);
    ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${0.9 * a})`;
    ctx.beginPath();
    ctx.arc(p.x - p.r * 0.25, p.y - p.r * 0.25, p.r * 0.25, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}
