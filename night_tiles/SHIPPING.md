# Plum on the Roof: getting it on the App Store

The game is the web app in `game/`, wrapped for iPhone with Capacitor (`ios/`). It ships with the same kit as our other games
(`../shipping-kit/README.md`). Started 2026-12-29. The first 1.0 build was uploaded to TestFlight
the same day. All uploads and App Store Connect work go
through the "Ship games through App Store Connect" thread.

## Ready in the repo

| What | Where |
|---|---|
| iPhone app: portrait only, icon, launch image | `ios/` (`node scripts/make-art.mjs` puts them in from `art/`) |
| Offline build of the game | `npm run build` writes `www/` |
| Second copy of saves, room for the notch, share sheet, haptics, rating prompt, light ads, Remove Ads | `app/app.js` |
| Tests of all that with stand-in plugins | `npm run test:app` (needs playwright) |
| Settings for shipping, privacy manifest, the purchase | `ship.config.json`, `store/iap/` |
| Store text in all 50 App Store languages (each says the game is in English), categories, App Review notes | `fastlane/metadata/` |
| App Privacy answers | `fastlane/app_privacy_details.json` |
| 6 screenshots, iPhone 6.9" portrait 1320x2868 | `store/screenshots/en-US/` (`npm run build && node scripts/store-shots.mjs` remakes them) |

Ads: none until two runs have ended, then at most one when leaving the screen that ends a lost run, never two within eight
minutes. Never at a table, in the market or after a win. Non-personalized, no tracking prompt. A neutral age question comes
before the first ad. Until the store knows Remove Ads, its button shows no price and says the App Store did not answer.

## Every build (Mac)

1. App Store Connect: done 2026-12-29, Apple ID 6853840200. Remove Ads (`com.bonepile.plumontheroof.noads`) is there at $4.99.
2. AdMob: done 2026-12-29, app `ca-app-pub-6694593592282571~2882471014`. Every build needs this line in `fastlane/.env`:
   `ADMOB_INTERSTITIAL_UNIT=ca-app-pub-6694593592282571/7887385683`. Without it, builds use Google's test ad.
   Nobody on our side taps the real ads.
3. `npm run ship` uploads to TestFlight only.
4. Play it on a real iPhone: notch and home bar, sound with the silent switch, a run kept after closing the app, the test ad,
   vibration on taps, and whether the count stays smooth.

## Needs Lin

Decided: the name (December 24, 2026), and free with light ads and a $4.99 Remove Ads (December 28, 2026).

1. **A playtest and a screen recording** on an iPhone. Then reword review note 1, which still says "to be recorded".
2. **App Privacy**, filled in on the website at Lin's next App Store Connect sign-in.
3. Every line of `../shipping-kit/SUBMISSION_CHECKLIST.md`, then Lin's yes.

## Also open

- Build 1.0 (2), from daf4238, is on TestFlight and on the 1.0 draft with all the store text. Age rating comes out at 4+. Not submitted.
- Trademark search on TMview ("contains", 2026-12-29; not each country's own register, not a lawyer's): "plum on the roof" had one
  hit, an expired 2004 UK mark for roofers (UK00002352873, class 37). "屋上梅花" had only loose hits, none with all four characters.
- Statistics: app name `plum`, taken by the Worker since 2026-12-29.
- Privacy and support pages: live since 2026-12-30 at zzakdim.github.io/plumontheroof/.
- App Privacy: `fastlane/app_privacy_details.json` has Google's answers for AdMob plus our statistics (Product Interaction and Device
  ID). Not used for tracking. No Purchase History: the app sends nothing about Remove Ads.
- The translations are machine-written and nobody who speaks the languages has read them.

## Age rating answers (proposed, for a person to confirm)

Everything **None** or **No**, except **Advertising: Yes**. In-app purchases: yes, one. The ones to think about:

- **Gambling and Simulated Gambling: No.** Nothing is bet. "Ready!" risks the hand on the table, not coins, and coins cannot be bought.
- **Loot Boxes: No.** Apple means random items "for purchase". The market's boxes cost coins earned in the same run, those can't be
  bought with money, and the player picks what to take. Pup Blast answers Yes because its packs are sold for bones that money can buy.
- **Contests: No.** Tonight's table gives everyone the same tiles, but there is no ranking.
- Not the Kids category (it forbids AdMob).
