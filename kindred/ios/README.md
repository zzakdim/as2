# Kindred for iOS

A native Swift app that hosts the game (`kindred/proto`) in a full-screen web view. The
gameplay, art and sound are the same tested code as the browser version. The Swift side adds what
only a native app can do:

| Native piece | File | What it does |
|---|---|---|
| Game host | `Sources/GameViewController.swift` | Full-screen WKWebView, offline bundle, safe areas, pause/resume, crash recovery |
| Haptics | `Sources/Haptics.swift` | Taptic Engine pattern for every game sound (select, pour, complete, win…) |
| Save + iCloud | `Sources/SaveStore.swift` | Save in UserDefaults, injected before the game starts, and mirrored to iCloud key-value storage; other devices' saves are passed to the game, which merges them |
| Ads | `Sources/Ads.swift` | Rewarded (hint, extra tray) and interstitial (between levels after level 10). Simulated by default; AdMob once you add the package |
| Analytics | `Sources/Analytics.swift` | Receives every game event; logs to Xcode's console until you plug in an SDK |
| Ratings | `GameViewController.swift` | App Store review prompt after winning level 6 (once per install) |
| Purchases | `Sources/Store.swift` | StoreKit 2 Remove Ads (non-consumable), Restore purchases, refunds honoured |
| Ad consent | `Sources/Consent.swift` | Google UMP (EEA/UK) before any ad request; privacy-options entry point |
| Privacy manifest | `Support/PrivacyInfo.xcprivacy` | Declares UserDefaults (CA92.1), no tracking |
| Audio | `Sources/KindredApp.swift` | `.ambient` session: respects the silent switch and lets the player's own music keep playing |

> **Status:** written in a Linux container with no Xcode. Every Swift file passes a syntax check
> (`swiftc -parse`), and `SaveStore` (including the iCloud mirroring, against a fake store) was compiled and unit-tested with Swift 6 on Linux. The UIKit,
> WebKit, StoreKit and GameController parts can only be **compiled on a Mac**, which hasn't happened yet. The web game
> inside is covered by automated tests. Expect a small fix or two on the first Xcode build, most
> likely in the AdMob part, which only compiles once you add that package.

## Build and run (about 10 minutes)

You need a Mac with Xcode 15 or newer.

1. Install XcodeGen (generates the `.xcodeproj` from `project.yml`):
   ```bash
   brew install xcodegen
   ```
2. Generate the project:
   ```bash
   cd kindred/ios && xcodegen generate
   ```
3. Open it:
   ```bash
   open Kindred.xcodeproj
   ```
4. In Xcode, select the **Kindred** target ▸ **Signing & Capabilities**. Pick your team and change
   the bundle ID from `com.example.kindred` to one you own.
5. Pick an iPhone simulator or your phone and press **Run**.

Each build runs `build_web.py` first, which bundles the latest game from `kindred/proto` into
`Kindred/Web/index.html`. Fonts are bundled too, so the app works fully offline.

**Debugging the game inside the app:** in a Debug build, open Safari ▸ Develop ▸ (your device) ▸
Kindred to get the web inspector and console.

## Accounts and IDs to set up (once)

Put every ID and link in `../ship.config.json` and run `npm run apply` (from `kindred/`): it writes them into
`project.yml` and the other files below. Release steps are in `../SHIPPING.md`.

| What | Where | Value in this project |
|---|---|---|
| Bundle ID, team | `project.yml` / Xcode ▸ Signing | `com.example.kindred` (change it) |
| In-app purchase | App Store Connect ▸ In-App Purchases ▸ **Non-Consumable** | `KindredNoAdsProductID` in `project.yml` (also update `Kindred.storekit`) |
| Privacy/support pages | Host `kindred/site/` (e.g. GitHub Pages) | `KindredPrivacyURL`, `KindredSupportURL` in `project.yml` |

**Testing purchases without App Store Connect:** the Run scheme uses `Kindred/Support/Kindred.storekit`, so the
Remove Ads can be bought (and refunded, via Debug ▸ StoreKit ▸ Manage Transactions) in the simulator straight away.

**Build types:** Debug builds keep developer mode (Settings) and the Safari inspector. Release/Archive builds inject
`__KINDRED_BUILD__ = 'release'`, which disables and hides developer mode.

## Turning on real ads (AdMob)

1. Create an AdMob account, add an iOS app, and create a **Rewarded** ad unit.
2. In `project.yml`, uncomment the `packages:` block and the `dependencies:` lines. Also add Google's
   User Messaging Platform package (`https://github.com/googleads/swift-package-manager-google-user-messaging-platform`),
   then run `xcodegen generate` again. `Consent.swift` switches on automatically when UMP is present: consent is
   refreshed every launch, the form is shown when required, ads start only after it, and Settings gains an
   **Ad privacy choices** button for EEA/UK players.
3. In `project.yml`, replace `GADApplicationIdentifier` (currently Google's **test** app ID) with
   yours, and put your rewarded unit ID in `KindredRewardedAdUnitID`.
4. Before release, add Google's `SKAdNetworkItems` list to the Info.plist properties. If you want
   personalised ads, also add App Tracking Transparency (`NSUserTrackingUsageDescription`).

`Ads.swift` targets Google Mobile Ads SDK 12 (Swift names such as `RewardedAd` and `MobileAds`). On
SDK 11, use the `GAD`-prefixed names instead. Test with Google's test unit first: it always fills.

The game only grants the hint or extra tray when the ad reports a reward.

## Analytics

Every event the game sends shows up in Xcode's console with a 📊 prefix. To send events to a real
service, implement `AnalyticsSink` (for example with TelemetryDeck, which is privacy-friendly and needs
no consent banner) and set `Analytics.shared.sink` in `AppDelegate`. For the demand test, App Store
Connect's own App Analytics (retention, sessions) is enough to start.

| Event | When | Useful for |
|---|---|---|
| `app_open` | launch | sessions |
| `level_start` / `level_win` (moves, extra) | each level | difficulty curve, drop-off |
| `stuck` / `rewind` / `hint` / `extra_tray` | help used | which levels frustrate |
| `purchase_start` / `purchase_done` / `purchase_failed` | Remove Ads | conversion |

## Testing iCloud sync

The key-value storage capability is already in `Kindred.entitlements`; Xcode registers it with your team.
Sign two devices (or a device and the simulator) in to the same Apple Account, play on one, then open the
other. The game merges the other device's save at launch and whenever iCloud reports a change.

## Before the App Store

- [ ] Real AdMob IDs in `../ship.config.json` (they start as Google's test IDs)
- [ ] App Privacy questionnaire that matches AdMob
- [ ] Screenshots: 6.9" iPhone (iPhone only, so no iPad set)
- [ ] `npm run iaps` creates Remove Ads in App Store Connect
- [ ] Test on a real device: haptics, the silent switch, backgrounding mid-level
