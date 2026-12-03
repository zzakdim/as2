# Magic Boba for iOS

A native Swift app that hosts the game (`magic_boba/proto`) in a full-screen web view. The
gameplay, art and sound are the same tested code as the browser version. The Swift side adds what
only a native app can do:

| Native piece | File | What it does |
|---|---|---|
| Game host | `Sources/GameViewController.swift` | Full-screen WKWebView, offline bundle, safe areas, pause/resume, crash recovery |
| Haptics | `Sources/Haptics.swift` | Taptic Engine pattern for every game sound (select, pour, complete, win…) |
| Save + iCloud | `Sources/SaveStore.swift` | Save in UserDefaults, mirrored to iCloud key-value storage; other devices' saves are passed to the game, which merges them |
| Controllers | `Sources/Controller.swift` | MFi/PlayStation/Xbox and micro gamepads; buttons are forwarded to the game's focus ring |
| Ratings | `GameViewController.swift` | Review prompt after the 6th win (once per install) |
| Game Center | `Sources/GameCenter.swift` | Quiet sign-in, levels-solved leaderboard, 9 achievements, dashboard from Settings |
| Privacy manifest | `Support/PrivacyInfo.xcprivacy` | Declares UserDefaults (CA92.1), no tracking, no collected data |
| Audio | `Sources/MagicBobaApp.swift` | `.ambient` session: respects the silent switch and lets the player's own music keep playing |

This is the **Apple Arcade build** (see `../ARCADE.md`): no ads, no in-app purchases, no analytics. iPhone and
iPad are both targeted; on Apple silicon Macs it runs as "Designed for iPad".

> **Status:** written in a Linux container with no Xcode. Every Swift file passes a syntax check
> (`swiftc -parse`), and `SaveStore` (including the iCloud mirroring, against a fake store) was compiled
> and unit-tested with Swift 6 on Linux. The UIKit, WebKit and GameController parts can only be **compiled on a
> Mac**, which hasn't happened yet. The web game inside is covered by automated tests. Expect a small fix or two
> on the first Xcode build.

## Build and run (about 10 minutes)

You need a Mac with Xcode 15 or newer.

1. Install XcodeGen (generates the `.xcodeproj` from `project.yml`):
   ```bash
   brew install xcodegen
   ```
2. Generate the project:
   ```bash
   cd magic_boba/ios && xcodegen generate
   ```
3. Open it:
   ```bash
   open MagicBoba.xcodeproj
   ```
4. In Xcode, select the **MagicBoba** target ▸ **Signing & Capabilities**. Pick your team and change
   the bundle ID from `com.example.magicboba` to one you own.
5. Pick an iPhone simulator or your phone and press **Run**.

Each build runs `build_web.py` first, which bundles the latest game from `magic_boba/proto` into
`MagicBoba/Web/index.html`. Fonts are bundled too, so the app works fully offline.

**Debugging the game inside the app:** in a Debug build, open Safari ▸ Develop ▸ (your device) ▸
Magic Boba to get the web inspector and console.

## Accounts and IDs to set up (once)

| What | Where | Value in this project |
|---|---|---|
| Bundle ID, team | `project.yml` / Xcode ▸ Signing | `com.example.magicboba` (change it) |
| Game Center | App Store Connect ▸ Game Center | Leaderboard `boba.levels_solved`; achievements `boba.first_win`, `boba.level_20`, `boba.level_40`, `boba.level_60`, `boba.level_80`, `boba.perfect_10`, `boba.regular`, `boba.golden_tip`, `boba.all_stars` |
| iCloud | Xcode ▸ Signing & Capabilities ▸ iCloud ▸ **Key-value storage** | Already in `MagicBoba.entitlements`; Xcode registers it with your team |
| Privacy/support pages | Host `magic_boba/site/` (e.g. GitHub Pages) | `BobaPrivacyURL`, `BobaSupportURL` in `project.yml` |

**Build types:** Debug builds keep developer mode (Settings) and the Safari inspector. Release/Archive builds inject
`__BOBA_BUILD__ = 'release'`, which disables and hides developer mode.

## Testing iCloud sync and controllers

- **iCloud:** sign the simulator or two devices in to the same Apple Account, play on one, then open the other.
  The game merges the other device's save at launch and whenever iCloud reports a change ("Synced with your
  other devices ☁️"). The merge keeps the furthest progress of both; settings stay per device.
- **Controllers:** pair any MFi, PlayStation or Xbox controller (Settings ▸ Bluetooth). D-pad or left stick
  moves the focus ring, A pours or presses, B undoes or backs out, Y restarts, Menu opens settings. On a Mac or
  an iPad with a keyboard, the arrow keys, Enter, Esc and R do the same.

## Events

The game counts events (`level_start`, `level_win`, `stuck`, `spare_jar`, `shop_buy`, …) **on the device only**.
In a Debug build with developer mode on, they're logged to the web inspector console. Nothing is sent anywhere,
so the App Privacy answer is "Data Not Collected".

## Shipping to testers (TestFlight)

1. In App Store Connect, create the app with your bundle ID.
2. In Xcode: **Product ▸ Archive**, then **Distribute App ▸ App Store Connect ▸ Upload**.
3. In App Store Connect ▸ TestFlight, add testers by email (internal testers need no review).

See `../PLAYTEST.md` for what to watch during the first play tests.

## Before the App Store

- [ ] Real bundle ID and team
- [ ] Privacy policy URL (App Privacy: Data Not Collected)
- [ ] Screenshots: 6.9" iPhone and 13" iPad
- [ ] Test on a real device: haptics, the silent switch, backgrounding mid-pour, low-power mode
- [ ] Test iCloud sync between two devices, and a controller on iPhone, iPad and Mac
- [ ] iPad layout pass, and localisation (see `../ARCADE.md`)
