import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const VOICE = path.resolve(import.meta.dirname, '../src/voice');

function staticImports(file) {
  const source = fs.readFileSync(file, 'utf8');
  return [...source.matchAll(/^\s*(?:import|export)\s[^;]*?from\s+'([^']+)'/gm)].map((m) => m[1]);
}

function graph(entry) {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const spec of staticImports(file)) visit(path.resolve(path.dirname(file), spec));
  };
  visit(entry);
  return [...seen];
}

test('importing the voice at boot touches no browser API and starts no timer', async () => {
  const touched = [];
  const names = ['window', 'document', 'localStorage', 'sessionStorage', 'speechSynthesis', 'SpeechSynthesisUtterance',
    'Worker', 'caches', 'AudioContext', 'webkitAudioContext', 'indexedDB', 'location', 'crossOriginIsolated'];
  for (const name of names) {
    Object.defineProperty(globalThis, name, {
      configurable: true,
      get() {
        touched.push(name);
        return undefined;
      },
    });
  }
  const wrapped = {};
  for (const name of ['setTimeout', 'setInterval', 'queueMicrotask', 'fetch', 'requestAnimationFrame']) {
    wrapped[name] = globalThis[name];
    globalThis[name] = (...args) => {
      touched.push(name);
      return wrapped[name]?.(...args);
    };
  }
  try {
    const voice = await import('../src/voice/index.js');
    assert.equal(typeof voice.createVoice, 'function');
    assert.match(voice.VOICE_CREDIT, /made by a computer/);
    assert.ok(voice.SPEAKERS.includes('narrator'));
  } finally {
    for (const name of names) delete globalThis[name];
    for (const [name, fn] of Object.entries(wrapped)) {
      if (fn) globalThis[name] = fn;
      else delete globalThis[name];
    }
  }
  assert.deepEqual(touched, []);
});

test('the boot entry stays tiny: the engine, worker, model code and clip store load later', () => {
  const files = graph(path.join(VOICE, 'index.js')).map((f) => path.relative(VOICE, f)).sort();
  assert.deepEqual(files, ['index.js', 'speakers.js', 'system.js']);
  const bytes = files.reduce((sum, f) => sum + fs.statSync(path.join(VOICE, f)).size, 0);
  assert.ok(bytes < 16 * 1024, `${bytes} bytes`);
  const source = fs.readFileSync(path.join(VOICE, 'index.js'), 'utf8');
  assert.match(source, /import\('\.\/engine\.js'\)/, 'the engine is a dynamic import');
});

test('the worker is created with the pattern Vite bundles, and loads ORT from /voice/', () => {
  const engine = fs.readFileSync(path.join(VOICE, 'engine.js'), 'utf8');
  assert.match(engine, /new Worker\(new URL\('\.\/worker\.js', import\.meta\.url\), \{ type: 'module' \}\)/);
  const worker = fs.readFileSync(path.join(VOICE, 'worker.js'), 'utf8');
  assert.match(worker, /import\(\/\* @vite-ignore \*\//);
  assert.doesNotMatch(worker, /jsep/i);
});

test('no game folder imports voice internals, only the entry', () => {
  const games = path.resolve(import.meta.dirname, '../src/games');
  for (const file of fs.readdirSync(games, { recursive: true })) {
    if (!String(file).endsWith('.js')) continue;
    const source = fs.readFileSync(path.join(games, String(file)), 'utf8');
    for (const match of source.matchAll(/from\s+'([^']*\/voice\/[^']*)'/g)) {
      assert.match(match[1], /\/voice\/index\.js$/, `${file} imports ${match[1]}`);
    }
  }
});
