# Dewdrop Run

A gentle rain-forest puzzle for small, clever hands (a standalone iPad web game and PWA, one of the [Sparkle Games](https://sparkle-games.vercel.app)). The repo and tile id are still `marble-run`.

It is the dry season. Audrey, as small as a ladybird, and Pip, a red-eyed tree frog, carry single dewdrops from the dew leaf to sleeping seedlings. She lays leaves, moss, springy leaves, a lever log and a water wheel to make the path, lets the drop fall, and watches. A tender plant drinks only a drop that arrives **softly**, so patience is the way to solve it.

* 15 designed puzzles in 5 chapters, one new idea each: slopes, moss (friction), momentum and bounce (with a guess before the drop is released), the lever and joining drops, the wheel.
* A forest floor that blooms for ever with what she woke, 17 species with true field notes.
* Free play with three kept canopies, graded hints, spoken lines, a note for grown-ups. No score, no timer, nothing to lose.

The design is `docs/DESIGN.md`. `docs/design/` holds the reference simulator and the scripts that prove every stored puzzle solution: `node docs/design/verify.mjs`.

## Develop

```bash
npm install
npm run dev
```

## Test and build

```bash
npm test          # simulator, puzzles, save and migration, layout, rules, sound, art
npm run build
npm run icons     # redraws public/icons and the apple-touch icon
```

`scripts/play.mjs` plays the game with real pointer input for the studio gate (`window.__sparkleTest` tells it where things are).

## Credits

Art, music and story are made in code for this game. Fonts: Grandstander and Andika (SIL Open Font Licence, see `public/fonts`). The voices are made by a computer (Supertonic 3). Nothing is loaded from outside services and the game works offline.
