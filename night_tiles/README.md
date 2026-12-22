# Night Tiles (placeholder name): mahjong roguelike

**Paused on 2026-12-22.** Lin asked for the design and art direction first ("dont bother prototyping yet"). The rules below work
and are balanced with bots, and `game/index.html` is a rough playable page in the studio pixel style. The look is not decided.

You run a tea house. Each night has a rent. Build mahjong hands (four sets and a pair) from your own wall of tiles, throw what you
don't need at the cost of a cup of tea, grab tiles the guests at your table throw, and pay with points times fan. Between nights the
market sells charms (rule benders), new guests, and carving for your tiles. Every third night a landlord brings a demand.

- `game/rules.js`: what a hand pays. Best reading of any hand, 35 charms, patterns, tile finishes, landlord demands.
- `game/run.js`: a run. Nights, tea, guests and grabbing, market, carver. Deterministic from its seed, plain JSON state.
- `game/art.js`, `audio.js`, `main.js`: pixel art and sound made by code, and the screens.
- `node --test tests/*.test.js` checks the rules.
- `node tools/balance.js 100 sharp garden` plays bots; `tools/charms.js` measures what each charm is worth.
- `node tools/play.js <out dir> 390 700` taps through a run in Chromium.
