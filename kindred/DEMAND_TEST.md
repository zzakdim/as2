# Kindred: two-week demand test (iPhone only)

Goal: learn whether players come back, before spending weeks on more content. Decided 2026-12-08: iPhone
only, so the test uses Apple's own ads instead of the cheaper Android campaign in the market report.

## Go / no-go bar (from the market report)
- Day-1 return ≥ 35% and day-7 return ≥ 10% (top-quartile puzzle games are about 31% and 7–8%).
- Also watch: how far players get (level 10 is where ads start), hints and rewinds per level, Remove Ads buys.

## Plan
| When | What | Cost |
|---|---|---|
| Days 1–3 | Lin: App ID, App Store Connect app, AdMob app + 2 units, site pages. First Xcode build on the Mac; fix whatever breaks. | $0 |
| Days 3–7 | TestFlight with 10–20 friends and family. Watch where people get confused (tutorial, deck, empty piles). Fix, then submit 1.0. | $0 |
| Days 7–21 | 1.0 live in the US. Apple Ads at about $25/day for 14 days, mostly Search Match and "word solitaire"/"word game" style keywords. | ~$350 |
| Day 21+ | Read day-1/day-7 return for the first week's players and decide: grow content + localize, or fold the content engine into the next idea. | |

## Why ~$350 on iPhone
Apple Ads benchmarks for US games (AppTweak, 2025 medians): about $4.63 per install overall, $1.34 on
Discovery/Search Match, $7.84 on generic keywords. A Search-Match-heavy campaign should land around $2–4 per
install, so ~$350 buys roughly 90–170 players. That is the low end of what makes day-7 return readable.

## Measuring return (needs a decision)
App Store Connect's App Analytics shows retention, but only for players who agreed to share data with
developers (often a quarter to a third), which would leave too few players to judge. Recommended: send the
game's existing events to TelemetryDeck (privacy-friendly, anonymous, free tier). Needs a free account from Lin and
one App Privacy answer ("Usage Data, not linked to you"). The game already sends every event to `Analytics.swift`.
