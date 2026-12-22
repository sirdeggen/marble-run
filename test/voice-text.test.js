import assert from 'node:assert/strict';
import test from 'node:test';
import {
  RESPELL,
  clipKey,
  clipUrl,
  hashText,
  pauseAfter,
  planChunks,
  respell,
  seedFor,
  splitSentences,
  spokenText,
} from '../src/voice/text.js';

test('sentences keep their punctuation and skip abbreviations', () => {
  assert.deepEqual(splitSentences('Texas! Texas is so big. Is it?'), ['Texas!', 'Texas is so big.', 'Is it?']);
  assert.deepEqual(splitSentences('Dr. Lee met Mr. Fox in the U.S. today. Then they left!'), ['Dr. Lee met Mr. Fox in the U.S. today.', 'Then they left!']);
  assert.deepEqual(splitSentences('  "Hello!"  she said.  '), ['"Hello!"', 'she said.']);
  assert.deepEqual(splitSentences('No end mark'), ['No end mark']);
  assert.deepEqual(splitSentences(''), []);
});

test('the plan is the first sentence alone, then the rest together', () => {
  assert.deepEqual(planChunks('Which shape is this?'), ['Which shape is this?']);
  assert.deepEqual(planChunks('Texas! Texas is so big that driving across it takes a whole day.'), ['Texas!', 'Texas is so big that driving across it takes a whole day.']);
  assert.deepEqual(planChunks('Soft dock. Horizon is berthed at Aurora Station. Nova earns the ensign pin.'), ['Soft dock.', 'Horizon is berthed at Aurora Station. Nova earns the ensign pin.']);
  assert.deepEqual(planChunks('   '), []);
});

test('a long first sentence that opens with a short clause starts with that clause', () => {
  assert.deepEqual(planChunks('Once upon a time, a little fox found a shiny blue stone by the river.'), ['Once upon a time,', 'a little fox found a shiny blue stone by the river.']);
  // Short sentences, early commas and late commas stay whole.
  assert.deepEqual(planChunks('Can you find the one that is round, like the moon?'), ['Can you find the one that is round, like the moon?']);
  assert.deepEqual(planChunks('Audrey, Mommy and Daddy climbed all the way up Kilimanjaro!'), ['Audrey, Mommy and Daddy climbed all the way up Kilimanjaro!']);
  assert.deepEqual(planChunks('Frederick Chopin wrote piano songs for the night, called nocturnes. It rocks.'), ['Frederick Chopin wrote piano songs for the night, called nocturnes.', 'It rocks.']);
});

test('long text is grouped under the chunk limit, cutting at commas and then spaces', () => {
  const sentence = 'The fox ran through the long grass, over the hill, past the pond, and all the way home to the den';
  const text = `${sentence}. ${sentence}. ${sentence}. ${sentence}.`;
  const chunks = planChunks(text, { max: 120 });
  assert.ok(chunks.length > 2);
  for (const chunk of chunks) assert.ok(chunk.length <= 120, chunk);
  assert.equal(chunks.join(' ').replace(/\s+/g, ' '), text);
  const noCommas = planChunks('a'.repeat(50) + ' ' + 'b'.repeat(50) + ' ' + 'c'.repeat(50), { max: 60 });
  for (const chunk of noCommas) assert.ok(chunk.length <= 60);
});

test('pauses follow the end of each chunk', () => {
  assert.equal(pauseAfter('Texas!'), 0.28);
  assert.equal(pauseAfter('Is it?"'), 0.28);
  assert.equal(pauseAfter('First,'), 0.14);
  assert.equal(pauseAfter('no mark'), 0.2);
});

test('respelling changes only what the voice says, whole words, keeping a capital', () => {
  assert.equal(RESPELL['Frédéric'], 'Frederick');
  assert.equal(respell('Frédéric Chopin wrote nocturnes.'), 'Frederick Chopin wrote nocturnes.');
  // Decomposed accents (NFD) match too.
  assert.equal(respell('Frédéric Chopin'), 'Frederick Chopin');
  assert.equal(respell('Nova Reyes', { Reyes: 'Ray-es' }), 'Nova Ray-es');
  assert.equal(respell('reyes and Reyes', { Reyes: 'ray-es' }), 'ray-es and Ray-es');
  // Not inside a longer word.
  assert.equal(respell('Reyeston', { Reyes: 'Ray-es' }), 'Reyeston');
  // The per-call map wins over the global one; longer keys win over shorter ones.
  assert.equal(respell('Frédéric', { 'Frédéric': 'Fred' }), 'Fred');
  assert.equal(respell('Chop mesquite now', { mesquite: 'mess-keet', 'Chop mesquite': 'Chop, mesquite' }), 'Chop, mesquite now');
  assert.equal(respell('a+b (c)', { 'a+b': 'a plus b', '(c)': 'see' }), 'a plus b see');
  assert.equal(spokenText('  Frédéric   Chopin  '), 'Frederick Chopin');
  assert.equal(respell(null), '');
});

test('clip keys cover model, pipeline, voice, speed and exact text', () => {
  const base = { model: 'supertonic-3-v1', voice: 'F2', speed: 0.9, text: 'Hello there.' };
  const key = clipKey(base);
  assert.equal(key, 'supertonic-3-v1|p2|F2|0.90|Hello there.');
  assert.equal(clipKey({ ...base, text: '  Hello   there. ' }), key);
  assert.notEqual(clipKey({ ...base, voice: 'M4' }), key);
  assert.notEqual(clipKey({ ...base, speed: 0.85 }), key);
  assert.notEqual(clipKey({ ...base, model: 'supertonic-3-v2' }), key);
  assert.notEqual(clipKey({ ...base, text: 'Hello there!' }), key);
  const url = clipUrl(key);
  assert.match(url, /^\/voice-clips\/supertonic-3-v1\/p2\/F2-0\.90\/[0-9a-f]{14}\.pcm$/);
  assert.equal(clipUrl(key), url);
  assert.notEqual(clipUrl(clipKey({ ...base, text: 'Hello there!' })), url);
});

test('hashes and seeds are stable', () => {
  assert.equal(hashText('abc'), hashText('abc'));
  assert.notEqual(hashText('abc'), hashText('abd'));
  assert.equal(hashText('').length, 14);
  const seed = seedFor('F2', 'Yes!');
  assert.equal(seed, seedFor('F2', 'Yes!'));
  assert.ok(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32);
  assert.notEqual(seedFor('M4', 'Yes!'), seed);
});
