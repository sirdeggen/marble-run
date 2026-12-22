import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// An optional folder argument stamps another build (used for test builds).
const dist = path.resolve(process.argv[2] || path.join(import.meta.dirname, '../dist'));
const swPath = path.join(dist, 'sw.js');
const assetsDir = path.join(dist, 'assets');
const assets = fs.readdirSync(assetsDir).sort().map((file) => `/assets/${file}`);
const sw = fs.readFileSync(swPath, 'utf8');
for (const marker of ['/* ASSETS */', "/* VERSION */ 'dev'"]) {
  if (!sw.includes(marker)) throw new Error(`dist/sw.js is missing the ${marker} marker`);
}

// The version changes whenever any shipped app file changes. The voice model and runtime under
// /voice/ are left out: their folders are versioned, the service worker keeps them in their own
// cache, and they are never part of the precache below.
const voiceDir = path.join(dist, 'voice');
const hash = crypto.createHash('sha256');
function addDir(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    if (full === voiceDir) continue;
    if (entry.isDirectory()) addDir(full);
    else if (full !== swPath) {
      hash.update(path.relative(dist, full));
      hash.update(fs.readFileSync(full));
    }
  }
}
addDir(dist);
const version = hash.digest('hex').slice(0, 12);

const stamped = sw
  .replace('/* ASSETS */', assets.map((url) => `'${url}'`).join(',\n  '))
  .replace("/* VERSION */ 'dev'", `'${version}'`);
fs.writeFileSync(swPath, stamped);
console.log(`sw ${version} precached`, assets.join(', '));
