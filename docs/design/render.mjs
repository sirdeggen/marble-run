// Draws a puzzle plan with one stored solution and the path of the drops, as an SVG string.
import { run, pieceSegs, SEESAW, WHEEL } from './sim.mjs';
const COL = { leaf: '#2f8f4e', moss: '#6b8e23', cap: '#e0a030', wood: '#6b4a2b', stone: '#7d8590' };
export function planSvg(pz, placed, { scale = 70, title = true } = {}) {
  const r = run(pz, placed, { trace: true });
  const W = 10 * scale; const H = 8 * scale;
  const L = (s, c, w = 5) => `<line x1="${s.x1 * scale}" y1="${s.y1 * scale}" x2="${s.x2 * scale}" y2="${s.y2 * scale}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  let o = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H + 22}" viewBox="0 0 ${W} ${H + 22}"><rect width="${W}" height="${H + 22}" fill="#0f2e2a"/>`;
  o += `<rect y="${7.7 * scale}" width="${W}" height="${0.3 * scale + 22}" fill="#3a2a1c"/>`;
  for (let i = 0; i <= 10; i += 1) o += `<line x1="${i * scale}" y1="0" x2="${i * scale}" y2="${H}" stroke="#ffffff10"/>`;
  for (let i = 0; i <= 8; i += 1) o += `<line x1="0" y1="${i * scale}" x2="${W}" y2="${i * scale}" stroke="#ffffff10"/>`;
  for (const f of pz.fixed || []) {
    if (f.type === 'seg') o += L(f, COL[f.mat || 'wood'], 7);
    else if (f.type === 'bowl') for (const s of pieceSegs({ ...f, kind: 'bowl' })) o += L(s, COL.leaf, 5);
    else if (f.type === 'seesaw') o += seesaw(f, scale, '#b07a3a');
    else if (f.type === 'wheel') o += wheel(f, scale);
  }
  for (const p of placed) {
    if (p.kind === 'seesaw') o += seesaw(p, scale, '#e8c070');
    else if (p.kind === 'wheel') o += wheel(p, scale);
    else for (const s of pieceSegs(p)) o += L(s, COL[s.mat], 5);
  }
  for (const s of pz.sources || [pz.source]) o += `<circle cx="${s.x * scale}" cy="${s.y * scale}" r="7" fill="#9fe8ff"/><text x="${s.x * scale + 10}" y="${s.y * scale - 6}" fill="#9fe8ff" font-size="12" font-family="sans-serif">${s.drops}</text>`;
  for (const t of pz.targets) o += `<rect x="${(t.x - (t.w ?? 0.45)) * scale}" y="${t.y * scale - 3}" width="${2 * (t.w ?? 0.45) * scale}" height="6" fill="${r.targets.find((q) => q.id === t.id)?.done ? '#ff9ad0' : '#d46aa0'}"/><text x="${(t.x - 0.5) * scale}" y="${t.y * scale - 8}" fill="#ffd0e8" font-size="11" font-family="sans-serif">${t.id}${t.minMass ? ' m&gt;=' + t.minMass : ''}${t.vmax < 90 ? ' v&lt;=' + t.vmax : ''}</text>`;
  const cols = ['#ffffff', '#ffe27a', '#9fe8ff'];
  const ids = new Map();
  for (const f of r.frames) for (const d of f.drops) { /* drops lack ids in frames; draw by order */ }
  let k = 0;
  for (const f of r.frames) for (const d of f.drops) { o += `<circle cx="${d[0] * scale}" cy="${d[1] * scale}" r="${1.2 + d[2] * 0.6}" fill="${cols[k % 3]}" opacity="0.7"/>`; k += 1; }
  if (title) o += `<text x="8" y="${H + 16}" fill="#cfe" font-size="13" font-family="sans-serif">${pz.id} | diff ${pz.diff} | ${r.won ? 'WIN' : 'no win'} | ${r.events.filter((e) => e.type !== 'hit' && e.type !== 'fall').map((e) => e.type + (e.target ? ':' + e.target : '')).join(' ')}</text>`;
  return `${o}</svg>`;
}
function seesaw(p, scale, c) {
  const phi = (p.rest === 'L' ? -1 : 1) * SEESAW.phi0;
  const cx = Math.cos(phi) * SEESAW.half; const sy = Math.sin(phi) * SEESAW.half;
  return `<line x1="${(p.x - cx) * scale}" y1="${(p.y - sy) * scale}" x2="${(p.x + cx) * scale}" y2="${(p.y + sy) * scale}" stroke="${c}" stroke-width="7" stroke-linecap="round"/><polygon points="${p.x * scale},${p.y * scale} ${(p.x - 0.2) * scale},${(p.y + 0.4) * scale} ${(p.x + 0.2) * scale},${(p.y + 0.4) * scale}" fill="${c}"/>`;
}
function wheel(p, scale) {
  let o = `<circle cx="${p.x * scale}" cy="${p.y * scale}" r="${WHEEL.r1 * scale}" fill="none" stroke="#e8c070" stroke-width="1" stroke-dasharray="3 3"/>`;
  for (let k = 0; k < 4; k += 1) { const a = (k * Math.PI) / 2; o += `<line x1="${(p.x + WHEEL.r0 * Math.cos(a)) * scale}" y1="${(p.y + WHEEL.r0 * Math.sin(a)) * scale}" x2="${(p.x + WHEEL.r1 * Math.cos(a)) * scale}" y2="${(p.y + WHEEL.r1 * Math.sin(a)) * scale}" stroke="#e8c070" stroke-width="5"/>`; }
  return o;
}
