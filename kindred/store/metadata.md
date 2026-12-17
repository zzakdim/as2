# App Store listing: Kindred

The store text itself lives in `fastlane/metadata/<language>/` (sent by `npm run ship`). This file holds the
answers you type into App Store Connect by hand.

- **Name:** Kindred: Word Card Sort · **Subtitle:** Category solitaire, big words
- **Categories:** Games ▸ Word (primary), Games ▸ Puzzle (secondary)
- **Languages:** English (US, UK, Australia, Canada). The words are English only.

## App Privacy ("nutrition label")
Assumes AdMob on. Builds since 2026-12-16 send anonymous gameplay events (own Worker + TelemetryDeck if its ID is set): declare Usage Data › Product Interaction and Identifiers › Device ID (hashed random install ID), purpose Analytics, not linked to the user, not used for tracking.
- **Data used to track you:** none (no ATT prompt).
- **Data linked to you:** none.
- **Data collected by Google AdMob:** copy what Google's current App Store data disclosure for the Mobile Ads SDK
  lists (typically Identifiers › Device ID, Usage Data › Advertising Data, Diagnostics; third-party advertising and analytics).

## Age rating questionnaire
**None** for every content category; no web access; no user-generated content; in-app purchases: Yes; ads: Yes.
Expected rating **4+**. Not the Kids category (it forbids AdMob).

## Screenshots
`store/screenshots/*.jpg`, 6 shots, 6.9" iPhone (1320 × 2868): play, tricky words, daily puzzle, trips, big words, fair. Regenerate: `node kindred/store/make_screenshots.js`.
Remove Ads review screenshot: `store/iap/remove-ads.png`.
