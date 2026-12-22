import assert from 'node:assert/strict';
import test from 'node:test';
import { FAILS_TO_OFF, GUARD_KEY, OFF_DAYS, STRIKES_TO_OFF, createGuard } from '../src/voice/guard.js';

function memoryStorage() {
  const data = new Map();
  return {
    data,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

// One page visit: start the guard, then act.
function visit(storage, model = 'm1', at = 1000) {
  const guard = createGuard({ storage, model, now: () => at });
  const allowed = guard.start();
  return { guard, allowed };
}

test('a clean visit leaves no note and no strike', () => {
  const storage = memoryStorage();
  const { guard, allowed } = visit(storage);
  assert.equal(allowed, true);
  guard.live('load');
  assert.equal(JSON.parse(storage.getItem(GUARD_KEY)).live.phase, 'load');
  guard.live('ready');
  guard.success();
  guard.quiet();
  const next = visit(storage);
  assert.equal(next.allowed, true);
  assert.equal(next.guard.state().strikes, 0);
});

test('repeated deaths while the model is live turn it off for this model version', () => {
  const storage = memoryStorage();
  let page = visit(storage);
  page.guard.live('load'); // ...and the page is killed: no quiet()
  for (let i = 1; i < STRIKES_TO_OFF; i += 1) {
    page = visit(storage);
    assert.equal(page.allowed, true, 'one crash is forgiven');
    assert.equal(page.guard.state().strikes, i);
    assert.deepEqual(page.guard.state().lastCrash, { phase: 'load', at: 1000 });
    page.guard.live('ready'); // killed again
  }
  page = visit(storage);
  assert.equal(page.allowed, false);
  assert.equal(page.guard.state().off, true);
  assert.equal(page.guard.state().reason, 'crashes');
  // It stays off on later visits...
  assert.equal(visit(storage).allowed, false);
  // ...but a new model version starts fresh.
  assert.equal(visit(storage, 'm2').allowed, true);
});

test('a clean exit after the model worked forgives earlier strikes', () => {
  const storage = memoryStorage();
  let page = visit(storage);
  page.guard.live('load'); // crash
  page = visit(storage);
  assert.equal(page.guard.state().strikes, 1);
  page.guard.live('ready');
  page.guard.success();
  page.guard.quiet();
  page = visit(storage);
  assert.equal(page.guard.state().strikes, 0);
  page.guard.live('load'); // one more crash is again only a first strike
  assert.equal(visit(storage).allowed, true);
});

test('hiding the page is a clean moment: a kill from the app switcher is not a strike', () => {
  const storage = memoryStorage();
  const page = visit(storage);
  page.guard.live('ready');
  page.guard.quiet(); // visibilitychange -> hidden, then the process is killed in the background
  assert.equal(visit(storage).guard.state().strikes, 0);
});

test('failed loads turn the model off after a few tries, a success resets them', () => {
  const storage = memoryStorage();
  let page = visit(storage);
  page.guard.failed('timeout');
  page.guard.success();
  assert.equal(page.guard.state().fails, 0);
  for (let i = 0; i < FAILS_TO_OFF; i += 1) {
    page = visit(storage);
    assert.equal(page.allowed, true);
    page.guard.failed('missing file');
  }
  page = visit(storage);
  assert.equal(page.allowed, false);
  assert.equal(page.guard.state().reason, 'missing file');
  page.guard.reset();
  assert.equal(page.guard.allowed(), true);
  assert.equal(visit(storage).allowed, true);
});

test('junk, a throwing storage or no storage never break the page', () => {
  const junk = memoryStorage();
  junk.setItem(GUARD_KEY, '{not json');
  assert.equal(visit(junk).allowed, true);
  junk.setItem(GUARD_KEY, JSON.stringify({ model: 'm1', strikes: 'lots', live: 5 }));
  const page = visit(junk);
  assert.equal(page.allowed, true);
  assert.equal(page.guard.state().strikes, 0);

  const throwing = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  const blocked = visit(throwing);
  // Without a working note a crash could not be seen, so the model stays off.
  assert.equal(blocked.allowed, false);
  assert.doesNotThrow(() => {
    blocked.guard.live('load');
    blocked.guard.quiet();
    blocked.guard.failed('x');
  });
  assert.equal(visit(null).allowed, false);
});

test('after a month off the model gets one more try, and one crash turns it off again', () => {
  const storage = memoryStorage();
  const day = 86400000;
  let page = visit(storage);
  page.guard.live('load');
  page = visit(storage);
  page.guard.live('load');
  assert.equal(visit(storage).allowed, false); // turned off now
  assert.equal(visit(storage, 'm1', 1000 + 10 * day).allowed, false);
  page = visit(storage, 'm1', 1000 + (OFF_DAYS + 1) * day);
  assert.equal(page.allowed, true);
  assert.equal(page.guard.state().reason, 'trying again');
  page.guard.live('load'); // it crashes again
  const next = visit(storage, 'm1', 1000 + (OFF_DAYS + 2) * day);
  assert.equal(next.allowed, false);
  assert.equal(next.guard.state().reason, 'crashes');
});

test('a failed two-thread start is remembered per model version, and reset forgets it', () => {
  const storage = memoryStorage();
  const guard = createGuard({ storage, model: 'm1' });
  guard.start();
  assert.equal(guard.state().oneThread, false);
  guard.useOneThread();
  const again = createGuard({ storage, model: 'm1' });
  again.start();
  assert.equal(again.state().oneThread, true);
  const other = createGuard({ storage, model: 'm2' });
  other.start();
  assert.equal(other.state().oneThread, false, 'a new model tries two threads again');
  again.reset();
  assert.equal(again.state().oneThread, false);
});
