# Magic Boba: launch checklist

Compiled from App Store submission checklists, Apple's App Review Guidelines, Google's AdMob/UMP setup guide
and mobile-game QA checklists (sources at the end). Status as of 6 Dec 2026.

**All IDs and links now live in `ship.config.json`; `SHIPPING.md` has the step-by-step release plan.**

✅ done and tested · 🟡 done in code, needs a real device/Xcode to confirm · 👤 needs you (accounts, money, legal)

## 1. App Review guidelines

| Item | Status | Notes |
|---|---|---|
| 4.2 Minimum functionality / 4.7 HTML5 games: must not look like a wrapped website | 🟡 | Game is bundled and fully offline, and adds native haptics, Game Center, StoreKit, iCloud sync, game controllers, audio session, consent. Review notes explain this (`store/metadata.md`). Biggest residual risk, see §9 |
| 2.1 App completeness: no placeholders, no crashes | ✅ / 👤 | 160 levels, no "coming soon" screens. Replace `example.com` links and `com.example` IDs |
| 2.3 Accurate metadata and screenshots | ✅ | Screenshots are captured from the real game (`store/make_screenshots.js`) |
| 3.1.1 Purchases through IAP only; non-consumables restorable | 🟡 | StoreKit 2 Remove Ads, **Restore purchases** in Settings, entitlements re-checked from Apple each launch (refunds honoured) |
| 3.1.2 No paid loot boxes; disclose odds | ✅ | The golden tip is a free in-game coin reward; nothing random is sold |
| 4.5.1 Game Center used correctly | 🟡 | Quiet sign-in, achievements and leaderboard, dashboard from Settings |
| 5.1.1 Privacy policy linked in app and in App Store Connect | ✅ / 👤 | Settings ▸ Privacy. Pages written (`site/`); you need to host them |
| 5.1.2 Data use / tracking | ✅ | No tracking, no ATT prompt, ads capped at general-audience content |
| Developer/debug features hidden in release | ✅ | Release builds inject `__BOBA_BUILD__='release'`, and dev mode is off and hidden (tested) |

## 2. Privacy and data

| Item | Status | Notes |
|---|---|---|
| Privacy manifest `PrivacyInfo.xcprivacy` | ✅ | UserDefaults with reason CA92.1, no tracking, no collected data. AdMob/UMP ship their own |
| App Privacy "nutrition label" | 👤 | Answers drafted in `store/metadata.md`; copy AdMob's from Google's current disclosure |
| No account, so no account deletion needed | ✅ | |
| Save data only on device | ✅ | |
| GDPR/UK consent before ads (Google UMP) | 🟡 | `Consent.swift`: consent refreshed each launch, form shown if required, ads only start after; **Ad privacy choices** button appears when required |
| Not child-directed; no Kids category | ✅ | Privacy policy says so; ads capped at G |

## 3. Monetisation

| Item | Status | Notes |
|---|---|---|
| Rewarded ads optional and only for a reward the player chose | ✅ | Vial button only; never interrupts play |
| Interstitials only between levels, never mid-level; Remove Ads turns them off | ✅ | Every 3 wins, as the player leaves the win card (`afterInterstitial` in play.html) |
| Reward only on completion; handles no-fill and closing early | ✅ | Tested with the fake bridge |
| `SKAdNetworkItems` in Info.plist | 🟡 | Google's full list (50, from Pup Blast) in `ios/skadnetwork-ids.txt`, written in by `npm run apply` |
| AdMob app ID / ad unit (replace Google's test IDs) | 👤 | `ship.config.json` → `ios.ads`; the SDK packages are added automatically |
| `app-ads.txt` on your developer website | ✅ / 👤 | Already at zzakdim.github.io (same AdMob account as Pup Blast); set the Marketing URL to that site |
| IAP product created in App Store Connect | 👤 | `npm run iaps` creates it from `ship.config.json` |
| Local purchase testing | ✅ | `MagicBoba.storekit` wired into the Run scheme |
| No level requires paying or watching ads | ✅ | Every level is solver-proven winnable with no vial, under a frustration cap |

## 4. Quality: stability and bugs

| Item | Status | Notes |
|---|---|---|
| Rules engine tests | ✅ | 34 tests (`proto/engine.test.js`), including the long-flavour and finished-cup rules and endless-mode fairness |
| Every level solvable | ✅ | Each level's stored solution replays to a win in the engine, and all 160 are also played through the real UI by tapping (`proto/playthrough.test.js`) |
| Player-flow tests incl. native bridge | ✅ | 32 checks (`proto/ui.test.js`), including ads, purchases, iCloud merge, Daily Brew, Endless, regulars, café and keyboard play |
| Random-input stress test | ✅ | `proto/monkey.test.js`: 4 × 1,500 random actions (taps, double-taps, undo, restart, vials, menus) with state/DOM invariants. **Found and fixed 2 bugs** (see §10) |
| Swift compiles | 🟡 | Every file passes `swiftc -parse`; `SaveStore` compiled and unit-tested on Linux. Full build needs Xcode |
| Web content process crash recovery | 🟡 | Reloads automatically; save survives (it's in UserDefaults) |

## 5. Quality: interruptions and lifecycle

| Item | Status | Notes |
|---|---|---|
| Backgrounding, calls, Control Center | 🟡 | Audio suspends on resign-active and resumes on return; no timers in gameplay, so nothing is lost |
| Silent switch respected; other apps' music keeps playing | 🟡 | `.ambient` audio session |
| Sound starts only after a tap | ✅ | |
| Reinstall/upgrade keeps purchases | 🟡 | Entitlements come from StoreKit, not the save |

## 6. Quality: save data

| Item | Status | Notes |
|---|---|---|
| Corrupted save does not crash or wipe silently | ✅ | Fresh start, damaged copy kept (`boba.save.v1.damaged`) (tested) |
| Bad values cleaned, good ones kept | ✅ | Every field type-checked, unknown levels/skins dropped (tested) |
| Tampered save can't inject code | ✅ | Native side only injects valid JSON objects (tested in Swift) |
| Save survives relaunch | ✅ | Tested |
| Save follows the player across devices (iCloud) | 🟡 | Merge tested in the browser, and the Swift store on Linux; confirm across two real devices |

## 7. Accessibility

| Item | Status | Notes |
|---|---|---|
| Colour-blind support | ✅ | Settings ▸ Colour symbols: a distinct shape per flavour, also on order cards |
| VoiceOver | ✅ / 🟡 | Every cup announces its contents and free space; buttons labelled; level results announced. Test with VoiceOver on a device |
| Keyboard, game controllers, Switch Control | ✅ / 🟡 | A focus ring moves over cups and buttons (arrows/d-pad, Enter/A, Esc/B). Test real controllers on a device |
| Reduce Motion | ✅ | Flights, shakes, confetti and ambient motion off |
| No flashing | ✅ | |
| Small screens | ✅ | All 160 levels checked on iPhone 13 and iPhone SE: cups never shrink below a comfortable tap size (about 37 px wide); busy shelves scroll instead, with the buttons pinned at the bottom |

## 8. Performance

| Item | Status | Notes |
|---|---|---|
| Frame rate on older hardware | ✅ / 🟡 | At 4× CPU slowdown: 54–60 fps in play, 55 fps in the win celebration (was 38/36 before the fixes in §10). Confirm on an iPhone XR/SE |
| Memory | ✅ | ~10 MB JS heap after a session |
| App size | ✅ | Game + fonts are ~0.3 MB; the app is mostly the native shell (plus the ads SDK if enabled) |
| Fully offline | ✅ | Fonts bundled, no network calls except ads/Game Center/StoreKit/iCloud |

## 9. Store listing and launch

| Item | Status | Notes |
|---|---|---|
| Name, subtitle, keywords, description, review notes | ✅ | `store/metadata.md` (lengths checked) |
| Screenshots 6.9" | ✅ | 5 × 1320×2868 in `store/screenshots/` |
| App icon 1024 px, no alpha | ✅ | |
| Age rating answers | ✅ / 👤 | Expected 4+ (answers drafted). Apple's questionnaire changed in 2025–26, so answer the current version |
| Support and privacy URLs | 👤 | Host `site/` at zzakdim.github.io/magicboba/ and put the URLs in `ship.config.json` |
| Apple Developer account, bundle ID, signing | 👤 | |
| Game Center leaderboards (`boba.levels_solved`, `boba.endless_best`, recurring daily `boba.daily_moves` low-first at 00:00 UTC) + 9 achievements created (ids changed: `boba.level_40…160`) | 👤 | IDs in `ios/README.md` |
| Build, upload, store text | 🟡 | `npm run ship` (Pup Blast's pipeline, adapted; see `SHIPPING.md`) |
| TestFlight beta with 5–10 players | 👤 | `PLAYTEST.md` |
| Export compliance | ✅ | `ITSAppUsesNonExemptEncryption = NO` |

## 10. Bugs and issues found during this pass (fixed)

1. **Win screen could go missing** (monkey test). Input unlocked a moment before the win check, so a quick extra tap could overlap the celebration. Input now stays locked until the win check finishes, and the celebration can't run twice.
2. **Dead board after "Level map"** (monkey test). Leaving the win card for the level map, then backing out, returned to a finished board with nothing to do. "Level map" now moves the board to the next level first.
3. **Frame drops** (profiling). Per-layer bubble and glint animations forced full repaints every frame. They are now compositor-only, which took play from 38 to 54 fps on a throttled CPU.
4. **First-tap hitch** (profiling). Building the reverb used about 200k `Math.pow` calls; it's now a running multiply.
5. **Stale tips across levels**. Delayed tips could appear on the next level (fixed in the previous pass, now covered by tests).
6. **Tall jar could never be filled from a pure cup** (6 Dec). The solver treated "pour a one-flavour cup into an empty cup"
   as pointless even when the empty cup was a different size, so six layers could never be gathered in the tall jar.
7. **Pour into a locked cup** (6 Dec). The UI's allowance for pure-cup-into-empty-cup pours skipped the lock and
   cracked-cup checks; a pure cup could be poured into an empty locked cup.
8. **"Done" too early** (6 Dec). Four layers of a six-layer flavour glowed as finished and stayed put. A cup now only
   counts as done once its whole flavour is finished (`engine.finished`).
9. **Stale level solutions** (6 Dec). Cached levels whose spec hadn't changed kept solutions from the old win rule;
   every shipped solution is now replayed under the current rules before shipping.

## Sources

- [Apple App Review Guidelines](https://developer.apple.com/support/downloads/terms/app-review-guidelines/App-Review-Guidelines-English-UK.pdf)
- [Apple Developer Forums: Guideline 4.2 rejections](https://developer.apple.com/forums/thread/704430), [4.7 HTML5 games](https://developer.apple.com/forums/thread/117933)
- [Median: will Apple approve my WebView app?](https://median.co/blog/will-apple-approve-my-webview-app), [Habr: HTML5 games and 4.7](https://habr.com/en/articles/700650)
- [iOS App Submission Checklist 2026 (Whixframe)](https://www.whixframe.com/blog/ios-app-submission-checklist), [App Store Submission Checklist 2026 (AppLaunchFlow)](https://www.applaunchflow.com/blog/app-store-submission-checklist-2026), [Forasoft 2026 checklist](https://www.forasoft.com/blog/article/how-to-get-you-app-approved-on-google-play-and-app-store)
- [Google: Set up UMP SDK (iOS)](https://developers.google.com/admob/ios/privacy), [Google: iOS privacy strategies / SKAdNetwork](https://developers.google.com/admob/ios/ios14?hl=en)
- [QAwerk: Mobile game testing checklist](https://qawerk.com/blog/mobile-game-testing-detailed-qa-checklist/), [Bugnet: QA checklist for release](https://bugnet.io/blog/how-to-build-qa-checklist-for-game-release), [Kobiton: pre-launch checklist](https://kobiton.com/guides/mobile-game-testing-checklist-pre-launch-success/)
