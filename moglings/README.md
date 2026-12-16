# Moglings (working title)

A jokey looksmaxxing parody. Breed egg-laying moglings, hatch their eggs, and send them to mog-offs where judges grade
them on jaw, clavicles, canthal tilt, height and hair, from Chud to Gigachad (men) and Sub5 to Gigastacy (women).

Audience: general (teens and adults), not the Kids category. Tone rules: moglings are stylized made-up people in fantasy
skin colors with small pointed ears, never real faces or real people, and nothing about weight or real body types.

## How it plays (prototype v0.3)

- Start with two ♂ and two ♀. Tap a ♂ and a ♀ to lay a clutch of 2-3 eggs (each egg 50/50 boy or girl, XY genes);
  eggs hatch when you end the day. Each mogling pairs once a day and can mog off once a day. Close family won't pair.
- Looks are additive genes, the same model as Good Genes' fur. More-is-better: Jaw/Cheekbones (4 gene pairs, 0-8),
  Clavs/Collarbones (3, 0-6). Sweet spots (best in the middle, a point off per step either way): Height (3, 0-6;
  optimum 5 men, 3 women), Canthal tilt (3, 0-6; optimum 4 men, 5 women), Eye spacing/IPD (3, 0-6; optimum 3).
  Hair is two recessives: curtains (curtain bangs), mullet (wolf cut), both = the Flow. Rare halo effect: gold, +0.8.
- PSL score = average of the six looks on a 0-10 scale. Men: Chud, LTN, MTN, HTN, Chadlite, Chad, Gigachad.
  Women: Sub5, LTB, MTB, HTB, Stacylite, Stacy, Gigastacy. Only a ♂ and a ♀ can lay eggs (Lin, 2026-12-16).
- Each day's mog-off is a Chad bracket (men), Stacy bracket (women) or open (anyone vs anyone). Six rounds, one per
  look ("JAWMOGGED", "IPDMOGGED"...), the judges' focus counts double. Leagues: Basement, Gym, Campus, City,
  Mog Summit, then the Gigamog boss (always open). Wins pay aura; a loss pays 1.
- Shop: one-use gear (mewing +1 Jaw never fraud; pads, shades, lifts +1 but caught 1 time in 5), bigger nest.
  Gene swabs (3 aura) show a mogling's genes; swab both parents to see exact egg odds (mutations included).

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

Balance (bot, 60 seeds, 2026-12-16, v0.3): every run beats the Gigamog, median day 15 (range 9-27). Numbers are first guesses.
