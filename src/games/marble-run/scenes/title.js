// The title: a living illustration with the name lettered into it, and the picture buttons.
import { CHAPTERS, PUZZLE_LINES } from '../data/story.js';
import { plantSprite } from '../render/plants.js';
import { PUZZLES } from '../data/puzzles.js';
import { titleLayout } from '../layout.js';
import { hasProgress } from '../save.js';
import { paintTitle, createTitleLive } from '../render/title.js';
import { place, pod } from '../ui/pods.js';
import { icon } from '../ui/icons.js';
import { puzzleById } from '../save.js';

export function createTitle(G) {
  const save = G.save;
  const has = hasProgress(save);
  const ui = G.stage.ui;
  const cur = puzzleById(save.story.puzzle) || PUZZLES[0];
  const chapter = CHAPTERS[cur.chapter - 1];
  const begin = () => {
    G.sounds.press();
    if (!save.story.prologue) G.go('prologue');
    else if (save.story.ending) G.go('rest', { chapter: 5, ending: true });
    else if (PUZZLES.every((p) => save.woken[p.id])) { save.story.ending = true; G.touchSave(); G.go('ending'); }
    else G.go('play', { puzzleId: save.story.puzzle });
  };
  const primary = pod({ icon: has ? 'next' : 'drop', label: has ? 'Continue' : 'Begin', name: has ? 'continue' : 'begin', big: true, iconSize: has ? 34 : 52, cls: has ? 'primary has' : 'primary', onPress: begin });
  if (has) {
    primary.insertAdjacentHTML('beforeend', `<span class="sub">${chapter.title}</span>`);
    // a small picture of the sleeper she is on
    const id = PUZZLE_LINES[cur.id].species;
    const cv = document.createElement('canvas');
    cv.width = 112; cv.height = 112; cv.className = 'sleeper';
    const g = cv.getContext('2d');
    const w = 15;
    const sp = plantSprite(id, w, 0.5, { stem: w * 1.2, tender: false, dpr: 1 });
    g.beginPath(); g.arc(56, 56, 52, 0, Math.PI * 2); g.clip();
    const bg = g.createRadialGradient(56, 44, 4, 56, 56, 56); bg.addColorStop(0, '#2FA070'); bg.addColorStop(1, '#0A3B3A'); g.fillStyle = bg; g.fillRect(0, 0, 112, 112);
    g.drawImage(sp.canvas, 56 - sp.ox, 66 - sp.oy);
    primary.append(cv);
  }
  const newGame = pod({ icon: 'newgame', label: 'New game', name: 'newGame', onPress: () => { G.sounds.press(); G.go('confirm'); } });
  const freePlay = pod({ icon: 'free', label: 'Free play', name: 'freePlay', onPress: () => { G.sounds.press(); G.go('free'); } });
  const forest = pod({ icon: 'forest', label: 'Forest', name: 'forest', onPress: () => { G.sounds.press(); G.go('forest'); } });
  const home = pod({ icon: 'home', label: 'Home', name: 'home', onPress: () => G.exit() });
  const sound = pod({ icon: 'sound', label: 'Sound', name: 'sound', onPress: () => cycleSound() });
  const grown = pod({ icon: 'grownups', label: 'Grown-ups', aria: 'Note for grown-ups', name: 'grownups', onPress: () => { G.sounds.press(); G.go('grownups'); } });
  const calm = pod({ icon: 'bead', label: 'Rain', name: 'calm', cls: 'hidden', onPress: () => {} });
  const list = has ? [primary, newGame, freePlay, forest, home, sound, grown] : [primary, freePlay, home, sound, grown];
  ui.append(...list);
  function cycleSound() {
    const order = ['on', 'sound', 'off'];
    const next = order[(order.indexOf(save.settings.voice) + 1) % 3];
    G.setVoiceMode(next);
    G.sounds.press();
    syncSound();
  }
  function syncSound() {
    const m = save.settings.voice;
    sound.innerHTML = sound.innerHTML.replace(/<svg class="ico".*?<\/svg>/s, icon(m === 'on' ? 'sound' : m === 'sound' ? 'soundOnly' : 'silent', 40));
    sound.querySelector('.w').textContent = m === 'on' ? 'Voice' : m === 'sound' ? 'Sound' : 'Silent';
    sound.setAttribute('aria-label', m === 'on' ? 'Voice and sound' : m === 'sound' ? 'Sound only' : 'Silent');
  }
  syncSound();
  const live = createTitleLive(G);
  function layout() {
    const L = titleLayout(G.W, G.H, G.ins, { hasSave: has });
    place(primary, L.primary);
    place(newGame, L.newGame); place(freePlay, L.freePlay); place(forest, L.forest);
    place(home, L.home); place(sound, L.sound); place(grown, L.grownups);
    G.titleL = L;
    return L;
  }
  return {
    busy: true,
    layout: () => { const L = G.layout(); layout(); return L; },
    resize() { layout(); live.resize(); },
    paintBg: (ctx, W, H) => paintTitle(ctx, W, H, G.titleL || titleLayout(W, H, G.ins, { hasSave: has })),
    foreground: () => ({ hour: 'dawn', seed: 3, corners: [[0, G.H, -0.7], [G.W, G.H, 3.8]], heavy: false }),
    live: (ctx, dt, t) => live.draw(ctx, dt, t),
    start() { layout(); G.sounds.setBedHour('dawn'); },
    destroy() { live.destroy(); },
    hookState: () => ({ cur: cur.id }),
    setLine() {},
  };
}
