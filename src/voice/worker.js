// The voice worker: loads ONNX Runtime (plain WASM build) and the Supertonic 3 graphs from
// /voice/, then makes one clip per request. Every file is read through the 'sparkle-voice-v1'
// cache, so after one visit it all works offline even if no service worker controls this worker.
import { SupertonicTTS, styleFromBin } from './core.js';
import { MODEL_DATA, MODEL_FILES, ORT_FILES, PRESETS, VOICE_BYTES, VOICE_CACHE } from './model.js';
import { finishClip } from './pcm.js';

let tts = null;
let cache = null;
let modelBase = '';
let downloaded = 0;
const styles = new Map();

const post = (message, transfer) => self.postMessage(message, transfer || []);
const absolute = (base, file) => new URL(base + file, self.location.origin).href;

async function openCache() {
  try {
    return (await self.caches?.open(VOICE_CACHE)) || null;
  } catch {
    return null;
  }
}

function counted(response, part, total) {
  if (!response.body || typeof TransformStream !== 'function') return response.body;
  let loaded = 0;
  let told = 0;
  return response.body.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      loaded += chunk.byteLength;
      if (loaded - told > 1 << 20 || loaded === total) {
        told = loaded;
        post({ type: 'progress', stage: 'download', part, loaded, total });
      }
      controller.enqueue(chunk);
    },
  }));
}

/** A file's bytes: from the cache, else from the network into the cache. Checks the size. */
async function readFile(url, bytes, part) {
  if (cache) {
    const hit = await cache.match(url, { ignoreVary: true }).catch(() => null);
    if (hit) {
      const buffer = await hit.arrayBuffer();
      if (buffer.byteLength === bytes) return buffer;
      await cache.delete(url).catch(() => {});
    }
  }
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${part}: HTTP ${response.status}`);
  const type = response.headers.get('content-type') || '';
  // A dev server answers a missing file with the app page; a Git LFS pointer is a tiny text file.
  if (type.includes('text/html')) throw new Error(`${part}: got a web page instead of the file`);
  const body = counted(response, part, bytes);
  let buffer;
  if (cache && !response.headers.has('x-sparkle-voice')) {
    // Stream to disk first, then read once: the file is never in memory twice.
    await cache.put(url, new Response(body, { headers: { 'content-type': type || 'application/octet-stream' } }));
    const stored = await cache.match(url, { ignoreVary: true });
    buffer = await stored.arrayBuffer();
  } else {
    buffer = await new Response(body).arrayBuffer();
  }
  if (buffer.byteLength !== bytes) {
    await cache?.delete(url).catch(() => {});
    throw new Error(`${part}: ${buffer.byteLength} bytes, expected ${bytes}`);
  }
  // The service worker marks what it answered from its cache.
  if (response.headers.get('x-sparkle-voice') !== 'cache') downloaded += bytes;
  return buffer;
}

// A failed download says nothing about whether this iPad can run the model; the engine only
// counts failures while starting the runtime or the graphs.
class DownloadError extends Error {}

// A download can break for passing reasons: Chromium cuts a worker's download when the service
// worker takes over on the first visit, and wifi drops. Files already saved are kept, so a
// retry only fetches what is missing.
async function download(url, bytes, part, tries = 3) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await readFile(url, bytes, part);
    } catch (error) {
      const permanent = /HTTP 40[0-9]|web page/.test(String(error?.message));
      if (permanent || attempt >= tries) throw new DownloadError(String(error?.message || error));
      post({ type: 'progress', stage: 'download', part, retry: attempt });
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }
}

async function init({ threads = 1, modelBase: base, ortBase }) {
  const started = performance.now();
  try {
    if (typeof WebAssembly !== 'object') throw new Error('no WebAssembly');
    post({ type: 'progress', stage: 'download', part: 'start' });
    modelBase = base;
    cache = await openCache();
    const moduleUrl = absolute(ortBase, ORT_FILES.module.file);
    const loaderUrl = absolute(ortBase, ORT_FILES.loader.file);
    // The two scripts are imported, not read, so check their size first like every other file:
    // a bad copy (an LFS pointer, a proxy's error page) is thrown out instead of kept for good.
    await download(moduleUrl, ORT_FILES.module.bytes, 'runtime script');
    await download(loaderUrl, ORT_FILES.loader.bytes, 'runtime loader');
    let ort;
    try {
      ort = await import(/* @vite-ignore */ moduleUrl);
    } catch (error) {
      // Right size but still unusable (served as the wrong type): fetch both again next visit.
      await cache?.delete(moduleUrl).catch(() => {});
      await cache?.delete(loaderUrl).catch(() => {});
      throw new DownloadError(`runtime script: ${error?.message || error}`);
    }
    ort.env.logLevel = 'error';
    ort.env.wasm.numThreads = threads;
    ort.env.wasm.proxy = false;
    ort.env.wasm.wasmPaths = { mjs: loaderUrl };
    ort.env.wasm.wasmBinary = await download(absolute(ortBase, ORT_FILES.wasm.file), ORT_FILES.wasm.bytes, 'runtime');
    const text = (buffer) => new TextDecoder().decode(buffer);
    const config = JSON.parse(text(await download(absolute(base, MODEL_DATA.config.file), MODEL_DATA.config.bytes, 'config')));
    const indexer = JSON.parse(text(await download(absolute(base, MODEL_DATA.indexer.file), MODEL_DATA.indexer.bytes, 'indexer')));
    // Every voice now (half a megabyte in all), so a speaker first heard offline still works.
    const voices = [];
    for (const voice of PRESETS) voices.push([voice, await download(absolute(base, `voices/${voice}.bin`), VOICE_BYTES, `voice ${voice}`)]);
    const sessions = [];
    for (const part of ['dp', 'enc', 'vest', 'voc']) {
      const { file, bytes } = MODEL_FILES[part];
      const data = new Uint8Array(await download(absolute(base, file), bytes, part));
      post({ type: 'progress', stage: 'init', part });
      sessions.push(await ort.InferenceSession.create(data, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }));
      post({ type: 'progress', stage: 'init', part, done: true });
    }
    ort.env.wasm.wasmBinary = undefined;
    tts = new SupertonicTTS(ort, config, indexer, sessions);
    for (const [voice, buffer] of voices) styles.set(voice, tts.style(styleFromBin(buffer)));
    post({ type: 'ready', ms: Math.round(performance.now() - started), threads: ort.env.wasm.numThreads, downloaded });
    forgetOldVersions([base, ortBase]);
  } catch (error) {
    post({ type: 'error', stage: error instanceof DownloadError ? 'download' : 'init', message: String(error?.message || error) });
  }
}

/** A new model or runtime lives in a new folder; once it works, the old folder's files go. */
async function forgetOldVersions(current) {
  try {
    for (const request of await cache?.keys() || []) {
      const path = new URL(request.url).pathname;
      if (path.startsWith('/voice/') && !current.some((base) => path.startsWith(base))) await cache.delete(request);
    }
  } catch {
    // Tidying is optional.
  }
}

async function styleFor(voice) {
  if (!styles.has(voice)) {
    const buffer = await download(absolute(modelBase, `voices/${voice}.bin`), VOICE_BYTES, `voice ${voice}`);
    styles.set(voice, tts.style(styleFromBin(buffer)));
  }
  return styles.get(voice);
}

async function synth({ id, text, voice, speed, seed, steps }) {
  const started = performance.now();
  try {
    if (!tts) throw new Error('model not ready');
    const style = await styleFor(voice);
    const made = await tts.synth(text, style, { speed, seed, steps });
    const samples = finishClip(made.wav, tts.sampleRate);
    post({ type: 'done', id, samples, sampleRate: tts.sampleRate, ms: Math.round(performance.now() - started) }, [samples.buffer]);
  } catch (error) {
    post({ type: 'error', id, message: String(error?.message || error) });
  }
}

self.onmessage = (event) => {
  const message = event.data || {};
  if (message.type === 'init') init(message);
  else if (message.type === 'synth') synth(message);
};
