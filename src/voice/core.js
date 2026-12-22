/*!
 * Supertonic 3 inference: text -> duration -> latent -> flow matching -> vocoder.
 *
 * Ported from the official Supertonic example code (web/helper.js and nodejs/helper.js in
 * https://github.com/supertone-oss-archive/supertonic), which carries this notice:
 *
 *   MIT License
 *   Copyright (c) 2025 Supertone Inc.
 *   Permission is hereby granted, free of charge, to any person obtaining a copy of this software
 *   and associated documentation files (the "Software"), to deal in the Software without
 *   restriction, including without limitation the rights to use, copy, modify, merge, publish,
 *   distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the
 *   Software is furnished to do so, subject to the following conditions:
 *   The above copyright notice and this permission notice shall be included in all copies or
 *   substantial portions of the Software.
 *   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING
 *   BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 *   NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 *   DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 *   OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 *
 * Changes from the original: one utterance per call (the caller splits text), flat typed arrays,
 * and seeded noise so the same line always sounds the same. ONNX Runtime is passed in, so this
 * file runs unchanged in the browser worker and in Node scripts (both on onnxruntime-web).
 */
// A legal comment (/*!), so the minifier keeps the MIT notice in the shipped worker.

const LANGS = ['en', 'ko', 'ja', 'ar', 'bg', 'cs', 'da', 'de', 'el', 'es', 'et', 'fi', 'fr', 'hi', 'hr', 'hu', 'id', 'it', 'lt', 'lv', 'nl', 'pl', 'pt', 'ro', 'ru', 'sk', 'sl', 'sv', 'tr', 'uk', 'vi', 'na'];
const EMOJI = /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F1E6}-\u{1F1FF}]+/gu;
const SYMBOLS = {
  '–': '-', '‑': '-', '—': '-', '_': ' ', '“': '"', '”': '"', '‘': "'", '’': "'",
  '´': "'", '`': "'", '[': ' ', ']': ' ', '|': ' ', '/': ' ', '#': ' ', '→': ' ', '←': ' ',
};
const EXPRESSIONS = { '@': ' at ', 'e.g.,': 'for example, ', 'i.e.,': 'that is, ' };

/** The official text normalisation, wrapped in language tags. */
export function preprocessText(text, lang = 'en') {
  if (!LANGS.includes(lang)) throw new Error(`Invalid language: ${lang}`);
  let out = String(text).normalize('NFKD').replace(EMOJI, '');
  for (const [from, to] of Object.entries(SYMBOLS)) out = out.replaceAll(from, to);
  out = out.replace(/[♥☆♡©\\]/g, '');
  for (const [from, to] of Object.entries(EXPRESSIONS)) out = out.replaceAll(from, to);
  out = out.replace(/ ,/g, ',').replace(/ \./g, '.').replace(/ !/g, '!').replace(/ \?/g, '?')
    .replace(/ ;/g, ';').replace(/ :/g, ':').replace(/ '/g, "'");
  while (out.includes('""')) out = out.replace('""', '"');
  while (out.includes("''")) out = out.replace("''", "'");
  out = out.replace(/\s+/g, ' ').trim();
  if (!/[.!?;:,'"')\]}…。」』】〉》›»]$/.test(out)) out += '.';
  return `<${lang}>${out}</${lang}>`;
}

/** Deterministic standard normals (mulberry32 + Box-Muller) from a 32-bit seed. */
export function gaussian(seed) {
  let a = seed >>> 0;
  let spare = null;
  const uniform = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => {
    if (spare !== null) {
      const s = spare;
      spare = null;
      return s;
    }
    const u1 = Math.max(uniform(), 1e-10);
    const u2 = uniform();
    const r = Math.sqrt(-2 * Math.log(u1));
    spare = r * Math.sin(2 * Math.PI * u2);
    return r * Math.cos(2 * Math.PI * u2);
  };
}

export const STYLE_BYTES = (50 * 256 + 8 * 16) * 4;

/** A packed voice (float32 style_ttl [1,50,256] then style_dp [1,8,16]) as flat arrays. */
export function styleFromBin(buffer) {
  const bytes = buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  if (bytes.byteLength !== STYLE_BYTES) throw new Error(`voice style must be ${STYLE_BYTES} bytes, got ${bytes.byteLength}`);
  const floats = new Float32Array(bytes.slice().buffer);
  return { ttl: floats.slice(0, 50 * 256), dp: floats.slice(50 * 256) };
}

export class SupertonicTTS {
  /** sessions = [duration predictor, text encoder, vector estimator, vocoder]. */
  constructor(ort, config, indexer, sessions) {
    this.ort = ort;
    this.indexer = indexer;
    [this.dp, this.enc, this.vest, this.voc] = sessions;
    this.sampleRate = config.ae.sample_rate;
    this.chunk = config.ae.base_chunk_size * config.ttl.chunk_compress_factor;
    this.latentDim = config.ttl.latent_dim * config.ttl.chunk_compress_factor;
  }

  style({ ttl, dp }) {
    const T = this.ort.Tensor;
    return { ttl: new T('float32', ttl, [1, 50, 256]), dp: new T('float32', dp, [1, 8, 16]) };
  }

  textIds(text, lang) {
    const processed = preprocessText(text, lang);
    const ids = new BigInt64Array(processed.length);
    for (let i = 0; i < processed.length; i += 1) {
      const code = processed.codePointAt(i);
      ids[i] = BigInt(code < this.indexer.length ? this.indexer[code] : -1);
    }
    return { processed, ids };
  }

  /** One utterance. Returns 44.1 kHz mono float samples trimmed to the predicted length. */
  async synth(text, style, { lang = 'en', steps = 8, speed = 1.05, seed = 1234 } = {}) {
    const T = this.ort.Tensor;
    const { processed, ids } = this.textIds(text, lang);
    const length = ids.length;
    const idsT = new T('int64', ids, [1, length]);
    const maskT = new T('float32', new Float32Array(length).fill(1), [1, 1, length]);
    const dpOut = await this.dp.run({ text_ids: idsT, style_dp: style.dp, text_mask: maskT });
    const seconds = dpOut.duration.data[0] / speed;
    const encOut = await this.enc.run({ text_ids: idsT, style_ttl: style.ttl, text_mask: maskT });
    const wavLength = Math.floor(seconds * this.sampleRate);
    const latentLength = Math.max(1, Math.floor((wavLength + this.chunk - 1) / this.chunk));
    const noise = gaussian(seed);
    let latent = new Float32Array(this.latentDim * latentLength);
    for (let i = 0; i < latent.length; i += 1) latent[i] = noise();
    const latentMask = new T('float32', new Float32Array(latentLength).fill(1), [1, 1, latentLength]);
    const total = new T('float32', new Float32Array([steps]), [1]);
    for (let step = 0; step < steps; step += 1) {
      const out = await this.vest.run({
        noisy_latent: new T('float32', latent, [1, this.latentDim, latentLength]),
        text_emb: encOut.text_emb,
        style_ttl: style.ttl,
        latent_mask: latentMask,
        text_mask: maskT,
        current_step: new T('float32', new Float32Array([step]), [1]),
        total_step: total,
      });
      latent = out.denoised_latent.data;
    }
    const vocOut = await this.voc.run({ latent: new T('float32', latent, [1, this.latentDim, latentLength]) });
    const full = vocOut.wav_tts.data;
    return { wav: full.slice(0, Math.min(wavLength, full.length)), processed, seconds: wavLength / this.sampleRate };
  }
}
