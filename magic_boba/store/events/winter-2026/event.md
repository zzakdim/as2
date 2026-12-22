# Winter Café: App Store In-App Event (Magic Boba 1.3)

Set up in App Store Connect ▸ Magic Boba ▸ In-App Events ▸ Create. Apple asks every event for a deep link, so it needs a build with boba:// links (1.4 and later, `ios/MagicBoba/Sources/Links.swift`).

| Field | Value | Limit |
|---|---|---|
| Reference name | Winter Café 2026 | — |
| Event name | Winter Café | 30 |
| Short description | 12 cozy winter brews and a snowman to win | 50 |
| Long description | Cocoa, peppermint and eggnog are on the menu! Brew 12 winter puzzles to win a snowman and a snowy window. | 120 |
| Badge | Special Event | — |
| Event start | as soon as approved (the game runs it 1 Dec to 18 Jan, player's local date) | — |
| Event end | 18 January 2027, 23:59 | — |
| Publish start | up to 14 days before start | — |
| Event deep link | `boba://winter` (opens the Winter Café, or says why it can't) | — |
| Purchase requirement | None | — |
| Primary locale | English (U.S.) | — |
| Priority | High | — |
| Audience | All players (new and existing) | — |
| Event card image | `event-card-1920x1080.png` | 16:9 |
| Event details image | `event-details-1080x1920.png` | 9:16 |

The game side: `proto/winter.js` (dates, the 12 brews, prizes), Winter Café card on the title screen.
