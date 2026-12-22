# Dewdrop Run: design

Repo and tile id stay `marble-run`. The in-game name becomes **Dewdrop Run**. Player: Audrey, 5, an early reader, on an iPad, often beside a grown-up. Binding documents: `sparkle-studio/docs/BIBLE.md` and the `## marble-run` brief in `BRIEFS.md`.

This file is the whole specification. A strong engineer can build the game from it without further questions. Everything that can be checked by a script has been checked: `node docs/design/verify.mjs` runs every stored puzzle solution in the reference simulator (`docs/design/sim.mjs`) and lints every line of text. Where this document says "exact", the number is the one the verified puzzles were tested with.

## 0. The idea in six sentences

The dry season has lasted too long in a rain forest. Audrey, as small as a ladybird, and Pip, a red-eyed tree frog, carry single dewdrops from the dew leaf to sleeping seedlings. She places leaves, moss, springy leaves, a lever log and a wheel to make the path. Each sleeper drinks only if the drop arrives **softly**, so the game is about slowing down: patience is the way to solve it, and the world shows it (a fast drop splashes and a small plant flinches; a slow one makes it bloom). Fifteen puzzles in five chapters, each chapter at another hour of one day, from dawn to night. What she wakes stays: a forest floor that blooms, species by species, and can be visited any time. The last puzzle ends with the first rain, which she did not cause and could only wait for.

## 1. Audit of the current build: what stays, what goes, why

I built the current game, opened it in Chrome at 1024x768 and 768x1024, and looked at four screens: the title (a beige card on a beige page holding a tiny pegboard icon and a peg-doll Audrey), the empty pegboard (a large cream board with a grid of dots and three tray buttons; I did not build and roll a path, the logic and tests cover that and I read them), the job shelf in landscape (six cards in one row with big empty bands above and below) and in portrait (two rows, empty top third, ghosted locked cards). I read all of `src/games/marble-run/` and `test/marble-run.test.js`. It is a beige pegboard with a lever, six picture cards and five jobs, no story, no hint, no help. Against the Bible:

| Item | Verdict | Reason |
|---|---|---|
| Storage key `sparkle-marble-run` | **stays** | Bible: keep the key, version the payload. Migration in section 8. |
| `parseSave` shape-sanitising habit, "storage can throw" wrapper | **stays**, rewritten | Same defensive pattern, new schema. |
| `src/press.js` (`bindPress`, `hushPointers`), `src/kit/motion.js` (`clampFrame`, `tween`, `approach`), `src/kit/touch.js` (`hits`, `trackDrag`, `FINGER`) | **stay** | Shared, tested, fit pointer work. Used as they are. |
| `createVoice`, `withMix`, `src/cast.js` | **stay** | Mandatory. Only the narrator entry for `marble-run` is added to `src/voice/speakers.js`. |
| `test/` voice, audio, press, kit tests | **stay** | Not ours to touch. |
| Peg grid (8x7, pieces snap to integer pegs), `grid.js`, `geometry.js` | **go** | Pegboard is the wooden-toy look. Replaced by a free board with a 0.5 unit snap and 15 degree turns (section 3). |
| matter.js rigid marble (`physics.js`, `kit/physics.js` use, dependency `matter-js`) | **go** | A rolling ball does not lose speed on a rough surface, so "moss slows it" cannot be taught; the solver had no way to be checked reliably; 18 kB. Replaced by `sim.js`: a sliding drop with real friction, fixed 1/120 s step, deterministic, 400 lines, no dependency. Remove `matter-js` from package.json. |
| Lever pull + three marbles at once (`MAX_MARBLES`) | **go** | The lever invites "one more" spam. Replaced by one deliberate release: the bead on the dew leaf swells, then falls. |
| `jobs.js` five jobs, cards, `jobOpen` gating | **go** | Too few, no chapters. The shelf showed future cards as `is-locked` ghosts: that is locked-thing teasing. New: no locks; future puzzles are simply not shown. |
| `nodTimer` 1.7 s auto-advance to the next job | **go** | "Just one more" autoplay. Replaced by a quiet success scene with a **Next** button. |
| Check-mark badge on done cards | **go** | A tick is a score in disguise. Replaced by what grew in the forest. |
| Tray is drag-only, no undo | **go** | Bible: drag and tap-tap, undo wherever she builds. Both added. |
| `art.js`, `view.js`, `game.css` (cream cards, wood tray, SVG pegboard) | **go** | The beige wooden-toy look is exactly what we leave. Complete rewrite (section 6). |
| `src/kit/wood.js`, `kit/physics.js`, `PALETTE` of wood | **go** | Dead after the rewrite. Delete both files and `test/kit-wood.test.js`, `test/kit-physics.test.js`. |
| `public/fonts/fredoka-700.woff2`, `OFL.txt` | **go** | Replaced by Grandstander and Andika. Remove the Fredoka path from `public/sw.js` `REQUIRED`. |
| `sound.js` wood knock and glass clack recipes | **go**, new voice | New sound spec, section 7. File is kept as a name. |
| `meta.js` wooden tile icon, name "Marbles", tone `oak` | **go** | New 160x150 forest tile, name "Dewdrop Run", tone `dew`. In this standalone repo nothing reads `tone` (there is no hub code here; `registry.js` only spreads `meta`); the studio hub maps tones to colours, so write `dew` and tell the studio to add it. Update the hub assertions of the rewritten test. |
| `window` dev shortcuts (`?marbles=`) | **go** | Replaced by `window.__sparkleTest` (section 9). |
| Prediction before release | **new** | The brief asks for it. Section 3.7. |
| Gentle arrival as the rule | **new** | This is how patience becomes a verb. Section 3.5. |
| Story, chapters, forest, free play canopy, hint ladder, grown-ups note | **new** | Bible structure items 2 to 6. |

Calm audit of what we keep: no timer pressure (the bead swell is a 1.6 s ritual she can watch, not a clock), no score, no stars, no lives, no streak, no daily anything, no random reward, no currency. Praise is for the effect: "The heliconia drinks and lifts its head."
