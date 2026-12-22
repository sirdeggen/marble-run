import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CAST, SKIN } from '../src/cast.js';
import { audreySvg } from '../src/games/marble-run/art.js';
import {
  cellsOf,
  cyclePiece,
  liftPiece,
  nearestPeg,
  placePiece,
  snapToGrid,
} from '../src/games/marble-run/grid.js';
import { JOBS, buildSample, jobById, spawnAt, worldPieces } from '../src/games/marble-run/jobs.js';
import { IPAD_VIEWS, MIN_TAP, cardBox, controlBox } from '../src/games/marble-run/layout.js';
import {
  canLose,
  freshProgress,
  gestureAction,
  goalMet,
  jobOpen,
  nextJobId,
  noteDone,
  remaining,
} from '../src/games/marble-run/logic.js';
import { mountGame } from '../src/games/marble-run/play.js';
import { runMarble, stepMarble, stepWorld } from '../src/games/marble-run/physics.js';
import { games } from '../src/games/registry.js';
import { freshSession, loadSession, parseSave, saveSession } from '../src/games/marble-run/save.js';

const rootDir = new URL('../src/games/marble-run/', import.meta.url);
const gameSource = readFileSync(new URL('./game.js', rootDir), 'utf8');
const playSource = readFileSync(new URL('./play.js', rootDir), 'utf8');
const physicsSource = readFileSync(new URL('./physics.js', rootDir), 'utf8');
const metaSource = readFileSync(new URL('./meta.js', rootDir), 'utf8');
const cssSource = readFileSync(new URL('./game.css', rootDir), 'utf8');

function memory() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
  };
}

test('the hub lists Marble Run once, just before Toy Factory', () => {
  const hits = games.filter((game) => game.id === 'marble-run');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].name, 'Marbles');
  assert.equal(hits[0].tone, 'oak');
  assert.match(String(hits[0].load), /marble-run\/game\.js/);
  assert.match(metaSource, /viewBox="0 0 160 150"/);
  assert.match(metaSource, /#5E4632/);
  assert.match(metaSource, /#C9A77C/);
  assert.match(metaSource, /#E6D5B8/);
  assert.match(metaSource, /#F5EFE4/);
  assert.doesNotMatch(metaSource, /sparkle|glitter|confetti|lego|princess|pink/i);
  assert.match(gameSource, /import\.meta\.env\.DEV/);
  assert.match(gameSource, /marbles/);
  assert.match(gameSource, /run/);
  assert.match(playSource, /unlockFromGesture/);
  assert.match(playSource, /createVoice/);
  assert.match(playSource, /from '\.\.\/\.\.\/sound\.js'/);
  assert.match(playSource, /bindPress/);
  assert.match(physicsSource, /createWorld/);
  assert.match(physicsSource, /matter-js/);
  assert.match(playSource, /pointerId/);
  assert.match(playSource, /pointercancel/);
  assert.match(playSource, /destroy\(/);
  assert.doesNotMatch(playSource, /streak|perfect|combo|game over|celebrate\(|golden\(/i);
  assert.match(cssSource, /min-width:\s*84px/);
  assert.match(cssSource, /min-height:\s*84px/);
  assert.match(cssSource, /safe-area-inset/);
  assert.match(cssSource, /touch-action:\s*none/);
  assert.doesNotMatch(cssSource, /pink|#ffd4ec|sparkle|confetti/i);
});

test('pegs snap to the grid and pieces stay inside it', () => {
  assert.deepEqual(nearestPeg(1.2, 3.6), { col: 1, row: 4 });
  assert.deepEqual(nearestPeg(0.49, 0.5), { col: 0, row: 1 });
  assert.deepEqual(nearestPeg(-2, 20), { col: 0, row: 7 });
  assert.deepEqual(nearestPeg(8.4, -1), { col: 8, row: 0 });
  assert.deepEqual(snapToGrid(1.1, 2.2, 'ramp'), { col: 0, row: 2 });
  assert.deepEqual(snapToGrid(-8, -3, 'curve'), { col: 0, row: 0 });
  assert.deepEqual(snapToGrid(40, 40, 'cup'), { col: 7, row: 6 });
  assert.deepEqual(snapToGrid(40, 3, 'funnel'), { col: 5, row: 2 });
  assert.equal(snapToGrid(1, 1, 'rocket'), null);
  const ramp = { id: 'a', kind: 'ramp', col: 0, row: 0, tilt: 'R' };
  const parked = placePiece([], ramp);
  assert.equal(parked.result, 'placed');
  const overlap = placePiece(parked.pieces, { id: 'b', kind: 'cup', col: 0, row: 0 });
  assert.equal(overlap.result, 'none');
  assert.equal(overlap.pieces.length, 1);
  const beside = placePiece(parked.pieces, { id: 'b', kind: 'cup', col: 3, row: 1 });
  assert.equal(beside.result, 'placed');
  assert.equal(liftPiece(beside.pieces, 'a').length, 1);
  const tilted = cyclePiece(ramp);
  assert.equal(tilted.tilt, 'L');
  assert.equal(cyclePiece(tilted).tilt, 'R');
  assert.equal(cyclePiece({ ...ramp, kind: 'curve', turn: 3 }).turn, 0);
  const off = placePiece([], { id: 'z', kind: 'ramp', col: 7, row: 0 });
  assert.equal(off.result, 'none');
});

test('a physics step rolls downhill, rings once, and never loses a marble', () => {
  assert.equal(canLose(), false);
  let falling = { id: 'm', x: 3, y: 1, vx: 0, vy: 0 };
  for (let i = 0; i < 20; i += 1) falling = stepMarble(falling, []).marble;
  assert.ok(falling.y > 1.4);
  assert.ok(falling.vy > 0);

  const right = { id: 'r', kind: 'ramp', col: 1, row: 2, tilt: 'R' };
  const before = JSON.stringify(right);
  let marble = { id: 'm', x: 1.4, y: 1.85, vx: 0, vy: 0 };
  for (let i = 0; i < 50; i += 1) marble = stepMarble(marble, [right]).marble;
  assert.ok(marble.x > 2.2, `right ramp x ${marble.x}`);
  assert.ok(marble.vx > 0);
  assert.equal(JSON.stringify(right), before);

  let left = { id: 'm', x: 2.6, y: 1.85, vx: 0, vy: 0 };
  const leftRamp = [{ id: 'r', kind: 'ramp', col: 1, row: 2, tilt: 'L' }];
  for (let i = 0; i < 50; i += 1) left = stepMarble(left, leftRamp).marble;
  assert.ok(left.x < 1.8, `left ramp x ${left.x}`);

  const bell = runMarble([{ id: 'b', kind: 'bell', col: 1, row: 2, tilt: 'R', note: 2 }], { x: 1.4, y: 1.9 });
  const chimes = bell.events.filter((event) => event.type === 'chime');
  assert.equal(chimes.length, 1);
  assert.equal(chimes[0].note, 2);
  assert.equal(bell.lost, false);

  const cup = runMarble([{ id: 'c', kind: 'cup', col: 3, row: 3 }], { x: 3.5, y: 2.6 });
  assert.equal(cup.marble.caught, 'c');
  assert.equal(cup.events.filter((event) => event.type === 'cup').length, 1);

  const home = runMarble([], { x: 3, y: 6.2 });
  assert.equal(home.marble, null);
  assert.ok(home.events.some((event) => event.type === 'basket'));
  assert.equal(home.lost, false);
  assert.ok(home.events.every((event) => event.type !== 'fail'));

  const curve = runMarble([
    { id: 'a', kind: 'ramp', col: 0, row: 0, tilt: 'R' },
    { id: 'u', kind: 'curve', col: 1, row: 1, turn: 0 },
  ], { x: 1, y: -0.2 }, 240);
  assert.ok(curve.frames.some((frame) => frame.x > 2.6 && frame.y > 1.4));
});

test('every picture job can be finished, and a basket is not a miss', () => {
  assert.equal(goalMet(jobById('bell'), [{ type: 'cup', col: 4 }, { type: 'chime' }]), false);
  assert.equal(goalMet(jobById('bell'), [{ type: 'chime' }, { type: 'cup', col: 4 }]), true);
  assert.equal(goalMet(jobById('far'), [{ type: 'cup', col: 2 }]), false);
  assert.equal(goalMet(jobById('far'), [{ type: 'cup', col: 6 }]), true);
  assert.equal(goalMet(jobById('cup'), [{ type: 'basket' }]), false);
  assert.equal(goalMet(jobById('free'), [{ type: 'cup', col: 1 }]), false);
  assert.deepEqual(freshProgress().done, []);
  for (const job of JOBS) {
    assert.equal(jobOpen(freshProgress(), job.id), job.id === 'cup' || job.id === 'free', job.id);
  }
  let progress = freshProgress();
  for (const job of JOBS) {
    const pieces = worldPieces(job, buildSample(job));
    const seen = new Set();
    for (const piece of pieces) {
      for (const cell of cellsOf(piece)) {
        assert.equal(seen.has(cell), false, `${job.id} ${cell}`);
        seen.add(cell);
      }
    }
    if (!job.goal) continue;
    const run = runMarble(pieces, spawnAt(job));
    assert.equal(run.lost, false, job.id);
    assert.equal(goalMet(job, run.events), true, `${job.id} ${run.events.map((event) => event.type).join(',')}`);
    assert.equal(pieces.length, worldPieces(job, buildSample(job)).length);
    progress = noteDone(progress, job.id);
  }
  assert.equal(nextJobId(progress), 'free');
  assert.equal(noteDone(progress, 'cup'), progress);
  const cancelled = gestureAction({ cancelled: true, fromTray: true, overBoard: true, moved: 40 });
  assert.equal(cancelled, 'none');
  assert.equal(gestureAction({ fromTray: true, overBoard: true, moved: 20 }), 'place');
  assert.equal(gestureAction({ fromTray: true, overBoard: false, moved: 30 }), 'none');
  assert.equal(gestureAction({ fromTray: false, moved: 4, erase: true }), 'return');
  assert.equal(gestureAction({ fromTray: false, overTray: true, moved: 20 }), 'return');
  assert.equal(gestureAction({ fromTray: false, overBoard: true, moved: 4 }), 'tilt');
  assert.equal(gestureAction({ fromTray: false, overBoard: true, moved: 24 }), 'move');
  const job = jobById('cup');
  assert.equal(remaining(job, [], 'ramp'), 4);
  assert.equal(remaining(job, buildSample(job), 'ramp'), 2);
  assert.equal(remaining(job, buildSample(job), 'cup'), 0);
});

test('saves keep finished cards, and junk cannot invent a piece', () => {
  assert.equal(parseSave('nope').progress.done.length, 0);
  assert.equal(parseSave(null).progress.free.length, 0);
  assert.deepEqual(parseSave('[]'), freshSession());
  const junk = parseSave(JSON.stringify({
    done: ['nope', 'cup', 'cup', 4, 'bell'],
    free: [
      { kind: 'rocket', x: 0, y: 0 },
      { id: 'bad', kind: 'ramp', col: -2, row: 0 },
      { id: 'ok', kind: 'ramp', col: 1, row: 1, tilt: 'L' },
      { id: 'ok', kind: 'cup', col: 4, row: 4 },
    ],
    drafts: {
      far: [{ id: 'd', kind: 'chute', col: 6, row: 3 }],
      nope: [{ id: 'z', kind: 'ramp', col: 0, row: 0 }],
    },
    coins: 12,
  }));
  assert.deepEqual(junk.progress.done, ['cup', 'bell']);
  assert.equal(junk.progress.free.length, 1);
  assert.equal(junk.progress.free[0].tilt, 'L');
  assert.equal(junk.drafts.far[0].kind, 'chute');
  assert.equal(junk.drafts.nope, undefined);
  assert.equal(junk.progress.coins, undefined);

  const store = memory();
  const progress = { ...freshProgress(), done: ['cup'], free: [{ id: 'f', kind: 'bell', col: 2, row: 2, tilt: 'R', note: 1 }] };
  saveSession({ progress, drafts: { bell: [{ id: 'b', kind: 'cup', col: 3, row: 3 }] } }, store);
  const loaded = loadSession(store);
  assert.deepEqual(loaded.progress.done, ['cup']);
  assert.equal(loaded.progress.free[0].kind, 'bell');
  assert.equal(loaded.drafts.bell[0].kind, 'cup');
});

test('tray buttons, cards, and the lever stay large on an iPad', () => {
  for (const [width, height, insets] of IPAD_VIEWS) {
    for (const kinds of [4, 7]) {
      const box = controlBox(width, height, insets, kinds);
      assert.ok(box.tray >= MIN_TAP, `tray ${width}x${height}`);
      assert.ok(box.lever >= MIN_TAP, `lever ${width}x${height}`);
      assert.ok(box.bar >= MIN_TAP, `bar ${width}x${height}`);
      assert.ok(box.cell >= 64, `cell ${width}x${height} ${box.cell}`);
    }
    const cards = cardBox(width, height, insets, 6);
    assert.ok(cards.card >= MIN_TAP, `card ${width}x${height} ${cards.card}`);
  }
});

test('two marbles collide and a ramp sets one spinning', () => {
  let world = {
    marbles: [
      { id: 'a', x: 2, y: 3, vx: 2.4, vy: 0 },
      { id: 'b', x: 2.45, y: 3, vx: 0, vy: 0 },
    ],
    pieces: [],
  };
  let clacks = 0;
  for (let i = 0; i < 30; i += 1) {
    world = stepWorld(world, 1 / 60);
    clacks += world.events.filter((event) => event.type === 'clack').length;
  }
  const a = world.marbles.find((marble) => marble.id === 'a');
  const b = world.marbles.find((marble) => marble.id === 'b');
  assert.ok(b.vx > 0.15, `passed speed ${b.vx}`);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 0.28);
  assert.ok(clacks >= 1);

  let marble = { id: 'm', x: 1.4, y: 1.85, vx: 0, vy: 0, angle: 0 };
  const ramp = [{ id: 'r', kind: 'ramp', col: 1, row: 2, tilt: 'R' }];
  for (let i = 0; i < 60; i += 1) marble = stepMarble(marble, ramp).marble;
  assert.ok(Math.abs(marble.angle) > 0.4, `spin ${marble.angle}`);
  assert.equal(marble.caught || null, null);
});

test('Audrey keeps her hair', () => {
  const svg = audreySvg();
  assert.match(svg, new RegExp(CAST.audrey.hair));
  assert.match(svg, new RegExp(SKIN));
  assert.match(svg, /ponytail|M\d|path/i);
  assert.doesNotMatch(svg, /#8D5524|#C68642|#FFDBAC|#E0AC69|#F1C27D/i);
});

test('mount opens the pegboard from one tap and destroy drops its listeners', () => {
  installHost();
  const audio = audioStub();
  let homes = 0;
  const moveBefore = hostCount('pointermove');
  const cancelBefore = hostCount('pointercancel');
  const root = createEl('div');
  const game = mountGame(root, {
    audio,
    onHome() { homes += 1; },
  });
  assert.equal(root.querySelector('.mr').dataset.view, 'gate');
  assert.ok(root.querySelector('.mr-play'));
  assert.equal(hostCount('pointermove'), moveBefore + 1);
  assert.ok(hostCount('pointercancel') > cancelBefore);

  fire(root.querySelector('.mr-play'), 'pointerdown');
  assert.ok(audio.calls.includes('unlock'));
  assert.equal(root.querySelector('.mr').dataset.view, 'build');
  assert.equal(root.querySelector('.mr').dataset.job, 'cup');
  assert.ok(root.querySelector('.mr-lever'));
  assert.ok(root.querySelector('.mr-tray'));

  fire(root.querySelector('.home-btn'), 'pointerdown');
  assert.equal(homes, 1);

  game.destroy();
  assert.equal(root.querySelector('.mr'), null);
  assert.equal(hostCount('pointermove'), moveBefore);
  assert.doesNotThrow(() => game.destroy());
});

test('dev shortcuts hold a rolling marble and a finished card', () => {
  installHost();
  const rolling = createEl('div');
  const rollGame = mountGame(rolling, { audio: audioStub(), onHome() {}, dev: { name: 'roll', at: '90' } });
  assert.equal(rolling.querySelector('.mr').dataset.view, 'build');
  assert.equal(rolling.querySelector('.mr').dataset.job, 'bell');
  assert.ok(rolling.querySelector('.mr-marble'));
  assert.equal(rolling.querySelector('.mr-check'), null);
  rollGame.destroy();

  const done = createEl('div');
  const nodGame = mountGame(done, { audio: audioStub(), onHome() {}, dev: { name: 'nod' } });
  const screen = done.querySelector('.mr');
  assert.equal(screen.dataset.job, 'bell');
  assert.ok(screen.classList.contains('is-hold'));
  assert.ok(screen.classList.contains('is-done'));
  assert.ok(done.querySelector('.mr-check'));
  assert.ok(done.querySelector('.mr-marble'));
  nodGame.destroy();

  const shelf = createEl('div');
  const shelfGame = mountGame(shelf, { audio: audioStub(), onHome() {}, dev: 'shelf' });
  assert.equal(shelf.querySelector('.mr').dataset.view, 'shelf');
  assert.equal(shelf.querySelectorAll('.mr-card').length, JOBS.length);
  shelfGame.destroy();
});

function createEl(tag = 'div') {
  const el = {
    tagName: String(tag).toUpperCase(),
    children: [],
    parent: null,
    className: '',
    attrs: {},
    dataset: {},
    style: {},
    text: '',
    hidden: false,
    isConnected: true,
    listeners: {},
  };
  const names = () => el.className.split(/\s+/).filter(Boolean);
  el.classList = {
    contains: (name) => names().includes(name),
    add(...list) {
      const set = new Set(names());
      for (const name of list) set.add(name);
      el.className = [...set].join(' ');
    },
    remove(...list) {
      const drop = new Set(list);
      el.className = names().filter((name) => !drop.has(name)).join(' ');
    },
    toggle(name, force) {
      const has = names().includes(name);
      const on = force == null ? !has : Boolean(force);
      if (on) el.classList.add(name);
      else el.classList.remove(name);
      return on;
    },
  };
  el.addEventListener = (type, fn) => {
    (el.listeners[type] ||= []).push(fn);
  };
  el.removeEventListener = (type, fn) => {
    el.listeners[type] = (el.listeners[type] || []).filter((item) => item !== fn);
  };
  el.setAttribute = (key, value) => {
    el.attrs[key] = String(value);
    if (key === 'class') el.className = String(value);
  };
  el.setPointerCapture = () => {};
  el.releasePointerCapture = () => {};
  el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600 });
  el.focus = () => {};
  el.appendChild = (child) => {
    child.parent = el;
    child.isConnected = true;
    el.children.push(child);
    return child;
  };
  el.remove = () => {
    if (el.parent) el.parent.children = el.parent.children.filter((child) => child !== el);
    el.parent = null;
    el.isConnected = false;
  };
  el.closest = (selector) => {
    let node = el;
    while (node) {
      if (selectorMatches(node, selector)) return node;
      node = node.parent;
    }
    return null;
  };
  Object.defineProperty(el, 'textContent', {
    get() {
      return `${el.text}${el.children.map((child) => child.textContent).join('')}`.trim();
    },
    set(value) {
      el.text = String(value);
      el.children = [];
    },
  });
  Object.defineProperty(el, 'innerHTML', {
    set(html) {
      el.children = parseChildren(String(html));
      for (const child of el.children) child.parent = el;
      el.text = '';
    },
  });
  el.querySelector = (selector) => queryAll(el, selector)[0] || null;
  el.querySelectorAll = (selector) => queryAll(el, selector);
  return el;
}

function applyAttrs(el, raw) {
  const re = /([A-Za-z_:][-A-Za-z0-9_:.]*)(?:\s*=\s*"([^"]*)")?/g;
  let match;
  while ((match = re.exec(raw))) {
    const key = match[1];
    if (key === '/') continue;
    const value = match[2] ?? '';
    el.attrs[key] = value;
    if (key === 'class') el.className = value;
    else if (key === 'hidden') el.hidden = true;
    else if (key.startsWith('data-')) {
      const name = key.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
      el.dataset[name] = value;
    }
  }
}

function parseChildren(html) {
  const holder = createEl('div');
  const stack = [holder];
  const re = /<\/([a-zA-Z0-9]+)>|<([a-zA-Z0-9]+)([^>]*?)(\/?)>|([^<]+)/g;
  let match;
  while ((match = re.exec(html))) {
    if (match[1]) {
      for (let i = stack.length - 1; i > 0; i -= 1) {
        if (stack[i].tagName === match[1].toUpperCase()) {
          stack.length = i;
          break;
        }
      }
    } else if (match[2]) {
      const el = createEl(match[2]);
      applyAttrs(el, match[3] || '');
      stack[stack.length - 1].children.push(el);
      el.parent = stack[stack.length - 1];
      const selfClosing = match[4] === '/' || /\/\s*$/.test(match[3] || '');
      if (!selfClosing) stack.push(el);
    } else if (match[5] && match[5].trim()) {
      stack[stack.length - 1].text += match[5].trim();
    }
  }
  return holder.children;
}

function selectorMatches(el, selector) {
  let rest = selector;
  const tag = /^[a-zA-Z0-9]+/.exec(rest);
  if (tag) {
    if (el.tagName !== tag[0].toUpperCase()) return false;
    rest = rest.slice(tag[0].length);
  }
  const classes = [...rest.matchAll(/\.([A-Za-z0-9_-]+)/g)].map((item) => item[1]);
  for (const name of classes) {
    if (!el.classList.contains(name)) return false;
  }
  const attrs = [...rest.matchAll(/\[([A-Za-z0-9_-]+)(?:="([^"]*)")?\]/g)];
  if (!tag && !classes.length && !attrs.length) return false;
  for (const [, key, value] of attrs) {
    const have = key.startsWith('data-')
      ? el.dataset[key.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())]
      : el.attrs[key];
    if (value == null) {
      if (have == null || have === '') return false;
    } else if (String(have ?? '') !== value) return false;
  }
  return true;
}

function queryAll(el, selector) {
  const parts = selector.trim().split(/\s+/);
  let layer = [el];
  for (const part of parts) {
    const next = [];
    const visit = (node) => {
      for (const child of node.children || []) {
        if (selectorMatches(child, part)) next.push(child);
        visit(child);
      }
    };
    for (const node of layer) visit(node);
    layer = next;
  }
  return layer;
}

function hostCount(type) {
  return (globalThis.listeners?.get(type) || []).length;
}

function installHost() {
  const listeners = new Map();
  globalThis.listeners = listeners;
  const add = (type, fn) => {
    const list = listeners.get(type) || [];
    list.push(fn);
    listeners.set(type, list);
  };
  const remove = (type, fn) => {
    listeners.set(type, (listeners.get(type) || []).filter((item) => item !== fn));
  };
  globalThis.addEventListener = add;
  globalThis.removeEventListener = remove;
  globalThis.window = globalThis;
  globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 16);
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
  globalThis.document = { createElement: (tag) => createEl(tag) };
  globalThis.localStorage = memory();
  globalThis.performance = { now: () => Date.now() };
}

function fire(el, type, extra = {}) {
  const event = {
    type,
    cancelable: true,
    pointerId: 1,
    button: 0,
    clientX: 10,
    clientY: 10,
    target: el,
    currentTarget: el,
    preventDefault() {},
    stopPropagation() {},
    stopImmediatePropagation() {},
    ...extra,
  };
  for (const fn of [...(el.listeners[type] || [])]) fn(event);
}

function audioStub() {
  return {
    calls: [],
    unlockFromGesture() { this.calls.push('unlock'); },
    tone() { this.calls.push('tone'); },
    chime() {},
    golden() {},
    ready() {},
    celebrate() {},
    pop() {},
  };
}
