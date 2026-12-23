import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CEILING, KNEE, MAX_SOURCES, MAX_TRIPS, WATCH_MS, ceilingCurve, clampSample, inspect, judge, scrubberSource, shape } from '../src/safety.js';
import { createAudio } from '../src/audio.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? walk(path) : [path];
});
const sources = walk(join(root, 'src')).filter((p) => p.endsWith('.js'));
const code = (path) => readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const WORST = [NaN, Infinity, -Infinity, 1e30, -1e30, Number.MAX_VALUE, 1e9, 5, 1.0001, 0.9999, 0.5, 0.35, 0.1, 0, -0.2, -3, Number.MIN_VALUE];

test('no microphone, recording or capture API exists in any game file', () => {
  const bad = /getUserMedia|SpeechRecognition|MediaRecorder|createMediaStreamSource|createMediaStreamDestination|mediaDevices|enumerateDevices|createMediaElementSource|captureStream|getDisplayMedia/;
  const files = [...sources, join(root, 'index.html')].filter(existsSync);
  for (const file of files) assert.doesNotMatch(code(file), bad, `${file} uses a capture API`);
});

test('the speakers are reached from src/safety.js only, and one context is made, in src/audio.js', () => {
  for (const file of sources) {
    const text = code(file);
    const name = file.slice(root.length);
    if (!name.endsWith('src/safety.js')) assert.doesNotMatch(text, /\.destination\b/, `${name} connects to the destination`);
    if (!name.endsWith('src/audio.js') && !name.endsWith('src/safety-check.js')) assert.doesNotMatch(text, /new (webkit)?AudioContext\b/i, `${name} makes its own context`);
  }
});

test('the page denies the microphone and camera by header', () => {
  const config = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
  const values = config.headers.flatMap((h) => h.headers).filter((h) => h.key.toLowerCase() === 'permissions-policy').map((h) => h.value);
  assert.ok(values.length, 'Permissions-Policy header is missing');
  assert.match(values.join(','), /microphone=\(\)/);
  assert.match(values.join(','), /camera=\(\)/);
  assert.ok(config.headers.some((h) => h.source === '/(.*)' && h.headers.some((x) => x.key.toLowerCase() === 'permissions-policy')), 'the header must cover every path');
});

test('the soft clip never passes the ceiling, whatever comes in, and is a straight line below the knee', () => {
  for (const x of WORST) {
    const y = shape(x);
    assert.ok(Number.isFinite(y) && Math.abs(y) <= CEILING, `shape(${x}) = ${y}`);
  }
  for (let x = -KNEE; x <= KNEE; x += 0.01) assert.equal(shape(x), x);
  for (let x = -2; x < 2; x += 0.001) assert.ok(shape(x + 0.001) >= shape(x), 'monotone');
});

test('the curve of the shaper node stays within the ceiling at every point and at both ends', () => {
  const curve = ceilingCurve();
  assert.ok(curve.length >= 1025);
  for (const v of curve) assert.ok(Math.abs(v) <= CEILING);
  assert.ok(curve[curve.length - 1] > 0.95 * CEILING, 'the ends reach almost to the ceiling');
  assert.ok(Math.abs(curve[0] + curve[curve.length - 1]) < 1e-6, 'the curve is symmetric');
});

test('the hard clamp turns NaN into silence and holds every other value at the ceiling', () => {
  for (const x of WORST) {
    const y = clampSample(x, CEILING);
    assert.ok(Number.isFinite(y) && Math.abs(y) <= CEILING, `clampSample(${x}) = ${y}`);
  }
  assert.equal(clampSample(NaN, CEILING), 0);
  assert.equal(clampSample(Infinity, CEILING), CEILING);
  assert.equal(clampSample(-1e30, CEILING), -CEILING);
  assert.equal(clampSample(0.25, CEILING), 0.25);
});

test('the worklet source runs the same clamp that is tested here', () => {
  const text = scrubberSource();
  assert.match(text, /registerProcessor\('sparkle-ceiling'/);
  const fn = new Function(`${text.slice(0, text.indexOf('class SparkleCeiling'))}\nreturn clampSample;`)();
  for (const x of WORST) assert.equal(Object.is(fn(x, CEILING), clampSample(x, CEILING)), true);
  assert.ok(text.includes(`, ${CEILING})`), 'the ceiling is written into the worklet');
});

test('inspect counts non-finite samples and measures the rest', () => {
  const r = inspect(Float32Array.from([0.5, -0.25, NaN, Infinity, 0]));
  assert.equal(r.bad, 2);
  assert.equal(r.peak, 0.5);
  assert.ok(Math.abs(r.rms - Math.sqrt((0.25 + 0.0625) / 3)) < 1e-9);
});

test('the watchdog rule: NaN, a runaway and a stuck-loud signal all trip; a normal mix does not', () => {
  const calm = { peak: 0.2, rms: 0.05, bad: 0 };
  let memory = {};
  for (let i = 0; i < 50; i += 1) assert.equal(judge(memory, calm, calm), null);
  assert.equal(judge({}, { ...calm, bad: 3 }, calm), 'non-finite');
  assert.equal(judge({}, calm, { ...calm, bad: 1 }), 'non-finite');
  memory = {};
  assert.equal(judge(memory, { ...calm, peak: 30 }, calm), null, 'one reading is not enough');
  assert.equal(judge(memory, { ...calm, peak: 30 }, calm), 'runaway');
  memory = {};
  const loud = { peak: CEILING, rms: 0.45, bad: 0 };
  assert.equal(judge(memory, calm, loud), null);
  assert.equal(judge(memory, calm, loud), null);
  assert.equal(judge(memory, calm, loud), 'loud');
  memory = {};
  judge(memory, calm, loud);
  judge(memory, calm, loud);
  assert.equal(judge(memory, calm, calm), null, 'a short loud moment resets');
  assert.equal(judge(memory, calm, loud), null);
});

// A context of fakes that records every connection, so a test can walk the graph.
function graphContext() {
  const edges = [];
  const timers = [];
  const made = { sources: [], micCalls: 0 };
  let id = 0;
  const node = (kind, extra = {}) => {
    const n = { kind, id: (id += 1), connect(to) { edges.push([n, to]); return to; }, disconnect() {}, addEventListener() {}, ...extra };
    return n;
  };
  const param = (value = 0) => ({ value, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
  const listeners = {};
  const ctx = {
    state: 'running',
    currentTime: 0,
    sampleRate: 8000,
    closed: false,
    destination: node('destination'),
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    resume() { return Promise.resolve(); },
    close() { ctx.closed = true; ctx.state = 'closed'; return Promise.resolve(); },
    createMediaStreamSource() { made.micCalls += 1; return node('mic'); },
    createGain() { return node('gain', { gain: param(1) }); },
    createDynamicsCompressor() { return node('comp', { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }); },
    createWaveShaper() { return node('shaper', { curve: null }); },
    createAnalyser() { const a = node('analyser', { fftSize: 2048, data: null, getFloatTimeDomainData(buf) { buf.fill(0); if (a.data) buf.set(a.data.subarray(0, buf.length)); } }); return a; },
    createBuffer() { return { getChannelData: () => new Float32Array(8) }; },
    createBufferSource() { const n = node('source', { loop: false, started: 0, start() { n.started += 1; }, stop() {} }); made.sources.push(n); return n; },
    createOscillator() { const n = node('osc', { type: '', frequency: param(), started: 0, start() { n.started += 1; }, stop() {} }); made.sources.push(n); return n; },
    createBiquadFilter() { return node('biquad', { frequency: param(), Q: param() }); },
  };
  return { ctx, edges, timers, made, listeners };
}

function mixer(extra = {}) {
  const g = graphContext();
  const audio = createAudio({
    target: null,
    audioSession: null,
    AudioContext: function Fake() { return g.ctx; },
    setTimer: (fn, ms) => { g.timers.push({ fn, ms }); return g.timers.length; },
    clearTimer: () => {},
    ...extra,
  });
  return { g, audio };
}

function reaches(edges, from, to, without) {
  const seen = new Set([from]);
  const todo = [from];
  while (todo.length) {
    const here = todo.pop();
    if (here === to) return true;
    for (const [a, b] of edges) if (a === here && b !== without && !seen.has(b)) { seen.add(b); todo.push(b); }
  }
  return false;
}

test('every sound reaches the speakers only through the shaper, and nothing but the last stage touches the destination', () => {
  const { g, audio } = mixer();
  audio.unlockFromGesture();
  audio.pop();
  audio.chime();
  audio.play((ctx, dest) => { const s = ctx.createOscillator(); const x = ctx.createGain(); s.connect(x); x.connect(dest); s.start(); });
  const master = audio.output();
  const shaper = g.edges.map(([a, b]) => b).find((n) => n.kind === 'shaper');
  assert.ok(shaper, 'there is a shaper');
  assert.ok(reaches(g.edges, master, g.ctx.destination), 'the master reaches the speakers');
  assert.equal(reaches(g.edges, master, g.ctx.destination, shaper), false, 'no way around the shaper');
  for (const n of g.made.sources) assert.equal(reaches(g.edges, n, g.ctx.destination, shaper), false, 'a source reaches the speakers around the shaper');
  const into = g.edges.filter(([, b]) => b === g.ctx.destination).map(([a]) => a.kind);
  assert.deepEqual(into, ['analyser'], 'only the last meter feeds the speakers');
});

test('no microphone source is ever made by the mixer, and no capture node reaches the output', () => {
  const { g, audio } = mixer();
  audio.unlockFromGesture();
  audio.pop();
  audio.celebrate();
  assert.equal(g.made.micCalls, 0);
  assert.ok(!g.edges.some(([a]) => a.kind === 'mic'));
});

test('the master gain is conservative and a game cannot make more sources than the cap lets run', () => {
  const { g, audio } = mixer();
  audio.unlockFromGesture();
  const master = audio.output();
  assert.ok(master.gain.value > 0 && master.gain.value <= 0.6);
  audio.play((ctx) => { for (let i = 0; i < MAX_SOURCES * 3; i += 1) { const o = ctx.createOscillator(); o.start(); o.stop(); } });
  const running = g.made.sources.filter((n) => n.started > 0 && n.kind === 'osc').length;
  assert.ok(running <= MAX_SOURCES, `${running} oscillators started`);
  assert.ok(audio.safety.stats().dropped >= MAX_SOURCES, 'the extra ones were dropped');
});

test('a gain that is not a number cannot reach a node', () => {
  const { g, audio } = mixer();
  audio.unlockFromGesture();
  audio.tone({ freq: 440, dur: 0.1, gain: NaN });
  audio.tone({ freq: 440, dur: 0.1, gain: 1e9 });
  audio.whoosh(NaN);
  audio.whoosh(1e9);
  const gains = g.edges.map(([a]) => a).filter((n) => n.kind === 'gain').map((n) => n.gain.value);
  for (const v of gains) assert.ok(Number.isFinite(v) && v <= 1, `gain value ${v}`);
});

test('the watchdog closes a context that carries NaN, and the next tap gets a clean one', () => {
  const { g, audio } = mixer();
  audio.unlockFromGesture();
  const analysers = g.edges.map(([, b]) => b).filter((n) => n.kind === 'analyser');
  assert.ok(analysers.length >= 2);
  analysers[0].data = Float32Array.from([NaN, 0.1, 0.1]);
  const tick = g.timers.find((t) => t.ms === WATCH_MS);
  assert.ok(tick, 'the watchdog is scheduled');
  tick.fn();
  assert.equal(audio.safety.stats().trips, 1);
  assert.equal(audio.safety.stats().lastTrip, 'non-finite');
  assert.equal(audio.context(), null);
  g.timers.filter((t) => t.ms === 20).forEach((t) => t.fn());
  assert.equal(g.ctx.closed, true);
});

test(`after ${MAX_TRIPS} trips the page stays silent until it is reloaded`, () => {
  const g = graphContext();
  const audio = createAudio({ target: null, audioSession: null, AudioContext: function Fake() { g.ctx.state = 'running'; return g.ctx; }, setTimer: (fn, ms) => { g.timers.push({ fn, ms }); return g.timers.length; }, clearTimer: () => {} });
  for (let i = 0; i < MAX_TRIPS; i += 1) {
    assert.ok(audio.unlockFromGesture(), `context ${i + 1}`);
    const meters = g.edges.map(([, b]) => b).filter((n) => n.kind === 'analyser').slice(-2);
    meters[0].data = Float32Array.from([NaN]);
    g.timers.filter((t) => t.ms === WATCH_MS).pop().fn();
  }
  assert.equal(audio.safety.stats().muted, true);
  assert.equal(audio.unlockFromGesture(), null);
});
