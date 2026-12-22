import { clampFrame } from '../../kit/motion.js';
import { hits } from '../../kit/touch.js';
import { bindPress } from '../../press.js';
import { createVoice } from '../../sound.js';
import { kindSvg, marbleMarkup } from './art.js';
import { KINDS, VIEW, cyclePiece, liftPiece, normalizePiece, placePiece, snapToGrid } from './grid.js';
import { buildSample, jobById, spawnAt, worldPieces } from './jobs.js';
import { freshProgress, gestureAction, goalMet, nextJobId, noteDone, remaining } from './logic.js';
import { createTable, rollFor, runMarble } from './physics.js';
import { loadSession, saveSession } from './save.js';
import { createSounds } from './sound.js';
import { markup } from './view.js';

const MAX_MARBLES = 3;

/**
 * Audrey's pegboard. `dev` is a shortcut from the dev server
 * (`play`, `shelf`, `free`, `roll`, `nod`, or a job id). An optional
 * `at` frame holds a marble still for a screenshot. Production passes null.
 */
export function mountGame(root, { audio, onHome, dev = null } = {}) {
  const host = globalThis.window || globalThis;
  const reduced = host.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const voice = createVoice({ audio, game: 'marble-run' });
  const sounds = createSounds(audio, voice);
  const session = loadSession();
  let progress = session.progress || freshProgress();
  let drafts = session.drafts || {};
  let view = 'gate';
  let phase = 'build';
  let jobId = 'cup';
  let pieces = [];
  let marbles = [];
  let erase = false;
  let showCheck = false;
  let nodding = false;
  let holdNod = false;
  let snap = null;
  let alive = true;
  let seq = 1;
  let raf = 0;
  let last = 0;
  let nodTimer = 0;
  let homeBall = false;
  let trace = [];
  let table = null;
  const drags = new Map();

  function poke() {
    audio?.unlockFromGesture?.();
  }

  function stopLoop() {
    phase = 'build';
    if (raf) host.cancelAnimationFrame?.(raf);
    raf = 0;
    table?.destroy();
    table = null;
  }

  function remember() {
    const saved = pieces.map((piece) => normalizePiece(piece)).filter(Boolean);
    if (jobId === 'free') progress = { ...progress, free: saved };
    else drafts = { ...drafts, [jobId]: saved };
    saveSession({ progress, drafts });
  }

  function storedPieces(id) {
    const raw = id === 'free' ? progress.free : drafts[id];
    return (raw || []).map((piece) => normalizePiece(piece)).filter(Boolean);
  }

  function freshId(prefix) {
    seq += 1;
    return `${prefix}${seq}`;
  }

  function loadJob(id, preset, { talk = false } = {}) {
    const job = jobById(id) || jobById('cup');
    jobId = job.id;
    pieces = preset ? preset.map((piece) => ({ ...piece })) : storedPieces(job.id);
    marbles = [];
    trace = [];
    erase = false;
    snap = null;
    showCheck = progress.done.includes(job.id);
    nodding = false;
    holdNod = false;
    homeBall = false;
    phase = 'build';
    view = 'build';
    if (talk) sounds.invite(job.id);
  }

  function state() {
    return {
      view,
      job: jobById(jobId),
      pieces,
      marbles,
      progress,
      erase,
      showCheck,
      nodding,
      holdNod,
      snap,
      showBasket: homeBall,
    };
  }

  function render() {
    if (!alive) return;
    clearGhosts();
    root.innerHTML = markup(state());
    bind();
    placeLever();
  }

  function bind() {
    for (const button of root.querySelectorAll('[data-press]')) {
      const name = button.dataset.press;
      if (name === 'home') {
        bindPress(button, () => {
          poke();
          voice.cancel();
          onHome?.();
        });
      } else if (name === 'play') {
        bindPress(button, () => {
          poke();
          sounds.place();
          loadJob(nextJobId(progress), null, { talk: true });
          render();
        });
      } else if (name === 'shelf') {
        bindPress(button, () => {
          poke();
          showShelf();
        });
      } else if (name === 'erase') {
        bindPress(button, () => {
          poke();
          erase = !erase;
          sounds.turn();
          render();
        });
      } else if (name === 'lever') {
        bindPress(button, () => {
          poke();
          drop();
        }, { repeat: true });
      } else if (name === 'job') {
        bindPress(button, () => {
          poke();
          stopLoop();
          host.clearTimeout?.(nodTimer);
          loadJob(button.dataset.job, null, { talk: true });
          render();
        });
      }
    }
  }

  function showShelf() {
    stopLoop();
    host.clearTimeout?.(nodTimer);
    homeBall = false;
    voice.cancel();
    marbles = [];
    trace = [];
    nodding = false;
    holdNod = false;
    erase = false;
    view = 'shelf';
    render();
  }

  function advance() {
    if (!alive) return;
    nodding = false;
    const id = nextJobId(progress);
    if (id === 'free') {
      showShelf();
      return;
    }
    loadJob(id, null, { talk: true });
    render();
  }

  function playEvents(events) {
    for (const event of events) {
      if (event.type === 'chime') sounds.chime(event.note || 0);
      else if (event.type === 'seesaw') sounds.seesaw();
      else if (event.type === 'cup') sounds.cup();
      else if (event.type === 'basket') {
        sounds.basket();
        homeBall = true;
      } else if (event.type === 'clack') sounds.clack(event.speed);
      else if (event.type === 'tick') sounds.tick();
    }
  }

  function settle(events) {
    trace.push(...events);
    playEvents(events);
    if (marbles.some((marble) => !marble.caught)) return;
    phase = 'build';
    const job = jobById(jobId);
    if (goalMet(job, trace)) {
      progress = noteDone(progress, job.id);
      showCheck = true;
      nodding = !reduced;
      holdNod = false;
      remember();
      host.clearTimeout?.(nodTimer);
      nodTimer = host.setTimeout?.(() => advance(), 1700) || 0;
    }
    trace = [];
  }

  function drop() {
    if (view !== 'build') return;
    const rolling = marbles.filter((marble) => !marble.caught);
    const redraw = !rolling.length && (showCheck || nodding || holdNod);
    if (!rolling.length) {
      host.clearTimeout?.(nodTimer);
      nodding = false;
      holdNod = false;
      showCheck = false;
      homeBall = false;
      marbles = [];
      trace = [];
    } else if (rolling.length >= MAX_MARBLES) {
      return;
    }
    const job = jobById(jobId);
    const lane = marbles.filter((marble) => !marble.caught).length;
    const side = lane % 2 === 0 ? 1 : -1;
    marbles = [...marbles, {
      id: freshId('m'),
      x: (job?.lever ?? 1) + side * lane * 0.07,
      y: -0.28 - lane * 0.46,
      vx: 0,
      vy: 0.15,
      hue: seq % 4,
    }];
    sounds.lever();
    if (phase !== 'roll') startLoop();
    if (redraw) render();
    else paint();
  }

  function ensureTable() {
    if (!table) table = createTable();
    table.syncPieces(worldPieces(jobById(jobId), pieces));
    table.syncMarbles(marbles);
  }

  function applyMotion(list, simPieces) {
    const byId = new Map(simPieces.map((piece) => [piece.id, piece]));
    let changed = false;
    const next = list.map((piece) => {
      const sim = byId.get(piece.id);
      if (!sim) return piece;
      if (sim.lean === piece.lean && sim.angle === piece.angle) return piece;
      changed = true;
      return { ...piece, lean: sim.lean, angle: sim.angle, spin: sim.spin };
    });
    return changed ? next : list;
  }

  function startLoop() {
    phase = 'roll';
    ensureTable();
    if (raf) return;
    last = 0;
    const tick = (now) => {
      if (!alive || phase !== 'roll') {
        raf = 0;
        return;
      }
      const dt = clampFrame(last ? now - last : 16.7);
      last = now;
      ensureTable();
      const sim = table.step(dt || 16.7);
      pieces = applyMotion(pieces, sim.pieces);
      marbles = sim.marbles;
      settle(sim.events);
      if (!alive) return;
      if (phase !== 'roll') render();
      else paint();
      if (phase === 'roll') raf = host.requestAnimationFrame?.(tick) || 0;
      else raf = 0;
    };
    raf = host.requestAnimationFrame?.(tick) || 0;
  }

  function paint() {
    const layer = root.querySelector('[data-marbles]');
    if (layer) {
      const ids = marbles.map((marble) => marble.id).join(',');
      if (layer.dataset.ids !== ids) {
        layer.dataset.ids = ids;
        layer.innerHTML = marbles.map((marble) => marbleMarkup(marble)).join('');
      } else {
        for (const marble of marbles) {
          const node = layer.querySelector(`[data-marble="${marble.id}"]`);
          node?.setAttribute?.('transform', `translate(${marble.x} ${marble.y})`);
          const spin = node?.querySelector?.('[data-spin]');
          const deg = ((Number(marble.angle) || 0) * 180) / Math.PI;
          spin?.setAttribute?.('transform', `rotate(${deg})`);
        }
      }
    }
    for (const node of root.querySelectorAll?.('[data-seesaw]') || []) {
      const piece = pieces.find((item) => item.id === node.dataset.seesaw);
      if (!piece) continue;
      const deg = ((Number(piece.angle) || 0) * 180) / Math.PI;
      node.setAttribute?.('transform', `translate(${node.dataset.cx} ${node.dataset.cy}) rotate(${deg})`);
    }
    const ball = root.querySelector('[data-basket-ball]');
    ball?.setAttribute?.('visibility', homeBall ? 'visible' : 'hidden');
    root.querySelector('.mr-lever')?.classList?.toggle?.('is-down', marbles.some((marble) => !marble.caught));
  }

  function contentBox(rect) {
    if (!rect || rect.width < 1 || rect.height < 1) return null;
    const aspect = VIEW.w / VIEW.h;
    const boxAspect = rect.width / rect.height;
    if (boxAspect > aspect) {
      const width = rect.height * aspect;
      return {
        left: rect.left + (rect.width - width) / 2,
        top: rect.top,
        width,
        height: rect.height,
      };
    }
    const height = rect.width / aspect;
    return {
      left: rect.left,
      top: rect.top + (rect.height - height) / 2,
      width: rect.width,
      height,
    };
  }

  function boardBox() {
    const svg = root.querySelector?.('.mr-board svg');
    return contentBox(svg?.getBoundingClientRect?.());
  }

  function placeLever() {
    const lever = root.querySelector?.('.mr-lever');
    const board = root.querySelector?.('.mr-board');
    const box = boardBox();
    const boardRect = board?.getBoundingClientRect?.();
    if (!lever || !box || !boardRect) return;
    const job = jobById(jobId);
    const px = box.left + ((job.lever - VIEW.x) / VIEW.w) * box.width;
    const py = box.top + ((-0.08 - VIEW.y) / VIEW.h) * box.height;
    lever.style.left = `${px - boardRect.left}px`;
    lever.style.top = `${py - boardRect.top}px`;
  }

  function onResize() {
    placeLever();
  }

  function onDown(event) {
    if (!alive || view !== 'build') return;
    if (event.button != null && event.button !== 0) return;
    const bit = event.target?.closest?.('.mr-bit');
    const pieceEl = bit ? null : event.target?.closest?.('[data-piece]');
    if (!pieceEl && !bit) return;
    poke();
    if (bit?.dataset.left === '0') return;
    if (event.cancelable) event.preventDefault();
    const pointerId = event.pointerId ?? 1;
    let drag = null;
    if (bit) {
      drag = {
        pointerId,
        fromTray: true,
        kind: bit.dataset.kind,
        x: event.clientX,
        y: event.clientY,
        moved: 0,
      };
    } else {
      const piece = pieces.find((item) => item.id === pieceEl.dataset.piece);
      if (!piece || piece.fixed) return;
      drag = {
        pointerId,
        fromTray: false,
        pieceId: piece.id,
        kind: piece.kind,
        x: event.clientX,
        y: event.clientY,
        moved: 0,
      };
    }
    drags.set(pointerId, drag);
    try {
      root.setPointerCapture?.(pointerId);
    } catch {
      // Capture can fail if the pointer already ended.
    }
    showGhost(drag, event);
  }

  function onMove(event) {
    const drag = drags.get(event.pointerId ?? 1);
    if (!drag) return;
    if (event.cancelable) event.preventDefault();
    drag.moved = Math.max(drag.moved, Math.hypot(event.clientX - drag.x, event.clientY - drag.y));
    moveGhost(drag, event);
    updateSnap(drag, event);
  }

  function onUp(event) {
    const drag = drags.get(event.pointerId ?? 1);
    if (!drag) return;
    drags.delete(drag.pointerId);
    finishDrag(drag, event, false);
  }

  function onCancel(event) {
    const drag = drags.get(event.pointerId ?? 1);
    if (!drag) return;
    drags.delete(drag.pointerId);
    finishDrag(drag, event, true);
  }

  function finishDrag(drag, event, cancelled) {
    clearGhost(drag);
    hideSnap();
    const board = root.querySelector('[data-board]');
    const tray = root.querySelector('.mr-tray');
    const action = gestureAction({
      cancelled,
      fromTray: drag.fromTray,
      overBoard: Boolean(board && over(board, event)),
      overTray: Boolean(tray && over(tray, event)),
      moved: drag.moved,
      erase,
    });
    if (action === 'none') return;
    const job = jobById(jobId);
    const fixed = job?.fixed || [];
    if (action === 'tilt') {
      const current = pieces.find((piece) => piece.id === drag.pieceId);
      const next = cyclePiece(current);
      if (next && (next.tilt !== current.tilt || next.turn !== current.turn || next.lean !== current.lean)) {
        pieces = pieces.map((piece) => (piece.id === current.id ? next : piece));
        sounds.turn();
        remember();
        render();
      }
      return;
    }
    if (action === 'return') {
      pieces = liftPiece(pieces, drag.pieceId);
      sounds.lift();
      remember();
      render();
      return;
    }
    const point = cellFrom(event);
    if (!point) return;
    const kind = drag.kind;
    const snapped = snapToGrid(point.x, point.y, kind);
    if (!snapped) return;
    if (action === 'place') {
      if (remaining(job, pieces, kind) <= 0) return;
      const placed = placePiece(pieces, {
        id: freshId('p'),
        kind,
        col: snapped.col,
        row: snapped.row,
        tilt: 'R',
        turn: 0,
        lean: 'R',
        note: kind === 'bell' ? pieces.filter((piece) => piece.kind === 'bell').length % 5 : 0,
      }, fixed);
      if (placed.result !== 'placed') return;
      pieces = placed.pieces;
    } else if (action === 'move') {
      const current = pieces.find((piece) => piece.id === drag.pieceId);
      if (!current) return;
      const placed = placePiece(pieces, { ...current, col: snapped.col, row: snapped.row }, fixed);
      if (placed.result !== 'placed') return;
      pieces = placed.pieces;
    }
    if (phase !== 'roll') {
      marbles = [];
      trace = [];
      showCheck = false;
      nodding = false;
      holdNod = false;
    }
    sounds.place();
    remember();
    render();
  }

  function over(el, event) {
    const rect = el.getBoundingClientRect?.();
    if (!rect) return false;
    return hits(rect, event.clientX, event.clientY);
  }

  function cellFrom(event) {
    const box = boardBox();
    if (!box) return null;
    return {
      x: VIEW.x + ((event.clientX - box.left) / box.width) * VIEW.w,
      y: VIEW.y + ((event.clientY - box.top) / box.height) * VIEW.h,
    };
  }

  function updateSnap(drag, event) {
    if (drag.moved < 12) return;
    const point = cellFrom(event);
    if (!point) return;
    const snapped = snapToGrid(point.x, point.y, drag.kind);
    if (!snapped) return;
    const spec = KINDS[drag.kind];
    const job = jobById(jobId);
    const trial = {
      id: drag.pieceId || 'peek',
      kind: drag.kind,
      col: snapped.col,
      row: snapped.row,
    };
    const others = drag.fromTray ? pieces : pieces.filter((piece) => piece.id !== drag.pieceId);
    const cellsFree = placePiece(others, trial, job?.fixed || []).result === 'placed';
    const inStock = !drag.fromTray || remaining(job, pieces, drag.kind) > 0;
    snap = {
      col: snapped.col,
      row: snapped.row,
      w: spec.w,
      h: spec.h,
      fit: cellsFree && inStock,
    };
    paintSnap();
  }

  function paintSnap() {
    const rect = root.querySelector('[data-snap]');
    if (!rect || !snap) return;
    rect.setAttribute('x', String(snap.col));
    rect.setAttribute('y', String(snap.row));
    rect.setAttribute('width', String(snap.w));
    rect.setAttribute('height', String(snap.h));
    rect.setAttribute('fill', snap.fit ? '#9DB08F' : '#C9A77C');
    rect.setAttribute('opacity', snap.fit ? '0.32' : '0.14');
    rect.setAttribute('visibility', 'visible');
  }

  function hideSnap() {
    snap = null;
    const rect = root.querySelector('[data-snap]');
    rect?.setAttribute?.('visibility', 'hidden');
  }

  function showGhost(drag, event) {
    const ghost = host.document?.createElement?.('div');
    if (!ghost) return;
    ghost.className = 'mr-ghost';
    ghost.innerHTML = kindSvg(drag.kind);
    ghost.style.left = `${event.clientX}px`;
    ghost.style.top = `${event.clientY}px`;
    root.appendChild?.(ghost);
    drag.ghost = ghost;
  }

  function moveGhost(drag, event) {
    if (!drag.ghost) return;
    drag.ghost.style.left = `${event.clientX}px`;
    drag.ghost.style.top = `${event.clientY}px`;
  }

  function clearGhost(drag) {
    drag?.ghost?.remove?.();
    if (drag) drag.ghost = null;
  }

  function clearGhosts() {
    for (const drag of drags.values()) clearGhost(drag);
    root.querySelectorAll?.('.mr-ghost').forEach?.((node) => node.remove());
  }

  function applyDev(entry) {
    if (!entry) return;
    const name = typeof entry === 'string' ? entry : entry.name;
    const at = typeof entry === 'object' && entry.at != null && entry.at !== '' ? Number(entry.at) : null;
    if (name === 'shelf') {
      view = 'shelf';
      return;
    }
    if (name === 'free') {
      loadJob('free');
      return;
    }
    if (name === 'play') {
      loadJob(nextJobId(progress));
      return;
    }
    if (name === 'roll' || name === 'nod' || name === 'done') {
      const job = jobById('bell');
      loadJob(job.id, buildSample(job));
      const spawn = spawnAt(job);
      if (name === 'roll') {
        const steps = Number.isFinite(at) ? at : 90;
        const sim = rollFor(worldPieces(job, pieces), spawn, steps);
        marbles = sim.marbles;
        if (at == null) startLoop();
        return;
      }
      const sim = runMarble(worldPieces(job, pieces), spawn);
      marbles = sim.marble ? [sim.marble] : [];
      showCheck = true;
      nodding = false;
      holdNod = true;
      progress = noteDone(progress, job.id);
      return;
    }
    if (jobById(name)) {
      const job = jobById(name);
      progress = { ...progress, done: [...new Set([...progress.done, ...jobListBefore(job.id)])] };
      loadJob(job.id);
    }
  }

  function jobListBefore(id) {
    const ids = [];
    for (const job of ['cup', 'bell', 'far', 'funnel', 'seesaw']) {
      if (job === id) break;
      ids.push(job);
    }
    return ids;
  }

  root.addEventListener?.('pointerdown', onDown);
  host.addEventListener?.('pointermove', onMove);
  host.addEventListener?.('pointerup', onUp);
  host.addEventListener?.('pointercancel', onCancel);
  host.addEventListener?.('resize', onResize);
  applyDev(dev);
  render();

  return {
    destroy() {
      alive = false;
      stopLoop();
      host.clearTimeout?.(nodTimer);
      voice.cancel();
      voice.destroy();
      clearGhosts();
      drags.clear();
      root.removeEventListener?.('pointerdown', onDown);
      host.removeEventListener?.('pointermove', onMove);
      host.removeEventListener?.('pointerup', onUp);
      host.removeEventListener?.('pointercancel', onCancel);
      host.removeEventListener?.('resize', onResize);
      root.innerHTML = '';
    },
  };
}
