# In-house game analytics

Anonymous gameplay events from every game go to our own Cloudflare Worker (`worker/`), which stores them in
D1 (Cloudflare's SQLite) and serves a dashboard. Free tier, no third-party SDK, data we own.
App Store Connect Analytics stays the source for downloads and store conversion; this covers what players do
in the game: daily players, retention, level funnels, any event split by any of its fields.

```
games ──POST /e──▶ game-stats Worker ──▶ D1 (events table)
                        │
games ──POST /rank──▶ game-stats Worker ──▶ D1 (scores table) ──▶ "top 12%" back to that player only
you ──GET /──────────▶ dashboard (asks for DASHBOARD_KEY) ──GET /api/*──▶ D1
```

## What is collected (kid-safe)

- Only the events the games already log for TelemetryDeck (`level_start`, `level_win`, `app_open`, …) and
  their fields, plus app version, platform, OS version, device model, and the phone's language and region *setting*.
- The install ID is random and SHA-256 hashed with the game's name before it leaves the phone. It can't be
  linked to a person, the advertising ID or another game.
- The Worker stores no IP address and no location; request bodies are never logged.
- Debug builds and browser previews are marked as test data and kept out of the dashboard by default.
- Events older than 400 days are deleted daily (`KEEP_DAYS` in `wrangler.toml`).

App Privacy answers don't change: this is the same "Usage Data / Product Interaction, not linked to you, not
used for tracking" already declared for TelemetryDeck. The privacy pages on zzakdim.github.io should name
Cloudflare as a second processor before the endpoint goes live (wording below).

## Layout

| Path | What |
|---|---|
| `worker/src/index.js` | Worker: `POST /e` ingest, `GET /` dashboard, `GET /api/*` queries, daily clean-up |
| `worker/src/ingest.js` | Validates and trims a batch (pure, tested) |
| `worker/src/rank.js` | Private rankings: boards per game, score checks, "top X%" (pure checks + SQL, tested) |
| `worker/src/queries.js` | Dashboard SQL: daily players, retention cohorts, event types, breakdowns |
| `worker/src/dashboard.html` | The dashboard page (no data in it; asks for the key) |
| `worker/schema.sql` | D1 table and indexes |
| `client/home-analytics.js` | JS client (Pup Blast, Mole Patch, Good Genes) |
| `client/HomeAnalyticsSink.swift` | Swift client (Magic Boba, Kindred, Muster) + `FanOutSink` |
| `tools/sync.js` | Copies the clients into the games; `--endpoint URL` sets the ingest URL everywhere |

How the games use it: Pup Blast and Mole Patch's `analytics.js` create a `HomeAnalytics` next to TelemetryDeck
and forward every event (reusing the install's start day). Good Genes calls it directly (`track()` in
`game.js`). Magic Boba and Kindred send to both through `FanOutSink`; Muster only to ours.
**While `ENDPOINT` is empty (as committed), nothing is stored or sent**, so this is safe to ship before setup.

## Private rankings ("You're in the top 12% of players!")

`POST /rank` takes one score for a board and answers only where it stands: `{ players, top, beat }`. Nobody can
read a list of players or anyone else's score, so there is no public leaderboard. Each install keeps one row per
board at its best score (same anonymous install hash as the events). `top` stays `null` until a board has 10
players. Boards are declared per game in `rank.js` (`BOARDS`); today only Mole Patch: `levels` (levels cleared,
refreshed at most every 12 hours) and `daily:<day>` (Daily Patch solve time, accepted only for today ±1 day,
deleted after 45 days). The JS client's `rank(board, score)` resolves `null` while the endpoint is empty or the
Worker can't answer, so the game falls back to the player's own records. Nothing to set up beyond the steps below:
`npm run db:init` creates the `scores` table too (run it again on a database made before rankings existed).

## Invite codes (Mole Patch's Snowy Mole)

`POST /invite/code`, `/invite/status` and `/invite/redeem` (`worker/src/invite.js`, tables `invite_codes` and
`invite_redeems`). Each install can get one 6-character code (no 0/O/1/I/L). A friend types it in the game's
Settings; the game redeems it once the friend has cleared Level 1, and the inviter sees `friends > 0` on their next
open. Both then unlock the Snowy Mole skin. A player can redeem one code, never their own. Only install hashes are
stored. While the routes aren't deployed (status answers 404) the game hides all of it. Games allowed: `INVITE_APPS`.

## Castles in bottles (Age of Crab)

`POST /bottle` (`worker/src/bottle.js`, table `bottles`). The app leaves the castle from its best run and gets up to 12 other
players' castles back, which its bot then plays as opponents. A bottle holds a made-up name, creatures and charms, under a random
ID of its own. Deployed 2026-12-29 with Lin's OK; the live Worker equals `worker/src`.
To turn it off, roll the Worker back to version `cd7aa406-22cc-4e58-97be-1cccb08fd750`; the app then goes back to a player's own castles.

## Live setup (done 2026-12-16)

- Worker `game-stats` on Lin's Cloudflare account: https://game-stats.bonepile-games.workers.dev/ (dashboard), `/e` (ingest).
  The account's workers.dev name was changed from the email-based default to `bonepile-games`.
- D1 database `game-stats` (id in `wrangler.toml`), daily clean-up cron 04:17 UTC.
- The dashboard key (`DASHBOARD_KEY` secret) was given to Lin in the project thread; it is not in the repo.
- Deployed through the Cloudflare connector (API upload of the files in `worker/src`, `rank.js` included). To redeploy from a
  computer instead: `npx wrangler login && npm run deploy` in `worker/` (keep the secret; wrangler doesn't touch it).
- The clients' endpoint is set, so each game sends events from its next build on.

## Setting it up again from scratch (needs a Cloudflare account)

1. Sign up at dash.cloudflare.com (free plan, no card needed).
2. On the Mac, in `as2/analytics/worker`:
   ```bash
   npm install
   npx wrangler login                      # opens the browser to approve
   npx wrangler d1 create game-stats       # copy the database_id it prints into wrangler.toml
   npm run db:init                         # creates the table in the remote database
   npx wrangler secret put DASHBOARD_KEY   # paste a long random string (openssl rand -hex 24)
   npm run deploy                          # prints https://game-stats.<account>.workers.dev
   ```
3. Point the games at it and commit:
   ```bash
   node analytics/tools/sync.js --endpoint https://game-stats.<account>.workers.dev/e
   cd analytics && npm test
   ```
4. Update the privacy pages, then ship each game's next update as usual. Open
   `https://game-stats.<account>.workers.dev/` and enter the key to see the dashboard.

## Free-tier budget

Workers free: 100,000 requests a day (a request is one batch of up to 100 events).
D1 free: 100,000 rows written a day; each event writes 1 row + 2 index entries, so about 33,000 events a day,
roughly 300 to 600 daily players. 5 GB storage, 5 million rows read a day. Past that, the Workers paid plan is
$5 a month, or the Worker can be changed to keep daily rollups instead of raw events.

## Local testing

```bash
cd analytics && npm test                  # ingest + SQL (Node's built-in SQLite) + client tests + copy check
cd worker && npm install
echo DASHBOARD_KEY=localtestkey > .dev.vars
npm run db:init:local && npx wrangler dev # http://localhost:8787, key: localtestkey
```

## Privacy page wording (add under the TelemetryDeck section)

> **Our own gameplay statistics (Cloudflare).** The game also sends the same anonymous gameplay statistics
> to our own server, run on Cloudflare Workers. They carry a random install number that is scrambled
> (hashed) on your device, the app version, the device model and system version, and the language and region
> set on the phone. No names, emails, advertising IDs, IP addresses or locations are stored, the data is
> never sold or used for advertising, and it is deleted after about 13 months.

## Where do new players stop?

Read installs one by one while there are only a few. Every game sends `app_leave` when the app goes to the background, with
the screen, the level and the seconds since the session began, so an install's last `app_leave` is where it stopped. (Pup
Blast, Mole Patch, Magic Boba, Age of Crab, Kindred, Muster and Mahjong Night, in builds made after 2026-12-30; not in
the 1.0 of the last three, where the last `screen_view`, `level_start` or `round_end` is the closest thing.) Other early steps: `tutorial_step`,
`tutorial_miss` and `tutorial_skipped` (Pup Blast), `guide_step` and `guide_done` (Mole Patch), `tutorial_done` (Magic Boba).

```sql
SELECT substr(user, 1, 6) AS who, datetime(ts / 1000, 'unixepoch') AS at, version, lang, type, props
FROM events
WHERE app = 'pupblast' AND test = 0 AND platform IN ('iOS', 'iPadOS') AND ts < (
  SELECT min(e.ts) + 1800000 FROM events e WHERE e.app = events.app AND e.user = events.user)
ORDER BY user, ts;
```

Not every install is a player. Installs that appear within minutes of a submission, open every setting or tap every product
are probably review devices, and testers' phones look like players too. Check the submission times before counting anyone.
