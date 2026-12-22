// The dewdrop (docs/DESIGN.md 6.3): a refractive glass bead with squash and stretch by speed.
import { TAU, clamp } from './recipes.js';

export const DRAW_SCALE = 1.45; // drawn larger than the physical radius so it can be loved and seen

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
  if (o.trail && speed > 2.4) {
    ctx.save();
    for (let i = 0; i < o.trail.length; i += 1) {
      const [tx, ty] = o.trail[i];
      ctx.fillStyle = `rgba(191,243,238,${0.25 * ((i + 1) / (o.trail.length + 1))})`;
      ctx.beginPath();
      ctx.arc(tx, ty, R * (0.45 + 0.4 * ((i + 1) / o.trail.length)), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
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
  // caustic
  ctx.globalCompositeOperation = 'lighter';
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
  // rim
  ctx.strokeStyle = 'rgba(205,250,245,.9)';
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
    const topY = y - R * (1.0 + 0.9 * neck);
    ctx.beginPath();
    ctx.moveTo(x - R * 0.2 * (1 - 0.3 * neck), topY);
    ctx.quadraticCurveTo(x - R * 0.12, y - R * 0.6, x - R * 0.5, y - R * 0.5);
    ctx.lineTo(x + R * 0.5, y - R * 0.5);
    ctx.quadraticCurveTo(x + R * 0.12, y - R * 0.6, x + R * 0.2 * (1 - 0.3 * neck), topY);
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
