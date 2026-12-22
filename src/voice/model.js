// Where the voice model and its runtime live, and how big each file is. No side effects.
// The folders are versioned: a new model or runtime gets a new folder, never new bytes at an
// old URL, so every cache can keep these files forever.

export const MODEL_ID = 'supertonic-3-v1';
export const MODEL_BASE = `/voice/${MODEL_ID}/`;
export const ORT_VERSION = '1.30.0';
export const ORT_BASE = `/voice/ort-${ORT_VERSION}/`;

/** Model and runtime files, shared by the service worker and the voice worker. Kept across app updates. */
export const VOICE_CACHE = 'sparkle-voice-v1';
/** Clips the voice has made, keyed by model + voice + speed + text. */
export const CLIP_CACHE = 'sparkle-voice-clips-v1';

export const MODEL_FILES = {
  dp: { file: 'duration_predictor.onnx', bytes: 3700147 },
  enc: { file: 'text_encoder.int8.onnx', bytes: 16317917 },
  vest: { file: 'vector_estimator.int8.onnx', bytes: 65968387 },
  voc: { file: 'vocoder.w16.onnx', bytes: 50811293 },
};
export const MODEL_DATA = {
  config: { file: 'tts.json', bytes: 8253 },
  indexer: { file: 'unicode_indexer.json', bytes: 277676 },
};
export const ORT_FILES = {
  module: { file: 'ort.wasm.min.mjs', bytes: 50126 },
  loader: { file: 'ort-wasm-simd-threaded.mjs', bytes: 24381 },
  wasm: { file: 'ort-wasm-simd-threaded.wasm', bytes: 14239897 },
};
export const PRESETS = ['F1', 'F2', 'F3', 'F4', 'F5', 'M1', 'M2', 'M3', 'M4', 'M5'];
export const VOICE_BYTES = 51712;
export const SAMPLE_RATE = 44100;
export const STEPS = 8;

/** Bytes fetched the first time the model loads (runtime, graphs, data and every voice). */
export const DOWNLOAD_BYTES = [...Object.values(MODEL_FILES), ...Object.values(MODEL_DATA), ...Object.values(ORT_FILES)]
  .reduce((sum, { bytes }) => sum + bytes, VOICE_BYTES * PRESETS.length);
