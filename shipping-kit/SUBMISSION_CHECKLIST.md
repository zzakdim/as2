# Before ANY App Review submission (every game, every version)

Lin's rule (2026-12-17): don't submit until every box below is checked, then get Lin's yes.
Each item here is something that has already bounced or stalled one of our games.

## Build
- [ ] Built from `main`, tests pass, version/build bumped.
- [ ] Xcode on the Mac is signed in (Settings > Accounts shows team 35NS844KDQ). Without it the upload fails with "No Accounts".
- [ ] The exact build was installed from TestFlight and played on a real iPhone: launch, first level, win, purchase screen. Also each new feature, buying and restoring each purchase, and an ad (check which level ads start at; Kindred: level 11). No crashes, nothing cut off.
- [ ] That build has finished processing and is attached to the version.

## App Review Information (Guideline 2.1 "Information Needed" — Mole Patch Nov 29, Kindred Dec 17)
- [ ] Notes answer all 7 questions (use `templates/APP_REVIEW_NOTES_TEMPLATE.txt`): purpose + audience, how to reach every feature, external services, regions, regulated/third-party material, IAP.
- [ ] New apps only (Lin, 2026-12-19: "only for new uploads"): screen recording from a physical iPhone on the latest iOS, starting at launch, showing typical play and the paid feature. Ready to attach. Updates: n/a, and the notes must not claim a video is attached.
- [ ] Contact name, email, phone (+1) filled in. No demo account needed (no login) unless the game has one.

## Store page
- [ ] Name, subtitle, description, keywords, promo text, support + privacy URLs for every listed language. Updates: "What's New" too.
- [ ] Screenshots show the real game (6.9" at least), no "AD" badges or test UI.
- [ ] Categories, price (free), territories, copyright, content rights answer.
- [ ] Age rating questionnaire done.

## Privacy and compliance
- [ ] App Privacy answers match the build: AdMob's privacy manifest + our analytics (own Worker, TelemetryDeck if its ID is set). Published.
- [ ] Website privacy page says the same thing as App Privacy (update it before the build that adds a new SDK or analytics).
- [ ] Tracking answer decided by Lin (No unless the app shows the ATT prompt).
- [ ] China compliance forms (security assessment, AI services) answered.
- [ ] AdMob: app exists, real ad unit IDs in the build, app-ads.txt on the site.

## Purchases
- [ ] Each IAP: price, display name, description, review screenshot; attached to the same submission as the version.
- [ ] Restore Purchases reachable.

## Submit
- [ ] Every box above checked; post the checklist in the thread; Lin says yes; then submit. Release type (automatic/manual) as Lin chose.

A box that can't be checked stays open: stop and ask Lin. Mark a box "n/a" only with the reason. Resubmissions count too.

## Rejections so far (read before each submission; add each new one with its fix)
| Date | Game | Guideline | Why | Fix |
|---|---|---|---|---|
| 2026-11-29 (commit date) | Mole Patch | 2.1 Information Needed | No written answers or recording | a91f02e: answers in the review notes |
| 2026-12-03 (commit date) | Mole Patch | 2.1 | Tracking prompt | 9c831b9, then 5d6c247: tracking dropped, non-personalized ads |
| 2026-12-17 | Kindred 1.0 | 2.1 Information Needed | No written answers or recording | c1cefc2: answers in the review notes; recording still needed |
