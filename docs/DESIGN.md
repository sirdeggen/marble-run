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

## 2. Story bible

### 2.1 Virtue and how it is played

**Patience and care for small things.** It is never preached. Four things Audrey does show it:

1. **She waits for the dewdrop.** A drop is not a button press. The bead on the dew leaf swells for 1.6 seconds, shivers, and lets go. She watches it grow (a real property of dew: it gathers slowly).
2. **She slows the water down.** Plants are **hardy** or **tender**, and she can tell which by looking: a tender plant has thin pale leaves and a small continuous tremble, a hardy one has thick dark leaves and stands still. A tender plant drinks only a *gentle* drop (arrival speed under its limit); fast water splashes and it flinches. Chapter 1 (sturdy seedlings) and chapter 3 (the bright clearing, where the lesson is flight and bounce and nothing can arrive softly from a jump) have hardy sleepers only; every sleeper in chapters 2, 4 and 5 is tender. So three chapters in five are decided by slowing down, and the other two let her fly. The way to win a tender puzzle is always the slow path: moss, a longer slope, a catching leaf, a wheel. Patience is the solution, not a lesson about it.
3. **She mends.** A flinch leaves a small curled brown tip on that plant. It stays visible until the plant finally drinks gently, and then the tip uncurls with the line "The tip uncurls. It is mended." Mending is a good act and costs nothing.
4. **She waits for rain she cannot make.** The ending is rain she did not cause. Her last act is to listen.

Pip is the foil: a little impatient (he hops, he points at the fast leaf). He never scolds. After 25 quiet seconds he hops softly: "Pip hops. He is not in a hurry."

### 2.2 Cast

All people come from `src/cast.js`. Only Audrey appears; no other person is needed, and no personal detail about a real person is added.

| Who | Is | Voice |
|---|---|---|
| **Audrey** | The player's part. A thumb-sized young rainforest explorer of about five: hair `CAST.audrey.hair` `#E2BD5F` in a ponytail, skin `SKIN` `#F2D0B1`, a long-sleeved sunny yellow shirt, full-length denim dungarees, red rubber boots, a small straw sun hat hanging on her back, a woven grass satchel. | `who: 'audrey'` (F2). She speaks one line in the whole game (the ending). |
| **Pip** | A red-eyed tree frog (real species: eyes red, body green, flanks blue with cream bars, orange toes). By day these frogs sleep with eyes shut, so a Pip with both eyes open means a very thirsty frog. Never speaks. Croaks "kree" (synth). | none |
| **Narrator** | The storyteller. Warm, plain, a little witty. | `who: 'narrator'`, new entry `'marble-run': { voice: 'F3', speed: 0.78, pitch: 1 }` in `NARRATORS` (the same voice the other games use; no cast member uses F3). |
| The sleepers | 16 plants (section 4.3). Silent. | none |
| Visitors | ladybird, snail, bee, hummingbird, blue morpho butterfly, leaf-cutter ants, a sloth far away in the last scene, fireflies. Silent, drawn small. | none |

### 2.3 Chapters: place, hour, weather, idea

| Ch | Title | Place | Hour and weather | New idea | Puzzles |
|---|---|---|---|---|---|
| 1 | The Dry Floor | forest floor under tree ferns | **dawn**, pale pink mist, long low light | A slope turns falling into sliding | 1 to 3 |
| 2 | The Mossy Bank | a mossy bank beside a thin trickle | **morning**, warm mist, gold shafts through leaves | Moss is rough and slows a drop; a sleeper drinks only softly | 4 to 6 |
| 3 | The Gap | a sunlit clearing, a wide gap between cliff and flowers | **noon**, hard bright light, no mist, bees | Momentum (a fast drop flies) and bounce; predict where it lands | 7 to 9 |
| 4 | The Cradle Log | a fallen log in the amber understory | **afternoon**, thick amber light, drifting pollen | The lever: a heavy or far weight pushes harder; two drops join into one | 10 to 12 |
| 5 | The Great Kapok | the foot of the oldest tree | **dusk to night**, clear sky, fireflies, clouds gathering at the end | The wheel lets water down one scoop at a time; use everything together | 13 to 15 |

### 2.4 Flow of the story

1. **Title** (illustration, section 6.6). **Begin**, or **Continue** and **New game**.
2. **Prologue** (first time only; five illustrated panels, each a tap to continue, **Skip** always visible, 84 px). Then straight into puzzle 1.
3. **Chapter card** at the start of each chapter: the new scene fades up, the title is lettered into a hanging leaf sign, one narrator line, then the first puzzle opens. No button needed: the card is the first moment of the first puzzle (the board is already there; the sign lifts away on the first touch or after 3 seconds).
4. **Puzzles** (section 4). After a bloom: the success line, then three equal big buttons: **Next**, **Again** (let it fall again with the same leaves), **Forest** (look at what has grown).
5. **Chapter rest** after the third puzzle of a chapter: a quiet resting scene. It shows the forest floor with what she woke so far, the chapter closing line, and three equal buttons: **Stay and look**, **Next chapter**, **Free play**. Nothing starts by itself.
6. **Natural pause**: when the rest scene appears for the third time in one sitting (counted from the app opening, not saved), Pip yawns and the narrator says "Pip is yawning. This is a good place to rest." once, with the same three buttons plus **Home**. It is shown once per sitting.
7. **Ending** after puzzle 15 (section 2.7), then the final resting scene; the game is never "over": all puzzles stay replayable from the Forest.

### 2.5 The moral choice that is safe

There is one real choice, in chapter 2 and on, and it is in the play itself: **fast or soft.** A fast route is always possible and always tempting (Pip points at it). It never ends anything. It leaves a curled tip, and mending it is the reward: she goes back (the plant in the Forest shows the curl, and tapping it offers "Give it a gentle drop": that plays the puzzle again). After a gentle bloom the curl is gone for ever.

### 2.6 How each puzzle ends (the success scene)

1. The drop is drunk. The plant's flower opens over 1.4 seconds (ease out), a ring of light, a visitor arrives (ladybird, bee...), Pip hops glad, Audrey raises both arms.
2. The success line is spoken and shown. The species name card slides in: name (Grandstander), a true note (Andika). Tap it to hear the note.
3. Three buttons. Nothing auto-advances.

### 2.7 The ending (after puzzle 15)

The great kapok seedling drinks. A hush: the music bed ducks to nothing for two seconds. The sky greys. The four ending panels play (tap to continue), the last as a living illustration: first rain on every leaf, Pip's eyes open red, fireflies rising. The rain keeps falling softly in the Forest scene from then on (a rain layer that can be turned off with the sound toggle's "calm" setting). The resting scene follows with the three equal buttons.

### 2.8 Every line, final wording

At most 12 words a line, one idea a line, no exclamation marks. `who` is the speaker. Each line is shown as text in the speech leaf (tap the text or the speaker icon to repeat) and spoken. The file `docs/design/story.mjs` is the source of these tables and is checked by `verify.mjs`.

#### Prologue (five panels)

| id | who | line | picture |
|---|---|---|---|
| `pro-1` | narrator | The rain forest is waiting for rain. | A cracked, dry forest floor. Drooping leaves. A pale sky. |
| `pro-2` | narrator | Audrey is as small as a ladybird today. | Audrey sits on a branch, tiny beside a huge leaf. |
| `pro-3` | narrator | Pip the tree frog is awake, and very thirsty. | Pip, green with orange feet, one red eye half open. |
| `pro-4` | narrator | High on a leaf, one dewdrop is growing. | A bead swells on a leaf tip, a window of light in it. |
| `pro-5` | narrator | Slow and soft, a dewdrop can wake a seed. | The drop falls; the first seedling lifts its head. |

#### Chapters

| id | who | line |
|---|---|---|
| `c1-intro` | narrator | Dawn. The seedlings sleep until a drop reaches them. |
| `c1-idea` | narrator | A slope turns falling into sliding. |
| `c1-close` | narrator | Where the drops fell, the floor is green again. |
| `c2-intro` | narrator | Morning. Pip wants it fast. The little ones want it soft. |
| `c2-idea` | narrator | Moss is rough, so it slows a drop down. |
| `c2-close` | narrator | Slow water has reached every sleeper on the bank. |
| `c3-intro` | narrator | Noon. The gap is wide, but a drop can fly. |
| `c3-idea` | narrator | A fast drop keeps going. That is momentum. |
| `c3-close` | narrator | The clearing hums with bees and blossoms. |
| `c4-intro` | narrator | Afternoon. A fallen log holds a bead of dew in its cradle. |
| `c4-idea` | narrator | The log is a lever. It turns on its middle. |
| `c4-idea2` | narrator | A weight far from the middle pushes harder. |
| `c4-close` | narrator | High on the branches, small flowers are open. |
| `c5-intro` | narrator | Dusk. The oldest tree of all is still asleep. |
| `c5-idea` | narrator | A wheel lets water down, one scoop at a time. |
| `c5-close` | narrator | The kapok drinks, and the whole forest holds its breath. |

#### Puzzles (spoken: invite on opening, success on blooming; hint 1 from the hint button; the field note when she taps the species card)

| puzzle | species and name | invite | success | hint 1 | field note |
|---|---|---|---|---|---|
| `first-drop` | `heliconia`, Heliconia | Put a leaf under the dewdrop. | The heliconia drinks and lifts its head. | The drop starts here. The seedling waits there. | Heliconia flowers look like lobster claws. |
| `over-the-root` | `fern`, Fern | A big root is in the way. Go over it. | The fern uncurls and stretches. | The drop must be higher than the root. | Ferns have no flowers. They grow from tiny spores. |
| `both-sides` | `calathea`, Calathea and ginger | Two thirsty ones, and two drops. | Both sides are drinking. | Each drop needs its own leaf. | Calathea leaves fold up at night, like hands. |
| `softly` | `fiddlehead`, Fiddlehead | Too fast frightens a fiddlehead. Slow the drop. | The fiddlehead drinks. It stays calm. | Try moss near the end of the path. | A fiddlehead is a young fern, still curled up. |
| `the-bank` | `nest-fern`, Bird’s-nest fern | The nest fern sits up on the ledge. | The nest fern opens like a green bird’s nest. | Soft water reaches the ledge from above. | A bird’s-nest fern grows high on a tree, not in soil. |
| `long-way-down` | `cecropia`, Cecropia | A long way down, and a mound in between. | The cecropia spreads its green hands. | Go over the mound, then slow down. | Cecropia leaves look like big green hands. |
| `the-jump` | `passionflower`, Passionflower | A drop can fly. Send it across the gap. | A passionflower opens, like a small blue star. | Aim the leaf at the far side of the gap. | Passionflower vines climb with curly tendrils. |
| `springy` | `bromeliad`, Bromeliad | This leaf is tight like a drum. Drops bounce. | The bromeliad holds a bright little pool. | Tilt the springy leaf to aim the bounce. | A bromeliad keeps a little pool in its leaves. |
| `double-bounce` | `orchid`, Orchid | The orchid is high up. Bounce, then bounce again. | The orchid opens, white as a moth. | Each bounce is lower. Start the drop high. | Many orchids grow on branches and drink the rain. |
| `tip-the-log` | `staghorn`, Staghorn fern | This big drop is heavy. Land it on the log’s high end. | The log tips. The bead flies up to the staghorn. | The high end of the log is on the left. | Staghorn ferns grow on trunks and look like antlers. |
| `heavy-enough` | `air-plant`, Air plant | Two small drops. Together they are heavy enough. | Two drops joined, and the log lifted the bead. | Let both drops reach the log together. | Air plants drink rain and fog through their leaves. |
| `throw-far` | `slipper-orchid`, Slipper orchid | Place the log so its throw reaches the high orchid. | The bead lands in the slipper. Soft as a feather. | The bead flies about two steps to the right. | A slipper orchid has a pouch shaped like a slipper. |
| `one-scoop` | `moth-orchid`, Moth orchid | Let the wheel carry the drop down softly. | The moth orchid drinks, one scoop at a time. | Land the drop in a scoop, not on a tip. | Moth orchids have flowers like pale moths. |
| `up-and-down` | `maidenhair`, Maidenhair fern | A wheel can carry the heavy drop to the log. | The maidenhair shivers and drinks. | Hang the wheel under the dew leaf. | Maidenhair ferns have thin, shiny black stems. |
| `great-kapok` | `great-kapok`, The Great Kapok | The oldest seed needs one big gulp. | The kapok drinks. A vanilla orchid opens above. | Two small drops must join before they reach it. | A kapok can grow taller than ten stories. |

#### Generic lines (used by every puzzle as the section 3 tables say)

| id | who | line |
|---|---|---|
| `g-drop-swell` | narrator | The dewdrop gathers. Watch it grow. |
| `g-splash` | narrator | Too fast. The little one flinched. |
| `g-stall` | narrator | The moss held it. A steeper slope will let it go. |
| `g-stall-flat` | narrator | It rests flat. Tilt the leaf and it will slide. |
| `g-stall-hard` | narrator | It rests there. Send it down another way. |
| `g-own-way` | narrator | It drinks. Your own way works too. |
| `g-soil` | narrator | The soil drank it. Nothing is wasted. |
| `g-mend` | narrator | The tip uncurls. It is mended. |
| `g-merge` | narrator | Two drops touch and become one bigger drop. |
| `g-guess-ask` | narrator | Tap a stone to guess where the drop will land. |
| `g-guess-hit` | narrator | You guessed it. The firefly glows. |
| `g-guess-miss` | narrator | It landed here. The firefly flies to see. |
| `g-guess-skip` | narrator | Just watch, then. Here it comes. |
| `g-hint-1` | narrator | Pip points. Look at this spot. |
| `g-hint-2` | narrator | Pip shows one leaf. Put it right here. |
| `g-hint-3` | narrator | Pip sets out the whole path. Now let it fall. |
| `g-wiggle` | narrator | Pip hops. He is not in a hurry. |
| `g-place` | narrator | Drag a leaf onto the board, or tap twice. |
| `g-turn` | narrator | Tap a leaf, then turn it with the arrows. |
| `g-newgame` | narrator | Start a new story? The forest you woke will be forgotten. |
| `g-pause` | narrator | Pip is yawning. This is a good place to rest. |
| `g-rest` | narrator | Stay and look, go on, or play with leaves. |
| `g-free` | narrator | Build any path you like. The drops will follow. |
| `g-wheel-turn` | narrator | Tap the wheel to turn it the other way. |
| `g-log-flip` | narrator | Tap the log to swap its heavy end. |
| `g-undo` | narrator | Undone. Everything can be put back. |

#### Ending (four panels, then the resting scene)

| id | who | line | picture |
|---|---|---|---|
| `end-1` | narrator | Far above, the sky turns grey and soft. | Clouds gather over the canopy; light fades to violet. |
| `end-2` | narrator | The first rain falls. It was worth the waiting. | Silver rain on every leaf; the drops Audrey carried now join it. |
| `end-3` | audrey | Every little drop counted. | Audrey under a leaf umbrella, Pip on her shoulder. |
| `end-4` | narrator | Pip opens both red eyes. The forest is awake. | Close on Pip; fireflies rise from the wet ferns. |

Facts taught, checked: dew and rain forest layers; kapok (Ceiba pentandra) grows over 150 ft; heliconia bracts look like lobster claws; ferns reproduce by spores, not seeds or flowers; a fiddlehead is the unrolling young frond; calathea leaves fold at night; bird’s-nest ferns, staghorns, orchids, bromeliads and air plants are epiphytes (they grow on other plants and take rain, not soil); a bromeliad’s rosette holds a pool of water; cecropia has large lobed leaves; passionflower climbs by tendrils; moth orchids have flat white moth-shaped flowers; slipper orchids have a pouch lip; maidenhair ferns have thin dark stems; red-eyed tree frogs sleep through the day. Physics: steeper slope is faster; rough surfaces slow a sliding thing; a lever turns about a fulcrum and a weight farther from it has more turning effect; two water drops that touch join into one because water sticks to itself; a wheel on an axle turns. Nothing says the forest "needs" a child; rain is the last thing and it is not caused by her.

## 3. Core interaction

One screen, one board. Audrey makes a path of living things, lets the dewdrop fall, and watches. Everything on the board is a thing she can touch; everything that happens is physics she can see and later predict.

### 3.1 The board and its units

The board is **10 units wide and 8 units tall**, x to the right, y down. Soil is the line `y = 7.7`; below it is the root strip (decoration). The board is drawn to a rectangle `boardRect` with one scale `u = boardRect.width / 10` pixels per unit. All puzzle data, the simulator, the saved layouts and `window.__sparkleTest` use board units.

Layout (CSS pixels; `s` = safe-area insets from `env()`, read once with a probe element):

| Orientation | Columns and bands | Board |
|---|---|---|
| **Landscape** (w > h) | left column 112 (Home, Hint, Undo and **Forest**, each 84, stacked from the top; Audrey and Pip stand below them on a branch at the bottom left); right column 112 (the **piece panel**, four 84 px pods, only while a piece is selected, and at the very bottom the **Let it fall** pod, a glass drop of 96 px); a **speech band** 66 px high across the top between the columns; a **basket band** of 108 px along the bottom (tiles 84, or 68 in free play, never less than 64) which is also the soil the board stands on | `Wb = w - 112 - 112 - 16 - s.left - s.right`; the board top is `s.top + 78`, `Hb = h - 108 - 78 - s.top - s.bottom`, and if `1.25 Hb > Wb` then `Hb = 0.8 Wb`. Centred between the columns. At 1024x768: 728 x 582, 72.8 px per unit (the first build gave 656 x 525); at 1366x1024: 1050 x 840. |
| **Portrait** (h >= w) | top band 76 (Home left; chapter leaf sign centre; Hint and Undo right, each 84 wide); board; below it one band: left Audrey (about 150 tall), right Pip, between them the basket row (tiles 84) with the piece panel taking the same row when a piece is selected; **Let it fall** pod 96 at the board's lower right corner, overlapping the soil strip | `Wb = w - 28 - s.left - s.right`, `Hb = 0.8 Wb`, top at `s.top + 76`. At 768x1024: 740 x 592. |
| **Phone** (min side < 600) | like portrait; the tiles drop to 64; characters 90 tall; scale 36 px per unit at 390 wide | usable, not the target |

Home is always top-left, 84 px square (64 px minimum is met everywhere), same place in every scene including the title.

### 3.2 The drop

A **dewdrop** is a disc of radius `R1 = 0.15` units for mass 1 (a *bead* has mass 0.5, radius `0.15 * cbrt(0.5)`). Mass `m` has radius `0.15 * cbrt(m)`. It falls under `g = 6 u/s^2`, speed capped at 7 u/s. It never has a speed of its own: it is only gravity, slope and surfaces. This is the whole physics. The reference code is `docs/design/sim.mjs` (ship it as `src/games/marble-run/sim.js`, unchanged except for `export` style).

A drop touching a surface: the surface pushes it out along the normal, removes the speed into the surface, keeps a fraction as a bounce `e` when it hits harder than 1.4 u/s, and friction removes tangential speed in proportion `mu` to what the surface took off. Net effect on a slope of angle `t`: it accelerates at `g (sin t - mu cos t)`, so a waxy leaf (mu 0.06) is fast and moss (mu 0.5) crawls and **stops** below about 27 degrees.

Two drops that touch **merge**: mass adds, momentum is kept, the radius grows (`cbrt`).

### 3.3 The pieces (basket)

All pieces are placed by their centre `(x, y)` in board units, snapped to a 0.5 unit grid. A turn `a` is in degrees from -60 to 60 in steps of 15; positive means the right end is lower. Numbers below are exactly those used by the verified puzzles.

| Piece (in-game name) | id | What it is | Shape (units) | Surface | Turns |
|---|---|---|---|---|---|
| Leaf | `leaf` | a waxy leaf slide | segment, length 2.0 | `leaf`: mu 0.06, e 0.08 | yes |
| Long leaf | `longleaf` | a long waxy leaf | segment, length 3.2 | `leaf` | yes |
| Moss branch | `moss` | a branch with velvet moss | segment, length 2.0 | `moss`: mu 0.5, e 0 | yes |
| Springy leaf | `cap` | a leaf stretched tight like a drum | segment, length 1.6 | `cap`: mu 0.1, e 0.72 | yes (aims the bounce) |
| Dew cup | `bowl` | a cupped leaf that holds a drop | two segments (x-0.8, y-0.42) to (x, y) to (x+0.8, y-0.42) | `leaf` | no |
| Cradle log | `seesaw` | a lever on a fulcrum with a bead of dew in the low cradle | plank, half length 1.5, pivot at its middle, end lips 0.35 high | `leaf` | **Swap** side (L or R) |
| Water wheel | `wheel` | four scoops on an axle | four paddles, radius 0.2 to 0.7 | `moss` (rough) | **Swap** spin (L or R) |

The segment of a straight piece is the surface a drop touches (its upper edge). Fixed scenery (branches `wood` mu 0.2 e 0.1, stones `stone` mu 0.25 e 0.2) are the same kind of segment.

**Cradle log** (the lever). Plank turns about its pivot between two stops at +-0.3 rad (about 17 degrees) at 3.2 rad/s. Torque = `ballast * side` (1.0 toward the low end) plus, for every drop riding on it, `mass * distance along the plank from the pivot` (towards the end where the drop is). When the sign of the torque flips, the plank swings to the other stop and the end that rises carries whatever lies in its cradle up and away (the plank's own speed is given to the bead: that is the throw). A bead (mass 0.5) is born in the low cradle. Facts the child can find: a heavier drop tips it (mass 2 tips it when it lands more than about 0.8 units from the pivot; mass 1 never does, because it would have to land farther than the plank is long: two small drops must join); a drop landing far from the pivot tips it more easily.

**Water wheel.** Four paddles at 90 degrees, radius 0.2 to 0.7. It only turns while a drop rides in it (speed 0.7 rad/s, 2 rad/s^2 ramp, coasts to rest at 0.8 times that rate), in the swapped direction. Its paddles are rough, so a drop carried round is let go at the bottom at about 2.4 to 2.9 u/s whatever height it fell from. Land the drop in a scoop (about 0.3 to 0.4 units off centre), not on an axle tip.

### 3.4 Placing, turning, picking up (hands-on, forgiving)

* **Drag** a piece from the basket onto the board: a ghost of the piece, snapped to the 0.5 grid, follows the pointer. For a finger or pen (`pointerType` touch or pen) the ghost is held **1 unit above** the contact point so the finger does not hide it; for a mouse the offset is 0. Release to place at the ghost's position. Dragging a placed piece moves it. Dragging a placed piece back onto the basket, or tapping **Pick up**, returns it.
* **Tap-tap**: tap a basket tile (it lifts and glows), then tap anywhere on the board: the piece appears there. Tapping the basket tile again cancels.
* **Turn**: placing or tapping a placed piece selects it (a soft ring, handles) and opens the **piece panel**: **Turn left** and **Turn right** (15 degrees each), **Swap** (log and wheel only), **Pick up**. All 84 px, icon plus word. Turn left and Turn right are bound with `bindPress(..., { repeat: true })` (100 ms lock, so a child can tap them quickly); every other button uses the default 350 ms lock. A protractor arc and the number ("30 degrees") fade in at the piece while turning, because Audrey reads numbers: steeper is faster. A **twist handle** at the piece's higher end can also be dragged to turn it (snaps to 15 degrees, with a soft tick per step).
* **Forgiving placement**: a placement that touches scenery or another piece (nearest distance under 0.12 units, rules in `docs/design/place.mjs`) glows warm, and the piece is nudged to the nearest valid spot within 0.75 units; if there is none, it slides back to the basket with "It wants more room." as text only (no voice). A piece may never rest partly off the board (margins 0.25 and 0.35).
* **Undo** (84 px, top of the left column) walks back through every placing, moving, turning and picking up of this puzzle, up to 40 steps, with the line "Undone. Everything can be put back." Moving is undone as moving.
* Placed pieces are saved at once (section 8). Reload in the middle of a puzzle restores that puzzle and its pieces.
* Sounds: place = soft pat; turn step = tiny tick; pick up = lift.

### 3.5 Letting it fall: the swell, the fall, the arrival

1. Each dew leaf shows its beads, hanging. Tap the bead (hit area 96 px) or the **Let it fall** pod (96 px, drop icon + words): all beads swell for 1.6 seconds (they grow 15 per cent and a window of light moves in them), shiver, then fall. A source with a `delay` waits that long after the fall begins.
2. The simulation runs at a fixed 1/120 s step, two steps per frame (60 fps); on a slow frame run up to 4 steps, never more. The drop is drawn with **squash and stretch by speed** (section 6.5): a slow drop is round, a fast one stretches into a streak with a pale trail. This is the speed gauge: no number is needed.
3. **Arrival at a sleeper.** The sleeper has a mouth line (`y`), half width `w`, a gentleness limit `vmax` (u/s), a need (mass, default 1) and sometimes a `minMass` (one gulp must be this heavy). A drop crossing the mouth line downward inside `[x-w, x+w]` is a **drink** if its speed is at most `vmax` and its mass at least `minMass`; otherwise a **splash** (the drop is gone, spray goes out, the plant flinches and gets a curled tip). Chapter 1 sleepers have no limit (`vmax` 99). The mouth is drawn as a flower cup exactly `2w` wide. A sleeper with a limit (`vmax` under 90) is **tender**: thin pale leaves, a faint tremble (0.8 degrees at 2 Hz), and a pale halo ring around its mouth; a sleeper with no limit is **hardy**: thick dark leaves, still. Rule enforced by `verify.mjs`: chapters 1 and 3 have only hardy sleepers, chapters 2, 4 and 5 only tender ones.
4. When all sleepers have drunk their need, they **bloom** (section 2.6). The run is finished when every drop is drunk, splashed, lost or sunk.
5. If not all sleepers are satisfied, the run ends with no failure screen. The beads simply grow back on the dew leaf and the pieces stay: **Let it fall** is ready again after 0.8 s. There is also **Again** in the same pod while a run is going: it ends the run and brings the beads back ("Let it go back"). Nothing is lost.

### 3.6 Control of error: the world shows what is wrong

| What happened | What she sees | Line (shown once per puzzle, spoken) |
|---|---|---|
| **Too fast** (splash) | Spray fans out; the plant leans away and a tip curls brown; the streak she saw was long | "Too fast. The little one flinched." |
| **Moss too flat** (stall: a drop rests still for 2.5 s) | The drop dulls, spreads thin and soaks into the moss with a sigh | "The moss held it. A steeper slope will let it go." |
| **Missed** (lost to the soil, or away off the sides) | A dark damp patch, a tiny grass blade grows in it | "The soil drank it. Nothing is wasted." |
| **Too light for the log** | The drop slides to the log's end and settles in the cradle, the log does not tip | none (it is visible) |
| **Two drops, no merge** | Two small drops arrive one after another | none |
| **Merge** | The two beads touch, flow together with a wobble | "Two drops touch and become one bigger drop." (first time only) |
| **Piece too close** | Warm glow, nudge | text only: "It wants more room." |

No red, no cross, no buzzer, no word "wrong", no failure count.

### 3.7 Prediction: "Where will it land?" (chapter 3 puzzles marked `guess`)

When she presses **Let it fall** (or taps the bead) for the first time in a `guess` puzzle, the release waits and a row of **five round stones** appears under the board, to the right of Audrey and Pip, numbered 1 to 5 (each stone covers two columns of the board), each 64 px wide or more. The narrator asks "Tap a stone to guess where the drop will land." (the generic line `g-guess-ask`; the puzzle's own invite is about building and is never replaced.) She taps a stone (a firefly alights on it) or taps **Just watch** (84 px, skips; line "Just watch, then. Here it comes."). Then the usual release. When the first drop reaches the soil, or a sleeper's mouth, the actual `x` is read from the event. If its stone is the guessed stone, the firefly glows and spins once ("You guessed it. The firefly glows."); if not, the firefly flies to the real stone ("It landed here. The firefly flies to see."). There is no score and no count. The guess is not saved. In puzzles without `guess`, the stones are not shown. In free play the stones are available from a **Guess** button.

### 3.8 The hint ladder (always available, never costs anything)

**Hint** (lantern icon + word, 84 px: second in the left column in landscape, in the right of the top band in portrait). Each tap goes one step; the step resets when the puzzle changes. All use the first stored solution of the puzzle (`solutions[0]`).

1. **Look here.** A slow golden ring (radius 1 unit) breathes around where the first piece of the stored solution goes. Pip points at it. Narrator: the puzzle's `hint1` line (section 2.8).
2. **A partial step.** A translucent ghost of the *first stored piece that is not yet matched* appears at its place and angle. A piece counts as matched if a placed piece of the same kind is within 0.5 units and 15 degrees (or the same side/spin). Narrator: "Pip shows one leaf. Put it right here."
3. **Show me.** Pip hops from piece to piece and puts the whole stored solution on the board (ghost becomes solid, 0.6 s per piece), then waits. She lets the drop fall herself. Narrator: "Pip sets out the whole path. Now let it fall." Her own pieces that are in the way are put back into the basket first (this is one undo step).

After about 25 quiet seconds (no touch at all) Pip does one small hop and the narrator line "Pip hops. He is not in a hurry." appears as text only. At most twice per puzzle; never during a run; never louder than that.

### 3.9 Other controls

* **Home** (leaf-sign house icon + word): returns through `onHome`. Always top-left.
* **Sound** is in the title screen's corner and in the Forest: a leaf toggle (speaker icon) with three states: *voice and sound*, *sound only*, *silent*. Voice off means no spoken lines (all lines are still shown). The whole game is fully playable silent.
* Tapping any shown line, or the small speaker icon on the speech leaf, repeats it.
* `prefers-reduced-motion`: no swell shiver (the bead simply grows), no screen sway, no particles beyond the one spray frame, crossfades instead of leaf wipes. The physics is not slowed.
* **Accessibility.** Every control is a real `<button>` with `aria-label` equal to its word ("Hint", "Let the dewdrop fall", "Leaf, 2 left"); the speech leaf is `aria-live="polite"`; the canvases are `aria-hidden` and the board has one visually hidden description that is rewritten when the puzzle changes ("Board. A dewdrop hangs at the top left. A heliconia waits at the bottom, right of the middle. 1 leaf in the basket."). For switch and keyboard users: Tab walks the controls and the placed pieces, Enter picks up or drops, arrow keys move a selected piece by 0.5 unit, `[` and `]` turn it, `Delete` picks it up, Space lets the drop fall. Colour is never the only cue (shape, icon, word, streak length).
* The page is hidden: pause the render loop and the simulation (`visibilitychange`); resume at the same step.

## 4. The puzzles

Fifteen designed puzzles in five chapters. The data is in `docs/design/puzzles.mjs` and `docs/design/solutions.json`; the tables below are generated from them by `make-doc.mjs`, never retyped. Every stored solution was run in the reference simulator (`sim.mjs`) at the real step and passes with the spawn x moved by up to 0.06 units and its sideways speed by up to 0.12 u/s (a guard against floating-point differences between V8 and JavaScriptCore). An empty board never wins. Run `node docs/design/verify.mjs`.

### 4.1 Reading the data

* Board units (section 3.1), y down. Sleepers sit with their mouth line at `y` (soil sleepers at 7.3). A sleeper `w` is its half width; `vmax` its gentleness limit in u/s (99 means none); `need` the mass it must drink (default 1); `minMass` the least mass of a single gulp.
* Sources: `drops` beads fall, `gap` seconds apart (default 1), starting `delay` seconds after the first fall; `mass` 1 by default. They hang from a dew leaf at `(x, y)`.
* Pieces are listed top to bottom (the order the water meets them, nearly always); `turn` is degrees (positive: right end lower). Placement is on the 0.5 grid.
* **Difficulty** 1 to 10: 1 a four-year-old can do it at once (one piece, many right answers); 3 one idea twice; 5 needs the chapter's new idea; 7 two ideas at once or a precise placement; 8 plan a chain of two jobs; 10 an adult pauses. It is a designer's scale, not shown to her.
* **How open a puzzle is is measured, not asserted** (`docs/design/measure.mjs`, results in `measure.json`): *Layouts met* is the number of different layouts (unneeded pieces removed) that the hill-climbing search met with the safety margins below, a lower bound; *Random layouts that win* is the share of 12 000 random valid placements of the whole tray that win; *One-step neighbours* is the share of layouts one step from stored solution 1 (one piece moved 0.5 up, down, left or right, turned 15 degrees either way, or swapped) that still win: that is how forgiving the puzzle is; the last column is the necessity test: the same hill climb with a piece kind taken out of the tray (0 means that idea cannot be skipped; a small number is a fluke that exists). The stored two are the shortest found that use the puzzle’s own pieces and arrive with a margin (at most 92 per cent of the gentle limit), and the one most different from the first.

### 4.2 The ladder

| # | Id | Chapter | Diff | New idea | Tray | Sleepers | Layouts met | Random layouts that win | One-step neighbours of stored 1 that win | Layouts found with a piece kind taken away |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `first-drop` | 1 | 1 | A tilted leaf carries a drop sideways. | 1 leaf | hardy | 38 | 3.29 % | 50 % of 6 | - |
| 2 | `over-the-root` | 1 | 2 | A drop that leaves a leaf end keeps flying, so it can clear something in the way. | 2 leaf | hardy | 6 | 0.02 % | 73 % of 11 | - |
| 3 | `both-sides` | 1 | 3 | Two drops, two leaves: give each its own way. | 2 leaf, 1 longleaf | hardy, hardy | 69 | 0.7 % | 60 % of 10 | - |
| 4 | `softly` | 2 | 4 | Moss slows a drop. A fast drop splashes a small plant. | 1 leaf, 2 moss | tender | 2 | 0 % | 50 % of 16 | no moss: 0 |
| 5 | `the-bank` | 2 | 5 | Slow the drop on the way down, not only at the very end. | 2 leaf, 2 moss | tender | 5 | 0 % | 29 % of 14 | no moss: 2 |
| 6 | `long-way-down` | 2 | 5 | Speed up to clear the mound, slow down to arrive. | 1 longleaf, 2 leaf, 2 moss | tender | 7 | 0 % | 20 % of 15 | no moss: 0 |
| 7 | `the-jump` | 3 | 5 | A steeper, longer slide throws the drop farther. Guess first. | 1 leaf, 1 longleaf | hardy | 7 | 0.2 % | 50 % of 2 | - |
| 8 | `springy` | 3 | 6 | A tight leaf bounces a drop; its tilt aims the bounce. | 1 cap, 1 leaf | hardy | 23 | 0 % | 17 % of 12 | no cap: 0 |
| 9 | `double-bounce` | 3 | 7 | Every bounce loses a little height, so start high and bounce twice. | 2 cap, 1 leaf | hardy | 15 | 0 % | 25 % of 16 | no cap: 0 |
| 10 | `tip-the-log` | 4 | 5 | A heavy drop on the log’s high end tips it and throws the bead up. | 1 leaf | tender | 12 | 1.14 % | 25 % of 4 | - |
| 11 | `heavy-enough` | 4 | 6 | Two small drops join into one heavy drop that is enough. | 2 leaf, 1 moss | tender | 82 | 0.59 % | 25 % of 4 | no one small drop: 1 |
| 12 | `throw-far` | 4 | 7 | She places the log herself, so she chooses how far the throw reaches. | 1 seesaw, 2 leaf | tender | 18 | 0 % | 44 % of 9 | no seesaw: 0 |
| 13 | `one-scoop` | 5 | 7 | A wheel lowers a drop softly, one scoop at a time. | 1 wheel, 1 leaf | tender | 8 | 0 % | 44 % of 9 | no wheel: 0 |
| 14 | `up-and-down` | 5 | 8 | The wheel can carry a heavy drop gently to the log; the log lifts the bead; a leaf catches it. | 1 leaf, 1 wheel | tender | 6 | 0 % | 25 % of 8 | no wheel: 0 |
| 15 | `great-kapok` | 5 | 10 | Everything together: join, carry, lift, lower, and two sleepers. | 1 leaf, 1 moss, 1 wheel | tender, tender | 4 (hand-built) | 0.08 % | 42 % of 12 | no moss: 0; no wheel: 0 |

Progression: chapter 1 (1 to 3) is single ideas with many answers; chapter 2 (4 to 6) adds the gentle limit and the first real planning; chapter 3 (5 to 7) adds flight and prediction (the jump is a 5 because its first idea is simple, the bounces 6 and 7 are harder); chapter 4 (5, 6, 7) is the lever and joining; chapter 5 (7, 8, 10) is the wheel and everything together. Chapters 3 and 4 open at difficulty 5, the same as the end of chapter 2, on purpose: a new idea is hard enough by itself, so its first puzzle uses nothing else.

### 4.3 The puzzles

#### 1. First Drop (`first-drop`)

Chapter 1, difficulty 1. **The one new idea:** A tilted leaf carries a drop sideways. Wakes: Heliconia (`heliconia`). A four-year-old can do it: one leaf, 38 different layouts work. The sleeper is hardy. The only thing to learn is "put the leaf under the drop and tilt it toward the plant".

![plan of first-drop](design/img/first-drop.png)

* Sources: (2, 1) 1 drop
* Sleepers: `heliconia` mouth (5.5, 7.3) half width 0.9, no limit
* Fixed scenery: none (the art adds decoration only)
* Tray: 1 leaf
* Stored solution 1 (1 piece): leaf (2, 4.5) turn 15. Result: drinks at 6.1 u/s, blooms at 2.5 s.
* Stored solution 2 (1 piece): leaf (2, 1.5) turn 45. Result: drinks at 7.0 u/s, blooms at 1.8 s.
* Exact data (machine form): `[[{"kind":"leaf","x":2,"y":4.5,"a":15}],[{"kind":"leaf","x":2,"y":1.5,"a":45}]]`
* Lines: invite "Put a leaf under the dewdrop."; success "The heliconia drinks and lifts its head."; hint 1 "The drop starts here. The seedling waits there."; field note "Heliconia flowers look like lobster claws."

#### 2. Over the Root (`over-the-root`)

Chapter 1, difficulty 2. **The one new idea:** A drop that leaves a leaf end keeps flying, so it can clear something in the way. Wakes: Fern (`fern`). Two leaves. The drop must leave a leaf end above the top of the root (y 3.4) and fly over. Learn: a drop leaving a slide keeps going. 6 robust layouts were met: it asks her to look.

![plan of over-the-root](design/img/over-the-root.png)

* Sources: (1.5, 1) 1 drop
* Sleepers: `fern` mouth (7.2, 7.3) half width 1.2, no limit
* Fixed scenery: wood `root` (4.6, 3.4) to (4.6, 7.7)
* Tray: 2 leaf
* Stored solution 1 (2 pieces): leaf (2, 2) turn 15 ; leaf (4, 3) turn 0. Result: drinks at 7.0 u/s, blooms at 4.0 s.
* Stored solution 2 (2 pieces): leaf (1.5, 1.5) turn 15 ; leaf (3.5, 3) turn 15. Result: drinks at 7.0 u/s, blooms at 3.4 s.
* Exact data (machine form): `[[{"kind":"leaf","x":2,"y":2,"a":15},{"kind":"leaf","x":4,"y":3,"a":0}],[{"kind":"leaf","x":1.5,"y":1.5,"a":15},{"kind":"leaf","x":3.5,"y":3,"a":15}]]`
* Lines: invite "A big root is in the way. Go over it."; success "The fern uncurls and stretches."; hint 1 "The drop must be higher than the root."; field note "Ferns have no flowers. They grow from tiny spores."

#### 3. Both Sides (`both-sides`)

Chapter 1, difficulty 3. **The one new idea:** Two drops, two leaves: give each its own way. Wakes: Calathea and ginger (`calathea`). Two sources (the second falls 1.2 s later), two leaves, a spare long leaf. Each leaf must slope away from the trunk. Learn: one thing at a time, then two. 69 layouts met.

![plan of both-sides](design/img/both-sides.png)

* Sources: (4, 1) 1 drop; (6, 1) 1 drop, delay 1.2
* Sleepers: `calathea` mouth (1.3, 7.3) half width 0.9, no limit; `ginger` mouth (8.7, 7.3) half width 0.9, no limit
* Fixed scenery: wood `trunk` (5, 2.4) to (5, 7.7)
* Tray: 2 leaf, 1 longleaf
* Stored solution 1 (2 pieces): leaf (6, 1.5) turn 60 ; longleaf (4, 2.5) turn -45. Result: drinks at 7.0 u/s, blooms, drinks at 7.0 u/s, blooms at 2.8 s.
* Stored solution 2 (3 pieces): leaf (3.5, 2) turn -45 ; leaf (1.5, 2.5) turn 0 ; longleaf (6.5, 2.5) turn 60. Result: drinks at 7.0 u/s, blooms, drinks at 7.0 u/s, blooms at 2.8 s.
* Exact data (machine form): `[[{"kind":"leaf","x":6,"y":1.5,"a":60},{"kind":"longleaf","x":4,"y":2.5,"a":-45}],[{"kind":"leaf","x":3.5,"y":2,"a":-45},{"kind":"leaf","x":1.5,"y":2.5,"a":0},{"kind":"longleaf","x":6.5,"y":2.5,"a":60}]]`
* Lines: invite "Two thirsty ones, and two drops."; success "Both sides are drinking."; hint 1 "Each drop needs its own leaf."; field note "Calathea leaves fold up at night, like hands."

#### 4. Softly (`softly`)

Chapter 2, difficulty 4. **The one new idea:** Moss slows a drop. A fast drop splashes a small plant. Wakes: Fiddlehead (`fiddlehead`). The first tender plant (limit 3.6 u/s). A free fall arrives at 7 u/s, so a drop straight from a leaf splashes and she sees the long streak and the flinch. Moss (landing on it takes most of the speed away) solves it; every stored layout uses moss. 2 layouts met with the safety margin of section 4.1.

![plan of softly](design/img/softly.png)

* Sources: (2, 0.8) 1 drop
* Sleepers: `fiddlehead` mouth (6, 7.3) half width 0.9, gentle limit 3.6
* Fixed scenery: wood `trunk` (4.5, 5.6) to (4.5, 7.7)
* Tray: 1 leaf, 2 moss
* Stored solution 1 (3 pieces): leaf (2, 1.5) turn 15 ; moss (4.5, 4) turn 30 ; moss (7.5, 6) turn -60. Result: drinks at 3.0 u/s, blooms at 3.7 s.
* Stored solution 2 (3 pieces): moss (2, 2) turn 60 ; moss (8, 6) turn -30 ; leaf (3.5, 3.5) turn 15. Result: drinks at 3.3 u/s, blooms at 3.6 s.
* Exact data (machine form): `[[{"kind":"leaf","x":2,"y":1.5,"a":15},{"kind":"moss","x":4.5,"y":4,"a":30},{"kind":"moss","x":7.5,"y":6,"a":-60}],[{"kind":"moss","x":2,"y":2,"a":60},{"kind":"moss","x":8,"y":6,"a":-30},{"kind":"leaf","x":3.5,"y":3.5,"a":15}]]`
* Lines: invite "Too fast frightens a fiddlehead. Slow the drop."; success "The fiddlehead drinks. It stays calm."; hint 1 "Try moss near the end of the path."; field note "A fiddlehead is a young fern, still curled up."

#### 5. The Bank (`the-bank`)

Chapter 2, difficulty 5. **The one new idea:** Slow the drop on the way down, not only at the very end. Wakes: Bird’s-nest fern (`nest-fern`). The tender sleeper (limit 3.4) sits high on a ledge, so the water must come down and across softly. Learn: slow the drop on the way, not only at the end. 5 layouts met, all using moss.

![plan of the-bank](design/img/the-bank.png)

* Sources: (2.5, 0.8) 1 drop
* Sleepers: `nest-fern` mouth (6.4, 4.7) half width 1.2, gentle limit 3.4
* Fixed scenery: stone `ledge` (4.8, 5) to (9.6, 5)
* Tray: 2 leaf, 2 moss
* Stored solution 1 (2 pieces): leaf (3, 2) turn 15 ; moss (5, 4) turn 30. Result: drinks at 3.3 u/s, blooms at 2.8 s.
* Stored solution 2 (2 pieces): leaf (4.5, 4.5) turn 15 ; moss (2.5, 2) turn 30. Result: drinks at 2.9 u/s, blooms at 3.8 s.
* Exact data (machine form): `[[{"kind":"leaf","x":3,"y":2,"a":15},{"kind":"moss","x":5,"y":4,"a":30}],[{"kind":"leaf","x":4.5,"y":4.5,"a":15},{"kind":"moss","x":2.5,"y":2,"a":30}]]`
* Lines: invite "The nest fern sits up on the ledge."; success "The nest fern opens like a green bird’s nest."; hint 1 "Soft water reaches the ledge from above."; field note "A bird’s-nest fern grows high on a tree, not in soil."

#### 6. The Long Way Down (`long-way-down`)

Chapter 2, difficulty 5. **The one new idea:** Speed up to clear the mound, slow down to arrive. Wakes: Cecropia (`cecropia`). A mound blocks the way low down, the sleeper is far away and tender (limit 3.6). Speed to clear the mound, then slow. Three or four pieces: she plans a path with two jobs. 7 layouts met.

![plan of long-way-down](design/img/long-way-down.png)

* Sources: (2, 0.6) 1 drop
* Sleepers: `cecropia` mouth (7.5, 7.3) half width 0.9, gentle limit 3.6
* Fixed scenery: stone `mound` (4.4, 7.7) to (5.4, 6.2); stone `mound2` (5.4, 6.2) to (6.4, 7.7)
* Tray: 1 longleaf, 2 leaf, 2 moss
* Stored solution 1 (3 pieces): leaf (1.5, 4) turn 30 ; longleaf (4.5, 5.5) turn 15 ; moss (8.5, 6) turn -60. Result: drinks at 2.5 u/s, blooms at 3.1 s.
* Stored solution 2 (4 pieces): moss (1.5, 2) turn 30 ; leaf (3.5, 3.5) turn 15 ; longleaf (6, 5) turn 30 ; moss (9, 6) turn -60. Result: drinks at 3.0 u/s, blooms at 5.0 s.
* Exact data (machine form): `[[{"kind":"leaf","x":1.5,"y":4,"a":30},{"kind":"longleaf","x":4.5,"y":5.5,"a":15},{"kind":"moss","x":8.5,"y":6,"a":-60}],[{"kind":"moss","x":1.5,"y":2,"a":30},{"kind":"leaf","x":3.5,"y":3.5,"a":15},{"kind":"longleaf","x":6,"y":5,"a":30},{"kind":"moss","x":9,"y":6,"a":-60}]]`
* Lines: invite "A long way down, and a mound in between."; success "The cecropia spreads its green hands."; hint 1 "Go over the mound, then slow down."; field note "Cecropia leaves look like big green hands."

#### 7. The Jump (`the-jump`)

Chapter 3, difficulty 5, **guess first** (section 3.7). **The one new idea:** A steeper, longer slide throws the drop farther. Guess first. Wakes: Passionflower (`passionflower`). Hardy sleeper, guess first. The source is low, on a cliff; the leaf must throw the drop across the gap. One long leaf at about 15 degrees works alone; combinations with a second leaf also work. Learn: a longer, steeper slide throws farther. 7 layouts met.

![plan of the-jump](design/img/the-jump.png)

* Sources: (1, 2.6) 1 drop
* Sleepers: `passionflower` mouth (6.6, 7.3) half width 0.8, no limit
* Fixed scenery: stone `cliff` (0, 4) to (3.4, 4)
* Tray: 1 leaf, 1 longleaf
* Stored solution 1 (1 piece): longleaf (2, 3.5) turn 15. Result: drinks at 7.0 u/s, blooms at 3.1 s.
* Stored solution 2 (2 pieces): leaf (1.5, 3) turn 30 ; longleaf (4, 5.5) turn 30. Result: drinks at 5.6 u/s, blooms at 2.9 s.
* Exact data (machine form): `[[{"kind":"longleaf","x":2,"y":3.5,"a":15}],[{"kind":"leaf","x":1.5,"y":3,"a":30},{"kind":"longleaf","x":4,"y":5.5,"a":30}]]`
* Lines: invite "A drop can fly. Send it across the gap."; success "A passionflower opens, like a small blue star."; hint 1 "Aim the leaf at the far side of the gap."; field note "Passionflower vines climb with curly tendrils."

#### 8. The Springy Leaf (`springy`)

Chapter 3, difficulty 6, **guess first** (section 3.7). **The one new idea:** A tight leaf bounces a drop; its tilt aims the bounce. Wakes: Bromeliad (`bromeliad`). The springy leaf bounces; its tilt aims the bounce over the wall. Every stored layout uses it. Guess first. 23 layouts met.

![plan of springy](design/img/springy.png)

* Sources: (1.5, 1) 1 drop
* Sleepers: `bromeliad` mouth (8.2, 7.3) half width 1.5, no limit
* Fixed scenery: wood `wall` (5.5, 3.6) to (5.5, 7.7)
* Tray: 1 cap, 1 leaf
* Stored solution 1 (2 pieces): leaf (2, 2.5) turn 45 ; cap (3, 4.5) turn 0. Result: drinks at 7.0 u/s, blooms at 3.1 s.
* Stored solution 2 (2 pieces): cap (1, 2) turn 45 ; leaf (3.5, 3) turn 0. Result: drinks at 7.0 u/s, blooms at 2.9 s.
* Exact data (machine form): `[[{"kind":"leaf","x":2,"y":2.5,"a":45},{"kind":"cap","x":3,"y":4.5,"a":0}],[{"kind":"cap","x":1,"y":2,"a":45},{"kind":"leaf","x":3.5,"y":3,"a":0}]]`
* Lines: invite "This leaf is tight like a drum. Drops bounce."; success "The bromeliad holds a bright little pool."; hint 1 "Tilt the springy leaf to aim the bounce."; field note "A bromeliad keeps a little pool in its leaves."

#### 9. Two Bounces (`double-bounce`)

Chapter 3, difficulty 7, **guess first** (section 3.7). **The one new idea:** Every bounce loses a little height, so start high and bounce twice. Wakes: Orchid (`orchid`). The orchid perch is high. One bounce cannot reach, so two springy leaves and a feeder leaf are used; each bounce loses a little height (e = 0.72), which she can see. Guess first. 15 layouts met.

![plan of double-bounce](design/img/double-bounce.png)

* Sources: (1.5, 0.8) 1 drop
* Sleepers: `orchid` mouth (8.4, 3.9) half width 0.7, no limit
* Fixed scenery: stone `perch` (7.2, 4.2) to (9.8, 4.2)
* Tray: 2 cap, 1 leaf
* Stored solution 1 (3 pieces): cap (1, 2.5) turn 45 ; leaf (3.5, 3.5) turn 0 ; cap (6.5, 4.5) turn 0. Result: drinks at 3.0 u/s, blooms at 2.7 s.
* Stored solution 2 (3 pieces): cap (1.5, 2.5) turn 45 ; leaf (7, 4) turn 0 ; cap (4, 5) turn 0. Result: drinks at 2.2 u/s, blooms at 3.3 s.
* Exact data (machine form): `[[{"kind":"cap","x":1,"y":2.5,"a":45},{"kind":"leaf","x":3.5,"y":3.5,"a":0},{"kind":"cap","x":6.5,"y":4.5,"a":0}],[{"kind":"cap","x":1.5,"y":2.5,"a":45},{"kind":"leaf","x":7,"y":4,"a":0},{"kind":"cap","x":4,"y":5,"a":0}]]`
* Lines: invite "The orchid is high up. Bounce, then bounce again."; success "The orchid opens, white as a moth."; hint 1 "Each bounce is lower. Start the drop high."; field note "Many orchids grow on branches and drink the rain."

#### 10. Tip the Log (`tip-the-log`)

Chapter 4, difficulty 5. **The one new idea:** A heavy drop on the log’s high end tips it and throws the bead up. Wakes: Staghorn fern (`staghorn`). The first lever, with a tender sleeper (limit 3.4). The drop is a big drop (mass 2); landing it on the log’s high end (the left end, x about 2.6 to 3.3) tips the log and the bead in the cradle is thrown up and across to the staghorn. One leaf each. Learn: a weight far from the middle pushes harder. 12 layouts met.

![plan of tip-the-log](design/img/tip-the-log.png)

* Sources: (1, 0.8) 1 drop of mass 2
* Sleepers: `staghorn` mouth (6.9, 4.4) half width 1, gentle limit 3.4, needs 0.5
* Fixed scenery: cradle log `log` at (4, 5.6), bead side R; wood `perch` (6, 5) to (8.4, 5)
* Tray: 1 leaf
* Stored solution 1 (1 piece): leaf (1.5, 4.5) turn 15. Result: drinks at 2.3 u/s, blooms at 3.1 s.
* Stored solution 2 (1 piece): leaf (1, 2) turn 60. Result: drinks at 2.3 u/s, blooms at 2.4 s.
* Exact data (machine form): `[[{"kind":"leaf","x":1.5,"y":4.5,"a":15}],[{"kind":"leaf","x":1,"y":2,"a":60}]]`
* Lines: invite "This big drop is heavy. Land it on the log’s high end."; success "The log tips. The bead flies up to the staghorn."; hint 1 "The high end of the log is on the left."; field note "Staghorn ferns grow on trunks and look like antlers."

#### 11. Heavy Enough (`heavy-enough`)

Chapter 4, difficulty 6. **The one new idea:** Two small drops join into one heavy drop that is enough. Wakes: Air plant (`air-plant`). Two small drops (mass 1 each) 0.5 s apart. One small drop does not tip the log; two that join into one do (every stored layout shows a tip, and `measure.mjs` runs the puzzle with a single drop to prove it). Moss makes the first wait for the second. Learn: two drops join. 82 layouts met.

![plan of heavy-enough](design/img/heavy-enough.png)

* Sources: (1, 0.8) 2 drops, gap 0.5
* Sleepers: `air-plant` mouth (6.9, 4.4) half width 1, gentle limit 3.4, needs 0.5
* Fixed scenery: cradle log `log` at (4, 5.6), bead side R; wood `perch` (6, 5) to (8.4, 5)
* Tray: 2 leaf, 1 moss
* Stored solution 1 (1 piece): leaf (1.5, 4.5) turn 30. Result: drinks at 2.3 u/s, blooms at 3.0 s.
* Stored solution 2 (2 pieces): leaf (1.5, 2) turn 15 ; moss (4.5, 4) turn -30. Result: drinks at 2.3 u/s, blooms at 6.0 s.
* Exact data (machine form): `[[{"kind":"leaf","x":1.5,"y":4.5,"a":30}],[{"kind":"leaf","x":1.5,"y":2,"a":15},{"kind":"moss","x":4.5,"y":4,"a":-30}]]`
* Lines: invite "Two small drops. Together they are heavy enough."; success "Two drops joined, and the log lifted the bead."; hint 1 "Let both drops reach the log together."; field note "Air plants drink rain and fog through their leaves."

#### 12. Throw Far (`throw-far`)

Chapter 4, difficulty 7. **The one new idea:** She places the log herself, so she chooses how far the throw reaches. Wakes: Slipper orchid (`slipper-orchid`). She places the log herself (the bead goes with it), so she chooses where the throw starts. A throw alone rises about 1.6 units and goes about 1.7 across, but the orchid is high and far (x 8.4, y 3.4) and tender (limit 3.6): the log must sit high, the big drop must fall on its high end, and a catching leaf carries the bead the rest of the way, softly. 18 layouts met.

![plan of throw-far](design/img/throw-far.png)

* Sources: (1.5, 0.8) 1 drop of mass 2
* Sleepers: `slipper-orchid` mouth (8.4, 3.4) half width 0.8, gentle limit 3.6, needs 0.5
* Fixed scenery: wood `perch` (7.4, 4) to (9.8, 4)
* Tray: 1 seesaw, 2 leaf
* Stored solution 1 (2 pieces): leaf (2, 1.5) turn 15 ; log (5.5, 4.5) bead side R. Result: drinks at 2.5 u/s, blooms at 3.6 s.
* Stored solution 2 (3 pieces): log (3, 2) bead side R ; leaf (6, 3) turn 15 ; leaf (6.5, 3.5) turn 0. Result: drinks at 2.6 u/s, blooms at 2.5 s.
* Exact data (machine form): `[[{"kind":"leaf","x":2,"y":1.5,"a":15},{"kind":"seesaw","x":5.5,"y":4.5,"rest":"R"}],[{"kind":"seesaw","x":3,"y":2,"rest":"R"},{"kind":"leaf","x":6,"y":3,"a":15},{"kind":"leaf","x":6.5,"y":3.5,"a":0}]]`
* Lines: invite "Place the log so its throw reaches the high orchid."; success "The bead lands in the slipper. Soft as a feather."; hint 1 "The bead flies about two steps to the right."; field note "A slipper orchid has a pouch shaped like a slipper."

#### 13. One Scoop at a Time (`one-scoop`)

Chapter 5, difficulty 7. **The one new idea:** A wheel lowers a drop softly, one scoop at a time. Wakes: Moth orchid (`moth-orchid`). The first wheel. The moth orchid is tender (limit 3.4 u/s) and a free fall arrives at 7; the wheel hands the drop on at 2.4 to 3.0 u/s. The wheel must sit with a scoop under the arriving drop (0.3 to 0.4 u off centre), not under an axle tip. Every stored layout uses the wheel. 8 layouts met.

![plan of one-scoop](design/img/one-scoop.png)

* Sources: (4.5, 0.8) 1 drop
* Sleepers: `moth-orchid` mouth (8.2, 6.8) half width 0.6, gentle limit 3.4
* Fixed scenery: wood `perch` (6.8, 7.1) to (9.6, 7.1)
* Tray: 1 wheel, 1 leaf
* Stored solution 1 (2 pieces): leaf (4.5, 1.5) turn 30 ; wheel (7, 6) spin R. Result: drinks at 2.5 u/s, blooms at 3.5 s.
* Stored solution 2 (2 pieces): wheel (5, 3) spin R ; leaf (6.5, 6.5) turn 15. Result: drinks at 3.2 u/s, blooms at 6.3 s.
* Exact data (machine form): `[[{"kind":"leaf","x":4.5,"y":1.5,"a":30},{"kind":"wheel","x":7,"y":6,"dir":"R"}],[{"kind":"wheel","x":5,"y":3,"dir":"R"},{"kind":"leaf","x":6.5,"y":6.5,"a":15}]]`
* Lines: invite "Let the wheel carry the drop down softly."; success "The moth orchid drinks, one scoop at a time."; hint 1 "Land the drop in a scoop, not on a tip."; field note "Moth orchids have flowers like pale moths."

#### 14. Up and Down (`up-and-down`)

Chapter 5, difficulty 8. **The one new idea:** The wheel can carry a heavy drop gently to the log; the log lifts the bead; a leaf catches it. Wakes: Maidenhair fern (`maidenhair`). The log is fixed. The wheel hangs under the dew leaf and carries the big drop gently onto the log’s high end (the stored layouts put it at the top left, x 1.5); the log tips and throws the bead; one leaf catches the bead and brings it to the tender maidenhair (limit 3.4). Two jobs, two tools. 6 layouts met.

![plan of up-and-down](design/img/up-and-down.png)

* Sources: (1, 0.8) 1 drop of mass 2
* Sleepers: `maidenhair` mouth (8.4, 6.8) half width 0.6, gentle limit 3.4, needs 0.5
* Fixed scenery: cradle log `log` at (4, 5.6), bead side R; wood `perch` (7.6, 7.1) to (9.6, 7.1)
* Tray: 1 leaf, 1 wheel
* Stored solution 1 (2 pieces): wheel (1.5, 2) spin R ; leaf (6.5, 6.5) turn 15. Result: drinks at 2.8 u/s, blooms at 7.3 s.
* Stored solution 2 (2 pieces): wheel (1.5, 3) spin R ; leaf (7, 6.5) turn 15. Result: drinks at 3.0 u/s, blooms at 7.5 s.
* Exact data (machine form): `[[{"kind":"wheel","x":1.5,"y":2,"dir":"R"},{"kind":"leaf","x":6.5,"y":6.5,"a":15}],[{"kind":"wheel","x":1.5,"y":3,"dir":"R"},{"kind":"leaf","x":7,"y":6.5,"a":15}]]`
* Lines: invite "A wheel can carry the heavy drop to the log."; success "The maidenhair shivers and drinks."; hint 1 "Hang the wheel under the dew leaf."; field note "Maidenhair ferns have thin, shiny black stems."

#### 15. The Great Kapok (`great-kapok`)

Chapter 5, difficulty 10. **The one new idea:** Everything together: join, carry, lift, lower, and two sleepers. Wakes: The Great Kapok (`great-kapok`). Two sources, two sleepers, one tray with exactly one leaf, one moss and one wheel, so every piece has a job. Left: a big drop must tip the log so the bead reaches the vanilla orchid (the leaf feeds the log). Right: two small drops (0.5 s apart) must arrive as one gulp of mass 2 at the great kapok, softly (limit 3.4): the wheel catches them high on the right so they join in a scoop, then the moss lets them down. It was built by hand from verified halves (blind search did not find it); 4 layouts are verified.

![plan of great-kapok](design/img/great-kapok.png)

* Sources: (1, 0.8) 1 drop of mass 2; (8, 0.8) 2 drops, gap 0.5, delay 0.3
* Sleepers: `vanilla` mouth (6.8, 4.4) half width 0.9, gentle limit 3.4, needs 0.5; `great-kapok` mouth (8.8, 7.3) half width 0.6, gentle limit 3.2, one gulp of at least 2
* Fixed scenery: cradle log `log` at (4, 5.6), bead side R; wood `perch` (6, 5) to (7.6, 5)
* Tray: 1 leaf, 1 moss, 1 wheel
* Stored solution 1 (3 pieces): wheel (7.5, 2.5) spin R ; leaf (1.5, 4.5) turn 15 ; moss (8, 6.5) turn 30. Result: drinks at 2.3 u/s, blooms, drinks at 2.7 u/s, blooms at 4.2 s.
* Stored solution 2 (3 pieces): wheel (7.5, 2.5) spin R ; leaf (1, 3) turn 45 ; moss (8, 6.5) turn 30. Result: drinks at 2.3 u/s, blooms, drinks at 2.7 u/s, blooms at 4.2 s.
* Exact data (machine form): `[[{"kind":"wheel","x":7.5,"y":2.5,"dir":"R"},{"kind":"leaf","x":1.5,"y":4.5,"a":15},{"kind":"moss","x":8,"y":6.5,"a":30}],[{"kind":"wheel","x":7.5,"y":2.5,"dir":"R"},{"kind":"leaf","x":1,"y":3,"a":45},{"kind":"moss","x":8,"y":6.5,"a":30}]]`
* Lines: invite "The oldest seed needs one big gulp."; success "The kapok drinks. A vanilla orchid opens above."; hint 1 "Two small drops must join before they reach it."; field note "A kapok can grow taller than ten stories."

## 5. What she builds, and free play

### 5.1 The Forest (the thing that grows)

The **Forest** is the forest floor of the story, one illustration she can visit at any time (title button **Forest**, success scene **Forest**, rest scenes). It starts as the dry cracked floor of the prologue, with seventeen empty hollows. Every sleeper she wakes blooms there **for ever** at its own place, with a visitor, and a small ambient life (a leaf sway, a ladybird crossing). The forest is the progress display: there are no numbers, stars or ticks anywhere.

* One scene, no scrolling, composed for both orientations (anchors below, in normalised frames: landscape 100 x 75, portrait 75 x 100; a sleeper's size class is its height as a share of the frame height).
* Time of day in the Forest is **late morning**, soft, with the light shafts of chapter 2. After the ending it rains softly (a rain layer: 60 thin streaks, plus rings on the foliage), until she chooses *calm* in the sound toggle.
* Tap a bloomed plant: a card slides in with its name (Grandstander), its true note (Andika), a speaker icon (hear it) and, if it still has a curled tip, **Give it a gentle drop** (opens that puzzle). Tap a hollow that is not yet woken: Pip hops to it and the narrator says "Not woken yet." Never a lock icon, never a count, never "locked". The hollows are shown only as dry cracks with a small dark seed.
* **Chapter shortcuts** are not needed: the Forest has a **Puzzles** leaf button (84 px) which opens the **Pick a puzzle** screen: only puzzles she has already met (done ones and the one she is on) are drawn, each as a small picture of its sleeper in a round leaf frame (no numbers, no ticks, no ghosts of what comes next). Tap one to play it again, any time.

| # | Sleeper (id) | Landscape anchor x, y, size | Portrait anchor x, y, size | Visitor |
|---|---|---|---|---|
| 1 | `heliconia` | 14, 60, 0.20 | 16, 80, 0.14 | ladybird |
| 2 | `fern` | 30, 64, 0.17 | 38, 84, 0.12 | snail |
| 3 | `calathea` | 46, 62, 0.18 | 60, 78, 0.13 | bee |
| 4 | `ginger` | 61, 60, 0.20 | 22, 66, 0.15 | hummingbird (small) |
| 5 | `fiddlehead` | 76, 66, 0.14 | 46, 70, 0.10 | beetle |
| 6 | `nest-fern` | 90, 56, 0.20 | 64, 62, 0.14 | tree ant |
| 7 | `cecropia` | 78, 30, 0.30 | 60, 44, 0.20 | sloth far away |
| 8 | `passionflower` | 22, 30, 0.28 | 14, 48, 0.20 | blue morpho |
| 9 | `bromeliad` | 30, 47, 0.16 | 34, 58, 0.11 | tiny frog (poison dart, blue) |
| 10 | `orchid` | 44, 41, 0.14 | 48, 52, 0.10 | moth |
| 11 | `staghorn` | 88, 40, 0.20 | 68, 50, 0.14 | gecko |
| 12 | `air-plant` | 12, 41, 0.12 | 10, 60, 0.09 | firefly |
| 13 | `slipper-orchid` | 66, 46, 0.14 | 50, 60, 0.10 | bee |
| 14 | `moth-orchid` | 54, 50, 0.13 | 28, 50, 0.09 | moth |
| 15 | `maidenhair` | 6, 54, 0.12 | 8, 72, 0.09 | snail |
| 16 | `vanilla` | 60, 24, 0.22 | 50, 34, 0.15 | hummingbird |
| 17 | `great-kapok` | 50, 14, 0.50 | 38, 22, 0.30 | toucan |

(The anchors are the foot of each plant; plants draw upward from it. Back-to-front draw order is by `y`.)

### 5.2 Free play: the Canopy

Available from the very start (title button **Free play**, leaf-fan icon) and from every rest scene. It is the same board and the same physics with no goal.

* The basket holds every piece in generous numbers: leaf 8, long leaf 4, moss 4, springy leaf 4, dew cup 4, cradle log 2, wheel 2, plus **Dew leaf** (up to 3) and **Seedling** (up to 3).
* A **Dew leaf** is placed anywhere above `y = 3.5`; its panel offers beads **1, 2 or 3** and **small or big drop** (mass 1 or 2). **Let it fall** releases all dew leaves together.
* A **Seedling** is placed anywhere on the board: its panel offers **gentle** (limit 3.4) or **any** (no limit). It blooms with the same animation when it drinks; this counts for nothing.
* **Guess** is available as a button: it lays the five stones.
* **Three canopies are kept** (three round leaf slots at the top, 84 px each, with a small live thumbnail of what is in them). She picks a slot; the layout is saved at every change. **Clear** (picture of an empty leaf) asks once with a picture and voice before it empties the slot.
* Each saved canopy is also hung as a small leaf-thumbnail in the Forest (the canopy above the bloom), so her own inventions are visited like her puzzles.

### 5.3 What counts as meaningful progress (autosave points)

Autosave (section 8) happens after: every piece placed, moved, turned, swapped or picked up; every run's end; every bloom; every chapter reached; every setting change; every free-play change. Writes are debounced to at most one per 250 ms and also flushed on `pagehide` and `visibilitychange`.

## 6. Art specification

Style (from the brief, followed exactly): **lush rainforest macro world, luminous 2.5D**: emerald, lime and deep teal leaves with light through them, wet highlights, a refractive glass-like dewdrop, orchids, tree frogs, soft bokeh and light shafts. Everything is drawn in code on canvas 2D (no images, no external requests). A throwaway prototype of recipes 6.2 to 6.5 was rendered in Chrome and WebKit while writing this section (`ctx.filter` does not exist in WebKit, so it is **never used**; every blur below is the down-and-up-scale blur). The prototype looked right in both; the pitfalls it found are written into the recipes.

### 6.1 Type, palette, tokens

**Fonts** (two families, Latin subset only, from `@fontsource` 5.3.1 with `npm pack`; copy the woff2 to `public/fonts/`, keep licences as `public/fonts/OFL-grandstander.txt` and `OFL-andika.txt`, **delete `fredoka-700.woff2` and `OFL.txt`**, and in `public/sw.js` `REQUIRED` replace the Fredoka path by the three below; every path must exist in `dist`):

| Use | Family | Files (inside the packed `package/files/`) | Copy to |
|---|---|---|---|
| Display: title, chapter signs, plant names, big labels | **Grandstander** 800 | `grandstander-latin-800-normal.woff2` | `public/fonts/grandstander-800.woff2` |
| Reading text (lines, notes, grown-ups), body 400 and bold 700 | **Andika** | `andika-latin-400-normal.woff2`, `andika-latin-700-normal.woff2` | `public/fonts/andika-400.woff2`, `andika-700.woff2` |

`@font-face` with `font-display: swap` in `game.css`; preload the 800 and the 400 in `index.html`. Sizes: lines 26 px (landscape and portrait), 22 px on phones, button words 20 px 800, plant names 34 px 800, title 128 px.

**Palette** (hex; the whole game is built from these; each scene tints them by its hour, 6.3):

| Role | Hex |
|---|---|
| Abyss teal (shadows, vignette) | `#06242A`, `#0A3B3A` |
| Deep leaf | `#0C4B3E`, `#10503A` |
| Emerald | `#12805A`, `#1B8F5E`, `#1FA56B` |
| Lime light (lit leaf edge) | `#7DCB52`, `#A8DB58`, `#C2EC6A`, `#D8F27A` |
| Rim light, wet highlight | `#EAFB9A`, `#FFFFFF` |
| Sun gold | `#FFE9A0`, `#FFD26A` |
| Mist | `#EAFFF0`, `#FBE3D8` (dawn) |
| Wood | `#8B5E3C`, `#5A3A24`, `#3E2616` |
| Moss | `#6FA032`, `#A9D14C` |
| Stone | `#7A8A8C`, `#4C5C5E` |
| Soil | `#3B2A1E`, `#5A3F2B` |
| Water body, rim, spark | `rgba(120,230,230,.18)`, `#BFF3EE`, `#FFFFE0` |
| Orchid magenta, petal white, ginger red, heliconia orange, bromeliad red | `#C23B8E`, `#FFF6EC`, `#E23B3B`, `#FF7A2B`, `#D6342C` |
| Pip: back, belly, flank, toes, eye | `#4DC24A`, `#F6EFB0`, `#5F7FE0`, `#FF7F1F`, `#E3122C` |
| Audrey: hair `CAST.audrey.hair`, skin `SKIN`, shirt, dungarees, boots, satchel | `#E2BD5F`, `#F2D0B1`, `#F6C443`, `#42719F`, `#D93A33`, `#C9A44C` |
| Warm UI glow, focus ring | `#FFF2A8` |
| Text on dark | `#F5FFE6`, shadow `#06362B` |

**Hours** (sky top > mid > floor; mist; shaft colour and angle):

| Hour | Sky top > mid > floor | Mist | Shafts |
|---|---|---|---|
| Dawn (ch 1) | `#F6C9B8` > `#9CC9B4` > `#1B5546` | `#FBE3D8` .30 | `#FFD9B0` .18, low, from the left (skew -0.7) |
| Morning (ch 2) | `#CFF0D2` > `#6FC48F` > `#0F5A47` | `#EAFFF0` .28 | `#FFF2A8` .28, steep (skew -0.38) |
| Noon (ch 3) | `#E9FBFF` > `#9FE3C0` > `#0F6A4E` | `#FFFFFF` .06 | `#FFFFFF` .35, hard, near vertical (skew -0.12) |
| Afternoon (ch 4) | `#FFE2A0` > `#C9C75A` > `#3F4A1E` | `#FFE6B0` .26 | `#FFC468` .30, low, from the right (skew +0.7); floating pollen |
| Dusk to night (ch 5) | puzzle 13 `#5A3F86` > `#2E5A6E` > `#06242A`; puzzle 14 `#2C2A63` > `#1A4560` > `#05202A`; puzzle 15 `#0B1830` > `#0F3A4A` > `#041A1E` | `#9FC8FF` .08 | moon `#9FC8FF` .12; **fireflies** `#F3FF8A` |

### 6.2 Rendering technique: layers

Five canvases stacked in one `.stage` (all `position:absolute`, `pointer-events:none` except the input layer), sized to the viewport times `min(devicePixelRatio, 2)`:

1. **`bgCanvas`** (static, drawn once per scene and orientation, and on resize): sky, three leaf-silhouette depth layers, mist, shafts, bokeh, vignette, grain. Kept also as an offscreen bitmap `bgBitmap`, used by the dewdrop refraction.
2. **`boardCanvas`** (static per puzzle and orientation, redrawn when fixed scenery changes only): fixed scenery (branches, stones, ledges, perches, the dew leaves, the sleepers' mouths, the soil strip, roots), drawn with the recipes below at the board scale `u`.
3. **`pieceCanvas`** (redrawn on any change of placed pieces, selection or hint ghost; piece **sprites** cached per `kind` and turn in offscreen canvases, drawn with `drawImage`): placed pieces, selection ring, ghost, hint ring, stones row.
4. **`liveCanvas`** (every frame while anything moves, otherwise idle): drops, beads, spray, the moving log plank and wheel, bloom effects, firefly, particles (pollen, mist wisps, dust), and the characters (drawn live; they breathe).
5. **`fgCanvas`** (static bitmap drawn once, moved by CSS `transform: translate3d` for sway, 1 to 2 px, 8 s sine, off under reduced motion): blurred near leaves at the screen corners.

The DOM (buttons, speech leaf, panels) sits above in `.ui`. Colour is never the only cue: buttons carry icons and words; the sleeper's mouth is a shape; a splash is a shape (spray + curl).

**Recipes** (all run in `art/`, one function per recipe, pure canvas):

**6.2.1 Down-and-up blur (WebKit safe, no `ctx.filter`).** `blurred(draw, w, h, k)`: make a canvas of size `w/k x h/k`, `scale(1/k, 1/k)`, run `draw`, then return it. To use it: draw it back scaled up by `k` with `imageSmoothingEnabled = true`, `imageSmoothingQuality = 'high'`. Never use `k > 6` in one step; for `k` of 8 or more, upscale in two steps of `sqrt(k)` through an intermediate canvas. (The prototype showed stair steps at a single `k = 4` on hard silhouettes; the progressive step removes them.)

**6.2.2 Leaf silhouette** `leafPath(len, wid)`: start at `(-len/2, 0)`, then `bezierCurveTo(-0.25 len, -0.62 wid, 0.22 len, -0.58 wid, 0.5 len, 0)` and back with `bezierCurveTo(0.2 len, 0.5 wid, -0.25 len, 0.55 wid, -0.5 len, 0)`. Variants: *drip tip* (pointed, the last 12 per cent narrows to a thin tail: used on fixed leaves), *round* (tropical broad leaf, `wid = 0.7 len`).

**6.2.3 Lit leaf** (the main look). In order, on a translated and rotated canvas:
1. Fill `leafPath` with a gradient across the width: `deep` at the shaded edge, `mid` at 50 per cent, `lit` at the lit edge (the three colours from the palette per leaf: shadow `#0C4B3E`, mid `#1B8F5E`, lit `#7DCB52`; vary per leaf within the lime and teal families). `shadowColor rgba(0,30,25,.45)`, `shadowBlur 18`, `shadowOffsetY 10` for depth.
2. Clip to the path. **Light through the leaf**: composite `lighter`, a radial gradient `rgba(220,255,110,.38)` to 0 at 0.6 len, centred 0.2 len toward the light (the hour's shaft side), at 0.25 wid above the midrib.
3. **Veins**: midrib, a quadratic curve, `rgba(225,255,150,.55)`, 2.2 px; eight to ten secondary veins per side, 1.1 px, `rgba(225,255,150,.32)`, each a quadratic curve leaving the midrib forward at about 35 degrees.
4. **Wet highlight**: a long thin ellipse (0.11 len by 0.03 wid, rotated -0.12) `rgba(255,255,255,.5)`, `shadowBlur 6` white; one or two per leaf, along the midrib on the lit side.
5. **Grain**: overlay a 128 x 128 noise tile (generated once from a seeded LCG, grey 128 +- 45) with `globalCompositeOperation 'overlay'`, alpha 0.10.
6. Unclip; stroke the path `rgba(0,40,30,.55)`, 2 px. Serration on the dark side: 6 tiny notches per 100 px.

**6.2.3b Edge wobble (the brush).** So that nothing looks like clip art, every path (leaves, petals, bark bars, stone slabs) is built from points displaced by seeded noise: amplitude 0.6 per cent of the longest side (never more than 2.5 px), correlated over 24 px, and the outline stroke width varies 1.5 to 2.6 px along the path (thicker on the shaded side). Veins get a random 10 per cent wobble in angle. This gives a hand-painted edge without textures.

**6.2.4 Depth layers** (background). From far to near: `layer(26 leaves, y 40..420, len 160..320, colours #7FC79A #6DBB8E #8AD0A0, k 6, alpha .9)`, then `layer(22, y 120..520, 150..300, #3E9A74 #2F8B69 #52AE7C, k 4, alpha .85)`, then the **mist band** (horizontal linear gradient from 42 to 72 per cent of the height, hour mist colour at its alpha in the middle), then `layer(16, y 180..640, 200..380, #1F7A5A #176B50 #2A8C63, k 3, alpha .9)`. Silhouette leaves are random from a seeded LCG with the scene id as seed (so a scene looks the same every visit). Colours are re-tinted by the hour (multiply by the hour's floor colour at 25 per cent).

**6.2.5 Light shafts.** Four per scene. Each: an offscreen strip `2w` wide (`w` 60 to 110 px), filled with a vertical gradient (hour shaft colour at its alpha at the top, 0.25 of that at 60 per cent, 0 at 90 per cent), then `destination-in` with a horizontal gradient (0, 1, 0), drawn with a skew transform (the hour's skew) and composite `lighter`. Position `x0 = 140 + i * 230 + random 0..40`. Shafts drift 14 px over 30 s (live layer, `lighter`, alpha breathes +-15 per cent) unless reduced motion.

**6.2.6 Bokeh.** 22 to 28 soft discs per scene, radius 8 to 38 px, radial gradient `rgba(255,245,170,.10)` to `.22` at 85 per cent radius to 0, composite `lighter`; a few (4) are hexagon-ish. At night they become the fireflies' glow.

**6.2.7 Vignette and grain.** Radial vignette from 35 per cent of the height (clear) to 85 per cent (`rgba(0,20,18,.55)`); then a final grain `overlay` alpha 0.06.

**6.2.8 Branch and moss.** Branch: rounded bar `roundRect(len x 0.2u)` with a vertical gradient `#8B5E3C` to `#3E2616`, shadow (blur 14, offsetY 8), plus 14 bark ticks per unit (1 px, `rgba(0,0,0,.25)`). Moss: 260 discs per 440 px (radius 2 to 6 px, colours `rgb(100..170, 160..220, 40..80)` alpha .85) on the upper edge, a few lime sprigs; a drop's contact line is the top of the moss. The `moss` piece uses this on its upper edge; scenery wood has none.

**6.2.9 Stone.** Rounded irregular slab, gradient `#7A8A8C` to `#4C5C5E`, lit top lip, three lichen blotches (`#A9D14C` alpha .5).

### 6.3 The dewdrop (the hero object)

**Scale rule (tested on a real-scale mock-up).** At 1024x768 a board unit is 65.6 px, so a mass 1 drop of physical radius 0.15 would be a 10 px circle: too small to love and to read. Therefore **drops are drawn at 1.45 times their physical radius** (0.22 u: 14 px at 1024 wide, 22 px at 1366, 8 px on a phone) and **every surface is drawn 0.05 u below its collision line** (the line is the top of the art) so the larger drop still rests on it. Slides are drawn at least 0.2 u thick, moss branches 0.22 u, stones and ledges 0.25 u. The sleepers' cups are drawn at least 1.4 times their mouth width so the plant is bigger than its target. Under 12 px visual radius (phones) skip the refraction and use the plain tint.

**Calm plate.** The depth layers behind the board are busy; at real scale they fought with the pieces. Behind the board rectangle draw a soft **plate**: the background bitmap blurred again by 8 (`blurred(..., 8)`), at 60 per cent alpha, under a 35 per cent veil of the hour's floor colour, with a feathered edge of 0.6 u (a radial-gradient mask). The pieces, drops and sleepers are painted on it, the lush world continues all around it.

Drawn in `liveCanvas` per drop. Radius in px = `r_units * 1.45 * u`. Order, on a translated canvas and a scale `(sx, sy)` along the velocity direction (squash and stretch):

* `stretch = clamp(1 + 0.14 * speed, 1, 1.9)`; `sx = stretch`, `sy = 1 / sqrt(stretch)` along the velocity; at rest `1, 1`; on a hit a 90 ms squash `0.8, 1.2` across the surface normal.
* Clip a circle. **Refraction**: draw `bgBitmap` of the region around the drop, **flipped vertically**, magnified 1.6x (source rect `px - 1.6r, py - 1.6r, 3.2r, 3.2r`) into the disc. (The prototype showed this reads as glass at 14 px radius and above, which is why the drawn radius is 1.45 times the physical one.)
* Over it: radial gradient from `rgba(255,255,255,.05)` (centre offset -0.2r,-0.3r) through `rgba(120,230,230,.18)` at 80 per cent to `rgba(10,60,70,.55)` at the rim.
* **Caustic**: composite `lighter`, a radial gradient `rgba(255,255,220,.85)` to 0, centre `(0.15r, 0.55r)`, radius 0.55r.
* Unclip. **Rim**: stroke the circle at 0.97r, `rgba(205,250,245,.9)`, width `max(1.5, 0.07r)`.
* **Specular**: white ellipse `(-0.35r, -0.4r)`, radii `0.28r, 0.14r`, rotated -0.7; a tiny second dot at `(0.4r, 0.2r)` radius `0.06r`.
* A **trail** when speed > 2.4 u/s: the last 6 positions as fading discs (alpha 0.25 down to 0) in `#BFF3EE`.
* Bead on a dew leaf (before release): same drawing at 1.0 to 1.15 scale (swell), hanging with a thin neck of 0.35 of its radius to the leaf tip; on release the neck stretches for 180 ms then snaps.
* Mass 2 draws with two caustic cores; merged drops wobble: scale oscillates `1 + 0.12 sin(24 t) e^(-6 t)` for 0.5 s.

### 6.4 Characters

Drawn as vector parts on canvas in a local box of 100 units, at 1.4x the board scale in landscape (about 150 px tall) and 1.1x in portrait. Each has a **state machine** with a 280 ms eased blend between states, and a secondary-motion layer.

**Pip** (red-eyed tree frog), local 100 wide x 80 tall, origin at his feet. Parts: body (squat ellipse 62 x 44, gradient `#7BE04F` top to `#4DC24A`), belly (cream ellipse `#F6EFB0` under the chin), head (ellipse 46 x 34 overlapping, wide mouth line), two **huge eyes** on top (circles r 11, red `#E3122C` with a vertical slit pupil `#0A0A0A` and a white highlight), flank stripes (blue `#5F7FE0` bars with cream edge, 4), four legs with toe pads (orange `#FF7F1F` discs r 4.5 at the ends of 3 toes), a throat sac that pulses. States:
* `idle`: breathing (throat sac scale 1 to 1.12, 2.4 s), blink every 3 to 6 s (eyelid lime `#7BE04F` slides down 120 ms), tiny weight shift.
* `glad`: crouch 80 ms, jump 24 px up (ease out, 360 ms), land with a squash 0.9, eyes wide (r 13), throat full; croak "kree" (sound spec).
* `thinking`: head tilt 12 degrees, one front toe tapping the chin, eyes looking up-left, three small beads float up from his head (a thought).
* `asleep` (prologue panel 1 only, the title's first idle): eyes shut (lime lids, no red visible), legs tucked.
* `pointing`: front leg extended 40 units toward the target, toe pad glow `#FFF2A8`, mouth slightly open; used by the hint ladder.
* `hop` (the quiet 25-second hop): one 14 px hop, no sound.

**Audrey**, local 60 wide x 100 tall, origin at her feet; a child of about five, so a big head (face about 40 wide) on a short body with short limbs (arms 11 + 10.5, legs 9.6 + 9.6 plus boot). Hair `CAST.audrey.hair` in a **ponytail** (a curved teardrop swinging with 2nd-order lag: spring k 40, damping 6, driven by body motion) held by a coral tie, skin `SKIN`. Clothes (binding, BIBLE "Clothes and faces"): a long-sleeved yellow shirt `#F6C443` with ribbed cuffs, sturdy full-length denim dungarees `#42719F` (bib with a stitched patch pocket, brass buttons, knee patches, turned-up cuffs), red rubber boots `#D93A33` with a pale rim and a wet gloss, a straw sun hat (only its brim shows behind her shoulders), grass satchel `#C9A44C` with cross-hatching. Never a leaf costume, bare midriff, bare thigh or short skirt. Face: a round, full-cheeked child's face, a short neck, round brown eyes with a white spark and no lash wings or liner, soft short brows, a tiny nose, faint freckles and cheek warmth, a small natural smile drawn as a line (open smile: a dark mouth with a hint of teeth, no lip colour). Hands: a round palm, four short tapering fingers and a thumb. States: `idle` (sway 1.5 px, blink, ponytail drift), `glad` (both arms up, hop 14 px, smile wide), `thinking` (hand to chin, eyes up, head tilt), `placing` (arm out toward the last piece, eyes follow the finger), `carrying` (holds a leaf over her head like an umbrella on a long stalk: the title and the rain ending), `listening` (hand cupped to ear: used in the ending). Eyes follow the last touch point within a 4 px radius (not under reduced motion).

Reactions: a bloom triggers both `glad`; a splash triggers Audrey `thinking` and Pip `thinking`; a hint triggers Pip `pointing`; Home leaves them as they are.

**Sleepers.** Each of the 17 sleepers has two drawings: `sleeping` (small, drooped, dull tint: saturation 55 per cent, brightness 80) and `awake` (full colour, upright, flower open, a gentle sway 1.5 degrees at 0.3 Hz). The **mouth** is the flower cup at the top of the sleeper, `2w` wide, which is exactly where the drop must arrive. Plants and their flowers:

| id | Awake drawing (palette) |
|---|---|
| heliconia | two paddle leaves, a hanging orange-red bract chain `#FF7A2B` with yellow tips (lobster claw) |
| fern | one fan of 9 fronds, each a spine with 14 leaflet pairs, `#2AA05F` |
| calathea | three oval leaves with pink veins, `#1FA56B`, `#C23B8E` stripes |
| ginger | a red cone flower `#E23B3B` on a stem with ruffled petals |
| fiddlehead | a spiral crozier `#7DCB52` uncurling to a frond |
| nest-fern | a rosette of broad wavy leaves `#3E9A74`, brown heart |
| cecropia | a palm of 7 lobed leaves like a hand, silver underside `#CFE8DD` |
| passionflower | a blue-violet flower `#6A6BE0` with white and purple filaments and a green crown |
| bromeliad | a red-orange rosette `#D6342C` with a bright pool of water in the heart |
| orchid | a white moth-like flower `#FFF6EC` with a magenta throat |
| staghorn | antler-shaped fronds `#3E9A74` on a bark plaque |
| air-plant | a silver-green spiky tuft `#A8C8B0` with a violet flower spike |
| slipper-orchid | a pouch flower `#C23B8E` with a striped back sepal |
| moth-orchid | a spray of five white moths `#FFFFFF` on an arched stem, yellow centres |
| maidenhair | a fan of tiny fan-shaped leaflets on black wire stems `#1A1A1A` |
| vanilla | pale yellow-green orchid flowers `#E8F2A0` on a climbing vine |
| great-kapok | the great kapok: it is a **seedling** until it drinks and a **tree** afterwards. Sleeping: a thin bud on a stem with two leaves. Awake (in a puzzle): a buttressed trunk of ridged bark with pale spines, moss at the foot, a bromeliad and a fern, lit from the right, with a ring of 12 pink-white blossoms `#F7D6E0` round its top; it is drawn behind the other plants. In the Forest it is the pale trunk drawn by `kapokTree` |

Awake drawings are built with the lit-leaf recipe (6.2.3) for leaves and the same gradient-plus-vein recipe for petals (petal fill `lit` to `deep`, a lighter midline).

**Visitors** (ladybird, snail, bee, hummingbird, beetle, ant, sloth, blue morpho, tiny blue frog, moth, gecko, firefly, toucan): 20 to 40 px sprites with a two-pose loop (wing flap 8 Hz for the bee and hummingbird, snail antennae, morpho wings 2 Hz in `#2E6BE0` with a darker rim), each drawn from 6 to 12 primitives; they wander within 40 px of the plant.

### 6.5 Scenes and compositions

Reference frames: landscape 1024 x 768 and portrait 768 x 1024. Coordinates below are percent of width, percent of height. Every scene has a foreground (`fgCanvas` leaves at the corners and bottom), a middle ground (the board and the plants), a background (depth layers), a light source (the hour's shafts, with the source off-screen) and atmosphere (mist, pollen, fireflies). No area larger than 12 per cent of the screen is a flat colour.

**Title** (landscape). A dawn clearing seen from a low branch. Background: dawn depth layers, a huge kapok trunk at the right edge (x 78 to 100), mist at the horizon, the first shaft crossing the sign. Middle: a **hanging leaf sign** centre-left (x 8 to 58, y 8 to 38) woven with vines and bromeliads, the words **Dewdrop Run** lettered on it in Grandstander 800 (two lines: "Dewdrop" 128 px, "Run" 96 px), letters `#FFF7C8` with a `#0A3B3A` 6 px outline and a lime inner glow; from the sign's bottom tip a dewdrop swells and falls into a broad leaf (x 28 to 52, y 56 to 66) every 6 s, rippling it; Pip sleeps (eyes shut) on that leaf's left; Audrey stands on a branch at left (x 6 to 18, y 56 to 86), tiny, holding a leaf umbrella, `idle`; the sign does not cover her or Pip; nothing covers the sun focal point (top right, x 80, y 10: a gold glow). Foreground: near leaf silhouettes at both bottom corners. **Buttons** (leaf pods, 84 tall, centred on the right half): with a save: **Continue** (primary, 128 wide, 112 tall, shows a small picture of the current sleeper + the words "Continue" and, under it in Andika 20, its chapter name), then **New game**, **Free play**, **Forest**; without a save: **Begin** (primary) then **Free play**. Corner buttons 84: **Home** (top-left), **Sound** (top-right), **Grown-ups** (bottom-right, a small leaf pod with an "i" and the word, 84 px; one plain tap opens the note, there is nothing in it to protect).
*Portrait*: sign top (x 6 to 94, y 4 to 30) with the two lines kept: "Dewdrop" 112 px and "Run" 84 px, stacked and centred; the drop-and-leaf at x 30 to 70, y 34 to 42; Audrey bottom-left (x 4 to 24, y 70 to 94), Pip bottom-centre, buttons stacked in a column at x 28 to 96, y 48 to 92 with the kapok trunk at the right edge.

**Prologue panels** (5, full-bleed illustrations, text in the speech leaf at the bottom, tap anywhere to continue, **Skip** bottom-right 84 px): (1) a dry floor, wide, cracked soil `#5A3F2B` with fine cracks, drooping seedling stubs, pale hazy sky; (2) a huge leaf in close-up with Audrey tiny on its edge, a ladybird as big as her head; (3) Pip close, one eye open (red), the other shut; (4) a dew leaf close-up, a bead growing with a window of the forest inverted inside it; (5) the drop falls, a seedling lifts. Each panel is composed with a clear focal point at the rule of thirds and a different hour (panel 1 grey dawn, 4 golden).

**Play scene** (per chapter, landscape and portrait). Background = the chapter hour's depth layers (6.2.4), the **board** area is lighter and calmer (the shafts pass behind it; the depth leaves behind it are painted at 70 per cent contrast so pieces and drops read), the **soil strip** at `y = 7.7` is a dark loam band with roots and a few pebbles, 0.3 board units tall plus the root strip below it (to the board's lower edge and beyond to the screen edge in portrait). Fixed scenery uses the recipes: branches (6.2.8), stones, a trunk is a thick wood bar with bark and a lichen patch, ledges are stone slabs with grass lips, the dew leaf is a drooping leaf with a pointed tip entering from the top edge (a bead hangs from the tip at the source `x, y`), the sleeper sits on the soil or its perch with the flower-cup mouth upturned. Characters: landscape: Audrey and Pip stand on a foreground branch inside the left column (x 1 to 15, y 56 to 90); portrait: at the bottom corners. Chapter flavours: **1** tree-fern fronds in the background (silhouettes are bipinnate fronds), pink mist; **2** the bank: a diagonal mossy bank crossing the lower background, a thin trickle with a glint, ferns; **3** open sky glimpse at the top (pale cyan, 20 per cent of the height), tall heliconias at the sides, bees; **4** a huge fallen log in the background (horizontal, x 0 to 100, y 60 to 75, bark, shelf fungi), amber pollen; **5** the kapok's pale buttressed trunk and roots fill the right third, bromeliads on the branches, the moon at the top, fireflies.

**Portrait deltas for the other scenes.** *Prologue*: the same pictures cropped to 3:4 around their focal point, the speech leaf at the top, **Skip** bottom-right. *Resting scene*: the Forest portrait composition, buttons stacked in a column at the bottom, Audrey and Pip bottom-centre. *Pick a puzzle*: 4 columns, frames 96 px. *New game confirm*: Pip and Audrey in the lower half, the speech leaf on top, the two buttons side by side at the bottom. *Grown-ups note*: one column of text 640 px wide, scrolling is not allowed, so the note is split into **three pages** (teaches / ask and try / how it works and credits) with **Back** and **More** buttons (84 px) and three dots; landscape shows it as two pages.

**Chapter sign.** At the first moment of a chapter, a leaf sign (like the title's, 60 per cent size) hangs in front of the board for 3 s or until the first touch, then lifts (ease in, 500 ms): chapter number, title in Grandstander, the hour as a small picture (sun on horizon, sun, high sun, low sun, moon).

**Success scene.** Over the play scene, no new scene: the sleeper blooms in place, a golden ring expands, the visitor flutters in, the two characters are `glad`, the species card (a leaf banner, x 24 to 76, y 4 to 18) shows the name, and the three buttons (**Next**, **Again**, **Forest**, 96 px leaf pods side by side, equal weight) rise at the bottom centre (landscape: in the right column replacing the basket).

**Resting scene (chapter end).** The Forest scene (below) in the hour of the finished chapter, the chapter's close line in the speech leaf, the three equal buttons (**Stay and look** with an eye, **Next chapter** with an arrow, **Free play** with a leaf fan), 112 px each, arranged in a row at the bottom centre (landscape) or stacked at the bottom (portrait). Audrey and Pip sit side by side in the foreground looking at the forest.

**Forest.** Landscape: back wall of canopy at the top 35 per cent (depth layers + the great kapok trunk in the middle, its crown reaching off the top), a mid band of branches with the epiphytes, a front band of forest floor with the ground plants, a trickle crossing diagonally at the bottom right; Audrey and Pip bottom-left on a root. Portrait: same bands stacked, a longer canopy, Audrey and Pip bottom-centre. Plants as in section 5.1; hollows are dry cracks with a dark seed.

**Free play.** The play scene in the *morning* hour, no chapter sign, its own picture (a canopy trunk at the left, a limb reaching over the board with an orchid, a bromeliad, an air plant and a staghorn on it), dashed rings that show where a dew leaf and a seedling go while the canopy is empty, the three canopy slots and Clear in the speech band (64 px, landscape) or the top row (72 px, portrait), the basket of 9 tile types along the bottom band (landscape) or in two rows (portrait). An empty slot shows a sprout and its number; a kept one shows a miniature of its leaves.

**Pick a puzzle.** The Forest scene blurred behind (the down-and-up blur, k 5), round leaf frames in a grid (5 columns landscape, 4 columns portrait), each 96 px, each showing its sleeper awake in colour; only visited puzzles are drawn; the one she is on is the largest (112) with a soft ring.

**New game confirm.** A dry-again forest (desaturated 50 per cent), Pip with a worried face (`thinking` pose, eyebrow ridges), Audrey holding her leaf; the speech leaf holds the line; two 112 px equal buttons.

**Grown-ups note.** A calm full-bleed parchment-green panel (the Forest scene blurred, `rgba(6,36,34,.82)` overlay, text in Andika 22 on it), long text (section 6.8). Close button 84 px, top-right; Home top-left.

### 6.6 Buttons, frames, the basket, the speech leaf

All controls are **leaf pods**, never a cream rounded rectangle:
* Shape: a rounded leaf, i.e. a rectangle whose top-left and bottom-right corners are pulled to a soft point (radius 40 % on those two corners, 14 % on the others), width and height at least 84 (primary 112; a 64 minimum is never used for main actions). Drawn by CSS `border-radius: 40% 14% 40% 14%` plus an inline SVG midrib line.
* Fill: linear gradient (`#2FBF7A` to `#0F7A55`), inner highlight along the top-left edge `#D9FF9E` at 70 per cent, a 3 px rim `#D9FF9E` at 45 per cent, drop shadow `0 8px 14px rgba(0,30,25,.45)`, and a small wet highlight ellipse in the top-left. Icon in `#F5FFE6` (stroke 5, round caps), word beneath in Grandstander 800 20 px `#F5FFE6` with shadow `#06362B`.
* States: **hover/focus** the rim becomes `#FFF2A8` 4 px; **press** scale 0.94, shadow shortens, a ring ripple at the finger; **disabled** desaturate to 40 per cent, no pointer; **selected** (a toggle) the pod is lime `#A8DB58` with a dark icon.
* Icons (all drawn inline SVG, 6 viewBox units of padding): Home (a hollow-tree door), Hint (a lantern), Undo (a curled arrow), Let it fall (a drop with a tail), Again (two arcs), Next (a leaf pointing right), Forest (a seedling), Puzzles (three round leaves), Skip (two chevrons), Sound (a speaker with leaf waves), Pick up (a hand and a leaf), Turn left, Turn right (arc arrows with a small leaf), Swap (two opposed arcs), Guess (a firefly), Free play (a leaf fan), New game (a sprouting seed), Grown-ups (a lowercase i in a leaf), Close (a crossed twig pair).
* **Basket tiles**: 84 px squares as *pods* with the piece picture (a miniature of the sprite at 0.4x) and a **count badge**: small round dew beads, one per piece left (up to 8, else a number). A tile with none left is dimmed and lies flat. A selected tile lifts 6 px and glows `#FFF2A8`.
* **Panels** (piece panel, speech leaf): the **speech leaf** is a curled leaf banner anchored to the lower or upper board edge (never over the board's goal areas): fill `rgba(6,40,36,.82)`, rim `#7DCB52` 2 px, text `#F5FFE6` Andika 700 26 px, a tendril at one end, a small speaker pod (64 px minimum hit area 84) at the left. It never overlaps a character's face or a sleeper's mouth: it sits at the top of the screen in portrait and at the bottom of the board in landscape and moves to the other edge if the stored target of the current puzzle is within 15 per cent of it.
* **Frames**: the board has no box; its extent is indicated by hanging vines at the top corners and a soft vignette. The portrait of a sleeper in the Forest and Puzzle picker is a round leaf ring (outer `#D9FF9E`, inner `#0A3B3A`).

### 6.7 Motion list (slow and physical, 60 fps; all off or reduced under `prefers-reduced-motion`, and all paused when the page is hidden)

| Motion | Spec |
|---|---|
| Piece lift (drag start) | scale 1.08, shadow offset +6, 120 ms ease out |
| Piece drop / place | settles with a 140 ms damped spring (overshoot 4 px), a pat sound |
| Turn step | rotate with 120 ms ease in-out around the piece centre, tick |
| Ghost snap | the ghost eases to the snapped spot 90 ms |
| Selection ring | breathes 1 to 1.06, 1.8 s |
| Bead swell | scale 1 to 1.15 over 1.6 s (ease in-out), shimmer: a window of light slides 0.2r, then a 150 ms tremor +-0.6 px, then the fall |
| Fall | physics only; squash and stretch as in 6.3 |
| Splash | 14 droplets, fan 70 degrees away from the arrival direction, life 0.7 s, gravity as the world, alpha fade; the plant leans 12 degrees away for 400 ms and springs back to a smaller droop with a curled brown tip (`#7A5A2A`) |
| Soak | the drop flattens (scaleY 0.3, scaleX 1.5) and fades 600 ms; a damp patch spreads 0.5 u, darkens 20 per cent, a grass blade grows 0.4 s |
| Bloom | stem grows 8 per cent, the flower opens over 1.4 s (ease out), a golden ring expands 0 to 1.6 u over 900 ms fading, 12 pollen motes rise 1.2 u |
| Mend | a curl untwists over 700 ms, colour back to green |
| Log tip | plank swings at 3.2 rad/s; the dew bead is thrown (physics); a leaf sound |
| Wheel | turns at 0.7 rad/s with a soft squeak-free creak; scoops shed small beads of spray at the bottom |
| Characters | breathing, blinks, ponytail spring, glad hop 360 ms, `thinking` tilt over 400 ms |
| Wind sway | background leaves, 4 px at 0.1 Hz, phase per layer; foreground 1 to 2 px at 0.12 Hz |
| Pollen / mist wisps / fireflies | 18 pollen motes (chapter 4), 6 mist wisps drifting 6 px/s, 12 fireflies on slow Lissajous paths with a 3 s glow cycle (chapter 5) |
| Rain (ending) | 60 streaks, 700 px/s, length 22 px, alpha .35; 14 ripples on leaves; stops under *calm* |
| Scene transitions | **leaf wipe**: a huge lit leaf sweeps across diagonally in 700 ms (ease in-out) with the new scene appearing behind it; under reduced motion, a 250 ms crossfade |
| Chapter sign | drops in 600 ms on a vine with a bounce, lifts 500 ms |

### 6.8 Grown-ups note (text, final)

*What this teaches.* Slope and speed (steeper means faster), friction (rough moss slows a drop), gravity and falling, momentum, prediction before testing, the lever (a weight far from the fulcrum pushes harder), how two drops join, and the wheel and axle. It also practises patience: the plants only drink a drop that arrives gently.
*Ask together.* "Why did the drop splash here and not there?" or "What would make it slower?"
*Try away from the screen.* Tilt a tray or a book and roll a bead of water, a marble and a coin down it. Which is fastest? Rub the tray with a towel and try again.
*How it works.* There is no score, no timer and nothing to lose. A drop that does not reach a plant soaks into the soil and the puzzle stays as it was. A plant that was startled keeps a curled leaf tip until it drinks gently. Free play canopies are kept when you start a new story.
*Credits.* Art, music and story made for this game. Fonts: Grandstander and Andika (SIL Open Font Licence). `VOICE_CREDIT`: "The voices are made by a computer (Supertonic 3)." Built with no outside services; the game works offline.

### 6.9 Icons and manifest

* **App icon (and `favicon.svg`, 512 maskable, 192, 180 apple-touch)**: a single refractive **dewdrop** (the recipe of 6.3, drawn big) hanging from the tip of a lit emerald leaf, a lime-to-teal radial background (`#1FA56B` centre to `#06242A` edge), a small bright sun spark in the drop. Square, full bleed, the drop centred slightly above the middle for the maskable safe zone (inner 80 per cent circle contains the drop and the leaf tip). `scripts/make-icons.mjs` must be rewritten to draw this. It currently draws a paper-and-wood marble board (constants `PAPER`, `BIRCH`, `OAK`, `WALNUT`, `SAGE`, `OCHRE`: remove them). The repo has no image library, so the script keeps its own tiny rasteriser (the existing `create` and `blend` functions) and draws with it: a radial gradient, an ellipse-shaped leaf, and the drop (rim, caustic, specular) at 4x supersampling, then writes the PNGs with the script's existing zlib PNG writer. `public/favicon.svg` is the same picture as plain SVG (gradient, leaf path, drop with the three highlights).
* `manifest.webmanifest`: `name` "Dewdrop Run", `short_name` "Dewdrop Run", `description` "Carry dewdrops to the thirsty seedlings of a rain forest. A gentle puzzle for small, clever hands.", `background_color` `#0A3B3A`, `theme_color` `#0C4B3E`.
* `index.html`: `<title>Dewdrop Run</title>`, `theme-color` `#0C4B3E`, `apple-mobile-web-app-title` "Dewdrop Run", description as above, inline `html, body { background: #0A3B3A }`.
* `meta.js` hub tile, 160 x 150 viewBox, in the new style: a deep teal rounded card background `#0A3B3A` with a radial lime glow, one big lit leaf diagonally (`#1B8F5E` to `#7DCB52`) with a midrib, a refractive dewdrop (`#BFF3EE` rim, white specular, `#FFFFE0` caustic) at its tip, a tiny sprout bottom right. `name: 'Dewdrop Run'`, `tone: 'dew'` (add `dew` to the hub's tone map if the hub has one; otherwise keep the tile self-contained).

## 7. Sound specification

Character: **water, glass and leaves**. Quiet, soft attacks, short, with one musical idea: every pitched sound is in **D major pentatonic** (D5 587.33, E5 659.25, F#5 739.99, A5 880, B5 987.77, and the octaves), so anything that sounds together is consonant. All through `audio` from `mount` (`audio.tone({ freq, dur, type, gain, slideTo, delay })`, `audio.whoosh(gain)`) or `withMix(audio, (ctx, dest, time) => ...)` for custom nodes. No sound ever has gain above 0.05; a master level is already 0.75. `createSounds(audio, voice)` in `sound.js` exposes the named cues below and rate-limits each cue (`allow(key, ms)`). Silent mode makes `createSounds` return the same object with no-ops.

| Cue | When | Recipe (freq Hz, duration s, wave, gain, extras) |
|---|---|---|
| `press` | any button | `tone(320, .06, 'triangle', .03, slideTo 240)` + `whoosh(.02)` |
| `place` | a piece lands | `tone(330, .07, 'triangle', .03, slideTo 220)`, then `tone(660, .08, 'sine', .022, delay .02)` |
| `turn(step)` | each 15 degrees | `tone(740 + 22 * (step + 4), .03, 'sine', .014)`: the steeper the leaf, the higher the tick |
| `lift` | picked up, dragged | `tone(420, .07, 'sine', .02, slideTo 300)` |
| `undo` | undo | `tone(660, .06, 'sine', .02)` then `tone(550, .08, 'sine', .02, delay .06)` |
| `nudge` | a placement is nudged | `tone(240, .05, 'triangle', .02)` |
| `swell` | bead swell (1.6 s) | one oscillator (`withMix`): sine 300 to 520 Hz exponential over 1.6 s, gain ramps 0 to .014, plus a second partial at 2.01x at .004; released with 80 ms fade |
| `fall` | bead lets go | `tone(1175, .08, 'sine', .04, slideTo 780)` |
| `hit(mat, speed)` | a drop touches a surface faster than 1 u/s, at most once per owner per 80 ms | leaf: `tone(520, .04, 'triangle', .01 + .004 * speed, slideTo 400)`; moss: `whoosh(.012)` and `tone(180, .06, 'sine', .014)`; wood: `tone(260, .04, 'triangle', .016)`; stone: `tone(700, .03, 'sine', .014)`; cap (springy leaf): `tone(300, .12, 'sine', .035, slideTo 620)` (a soft upward bend, never a "boing") |
| `slide` | a drop moving over a surface faster than 1 u/s (a single voice, follows the fastest drop) | `withMix`: white noise through a bandpass at 2.6 kHz (Q 2), gain `0.004 * speed`, smoothed over 60 ms; off when no drop slides |
| `merge` | two drops join | `tone(440, .18, 'sine', .04, slideTo 880)`, `tone(1320, .1, 'sine', .015, delay .05)` |
| `drink` | a gentle drink | D5, F#5, A5, each `.18 s` sine `.045`, 90 ms apart, then `tone(1568, .3, 'sine', .015, delay .24)` |
| `splash` | too fast | `whoosh(.05)` and `tone(880, .1, 'sine', .025, slideTo 300)`: a soft downward "oh", no harshness |
| `soak` | a drop sinks or reaches the soil | `tone(400, .35, 'sine', .012, slideTo 200)` |
| `bloom` | a sleeper opens | five notes up the pentatonic from D5 to B5 over 0.7 s (`triangle` .03 with a `sine` octave at .01), under it a pad: two sines at 293.7 and 440 Hz, gain 0 to .02 over .8 s and out over .6 s |
| `mend` | a curl untwists | `tone(988, .25, 'sine', .02)` then `tone(1319, .3, 'sine', .015, delay .1)` |
| `tip` | the log swings | `tone(150, .12, 'triangle', .03, slideTo 108)` |
| `throw` | the bead is thrown | `tone(300, .25, 'sine', .02, slideTo 900)` |
| `wheel` | while a wheel is turning | one soft `tone(220, .03, 'sine', .012)` every 0.35 s |
| `kree` | Pip glad | `tone(900, .08, 'sine', .03, slideTo 1300)`, then `tone(1300, .1, 'sine', .03, slideTo 900, delay .09)`; twice, with a 0.12 s gap, for a big bloom |
| `hint` | hint ring or ghost | `tone(1318.5, .4, 'sine', .02)` (E6, a small bell) |
| `firefly` | guess firefly | hit: `tone(1975, .2, 'sine', .02)`; miss: `tone(1568, .15, 'sine', .014, slideTo 1975)` |
| `sign` | chapter sign drops | `tone(293.66, .8, 'sine', .03)` and `tone(440, .8, 'sine', .026, delay .25)` |
| `wipe` | leaf wipe | `whoosh(.05)` |

**Ambient bed** (optional, on whenever *sound* is on, off with the toggle, never started before the first tap, never over speech): built in `withMix`: two slow sine pads (one root, one fifth, gain .008 each, with a 0.07 Hz tremolo), plus filtered noise "air" (lowpass 600 Hz, gain .006). Per hour: dawn D3 + A3; morning G3 + D4; noon A3 + E4 with a faint cicada band (noise through a 4 kHz bandpass, gain .004, amplitude-modulated at 30 Hz); afternoon F#3 + C#4; dusk to night D2 + D3 + A3 growing, with frog pulses (sine 500 to 420 Hz, .08 s, every 1.5 to 3.5 s random, gain .006) and crickets (sine 4.2 kHz, 8 pulses of .02 s, every 4 to 7 s, gain .003). Crossfade between hours 1.5 s. While `voice.speak` is pending, the bed ducks to 40 per cent (60 ms down, 400 ms up). The **ending** replaces the bed with rain: noise through a lowpass 4 kHz at gain .012 plus a random pentatonic plink (sine, .12 s, gain .008) every 0.6 to 1.8 s; *calm* turns the rain off.

**Voice.** All lines go through `createVoice({ audio, game: 'marble-run' })`: `speak(text, { who })`. Line audio can be asked for ahead with `voice.prepare(lines)` for the first lines of the next puzzle (the invite, the idea line, the success line). Speaker `audrey` is used for exactly one line (ending panel 3). Only one line plays at a time; a new line cancels the old one. No spoken instruction is ever needed to play: every line is also text.

Add to `src/voice/speakers.js` `NARRATORS`: `'marble-run': { voice: 'F3', speed: 0.78, pitch: 1 }` and nothing else.

## 8. Save schema, sanitising, migration

Key: **`sparkle-marble-run`** (unchanged; the gate scans `src/games/marble-run/*.js` for the literal and writes junk to it, so keep it as a plain string literal in `save.js`). Storage may throw on any call: every `getItem`, `setItem` and `removeItem` is inside `try` and the game keeps playing from memory.

### 8.1 Version 2 payload

```json
{
  "v": 2,
  "story": { "puzzle": "softly", "prologue": true, "ending": false },
  "woken": { "first-drop": { "curl": 0 }, "both-sides": { "curl": 1, "plants": { "calathea": 0, "ginger": 1 } } },
  "pieces": { "softly": [ { "id": "p1", "kind": "leaf", "x": 2.5, "y": 1.5, "a": 15 } ] },
  "free": { "slot": 0, "slots": [ { "pieces": [], "dews": [], "seedlings": [] }, null, null ] },
  "settings": { "voice": "on", "calm": false }
}
```

* `story.puzzle`: id of the puzzle she is on (the one Continue opens). Never a locked one: it is the first puzzle that is not woken, or the one she last opened if she went back.
* `woken[id].curl`: 0 or 1 = a splash happened and the plant has not yet drunk gently since. Puzzles with two sleepers keep `plants` (a 0 or 1 for each plant id); `curl` is the OR.
* `pieces[id]`: placed pieces of that puzzle (and only the player's own pieces, never fixed scenery): `{ id, kind, x, y, a }` for straight pieces and bowl (no `a`), `{ id, kind:'seesaw', x, y, rest:'L'|'R' }`, `{ id, kind:'wheel', x, y, dir:'L'|'R' }`. Present until she picks them all up; kept after a bloom so Again and the Forest keep her version.
* `free.slots[i]`: `{ pieces, dews:[{x,y,drops:1..3,mass:1|2}], seedlings:[{x,y,vmax:3.4|99}] }` or `null`. `free.slot` is the active one.
* `settings.voice`: `"on"`, `"sound"` (voice off) or `"off"` (silent). `settings.calm`: rain layer off.
* Not saved on purpose: how many rest scenes this sitting has shown (it lives in memory, for the natural pause).

### 8.2 Sanitising (by shape, never by trusting `v`)

`parseSave(raw)` must **never throw**, for any input: not a string, empty, `JSON.parse` fails, a number, an array, `null`, `{"v":99,"x":[1,`, or `{"v":2,"chapter":"zz","done":7,"progress":null}` (the gate writes these last two). Rules:

1. A non-object result becomes a fresh save (defaults below).
2. For every field, take it only if its **shape** is right; otherwise use the default for that field and keep the others. A field with the right shape but unknown ids keeps only the known ids (puzzle ids come from `PUZZLES`).
3. `story.puzzle` must be a known id, else the first puzzle that is not woken, else `first-drop`. Booleans must be real booleans.
4. `pieces[id]` is an array; each piece must have a known `kind` that is in that puzzle's tray, finite `x`, `y` rounded to 0.5, clamped to the board margins, `a` an integer multiple of 15 from -60 to 60, `rest`/`dir` exactly `'L'` or `'R'`; the number of pieces of a kind may not exceed the tray count (extra pieces are dropped), ids are strings and unique per puzzle, and then `valid()` from `place.mjs` must hold for the whole set, else that puzzle's pieces are emptied. (A piece in a bad place can therefore never be loaded into the board.)
5. `free.slots` is an array of exactly 3 (pad with `null`, cut extra); the same piece rules without the tray count, with the free-play counts of section 5.2 as limits; `dews` and `seedlings` are limited to 3 each, `drops` 1 to 3, `mass` 1 or 2, `vmax` 3.4 or 99.
6. Defaults: `{ v:2, story:{ puzzle:'first-drop', prologue:false, ending:false }, woken:{}, pieces:{}, free:{ slot:0, slots:[null,null,null] }, settings:{ voice:'on', calm:false } }`.

### 8.3 Migration from the current key

Today's save has no version: `{ progress: { done: [ 'cup'|'bell'|'far'|'funnel'|'seesaw' ... ], free: [pieces] }, drafts: { jobId: [pieces] } }` with pieces `{ id, kind: ramp|curve|funnel|chute|seesaw|bell|cup, col, row, tilt, turn, lean, note }` on an 8 by 7 peg grid. Detect it by shape: an object with a `progress` object holding an array `done`, and no numeric `v`.

1. Before the first write that replaces it, copy the raw old string to **`sparkle-marble-run:backup-v1`** (once; if that write throws, carry on).
2. `n = min(3, progress.done.length)` (known old ids only). Mark the first `n` puzzles of chapter 1 (`first-drop`, `over-the-root`, `both-sides`) as woken with `curl: 0`: she did similar work already, and she will see those plants in the Forest. `story.puzzle` is the first puzzle not woken. `story.prologue = true` if `n > 0` (she has played, so do not show the prologue as a first-time event; she can replay it from the grown-ups page).
3. Old free pieces `progress.free` go to `free.slots[0]`, converted: `ramp` becomes `leaf` with `a = tilt==='L' ? -30 : 30`; `bell` becomes `cap`, `a` likewise; `seesaw` becomes a `seesaw` with `rest = lean`; the others (`curve`, `funnel`, `chute`, `cup`) are dropped. Position: `x = clamp(round((col + 1) * 1.25 * 2) / 2, 0.5, 9.5)`, `y = clamp(round((row + 0.5) * 1.1 * 2) / 2, 0.5, 6.5)`. Pieces that fail `valid()` are dropped one by one. Counts are cut to the free-play limits. Drafts are not migrated.
4. `settings` take the defaults.

### 8.4 What the title shows

`hasProgress` is true when `woken` has an entry, or `pieces` has a non-empty list for any puzzle, or `story.puzzle` is not `first-drop`. Free-play canopies alone do **not** count. With `hasProgress` the title shows **Continue** (primary; picture of the sleeper she is on, the words "Continue" and the chapter name) and **New game**; without it **Begin**. After **Start over** the save has the defaults, so the title shows **Begin** and the canopies are still in the Free play slots.

### 8.5 New game

**New game** on the title opens a confirmation scene (a picture of the Forest turning dry again, Pip with a small worried face, two equal buttons **Keep my forest** and **Start over**), the line "Start a new story? The forest you woke will be forgotten." is spoken once. Only **Start over** replaces the save with the defaults (settings kept, free play canopies kept: they are creations, not progress; the grown-ups note says so) and lands on the title showing **Begin**. **Keep my forest** returns to the title unchanged. The previous payload is copied to `sparkle-marble-run:backup-new` first.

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

## 10. Appendix: verification, limits and decisions

### 10.1 What was verified, and how to repeat it

`node docs/design/verify.mjs` (about 20 s) checks: all 15 puzzles have two stored solutions (see the ladder); each is a valid placement under `place.mjs`; each wins in the reference simulator; each still wins for 25 combinations of spawn x (+-0.06) and sideways speed (+-0.12); each uses only tray pieces and not more of a kind than the tray holds; an empty board wins none; every line of text has at most 12 words, a known speaker and no exclamation mark. `node docs/design/make-doc.mjs` regenerates this file from `parts/*.md` and the data (the plan pictures `docs/design/img/*.png` were drawn with `render.mjs`).

`node docs/design/measure.mjs` (about 2 minutes) writes `measure.json`: how open each puzzle is (random layouts that win, forgiving neighbours) and the necessity tests (the same search with a piece kind taken out of the tray, and with one small drop instead of two). Moss, the springy leaf and the log are needed (0 layouts found without them); the wheel is needed in puzzle 14 (0) and puzzle 15 (0) and was skippable in puzzle 13 until round 1, where the tray was cut to one wheel and one leaf: a single leaf never wins (0 in 420 000 random layouts), while 8 robust wheel layouts were found in 124 000; the single small drop has one fluke in puzzle 11. Flukes are left in: they are real physics, and a child who finds one has earned it. The game is honest about them: a puzzle that exists to teach a piece (`uses` in `puzzles.mjs`) and is won without it says "It drinks. Your own way works too." instead of its success line, and does not teach the chapter idea afterwards (`usesIdea` in `rules.js`). Round 1 widened the mouths of the fern, the nest fern and the bromeliad and put the better stored path first for The Bank; the moss is still needed there except for two flukes (the hill climb finds 2 layouts without it) and the share of forgiving neighbours rose from 7 to 29 per cent.

The search that found the layouts (`search.mjs`: random placement, hill climbing with `score`, `prune` to remove unneeded pieces, `curate.mjs` to store two) is kept so a changed number can be re-checked. If a constant in `sim.mjs` is changed (gravity, a friction, a lever stop) re-run `curate.mjs <id>` for every puzzle and read `verify.mjs`.

### 10.2 What is simulated and what is not

* **Simulated and checked:** all physics in section 3.2 and 3.3 (slides, moss, bounce, merge, the log and its thrown bead, the wheel), sleepers' gentleness, minimum mass, sources with delay, gap and mass, the 2.5 s sink, the soil and the side exits.
* **Not simulated (presentation only):** the 1.6 s swell before a fall (it happens before simulation time 0), bloom, mend, splash spray, characters, the guess firefly. These never change the physics outcome.
* **Reduced assumptions:** a leaf piece is a straight segment (the art may curve it by less than 0.04 units); the log and wheel are kinematic (driven, not pushed back by the drop): a heavy drop does not slow the log's swing. These are honest simplifications and are the same in the game and the proof.
* **Known fragility, by design:** puzzles that rely on a drop landing in a wheel scoop or on a log's end are sensitive to the exact piece position (0.5 unit steps). Stored solutions pass the jitter check, but a player's near-miss simply splashes or sinks; she can nudge by 0.5 and try again. Nothing is lost.
* **Puzzle 15** was not found by blind search (the space is too large for random climbing); it was built from two verified halves and checked as a whole: four layouts pass. Expect a clever child to find others, and some she finds may not be among the four; that is fine, the simulator is the judge, so the game never compares her layout with the stored one (the stored solutions only drive the hint ladder).
* **Floating point:** the sim uses `Math.sin`, `Math.cos`, `Math.hypot`, `Math.cbrt`. The tiny differences between engines are covered by the jitter check. Run the sim at the fixed step in both Chrome and WebKit in `puzzles.test.js` is not possible (node only), so the gate's play script (which solves two puzzles in both) is the cross-engine check.

### 10.3 Choices made (so that no option list is left)

* Custom physics instead of matter.js: needed for friction that slows, for exact solvability, for no dependency.
* Free board with 0.5 snap and 15 degree turns, not pegs: forgiving and expressive, yet small enough for a verified solution set.
* Gentle arrival is the rule wherever a plant is **tender** (chapters 2, 4, 5); the hardy plants of chapters 1 and 3 drink at any speed (a jump cannot arrive softly). Which is which is visible on the plant (section 3.5) and enforced by `verify.mjs`: it makes patience a verb and keeps the "too fast" feedback inside the world.
* One virtue moment per puzzle (the wait, the soft path, the mend), no speeches.
* Five chapters of three, because 12 in 4 would give each idea too little room; 15 is also enough for 17 sleepers in the Forest.
* The Forest is both the resting scene and the progress picture: there is no separate progress UI.
* The hint ladder uses the stored solution only to show; success is always decided by the physics.
* Voice: narrator for everything, Audrey for one line; no creature has a voice (the other games give animals none either, and it avoids a cast member sounding like a frog).

### 10.4 Notes for the studio

* **Commit trailer.** The task asked for `Co-Authored-By: Claude Opus 5.6`, while the harness attribution reminder for this run said `Claude Sonnet 5.5`; commits in this run use the harness line.
* **`qa/gate.mjs`**: no change needed. Two observations: (1) its "broken storage" probe finds storage keys by scanning `src/games/<id>/` for string literals starting `sparkle-`: the backup keys of section 8 (`sparkle-marble-run:backup-v1`, `...:backup-new`) will be found too and receive junk, which the game ignores (it never reads backups at start-up); (2) `layout()` warns for controls under 60 px, so a 64 px minimum is fine but the guess stones on a phone must still be 60 px: section 3.7 uses double stones there.
* **Hub.** `src/games/registry.js` only spreads `meta`; there is no tone map in this repo, so `tone: 'dew'` is for the studio hub to colour.
* **Voice test.** `test/voice-speakers.test.js` checks a fixed list `SPEAKING_GAMES` and every game in the registry; adding the `'marble-run'` narrator breaks nothing (the registry loop validates it: F3, speed 0.78, pitch 1 pass). Add `'marble-run'` to that list when the studio wants it asserted.
* **Not done here** (by instruction, this run writes only the design): no game code was changed. The files under `docs/design/` are the only additions: `sim.mjs place.mjs puzzles.mjs solutions.json story.mjs verify.mjs search.mjs curate.mjs render.mjs make-doc.mjs parts/ img/`.

## 11. Build notes: what changed while building, and where things are

Written after the game was built from this specification. Each item says what the build does and why it differs from the text above, so that the text and the game agree.

### 11.1 Design corrections found by playing

1. **Turning may bring a nudged piece back.** Section 3.4 places a piece at turn 0 and then turns it, and nudges any placement that touches something. Stored solution 1 of puzzle 3 (`both-sides`) puts the long leaf at (4, 2.5) turned -45; at turn 0 it lies 0.1 unit from the trunk top and would be nudged away, so the solution could not be built by hand. Rule now: a piece remembers the spot where she *put* it; a turn, a swap or a twist-handle drag tries that spot first (then the nearest legal spot within 0.75). The piece glides back where she meant it as soon as it fits. All 15 stored solutions were built through real pointer input (drag, turn buttons, swap, Let it fall) in Chrome and every one blooms.
2. **Let it fall in portrait** sits in the bottom band beside the basket row, not on the board's lower right corner: sleepers of puzzles 3, 6, 8, 9, 13, 14 and 15 stand at x 8 to 9 on the soil, exactly there.
3. **The guessing stones** (section 3.7) lie in a strip under the board in landscape (the speech leaf moves below it) and take the basket's place in portrait. **Just watch** is a leaf pod above the strip. Phones show five double stones.
4. **Free play** keeps its three canopy slots in the row under the board (landscape) or in the top band (portrait); **Clear** is the fourth pod of the left column (landscape) or the left end of the panel row (portrait).
5. **Home** is the same corner and the same pod in every scene (title, prologue, play, Forest, picker, notes) and always returns through `onHome` after a flush of the save, as section 3.9 says. The title is reached by starting the game again from the hub.
6. **Audrey is drawn large** (the studio bible asks for about a quarter of the screen height wherever the board allows): 30 per cent of the height on the title and in New game, 27 per cent in the Forest, 29 per cent in landscape play, 24 per cent in portrait play. On a phone she is smaller (the bottom band is full of controls). Her ponytail swings beside her face in every scene.
7. **Labels.** Every pod word is 15 px or more; small pods on the title are 104 px wide (92 on a phone) so that "Grown-ups" and "New game" keep 7 px or more on each side; the guessing pod and the big pods wrap their words. Story and instruction text is 24 px or more (the speech leaf, the species card, the grown-ups note). A script (`qa` side, not in this repo) measured every label against its pod, and every pair of labels against each other, in 18 states at five viewports (1024x768, 768x1024, 1366x1024, 744x1133, 390x844); the last run found none that touch or are cut.
8. **A bloomed sleeper in the play scene** stays awake when the puzzle is replayed (Again, or from the Forest) and its visitor stays with it; the goal is still the open cup with its pale halo and a soft glow.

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
* Looked at in screenshots in both orientations: the title, the prologue panels, the play scene of every chapter, the guessing stones, the success scene, the three resting scenes (the third is the natural pause: Pip thinking, the line "Pip is yawning...", Home beside the three buttons), the ending panels, the Forest, the picker, New game, the grown-ups note, free play. The input paths were exercised by script: tap-tap, a touch-type drag (the piece sits 0.8 to 1 unit above the finger), Undo, Pick up, dragging a piece back onto the basket, the twist handle, a free-play run with a dew leaf, a seedling and a leaf, a curled plant, its card and **Give it a gentle drop**.
* The layout test accepts a smaller board scale where the viewport leaves less room: 33 px per unit on a phone (29 in free play, which needs a third row of controls) and 54 on an iPad with 44 px side insets (60 without insets).
* The hub tone `dew` is for the studio hub to colour; this repo has no tone map.

## 12. Review, round 1: what changed and what was not changed

Two critics reviewed the finished build. Every finding was reproduced; this is what happened to each.

### 12.1 Fixed

* **Picker and kapok taps.** The empty canopy strip and the picker grid were direct children of `.ui`, where `.ui > * { pointer-events: auto }` made them swallow taps: puzzle 3 could not be opened and the Great Kapok could not be reached. The containers are now `pointer-events: none` and only their buttons take taps; the kapok has a tap area of its own (`kapokRect`, the trunk) and `hookState().plants` reports a point on it which no other plant would catch.
* **The false moss line.** The stall line is chosen by what the drop rests on (the segment in `drop.on.mat`): moss, a hard surface (stone, wood), or a flat leaf each have a true line.
* **A drop that sits on a lip.** `watchStill` in `play.js`: if no live drop has moved faster than 0.15 u/s for 4 s, the drops soak in (the same `sink` as before, so a guess resolves too) and the run ends; the Let it go back pod pulses after 2 s of stillness. `sim.js` is unchanged.
* **A way out.** A **Forest** pod in every puzzle and in free play (left column in landscape, second pod of the top row in portrait). Free play reaches the story through the Forest's Go on pod.
* **Hints.** Hint 1 and hint 2 ring the piece the line talks about (`HINT1_KIND`), hint 2 names it ("Pip shows one springy leaf"), Pip hops toward it and Audrey points, and the ghost is drawn at 80 per cent with a moving dashed ring.
* **The first leaf.** In puzzles 1 to 3, after 6 quiet seconds the right basket tile gently pulses; at the 25 s hop a ghost of the first leaf drifts from the tile to its place once.
* **Guessing.** A **Not yet** pod backs out of the stone screen; a drop that sinks on a ledge now resolves the guess.
* **Mending.** The mend line is spoken, and the success line waits 2.6 s behind it.
* **Ending.** Continue after the story leads to the ending (all fifteen woken and not yet seen) or the resting scene (seen); the resting scene's speech leaf stops short of Calm.
* **Picker labels and the seedling switch** (it names its current state: "Any drop" or "Gentle"); the phone speaker is 64 px.
* **Layout.** See 3.1: the board is 11 per cent wider, the soil band under it is 14 per cent of the height, the speech sits in a band on top, Audrey is 28 per cent of the height and Pip stands beside her, free play keeps its slots and Clear in the speech band.
* **Art.** The light of the hour (`paintLight`: a low gold sun for dawn, a morning shaft, a hard top light with dark edges for noon, amber from the right for the afternoon), a darker, crisper middle layer, the plate behind the board halved in blur and veil, pieces with a contact shadow; the dewdrop drawn 2.15 x its physical size with a halo, a dark rim, a caustic crescent and a streak that fades over 0.42 s, ripples, droplets and a glint on every landing and a leaf that bends 1.5 to 5 degrees and springs back; sleepers drawn 140 to 170 px across on dry earth that droop until they drink; Audrey redrawn (face, ears, lashes, freckles, hands with fingers, leaf dress with veins, a fuller ponytail, rim light, ten poses including crouching, pointing and the basket); Pip with a wet gloss; the Forest redrawn (next point); the prologue's first picture (plates of cracked earth, wilted leaves) and a slow push-in on every panel; a hanging chapter sign with a painted medallion; the title with sun shafts and a mossy log; a paper page for grown-ups; speech leaves in three looks (dew, bark, glass); Let it fall as a glass drop; a free-play canopy of its own.
* **The Forest.** Two limbs (bark, moss, ferns, vines; `LIMBS` in `species.js`) carry the seven epiphytes, nine ground plants stand in three rows (far, middle, near) with atmospheric haze on the far ones, the floor is a hazy far hill, a middle bank and near soil with roots, sleepers that have not drunk are small dry seed-mounds (or a moss pad with a seed on a limb), the Great Kapok is a pale ghost until it drinks, the light is the chapter's hour, fireflies drift over the floor once four are awake. `test/forest.test.js` checks that no two sleepers overlap and that none stands where Audrey, Pip, the buttons or the speech leaf are, in both orientations.

* **One Scoop at a Time can no longer be won without the wheel.** Its tray is one wheel and one leaf (it was two leaves), two new stored layouts, a test with 40 000 seeded single-leaf layouts. Any other puzzle won without the piece it exists to teach (`uses`) says "It drinks. Your own way works too." and leaves the chapter idea out.

### 12.2 Not changed, and why

* **"The prologue is five identical screens."** Wrong: the five panels are five different pictures (the dry floor, Audrey beside a ladybird on a huge leaf, Pip with one eye open, the bead growing, the drop and the seedling), as `docs/design/parts/06-art.md` says. The critic's script most likely did not advance past the first. The first picture was weak, though, and was redrawn.
* **"Undo is spoken when the stack is empty."** Wrong: `doUndo` returns before it says anything when there is nothing to undo (the undo sound still plays).
* **"Listeners creep by two per replay."** Not reproduced: after a forced garbage collection the count is flat over eight replays (91 listeners, 238 nodes).
* **"Free play needs a Story pod."** Free play has the Forest pod and the Forest has Go on, two taps to the story; a sixth pod in the left column would stand on Audrey.
* **The first-drop and over-the-root ladder.** The first is intentionally open; the second was widened.

## 13. Review, round 2: what changed and what was not changed

Two more critics reviewed the build. Every finding was reproduced (screenshots at 1024x768, 768x1024 and 390x844, the sim, a real Chrome with real pointer input) before it was changed.

### 13.1 Play and logic

* **The splash was out of reach.** In random 1 to 3 piece layouts a fast drop reached a tender sleeper in under 1 per cent of cases in Softly, The Bank and The Long Way Down, so the flinch and the mend never happened by themselves. The sleeper of Softly stands at x 6 behind a trunk that ends at y 5.6; in The Bank the source is at x 2.5, the ledge starts at x 4.8 and the nest fern stands at x 6.4; in The Long Way Down the source is at x 2 and the cecropia at x 7.5. With one plain leaf placed near the start, 6 to 12 per cent of layouts on a grid near the start now splash (Softly 12, The Bank 6, The Long Way Down 9) (`test/puzzles.test.js` asserts 4 per cent or more for the three puzzles). New stored layouts for Softly (second) and The Bank (both); the figures of section 4 are regenerated from the data.
* **A second tap on Let it fall during the swell** no longer takes the bead back: the pod is dimmed (`waits`) and says "Let it fall" until the drop has left; only a falling drop can be taken back, with "Let it go back". Space and a tap on the bead follow the same rule.
* **The Jump** now says what to build ("A drop can fly. Send it across the gap.") and every guessing puzzle asks for a stone with its own line (`g-guess-ask`). Five wide stones stand to the right of Audrey and Pip (they covered Pip's face before).
* **The first puzzle**, after four quiet seconds, shows the ghost leaf gliding from the basket to the bead once (not with reduced motion); the tile pulse after six seconds stays.
* **Taps during a scene change.** The wipe now lets touches through as soon as the leaf is leaving, the new board accepts them (`G.uncovering`), and the test hook reports `signUp: true` for as long as a wipe is running, so the play script waits for the real moment. A prologue panel ignores taps for 1.2 s, so that a double tap cannot skip a line nobody has heard. The puzzle picker opens a puzzle on release, not on touch.
* **Sound.** The swell tone ends with the swell and disconnects its nodes. The listener count of the page was flat (85) over twelve runs after a forced garbage collection, as in round 1; the leak the critic measured could not be reproduced, the change is hygiene.
* **Play script** (`scripts/play.mjs`) now also climbs the hint ladder on the first puzzle and plays a guessing puzzle (The Jump) through its stones.

### 13.2 Words and labels

* The longest lines grow their leaf (`min-height`, never cut); the kapok success line is "The kapok drinks. A vanilla orchid opens above." The chapter sign is as wide as its words on a phone and does not wrap; the Continue line may take two lines; the free-play hints stand on a leaf-green pill; every basket tile carries its word (15 px); the grown-ups note is a deep green leaf panel with cream type, two notes to a page in landscape, with room for the fern.

### 13.3 Pictures

* **Sleepers are buds.** `cup()` takes the closedness from `k`: asleep, the head is a folded, drooping bud with a dry brown tip on every petal; the open water cup appears as it wakes. Tender plants are pale only while they sleep, the halo goes when they have drunk, crawling visitors land on the rim of the cup.
* **The great kapok** is a trunk of ridged bark with pale spines, buttress fins, moss at the foot, a bromeliad and a fern, lit from the right, drawn behind the plants beside it.
* **The board** is fuller: leaves, moss and branches are 1.7 times thicker, the drop is drawn at 3.0 times its radius (2.15 before), lianas hang down both sides and a bromeliad sits on a stub of branch (`paintMidground`). Chapter 1 is the dry season: straw, tan and olive leaves, a dusty sky, withered fronds, with the sleepers' own green the only green near the ground.
* **Audrey**: a swept golden ponytail of three S-curved locks and a leaf band, thicker arms and legs, bigger hands, a thicker strap, smaller shoes. **Pip** has half-open eyes at rest, wide open when glad or pointing, and a yawn on the natural pause; he is larger and stands clear of Audrey in landscape, portrait and free play.
* **Title:** Begin and Continue glow amber, a heliconia and a pink orchid stand on the log, Pip is larger. **Prologue:** painted, fissured soil in place of tiles; Audrey kneels at the sprouts and Pip sleeps in the first picture. **New game** shows the forest she has woken, faded. The resting scene speaks on the same teal leaf as the puzzles.

### 13.4 Not changed, and why

* **"Portrait is a landscape board in a tall screen."** The board keeps its 10 x 8 shape because the physics does; the tall screen now holds a mid-ground, a larger Audrey and Pip beside her and the basket row, and nothing is cut. A taller board would need new puzzles.
* **"Draw a real mossy branch under every target."** Targets that stand on a ledge, perch or trunk already have one; the ground sleepers stand on the soil band. The thicker ledges and the bud shape make the foot clearer.
* **"Brown planks only in the chapter sign."** Kept as it is: a hanging plank with a painted medallion is the one carved thing in the world.
* **Fern blooms.** Staghorn, nest fern, maidenhair, fiddlehead and cecropia are ferns or foliage plants and have no flowers (the notes say so): they open in full green and get a visitor, not a flower.
* **Gate note.** `qa/gate.mjs` was correct; the small-target warning for the screen-reader proxies of placed pieces (`.sr`) is intended.

### 13.5 The weakest screen and the weakest puzzle, again

* Weakest screen: free play, where the nine-tile basket stood half on Pip. Pip now stands at 0.85 scale left of the row (layout) and the tiles name themselves.
* Weakest puzzle: The Long Way Down, in which a fast drop almost never reached the cecropia; it now begins nearer, and splashes in about 9 per cent of one-piece layouts near the start.

## 14. Review, round 3: Audrey's clothes, small labels, the fact card, chapter 1 depth

* **Audrey redrawn for every pose and scene.** The leaf bodice, leaf skirt with bare legs, eyelash wings and lipstick are gone (section 6.4 has the new description). One `drawAudrey` draws all ten poses at every size, so the title, prologue, play, forest, free play, the rest scenes, the New game page and the ending all changed together. Checked at full size in idle, glad, thinking, placing, carrying, listening, pointing, crouching, basket and walking. She is the only person in the game; `src/cast.js` is read only for her hair. The icon and favicon do not show her.
* **Small labels.** Title pods are 116 wide (98 on a phone) with a 6 px gap on a phone, and the row is moved in so it never touches the screen edge at 390 px. The Let it fall drop is 104 px (92 on a phone); while a drop is falling it reads `Let it / go back` on two lines at 15 px inside the drop. Measured at 1024x768, 768x1024 and 390x844: every label has 10 px or more beside it.
* **The plant fact card** has its own place: a fade only (no slide up, which used to pass beneath the instruction bar), starting 0.5 s after the success, below the bottom edge of the bar as it is actually drawn (the bar grows with a long line) and clear of the result buttons. On a phone it is the full board width and grows with its text. It stays until she moves on.
* **Chapter 1 middle distance** (`dryMidground` in `render/scenes.js`): five hazy trunks (pale and soft in the centre, darker and crisper at the sides, lit on the sun side), four lianas with tired leaves, two low mist layers. The play pieces keep their contrast against it.
