# Sweetheart Café: App Store In-App Event (Magic Boba, the build after 1.4)

Set up in App Store Connect ▸ Magic Boba ▸ In-App Events ▸ Create, together with the build that has the Sweetheart Café
(`proto/winter.js`, event id `hearts`). The deep link needs boba:// links, which are in 1.4 already; the `valentine` path is new in this build.

| Field | Value | Limit |
|---|---|---|
| Reference name | Sweetheart Café 2027 | — |
| Event name | Sweetheart Café | 30 |
| Short description | 12 sweet brews, a bear and rose petals to win | 50 |
| Long description | Strawberry milk, rose and cherry are on the menu! Brew 12 Valentine puzzles to win a bear and falling rose petals. | 120 |
| Badge | Special Event | — |
| Event start | 1 February 2027, 00:00 (the game runs it 1–21 Feb, player's local date) | — |
| Event end | 21 February 2027, 23:59 | — |
| Publish start | 18 January 2027 (14 days before start, after the Winter Café ends) | — |
| Event deep link | `boba://valentine` (opens the Sweetheart Café, or says when it comes back) | — |
| Purchase requirement | None | — |
| Primary locale | English (U.S.) | — |
| Priority | High | — |
| Audience | All players (new and existing) | — |
| Event card image | `event-card-1920x1080.png` | 16:9 |
| Event details image | `event-details-1080x1920.png` | 9:16 |

Images: `NODE_PATH=$(npm root -g) node magic_boba/store/events/make-event-art.cjs hearts 2027-02-10 valentine-2027`
(screenshots of the real game on 10 Feb with 7 brews done, so the card shows brew 8).

To ship it on time the build must be approved before 1 Feb 2027; aim to submit by about 20 Jan.
