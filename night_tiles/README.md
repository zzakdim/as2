# Night Tiles (placeholder name): mahjong roguelike

You run a tea house. Every table has a rent. Build mahjong hands (four sets and a pair) from your own case of tiles, throw what you
don't need at the cost of a cup of tea, grab tiles the guests throw, and pay with points times fan. The night market between tables
sells charms, tins, carving, guests and house upgrades. Three tables make a round, the third belongs to a landlord with a rule.
Eight rounds win. Design: the "Full list" tab of Lin's design doc. Look: "Matchbox", picked by Lin on 2026-12-22.

- `game/data.js`: everything there is to find, with its text and prices. `game/rules.js`: what a hand pays. `game/run.js`: a run,
  deterministic from its seed, plain JSON state (`Run.wake` after loading a save).
- `game/ui.js`, `screens.js`, `main.js`, `audio.js`: parts, screens, taps and saving, sound made by code.
- `art/`: the drawings, as code. `node tools/bake.js [sheet]` prints them to `game/img` (seven inks, see `ink.js`). Change art there, never in `game/img`.
- `node --test tests/*.test.js`: rules. `node tests/ui.check.js`: the page, needs Playwright.
- `node tools/play.js <out dir> 390 844 7 5 garden`: taps through a run, takes screenshots, checks for overflow and small buttons.
- `node tools/balance.js 40 sharp garden`: bots. `node tools/charms.js 24 0/4`: what each charm is worth.
- `node tools/build.js`: one HTML file in `dist/`.
- Testing switch: tap the title picture seven times (or `?dev`). It opens everything and adds test buttons to Settings.
- Saves: `localStorage` key `nighttiles.v2`. No stats are sent yet; add the Cloudflare hook with the app.

Fonts (SIL Open Font License): Alfa Slab One, Oswald, and a small subset of Noto Serif TC. If new Chinese characters are added, subset the font again.
