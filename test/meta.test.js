import assert from 'node:assert/strict';
import test from 'node:test';
import { games } from '../src/games/registry.js';
import { meta } from '../src/games/marble-run/meta.js';

test('the hub tile is Dewdrop Run, 160 x 150, in the new style, with no emoji', () => {
  assert.equal(meta.id, 'marble-run');
  assert.equal(meta.name, 'Dewdrop Run');
  assert.equal(meta.tone, 'dew');
  assert.ok(meta.icon.includes('viewBox="0 0 160 150"'));
  assert.ok(!/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(meta.icon));
  assert.ok(!/E6D5B8|F5EFE4|C9A77C/i.test(meta.icon), 'none of the old wood colours');
  const entry = games.find((g) => g.id === 'marble-run');
  assert.ok(entry && entry.name === 'Dewdrop Run' && typeof entry.load === 'function');
});
