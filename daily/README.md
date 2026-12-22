# The daily page ("Today's four", working title)

One web page with today's puzzle from four games: Mole Patch's Daily Patch, Kindred's daily puzzle, Mahjong Night's Daily Deal and
Age of Crab's (`wrackline/`) Daily Tide. Nothing to install and no account. **Not public yet: it goes on the site only with Lin's OK.**

    node daily/build.mjs                          # writes daily/www/ (not committed)
    node --test daily/tests/daily.test.js         # plays the built page in a browser (needs playwright)

- `hub/`: the page. It works out today's garden, trip, beach and deal from the date, opens a game in a frame, and reads each
  game's own save in this browser to show results, the streak and one text to share.
- `shims/`: small scripts added to a copy of each game. They open today's puzzle (or a short practice), lead every exit back to the
  page, and hide what only makes sense in the app (shop, ads, invites, rating). The games' own folders are not changed.
- `build.mjs` stops with a message when a game no longer has something its shim needs.

Decisions:
- All four turn over at the player's own midnight. In the app, Mahjong's deal turns over at midnight UTC; the deal for a date is the same.
- **No play statistics are sent** (`shims/no-stats.js`), so web visits can't mix with the apps' player numbers. Counting visits would
  need its own app id in `analytics/` and a redeploy.
- Hints are free here; there are no ads and no purchases.
- Only games that are live get an App Store link (`app` in `hub/app.js`). Add the others when they launch.
- To go live: copy `daily/www/` to `daily/` in zzakdim.github.io. The shared text adds the address only when served from there.
