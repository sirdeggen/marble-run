// Made clips: a small in-memory LRU for playing inside a tap, and a capped Cache Storage store
// so lines made once are ready on the next visit without loading the model. No side effects.
import { CLIP_CACHE, MODEL_ID } from './model.js';
import { fromInt16, toInt16 } from './pcm.js';
import { PIPELINE, clipUrl } from './text.js';

export const MEMORY_BYTES = 24 * 1024 * 1024;
export const STORE_BYTES = 60 * 1024 * 1024;
export const STORE_LOW_BYTES = 48 * 1024 * 1024;
const INDEX_URL = '/voice-clips/index.json';

const sizeOf = (clip) => clip.samples.byteLength;

/** Least recently used first out, by bytes of float samples. */
export function createMemoryClips({ maxBytes = MEMORY_BYTES } = {}) {
  const map = new Map();
  let bytes = 0;
  return {
    has(key) {
      return map.has(key);
    },
    get(key) {
      const clip = map.get(key);
      if (!clip) return null;
      map.delete(key);
      map.set(key, clip);
      return clip;
    },
    set(key, clip) {
      if (map.has(key)) bytes -= sizeOf(map.get(key));
      map.delete(key);
      map.set(key, clip);
      bytes += sizeOf(clip);
      while (bytes > maxBytes && map.size > 1) {
        const [oldKey, oldClip] = map.entries().next().value;
        map.delete(oldKey);
        bytes -= sizeOf(oldClip);
      }
    },
    clear() {
      map.clear();
      bytes = 0;
    },
    get bytes() {
      return bytes;
    },
    get size() {
      return map.size;
    },
  };
}

/**
 * Clips as 16-bit PCM in Cache Storage, under made-up /voice-clips/ URLs that never reach the
 * network. An index entry keeps sizes and last use; past maxBytes the least recently used go
 * until the store is under lowBytes. Clips of another model or pipeline version are removed at start.
 */
export function createClipStore({
  caches = null,
  name = CLIP_CACHE,
  model = MODEL_ID,
  maxBytes = STORE_BYTES,
  lowBytes = STORE_LOW_BYTES,
  now = () => Date.now(),
  setTimer = (fn, ms) => setTimeout(fn, ms),
} = {}) {
  const index = new Map();
  let total = 0;
  let opened = null;
  let ready = null;
  let saveTimer = null;

  const open = () => {
    if (!opened) {
      opened = Promise.resolve()
        .then(() => (caches ? caches.open(name) : null))
        .catch(() => null);
    }
    return opened;
  };

  function saveSoon() {
    if (saveTimer) return;
    saveTimer = setTimer(async () => {
      saveTimer = null;
      const cache = await open();
      if (!cache) return;
      const body = JSON.stringify(Object.fromEntries(index));
      await cache.put(INDEX_URL, new Response(body, { headers: { 'content-type': 'application/json' } })).catch(() => {});
    }, 1500);
  }

  async function evict() {
    if (total <= maxBytes) return;
    const cache = await open();
    const oldest = [...index.entries()].sort((a, b) => a[1].used - b[1].used);
    for (const [url, entry] of oldest) {
      if (total <= lowBytes) break;
      index.delete(url);
      total -= entry.bytes;
      await cache?.delete(url).catch(() => {});
    }
    saveSoon();
  }

  return {
    /** Read the index. Safe to call more than once; later calls wait for the first. */
    init() {
      if (!ready) {
        ready = (async () => {
          const cache = await open();
          if (!cache) return;
          let saved = {};
          try {
            const res = await cache.match(INDEX_URL);
            if (res) saved = (await res.json()) || {};
          } catch {
            saved = {};
          }
          const prefix = `/voice-clips/${model}/${PIPELINE}/`;
          for (const request of await cache.keys()) {
            const path = new URL(request.url).pathname;
            if (path === INDEX_URL) continue;
            let entry = saved[path];
            if (path.startsWith(prefix) && !entry) {
              // Saved just before the page closed, ahead of the index: its size is in a header.
              const res = await cache.match(request).catch(() => null);
              const bytes = Number(res?.headers.get('x-bytes'));
              if (bytes > 0) entry = { bytes, used: 0 };
            }
            if (!path.startsWith(prefix) || !entry || !(entry.bytes > 0)) {
              await cache.delete(request).catch(() => {});
              continue;
            }
            index.set(path, { bytes: entry.bytes, used: Number(entry.used) || 0 });
            total += entry.bytes;
          }
          await evict();
        })().catch(() => {});
      }
      return ready;
    },
    /** Known to be stored (after init). Synchronous, for the decision inside a tap. */
    has(key) {
      return index.has(clipUrl(key));
    },
    async read(key) {
      const url = clipUrl(key);
      if (!index.has(url)) return null;
      try {
        const cache = await open();
        const res = await cache?.match(url);
        if (!res || res.headers.get('x-clip-key') !== encodeURIComponent(key)) throw new Error('missing');
        const samples = fromInt16(await res.arrayBuffer());
        const sampleRate = Number(res.headers.get('x-sample-rate')) || 44100;
        index.get(url).used = now();
        saveSoon();
        return { samples, sampleRate };
      } catch {
        const entry = index.get(url);
        if (entry) total -= entry.bytes;
        index.delete(url);
        saveSoon();
        return null;
      }
    },
    async write(key, clip) {
      const cache = await open();
      if (!cache) return false;
      const url = clipUrl(key);
      const body = toInt16(clip.samples);
      try {
        await cache.put(url, new Response(body.buffer, {
          headers: {
            'content-type': 'application/octet-stream',
            'x-sample-rate': String(clip.sampleRate),
            'x-bytes': String(body.byteLength),
            'x-clip-key': encodeURIComponent(key),
          },
        }));
      } catch {
        return false;
      }
      const old = index.get(url);
      if (old) total -= old.bytes;
      index.set(url, { bytes: body.byteLength, used: now() });
      total += body.byteLength;
      saveSoon();
      await evict();
      return true;
    },
    get bytes() {
      return total;
    },
    get size() {
      return index.size;
    },
  };
}
