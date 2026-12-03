# Magic Boba: launch checklist

Compiled from App Store submission checklists, Apple's App Review Guidelines, Google's AdMob/UMP setup guide (no longer used)
and mobile-game QA checklists (sources at the end). Status as of 3 Dec 2026. **Now targeting Apple Arcade and Netflix Games (see `ARCADE.md`): no ads, no in-app purchases.** Ad and purchase rows were removed.

✅ done and tested · 🟡 done in code, needs a real device/Xcode to confirm · 👤 needs you (accounts, money, legal)

## 1. App Review guidelines

| Item | Status | Notes |
|---|---|---|
| 4.2 Minimum functionality / 4.7 HTML5 games: must not look like a wrapped website | 🟡 | Game is bundled and fully offline, and adds native haptics, Game Center, iCloud sync, game controllers and the audio session. Review notes explain this (`store/metadata.md`). Biggest residual risk, see §9 |
| 2.1 App completeness: no placeholders, no crashes | ✅ / 👤 | 80 levels, no "coming soon" screens. Replace `example.com` links and `com.example` IDs |
| 2.3 Accurate metadata and screenshots | ✅ | Screenshots are captured from the real game (`store/make_screenshots.js`) |
| 3.1 Payments | ✅ | Nothing is sold. Coins are earned in play and spent on cosmetics only |
| 4.5.1 Game Center used correctly | 🟡 | Quiet sign-in, achievements and leaderboard, dashboard from Settings |
| 5.1.1 Privacy policy linked in app and in App Store Connect | ✅ / 👤 | Settings ▸ Privacy. Pages written (`site/`); you need to host them |
| 5.1.2 Data use / tracking | ✅ | No tracking, no ads, no analytics: Data Not Collected |
| Developer/debug features hidden in release | ✅ | Release builds inject `__BOBA_BUILD__='release'`, and dev mode is off and hidden (tested) |

## 2. Privacy and data

| Item | Status | Notes |
|---|---|---|
| Privacy manifest `PrivacyInfo.xcprivacy` | ✅ | UserDefaults with reason CA92.1, no tracking, no collected data |
| App Privacy "nutrition label" | ✅ / 👤 | Data Not Collected (`store/metadata.md`) |
| No account, so no account deletion needed | ✅ | |
| Save data on device and in the player's own iCloud | 🟡 | Merge tested in the browser, and the Swift store on Linux; confirm across two real devices |
| Not child-directed | ✅ | Privacy policy says so. With no ads or purchases, a 4+ rating is straightforward |

## 3. Arcade / Netflix fit (replaces monetisation)

| Item | Status | Notes |
|---|---|---|
| No ads, no in-app purchases, no analytics SDKs | ✅ | Removed from the game and the app (tested: none of those messages are ever sent) |
| No progress gates | ✅ | Every level solver-proven winnable; spare jars are free |
| iPhone + iPad | 🟡 | Both targeted; iPad gets the phone layout centred, a wider layout is still to do |
| Mac | 🟡 | "Designed for iPad" on Apple silicon; keyboard play works |
| Controllers | 🟡 | Built and tested with the keyboard and a simulated pad; needs a real controller test |
| Localisation | ❌ | English only (see `ARCADE.md`) |
| Pitch materials | 👤 | Outline in `ARCADE.md`; needs a TestFlight build and a short capture |

## 4. Quality: stability and bugs

| Item | Status | Notes |
|---|---|---|
| Rules engine tests | ✅ | 30 tests (`proto/engine.test.js`), including a year of Daily Brews |
| Every level solvable | ✅ | Each level's stored solution replays to a win |
| Player-flow tests incl. native bridge | ✅ | 30 checks (`proto/ui.test.js`), including iCloud merge, Daily Brew, regulars, café and keyboard play |
| Random-input stress test | ✅ | `proto/monkey.test.js`: 4 × 1,500 random actions (taps, double-taps, undo, restart, vials, menus) with state/DOM invariants. **Found and fixed 2 bugs** (see §10) |
| Swift compiles | 🟡 | Every file passes `swiftc -parse`; `SaveStore` compiled and unit-tested on Linux. Full build needs Xcode |
| Web content process crash recovery | 🟡 | Reloads automatically; save survives (it's in UserDefaults) |

## 5. Quality: interruptions and lifecycle

| Item | Status | Notes |
|---|---|---|
| Backgrounding, calls, Control Center | 🟡 | Audio suspends on resign-active and resumes on return; no timers in gameplay, so nothing is lost |
| Silent switch respected; other apps' music keeps playing | 🟡 | `.ambient` audio session |
| Sound starts only after a tap | ✅ | |
| Reinstall keeps progress | 🟡 | Restored from iCloud key-value storage |

## 6. Quality: save data

| Item | Status | Notes |
|---|---|---|
| Corrupted save does not crash or wipe silently | ✅ | Fresh start, damaged copy kept (`boba.save.v1.damaged`) (tested) |
| Bad values cleaned, good ones kept | ✅ | Every field type-checked, unknown levels/skins dropped (tested) |
| Tampered save can't inject code | ✅ | Native side only injects valid JSON objects (tested in Swift) |
| Save survives relaunch | ✅ | Tested |

## 7. Accessibility

| Item | Status | Notes |
|---|---|---|
| Colour-blind support | ✅ | Settings ▸ Colour symbols: a distinct shape per flavour, also on order cards |
| VoiceOver | ✅ / 🟡 | Every cup announces its contents and free space; buttons labelled; level results announced. Test with VoiceOver on a device |
| Keyboard, game controllers, Switch Control | ✅ / 🟡 | A focus ring moves over cups and buttons (arrows/d-pad, Enter/A, Esc/B). Test real controllers on a device |
| Reduce Motion | ✅ | Flights, shakes, confetti and ambient motion off |
| No flashing | ✅ | |
| Small screens | ✅ | All 80 levels checked on iPhone 13 and iPhone SE: cups never shrink below a comfortable tap size (about 37 px wide); busy shelves scroll instead, with the buttons pinned at the bottom |

## 8. Performance

| Item | Status | Notes |
|---|---|---|
| Frame rate on older hardware | ✅ / 🟡 | At 4× CPU slowdown: 54–60 fps in play, 55 fps in the win celebration (was 38/36 before the fixes in §10). Confirm on an iPhone XR/SE |
| Memory | ✅ | ~10 MB JS heap after a session |
| App size | ✅ | Game + fonts are ~0.3 MB; the app is mostly the native shell |
| Fully offline | ✅ | Fonts bundled, no network calls except Game Center and iCloud |

## 9. Store listing and launch

| Item | Status | Notes |
|---|---|---|
| Name, subtitle, keywords, description, review notes | ✅ | `store/metadata.md` (lengths checked) |
| Screenshots 6.9" | ✅ | 5 × 1320×2868 in `store/screenshots/` |
| App icon 1024 px, no alpha | ✅ | |
| Age rating answers | ✅ / 👤 | Expected 4+ (answers drafted). Apple's questionnaire changed in 2025–26, so answer the current version |
| Support and privacy URLs | 👤 | Host `site/` (e.g. GitHub Pages) and put the URLs in `project.yml` |
| Apple Developer account, bundle ID, signing | 👤 | |
| Game Center leaderboard + 9 achievements created (ids changed: `boba.levels_solved`, `boba.level_20…80`) | 👤 | IDs in `ios/README.md` |
| TestFlight beta with 5–10 players | 👤 | `PLAYTEST.md` |
| Export compliance | ✅ | `ITSAppUsesNonExemptEncryption = NO` |

## 10. Bugs and issues found during this pass (fixed)

1. **Win screen could go missing** (monkey test). Input unlocked a moment before the win check, so a quick extra tap could overlap the celebration. Input now stays locked until the win check finishes, and the celebration can't run twice.
2. **Dead board after "Level map"** (monkey test). Leaving the win card for the level map, then backing out, returned to a finished board with nothing to do. "Level map" now moves the board to the next level first.
3. **Frame drops** (profiling). Per-layer bubble and glint animations forced full repaints every frame. They are now compositor-only, which took play from 38 to 54 fps on a throttled CPU.
4. **First-tap hitch** (profiling). Building the reverb used about 200k `Math.pow` calls; it's now a running multiply.
5. **Stale tips across levels**. Delayed tips could appear on the next level (fixed in the previous pass, now covered by tests).

## Sources

- [Apple App Review Guidelines](https://developer.apple.com/support/downloads/terms/app-review-guidelines/App-Review-Guidelines-English-UK.pdf)
- [Apple Developer Forums: Guideline 4.2 rejections](https://developer.apple.com/forums/thread/704430), [4.7 HTML5 games](https://developer.apple.com/forums/thread/117933)
- [Median: will Apple approve my WebView app?](https://median.co/blog/will-apple-approve-my-webview-app), [Habr: HTML5 games and 4.7](https://habr.com/en/articles/700650)
- [iOS App Submission Checklist 2026 (Whixframe)](https://www.whixframe.com/blog/ios-app-submission-checklist), [App Store Submission Checklist 2026 (AppLaunchFlow)](https://www.applaunchflow.com/blog/app-store-submission-checklist-2026), [Forasoft 2026 checklist](https://www.forasoft.com/blog/article/how-to-get-you-app-approved-on-google-play-and-app-store)
- [Google: Set up UMP SDK (iOS)](https://developers.google.com/admob/ios/privacy), [Google: iOS privacy strategies / SKAdNetwork](https://developers.google.com/admob/ios/ios14?hl=en)
- [QAwerk: Mobile game testing checklist](https://qawerk.com/blog/mobile-game-testing-detailed-qa-checklist/), [Bugnet: QA checklist for release](https://bugnet.io/blog/how-to-build-qa-checklist-for-game-release), [Kobiton: pre-launch checklist](https://kobiton.com/guides/mobile-game-testing-checklist-pre-launch-success/)
