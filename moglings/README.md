# Moglings (working title)

A jokey looksmaxxing parody. Breed egg-laying moglings, hatch their eggs, and send them to mog-offs where judges grade
them on jaw, clavicles, canthal tilt, height and hair, from Chud to Gigachad (men) and Sub5 to Gigastacy (women).

Audience: general (teens and adults), not the Kids category. Tone rules: moglings are stylized made-up people in fantasy
skin colors with small pointed ears, never real faces or real people, and nothing about weight or real body types.

## How it plays (prototype v0.4)

- Breed a ♂ and a ♀ (eggs need one of each; related moglings can't pair). Eggs hatch overnight.
- 13 looks, all additive genes (the Good Genes fur model): jaw, clavs, height, hair, canthal tilt, skin, eye spacing
  (IPD), bodyfat, gonial angle, hairline, midface, lips, frame.
- Discovery: the Basement judges jaw, clavs, height and hair. Promotions unlock tilt + skin, then IPD + bodyfat,
  then gonial + hairline, then midface + lips + frame. Judges score only discovered looks.
- Rules per sex: "more is better" or a sweet spot (lose a point per step away). Sex-antagonistic looks: jaw, clavs and
  frame max out for men but have a mid sweet spot for women; lips max for women, mid for men; bodyfat, gonial,
  height and tilt have different sweet spots per sex.
- Bodyfat creeps up 0.25 a day; a cut (5 coins) drops it 2. Glass skin routine (6 coins) sets skin to max for 5 days.
- PSL score = average of the judged looks on 0-10, +0.8 for the rare halo mutation. Men: Chud, LTN, MTN, HTN,
  Chadlite, Chad, Gigachad. Women: Sub5, LTB, MTB, HTB, Stacylite, Stacy, Gigastacy.
- Each day's mog-off is a Chad bracket (men), Stacy bracket (women) or open (anyone vs anyone). One round per judged
  look ("JAWMOGGED"...), the judges' focus counts double. Leagues: Basement, Gym, Campus, City, Mog Summit, then the
  Gigamog boss.
- Gear: mewing (+1 jaw, natural), pads/shades/lifts (+1, caught as fraud 1 in 5, caught look scores zero).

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

Balance (bot, 40 seeds, 2026-12-16, v0.4): every run beats the Gigamog, median day 20 (range 10-33). Numbers are first guesses.
