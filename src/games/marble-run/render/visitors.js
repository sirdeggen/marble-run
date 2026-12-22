// The small visitors (docs/DESIGN.md 6.4): drawn from a handful of shapes, with a two-pose loop (wing flap, antennae).
import { TAU } from './recipes.js';

const ell = (c, x, y, rx, ry, fill, rot = 0) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fill(); };
const dot = (c, x, y, r, fill) => ell(c, x, y, r, r, fill);

const V = {
  ladybird(c, t) {
    ell(c, 0, 2, 10, 4, 'rgba(0,25,20,.3)');
    ell(c, 0, -2, 9, 8, '#D6342C');
    c.strokeStyle = '#111'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, -9); c.lineTo(0, 5); c.stroke();
    dot(c, -4, -3, 1.8, '#111'); dot(c, 4, -3, 1.8, '#111'); dot(c, -3, 2, 1.5, '#111'); dot(c, 3, 2, 1.5, '#111');
    dot(c, 0, -10, 3.4, '#1A1A1A');
    ell(c, -4, -6, 3, 1.2, 'rgba(255,255,255,.7)', -0.5);
  },
  snail(c, t) {
    ell(c, 0, 4, 18, 3, 'rgba(0,25,20,.3)');
    ell(c, 4, -1, 16, 5, '#D8C29A');
    dot(c, 18, -4, 4.5, '#D8C29A');
    const w = Math.sin(t * 2) * 1.5;
    c.strokeStyle = '#B8A276'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(19, -7); c.lineTo(23 + w, -15); c.moveTo(21, -6); c.lineTo(27 + w, -12); c.stroke();
    dot(c, 23 + w, -15, 1.6, '#222'); dot(c, 27 + w, -12, 1.6, '#222');
    dot(c, -1, -9, 11, '#B8743C'); dot(c, -1, -9, 7.5, '#D99A58'); dot(c, -1, -9, 4, '#B8743C'); dot(c, -1, -9, 1.8, '#8A4F22');
    ell(c, -5, -14, 3.5, 1.4, 'rgba(255,255,255,.5)', -0.6);
  },
  bee(c, t) {
    const f = Math.sin(t * 50) * 0.5 + 0.5;
    ell(c, -3, -9, 7, 3 + f * 3, 'rgba(230,245,255,.7)', -0.5); ell(c, 4, -9, 7, 3 + (1 - f) * 3, 'rgba(230,245,255,.7)', 0.5);
    ell(c, 0, 0, 10, 7, '#F2B823');
    c.fillStyle = '#222'; for (const x of [-3, 2]) c.fillRect(x, -7, 2.6, 14);
    dot(c, 10, -1, 4.2, '#222'); dot(c, 12, -2, 1, '#fff'); c.fillStyle = '#222'; c.beginPath(); c.moveTo(-10, 0); c.lineTo(-14, 1); c.lineTo(-10, 2); c.fill();
  },
  hummingbird(c, t) {
    const f = Math.sin(t * 55);
    ell(c, -2, -10 + f * 3, 10, 3, 'rgba(210,235,255,.6)', -0.9); ell(c, 2, -10 - f * 3, 10, 3, 'rgba(210,235,255,.5)', -0.5);
    ell(c, 0, 0, 12, 6, '#2FA877', -0.3); ell(c, -2, 2, 7, 3, '#E83A5E', -0.3);
    dot(c, 11, -5, 5, '#1FA06A'); c.strokeStyle = '#333'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(15, -5); c.lineTo(28, -4); c.stroke();
    dot(c, 12.5, -6, 1.2, '#111'); c.fillStyle = '#1B7A55'; c.beginPath(); c.moveTo(-11, 2); c.lineTo(-22, 8); c.lineTo(-14, 0); c.fill();
  },
  beetle(c, t) {
    ell(c, 0, 5, 13, 3, 'rgba(0,25,20,.3)');
    c.strokeStyle = '#222'; c.lineWidth = 1.5; for (const x of [-6, 0, 6]) { c.beginPath(); c.moveTo(x, 2); c.lineTo(x - 4, 7); c.moveTo(x, 2); c.lineTo(x + 4, 7); c.stroke(); }
    const g = c.createLinearGradient(0, -8, 0, 4); g.addColorStop(0, '#5FD0A0'); g.addColorStop(1, '#0A5A4A'); c.fillStyle = g;
    c.beginPath(); c.ellipse(0, -1, 12, 8, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(0,40,30,.6)'; c.beginPath(); c.moveTo(0, -9); c.lineTo(0, 7); c.stroke();
    ell(c, -4, -5, 4, 1.4, 'rgba(255,255,255,.6)', -0.4); dot(c, 12, -2, 4, '#183A30');
  },
  ant(c, t) {
    const w = Math.sin(t * 6) * 2;
    c.strokeStyle = '#3A1A10'; c.lineWidth = 1.4;
    for (const x of [-4, 0, 4]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x - 4 + w, 7); c.moveTo(x, 0); c.lineTo(x + 4 - w, 7); c.stroke(); }
    ell(c, -8, -1, 6, 4.5, '#7A2A14'); ell(c, 0, -1, 4, 3, '#8A3418'); ell(c, 7, -1, 4.5, 4, '#7A2A14');
    c.beginPath(); c.moveTo(10, -3); c.lineTo(15, -8); c.moveTo(10, -2); c.lineTo(16, -5); c.stroke();
    ell(c, 18, -6, 4, 2.4, '#4FB04A', 0.5);
  },
  sloth(c, t) {
    c.strokeStyle = '#5A3A24'; c.lineWidth = 3; c.beginPath(); c.moveTo(-26, -14); c.lineTo(26, -14); c.stroke();
    ell(c, 0, 0, 12, 9, '#8A7A5A'); ell(c, 0, -2, 8, 6, '#A09070');
    for (const x of [-9, 9]) { c.strokeStyle = '#6A5A3C'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, -6); c.lineTo(x * 1.3, -14); c.stroke(); }
    dot(c, 0, 10, 6.4, '#C8B890'); ell(c, -2.5, 9, 1.4, 1.8, '#1A120A'); ell(c, 2.5, 9, 1.4, 1.8, '#1A120A'); c.strokeStyle = '#1A120A'; c.beginPath(); c.arc(0, 12, 2.2, 0.2, 2.9); c.stroke();
  },
  morpho(c, t) {
    const f = 0.35 + 0.65 * Math.abs(Math.sin(t * Math.PI * 2 * 1));
    for (const s of [-1, 1]) {
      c.save(); c.scale(s * f, 1);
      const g = c.createLinearGradient(0, -14, 16, 8); g.addColorStop(0, '#6AA8FF'); g.addColorStop(1, '#2E6BE0');
      c.fillStyle = g; c.beginPath(); c.moveTo(1, 0); c.bezierCurveTo(10, -22, 28, -16, 22, -2); c.bezierCurveTo(26, 8, 12, 10, 1, 2); c.closePath(); c.fill();
      c.strokeStyle = '#13286A'; c.lineWidth = 2; c.stroke();
      c.restore();
    }
    ell(c, 0, 0, 1.8, 7, '#222'); c.strokeStyle = '#222'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -6); c.lineTo(-4, -12); c.moveTo(0, -6); c.lineTo(4, -12); c.stroke();
  },
  dartfrog(c, t) {
    ell(c, 0, 4, 10, 3, 'rgba(0,25,20,.3)');
    ell(c, 0, -1, 9, 6, '#2A5FD6'); ell(c, -2, -3, 4, 2, 'rgba(255,255,255,.45)', -0.4);
    dot(c, 8, -4, 4.5, '#2A5FD6'); dot(c, 10, -6, 1.6, '#111'); dot(c, 9.6, -6.4, 0.5, '#fff');
    for (const [x, y] of [[-3, 0], [1, -2], [-1, 2]]) dot(c, x, y, 1.1, '#101A44');
    ell(c, -8, 3, 4, 2, '#1F4AB0'); dot(c, 4, 4.4, 1.6, '#F2C230'); dot(c, -10, 5, 1.6, '#F2C230');
  },
  moth(c, t) {
    const f = 0.5 + 0.5 * Math.sin(t * 7);
    for (const s of [-1, 1]) { c.save(); c.scale(s * (0.7 + 0.3 * f), 1); c.fillStyle = '#E9E0CC'; c.beginPath(); c.moveTo(1, -2); c.bezierCurveTo(12, -16, 24, -6, 18, 5); c.bezierCurveTo(10, 8, 4, 4, 1, 2); c.fill(); c.strokeStyle = '#BFB296'; c.lineWidth = 1; c.stroke(); dot(c, 14, -3, 3, '#B7A27A'); c.restore(); }
    ell(c, 0, 0, 2.6, 7, '#CFC3A8'); c.strokeStyle = '#8A7A5A'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -6); c.quadraticCurveTo(-3, -12, -7, -12); c.moveTo(0, -6); c.quadraticCurveTo(3, -12, 7, -12); c.stroke();
  },
  gecko(c, t) {
    c.fillStyle = '#6BAA4A'; c.strokeStyle = '#3A7A32'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(-18, 0); c.quadraticCurveTo(-26, -6 + Math.sin(t * 2) * 3, -32, 2); c.quadraticCurveTo(-24, -2, -16, 4); c.fill();
    ell(c, 0, 0, 14, 5, '#7DC056'); dot(c, 16, -1, 5.5, '#7DC056'); dot(c, 18, -3, 1.6, '#111'); dot(c, 18.3, -3.4, 0.5, '#fff');
    for (const [x, y] of [[-7, 4], [6, 4], [-7, -4], [6, -4]]) { c.strokeStyle = '#5CA040'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(x, y * 0.8); c.lineTo(x + 2, y * 1.8); c.stroke(); dot(c, x + 2, y * 1.8, 2, '#E8B84A'); }
    dot(c, -3, -1, 1.4, '#F0E080'); dot(c, 3, 0, 1.4, '#F0E080');
  },
  firefly(c, t) {
    const a = 0.5 + 0.5 * Math.sin(t * 2.1);
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(-6, 0, 0, -6, 0, 20); g.addColorStop(0, `rgba(243,255,138,${0.8 * a})`); g.addColorStop(1, 'rgba(243,255,138,0)'); c.fillStyle = g; c.fillRect(-30, -22, 48, 44); c.restore();
    ell(c, 0, -5, 5, 2, 'rgba(230,245,255,.6)', -0.5); ell(c, 5, -5, 5, 2, 'rgba(230,245,255,.6)', 0.5);
    ell(c, 0, 0, 8, 3.4, '#3A2A1A'); ell(c, -6, 0, 4, 3, `rgba(243,255,138,${0.6 + 0.4 * a})`); dot(c, 8, 0, 2.6, '#7A1A12');
  },
  toucan(c, t) {
    c.strokeStyle = '#5A3A24'; c.lineWidth = 4; c.beginPath(); c.moveTo(-26, 16); c.lineTo(26, 16); c.stroke();
    ell(c, 0, 0, 12, 15, '#1A1A22'); ell(c, 2, -4, 6, 6, '#FFF4C8');
    ell(c, 4, 6, 6, 8, '#1F1F28', 0.3); dot(c, -2, -12, 7.5, '#1A1A22');
    const g = c.createLinearGradient(0, -14, 26, -8); g.addColorStop(0, '#FF9A22'); g.addColorStop(0.7, '#F2D030'); g.addColorStop(1, '#E83A22');
    c.fillStyle = g; c.beginPath(); c.moveTo(3, -16); c.bezierCurveTo(18, -20, 30, -12, 28, -6); c.bezierCurveTo(20, -4, 8, -6, 3, -8); c.closePath(); c.fill(); c.strokeStyle = '#7A3A10'; c.lineWidth = 1; c.stroke();
    dot(c, 0, -13, 2, '#fff'); dot(c, 0.4, -13, 1, '#111'); ell(c, 0, 17, 3, 6, '#1A1A22'); ell(c, 8, 17, 3, 6, '#1A1A22', 0.4);
  },
};

export const VISITOR_KINDS = Object.keys(V);

/** Draw a visitor centred at (x, y) at scale s; t is time in seconds (it drives the flap or the wiggle). */
export function drawVisitor(ctx, kind, x, y, s, t = 0) {
  const f = V[kind];
  if (!f) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  f(ctx, t);
  ctx.restore();
}
