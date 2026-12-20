# Mole Patch: shipping to the App Store

The game is a web app in a native iOS shell ([Capacitor](https://capacitorjs.com)), released with
[fastlane](https://fastlane.tools). Almost everything App Store Connect asks for lives in this repo as files,
and one command uploads it.

## What is automated, and what isn't

| Step | How |
|---|---|
| Register bundle ID, create the app record | `fastlane setup` (Apple ID login once; Apple's API can't create apps) |
| Screenshots, iPhone 6.9" and iPad 13" | Generated from the game: `fastlane screenshots` |
| Name, subtitle, description, keywords, promo text | `fastlane/metadata/en-US/*.txt` |
| Categories, copyright, age rating, review notes | `fastlane/Deliverfile`, `fastlane/age_rating.json`, `fastlane/metadata/review_information/` |
| App Privacy answers | `fastlane/app_privacy_details.json` via `fastlane privacy` (Apple ID login) |
| Signing certificates and profiles | Automatic, using the API key, during `fastlane beta` |
| Build, upload to TestFlight | `fastlane beta` |
| Export compliance, content rights, submit for review | `fastlane release` |
| **Manual:** Apple Developer membership, API key | Once, on the web (below) |
| **Manual:** AdMob app, ad unit, consent messages | AdMob has no setup API (below) |
| **Manual:** hosting the privacy policy, support page, `app-ads.txt` | Templates in `site/` |

## One-time setup (about 20 minutes)

1. **Apple Developer Program** membership.
2. **App Store Connect API key**: App Store Connect › Users and Access › Integrations › App Store Connect API ›
   generate a key with the App Manager role. Download the `.p8` and keep it outside the repo.
3. **On your Mac** (Xcode 16 or later, Node, Ruby):

   ```bash
   cd mole_patch
   ```

   ```bash
   npm install && bundle install
   ```

   ```bash
   cp fastlane/.env.example fastlane/.env
   ```

   Fill in `fastlane/.env`: key ID, issuer ID, `.p8` path, team ID, bundle ID, Apple ID, URLs, review contact.
   It is git-ignored.
4. **Host `site/`** anywhere static (GitHub Pages, Netlify, your domain). Fill in the contact email and date in
   `privacy.html` and `support.html` first. Put the two URLs in `.env`.
5. **AdMob** (admob.google.com): add an iOS app, then two **Rewarded** ad units, "Hint" and "Sniff". Then:
   Add one **Interstitial** unit too, "Between levels", for `ADMOB_INTERSTITIAL_UNIT` (leave it empty for no between-level ads).
   - Put the IDs in `fastlane/.env`: `ADMOB_APP_ID` (the **app** ID) and `ADMOB_HINT_UNIT` / `ADMOB_SNIFF_UNIT`
     (the two **ad unit** IDs). `fastlane beta` writes them into the build and turns test mode off; without them it
     builds with Google's test ads and says so. Nothing to edit in `index.html` or `Info.plist`.
     The first hint per level is free (`FREE_HINTS_PER_LEVEL` in `index.html`); a sniff plays `count: 2` ads in a row.
   - `Info.plist` › `SKAdNetworkItems`: paste Google's full list from the
     [Google Mobile Ads iOS quick start](https://developers.google.com/admob/ios/quick-start) (only Google's own ID is in now).
   - AdMob › Privacy & messaging: create the European consent message. Do **not** create an IDFA explainer:
     the app does not track (no tracking prompt, non-personalized ads only).
   - `site/app-ads.txt`: your publisher ID, hosted at the root of the domain in your listing's marketing or support URL.
6. **Check the privacy answers** in `fastlane/app_privacy_details.json` against Google's current
   "Prepare for Apple's App Store data disclosure requirements" page for the Mobile Ads SDK. They are a legal
   declaration; the file is a starting point based on Google's published list.

## Release

Run from `mole_patch/`:

```bash
bundle exec fastlane setup
```

```bash
bundle exec fastlane privacy
```

```bash
bundle exec fastlane listing
```

```bash
bundle exec fastlane beta
```

Install from TestFlight and run the phone checks below. Then:

```bash
bundle exec fastlane release
```

Later updates: change the version in Xcode (target **App** › General › Version), then `listing` (if the text or
screenshots changed), `beta`, `release`. Add `fastlane/metadata/en-US/release_notes.txt` for updates; the first
version must not have release notes.

## Phone checks before `release`

- [ ] Fresh install: no tracking prompt appears, ever.
- [ ] First hint in a level is free. Second hint: an ad; the hint arrives only after it finishes.
- [ ] Sniff out: two ads in a row, then a mole. Close either early: no mole.
- [ ] Close a hint ad early: no hint.
- [ ] Airplane mode: hints are free with a note, and the game works offline.
- [ ] Haptics on X, dig, wrong guess and win.
- [ ] Progress survives quitting and relaunching.
- [ ] Notch and home-indicator spacing on a recent iPhone, an iPhone SE and an iPad.

## Project layout

| Path | What it is |
|---|---|
| `index.html` | The whole game UI. Also publishes as the web preview. |
| `engine.js` | Logic solver, difficulty grading, level generator. |
| `levels.js` | 150 pre-built levels. Generated: `npm run levels`. |
| `tools/build_web.js` | Builds `www/` for the app (`npm run build`). |
| `tools/build_art.js` | Renders the app icon and launch image. |
| `tools/screenshots.js` | Renders App Store screenshots from the built game. |
| `ios/` | Xcode project (Swift Package Manager). |
| `fastlane/` | Release lanes and every App Store Connect answer. |
| `site/` | Privacy policy, support page, `app-ads.txt` to host. |

## If something fails

- **Age rating upload rejected:** Apple adds questions now and then. Run `bundle update fastlane` and compare
  `fastlane/age_rating.json` with the fields fastlane lists in the error.
- **Price:** set Free once in App Store Connect › Pricing and Availability (fastlane can't set prices any more).
- **App name:** the store name is "Mole Patch: Logic Puzzle" (plain "Mole Patch" belongs to another developer).
- **Signing errors in `beta`:** check `TEAM_ID`, and that the API key has the App Manager or Admin role.
