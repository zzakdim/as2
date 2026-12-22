# Mahjong Night (working title): prototype

Real 4-player mahjong, taught in five steps. Each step is a full table that adds one idea;
step 5 is Hong Kong rules with fan scoring. Plan and research: the "Mahjong game:
pre-construction checks" doc in the project thread.

| Step | Name | Tiles | Hand | New idea |
|---|---|---|---|---|
| 1 | Triples | dots + bamboo | 5 (a triple + a pair) | draw one, throw one |
| 2 | Runs | dots + bamboo | 8 (2 sets + pair) | runs like 3-4-5 count |
| 3 | Grab it | dots + bamboo | 11 (3 sets + pair) | pong a discard, win on a discard |
| 4 | Full hand | 3 suits + winds + dragons | 14 (4 sets + pair) | chow from the left, kong |
| 5 | Hong Kong | + flowers | 14 | fan scoring, at least `minFan` (1) to win |

Win 3 rounds on a step to open the next.

**Intro (from zero).** The first tap on Play opens a 10-screen hands-on intro: what mahjong is, suits,
"tap the 7 Bamboo", four of every tile, tap a set, tap a pair, set + pair wins, draw one and throw one,
win. Skip on every screen; "How to play" on the table list replays it. Each of tables 2-5 shows a
short "New at Table N" card the first time it opens.

| File | What it is |
|---|---|
| `engine.js` | Rules for all five steps, deterministic (seeded). Shanten, win check, HK fan scoring. |
| `bots.js` | Table bots and the confidence assist (`TARGETS` = target win rate per step, tune here). |
| `room.js` | One table: seats, bot timing, timeouts, views per seat. Same code solo (in the page) and online. |
| `tiles.js` | Our own SVG tile faces. |
| `play.html` | The game: title, step ladder, "finding a table", table, coach tips, result sheet. |
| `sim.js` | Bot-vs-bot simulation: win rates with and without the assist. `node sim.js 150 123` |
| `*.test.js` | `engine.test.js`, `room.test.js`, `ui.test.js` (plays every step through the page in Chromium), `intro.test.js` (walks the intro). |

Open `play.html` in a browser. `?dev` unlocks every step and shows the assist knobs with a
target-win-rate slider. `?fast` makes bots instant (tests). `?server=http://localhost:8787`
plays on the online server instead (`../server`, `npx wrangler dev` there).

## Bots and the assist

Seats that aren't real people are filled with table bots. Views never say which seats are bots.
When one real person sits with bots, the assist steers that person toward the step's target win rate
(`bots.js` `TARGETS`: 55% / 50% / 45% / 38% / 33%) from their last 10 rounds:
bots sometimes pass on winning with that player's discard or skip a self-drawn win, sometimes throw
a tile the player needs, the player's draw is sometimes swapped for a useful tile, and bots play a
little worse. Below target it helps more, above target it switches off. Bots play the same for
payers and non-payers. No money, prizes or betting at any table.

## Online (../server)

Cloudflare Worker + Durable Objects (`mahjong-night-tables`). Live at
https://mahjong-night-tables.bonepile-games.workers.dev, which also serves this game page
(fetched from the repo at the commit in `SITE_BASE`), so playing from there is online by default.
Elsewhere `?server=URL` turns online on; `?offline` forces solo. If the server can't be reached,
the game quietly seats you at a solo bot table.

- Public tables: `/match?step=N` hands out the table still filling for that step. Real players wait
  up to 4 s for each other, then bots fill the empty seats.
- Friend tables: "Play with friends" on the table list. The host gets a 5-letter code
  (`POST /friends`), friends join with it (`GET /friends/CODE`), the host taps Start and bots take open seats.
- Reconnect: each install has a random token. A dropped player's seat is held 90 s (timeouts play for
  them), then a bot takes over; coming back with the same token returns them to their seat. The page
  reconnects by itself with backoff and when the app comes back to the foreground.
- Timeouts: 20 s turn, 7 s claim. A table with nobody connected pauses and is forgotten after 3 min.
- The assist only runs when one real person is at the table.

Tests: `server/hub.test.js` (Node), `proto/online.test.js` (two browsers against `npx wrangler dev`).
