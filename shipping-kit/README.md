# Shipping kit

Pup Blast's App Store release setup, packaged so another Capacitor iOS app can ship the same way: one command
builds, uploads and sends the store text. The settings are the ones that got Pup Blast through App Review.

## Put it in a new project

From this repo (the new project needs `package.json` and `npx cap add ios` done):

```
node shipping-kit/install.mjs ../my-new-game
```

It copies what's missing and never overwrites (`--force` replaces only the kit's own files):

| Added | What it does |
|---|---|
| `ship.config.json` | **Every setting, one file.** Starts with Pup Blast's values; change each one. |
| `scripts/ship/ship.sh` | `npm run ship`: pull, install, test, build, `cap sync`, iOS setup, upload, store text |
| `scripts/ship/ios-setup.mjs` | Info.plist, privacy manifest, Game Center, languages, iPhone only, launch color. Runs on every ship. |
| `scripts/ship/make-iaps.mjs` | `npm run iaps`: creates the in-app purchases in App Store Connect (price, all countries, names, screenshot) |
| `scripts/ship/bump-version.mjs` | `npm run bump`: 1.4 → 1.5 in Xcode and in your code |
| `scripts/ship/asc-key.mjs` | Turns the downloaded `.p8` key into `fastlane/asc_api_key.json` |
| `fastlane/Fastfile` | Lanes `preflight`, `ship`, `metadata` |
| `fastlane/metadata/en-US/release_notes.txt` | "What's New". Add a folder per store language (`ja`, `de-DE`, …) with the same files. |
| npm scripts, `.gitignore` lines | The API key is never committed. |

## One-time setup on the Mac

1. `brew install fastlane`, and Xcode 26 or later (Apple only takes builds made with the iOS 26 SDK).
2. Create the app in App Store Connect (My Apps → +) with the bundle ID from `ship.config.json`. Copy its
   **Apple ID** (App Information) into `ascAppId`.
3. App Store Connect → Users and Access → Integrations → App Store Connect API → **+**, role **App Manager**.
   Download the `.p8` into `fastlane/`, then: `node scripts/ship/asc-key.mjs <Issuer ID shown on that page>`.
4. `npx cap open ios` once: Signing & Capabilities → pick your team, **+ In-App Purchase** if you sell anything.
5. `npm run iaps` if you have products.

## Every release

```
npm run bump        # only if the last version is already approved or in review
# edit fastlane/metadata/*/release_notes.txt
npm run ship
```

Then in App Store Connect: wait for the "finished processing" email, pick the build on the version page, **Add for Review → Submit**.

`npm run ship` stops early with a clear message when: tests fail, the API key is missing, or the version is already
approved or in review ("train is closed"), which is the error Pup Blast 1.3 hit. The build number is picked automatically.

## ship.config.json

| Key | Meaning |
|---|---|
| `bundleId`, `ascAppId`, `appName` | The app in App Store Connect |
| `xcodeproj`, `scheme`, `outputName` | Capacitor defaults are `ios/App/App.xcodeproj` and `App` |
| `minBuildNumber` | Lowest build number to use (if you uploaded builds by hand before) |
| `versionFiles` | Other places the version is written (`file` + regex whose group 1 is the version). `bump` changes them too. |
| `ship.test` / `ship.build` | Commands run before building; leave `""` to skip |
| `ship.prepare` / `ship.afterSync` | Extra commands before pulling / after `cap sync` (keep the `ios-setup` line in `afterSync`) |
| `ios.iphoneOnly`, `ios.portraitOnly` | Recommended for phone games: no iPad screenshots needed, no iPad layout review |
| `ios.usesNonExemptEncryption` | `false` (HTTPS only is exempt): skips the export compliance question on every build |
| `ios.statusBar` | `light` (white text, dark game), `dark` or `default` |
| `ios.launchBackground` | Hex color behind the splash instead of white |
| `ios.gameCenter` | Adds the Game Center entitlement |
| `ios.swiftFiles`, `ios.rootViewController` | Your own native plugins and the view controller that registers them (delete both if you have none) |
| `ios.admobAppId`, `ios.skadnetworkFile` | AdMob only. Delete `admobAppId` if the app has no ads. |
| `ios.trackingText` | The tracking prompt per language. Its keys also become the app's languages (or set `ios.languages`). |
| `privacy` | Builds `PrivacyInfo.xcprivacy`. `type` is Apple's name without the prefix (`ProductInteraction`, `DeviceID`, `PurchaseHistory`, `CrashData`, …). |
| `iaps` | `reviewNote`, `screenshot`, and `products` (`id`, `ref`, `type` CONSUMABLE or NON_CONSUMABLE, `price` in USD, `names` per locale: [name ≤30, description ≤45]) |

## What passed review for Pup Blast (copy the decisions)

- **Tracking prompt after the tutorial, not at launch.** Reviewers accept it; players who've played are likelier to allow.
  Tell the reviewer how to reach it (see notes below).
- **Encryption: exempt** (`ITSAppUsesNonExemptEncryption = false`).
- **iPhone only, portrait only.** iPads run it in iPhone mode; no iPad screenshots.
- **Purchases:** Capacitor purchases with `autoFinishTransactions: false`, grant first, then finish; dedupe by
  transaction ID; a **Restore purchases** button for non-consumables.
- **Age rating 4+**, Made for Kids **No** (kids apps can't use most ad networks). Advertising: Yes; cap AdMob to "G".
- **Loot boxes:** if real money buys anything random (Pup Blast: bones → digs), answer **Yes** and show the odds
  in the app *before* purchase (Pup Blast lists them in Settings).
- **Privacy label** (App Store Connect → App Privacy), anonymous analytics (TelemetryDeck) + AdMob:

  | Data | Purpose | Linked | Tracking |
  |---|---|---|---|
  | Device ID | Third-party advertising, Analytics | No | Yes (only after "Allow") |
  | Coarse location | Third-party advertising, Analytics | No | No |
  | Product interaction, Advertising data | Third-party advertising, Analytics | No | No |
  | Crash, Performance, Other diagnostic data | Analytics | No | No |
  | Purchase history | Analytics | No | No |

  Without ads, keep only the analytics rows (Analytics, not linked, not tracking). Check Google's current
  "AdMob data disclosure" page before answering.
- **Reviewer notes** template (App Review Information → Notes):

  ```
  [Name] is a single-player [genre]. No account or login is needed.
  - [Product] ([consumable/non-consumable]): [where to tap]. "Restore purchases" is in [place].
  - Game Center: [button] opens the leaderboards.
  - Ads: Google AdMob. Rewarded ads are optional ([what for]). Interstitials appear between games, never in the first 3 games.
  - The iOS tracking prompt appears right after the tutorial, not at first launch. To reach it quickly: [steps].
  - The privacy policy is linked in [place].
  ```
- Privacy policy and support pages: any public page (Pup Blast uses GitHub Pages), linked in the app and in App Store Connect.

## Notes

- Not tested on a Mac in this form; Pup Blast's own copy of these steps is. The version check in `preflight`
  only warns (never blocks) if Apple's API itself errors.
- Subscriptions aren't covered by `make-iaps`.

## App Review notes
Check off every line of [BEFORE_SUBMIT.md](BEFORE_SUBMIT.md) before any submission.
Every submission: fill `templates/APP_REVIEW_NOTES_TEMPLATE.txt` into `fastlane/metadata/review_information/notes.txt` and attach a physical-iPhone screen recording. Apple rejects new apps under Guideline 2.1 (Information Needed) without it. Kindred's notes are a filled-in example.
