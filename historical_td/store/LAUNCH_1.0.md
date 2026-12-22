# Muster 1.0 launch status (2026-12-22)

Lin's call (2026-12-22, "Next big moves" pick 6): no new features until Muster is live. 1.0 ships with
everything now on main: 18 battles, 4 heroes and skills, Last Stand, Weekly Orders, age screen, iPad.
Submitting still needs every line of `shipping-kit/SUBMISSION_CHECKLIST.md` and Lin's own yes.

## Done without the Mac
- Store text in all 50 locales says 18 battles / three acts / 4 heroes (fastlane/metadata, `tools/listing_l10n.py`).
- Store screenshots regenerated: phone 2796x1290 (`store/screenshots/en-US`), iPad 13" 2752x2064 (`store/screenshots/en-US-ipad`).
- Review notes (`fastlane/metadata/review_information/notes.txt`) cover the age question, npa=1, hero skill, powers,
  Chieftain, Last Stand, Weekly Orders and iPad.
- Privacy page update for the age question: zzakdim.github.io PR 8 (needs Lin's yes; merge before submitting).
- App Privacy answers unchanged: the age screen keeps only an on-device under-13 flag and adds no SDK.

## Needs the Mac (Remote Control, worktree ~/as2-muster on main)
1. Xcode signed in (Settings > Accounts, team 35NS844KDQ).
2. Build 4 from main (`fastlane` bumps the build number), upload, wait for processing, attach to 1.0 in place of build 3.
3. `fastlane metadata` to push the 50-locale text and the new review notes.
4. Upload phone screenshots (6.9") and the new iPad 13" set; iPad screenshots are required now that the app runs on iPad.
5. Release type back to Automatic (the upload script resets it to Manual).
6. Check Remove Ads is still Ready to Submit, then tick it at Add for Review.

## Needs Lin's iPhone
1. Install build 4 from TestFlight on a fresh install: age question, first battle to a win, the volley/levy tips,
   a hero skill, an ad after battle 3, Remove Ads purchase and Restore.
2. New screen recording from launch (the age question is now the first screen, so the old recording no longer
   matches). Trim personal notifications.

## Then
Post the filled checklist in the thread, get Lin's yes, submit 1.0 + Remove Ads.
