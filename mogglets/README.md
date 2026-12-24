# Mogglets (working title)

A jokey looksmaxxing parody. Breed egg-laying mogglets, hatch their eggs, and send them to mog-offs where judges grade
them on jaw, clavicles, canthal tilt, height and hair, from Chud to Gigachad (men) and Sub5 to Gigastacy (women).

Audience: general (teens and adults), not the Kids category. Tone rules: mogglets are stylized made-up people in
realistic-ish skin tones (5 tones from 2 additive genes, never scored: "everyone can mog") with small pointed ears, never real faces or real people, and nothing about weight or real body types.

## How it plays (prototype v0.11)

- Breed a ♂ and a ♀ (eggs need one of each; related mogglets can't pair). Eggs hatch overnight.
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
- Gigs (a mogglet's whole day instead of pairing or a mog-off): Gym (+1 clavs, up to +2, burns 1 bodyfat, 3 aura),
  Bonesmashing (+1 jaw up to +2, free, 30% botch = -1), Canthoplasty (+1 tilt once, 12 aura, 15% botch), Hair
  transplant in Turkey (+1 hairline up to +2, 10 aura). Gains are acquired (`m.up`), never inherited. Money: Wagecage
  shift (2 aura), Collect betabuxx (PSL minus 3, needs 5+).
- Hypergamy: each ♀ lays once a day; a ♂ can sire with any number of ♀ the same day.
- The club (tab): 4 strangers a day (2 per sex, capped by league). Pick a free wingman and an opposite-sex stranger,
  bet 0/2/5/10 aura (even money), then a straight seeded roll at the odds (the meter just animates it, no player skill). Hit = they join.
- Aura farming: wins +3, losses +1, pick-ups +2, Aura farming gig +2. Levels at 4/10/18/28/40/55/72/92 give +1% to
  every look each (max +8%). Stored on the mogglet (`m.farm`), never inherited.
- Daily events (35% of days, never day 1 or the boss): free swabs, free gym, club night (+15% pick-up odds),
  hungover judges (focus x3), main character energy (aura farming x2), betabuxx payday (money gigs x2).
- First-days tips (5, kept in localStorage `mg-tips`, each retires once done). Mogdex (`mg-dex`, across runs):
  tiers and hairstyles per sex, skin tones, halo and 14 feats. Shop tab has the button.
- Upgrades (Shop): permanent for the run, aura only, one unlocks per league: Maxxing kit (gig caps +1/level), Ring light (aura farming +50%/level), Lucky incubator (mutations x2/level), VIP list (club strangers +0.3 and +1/day per level), Scouting report (see the rival's scores). `Rules.UPGRADES`.
- League bosses: once a league's wins are in, its boss steps up and waits until beaten (2x prize, crown goes to the winner). Mewcus (Basement, gear banned), Gymnastacia (Gym, Clavs and Height x2), Dr. Canthia Tilt (Campus, your worst look x3), Lux Ringlight (City, your best look x3), The Hooded Mogger (Summit, hidden focus x3). Rules live in `Rules.BOSSES`.
- Ascension: after the Gigamog, carry one champion (name, aura farming, gig upgrades) into a new run; rival bands
  +0.25 per ascension (`bandAt`, capped at 9.8). `node scripts/balance.cjs 30 1 <asc>` (bot has no champion):
  median day 21 / 33 / 36 / 48 for ascension 0-3, all seeds win.
- Rename after a mogglet's first win. Family tree on every info card (`S.past` remembers up to 150 who left).
- Odds (also used by the bot's pick-ups): a stranger of the other sex rolls from 1.5 below to 1 above your mogglet's PSL, capped by
  league (`PICKUP_CAP`: 5.0 Basement ... 9.0 at the Gigamog). Odds = 50% + 20% per PSL you mog them by, 5-95%.
  Success adds an unrelated founder. One stranger per mogglet per day (no rerolls).
- Gear: mewing (+1 jaw, natural), pads/shades/lifts (+1, caught as fraud 1 in 5, caught look scores zero).

## App Store

App Store Connect app 6851340857. English store text, categories and App Review notes are in `fastlane/metadata/`; the
recording is still to do. `node scripts/store-shots.mjs` remakes the six 1320x2868 screenshots in `store/screenshots/en-US/`
(needs Playwright with Chromium). The help sheet links to zzakdim.github.io/mogglets/ for privacy and support.
TestFlight build 1.0 (1) predates those links, so the build for App Review has to be a newer one.

## Files

- `www/js/genes.js`: genetics and scoring (pure, seeded). Engine adapted from `good_genes/www/js/genes.js`.
- `www/js/rules.js`: leagues, gear, prices and the mog-off judge, shared with the balance bot.
- `www/js/draw.js`: SVG mogglet and egg renderer. Every graded trait is visible.
- `www/js/game.js`: UI and run state (localStorage `mg-run`, best day `mg-best`). `?seed=N` starts a fixed run.
- `www/js/rng.js`, `www/js/sfx.js`, `www/fonts/`: copied from Good Genes (fonts are self-hosted).

```bash
npm test                 # genetics, odds and judging
npm run balance -- 40    # greedy bot: days to beat the Gigamog over 40 seeds
npm run build:preview    # dist/mogglets.html, the single-file web preview
```

Balance (bot, 40 seeds, 2026-12-17, v0.7; v0.8 adds no bot changes, gigs, hypergamy and pick-ups on): every run beats the Gigamog, median day 20 (range 8-53). Numbers are first guesses.
