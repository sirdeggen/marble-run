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
| Audrey: hair `CAST.audrey.hair`, skin `SKIN`, cloak, satchel | `#E2BD5F`, `#F2D0B1`, `#1E6B4C`, `#C9A44C` |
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

**Audrey**, local 60 wide x 100 tall, origin at her feet; hair `CAST.audrey.hair` in a **ponytail** (a curved teardrop swinging with 2nd-order lag: spring k 40, damping 6, driven by body motion), skin `SKIN`, leaf cloak (two overlapping lit leaves `#1E6B4C` with veins and a lime rim light) tied with a vine, grass satchel `#C9A44C` with cross-hatching, seed-pod boots `#5A3A24`. Face: round, two brown dot eyes `#3A2A1C` with a white spark, rose cheeks, small smile curve, eyebrows that move; mitten hands with a thumb. States: `idle` (sway 1.5 px, blink, ponytail drift), `glad` (both arms up, hop 14 px, smile wide), `thinking` (hand to chin, eyes up, head tilt), `placing` (arm out toward the last piece, eyes follow the finger), `carrying` (holds a leaf over her head like an umbrella: the title and the rain ending), `listening` (hand cupped to ear: used in the ending). Eyes follow the last touch point within a 4 px radius (not under reduced motion).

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
| great-kapok | the great kapok: it is a **seedling** until it drinks and a **tree** afterwards. Sleeping: a thin pale stem with two leaves and a thorned bark band. Awake: a seedling that grows in 1.4 s into a pale buttressed trunk with thorns and a crown of 12 pink-white blossoms `#F7D6E0`, filling the back of the Forest |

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
