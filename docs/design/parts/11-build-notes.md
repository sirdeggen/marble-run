## 11. Build notes: what changed while building, and where things are

Written after the game was built from this specification. Each item says what the build does and why it differs from the text above, so that the text and the game agree.

### 11.1 Design corrections found by playing

1. **Turning may bring a nudged piece back.** Section 3.4 places a piece at turn 0 and then turns it, and nudges any placement that touches something. Stored solution 1 of puzzle 3 (`both-sides`) puts the long leaf at (4, 2.5) turned -45; at turn 0 it lies 0.1 unit from the trunk top and would be nudged away, so the solution could not be built by hand. Rule now: a piece remembers the spot where she *put* it; a turn, a swap or a twist-handle drag tries that spot first (then the nearest legal spot within 0.75). The piece glides back where she meant it as soon as it fits. All 15 stored solutions were built through real pointer input (drag, turn buttons, swap, Let it fall) in Chrome and every one blooms.
2. **Let it fall in portrait** sits in the bottom band beside the basket row, not on the board's lower right corner: sleepers of puzzles 3, 6, 8, 9, 13, 14 and 15 stand at x 8 to 9 on the soil, exactly there.
3. **The guessing stones** (section 3.7) lie in a strip under the board in landscape (the speech leaf moves below it) and take the basket's place in portrait. **Just watch** is a leaf pod above the strip. Phones show five double stones.
4. **Free play** keeps its three canopy slots in the row under the board (landscape) or in the top band (portrait); **Clear** is the fourth pod of the left column (landscape) or the left end of the panel row (portrait).
5. **A bloomed sleeper in the play scene** stays awake when the puzzle is replayed (Again, or from the Forest) and its visitor stays with it; the goal is still the open cup with its pale halo and a soft glow.

### 11.2 What differs from section 9 (files and tests)

* **Four canvases, not five.** The fixed scenery of the board (branches, stones, ledges, soil, dew leaves) is painted into the background canvas with the world, so the refraction bitmap of a dewdrop already contains it. The layers are: background (with the plate and the board scenery), pieces, live, foreground.
* **`sim.js` has a step API.** The reference `sim.mjs` only had a batch `run()`. It now has `create`, `step`, `won` and `over`, and `run()` is a loop over them. The events of all 30 stored layouts and the 15 empty boards were dumped before and after the change and are identical. `src/games/marble-run/sim.js` and `place.js` are copies of the proof (test `sim.test.js` compares them byte for byte).
* **Scene files.** `app.js` holds the loop, the context `G` and the wipe; each scene is one file in `scenes/` (`title`, `story` for the prologue and the ending, `play` for puzzles and free play, `forest` for the Forest, the resting scene and the picker, `misc` for New game and the grown-ups note). `input.js` was folded into `play.js` because the pointer code needs the whole play state. `render/panels.js`, `render/title.js` and `render/visitors.js` hold the full-bleed pictures and the small visitors.
* **No fake-root `app.test.js`.** Scene flow is plain functions in `rules.js` (what follows a puzzle, the resting-scene counter) and is tested there; the real mount, the reload in the middle of a puzzle, New game, broken and throwing storage, the offline service worker and both engines are tested by the gate with `scripts/play.mjs`. The grep test that no scene is advanced by a timer is in `rules.test.js`; app code uses `G.later`, which runs on the animation loop and stops with a hidden page.
* **Tests added:** `sim`, `puzzles`, `place`, `rules`, `save`, `layout`, `sound`, `art`, `meta`. The old `marble-run`, `kit-wood` and `kit-physics` tests are gone with their code.

### 11.3 Where to look

| What | File |
|---|---|
| Rules of play, hint ladder, undo, nudge | `src/games/marble-run/rules.js` |
| Save v2, migration, backups, write-through store | `save.js` |
| Board and control rectangles for every viewport | `layout.js` |
| The play scene (placing, running, sleepers, free play) | `scenes/play.js` |
| Dewdrop, pieces, scenery | `render/drop.js`, `render/board.js` |
| Characters, sleepers, visitors | `render/characters.js`, `render/plants.js`, `render/visitors.js` |
| The play script for the gate | `scripts/play.mjs` |

### 11.4 Notes

* Commit trailer: the task text named `Claude Opus 5.6` and the harness attribution said `Claude Sonnet 5.5`; every commit uses the harness line, as the earlier design commits did. One early commit (`Free play: three kept canopies...`) has no trailer and was not amended because the studio forbids rewriting history.
* The ending's rain, the grown-ups pages, the natural pause and the picker were all looked at in screenshots in both orientations.
