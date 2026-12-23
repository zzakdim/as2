# Magic Boba: game (web layer)

The complete game: rules, levels, visuals, sound and menus. The same code runs in a browser (the Claude
artifact) and inside the iOS app (`../ios`, a native Swift shell around a web view).

| File | What it is |
|---|---|
| `engine.js` | Rules (pouring, pearls sink, order cups) + BFS solver + random-play "stuck rate" |
| `generate.js` | Builds the test pack: deals many random seeds per level spec, solves each, keeps the one closest to the target move count |
| `levels.json` / `levels.js` | Generated pack (same data; `.js` is for the browser) |
| `play.html` | The game: title screen, level map, regulars, shop and café décor, settings, tutorial coach, the board, controller/keyboard focus ring, iCloud save merge, and the native bridge |
| `concepts.js` | Which mechanics a level uses, and the "introduced mechanics keep coming back" coverage check |
| `daily.js` | Daily Brew: picks and recolours a campaign level from the UTC date (always solvable) |
| `winter.js` | Winter Café event (1 Dec to 18 Jan, local date): 12 campaign levels a season, recoloured into six winter flavours (always solvable); prizes at 6 and 12 |
| `grade.js` / `badges.js` | Hard and Super Hard badges: `node grade.js` replays every level with the casual-player model (careful with fat and one-way jars) and writes `badges.js` (50%+ of runs stuck = Hard, 70%+ = Super Hard; never on lessons or before level 20). Rerun it after regenerating levels |
| `endless.js` | Endless mode: the opening shelf, the order queue and the delivery after each drink (always fair) |
| `playthrough.test.js` | Taps every level's solution through the real UI: `node playthrough.test.js [from] [to]` |
| `audio.js` / `fx.js` | Synthesized sound, music and rain ambience / particles and floating text |
| `engine.test.js` | Rules and solver tests: `node engine.test.js` |
| `ui.test.js` | End-to-end player-flow tests with a fake iOS bridge: `node ui.test.js` |
| `monkey.test.js` | Random-input stress test with state/screen invariants: `node monkey.test.js 1500 <seed>` |

## Play

Open `play.html` in a browser (works straight from the file system). To play on a phone:

```bash
cd magic_boba/proto && python3 -m http.server 8000
```

then open `http://<your-computer-ip>:8000/play.html` on the phone.

## Regenerate levels

```bash
node magic_boba/proto/generate.js
```

The campaign is one continuous curve of 160 levels (161-200, added in 1.3, stay at the top of that curve: `node generate.js --from 161` regenerates only those and keeps 1-160 exactly as shipped), built by `campaign()` in `generate.js` (no worlds, no
bosses). Each mechanic in `MECHANICS` debuts on a gentle lesson level at its `at` level, is practised on the next
two levels, and then stays in rotation: each level stacks the mechanics that have waited longest, preferring
pairings that have been used least, so the mixes keep changing. Flavours (3 → 9), stacked mechanics (0 → 3), the
trap floor and the frustration cap all rise smoothly. Every mechanic comes back within 8 levels all the way to the
end; `concepts.js` checks this and the generator refuses to write a campaign with a gap. Preview the plan without
generating: `node generate.js --plan`.
Boards with more than 8 cups use the fast any-solution solver (`solveAny`) instead of the exact one. If a level
can't be dealt within its frustration cap, the generator relaxes the trap floor and finally adds one spare cup.
`EXPERIMENTS` holds trial mechanics (fat jars) written to `experiments.json`; they show in dev mode only. Finished levels are
cached in `levels.cache.json`, so a rerun only redoes levels whose spec changed. Each level gets:

- `optimal` – fewest possible moves (proven by the solver; drives the star rating)
- `branching` – average legal moves per position (higher = more choice)
- `randomPlayStuckPct` – % of random playthroughs that dead-end: how many wrong turns a level has
- `casualStuckPct` – % of casual-bot playthroughs that get stuck: how frustrating it is

Each level has a ceiling on `casualStuckPct` (its tier: easy 5 / normal 25 / tough 40 / hard 50) so no level
needs an ad, and later levels have a floor on `randomPlayStuckPct` (`minTrap`) so they can't come out trivial.

## Rules implemented

- Cups hold 4 layers. Pour the top run of one ingredient; as much as fits moves.
- Liquids pour onto an empty cup, the same liquid, or a pearl bed.
- **Pearls** pour into any cup with room and **sink below the liquid**.
- **Sparkle soda** pours onto any cup with room and **floats on top**. Other liquids poured onto it slide
  underneath, and must match the layer under the soda.
- **Sort mode:** win when every cup is full of one ingredient.
- **Orders mode:** customers wait at the counter (`slots` at a time), each showing an order card (a recipe,
  bottom → top). The moment any jar on the shelf holds exactly that recipe, the customer takes it: the jar
  leaves the shelf for good and the next customer steps up. Win when everyone is served. Normally a liquid only
  pours onto the same liquid, but a pour is also allowed when the jar then holds the start of a drink a customer
  at the counter ordered (e.g. moon milk onto black tea for a tea-and-milk order). That's how layered drinks get built.
- **Every special cup has a job.** A cup is finished when it's full, to its own size, of one flavour, and a cup
  only counts as done (glows and stays put) once every layer of its flavour is finished (`engine.finished`).
  Normal flavours have 4 layers and finish in one cup; the generator gives one flavour extra layers so each odd
  jar is needed (`spec.extra`):
  - **Tall jar** (6): one flavour has six layers and only the tall jar fits them all. It starts with two layers
    dealt in, which have to be dug out first. On customer levels, one customer orders a six-layer drink.
  - **Half jar** (2): one flavour has six layers, so it finishes as a full cup plus the full half jar.
  - **Single jar** (1): one flavour has five layers: a full cup plus the single jar.
  - Otherwise odd jars and bonus vials must end empty. On customer levels half and single jars stay scratch space.
- **Served jars leave a coaster:** when a customer takes a jar, its spot becomes an empty coaster, so nothing on the
  shelf moves and you can keep playing while the jar flies to them.
- **Locked cups** open once you've finished N cups (or served N customers); the badge counts down.
- **Cracked cups** take a limited number of pours (in or out), shown as pips under the cup; the cracks spread as it
  wears, and when spent it's out of play. Cracked cups always come with a normal spare and never with soda.
- **Locked and cracked spare cups are needed:** the generator only keeps deals that can't be solved without them
  (`needsCups`: the solver finds no solution with those cups removed). The lock lesson (level 30) is exempt; if no
  such deal is fair enough, casual-stuck may go 20 points over the cap, and as a last resort the cup is optional
  (`stats.cupNotNeeded`).
- **Fog** (from level 31): only each cup's top layer shows. When everything visible has been poured off, exactly one
  more layer is uncovered (two of the same flavour are never revealed together). Uncovered layers stay uncovered,
  even after an undo.
- **Finished cups** (lid and straw) can't be picked up again.
- **Moves and stars** are off by default; the win card just says *Solved!* Settings ▸ *Show moves & stars* brings
  back the move counter, "solved in X · best Y" and star ratings. Stars are still recorded either way.
- **Fat jar** (from level 72): a wide gold-rimmed jar (`×2 only`) that takes and gives exactly two layers per pour,
  so a lone top layer can't move in or out. Fat-jar levels are compact (at most 6 flavours, one spare cup) and chosen
  so that it matters: the solution uses it, and a careless pour into or out of it often loses the level
  (`engine.fatTrapRate`, target 25% of careless pours). Each searches for up to 4 minutes; if no deal reaches the bar,
  the trappiest fair deal is kept and its real rate is recorded (`stats.carelessFatJarLosesPct`, `stats.belowFatBar`).
  Fat jars never share a level with tall cups, which make the jar harmless. The *one-way* jar (`no way out`, never pours back out) stays an experiment (dev mode ▸ level
  map ▸ 🧪 Experiments).

## Feel: animation & audio (`fx.js`, `audio.js`)

Everything is generated in code: no image or sound files.

**Pour choreography.** The cup lifts, flies over the target and tips about its lip. A wobbling
stream falls, the source drains layer by layer while the target fills, splash droplets land, and
the cup swings home. Input reopens as soon as the liquid lands, so fast players are never held up
by the return trip. Pearls fall as particles and drop in under the liquid, which rises to make room.

**Reward ladder** (each step bigger than the one before):

| Moment | Visual | Sound |
|---|---|---|
| Select | Springy lift, liquid sloshes | Glass clink, pitched by how full the cup is |
| Pour | Stream, splash, fill | Stream noise that rises as the cup fills, glugs, bubbles, a plucked note per layer climbing the scale |
| Wrong move | Target cup shakes | Soft muted "bonk" (never a buzzer) |
| Cup complete | Lid and straw drop on, cup squashes, star burst, shockwave, praise text | Lid pop and a 3-note chime that climbs with the streak |
| Order served | Customer hops, hearts, slides away; the next one walks in | Bell "ding-ding" and a happy chirp; a door chime for the new customer |
| Streak | "Nice! → Sweet! → … → LEGENDARY!", bigger each time | Chimes climb the scale; a whoosh |
| Win | Victory lap (cups hop in a wave), confetti, stars pop in one by one, coins count up | Fanfare, a rising bell per star, coin ticks |
| Random tip | 15% chance of a **golden tip** (×6 coins) | Jackpot arpeggio |
| Ad vial | Vial spins in from above, sparkle ring | Magic harp glissando |

**Audio design rules** (rationale in comments at the top of `audio.js`):
- Every tonal sound uses the same key as the music (F-major pentatonic), so overlapping sounds stay in harmony.
- Pour pitch follows the physics of a filling vessel: the shorter the air column, the higher the pitch.
- Bubbles use the standard synthesized bubble: a fast upward sine chirp.
- Clinks use inharmonic glass overtones.
- Sounds escalate with streaks, get a little random pitch on each repeat so they don't wear thin, and keep a clear loudness order. Measured peaks: wrong move 0.25 < pour 0.26–0.36 < complete ≈ win 0.49.
- The music ducks under big rewards. The lo-fi loop (80 BPM, swung) is scheduled with a look-ahead clock.
- Sound effects and music each have a toggle, saved per device. Haptics use `navigator.vibrate` where the browser supports it; the iOS build would use `UIImpactFeedbackGenerator`.
- `prefers-reduced-motion` turns off flights, shakes, confetti and ambient motion.

## Skins (visual A/B/C candidates)

Tap 🎨 in the header to cycle looks. The game logic is the same in all three; only CSS variables,
the flavour palette and the background particles change. Your choice is remembered per device.

| Skin | Mood | Signature details |
|---|---|---|
| **Sakura Twilight** (default) | Cute and cozy, low glare | Sakura's faces, petals and pastel drinks on a dark rose-plum evening sky with faint stars. Faces get a soft halo so they read over empty glass. |
| **Night Café** | Cozy, witchy, dark | Warm lamp glow, wooden shelf, white dome lid + pink straw, rising dust motes |
| **Sakura Pastel** | Cute, light, casual-friendly | Cups have faces: they blink, look surprised when lifted, sleep when empty and beam with blush when done. Falling petals, pink lid with a heart. |
| **Potion Lab** | Mystical, glowing, striking | Test tubes on a brass rack, neon liquids, corks instead of lids, finished potions pulse with light, rising bubbles |

Shared polish: shelf planks and contact shadows (the shadow shrinks when a cup lifts), a moving
liquid surface, fizz, a selection glow in the liquid's colour, an "almost done" pulse when a cup is
one layer from finished, rows balanced so no cup sits alone, and a themed counter for customers.

Comparison screenshots are in `magic_boba/design/` (`skins-play.jpg`, `skins-orders.jpg`, `skins-win.jpg`,
`sakura-variants.jpg` for Pastel vs Dusk vs Twilight, and `twilight.jpg`). Sakura Dusk, a mid-tone mauve, was tried and
dropped because it looked muddy; its CSS is kept for reference but it isn't in the 🎨 rotation.

## Daily Brew (`daily.js`)

One puzzle a day, the same for everyone. It changes at **midnight UTC** so the whole world shares one puzzle and
one leaderboard day. Opens after level 10.

- **Moves count.** The board always shows "Moves N · fewest possible M" on the Daily Brew, even with stats off.
- **Medals.** A win without a hint or bonus vial earns 🥇 Perfect (the fewest possible moves) or 🥈 Great
  (within the 2-star margin, 1.4×); any other win just brews. The best clean result per day is kept (`dailyBest`).
- **Leaderboard.** Clean wins go to the Game Center board `boba.daily_moves` (recurring, resets daily at
  00:00 UTC, fewest moves first). The score's context is the day (YYYYMMDD), so a rank is always filed under the
  puzzle it was for. Replays can only improve it. Ties are ordered by Game Center.
- **Record to chase.** The app reports your live rank today and your final rank once a day ends (`dailyRank`;
  a final rank is never replaced by a live one). The win screen shows: today's rank so far, 👑 1st places,
  🏅 top-10 finishes, 🥇/🥈 medal counts, and the day streak (with your best). Game Center only keeps the
  previous day's standings, so a day you don't check the next day keeps the last live rank the app saw.
- Ranks, medals and best moves sync over iCloud with the rest of the save.

## Endless mode (`endless.js`, beta)

Opens after level 20 (a ♾️ tile on the title screen, marked **BETA** while the balance is still being tuned). Customers keep coming; every drink you serve brings a
**delivery** that refills the counter, and the run ends ("Last orders!") when no pour is left. Score is drinks
served; the best goes to the `boba.endless_best` Game Center leaderboard.

- **Always fair.** Every layer an order needs is delivered before (or with) the delivery that makes it due, so a
  run never ends because an ingredient never came. It ends because the ingredient is buried.
- **The horizon grows.** Early deliveries carry only what the next order needs. The horizon grows by one order
  every 5 drinks, up to 8, so later deliveries mix in layers for orders far down the queue and the one you need
  is more and more often under something else.
- **Space shrinks.** Free space is the real difficulty lever. A delivery only fills empty cups while you have more
  than the allowed spare room: 3 empty cups until 60 drinks, 2 until 100, then 1.
- **The menu grows.** More flavours every 8 drinks; pearls at 10, layered drinks at 18, sparkle soda at 28,
  only specials from 70. A toast announces each change.
- Undo can't cross a delivery. One +2 vial per run, offered on the game-over card as "Keep going".
  1 coin per drink.
- Bot tuning: a greedy-search bot serves 51–121 (median about 75); a random-move bot's median
  is about 49.

## Regulars (customers)

Each customer is a regular with a favourite drink: 🐸 matcha, 🧙 taro, 🐉 mango, 🦊 strawberry,
👻 moon milk, 🦉 blueberry, 🐈‍⬛ black tea, 🍄 brown sugar, 🐰 sparkle soda. They order drinks with their
favourite in them. At most once per level (never in the tutorial level 1-5), someone tries something new
and says so in a speech bubble. A regular can come back for another round once their earlier order has
left the counter ("Another one, please!"). Casting is deterministic per level (`castFor()` in `play.html`).

## Developer mode

Settings ▸ **Developer mode** (or open the page with `#dev`) unlocks every level and shows hints, the skip
button, a level picker, the theme cycler and each level's difficulty stats. It's saved with the progress,
so it also works inside the iOS app. Hide that switch before an App Store release.
