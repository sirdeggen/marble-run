import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.window = new EventTarget();
const { bindPress, hushPointers } = await import('../src/press.js');

function tap(el, type) {
  const event = new Event(type, { cancelable: true });
  window.dispatchEvent(event);
  el.dispatchEvent(event);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

test('a tap presses once, even when its click trails a slow finger', async () => {
  const button = new EventTarget();
  let presses = 0;
  bindPress(button, () => {
    presses += 1;
  });
  tap(button, 'pointerdown');
  await wait(400);
  window.dispatchEvent(new Event('pointerup'));
  tap(button, 'click');
  assert.equal(presses, 1);
});

test('the click from a tap elsewhere does not press the button underneath', async () => {
  const overlayClose = new EventTarget();
  const home = new EventTarget();
  let homePresses = 0;
  bindPress(overlayClose, () => {});
  bindPress(home, () => {
    homePresses += 1;
  });
  tap(overlayClose, 'pointerdown');
  window.dispatchEvent(new Event('pointerup'));
  tap(home, 'click');
  assert.equal(homePresses, 0);
});

test('a click with no finger nearby still presses the button', async () => {
  const button = new EventTarget();
  let presses = 0;
  bindPress(button, () => {
    presses += 1;
  });
  await wait(750);
  button.dispatchEvent(new Event('click', { cancelable: true }));
  assert.equal(presses, 1);
});

test('two fingers landing on a button together press it once', () => {
  for (const repeat of [false, true]) {
    const button = new EventTarget();
    let presses = 0;
    bindPress(button, () => {
      presses += 1;
    }, { repeat });
    tap(button, 'pointerdown');
    tap(button, 'pointerdown');
    assert.equal(presses, 1);
  }
});

test('a plain button ignores a bouncy second tap', async () => {
  const toggle = new EventTarget();
  let presses = 0;
  bindPress(toggle, () => {
    presses += 1;
  });
  tap(toggle, 'pointerdown');
  await wait(200);
  tap(toggle, 'pointerdown');
  assert.equal(presses, 1);
});

test('a repeat button presses on every quick deliberate tap', async () => {
  const undo = new EventTarget();
  let presses = 0;
  bindPress(undo, () => {
    presses += 1;
  }, { repeat: true });
  for (let i = 0; i < 4; i += 1) {
    if (i) await wait(250);
    tap(undo, 'pointerdown');
    window.dispatchEvent(new Event('pointerup'));
    tap(undo, 'click');
  }
  assert.equal(presses, 4);
});

test('a hushed finger reaches nothing else, and fingers count again afterwards', async () => {
  const button = new EventTarget();
  let buttonPresses = 0;
  bindPress(button, () => {
    buttonPresses += 1;
  });
  let reached = 0;
  const game = () => {
    reached += 1;
  };
  window.addEventListener('pointerdown', game, { capture: true });
  hushPointers(200);
  window.dispatchEvent(new Event('pointerdown'));
  assert.equal(reached, 0);
  // The hushed finger still counts as a finger nearby: its click is a ghost.
  button.dispatchEvent(new Event('click', { cancelable: true }));
  assert.equal(buttonPresses, 0);
  // The hush starts counting after the screen's first frame (two timer turns here), so a busy machine can't shorten it.
  await wait(0);
  await wait(0);
  await wait(250);
  window.dispatchEvent(new Event('pointerdown'));
  assert.equal(reached, 1);
  window.removeEventListener('pointerdown', game, { capture: true });
});
