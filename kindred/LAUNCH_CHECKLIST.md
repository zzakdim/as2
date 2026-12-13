# Kindred launch checklist

Everything Lin does by hand, in order. Steps for the release scripts are in `SHIPPING.md`.

## Before TestFlight
- [ ] developer.apple.com: App ID `com.bonepile.kindred` with iCloud (key-value) and In-App Purchase
- [ ] App Store Connect: new app "Kindred: Word Card Sort", SKU `kindred`; put its Apple ID in `ship.config.json` (`ascAppId`)
- [ ] AdMob: add the iOS app, a Rewarded unit and an Interstitial unit; put the three IDs in `ship.config.json`
- [ ] Copy `site/` to the website repo as `kindred/` (privacy and support pages)
- [ ] `npm run apply`, then `npm run xcode` and run it on your iPhone (first Xcode build: expect a small fix or two)
- [ ] `npm run iaps` (Remove Ads, $4.99)
- [ ] `npm run ship`, then add TestFlight testers

## Before review
- [ ] App Privacy answers (same as Magic Boba: AdMob, no tracking)
- [ ] Age rating 4+, categories Word then Puzzle
- [ ] Screenshots (6.9")
- [ ] Submit with the review notes in `fastlane/metadata/review_information/notes.txt`
