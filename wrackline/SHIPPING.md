# Age of Crab: getting it on the App Store

The game is the web app in `game/`, wrapped for iPhone with Capacitor (`ios/`). It ships with the same kit as our other
games (`../shipping-kit/README.md`). 1.0 (build 4) was approved on 2026-12-27.
`main` is now 1.2: the Daily Tide is a run of four castles. **1.1 is still waiting to be submitted. Any new 1.1 build must come from fb463b4, not from `main`.**

Before 1.2 goes to the App Store (after 1.1 is out): the description, promotional text and screenshot 7 still call the Daily Tide "one match",
in all 50 languages; write What's New; run `node tools/days.js` if creatures, charms or opponents changed.

## Ready in the repo

| What | Where |
|---|---|
| iPhone app: portrait only, icon, launch image | `ios/`, art in `store/art/` (`node scripts/make-art.mjs` redraws it) |
| Offline build of the game (font included) | `npm run build` writes `www/` |
| Settings, ads, Remove Ads $4.99, second copy of saves, share sheet, haptics, rating prompt | `app/app.js` |
| Tests of all that with stand-in plugins | `npm run test:app` (needs playwright) |
| Settings for shipping, privacy manifest, the purchase | `ship.config.json`, `store/iap/` |
| Store text in all 50 App Store languages (pictures are English), categories, App Review notes | `fastlane/metadata/`, checked by `tests/listing.test.js` |
| 7 screenshots, iPhone 6.9" portrait 1320x2868 | `store/screenshots/en-US/` (`npm run build && node scripts/store-shots.mjs` remakes them) |

Ads: none until five matches are finished (a Tide Run counts as two), then at most one for every two matches and every four
minutes, only when leaving a result screen. Non-personalized, no tracking prompt. A neutral age question comes before the first ad.

## Before a first build (Mac)

1. `npm install && npm run ios`. In Xcode: Signing & Capabilities, pick the team, add **In-App Purchase**.
2. Play it on a real iPhone: notch and home bar, sound with the silent switch, a run kept after closing the app, the test ad.

## Needs Lin

1. **The name**: a trademark check (notes below) before anything goes to the store.
2. App Store Connect: the app and Remove Ads exist; Remove Ads is $4.99.
3. AdMob: done 2026-12-24, app `ca-app-pub-6694593592282571~6262662455`. Every build needs this line in `fastlane/.env`:
   `ADMOB_INTERSTITIAL_UNIT=ca-app-pub-6694593592282571/8520150978`. Without it, builds use Google's test ad.
4. Castles in bottles between players: on since 2026-12-29, with Lin's OK. 1.0 has the app side already. A castle from
   an App Store copy arrived the same day.
5. Privacy and support pages at zzakdim.github.io/ageofcrab/ (Settings links to them): live.
6. App Privacy: AdMob's answers, our statistics (Product Interaction and Device ID, analytics, not linked), and Gameplay Content
   for the bottles (app functionality, not linked).
7. Every line of `../shipping-kit/SUBMISSION_CHECKLIST.md`, then Lin's yes.

## The name, as checked on the web on 2026-12-22 (not a lawyer's search)

- **"Age of Crab" itself:** no store listing or trademark record turned up. One free student prototype on itch.io uses it.
- **"Age of ..." is crowded:** Age of Apes, Age of Magic, Age of Ishtaria, Age of Booty, Age of Ruin and others were all filed for
  games by different owners. Age of Apes got through its opposition window with none recorded. That helps us.
- **Microsoft guards Age of Empires.** In 2021 it opposed "Rise of Empires", citing the shared word "Empires", the "AOE" short form,
  its screenshots and confused reviews. So: never "AoC" next to "AoE", no Age of Empires words in keywords, no look-alike logo.
- **"Age of War"** has a 2022 application for game software (owner not shown). Closest in kind of game, so never mention it in a listing.
- **Search words (2026-12-30):** the subtitle says what people type (castle, battle, roguelike, pixel). The name stays plain "Age of Crab", and "war" stays
  out of the keywords, so the listing never leans on Age of War, Age of Empires or Crab War.
- **Crab names in use for games:** King of Crabs, Crab War, Crab Champions, Crab God, Crab Castles. Avoid those words in a subtitle.
- **Searched 2026-12-23:** TMview, the EU office's shared database (EU, US, UK, Canada, Japan and more), finds no mark containing "age of crab".
  It is a search tool, not the registers themselves, and this is not legal advice.
