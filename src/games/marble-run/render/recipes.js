// Canvas recipes (docs/DESIGN.md section 6.2): every picture in the game is built from these.
// Pure canvas 2D, no ctx.filter (WebKit lacks it): blur is "draw small, draw big again".

export const TAU = Math.PI * 2;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedOf(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

export function rgba(hex, a = 1) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

export function mix(a, b, t) {
  const A = parseInt(a.slice(1), 16);
  const B = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(lerp((A >> s) & 255, (B >> s) & 255, t));
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
}

/** A canvas w x h drawn at 1/k size: use drawSoft to put it back, which gives a blur. */
export function blurred(draw, w, h, k) {
  const c = makeCanvas(w / k, h / k);
  const g = c.getContext('2d');
  g.scale(c.width / w, c.height / h);
  draw(g);
  return c;
}

/** Draw a small canvas big again. For k of 8 or more, go through an intermediate size (no stair steps). */
export function drawSoft(ctx, small, x, y, w, h) {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const k = w / small.width;
  if (k >= 3) {
    const mid = makeCanvas(small.width * Math.sqrt(k), small.height * Math.sqrt(k));
    const g = mid.getContext('2d');
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(small, 0, 0, mid.width, mid.height);
    ctx.drawImage(mid, x, y, w, h);
  } else ctx.drawImage(small, x, y, w, h);
  ctx.restore();
}

/** Round rectangle path (older WebKit has no roundRect). */
export function rr(ctx, x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.arcTo(x + w, y, x + w, y + h, q);
  ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q);
  ctx.arcTo(x, y, x + w, y, q);
  ctx.closePath();
}

let noise = null;
/** A 128 x 128 grey noise tile from a seeded generator, made once. */
export function noiseTile() {
  if (noise) return noise;
  const c = makeCanvas(128, 128);
  const g = c.getContext('2d');
  const img = g.createImageData(128, 128);
  const r = rng(7);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (r() - 0.5) * 90;
    img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  noise = c;
  return c;
}

export function grain(ctx, w, h, alpha = 0.08, mode = 'overlay') {
  ctx.save();
  ctx.globalCompositeOperation = mode;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = ctx.createPattern(noiseTile(), 'repeat');
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Smooth 1-D noise from a few sines with seeded phases (correlated along a path). */
function smooth(seed) {
  const r = rng(seed);
  const ph = [r() * TAU, r() * TAU, r() * TAU];
  const fr = [0.9 + r() * 0.4, 2.1 + r() * 0.8, 4.3 + r() * 1.3];
  return (s) => (Math.sin(s * fr[0] + ph[0]) * 0.55 + Math.sin(s * fr[1] + ph[1]) * 0.3 + Math.sin(s * fr[2] + ph[2]) * 0.15);
}

/** Leaf outline points (a closed loop): base at -len/2, tip at +len/2, hand-wobbled. */
export function leafOutline(len, wid, { seed = 1, wob = 0.006, tipLen = 0, skew = 0, steps = 22 } = {}) {
  const n1 = smooth(seed);
  const amp = Math.min(2.5, Math.max(len, wid) * wob);
  const cub = (p0, p1, p2, p3, t) => {
    const u = 1 - t;
    return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]];
  };
  const L = len;
  const W = wid;
  const a = [-0.5 * L, 0];
  const top = [[-0.25 * L + skew * L, -0.62 * W], [0.22 * L + skew * L, -0.58 * W], [0.5 * L, 0]];
  const bot = [[0.2 * L + skew * L, 0.5 * W], [-0.25 * L + skew * L, 0.55 * W], a];
  const pts = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const [x, y] = cub(a, ...top, t);
    pts.push([x, y + n1(t * 6) * amp]);
  }
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const [x, y] = cub([0.5 * L, 0], ...bot, t);
    pts.push([x, y + n1(t * 6 + 9) * amp]);
  }
  if (tipLen > 0) {
    // drip tip: pull the last part into a thin tail
    for (const p of pts) {
      const f = (p[0] / L + 0.5 - (1 - tipLen)) / tipLen;
      if (f > 0) p[1] *= 1 - 0.8 * f * f;
    }
  }
  return pts;
}

/** Trace points as a smooth closed path. */
export function tracePts(ctx, pts) {
  const n = pts.length;
  ctx.beginPath();
  ctx.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2);
  for (let i = 0; i < n; i += 1) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  ctx.closePath();
}

/**
 * The lit leaf (6.2.3): gradient body, light through it, veins, wet highlight, grain, outline.
 * Drawn centred on the origin, pointing along +x; the caller translates and rotates.
 * o: len, wid, deep, mid, lit, seed, light (-1 or 1: which side the light is on), tip, shadow (bool), vein (alpha scale)
 */
export function litLeaf(ctx, o) {
  const { len, wid } = o;
  const seed = o.seed ?? 3;
  const deep = o.deep || '#0C4B3E';
  const mid = o.mid || '#1B8F5E';
  const lit = o.lit || '#7DCB52';
  const light = o.light ?? -1;
  const pts = leafOutline(len, wid, { seed, tipLen: o.tip || 0, skew: o.skew || 0 });
  ctx.save();
  if (o.shadow !== false) {
    ctx.shadowColor = 'rgba(0,30,25,.45)';
    ctx.shadowBlur = Math.max(6, wid * 0.5);
    ctx.shadowOffsetY = Math.max(3, wid * 0.28);
  }
  const g = ctx.createLinearGradient(0, -wid * 0.6 * -light, 0, wid * 0.6 * -light);
  // light < 0: lit edge is the top (negative y)
  g.addColorStop(0, light < 0 ? lit : deep);
  g.addColorStop(0.5, mid);
  g.addColorStop(1, light < 0 ? deep : lit);
  ctx.fillStyle = g;
  tracePts(ctx, pts);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.clip();
  // light through the leaf
  ctx.globalCompositeOperation = 'lighter';
  const gl = ctx.createRadialGradient(len * 0.2, wid * 0.25 * light, 0, len * 0.2, wid * 0.25 * light, len * 0.6);
  gl.addColorStop(0, 'rgba(220,255,110,.38)');
  gl.addColorStop(1, 'rgba(220,255,110,0)');
  ctx.fillStyle = gl;
  ctx.fillRect(-len, -len, 2 * len, 2 * len);
  ctx.globalCompositeOperation = 'source-over';
  if (o.vein !== 0) {
    const va = o.vein ?? 1;
    const r = rng(seed + 11);
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(225,255,150,${0.55 * va})`;
    ctx.lineWidth = Math.max(1, wid * 0.045);
    ctx.beginPath();
    ctx.moveTo(-len * 0.5, 0);
    ctx.quadraticCurveTo(0, wid * 0.04 * light, len * 0.5, 0);
    ctx.stroke();
    ctx.strokeStyle = `rgba(225,255,150,${0.32 * va})`;
    ctx.lineWidth = Math.max(0.8, wid * 0.022);
    const nv = o.veins || 9;
    for (let s = -1; s <= 1; s += 2) {
      for (let i = 0; i < nv; i += 1) {
        const x0 = -len * 0.42 + (i / nv) * len * 0.86;
        const span = Math.sin(((x0 / len) + 0.5) * Math.PI) * wid * 0.5;
        const ang = (0.6 + (r() - 0.5) * 0.1);
        ctx.beginPath();
        ctx.moveTo(x0, 0);
        ctx.quadraticCurveTo(x0 + span * 0.35, s * span * 0.45, x0 + span * Math.cos(ang), s * span * Math.sin(ang) * 1.3);
        ctx.stroke();
      }
    }
  }
  if (o.wet !== false) {
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.shadowColor = 'rgba(255,255,255,.8)';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.ellipse(-len * 0.12, wid * 0.17 * light, len * 0.11, wid * 0.03, -0.12 * light, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(len * 0.2, wid * 0.12 * light, len * 0.05, wid * 0.02, -0.05 * light, 0, TAU);
    ctx.fill();
    ctx.shadowColor = 'transparent';
  }
  grain(ctx, len, len, 0.1, 'overlay');
  ctx.restore();
  // outline, thicker on the shaded side
  ctx.save();
  ctx.strokeStyle = 'rgba(0,40,30,.55)';
  ctx.lineWidth = 2;
  tracePts(ctx, pts);
  ctx.stroke();
  ctx.restore();
}

/**
 * A blade seen from the side, for slides: the top edge is the collision line (almost straight),
 * the body hangs under it. Centred on the origin, along +x. Used for leaves, long leaves and the springy leaf.
 */
export function bladePath(len, thick, seed = 1) {
  const n = smooth(seed);
  const pts = [];
  const steps = 24;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = (t - 0.5) * len;
    pts.push([x, -thick * 0.04 * Math.sin(t * Math.PI) + n(t * 5) * 0.012 * thick]);
  }
  for (let i = steps - 1; i > 0; i -= 1) {
    const t = i / steps;
    const x = (t - 0.5) * len;
    const bulge = Math.pow(Math.sin(t * Math.PI), 0.8);
    pts.push([x, thick * bulge * 0.95 + n(t * 5 + 7) * 0.02 * thick]);
  }
  return pts;
}

/** Soft deep silhouettes: leaves for depth layers. */
export function silhouetteLayer(W, H, o) {
  const r = rng(o.seed);
  const k = o.k || 4;
  return blurred((g) => {
    for (let i = 0; i < o.n; i += 1) {
      const x = r() * W * 1.2 - W * 0.1;
      const y = lerp(o.y0, o.y1, r());
      const len = lerp(o.len0, o.len1, r());
      const a = (o.angle ?? 0) + (r() - 0.5) * (o.spread ?? 2.4);
      const col = o.colors[Math.floor(r() * o.colors.length)];
      g.save();
      g.translate(x, y);
      g.rotate(a);
      if (o.kind === 'frond') frond(g, len, col, r);
      else {
        const wid = len * (o.round ? 0.7 : 0.34 + r() * 0.12);
        const pts = leafOutline(len, wid, { seed: Math.floor(r() * 1e6), wob: 0.004, tipLen: 0.12 });
        const gr = g.createLinearGradient(0, -wid * 0.55, 0, wid * 0.55);
        gr.addColorStop(0, mix(col, '#FFFFFF', o.glow ?? 0.18));
        gr.addColorStop(0.5, col);
        gr.addColorStop(1, mix(col, '#000000', 0.22));
        g.fillStyle = gr;
        tracePts(g, pts);
        g.fill();
        // a lit rim on the upper edge and a pale midrib: the light comes through
        g.save();
        tracePts(g, pts);
        g.clip();
        g.strokeStyle = rgba(o.rim || '#E6FFB0', 0.5);
        g.lineWidth = Math.max(2, wid * 0.06);
        g.beginPath();
        g.moveTo(-len / 2, 0);
        g.bezierCurveTo(-0.25 * len, -0.6 * wid, 0.22 * len, -0.56 * wid, 0.5 * len, 0);
        g.stroke();
        g.strokeStyle = rgba('#E6FFB0', 0.25);
        g.lineWidth = Math.max(1.5, wid * 0.03);
        g.beginPath();
        g.moveTo(-len / 2, 0);
        g.quadraticCurveTo(0, wid * 0.03, len / 2, 0);
        g.stroke();
        g.restore();
      }
      g.restore();
    }
  }, W, H, k);
}

export function frond(g, len, col, r) {
  // a bipinnate fern frond: a curved spine with leaflet pairs
  const n = 18;
  g.strokeStyle = col;
  g.lineWidth = Math.max(2, len * 0.018);
  g.beginPath();
  g.moveTo(-len / 2, 0);
  g.quadraticCurveTo(0, -len * 0.18, len / 2, len * 0.05);
  g.stroke();
  g.fillStyle = col;
  for (let i = 1; i < n; i += 1) {
    const t = i / n;
    const x = -len / 2 + t * len;
    const y = -len * 0.18 * 2 * t * (1 - t) + len * 0.05 * t * t;
    const ll = len * 0.2 * Math.sin(t * Math.PI * 0.9 + 0.2) + len * 0.02;
    for (const s of [-1, 1]) {
      g.save();
      g.translate(x, y);
      g.rotate(s * (1.1 - t * 0.3) + (r() - 0.5) * 0.1);
      g.beginPath();
      g.ellipse(ll / 2, 0, ll / 2, Math.max(2, ll * 0.14), 0, 0, TAU);
      g.fill();
      g.restore();
    }
  }
}

export function shafts(ctx, W, H, { color, alpha, skew, seed = 5, count = 4, time = 0 }) {
  const r = rng(seed);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i += 1) {
    const w = 60 + r() * 50;
    const x0 = (W / count) * (i + 0.2) + r() * 40 + Math.sin(time * 0.21 + i) * 14;
    const a = alpha * (0.85 + 0.15 * Math.sin(time * 0.37 + i * 2));
    const strip = makeCanvas(2 * w, H * 1.3);
    const g = strip.getContext('2d');
    const gv = g.createLinearGradient(0, 0, 0, strip.height);
    gv.addColorStop(0, rgba(color, a));
    gv.addColorStop(0.6, rgba(color, a * 0.25));
    gv.addColorStop(0.9, rgba(color, 0));
    g.fillStyle = gv;
    g.fillRect(0, 0, strip.width, strip.height);
    g.globalCompositeOperation = 'destination-in';
    const gh = g.createLinearGradient(0, 0, strip.width, 0);
    gh.addColorStop(0, 'rgba(0,0,0,0)');
    gh.addColorStop(0.5, 'rgba(0,0,0,1)');
    gh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gh;
    g.fillRect(0, 0, strip.width, strip.height);
    ctx.save();
    ctx.transform(1, 0, skew, 1, 0, 0);
    ctx.drawImage(strip, x0 - skew * H * 0.5 - w, -H * 0.1);
    ctx.restore();
  }
  ctx.restore();
}

export function bokeh(ctx, W, H, { seed = 9, n = 24, color = [255, 245, 170], alpha = 1 }) {
  const r = rng(seed);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i += 1) {
    const x = r() * W;
    const y = r() * H;
    const rad = lerp(8, 38, r() * r());
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const a = lerp(0.1, 0.22, r()) * alpha;
    g.addColorStop(0, `rgba(${color},${a * 0.5})`);
    g.addColorStop(0.85, `rgba(${color},${a})`);
    g.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = g;
    if (i % 6 === 0) {
      ctx.beginPath();
      for (let k = 0; k < 6; k += 1) ctx.lineTo(x + Math.cos(k * TAU / 6 + 0.3) * rad, y + Math.sin(k * TAU / 6 + 0.3) * rad);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function vignette(ctx, W, H, strength = 0.55) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.5);
  g.addColorStop(0, 'rgba(0,20,18,0)');
  g.addColorStop(1, `rgba(0,20,18,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/** A bark bar from (x1,y1) to (x2,y2) of thickness t, with ticks. */
export function branch(ctx, x1, y1, x2, y2, t, o = {}) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ang = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(ang);
  const lit = o.lit || '#8B5E3C';
  const dark = o.dark || '#3E2616';
  ctx.shadowColor = 'rgba(0,25,20,.5)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 8;
  const g = ctx.createLinearGradient(0, -t / 2, 0, t / 2);
  g.addColorStop(0, lit);
  g.addColorStop(0.45, mix(lit, dark, 0.45));
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  const n = smooth(o.seed || 4);
  ctx.beginPath();
  ctx.moveTo(0, -t / 2);
  for (let x = 0; x <= len; x += 10) ctx.lineTo(x, -t / 2 + n(x * 0.05) * t * 0.05);
  ctx.lineTo(len, t / 2);
  for (let x = len; x >= 0; x -= 10) ctx.lineTo(x, t / 2 + n(x * 0.05 + 4) * t * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.clip();
  const r = rng(o.seed || 4);
  ctx.strokeStyle = 'rgba(0,0,0,.25)';
  ctx.lineWidth = 1;
  const nt = Math.max(4, Math.round((len / 65) * 14));
  for (let i = 0; i < nt; i += 1) {
    const x = r() * len;
    const y = (r() - 0.5) * t * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 5 + r() * 14, y + (r() - 0.5) * 3);
    ctx.stroke();
  }
  // rim light along the top
  ctx.strokeStyle = 'rgba(255,225,160,.35)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -t / 2 + 1.5);
  ctx.lineTo(len, -t / 2 + 1.5);
  ctx.stroke();
  grain(ctx, len, t, 0.1, 'overlay');
  ctx.restore();
}

/** A bar of velvet moss along (x1,y1)-(x2,y2): bark below, moss discs on the upper edge. */
export function mossBranch(ctx, x1, y1, x2, y2, t, seed = 2) {
  branch(ctx, x1, y1, x2, y2, t * 0.7, { seed, lit: '#7A5232', dark: '#3A2414' });
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const r = rng(seed + 31);
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(ang);
  const n = Math.round((len / 440) * 260) + 40;
  for (let i = 0; i < n; i += 1) {
    const x = r() * len;
    const rad = lerp(2, 6, r());
    const y = -t * 0.35 + (r() - 0.65) * t * 0.6;
    const c = `rgba(${100 + r() * 70 | 0},${160 + r() * 60 | 0},${40 + r() * 40 | 0},.88)`;
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x, y, rad * (t / 14), 0, TAU);
    ctx.fill();
  }
  // lit tips on top
  ctx.fillStyle = 'rgba(200,240,110,.7)';
  for (let i = 0; i < n * 0.3; i += 1) {
    const x = r() * len;
    ctx.beginPath();
    ctx.arc(x, -t * 0.42 + (r() - 0.5) * 2, lerp(1, 2.4, r()), 0, TAU);
    ctx.fill();
  }
  // a few sprigs
  ctx.strokeStyle = '#B7E35A';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < len / 40; i += 1) {
    const x = r() * len;
    ctx.beginPath();
    ctx.moveTo(x, -t * 0.4);
    ctx.quadraticCurveTo(x + 2, -t * 0.7, x + (r() - 0.5) * 8, -t * 0.9);
    ctx.stroke();
  }
  ctx.restore();
}

/** A stone slab along (x1,y1)-(x2,y2): rounded, lit top lip, lichen. */
export function stoneSlab(ctx, x1, y1, x2, y2, t, seed = 6) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const r = rng(seed);
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(ang);
  ctx.shadowColor = 'rgba(0,25,20,.5)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 8;
  const g = ctx.createLinearGradient(0, -t / 2, 0, t / 2);
  g.addColorStop(0, '#9DAAAA');
  g.addColorStop(0.35, '#7A8A8C');
  g.addColorStop(1, '#4C5C5E');
  ctx.fillStyle = g;
  rr(ctx, -t * 0.3, -t / 2, len + t * 0.6, t, t * 0.42);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,.28)';
  rr(ctx, 0, -t / 2 + 1.5, len, t * 0.14, t * 0.07);
  ctx.fill();
  for (let i = 0; i < 3 + len / 120; i += 1) {
    ctx.fillStyle = 'rgba(169,209,76,.5)';
    ctx.beginPath();
    ctx.ellipse(r() * len, -t * 0.25 + r() * t * 0.4, 10 + r() * 16, 3 + r() * 4, 0, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(30,45,48,.45)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4 + len / 80; i += 1) {
    const x = r() * len;
    ctx.beginPath();
    ctx.moveTo(x, -t * 0.1 + r() * t * 0.3);
    ctx.lineTo(x + 6 + r() * 20, t * 0.3 + r() * t * 0.2);
    ctx.stroke();
  }
  grain(ctx, len + t, t, 0.1, 'overlay');
  ctx.restore();
}

/** A hanging vine with small leaves. */
export function vine(ctx, x, y, length, seed = 3, sway = 0) {
  const r = rng(seed);
  ctx.save();
  ctx.strokeStyle = '#2E6B34';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  const pts = [[x, y]];
  let px = x;
  for (let i = 1; i <= 8; i += 1) {
    px += (r() - 0.5) * 14 + sway;
    pts.push([px, y + (length * i) / 8]);
  }
  for (const [a, b] of pts) ctx.lineTo(a, b);
  ctx.stroke();
  for (let i = 1; i < pts.length; i += 1) {
    const [a, b] = pts[i];
    ctx.save();
    ctx.translate(a, b);
    ctx.rotate((i % 2 ? 0.6 : Math.PI - 0.6) + (r() - 0.5) * 0.4);
    litLeaf(ctx, { len: 26 + r() * 14, wid: 12 + r() * 4, seed: i + seed, shadow: false, vein: 0.5, veins: 4, wet: false, deep: '#145A3F', mid: '#2B9A5C', lit: '#8ED45B' });
    ctx.restore();
  }
  ctx.restore();
}
