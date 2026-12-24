# Night Tiles (placeholder name): mahjong roguelike

You run a tea house. Every table has a rent. Build mahjong hands (four sets and a pair) from your own case of tiles, swap what you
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
- `node tools/sound.js`: renders the sounds and music. `node tools/hear.js <out dir> [name...]`: writes them as WAV files and prints how loud they are.
- `node tools/build.js`: one HTML file in `dist/`.
- Testing switch: tap the title picture seven times (or `?dev`). It opens everything and adds test buttons to Settings.
- Saves: `localStorage` key `nighttiles.v2`. No stats are sent yet; add the Cloudflare hook with the app.

Fonts (SIL Open Font License): Alfa Slab One, Oswald, and a small subset of Noto Serif TC. If new Chinese characters are added, subset the font again.

## Teaching

- "Play" starts a guided first table (`enterGuided` in `game/run.js` sets the tiles, `GUIDE` in `game/main.js` holds the words). "Learn to play" on the title starts it again without touching a run that is going.
- `s.know` counts the tables a new player has beaten. `NEWS` in `game/run.js` says when each extra turns up (boxes, Ready!, carver, sticks, guests, house). An ordinary run has everything.
- On the table: `advice` picks the tiles marked ✕, `helping` says what each charm does for the hand (reasons are in `IDLE` in `game/data.js`), and `why` in `game/screens.js` is the line-by-line breakdown.
- Players "swap" tiles. Guests "throw" them. Keep the two words apart.
- `tools/builds.js`: how far a bot gets when it commits to one way of building. Rerun it with `tools/charms.js` after changing charms.

## Sound

- Direction: "Late tea house", picked by Lin on 2026-12-24 over "Midnight radio" and "Matchbox band". Plucked strings, bamboo tiles, old brass coins, small temple bells, rain outside. Everything is in D F G A C.
- `node tools/sound.js [wav dir]` renders `game/sounds.js` from the recipes in that file (needs ffmpeg; instruments are in `shipping-kit/sound/synth.js`). `game/audio.js` plays it and pitches single notes along the scale.
- Four tunes: `table` (title and the first table of a round), `late` (second table), `market`, `landlord`. `render` in `game/main.js` picks one.
- Counting: coins clink on every step, more of them as the hand nears the rent. Then `Sound.pour(share)` plays one of four payouts by how much of the rent the hand covers: small (under 30%), good, big (all of it), huge (twice). The paid number rolls for as long as it lasts, and a tap ends it.
- Keep it coins and bells. No slot-machine sounds (age rating).
- With the testing switch on, Settings has buttons that play all four. `node tools/hear.js <out dir>` measures them.

## Playtests

2026-12-23, a first-time player (an agent told to know neither mahjong nor Balatro): learned sets, points times fan and charms in three tables, then lost a hand to "Ready!" without knowing a miss pays nothing. So "Ready!" now shows the chances and the cost before the call, each drawn tile stays visible, and a player can give up part way and keep the tea. The line under the score (`extras`) lists what a hand gets on top of its sets, so the labels add up to the total.

Same day: that player cleared every table of round 1 with one hand, so early rents went from 600 to 900 (the guided table stays at 600, and a first run still pays less), and every 3 teas left at the end of a table now earn a coin.

2026-12-23, Lin after playing: "its fun! i still dont understand the guests". So a thrown tile you can't use is faded, one you can use shares a color with the two of yours it joins, the seat says what the grab makes, and a guest's card lists which of their tiles would help the hand right now (`Run.hopes`).

Same day, Lin: "the boss condition isnt shown, and does it apply?". The street showed the landlord's rule in full before tables 1 and 2, where it doesn't count. Now the street leads with the table you are at, and the landlord's card says "Only at that table". Loose tiles a landlord bans no longer pay through Stone Soup.
