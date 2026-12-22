import { portrait, PALETTE } from '../../kit/wood.js';
import { COLS, KINDS, ROWS, VIEW } from './grid.js';
import {
  MARBLE_R,
  RAIL,
  chuteLines,
  cupShape,
  funnelLines,
  partsOf,
  plankPose,
  railLine,
  seesawPose,
} from './geometry.js';

const { paper, birch, oak, walnut, sage, clay, sky, ochre } = PALETTE;

function n(value) {
  const v = Number(value);
  if (!Number.isFinite(v)) return '0';
  return String(Math.round(v * 1000) / 1000);
}

function svg(body, box = '0 0 64 64') {
  return `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;
}

/** Audrey, the same painted peg doll as the rest of the shelf. */
export function audreySvg() {
  return portrait('audrey', { id: 'mr-audrey', label: 'Audrey' });
}

export const HOME = svg(`
  <path d="M12 30 L32 14 L52 30 V34 H44 V50 H20 V34 H12 Z" fill="${birch}" stroke="${walnut}" stroke-width="3.2" stroke-linejoin="round"/>
  <path d="M18 30 L32 18 L46 30" fill="none" stroke="${walnut}" stroke-width="3" stroke-linecap="round"/>
  <rect x="27" y="38" width="10" height="12" rx="2" fill="${oak}"/>
  <rect x="22" y="22" width="8" height="4" rx="1" fill="#ffffff" opacity="0.35"/>
`);

export const CARDS = svg(`
  <rect x="14" y="20" width="26" height="32" rx="5" fill="${birch}" stroke="${walnut}" stroke-width="2.6"/>
  <rect x="24" y="12" width="26" height="32" rx="5" fill="${paper}" stroke="${walnut}" stroke-width="2.6"/>
  <circle cx="37" cy="26" r="5" fill="${ochre}" stroke="${walnut}" stroke-width="1.8"/>
  <circle cx="35" cy="24" r="1.6" fill="#ffffff" opacity="0.7"/>
  <path d="M31 36 H43" stroke="${walnut}" stroke-width="2" stroke-linecap="round" opacity="0.55"/>
`);

export const ERASE = svg(`
  <rect x="12" y="28" width="28" height="14" rx="4" fill="${birch}" stroke="${walnut}" stroke-width="2.8"/>
  <path d="M16 22 L26 12" stroke="${walnut}" stroke-width="3" stroke-linecap="round"/>
  <path d="M20 12 H30 L34 18" fill="none" stroke="${walnut}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="46" cy="46" r="7" fill="${oak}"/>
  <circle cx="44" cy="44" r="2" fill="#ffffff" opacity="0.55"/>
  <circle cx="46" cy="46" r="7" fill="none" stroke="${walnut}" stroke-width="2.4"/>
`);

export const LEVER = svg(`
  <rect x="27" y="30" width="12" height="28" rx="6" fill="${oak}" stroke="${walnut}" stroke-width="3"/>
  <rect x="30" y="34" width="4" height="16" rx="2" fill="#ffffff" opacity="0.28"/>
  <circle cx="33" cy="28" r="9" fill="${birch}" stroke="${walnut}" stroke-width="3"/>
  <rect x="8" y="12" width="36" height="12" rx="6" fill="${oak}" stroke="${walnut}" stroke-width="3" transform="rotate(-28 26 18)"/>
  <circle cx="10" cy="10" r="9" fill="${ochre}" stroke="${walnut}" stroke-width="3"/>
  <ellipse cx="7" cy="7" rx="3" ry="1.8" fill="#ffffff" opacity="0.7"/>
`);

export const CHECK = svg(`
  <circle cx="16" cy="16" r="12" fill="${sage}" stroke="${walnut}" stroke-width="2.2"/>
  <path d="M10 16.4 L14.2 20.4 L22.2 12" fill="none" stroke="${walnut}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
`, '0 0 32 32');

function glass(x, y, r, color) {
  const edge = color === sky ? walnut : walnut;
  return `
    <circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${color}"/>
    <circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="url(#mr-mini-glass)"/>
    <ellipse cx="${n(x - r * 0.32)}" cy="${n(y - r * 0.36)}" rx="${n(r * 0.28)}" ry="${n(r * 0.16)}" fill="#ffffff" opacity="0.75"/>
    <circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="none" stroke="${edge}" stroke-width="${n(Math.max(1.4, r * 0.16))}" opacity="0.55"/>
  `;
}

function miniDefs() {
  return `<defs>
    <radialGradient id="mr-mini-glass" cx="32%" cy="30%" r="70%">
      <stop offset="0%" stop-color="${paper}" stop-opacity="0.95"/>
      <stop offset="46%" stop-color="${paper}" stop-opacity="0"/>
      <stop offset="100%" stop-color="${walnut}" stop-opacity="0.45"/>
    </radialGradient>
  </defs>`;
}

function miniCup(x, y, s = 1) {
  const w = 12 * s;
  const h = 14 * s;
  return `<path d="M${n(x - w)} ${n(y - h * 0.4)}
    C${n(x - w - 1)} ${n(y + 2)} ${n(x - w * 0.4)} ${n(y + h)} ${n(x)} ${n(y + h)}
    C${n(x + w * 0.4)} ${n(y + h)} ${n(x + w + 1)} ${n(y + 2)} ${n(x + w)} ${n(y - h * 0.4)}
    L${n(x + w * 0.62)} ${n(y - h * 0.15)}
    C${n(x + w * 0.4)} ${n(y + h * 0.45)} ${n(x - w * 0.4)} ${n(y + h * 0.45)} ${n(x - w * 0.62)} ${n(y - h * 0.15)} Z"
    fill="${birch}" stroke="${walnut}" stroke-width="${n(2.2 * s)}" stroke-linejoin="round"/>`;
}

function miniBell(x, y) {
  return `<rect x="${n(x - 16)}" y="${n(y - 5)}" width="32" height="9" rx="4" fill="${ochre}" stroke="${walnut}" stroke-width="2.2"/>
    <path d="M${n(x - 7)} ${n(y + 4)} Q${n(x)} ${n(y + 16)} ${n(x + 7)} ${n(y + 4)}" fill="${ochre}" stroke="${walnut}" stroke-width="2"/>
    <circle cx="${n(x)}" cy="${n(y + 13)}" r="2.2" fill="${walnut}"/>`;
}

export function cardSvg(id) {
  const head = miniDefs();
  if (id === 'bell') {
    return svg(`${head}${miniBell(22, 26)}${miniCup(48, 34)}${glass(16, 16, 6, ochre)}`);
  }
  if (id === 'far') {
    return svg(`${head}
      <rect x="8" y="16" width="48" height="32" rx="6" fill="${paper}" stroke="${oak}" stroke-width="2.4"/>
      ${glass(18, 32, 5, sky)}
      <rect x="24" y="30" width="16" height="6" rx="3" fill="${oak}" transform="rotate(8 32 33)"/>
      ${miniCup(50, 32, 0.7)}
    `);
  }
  if (id === 'funnel') {
    return svg(`${head}
      <path d="M14 18 L26 42" stroke="${walnut}" stroke-width="8" stroke-linecap="round"/>
      <path d="M50 18 L38 42" stroke="${walnut}" stroke-width="8" stroke-linecap="round"/>
      <path d="M14 18 L26 42" stroke="${oak}" stroke-width="5" stroke-linecap="round"/>
      <path d="M50 18 L38 42" stroke="${oak}" stroke-width="5" stroke-linecap="round"/>
      ${miniCup(32, 48, 0.75)}
    `);
  }
  if (id === 'seesaw') {
    return svg(`${head}
      <path d="M26 44 L32 32 L38 44 Z" fill="${oak}" stroke="${walnut}" stroke-width="2" stroke-linejoin="round"/>
      <rect x="10" y="26" width="44" height="8" rx="4" fill="${birch}" stroke="${walnut}" stroke-width="2.2" transform="rotate(-8 32 30)"/>
      ${glass(16, 20, 5, clay)}
      ${miniCup(52, 40, 0.65)}
    `);
  }
  if (id === 'free') {
    return svg(`
      <rect x="8" y="12" width="48" height="40" rx="6" fill="${birch}" stroke="${walnut}" stroke-width="2.4"/>
      <rect x="14" y="18" width="36" height="28" rx="3" fill="${paper}"/>
      <circle cx="22" cy="26" r="2.1" fill="${walnut}" opacity="0.55"/>
      <circle cx="32" cy="26" r="2.1" fill="${walnut}" opacity="0.55"/>
      <circle cx="42" cy="26" r="2.1" fill="${walnut}" opacity="0.55"/>
      <circle cx="22" cy="38" r="2.1" fill="${walnut}" opacity="0.55"/>
      <circle cx="32" cy="38" r="2.1" fill="${walnut}" opacity="0.55"/>
      <circle cx="42" cy="38" r="2.1" fill="${walnut}" opacity="0.55"/>
      <rect x="18" y="30" width="16" height="6" rx="3" fill="${oak}" stroke="${walnut}" stroke-width="1.6" transform="rotate(-8 26 33)"/>
    `);
  }
  return svg(`${head}${glass(20, 24, 7, ochre)}
    <rect x="28" y="30" width="14" height="6" rx="3" fill="${oak}" stroke="${walnut}" stroke-width="1.6" transform="rotate(12 35 33)"/>
    ${miniCup(48, 36)}`);
}

function iconPlank(x, y, w, h, rot, fill) {
  return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(h / 2)}" fill="${fill}" stroke="${walnut}" stroke-width="2.2" transform="rotate(${n(rot)} ${n(x + w / 2)} ${n(y + h / 2)})"/>`;
}

export function kindSvg(kind) {
  if (kind === 'curve') {
    return svg(`
      <path d="M16 18 C18 36 30 40 48 48" fill="none" stroke="${walnut}" stroke-width="12" stroke-linecap="round" opacity="0.25"/>
      <path d="M16 18 C18 36 30 40 48 48" fill="none" stroke="${oak}" stroke-width="9" stroke-linecap="round"/>
      <path d="M16 18 C18 36 30 40 48 48" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity="0.45"/>
    `);
  }
  if (kind === 'funnel') {
    return svg(`
      <path d="M14 16 L26 48" stroke="${walnut}" stroke-width="10" stroke-linecap="round"/>
      <path d="M50 16 L38 48" stroke="${walnut}" stroke-width="10" stroke-linecap="round"/>
      <path d="M14 16 L26 48" stroke="${oak}" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M50 16 L38 48" stroke="${oak}" stroke-width="6.5" stroke-linecap="round"/>
    `);
  }
  if (kind === 'chute') {
    return svg(`
      <rect x="14" y="10" width="12" height="44" rx="6" fill="${oak}" stroke="${walnut}" stroke-width="2.4"/>
      <rect x="38" y="10" width="12" height="44" rx="6" fill="${oak}" stroke="${walnut}" stroke-width="2.4"/>
      <rect x="16" y="14" width="4" height="28" rx="2" fill="#ffffff" opacity="0.28"/>
      <rect x="40" y="14" width="4" height="28" rx="2" fill="#ffffff" opacity="0.28"/>
    `);
  }
  if (kind === 'seesaw') {
    return svg(`
      <path d="M26 48 L32 34 L38 48 Z" fill="${oak}" stroke="${walnut}" stroke-width="2.2" stroke-linejoin="round"/>
      <rect x="8" y="28" width="48" height="10" rx="5" fill="${birch}" stroke="${walnut}" stroke-width="2.4" transform="rotate(-9 32 33)"/>
      <rect x="14" y="29" width="16" height="3" rx="1.5" fill="#ffffff" opacity="0.35" transform="rotate(-9 32 33)"/>
    `);
  }
  if (kind === 'bell') return svg(miniBell(32, 28));
  if (kind === 'cup') return svg(miniCup(32, 34, 1.15));
  return svg(iconPlank(8, 28, 48, 12, -14, oak) + `<rect x="14" y="30" width="16" height="3" rx="1.5" fill="#ffffff" opacity="0.3" transform="rotate(-14 32 34)"/>`);
}

function plankArt(part, fill) {
  const pose = plankPose(part);
  const deg = (pose.angle * 180) / Math.PI;
  const half = pose.len / 2;
  const thick = pose.thickness;
  const shown = thick * 1.85;
  const radius = shown / 2;
  return `<g transform="translate(${n(pose.cx)} ${n(pose.cy)}) rotate(${n(deg)})" pointer-events="none">
    <ellipse cx="0.02" cy="${n(thick * 0.72)}" rx="${n(half * 0.9)}" ry="${n(shown * 0.38)}" fill="${walnut}" opacity="0.13"/>
    <rect x="${n(-half)}" y="${n(-thick / 2)}" width="${n(pose.len)}" height="${n(shown)}" rx="${n(radius)}" fill="${walnut}"/>
    <rect x="${n(-half)}" y="${n(-thick / 2)}" width="${n(pose.len)}" height="${n(shown * 0.7)}" rx="${n(radius)}" fill="${fill}"/>
    <rect x="${n(-half)}" y="${n(-thick / 2)}" width="${n(pose.len)}" height="${n(shown * 0.7)}" rx="${n(radius)}" fill="url(#mr-grain)" opacity="0.55"/>
    <rect x="${n(-half + 0.04)}" y="${n(-thick / 2 + 0.01)}" width="${n(Math.max(0.05, pose.len * 0.42))}" height="${n(shown * 0.22)}" rx="${n(radius)}" fill="#ffffff" opacity="0.38"/>
    <path d="M${n(-half * 0.62)} ${n(shown * 0.18)} Q0 ${n(shown * 0.08)} ${n(half * 0.58)} ${n(shown * 0.2)}" fill="none" stroke="${walnut}" stroke-opacity="0.2" stroke-width="0.016"/>
  </g>`;
}

function curveArt(piece) {
  return partsOf(piece).map((part) => plankArt(part, oak)).join('');
}

function bellArt(piece) {
  const line = railLine(piece, { drop: 0.62, extend: 0.18 });
  const part = partsOf(piece)[0];
  const dx = line.x2 - line.x1;
  const dy = line.y2 - line.y1;
  const len = Math.hypot(dx, dy) || 1;
  const mx = (line.x1 + line.x2) / 2 - (dx / len) * 0.16;
  const my = (line.y1 + line.y2) / 2 - (dy / len) * 0.16 + 0.14;
  return `${part ? plankArt(part, ochre) : ''}
    <g pointer-events="none" transform="translate(${n(mx)} ${n(my)})">
      <line y1="-0.08" y2="0.02" stroke="${walnut}" stroke-width="0.018" stroke-linecap="round"/>
      <path d="M-0.18 0.02 Q-0.22 0.2 0 0.26 Q0.22 0.2 0.18 0.02 Z" fill="${ochre}" stroke="${walnut}" stroke-width="0.026" stroke-linejoin="round"/>
      <path d="M-0.1 0.07 Q-0.02 0.04 0.06 0.09" fill="none" stroke="#ffffff" stroke-width="0.024" opacity="0.5" stroke-linecap="round"/>
      <circle cy="0.22" r="0.038" fill="${walnut}"/>
    </g>`;
}

function cupArt(piece) {
  const cup = cupShape(piece);
  const x = cup.x;
  const y = cup.y;
  return `<g pointer-events="none">
    <ellipse cx="${n(x + 0.5)}" cy="${n(y + 0.9)}" rx="0.34" ry="0.07" fill="${walnut}" opacity="0.14"/>
    <path d="M${n(x + 0.12)} ${n(y + 0.14)}
      C${n(x + 0.06)} ${n(y + 0.42)} ${n(x + 0.16)} ${n(y + 0.74)} ${n(x + 0.5)} ${n(y + 0.9)}
      C${n(x + 0.84)} ${n(y + 0.74)} ${n(x + 0.94)} ${n(y + 0.42)} ${n(x + 0.88)} ${n(y + 0.14)}
      L${n(x + 0.7)} ${n(y + 0.2)}
      C${n(x + 0.74)} ${n(y + 0.46)} ${n(x + 0.64)} ${n(y + 0.68)} ${n(x + 0.5)} ${n(y + 0.74)}
      C${n(x + 0.36)} ${n(y + 0.68)} ${n(x + 0.26)} ${n(y + 0.46)} ${n(x + 0.3)} ${n(y + 0.2)} Z"
      fill="${birch}" stroke="${walnut}" stroke-width="0.035" stroke-linejoin="round"/>
    <path d="M${n(x + 0.16)} ${n(y + 0.16)} Q${n(x + 0.5)} ${n(y + 0.08)} ${n(x + 0.84)} ${n(y + 0.16)}" fill="none" stroke="${walnut}" stroke-width="0.045" stroke-linecap="round" opacity="0.55"/>
    <path d="M${n(x + 0.22)} ${n(y + 0.18)} Q${n(x + 0.36)} ${n(y + 0.14)} ${n(x + 0.48)} ${n(y + 0.19)}" fill="none" stroke="#ffffff" stroke-width="0.028" opacity="0.6" stroke-linecap="round"/>
  </g>`;
}

function seesawArt(piece) {
  const pose = seesawPose(piece);
  const deg = (pose.angle * 180) / Math.PI;
  const half = pose.len / 2;
  const thick = pose.thickness;
  return `<g pointer-events="none">
    <path d="M${n(pose.cx - 0.16)} ${n(pose.cy + 0.28)} L${n(pose.cx)} ${n(pose.cy + 0.02)} L${n(pose.cx + 0.16)} ${n(pose.cy + 0.28)} Z" fill="${oak}" stroke="${walnut}" stroke-width="0.03" stroke-linejoin="round"/>
    <g data-seesaw="${piece.id}" data-cx="${n(pose.cx)}" data-cy="${n(pose.cy)}" transform="translate(${n(pose.cx)} ${n(pose.cy)}) rotate(${n(deg)})">
      <ellipse cy="${n(thick * 0.7)}" rx="${n(half * 0.86)}" ry="${n(thick * 0.55)}" fill="${walnut}" opacity="0.12"/>
      <rect x="${n(-half)}" y="${n(-thick / 2)}" width="${n(pose.len)}" height="${n(thick * 1.7)}" rx="${n(thick * 0.85)}" fill="${walnut}"/>
      <rect x="${n(-half)}" y="${n(-thick / 2)}" width="${n(pose.len)}" height="${n(thick * 1.15)}" rx="${n(thick * 0.7)}" fill="${birch}"/>
      <rect x="${n(-half)}" y="${n(-thick / 2)}" width="${n(pose.len)}" height="${n(thick * 1.15)}" rx="${n(thick * 0.7)}" fill="url(#mr-grain)" opacity="0.5"/>
      <rect x="${n(-half + 0.08)}" y="${n(-thick / 2 + 0.01)}" width="${n(pose.len * 0.36)}" height="${n(thick * 0.32)}" rx="${n(thick * 0.3)}" fill="#ffffff" opacity="0.36"/>
    </g>
  </g>`;
}

function pieceBody(piece) {
  if (piece.kind === 'cup') return cupArt(piece);
  if (piece.kind === 'seesaw') return seesawArt(piece);
  if (piece.kind === 'bell') return bellArt(piece);
  if (piece.kind === 'curve') return curveArt(piece);
  if (piece.kind === 'funnel') {
    const lines = funnelLines(piece);
    return [lines.left, lines.right].map((line) => plankArt({
      x1: line[0], y1: line[1], x2: line[2], y2: line[3], thickness: RAIL,
    }, oak)).join('');
  }
  if (piece.kind === 'chute') {
    const lines = chuteLines(piece);
    return [lines.flareL, lines.flareR, lines.left, lines.right].map((line, index) => plankArt({
      x1: line[0], y1: line[1], x2: line[2], y2: line[3], thickness: index < 2 ? 0.14 : 0.14,
    }, oak)).join('');
  }
  return partsOf(piece).map((part) => plankArt(part, oak)).join('');
}

export function pieceMarkup(piece) {
  const spec = KINDS[piece.kind];
  if (!spec) return '';
  const fixed = piece.fixed ? ' data-fixed="true"' : '';
  return `<g data-piece="${piece.id}" data-kind="${piece.kind}"${fixed}>
    <rect x="${n(piece.col)}" y="${n(piece.row)}" width="${n(spec.w)}" height="${n(spec.h)}" fill="transparent"/>
    ${pieceBody(piece)}
  </g>`;
}

const GLASS = [ochre, sage, sky, clay];

export function marbleMarkup(marble) {
  const hue = Math.abs((marble.hue | 0) % GLASS.length);
  const r = MARBLE_R * 1.22;
  const deg = ((Number(marble.angle) || 0) * 180) / Math.PI;
  return `<g class="mr-marble" data-marble="${marble.id}" transform="translate(${n(marble.x)} ${n(marble.y)})">
    <ellipse cy="${n(r + 0.05)}" rx="${n(r * 0.86)}" ry="${n(r * 0.32)}" fill="${walnut}" opacity="0.18"/>
    <circle r="${n(r)}" fill="${GLASS[hue]}"/>
    <circle r="${n(r)}" fill="url(#mr-glass)"/>
    <ellipse cx="${n(r * 0.22)}" cy="${n(r * 0.28)}" rx="${n(r * 0.46)}" ry="${n(r * 0.3)}" fill="${walnut}" opacity="0.14"/>
    <g data-spin transform="rotate(${n(deg)})">
      <path d="M${n(-r * 0.2)} ${n(-r * 0.25)} Q${n(r * 0.5)} 0 ${n(r * 0.05)} ${n(r * 0.42)}" fill="none" stroke="#ffffff" stroke-width="${n(r * 0.2)}" stroke-linecap="round" opacity="0.72"/>
      <circle cx="${n(-r * 0.18)}" cy="${n(r * 0.16)}" r="${n(r * 0.13)}" fill="${walnut}" opacity="0.2"/>
    </g>
    <ellipse cx="${n(-r * 0.34)}" cy="${n(-r * 0.38)}" rx="${n(r * 0.32)}" ry="${n(r * 0.18)}" fill="#ffffff" opacity="0.85"/>
    <ellipse cx="${n(r * 0.28)}" cy="${n(r * 0.22)}" rx="${n(r * 0.1)}" ry="${n(r * 0.06)}" fill="#ffffff" opacity="0.35"/>
    <circle r="${n(r)}" fill="none" stroke="${walnut}" stroke-width="0.02" opacity="0.45"/>
  </g>`;
}

function pegs() {
  let dots = '';
  for (let x = 0; x <= COLS; x += 1) {
    for (let y = 0; y <= ROWS; y += 1) {
      dots += `<g transform="translate(${x} ${y})">
        <circle r="0.062" fill="${walnut}" opacity="0.28"/>
        <circle cy="-0.004" r="0.046" fill="${birch}"/>
        <circle cx="-0.014" cy="-0.016" r="0.016" fill="#ffffff" opacity="0.7"/>
      </g>`;
    }
  }
  return dots;
}

function wellGrain() {
  let paths = '';
  for (let i = 0; i < 7; i += 1) {
    const y = 0.45 + i * 0.95;
    paths += `<path d="M0.15 ${n(y)} Q4 ${n(y - 0.12)} 7.85 ${n(y + 0.04)}" fill="none" stroke="${walnut}" stroke-opacity="0.06" stroke-width="0.028"/>`;
  }
  return paths;
}

function hopperArt(x) {
  if (!Number.isFinite(x)) return '';
  return `<g pointer-events="none">
    <path d="M${n(x - 0.34)} -0.34 L${n(x - 0.18)} 0.06 L${n(x + 0.18)} 0.06 L${n(x + 0.34)} -0.34 Z" fill="${birch}" stroke="${walnut}" stroke-width="0.035" stroke-linejoin="round"/>
    <path d="M${n(x - 0.22)} -0.28 L${n(x - 0.1)} -0.02 L${n(x + 0.1)} -0.02 L${n(x + 0.22)} -0.28 Z" fill="${paper}"/>
  </g>`;
}

export function boardSvg({ pieces, marbles, snap, showBasket = false, lever = null }) {
  const basketX = COLS / 2;
  const basketY = ROWS + 0.72;
  const snapRect = snap
    ? `<rect data-snap x="${n(snap.col)}" y="${n(snap.row)}" width="${n(snap.w)}" height="${n(snap.h)}" rx="0.08" fill="${snap.fit ? sage : oak}" opacity="${snap.fit ? 0.32 : 0.14}" pointer-events="none"/>`
    : '<rect data-snap x="0" y="0" width="0" height="0" visibility="hidden" pointer-events="none"/>';
  return `<svg viewBox="${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}" preserveAspectRatio="xMidYMid meet">
    <defs>
      <radialGradient id="mr-glass" cx="32%" cy="28%" r="74%">
        <stop offset="0%" stop-color="${paper}" stop-opacity="0.95"/>
        <stop offset="28%" stop-color="${paper}" stop-opacity="0.2"/>
        <stop offset="62%" stop-color="${paper}" stop-opacity="0"/>
        <stop offset="100%" stop-color="${walnut}" stop-opacity="0.62"/>
      </radialGradient>
      <clipPath id="mr-well-clip">
        <rect x="-0.04" y="-0.24" width="${n(COLS + 0.08)}" height="${n(ROWS + 0.32)}" rx="0.14"/>
      </clipPath>
      <pattern id="mr-grain" width="0.62" height="0.36" patternUnits="userSpaceOnUse">
        <path d="M0 0.1 Q0.3 0.02 0.62 0.1" fill="none" stroke="${walnut}" stroke-opacity="0.28" stroke-width="0.012"/>
        <path d="M0 0.24 Q0.3 0.16 0.62 0.24" fill="none" stroke="${oak}" stroke-opacity="0.4" stroke-width="0.01"/>
      </pattern>
      <linearGradient id="mr-well" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${walnut}" stop-opacity="0.08"/>
        <stop offset="18%" stop-color="${walnut}" stop-opacity="0"/>
        <stop offset="100%" stop-color="${oak}" stop-opacity="0.08"/>
      </linearGradient>
    </defs>
    <ellipse cx="${n(COLS / 2)}" cy="${n(ROWS + 0.95)}" rx="3.5" ry="0.22" fill="${walnut}" opacity="0.12"/>
    <rect x="-0.2" y="-0.46" width="${n(COLS + 0.4)}" height="${n(ROWS + 1.15)}" rx="0.22" fill="${walnut}"/>
    <rect x="-0.08" y="-0.34" width="${n(COLS + 0.16)}" height="${n(ROWS + 0.92)}" rx="0.16" fill="${birch}"/>
    <rect x="0.06" y="0.04" width="${n(COLS - 0.12)}" height="${n(ROWS - 0.08)}" rx="0.08" fill="${paper}"/>
    <rect x="0.06" y="0.04" width="${n(COLS - 0.12)}" height="${n(ROWS - 0.08)}" rx="0.08" fill="url(#mr-well)"/>
    <rect x="0.06" y="0.04" width="${n(COLS - 0.12)}" height="${n(ROWS - 0.08)}" rx="0.08" fill="none" stroke="${walnut}" stroke-opacity="0.2" stroke-width="0.07"/>
    <g pointer-events="none">${wellGrain()}${pegs()}</g>
    ${snapRect}
    <g clip-path="url(#mr-well-clip)">${(pieces || []).map(pieceMarkup).join('')}</g>
    ${hopperArt(lever)}
    <g data-marbles>${(marbles || []).map(marbleMarkup).join('')}</g>
    <g pointer-events="none">
      <path d="M${n(basketX - 1.45)} ${n(basketY - 0.18)}
        Q${n(basketX - 1.35)} ${n(basketY + 0.42)} ${n(basketX)} ${n(basketY + 0.48)}
        Q${n(basketX + 1.35)} ${n(basketY + 0.42)} ${n(basketX + 1.45)} ${n(basketY - 0.18)}
        L${n(basketX + 1.2)} ${n(basketY - 0.12)}
        Q${n(basketX + 1.05)} ${n(basketY + 0.22)} ${n(basketX)} ${n(basketY + 0.28)}
        Q${n(basketX - 1.05)} ${n(basketY + 0.22)} ${n(basketX - 1.2)} ${n(basketY - 0.12)} Z"
        fill="${oak}" stroke="${walnut}" stroke-width="0.05" stroke-linejoin="round"/>
      <path d="M${n(basketX - 1.15)} ${n(basketY - 0.12)} Q${n(basketX)} ${n(basketY - 0.22)} ${n(basketX + 1.15)} ${n(basketY - 0.1)}" fill="none" stroke="#ffffff" stroke-width="0.03" opacity="0.4" stroke-linecap="round"/>
      <circle data-basket-ball cx="${n(basketX)}" cy="${n(basketY + 0.02)}" r="${n(MARBLE_R)}" fill="${ochre}" stroke="${walnut}" stroke-width="0.02" visibility="${showBasket ? 'visible' : 'hidden'}"/>
    </g>
  </svg>`;
}

export function gateArt() {
  return svg(`
    <defs>
      <radialGradient id="mr-gate-glass" cx="32%" cy="30%" r="70%">
        <stop offset="0%" stop-color="${paper}"/>
        <stop offset="55%" stop-color="${ochre}"/>
        <stop offset="100%" stop-color="${walnut}"/>
      </radialGradient>
    </defs>
    <rect x="6" y="14" width="116" height="100" rx="12" fill="${walnut}"/>
    <rect x="12" y="20" width="104" height="88" rx="8" fill="${birch}"/>
    <rect x="20" y="30" width="88" height="70" rx="4" fill="${paper}"/>
    <circle cx="36" cy="46" r="3.2" fill="${birch}" stroke="${walnut}" stroke-width="1.2"/>
    <circle cx="64" cy="46" r="3.2" fill="${birch}" stroke="${walnut}" stroke-width="1.2"/>
    <circle cx="92" cy="46" r="3.2" fill="${birch}" stroke="${walnut}" stroke-width="1.2"/>
    <circle cx="36" cy="74" r="3.2" fill="${birch}" stroke="${walnut}" stroke-width="1.2"/>
    <circle cx="64" cy="74" r="3.2" fill="${birch}" stroke="${walnut}" stroke-width="1.2"/>
    <circle cx="92" cy="74" r="3.2" fill="${birch}" stroke="${walnut}" stroke-width="1.2"/>
    <rect x="30" y="54" width="42" height="10" rx="5" fill="${oak}" stroke="${walnut}" stroke-width="2" transform="rotate(16 51 59)"/>
    <rect x="34" y="55" width="14" height="3" rx="1.5" fill="#ffffff" opacity="0.35" transform="rotate(16 51 59)"/>
    <circle cx="96" cy="86" r="11" fill="url(#mr-gate-glass)" stroke="${walnut}" stroke-width="1.6"/>
    <ellipse cx="92" cy="82" rx="3.2" ry="1.8" fill="#ffffff" opacity="0.75"/>
  `, '0 0 128 128');
}
