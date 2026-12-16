# Moglings (working title)

A jokey looksmaxxing parody. Breed big-headed, egg-laying goblin bean creatures ("moglings"), hatch their eggs,
and send them to mog-offs where judges grade them from Chud to Gigamog on jaw, clavicles, canthal tilt, height and hair.

Audience: general (teens and adults), not the Kids category. Tone rules: moglings are clearly made-up cartoon creatures
in fantasy colors with goblin ears, never real faces or real people, and nothing that shames real body types.

## How it plays (prototype)

- Start with four LTN/MTN moglings. Tap two to lay a clutch of 2-3 eggs; eggs hatch when you end the day.
- Each mogling lays once a day and can mog off once a day. Siblings and parent/child won't pair.
- Graded looks are additive genes, the same model as Good Genes' fur: Jaw (4 gene pairs, 0-8), Clavs (3, 0-6),
  Height (3, 0-6), Eyes (2, 0-4). Hair is two recessives: curtains, mullet, both = the Flow. Rare aura mutation: gold, +0.8.
- MOG score = average of the five looks on a 0-10 scale. Tiers: Chud, LTN, MTN, HTN, Chadlite, Chad, Gigamog.
- Mog-off: five rounds, one per look, the judges' focus of the day counts double. Leagues: Basement, Gym, Campus,
  City, Mog Summit, then the Gigamog boss. Wins pay aura; a loss pays 1.
- Shop: one-use gear (mewing +1 Jaw never fraud; pads, shades, lifts +1 but caught 1 time in 5), bigger nest.
  Gene swabs (3 aura) show a mogling's genes; swab both parents to see exact egg odds.

## Files

- `www/js/genes.js`: genetics and scoring (pure, seeded). Engine adapted from `good_genes/www/js/genes.js`.
- `www/js/rules.js`: leagues, gear, prices and the mog-off judge, shared with the balance bot.
- `www/js/draw.js`: SVG mogling and egg renderer. Every graded trait is visible.
- `www/js/game.js`: UI and run state (localStorage `mg-run`, best day `mg-best`). `?seed=N` starts a fixed run.
- `www/js/rng.js`, `www/js/sfx.js`, `www/fonts/`: copied from Good Genes (fonts are self-hosted).

```bash
npm test                 # genetics, odds and judging
npm run balance -- 40    # greedy bot: days to beat the Gigamog over 40 seeds
npm run build:preview    # dist/moglings.html, the single-file web preview
```

Balance (bot, 60 seeds, 2026-12-16): every run beats the Gigamog, median day 14 (range 8-83). Numbers are first guesses.
