# Kindred: game (web layer)

Sort word cards into their categories, solitaire style. The same code runs in a browser and inside
the iOS app (a native Swift shell around a web view, copied from Magic Boba).

| File | What it is |
|---|---|
| `engine.js` | Rules (trays, piles, deck) + solver + casual "stuck rate". Deterministic. |
| `decks.js` | Category content, grouped into chapters ("trips"). `clash` marks categories that must never share a level; `FAIR` holds per-category `avoid` (words another category could honestly claim, dropped when both are in a level), `lures` (decoys from level 15, explained on the win screen) and `hard` (knowledge-heavy topics: 1 per level from 15, 2 from 23, 3 from 32; see `hardFor` in generate.js). |
| `generate.js` | Builds `levels.json` / `levels.js`: one difficulty curve, many seeds per level, only solver-proven deals kept |
| `play.html` | The game: title, trips (postcards), board, hints, rewind, win postcard, settings, native bridge |
| `levelgen.js` | Shared level-building blocks (difficulty spec, category/word picking with fairness rules, deal + solver check) |
| `daily.js` | Daily puzzle: one solver-proven level per local date, trips in rotation; streaks |
| `postcards.js` | Ink drawing per trip, 10 pieces; each level won adds one |
| `sound.js` | Synthesized paper/stamp/chime sounds |
| `engine.test.js` | Rules and solver tests: `node engine.test.js` |
| `playthrough.test.js` | Plays every level's solution through the real UI in headless Chromium |

## Rules in one breath

Trays on top start empty. A category card opens a tray; its words then go in; a full tray is finished
and empties. In the piles, a word can sit on a word of the same category or on its own category card;
only a category card starts an empty pile. Tap the deck to turn cards; it recycles forever, so there is
no move limit. Undo is free. Hint shows the next move from the solver; if the position can no longer be
won, Hint and the "No moves left" sheet go back to the last winnable spot.

## Fair-ads plan (decided 2026-12-08)

No forced ads before level 10 is won; then at most one between-level ad every 3 wins and never two
within 3 minutes. Hints and the extra tray cost an optional rewarded ad after level 10. Remove Ads
($4.99) removes the between-level ads and makes hints and extra trays free.

## Play

Open `play.html` in a browser. `?dev` unlocks every level in Trips and logs analytics events.
