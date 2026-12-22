// Text handling for the voice: respelling, sentence plans and clip keys. No side effects.

/**
 * Words the model says better when they are spelled for the ear. Only the voice sees these;
 * the words on screen never change. Keys match whole words or phrases, ignoring case.
 */
export const RESPELL = {
  'Frédéric': 'Frederick',
};

// Bumped whenever trimming, loudness or the chunk plan changes, so old clips are not reused.
export const PIPELINE = 'p2';

const WORDISH = '[\\p{L}\\p{N}]';
const compiled = new Map();

function matcher(keys) {
  const id = keys.join('\u0000');
  let re = compiled.get(id);
  if (!re) {
    const alternatives = keys.map((key) => key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    re = new RegExp(`(?<!${WORDISH})(?:${alternatives.join('|')})(?!${WORDISH})`, 'giu');
    if (compiled.size > 200) compiled.clear();
    compiled.set(id, re);
  }
  re.lastIndex = 0;
  return re;
}

function matchCase(found, replacement) {
  const first = found.charAt(0);
  if (first && first === first.toUpperCase() && first !== first.toLowerCase()) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

/**
 * Apply respellings in one pass: the per-call map overrides the global RESPELL for the same
 * word, and a longer key wins over a shorter one inside it. Replaced text is not respelled again.
 */
export function respell(text, extra = null, base = RESPELL) {
  const out = String(text ?? '').normalize('NFC');
  const merged = new Map();
  for (const map of [base, extra]) {
    for (const [key, value] of Object.entries(map || {})) {
      const clean = key.normalize('NFC');
      if (clean) merged.set(clean.toLowerCase(), String(value));
    }
  }
  if (!merged.size) return out;
  const keys = [...merged.keys()].sort((a, b) => b.length - a.length || (a < b ? -1 : 1));
  return out.replace(matcher(keys), (found) => matchCase(found, merged.get(found.toLowerCase()) ?? found));
}

/** Collapse spacing so the same line always gives the same key. */
export function tidy(text) {
  return String(text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
}

const ABBREVIATION = /(?:\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|Mt|vs|etc|Inc|Ltd|Co|Corp|Ave|Blvd|No)|\b\p{Lu})\.$/u;

/** Sentences, keeping their end punctuation. "Dr. Lee" and "U.S." do not end a sentence. */
export function splitSentences(text) {
  const clean = tidy(text);
  const out = [];
  const ends = /[.!?…]+["'”’)\]]*\s+/gu;
  let start = 0;
  for (const match of clean.matchAll(ends)) {
    const end = match.index + match[0].length;
    const piece = clean.slice(start, end).trim();
    if (ABBREVIATION.test(piece)) continue;
    if (piece) out.push(piece);
    start = end;
  }
  const last = clean.slice(start).trim();
  if (last) out.push(last);
  return out;
}

function splitLong(sentence, max) {
  if (sentence.length <= max) return [sentence];
  const out = [];
  let current = '';
  for (const part of sentence.split(/(?<=[,;:])\s+/u)) {
    if (current && current.length + part.length + 1 > max) {
      out.push(current);
      current = part;
    } else {
      current = current ? `${current} ${part}` : part;
    }
  }
  if (current) out.push(current);
  // A clause with no commas that is still too long is cut at the last space.
  return out.flatMap((piece) => {
    const pieces = [];
    let rest = piece;
    while (rest.length > max) {
      const cut = rest.lastIndexOf(' ', max);
      const at = cut > 0 ? cut : max;
      pieces.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (rest) pieces.push(rest);
    return pieces;
  });
}

// A long first sentence that opens with a short clause ("Once upon a time, ...") starts with
// that clause alone: the model takes about as long as the audio it makes, so this halves the wait.
const OPENER = { longerThan: 50, from: 12, to: 32 };

function splitOpener(sentence) {
  if (sentence.length <= OPENER.longerThan) return [sentence];
  const match = /[,;:]\s/u.exec(sentence.slice(OPENER.from, OPENER.to + 1));
  if (!match) return [sentence];
  const at = OPENER.from + match.index + 1;
  return [sentence.slice(0, at), sentence.slice(at).trim()];
}

/**
 * What the model makes, in order: the first sentence alone (or its short opening clause) so the
 * voice starts sooner, then the rest grouped up to `max` characters, as the official Supertonic
 * chunker does.
 */
export function planChunks(text, { max = 300 } = {}) {
  const sentences = splitSentences(text).flatMap((sentence) => splitLong(sentence, max));
  if (!sentences.length) return [];
  const [opening, ...others] = sentences;
  const [first, ...more] = splitOpener(opening);
  const rest = [...more, ...others];
  const chunks = [first];
  let current = '';
  for (const sentence of rest) {
    if (current && current.length + sentence.length + 1 > max) {
      chunks.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

/** Seconds of quiet after a chunk, on top of the ~40 ms each clip keeps at its ends. */
export function pauseAfter(chunk) {
  const end = tidy(chunk).replace(/["'”’)\]]+$/u, '').slice(-1);
  if ('.!?…'.includes(end) && end) return 0.28;
  if (',;:'.includes(end) && end) return 0.14;
  return 0.2;
}

/** The text the model is given for a line. It reads digits, years and "1st" well by itself. */
export function spokenText(text, extra = null) {
  return tidy(respell(text, extra));
}

/** 53-bit string hash (cyrb53), as 14 hex digits. */
export function hashText(text, seed = 0) {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

/** The noise seed for a chunk, so a line always sounds the same in one voice. */
export function seedFor(voice, text) {
  return parseInt(hashText(`${voice}|${text}`).slice(-8), 16) >>> 0;
}

/** One made clip: model version + pipeline + voice + speed + the exact chunk text. */
export function clipKey({ model, voice, speed, text }) {
  return `${model}|${PIPELINE}|${voice}|${Number(speed).toFixed(2)}|${tidy(text)}`;
}

/** Where a clip lives in Cache Storage. Never fetched from the network. */
export function clipUrl(key) {
  const [model, pipeline, voice, speed] = key.split('|');
  return `/voice-clips/${model}/${pipeline}/${voice}-${speed}/${hashText(key)}.pcm`;
}
