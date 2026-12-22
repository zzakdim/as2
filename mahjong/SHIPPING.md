# Mahjong Night: getting it on the App Store

The game is the web app in `proto/`, wrapped for iPhone with Capacitor (`ios/`). It ships with the same
shipping kit as Pup Blast (`../shipping-kit/README.md`): `npm run ship` builds, uploads and sends the store text.

## Ready in the repo

| What | Where |
|---|---|
| iOS app (landscape, iPhone only), icon, launch screen | `ios/`, art in `store/art/` |
| Offline build of the game (bundled fonts, online server set) | `npm run build` → `www/` |
| Ads between rounds (fair rules) and Remove Ads $4.99 | `proto/native.js`, Settings sheet |
| Store text | `fastlane/metadata/<locale>/`: all 50 App Store languages (en-GB/AU/CA copy en-US). The game is translated into Chinese (Traditional and Simplified), Japanese, Korean, Spanish, Portuguese, German, French and Indonesian; descriptions for every other language say the game itself is in English |
| 6 screenshots, iPhone 6.9" landscape 2868x1320 | `store/screenshots/en-US/` (`node scripts/store-shots.mjs` remakes them) |
| Remove Ads review screenshot | `store/iap/remove-ads.png` |
| App Review notes (7 answers) | `fastlane/metadata/review_information/notes.txt` (record the video first) |
| Privacy, support, landing pages | zzakdim.github.io `mahjongnight/` (draft PR #6) |

## Needs Lin (accounts, money, or a yes)

1. **App Store Connect**: create the app (bundle ID `com.bonepile.mahjongnight`, name "Mahjong Night: Learn & Play";
   if the name is taken, try "Mahjong Night: Learn Mahjong"). Put its Apple ID in `ship.config.json` → `ascAppId`.
2. **AdMob**: add an iOS app "Mahjong Night" and one **Interstitial** unit "Between rounds". Put the app ID in
   `ship.config.json` → `ios.admobAppId` (it's Google's TEST app ID now) and the unit in `fastlane/.env` as
   `ADMOB_INTERSTITIAL_UNIT`. Without it, builds use Google's test ad.
3. In Xcode once: Signing & Capabilities → team, **+ In-App Purchase**. Then `npm run iaps` (creates Remove Ads).
4. Merge the site PR so the privacy and support URLs work.
5. App Privacy in App Store Connect: same answers as the other AdMob games (from AdMob's privacy manifest), plus our
   anonymous stats (Product Interaction + Device ID, analytics, not linked, not tracking).
6. Redeploy the `game-stats` Worker so its `APPS` includes `mahjongnight` (already in `analytics/worker/wrangler.toml`);
   until then the app's stats are refused, harmlessly.
7. Play the TestFlight build on a real iPhone, record the review video, then go through
   `../shipping-kit/SUBMISSION_CHECKLIST.md` and give the yes.

## Open calls (made overnight, easy to change)

- Store text says "four-player tables" and never claims live players. The support page says empty seats are filled
  by computer players (the "terms line" guardrail).
- Ads: none for the first 12 rounds, then at most one interstitial per 4 rounds and 4 minutes, only between rounds.
- Age: not for under-13s (privacy page), so no kids category.


Localized listings: fastlane deliver may not know the 11 locales Apple added in 2026 (bn-BD, gu-IN, kn-IN, ml-IN, mr-IN, or-IN, pa-IN, sl-SI, ta-IN, te-IN, ur-PK). If it refuses them, push those through the ASC API or leave them out. Screenshots are English only for now.
