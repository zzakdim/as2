/* Plum on the Roof: everything there is to find. Names, rules text and prices. No logic lives here.
   "fan" is what a hand's points are multiplied by. */
(function (root) {
'use strict';
const span = (a, n) => Array.from({ length: n }, (_, i) => a + i);

/* What each kind of set pays before charms. */
const BASE = { run: { p: 10, f: 1 }, three: { p: 20, f: 2 }, four: { p: 60, f: 6 }, pair: { p: 0, f: 0 } };
const FULL = { p: 40, f: 3 }, WIND = { p: 20, f: 3 };   // WIND: extra for a set of the round's own wind

/* Patterns only count on a full hand. up: how much fan each recipe adds. */
const PATTERNS = {
  quiet:    { f: 2,  up: 1, name: 'Quiet hand',      text: 'Nothing grabbed from a guest.',              dish: 'Clear Broth',       cn: '清湯' },
  simple:   { f: 2,  up: 1, name: 'Middle tiles',    text: 'Only 2 to 8. No 1s, 9s, winds or dragons.',  dish: 'Steamed Rice',      cn: '白飯' },
  runs:     { f: 3,  up: 2, name: 'All runs',        text: 'Four runs and a pair.',                      dish: 'Long Noodles',      cn: '長麵' },
  twins:    { f: 4,  up: 2, name: 'Twin runs',       text: 'The same run twice.',                        dish: 'Egg Tarts',         cn: '蛋撻' },
  straight: { f: 5,  up: 3, name: 'Long road',       text: '1 to 9 of one suit, as three runs.',         dish: 'Street Skewers',    cn: '串燒' },
  mixed:    { f: 6,  up: 3, name: 'One suit and honors', text: 'One suit plus winds or dragons.',        dish: 'Mixed Pickles',     cn: '泡菜' },
  echoes:   { f: 8,  up: 4, name: 'Three echoes',    text: 'The same run in all three suits.',           dish: 'Three-Color Jelly', cn: '三色' },
  pairs:    { f: 11, up: 5, name: 'Seven pairs',     text: 'Seven different pairs and nothing else.',    dish: 'Twin Dumplings',    cn: '餃子' },
  threes:   { f: 12, up: 6, name: 'All threes',      text: 'Four threes (or fours) of a kind and a pair.', dish: 'Stacked Baskets', cn: '蒸籠' },
  dragons:  { f: 14, up: 6, name: 'Dragon court',    text: 'Two sets of dragons and a pair of the third, or all three sets.', dish: 'Dragon Fruit', cn: '火龍' },
  pure:     { f: 15, up: 7, name: 'One suit',        text: 'Every tile from the same suit.',             dish: 'Plain Congee',      cn: '白粥' },
  plum:     { f: 10, up: 5, name: 'Plum on the Roof', text: 'A full hand with the plum in it. Lay down or grab four of a kind and the plum is yours.', dish: 'Sour Plum Drink', cn: '酸梅湯' },
  honors:   { f: 24, up: 9, name: 'All honors',      text: 'Only winds and dragons.',                    dish: 'Banquet Duck',      cn: '烤鴨' }
};
/* Hidden until someone makes one. They have no recipe. */
const LEGENDS = {
  orphans: { f: 26, name: 'Thirteen Orphans', text: 'One of every 1, 9, wind and dragon, and a second of any of them.' },
  green:   { f: 28, name: 'All Green',        text: 'Only 2, 3, 4, 6 and 8 Bamboo and Green Dragons.' },
  gates:   { f: 30, name: 'Nine Gates',       text: '1-1-1-2-3-4-5-6-7-8-9-9-9 in one suit and any tile of it, with nothing grabbed.' },
  winds:   { f: 30, name: 'Four Winds',       text: 'A set of every wind.' },
  heaven:  { f: 40, name: 'Heavenly Hand',    text: 'Full the moment it is dealt.' }
};

/* tier 1 common, 2 fine, 3 rare. */
const CHARMS = {
  chime:    { tier: 1, name: 'Wind Chime',     cn: '風鈴', text: 'Sets and pairs of winds or dragons pay 6 more fan each.' },
  cage:     { tier: 1, name: 'Songbird',       cn: '鳥籠', text: 'Gains 3 fan for good every time you pay without a grab.', grow: 3 },
  magpie:   { tier: 2, name: 'Magpie',         cn: '喜鵲', text: 'Gains 1 fan for good every time you grab a tile.', grow: 1 },
  kite:     { tier: 2, name: 'Long Kite',      cn: '風箏', text: 'Gains 1 fan for good for every three or four of a kind you pay. Laying down or grabbing a four pours 2 cups of tea.', grow: 1 },
  umbrella: { tier: 2, name: 'Paper Umbrella', cn: '紙傘', text: 'Gains 6 fan for good every time “Ready!” comes in.', grow: 6 },
  jade:     { tier: 3, name: 'Jade Dragon',    cn: '玉龍', text: 'Every set of winds or dragons doubles the fan.' },
  broom:    { tier: 3, name: 'Street Broom',   cn: '掃把', text: 'Double fan when every set is from the same suit, two sets or more.' },
  rug:      { tier: 3, name: 'Patchwork Rug',  cn: '百家毯', text: 'Runs can mix suits.', cost: 13 },
  slate:    { tier: 3, name: 'Clean Slate',    cn: '白板', text: 'White Dragons in your hand stand in for any tile.', cost: 12 },
  kettle:   { tier: 1, name: 'Big Kettle',     cn: '大壺', text: '3 more cups of tea at every table.' },
  warm:     { tier: 1, name: 'Warm Pot',       cn: '暖壺', text: 'The first swap of every hand costs no tea.' },
  lantern:  { tier: 1, name: 'Paper Lantern',  cn: '燈籠', text: 'Runs pay 2 more fan each.' },
  lion:     { tier: 1, name: 'Stone Lion',     cn: '石獅', text: 'Threes and fours of a kind pay 4 more fan each.' },
  pearls:   { tier: 1, name: 'Pearl String',   cn: '珍珠', text: 'Dots sets pay 35 more points each.' },
  whisk:    { tier: 1, name: 'Bamboo Whisk',   cn: '竹刷', text: 'Bamboo sets pay 4 more fan each.' },
  brush:    { tier: 1, name: 'Ink Brush',      cn: '毛筆', text: 'Characters sets pay 25 more points and 1 coin each.' },
  slippers: { tier: 1, name: 'Soft Slippers',  cn: '拖鞋', text: '8 more fan if you grabbed nothing this hand.' },
  radio:    { tier: 1, name: 'Loud Radio',     cn: '收音機', text: 'Sets you grabbed pay 7 more fan each.' },
  sleeves:  { tier: 1, name: 'Long Sleeves',   cn: '長袖', text: 'Swap up to 7 tiles at a time.' },
  buns:     { tier: 1, name: 'Sweet Buns',     cn: '甜包', text: '12 more points for every cup of tea left.' },
  abacus:   { tier: 1, name: 'Bent Abacus',    cn: '算盤', text: 'Every tile in a run pays as much as its highest tile.' },
  cat:      { tier: 1, name: 'Lucky Cat',      cn: '招財貓', text: 'Every grab pays 2 coins.' },
  tips:     { tier: 1, name: 'Tip Jar',        cn: '小費', text: 'Make double the rent and earn 6 coins.' },
  bowl:     { tier: 1, name: 'Cracked Bowl',   cn: '破碗', text: 'Unfinished hands pay 6 more fan.' },
  match:    { tier: 1, name: 'Matchbox',       cn: '火柴', text: 'The first hand at each table pays 6 more fan.' },
  thimble:  { tier: 1, name: 'Thimble',        cn: '頂針', text: 'Pairs pay 15 more points each.' },
  cap:      { tier: 1, name: 'Bottle Cap',     cn: '瓶蓋', text: '1s and 9s pay 20 more points each.' },
  jar:      { tier: 1, name: 'Ginger Jar',     cn: '薑罐', text: '4s, 5s and 6s pay 1 more fan each.' },
  soup:     { tier: 1, name: 'Stone Soup',     cn: '石湯', text: 'Loose tiles pay their points too.' },
  thread:   { tier: 2, name: 'Red Thread',     cn: '紅線', text: 'Your pair adds its number to the fan. A pair of 9s adds 9. Winds and dragons add 5.' },
  stones:   { tier: 2, name: 'Stepping Stones', cn: '石路', text: 'Runs can climb by twos, like 2-4-6.' },
  bridge:   { tier: 2, name: 'Moon Bridge',    cn: '月橋', text: 'Runs can go around the end, like 8-9-1.' },
  topsy:    { tier: 2, name: 'Topsy Cup',      cn: '倒杯', text: 'A 6 can be a 9, and a 9 can be a 6.' },
  stool:    { tier: 2, name: 'Folding Stool',  cn: '摺凳', text: 'A fourth guest sits at your table.' },
  ears:     { tier: 2, name: 'Big Ears',       cn: '大耳', text: 'Grab runs from any guest, not only the one on your left.' },
  stamps:   { tier: 2, name: 'Stamp Book',     cn: '郵票', text: '3 more fan for every different pattern you have paid with.' },
  gong:     { tier: 2, name: 'Brass Gong',     cn: '銅鑼', text: 'Double fan when a guest’s tile finishes a full hand.' },
  cracker:  { tier: 2, name: 'Firecracker',    cn: '爆竹', text: 'Double fan, but 2 fewer cups of tea.' },
  envelope: { tier: 2, name: 'Red Envelope',   cn: '紅包', text: 'Dragons you pay with give 2 coins each.' },
  license:  { tier: 2, name: 'Late License',   cn: '執照', text: 'One more hand at every table.' },
  fortune:  { tier: 2, name: 'Fortune Cup',    cn: '籤筒', text: 'Beat a table with a hand to spare and get a fortune stick.' },
  owl:      { tier: 2, name: 'Night Owl',      cn: '夜貓', text: 'Each table you beat adds 4 fan until the round ends.' },
  gostones: { tier: 2, name: 'Go Stones',      cn: '圍棋', text: '10 more fan when a hand uses exactly two suits.' },
  stick:    { tier: 2, name: 'Walking Stick',  cn: '手杖', text: '2 extra draws when you call “Ready!”. A miss gives the hand back, once a table.' },
  puppet:   { tier: 2, name: 'Marionette',     cn: '木偶', text: 'Once a table, choose what one guest throws. Tap the guest.' },
  fish:     { tier: 3, name: 'Twin Fish',      cn: '雙魚', text: 'Threes and fours of a kind pay twice.' },
  loom:     { tier: 3, name: 'Silk Loom',      cn: '織機', text: 'Double fan with three runs, triple with four.' },
  empty:    { tier: 3, name: 'Empty Pot',      cn: '空壺', text: 'Triple fan when there is no tea left.' },
  moon:     { tier: 3, name: 'Growing Moon',   cn: '月亮', text: 'Multiplies fan by 1.2, and by 0.2 more after every full hand.' },
  bowls:    { tier: 3, name: 'Wedding Bowls',  cn: '喜碗', text: 'Triple fan for every run that is there twice.' },
  mask:     { tier: 3, name: 'Tiger Mask',     cn: '虎面', text: '“Ready!” pays twice as much as usual.' },
  train:    { tier: 3, name: 'Midnight Train', cn: '夜車', text: 'Triple fan on your last hand at a table.' }
};
const PRICE = [0, 5, 7, 10];
/* Why a scoring charm adds nothing to the hand on the table: a word or two for the shelf, and a sentence for its card.
   Charms that are not here work in another way (tea, coins, what counts as a set) and are always on. */
const IDLE = {
  lantern: ['no run', 'This hand has no run yet.'], lion: ['no three', 'This hand has no three or four of a kind yet.'], pearls: ['no Dots', 'This hand has no set of Dots yet.'], whisk: ['no Bam', 'This hand has no set of Bamboo yet.'],
  brush: ['no Char', 'This hand has no set of Characters yet.'], chime: ['no honor', 'This hand has no set or pair of winds or dragons yet.'], slippers: ['grabbed', 'You grabbed a tile this hand.'], radio: ['no grab', 'No set in this hand was grabbed from a guest.'],
  buns: ['no tea', 'There is no tea left.'], abacus: ['no run', 'This hand has no run yet.'], bowl: ['full', 'This hand is full.'], match: ['used', 'Only the first hand at a table counts.'], thimble: ['no pair', 'This hand has no pair.'], thread: ['no pair', 'This hand has no pair.'],
  cap: ['no 1 or 9', 'No 1 or 9 is in a set or pair.'], jar: ['no 4-6', 'No 4, 5 or 6 is in a set or pair.'], soup: ['no loose', 'There are no loose tiles.'], stamps: ['no stamp', 'You have not paid with a pattern yet.'], gong: ['not yet', 'A guest’s tile has to finish a full hand.'],
  kite: ['grows', 'It grows when you pay with a three or four of a kind.'], magpie: ['grows', 'It grows when you grab a tile.'], cage: ['grows', 'It grows when you pay without a grab.'], umbrella: ['grows', 'It grows when “Ready!” comes in.'], broom: ['mixed', 'It needs two sets or more, all from the same suit.'],
  envelope: ['no dragon', 'No dragons are in a set or pair.'], owl: ['not yet', 'Beat a table this round first.'], gostones: ['not 2 suits', 'The sets and pair must use exactly two suits.'],
  stones: ['not yet', 'No run in this hand climbs by twos yet.'], bridge: ['not yet', 'No run in this hand goes around the end yet.'], rug: ['not yet', 'No run in this hand mixes suits yet.'], topsy: ['not yet', 'No 6 is a 9 here, and no 9 is a 6.'], slate: ['not yet', 'No White Dragon stands in for another tile yet.'],
  jade: ['no honor', 'This hand has no set of winds or dragons.'], fish: ['no three', 'This hand has no three or four of a kind yet.'], loom: ['3 runs', 'This hand needs three runs.'], empty: ['tea left', 'There is still tea left.'], bowls: ['no twins', 'This hand has no two runs that are the same.'],
  train: ['last hand', 'It waits for your last hand at the table.'], cracker: ['no set', 'This hand has nothing to pay with yet.'], moon: ['no set', 'This hand has nothing to pay with yet.']
};
/* Things a tile can wear. */
const FINS = {
  jade:    { name: 'Jade',      text: '3 more fan when it pays.' },
  gold:    { name: 'Gold',      text: '2 coins when it pays.' },
  lacquer: { name: 'Lacquer',   text: '30 more points when it pays.' },
  glass:   { name: 'Glass',     text: 'Counts as any suit.' },
  china:   { name: 'Porcelain', text: 'Doubles the fan three times, then breaks.' },
  paper:   { name: 'Paper',     text: '2 coins when you swap it away.' }
};
/* The plum: one sits on the roof at every table. Whoever lays down or grabs four of a kind gets it instead of a drawn tile, for this hand only. */
const PLUM = { k: 4, name: 'The plum', text: 'One sits on the roof at every table. Lay down or grab four of a kind and it drops into your hand. It can be any tile you like.' };
const CHOPS = {
  red:    { name: 'Red chop',    text: 'Always in your first hand at a table.' },
  gold:   { name: 'Gold chop',   text: '1 coin every time you draw it.' },
  blue:   { name: 'Blue chop',   text: 'Draw it and pour a cup of tea, once a table.' },
  purple: { name: 'Purple chop', text: 'When it pays, a loose tile becomes its twin.' }
};
/* Things a charm can wear. */
const POLISH = {
  shiny:   { name: 'Polished',   cost: 2, text: 'Also adds 40 points.' },
  gilded:  { name: 'Gilded',     cost: 2, text: 'Sells for 2 more coins after every table.' },
  blessed: { name: 'Blessed',    cost: 1, text: 'Landlords cannot touch it.' },
  light:   { name: 'Weightless', cost: 4, text: 'Takes no room on the shelf.' }
};

const LANDLORDS = {
  dots:   { name: 'Landlord Grubb',  text: 'Dots sets pay nothing.', tip: 'Swap Dots away first, and build from everything else.' },
  bamboo: { name: 'Madam Thorne',    text: 'Bamboo sets pay nothing.', tip: 'Swap Bamboo away first, and build from everything else.' },
  chars:  { name: 'Inspector Quill', text: 'Characters sets pay nothing.', tip: 'Swap Characters away first, and build from everything else.' },
  hush:   { name: 'Mister Hush',     text: 'Only one grab from the guests in each hand.', tip: 'Save the one grab for the tile that finishes your hand.' },
  dry:    { name: 'The Plumber',     text: '3 fewer cups of tea.', tip: 'Grabs cost no tea, so take more of them, and swap several tiles at once.' },
  short:  { name: 'Tight Cuffs',     text: 'Swap only one tile at a time.', tip: 'Keep pairs and neighbours like 4 and 5, and let the guests bring the rest.' },
  toll:   { name: 'Penny Pike',      text: 'Every swap costs a coin, or a second tea.', tip: 'Bring coins to this table, and swap several tiles at once.' },
  full:   { name: 'Judge Marrow',    text: 'Only full hands pay.', tip: 'Never pay early here. Use all your tea to finish four sets and a pair.' },
  nap:    { name: 'Doctor Doze',     text: 'One charm sleeps through each hand.', tip: 'Spread your fan over several charms, so one asleep doesn’t matter much.' },
  ash:    { name: 'Widow Ash',       text: 'Winds and dragons pay nothing.', tip: 'Swap winds and dragons away first, even pairs of them.' },
  ruler:  { name: 'Captain Ruler',   text: 'Runs pay half.', tip: 'Go for threes and fours of a kind instead of runs.' },
  echo:   { name: 'Miss Echo',       text: 'Each pattern pays only once at this table.', tip: 'Aim for a different kind of full hand each time.' },
  soot:   { name: 'Baron Soot',      text: 'Glazes and chop marks do nothing.', tip: 'Your charms have to carry this table, so make them strong before it.' },
  creep:  { name: 'Baroness Creep',  text: 'The rent grows 5% with every swap.', tip: 'Swap several tiles at once, and grab when you can. Grabs don’t raise the rent.' },
  frost:  { name: 'Colonel Frost',   text: 'Half your tiles hide. Each swap shows two.', tip: 'Swap one or two sure tiles at a time. Each swap turns two more over.' },
  movers: { name: 'The Movers',      text: 'Every hand, one more charm is carried out.', tip: 'Pay your biggest hand first, while most charms are still here.' }
};
/* A landlord you beat comes back in the next round, with a dare (their rule at the next table, for a strong charm) and one thing
   only they sell. do: what it does (deal in run.js). charm: it needs one of the player's charms. */
const KNOCKS = {
  dots:   { hi: 'Those Dots of yours again. Let me take some off your hands.', cost: 2, name: 'Fewer Dots', text: '8 Dots leave your case.', do: 'trim', suit: 0 },
  bamboo: { hi: 'You still keep all that Bamboo? I can have it cut back.', cost: 2, name: 'Less Bamboo', text: '8 Bamboo leave your case.', do: 'trim', suit: 1 },
  chars:  { hi: 'I have inspected your Characters. There are too many.', cost: 2, name: 'Fewer Characters', text: '8 Characters leave your case.', do: 'trim', suit: 2 },
  hush:   { hi: 'Shh. I brought something quiet for your sleeve.', cost: 4, name: 'Up the sleeve', text: 'Fills your sleeve with fortune sticks.', do: 'sticks' },
  dry:    { hi: 'I fixed the pipe I broke. It could run better still.', cost: 6, name: 'A new pipe', text: '1 more cup of tea at every table.', do: 'tea' },
  short:  { hi: 'Your shelf is as tight as my cuffs. I can fix one of those.', cost: 6, name: 'Weightless', text: 'One of your charms takes no room on the shelf.', do: 'fin', fin: 'light', charm: true },
  toll:   { hi: 'Everything has its price. Name a charm and I will pay it.', cost: 0, name: 'Sell high', text: 'One of your charms goes, for 15 coins.', do: 'buyout', charm: true },
  full:   { hi: 'I only respect a full hand. Let me teach you to serve one.', cost: 4, name: 'The judge’s recipe', text: 'The pattern you pay with most goes up two levels.', do: 'recipe' },
  nap:    { hi: 'I slept so well on your charm that I polished it.', cost: 2, name: 'A good polish', text: 'One of your charms also adds 40 points.', do: 'fin', fin: 'shiny', charm: true },
  ash:    { hi: 'I have worn black long enough. Take my jade.', cost: 3, name: 'The widow’s jade', text: '4 of your winds and dragons turn jade: 3 more fan each when they pay.', do: 'jade' },
  ruler:  { hi: 'Fine. Your runs were in perfect order. Here is how to march them.', cost: 4, name: 'In formation', text: 'All runs pays two recipe levels more.', do: 'recipe', pattern: 'runs' },
  echo:   { hi: 'More tiles, more tiles. Take two, take two.', cost: 3, name: 'Twice over', text: 'Choose 2 sets of three tiles for your case.', do: 'tiles' },
  soot:   { hi: 'I washed my hands and found a shelf of old glaze.', cost: 3, name: 'Six glazes', text: '6 of your plain tiles get a glaze.', do: 'glaze' },
  creep:  { hi: 'I have been thinking about your rent. It could creep down.', cost: 6, name: 'A kinder lease', text: 'Every rent is 5% lower from now on.', do: 'lease' },
  frost:  { hi: 'I know where every tile hides. Shall I tell some to stay close?', cost: 2, name: 'Standing orders', text: 'Red chop on up to 4 tiles: always in your first hand at a table.', do: 'chop' },
  movers: { hi: 'We still have a van full of charms. Want to swap one?', cost: 2, name: 'Swap one up', text: 'One of your charms goes. Choose from three of a rarer kind.', do: 'trade', charm: true }
};
const OWNER = { name: 'The Owner', text: 'Two landlords’ rules at once.' };

/* Who can sit at your table. pool: the kinds they throw; without one they throw whatever is in your case.
   The first seat is on your left: runs may be grabbed from it. */
const GUESTS = {
  regular:  { cost: 0, name: 'A regular',      text: 'Throws anything.' },
  pearl:    { cost: 5, name: 'Auntie Pearl', habit: 'Throws Dots',   text: 'Only throws Dots.', pool: span(0, 9) },
  bo:       { cost: 5, name: 'Gardener Bo', habit: 'Throws Bamboo',    text: 'Only throws Bamboo.', pool: span(9, 9) },
  scribe:   { cost: 5, name: 'The Scribe', habit: 'Characters only',     text: 'Only throws Characters.', pool: span(18, 9) },
  sailor:   { cost: 5, name: 'Old Sailor', habit: 'Throws winds',     text: 'Only throws winds.', pool: span(27, 4) },
  dancer:   { cost: 6, name: 'Lion Dancer', habit: 'Throws dragons',    text: 'Only throws dragons.', pool: span(31, 3) },
  student:  { cost: 5, name: 'Night Student', habit: 'Throws 4, 5, 6',  text: 'Only throws 4s, 5s and 6s.', pool: [3, 4, 5, 12, 13, 14, 21, 22, 23] },
  watchman: { cost: 4, name: 'Night Watchman', habit: 'Throws 1s, 9s', text: 'Only throws 1s and 9s.', pool: [0, 8, 9, 17, 18, 26] },
  broker:   { cost: 5, name: 'Pawnbroker', habit: 'Grab: 3 coins',     text: 'Throws anything. Every grab from them pays 3 coins.' },
  cook:     { cost: 5, name: 'Midnight Cook', habit: 'Grab: 1 tea',  text: 'Throws anything. Every grab from them pours a cup of tea.' },
  twins:    { cost: 7, name: 'The Twins', habit: 'Throw doubles',      text: 'Throw two of the same tile. One more of yours grabs both.', two: true },
  grandma:  { cost: 8, name: 'Grandma', habit: 'Helps your pairs',        text: 'Half the time, throws a tile you already have two of.', kind: true }
};

/* One-use sticks. n: how many tiles to choose (0: none). min: how many at least. */
const STICKS = {
  pond:    { cn: '池', n: 3, name: 'Still Pond',     text: 'Turn up to 3 tiles into Dots.', suit: 0 },
  grove:   { cn: '竹', n: 3, name: 'Quiet Grove',    text: 'Turn up to 3 tiles into Bamboo.', suit: 1 },
  letter:  { cn: '書', n: 3, name: 'Long Letter',    text: 'Turn up to 3 tiles into Characters.', suit: 2 },
  wind:    { cn: '風', n: 2, name: 'Turning Wind',   text: 'Turn up to 2 tiles into the round’s wind.' },
  ladder:  { cn: '梯', n: 3, name: 'The Ladder',     text: 'Raise up to 3 tiles by one number.' },
  mirror:  { cn: '影', n: 2, min: 2, name: 'Reflection', text: 'Choose 2 tiles. The first becomes a copy of the second.' },
  clean:   { cn: '掃', n: 2, name: 'Clean Floor',    text: 'Take up to 2 tiles out of your case for good.' },
  jade:    { cn: '玉', n: 1, name: 'Green Hill',     text: 'Glaze a tile in jade: 3 more fan when it pays.', fin: 'jade' },
  gold:    { cn: '金', n: 1, name: 'Gold Leaf',      text: 'Glaze a tile in gold: 2 coins when it pays.', fin: 'gold' },
  door:    { cn: '朱', n: 1, name: 'Red Door',       text: 'Glaze a tile in lacquer: 30 more points when it pays.', fin: 'lacquer' },
  window:  { cn: '窗', n: 1, name: 'Clear Window',   text: 'Turn a tile to glass. It counts as any suit.', fin: 'glass' },
  purse:   { cn: '錢', n: 0, name: 'Full Purse',     text: 'Double your coins, up to 15 more.' },
  friend:  { cn: '友', n: 0, name: 'Kind Stranger',  text: 'Get a common charm, if there is room.' },
  pot:     { cn: '茶', n: 0, name: 'Second Pot',     text: 'Pour 3 more cups of tea.', play: true },
  nudge:   { cn: '鄰', n: 0, name: 'Good Neighbour', text: 'Choose what one guest throws now.', play: true, seat: true },
  bowls:   { cn: '碗', n: 0, name: 'Two Bowls',      text: 'Get two recipes.' }
};
/* What the carver does to tiles in your case. */
const CRAFTS = {
  chisel:  { cost: 3, n: 5, cn: '鑿', name: 'Chisel',      text: 'Take up to 5 tiles out of your case.' },
  mold:    { cost: 4, n: 1, cn: '模', name: 'Mold',        text: 'Choose a tile and add 2 copies to your case.' },
  paint:   { cost: 4, n: 4, cn: '繪', name: 'Repaint',     text: 'Turn up to 4 tiles into {suit}.' },
  jade:    { cost: 4, n: 2, cn: '玉', name: 'Jade glaze',  text: 'Glaze 2 tiles in jade: 3 more fan each when they pay.', fin: 'jade' },
  gold:    { cost: 3, n: 2, cn: '金', name: 'Gold glaze',  text: 'Glaze 2 tiles in gold: 2 coins each when they pay.', fin: 'gold' },
  lacquer: { cost: 3, n: 2, cn: '朱', name: 'Red lacquer', text: 'Lacquer 2 tiles: 30 more points each when they pay.', fin: 'lacquer' },
  glass:   { cost: 5, n: 2, cn: '窗', name: 'Glasswork',   text: 'Turn 2 tiles to glass. They count as any suit.', fin: 'glass' },
  china:   { cost: 4, n: 2, cn: '瓷', name: 'Porcelain',   text: 'Turn 2 tiles to porcelain: each doubles the fan three times, then breaks.', fin: 'china' },
  paper:   { cost: 3, n: 4, cn: '紙', name: 'Paper cuts',  text: 'Turn up to 4 tiles to paper: 2 coins when you swap one away.', fin: 'paper' },
  red:     { cost: 3, n: 2, cn: '印', name: 'Red chop',    text: 'Stamp 2 tiles: always in your first hand at a table.', chop: 'red' },
  coin:    { cost: 3, n: 2, cn: '印', name: 'Gold chop',   text: 'Stamp 2 tiles: 1 coin every time you draw one.', chop: 'gold' },
  blue:    { cost: 4, n: 1, cn: '印', name: 'Blue chop',   text: 'Stamp a tile: draw it and pour a cup of tea, once a table.', chop: 'blue' },
  purple:  { cost: 4, n: 1, cn: '印', name: 'Purple chop', text: 'Stamp a tile: when it pays, a loose tile becomes its twin.', chop: 'purple' }
};
/* Midnight bargains. */
const BARGAINS = {
  shelf:  { cn: '空', name: 'Empty the Shelf', get: 'Two rare charms.', give: 'Every charm you own.' },
  tooth:  { cn: '牙', name: 'Pull a Tooth',    get: 'A recipe for every pattern.', give: 'One place in your sleeve.' },
  burn:   { cn: '燒', name: 'Burn the Case',   get: '12 {suit} tiles in your case are gone.', give: 'Rent is a quarter higher from now on.' },
  ghost:  { cn: '鬼', name: 'Ghost Guest',     get: 'Sets you grab pay double.', give: 'One seat stays empty.' },
  moon:   { cn: '月', name: 'Red Moon',        get: 'A finished rare charm for beating the next landlord.', give: 'That landlord’s rent doubles.' },
  cup:    { cn: '杯', name: 'Last Cup',        get: 'One more hand at every table.', give: '2 cups of tea at every table.' },
  debt:   { cn: '債', name: 'Long Debt',       get: '30 coins now.', give: 'Savings pay nothing from now on.' },
  blank:  { cn: '無', name: 'Faceless',        get: '8 of your tiles become White Dragons.', give: 'Their glazes and chop marks.' }
};
const BURN = 12;   // tiles that Burn the Case takes
const TINS = {
  tile:     { cn: '牌',   cost: 4, show: 3, name: 'Tile tin',     text: 'Choose a set of three tiles to add to your case.' },
  stick:    { cn: '籤',   cost: 4, show: 3, name: 'Stick cup',    text: 'Choose a fortune stick.' },
  recipe:   { cn: '食譜', cost: 4, show: 3, name: 'Recipe book',  text: 'Choose a recipe. It makes one pattern pay more.' },
  charm:    { cn: '寶',   cost: 6, show: 3, name: 'Charm box',    text: 'Choose a charm.' },
  midnight: { cn: '子夜', cost: 5, show: 2, name: 'Midnight tin', text: 'Choose a bargain. Strong, but it costs you.' }
};
/* House upgrades come in pairs: the second is only offered once you own the first. */
const HOUSE = {
  stove:   [{ name: 'Bigger Stove',     text: '1 more cup of tea at every table.' }, { name: 'Second Stove', text: '2 more cups of tea at every table, 3 in all.' }],
  sleeve:  [{ name: 'Deep Sleeves',     text: 'Room for a third fortune stick.' }, { name: 'Stick Seller', text: 'The market always sells a fortune stick.' }],
  haggle:  [{ name: 'Polite Haggling',  text: 'Everything costs 1 coin less.' }, { name: 'Old Friends', text: 'Everything costs 2 coins less.' }],
  counter: [{ name: 'Long Counter',     text: 'One more charm for sale.' }, { name: 'Display Window', text: 'Charms for sale are often finished.' }],
  safe:    [{ name: 'Iron Safe',        text: 'Savings count 10 more of your coins.' }, { name: 'Bank Book', text: 'Savings pay double.' }],
  carver:  [{ name: 'Carver’s Stool',   text: 'Choose from 3 more tiles when you change your case.' }, { name: 'Carver’s Key', text: 'The carver works free once a round.' }],
  lawyer:  [{ name: 'Loose Tongue',     text: 'Hear about the next round’s landlord early.' }, { name: 'Good Lawyer', text: 'Swap the landlord once a round.' }],
  shelf:   [{ name: 'Sturdy Shelf',     text: 'Charms sell for what they cost.' }, { name: 'Sixth Place', text: 'Room for one more charm.' }]
};
const FAVOURS = {
  baker:     { name: 'The Baker',      text: '3 more cups of tea at the next table.' },
  carpenter: { name: 'The Carpenter',  text: 'Half off your next house upgrade.' },
  tailor:    { name: 'The Tailor',     text: 'Fills your sleeve with fortune sticks.' },
  postman:   { name: 'The Postman',    text: 'Choose this round’s landlord from three.' },
  fish:      { name: 'The Fishmonger', text: '8 coins.' },
  potter:    { name: 'The Potter',     text: 'Glazes 3 of your tiles.' },
  match:     { name: 'The Matchmaker', text: 'Your next guest is free.' },
  chef:      { name: 'The Chef',       text: '2 recipes for the pattern you pay with most.' },
  lender:    { name: 'The Moneylender', text: '15 coins now, 5 back after each of the next two tables.' },
  clock:     { name: 'The Clockmaker', text: 'One more hand against this round’s landlord.' }
};
/* From easy to hard, by how far bots get. */
const CASES = {
  garden: { name: 'Garden case',         text: 'Dots, Bamboo and dragons. A good place to start.', kinds: [...span(0, 18), 31, 32, 33] },
  harbor: { name: 'Harbor case',         text: 'Bamboo, Characters and winds.', kinds: span(9, 22) },
  teller: { name: 'Fortune teller’s case', text: 'Dots, Characters and dragons. Start with 2 fortune sticks and 1 cup of tea fewer.', kinds: [...span(0, 9), ...span(18, 9), 31, 32, 33], sticks: 2, cups: -1 },
  trade:  { name: 'Merchant’s case',     text: 'Three suits, no winds or dragons. Start with 20 coins and 2 more cups of tea, but savings pay nothing.', kinds: span(0, 27), coins: 20, nosave: true, cups: 2 },
  short:  { name: 'Short case',          text: 'All three suits and dragons, but no 7s, 8s or 9s.', kinds: [...span(0, 27).filter(k => k % 9 < 6), 31, 32, 33] },
  full:   { name: 'Old master’s case',   text: 'The whole set, all 136 tiles, and 6 more cups of tea.', kinds: span(0, 34), cups: 6 }
};
/* Each lantern keeps the rules of the ones before it. */
const LANTERNS = [
  { name: 'White lantern', ink: '#f5e6c4', text: 'The normal game.' },
  { name: 'Red lantern',   ink: '#d23c27', text: 'The rent climbs faster.' },
  { name: 'Blue lantern',  ink: '#3f7fb5', text: 'One cup of tea fewer.' },
  { name: 'Black lantern', ink: '#1a1a22', text: 'The middle table of every round has a landlord’s rule too.' }
];
const HOUSERULES = {
  silent:  { name: 'Silent House',    text: 'No grabbing from the guests, all run.' },
  drought: { name: 'Tea Shortage',    text: '3 cups of tea and 1 more after each hand, but 6 hands. The rent is a quarter lower.' },
  crowd:   { name: 'Full House',      text: 'Four guests, and room for only three charms.' },
  window:  { name: 'Window Shopping', text: 'No charms for sale. Every landlord you beat leaves one.' },
  storm:   { name: 'Storm Warning',   text: 'Every guest throws only winds. You start with all four winds in your case.' },
  rush:    { name: 'Rush Hour',       text: 'One hand at every table, for a sixth of the rent.' },
  heir:    { name: 'Inheritance',     text: 'Start with five rare charms you can never sell. The rent starts four times higher.' },
  paper:   { name: 'Paper House',     text: 'Every tile you own is paper, and savings pay nothing.' }
};
const WINDS = ['East', 'South', 'West', 'North'], TABLES = ['Early table', 'Late table', 'The landlord'];

const Data = { BASE, FULL, WIND, PATTERNS, LEGENDS, CHARMS, PRICE, IDLE, FINS, PLUM, CHOPS, POLISH, LANDLORDS, KNOCKS, OWNER, GUESTS, STICKS, CRAFTS, BURN, BARGAINS, TINS, HOUSE, FAVOURS, CASES, LANTERNS, HOUSERULES, WINDS, TABLES };
root.Data = Data; if (typeof module !== 'undefined') module.exports = Data;
})(typeof window !== 'undefined' ? window : globalThis);
