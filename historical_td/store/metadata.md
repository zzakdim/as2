# Muster: App Store listing (en-US draft, v0.7)

Goal: show up for people looking for a **free tower defense game** in the classic
barracks-and-heroes style, without naming other games.

## Fields

| Field | Text | Length |
|---|---|---|
| Name | Muster: Tower Defense | 21 / 30 |
| Subtitle | Medieval Heroes Strategy TD | 27 / 30 |
| Keywords | offline,castle,knight,viking,samurai,roman,army,siege,battle,archer,war,free,fantasy,crusade,kingdom | 100 / 100 |
| Category | Games > Strategy (secondary: Games > Casual) | |

Apple indexes the name, subtitle and keywords together, so no word is repeated
across them ("tower", "defense", "heroes", "td" are already in the name and subtitle).

### Promotional text (170 max, can change without a new build)

The whole campaign is free: 12 battles, 15 warbands, 3 heroes and no energy timers. Ads are optional, and one purchase turns them off for good.

### Description

Muster is a free tower defense game in the classic style. Build barracks along the road, rally your warbands, send your hero where the fight is hottest, and hold the city gate.

EVERY LEVEL IS FREE
• 12 hand-made battles across two acts, from the Old Road to the Ash Gate
• No energy, no timers, no paywalled levels
• Ads only between battles or when you ask for a bonus. Remove Ads is a single purchase

WARBANDS OF HISTORY
• 15 warbands to collect: Longbowmen, Genoese Crossbowmen, Roman Legion, Persian Immortals, Norman Knights, Knights Templar, Varangian Guard, Vikings, Landsknechts, Samurai, Comanche Lancers, Aztec Warriors, Privateers, a Trebuchet and the Peasant Levy
• Three ranks per barracks, then two veteran skills each: Pila, Testudo, Iaijutsu, Shield Wall and more
• War chests recruit new warbands and level up the ones you have

HEROES
• The Marshal, the Yeoman and the Shieldmaiden
• Move them anywhere on the field. They gain levels battle after battle

STRATEGY THAT GROWS
• Harpies fly over your soldiers, bronze scarabs shrug off swords, shamans heal the pack, and the Jackal Khan calls raiders to his side
• Spend stars at the War Council on lasting upgrades, and take them back any time
• Casual, Normal and Veteran difficulty, plus an Iron challenge: one life, no mistakes
• Arrow volleys and the levy call to save a leaking road

Plays offline. Made by a tiny indie team.

## Search intent notes

- People looking for a free alternative usually type genre words ("tower defense",
  "td", "castle defense", "kingdom defense", "free tower defense offline"). Those are
  covered by the name, subtitle and keywords.
- **"Free" is not in the name or subtitle on purpose.** Apple rejects price words in
  app names (enforced since 2017). It is fine in the keyword field, the description
  and the promotional text, which is where it sits now.
- **No competitor names anywhere.** Guideline 2.3.7 forbids other apps' names and
  trademarks in the metadata. Breaking it gets the build rejected, and repeat cases
  can put the developer account at risk. The safe way to be seen next to big paid tower
  defense games is Apple Search Ads on those search terms. Bidding on another game's
  name is allowed there, but it costs money, and Lin chose no paid ads for now.
- Gray zone, not used: "kingdom" plus a "rush" keyword would combine into a big
  competitor's name without spelling it out. Each word is generic, but App Review
  has rejected combinations like that before. Ask Lin before trying it.
- Screenshot captions should lead with the free pitch: "Every level free",
  "15 warbands of history", "Heroes you move", "No energy timers".

## Screenshots (v0.7)

Made by `node tools/store_shots.js` (local server on :8765), 2796x1290 landscape, in
`store/screenshots/en-US/`. Order sells the free angle first, then the fight, then the collection:

1. Every battle is free: No energy. No timers. Plays offline. (a busy battle with a Rout! shout)
2. Hold the gate: the Jackal Khan on the field
3. 15 warbands from history (Samurai card)
4. Heroes that grow with you
5. 12 battles across two acts
6. Stars build your army (War Council)

## App Privacy ("nutrition label")
Assumes AdMob on, no analytics service (Analytics.swift only logs to the Xcode console).
- **Data used to track you:** none (no ATT prompt).
- **Data linked to you:** none.
- **Data collected by Google AdMob:** copy what Google's current App Store data disclosure for the Mobile Ads SDK
  lists (typically Identifiers › Device ID, Usage Data › Advertising Data, Diagnostics; third-party advertising and analytics).

## Age rating questionnaire
Cartoon or fantasy violence: **Infrequent/Mild** (tiny cartoon soldiers fight monsters, no blood). Everything else **None**;
no web access; no user-generated content; in-app purchases: Yes; ads: Yes; no paid random items (war chests are earned only).
Expected rating **9+**. Not the Kids category (it forbids AdMob).

Remove Ads review screenshot: `store/iap/remove-ads.png` (Settings, 2868 × 1320).
