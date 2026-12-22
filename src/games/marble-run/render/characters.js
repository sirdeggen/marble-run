// Pip the red-eyed tree frog and Audrey the forest keeper's apprentice (docs/DESIGN.md 6.4).
// Each has named states; the numbers of the current pose glide toward the numbers of the target state in about 280 ms.
import { CAST, SKIN } from '../../../cast.js';
import { P } from './palette.js';
import { TAU, clamp, litLeaf, mix, rr } from './recipes.js';

export const PIP_STATES = ['idle', 'glad', 'thinking', 'asleep', 'pointing', 'hop'];
export const AUDREY_STATES = ['idle', 'glad', 'thinking', 'placing', 'carrying', 'listening'];

const PIP_POSE = {
  idle: { eye: 1, lift: 0, squash: 1, tilt: 0, point: 0, thought: 0, mouth: 0, sac: 0, crouch: 0, brow: 0 },
  glad: { eye: 1.18, lift: 0, squash: 1, tilt: 0, point: 0, thought: 0, mouth: 0.7, sac: 1, crouch: 0, brow: 0 },
  thinking: { eye: 1, lift: 0, squash: 1, tilt: 0.2, point: 0, thought: 1, mouth: 0, sac: 0, crouch: 0, brow: 1 },
  asleep: { eye: 0, lift: 0, squash: 0.93, tilt: 0.05, point: 0, thought: 0, mouth: 0, sac: 0, crouch: 1, brow: 0 },
  pointing: { eye: 1.1, lift: 0, squash: 1, tilt: -0.08, point: 1, thought: 0, mouth: 0.3, sac: 0, crouch: 0, brow: 0 },
  hop: { eye: 1, lift: 0, squash: 1, tilt: 0, point: 0, thought: 0, mouth: 0, sac: 0, crouch: 0, brow: 0 },
};

// lx, ly, rx, ry: where each hand goes relative to its shoulder (x is outward, y is down); the rest are numbers for the face and head
const AUDREY_POSE = {
  idle: { lx: 5, ly: 26, rx: 5, ry: 26, tilt: 0, smile: 0.5, brow: 0, up: 0, chin: 0, ear: 0, umbrella: 0, look: 0 },
  glad: { lx: 20, ly: -24, rx: 20, ry: -24, tilt: 0.05, smile: 1, brow: 0.5, up: 0.2, chin: 0, ear: 0, umbrella: 0, look: 0 },
  thinking: { lx: 5, ly: 26, rx: -9, ry: -8, tilt: -0.14, smile: 0.2, brow: 1, up: 1, chin: 1, ear: 0, umbrella: 0, look: 0 },
  placing: { lx: 5, ly: 26, rx: 30, ry: 6, tilt: 0.06, smile: 0.6, brow: 0, up: 0, chin: 0, ear: 0, umbrella: 0, look: 1 },
  carrying: { lx: 5, ly: 26, rx: 1, ry: -34, tilt: 0.03, smile: 0.8, brow: 0, up: 0.3, chin: 0, ear: 0, umbrella: 1, look: 0 },
  listening: { lx: 7, ly: -23, rx: 5, ry: 26, tilt: -0.12, smile: 0.35, brow: 0.4, up: 0, chin: 0, ear: 1, umbrella: 0, look: 0 },
};

const glide = (cur, tgt, dt, rate = 1 / 0.28) => {
  const k = 1 - Math.exp(-rate * dt);
  for (const key of Object.keys(tgt)) cur[key] += (tgt[key] - cur[key]) * k;
};

export class Pip {
  constructor() {
    this.state = 'idle';
    this.pose = { ...PIP_POSE.idle };
    this.t = Math.random() * 10;
    this.blinkAt = 3 + Math.random() * 3;
    this.blink = 0;
    this.jump = -1; // seconds into a jump, -1 when none
    this.hopAmp = 24;
    this.dir = { x: 1, y: -1 };
    this.look = { x: 0, y: 0 };
  }

  set(state) {
    if (state === this.state && state !== 'glad') return;
    this.state = state;
    if (state === 'glad') this.jump = 0;
    if (state === 'hop') { this.jump = 0; this.hopAmp = 14; }
    if (state === 'glad') this.hopAmp = 24;
  }

  update(dt, reduced) {
    this.t += dt;
    glide(this.pose, PIP_POSE[this.state === 'hop' ? 'idle' : this.state], dt);
    this.blinkAt -= dt;
    if (this.blinkAt < 0) { this.blink = 0.001; this.blinkAt = 3 + Math.random() * 3; }
    if (this.blink > 0) { this.blink += dt / 0.12; if (this.blink >= 2) this.blink = 0; }
    if (this.jump >= 0 && !reduced) {
      this.jump += dt;
      if (this.jump > 0.46) { this.jump = -1; if (this.state === 'hop') this.state = 'idle'; }
    } else if (reduced && this.jump >= 0) { this.jump = -1; if (this.state === 'hop') this.state = 'idle'; }
  }

  /** Total height of the jump in px of local units at this moment, and a squash for the landing. */
  jumpNow() {
    if (this.jump < 0) return { lift: 0, squash: 1 };
    const j = this.jump;
    if (j < 0.08) return { lift: 0, squash: 1 - 0.1 * (j / 0.08) };
    if (j < 0.44) { const t = (j - 0.08) / 0.36; return { lift: this.hopAmp * Math.sin(t * Math.PI), squash: 1 + 0.05 * Math.sin(t * Math.PI) }; }
    return { lift: 0, squash: 0.9 };
  }

  draw(ctx, x, y, sc, flip = 1) {
    const p = this.pose;
    const breath = 0.5 + 0.5 * Math.sin((this.t / 2.4) * TAU);
    const jn = this.jumpNow();
    const closed = this.blink > 0 ? Math.min(1, this.blink < 1 ? this.blink : 2 - this.blink) : 0;
    const eye = clamp(p.eye, 0, 1.3) * (1 - closed);
    drawPip(ctx, x, y, sc, flip, { ...p, breath, lift: jn.lift, squash: p.squash * jn.squash, eye, t: this.t, dir: this.dir, look: this.look, glad: this.state === 'glad' ? 1 : 0 });
  }
}

export function drawPip(ctx, x, y, sc, flip, q) {
  const crouch = q.crouch || 0;
  ctx.save();
  ctx.translate(x, y);
  // ground shadow
  ctx.fillStyle = 'rgba(0,25,20,.35)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 40 * sc * (1 - q.lift * 0.006), 7 * sc, 0, 0, TAU);
  ctx.fill();
  ctx.scale(sc * flip, sc);
  ctx.translate(0, -q.lift);
  const sq = q.squash;
  const body = (s) => {
    // everything above the feet is scaled by sq from the ground, so a crouch squashes the whole frog
    ctx.save();
    ctx.scale(1 + (1 - sq) * 0.6, sq);
    s();
    ctx.restore();
  };
  const toes = (cx, cy, dir, n = 3, len = 7) => {
    ctx.strokeStyle = '#3C9A3A';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i += 1) {
      const a = dir + (i - (n - 1) / 2) * 0.55;
      const tx = cx + Math.cos(a) * len;
      const ty = cy + Math.sin(a) * len;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.fillStyle = P.pipToe;
      ctx.beginPath();
      ctx.arc(tx, ty, 3.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,230,160,.8)';
      ctx.beginPath();
      ctx.arc(tx - 0.9, ty - 1, 1.1, 0, TAU);
      ctx.fill();
    }
  };
  body(() => {
    // hind legs
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * 25, -12 + crouch * 2);
      const lg = ctx.createLinearGradient(0, -12, 0, 10);
      lg.addColorStop(0, P.pipBack2);
      lg.addColorStop(1, '#3FA83F');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 10, s * 0.35, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,70,30,.45)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#4DB848';
      ctx.beginPath();
      ctx.ellipse(s * 36, -3, 10, 4.5, s * -0.15, 0, TAU);
      ctx.fill();
      toes(s * 43, -1, s > 0 ? -0.2 : Math.PI + 0.2, 3, 7);
    }
    // front legs (the right one points when asked)
    for (const s of [-1, 1]) {
      const pointing = s === 1 && q.point > 0.02;
      const d = Math.hypot(q.dir.x, q.dir.y) || 1;
      const ex = pointing ? 14 + (q.dir.x / d) * 34 * q.point : s * 15;
      const ey = pointing ? -18 + (q.dir.y / d) * 34 * q.point : -2;
      ctx.strokeStyle = '#59CF4C';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s * 12, -19);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0,70,30,.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(s * 12 + 3, -19);
      ctx.lineTo(ex + 3, ey);
      ctx.stroke();
      if (pointing) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const gg = ctx.createRadialGradient(ex, ey, 0, ex, ey, 14);
        gg.addColorStop(0, 'rgba(255,242,168,.85)');
        gg.addColorStop(1, 'rgba(255,242,168,0)');
        ctx.fillStyle = gg;
        ctx.fillRect(ex - 14, ey - 14, 28, 28);
        ctx.restore();
      }
      toes(ex, ey, Math.atan2(q.dir.y, q.dir.x) * (pointing ? 1 : 0) + (pointing ? 0 : Math.PI / 2), 3, 6);
    }
    // body
    const bg = ctx.createLinearGradient(0, -48, 0, -4);
    bg.addColorStop(0, P.pipBack2);
    bg.addColorStop(0.6, P.pipBack);
    bg.addColorStop(1, '#2E9A3C');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(0, -25 - q.breath * 0.8, 31, 22 + q.breath * 0.8, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,70,30,.5)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // flank bars
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -25, 30.5, 21.5, 0, 0, TAU);
    ctx.clip();
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i += 1) {
        ctx.save();
        ctx.translate(s * (25 + i * 1.5), -34 + i * 8);
        ctx.rotate(s * -0.25);
        ctx.fillStyle = '#F6F0C0';
        rr(ctx, -2.6, -4.5, 5.2, 9, 2.2);
        ctx.fill();
        ctx.fillStyle = P.pipFlank;
        rr(ctx, -1.7, -3.6, 3.4, 7.2, 1.7);
        ctx.fill();
        ctx.restore();
      }
    }
    // belly
    const bl = ctx.createRadialGradient(0, -14, 2, 0, -14, 20);
    bl.addColorStop(0, '#FFFBD8');
    bl.addColorStop(1, P.pipBelly);
    ctx.fillStyle = bl;
    ctx.beginPath();
    ctx.ellipse(0, -13, 21, 12, 0, 0, TAU);
    ctx.fill();
    // sheen
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.beginPath();
    ctx.ellipse(-10, -38, 11, 3.6, -0.3, 0, TAU);
    ctx.fill();
    ctx.restore();
    // head (tilted)
    ctx.save();
    ctx.translate(0, -44);
    ctx.rotate(q.tilt);
    const hg = ctx.createLinearGradient(0, -18, 0, 12);
    hg.addColorStop(0, '#8BEB58');
    hg.addColorStop(1, '#4DC24A');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(0, 0, 25, 16.5, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,70,30,.5)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // throat sac
    const sac = 1 + (0.12 * q.breath) + 0.35 * q.sac * (0.5 + 0.5 * Math.sin(q.t * 9));
    ctx.fillStyle = '#E5F5A0';
    ctx.beginPath();
    ctx.ellipse(0, 9, 11 * sac, 5.5 * sac, 0, 0, TAU);
    ctx.fill();
    // mouth
    ctx.strokeStyle = 'rgba(20,70,30,.8)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-17, 5.5);
    ctx.quadraticCurveTo(0, 8 + q.mouth * 4 + 2, 17, 5.5);
    ctx.stroke();
    if (q.mouth > 0.4) {
      ctx.fillStyle = 'rgba(120,20,40,.6)';
      ctx.beginPath();
      ctx.moveTo(-9, 6.5);
      ctx.quadraticCurveTo(0, 6 + q.mouth * 8, 9, 6.5);
      ctx.quadraticCurveTo(0, 8.5, -9, 6.5);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(20,70,30,.7)';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 4, -4, 1.1, 0, TAU); ctx.fill(); }
    // eyes
    for (const s of [-1, 1]) {
      const ex = s * 14.5;
      const ey = -13;
      const r = 11;
      ctx.fillStyle = '#6FD650';
      ctx.beginPath();
      ctx.arc(ex, ey + 1.5, r + 2.2, 0, TAU);
      ctx.fill();
      const open = clamp(s > 0 && q.eye2 !== undefined ? q.eye2 : q.eye, 0, 1.3);
      if (open > 0.04) {
        const rr0 = r * (open > 1 ? 1 + (open - 1) * 0.9 : 1);
        const eg = ctx.createRadialGradient(ex - 2, ey - 3, 1, ex, ey, rr0);
        eg.addColorStop(0, '#FF4A55');
        eg.addColorStop(0.7, P.pipEye);
        eg.addColorStop(1, '#8A0A1C');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(ex, ey, rr0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#0A0A0A';
        ctx.beginPath();
        ctx.ellipse(ex + (q.look.x || 0) * 2.5, ey + (q.look.y || 0) * 2.5 - (q.thought > 0.5 ? 2.5 : 0), 2.5, 8.5 * Math.min(1, open), 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.9)';
        ctx.beginPath();
        ctx.arc(ex - 3.6, ey - 4.2, 2.4, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex + 3.2, ey + 3.4, 1, 0, TAU);
        ctx.fill();
        // eyelid, lowered when open < 1 (blink) 
        if (open < 1) {
          ctx.fillStyle = '#6FD650';
          ctx.beginPath();
          ctx.rect(ex - r - 1, ey - r - 1, 2 * r + 2, (2 * r + 2) * (1 - open));
          ctx.save();
          ctx.beginPath();
          ctx.arc(ex, ey, r + 0.5, 0, TAU);
          ctx.clip();
          ctx.fillRect(ex - r - 1, ey - r - 1, 2 * r + 2, (2 * r + 2) * (1 - open));
          ctx.restore();
        }
      } else {
        // asleep: a lime lid with a soft crease
        ctx.fillStyle = '#7BE04F';
        ctx.beginPath();
        ctx.arc(ex, ey, r, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,80,30,.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ex, ey - 1, r * 0.7, 0.25, Math.PI - 0.25);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(0,70,30,.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(ex, ey + 1.5, r + 2.2, 0, TAU);
      ctx.stroke();
      if (q.brow > 0.1) {
        ctx.strokeStyle = 'rgba(20,80,30,.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ex - 8 * s, ey - r - 3 + (s > 0 ? 3 : 0) * q.brow);
        ctx.lineTo(ex + 6 * s, ey - r - 5 - (s > 0 ? 0 : 3) * q.brow);
        ctx.stroke();
      }
    }
    ctx.restore();
    // thought beads
    if (q.thought > 0.05) {
      for (let i = 0; i < 3; i += 1) {
        const ph = ((q.t * 0.7 + i * 0.33) % 1);
        ctx.fillStyle = `rgba(255,255,255,${0.55 * q.thought * (1 - ph)})`;
        ctx.strokeStyle = `rgba(190,245,240,${0.8 * q.thought * (1 - ph)})`;
        ctx.beginPath();
        ctx.arc(16 + i * 4 + ph * 4, -66 - ph * 22 - i * 4, 2 + i * 1.3, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
    }
  });
  ctx.restore();
}

export class Audrey {
  constructor() {
    this.state = 'idle';
    this.pose = { ...AUDREY_POSE.idle };
    this.t = Math.random() * 10;
    this.blinkAt = 2.5 + Math.random() * 3;
    this.blink = 0;
    this.jump = -1;
    this.tail = { a: 0.3, v: 0 };
    this.look = { x: 0, y: 0 };
    this.last = { x: 0, y: 0 };
    this.holdLeaf = null;
  }

  set(state) {
    if (state === this.state && state !== 'glad') return;
    this.state = state;
    if (state === 'glad') this.jump = 0;
  }

  update(dt, reduced) {
    this.t += dt;
    glide(this.pose, AUDREY_POSE[this.state], dt);
    this.blinkAt -= dt;
    if (this.blinkAt < 0) { this.blink = 0.001; this.blinkAt = 2.5 + Math.random() * 3.5; }
    if (this.blink > 0) { this.blink += dt / 0.1; if (this.blink >= 2) this.blink = 0; }
    let lift = 0;
    if (this.jump >= 0 && !reduced) {
      this.jump += dt;
      if (this.jump > 0.4) this.jump = -1;
      else lift = 14 * Math.sin((this.jump / 0.4) * Math.PI);
    } else this.jump = -1;
    // ponytail: spring k 40, damping 6, driven by body motion
    const drive = (reduced ? 0 : Math.sin(this.t * 1.1) * 0.12) - lift * 0.02 + (this.state === 'glad' ? 0.15 : 0);
    const acc = -40 * (this.tail.a - 0.25 - drive) - 6 * this.tail.v;
    this.tail.v += acc * dt;
    this.tail.a += this.tail.v * dt;
    this.lift = lift;
  }

  draw(ctx, x, y, sc, flip = 1) {
    const closed = this.blink > 0 ? (this.blink < 1 ? this.blink : 2 - this.blink) : 0;
    drawAudrey(ctx, x, y, sc, flip, { ...this.pose, sway: Math.sin(this.t * 1.1) * 1.5, lift: this.lift || 0, blink: closed, tail: this.tail.a, look: this.look, t: this.t });
  }
}

function ik(ox, oy, tx, ty, a, b, bend) {
  let dx = tx - ox;
  let dy = ty - oy;
  let d = Math.hypot(dx, dy);
  const max = a + b - 0.5;
  if (d > max) { dx *= max / d; dy *= max / d; d = max; }
  if (d < 3) d = 3;
  const cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const base = Math.atan2(dy, dx);
  const ang = base + bend * Math.acos(cosA);
  return { ex: ox + Math.cos(ang) * a, ey: oy + Math.sin(ang) * a, hx: ox + dx, hy: oy + dy };
}

export function drawAudrey(ctx, x, y, sc, flip, q) {
  const hair = CAST.audrey.hair;
  const hairDark = mix(hair, '#7A4A12', 0.35);
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,25,20,.35)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 26 * sc, 5 * sc, 0, 0, TAU);
  ctx.fill();
  ctx.scale(sc * flip, sc);
  ctx.translate(q.sway * 0.3, -q.lift);
  const sh = { lx: -11, ly: -58, rx: 11, ry: -58 };
  const hx = 0;
  const hy = -80;
  // legs and boots
  for (const s of [-1, 1]) {
    ctx.fillStyle = SKIN;
    rr(ctx, s * 7 - 3.5, -32, 7, 26, 3.5);
    ctx.fill();
    const bgd = ctx.createLinearGradient(0, -10, 0, 0);
    bgd.addColorStop(0, '#7A5232');
    bgd.addColorStop(1, '#3A2414');
    ctx.fillStyle = bgd;
    ctx.beginPath();
    ctx.ellipse(s * 8 + (flip < 0 ? 0 : 0), -4, 9, 5.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,230,180,.4)';
    ctx.beginPath();
    ctx.ellipse(s * 8 - 2, -6, 3.5, 1.4, 0, 0, TAU);
    ctx.fill();
  }
  // tunic
  const tn = ctx.createLinearGradient(0, -62, 0, -28);
  tn.addColorStop(0, '#4DB878');
  tn.addColorStop(1, '#238A56');
  ctx.fillStyle = tn;
  ctx.beginPath();
  ctx.moveTo(-12, -62);
  ctx.quadraticCurveTo(0, -66, 12, -62);
  ctx.lineTo(16, -28);
  ctx.quadraticCurveTo(0, -25, -16, -28);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,60,40,.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // belt vine
  ctx.strokeStyle = '#7A5A2A';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-14, -44);
  ctx.quadraticCurveTo(0, -40, 14, -44);
  ctx.stroke();
  // satchel
  ctx.save();
  ctx.translate(-13, -38);
  ctx.rotate(0.15);
  ctx.fillStyle = P.satchel;
  rr(ctx, -8, 0, 16, 15, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,10,.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.clip();
  ctx.strokeStyle = 'rgba(90,60,10,.35)';
  for (let i = -16; i < 16; i += 4) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 15, 15); ctx.moveTo(i + 15, 0); ctx.lineTo(i, 15); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = '#7A5A2A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-6, -60);
  ctx.quadraticCurveTo(-18, -50, -13, -38);
  ctx.stroke();
  // leaf cloak: two lit leaves hanging from the shoulders
  for (const [ang, ox, seed] of [[1.95, 3, 3], [1.45, -4, 5]]) {
    ctx.save();
    ctx.translate(ox, -62);
    ctx.rotate(ang);
    ctx.translate(18, 0);
    litLeaf(ctx, { len: 40, wid: 20, seed, shadow: false, deep: '#0F5A40', mid: '#1E6B4C', lit: '#6BC25A', veins: 5, wet: true, tip: 0.2 });
    ctx.restore();
  }
  ctx.fillStyle = '#B79A52';
  ctx.beginPath();
  ctx.arc(0, -61, 3, 0, TAU);
  ctx.fill();
  // arms
  const hand = (k) => {
    const s = k === 'l' ? -1 : 1;
    const tx = q[`${k}x`] * s;
    const ty = q[`${k}y`];
    const ox = k === 'l' ? sh.lx : sh.rx;
    const oy = k === 'l' ? sh.ly : sh.ry;
    // the pose numbers are given as hand offsets from the shoulder, with x mirrored for the left arm
    const j = ik(ox, oy, ox + tx, oy + ty, 14, 13, -s);
    return { s, j, ox, oy };
  };
  for (const k of ['l', 'r']) {
    const { s, j, ox, oy } = hand(k);
    ctx.strokeStyle = SKIN;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(j.ex, j.ey);
    ctx.lineTo(j.hx, j.hy);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(160,100,60,.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ox + 2, oy);
    ctx.lineTo(j.ex + 2, j.ey);
    ctx.lineTo(j.hx + 2, j.hy);
    ctx.stroke();
    ctx.fillStyle = SKIN;
    ctx.beginPath();
    ctx.arc(j.hx, j.hy, 4.4, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(j.hx + s * 2.6, j.hy - 2.2, 1.9, 2.8, s * 0.6, 0, TAU);
    ctx.fill();
    if (k === 'r' && q.umbrella > 0.4) {
      ctx.save();
      ctx.translate(j.hx, j.hy);
      ctx.strokeStyle = '#4A7A2A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(0, -16);
      ctx.stroke();
      ctx.translate(2, -22);
      ctx.rotate(-0.12);
      litLeaf(ctx, { len: 74, wid: 52, seed: 8, shadow: true, deep: '#0F5A40', mid: '#26A363', lit: '#B7EC6A', light: -1, tip: 0.1, veins: 8 });
      ctx.restore();
    }
  }
  // the ponytail swings beside her face, with a little lag
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(q.tilt);
  ctx.save();
  ctx.translate(14, -11);
  ctx.rotate(-(0.22 + q.tail * 0.9));
  const tg = ctx.createLinearGradient(0, 0, 0, 36);
  tg.addColorStop(0, hair);
  tg.addColorStop(1, hairDark);
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(-3, -1);
  ctx.bezierCurveTo(-12, 10, -9, 30, 1, 40);
  ctx.bezierCurveTo(12, 28, 13, 10, 4, -1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,10,.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,230,.4)';
  ctx.beginPath();
  ctx.moveTo(-2, 5);
  ctx.quadraticCurveTo(-5, 20, 1, 33);
  ctx.stroke();
  ctx.fillStyle = '#3FA070';
  ctx.beginPath();
  ctx.ellipse(0, 1, 5, 3.4, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.restore();
  // head
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(q.tilt);
  const fg = ctx.createRadialGradient(-4, -5, 2, 0, 0, 20);
  fg.addColorStop(0, '#FBE2C8');
  fg.addColorStop(1, SKIN);
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(170,110,70,.4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // hair cap
  const hg = ctx.createLinearGradient(-16, -18, 12, 4);
  hg.addColorStop(0, '#F2D880');
  hg.addColorStop(1, hair);
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(-18, 2);
  ctx.bezierCurveTo(-20, -20, 10, -26, 18, -4);
  ctx.bezierCurveTo(10, -12, 2, -10, -6, -6);
  ctx.bezierCurveTo(-10, -4, -14, -2, -18, 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,80,20,.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,230,.5)';
  ctx.beginPath();
  ctx.moveTo(-10, -14);
  ctx.quadraticCurveTo(0, -20, 8, -13);
  ctx.stroke();
  // tie
  ctx.fillStyle = '#3FA070';
  ctx.beginPath();
  ctx.arc(12, -8, 3, 0, TAU);
  ctx.fill();
  // face
  const lx = (q.look.x || 0) * 1.6 + (q.up > 0.5 ? 0 : 0);
  const ly = (q.look.y || 0) * 1.2 - q.up * 1.8;
  for (const s of [-1, 1]) {
    const ex = s * 6.5 + lx;
    const ey = 1 + ly;
    ctx.fillStyle = '#3A2A1C';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 2.3, 3.1 * (1 - q.blink * 0.9), 0, 0, TAU);
    ctx.fill();
    if (q.blink < 0.5) { ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(ex - 0.8, ey - 1.1, 0.9, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = 'rgba(120,80,20,.7)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(ex - 3, -5 - q.brow * 1.8 + (s > 0 ? q.brow * 0.8 : 0));
    ctx.quadraticCurveTo(ex, -7 - q.brow * 2, ex + 3, -5 - q.brow * 1.5);
    ctx.stroke();
    ctx.fillStyle = 'rgba(240,120,120,.4)';
    ctx.beginPath();
    ctx.ellipse(s * 10.5, 6.5, 3.4, 2.2, 0, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = '#B05A4A';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const sm = q.smile;
  ctx.moveTo(-4.5, 8.5 - sm * 0.6);
  ctx.quadraticCurveTo(0, 9 + sm * 3.4, 4.5, 8.5 - sm * 0.6);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}
