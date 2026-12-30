# Age of Crab (prototype)

First built as Wrackline. The folder, the storage keys, the statistics id and the playable link keep that name so nobody loses a run.

An original one-lane battle for phones. Two sandcastles face each other up and down one strip of beach.
You spend shells on sea creatures, they march, and the first castle to fall loses. A match takes four to five minutes.

What makes it its own game:

- **The tide.** Every half minute the sea covers the middle of the beach. Dashed lines show how far it will reach.
  Small creatures get dragged home, heavy ones hold, eels speed up, and Fiddlers stand still and stop slinging.
- **The wrack line.** The ebb leaves shells on the sand, and whoever walks over them gets paid.
- **The Breakwater.** A driftwood wall that keeps the creatures behind it safe from the water.
- **The bucket.** Tap the beach to lob water at a spot every ten seconds. It lands late, so aim ahead of a crowd. Rivals throw one too.
- **Castle growth is a choice.** Three growths, each offering three creatures, the same three to both sides.
- **King tides** from about three minutes in batter both castles, so no match drags on.

No code, art, names or sounds come from another game. Art is drawn by code in the studio pixel style; sound is synthesized.

## Two beaches

Picked on the title and used by Tide Runs and quick matches (`BEACHES` in `game/sim.js`). A saved run stays on its own beach.

- **Pail Cove:** daylight, ordinary tides.
- **Gull Point:** moonlight, gulls that snatch small creatures of either side, and shells worth double.

Twists live in a match's `rules` and apply to both sides: double shells, cheap Nippers, fog, fast tides, gulls, full purses, riptides, early king tides.
Every creature is open from the start. The old coast of 15 stops, its stars and the keepsakes are gone.

- **Shooters and their answer:** Fiddlers sling pebbles at a group but can only pinch what reaches them. Sponge Crabs take a third of the damage from shots, spray and buckets, and a third more from bites. Bots field them against shooters, and most Tide Run opponents bring one to someone who owns a Fiddler.
- **Bosses** (`BOSS`, in Tide Run): Mudge's mudslide on level 4, Brack's broadside or Gale's gust on 8, Queen Octavia's long arms on 12, then all four in turn. Each move is announced first and only hits the player's side. When its castle is half gone a boss wades onto the sand as a creature (`boss: true` in `UNITS`) and its move stops.
- **Daily Tide** (`daily` in `game/run.js`): a short run of four castles worked out from the local date alone, so it is the same for everyone. The day sets the beach, a twist, the captain, the power, a deck with a pair of joined charms, the four opponents (the last is a boss) and every offer. Opponents, offers and the stall have dice of their own, so nothing done in a fight changes them. The first finished try counts; after it the day can be practised. Results are kept on the device and shared as text (`shareText`), and any result keeps the streak. Check a change with `DAILY=1 node tools/spender.js day 120 lin` and `avg`: about a third should take all four castles and few none. Then run `node tools/days.js <today> 550`: it finds the days that are too hard and prints the list (`AGAIN`) that shuffles them again. The list ends on 1 July 2028.

## Tide Run

A roguelite climb (`game/run.js`). Beat an opponent's castle, pick a creature or a rank-up and then a charm, meet the next opponent. The run ends when your castle falls.

- **Opponents** are generated per level: one of seven decks, creature ranks, charms, a beach twist, a castle size and a skill. Every fourth level is a boss with its move; between bosses there is a choice of an ordinary opponent or a tougher one with a prize.
- **Charms** (`CHARMS`, 42 in three rarities) work for whichever side owns them, so opponents use the same ones. Charms with `needs` are only offered to a side that has that creature (`suits`). The Crab of Destiny (`u.fate`) grows from 2 to 12 and keeps half between fights. One a level can also be bought in the middle of a fight.
- **Joined charms** (`FUSIONS`): eleven pairs become something wilder when one side owns both parts, such as Ice Bucket and Lightning Tide freezing everyone in the water.
- **Captains** (`CAPTAINS`): picked before a run, each bends one rule for the player: more swaps, two buckets, a free turtle, triple shells, or an early storm charm.
- **Powers** (`POWERS`): one is picked before a run and sits on the big button. Bucket (soaks and slows), Beach Ball (rolls up the lane), Whistle (your creatures charge), Ice Cream (enemies stop fighting to eat it) or Moon Call (brings the tide in now). Charms tied to the bucket are renamed and reworked for the power held, and one that would do nothing isn't offered. Opponents always have the bucket.
- **Opponents keep few charms** and grow by a boost instead (`boost`), shown on their card: +6% health and damage a level, then much steeper from level 7. Charm combinations stay the player's trick. The mid-fight charm costs 30 more shells for each one bought before. Against raised Nippers, opponents often bring an Urchin.
- **Mutations** (`MUTATIONS`): harder runs that add up, 1 to 5. Mudge opens the first; beating Captain Brack at the highest one opens the next. Each is worth 15% more score.
- **The first run is guided** (`guide` in run.js, `stage()` and `coach()` in main.js): one button on the menu, one pick, and an arrow at what to tap. The Breakwater arrives on level 2, the mid-fight charm and a choice of opponents on level 3. Powers and beaches open after the first run, captains, bottles and the charm lists after the second or once Mudge is beaten. "Replay tips" under Creatures brings it back.
- **Castles in bottles** (`bottle`, `pack`, `unpack`): a finished run's castle can wash up in someone else's run from level 3, in place of the tougher opponent, and the game's bot plays it. They come from friends (a line of text pasted on the Tide Run screen), other people's best runs on the leaderboard, or your own earlier runs, and the card says which. In the app they go through `POST /bottle` on our stats server (`analytics/worker/src/bottle.js`).
- **The deck:** up to 8 creatures, 5 showing. Past five, a card just sent goes to the back of the line. Every creature adds 25 castle health, and a new one can be turned down for sand dollars.
- **The crown** (`CROWN`, level 12): beating Queen Octavia wins the run. Her crown goes to that captain (`wrackline.crowns`: captain to highest mutation), and the run can go on or end there.
- **A guided first run forgives one lost fight** (`retry`): the same opponent again with a mended castle.
- **The beach stall** opens after levels 2, 6, 10 and so on, or as a tougher opponent's prize. Sand dollars from wins buy creatures, ranks, a charm or a patch-up, or let a card go; that costs 2 more each time. Winning a level without its mid-fight charm pays 3 extra (`PAY.thrift`). A raised Nipper costs 20% more to send per rank; no other creature does.
- **Rally:** from level 3, a castle that loses a third of its health in one fight calls three free creatures, once, on either side.
- Opponents step up again after the second boss, because a good run stacks charms faster than they do.
- Castle damage carries over: 35% comes back after a win, 60% after a boss.
- **Leaderboard** (`game/board.js`): most levels beaten, then the quicker run. On the shared artifact each person keeps one row, their best; elsewhere the game lists this device's runs. Scores come from the player's browser and are not checked, so a public board in an app needs a server.
- A run is saved every two seconds and continues where it stopped.

**Quick match** meets a made-up player each time (`player` in `run.js`): a random handle, habits and a skill level. The game labels them as bots, and store text must never call them real people.

## Run

Open `game/index.html` in a browser. Keys: 1-5 send, G grow, B breakwater, V your power, P pause.

- `node --test tests/*.test.js` checks the rules.
- `node tools/balance.js 60` plays bots against each other and the three rivals, and on both beaches (add a part such as `at-gull` to run only that).
- `node tools/run.js 40` plays Tide Runs with four kinds of bot player and prints how far they get and which picks help.
- `node tools/play-run.js <out dir> [seconds] [width] [height]` taps through a Tide Run in Chromium.
- `node tools/play.js <out dir> [pail or gull] [width] [height]` taps through a real match in Chromium and saves screenshots.

`game/sim.js` holds the rules (deterministic, no drawing), `run.js` the Tide Run and the bots, `board.js` the leaderboard, `art.js` the sprites, `view.js` the beach, `audio.js` the sound, `main.js` the screens.
Not set up as an app: no ads, purchases or store listing.

## Web demo

`npm run build:web` makes `web/dist/`: the game with a thin layer from `web/`, meant for `ageofcrab/play/` on our site. One button starts the guided first run, it stops after three castles with Mudge next, and links the App Store.
Build it straight into a checkout of the site with `node scripts/build-web.mjs ../../zzakdim.github.io/ageofcrab/play`. `npm run test:web` plays it in Chromium, `node scripts/web-share.mjs` redraws the picture shown with a shared link.
It counts as its own game, `crabweb`, in our statistics (test data anywhere but our site), saves under `crabweb.` and keeps no statistics ID in the browser. After changing ids or screens in `game/`, run its tests.

## iPhone app

`app/app.js` holds what only the app has (settings, light ads, Remove Ads, a second copy of saves). `npm run build` makes `www/`, `npm run test:app` plays it with stand-in plugins. What is left before a release is in [SHIPPING.md](SHIPPING.md).
