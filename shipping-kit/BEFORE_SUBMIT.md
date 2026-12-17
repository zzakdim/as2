# Before submitting to App Review

Lin's rule (2026-12-17): nothing is submitted or resubmitted until every line here is checked off.
Copy the list into the project thread, mark each line ✓ (with how it was checked) or "n/a" (with why), and
submit only when no line is open. If one can't be checked, stop and ask Lin.

## Every submission
- [ ] Lin has asked for this submission, naming the game.
- [ ] The exact build being submitted was played on a real iPhone from TestFlight: launch, a full level, win screen,
      settings, each new feature, an ad, buying and restoring each purchase. Nothing broken.
- [ ] The build is processed and attached to the version. Tests pass.
- [ ] Review notes (`fastlane/metadata/review_information/notes.txt`) answer all 7 questions in
      `templates/APP_REVIEW_NOTES_TEMPLATE.txt`, match this build, and are live in App Store Connect.
- [ ] Review contact: name, email, phone starting with +1.
- [ ] Store text, "What's New" (updates) and screenshots match the build. Screenshots show the game in use.
- [ ] App Privacy is published and matches what this build and its SDKs send (read their `PrivacyInfo.xcprivacy`).
      The tracking answer matches whether the app shows Apple's tracking prompt.
- [ ] Privacy policy and support pages open, and the policy covers everything this build collects.
- [ ] Age rating still right for this build.
- [ ] Release type (automatic or manual) is what Lin wants.
- [ ] Earlier rejections of all our games (below) were read, and none applies.

## New apps, also
- [ ] Screen recording from a real iPhone on the latest iOS, starting before the app opens: typical play, settings,
      buying each purchase. On the Mac and ready to send to Apple.
- [ ] Purchases are Ready to Submit and in the same submission as the version.
- [ ] Price, countries, categories, copyright and content rights are set.
- [ ] App Compliance page has no "Missing Info".

## Rejections so far (add each new one, with the fix; Mole Patch dates are from its commits)
| Date | Game | Guideline | Why | Fix |
|---|---|---|---|---|
| 2026-11-29 | Mole Patch 1.0 | 2.1 Information Needed | New app without the written answers and recording | Answers in the review notes, iPhone recording |
| 2026-12-03 | Mole Patch 1.0 | 2.1 | Tracking prompt; see commits 9c831b9 and 5d6c247 | Removed tracking; non-personalized ads only |
| 2026-12-17 | Kindred 1.0 | 2.1 Information Needed | Same as the first Mole Patch one | Answers added; recording still needed |
