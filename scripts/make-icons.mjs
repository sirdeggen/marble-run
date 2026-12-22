import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const root = path.resolve(import.meta.dirname, '..');

function create(w, h) {
  return { w, h, data: new Uint8ClampedArray(w * h * 4) };
}

// The icon: one refractive dewdrop hanging from the tip of a lit emerald leaf, on a lime-to-teal glow.
// Drawn by evaluating the picture at every sample (3 x 3 per pixel), with the small rasteriser above only
// used for its pixel store: there is no image library in this repo.
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => { const x = clamp01(t); return x * x * (3 - 2 * x); };
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const GLOW = hex('#1FA56B');
const ABYSS = hex('#06242A');
const LEAF_DEEP = hex('#0C4B3E');
const LEAF_MID = hex('#1B8F5E');
const LEAF_LIT = hex('#9BE060');
const BASE = [0.06, 0.8];
const TIP = [0.68, 0.3];
const DROP = { x: 0.68, y: 0.55, r: 0.17 };

function leafAt(x, y) {
  const ax = TIP[0] - BASE[0];
  const ay = TIP[1] - BASE[1];
  const len = Math.hypot(ax, ay);
  const ux = ax / len;
  const uy = ay / len;
  const dx = x - BASE[0];
  const dy = y - BASE[1];
  const t = (dx * ux + dy * uy) / len;
  const d = -dx * uy + dy * ux; // perpendicular, positive on the right of the axis
  if (t < 0 || t > 1) return null;
  const w = 0.215 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.85)), 0.85);
  if (Math.abs(d) > w) return null;
  const side = d / w; // -1 (lit edge, up and left) .. 1
  let c = side < 0 ? mixc(LEAF_MID, LEAF_LIT, smooth(-side * 1.1)) : mixc(LEAF_MID, LEAF_DEEP, smooth(side * 1.1));
  // light through the leaf near the lit edge, midrib and veins
  c = mixc(c, [225, 255, 150], 0.35 * smooth(1 - Math.abs(side + 0.55) * 2.2) * (1 - t * 0.4));
  if (Math.abs(d) < 0.006) c = mixc(c, [225, 255, 150], 0.7);
  const vein = Math.abs(((t * 9 + Math.abs(side) * 1.4) % 1) - 0.5);
  if (vein < 0.035 && Math.abs(side) > 0.08) c = mixc(c, [225, 255, 150], 0.28);
  if (Math.abs(Math.abs(side) - 1) < 0.05) c = mixc(c, [0, 40, 30], 0.5);
  return c;
}

function background(x, y) {
  const r = Math.hypot(x - 0.5, y - 0.46) / 0.72;
  let c = mixc(GLOW, ABYSS, smooth(r));
  const l = leafAt(x, y);
  if (l) c = l;
  // a soft sun spark at the top right
  const sp = Math.hypot(x - 0.8, y - 0.16);
  c = mixc(c, [255, 233, 160], 0.28 * Math.max(0, 1 - sp / 0.2) ** 2);
  return c;
}

function sample(x, y) {
  let c = background(x, y);
  const dx = x - DROP.x;
  const dy = y - DROP.y;
  const d = Math.hypot(dx, dy);
  // the thin neck joining the tip to the drop
  if (Math.abs(dx) < 0.02 * (1 + (y - TIP[1]) * 0.5) && y > TIP[1] - 0.01 && y < DROP.y - DROP.r * 0.6) c = mixc(c, [191, 243, 238], 0.7);
  if (d <= DROP.r) {
    // refraction: the world upside down, squeezed into the drop
    const k = 1.55;
    let r = background(DROP.x + dx * k, DROP.y - dy * k);
    r = mixc(r, [120, 230, 230], 0.18);
    r = mixc(r, [10, 60, 70], 0.55 * smooth((d / DROP.r - 0.75) * 4));
    // caustic glow low in the drop
    const cd = Math.hypot(dx - 0.15 * DROP.r, dy - 0.55 * DROP.r) / (0.55 * DROP.r);
    r = mixc(r, [255, 255, 220], 0.85 * Math.max(0, 1 - cd) ** 1.5);
    // rim
    if (d > DROP.r * 0.93) r = mixc(r, [205, 250, 245], 0.9);
    // specular
    const sx = (dx + 0.35 * DROP.r) / (0.28 * DROP.r);
    const sy = (dy + 0.4 * DROP.r) / (0.14 * DROP.r);
    const ca = Math.cos(-0.7);
    const sa = Math.sin(-0.7);
    const ex = sx * ca - sy * sa;
    const ey = sx * sa + sy * ca;
    if (ex * ex + ey * ey < 1) r = [255, 255, 255];
    if (Math.hypot(dx - 0.4 * DROP.r, dy - 0.2 * DROP.r) < 0.07 * DROP.r) r = [255, 255, 255];
    c = r;
  } else if (d < DROP.r * 1.12) {
    // a soft contact shadow under the drop
    c = mixc(c, [0, 30, 25], 0.25 * (1 - (d - DROP.r) / (DROP.r * 0.12)) * (dy > 0 ? 1 : 0.3));
  }
  return c;
}

function render(size, maskable) {
  const img = create(size, size);
  // the picture sits inside the inner 80 per cent circle for the maskable safe zone
  const scale = maskable ? 0.78 : 1;
  const off = (1 - scale) / 2;
  const SS = 3;
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      let r = 0; let g = 0; let b = 0;
      for (let j = 0; j < SS; j += 1) {
        for (let i = 0; i < SS; i += 1) {
          const nx = (px + (i + 0.5) / SS) / size;
          const ny = (py + (j + 0.5) / SS) / size;
          const c = maskable
            ? (Math.abs(nx - 0.5) < 0.5 && Math.abs(ny - 0.5) < 0.5 ? (nx > off && nx < 1 - off && ny > off && ny < 1 - off ? sample((nx - off) / scale, (ny - off) / scale) : background(0.5 + (nx - 0.5) * 1.6, 0.46 + (ny - 0.5) * 1.6)) : ABYSS)
            : sample(nx, ny);
          r += c[0]; g += c[1]; b += c[2];
        }
      }
      const n = SS * SS;
      const i4 = (py * size + px) * 4;
      img.data[i4] = r / n; img.data[i4 + 1] = g / n; img.data[i4 + 2] = b / n; img.data[i4 + 3] = 255;
    }
  }
  return img;
}

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const name = Buffer.from(type);
  const body = Buffer.concat([name, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, name, data, crc]);
}

function encodePNG(img) {
  const stride = img.w * 4 + 1;
  const raw = Buffer.alloc(stride * img.h);
  for (let y = 0; y < img.h; y += 1) {
    raw[y * stride] = 0;
    Buffer.from(img.data.buffer, img.data.byteOffset + y * img.w * 4, img.w * 4).copy(raw, y * stride + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(img.w, 0);
  ihdr.writeUInt32BE(img.h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const outputs = [
  ['public/apple-touch-icon.png', 180, false],
  ['public/icons/icon-192.png', 192, false],
  ['public/icons/icon-512.png', 512, false],
  ['public/icons/icon-maskable-512.png', 512, true],
];

for (const [file, size, maskable] of outputs) {
  const png = encodePNG(render(size, maskable));
  const dest = path.join(root, file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, png);
  console.log(file, png.length);
}
