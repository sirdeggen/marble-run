// Pip the red-eyed tree frog and Audrey the forest keeper's apprentice (docs/DESIGN.md 6.4).
// Each has named states; the numbers of the current pose glide toward the numbers of the target state in about 280 ms.
import { CAST, SKIN } from '../../../cast.js';
import { P } from './palette.js';
import { TAU, clamp, litLeaf, mix, rr } from './recipes.js';

export const PIP_STATES = ['idle', 'glad', 'thinking', 'asleep', 'pointing', 'hop', 'yawn'];
export const AUDREY_STATES = ['idle', 'glad', 'thinking', 'placing', 'carrying', 'listening', 'pointing', 'crouching', 'basket', 'walking'];

const PIP_POSE = {
  idle: { eye: 0.68, lift: 0, squash: 1, tilt: 0, point: 0, thought: 0, mouth: 0, sac: 0, crouch: 0, brow: 0 },
  glad: { eye: 1.18, lift: 0, squash: 1, tilt: 0, point: 0, thought: 0, mouth: 0.7, sac: 1, crouch: 0, brow: 0 },
  thinking: { eye: 1, lift: 0, squash: 1, tilt: 0.2, point: 0, thought: 1, mouth: 0, sac: 0, crouch: 0, brow: 1 },
  asleep: { eye: 0, lift: 0, squash: 0.93, tilt: 0.05, point: 0, thought: 0, mouth: 0, sac: 0, crouch: 1, brow: 0 },
  pointing: { eye: 1.1, lift: 0, squash: 1, tilt: -0.08, point: 1, thought: 0, mouth: 0.3, sac: 0, crouch: 0, brow: 0 },
  hop: { eye: 1, lift: 0, squash: 1, tilt: 0, point: 0, thought: 0, mouth: 0, sac: 0, crouch: 0, brow: 0 },
  yawn: { eye: 0.18, lift: 0, squash: 1.04, tilt: -0.07, point: 0, thought: 0, mouth: 1.25, sac: 0.6, crouch: 0, brow: 0 },
};

// lx, ly, rx, ry: where each hand goes relative to its shoulder (x is outward, y is down); the rest are numbers for the face, head and legs
const A0 = { tilt: 0, smile: 0.5, brow: 0, up: 0, chin: 0, ear: 0, umbrella: 0, look: 0, crouch: 0, walk: 0, basket: 0, open: 0 };
const AUDREY_POSE = {
  idle: { ...A0, lx: 5, ly: 26, rx: 5, ry: 26 },
  glad: { ...A0, lx: 20, ly: -24, rx: 20, ry: -24, tilt: 0.05, smile: 1, brow: 0.5, up: 0.2, open: 1 },
  thinking: { ...A0, lx: 5, ly: 26, rx: -9, ry: -8, tilt: -0.14, smile: 0.2, brow: 1, up: 1, chin: 1 },
  placing: { ...A0, lx: 5, ly: 26, rx: 30, ry: 6, tilt: 0.06, smile: 0.6, look: 1, open: 0.4 },
  carrying: { ...A0, lx: 5, ly: 26, rx: 1, ry: -34, tilt: 0.03, smile: 0.8, up: 0.3, umbrella: 1 },
  listening: { ...A0, lx: 7, ly: -23, rx: 5, ry: 26, tilt: -0.12, smile: 0.35, brow: 0.4, ear: 1 },
  pointing: { ...A0, lx: 5, ly: 26, rx: 34, ry: -6, tilt: 0.07, smile: 0.65, brow: 0.2, look: 1, open: 0.2 },
  crouching: { ...A0, lx: 12, ly: 20, rx: 12, ry: 20, tilt: 0.1, smile: 0.4, brow: 0.7, look: 1, crouch: 1 },
  basket: { ...A0, lx: 4, ly: 24, rx: 5, ry: 26, smile: 0.7, basket: 1 },
  walking: { ...A0, lx: 8, ly: 22, rx: 8, ry: 22, smile: 0.7, walk: 1, basket: 1 },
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
    // wet gloss on the skin, and a rim of light on the side the sun is on
    ctx.fillStyle = 'rgba(255,255,255,.4)';
    ctx.beginPath(); ctx.ellipse(-8, -9.5, 9, 2.6, -0.15, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(14, -3, 2.4, 1.4, 0.3, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(210,255,150,.55)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(0, 0, 24, 15.6, 0, -1.2, 0.1); ctx.stroke();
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

const SKIN_SHADE = 'rgba(150,92,58,.32)';

/** A hand with a palm, a thumb and three fingers; `ang` is the direction of the forearm, `open` spreads the fingers. */
function hand(ctx, x, y, ang, open, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(1.3, 1.3);
  ctx.lineCap = 'round';
  const fingers = (col, w, extra) => {
    ctx.strokeStyle = col;
    for (const i of [-1, 0, 1]) {
      const a = i * (0.26 + 0.3 * open);
      const len = (i === 0 ? 9.8 : 8.4) + open * 1.4 + extra;
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 2.5, Math.sin(a) * 2.5); ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.stroke();
    }
    ctx.lineWidth = w + 0.2;
    ctx.beginPath(); ctx.moveTo(0.5, -s * 2.6); ctx.lineTo(4.6, -s * (5.2 + open * 2.2)); ctx.stroke();
  };
  fingers(SKIN_SHADE, 3.9, 0.6);
  fingers(SKIN, 2.7, 0);
  ctx.fillStyle = SKIN;
  ctx.beginPath(); ctx.ellipse(0, 0, 5, 4.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,225,.45)';
  ctx.beginPath(); ctx.ellipse(-1, -1.6, 2.4, 1.2, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

export function drawAudrey(ctx, x, y, sc, flip, q) {
  const hair = CAST.audrey.hair;
  const hairDark = mix(hair, '#A8641A', 0.42);
  const hairLight = mix(hair, '#FFF3B8', 0.55);
  const crouch = q.crouch || 0;
  const walk = q.walk || 0;
  ctx.save();
  ctx.translate(x, y);
  // a soft contact shadow
  const sh = ctx.createRadialGradient(0, 2, 2, 0, 2, 38 * sc);
  sh.addColorStop(0, 'rgba(0,20,16,.5)');
  sh.addColorStop(1, 'rgba(0,20,16,0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(0, 2, 38 * sc, 7 * sc, 0, 0, TAU);
  ctx.fill();
  ctx.scale(sc * flip, sc);
  ctx.translate(q.sway * 0.3, -q.lift);
  const drop = crouch * 21;
  const hipY = -31 + drop;
  const sh0 = { lx: -13, ly: -60 + drop, rx: 13, ry: -60 + drop };
  const hx = 0;
  const hy = -78 + drop + crouch * 3;
  // legs: thighs and shins with knees found by a little inverse kinematics, socks, big round boots
  for (const s of [-1, 1]) {
    const ph = Math.sin(q.t * 6.2 + (s > 0 ? Math.PI : 0)) * walk;
    const fx = s * (9 + crouch * 4) + ph * 9;
    const fy = -Math.max(0, -ph) * 6;
    const lg = ik(s * 6, hipY, fx, fy - 5, 14.2, 14.2, -s);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = SKIN_SHADE; ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(s * 6, hipY); ctx.lineTo(lg.ex, lg.ey); ctx.lineTo(lg.hx, lg.hy); ctx.stroke();
    ctx.strokeStyle = SKIN; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(s * 6, hipY); ctx.lineTo(lg.ex, lg.ey); ctx.lineTo(lg.hx, lg.hy); ctx.stroke();
    // a cream sock with a green band
    ctx.fillStyle = '#F4EAD0';
    rr(ctx, lg.hx - 4.4, lg.hy - 1, 8.8, 7, 3);
    ctx.fill();
    ctx.fillStyle = '#4DB878';
    ctx.fillRect(lg.hx - 4.4, lg.hy - 0.2, 8.8, 2);
    const bgd = ctx.createLinearGradient(0, fy - 10, 0, fy);
    bgd.addColorStop(0, '#8A5E38');
    bgd.addColorStop(1, '#3A2414');
    ctx.fillStyle = bgd;
    ctx.beginPath();
    ctx.ellipse(fx + s * 1.5, fy - 3.2, 8.2, 5.2, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,20,8,.6)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = 'rgba(255,225,170,.5)';
    ctx.beginPath(); ctx.ellipse(fx + s * 1.5 - 2, fy - 5.4, 3.4, 1.4, 0, 0, TAU); ctx.fill();
    // a lit edge on the outside of the leg
    ctx.strokeStyle = 'rgba(210,255,170,.35)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(s * 6 + s * 3.4, hipY + 2); ctx.lineTo(lg.ex + s * 3.4, lg.ey); ctx.stroke();
  }
  // leaf dress: a skirt of five lit leaves fanned from the waist, then the bodice
  const waistY = -43 + drop;
  for (const a of [-1.0, 1.0, -0.5, 0.5, 0]) {
    ctx.save();
    ctx.translate(a * 7, waistY);
    ctx.rotate(Math.PI / 2 + a * 0.62 + Math.sin(q.t * 1.3 + a) * 0.02);
    ctx.translate(13, 0);
    litLeaf(ctx, { len: 27, wid: 15, seed: 4 + Math.round(a * 4), shadow: false, deep: '#0F5A40', mid: '#27965F', lit: '#8FDA58', veins: 5, wet: true, tip: 0.25 });
    ctx.restore();
  }
  const tn = ctx.createLinearGradient(0, -64 + drop, 0, waistY + 4);
  tn.addColorStop(0, '#5CC886');
  tn.addColorStop(1, '#25905A');
  ctx.fillStyle = tn;
  ctx.beginPath();
  ctx.moveTo(-12.5, -62 + drop);
  ctx.quadraticCurveTo(0, -67 + drop, 12.5, -62 + drop);
  ctx.lineTo(10.5, waistY + 3);
  ctx.quadraticCurveTo(0, waistY + 6, -10.5, waistY + 3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,60,40,.55)'; ctx.lineWidth = 1.3; ctx.stroke();
  // veins on the bodice
  ctx.strokeStyle = 'rgba(220,255,170,.45)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, -63 + drop); ctx.lineTo(0, waistY + 3);
  for (const k of [-1, 1]) for (const yy of [-56, -50, -45]) { ctx.moveTo(0, yy + drop); ctx.lineTo(k * 7, yy - 4 + drop); }
  ctx.stroke();
  ctx.fillStyle = 'rgba(210,255,160,.22)';
  ctx.beginPath(); ctx.ellipse(-5, -56 + drop, 3.2, 8, 0.1, 0, TAU); ctx.fill();
  // vine belt with a tiny flower
  ctx.strokeStyle = '#7A5A2A'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-11, waistY + 1); ctx.quadraticCurveTo(0, waistY + 5, 11, waistY + 1); ctx.stroke();
  ctx.fillStyle = '#FF9EB5';
  for (let i = 0; i < 5; i += 1) { ctx.beginPath(); ctx.arc(4 + Math.cos((i / 5) * TAU) * 2, waistY + 3.5 + Math.sin((i / 5) * TAU) * 2, 1.5, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#FFE08A'; ctx.beginPath(); ctx.arc(4, waistY + 3.5, 1.2, 0, TAU); ctx.fill();
  // woven satchel on a strap
  ctx.save();
  ctx.translate(-14, waistY + 6);
  ctx.rotate(0.18);
  ctx.fillStyle = P.satchel;
  rr(ctx, -8, 0, 16, 15, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,10,.6)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.clip();
  ctx.strokeStyle = 'rgba(90,60,10,.35)';
  for (let i = -16; i < 16; i += 4) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 15, 15); ctx.moveTo(i + 15, 0); ctx.lineTo(i, 15); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = '#7A5A2A'; ctx.lineWidth = 3.2; ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.moveTo(-6, -63 + drop); ctx.quadraticCurveTo(-18, -54 + drop, -13, waistY + 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,140,.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-6.6, -63 + drop); ctx.quadraticCurveTo(-18.6, -54 + drop, -13.6, waistY + 7); ctx.stroke(); ctx.lineCap = 'round';
  // leaf cap sleeves
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 12, -61 + drop);
    ctx.rotate(s > 0 ? -0.5 : Math.PI + 0.5);
    ctx.translate(7, 0);
    litLeaf(ctx, { len: 18, wid: 11, seed: 9 + s, shadow: false, deep: '#0F5A40', mid: '#2FA86A', lit: '#9BE060', veins: 3, wet: true, tip: 0.2 });
    ctx.restore();
  }
  // arms: tapered, with real hands
  const armOf = (k) => {
    const s = k === 'l' ? -1 : 1;
    const ox = k === 'l' ? sh0.lx : sh0.rx;
    const oy = k === 'l' ? sh0.ly : sh0.ry;
    const j = ik(ox, oy, ox + q[`${k}x`] * s, oy + q[`${k}y`], 14.5, 13.5, -s);
    return { s, j, ox, oy };
  };
  for (const k of ['l', 'r']) {
    const { s, j, ox, oy } = armOf(k);
    for (const [col, w1, w2] of [[SKIN_SHADE, 10.6, 8.8], [SKIN, 8.8, 7.2]]) {
      ctx.strokeStyle = col; ctx.lineCap = 'round';
      ctx.lineWidth = w1; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(j.ex, j.ey); ctx.stroke();
      ctx.lineWidth = w2; ctx.beginPath(); ctx.moveTo(j.ex, j.ey); ctx.lineTo(j.hx, j.hy); ctx.stroke();
    }
    const ang = Math.atan2(j.hy - j.ey, j.hx - j.ex);
    if (k === 'l' && q.basket > 0.4) {
      // a woven basket hangs from the left hand
      ctx.save();
      ctx.translate(j.hx, j.hy);
      ctx.strokeStyle = '#7A5A2A'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 8, 9, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.fillStyle = '#C9A44C';
      ctx.beginPath(); ctx.moveTo(-10, 8); ctx.lineTo(10, 8); ctx.lineTo(7, 21); ctx.quadraticCurveTo(0, 24, -7, 21); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(90,60,10,.5)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.save(); ctx.clip();
      for (let i = -12; i < 12; i += 4) { ctx.beginPath(); ctx.moveTo(i, 8); ctx.lineTo(i + 8, 24); ctx.moveTo(i + 8, 8); ctx.lineTo(i, 24); ctx.stroke(); }
      ctx.restore();
      ctx.fillStyle = '#E8456A';
      for (const [bx, by] of [[-4, 7], [0, 5.5], [4, 7]]) { ctx.beginPath(); ctx.arc(bx, by, 2.6, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    hand(ctx, j.hx, j.hy, ang, q.open || 0, s);
    if (k === 'r' && q.umbrella > 0.4) {
      ctx.save();
      ctx.translate(j.hx, j.hy);
      ctx.strokeStyle = '#4A7A2A'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, -16); ctx.stroke();
      ctx.translate(2, -22);
      ctx.rotate(-0.12);
      litLeaf(ctx, { len: 74, wid: 52, seed: 8, shadow: true, deep: '#0F5A40', mid: '#26A363', lit: '#B7EC6A', light: -1, tip: 0.1, veins: 8 });
      ctx.restore();
    }
  }
  // the ponytail swings beside her face, with a little lag: two layered locks, a gold sheen and a leaf tie
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(q.tilt);
  ctx.save();
  ctx.translate(15, -13);
  ctx.rotate(-(0.22 + q.tail * 0.9));
  // three swept locks, each a tapering ribbon along an S-curve: a deep one behind, the body of the tail, a bright one in front
  const lock = (p, w0, w1, fill, edgeCol) => {
    const pts = [];
    for (let i = 0; i <= 16; i += 1) {
      const t = i / 16; const m = 1 - t;
      const x = m * m * m * p[0] + 3 * m * m * t * p[2] + 3 * m * t * t * p[4] + t * t * t * p[6];
      const y = m * m * m * p[1] + 3 * m * m * t * p[3] + 3 * m * t * t * p[5] + t * t * t * p[7];
      const dx = 3 * m * m * (p[2] - p[0]) + 6 * m * t * (p[4] - p[2]) + 3 * t * t * (p[6] - p[4]);
      const dy = 3 * m * m * (p[3] - p[1]) + 6 * m * t * (p[5] - p[3]) + 3 * t * t * (p[7] - p[5]);
      const n = Math.hypot(dx, dy) || 1;
      const wd = (w0 * (1 - t) + w1 * t) * (0.55 + 0.75 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.85 + 0.35)) * (t > 0.85 ? (1 - t) / 0.15 * 0.7 + 0.3 : 1);
      pts.push([x, y, -dy / n * wd, dx / n * wd]);
    }
    ctx.beginPath();
    pts.forEach(([x, y, nx, ny], i) => (i ? ctx.lineTo(x + nx, y + ny) : ctx.moveTo(x + nx, y + ny)));
    for (let i = pts.length - 1; i >= 0; i -= 1) ctx.lineTo(pts[i][0] - pts[i][2], pts[i][1] - pts[i][3]);
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = edgeCol; ctx.lineWidth = 0.9; ctx.stroke();
  };
  const grad = (c0, c1) => { const tg = ctx.createLinearGradient(0, 0, 0, 46); tg.addColorStop(0, c0); tg.addColorStop(1, c1); return tg; };
  lock([4, 0, 16, 12, -6, 30, 6, 47], 7, 1, grad(hairDark, mix(hairDark, '#6B3A0C', 0.4)), 'rgba(90,50,10,.4)');
  lock([0, 0, -13, 12, 11, 30, 0, 44], 8.5, 1, grad(hair, hairDark), 'rgba(90,50,10,.4)');
  lock([-3, 0, -17, 9, 4, 26, -8, 38], 6, 1, grad(hairLight, hair), 'rgba(110,70,15,.35)');
  ctx.strokeStyle = 'rgba(255,250,210,.7)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6, 6); ctx.bezierCurveTo(-12, 12, 0, 22, -4, 32); ctx.stroke();
  ctx.strokeStyle = 'rgba(140,85,20,.45)'; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(1, 4); ctx.bezierCurveTo(-8, 14, 8, 26, 1, 40); ctx.moveTo(5, 5); ctx.bezierCurveTo(12, 14, 0, 28, 7, 42); ctx.stroke();
  // the band that holds it
  ctx.fillStyle = '#2FA86A'; ctx.strokeStyle = 'rgba(0,60,40,.6)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(0, 1, 8.5, 3.4, 0, 0, TAU); ctx.fill(); ctx.stroke();
  litLeaf(ctx, { len: 11, wid: 6, seed: 3, shadow: false, deep: '#0F5A40', mid: '#2FA86A', lit: '#9BE060', veins: 0, wet: false, tip: 0.2 });
  ctx.restore();
  ctx.restore();
  // head: back hair, ears, face, fringe
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(q.tilt);
  const bh = ctx.createRadialGradient(-4, -8, 4, 0, -2, 25);
  bh.addColorStop(0, hair); bh.addColorStop(1, hairDark);
  ctx.fillStyle = bh;
  ctx.beginPath(); ctx.ellipse(0, -3, 22, 22, 0, 0, TAU); ctx.fill();
  // ears
  for (const s of [-1, 1]) {
    ctx.fillStyle = SKIN;
    ctx.beginPath(); ctx.ellipse(s * 19.5, 2.5, 3.6, 5, s * 0.15, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(220,130,110,.45)';
    ctx.beginPath(); ctx.ellipse(s * 19.8, 2.8, 1.7, 3, s * 0.15, 0, TAU); ctx.fill();
  }
  const fg = ctx.createRadialGradient(-5, -6, 2, 0, 0, 22);
  fg.addColorStop(0, '#FDE9D2');
  fg.addColorStop(1, SKIN);
  ctx.fillStyle = fg;
  ctx.beginPath(); ctx.ellipse(0, 1, 19.5, 19, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(170,110,70,.4)'; ctx.lineWidth = 1.2; ctx.stroke();
  // fringe, swept from a side parting, and a bright strand
  const hg = ctx.createLinearGradient(-18, -22, 14, 2);
  hg.addColorStop(0, hairLight);
  hg.addColorStop(0.5, hair);
  hg.addColorStop(1, hairDark);
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(-20, 3);
  ctx.bezierCurveTo(-24, -24, 14, -30, 20, -4);
  ctx.bezierCurveTo(14, -9, 6, -13, -2, -11);
  ctx.bezierCurveTo(-9, -10, -15, -4, -20, 3);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(120,80,20,.5)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,235,.65)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-12, -16); ctx.quadraticCurveTo(-1, -23, 9, -16); ctx.stroke();
  ctx.strokeStyle = 'rgba(122,74,18,.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-8, -12); ctx.quadraticCurveTo(-1, -17, 8, -11); ctx.stroke();
  // the leaf tie
  ctx.fillStyle = '#3FA070';
  ctx.beginPath(); ctx.ellipse(14, -11, 4.6, 3, -0.6, 0, TAU); ctx.fill();
  // rim light on the side the sun is on
  ctx.strokeStyle = 'rgba(205,255,150,.6)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, 1, 19.6, -1.15, 0.15); ctx.stroke();
  // face
  const lx = (q.look.x || 0) * 1.6;
  const ly = (q.look.y || 0) * 1.2 - q.up * 1.8;
  for (const s of [-1, 1]) {
    const ex = s * 7.4 + lx;
    const ey = 3 + ly;
    const open = 1 - q.blink * 0.92;
    // the white, a brown iris, a dark pupil
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.ellipse(ex, ey, 3.9, 4.6 * open, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7A4A26';
    ctx.beginPath(); ctx.ellipse(ex + lx * 0.2, ey + 0.3, 2.8, 3.5 * open, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2A1A10';
    ctx.beginPath(); ctx.ellipse(ex + lx * 0.2, ey + 0.4, 1.5, 2 * open, 0, 0, TAU); ctx.fill();
    if (q.blink < 0.5) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(ex - 1, ey - 1.5, 1.15, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(ex + 1.2, ey + 1.4, 0.55, 0, TAU); ctx.fill();
    }
    // upper lid and lashes
    ctx.strokeStyle = '#3A2414'; ctx.lineWidth = 1.7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ex - 4.2, ey + 0.3 * open); ctx.quadraticCurveTo(ex, ey - 5.4 * open, ex + 4.2, ey + 0.3 * open); ctx.stroke();
    ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(ex + s * 3.9, ey - 0.6); ctx.lineTo(ex + s * 6, ey - 2.3); ctx.stroke();
    // brows
    ctx.strokeStyle = 'rgba(122,74,18,.8)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ex - 4, -4.5 - q.brow * 1.8 + (s > 0 ? q.brow * 0.8 : 0));
    ctx.quadraticCurveTo(ex, -7.6 - q.brow * 2, ex + 4, -4.8 - q.brow * 1.5);
    ctx.stroke();
    ctx.fillStyle = 'rgba(238,110,110,.38)';
    ctx.beginPath(); ctx.ellipse(s * 12, 9.5, 4, 2.6, 0, 0, TAU); ctx.fill();
  }
  // nose line, freckles, mouth
  ctx.strokeStyle = 'rgba(176,96,70,.7)'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-1.2, 8.2); ctx.quadraticCurveTo(0.6, 10, 1.9, 8.6); ctx.stroke();
  ctx.fillStyle = 'rgba(160,100,60,.4)';
  for (const [fx, fy] of [[-9.5, 7.2], [-7.6, 8.6], [-11, 9], [9.5, 7.2], [7.6, 8.6], [11, 9]]) { ctx.beginPath(); ctx.arc(fx, fy, 0.7, 0, TAU); ctx.fill(); }
  const sm = q.smile;
  ctx.strokeStyle = '#B05A4A'; ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.moveTo(-5, 13.4 - sm * 0.6); ctx.quadraticCurveTo(0, 14 + sm * 4, 5, 13.4 - sm * 0.6); ctx.stroke();
  if (sm > 0.85) { ctx.fillStyle = 'rgba(150,40,50,.55)'; ctx.beginPath(); ctx.moveTo(-4, 13.9); ctx.quadraticCurveTo(0, 14 + sm * 4.4, 4, 13.9); ctx.quadraticCurveTo(0, 15.2, -4, 13.9); ctx.fill(); }
  if (q.ear > 0.5) { ctx.fillStyle = 'rgba(255,255,255,.0)'; }
  ctx.restore();
  ctx.restore();
}
