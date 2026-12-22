import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { MODEL_BASE, MODEL_DATA, MODEL_FILES, ORT_BASE, ORT_FILES, PRESETS, VOICE_BYTES } from '../src/voice/model.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const GITHUB_LIMIT = 100 * 1000 * 1000;

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

test('every shipped voice file matches its recorded checksum, and nothing is missing or extra', () => {
  const sums = fs.readFileSync(path.join(ROOT, 'scripts/voice/SHA256SUMS'), 'utf8').trim().split('\n').map((line) => {
    const [hash, file] = line.split(/\s+/);
    return { hash, file };
  });
  const listed = sums.map((s) => s.file).sort();
  const actual = walk(path.join(PUBLIC, 'voice')).map((f) => path.relative(ROOT, f)).sort();
  assert.deepEqual(actual, listed);
  for (const { hash, file } of sums) {
    const digest = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, file))).digest('hex');
    assert.equal(digest, hash, file);
  }
});

test('the sizes the app checks match the files, and every file fits on GitHub', () => {
  const check = (base, { file, bytes }) => {
    const full = path.join(PUBLIC, base, file);
    const size = fs.statSync(full).size;
    assert.equal(size, bytes, file);
    assert.ok(size < GITHUB_LIMIT, `${file} is ${size} bytes`);
    // A Git LFS pointer is a tiny text file that starts like this.
    assert.notEqual(fs.readFileSync(full).subarray(0, 24).toString('latin1'), 'version https://git-lfs.');
  };
  for (const entry of Object.values(MODEL_FILES)) check(MODEL_BASE, entry);
  for (const entry of Object.values(MODEL_DATA)) check(MODEL_BASE, entry);
  for (const entry of Object.values(ORT_FILES)) check(ORT_BASE, entry);
  for (const preset of PRESETS) check(MODEL_BASE, { file: `voices/${preset}.bin`, bytes: VOICE_BYTES });
  for (const file of walk(path.join(PUBLIC, 'voice'))) assert.ok(fs.statSync(file).size < GITHUB_LIMIT, file);
});

test('the model folder carries the full license and says what we changed', () => {
  const license = fs.readFileSync(path.join(PUBLIC, MODEL_BASE, 'LICENSE'), 'utf8');
  assert.match(license, /BigScience Open RAIL-M License/);
  assert.match(license, /Attachment A/);
  assert.match(license, /machine generated/);
  const notice = fs.readFileSync(path.join(PUBLIC, MODEL_BASE, 'NOTICE'), 'utf8');
  for (const file of ['text_encoder.int8.onnx', 'vector_estimator.int8.onnx', 'vocoder.w16.onnx', 'voices/F1.bin', 'duration_predictor.onnx']) {
    assert.ok(notice.includes(file), file);
  }
  assert.match(notice, /Attachment A/);
  assert.match(notice, /Supertone Inc\./);
  // The changed graphs also carry the notice inside the file.
  for (const part of ['enc', 'vest', 'voc']) {
    const bytes = fs.readFileSync(path.join(PUBLIC, MODEL_BASE, MODEL_FILES[part].file));
    assert.ok(bytes.includes(Buffer.from('Modified by Sparkle Games')), MODEL_FILES[part].file);
  }
  assert.match(fs.readFileSync(path.join(PUBLIC, ORT_BASE, 'LICENSE'), 'utf8'), /MIT License/);
});

test('the runtime is the plain WASM build of ONNX Runtime Web 1.30.0', () => {
  const ort = fs.readFileSync(path.join(PUBLIC, ORT_BASE, ORT_FILES.module.file), 'utf8');
  assert.match(ort, /1\.30\.0/);
  assert.ok(ort.includes('ort-wasm-simd-threaded.mjs'));
  assert.equal(fs.readdirSync(path.join(PUBLIC, ORT_BASE)).some((f) => /jsep|asyncify|jspi/.test(f)), false);
  const wasm = fs.readFileSync(path.join(PUBLIC, ORT_BASE, ORT_FILES.wasm.file));
  assert.equal(wasm.subarray(0, 4).toString('latin1'), '\0asm');
});
