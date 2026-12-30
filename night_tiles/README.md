# Plum on the Roof: mahjong roguelike

Named by Lin on 2026-12-24 (it was "Night Tiles" before). The folder, the save keys and the artifact link keep the old name so nothing is lost.
The name is an old mahjong hand: Plum Blossom on the Roof, a win on 5 Dots (its dots look like the flower) drawn as the extra tile after four of a kind.

You run a tea house. Every table has a rent. Build mahjong hands (four sets and a pair) from your own case of tiles, swap what you
don't need at the cost of a cup of tea, grab tiles the guests throw, and pay with points times fan. The night market between tables
sells charms, tins, carving, guests and house upgrades. Three tables make a round, the third belongs to a landlord with a rule.
Eight rounds win. Design: the "Full list" tab of Lin's design doc. Look: "Matchbox", picked by Lin on 2026-12-22.

- `game/data.js`: everything there is to find, with its text and prices. `game/rules.js`: what a hand pays. `game/run.js`: a run,
  deterministic from its seed, plain JSON state (`Run.wake` after loading a save).
- `game/ui.js`, `screens.js`, `main.js`, `audio.js`: parts, screens, taps and saving, sound made by code.
- `art/`: the drawings, as code. `node tools/bake.js [sheet]` prints them to `game/img` (seven inks, see `ink.js`; skin has an eighth) and the app icon to `art/icon.png`. Change art there, never in `game/img`.
- `node --test tests/*.test.js`: rules. `tests/each.test.js` holds every charm, stick, landlord, guest and so on against its own text, and fails when a new one has no test. `node tests/ui.check.js`: the page, needs Playwright.
- `node tools/play.js <out dir> 390 844 7 5 garden`: taps through a run, takes screenshots, checks for overflow and small buttons.
- `node tools/balance.js 40 sharp garden`: bots (`eye` swaps like a person without hints). `node tools/charms.js 24 0/4`: what each charm is worth.
- `node tools/lords.js 60 0 sharp`: how often each landlord ends a run, and how that compares with no landlord.
- `node tools/sound.js`: renders the sounds and music. `node tools/hear.js <out dir> [name...]`: writes them as WAV files and prints how loud they are.
- `node tools/build.js`: one HTML file in `dist/`.
- The iPhone app: `app/`, `ios/`, `SHIPPING.md`. `npm run build` writes `www/`, `npm run test:app` plays it with stand-in plugins. `main.js` sees the app as `window.PlumApp` and works without it.
- Testing switch: tap the title picture seven times (or `?dev`). It opens everything and adds test buttons to Settings.
- Saves: `localStorage` key `nighttiles.v2`. Anonymous statistics go to `analytics/` as app `plum` (test data outside the app).

Fonts (SIL Open Font License): Alfa Slab One, Oswald, and a small subset of Noto Serif TC. If new Chinese characters are added, subset the font again.

## The plum

- Each table has one plum on its roof (`n.plum`). Any four of a kind brings it down: laid from the hand (instead of a drawn tile), a fourth added to a three, or grabbed from a guest (`dropPlum`). It is wild (`fin: 'plum'`), lasts one hand and never joins the case. A full hand with it is the pattern "Plum on the Roof". Bots get it about once in nine tables.

## Faces

- Every face is drawn by hand in `art/faces.js`: its own head, eyes, brows, nose, mouth and shadow. Nobody shares a part. Lin, 2026-12-24: "not reuse any direct asset on a face, like same exact eye style, lend a somewhat more handcrafted appearance". A new person needs a new drawing. Clothes, hair and hats are in `art/people.js`.
- `b` is a brush stroke that swells and thins, `rim` an outline that is heavier on the shadow side, `slit` an eye cut out of paper.
- No stereotypes, and Captain Ruler keeps the cream cap (a green one with a star read as a real army).

## Teaching

- "Play" starts a guided first table (`enterGuided` in `game/run.js` sets the tiles, `GUIDE` in `game/main.js` holds the words). "Learn to play" on the title starts it again without touching a run that is going.
- `s.know` counts the tables a new player has beaten. `NEWS` in `game/run.js` says when each extra turns up (boxes, Ready!, carver, sticks, guests, house). An ordinary run has everything.
- Hints (`marks` and `glows` in `game/main.js`): the guided table marks what to swap with ✕ and lights up what to grab, the next two tables only light up grabs, after that nothing. "Show hints" in Settings (off) brings all of it back. Lin, 2026-12-24: "the indicators of what to throw and stuff make it too easy, no thinking. maybe keep those on" for the tutorial.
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

2026-12-24, Lin: "its fun now. albeit a bit easy". Besides the hints, bots paid most early tables with one hand of three, so the rents went up: by two thirds in the early rounds and two fifths in the last (900 to 1,500 for the first table, softer on a first run). Over 140 runs a careful bot went from 14% to 10% wins, and from a median of 11 tables to 8, with the plum's help counted in. Silent House and Storm Warning ask for less, since they take the guests away.

2026-12-26, Lin: "spawn some subagents to bugtest and suggest potential improvements". Four agents: rules and scoring, a first-time player, breaking the screens, an experienced roguelike player. What changed:

- "Ready!" now lands on every tile it lists (`ctx.whole` makes a full reading win over an unfinished one that pays more). Grab previews count everything the grab brings. Thimble, Red Thread and Wind Chime work in seven pairs. A blue chop pours once a table, which ends an endless-tea loop. The market never offers the same charm twice or work that would change nothing.
- A second tap in the same spot within 0.4 seconds of a screen change does nothing (`stale` in `game/main.js`), so hurrying the count no longer pays the next hand. A new run asks before it replaces one that is going. Practice never overwrites tonight's first result, and an unfinished table from an earlier night can still be continued. Saved runs that cannot be drawn are dropped on load.
- Carver work and house upgrades show a card before they cost coins, like everything else in the market.
- 280 runs of the careful bot: 26 wins before, 35 after. The median went from 8 tables to 10, mostly from the plum on grabbed fours.

2026-12-28, Lin picked the first three ideas from that round (list: "Plum on the Roof: ranked improvements" in Claude Docs):

- **Tables of two or three hands.** A hand that leaves rent to pay is followed by 4 more teas (`REFILL`; 1 under Tea Shortage, with rents a quarter lower). Rents are about twice what they were (1,500 to 3,000 for the first table, 53,000 to 110,000 for the last round). The plan was 1.6 times, but the new "Ready!" pays so much more that bots won 25% of runs there, against 15% before. A first run starts softer (`SOFT`), and Rush Hour asks for a sixth of the rent.
- **"Ready!" pays by risk** (`readyPays`): ×3 when waiting for one kind of tile, ×2 for two, ×1.5 for more. The card lets the player choose what to wait for (`calls`). Tiger Mask doubles it.
- **Burn the Case** takes 12 tiles of a suit, not all of it. Rent still goes up by a quarter: with half, bots that took it won 5% of runs, against 14% with a quarter and 17% without the bargain.
- Careful bot, Garden case: one-hand tables 70% before, 46% now; wins 15% before, 17% now; median tables 11 before, 8 now. A slip-prone bot on a soft first run beats table 6 in 92% of runs (77% before).

2026-12-29, Claude picked four more from the same list (Lin: "i think i can trust claude to take a more active role"):

- **Landlords.** Mister Hush allows one grab a hand instead of none: bots lost 49% of his tables, now 18%. Colonel Frost, The Movers, Baroness Creep, Penny Pike and Tight Cuffs did next to nothing (4% to 8%, against 5% with no landlord) and now cost 6% to 20%, against 3%. Under The Movers a charm is out until the table ends (`n.out`, `Run.down`). `Run.quiet` says when nobody may grab.
- **A free box** for paying three times the rent (`GIFT`): about 1 table in 20 for a sharp bot. **The wall** in the cabinet keeps the ten best hands of all runs (`sv.meta.wall`).
- **Charm cards in the market** say what the last five hands would have paid with that charm and without it (`s.memos`, `Run.withCharm`).
- **Cases run from easy to hard:** Garden, Harbor, Fortune-teller, Merchant, Short, Old master, by how far bots get. Old master has 6 more cups of tea instead of 4. A case that was open stays open.

2026-12-30, Claude played it as somebody who has never seen mahjong (Lin: "figure out whatsnext, test, build, think, ponder! go!"):

- **The last screen** lists the last table hand by hand (`n.log`), what the landlord's rule took (`free`: the same hand without the rule), how much was missing, and one tip that fits (`lesson`). A run that ended with 66 coins unspent used to be told to "pick charms that want the same thing". Every landlord has a `tip`, also on their card at the table. `Run.weakest` finds the charm that did the least for the last five hands.
- **Pass one charm on.** When a run ends, one charm can go to the next run (`meta.heir`, `Run.passCost`: market price plus 2, out of the first coins). Free, or for the starting coins only, bots won 19% instead of 15% and the median went from 8 tables to 13. At this price 160 pairs of runs came out the same with and without: 14% wins, median 8. Not in Tonight's table, where everybody starts the same.
- Charms the player has never owned say what they do right in the market. The first lesson shows all three dragons and says that fan multiplies. A grab lights up loose tiles before tiles that already sit in a set.

Same day, the middle of a run (Lin: "ok keeeep chugginggg"). Over 120 bot runs the shelf was full by round 2, and from round 3 on only one market in three changed it, so tables and markets felt alike:

- **A knock at the door** (`KNOCKS` in `game/data.js`, `knock` and `answer` in `game/run.js`). The landlord beaten last round comes back after the first table of the next one. Take the dare (their rule at table 2 as well, for one of three uncommon or rare charms), buy the one thing only they sell, or send them away. On a first run it waits until `know` is 6.
- 160 runs of the careful bot (`KNOCK=no|deal|dare`, or empty to choose by how the last table went): 14% wins without it, 14% choosing, 16% always daring; median 8, 8 and 7 tables. The sharp bot over 300: 16% without, 17% with. With polished charms as the prize, always daring won 23%, so the prize is plain.
- Worth knowing: the plum is in about a third of all full hands (4 tables in 10), so the hand the game is named after is also its most common one.
