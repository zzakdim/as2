# Wrackline (prototype)

An original one-lane battle for phones. Two sandcastles face each other up and down one strip of beach.
You spend shells on sea creatures, they march, and the first castle to fall loses. A match takes four to five minutes.

What makes it its own game:

- **The tide.** Every half minute the sea covers the middle of the beach. Dashed lines show how far it will reach.
  Small creatures get dragged home, heavy ones hold, eels speed up, pelicans fly over.
- **The wrack line.** The ebb leaves shells on the sand, and whoever walks over them gets paid.
- **The Breakwater.** A driftwood wall that keeps the creatures behind it safe from the water.
- **Castle growth is a choice.** Three growths, each offering two or three creatures.
- **King tides** from about three minutes in batter both castles, so no match drags on.

No code, art, names or sounds come from another game. Art is drawn by code in the studio pixel style; sound is synthesized.

## The coast

Twelve beaches played in order (`COAST` in `game/sim.js`), three separate stars each: win, keep half the castle, beat the par time.
Twists live in a match's `rules` and apply to both sides: double shells, cheap Nippers, fog, fast tides, gulls, full purses, riptides, night, early king tides.
Beaches 2, 5 and 8 unlock Hermit, Starfish and Old Shellback. Progress is kept in the browser (`wrackline.coast`).

## Run

Open `game/index.html` in a browser. Keys: 1-5 send, G grow, B breakwater, P pause.

- `node --test tests/*.test.js` checks the rules.
- `node tools/balance.js 60` plays bots against each other and the three rivals, and on every beach (`40` takes about 40 seconds).
- `node tools/play.js <out dir> [beach 1-12] [width] [height]` taps through a real match in Chromium and saves screenshots.

`game/sim.js` holds the rules (deterministic, no drawing), `art.js` the sprites, `view.js` the beach, `audio.js` the sound, `main.js` the screens.
Not set up as an app: no ads, purchases, store listing or analytics.
