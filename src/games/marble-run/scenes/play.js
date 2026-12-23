// The play scene: the board, the basket, the dewdrop, the sleepers, Pip and Audrey. Also free play (the canopy).
import { CHAPTERS, PUZZLE_LINES } from '../data/story.js';
import { SPECIES } from '../data/species.js';
import { px, unpx } from '../layout.js';
import { Audrey, Pip } from '../render/characters.js';
import { DRAW_SCALE, TRAIL_SECONDS, drawBead, drawDrop, drawSpray } from '../render/drop.js';
import { drawLog, drawWheel, paintDewLeaf, paintGround, paintMidground, paintPerch, paintScenery, sprite, tileCanvas } from '../render/board.js';
import { HOURS, hourOf } from '../render/palette.js';
import { plantSprite } from '../render/plants.js';
import { drawLimb } from './forest.js';
import { drawVisitor } from '../render/visitors.js';
import { TAU, clamp, lerp, rng, rr } from '../render/recipes.js';
import { finish, paintLight, paintPlate, paintWorld } from '../render/scenes.js';
import { BOARD, DT, create, over, pieceSegs, step, won } from '../sim.js';
import { solutionOf, FREE_ALL_LIMITS, FREE_ORDER, PIECE_NAMES, STRAIGHT, SWAPPABLE, TURNABLE, afterSuccess, createUndo, curlAfterSplash, distanceTo, frontier, guessStone, hintFor, indexOfPuzzle, isCurled, leftInTray, makePiece, mendAfterDrink, nudge, snap, swapped, trayOf, turned, freeField, usesIdea } from '../rules.js';
import { bindPress } from '../../../press.js';
import { ease as easing } from '../../../kit/motion.js';
import { FINGER, hits } from '../../../kit/touch.js';
import { beads, h, pod, place, speechLeaf } from '../ui/pods.js';

const SIM_KINDS = ['leaf', 'longleaf', 'moss', 'cap', 'bowl', 'seesaw', 'wheel'];
const deg = (d) => (d * Math.PI) / 180;

export function createPlay(G, args) {
  const free = !!args.free;
  const puzzle = free ? null : G.PUZZLE_BY_ID[args.puzzleId];
  const save = G.save;
  const hourKey = free ? 'morning' : hourOf(puzzle);
  const hr = HOURS[hourKey];
  const chapterDef = puzzle ? CHAPTERS[puzzle.chapter - 1] : null;
  const firstOfChapter = !!puzzle && PUZZLE_FIRST(puzzle);
  let slotIndex = free ? (args.slot ?? save.free.slot) : 0;
  const lines = puzzle ? PUZZLE_LINES[puzzle.id] : null;
  const S = {
    placed: [], selected: null, tile: null, drag: null, rot: null,
    undo: createUndo(), hintLevel: 0, hint: null, hintBusy: false,
    want: {}, sim: null, run: null, phase: 'build', solved: false, signUp: false, guess: null, guessing: false, guessDone: false,
    plants: [], bend: new Map(), fx: [], spray: [], soaks: [], trails: new Map(), squash: new Map(), wob: new Map(), said: new Set(),
    idle: 0, wiggles: 0, afterRun: 0, ready: true, firefly: null,
  };
  let dead = false;

  // ---- the field and the pieces ----------------------------------------------------------------------------------
  const woken = () => !!puzzle && !!save.woken[puzzle.id];
  const slot = () => save.free.slots[slotIndex] || { pieces: [], dews: [], seedlings: [] };
  const loadSlot = () => {
    const s = slot();
    S.placed = [...s.pieces.map((p) => ({ ...p })), ...s.dews.map((d, i) => ({ id: `d${i}`, kind: 'dew', ...d })), ...s.seedlings.map((d, i) => ({ id: `s${i}`, kind: 'seedling', ...d }))];
  };
  if (free) {
    loadSlot();
  } else {
    S.placed = (save.pieces[puzzle.id] || []).map((p) => ({ ...p }));
    save.story.puzzle = puzzle.id;
    G.touchSave();
  }
  const field = () => {
    if (!free) return puzzle;
    const dews = S.placed.filter((p) => p.kind === 'dew');
    const seeds = S.placed.filter((p) => p.kind === 'seedling');
    return freeField({ dews, seedlings: seeds });
  };
  const simPieces = () => S.placed.filter((p) => SIM_KINDS.includes(p.kind));
  const targets = () => field().targets;
  const sources = () => field().sources;
  const trayList = () => (free ? FREE_ORDER.map((k) => ({ kind: k, count: FREE_ALL_LIMITS[k] })) : trayOf(puzzle));
  const left = (kind) => (free ? FREE_ALL_LIMITS[kind] - S.placed.filter((p) => p.kind === kind).length : leftInTray(puzzle, S.placed, kind));

  function persist() {
    if (free) {
      const s = { pieces: S.placed.filter((p) => SIM_KINDS.includes(p.kind)).map((p) => ({ ...p })), dews: S.placed.filter((p) => p.kind === 'dew').map(({ x, y, drops, mass }) => ({ x, y, drops, mass })), seedlings: S.placed.filter((p) => p.kind === 'seedling').map(({ x, y, vmax }) => ({ x, y, vmax })) };
      save.free.slots[slotIndex] = s;
      save.free.slot = slotIndex;
    } else if (S.placed.length) save.pieces[puzzle.id] = S.placed.map((p) => ({ ...p }));
    else delete save.pieces[puzzle.id];
    G.touchSave();
  }
  function rebuildSim() {
    const f = field();
    S.sim = create({ ...f, fixed: f.fixed || [] }, simPieces());
    S.trails.clear();
  }
  function describe() {
    const f = field();
    const bits = ['Board.'];
    for (const s of f.sources || []) bits.push(`A dewdrop hangs at the ${s.x < 3.5 ? 'top left' : s.x < 6.5 ? 'top middle' : 'top right'}.`);
    for (const t of f.targets || []) bits.push(`A ${SPECIES[t.id]?.name || 'seedling'} waits at the ${t.y > 6 ? 'bottom' : 'middle'}, ${t.x < 3.5 ? 'left' : t.x < 6.5 ? 'middle' : 'right'}.`);
    bits.push(`${S.placed.length} placed.`);
    return bits.join(' ');
  }

  // ---- sleepers ----------------------------------------------------------------------------------------------------
  function stemFor(t) {
    let best = BOARD.soil - t.y;
    for (const f of (puzzle?.fixed || [])) {
      if (f.type !== 'seg' || Math.abs(f.y1 - f.y2) > 1e-6 || f.y1 < t.y - 0.01) continue;
      if (Math.min(f.x1, f.x2) <= t.x + (t.w ?? 0.5) && Math.max(f.x1, f.x2) >= t.x - (t.w ?? 0.5)) best = Math.min(best, f.y1 - t.y);
    }
    return Math.max(0.25, best);
  }
  function buildPlants() {
    S.plants = targets().map((t) => {
      const sp = SPECIES[t.id] ? t.id : 'fiddlehead';
      const isOpen = free ? false : woken();
      return { t, sp, stem: free ? Math.max(0.25, BOARD.soil - t.y) : stemFor(t), tender: t.vmax < 90, open: isOpen ? 1 : 0, openT: isOpen ? 1 : 0, lean: 0, leanV: 0, flinch: 0, curl: free ? false : isCurled(save, puzzle.id, t.id), curlT: 0, mend: -1, done: isOpen && false, ring: -1, pollen: [], drunk: 0 };
    });
  }

  // ---- UI --------------------------------------------------------------------------------------------------------
  const ui = G.stage.ui;
  const speech = speechLeaf(() => G.repeatLine(), 'dew');
  const podHome = pod({ icon: 'home', label: 'Home', name: 'home', onPress: () => { G.sounds.press(); G.exit(); } });
  const podHint = pod({ icon: free ? 'guess' : 'hint', label: free ? 'Guess' : 'Hint', name: free ? 'guess' : 'hint', onPress: () => { G.sounds.press(); if (free) startGuess(); else doHint(); } });
  const podVisit = pod({ icon: 'forest', label: 'Forest', aria: 'Visit the forest', name: 'visit', onPress: () => { G.sounds.press(); G.go('forest'); } });
  const podUndo = pod({ icon: 'undo', label: 'Undo', name: 'undo', repeat: true, onPress: () => doUndo() });
  const podFall = pod({ icon: 'drop', label: 'Let it fall', aria: 'Let the dewdrop fall', name: 'letFall', big: true, cls: 'fall', iconSize: 40, onPress: () => letFall() });
  const pTurnL = pod({ icon: 'turnLeft', label: 'Turn', aria: 'Turn left', name: 'turnLeft', repeat: true, cls: 'panelpod', onPress: () => panelA(-1) });
  const pTurnR = pod({ icon: 'turnRight', label: 'Turn', aria: 'Turn right', name: 'turnRight', repeat: true, cls: 'panelpod', onPress: () => panelA(1) });
  const pSwap = pod({ icon: 'swap', label: 'Swap', name: 'swap', cls: 'panelpod', onPress: () => panelSwap() });
  const pPick = pod({ icon: 'pick', label: 'Pick up', name: 'pickUp', cls: 'panelpod', onPress: () => pickUpSelected() });
  const slotPods = free ? [0, 1, 2].map((i) => {
    const b = h('button', { type: 'button', class: 'pod slot', 'aria-label': `My canopy ${i + 1}`, 'data-name': `slot${i}` });
    const cv = h('canvas', { width: 168, height: 168 });
    b.append(cv);
    bindPress(b, () => switchSlot(i));
    return { b, cv };
  }) : [];
  const podClear = free ? pod({ icon: 'clear', label: 'Clear', aria: 'Empty this canopy', name: 'clear', onPress: () => clearAsk() }) : null;
  const podWatch = pod({ icon: 'eye', label: 'Just watch', name: 'watch', cls: 'hidden', onPress: () => chooseStone(0) });
  const podNot = pod({ icon: 'back', label: 'Not yet', name: 'notYet', cls: 'hidden', onPress: () => cancelGuess() });
  const ask = h('div', { class: 'clearask hidden' });
  const board = h('div', { class: 'sr', role: 'img', 'aria-label': '' });
  const tilesEl = [];
  const signEl = h('div', { class: 'chsign hidden', 'aria-hidden': 'true' });
  const card = h('div', { class: 'card hidden' });
  const stones = h('div', { class: 'stones hidden' });
  let stonesW = 0;
  const resultPods = [
    pod({ icon: 'next', label: 'Next', name: 'next', big: true, onPress: () => goNext() }),
    pod({ icon: 'again', label: 'Again', name: 'again', big: true, onPress: () => again() }),
    pod({ icon: 'forest', label: 'Forest', name: 'forest', big: true, onPress: () => G.go('forest') }),
  ];
  resultPods.forEach((p) => p.classList.add('hidden'));
  ui.append(board, speech.el, podHome, podHint, podVisit, podUndo, podFall, pTurnL, pTurnR, pSwap, pPick, signEl, card, stones, podWatch, podNot, ask, ...resultPods, ...slotPods.map((q) => q.b), ...(podClear ? [podClear] : []));

  const TILE_WORD = { leaf: 'Leaf', longleaf: 'Long', moss: 'Moss', cap: 'Spring', bowl: 'Cup', seesaw: 'Log', wheel: 'Wheel', dew: 'Dew', seedling: 'Plant' };
  function buildTiles() {
    tilesEl.forEach((t) => t.el.remove());
    tilesEl.length = 0;
    for (const { kind } of trayList()) {
      const b = h('button', { type: 'button', class: 'pod tile', 'aria-label': PIECE_NAMES[kind], 'data-kind': kind });
      const cv = tileCanvas(kind, 84, 2);
      b.append(cv, h('span', { class: 'tw' }, TILE_WORD[kind] || ''), h('span', { class: 'count' }));
      b.addEventListener('pointerdown', (e) => tileDown(e, kind));
      b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectTile(kind); } });
      ui.append(b);
      tilesEl.push({ kind, el: b, cv });
    }
    refreshTiles();
  }
  function refreshTiles() {
    for (const t of tilesEl) {
      const n = left(t.kind);
      t.el.querySelector('.count').innerHTML = beads(Math.max(0, n));
      t.el.classList.toggle('none', n <= 0);
      t.el.classList.toggle('lifted', S.tile === t.kind);
      t.el.setAttribute('aria-label', `${PIECE_NAMES[t.kind]}, ${Math.max(0, n)} left`);
    }
  }
  function selectTile(kind) {
    if (S.phase !== 'build' && S.phase !== 'after') return;
    if (left(kind) <= 0) return;
    S.tile = S.tile === kind ? null : kind;
    S.selected = null;
    G.sounds.lift();
    refreshTiles();
    refreshPanel();
    if (S.tile) G.say('g-place', { speak: false });
  }

  function layoutAll() {
    const L = G.L;
    place(speech.el, L.speech);
    speech.el.classList.toggle('phone', L.phone);
    place(podHome, L.home); place(podHint, L.hint);
    place(podWatch, L.portrait ? { x: L.undo.x + L.undo.w - 132, y: L.undo.y, w: 132, h: L.undo.h } : { x: L.hint.x - 10, y: L.hint.y, w: 124, h: L.hint.h });
    place(podNot, L.portrait ? { x: L.undo.x + L.undo.w - 272, y: L.undo.y, w: 132, h: L.undo.h } : { x: L.undo.x - 10, y: L.undo.y, w: 124, h: L.undo.h });
    place(podUndo, L.undo); place(podVisit, L.visit); place(podFall, L.fall);
    place(pTurnL, L.panel.turnLeft); place(pTurnR, L.panel.turnRight); place(pSwap, L.panel.swap); place(pPick, L.panel.pickUp);
    tilesEl.forEach((t, i) => place(t.el, L.tiles[i]));
    if (free) { slotPods.forEach((q, i) => place(q.b, L.slots[i])); place(podClear, L.clear); drawThumbs(); }
    place(ask, { x: L.board.x + L.board.w * 0.2, y: L.board.y + L.board.h * 0.3, w: L.board.w * 0.6, h: 200 });
    // success buttons: right column in landscape, a row at the bottom in portrait
    const sz = 96;
    resultPods.forEach((p, i) => {
      const r = L.portrait ? { x: L.w / 2 - (3 * sz + 2 * 16) / 2 + i * (sz + 16), y: L.board.y + L.board.h + 14, w: sz, h: sz } : { x: L.w - G.ins.right - 188 / 2 - sz / 2, y: G.ins.top + 20 + i * (sz + 14), w: sz, h: sz };
      place(p, r);
    });
    const bd = L.board;
    // the plant's fact card has its own place: well below the instruction bar, which grows with a long line, and clear of the buttons
    const barBottom = speech.el.getBoundingClientRect().bottom - G.stage.ui.getBoundingClientRect().top;
    const cardW = L.phone ? bd.w - 16 : bd.w * 0.76;
    const cardY = Math.max(bd.y + bd.h * (L.phone ? 0.08 : 0.06), L.speech.y + L.speech.h + 16, barBottom + 16);
    place(card, { x: bd.x + (bd.w - cardW) / 2, y: cardY, w: cardW, h: L.phone ? 96 : Math.min(112, bd.h * 0.2) });
    // the stones stand to the right of Audrey and Pip, never on them
    const sx0 = L.portrait || L.phone ? bd.x : Math.max(bd.x, L.pip.x + 78 * L.pip.s + 12);
    stonesW = bd.x + bd.w - sx0;
    place(stones, { x: sx0, y: L.portrait ? bd.y + bd.h + 10 : bd.y + bd.h + 8, w: stonesW, h: 64 });
    const signW = L.phone ? bd.w - 8 : Math.min(bd.w * 0.68, 500);
    place(signEl, { x: bd.x + bd.w * 0.5 - signW / 2, y: bd.y + bd.h * 0.075, w: signW, h: Math.min(bd.h * (L.phone ? 0.27 : 0.2), 112) });
    board.setAttribute('aria-label', describe());
    layoutStones();
    updateVisibility();
  }
  function layoutStones() {
    const L = G.L;
    const phone = true; // five wide stones everywhere, each for two columns of the board: 64 px or more, clear of the characters
    const n = 5;
    const unit = (stonesW || L.board.w) / n;
    stones.replaceChildren();
    for (let i = 0; i < n; i += 1) {
      const b = h('button', { type: 'button', class: 'stone', 'aria-label': phone ? `Guess ${i * 2 + 1} to ${i * 2 + 2}` : `Guess ${i + 1}`, 'data-i': i });
      b.textContent = phone ? `${i + 1}` : `${i + 1}`;
      b.style.cssText = `left:${i * unit + 2}px;width:${Math.max(unit - 4, 60)}px;height:64px`;
      b.addEventListener('pointerdown', (e) => { e.stopPropagation(); chooseStone(phone ? i * 2 + 1 : i + 1, b); });
      stones.append(b);
    }
  }
  function updateVisibility() {
    const play = (S.phase === 'build' || S.phase === 'after' || S.phase === 'swell' || S.phase === 'falling') && !S.guessing;
    const result = S.phase === 'success';
    for (const t of tilesEl) t.el.classList.toggle('hidden', !play);
    podFall.classList.toggle('hidden', !play);
    podUndo.classList.toggle('hidden', result || S.guessing);
    podHint.classList.toggle('hidden', result || S.guessing);
    podVisit.classList.toggle('hidden', result || S.guessing);
    for (const q of slotPods) q.b.classList.toggle('hidden', result || S.guessing);
    podClear?.classList.toggle('hidden', result || S.guessing);
    resultPods.forEach((p) => p.classList.toggle('hidden', !result));
    stones.classList.toggle('hidden', !S.guessing);
    podWatch.classList.toggle('hidden', !S.guessing);
    podNot.classList.toggle('hidden', !S.guessing);
    place(speech.el, G.L.speech);
    card.classList.toggle('hidden', !result);
    const running = S.phase === 'falling';
    podFall.querySelector('.w').innerHTML = running ? 'Let it<br>go back' : 'Let it fall';
    podFall.classList.toggle('back', running);
    podFall.setAttribute('aria-label', running ? 'Let it go back' : 'Let the dewdrop fall');
    podFall.classList.toggle('waits', S.phase === 'swell');
    refreshPanel();
  }
  function refreshPanel() {
    const sel = S.placed.find((p) => p.id === S.selected);
    const show = !!sel && (S.phase === 'build' || S.phase === 'after') && !S.guessing;
    const L = G.L;
    pPick.classList.toggle('hidden', !show);
    const turn = show && (TURNABLE.includes(sel.kind) || sel.kind === 'dew');
    pTurnL.classList.toggle('hidden', !turn);
    pTurnR.classList.toggle('hidden', !turn);
    const sw = show && (SWAPPABLE.includes(sel.kind) || sel.kind === 'dew' || sel.kind === 'seedling');
    pSwap.classList.toggle('hidden', !sw);
    if (show && sel.kind === 'dew') {
      pTurnL.querySelector('.w').textContent = 'Fewer'; pTurnR.querySelector('.w').textContent = 'More'; pSwap.querySelector('.w').textContent = sel.mass === 2 ? 'Small' : 'Big';
      pTurnL.setAttribute('aria-label', 'Fewer drops'); pTurnR.setAttribute('aria-label', 'More drops'); pSwap.setAttribute('aria-label', 'Change the size of the drop');
    } else if (show && sel.kind === 'seedling') {
      pSwap.querySelector('.w').textContent = sel.vmax === 99 ? 'Any drop' : 'Gentle'; pSwap.setAttribute('aria-label', sel.vmax === 99 ? 'Drinks any drop. Tap for gentle drops only' : 'Drinks gentle drops only. Tap for any drop');
    } else {
      pTurnL.querySelector('.w').textContent = 'Turn'; pTurnR.querySelector('.w').textContent = 'Turn'; pSwap.querySelector('.w').textContent = 'Swap';
      pTurnL.setAttribute('aria-label', 'Turn left'); pTurnR.setAttribute('aria-label', 'Turn right'); pSwap.setAttribute('aria-label', 'Swap');
    }
  }

  // ---- placing, turning, picking up -----------------------------------------------------------------------------------
  const boardOf = (cx, cy) => unpx(G.L, cx, cy);
  const inBoard = (cx, cy, pad = 0.25) => { const b = boardOf(cx, cy); return b.x > -pad && b.x < 10 + pad && b.y > -pad && b.y < 8 + pad; };
  function commit(next, { sound = 'place', saveNow = true } = {}) {
    S.undo.push(S.placed);
    S.placed = next;
    if (saveNow) persist();
    rebuildSim();
    refreshTiles();
    G.markPieces();
    board.setAttribute('aria-label', describe());
    refreshProxies();
    if (sound) G.sounds[sound]?.();
    S.idle = 0;
    if (free) refreshFreeBg();
  }
  function freeLegal(p) {
    if (p.kind === 'dew') return p.y <= 3.5 && p.x >= 0.5 && p.x <= 9.5;
    if (p.kind === 'seedling') return p.x >= 0.5 && p.x <= 9.5 && p.y >= 1 && p.y <= 7.3;
    return true;
  }
  function placeNew(kind, bx, by) {
    if (left(kind) <= 0) return false;
    const base = makePiece(S.placed, kind, bx, by);
    if (kind === 'dew') Object.assign(base, { drops: 1, mass: 1 });
    if (kind === 'seedling') Object.assign(base, { vmax: 3.4 });
    return tryPlace(base, null);
  }
  /** Put `cand` on the board (nudged if need be). `old` is the piece it replaces (a move). */
  function tryPlace(cand, old) {
    const others = S.placed.filter((p) => !old || p.id !== old.id);
    if (cand.kind === 'dew' || cand.kind === 'seedling') {
      if (!freeLegal(cand)) { G.say('g-room', { speak: false }); return false; }
      commit([...others, cand]);
      S.selected = cand.id; S.tile = null;
      refreshPanel(); G.markPieces();
      return true;
    }
    const simOthers = others.filter((p) => SIM_KINDS.includes(p.kind));
    const r = nudge(field(), simOthers, cand);
    if (!r) { G.say('g-room', { speak: false }); G.sounds.nudge(); return false; }
    if (r.moved) { G.sounds.nudge(); }
    S.want[r.piece.id] = { x: cand.x, y: cand.y };
    commit([...others, r.piece]);
    S.selected = r.piece.id;
    S.tile = null;
    refreshPanel();
    return true;
  }
  function panelA(dir) {
    const sel = S.placed.find((p) => p.id === S.selected);
    if (!sel) return;
    G.sounds.turn(((sel.a || 0) / 15) + dir);
    if (sel.kind === 'dew') { const d = clamp((sel.drops || 1) + dir, 1, 3); if (d !== sel.drops) commit(S.placed.map((p) => (p.id === sel.id ? { ...p, drops: d } : p)), { sound: null }); return; }
    const t0 = turned(sel, dir);
    if (t0.a === sel.a) return;
    // she put it where she wanted it; a turn may let it go back there
    const want = S.want[sel.id] || { x: sel.x, y: sel.y };
    const t = { ...t0, x: want.x, y: want.y };
    const others = S.placed.filter((p) => p.id !== sel.id && SIM_KINDS.includes(p.kind));
    const r = nudge(field(), others, t);
    if (!r) { G.say('g-room', { speak: false }); return; }
    commit(S.placed.map((p) => (p.id === sel.id ? r.piece : p)), { sound: null });
    S.tweenA = { id: sel.id, from: sel.a, t: 0 };
  }
  function panelSwap() {
    const sel = S.placed.find((p) => p.id === S.selected);
    if (!sel) return;
    G.sounds.press();
    if (sel.kind === 'dew') return commit(S.placed.map((p) => (p.id === sel.id ? { ...p, mass: p.mass === 2 ? 1 : 2 } : p)), { sound: null }), refreshPanel();
    if (sel.kind === 'seedling') return commit(S.placed.map((p) => (p.id === sel.id ? { ...p, vmax: p.vmax === 99 ? 3.4 : 99 } : p)), { sound: null }), rebuildPlantsKeep(), refreshPanel();
    const sw0 = swapped(sel);
    const want = S.want[sel.id] || { x: sel.x, y: sel.y };
    const others = S.placed.filter((p) => p.id !== sel.id && SIM_KINDS.includes(p.kind));
    const swr = nudge(field(), others, { ...sw0, x: want.x, y: want.y });
    if (!swr) return;
    commit(S.placed.map((p) => (p.id === sel.id ? swr.piece : p)), { sound: null });
    G.say(sel.kind === 'seesaw' ? 'g-log-flip' : 'g-wheel-turn', { speak: false });
  }
  function pickUpSelected() {
    const sel = S.placed.find((p) => p.id === S.selected);
    if (!sel) return;
    commit(S.placed.filter((p) => p.id !== sel.id), { sound: 'lift' });
    S.selected = null;
    refreshPanel();
    if (free) { buildPlants(); }
  }
  function rebuildPlantsKeep() { buildPlants(); }
  function doUndo() {
    if (S.phase === 'swell' || S.phase === 'falling') return;
    const prev = S.undo.pop();
    G.sounds.undo();
    if (!prev) return;
    S.placed = prev;
    if (!prev.some((p) => p.id === S.selected)) S.selected = null;
    persist(); rebuildSim(); refreshTiles(); refreshPanel(); G.markPieces();
    if (free) { buildPlants(); refreshFreeBg(); }
    G.say('g-undo', { speak: false });
  }

  // ---- pointer input -----------------------------------------------------------------------------------------------------
  function tileDown(e, kind) {
    if (S.phase !== 'build' && S.phase !== 'after') return;
    if (S.signUp) liftSign();
    if (left(kind) <= 0) return;
    e.preventDefault();
    S.pending = { kind, id: null, sx: e.clientX, sy: e.clientY, moved: false, type: e.pointerType || 'mouse', tile: true };
    bindMove();
  }
  function bindMove() {
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }
  function unbindMove() {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
  }
  function dragPoint(e, d) {
    const b = boardOf(e.clientX, e.clientY);
    const lift = d.type === 'touch' || d.type === 'pen' ? 1 : 0;
    return { x: snap(b.x), y: snap(b.y - lift) };
  }
  function onMove(e) {
    const d = S.pending;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 8) return;
    if (!d.moved) {
      d.moved = true;
      S.tile = null;
      refreshTiles();
      if (d.id) { d.origin = S.placed.find((p) => p.id === d.id); G.sounds.lift(); }
    }
    if (d.rotate) return rotateMove(e, d);
    const pt = dragPoint(e, d);
    const base = d.origin ? { ...d.origin, x: pt.x, y: pt.y } : makePiece(S.placed, d.kind, pt.x, pt.y);
    if (!d.origin && d.kind === 'dew') Object.assign(base, { drops: 1, mass: 1 });
    if (!d.origin && d.kind === 'seedling') Object.assign(base, { vmax: 3.4 });
    const others = S.placed.filter((p) => !d.origin || p.id !== d.origin.id);
    let ghost = base;
    let ok = true;
    if (SIM_KINDS.includes(base.kind)) {
      const r = nudge(field(), others.filter((p) => SIM_KINDS.includes(p.kind)), base);
      if (r) ghost = r.piece; else ok = false;
    } else ok = freeLegal(base);
    S.drag = { piece: ghost, ok, at: { x: e.clientX, y: e.clientY }, over: inBoard(e.clientX, e.clientY), origin: d.origin || null, want: { x: base.x, y: base.y } };
  }
  function rotateMove(e, d) {
    const p = d.origin;
    const c = px(G.L, p.x, p.y);
    let a = (Math.atan2(e.clientY - c.y, e.clientX - c.x) * 180) / Math.PI;
    if (d.handleLeft) a = a > 0 ? a - 180 : a + 180;
    const snapA = clamp(Math.round(a / 15) * 15, -60, 60);
    const cur = S.placed.find((q) => q.id === p.id);
    if (snapA === (cur.a || 0)) return;
    const want = S.want[cur.id] || { x: cur.x, y: cur.y };
    const others = S.placed.filter((q) => q.id !== cur.id && SIM_KINDS.includes(q.kind));
    const rr0 = nudge(field(), others, { ...cur, a: snapA, x: want.x, y: want.y });
    if (!rr0) return;
    const t = rr0.piece;
    G.sounds.turn(snapA / 15);
    S.undoPending = S.undoPending || S.placed;
    S.placed = S.placed.map((q) => (q.id === cur.id ? t : q));
    rebuildSim(); G.markPieces();
  }
  function onUp(e) {
    const d = S.pending;
    unbindMove();
    S.pending = null;
    if (!d) return;
    const drag = S.drag;
    S.drag = null;
    if (d.rotate) { if (S.undoPending) { S.undo.push(S.undoPending); S.undoPending = null; persist(); } return; }
    if (!d.moved) {
      if (d.tile) selectTile(d.kind);
      else if (d.id) { S.selected = d.id; S.tile = null; G.sounds.lift(); refreshPanel(); refreshTiles(); }
      return;
    }
    if (!drag) return;
    const overTiles = isOverBasket(e.clientX, e.clientY);
    if (d.origin) {
      if (overTiles || !drag.over) { if (overTiles) { commit(S.placed.filter((p) => p.id !== d.origin.id), { sound: 'lift' }); S.selected = null; refreshPanel(); if (free) buildPlants(); } return; }
      if (!drag.ok) { G.say('g-room', { speak: false }); return; }
      if (drag.piece.x !== d.origin.x || drag.piece.y !== d.origin.y) {
        S.undo.push(S.placed);
        S.placed = S.placed.map((p) => (p.id === d.origin.id ? drag.piece : p));
        S.want[drag.piece.id] = drag.want;
        S.selected = drag.piece.id;
        persist(); rebuildSim(); G.markPieces(); G.sounds.place(); refreshPanel();
        if (free) { buildPlants(); refreshFreeBg(); }
      }
      return;
    }
    if (!drag.over || overTiles) return;
    if (!drag.ok) { G.say('g-room', { speak: false }); G.sounds.nudge(); return; }
    if (drag.piece.kind === 'dew' || drag.piece.kind === 'seedling') {
      commit([...S.placed, drag.piece]);
      S.selected = drag.piece.id; if (free) buildPlants(); refreshPanel();
      return;
    }
    tryPlace({ ...drag.piece, x: drag.want.x, y: drag.want.y }, null);
  }
  function isOverBasket(x, y) {
    for (const t of tilesEl) { if (hits(t.el.getBoundingClientRect(), x, y, 8)) return true; }
    return false;
  }
  function liftSign() {
    if (!S.signUp) return;
    S.signUp = false;
    signEl.classList.add('lift');
    G.later(520, () => signEl.classList.add('hidden'));
    if (puzzle && !S.said.has('invite')) { S.said.add('invite'); G.say(`${puzzle.id}-invite`); }
  }
  function handlePos(p) {
    const segs = pieceSegs(p)[0];
    if (!segs) return null;
    const high = segs.y1 <= segs.y2 ? [segs.x1, segs.y1, false] : [segs.x2, segs.y2, true];
    const dir = { x: high[2] ? 1 : -1, y: -0.2 };
    return { x: high[0] + dir.x * 0.35, y: high[1] - 0.45, left: !high[2] };
  }
  function boardDown(e) {
    if (G.changing && !G.uncovering) return;
    if (S.phase === 'success') return;
    if (S.signUp) { liftSign(); e.preventDefault(); return; }
    if (S.guessing) return;
    const L = G.L;
    const b = boardOf(e.clientX, e.clientY);
    const type = e.pointerType || 'mouse';
    S.idle = 0;
    const editing = S.phase === 'build' || S.phase === 'after';
    // a bead: tap to let it fall
    for (const s of sources()) {
      const c = px(L, s.x, s.y);
      if (hits({ left: c.x - FINGER * 0.7, right: c.x + FINGER * 0.7, top: c.y - FINGER * 0.7, bottom: c.y + FINGER * 0.7 }, e.clientX, e.clientY, 0) && S.phase !== 'swell' && S.phase !== 'falling' && (S.phase === 'build' || S.phase === 'after')) { letFall(); return; }
    }
    if (!editing) return;
    const sel = S.placed.find((p) => p.id === S.selected);
    if (sel && STRAIGHT.includes(sel.kind)) {
      const hp = handlePos(sel);
      if (hp) { const c = px(L, hp.x, hp.y); if (Math.hypot(e.clientX - c.x, e.clientY - c.y) < 36) { S.pending = { rotate: true, origin: sel, handleLeft: hp.left, sx: e.clientX, sy: e.clientY, moved: false, type }; bindMove(); return; } }
    }
    // a piece under the finger
    let best = null;
    let bd = 0.6;
    for (const p of S.placed) { const d = pieceDistance(p, b.x, b.y); if (d < bd) { bd = d; best = p; } }
    if (best) {
      S.pending = { id: best.id, kind: best.kind, sx: e.clientX, sy: e.clientY, moved: false, type, origin: best };
      bindMove();
      return;
    }
    if (S.tile && inBoard(e.clientX, e.clientY, 0.1)) { placeNew(S.tile, b.x, b.y); return; }
    if (S.selected) { S.selected = null; refreshPanel(); }
  }
  function pieceDistance(p, x, y) {
    if (p.kind === 'dew') return Math.max(0, Math.hypot(x - p.x, y - p.y) - 0.8);
    if (p.kind === 'seedling') return Math.max(0, Math.hypot(x - p.x, y - p.y) - 0.7);
    return distanceTo(p, x, y);
  }
  G.stage.input.onpointerdown = boardDown;

  // keyboard and switch control: Tab walks the controls and the placed pieces, Enter selects, arrows move by half a unit,
  // [ and ] turn, Delete picks up, Space lets the drop fall
  const proxies = h('div', { class: 'sr proxies' });
  ui.append(proxies);
  function refreshProxies() {
    proxies.replaceChildren();
    for (const p of S.placed) {
      const b = h('button', { type: 'button', 'aria-label': `${PIECE_NAMES[p.kind]} at ${p.x}, ${p.y}${p.a ? `, turned ${p.a} degrees` : ''}${S.selected === p.id ? ', selected' : ''}` });
      b.addEventListener('click', () => { if (S.phase === 'build' || S.phase === 'after') { S.selected = p.id; S.tile = null; refreshPanel(); refreshTiles(); } });
      proxies.append(b);
    }
  }
  function onKey(e) {
    if (S.phase !== 'build' && S.phase !== 'after') { if (e.key === ' ' && S.phase === 'falling') { e.preventDefault(); letFall(); } return; }
    const sel = S.placed.find((p) => p.id === S.selected);
    if (e.key === ' ' && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); letFall(); return; }
    if (!sel) return;
    const move = (dx, dy) => {
      const cand = { ...sel, x: clamp(sel.x + dx, 0.5, 9.5), y: clamp(sel.y + dy, 0.5, 7) };
      if (sel.kind === 'dew' || sel.kind === 'seedling') { if (freeLegal(cand)) { S.want[sel.id] = { x: cand.x, y: cand.y }; commit(S.placed.map((p) => (p.id === sel.id ? cand : p)), { sound: 'place' }); } return; }
      const r = nudge(field(), S.placed.filter((p) => p.id !== sel.id && SIM_KINDS.includes(p.kind)), cand);
      if (!r) { G.say('g-room', { speak: false }); return; }
      S.want[sel.id] = { x: cand.x, y: cand.y };
      commit(S.placed.map((p) => (p.id === sel.id ? r.piece : p)), { sound: 'place' });
    };
    if (e.key === 'ArrowLeft') { e.preventDefault(); move(-0.5, 0); } else if (e.key === 'ArrowRight') { e.preventDefault(); move(0.5, 0); } else if (e.key === 'ArrowUp') { e.preventDefault(); move(0, -0.5); } else if (e.key === 'ArrowDown') { e.preventDefault(); move(0, 0.5); } else if (e.key === '[') panelA(-1); else if (e.key === ']') panelA(1); else if (e.key === 'Delete' || e.key === 'Backspace') pickUpSelected();
  }
  window.addEventListener('keydown', onKey);

  // ---- hint, guess ---------------------------------------------------------------------------------------------------------
  function doHint() {
    if (S.phase === 'swell' || S.phase === 'falling' || S.phase === 'success' || S.hintBusy) return;
    S.hintLevel = Math.min(3, S.hintLevel + 1);
    const hnt = hintFor(puzzle.id, S.placed, S.hintLevel);
    S.hint = hnt;
    S.idle = 0;
    G.sounds.hint();
    if (hnt.level === 1) { G.say(`${puzzle.id}-hint1`); pointPip(hnt.at); }
    else if (hnt.level === 2) { G.say(`Pip shows one ${PIECE_NAMES[hnt.piece.kind].toLowerCase()}. Put it right here.`); pointPip(hnt.at); }
    else {
      G.say('g-hint-3');
      S.hintBusy = true;
      const before = S.placed;
      S.undo.push(before);
      S.placed = [];
      persist(); rebuildSim(); G.markPieces();
      hnt.pieces.forEach((p, i) => G.later(500 + i * 650, () => {
        S.placed = [...S.placed, { ...p }];
        pip.set('hop'); pointPip({ x: p.x, y: p.y });
        persist(); rebuildSim(); refreshTiles(); G.markPieces(); G.sounds.place();
        if (i === hnt.pieces.length - 1) { S.hintBusy = false; S.hint = null; pip.set('idle'); }
      }));
    }
  }
  function pointPip(at) {
    const L = G.L;
    const c = px(L, at.x, at.y);
    pip.dir = { x: c.x - L.pip.x, y: c.y - (L.pip.y - 40) };
    pip.set('pointing');
    audrey.set('pointing');
    pip.hopTo = { x: clamp(c.x, G.L.pip.x, G.L.pip.x + 140), t: 0 };
    G.later(3500, () => { if (pip.state === 'pointing') pip.set('idle'); if (audrey.state === 'pointing') audrey.set('basket'); });
  }
  function startGuess() {
    if (S.phase === 'swell' || S.phase === 'falling' || S.phase === 'success') return;
    S.guessing = true;
    G.say('g-guess-ask');
    updateVisibility();
  }
  function cancelGuess() {
    if (!S.guessing) return;
    G.sounds.press();
    S.guessing = false;
    updateVisibility();
    layoutAll();
    G.say(free ? 'g-free' : `${puzzle.id}-invite`, { speak: false });
  }
  function chooseStone(n, el) {
    if (!S.guessing) return;
    G.sounds.press();
    S.guessing = false;
    S.guessDone = true;
    S.guess = n > 0 ? n : null;
    if (n > 0) { S.firefly = { stone: n, state: 'sit', t: 0 }; } else G.say('g-guess-skip');
    updateVisibility();
    G.later(500, () => beginSwell());
  }

  // ---- free play: three kept canopies ------------------------------------------------------------------------------------
  function drawThumbs() {
    slotPods.forEach((q, i) => {
      q.b.classList.toggle('sel', i === slotIndex);
      const g = q.cv.getContext('2d');
      g.clearRect(0, 0, 168, 168);
      const sl = i === slotIndex ? { pieces: S.placed.filter((p) => SIM_KINDS.includes(p.kind)), dews: S.placed.filter((p) => p.kind === 'dew'), seedlings: S.placed.filter((p) => p.kind === 'seedling') } : save.free.slots[i];
      const k = 168 / 10 * 0.82;
      const ox = 168 * 0.09; const oy = 168 * 0.16;
      g.lineCap = 'round';
      if (!sl || (!sl.pieces.length && !sl.dews.length && !sl.seedlings.length)) {
        // an empty canopy: a sprout and its number
        g.strokeStyle = 'rgba(245,255,230,.75)'; g.lineWidth = 7; g.lineCap = 'round';
        g.beginPath(); g.moveTo(84, 118); g.lineTo(84, 74); g.stroke();
        g.fillStyle = 'rgba(245,255,230,.75)';
        for (const sd of [-1, 1]) { g.save(); g.translate(84, 78); g.rotate(sd * 0.9 - 1.57 + 1.57); g.beginPath(); g.ellipse(sd * 20, -8, 24, 11, sd * -0.5, 0, TAU); g.fill(); g.restore(); }
        g.font = "800 40px Grandstander"; g.textAlign = 'center'; g.fillStyle = '#F5FFE6'; g.fillText(String(i + 1), 84, 150);
        return;
      }
      for (const p of sl.pieces) {
        const col = p.kind === 'moss' ? '#C7F06A' : p.kind === 'cap' ? '#BFF7E8' : p.kind === 'seesaw' ? '#E6B27A' : p.kind === 'wheel' ? '#F5D08A' : '#F5FFE6';
        g.strokeStyle = col; g.lineWidth = 7;
        if (p.kind === 'seesaw') { g.beginPath(); g.moveTo(ox + (p.x - 1.5) * k, oy + p.y * k); g.lineTo(ox + (p.x + 1.5) * k, oy + p.y * k); g.stroke(); continue; }
        if (p.kind === 'wheel') { g.beginPath(); g.arc(ox + p.x * k, oy + p.y * k, 0.6 * k, 0, TAU); g.stroke(); continue; }
        for (const sg of pieceSegs(p)) { g.beginPath(); g.moveTo(ox + sg.x1 * k, oy + sg.y1 * k); g.lineTo(ox + sg.x2 * k, oy + sg.y2 * k); g.stroke(); }
      }
      g.fillStyle = '#BFF3EE'; for (const d of sl.dews) { g.beginPath(); g.arc(ox + d.x * k, oy + d.y * k, 8, 0, TAU); g.fill(); }
      g.fillStyle = '#FFD26A'; for (const d of sl.seedlings) { g.beginPath(); g.arc(ox + d.x * k, oy + d.y * k, 8, 0, TAU); g.fill(); }
    });
  }
  function switchSlot(i) {
    if (!free || i === slotIndex || S.phase === 'swell' || S.phase === 'falling') return;
    persist();
    slotIndex = i;
    save.free.slot = i;
    loadSlot();
    S.selected = null; S.tile = null; S.undo.clear();
    G.sounds.press();
    persist(); rebuildSim(); buildPlants(); refreshTiles(); refreshPanel(); G.markPieces(); G.paintBg(); drawThumbs();
  }
  function clearAsk() {
    if (!S.placed.length) return;
    G.sounds.press();
    ask.replaceChildren(h('div', { class: 'name' }, 'Empty this canopy?'));
    const keep = pod({ icon: 'forest', label: 'Keep it', name: 'keepForest', big: true, onPress: () => { ask.classList.add('hidden'); } });
    const go = pod({ icon: 'clear', label: 'Clear', name: 'startOver', big: true, onPress: () => { ask.classList.add('hidden'); commit([], { sound: 'lift' }); S.selected = null; refreshPanel(); buildPlants(); G.paintBg(); drawThumbs(); } });
    keep.style.cssText = 'position:relative;left:auto;top:auto;width:96px;height:96px';
    go.style.cssText = 'position:relative;left:auto;top:auto;width:96px;height:96px';
    const row = h('div', { class: 'row' }, keep, go);
    ask.append(row);
    ask.classList.remove('hidden');
    G.say('Empty this canopy? The leaves go back to the basket.');
  }
  let dewSig = '';
  const dewKey = () => JSON.stringify(S.placed.filter((p) => p.kind === 'dew').map((p) => [p.x, p.y]));
  function refreshFreeBg() { if (!free) return; const k = dewKey(); if (k !== dewSig) { dewSig = k; G.paintBg(); } drawThumbs(); }

  // ---- the run -----------------------------------------------------------------------------------------------------------
  function letFall() {
    if (S.phase === 'swell') return; // patience: a second tap while the bead grows does not take it back
    if (S.phase === 'falling') { endRun(true); return; }
    if (S.phase === 'success' || !S.ready || S.guessing) return;
    if (!sources().length) { G.say('Put a dew leaf on the board first.', { speak: false }); return; }
    G.sounds.press();
    if (S.signUp) liftSign();
    S.selected = null; S.tile = null; refreshPanel(); refreshTiles();
    if (puzzle?.guess && !S.guessDone) { startGuess(); return; }
    beginSwell();
  }
  function beginSwell() {
    if (S.phase === 'swell' || S.phase === 'falling') return;
    rebuildSim();
    buildPlants(); S.plants.forEach((p) => { p.curl = p.curl; });
    S.phase = 'swell';
    S.run = { t: 0, acc: 0, ev: 0, landed: false, first: false, said: new Set() };
    G.sounds.swell();
    if (!S.said.has('swell') && !free && puzzle.id === 'first-drop') { S.said.add('swell'); G.say('g-drop-swell'); }
    audrey.set('placing'); pip.set('thinking');
    updateVisibility();
  }
  function endRun(userAsked) {
    G.sounds.stopSwell(); G.sounds.slide(0);
    podFall.classList.remove('beckon');
    S.phase = 'after';
    S.run = null;
    S.ready = false;
    S.spray = []; S.fx = S.fx.filter((f) => f.type === 'bloom');
    rebuildSim();
    S.afterRun = 0;
    if (!S.solved) { buildPlantsKeepBloom(); }
    audrey.set('basket'); if (pip.state !== 'glad') pip.set('idle');
    updateVisibility();
    G.later(userAsked ? 300 : 800, () => { S.ready = true; });
  }
  function buildPlantsKeepBloom() {
    const keep = S.plants.map((p) => ({ open: p.open, curl: p.curl }));
    buildPlants();
    S.plants.forEach((p, i) => { if (!free && keep[i]) { p.curl = keep[i].curl; } });
  }
  function stepRun(dt) {
    const r = S.run;
    if (!r) return;
    if (S.phase === 'swell') {
      r.t += dt;
      if (r.t >= 1.6) {
        S.phase = 'falling'; r.t = 0;
        G.sounds.stopSwell();
        S.sim = create({ ...field(), fixed: field().fixed || [] }, simPieces());
        S.trails.clear();
        updateVisibility();
      }
      return;
    }
    r.acc += dt;
    let n = 0;
    while (r.acc >= DT && n < 4) {
      step(S.sim);
      r.acc -= DT;
      n += 1;
      handleEvents();
      if (won(S.sim) && !S.solved) win();
    }
    if (n === 4) r.acc = 0;
    r.t = S.sim.t;
    // sound of sliding follows the fastest drop on a surface
    let fastest = 0;
    for (const d of S.sim.drops) if (!d.dead && d.on) fastest = Math.max(fastest, Math.hypot(d.vx, d.vy));
    G.sounds.slide(fastest);
    if (S.sim.world.wheels.some((w) => Math.abs(w.w) > 0.1)) G.sounds.wheel();
    if (S.phase === 'falling' && !S.solved) watchStill(dt);
    if (S.phase === 'falling' && !S.solved && (over(S.sim) || S.sim.t > 22)) endRun(false);
  }
  function handleEvents() {
    const sim = S.sim;
    const r = S.run;
    const L = G.L;
    const u = L.board.u;
    while (r.ev < sim.events.length) {
      const e = sim.events[r.ev++];
      const at = (x, y) => px(L, x, y);
      if (e.type === 'fall') { if (!r.first) { r.first = true; G.sounds.fall(); } }
      else if (e.type === 'hit') { G.sounds.hit(e.mat, e.speed, e.owner); S.squash.set(e.id, { t: 0.09, k: 1 }); onHit(e); }
      else if (e.type === 'tip') { G.sounds.tip(); G.later(120, () => G.sounds.throw()); }
      else if (e.type === 'merge') { G.sounds.merge(); S.wob.set(e.id, 0.5); if (!S.said.has('merge') && !free) { S.said.add('merge'); G.say('g-merge', { speak: false }); } }
      else if (e.type === 'drink') {
        G.sounds.drink();
        landed(e.x, 7.3);
        const pl = S.plants.find((p) => p.t.id === e.target);
        if (pl) { pl.drunk += e.m; pl.flinch = 0; if (pl.curl && S.sim.targets.find((t) => t.id === e.target)?.done !== false) { /* mended at bloom */ } }
      } else if (e.type === 'bloom') {
        const pl = S.plants.find((p) => p.t.id === e.target);
        if (pl) bloom(pl);
      } else if (e.type === 'splash') {
        const pl = S.plants.find((p) => p.t.id === e.target);
        G.sounds.splash();
        landed(e.x, 7.3);
        if (pl) {
          const c = at(pl.t.x, pl.t.y);
          const ang = Math.atan2(-e.vy, -e.vx);
          for (let i = 0; i < 14; i += 1) {
            const a = ang + (i / 13 - 0.5) * deg(70) + (Math.random() - 0.5) * 0.15;
            const sp = u * (1.2 + Math.random() * 1.6);
            S.spray.push({ x: c.x + (Math.random() - 0.5) * u * 0.5, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.7, max: 0.7, r: 2.5 + Math.random() * 2.5 });
          }
          pl.flinch = 0.4; pl.leanDir = e.x < pl.t.x ? 1 : -1; pl.curl = true; pl.curlT = 0;
          if (!free) curlAfterSplash(save, puzzle.id, pl.t.id);
          G.touchSave();
        }
        audrey.set('crouching'); pip.set('thinking');
        G.later(2500, () => { if (!S.solved) { audrey.set('basket'); pip.set('idle'); } });
        if (!S.said.has('splash')) { S.said.add('splash'); G.say('g-splash'); }
      } else if (e.type === 'soil' || e.type === 'away') {
        landed(e.x, BOARD.soil);
        if (e.type === 'soil') {
          const c = at(e.x, BOARD.soil);
          S.fx.push({ type: 'soak', x: c.x, y: c.y - 0.1 * u, t: 0, max: 0.6 });
          S.soaks.push({ x: c.x, y: c.y, t: 0 });
          G.sounds.soak();
        }
        if (!S.said.has('soil') && !S.solved) { S.said.add('soil'); G.say('g-soil', { speak: false }); }
      } else if (e.type === 'sink') {
        onSink(e);
      }
    }
  }
  /** A landing: a ripple, a few droplets and a glint, and the leaf under it bends a few degrees and springs back. */
  function onHit(e) {
    if (G.reduced || e.speed < 1.2) return;
    const L = G.L;
    const u = L.board.u;
    const c = px(L, e.x, e.y + 0.12);
    const n = Math.min(12, 4 + Math.round(e.speed * 1.2));
    for (let i = 0; i < n; i += 1) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.3;
      const sp = u * (0.5 + Math.random() * 0.9) * (0.6 + Math.min(e.speed, 6) * 0.12);
      S.spray.push({ x: c.x + (Math.random() - 0.5) * u * 0.2, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.55, max: 0.55, r: 1.4 + Math.random() * 2.2 });
    }
    S.fx.push({ type: 'ripple', x: c.x, y: c.y + 0.04 * u, t: 0, max: 0.6 });
    S.fx.push({ type: 'glint', x: c.x, y: c.y - 0.05 * u, t: 0, max: 0.3 });
    const piece = S.placed.find((q) => q.id === e.owner);
    if (piece && STRAIGHT.includes(piece.kind) && !S.bend.has(piece.id)) {
      S.bend.set(piece.id, { t: 0, amp: deg(Math.min(5, 1.5 + e.speed * 0.7)), dir: Math.sign(e.x - piece.x) || 1 });
      G.markPieces();
    }
  }
  /** What a drop rests on, from the id of the owner of the surface it touched (a placed piece or a fixed piece of the scenery). */
  function surfaceMat(owner) {
    const piece = S.placed.find((q) => q.id === owner);
    if (piece) return piece.kind === 'moss' || piece.kind === 'wheel' ? 'moss' : piece.kind === 'cap' ? 'cap' : 'leaf';
    const fx = (puzzle?.fixed || []).find((q) => q.id === owner);
    if (fx) return fx.mat || (fx.type === 'seesaw' ? 'leaf' : 'wood');
    return 'leaf';
  }
  /** A drop that settles and stays: it soaks in. The line names what it rests on (never moss when there is none). */
  function onSink(e) {
    const c = px(G.L, e.x, e.y);
    S.fx.push({ type: 'soak', x: c.x, y: c.y, t: 0, max: 0.6 });
    G.sounds.soak();
    const guessed = S.guess && !S.landedDone;
    landed(e.x);
    if (guessed || S.solved || S.said.has('stall')) return;
    S.said.add('stall');
    const mat = surfaceMat(S.sim.drops.find((q) => q.id === e.id)?.on);
    G.say(mat === 'moss' ? 'g-stall' : mat === 'stone' || mat === 'wood' ? 'g-stall-hard' : 'g-stall-flat');
  }
  /** Nothing has moved for a few seconds: the drops soak in, so a run never hangs on a lip. */
  function watchStill(dt) {
    const r = S.run;
    const live = S.sim.drops.filter((d) => !d.dead && !d.bead);
    if (!live.length) { r.still = 0; return; }
    const fastest = Math.max(...live.map((d) => Math.hypot(d.vx, d.vy)));
    r.still = fastest < 0.15 ? r.still + dt : 0;
    podFall.classList.toggle('beckon', r.still > 2 && !G.reduced);
    if (r.still > 4) {
      for (const d of live) { d.dead = true; S.sim.events.push({ t: S.sim.t, type: 'sink', x: d.x, y: d.y, id: d.id }); }
      r.still = 0;
    }
  }
  function landed(x) {
    if (S.guess && !S.landedDone) {
      S.landedDone = true;
      const gs = guessStone(x);
      const hit = Math.ceil(gs / 2) === Math.ceil(S.guess / 2); // five stones, two columns each
      const f = S.firefly;
      if (f) { f.state = hit ? 'glow' : 'fly'; f.t = 0; f.toX = x; }
      G.sounds.firefly(hit);
      G.say(hit ? 'g-guess-hit' : 'g-guess-miss', { speak: true });
    }
  }
  function bloom(pl) {
    pl.openT = 1; pl.ring = 0; pl.arrive = 0;
    { const c = px(G.L, pl.t.x, pl.t.y); S.fx.push({ type: 'burst', x: c.x, y: c.y, t: 0, max: 1.1 }); }
    G.sounds.bloom();
    G.later(250, () => G.sounds.kree(true));
    audrey.set('glad'); pip.set('glad');
    for (let i = 0; i < 12; i += 1) pl.pollen.push({ x: (Math.random() - 0.5) * 1.2, y: 0, vy: -(0.6 + Math.random() * 0.8), life: 1.2 });
    if (pl.curl) { pl.mend = 0; G.sounds.mend(); if (!free) { mendAfterDrink(save, puzzle.id, pl.t.id, true); S.mended = true; G.say('g-mend'); } }
  }
  function win() {
    S.solved = true;
    S.phase = 'celebrate';
    S.celebrate = 0;
    G.sounds.slide(0);
    if (free) return;
    S.ownWay = !usesIdea(puzzle, S.placed);
    save.woken[puzzle.id] = save.woken[puzzle.id] || { curl: 0 };
    const w = save.woken[puzzle.id];
    if (w.plants) for (const k of Object.keys(w.plants)) w.plants[k] = 0;
    w.curl = 0;
    delete w.plants;
    save.story.puzzle = frontier(save.woken);
    persist();
  }
  function showSuccess() {
    S.phase = 'success';
    const sp = SPECIES[PUZZLE_LINES[puzzle.id].species] || { name: PUZZLE_LINES[puzzle.id].name };
    card.innerHTML = '';
    const note = PUZZLE_LINES[puzzle.id].note;
    card.append(h('div', { class: 'name' }, PUZZLE_LINES[puzzle.id].name || sp.name), h('div', { class: 'note' }, note));
    card.onpointerdown = () => G.speakLine(note);
    card.classList.remove('hidden');
    // the line a mend earned is spoken first, then the success line
    const mended = S.mended;
    const say = () => G.say(S.ownWay ? 'g-own-way' : `${puzzle.id}-success`);
    if (mended) G.later(2600, () => { if (S.phase === 'success') say(); }); else say();
    updateVisibility();
    layoutAll();
    if (firstOfChapter && chapterDef.idea.length && !S.ownWay) {
      chapterDef.idea.forEach((l, i) => G.later((mended ? 6200 : 3600) + i * 3200, () => { if (S.phase === 'success') G.say(l.id); }));
    }
  }
  function goNext() {
    const a = afterSuccess(puzzle);
    G.sounds.press();
    if (a.kind === 'puzzle') G.go('play', { puzzleId: a.id });
    else if (a.kind === 'rest') G.go('rest', { chapter: a.chapter, next: a.next });
    else { save.story.ending = true; G.touchSave(); G.go('ending'); }
  }
  function again() {
    G.sounds.press();
    S.phase = 'build'; S.solved = false; S.mended = false; S.ownWay = false; S.run = null; S.ready = true; S.landedDone = false; S.guessDone = !!puzzle?.guess ? S.guessDone : false;
    S.spray = []; S.fx = []; S.soaks = [];
    rebuildSim(); buildPlants();
    audrey.set('basket'); pip.set('idle');
    S.plants.forEach((p) => { p.open = 1; p.openT = 1; });
    card.classList.add('hidden');
    updateVisibility();
    G.say(`${puzzle.id}-invite`, { speak: false });
  }

  // ---- characters --------------------------------------------------------------------------------------------------------
  const audrey = new Audrey();
  audrey.set('basket');
  audrey.pose = { ...audrey.pose, ...{ basket: 1, lx: 4, ly: 24 } };
  const pip = new Pip();

  // ---- painting -------------------------------------------------------------------------------------------------------
  function paintBg(ctx, W, H, L) {
    const flavor = free ? 3 : puzzle.chapter;
    const seed = 11 + (free ? 99 : puzzle.chapter * 13);
    paintWorld(ctx, W, H, { hour: hourKey, flavor, seed, sunX: W * (flavor === 4 ? 0.9 : 0.82), moonX: W * 0.8, moonY: H * 0.1, board: L.board });
    paintPlate(ctx, W, H, L.board, hr, L.board.u * 1.0);
    paintLight(ctx, W, H, hourKey, L.board);
    paintMidground(ctx, L, { dry: !free && puzzle.chapter === 1, night: !!hr.night, seed });
    paintGround(ctx, L, { dry: !free && puzzle.chapter === 1 });
    if (!L.portrait) paintPerch(ctx, 0, L.hang.w * 0.97, L.audrey.y + 2, Math.max(14, L.board.u * 0.3));
    else if (L.phone) { paintPerch(ctx, 0, L.audrey.x + 80, L.audrey.y + 2, 18); paintPerch(ctx, L.pip.x - 70, W, L.pip.y + 2, 18); } else paintPerch(ctx, 0, L.pip.x + 130, L.audrey.y + 2, 18);
    if (free) paintCanopy(ctx, W, H, L);
    if (!free) paintScenery(ctx, L, puzzle, hr);
    for (const s of sources()) paintDewLeaf(ctx, L, s);
    finish(ctx, W, H, hr);
  }
  /** Free play has its own picture: the trunk of a tall canopy tree at the left, a limb reaching over the board, orchids and bromeliads on it. */
  function paintCanopy(ctx, W, H, L) {
    const S = Math.sqrt(W * H) / 886;
    const b = L.board;
    const tx = b.x - (L.portrait ? 4 : 34 * S);
    const tw = Math.max(40, (L.portrait ? 54 : 96) * S);
    ctx.save();
    // the trunk: bark with creases and a lit edge
    const g = ctx.createLinearGradient(tx - tw, 0, tx + tw * 0.3, 0);
    g.addColorStop(0, '#2A180C'); g.addColorStop(0.55, '#5E3E26'); g.addColorStop(1, '#8A5E38');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(tx - tw * 1.2, -10);
    ctx.bezierCurveTo(tx - tw * 0.2, H * 0.25, tx + tw * 0.1, H * 0.6, tx - tw * 0.4, H + 10);
    ctx.lineTo(tx - tw * 2, H + 10); ctx.lineTo(tx - tw * 2, -10); ctx.closePath(); ctx.fill();
    ctx.clip();
    const r = rng(44);
    ctx.strokeStyle = 'rgba(25,12,5,.45)'; ctx.lineCap = 'round';
    for (let i = 0; i < 9; i += 1) { ctx.lineWidth = 2 + r() * 3; ctx.beginPath(); const x0 = tx - tw * (0.1 + r() * 1.3); ctx.moveTo(x0, 0); ctx.bezierCurveTo(x0 + 8, H * 0.3, x0 - 12, H * 0.7, x0 + 4, H); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,225,160,.35)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(tx - tw * 0.1, 0); ctx.bezierCurveTo(tx + tw * 0.1, H * 0.3, tx + tw * 0.2, H * 0.6, tx - tw * 0.3, H); ctx.stroke();
    for (let i = 0; i < 40; i += 1) { ctx.fillStyle = `rgba(${90 + r() * 60 | 0},${150 + r() * 60 | 0},${40 + r() * 40 | 0},.85)`; ctx.beginPath(); ctx.arc(tx - tw * (0.1 + r() * 1.2), r() * H, (3 + r() * 6) * S, 0, TAU); ctx.fill(); }
    ctx.restore();
    // a limb reaches over the top of the board
    drawLimb(ctx, W, H, 0, S, hr, 77, [tx - tw * 0.2, b.y + b.h * 0.09, tx + b.w * 0.25, b.y + b.h * 0.05, b.x + b.w * 0.62, b.y + b.h * 0.12]);
    // an orchid, a bromeliad and a staghorn live on it and in the corners
    const put = (id, x, y, w, stem) => { const sp = plantSprite(id, w, 1, { stem, tender: false, dpr: G.dpr }); ctx.drawImage(sp.canvas, x - sp.ox, y - stem - sp.oy, sp.w, sp.h); };
    put('orchid', b.x + b.w * 0.2, b.y + b.h * 0.085, 17 * S, 30 * S);
    put('bromeliad', tx + 8 * S, b.y + b.h * 0.1, 19 * S, 16 * S);
    put('staghorn', b.x + b.w + (W - b.x - b.w) * 0.5, b.y + b.h * 0.18, 17 * S, 18 * S);
    put('air-plant', b.x + b.w * 0.5, b.y + b.h * 0.095, 13 * S, 14 * S);
  }
  function paintPieces(ctx) {
    const L = G.L;
    const u = L.board.u;
    for (const p of S.placed) {
      if (p.kind === 'seesaw' || p.kind === 'wheel' || p.kind === 'dew' || p.kind === 'seedling' || S.bend.has(p.id)) continue;
      const sp = sprite(p.kind, p.a || 0, u, G.dpr);
      const c = px(L, p.x, p.y);
      let off = 0;
      if (S.tweenA && S.tweenA.id === p.id) off = 0;
      ctx.save();
      ctx.shadowColor = 'rgba(4,36,28,.55)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4;
      ctx.drawImage(sp.canvas, c.x - sp.ox, c.y - sp.oy + off, sp.w, sp.h);
      ctx.restore();
    }
  }

  const draws = {
    plant(ctx, pl, dt, t) {
      const L = G.L;
      const u = L.board.u;
      const c = px(L, pl.t.x, pl.t.y);
      const w = Math.max(0.72, Math.min(pl.t.w ?? 0.6, 0.95)) * u; // a sleeper is drawn about 140 to 170 px across, whatever its mouth is for the physics
      const stem = pl.stem * u;
      pl.open += (pl.openT - pl.open) * (1 - Math.exp(-(pl.openT > pl.open ? 3.2 : 8) * dt));
      if (Math.abs(pl.openT - pl.open) < 0.002) pl.open = pl.openT;
      pl.flinch = Math.max(0, pl.flinch - dt);
      // a sleeper stands on a ring of dry, cracked earth and droops a little; it lifts as it drinks
      if (pl.open < 0.98) {
        const fx = c.x; const fy = c.y + stem;
        ctx.save();
        ctx.globalAlpha = 1 - pl.open;
        const dg = ctx.createRadialGradient(fx, fy, 0, fx, fy, w * 2.1);
        dg.addColorStop(0, 'rgba(196,160,108,.85)'); dg.addColorStop(0.65, 'rgba(160,122,78,.7)'); dg.addColorStop(1, 'rgba(120,90,60,0)');
        ctx.fillStyle = dg;
        ctx.beginPath(); ctx.ellipse(fx, fy + w * 0.06, w * 2.1, w * 0.5, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(70,42,20,.6)'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
        for (let i = 0; i < 9; i += 1) {
          const a = i * 0.7 + pl.t.x;
          let x = fx + Math.cos(a) * w * 0.45; let y = fy + Math.sin(a) * w * 0.1;
          ctx.beginPath(); ctx.moveTo(x, y);
          for (let j = 0; j < 3; j += 1) { x += Math.cos(a + j * 0.9) * w * 0.4; y += Math.sin(a + j * 0.9) * w * 0.09; ctx.lineTo(x, y); }
          ctx.stroke();
        }
        ctx.restore();
      }
      const droop = deg(11) * (1 - clamp(pl.open * 1.4, 0, 1)) * (pl.t.x < 5 ? 1 : -1);
      const lean = droop + (pl.flinch > 0 ? deg(12) * Math.sin((pl.flinch / 0.4) * Math.PI) * (pl.leanDir || 1) : 0);
      const trem = pl.tender && !G.reduced ? deg(0.8) * Math.sin(t * TAU * 2) : 0;
      const sway = G.reduced ? 0 : deg(1.5) * Math.sin(t * TAU * 0.3 + pl.t.x) * pl.open;
      if (pl.open < 0.6) {
        // a soft light on the mouth, so the goal is easy to find at any hour
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const glow = (hr.night ? 0.34 : 0.2) * (1 - pl.open / 0.6) * (0.85 + 0.15 * Math.sin(t * 1.6));
        const gg = ctx.createRadialGradient(c.x, c.y, w * 0.2, c.x, c.y, w * 2.6);
        gg.addColorStop(0, `rgba(255,242,168,${glow})`);
        gg.addColorStop(1, 'rgba(255,242,168,0)');
        ctx.fillStyle = gg;
        ctx.fillRect(c.x - w * 2.7, c.y - w * 2.7, w * 5.4, w * 5.4);
        ctx.restore();
      }
      const lv = pl.open * 2;
      const i = Math.min(1, Math.floor(lv));
      const f = lv - i;
      const levels = [0, 0.5, 1];
      ctx.save();
      ctx.translate(c.x, c.y + stem);
      ctx.rotate(lean + trem + sway);
      ctx.translate(0, -stem);
      const dull = pl.tender && pl.open < 0.5; // a tender plant is pale only until it has drunk; then it is as green as the rest
      const a = plantSprite(pl.sp, w, levels[i], { stem, tender: dull, dpr: G.dpr });
      ctx.drawImage(a.canvas, -a.ox, -a.oy, a.w, a.h);
      if (f > 0.01) {
        const b = plantSprite(pl.sp, w, levels[i + 1], { stem, tender: pl.tender && pl.open < 0.5 && levels[i + 1] < 1, dpr: G.dpr });
        ctx.globalAlpha = f;
        ctx.drawImage(b.canvas, -b.ox, -b.oy, b.w, b.h);
        ctx.globalAlpha = 1;
      }
      // the tender halo, a pale ring around the mouth
      if (pl.tender && pl.open < 0.6) {
        ctx.strokeStyle = `rgba(255,255,230,${(0.32 + 0.14 * Math.sin(t * 2)) * (1 - pl.open / 0.6)})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.ellipse(0, 0, w * 1.75, w * 0.7, 0, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // the curled brown tip
      if (pl.curl || pl.mend >= 0) {
        const k = pl.mend >= 0 ? 1 - clamp(pl.mend / 0.7, 0, 1) : 1;
        ctx.strokeStyle = `rgba(122,90,42,${pl.mend >= 0 ? 0.4 + 0.6 * k : 1})`;
        ctx.lineWidth = Math.max(2.5, w * 0.12);
        ctx.lineCap = 'round';
        ctx.beginPath();
        const cx = w * 1.5;
        const cy = -w * 0.15;
        for (let s = 0; s <= 20; s += 1) { const a2 = (s / 20) * TAU * 1.4 * k; const rad = w * 0.28 * (1 - s / 26) * (0.3 + 0.7 * k); const x = cx + Math.cos(a2 + 1) * rad + (1 - k) * s * w * 0.04; const y = cy + Math.sin(a2 + 1) * rad - (1 - k) * s * w * 0.02; if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
        ctx.stroke();
        if (pl.mend >= 0) { pl.mend += dt; if (pl.mend > 0.7) { pl.mend = -1; pl.curl = false; } }
      }
      ctx.restore();
      // the visitor who arrives when it opens
      if (pl.open > 0.9 && S.phase !== 'build' && S.phase !== 'swell' && S.phase !== 'falling' || (pl.open > 0.9 && woken() && S.phase === 'build')) {
        const vis = SPECIES[pl.sp]?.visitor;
        if (vis && pl.sp !== 'great-kapok') {
          const k = Math.min(1, (pl.open - 0.9) * 10);
          // a beetle, snail or ladybird lands on the rim of the cup; only the flyers hover above it
          const lands = ['ladybird', 'snail', 'beetle', 'ant', 'gecko', 'dartfrog', 'sloth'].includes(vis);
          let vx = lands ? c.x + w * (pl.t.x < 5 ? 1.05 : -1.05) : c.x + Math.sin(t * 0.8 + pl.t.x) * w * 1.3;
          let vy = lands ? c.y - w * 0.18 : c.y - w * (3.2 + 0.4 * Math.cos(t * 1.1));
          let beat = t;
          // it flies in along a curve from the edge of the board, its wings a blur until it settles
          if (pl.arrive !== undefined && pl.arrive >= 0 && !G.reduced) {
            pl.arrive += dt;
            const a = clamp(pl.arrive / 1.5, 0, 1);
            const e = a * a * (3 - 2 * a);
            const sx = c.x < L.board.x + L.board.w / 2 ? L.board.x - 40 : L.board.x + L.board.w + 40;
            const sy = c.y - 5 * u;
            const mx = (sx + vx) / 2; const my = Math.min(sy, vy) - 2.2 * u;
            vx = (1 - e) * (1 - e) * sx + 2 * (1 - e) * e * mx + e * e * vx;
            vy = (1 - e) * (1 - e) * sy + 2 * (1 - e) * e * my + e * e * vy;
            beat = t * (1 + 2.2 * (1 - e));
            if (a >= 1) pl.arrive = -1;
          }
          ctx.save(); ctx.globalAlpha = k; drawVisitor(ctx, vis, vx, vy, Math.max(0.8, w / 26), beat); ctx.restore();
        }
      }
      // bloom ring and pollen
      if (pl.ring >= 0) {
        pl.ring += dt;
        const k = pl.ring / 0.9;
        if (k < 1) {
          ctx.strokeStyle = `rgba(255,226,140,${0.8 * (1 - k)})`;
          ctx.lineWidth = 4 * (1 - k) + 1;
          ctx.beginPath();
          ctx.ellipse(c.x, c.y - w * 0.2, 1.6 * u * k, 0.7 * u * k, 0, 0, TAU);
          ctx.stroke();
        } else pl.ring = -1;
      }
      for (const m of pl.pollen) {
        m.life -= dt; m.y += m.vy * dt * u * 0.9;
        if (m.life > 0) { ctx.fillStyle = `rgba(255,236,150,${clamp(m.life, 0, 1) * 0.9})`; ctx.beginPath(); ctx.arc(c.x + m.x * u, c.y + m.y * u, 2.4, 0, TAU); ctx.fill(); }
      }
      pl.pollen = pl.pollen.filter((m) => m.life > 0);
    },
  };

  function drawLogsAndWheels(ctx) {
    const L = G.L;
    const u = L.board.u;
    const w = S.sim.world;
    for (const ss of w.seesaws) {
      const c = px(L, ss.px, ss.py);
      ctx.save();
      ctx.translate(c.x, c.y);
      drawLog(ctx, u, ss.phi, ss.rest < 0 ? 'L' : 'R');
      ctx.restore();
    }
    for (const wh of w.wheels) {
      const c = px(L, wh.cx, wh.cy);
      ctx.save();
      ctx.translate(c.x, c.y);
      drawWheel(ctx, u, wh.th);
      ctx.restore();
    }
  }

  function drawBeads(ctx, dt, t) {
    const L = G.L;
    const u = L.board.u;
    const R = 0.15 * DRAW_SCALE * u;
    const sim = S.sim;
    sources().forEach((s, i) => {
      const src = sim.sources[i];
      const emitted = src ? src.emitted : 0;
      const remaining = (s.drops || 1) - emitted;
      let at = px(L, s.x, s.y);
      const m = s.mass || 1;
      const Rm = R * Math.cbrt(m);
      const tipY = at.y - 0.1 * u;
      const swell = S.phase === 'swell' ? ease(S.run.t / 1.6) : S.phase === 'build' || S.phase === 'after' ? 0 : 0;
      if (remaining <= 0 && S.phase !== 'swell') return;
      if (S.phase === 'falling' && emitted > 0 && remaining > 0) {
        const lastAt = src.nextAt - src.gap;
        const g = clamp((sim.t - lastAt) / Math.max(0.3, src.gap), 0, 1);
        drawBead(ctx, { x: at.x, y: tipY + Rm * 1.0 * g, R: Rm * (0.3 + 0.7 * g), swell: 0, neck: 1, bg: G.stage.bitmap, dpr: G.dpr, cores: m > 1 ? 2 : 1 });
        return;
      }
      if (S.phase === 'falling' && emitted === 0) {
        // waiting for its delay: the bead hangs, shivering
        drawBead(ctx, { x: at.x, y: tipY + Rm, R: Rm, swell: 1, neck: 1, bg: G.stage.bitmap, dpr: G.dpr, shiver: G.reduced ? 0 : t, cores: m > 1 ? 2 : 1 });
        return;
      }
      if (S.phase === 'falling') return;
      const shiver = S.phase === 'swell' && S.run.t > 1.45 && !G.reduced ? t : 0;
      const bob = S.phase === 'build' || S.phase === 'after' || S.phase === 'success' ? 0.4 * Math.sin(t * 1.3 + i) : 0;
      if (S.phase === 'success' || S.phase === 'celebrate') return;
      drawBead(ctx, { x: at.x, y: tipY + Rm * (1 + 0.15 * swell) + bob * (G.reduced ? 0 : 1), R: Rm, swell, neck: 1, shiver, bg: G.stage.bitmap, dpr: G.dpr, cores: m > 1 ? 2 : 1 });
    });
  }
  const ease = easing.smooth;

  function drawDrops(ctx, dt) {
    const L = G.L;
    const u = L.board.u;
    for (const d of S.sim.drops) {
      if (d.dead) continue;
      if (S.phase !== 'falling' && S.phase !== 'celebrate' && !d.bead) continue;
      const c = px(L, d.x, d.y);
      let tr = S.trails.get(d.id);
      if (!tr) { tr = []; S.trails.set(d.id, tr); }
      for (const q of tr) q[2] += dt;
      while (tr.length && tr[0][2] > TRAIL_SECONDS) tr.shift();
      if (S.phase === 'falling') tr.push([c.x, c.y, 0]);
      // drawn bigger than it is: lift it so that it still sits on the surface it touches
      const lift = d.on && !d.bead ? (d.r * DRAW_SCALE - d.r) * u * 0.8 : 0;
      const sq = S.squash.get(d.id);
      let squash = null;
      if (sq) { sq.t -= dt; if (sq.t > 0) squash = { k: sq.t / 0.09 }; }
      let wob = S.wob.get(d.id) || 0;
      if (wob > 0) { wob = Math.max(0, wob - dt); S.wob.set(d.id, wob); }
      drawDrop(ctx, { x: c.x, y: c.y - lift, R: d.r * DRAW_SCALE * u, vx: d.bead && !(S.phase === 'falling') ? 0 : d.vx, vy: d.bead && !(S.phase === 'falling') ? 0 : d.vy, bg: G.stage.bitmap, dpr: G.dpr, trail: tr, squash, wob: wob > 0 ? wob / 0.5 : 0, cores: d.m > 1.5 ? 2 : 1 });
    }
  }

  function drawBends(ctx, dt) {
    if (!S.bend.size) return;
    const L = G.L;
    for (const [id, b] of S.bend) {
      b.t += dt;
      const p = S.placed.find((q) => q.id === id);
      if (!p || b.t > 0.7) { S.bend.delete(id); G.markPieces(); continue; }
      const th = b.amp * b.dir * Math.exp(-6 * b.t) * Math.cos(22 * b.t);
      const sp = sprite(p.kind, p.a || 0, L.board.u, G.dpr);
      const c = px(L, p.x, p.y);
      ctx.save();
      ctx.shadowColor = 'rgba(4,36,28,.55)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4;
      ctx.translate(c.x, c.y);
      ctx.rotate(th);
      ctx.drawImage(sp.canvas, -sp.ox, -sp.oy, sp.w, sp.h);
      ctx.restore();
    }
  }
  function drawFx(ctx, dt) {
    for (const f of S.fx) {
      f.t += dt;
      if (f.type === 'soak') {
        const k = clamp(f.t / f.max, 0, 1);
        const R = 0.22 * G.L.board.u;
        ctx.save();
        ctx.globalAlpha = 1 - k;
        ctx.translate(f.x, f.y);
        ctx.scale(1 + 0.6 * k, 1 - 0.7 * k);
        ctx.fillStyle = 'rgba(160,235,235,.5)';
        ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(205,250,245,.8)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.restore();
      }
    }
    for (const f of S.fx) {
      const k = clamp(f.t / f.max, 0, 1);
      const u = G.L.board.u;
      if (f.type === 'ripple') {
        ctx.save();
        ctx.strokeStyle = `rgba(225,255,250,${0.7 * (1 - k)})`; ctx.lineWidth = 2 * (1 - k) + 0.6;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, u * (0.12 + 0.55 * k), u * (0.04 + 0.14 * k), 0, 0, TAU); ctx.stroke();
        ctx.restore();
      } else if (f.type === 'burst') {
        // a burst of warm light where the plant opens, with a shaft of it falling from above
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const R = u * (0.9 + 2.2 * k);
        const bg = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, R);
        bg.addColorStop(0, `rgba(255,236,150,${0.7 * (1 - k)})`); bg.addColorStop(1, 'rgba(255,236,150,0)');
        ctx.fillStyle = bg; ctx.fillRect(f.x - R, f.y - R, 2 * R, 2 * R);
        const sg = ctx.createLinearGradient(0, f.y - u * 4, 0, f.y);
        sg.addColorStop(0, 'rgba(255,240,170,0)'); sg.addColorStop(1, `rgba(255,240,170,${0.32 * (1 - k)})`);
        ctx.fillStyle = sg; ctx.fillRect(f.x - u * 0.5, f.y - u * 4, u, u * 4);
        ctx.restore();
      } else if (f.type === 'glint') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(f.x, f.y); ctx.rotate(0.6);
        ctx.fillStyle = `rgba(255,255,235,${0.95 * (1 - k)})`;
        const r = u * 0.28 * (1 - 0.3 * k);
        ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.16, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.16, 0); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(0, r * 0.16); ctx.lineTo(r, 0); ctx.lineTo(0, -r * 0.16); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    S.fx = S.fx.filter((f) => f.t < f.max);
    for (const s of S.soaks) {
      s.t += dt;
      const k = clamp(s.t / 0.5, 0, 1);
      const u = G.L.board.u;
      ctx.fillStyle = `rgba(20,12,6,${0.32 * k})`;
      ctx.beginPath(); ctx.ellipse(s.x, s.y + 1, 0.5 * u * k * 0.5, 0.08 * u, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#6FB84A'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
      const hgt = 0.4 * u * clamp((s.t - 0.4) / 0.4, 0, 1);
      if (hgt > 0) { ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.quadraticCurveTo(s.x + 3, s.y - hgt * 0.6, s.x + 6, s.y - hgt); ctx.stroke(); }
    }
    for (const p of S.spray) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 6 * G.L.board.u * dt; }
    S.spray = S.spray.filter((p) => p.life > 0);
    drawSpray(ctx, S.spray);
  }

  function drawOverlays(ctx, dt, t) {
    const L = G.L;
    const u = L.board.u;
    // the dragged piece's ghost
    if (S.drag) {
      const d = S.drag;
      const p = d.piece;
      const c = px(L, p.x, p.y);
      ctx.save();
      ctx.globalAlpha = d.ok ? 0.7 : 0.35;
      if (p.kind === 'seesaw') { ctx.translate(c.x, c.y); drawLog(ctx, u, 0.3, p.rest); }
      else if (p.kind === 'wheel') { ctx.translate(c.x, c.y); drawWheel(ctx, u, 0); }
      else if (p.kind === 'dew') { ctx.fillStyle = 'rgba(170,240,120,.7)'; ctx.beginPath(); ctx.ellipse(c.x, c.y, u * 0.9, u * 0.3, -0.5, 0, TAU); ctx.fill(); }
      else if (p.kind === 'seedling') { ctx.fillStyle = 'rgba(120,200,90,.8)'; ctx.beginPath(); ctx.arc(c.x, c.y, u * 0.4, 0, TAU); ctx.fill(); }
      else { const sp = sprite(p.kind, p.a || 0, u, G.dpr); ctx.drawImage(sp.canvas, c.x - sp.ox, c.y - sp.oy, sp.w, sp.h); }
      ctx.restore();
      if (!d.ok) { ctx.strokeStyle = 'rgba(255,200,120,.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(c.x, c.y, u * 0.7, 0, TAU); ctx.stroke(); }
    }
    // a selection ring with a handle
    const sel = S.placed.find((p) => p.id === S.selected);
    if (sel && !S.drag && (S.phase === 'build' || S.phase === 'after')) {
      const c = px(L, sel.x, sel.y);
      const br = 1 + 0.06 * Math.sin(t * 3.5);
      ctx.save();
      ctx.strokeStyle = 'rgba(255,242,168,.85)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      const rx = (sel.kind === 'longleaf' ? 1.8 : sel.kind === 'seesaw' ? 1.9 : sel.kind === 'wheel' ? 1 : sel.kind === 'dew' ? 1.4 : sel.kind === 'seedling' ? 0.9 : 1.3) * u * br;
      ctx.ellipse(c.x, c.y + 0.15 * u, rx, Math.max(0.55 * u, rx * 0.35), 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
      if (STRAIGHT.includes(sel.kind)) {
        const hp = handlePos(sel);
        if (hp) {
          const hc = px(L, hp.x, hp.y);
          ctx.save();
          ctx.fillStyle = '#FFF2A8';
          ctx.strokeStyle = '#7A5A1A';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(hc.x, hc.y, 15, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#7A5A1A';
          ctx.beginPath(); ctx.arc(hc.x, hc.y, 7, -2.2, 0.6); ctx.stroke();
          // the protractor and the number, because she reads numbers: steeper is faster
          ctx.strokeStyle = 'rgba(255,242,168,.4)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(c.x, c.y, 1.2 * u, -deg(65), deg(65)); ctx.stroke();
          ctx.fillStyle = '#F5FFE6';
          ctx.font = `800 ${Math.round(0.36 * u)}px Grandstander, sans-serif`;
          ctx.textAlign = 'center';
          ctx.shadowColor = '#06362B'; ctx.shadowBlur = 4;
          ctx.fillText(`${Math.abs(sel.a || 0)} degrees`, c.x, c.y - 0.7 * u);
          ctx.restore();
        }
      }
    }
    // the hint ring and ghost
    if (S.hint && (S.phase === 'build' || S.phase === 'after')) {
      const hnt = S.hint;
      if (hnt.level >= 1 && hnt.at) {
        const c = px(L, hnt.at.x, hnt.at.y);
        const k = 1 + 0.12 * Math.sin(t * 2.6);
        const g = ctx.createRadialGradient(c.x, c.y, u * 0.6 * k, c.x, c.y, u * 1.05 * k);
        g.addColorStop(0, 'rgba(255,226,120,0)'); g.addColorStop(0.7, 'rgba(255,226,120,.55)'); g.addColorStop(1, 'rgba(255,226,120,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(c.x, c.y, u * 1.1 * k, 0, TAU); ctx.fill();
      }
      if (hnt.level === 2 && hnt.piece) {
        const p = hnt.piece;
        const c = px(L, p.x, p.y);
        ctx.save();
        ctx.globalAlpha = 0.8 + 0.12 * Math.sin(t * 3);
        if (p.kind === 'seesaw') { ctx.translate(c.x, c.y); drawLog(ctx, u, 0.3, p.rest); }
        else if (p.kind === 'wheel') { ctx.translate(c.x, c.y); drawWheel(ctx, u, 0); }
        else { const sp = sprite(p.kind, p.a || 0, u, G.dpr); ctx.drawImage(sp.canvas, c.x - sp.ox, c.y - sp.oy, sp.w, sp.h); }
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = '#FFF2A8'; ctx.lineWidth = 3; ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 14;
        ctx.beginPath(); ctx.ellipse(c.x, c.y + 0.1 * u, (p.kind === 'longleaf' ? 1.9 : p.kind === 'seesaw' ? 2 : 1.25) * u, 0.5 * u, 0, 0, TAU); ctx.stroke();
        ctx.restore();
      }
    }
    // the firefly of a guess
    const ff = S.firefly;
    if (ff) {
      ff.t += dt;
      const stoneC = ff.stone; // a stone stands for two columns: its odd number is the middle of the pair
      let bx = L.board.x + stoneC * u;
      let by = L.board.y + (BOARD.soil + 0.35) * u;
      if (ff.state === 'fly') { const k = ease(ff.t / 1.2); bx = lerp(bx, px(L, ff.toX, 0).x, k); by -= Math.sin(k * Math.PI) * u * 0.8; }
      const glow = ff.state === 'glow' ? 1.8 + Math.sin(ff.t * 9) * 0.6 : 1;
      const g = ctx.createRadialGradient(bx, by - u * 0.4, 0, bx, by - u * 0.4, u * 0.45 * glow);
      g.addColorStop(0, 'rgba(243,255,138,.95)'); g.addColorStop(1, 'rgba(243,255,138,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(bx, by - u * 0.4, u * 0.45 * glow, 0, TAU); ctx.fill();
      ctx.fillStyle = '#FFFFE0';
      ctx.beginPath(); ctx.arc(bx, by - u * 0.4, 4, 0, TAU); ctx.fill();
      if (ff.t > 6) S.firefly = null;
    }
  }

  const motes = Array.from({ length: 28 }, (_, i) => ({ x: ((i * 0.6180339) % 1), y: ((i * 0.3819) % 1), s: 0.4 + ((i * 7) % 10) / 14, ph: i * 1.9 }));
  const flies = Array.from({ length: 12 }, (_, i) => ({ ax: 0.1 + ((i * 0.37) % 0.8), ay: 0.1 + ((i * 0.53) % 0.7), fx: 0.05 + (i % 4) * 0.012, fy: 0.07 + (i % 3) * 0.015, ph: i * 2.3 }));
  function drawFlies(ctx, t) {
    const L = G.L;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of flies) {
      const x = L.board.x + (f.ax + 0.12 * Math.sin(t * f.fx * 6 + f.ph)) * L.board.w;
      const y = L.board.y + (f.ay + 0.1 * Math.sin(t * f.fy * 6 + f.ph * 1.3)) * L.board.h;
      const a = 0.5 + 0.5 * Math.sin((t / 3) * TAU + f.ph);
      const R = 16 * (L.board.u / 65);
      const g = ctx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, `rgba(243,255,138,${0.85 * a})`);
      g.addColorStop(0.3, `rgba(243,255,138,${0.3 * a})`);
      g.addColorStop(1, 'rgba(243,255,138,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - R, y - R, 2 * R, 2 * R);
      ctx.fillStyle = `rgba(255,255,220,${0.9 * a})`;
      ctx.beginPath(); ctx.arc(x, y, 2, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function drawMotes(ctx, dt, t) {
    if (G.reduced) return;
    if (hr.night) drawFlies(ctx, t);
    const L = G.L;
    const col = hr.night ? '243,255,138' : hourKey === 'afternoon' ? '255,214,120' : '255,248,190';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const m of motes) {
      const x = L.board.x + ((m.x + Math.sin(t * 0.1 + m.ph) * 0.03 + t * 0.004 * m.s) % 1) * L.board.w;
      const y = L.board.y + ((m.y - t * 0.006 * m.s + 4) % 1) * L.board.h;
      const a = (0.25 + 0.25 * Math.sin(t * 0.9 + m.ph)) * (hr.night ? 1.4 : 1);
      const R = (3 + 4 * m.s) * (L.board.u / 65);
      const g = ctx.createRadialGradient(x, y, 0, x, y, R * 2.4);
      g.addColorStop(0, `rgba(${col},${a})`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - R * 2.4, y - R * 2.4, R * 4.8, R * 4.8);
    }
    ctx.restore();
  }

  function drawActors(ctx, dt) {
    const L = G.L;
    const lt = G.lastTouch;
    audrey.look = { x: clamp((lt.x - L.audrey.x) / 400, -1, 1), y: clamp((lt.y - (L.audrey.y - 80)) / 400, -1, 1) };
    audrey.update(dt, G.reduced);
    pip.update(dt, G.reduced);
    audrey.draw(ctx, L.audrey.x, L.audrey.y, L.audrey.s);
    // Pip hops toward what he points at, and back when he is done
    const want = pip.state === 'pointing' && pip.hopTo ? pip.hopTo.x - L.pip.x : 0;
    pip.off = G.reduced ? want : (pip.off || 0) + (want - (pip.off || 0)) * (1 - Math.exp(-4 * dt));
    pip.draw(ctx, L.pip.x + pip.off, L.pip.y - Math.abs(Math.sin((pip.off / 140) * Math.PI)) * 14, L.pip.s * 1.35);
  }

  // ---- the scene object ----------------------------------------------------------------------------------------------------
  function update(dt) {
    if (dead) return;
    stepRun(dt);
    if (S.phase === 'celebrate') {
      S.celebrate += dt;
      if (free && S.celebrate > 2.4) { S.solved = false; endRun(false); } else if (!free && S.celebrate > 1.9) showSuccess();
    }
    if (S.phase === 'after') {
      S.afterRun += dt;
    }
    // a quiet hop after about 25 seconds with no touch, never during a run, at most twice
    if ((S.phase === 'build' || S.phase === 'after') && !S.guessing && !free) {
      S.idle += dt;
      // the very first puzzle: a child who cannot read yet sees a ghost leaf glide from the basket to the bead, once
      if (puzzle.id === 'first-drop' && !S.ghostShown && earlyEmpty() && S.idle > 4 && !S.signUp && !G.reduced) { S.ghostShown = true; S.showWay = { t: 0 }; }
      if (S.idle > 25 && S.wiggles < 2) {
        S.wiggles += 1; S.idle = 0; pip.set('hop'); G.say('g-wiggle', { speak: false });
        if (earlyEmpty()) S.showWay = { t: 0 };
      }
    }
    // the very first leaves of the story: after a few quiet seconds the right basket tile gently pulses
    const lead = earlyEmpty() && S.idle > 6 && !S.signUp && !G.reduced ? firstKind() : null;
    for (const t of tilesEl) t.el.classList.toggle('beckon', t.kind === lead);
  }
  const earlyEmpty = () => !free && indexOfPuzzle(puzzle.id) < 3 && S.placed.length === 0 && (S.phase === 'build' || S.phase === 'after');
  const firstKind = () => solutionOf(puzzle.id)[0]?.kind;
  /** An empty canopy shows where a dew leaf and a seedling want to go: two dashed rings, with a word each. */
  function drawFreeHints(ctx, t) {
    const L = G.L; const u = L.board.u;
    const spots = [[1.8, 1.4, 'Put a dew leaf here'], [7.6, 6.7, 'and a seedling here']];
    ctx.save();
    ctx.setLineDash([9, 8]); ctx.lineDashOffset = -t * 12; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const [bx, by, word] of spots) {
      const c = px(L, bx, by);
      const k = 1 + 0.05 * Math.sin(t * 2.2);
      ctx.strokeStyle = 'rgba(255,242,168,.85)';
      ctx.beginPath(); ctx.ellipse(c.x, c.y, u * 0.95 * k, u * 0.42 * k, -0.25, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = `800 ${Math.round(Math.max(18, u * 0.3))}px Grandstander, sans-serif`; ctx.textAlign = 'center';
      ctx.shadowColor = '#06362B'; ctx.shadowBlur = 5; ctx.fillStyle = '#FFF7C8';
      const tw = ctx.measureText(word).width;
      const tx = clamp(c.x, L.board.x + tw / 2 + 20, L.board.x + L.board.w - tw / 2 - 20);
      const ty = c.y + u * 0.95;
      const fs = Math.round(Math.max(18, u * 0.3));
      // a dark leaf-green pill behind the words, so that they read on any picture
      ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(6,50,42,.86)'; ctx.strokeStyle = 'rgba(191,239,208,.8)'; ctx.lineWidth = 2;
      rr(ctx, tx - tw / 2 - 16, ty - fs * 0.95, tw + 32, fs * 1.5, fs * 0.6); ctx.fill(); ctx.stroke();
      ctx.shadowColor = '#06362B'; ctx.shadowBlur = 3; ctx.fillStyle = '#FFF7C8';
      ctx.fillText(word, tx, ty);
      ctx.shadowBlur = 0;
      ctx.setLineDash([9, 8]);
    }
    ctx.restore();
  }
  function drawShowWay(ctx, dt) {
    const w = S.showWay;
    if (!w) return;
    const stp = solutionOf(puzzle.id)[0];
    const tile = tilesEl.find((q) => q.kind === stp?.kind);
    if (!w || !stp || !tile || !earlyEmpty()) { S.showWay = null; return; }
    w.t += dt;
    const total = 2.4;
    if (w.t > total) { S.showWay = null; return; }
    const r = tile.el.getBoundingClientRect();
    const to = px(G.L, stp.x, stp.y);
    const k = ease(clamp(w.t / 1.6, 0, 1));
    const x = lerp(r.left + r.width / 2, to.x, k);
    const y = lerp(r.top + r.height / 2, to.y, k) - Math.sin(k * Math.PI) * G.L.board.u * 0.6;
    const sp = sprite(stp.kind, stp.a || 0, G.L.board.u, G.dpr);
    ctx.save();
    ctx.globalAlpha = 0.75 * (w.t > 1.9 ? 1 - (w.t - 1.9) / 0.5 : 1);
    ctx.drawImage(sp.canvas, x - sp.ox, y - sp.oy, sp.w, sp.h);
    ctx.restore();
    pip.hopTo = { x: clamp(r.left, G.L.pip.x, G.L.pip.x + 140) };
    pip.state !== 'pointing' && pip.set('pointing');
  }
  function live(ctx, dt, t) {
    if (!S.sim) rebuildSim();
    // the great kapok stands behind the plants that grow near it, never over them
    for (const pl of S.plants) if (pl.sp === 'great-kapok') draws.plant(ctx, pl, dt, t);
    for (const pl of S.plants) if (pl.sp !== 'great-kapok') draws.plant(ctx, pl, dt, t);
    drawLogsAndWheels(ctx);
    drawBends(ctx, dt);
    drawBeads(ctx, dt, t);
    drawDrops(ctx, dt);
    drawFx(ctx, dt);
    drawOverlays(ctx, dt, t);
    if (free && !S.placed.length && S.phase === 'build') drawFreeHints(ctx, t);
    drawShowWay(ctx, dt);
    drawMotes(ctx, dt, t);
    drawActors(ctx, dt);
  }
  function start() {
    dewSig = free ? dewKey() : '';
    buildTiles();
    buildPlants();
    rebuildSim();
    layoutAll();
    G.sounds.setBedHour(hourKey);
    if (G.save.settings.voice !== 'off') G.sounds.startBed();
    refreshProxies();
    if (free) { G.say('g-free'); }
    else if (firstOfChapter && !woken()) {
      S.signUp = true;
      const hourName = hr.name;
      signEl.innerHTML = signHTML(puzzle.chapter, chapterDef.title, hourName);
      signEl.classList.remove('hidden', 'lift');
      G.sounds.sign();
      G.say(chapterDef.intro[0].id);
      G.later(3200, () => liftSign());
    } else { S.said.add('invite'); G.say(`${puzzle.id}-invite`); }
    if (!free) G.voice.prepare?.([lines.invite, lines.success]);
    S.placed.length && G.markPieces();
  }
  function hookState() {
    const L = G.L;
    const rectOf = (el) => { if (!el || el.classList.contains('hidden')) return null; const r = el.getBoundingClientRect(); return r.width ? { x: r.left, y: r.top, w: r.width, h: r.height } : null; };
    const sel = S.placed.find((p) => p.id === S.selected);
    const sol = free ? [] : (hintFor(puzzle.id, [], 3).pieces || []);
    const tilesRects = tilesEl.map((t) => ({ kind: t.kind, left: left(t.kind), rect: rectOf(t.el) }));
    return {
      puzzle: puzzle?.id ?? null, chapter: puzzle?.chapter ?? null,
      signUp: S.signUp, running: S.phase === 'swell' || S.phase === 'falling' || S.phase === 'celebrate',
      settled: !(S.phase === 'swell' || S.phase === 'falling' || S.phase === 'celebrate'), solved: S.solved,
      tray: tilesRects,
      placed: S.placed.map((p) => ({ ...p, centre: px(L, p.x, p.y) })),
      selected: S.selected,
      panel: sel ? { turnLeft: rectOf(pTurnL), turnRight: rectOf(pTurnR), swap: rectOf(pSwap), pickUp: rectOf(pPick) } : null,
      buttons: { visit: rectOf(podVisit), hint: rectOf(podHint), undo: rectOf(podUndo), letFall: rectOf(podFall), again: rectOf(resultPods[1]), next: rectOf(resultPods[0]), forest: rectOf(resultPods[2]), home: rectOf(podHome) },
      solution: sol.map((p) => {
        const tile = tilesRects.find((t) => t.kind === p.kind)?.rect;
        const from = tile ? { x: tile.x + tile.w / 2, y: tile.y + tile.h / 2 } : null;
        const to = px(L, p.x, p.y);
        return { kind: p.kind, x: p.x, y: p.y, a: p.a, rest: p.rest, dir: p.dir, from, to, turns: p.a ? p.a / 15 : 0, swap: (p.rest === 'L') || (p.dir === 'L') };
      }),
      guess: S.guessing ? { stones: [...stones.querySelectorAll('.stone')].map((b) => { const r = b.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }) } : null,
      line: speech.text,
      safe: { x: L.board.x + L.board.w * 0.5, y: L.board.y + L.board.h * 0.92 },
    };
  }
  function destroy() {
    dead = true;
    unbindMove();
    window.removeEventListener('keydown', onKey);
    G.sounds.stopSwell(); G.sounds.slide(0);
    persist();
    G.stage.input.onpointerdown = null;
  }
  return {
    busy: true,
    layout: () => G.layout({ tiles: trayList().length, free }),
    paintBg, paintPieces, live, update, start, destroy, hookState,
    hookScene: () => (S.phase === 'success' ? 'success' : free ? 'free' : 'play'),
    foreground: () => ({ hour: hourKey, seed: 7 + (puzzle?.chapter || 0), heavy: false }),
    setLine: (l) => speech.set(l),
    resize() { layoutAll(); G.markPieces(); },
    get S() { return S; },
  };
}

const SIGN_ICON = {
  1: '<path d="M8 50C12 30 24 14 46 8" fill="none" stroke="#2F7A3A" stroke-width="3" stroke-linecap="round"/><g fill="#4DB070"><ellipse cx="14" cy="38" rx="9" ry="3.4" transform="rotate(-30 14 38)"/><ellipse cx="22" cy="28" rx="9" ry="3.4" transform="rotate(-42 22 28)"/><ellipse cx="32" cy="20" rx="9" ry="3.4" transform="rotate(-58 32 20)"/><ellipse cx="22" cy="40" rx="8" ry="3" transform="rotate(20 22 40)"/><ellipse cx="32" cy="30" rx="8" ry="3" transform="rotate(8 32 30)"/><ellipse cx="42" cy="22" rx="7" ry="3" transform="rotate(-8 42 22)"/></g>',
  2: '<ellipse cx="28" cy="42" rx="22" ry="11" fill="#7A8A8C"/><path d="M8 40C14 24 42 24 48 40C40 34 16 34 8 40Z" fill="#6FB84A"/><g fill="#BFE86A"><circle cx="16" cy="34" r="3"/><circle cx="26" cy="31" r="3.4"/><circle cx="37" cy="33" r="3"/></g>',
  3: '<circle cx="28" cy="28" r="11" fill="#FFE27A"/><g stroke="#FFD04A" stroke-width="3.4" stroke-linecap="round"><path d="M28 6v7M28 43v7M6 28h7M43 28h7M12 12l5 5M39 39l5 5M44 12l-5 5M17 39l-5 5"/></g>',
  4: '<rect x="4" y="18" width="40" height="22" rx="9" fill="#8A5E38"/><ellipse cx="44" cy="29" rx="7" ry="11" fill="#C99A62"/><ellipse cx="44" cy="29" rx="3.4" ry="6" fill="none" stroke="#7A4E2A" stroke-width="1.6"/><path d="M8 24h26M8 32h22" stroke="#5A3A24" stroke-width="1.6" stroke-linecap="round"/><path d="M12 18c4-8 10-8 12 0" fill="#6FB84A"/>',
  5: '<circle cx="28" cy="28" r="17" fill="none" stroke="#D8B070" stroke-width="4"/><g stroke="#D8B070" stroke-width="3.4" stroke-linecap="round"><path d="M28 11v34M11 28h34M16 16l24 24M40 16L16 40"/></g><circle cx="28" cy="28" r="5" fill="#8A5E38"/><path d="M44 8l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#FFF2A8"/>',
};
/** The chapter sign: a plank hung by vines from two leaves, a painted medallion of the chapter's place, carved letters. */
function signHTML(n, title, hour) {
  return `<i class="rope l"></i><i class="rope r"></i><svg class="hook l" viewBox="0 0 40 30" aria-hidden="true"><path d="M2 26C6 8 26 2 38 6C30 14 20 24 2 26Z" fill="#3FA070" stroke="#0F5A40" stroke-width="1.4"/><path d="M5 24C16 16 26 10 36 7" stroke="#C2EC6A" stroke-width="1.2" fill="none"/></svg><svg class="hook r" viewBox="0 0 40 30" aria-hidden="true"><path d="M38 26C34 8 14 2 2 6C10 14 20 24 38 26Z" fill="#3FA070" stroke="#0F5A40" stroke-width="1.4"/><path d="M35 24C24 16 14 10 4 7" stroke="#C2EC6A" stroke-width="1.2" fill="none"/></svg><div class="plank"><svg class="med" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="26" fill="#0E4A3A" stroke="#E8C878" stroke-width="3"/><g transform="translate(0 0)">${SIGN_ICON[n] || SIGN_ICON[1]}</g></svg><div class="tx"><div class="n">Chapter ${n}</div><div class="t">${title}</div><div class="hr">${hour}</div></div></div>`;
}

function PUZZLE_FIRST(puzzle) {
  return indexOfPuzzle(puzzle.id) % 3 === 0;
}
