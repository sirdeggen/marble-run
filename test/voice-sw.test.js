import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { CLIP_CACHE, VOICE_CACHE } from '../src/voice/model.js';
import { fakeCaches } from './voice-fakes.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const SOURCE = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');

function loadWorker(source = SOURCE) {
  const handlers = {};
  const caches = fakeCaches();
  const network = [];
  const answers = new Map();
  const self = {
    location: { origin: 'https://sparkle.example' },
    addEventListener: (type, fn) => {
      handlers[type] = fn;
    },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  };
  const fetch = async (request) => {
    const url = typeof request === 'string' ? request : request.url;
    network.push(new URL(url, self.location.origin).pathname);
    const answer = answers.get(new URL(url, self.location.origin).pathname);
    if (answer) return answer();
    return new Response('ok', { status: 200, headers: { 'content-type': 'text/plain' } });
  };
  const context = vm.createContext({ self, caches, fetch, Response, Headers, Request, URL, console });
  vm.runInContext(source, context);
  async function dispatch(type, extra = {}) {
    const waits = [];
    let response = null;
    const event = { ...extra, waitUntil: (p) => waits.push(p), respondWith: (p) => { response = p; } };
    handlers[type](event);
    const result = response ? await response : null;
    await Promise.all(waits);
    return { result, responded: response !== null };
  }
  const get = (pathname, mode = 'no-cors') => dispatch('fetch', { request: { method: 'GET', url: `https://sparkle.example${pathname}`, mode } });
  return { handlers, caches, network, answers, dispatch, get };
}

test('the precache lists never include the voice files', () => {
  const required = SOURCE.slice(SOURCE.indexOf('const REQUIRED'), SOURCE.indexOf('const OPTIONAL'));
  const optional = SOURCE.slice(SOURCE.indexOf('const OPTIONAL'), SOURCE.indexOf("self.addEventListener('install'"));
  assert.doesNotMatch(required + optional, /\/voice/);
});

test('/voice/ files are cache-first from their own cache, never the per-version cache', async () => {
  const sw = loadWorker();
  sw.answers.set('/voice/supertonic-3-v1/tts.json', () => new Response('{"ae":{}}', { status: 200, headers: { 'content-type': 'application/json' } }));
  const first = await sw.get('/voice/supertonic-3-v1/tts.json');
  assert.equal(first.result.headers.get('x-sparkle-voice'), 'network');
  assert.equal(await first.result.text(), '{"ae":{}}');
  assert.deepEqual(sw.network, ['/voice/supertonic-3-v1/tts.json']);
  assert.ok(sw.caches.stores.get(VOICE_CACHE).has('/voice/supertonic-3-v1/tts.json'));
  for (const [name, store] of sw.caches.stores) {
    if (name !== VOICE_CACHE) assert.equal(store.has('/voice/supertonic-3-v1/tts.json'), false, name);
  }
  const second = await sw.get('/voice/supertonic-3-v1/tts.json');
  assert.equal(second.result.headers.get('x-sparkle-voice'), 'cache');
  assert.equal(await second.result.text(), '{"ae":{}}');
  assert.equal(sw.network.length, 1, 'offline-ready: no second download');
});

test('a missing voice file, or a web page in its place, is not saved', async () => {
  const sw = loadWorker();
  sw.answers.set('/voice/gone.onnx', () => new Response('nope', { status: 404 }));
  sw.answers.set('/voice/spa.onnx', () => new Response('<!doctype html>', { status: 200, headers: { 'content-type': 'text/html' } }));
  assert.equal((await sw.get('/voice/gone.onnx')).result.status, 404);
  assert.equal((await sw.get('/voice/spa.onnx')).result.headers.get('x-sparkle-voice'), null);
  const store = sw.caches.stores.get(VOICE_CACHE);
  assert.equal(store?.size ?? 0, 0);
});

test('a runtime script is saved only when it comes as JavaScript', async () => {
  const sw = loadWorker();
  const lfs = 'version https://git-lfs.github.com/spec/v1\n';
  sw.answers.set('/voice/ort-1.30.0/ort.wasm.min.mjs', () => new Response(lfs, { status: 200, headers: { 'content-type': 'application/octet-stream' } }));
  await sw.get('/voice/ort-1.30.0/ort.wasm.min.mjs');
  assert.equal(sw.caches.stores.get(VOICE_CACHE)?.size ?? 0, 0, 'the pointer is not kept');
  sw.answers.set('/voice/ort-1.30.0/ort.wasm.min.mjs', () => new Response('export {};', { status: 200, headers: { 'content-type': 'text/javascript; charset=utf-8' } }));
  const good = await sw.get('/voice/ort-1.30.0/ort.wasm.min.mjs');
  assert.equal(good.result.headers.get('x-sparkle-voice'), 'network');
  assert.ok(sw.caches.stores.get(VOICE_CACHE).has('/voice/ort-1.30.0/ort.wasm.min.mjs'));
  assert.equal(sw.network.length, 2, 'the next visit fetched it again');
});

test('clip keys are left alone, and app files still use the per-version cache', async () => {
  const sw = loadWorker();
  const clip = await sw.get('/voice-clips/supertonic-3-v1/p1/F2-0.90/abc.pcm');
  assert.equal(clip.responded, false);
  await sw.get('/assets/game-1234.js');
  assert.ok(sw.caches.stores.get('sparkle-games-dev').has('/assets/game-1234.js'));
  assert.equal(sw.caches.stores.has(VOICE_CACHE), false);
});

test('activate deletes old app caches but keeps the voice caches', async () => {
  const sw = loadWorker();
  for (const name of ['sparkle-games-old123', 'sparkle-games-dev', VOICE_CACHE, CLIP_CACHE, 'something-else']) await sw.caches.open(name);
  await sw.dispatch('activate');
  assert.deepEqual((await sw.caches.keys()).sort(), ['sparkle-games-dev', VOICE_CACHE, CLIP_CACHE].sort());
});

test('the build stamp precaches only /assets and ignores the voice folder for the version', () => {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'sparkle-dist-'));
  fs.mkdirSync(path.join(dist, 'assets'));
  fs.mkdirSync(path.join(dist, 'voice/supertonic-3-v1'), { recursive: true });
  fs.writeFileSync(path.join(dist, 'assets/index-abc.js'), 'console.log(1)');
  fs.writeFileSync(path.join(dist, 'index.html'), '<html></html>');
  fs.writeFileSync(path.join(dist, 'voice/supertonic-3-v1/model.onnx'), 'weights-1');
  const stamp = () => {
    fs.copyFileSync(path.join(ROOT, 'public/sw.js'), path.join(dist, 'sw.js'));
    execFileSync(process.execPath, [path.join(ROOT, 'scripts/stamp-sw.mjs'), dist]);
    return fs.readFileSync(path.join(dist, 'sw.js'), 'utf8');
  };
  const first = stamp();
  assert.match(first, /'\/assets\/index-abc\.js'/);
  assert.doesNotMatch(first.slice(first.indexOf('const REQUIRED'), first.indexOf('const OPTIONAL')), /\/voice/);
  fs.writeFileSync(path.join(dist, 'voice/supertonic-3-v1/model.onnx'), 'weights-2');
  const second = stamp();
  const version = (sw) => sw.match(/sparkle-games-\$\{'([0-9a-f]+)'\}/)[1];
  assert.equal(version(second), version(first));
  fs.writeFileSync(path.join(dist, 'assets/index-abc.js'), 'console.log(2)');
  assert.notEqual(version(stamp()), version(first));
  fs.rmSync(dist, { recursive: true, force: true });
});
