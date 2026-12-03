# Magic Boba: Apple Arcade and Netflix Games edition

Decision (3 Dec 2026): design for subscription platforms first. Apple Arcade and Netflix Games pay the developer
and forbid ads and in-app purchases, which suits a relaxed puzzle game that never gates progress. The game is
now built this way: no ads, no purchases, no tracking, and nothing that pressures the player.

> **Check before pitching.** Neither Apple nor Netflix publishes its partner requirements in full, and a web
> search on 3 Dec 2026 found no current official list. The rules below are the long-standing, widely reported
> ones (no ads, no IAP, offline play, Game Center and cross-device saves on Arcade). Confirm the current terms
> with each platform's games team before signing anything.

## What the platforms expect, and where we are

| Expectation | Apple Arcade | Netflix | Magic Boba |
|---|---|---|---|
| No ads | ✓ | ✓ | ✅ Ads removed (code and SDKs) |
| No in-app purchases | ✓ | ✓ | ✅ StoreKit removed; coins are earn-only |
| No tracking or third-party analytics | ✓ | Netflix SDK only | ✅ Events stay on the device ("Data Not Collected") |
| Plays offline | ✓ | ✓ | ✅ Fully bundled |
| Saves follow the player across devices | iCloud | Netflix account (via their SDK) | ✅ iCloud key-value sync with a merge |
| Game Center | ✓ | — | ✅ Leaderboard and 9 achievements |
| iPhone, iPad and Mac | ✓ (Apple TV and Vision Pro for some titles) | iOS + Android | 🟡 iPhone + iPad in the project; Mac runs it as "Designed for iPad". Android not built |
| Game controller support | Expected | Nice to have | ✅ Focus ring over cups and buttons (MFi/PS/Xbox, keyboard on Mac) |
| Accessibility | Expected | Expected | ✅ VoiceOver, colour symbols, Reduce Motion, controller |
| Localisation | Expected (many languages) | Expected | ❌ English only. Next big job |
| Unreleased on the App Store (for an Arcade original) | Historically yes | — | ✅ Never released. Keep it that way until the pitch is answered |

## Design: "cozymaxx"

The question changed from "what will players pay for?" to "what makes someone open this every evening?".
Everything below is built and tested.

**Nothing to buy, nothing to lose.**
- **Spare jars are free.** A few per level from the cupboard (✨ Spare jar), no ad. Every level is still
  proven winnable without them.
- No timers, lives, energy, streak penalties, or move pressure. Move counts and stars stay hidden unless
  switched on in Settings.

**Daily Brew** (`proto/daily.js`).
- One puzzle a day, the same for everyone, opening after level 10.
- Each day's puzzle is a campaign level recoloured by a date-seeded flavour swap, so it is always solvable
  (tested across a whole year).
- The first brew of the day earns a little extra.
- The title screen counts "days brewed". It's a gentle tally, not a streak that can break.

**Regulars** (title ▸ 📖 Regulars).
- Nine café regulars: frog, witch, dragon, fox, ghost, owl, cat, mushroom, bunny.
- Each serve, or each tip after a sort level, is a visit.
- At 3, 8 and 15 visits a heart fills and one of their short notes unlocks.
- The third heart brings a gift for the café (a lily pad, a warm egg, a ball of yarn).
- Unmet regulars show as "???".

**Your café** (Shop ▸ Café).
- Decorations are bought with tips and can be placed or put away.
- **Fairy lights** string across the top of the play screen.
- The **rainy window** adds soft rain on the glass, with a synthesized rain ambience.
- The **shop cat** naps beside your buttons, purrs when petted and wakes up to cheer a solve.
- Candles, a teapot, a fern, books, a lantern and the regulars' gifts sit on the café shelf on the title
  screen.

**Everywhere.**
- Saves sync over iCloud: progress, tips, regulars and décor merge from every device, while settings stay
  per device.
- Controller and keyboard play: arrows or d-pad, A/Enter to pour, B/Esc to undo or back out, Y/R to restart,
  Menu for settings.

## Pitch outline (one page, plus a TestFlight build)

1. **Hook:** "Water sort, but the drinks are alive, and the café is yours." A cozy potion café where pearls
   sink, soda floats and the regulars remember you.
2. **Why it suits a subscription platform:** a genre with a huge audience whose free versions are full of
   ads. Magic Boba is the ad-free version that subscribers can feel good about recommending.
3. **What's done:**
   - 80 hand-tuned, solver-verified levels plus a Daily Brew.
   - 9 regulars with stories, and café decorating.
   - Synthesized music and sound, haptics, Game Center, iCloud, controllers and accessibility.
4. **Roadmap:** see below. A sensible cadence is a new level pack and ingredient per update.
5. **Assets:** 30-second capture of pours and a customer collecting their drink, the five store screenshots, a
   TestFlight link.

Apple Arcade has no open submission form. Pitches go through Apple's developer relations, so ask for an
introduction through any Apple contact, an Apple event, or the App Store "Tell us about your app" form. Netflix
Games takes pitches through its partnerships team.

## Before pitching (rough order)

1. **First Xcode build on a Mac** (the Swift has only been syntax-checked), then TestFlight.
2. **iPad layout pass.** It works, but a wider shelf could use the space better than a centred phone column.
3. **Localisation.** The game has little text: tutorials, regulars' notes and UI. Start with Japanese,
   Simplified Chinese, Korean, French, German and Spanish.
4. **Apple TV** (optional). The controller focus ring already covers most of the work.
5. **Android build for Netflix.** The game is web code, so an Android WebView shell is a small project. The
   Netflix SDK login and save hooks go into that shell.
6. **Content:** more regulars, seasonal décor (rainy-season, winter cocoa) and level packs built around new
   ingredients (the fat jar experiment is ready to become one).

## If neither platform says yes

The same build works as a **premium** App Store game (one price, no ads, no purchases). The ad and StoreKit code
removed here is in git history (before this change) if a free-to-play version is ever wanted.
