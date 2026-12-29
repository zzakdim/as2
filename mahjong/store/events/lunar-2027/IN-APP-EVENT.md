# Lunar New Year 2027: App Store In-App Event (draft)

Set it up in App Store Connect > Mahjong Night > In-App Events once 1.0 is on the App Store. The event itself is
already inside 1.0 (build 2). Submitting it to Apple needs Lin's yes. Limits: name 30, short 50, long 120 characters
(`node mahjong/store/check-event.cjs` counts them).

| Field | Value |
|---|---|
| Reference name | Lunar New Year 2027 |
| Badge | Special Event |
| Event start | Jan 27 2027, 00:00 UTC |
| Event end | Feb 20 2027, 23:59 UTC |
| Publish (promotion) start | Jan 20 2027, a week before |
| Purpose | Appropriate for all users |
| Priority | High |
| In-app purchase required | No |
| Deep link | `mahjongnight://event` |

The link opens the app. In 1.0 it lands on the home screen, where the New Year banner and the Fortune Deal are.

## Text

| Locale | Name | Short description | Long description |
|---|---|---|---|
| en-US | Lunar New Year Mahjong | Win rounds, collect red envelopes | Play at the red-and-gold table. Each win earns a red envelope, the daily Fortune Deal earns two. Collect 8 to keep it. |
| zh-Hant | 新年麻雀 | 贏局收紅包，迎接新一年 | 在紅金新年牌桌上打牌。每贏一局得一個紅包，每日的福氣一局贏了得兩個。集滿 8 個，新年牌桌永久保留。 |
| zh-Hans | 新年麻将 | 赢局收红包，迎接新一年 | 在红金新年牌桌上打牌。每赢一局得一个红包，每日的福气一局赢了得两个。集满 8 个，新年牌桌永久保留。 |
| ja | 旧正月の麻雀 | 勝ってお年玉を集めよう | 赤と金のお正月テーブルで対局。勝つとお年玉1つ、毎日の「福のディール」で勝つと2つ。8つ集めるとテーブルがずっと使えます。 |
| ko | 설날 마작 | 이기고 세뱃돈 봉투를 모아요 | 붉은빛과 금빛의 설날 테이블에서 즐겨요. 이기면 봉투 1개, 매일의 복 딜에서 이기면 2개. 8개를 모으면 테이블을 계속 쓸 수 있어요. |
| es-MX | Mahjong de Año Nuevo Lunar | Gana rondas y junta sobres rojos | Juega en la mesa roja y dorada. Cada victoria da un sobre rojo; la Partida de la fortuna, dos. Junta 8 y es tuya. |
| es-ES | Mahjong de Año Nuevo Lunar | Gana rondas y reúne sobres rojos | Juega en la mesa roja y dorada. Cada victoria da un sobre rojo; la Partida de la fortuna, dos. Reúne 8 y es tuya. |
| pt-BR | Mahjong de Ano-Novo Lunar | Vença rodadas e junte envelopes vermelhos | Jogue na mesa vermelha e dourada. Cada vitória dá um envelope; a Rodada da sorte dá dois. Junte 8 e fique com a mesa. |
| de-DE | Mahjong zum Mondneujahr | Runden gewinnen, rote Umschläge sammeln | Spiel am rot-goldenen Tisch. Jeder Sieg bringt einen roten Umschlag, die Glücksrunde zwei. Mit 8 gehört er dir. |
| fr-FR | Mahjong du Nouvel An lunaire | Gagnez et réunissez des enveloppes rouges | Jouez à la table rouge et or. Une enveloppe par victoire, deux pour la Donne de la fortune. À 8, la table est à vous. |
| id | Mahjong Tahun Baru Imlek | Menangkan babak, kumpulkan angpau | Main di meja merah emas. Tiap menang dapat satu angpau, Babak Keberuntungan dapat dua. Kumpulkan 8, mejanya milikmu. |

The words for the Fortune Deal and red envelopes match the game's own language files. Nobody who speaks these languages has read them yet.

## Media

- `event-card-1920x1080.png`: event card, no text on purpose (Apple lays the name over it).
- `event-details-1080x1920.png`: event details page.

Both are drawn from the game's own tiles: `NODE_PATH=$(npm root -g) node mahjong/store/make-event-card.cjs`.
