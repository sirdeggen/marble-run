// Wooden-toy pictures: layered SVG, soft walnut shadows, a grain you can see,
// and rounded forms. No network, no bitmap. The people are the cast from src/cast.js,
// drawn as painted peg dolls so every game can share one Audrey.
//
//   import { portrait, block } from '../../kit/wood.js';
//   button.innerHTML = portrait('audrey', { id: 'gate-audrey' });

import { CAST, SKIN } from '../cast.js';

export const PALETTE = Object.freeze({
  paper: '#F5EFE4',
  birch: '#E6D5B8',
  oak: '#C9A77C',
  walnut: '#5E4632',
  sage: '#9DB08F',
  clay: '#C98A6A',
  sky: '#93AAB7',
  ochre: '#D4A857',
  skin: SKIN,
});

/** The five people who show up again and again. The rest of the cast draw the same way. */
export const FEATURED = Object.freeze(['audrey', 'mia', 'daddy', 'mommy', 'luke']);

const CLOTH = {
  audrey: PALETTE.sage,
  mia: PALETTE.clay,
  daddy: PALETTE.oak,
  mommy: PALETTE.sky,
  luke: PALETTE.birch,
  olivia: PALETTE.ochre,
  bella: PALETTE.sage,
  hugh: PALETTE.oak,
  tristan: PALETTE.sky,
};

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function num(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

/** Shared shadow and grain. `id` must be unique on the page. */
export function woodDefs(id = 'wood') {
  const safe = esc(id);
  return `<defs>
    <filter id="${safe}-shadow" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="2.4" result="blur"/>
      <feOffset dy="3" in="blur" result="off"/>
      <feFlood flood-color="${PALETTE.walnut}" flood-opacity="0.30"/>
      <feComposite in2="off" operator="in" result="shade"/>
      <feMerge>
        <feMergeNode in="shade"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
    <pattern id="${safe}-grain" width="10" height="8" patternUnits="userSpaceOnUse">
      <path d="M0 2 Q5 0.5 10 2" fill="none" stroke="${PALETTE.walnut}" stroke-opacity="0.22" stroke-width="0.8"/>
      <path d="M0 6 Q5 4.6 10 6" fill="none" stroke="${PALETTE.oak}" stroke-opacity="0.35" stroke-width="0.7"/>
    </pattern>
  </defs>`;
}

export function svgDocument(body, { width = 160, height = 200, label = '', id = 'wood' } = {}) {
  const title = label ? `<title>${esc(label)}</title>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img">${title}${woodDefs(id)}${body}</svg>`;
}

/** A rounded wooden block with grain, a highlight, and a contact shadow. */
export function block({
  w = 88,
  h = 48,
  fill = PALETTE.oak,
  id = 'block',
  label = 'block',
} = {}) {
  const width = Math.max(16, num(w, 88));
  const height = Math.max(16, num(h, 48));
  const boxW = width + 28;
  const boxH = height + 26;
  const radius = Math.min(18, height / 2.2);
  const body = `
    <ellipse cx="${boxW / 2}" cy="${boxH - 7}" rx="${width * 0.38}" ry="6" fill="${PALETTE.walnut}" opacity="0.16"/>
    <g filter="url(#${esc(id)}-shadow)">
      <rect x="14" y="8" width="${width}" height="${height}" rx="${radius}" fill="${fill}"/>
      <rect x="14" y="8" width="${width}" height="${height}" rx="${radius}" fill="url(#${esc(id)}-grain)"/>
      <rect x="${14 + width * 0.14}" y="${8 + height * 0.14}" width="${width * 0.36}" height="${Math.max(4, height * 0.16)}" rx="${Math.min(8, radius)}" fill="#ffffff" opacity="0.33"/>
    </g>`;
  return svgDocument(body, { width: boxW, height: boxH, label, id });
}

/** A round bead, the sort that slides on a string. */
export function bead({ r = 22, fill = PALETTE.ochre, id = 'bead', label = 'bead' } = {}) {
  const radius = Math.max(8, num(r, 22));
  const size = radius * 2 + 28;
  const c = size / 2;
  const body = `
    <ellipse cx="${c}" cy="${size - 8}" rx="${radius * 0.7}" ry="5" fill="${PALETTE.walnut}" opacity="0.16"/>
    <g filter="url(#${esc(id)}-shadow)">
      <circle cx="${c}" cy="${c - 2}" r="${radius}" fill="${fill}"/>
      <circle cx="${c}" cy="${c - 2}" r="${radius}" fill="url(#${esc(id)}-grain)"/>
      <ellipse cx="${c - radius * 0.28}" cy="${c - radius * 0.4}" rx="${radius * 0.28}" ry="${radius * 0.18}" fill="#ffffff" opacity="0.45"/>
      <circle cx="${c}" cy="${c - 2}" r="${Math.max(3, radius * 0.18)}" fill="${PALETTE.paper}"/>
    </g>`;
  return svgDocument(body, { width: size, height: size, label, id });
}

/** A peg: a little post with a round top, for a board. */
export function peg({ h = 54, fill = PALETTE.birch, id = 'peg', label = 'peg' } = {}) {
  const height = Math.max(28, num(h, 54));
  const body = `
    <ellipse cx="28" cy="${height + 10}" rx="16" ry="5" fill="${PALETTE.walnut}" opacity="0.16"/>
    <g filter="url(#${esc(id)}-shadow)">
      <rect x="18" y="22" width="20" height="${height - 16}" rx="10" fill="${fill}"/>
      <rect x="18" y="22" width="20" height="${height - 16}" rx="10" fill="url(#${esc(id)}-grain)"/>
      <circle cx="28" cy="20" r="14" fill="${fill}"/>
      <circle cx="24" cy="16" r="4" fill="#ffffff" opacity="0.4"/>
    </g>`;
  return svgDocument(body, { width: 56, height: height + 20, label, id });
}

/** A shallow tray the pieces sit in. */
export function tray({ w = 140, h = 64, fill = PALETTE.birch, id = 'tray', label = 'tray' } = {}) {
  const width = Math.max(48, num(w, 140));
  const height = Math.max(32, num(h, 64));
  const boxW = width + 20;
  const boxH = height + 20;
  const body = `
    <ellipse cx="${boxW / 2}" cy="${boxH - 6}" rx="${width * 0.4}" ry="5" fill="${PALETTE.walnut}" opacity="0.15"/>
    <g filter="url(#${esc(id)}-shadow)">
      <rect x="8" y="6" width="${width}" height="${height}" rx="18" fill="${fill}"/>
      <rect x="16" y="14" width="${width - 16}" height="${height - 18}" rx="14" fill="${PALETTE.paper}"/>
      <rect x="16" y="14" width="${width - 16}" height="${height - 18}" rx="14" fill="url(#${esc(id)}-grain)" opacity="0.7"/>
    </g>`;
  return svgDocument(body, { width: boxW, height: boxH, label, id });
}

function hairMarkup(style, color, cx, cy, r) {
  const brim = cy - r * 0.05;
  const cap = `<path d="M${cx - r} ${brim}
    C${cx - r - 1} ${cy - r - 8} ${cx + r + 1} ${cy - r - 8} ${cx + r} ${brim}
    C${cx + r - 8} ${brim - 7} ${cx - r + 8} ${brim - 7} ${cx - r} ${brim}Z" fill="${color}"/>`;
  let back = '';
  let front = cap;
  if (style === 'ponytail') {
    back = `<ellipse cx="${cx + r + 6}" cy="${cy + 16}" rx="9" ry="16" fill="${color}" transform="rotate(18 ${cx + r + 6} ${cy + 16})"/>`;
    front = `${cap}<circle cx="${cx + r * 0.72}" cy="${cy - r * 0.15}" r="4.5" fill="${PALETTE.ochre}"/>`;
  } else if (style === 'long') {
    back = `<path d="M${cx - r - 1} ${cy + 4}
      C${cx - r - 10} ${cy + 36} ${cx - 16} ${cy + 48} ${cx - 8} ${cy + 54}
      L${cx + 8} ${cy + 54}
      C${cx + 16} ${cy + 48} ${cx + r + 10} ${cy + 36} ${cx + r + 1} ${cy + 4}Z" fill="${color}"/>`;
  } else if (style === 'bun') {
    front = `<circle cx="${cx}" cy="${cy - r + 1}" r="11" fill="${color}"/>
      <circle cx="${cx - 3}" cy="${cy - r - 1}" r="3" fill="#ffffff" opacity="0.28"/>${cap}`;
  } else if (style === 'swept') {
    front = `<path d="M${cx - r + 4} ${brim}
      C${cx - r - 4} ${cy - r - 14} ${cx + r + 16} ${cy - r - 8} ${cx + r + 1} ${brim + 2}
      C${cx + r - 10} ${brim - 8} ${cx - r + 10} ${brim - 4} ${cx - r + 4} ${brim}Z" fill="${color}"/>${cap}`;
  }
  return { back, front };
}

function faceMarkup(cx, cy) {
  return `
    <ellipse cx="${cx - 9}" cy="${cy}" rx="3.1" ry="3.5" fill="${PALETTE.walnut}"/>
    <ellipse cx="${cx + 9}" cy="${cy}" rx="3.1" ry="3.5" fill="${PALETTE.walnut}"/>
    <circle cx="${cx - 8}" cy="${cy - 1.3}" r="1.05" fill="#ffffff"/>
    <circle cx="${cx + 10}" cy="${cy - 1.3}" r="1.05" fill="#ffffff"/>
    <path d="M${cx - 7} ${cy + 9} Q${cx} ${cy + 15} ${cx + 7} ${cy + 9}" fill="none" stroke="${PALETTE.walnut}" stroke-width="1.7" stroke-linecap="round"/>
    <ellipse cx="${cx - 16}" cy="${cy + 6}" rx="4.5" ry="2.6" fill="${PALETTE.clay}" opacity="0.4"/>
    <ellipse cx="${cx + 16}" cy="${cy + 6}" rx="4.5" ry="2.6" fill="${PALETTE.clay}" opacity="0.4"/>`;
}

/**
 * One person from the cast, as a painted wooden doll.
 * Grown-ups are a head taller. `id` must be unique if several copies share a page.
 */
export function portrait(who, { id, label } = {}) {
  const person = CAST[who] || null;
  const name = person?.name || 'Friend';
  const grown = Boolean(person?.grownUp);
  const cloth = CLOTH[who] || PALETTE.oak;
  const hairColor = person?.hair || PALETTE.oak;
  const style = person?.style || 'short';
  const svgId = id || `doll-${who || 'friend'}`;
  const headR = grown ? 24 : 28;
  const headY = grown ? 58 : 70;
  const bodyY = grown ? 86 : 102;
  const bodyH = grown ? 104 : 84;
  const bodyW = grown ? 78 : 68;
  const cx = 80;
  const locks = hairMarkup(style, hairColor, cx, headY, headR);
  const body = `
    <ellipse cx="${cx}" cy="196" rx="${grown ? 48 : 42}" ry="8" fill="${PALETTE.walnut}" opacity="0.18"/>
    <g filter="url(#${esc(svgId)}-shadow)">
      ${locks.back}
      <rect x="${cx - bodyW / 2}" y="${bodyY}" width="${bodyW}" height="${bodyH}" rx="${bodyW / 2}" fill="${cloth}"/>
      <rect x="${cx - bodyW / 2}" y="${bodyY}" width="${bodyW}" height="${bodyH}" rx="${bodyW / 2}" fill="url(#${esc(svgId)}-grain)"/>
      <rect x="${cx - bodyW * 0.22}" y="${bodyY + 10}" width="${bodyW * 0.28}" height="8" rx="4" fill="#ffffff" opacity="0.28"/>
      <circle cx="${cx}" cy="${headY}" r="${headR}" fill="${PALETTE.skin}"/>
      <ellipse cx="${cx - headR * 0.28}" cy="${headY - headR * 0.32}" rx="${headR * 0.22}" ry="${headR * 0.14}" fill="#ffffff" opacity="0.4"/>
      ${locks.front}
      ${faceMarkup(cx, headY + 2)}
    </g>`;
  return svgDocument(body, { width: 160, height: 210, label: label || name, id: svgId });
}

/** Audrey, Mia, Daddy, Mommy, and Luke, each as a portrait string. */
export function featuredCast(options = {}) {
  return FEATURED.map((id) => ({
    id,
    name: CAST[id].name,
    svg: portrait(id, { ...options, id: options.id ? `${options.id}-${id}` : `doll-${id}` }),
  }));
}
