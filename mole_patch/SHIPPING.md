# Mole Patch: shipping to the App Store

The game is a web app wrapped in a native iOS shell with [Capacitor](https://capacitorjs.com). Plugins:
AdMob rewarded ads (hints), haptics, native storage for progress, status bar.

## Project layout

| Path | What it is |
|---|---|
| `index.html` | The whole game UI. Also publishes as the web preview. |
| `engine.js` | Logic solver, difficulty grading, level generator. |
| `levels.js` | 100 pre-built levels. Generated, do not edit. |
| `tools/build_levels.js` | Regenerates `levels.js` (`npm run levels`). |
| `tools/build_web.js` | Builds `www/` for the app: full HTML document, bundled fonts (`npm run build`). |
| `tools/build_art.js` | Renders the app icon and launch image into `assets/art` and the Xcode asset catalog. |
| `ios/` | The Xcode project (Swift Package Manager, no CocoaPods). |

## Run it on a Mac

Needs Xcode 16 or later.

```bash
cd mole_patch
```

```bash
npm install
```

```bash
npm run ios
```

That builds `www/`, copies it into the Xcode project and opens Xcode. In Xcode: select the **App** target,
then **Signing & Capabilities**, pick your team, and run on a simulator or a phone.
After changing any game file, run `npm run build && npx cap sync ios` again.

Ads in this build are Google's **test ads**, so tapping them is safe.

## Before submitting

### Accounts
- [ ] Apple Developer Program membership.
- [ ] AdMob account, with an iOS app and one **Rewarded** ad unit.
- [ ] A small website for the support URL, privacy policy and `app-ads.txt`.

### Identity
- [ ] Choose the bundle ID. It is the placeholder `app.molepatch.game` in `capacitor.config.json` and in Xcode
      (target **App** › General › Bundle Identifier). It cannot change after the first upload.
- [ ] Check the name "Mole Patch" is free on the App Store.
- [ ] Version and build number: Xcode › target **App** › General.

### Ads (switch from test to live)
- [ ] `ios/App/App/Info.plist`: replace `GADApplicationIdentifier` (now Google's test app ID) with your AdMob **app** ID.
- [ ] `index.html`, `AD_CONFIG`: set `iosRewardedHint` to your rewarded **ad unit** ID and `testing: false`.
- [ ] `Info.plist` › `SKAdNetworkItems`: add Google's full list of ad network IDs from the
      [Google Mobile Ads iOS quick start](https://developers.google.com/admob/ios/quick-start). Only Google's own ID is in now.
- [ ] AdMob › Privacy & messaging: create the European consent message and the iOS tracking (IDFA) explainer.
      The app already shows the consent form when Google says it is required, and Apple's tracking prompt
      just before the first ad.
- [ ] Publish `app-ads.txt` on your website and link the site in the App Store listing.
- [ ] Set the AdMob maximum ad content rating to suit the age rating you choose.

### Privacy
- [ ] Privacy policy page, covering Google AdMob and the advertising identifier.
- [ ] App Store Connect › App Privacy: declare what the Google Mobile Ads SDK collects
      (Google keeps a guide: "Prepare for Apple's App Store data disclosure requirements").
      The game itself collects nothing; progress stays on the device.
- [ ] Privacy manifest: `ios/App/App/PrivacyInfo.xcprivacy` covers the app's own storage use.
      Capacitor and the Google SDK include their own.

### Store listing
- [ ] Screenshots: 6.9" iPhone (1320 × 2868). The app is set up for iPad too, so 13" iPad screenshots are
      required unless you make it iPhone-only (target **App** › General › Supported Destinations).
- [ ] Description, keywords, subtitle, category (Games › Puzzle), support URL.
- [ ] Age rating questionnaire.

### Test on a real phone
- [ ] First hint: tracking prompt appears, then a test ad; the hint arrives only after the ad finishes.
- [ ] Close an ad early: no hint.
- [ ] Airplane mode: hints are free with a note, and the game works offline (fonts are bundled).
- [ ] Haptics on X, dig, wrong guess and win.
- [ ] Progress survives quitting and relaunching.
- [ ] Notch and home-indicator spacing on a recent iPhone and an iPhone SE.

### Upload
- [ ] Xcode › Product › Archive, then Distribute App › App Store Connect.
- [ ] TestFlight round with a few players before release.
