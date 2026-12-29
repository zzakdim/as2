# Plum on the Roof: getting it on the App Store

The game is the web app in `game/`, wrapped for iPhone with Capacitor (`ios/`). It ships with the same kit as our other games
(`../shipping-kit/README.md`). Started 2026-12-29. Nothing has been uploaded yet. All uploads and App Store Connect work go
through the "Ship games through App Store Connect" thread.

## Ready in the repo

| What | Where |
|---|---|
| iPhone app: portrait only, icon, launch image | `ios/` (`node scripts/make-art.mjs` puts them in from `art/`) |
| Offline build of the game | `npm run build` writes `www/` |
| Second copy of saves, room for the notch, share sheet, haptics, rating prompt, light ads, Remove Ads | `app/app.js` |
| Tests of all that with stand-in plugins | `npm run test:app` (needs playwright) |
| Settings for shipping, privacy manifest, the purchase | `ship.config.json`, `store/iap/` |
| Store text (English), categories, App Review notes | `fastlane/metadata/` |
| 6 screenshots, iPhone 6.9" portrait 1320x2868 | `store/screenshots/en-US/` (`npm run build && node scripts/store-shots.mjs` remakes them) |

Ads: none until two runs have ended, then at most one when leaving the screen that ends a lost run, never two within eight
minutes. Never at a table, in the market or after a win. Non-personalized, no tracking prompt. A neutral age question comes
before the first ad. Until the store knows Remove Ads, its button shows no price and says the App Store did not answer.

## Before a first build (Mac)

1. App Store Connect: an app record for `com.bonepile.plumontheroof`, then its Apple ID goes in `ship.config.json` (`ascAppId`).
2. `npm install && npm run ios`. In Xcode: Signing & Capabilities, pick the team, add **In-App Purchase**.
3. `npm run ship` uploads to TestFlight only. Builds use Google's test ad until `ADMOB_INTERSTITIAL_UNIT` is in `fastlane/.env`.
4. Play it on a real iPhone: notch and home bar, sound with the silent switch, a run kept after closing the app, the test ad,
   vibration on taps, and whether the count stays smooth.

## Needs Lin

Decided: the name (December 24, 2026), and free with light ads and a $4.99 Remove Ads (December 28, 2026).

1. **A sign-in** to App Store Connect and AdMob, for the app record, Remove Ads, and the AdMob app with its interstitial unit.
   `admobAppId` is Google's public test app until then.
2. **The trademark registers.** Nobody has searched them for "Plum on the Roof" yet. Do it before App Review.
3. **Privacy and support pages** at zzakdim.github.io/plumontheroof/ (Settings and the listing link to them).
4. **A playtest and a screen recording** on an iPhone.
5. Every line of `../shipping-kit/SUBMISSION_CHECKLIST.md`, then Lin's yes.

## Also open

- Statistics: app name `plum`. The Worker takes it once `analytics/worker` is deployed with the new `APPS` line.
- App Privacy: AdMob's answers, and our statistics (Product Interaction and Device ID, analytics, not linked).
- Age rating: no gambling, simulated or real: no bets, nothing to buy or win with coins. Answer the questions with a person watching.
