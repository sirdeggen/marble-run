## 9. Module plan, test plan, `window.__sparkleTest`, `scripts/play.mjs`

### 9.1 Files

Reference files already in this repo (`docs/design/`, plain ES modules, no imports outside the folder) become the game's data and rules **unchanged**: `sim.mjs` to `sim.js`, `place.mjs` to `place.js` (fix its import to `./sim.js`), `puzzles.mjs` to `data/puzzles.js`, `solutions.json` to `data/solutions.js` (`export default {...}`), `story.mjs` to `data/story.js`. Keep `docs/design/` in place as the proof (`node docs/design/verify.mjs` must keep passing; if a number in `sim.js` changes, change it in both and re-run it).

```
src/games/marble-run/
  game.js          mount(root, api) -> destroy(); no dev query strings
  app.js           scene state machine: title, prologue, play, success, rest, forest, pick, free, confirm, grownups, ending
  sim.js place.js  (from docs/design, verbatim)
  rules.js         piece catalogue and counts, snap and nudge-to-valid, turn and swap, undo stack (40), hint ladder (match, ghost order),
                   guess stone from an event x, curl bookkeeping, rest-scene counter for the natural pause, free-play limits
  save.js          schema v2, parseSave, migrate, loadSession, saveSession (debounced), backups
  layout.js        boardRect(w, h, insets, orientation), column and band rects, tile sizes, character boxes, ui rects (section 3.1)
  input.js         pointer events on the stage: drag from basket, drag placed, tap-tap, twist handle, tap bead; uses press.js and kit/touch.js
  data/            puzzles.js solutions.js story.js species.js (id, name, note, slot anchors, visitor, awake/sleeping draw keys)
  render/
    stage.js       the five canvases, resize, dpr, rAF loop, visibility pause, reduced motion flag
    recipes.js     blurred, leafPath, litLeaf, grain, shafts, bokeh, vignette, moss, stone, bark   (section 6.2)
    scenes.js      hour palettes (6.1), background and foreground bitmaps cached by `${scene}-${orientation}-${w}x${h}`
    board.js       fixed scenery, piece sprites, ghost, hint ring, stones, protractor
    drop.js        dewdrop, bead, spray, soak, trails, merge wobble
    characters.js  pip, audrey, visitors, state machines
    plants.js      the 17 sleepers (sleeping and awake)
    forest.js      forest scene, pick-a-puzzle, canopy thumbnails
    transitions.js leaf wipe, chapter sign
  ui/
    icons.js pods.js speech.js panels.js title.js prologue.js rest.js grownups.js confirm.js
  sound.js         createSounds(audio, voice): the cues of section 7 and the ambient bed
  testhook.js      window.__sparkleTest (9.3)
  meta.js          hub tile (6.9)
  game.css         fonts, pods, layout of .ui
```

Delete: `grid.js geometry.js jobs.js logic.js physics.js art.js view.js play.js layout.js (old)`, `src/kit/wood.js`, `src/kit/physics.js`, `test/kit-wood.test.js`, `test/kit-physics.test.js`, `test/marble-run.test.js` (rewritten), `public/fonts/fredoka-700.woff2`, `public/fonts/OFL.txt`, and the `matter-js` dependency (`npm uninstall matter-js`; `package-lock.json` follows). Keep `src/kit/motion.js`, `src/kit/touch.js`, `src/press.js`, `src/cast.js` and their tests. Update `test/voice-*.test.js` only if they assert the narrator list (they should not).

Size: expected JS under 250 kB minified, 90 kB gzip; the fonts about 120 kB; first paint is the title scene drawn from a cached background bitmap in under 250 ms on an iPad (draw the title first, then prefetch the Forest and chapter 1 backgrounds in `requestIdleCallback`).

Performance rules: one `requestAnimationFrame` loop; draw `liveCanvas` only when something moves (drops, characters breathing at 30 fps when idle); piece sprites cached; backgrounds cached; no per-frame allocation of gradients (build gradients once per sprite); the simulation steps in a pure function with typed state; `renderer` receives the state, never mutates it.

### 9.2 Test plan (`node --test`, all in `test/`; `npm test` and `npm run build` must pass)

| File | What it proves |
|---|---|
| `sim.test.js` | determinism (two runs give equal events); on a leaf at 30 degrees the speed after 1 s is within 5 per cent of `g (sin t - mu cos t) * 1`; moss at 20 degrees stalls and sinks; moss at 35 degrees crawls (speed under 2 u/s after 2 u of slope); merge conserves mass and momentum; a mass 2 drop landing 0.9 units from the log's pivot tips it and a mass 1 drop does not; the bead is thrown above its start by at least 1.2 units; wheel carries a drop for at least 2 s; bounds events (`soil`, `away`, `sink`) fire; no NaN for 30 s of any stored solution |
| `puzzles.test.js` | the whole of `verify.mjs`: every stored solution valid, wins, robust to spawn jitter; an empty board never wins; at least 12 puzzles in at least 4 chapters; ids unique; every tray piece kind is used in some puzzle; every puzzle has lines; every line has at most 12 words, a known speaker and no `!`; chapters appear in order; within a chapter the last puzzle is at least as hard as the first; each puzzle has two stored solutions except where only one is listed (none today) |
| `place.test.js` | `valid()` rules, bounds, nudge to the nearest valid spot within 0.75 u (a placement 0.05 u inside a branch nudges out; one fully surrounded returns `null`) |
| `rules.test.js` | undo walks back place, move, turn, swap, pick up (40 deep); hint ladder: level 1 returns the first stored piece's centre, level 2 returns the first unmatched stored piece, level 3 returns the full stored list; a placed piece within 0.5 u and 15 degrees counts as matched; guess stone for `x` 3.2 is 4; curl set by a splash and cleared by a gentle drink; the natural pause fires on the third rest scene of a sitting, once; nothing in `app.js` uses `setTimeout` to advance a scene (grep test: no `setTimeout` outside `input.js` double-tap guards and animations) |
| `save.test.js` | defaults; every probe of 8.2 (non-string, empty, broken JSON, number, array, `null`, `{"v":99,"x":[1,`, `{"v":2,"chapter":"zz","done":7,"progress":null}`) returns a valid save without throwing; unknown puzzle ids dropped; a piece off the board or over the tray count dropped; storage that throws on `getItem`, `setItem`, `removeItem` does not throw; round trip equality; the v0 migration of 8.3 (fixture of a real old save: done `['cup','bell']`, one free ramp and one curve) gives two woken puzzles, `story.puzzle === 'both-sides'`, one `leaf` in free slot 0, the backup key written once; New game keeps settings and free canopies |
| `layout.test.js` | for every entry of `IPAD_VIEWS` (kept from the old `layout.js`, plus `[390, 844]`, `[1366, 1024]`, `[744, 1133]`): the board rect is inside the viewport minus insets, scale at least 36 px per unit (at least 60 on the iPad sizes), every control rect at least 64 px (84 for main actions), no two control rects overlap, Home is the same corner in every scene, the speech leaf avoids the stored target region |
| `art.test.js` | `recipes.js` functions run against a minimal fake 2D context (record calls) without throwing and never use `ctx.filter` (grep test); `characters.js` states all exist (`idle glad thinking asleep pointing hop` for Pip; `idle glad thinking placing carrying listening` for Audrey); each of the 17 sleepers has `sleeping` and `awake` draw functions |
| `sound.test.js` | every cue calls `audio.tone` with gain at most 0.05 and frequency in range; rate limits; silent mode is a no-op; the ambient bed starts only after a gesture |
| `app.test.js` | mount with fake root and fake audio: title shows **Begin** with no save and **Continue** and **New game** with one; **New game** needs the confirm scene; reload mid-puzzle restores pieces; `destroy()` removes every listener and cancels the loop |
| `meta.test.js` | the hub tile id, name `Dewdrop Run`, viewBox `0 0 160 150`, no `emoji`; `registry.js` entry updated |
| (existing) | voice, audio, press, kit-motion, kit-touch tests untouched |

### 9.3 `window.__sparkleTest`

Installed in every build (production too), read-only: it never changes the game. `state()` is cheap and pure.

```js
window.__sparkleTest = {
  version: 2,
  state() -> {
    scene: 'title'|'prologue'|'play'|'success'|'rest'|'forest'|'pick'|'free'|'confirm'|'grownups'|'ending',
    puzzle: id|null, chapter: 1..5|null,
    signUp: boolean,        // the chapter sign is hanging in front of the board
    running: boolean,       // a run is in progress (a drop is alive or a bead is swelling)
    settled: boolean,       // no run in progress
    solved: boolean,        // the current puzzle has bloomed in this visit
    woken: [ids], hasSave: boolean, saveKey: 'sparkle-marble-run',
    viewport: { w, h }, boardRect: { x, y, w, h, u },
    tray: [ { kind, left, rect: { x, y, w, h } } ],          // basket tiles, screen px (centre = x + w/2)
    placed: [ { id, kind, x, y, a, rest, dir, centre: { x, y } } ],   // board units, plus screen centre
    selected: id|null,
    panel: { turnLeft: rect, turnRight: rect, swap: rect|null, pickUp: rect } | null,
    buttons: { begin, continue, newGame, freePlay, forest, hint, undo, letFall, again, next, skip, startOver, keepForest, puzzles, close: rect|null },
    solution: [ { kind, x, y, a, rest, dir,                // stored solution 0, listed top to bottom
                  from: { x, y },                           // screen centre of the basket tile
                  to: { x, y },                             // screen point where a MOUSE releases so the piece centre lands on (x, y); for touch and pen add the 1 unit offset of section 3.4
                  turns: n,                                 // taps of Turn right (n > 0) or Turn left (n < 0), 15 degrees each
                  swap: boolean } ],                        // tap Swap once (log and wheel when rest/dir is not the default 'R')
    guess: { stones: [rect] } | null,
    line: string,                                          // the text on the speech leaf
  },
  px(x, y) -> { x, y },    // board units to screen px
};
```
A piece's default state when placed: straight pieces `a = 0`, log `rest = 'R'`, wheel `dir = 'R'`. `turns` and `swap` bring it to the stored value from there.

### 9.4 `scripts/play.mjs` (the gate contract)

`export async function play({ page, shot, reload, assert, tap, drag, viewport, browser })` returns `{ solved: n >= 2, continued: true, reset: true }`. It uses only real pointer input (`tap`, `drag` with 12 steps) and reads positions from `__sparkleTest.state()`. Plan:

1. `await page.waitForFunction(() => window.__sparkleTest)`; `s = state()`; assert `scene === 'title'`; `shot('title')`. (The chapter sign that opens a puzzle is lifted by any first touch; **that touch is consumed**, it does nothing else, and `hushPointers(250)` stops a double tap. The script therefore waits for `state().signUp === false` before dragging.)
2. **Begin**: tap `buttons.begin` centre. If `scene === 'prologue'`, tap `buttons.skip` until `scene === 'play'` (wait up to 8 s). Assert `puzzle === 'first-drop'`; `shot('play')`.
3. `solve()`: for each `step` of `state().solution` in order: `drag(from.x, from.y, to.x, to.y)`; wait until `placed.length` grew; re-read the state; tap `panel.turnRight` (or `turnLeft`) `|turns|` times (waiting 180 ms between taps, re-reading the panel rect; the buttons accept repeats after 100 ms); tap `panel.swap` if `swap`; then tap an empty board spot (deselect) before the next piece. Then tap `buttons.letFall` and poll every 250 ms (max 25 s) for `solved` (a bloom) or `settled && !solved` (assert fails). `shot('bloom')`.
4. Tap `buttons.next` and wait for `puzzle === 'over-the-root'`; `solve()` again: **solved = 2**.
5. Tap `next`; on `both-sides`, place only the first piece. `await reload()` (the page returns to the title). Assert `buttons.continue` exists; tap it; assert `puzzle === 'both-sides'` and `placed.length === 1` (restored). `continued = true`. `shot('continued')`.
6. `await reload()`; tap `buttons.newGame`; assert `scene === 'confirm'`; tap `buttons.startOver`; assert `woken.length === 0` and `buttons.begin` exists on the title. `reset = true`.
7. Never press Home (it navigates away from the origin).

The gate also checks: no page scrolling, no external requests, no 4xx/5xx, controls at least 60 px (a warning), offline reload after the service worker is active (every `REQUIRED` path in `public/sw.js` must exist in `dist`: the three font files, `/`, `/index.html`, and the built assets), broken and throwing storage (8.2), the COEP header.

### 9.5 Order of work for the engineer

1. Copy the reference files, add the tests that only need them (`sim`, `puzzles`, `place`); remove matter-js.
2. `save.js` and its tests.
3. `layout.js`, `stage.js`, recipes; get the **title and one play scene** to look right in Chrome and WebKit; iterate on the look (at least four screenshot rounds, as the Bible asks).
4. Input, rules, the loop, the dewdrop, Pip and Audrey; puzzle 1 end to end with `__sparkleTest` and `play.mjs`.
5. All plants, scenes per hour, the success and rest scenes, the Forest, the picker.
6. Sound, voice lines, ambient bed.
7. Free play, grown-ups note, icon and manifest, README, `meta.js`.
8. Run `npm run build && node ~/git/sparkle-studio/qa/gate.mjs marble-run`; fix; commit in small steps.
