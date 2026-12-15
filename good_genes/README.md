# Good Genes

A cozy dog breeding roguelike with real-feeling genetics. Pair pups, watch hidden genes shuffle into a surprise litter, and match puppies to families who pay adoption fees. Concept and roadmap live in the project docs; this folder is the game.

The game is plain HTML, CSS and JS in `www/`, with no build step and no framework, like Pup Blast. It will be wrapped for iOS with Capacitor in phase 4.

## Files

| File | What it holds |
|---|---|
| `www/js/genes.js` | Pure genetics: genes, looks, what the player can know, odds, inheritance, mutations. No DOM. |
| `www/js/rng.js` | Seeded random numbers. Each season has its own generator, saved with the season. |
| `www/js/game.js` | Season state, save and resume, and all screens. |
| `www/js/pups.js` | A copy of Pup Blast's pup renderer. Genes set its look fields (coat, ears, tail, mane, size, marks, eyes). |
| `scripts/build-single.mjs` | Inlines `www/` into `dist/good-genes.html` for the web playtest build. |
| `scripts/balance.cjs` | Balance bot: plays many seasons and prints earnings, missed bills and gene discoveries. |

`pups.js` is copied, not shared, so Pup Blast art changes never change this game by accident. Copy it again on purpose when Good Genes should pick up new art.

## Commands

```bash
npm test                      # genetics tests
npm run build:preview         # dist/good-genes.html
npm run balance -- 40         # 40 seasons starting with 3 genes (needs Playwright)
npm run balance -- 40 all     # 40 seasons with every gene unlocked
```

## How a season works

- Pick 3 of 5 founders. You only see their looks; their genes are hidden.
- 10 weeks. Each week, pair two pups (relatives can't pair) and get a litter of 3 to 5 puppies.
- Give each puppy to a family it fits (adoption fee in coins), keep it, or send it to a happy home (1 coin).
- Kennel bills of 6, 16 and 32 coins are due after weeks 3, 6 and 9. A missed bill ends the season early; coins earned are kept.
- Reputation (1 to 5 stars) rises with each match; pickier families pay up to 2.5 times more, and some want genes proven by a Genalyzer scan.
- Best in Show pays 40 coins. Perks after weeks 3, 6 and 9.

## Genes

Color B, Coat L and Ears U are on from the start. Red E, Spots S, Dilute D, Blue eyes N and Size Z1+Z2 are carried by founders but stay hidden until discovered: a puppy with two hidden copies has a 6% chance per litter (18% with the deep-scan Genalyzer) to reveal its gene, once per season. The Gene Lab sells the next gene with banked coins. Sparkle X and the wild gene W (a random quirk for each puppy that inherits it) are Lab-only.

The Genalyzer (levels 1 to 5, bought with banked coins) reads 2 genes per scan at first, then 4, then all, then adds a scan a week, then deep scan.

Saved between seasons in localStorage: `gg-genes`, `gg-gz`, `gg-bank`, `gg-best`, `gg-codex`. The season in progress is `gg-run`.

## iOS app (Capacitor)

- `capacitor.config.json`: bundle ID `com.bonepile.goodgenes`. `ios/` was made with `npx cap add ios` (Swift Package Manager, no CocoaPods).
- `www/js/native.js`: haptics, native Share, and a copy of every `gg-*` save key in Preferences (restored if iOS clears localStorage).
- `tools/make-icons.cjs` redraws the app icon and splash from the pup renderer.
- Shipping uses `shipping-kit/` (`ship.config.json`, `scripts/ship/`, `fastlane/`). Before the first ship: create the app in App Store Connect, put its Apple ID in `ship.config.json` → `ascAppId`, and pick the signing team once in Xcode (`npm run ios:open`).
- On the Mac: `npm install && npx cap sync ios && npm run ios:setup`, then build from Xcode.
