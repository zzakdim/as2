# Magic Boba: Rush Hour (prototype)

An original café time-management game set in Magic Boba's night café, with the same regulars.
It's free, with ads. Customers come in, you take their order, then move the drink through four stations:

| Station | What you do | Graded on |
|---|---|---|
| 🛎️ Counter | Take orders; waiting guests show a patience ring | Wait: time from arriving to served |
| 🫖 Brew | Pick the tea, hold to pour to the ticket's line, pick milk and pour to the top line, add ice | Pour: tea and milk type, how close to each line, ice |
| 🧋 Toppings | Scoop toppings; cook the pearl pot and drain it while it's perfect (it keeps cooking while you work elsewhere) | Toppings: right scoops, pearl quality |
| 🥤 Shake | Stop the needle in the white box, then serve | Shake: timing |

Each drink scores 0–100 (the average of the four) and earns a tip. A day ends when every guest is served.
Tips buy upgrades (bigger pearl pot, comfy stools, tip jar, pearl timer). A new regular, tea or topping unlocks
on most days, and the first 7 days introduce the whole cast.

Ads: a rewarded ad doubles the day's tips; an interstitial plays between days (from day 3, every other day,
never with Remove Ads). Ads use the same native bridge as Magic Boba (`window.webkit.messageHandlers.boba`),
so the iOS shell in `magic_boba/ios` can host this game with a new bundle ID.

## Files

| File | What it is |
|---|---|
| `proto/engine.js` | Rules with no DOM: content and unlocks, seeded day schedule, pearl cooking, grading, upgrades |
| `proto/play.html` | The game |
| `proto/engine.test.js` | Rules tests: `node proto/engine.test.js` |
| `proto/ui.test.js` | Plays days 1–2 through the real UI with Playwright: `node proto/ui.test.js [screenshot-dir]` |
| `proto/build_artifact.py` | Inlines everything into `proto/dist/rush.html` for sharing |

Open `proto/play.html` in a browser to play. `?day=5` jumps to a day, `?seed=7` fixes the schedule.
Keys: 1–4 switch stations, hold Space to pour.

## Originality

The genre (take orders, build them across stations, get graded) is common. Everything here is our own:
the name, the night-café world and regulars from Magic Boba, the art, the stations (pearl pot, pour-to-line,
shake meter) and the numbers. Don't borrow names, characters, art or layouts from other restaurant games.

## Not built yet

Native iOS project, real AdMob units, Remove Ads purchase, audience age gate (Declared Age Range →
child-directed ad requests for under-13s), sound design, more days of content, and playtesting the pace.
