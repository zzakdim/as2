# Hidden-role table (working title: Scheming Napoleon)

A party game for 5 to 10 people, each on their own phone, joined by a room code. Bots fill empty seats.
The table is flexible: teams, how the Keeper is chosen, letters, arrests and win conditions are all settings
in `game/rules.js`, and the "how this table plays" text is written from them. Our own rules are the defaults.

- `game/rules.js` settings, defaults, automatic values per table size
- `game/engine.js` one game; `view(S, seat)` is everything a seat may know
- `game/bots.js` bots, playing from `view()` only
- `game/hub.js` a room: joining, host, reconnecting, bots, timers (used by the server and by "Play with bots")
- `game/theme.js` every word of the theme; colors are at the top of `game/index.html`
- `server/` Cloudflare Worker, one Durable Object per room. The page is read from this public repo at the commit in `SITE_BASE`

```bash
node hidden_role/tests/engine.test.js
node hidden_role/build.js && node hidden_role/tests/solo.test.js
python3 -m http.server 8099 -d hidden_role/game &
(cd hidden_role/server && npx wrangler dev --var FAST_BOTS:1)   # then: node hidden_role/tests/phones.test.js
node hidden_role/tools/sim.js 1000 rounds=9 witness=off         # who wins, with any settings
```

House rules are general. The app, store page and help must not include or mention a preset, wording or
instructions for another publisher's game.

Starting balance (bots only, 500 games per size): the Bonapartists win about 45 to 55%. People will differ.
