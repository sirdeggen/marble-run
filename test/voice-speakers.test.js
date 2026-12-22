import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { CAST } from '../src/cast.js';
import { games } from '../src/games/registry.js';
import { PRESETS } from '../src/voice/model.js';
import { CAST_VOICES, DEFAULT_NARRATOR, NARRATORS, SPEAKERS, voiceFor } from '../src/voice/speakers.js';

const SPEAKING_GAMES = ['shape-of-the-world', 'texas-grit', 'starship-merit', 'maestro', 'lemon-lane', 'brick-yard', 'band-room', 'bakery', 'toy-factory', 'juniper-greenhouse'];

function valid(pick, label) {
  assert.ok(PRESETS.includes(pick.voice), `${label}: ${pick.voice} is not a preset`);
  assert.ok(pick.voice && fs.existsSync(new URL(`../public/voice/supertonic-3-v1/voices/${pick.voice}.bin`, import.meta.url)), `${label}: voice file`);
  // Slower than this, the voices lost naturalness (UTMOSv2 on the cast's lines fell at 0.75).
  assert.ok(pick.speed >= 0.75 && pick.speed <= 1, `${label}: speed ${pick.speed} suits a six-year-old`);
  assert.ok(pick.pitch >= 0.8 && pick.pitch <= 1.2, `${label}: system pitch`);
}

test('every speaking game has a narrator, and every game gets one', () => {
  for (const id of SPEAKING_GAMES) {
    assert.ok(NARRATORS[id], id);
    valid(NARRATORS[id], id);
  }
  valid(DEFAULT_NARRATOR, 'default');
  for (const game of games) valid(voiceFor(game.id, 'narrator'), game.id);
  assert.equal(voiceFor('no-such-game'), DEFAULT_NARRATOR);
  assert.equal(voiceFor('texas-grit'), NARRATORS['texas-grit']);
  assert.equal(voiceFor('texas-grit', undefined), NARRATORS['texas-grit']);
});

test('every cast member from src/cast.js has a voice, and nobody extra', () => {
  assert.deepEqual(Object.keys(CAST_VOICES).sort(), Object.keys(CAST).sort());
  for (const id of Object.keys(CAST)) {
    valid(CAST_VOICES[id], id);
    assert.equal(voiceFor('maestro', id), CAST_VOICES[id]);
  }
  assert.deepEqual(SPEAKERS, ['narrator', ...Object.keys(CAST_VOICES)]);
  // An unknown speaker falls back to the game's narrator.
  assert.equal(voiceFor('starship-merit', 'nobody'), NARRATORS['starship-merit']);
});

test('voices match who is speaking', () => {
  const female = (id) => CAST_VOICES[id].voice.startsWith('F');
  const male = (id) => CAST_VOICES[id].voice.startsWith('M');
  for (const [id, person] of Object.entries(CAST)) {
    if (person.they === 'she') assert.ok(female(id), `${id} should have a woman's voice`);
    if (person.they === 'he' && person.grownUp) assert.ok(male(id), `${id} should have a man's voice`);
  }
  assert.notEqual(CAST_VOICES.audrey.voice, CAST_VOICES.mommy.voice, 'Audrey and Mommy sound different');
  // A character never sounds like a storyteller.
  const castVoices = new Set(Object.values(CAST_VOICES).map((pick) => pick.voice));
  for (const [game, pick] of Object.entries(NARRATORS)) assert.equal(castVoices.has(pick.voice), false, game);
  // The flat voices from the casting are not used.
  for (const pick of [...Object.values(CAST_VOICES), ...Object.values(NARRATORS)]) assert.ok(!['M2', 'M3', 'F4'].includes(pick.voice));
});
