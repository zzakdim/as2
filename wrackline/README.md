# Wrackline (prototype)

An original one-lane battle for phones. Two sandcastles face each other up and down one strip of beach.
You spend shells on sea creatures, they march, and the first castle to fall loses. A match takes four to five minutes.

What makes it its own game:

- **The tide.** Every half minute the sea covers the middle of the beach. Dashed lines show how far it will reach.
  Small creatures get dragged home, heavy ones hold, eels speed up, pelicans fly over.
- **The wrack line.** The ebb leaves shells on the sand, and whoever walks over them gets paid.
- **The Breakwater.** A driftwood wall that keeps the creatures behind it safe from the water.
- **The bucket.** Tap the beach to lob water at a spot every ten seconds. It lands late, so aim ahead of a crowd. Rivals throw one too.
- **Castle growth is a choice.** Three growths, each offering two or three creatures.
- **King tides** from about three minutes in batter both castles, so no match drags on.

No code, art, names or sounds come from another game. Art is drawn by code in the studio pixel style; sound is synthesized.

## The coast

Twelve beaches and three bosses played in order (`COAST` in `game/sim.js`), three separate stars each: win, keep half the castle, beat the par time.
Twists live in a match's `rules` and apply to both sides: double shells, cheap Nippers, fog, fast tides, gulls, full purses, riptides, night, early king tides.
Cockle Flats, Quick Waters and Riptide Narrows unlock Hermit, Starfish and Old Shellback. Progress is kept in the browser (`wrackline.coast`).

- **Bosses** (`BOSS`): Mudge's mudslide, Brack's broadside, Gale's gust. Each move is announced first and only hits the player's side.
- **Daily Tide** (`daily`): foe, two twists and seed come from the local date alone. Every creature is in and keepsakes are off, so it is the same for everyone. There is no server, so results are shared as text.
- **Keepsakes** (`SHELVES`): five shelves opened by stars, one of two on each. Daily wins count, and so does losing a beach with the rival under half.

## Tide Run

A roguelite climb (`game/run.js`). Beat an opponent's castle, pick a creature or a rank-up and then a charm, meet the next opponent. The run ends when your castle falls.

- **Opponents** are generated per level: one of seven decks, creature ranks, charms, a beach twist, a castle size and a skill. Every fourth level is a boss with its move; between bosses there is a choice of an ordinary opponent or a tougher one with a prize.
- **Charms** (`CHARMS`, 27 in three rarities) work for whichever side owns them, so opponents use the same ones. One a level can also be bought in the middle of a fight.
- **Rally:** from level 3, a castle that loses a third of its health in one fight calls three free creatures, once, on either side.
- Opponents step up again after the second boss, because a good run stacks charms faster than they do.
- Castle damage carries over: 35% comes back after a win, 60% after a boss. Keepsakes are off, so runs compare fairly.
- **Leaderboard** (`game/board.js`): most levels beaten, then the quicker run. On the shared artifact each person keeps one row, their best; elsewhere the game lists this device's runs. Scores come from the player's browser and are not checked, so a public board in an app needs a server.
- A run is saved every two seconds and continues where it stopped.

**Quick match** meets a made-up player each time (`player` in `run.js`): a random handle, habits and a skill level. The game labels them as bots, and store text must never call them real people.

## Run

Open `game/index.html` in a browser. Keys: 1-5 send, G grow, B breakwater, V bucket, P pause.

- `node --test tests/*.test.js` checks the rules.
- `node tools/balance.js 60` plays bots against each other and the three rivals, and on every beach (add a part such as `coast1`, `daily` or `keeps` to run only that).
- `node tools/run.js 40` plays Tide Runs with four kinds of bot player and prints how far they get and which picks help.
- `node tools/play-run.js <out dir> [seconds] [width] [height]` taps through a Tide Run in Chromium.
- `node tools/play.js <out dir> [beach 1-15] [width] [height]` taps through a real match in Chromium and saves screenshots.

`game/sim.js` holds the rules (deterministic, no drawing), `run.js` the Tide Run and the bots, `board.js` the leaderboard, `art.js` the sprites, `view.js` the beach, `audio.js` the sound, `main.js` the screens.
Not set up as an app: no ads, purchases, store listing or analytics.
