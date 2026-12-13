# Muster for iOS

A native Swift app that hosts the game (`historical_td/game`) in a full-screen, landscape-only web
view. The battle, art and sound are the same code as the browser test build. The Swift side adds:

| Native piece | File | What it does |
|---|---|---|
| Game host | `Sources/GameViewController.swift` | Full-screen WKWebView, offline bundle, safe areas, pauses the battle when the app goes to the background, recovers if iOS kills the web process |
| Haptics | `Sources/Haptics.swift` | Taptic patterns for building, waves, leaks, colossus slams, wins |
| Save + iCloud | `Sources/SaveStore.swift` | Save in UserDefaults, injected before the game starts, mirrored to iCloud key-value storage; the game merges other devices' saves |
| Analytics | `Sources/Analytics.swift` | Receives every game event (`level_start`, `level_win`, `chest`…); logs to Xcode's console until an SDK is plugged in |
| Audio | `Sources/MusterApp.swift` | `.ambient` session: respects the silent switch and lets the player's music play |

| Ads | `Sources/Ads.swift`, `Sources/Consent.swift` | AdMob rewarded (bonus chest, +100 starting gold, revive) and an ad break between battles (from level 3, at most every 3 battles and 3 minutes). Google consent (UMP) runs before any ad request. Google's test IDs until yours are in `project.yml` |
| Remove Ads | `Sources/Store.swift`, `Support/Muster.storekit` | StoreKit 2 non-consumable `com.bonepile.muster.noads` ($4.99): no ad breaks, every ad bonus free. Restore purchases in Settings |

No tracking SDKs. Analytics only logs to the Xcode console.

> **Status:** written in a Linux container with no Xcode. The Swift files are adapted from Kindred's
> shell (same structure) but have not been compiled yet. Expect a small fix or two on the first
> Xcode build. `SaveStore.swift` and `Analytics.swift` are Kindred's, renamed.

## Build and run

You need a Mac with Xcode 15 or newer, and XcodeGen (`brew install xcodegen`).

```bash
cd historical_td/ios && xcodegen generate && open Muster.xcodeproj
```

Pick your phone or an iPhone simulator and press **Run**. Each build runs `build_web.py` first,
which inlines the latest game from `historical_td/game` into `Muster/Web/index.html`. Fonts are
bundled in `Muster/Web/fonts`, so the app works offline.

**Debugging the game inside the app:** in a Debug build, Safari ▸ Develop ▸ (your device) ▸ Muster.

## Still to do before the App Store

- [ ] App icon: `Muster/Assets.xcassets/AppIcon.appiconset/AppIcon.png` (1024×1024) is a placeholder render
- [ ] Final name and bundle ID (`com.bonepile.muster` is a working title)
- [ ] AdMob app + rewarded and interstitial units; put the IDs in `project.yml`; add the SKAdNetwork list
- [ ] Create Remove Ads ($4.99, Non-Consumable) in App Store Connect
- [ ] App Privacy questionnaire that matches AdMob
- [ ] Privacy and support pages on zzakdim.github.io
- [ ] Screenshots: 6.9" iPhone, landscape
