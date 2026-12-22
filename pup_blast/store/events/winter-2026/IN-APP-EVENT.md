# Winter Pups: App Store In-App Event (draft)

The event card shows on the store page, in search and can be picked for Today. Set it up in
App Store Connect > Pup Blast > In-App Events once 1.8 (the build with the event) is approved.
Check the limits in App Store Connect when entering; these were written to the usual ones
(name 30, short description 50, long description 120 characters).

| Field | Value |
|---|---|
| Reference name | Winter Pups 2026 |
| Badge | Special Event |
| Event start | Dec 30 2026, 00:00 (players' local time, as in the game) |
| Event end | Jan 18 2027, 23:59 |
| Publish (promotion) start | Dec 23 2026, so the card shows a week before, like the in-game teaser |
| Purpose | Appropriate for all users |
| Priority | Normal |
| Deep link | `pupblast://event` (from 1.9 on: opens the event sheet; Apple refused the card without a link on 1.8) |

**Event name (30):** Winter Pups

**Short description (50):** Clear lines, catch snowflakes, win Flurry!

**Long description (120):** Every line you clear is a snowflake. Fill the winter track to meet Flurry, a Legendary Saint Bernard with Avalanche.

## Media

- `event-card-1920x1080.png`: event card (16:9), no text on purpose (Apple overlays the name).
- `event-details-1080x1920.png`: event details page (9:16).

Both are drawn from the game's own pup art: `PW=$(npm root -g)/playwright node store/make-event-card.cjs`.

## Localized text (the game's 7 languages)

| Locale | Name | Short description |
|---|---|---|
| es-MX | Perritos de invierno | Limpia líneas, junta copos y gana a Flurry |
| pt-BR | Cãezinhos de inverno | Limpe linhas, junte flocos e ganhe Flurry |
| de-DE | Winterwelpen | Räum Reihen ab, sammle Flocken, gewinne Flurry |
| fr-FR | Chiots d’hiver | Efface des lignes, gagne Flurry |
| ja | 冬の子犬 | ラインを消して雪を集め、Flurryをゲット |
| ko | 겨울 강아지 | 줄을 지우고 눈송이를 모아 Flurry를 얻어요 |
| id | Anak Anjing Musim Dingin | Hapus baris, kumpulkan salju, dapatkan Flurry |
