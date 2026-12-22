import assert from 'node:assert/strict';
import test from 'node:test';
import { createSounds } from '../src/games/marble-run/sound.js';

function fake() {
  const calls = [];
  return { calls, tone: (o) => calls.push(['tone', o]), whoosh: (g) => calls.push(['whoosh', g]), play: () => calls.push(['play']) };
}

test('every cue calls tone with gain at most 0.05 and a sane frequency', () => {
  const a = fake();
  let t = 0;
  const s = createSounds(a, { now: () => (t += 1000), random: () => 0.5 });
  s.press(); s.place(); s.turn(2); s.lift(); s.undo(); s.nudge(); s.fall();
  for (const m of ['leaf', 'moss', 'wood', 'stone', 'cap']) s.hit(m, 3, `o${m}`);
  s.merge(); s.drink(); s.splash(); s.soak(); s.bloom(); s.mend(); s.tip(); s.throw(); s.wheel(); s.kree(true); s.hint(); s.firefly(true); s.firefly(false); s.sign(); s.wipe(); s.plink();
  const tones = a.calls.filter((c) => c[0] === 'tone');
  assert.ok(tones.length > 25);
  for (const [, o] of tones) { assert.ok(o.gain <= 0.05 + 1e-9, `gain ${o.gain}`); assert.ok(o.freq >= 100 && o.freq <= 5000, `freq ${o.freq}`); }
  for (const [k, g] of a.calls) if (k === 'whoosh') assert.ok(g <= 0.05);
});

test('cues are rate limited', () => {
  const a = fake();
  let t = 0;
  const s = createSounds(a, { now: () => t });
  s.place(); s.place();
  const n = a.calls.filter((c) => c[0] === 'tone').length;
  assert.equal(n, 2, 'one place cue is two tones');
  t = 500;
  s.place();
  assert.equal(a.calls.filter((c) => c[0] === 'tone').length, 4);
});

test('silent mode is a no-op, and the ambient bed starts only when asked', () => {
  const a = fake();
  const s = createSounds(a);
  s.mode = 'off';
  s.press(); s.drink(); s.bloom(); s.startBed(); s.slide(5);
  assert.equal(a.calls.length, 0);
  s.mode = 'on';
  assert.equal(a.calls.filter((c) => c[0] === 'play').length, 0, 'no bed before startBed');
  s.startBed();
  assert.equal(a.calls.filter((c) => c[0] === 'play').length, 1);
});
