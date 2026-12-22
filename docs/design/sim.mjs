// Dewdrop Run reference simulator. Pure JS, no imports, deterministic, fixed step.
// The game will ship this file as src/games/marble-run/sim.js (see docs/DESIGN.md, section 9).
// Board: x right 0..10, y down 0..8. Units are "u". A drop of mass 1 has radius 0.15.

export const BOARD = { w: 10, h: 8, soil: 7.7 };
export const G = 6;
export const VCAP = 7;
export const DT = 1 / 120;
export const R1 = 0.15;
export const PAD = 0.03;
export const MAT = {
  leaf: { mu: 0.06, e: 0.08 },   // waxy leaf: fast
  moss: { mu: 0.5, e: 0.0 },     // velvet moss: slow
  cap: { mu: 0.1, e: 0.72 },     // taut leaf: springy
  wood: { mu: 0.2, e: 0.1 },     // branch and stem scenery
  stone: { mu: 0.25, e: 0.2 },
};
export const PIECES = {
  leaf: { len: 2.0, mat: 'leaf' },
  longleaf: { len: 3.2, mat: 'leaf' },
  moss: { len: 2.0, mat: 'moss' },
  cap: { len: 1.6, mat: 'cap' },
};
export const SEESAW = { half: 1.5, phi0: 0.3, flip: 3.2, ballast: 1.0, lip: 0.35, bead: 0.5 };
export const WHEEL = { r0: 0.2, r1: 0.7, omega: 0.7, ramp: 2.0 };
export const BOWL = { half: 0.8, rise: 0.42 };
export const DRINK_V = 3.0; // default vmax for a sprout (u per second)

const rad = (d) => (d * Math.PI) / 180;

/** Segments of a placed straight piece. a is degrees, positive = right end lower. */
export function pieceSegs(p) {
  if (p.kind === 'bowl') {
    const h = BOWL.half;
    return [
      { x1: p.x - h, y1: p.y - BOWL.rise, x2: p.x, y2: p.y, mat: 'leaf', owner: p.id },
      { x1: p.x, y1: p.y, x2: p.x + h, y2: p.y - BOWL.rise, mat: 'leaf', owner: p.id },
    ];
  }
  const spec = PIECES[p.kind];
  if (!spec) return [];
  const h = spec.len / 2;
  const c = Math.cos(rad(p.a || 0));
  const s = Math.sin(rad(p.a || 0));
  return [{ x1: p.x - h * c, y1: p.y - h * s, x2: p.x + h * c, y2: p.y + h * s, mat: spec.mat, owner: p.id }];
}

function fixedSegs(f) {
  if (f.type === 'seg') return [{ x1: f.x1, y1: f.y1, x2: f.x2, y2: f.y2, mat: f.mat || 'wood', owner: f.id || 'fx' }];
  if (f.type === 'bowl') return pieceSegs({ ...f, kind: 'bowl' });
  return [];
}

export function build(puzzle, placed) {
  const statics = [];
  const seesaws = [];
  const wheels = [];
  const items = [...(puzzle.fixed || []), ...placed.map((p) => ({ ...p, type: p.kind }))];
  for (const f of items) {
    if (f.type === 'seg' || f.type === 'bowl') statics.push(...fixedSegs(f));
    else if (PIECES[f.kind || f.type]) statics.push(...pieceSegs({ ...f, kind: f.kind || f.type }));
    else if (f.type === 'seesaw') seesaws.push({ id: f.id || 'ss', px: f.x, py: f.y, phi: f.rest === 'L' ? -SEESAW.phi0 : SEESAW.phi0, rest: f.rest === 'L' ? -1 : 1, omega: 0 });
    else if (f.type === 'wheel') wheels.push({ id: f.id || 'wh', cx: f.x, cy: f.y, th: 0, w: 0, dir: f.dir === 'L' ? -1 : 1 });
  }
  return { statics, seesaws, wheels };
}

function segClosest(s, x, y) {
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  const l2 = dx * dx + dy * dy || 1e-9;
  let t = ((x - s.x1) * dx + (y - s.y1) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return { px: s.x1 + t * dx, py: s.y1 + t * dy, t };
}

function seesawSegs(ss) {
  const c = Math.cos(ss.phi);
  const s = Math.sin(ss.phi);
  const h = SEESAW.half;
  const l = SEESAW.lip;
  const ax = ss.px - h * c; const ay = ss.py - h * s; // left end
  const bx = ss.px + h * c; const by = ss.py + h * s; // right end
  const mk = (x1, y1, x2, y2) => ({ x1, y1, x2, y2, mat: 'leaf', owner: ss.id, kind: 'seesaw', obj: ss });
  // the lips stand up from the plank, perpendicular to it
  return [mk(ax, ay, bx, by), mk(ax, ay, ax + s * l, ay - c * l), mk(bx, by, bx + s * l, by - c * l)];
}

function wheelSegs(w) {
  const out = [];
  for (let k = 0; k < 4; k += 1) {
    const a = w.th + (k * Math.PI) / 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    out.push({ x1: w.cx + WHEEL.r0 * c, y1: w.cy + WHEEL.r0 * s, x2: w.cx + WHEEL.r1 * c, y2: w.cy + WHEEL.r1 * s, mat: 'moss', owner: w.id, kind: 'wheel', obj: w });
  }
  return out;
}

/**
 * Start a release. puzzle.sources = [{x,y,drops,gap,delay,mass}]; spawn jitter {dx,vx}.
 * The returned state is advanced with step(); run() below is just a loop over step().
 * (The game draws from this state every frame: world.seesaws and world.wheels hold the
 * angles, drops holds every live drop, events grows as things happen.)
 */
export function create(puzzle, placed, { dx = 0, vx = 0, trace = false } = {}) {
  const world = build(puzzle, placed);
  const sources = (puzzle.sources || [puzzle.source]).map((s) => ({ gap: 1.0, delay: 0, ...s, emitted: 0, nextAt: s.delay || 0 }));
  const targets = (puzzle.targets || []).map((t) => ({ ...t, need: t.need ?? 1, vmax: t.vmax ?? DRINK_V, drunk: 0 }));
  const drops = [];
  let nextId = 0;
  for (const ss of world.seesaws) {
    // a bead of dew rests in the low cradle of every log
    const m = SEESAW.bead;
    const r = R1 * Math.cbrt(m);
    const sgn = ss.rest; // the low end is on this side
    const ex = ss.px + sgn * (SEESAW.half - 0.4) * Math.cos(ss.phi);
    const ey = ss.py + sgn * (SEESAW.half - 0.4) * Math.sin(ss.phi) - (r + PAD + 0.01);
    drops.push({ id: nextId, m, r, x: ex, y: ey, vx: 0, vy: 0, rest: 0, on: null, dead: false, bead: true, x0: ex });
    nextId += 1;
  }
  return { world, sources, targets, drops, nextId, events: [], frames: [], t: 0, i: 0, dx, vx, trace };
}

/** Advance one fixed step (1/120 s). */
export function step(S) {
  const { world, sources, targets, drops, events } = S;
  const { dx, vx } = S;
  const i = S.i;
  const t = i * DT;
  S.t = t;
  for (const src of sources) {
    if (src.emitted < src.drops && t >= src.nextAt) {
      drops.push({ id: S.nextId, m: src.mass ?? 1, r: R1 * Math.cbrt(src.mass ?? 1), x: src.x + dx, y: src.y, vx, vy: 0.3, rest: 0, on: null, dead: false, from: src });
      events.push({ t, type: 'fall', id: S.nextId });
      S.nextId += 1;
      src.emitted += 1;
      src.nextAt = t + src.gap;
    }
  }
  // moving parts: torque and drive
  for (const ss of world.seesaws) {
    let tau = ss.rest * SEESAW.ballast;
    for (const d of drops) {
      if (d.dead || d.on !== ss.id) continue;
      const along = (d.x - ss.px) * Math.cos(ss.phi) + (d.y - ss.py) * Math.sin(ss.phi);
      tau += d.m * along;
    }
    const goal = Math.abs(tau) < 0.02 ? Math.sign(ss.phi) * SEESAW.phi0 : Math.sign(tau) * SEESAW.phi0;
    if (ss.goal !== undefined && goal !== ss.goal) events.push({ t, type: 'tip', id: ss.id });
    ss.goal = goal;
    const stp = SEESAW.flip * DT;
    const prev = ss.phi;
    if (Math.abs(goal - ss.phi) <= stp) ss.phi = goal;
    else ss.phi += Math.sign(goal - ss.phi) * stp;
    ss.omega = (ss.phi - prev) / DT;
  }
  for (const w of world.wheels) {
    const loaded = drops.some((d) => !d.dead && d.on === w.id);
    const goal = loaded ? w.dir * WHEEL.omega : 0;
    const stp = WHEEL.ramp * DT * (loaded ? 1 : 0.8);
    if (Math.abs(goal - w.w) <= stp) w.w = goal;
    else w.w += Math.sign(goal - w.w) * stp;
    w.th += w.w * DT;
  }
  const segs = [...world.statics];
  for (const ss of world.seesaws) segs.push(...seesawSegs(ss));
  for (const w of world.wheels) segs.push(...wheelSegs(w));

  for (const d of drops) {
    if (d.dead) continue;
    const py0 = d.y;
    d.vy += G * DT;
    d.x += d.vx * DT;
    d.y += d.vy * DT;
    let touched = null;
    for (let iter = 0; iter < 3; iter += 1) {
      for (const s of segs) {
        const { px, py } = segClosest(s, d.x, d.y);
        let nx = d.x - px;
        let ny = d.y - py;
        const dist = Math.hypot(nx, ny);
        const rr = d.r + PAD;
        if (dist >= rr || dist === 0) continue;
        nx /= dist;
        ny /= dist;
        d.x = px + nx * rr;
        d.y = py + ny * rr;
        let sx = 0;
        let sy = 0;
        if (s.kind === 'seesaw') {
          const rx = px - s.obj.px;
          const ry = py - s.obj.py;
          sx = -s.obj.omega * ry;
          sy = s.obj.omega * rx;
        } else if (s.kind === 'wheel') {
          const rx = px - s.obj.cx;
          const ry = py - s.obj.cy;
          sx = -s.obj.w * ry;
          sy = s.obj.w * rx;
        }
        const rvx = d.vx - sx;
        const rvy = d.vy - sy;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          const m = MAT[s.mat];
          const e = -vn > 1.4 ? m.e : 0;
          const jn = -vn * (1 + e);
          const tx = -ny;
          const ty = nx;
          let vt = rvx * tx + rvy * ty;
          const fr = Math.min(Math.abs(vt), m.mu * jn) * Math.sign(vt);
          vt -= fr;
          const nvn = -vn * e;
          d.vx = sx + nx * nvn + tx * vt;
          d.vy = sy + ny * nvn + ty * vt;
          if (-vn > 1.0) events.push({ t, type: 'hit', mat: s.mat, speed: -vn, x: d.x, y: d.y, owner: s.owner, id: d.id, nx, ny });
        }
        touched = s.kind === 'seesaw' || s.kind === 'wheel' ? s.owner : touched || s.owner;
        if (s.kind === 'seesaw' || s.kind === 'wheel') touched = s.owner;
      }
    }
    d.on = touched;
    // sensors
    for (const tg of targets) {
      if (tg.done || d.dead) continue;
      const hw = tg.w ?? 0.45;
      if (py0 < tg.y && d.y >= tg.y && Math.abs(d.x - tg.x) <= hw) {
        const sp = Math.hypot(d.vx, d.vy);
        if (sp <= tg.vmax && d.m >= (tg.minMass ?? 0)) {
          tg.drunk += d.m;
          events.push({ t, type: 'drink', target: tg.id, speed: sp, m: d.m, x: d.x, id: d.id });
          if (tg.drunk >= tg.need) { tg.done = true; events.push({ t, type: 'bloom', target: tg.id }); }
        } else {
          events.push({ t, type: 'splash', target: tg.id, speed: sp, x: d.x, id: d.id, vx: d.vx, vy: d.vy });
        }
        d.dead = true;
      }
    }
    if (d.dead) continue;
    const sp = Math.hypot(d.vx, d.vy);
    if (sp > VCAP) { d.vx *= VCAP / sp; d.vy *= VCAP / sp; }
    if (d.y >= BOARD.soil) { d.dead = true; events.push({ t, type: 'soil', x: d.x, speed: sp, id: d.id }); continue; }
    if (d.x < -0.6 || d.x > BOARD.w + 0.6) { d.dead = true; events.push({ t, type: 'away', x: d.x, id: d.id }); continue; }
    d.rest = sp < 0.12 && d.on && !(d.bead && Math.abs(d.x - d.x0) < 0.3) ? d.rest + DT : 0;
    if (d.rest > 2.5) { d.dead = true; events.push({ t, type: 'sink', x: d.x, y: d.y, id: d.id }); }
  }
  // merge
  for (let a = 0; a < drops.length; a += 1) {
    for (let b = a + 1; b < drops.length; b += 1) {
      const p = drops[a];
      const q = drops[b];
      if (p.dead || q.dead) continue;
      if (Math.hypot(p.x - q.x, p.y - q.y) < p.r + q.r) {
        const m = p.m + q.m;
        p.x = (p.x * p.m + q.x * q.m) / m;
        p.y = (p.y * p.m + q.y * q.m) / m;
        p.vx = (p.vx * p.m + q.vx * q.m) / m;
        p.vy = (p.vy * p.m + q.vy * q.m) / m;
        p.m = m;
        p.r = R1 * Math.cbrt(m);
        q.dead = true;
        events.push({ t, type: 'merge', m, id: p.id, gone: q.id });
      }
    }
  }
  if (S.trace && i % 4 === 0) S.frames.push({ t, drops: drops.filter((d) => !d.dead).map((d) => [d.x, d.y, d.m]) });
  S.i += 1;
}

/** True once every plant is satisfied. */
export function won(S) {
  return S.targets.length > 0 && S.targets.every((tg) => tg.done);
}

/** Nothing more can happen: every source has fallen and every drop is gone or resting still in a cradle. */
export function over(S) {
  if (!S.sources.every((q) => q.emitted >= q.drops)) return false;
  return S.drops.every((d) => d.dead || (d.bead && Math.hypot(d.vx, d.vy) < 0.12 && d.on !== null));
}

/** Run one release to its end (batch form used by the proofs and the search). Returns { events, won, t, targets, frames }. */
export function run(puzzle, placed, { seconds = 14, dx = 0, vx = 0, trace = false, stopOnWin = true } = {}) {
  const S = create(puzzle, placed, { dx, vx, trace });
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i += 1) {
    step(S);
    const t = S.t;
    if (stopOnWin && S.targets.length && S.targets.every((tg) => tg.done)) break;
    if (S.sources.every((q) => q.emitted >= q.drops) && S.drops.every((d) => d.dead || (d.bead && t > 9))) break;
  }
  return { won: S.targets.every((tg) => tg.done), events: S.events, t: S.t, targets: S.targets, frames: S.frames };
}

/** Does the layout win for every jitter? Returns { ok, worst } */
export function robust(puzzle, placed, { dxs = [-0.05, 0, 0.05], vxs = [-0.1, 0, 0.1], seconds = 14 } = {}) {
  let ok = true;
  const fails = [];
  for (const dx of dxs) {
    for (const vx of vxs) {
      const r = run(puzzle, placed, { dx, vx, seconds });
      if (!r.won) { ok = false; fails.push({ dx, vx, events: r.events.filter((e) => e.type !== 'hit' && e.type !== 'fall').map((e) => e.type + (e.target ? ':' + e.target : '')) }); }
    }
  }
  return { ok, fails };
}
