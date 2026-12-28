# Puppy Love: App Store In-App Event (draft)

Set it up in App Store Connect > Pup Blast > In-App Events once a build with the event is live
(2.0 has it). Same limits as Winter Pups: name 30, short description 50, long description 120 characters.

| Field | Value |
|---|---|
| Reference name | Puppy Love 2027 |
| Badge | Special Event |
| Event start | Feb 7 2027, 00:00 (players' local time, as in the game) |
| Event end | Feb 21 2027, 23:59 |
| Publish (promotion) start | Jan 31 2027, matching the in-game teaser a week before |
| Purpose | Appropriate for all users |
| Priority | Normal |
| Deep link | `pupblast://event` (opens the event sheet; during the teaser it shows Puppy Love's start date) |

**Event name (30):** Puppy Love

**Short description (50):** Clear lines, collect hearts, win Cupid!

**Long description (120):** Every line you clear is a heart. Fill the Valentine track to meet Cupid, a Legendary Border Collie with Herd.

## Media

- `event-card-1920x1080.png`: event card (16:9), no text on purpose (Apple overlays the name).
- `event-details-1080x1920.png`: event details page (9:16).

Both are drawn from the game's own pup art: `PW=$(npm root -g)/playwright node store/make-event-card.cjs love`.

## Localized text (the game's 7 languages)

Names match the in-game event name in each language file.

| Locale | Name | Short description |
|---|---|---|
| es-MX | Amor perruno | Limpia líneas, junta corazones y gana a Cupid |
| pt-BR | Amor de Filhote | Limpe linhas, junte corações e ganhe Cupid |
| de-DE | Welpenliebe | Räum Reihen ab, sammle Herzen, gewinne Cupid |
| fr-FR | Chiots d’amour | Efface des lignes, gagne Cupid |
| ja | パピーラブ | ラインを消してハートを集め、Cupidをゲット |
| ko | 퍼피 러브 | 줄을 지우고 하트를 모아 Cupid를 얻어요 |
| id | Cinta Anak Anjing | Hapus baris, kumpulkan hati, dapatkan Cupid |

## In the game (already in 2.0)

- event.js `love2027`: Feb 7–21, teaser from Jan 31, claim window to Feb 28, track of 8 steps with Cupid at 190 hearts.
- Home screen floating hearts, pink event card and sheet (`.love` styles), heart token icon.
- Dev panel: the Event button cycles through `soon:love2027`, `live:love2027`, `claim:love2027` to preview it.
- From the build after 2.0: local reminders on the start day and on the last day (only if Cupid isn't won yet).
