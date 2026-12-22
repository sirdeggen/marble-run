import {
  CARDS,
  CHECK,
  ERASE,
  HOME,
  LEVER,
  audreySvg,
  boardSvg,
  cardSvg,
  gateArt,
  kindSvg,
} from './art.js';
import { VIEW } from './grid.js';
import { jobOpen, remaining, trayKinds } from './logic.js';
import { JOBS } from './jobs.js';

function pips(count) {
  const n = Math.max(0, Math.min(4, count));
  return `<span class="mr-pips" aria-hidden="true">${'<i></i>'.repeat(n)}</span>`;
}

function bar({ erase, audreyClass }) {
  return `<header class="mr-bar">
    <button type="button" class="home-btn" data-press="home" aria-label="Home">${HOME}</button>
    <div class="mr-audrey ${audreyClass}">${audreySvg()}</div>
    <span class="mr-spacer"></span>
    <button type="button" class="mr-icon" data-press="shelf" aria-label="Jobs">${CARDS}</button>
    <button type="button" class="mr-icon mr-erase" data-press="erase" aria-label="Erase" aria-pressed="${erase ? 'true' : 'false'}">${ERASE}</button>
  </header>`;
}

export function markup(state) {
  const nod = state.holdNod ? 'is-hold' : (state.nodding ? 'is-nod' : '');
  const done = state.showCheck ? 'is-done' : '';
  const erase = state.erase ? 'is-erase' : '';
  if (state.view === 'gate') {
    return `<section class="screen mr" data-game="marble-run" data-view="gate" aria-label="Marble Run">
      <header class="mr-bar">
        <button type="button" class="home-btn" data-press="home" aria-label="Home">${HOME}</button>
      </header>
      <div class="mr-gate">
        <div class="mr-audrey">${audreySvg()}</div>
        <button type="button" class="mr-play" data-press="play" aria-label="Play">${gateArt()}</button>
      </div>
    </section>`;
  }
  if (state.view === 'shelf') {
    const cards = JOBS.map((job) => {
      const open = jobOpen(state.progress, job.id);
      const finished = state.progress.done.includes(job.id);
      const picture = cardSvg(job.id);
      const mark = finished ? `<span class="mr-mini-check">${CHECK}</span>` : '';
      if (!open) {
        return `<div class="mr-card is-locked" data-job="${job.id}">${picture}</div>`;
      }
      return `<button type="button" class="mr-card${finished ? ' is-done' : ''}" data-press="job" data-job="${job.id}" aria-label="${labelFor(job.id)}">${picture}${mark}</button>`;
    }).join('');
    return `<section class="screen mr" data-game="marble-run" data-view="shelf" aria-label="Marble Run">
      ${bar({ erase: false, audreyClass: '' })}
      <div class="mr-shelf">${cards}</div>
    </section>`;
  }
  const job = state.job;
  const fixed = job?.fixed || [];
  const pieces = [...fixed, ...state.pieces];
  const kinds = trayKinds(job);
  const cols = kinds.length > 4 ? 2 : 1;
  const bits = kinds.map((kind) => {
    const left = remaining(job, state.pieces, kind);
    return `<button type="button" class="mr-bit${left ? '' : ' is-empty'}" data-kind="${kind}" data-left="${left}" aria-label="${kind}">
      ${kindSvg(kind)}
      ${pips(left)}
    </button>`;
  }).join('');
  const left = job ? ((job.lever - VIEW.x) / VIEW.w) * 100 : 12;
  const top = ((-0.05 - VIEW.y) / VIEW.h) * 100;
  const rolling = (state.marbles || []).some((marble) => !marble.caught);
  const goal = job ? cardSvg(job.id) : '';
  const check = state.showCheck ? `<span class="mr-check">${CHECK}</span>` : '';
  return `<section class="screen mr ${nod} ${done} ${erase}" data-game="marble-run" data-view="build" data-job="${job?.id || ''}" aria-label="Marble Run">
    <header class="mr-bar">
      <button type="button" class="home-btn" data-press="home" aria-label="Home">${HOME}</button>
      <div class="mr-audrey">${audreySvg()}</div>
      <div class="mr-goal" aria-hidden="true">${goal}${check}</div>
      <span class="mr-spacer"></span>
      <button type="button" class="mr-icon" data-press="shelf" aria-label="Jobs">${CARDS}</button>
      <button type="button" class="mr-icon mr-erase" data-press="erase" aria-label="Erase" aria-pressed="${state.erase ? 'true' : 'false'}">${ERASE}</button>
    </header>
    <div class="mr-main">
      <div class="mr-board" data-board>
        ${boardSvg({ pieces, marbles: state.marbles, snap: state.snap, showBasket: state.showBasket, lever: job?.lever })}
        <button type="button" class="mr-lever${rolling ? ' is-down' : ''}" data-press="lever" aria-label="Drop a marble" style="left:${left}%;top:${top}%">${LEVER}</button>
      </div>
      <div class="mr-tray" data-cols="${cols}">${bits}</div>
    </div>
  </section>`;
}

function labelFor(id) {
  if (id === 'bell') return 'Bell then cup';
  if (id === 'far') return 'Cup on the far side';
  if (id === 'funnel') return 'Funnel then cup';
  if (id === 'seesaw') return 'Seesaw then cup';
  if (id === 'free') return 'Free build';
  return 'Marble in the cup';
}
