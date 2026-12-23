// The 17 sleepers (docs/DESIGN.md 6.4). Each has a sleeping and an awake drawing, blended by k (0 asleep, 1 awake).
// Origin = the centre of the mouth (the flower cup); w = half width of the mouth in px; the stem runs down by o.stem.
import { P } from './palette.js';
import { TAU, lerp, litLeaf, makeCanvas, mix, rng } from './recipes.js';

export const PLANT_IDS = ['heliconia', 'fern', 'calathea', 'ginger', 'fiddlehead', 'nest-fern', 'cecropia', 'passionflower', 'bromeliad', 'orchid', 'staghorn', 'air-plant', 'slipper-orchid', 'moth-orchid', 'maidenhair', 'vanilla', 'great-kapok'];

const leafAt = (ctx, x, y, ang, len, wid, o = {}) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.translate(len / 2, 0);
  litLeaf(ctx, { len, wid, shadow: false, wet: o.wet ?? false, veins: o.veins ?? 5, vein: 0.6, tip: o.tip ?? 0.15, seed: o.seed ?? 3, deep: o.deep || '#0C4B3E', mid: o.mid || '#1FA56B', lit: o.lit || '#8FDA58', light: o.light ?? -1, skew: o.skew || 0 });
  ctx.restore();
};

function stem(ctx, w, len, lean, col = '#2C8A4E', thick = 0.28) {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = Math.max(3, w * thick);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(lean * w * 0.5, len * 0.5, lean * w * 0.2, len);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(220,255,160,.35)';
  ctx.lineWidth = Math.max(1, w * 0.07);
  ctx.beginPath();
  ctx.moveTo(-w * 0.07, 0);
  ctx.quadraticCurveTo(lean * w * 0.5 - w * 0.07, len * 0.5, lean * w * 0.2 - w * 0.07, len);
  ctx.stroke();
  ctx.restore();
}

/** The flower cup at the mouth: an upturned bell exactly 1.4 x the mouth width, petals standing behind, water-dark inside. */
function cup(ctx, w, k, c1, c2, o = {}) {
  // c: how shut it is. Asleep (k 0) the head is a closed, drooping bud on its stem; awake it is the open water cup.
  const c = Math.max(0, 1 - k * 1.25);
  const W = w * 1.4 * (1 - 0.38 * c);
  const ry = w * 0.34 * (1 - 0.82 * c);
  const depth = w * (0.9 + 0.2 * k) * (1 + 0.25 * c);
  const bottom = depth * 1.25;
  ctx.save();
  // the sleeping head hangs to one side, about its joint with the stem
  ctx.translate(0, bottom); ctx.rotate(0.3 * c * (o.dir || 1)); ctx.translate(0, -bottom);
  // petals standing behind the rim: wide open when awake, folded over each other like a bud when asleep
  const lean = 0.5 - 0.3 * k - 0.95 * c;
  for (const [s, off, hh] of [[-1, 0.8, 1.0], [1, 0.8, 0.9], [-1, 0.2, 0.8], [1, 0.25, 0.75], [0, 0, 0.9]]) {
    ctx.save();
    ctx.translate(s * W * off, -ry * 0.2);
    ctx.rotate(s * lean + (s === 0 ? 0 : 0));
    const ph = w * (0.9 + 0.7 * k + 0.5 * c) * hh;
    const g = ctx.createLinearGradient(0, 0, 0, -ph);
    g.addColorStop(0, c2);
    g.addColorStop(1, mix(c1, '#FFFFFF', 0.2));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-w * 0.34, 0);
    ctx.bezierCurveTo(-w * 0.5, -ph * 0.6, -w * 0.2, -ph, 0, -ph);
    ctx.bezierCurveTo(w * 0.2, -ph, w * 0.5, -ph * 0.6, w * 0.34, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.18)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.35)';
    ctx.beginPath();
    ctx.moveTo(0, -ph * 0.1);
    ctx.lineTo(0, -ph * 0.85);
    ctx.stroke();
    // a thin dry tip on every sleeping petal
    if (c > 0.2) { ctx.strokeStyle = `rgba(122,90,42,${0.85 * c})`; ctx.lineWidth = Math.max(2, w * 0.1); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-w * 0.12, -ph * 0.86); ctx.quadraticCurveTo(0, -ph * 1.08, w * 0.14, -ph * 0.93); ctx.stroke(); }
    ctx.restore();
  }
  // the bell: a rim ellipse tapering to the stem (an egg-shaped bud while shut)
  const body = ctx.createLinearGradient(-W, 0, W, 0);
  body.addColorStop(0, c2);
  body.addColorStop(0.35, c1);
  body.addColorStop(1, c2);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-W, 0);
  ctx.bezierCurveTo(-W * 0.9, depth * 0.9, -W * 0.3, depth * 1.1, 0, bottom);
  ctx.bezierCurveTo(W * 0.3, depth * 1.1, W * 0.9, depth * 0.9, W, 0);
  ctx.ellipse(0, 0, W, ry, 0, 0, Math.PI, true);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // inside, dark with a bead of light on the water (only once it opens)
  if (c < 0.9) {
    ctx.save();
    ctx.globalAlpha = 1 - c;
    const ins = ctx.createRadialGradient(0, 0, 0, 0, 0, W);
    ins.addColorStop(0, o.inside || '#0E3F3A');
    ins.addColorStop(1, mix(o.inside || '#0E3F3A', c2, 0.5));
    ctx.fillStyle = ins;
    ctx.beginPath();
    ctx.ellipse(0, 0, W * 0.94, ry * 0.9, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(190,245,240,.4)';
    ctx.beginPath();
    ctx.ellipse(-W * 0.2, -ry * 0.1, W * 0.3, ry * 0.3, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // lit rim, and a highlight down the bell
  ctx.strokeStyle = mix(c1, '#FFFFFF', 0.6);
  ctx.lineWidth = Math.max(1.8, w * 0.09);
  ctx.beginPath();
  ctx.ellipse(0, 0, W, ry, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.3)';
  ctx.lineWidth = Math.max(2, w * 0.1);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-W * 0.62, ry * 0.8);
  ctx.quadraticCurveTo(-W * 0.5, depth * 0.7, -W * 0.2, depth * 1.0);
  ctx.stroke();
  ctx.restore();
}

function petal(ctx, x, y, ang, len, wid, c1, c2, o = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const g = ctx.createLinearGradient(0, 0, len, 0);
  g.addColorStop(0, c2);
  g.addColorStop(1, c1);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.25, -wid * 0.6, len * 0.8, -wid * 0.55, len, 0);
  ctx.bezierCurveTo(len * 0.8, wid * 0.55, len * 0.25, wid * 0.6, 0, 0);
  ctx.fill();
  ctx.strokeStyle = o.line || 'rgba(0,0,0,.18)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.4)';
  ctx.beginPath();
  ctx.moveTo(len * 0.1, 0);
  ctx.lineTo(len * 0.9, 0);
  ctx.stroke();
  ctx.restore();
}

const sheen = (ctx, x, y, rx, ry, a = 0.5) => {
  ctx.fillStyle = `rgba(255,255,255,${a})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, -0.3, 0, TAU);
  ctx.fill();
};

function frond(ctx, len, ang, wid, col, pairs = 14, droop = 0) {
  ctx.save();
  ctx.rotate(ang);
  ctx.strokeStyle = mix(col, '#0A3B2A', 0.35);
  ctx.lineWidth = Math.max(1.4, wid * 0.14);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.08 + droop * len * 0.2, len, droop * len * 0.55);
  ctx.stroke();
  for (let i = 1; i <= pairs; i += 1) {
    const t = i / (pairs + 1);
    const x = len * t;
    const y = 2 * t * (1 - t) * (-len * 0.08 + droop * len * 0.2) + t * t * droop * len * 0.55;
    const ll = wid * (1 - Math.abs(t - 0.4) * 1.15) * 1.0;
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(s * 1.1);
      const g = ctx.createLinearGradient(0, 0, ll, 0);
      g.addColorStop(0, mix(col, '#0A3B2A', 0.25));
      g.addColorStop(1, mix(col, '#D8F27A', 0.35));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(ll / 2, 0, ll / 2, Math.max(1.3, ll * 0.17), 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

const DRAW = {
  heliconia(ctx, w, k, o) {
    const d = 1 - k;
    stem(ctx, w, o.stem, 0.15);
    for (const s of [-1, 1]) leafAt(ctx, s * w * 0.1, o.stem * 0.55, s > 0 ? -0.55 - d * -0.55 : Math.PI + 0.55 + d * 0.55, w * (2.4 - d * 0.5), w * 0.95, { ...o.leaf, seed: 4 + s, veins: 8, tip: 0.1 });
    cup(ctx, w, k, '#FF7A2B', '#B3320E', { inside: '#3A1408' });
    // bract chain
    const n = 5;
    for (let i = 0; i < n; i += 1) {
      const t = i / n;
      const px = (i % 2 ? 1 : -1) * w * 0.35 * (1 - t) + w * 0.1;
      const py = -w * (0.2 + t * 1.5 * k) + d * w * 0.45 * i * 0.2;
      const a = (i % 2 ? -0.6 : -2.55) + d * (i % 2 ? 1.2 : -1.2);
      petal(ctx, px, py, a, w * (1.0 - t * 0.3) * (0.6 + 0.4 * k), w * 0.62, i % 2 ? '#FF9A3C' : '#FF5A22', '#D6342C');
      petal(ctx, px, py, a, w * (1.0 - t * 0.3) * (0.6 + 0.4 * k) * 0.3, w * 0.3, '#FFE066', '#FFB030');
    }
  },
  fern(ctx, w, k, o) {
    const d = 1 - k;
    stem(ctx, w, o.stem, -0.1, '#3B7A3A', 0.18);
    const col = o.tender ? '#52C288' : '#2AA05F';
    for (let i = 0; i < 9; i += 1) {
      const a = lerp(-2.45, -0.7, i / 8) + d * (i < 4.5 ? -0.5 : 0.5) * 0.5;
      frond(ctx, w * (1.8 + 1.4 * k - Math.abs(i - 4) * 0.12), a, w * 0.62, col, 13, d * 0.9 * (i < 4.5 ? 1 : 1));
    }
    cup(ctx, w, k, '#56B870', '#1C6C48', { inside: '#0B3B2E' });
  },
  calathea(ctx, w, k, o) {
    const d = 1 - k;
    stem(ctx, w, o.stem, 0.1);
    const leaves = [[-1.15, 0.9], [-1.5, 1.05], [-1.9, 0.95]];
    leaves.forEach(([a, s], i) => {
      ctx.save();
      ctx.translate(0, -w * 0.1);
      ctx.rotate(lerp(-1.57 + (i - 1) * 0.12, a + (i === 1 ? -0.1 : 0), k));
      ctx.translate(w * 1.2 * s, 0);
      ctx.save();
      ctx.scale(1, lerp(0.35, 1, k));
      litLeaf(ctx, { len: w * 2.6 * s, wid: w * 1.35, shadow: false, wet: true, veins: 9, tip: 0.1, seed: 11 + i, deep: '#0C5A3E', mid: '#1FA56B', lit: '#9BE06A' });
      ctx.restore();
      ctx.strokeStyle = 'rgba(194,59,142,.8)';
      ctx.lineWidth = Math.max(1.5, w * 0.08);
      ctx.beginPath();
      ctx.moveTo(-w * 1.1, 0);
      ctx.lineTo(w * 1.1, 0);
      ctx.stroke();
      ctx.restore();
    });
    cup(ctx, w, k, '#E78BBE', '#8C2A62', { inside: '#2A1030' });
  },
  ginger(ctx, w, k, o) {
    const d = 1 - k;
    stem(ctx, w, o.stem, -0.05);
    for (const s of [-1, 1]) leafAt(ctx, 0, o.stem * 0.4, s > 0 ? -0.9 + d * 0.8 : Math.PI + 0.9 - d * 0.8, w * 2.2, w * 0.6, { ...o.leaf, seed: 20 + s, veins: 7 });
    cup(ctx, w, k, '#E23B3B', '#8A1414', { inside: '#3A0A10' });
    // a cone of red bracts
    for (let r = 0; r < 4; r += 1) {
      for (let i = -2; i <= 2; i += 1) {
        const y = -w * (0.1 + r * 0.42 * (0.4 + 0.6 * k));
        const x = i * w * (0.42 - r * 0.07) * (0.6 + 0.4 * k);
        petal(ctx, x, y, -1.57 + i * 0.22 + d * i * 0.25, w * (0.95 - r * 0.1) * (0.5 + 0.5 * k), w * 0.55, '#FF6A5A', '#B01818');
      }
    }
    for (let i = 0; i < 3; i += 1) petal(ctx, (i - 1) * w * 0.3, -w * 1.6 * k - w * 0.2, -1.57 + (i - 1) * 0.6, w * 0.5 * k, w * 0.3, '#FFF2C8', '#FFD27A');
  },
  fiddlehead(ctx, w, k, o) {
    const d = 1 - k;
    stem(ctx, w, o.stem, 0.12, '#4C9A44', 0.2);
    // a spiral crozier that unrolls as k grows
    ctx.save();
    ctx.translate(0, -w * 0.1);
    ctx.strokeStyle = '#7DCB52';
    ctx.lineWidth = Math.max(4, w * 0.3);
    ctx.lineCap = 'round';
    ctx.beginPath();
    const turns = lerp(2.4, 1.0, k);
    const R0 = w * lerp(0.35, 1.6, k);
    const rise = w * (1.2 + 1.8 * k);
    for (let i = 0; i <= 60; i += 1) {
      const t = i / 60;
      const a = -1.57 + t * turns * TAU * (1 - 0.35 * k);
      const r = R0 * (1 - t * 0.85);
      const x = Math.cos(a) * r + (k * t * w * 1.2);
      const y = Math.sin(a) * r - rise * (1 - t) * (0.5 + 0.5 * k) + (t < 0.01 ? 0 : 0);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(230,255,170,.55)';
    ctx.lineWidth = Math.max(1.2, w * 0.1);
    ctx.stroke();
    // leaflets appear as it opens
    for (let i = 0; i < 8; i += 1) {
      const t = (i + 1) / 10;
      const a = -1.57 + t * turns * TAU * (1 - 0.35 * k);
      const r = R0 * (1 - t * 0.85);
      const x = Math.cos(a) * r + k * t * w * 1.2;
      const y = Math.sin(a) * r - rise * (1 - t) * (0.5 + 0.5 * k);
      ctx.save();
      ctx.fillStyle = `rgba(143,218,88,${0.4 + 0.6 * k})`;
      ctx.translate(x, y);
      ctx.rotate(a + 1.57 + 0.4);
      ctx.beginPath();
      ctx.ellipse(w * 0.3 * k, 0, w * (0.25 + 0.4 * k), w * 0.1, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    cup(ctx, w, k, '#8ADC62', '#2C7A3A', { inside: '#0B3B2E' });
  },
  'nest-fern'(ctx, w, k, o) {
    const d = 1 - k;
    for (let i = 0; i < 9; i += 1) {
      const a = lerp(-2.7, -0.45, i / 8) + d * (i / 8 - 0.5) * 0.9;
      leafAt(ctx, 0, -w * 0.1, a, w * (2.4 + 0.5 * Math.sin(i * 1.7)) * (0.7 + 0.3 * k), w * 0.8, { ...o.leaf, mid: '#3E9A74', seed: 30 + i, veins: 8, tip: 0.1, skew: Math.sin(i) * 0.05 });
    }
    ctx.fillStyle = '#5A3A24';
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.7, w * 0.28, 0, 0, TAU);
    ctx.fill();
    cup(ctx, w, k, '#8C6A3E', '#4A301C', { inside: '#1A0F08' });
    // curled new fronds in the heart
    ctx.strokeStyle = '#A8DB58';
    ctx.lineWidth = w * 0.12;
    ctx.beginPath();
    ctx.arc(w * 0.1, -w * 0.12, w * 0.25, 0, TAU * 0.8 * (0.4 + 0.6 * k));
    ctx.stroke();
  },
  cecropia(ctx, w, k, o) {
    const d = 1 - k;
    stem(ctx, w, o.stem, 0.1, '#8A6A4A', 0.3);
    // a palm of 7 lobed leaves like a green hand
    for (let i = 0; i < 7; i += 1) {
      const a = lerp(-2.7, -0.45, i / 6) + d * (i - 3) * 0.12;
      const L = w * (2.3 - Math.abs(i - 3) * 0.2) * (0.6 + 0.4 * k);
      ctx.save();
      ctx.translate(0, -w * 0.1);
      ctx.rotate(a);
      ctx.translate(L / 2, 0);
      litLeaf(ctx, { len: L, wid: w * 0.75, shadow: false, wet: true, veins: 7, tip: 0.2, seed: 40 + i, deep: '#17604A', mid: '#3FA574', lit: '#BDEB8A', light: i < 3 ? -1 : 1 });
      ctx.restore();
    }
    ctx.fillStyle = '#CFE8DD';
    ctx.beginPath();
    ctx.ellipse(0, -w * 0.05, w * 0.35, w * 0.16, 0, 0, TAU);
    ctx.fill();
    cup(ctx, w, k, '#9CCB84', '#3C7A55', { inside: '#0E3A30' });
  },
  passionflower(ctx, w, k, o) {
    const d = 1 - k;
    // tendril vine
    ctx.strokeStyle = '#3B8A3E';
    ctx.lineWidth = w * 0.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, o.stem);
    ctx.bezierCurveTo(-w * 1.6, o.stem * 0.5, w * 1.2, o.stem * 0.3, 0, 0);
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i <= 30; i += 1) { const t = i / 30; const a = t * 9; const r = w * 0.35 * (1 - t); const x = w * 1.1 + Math.cos(a) * r; const y = -w * 0.3 + Math.sin(a) * r; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.stroke();
    leafAt(ctx, -w * 0.2, o.stem * 0.4, Math.PI + 0.3, w * 1.8, w * 0.9, { ...o.leaf, seed: 51, veins: 5, tip: 0.3 });
    cup(ctx, w, k, '#6A6BE0', '#2F2F8A', { inside: '#161640' });
    // ten petals and a corona of filaments
    ctx.save();
    ctx.translate(0, -w * 0.25 * k);
    ctx.scale(1, lerp(0.55, 0.8, k));
    for (let i = 0; i < 10; i += 1) petal(ctx, 0, 0, (i / 10) * TAU, w * (0.6 + 1.5 * k), w * 0.55, i % 2 ? '#8A8BF0' : '#6A6BE0', '#3C3CB0');
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * TAU;
      ctx.strokeStyle = i % 3 ? '#FFFFFF' : '#7A2A9A';
      ctx.lineWidth = Math.max(1, w * 0.07);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * w * 0.25, Math.sin(a) * w * 0.25);
      ctx.lineTo(Math.cos(a) * w * (0.25 + 0.7 * k), Math.sin(a) * w * (0.25 + 0.7 * k));
      ctx.stroke();
    }
    ctx.fillStyle = '#4FA83A';
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.2, 0, TAU);
    ctx.fill();
    ctx.restore();
  },
  bromeliad(ctx, w, k, o) {
    const d = 1 - k;
    for (let i = 0; i < 11; i += 1) {
      const a = lerp(-3.0, -0.14, i / 10) + d * (i / 10 - 0.5) * 0.7;
      leafAt(ctx, 0, -w * 0.05, a, w * (2.2 - Math.abs(i - 5) * 0.14), w * 0.5, { deep: '#7A0F12', mid: '#D6342C', lit: '#FF8A5A', seed: 60 + i, veins: 3, tip: 0.35, wet: true });
    }
    cup(ctx, w, k, '#FF6A4A', '#8A1A14', { inside: '#0F3F55' });
    // a bright little pool in the heart
    ctx.fillStyle = 'rgba(160,240,250,.85)';
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 1.0 * (0.4 + 0.6 * k), w * 0.2 * (0.4 + 0.6 * k), 0, 0, TAU);
    ctx.fill();
    sheen(ctx, -w * 0.3, -w * 0.03, w * 0.3, w * 0.05, 0.8);
  },
  orchid(ctx, w, k, o) {
    const d = 1 - k;
    stem(ctx, w, o.stem, -0.1);
    leafAt(ctx, 0, o.stem * 0.5, Math.PI + 0.4, w * 2.2, w * 0.7, { ...o.leaf, seed: 71, veins: 5 });
    cup(ctx, w, k, '#FFF6EC', '#B89AA8', { inside: '#5A2A4A' });
    ctx.save();
    ctx.translate(0, -w * 0.5 * k);
    for (const s of [-1, 1]) petal(ctx, 0, 0, s > 0 ? -0.35 + d * 0.6 : Math.PI + 0.35 - d * 0.6, w * 1.9 * (0.4 + 0.6 * k), w * 1.15, '#FFFFFF', '#E7D6E2');
    petal(ctx, 0, 0, -1.57 + d * 0.5, w * 1.5 * (0.4 + 0.6 * k), w * 0.8, '#FFFFFF', '#E7D6E2');
    for (const s of [-1, 1]) petal(ctx, 0, 0, s > 0 ? 0.85 : Math.PI - 0.85, w * 1.3 * (0.4 + 0.6 * k), w * 0.5, '#FFF6EC', '#E7D6E2');
    ctx.fillStyle = P.orchid;
    ctx.beginPath();
    ctx.ellipse(0, w * 0.25, w * 0.4 * k + 2, w * 0.28 * k + 1, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  },
  staghorn(ctx, w, k, o) {
    const d = 1 - k;
    // a bark plaque and antler fronds
    ctx.fillStyle = '#6A4A2E';
    ctx.beginPath();
    ctx.ellipse(0, w * 0.5, w * 1.1, w * 0.7, 0, 0, TAU);
    ctx.fill();
    for (let i = 0; i < 6; i += 1) {
      const a = lerp(-2.7, -0.45, i / 5) + d * (i / 5 - 0.5) * 0.5;
      const L = w * (2.5 - Math.abs(i - 2.5) * 0.2) * (0.6 + 0.4 * k);
      for (const [f, off] of [[1, 0], [0.55, -0.55], [0.5, 0.55]]) {
        ctx.save();
        ctx.translate(0, 0);
        ctx.rotate(a + off * (1 - 0.4 * d));
        ctx.translate(L * f * 0.5, 0);
        litLeaf(ctx, { len: L * f, wid: w * 0.4, shadow: false, wet: false, veins: 0, vein: 0, tip: 0.5, seed: 80 + i, deep: '#2B6A52', mid: '#3E9A74', lit: '#9FD8A0' });
        ctx.restore();
      }
    }
    cup(ctx, w, k, '#6FB88A', '#2C6A55', { inside: '#0E3A30' });
  },
  'air-plant'(ctx, w, k, o) {
    const d = 1 - k;
    for (let i = 0; i < 14; i += 1) {
      const a = lerp(-3.0, -0.14, i / 13) + d * (i / 13 - 0.5) * 0.8;
      leafAt(ctx, 0, 0, a, w * (1.9 + Math.sin(i * 2.1) * 0.35), w * 0.28, { deep: '#6A8A74', mid: '#A8C8B0', lit: '#E4F4E8', seed: 90 + i, veins: 0, vein: 0, tip: 0.6 });
    }
    cup(ctx, w, k, '#C8E0D0', '#6A8A7A', { inside: '#16403A' });
    ctx.strokeStyle = '#6A4A90';
    ctx.lineWidth = w * 0.12;
    ctx.beginPath();
    ctx.moveTo(w * 0.2, -w * 0.1);
    ctx.lineTo(w * 0.5, -w * (0.6 + 1.3 * k));
    ctx.stroke();
    for (let i = 0; i < 5; i += 1) petal(ctx, w * (0.25 + 0.05 * i), -w * (0.4 + 0.24 * i * k), -1.2 + i * 0.1, w * 0.5 * k, w * 0.25, '#B070E0', '#6A2AA0');
  },
  'slipper-orchid'(ctx, w, k, o) {
    const d = 1 - k;
    stem(ctx, w, o.stem, 0.1);
    leafAt(ctx, 0, o.stem * 0.5, -0.3 - d * 0.4, w * 2.2, w * 0.6, { ...o.leaf, seed: 101, veins: 6 });
    leafAt(ctx, 0, o.stem * 0.5, Math.PI + 0.3 + d * 0.4, w * 2.0, w * 0.55, { ...o.leaf, seed: 102, veins: 6 });
    // the pouch: the cup itself is the slipper
    cup(ctx, w, k, '#C23B8E', '#6A1450', { inside: '#2A0A20' });
    ctx.save();
    ctx.translate(0, -w * 0.3 * k);
    // striped dorsal sepal
    ctx.fillStyle = '#F6F0D8';
    ctx.beginPath();
    ctx.ellipse(0, -w * 0.9 * k, w * 0.75 * k + 1, w * 1.05 * k + 1, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#5FA050';
    ctx.lineWidth = Math.max(1, w * 0.06);
    for (let i = -2; i <= 2; i += 1) { ctx.beginPath(); ctx.moveTo(i * w * 0.2 * k, -w * 0.3 * k); ctx.lineTo(i * w * 0.14 * k, -w * 1.8 * k); ctx.stroke(); }
    for (const s of [-1, 1]) petal(ctx, s * w * 0.3, 0, s > 0 ? -0.1 + d * 0.3 : Math.PI + 0.1 - d * 0.3, w * 1.5 * (0.4 + 0.6 * k), w * 0.33, '#9A6A3A', '#5A8A3A');
    ctx.restore();
  },
  'moth-orchid'(ctx, w, k, o) {
    const d = 1 - k;
    leafAt(ctx, 0, o.stem * 0.7, Math.PI + 0.2, w * 2.0, w * 0.9, { ...o.leaf, seed: 111, veins: 5 });
    leafAt(ctx, 0, o.stem * 0.7, -0.2, w * 2.0, w * 0.9, { ...o.leaf, seed: 112, veins: 5 });
    stem(ctx, w, o.stem, 0.0);
    cup(ctx, w, k, '#FFFFFF', '#C9B8D4', { inside: '#4A2A5A' });
    // an arched spray with five white moths
    ctx.strokeStyle = '#6A8A44';
    ctx.lineWidth = Math.max(2, w * 0.12);
    ctx.beginPath();
    ctx.moveTo(0, -w * 0.2);
    ctx.bezierCurveTo(-w * 0.3, -w * 2.4 * k, w * 1.8, -w * 2.8 * k, w * 2.3, -w * 1.2 * k + d * w);
    ctx.stroke();
    for (let i = 0; i < 5; i += 1) {
      const t = (i + 1) / 6;
      const x = lerp(0, w * 2.3, t) * (1 - 0.1 * Math.sin(t * 3));
      const y = -w * 0.2 - Math.sin(t * Math.PI * 0.8) * w * 2.2 * k + t * d * w * 1.4;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(k * 0.5 + 0.5, k * 0.5 + 0.5);
      for (const s of [-1, 1]) petal(ctx, 0, 0, s > 0 ? -0.5 : Math.PI + 0.5, w * 0.8, w * 0.7, '#FFFFFF', '#E4D8EE');
      petal(ctx, 0, 0, 1.57, w * 0.5, w * 0.4, '#FFFFFF', '#E4D8EE');
      ctx.fillStyle = '#F7D23A';
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.14, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  },
  maidenhair(ctx, w, k, o) {
    const d = 1 - k;
    const r = rng(121);
    for (let i = 0; i < 7; i += 1) {
      const a = lerp(-2.6, -0.55, i / 6) + d * (i / 6 - 0.5) * 0.8;
      const L = w * (2.2 - Math.abs(i - 3) * 0.2) * (0.6 + 0.4 * k);
      ctx.save();
      ctx.rotate(a);
      ctx.strokeStyle = '#1A1A1A';
      ctx.lineWidth = Math.max(1.2, w * 0.07);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(L * 0.5, -L * 0.1, L, 0);
      ctx.stroke();
      for (let j = 1; j < 10; j += 1) {
        const t = j / 10;
        const x = L * t;
        const y = -2 * t * (1 - t) * L * 0.1;
        for (const s of [-1, 1]) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(s * 0.95);
          ctx.fillStyle = r() > 0.5 ? '#3FAE62' : '#58C46E';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(w * 0.28, -w * 0.28, w * 0.5, 0);
          ctx.quadraticCurveTo(w * 0.28, w * 0.28, 0, 0);
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();
    }
    cup(ctx, w, k, '#7ACB8A', '#2C7A4A', { inside: '#0E3A30' });
  },
  vanilla(ctx, w, k, o) {
    ctx.strokeStyle = '#4A8A3A';
    ctx.lineWidth = Math.max(2.5, w * 0.16);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, o.stem);
    ctx.bezierCurveTo(-w * 1.5, o.stem * 0.6, w * 1.3, o.stem * 0.2, 0, 0);
    ctx.stroke();
    for (let i = 0; i < 4; i += 1) leafAt(ctx, (i % 2 ? 1 : -1) * w * 0.3, o.stem * (0.2 + i * 0.2), i % 2 ? -0.2 : Math.PI + 0.2, w * 1.6, w * 0.6, { ...o.leaf, seed: 130 + i, veins: 4 });
    cup(ctx, w, k, '#F0F6B0', '#A8B060', { inside: '#3A4A20' });
    for (let j = 0; j < 3; j += 1) {
      ctx.save();
      ctx.translate((j - 1) * w * 0.9, -w * (0.4 + j % 2 * 0.5) * k);
      for (let i = 0; i < 5; i += 1) petal(ctx, 0, 0, (i / 5) * TAU - 1.57, w * 0.8 * k, w * 0.35, '#E8F2A0', '#B9C860');
      ctx.fillStyle = '#FFF6D0';
      ctx.beginPath();
      ctx.ellipse(0, w * 0.05, w * 0.3 * k, w * 0.2 * k, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  },
  'great-kapok'(ctx, w, k, o) {
    const d = 1 - k;
    const r = rng(77);
    const trunkH = o.crown ? o.crown : w * 9;
    const top = -trunkH * k;
    const tw = w * (0.5 + 0.35 * k); // half width of the shaft
    const bw = w * (1.3 + 1.5 * k); // half width where the buttresses meet the ground
    const st = o.stem;
    const edge = (side, y, spread) => side * (tw * (1 + spread * Math.pow(Math.max(0, (y - top) / (st - top)), 3.2)) + (bw - tw) * spread * Math.pow(Math.max(0, (y - top) / (st - top)), 5));
    // plank roots behind the shaft: three curved fins that flare to the ground
    for (const [side, reach, hgt] of [[-1, 0.92, 0.42], [1, 1.0, 0.46], [-1, 0.55, 0.3], [1, 0.62, 0.34]]) {
      const x0 = side * tw * 0.9;
      const x1 = side * bw * reach;
      const yTop = st - (st - top) * hgt * (0.35 + 0.65 * k);
      const g = ctx.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, side > 0 ? '#9C8E6B' : '#4B4232');
      g.addColorStop(1, side > 0 ? '#6A5F44' : '#2E2A20');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x0, yTop);
      ctx.bezierCurveTo(x0 + side * w * 0.2, yTop + (st - yTop) * 0.55, x1 - side * w * 0.5, st - w * 0.35, x1, st);
      ctx.lineTo(x0 * 0.2, st);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(30,24,14,.5)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
    // the shaft: a column of bark, lit from the right where the light shaft falls
    const g = ctx.createLinearGradient(-tw * 1.6, 0, tw * 1.6, 0);
    g.addColorStop(0, '#4A4132');
    g.addColorStop(0.4, '#8C7E60');
    g.addColorStop(0.78, '#CDBF94');
    g.addColorStop(1, '#7B7050');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-tw * 0.9, top);
    for (let i = 0; i <= 12; i += 1) { const y = top + (st - top) * (i / 12); ctx.lineTo(edge(-1, y, 0.5), y); }
    for (let i = 12; i >= 0; i -= 1) { const y = top + (st - top) * (i / 12); ctx.lineTo(edge(1, y, 0.5), y); }
    ctx.lineTo(tw * 0.9, top);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,24,14,.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // bark ridges that follow the trunk, and pale conical spines on the young wood
    ctx.save();
    ctx.clip();
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i += 1) {
      const f = (i + 0.5) / 9 * 2 - 1;
      ctx.strokeStyle = i % 2 ? 'rgba(40,32,20,.38)' : 'rgba(235,224,176,.28)';
      ctx.lineWidth = Math.max(1.4, w * (i % 2 ? 0.09 : 0.06));
      ctx.beginPath();
      for (let j = 0; j <= 12; j += 1) { const y = top + (st - top) * (j / 12); const x = (edge(1, y, 0.5) * (f > 0 ? f : 0) + edge(-1, y, 0.5) * (f < 0 ? -f : 0)) + Math.sin(j * 0.9 + i) * w * 0.05; if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(226,214,170,.8)';
    for (let n = 0; n < 26; n += 1) {
      const y = top + (st - top) * (0.04 + r() * 0.5);
      const x = (r() * 2 - 1) * edge(1, y, 0.5) * 0.85;
      ctx.beginPath(); ctx.moveTo(x - w * 0.07, y + w * 0.05); ctx.lineTo(x, y - w * 0.16); ctx.lineTo(x + w * 0.07, y + w * 0.05); ctx.closePath(); ctx.fill();
    }
    // moss gathered low on the shaded side, and a wash of green up the left
    const mg = ctx.createLinearGradient(0, st * 0.2, 0, st);
    mg.addColorStop(0, 'rgba(70,140,50,0)');
    mg.addColorStop(1, 'rgba(70,150,50,.75)');
    ctx.fillStyle = mg;
    ctx.fillRect(-bw * 1.2, st * 0.2, bw * 2.4, st * 0.8);
    ctx.restore();
    // a bright rim of light down the right edge
    ctx.strokeStyle = 'rgba(255,244,190,.55)';
    ctx.lineWidth = Math.max(2, w * 0.09);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let j = 0; j <= 12; j += 1) { const y = top + (st - top) * (j / 12); if (j) ctx.lineTo(edge(1, y, 0.5) - 1.5, y); else ctx.moveTo(edge(1, y, 0.5) - 1.5, y); }
    ctx.stroke();
    // a bromeliad rosette and ferns growing on the trunk
    if (k > 0.3) {
      const by = top + (st - top) * 0.5;
      ctx.save();
      ctx.translate(-tw * 0.7, by);
      ctx.globalAlpha = Math.min(1, (k - 0.3) * 3);
      for (let i = 0; i < 9; i += 1) { ctx.save(); ctx.rotate(-2.9 + i * 0.3); ctx.fillStyle = i % 2 ? '#2F9A5A' : '#1C7A48'; ctx.beginPath(); ctx.ellipse(w * 0.4, 0, w * 0.45, w * 0.1, 0, 0, TAU); ctx.fill(); ctx.restore(); }
      ctx.fillStyle = '#E2452B'; ctx.beginPath(); ctx.arc(0, 0, w * 0.12, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.translate(tw * 0.5, top + (st - top) * 0.25);
      ctx.globalAlpha = Math.min(1, (k - 0.3) * 3);
      for (let i = 0; i < 4; i += 1) frond(ctx, w * (1.1 + (i % 2) * 0.4), -0.3 + i * 0.55, w * 0.34, '#3FAE62', 7, 0.5);
      ctx.restore();
    }
    for (const sd of [-1, 1]) leafAt(ctx, sd * bw * 0.6, st * 0.9, sd > 0 ? -0.35 : Math.PI + 0.35, w * 1.8, w * 0.6, { ...o.leaf, seed: 140 + sd, veins: 5 });
    cup(ctx, w * 0.9, k, '#B9C99A', '#5A7A4A', { inside: '#0E3A30' });
    // the crown of blossoms, in a loose ring around the top of the shaft
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      const rr0 = w * (2.0 + (i % 3) * 0.9) * k;
      ctx.save();
      ctx.translate(Math.cos(a) * rr0 * 1.5, top + Math.sin(a) * rr0 * 0.8 - w * 0.5);
      for (let q = 0; q < 5; q += 1) petal(ctx, 0, 0, (q / 5) * TAU, w * 0.9 * k, w * 0.5, '#FFF0F4', '#F7C6D6');
      ctx.fillStyle = '#F4D06A';
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.15 * k, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  },
};

/** Natural stem length of each plant in w units, for the Forest (mouth height above the ground). */
export const STEM = { heliconia: 3.4, fern: 2.2, calathea: 3.0, ginger: 3.2, fiddlehead: 2.4, 'nest-fern': 1.2, cecropia: 3.6, passionflower: 3.4, bromeliad: 1.2, orchid: 3.4, staghorn: 1.0, 'air-plant': 1.0, 'slipper-orchid': 3.0, 'moth-orchid': 3.2, maidenhair: 2.0, vanilla: 3.8, 'great-kapok': 6 };

export function drawPlant(ctx, id, w, k, o = {}) {
  const fn = DRAW[id] || DRAW.fern;
  const tender = !!o.tender;
  const leaf = tender ? { deep: '#2A8A66', mid: '#6BD09A', lit: '#D6F6A0' } : { deep: '#08382E', mid: '#16824F', lit: '#6FBF48' };
  fn(ctx, w, k, { stem: o.stem ?? w * (STEM[id] || 2), tender, leaf, crown: o.crown });
}

const spriteCache = new Map();

/**
 * A cached picture of one plant at state k. Returns { canvas, ox, oy, scale } where (ox, oy) is the mouth centre in canvas css px.
 * Asleep (k 0) is drained of colour: saturation 55 per cent, brightness 80.
 */
export function plantSprite(id, w, k, { stem, tender, dpr = 2, crown } = {}) {
  const key = `${id}|${Math.round(w)}|${k.toFixed(2)}|${Math.round(stem)}|${tender ? 1 : 0}|${dpr}|${crown || 0}`;
  let s = spriteCache.get(key);
  if (s) return s;
  const R = w * (id === 'great-kapok' ? 12 : 5.2);
  const top = id === 'great-kapok' && crown ? crown + w * 5 : R;
  const H = top + stem + w * 2;
  const c = makeCanvas(2 * R * dpr, H * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  g.translate(R, top);
  drawPlant(g, id, w, k, { stem, tender, crown });
  if (k < 1) {
    // drain: asleep reads dull
    const f = 1 - k;
    g.save();
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = `rgba(120,130,110,${0.24 * f})`;
    g.fillRect(-R, -top, 2 * R, H);
    g.fillStyle = `rgba(20,30,20,${0.1 * f})`;
    g.fillRect(-R, -top, 2 * R, H);
    g.restore();
  }
  s = { canvas: c, ox: R, oy: top, w: 2 * R, h: H };
  if (spriteCache.size > 220) spriteCache.clear();
  spriteCache.set(key, s);
  return s;
}
