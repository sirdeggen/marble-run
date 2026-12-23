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

When she presses **Let it fall** (or taps the bead) for the first time in a `guess` puzzle, the release waits and a row of **ten round stones** appears on the soil, numbered 1 to 10 (stone `i` covers `x` from `i-1` to `i`), each 64 px wide or more (the row is scaled; on phones, five double stones numbered 1 to 5). The narrator asks "Tap a stone to guess where the drop will land." (This is the puzzle's invite line; the build part before it is never interrupted.) She taps a stone (a firefly alights on it) or taps **Just watch** (84 px, skips; line "Just watch, then. Here it comes."). Then the usual release. When the first drop reaches the soil, or a sleeper's mouth, the actual `x` is read from the event. If its stone is the guessed stone, the firefly glows and spins once ("You guessed it. The firefly glows."); if not, the firefly flies to the real stone ("It landed here. The firefly flies to see."). There is no score and no count. The guess is not saved. In puzzles without `guess`, the stones are not shown. In free play the stones are available from a **Guess** button.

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
