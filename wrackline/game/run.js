/* The Tide Run: beat a castle, pick an upgrade, meet the next opponent. This file holds the picks, the opponents and what
   every charm does for whichever side owns it. The battle itself stays in sim.js. Side 0 is always the player. */
(function (root) {
'use strict';
/* tier 1 shell, 2 pearl, 3 storm. max: how many times it can be taken. pic: where its picture comes from. */
const CHARMS = {
  shells:  { tier: 1, max: 3, pic: 'unit:limpet',  name: 'Thick Shells',  text: 'Creatures have 18% more health.' },
  claws:   { tier: 1, max: 3, pic: 'unit:nipper',  name: 'Sharp Claws',   text: 'Creatures hit 18% harder.' },
  feet:    { tier: 1, max: 3, pic: 'icon:boots',   name: 'Quick Feet',    text: 'Creatures walk 15% faster and hit 10% faster.' },
  magnet:  { tier: 1, max: 3, pic: 'icon:nose',    name: 'Shell Magnet',  text: 'Earn 1 more shell every second.' },
  patch:   { tier: 1, max: 9, pic: 'icon:mend',    name: 'Patch Kit',     text: 'Mend your castle by 220, and make it 40 tougher.' },
  sale:    { tier: 1, max: 3, pic: 'icon:pockets', name: 'Beach Sale',    text: 'Creatures cost 10% less.' },
  drum:    { tier: 1, max: 3, pic: 'icon:drum',    name: 'Loud Drum',     text: 'Creatures are ready again 30% sooner.' },
  spout:   { tier: 1, max: 3, pic: 'icon:spout',   name: 'Strong Spout',  text: 'The castle sprays 10 harder and reaches further.' },
  pail:    { tier: 1, max: 3, pic: 'icon:mend',    name: 'Bigger Bucket', text: 'The bucket soaks a wider circle and hits 35% harder.' },
  buddy:   { tier: 2, max: 1, pic: 'unit:nipper',  name: 'Buddy System',  text: 'Every Nipper brings a free friend.' },
  twin:    { tier: 2, max: 1, pic: 'unit:squirt',  name: 'Double Spit',   text: 'Squirts and Fiddlers fire two shots at a time.' },
  thorns:  { tier: 2, max: 2, pic: 'unit:urchin',  name: 'Spiky Coats',   text: 'Creatures are prickly: whoever bites one takes 6 damage.' },
  sticky:  { tier: 2, max: 1, pic: 'icon:cork',    name: 'Sticky Sand',   text: 'Enemies are 30% slower on this side of the beach.' },
  legs:    { tier: 2, max: 1, pic: 'unit:eel',     name: 'Sea Legs',      text: 'Small creatures can swim, fast and fierce, and have 15% more health.' },
  leech:   { tier: 2, max: 1, pic: 'unit:limpet',  name: 'Hungry Barnacles', text: 'Creatures heal for a quarter of the damage they deal.' },
  shock:   { tier: 2, max: 2, pic: 'bit:shell1',   name: 'Shell Shock',   text: 'Every shell picked up zaps the nearest enemy.' },
  gasp:    { tier: 2, max: 2, pic: 'unit:bare',    name: 'Last Laugh',    text: 'Creatures burst when they fall and hurt enemies around them.' },
  barrel:  { tier: 2, max: 1, pic: 'icon:castle',  name: 'Double Barrel', text: 'The castle sprays two enemies at once.' },
  glass:   { tier: 2, max: 1, pic: 'unit:oldclaw', name: 'Glass Claws',   text: 'Creatures hit 50% harder, but have 25% less health.' },
  brigade: { tier: 2, max: 1, pic: 'icon:mend',    name: 'Bucket Brigade', text: 'The bucket is ready again in half the time.' },
  ice:     { tier: 3, max: 1, pic: 'bit:drop',     name: 'Ice Bucket',    text: 'Whoever the bucket soaks crawls for 4 seconds, and it hits 50% harder.' },
  king:    { tier: 3, max: 1, pic: 'icon:crown',   name: 'Crab King',     text: 'Every fourth creature sent is a giant.' },
  never:   { tier: 3, max: 1, pic: 'unit:hermit',  name: 'Never Say Die', text: 'Half of the fallen come back as Bare Hermits.' },
  bolt:    { tier: 3, max: 1, pic: 'icon:wave',    name: 'Lightning Tide', text: 'High water shocks every enemy standing in it.' },
  cannon:  { tier: 3, max: 1, pic: 'bit:pebble',   name: 'Pebble Cannon', text: 'The castle bombs the biggest crowd every 8 seconds.' },
  flood:   { tier: 3, max: 1, pic: 'unit:turtle',  name: 'Flood Party',   text: 'Tides come twice as often. No creature here gets swept, and all hit 30% harder in water.' },
  golden:  { tier: 3, max: 1, pic: 'bit:pearl',    name: 'Golden Beach',  text: 'Earn 70% more shells, but the castle loses a quarter of its strength.' },
  giants:  { tier: 3, max: 1, pic: 'unit:turtle',  name: 'Big Friends',   text: 'All creatures are huge: 50% more health and 30% more damage, but they cost 15% more.' },
  gull:    { tier: 3, max: 1, pic: 'unit:gull',    name: 'Tame Gull',     text: 'Every 14 seconds a gull carries off the enemy closest to your castle. Giants are too heavy.' },
  crew:    { tier: 2, max: 1, pic: 'unit:decor',   name: 'Big Crew',      text: 'Creatures get 5% more health and damage for every card in your deck.' },
  tight:   { tier: 2, max: 1, pic: 'unit:boxer',   name: 'Tight Crew',    text: 'With 4 cards or fewer, creatures cost 15% less and are ready 25% sooner.' },
  /* These bend how a creature, the tide or the bucket works. needs: only offered to a side with one of these creatures. */
  destiny: { tier: 3, max: 1, pic: 'unit:nipper',  name: 'Crab of Destiny', needs: ['nipper', 'hermit'], text: 'One Nipper is the chosen one. It grows when enemies fall near it, and keeps half its size after a fight.' },
  pairs:   { tier: 3, max: 1, pic: 'unit:runner',  name: 'Two by Two',    text: 'Creatures come in pairs, for 80% more shells.' },
  brink:   { tier: 3, max: 1, pic: 'icon:castle',  name: 'Backs to the Wall', text: 'Creatures hit harder as your castle crumbles, up to 80%.' },
  combo:   { tier: 2, max: 1, pic: 'unit:mantis',  name: 'One-Two',       needs: ['mantis'], text: 'A Mantis Shrimp that fells someone can punch again at once.' },
  bowl:    { tier: 2, max: 1, pic: 'unit:boxer',   name: 'Bowling',       needs: ['boxer'], text: 'Boxer Crabs knock enemies into each other, and both get hurt.' },
  vanish:  { tier: 2, max: 1, pic: 'unit:decor',   name: 'Costume Change', needs: ['decor'], text: 'A Decorator that fells someone heals up, hides again and is ready for its next surprise.' },
  full:    { tier: 2, max: 1, pic: 'unit:sponge',  name: 'Full Sponge',   needs: ['sponge'], text: 'Sponge Crabs store what they soak up, and burst with it when they fall.' },
  home:    { tier: 2, max: 1, pic: 'unit:bare',    name: 'New Home',      needs: ['hermit'], text: 'A Bare Hermit that finds a shell moves in and is a Hermit again.' },
  surf:    { tier: 2, max: 1, pic: 'icon:wave',    name: 'Catch a Wave',  text: 'Creatures the tide drags home come back furious, and much faster for 12 seconds.' },
  shower:  { tier: 2, max: 1, pic: 'icon:mend',    name: 'Cold Shower',   text: 'Your bucket also wakes up your own creatures: much faster for 5 seconds.' },
  nest:    { tier: 2, max: 1, pic: 'unit:squirt',  name: 'Lookout Post',  text: 'Your Breakwaters spit at any enemy that comes close.' }
};
/* Own both parts and they join into something wilder. Both parts keep working. */
const FUSIONS = {
  flash:   { parts: ['ice', 'bolt'],      name: 'Flash Freeze',   text: 'Lightning and the bucket freeze anyone standing in the water for 3 seconds.' },
  salvo:   { parts: ['cannon', 'barrel'], name: 'Twin Cannon',    text: 'The cannon fires two pebbles, at two crowds.' },
  endless: { parts: ['never', 'gasp'],    name: 'No Rest',        text: 'Everyone who falls bursts and then comes back as a Bare Hermit.' },
  storm:   { parts: ['pail', 'brigade'],  name: 'Bucket Storm',   text: 'Every throw is three buckets side by side.' },
  chain:   { parts: ['magnet', 'shock'],  name: 'Static Shells',  text: 'Every shell picked up zaps three enemies.' },
  royal:   { parts: ['king', 'buddy'],    name: 'Royal Family',   text: 'Every third creature is a giant, and two Nippers escort it.' },
  prophecy: { parts: ['destiny', 'never'], name: 'The Prophecy',  text: 'When the chosen one falls, it gets back up at half its size.' },
  manor:   { parts: ['home', 'king'],     name: 'Manor House',    text: 'A Hermit that finds a new shell comes back as a giant.' },
  strike:  { parts: ['bowl', 'feet'],     name: 'Strike!',        text: 'Punches send enemies flying twice as far, through a wider crowd.' },
  spa:     { parts: ['shower', 'leech'],  name: 'Spa Day',        text: 'The bucket also heals your own creatures by a third.' },
  fort:    { parts: ['nest', 'spout'],    name: 'Sea Fort',       text: 'Breakwaters spit twice as fast and last twice as long.' }
};
/* Picked before a run. Each one bends a rule for the whole climb. */
const CAPTAINS = {
  pip:    { name: 'Pip',        face: 'nipper',  text: 'Two more swaps to start, and another after every win.' },
  bea:    { name: 'Bea',        face: 'squirt',  text: 'Uses her power twice in a row. Has no Breakwater.' },
  shelly: { name: 'Old Shelly', face: 'turtle',  text: 'A free turtle joins every fight. Nippers stay away.' },
  mo:     { name: 'Mo',         face: 'hermit',  text: 'Shells picked up pay triple. Shells over time are cut by a third.' },
  gus:    { name: 'Gus',        face: 'oldclaw', text: 'Starts with a storm charm. The castle has half its health.' }
};
/* One power per run, on a button and with its own rest. Opponents always have the bucket. aim: tapping the beach places it.
   The bucket's charms work for the others too, under names of their own; `charms` and `joined` hold those. */
const POWERS = {
  bucket:  { name: 'Bucket', cd: 10, aim: true, text: 'Throw water on a crowd. It hurts, and washes small creatures back.', tap: 'Tap the Bucket! It soaks them and washes small ones back.', hint: 'You can also tap the beach to aim the bucket yourself.', charms: {}, joined: {} },
  ball:    { name: 'Beach Ball', cd: 14, aim: true, text: 'A giant ball rolls up the beach and flattens everyone in its way.', tap: 'Tap the Beach Ball! It rolls over everyone in its way.', hint: 'You can also tap the beach to pick the side it rolls up.',
    charms: { pail: ['Bigger Ball', 'The ball is wider and hits 35% harder.'], brigade: ['Spare Ball', 'The ball is ready again in half the time.'], ice: ['Snowball', 'Whoever the ball hits crawls for 4 seconds, and it hits 50% harder.'] }, joined: { storm: ['Ball Pit', 'Every throw is three balls side by side.'], flash: ['Flash Freeze', 'Lightning and the ball freeze anyone standing in the water for 3 seconds.'] } },
  whistle: { name: 'Whistle', cd: 18, text: 'All your creatures charge: much faster and stronger for 6 seconds.', tap: 'Tap the Whistle! All your creatures charge.',
    charms: { pail: ['Louder Whistle', 'The charge lasts 2 seconds longer.'], brigade: ['Deep Breath', 'The whistle is ready again in half the time.'] }, joined: { storm: ['All Hands', 'The whistle also calls two free creatures.'] } },
  snack:   { name: 'Ice Cream', cd: 19, aim: true, text: 'Drop a treat. Enemies nearby stop fighting and go eat it for 4 seconds.', tap: 'Tap the Ice Cream! Enemies near it stop fighting to eat.', hint: 'You can also tap the beach to drop it where you like.',
    charms: { pail: ['Double Scoop', 'Enemies smell it from further away, and it lasts a second longer.'], brigade: ['Full Cooler', 'The ice cream is ready again in half the time.'], ice: ['Brain Freeze', 'Whoever ate it crawls for 4 seconds afterwards.'] }, joined: { storm: ['Sundae', 'The ice cream lasts twice as long.'], flash: ['Flash Freeze', 'Lightning freezes anyone standing in the water for 3 seconds.'] } },
  moon:    { name: 'Moon Call', cd: 28, text: 'Call the tide in at once. It drags small enemies home, while yours swim: faster and stronger.', tap: 'Tap the Moon! The tide drags small enemies home, and yours swim.',
    charms: { pail: ['Full Moon', 'The tide you call reaches further.'], brigade: ['Restless Sea', 'The moon is ready again in half the time.'], ice: ['Cold Current', 'Enemies in a tide you call crawl for 4 seconds.'] }, joined: { storm: ['Tidal Wave', 'A tide you call also batters every enemy in it.'], flash: ['Flash Freeze', 'Lightning freezes anyone standing in the water for 3 seconds.'] } }
};
/* Harder runs, once a run has gone well. Mutation 3 means the first three rules here all apply, and each one changes how to play. */
const MUTATIONS = [
  { id: 'pails',  name: 'Quick Buckets', text: 'Opponents throw their bucket twice as often. Spread out.' },
  { id: 'masons', name: 'Tired Masons',  text: 'Your castle mends half as much between levels.' },
  { id: 'slim',   name: 'Slim Pickings', text: 'You choose from two cards instead of three.' },
  { id: 'tide',   name: 'Hungry Tide',   text: 'The tide comes back much sooner, and never sweeps their creatures home.' },
  { id: 'early',  name: 'Head Start',    text: 'Two of their creatures are already on the sand.' }
];
/* Mudge opens the first mutation. After that, beat the level 8 boss at the highest one you have to open the next. */
const opens = (heat, level) => (heat ? level >= 8 : level >= 4) && heat < MUTATIONS.length;
const TIERS = ['', 'Shell charm', 'Pearl charm', 'Storm charm'];
const HAND = 5, DECK = 8, RANKS = 3, BOSS_EVERY = 4;
/* Opponents' decks. Each draws its creatures from one of these, cheapest first, so it plays its own way. */
const DECKS = [
  { word: 'Crab crowd',     tip: 'Lots of small crabs at once.',     face: 'nipper',  cards: ['nipper', 'squirt', 'sponge', 'runner', 'oldclaw'],  buffs: ['buddy', 'claws', 'sale', 'drum', 'never', 'destiny', 'full'], greed: 0.1 },
  { word: 'Spitters',       tip: 'They shoot from the back.',     face: 'squirt',  cards: ['squirt', 'limpet', 'star', 'fiddler', 'hermit'],    buffs: ['twin', 'claws', 'drum', 'spout', 'cannon'], greed: 0.5 },
  { word: 'Fast feet',      tip: 'Quick, and early to attack.',     face: 'runner',  cards: ['runner', 'nipper', 'decor', 'squirt', 'oldclaw'],     buffs: ['feet', 'magnet', 'glass', 'legs', 'golden'], greed: 0.1 },
  { word: 'Shell wall',     tip: 'Slow to break.',     face: 'limpet',  cards: ['hermit', 'sponge', 'squirt', 'limpet', 'turtle'],     buffs: ['shells', 'sticky', 'thorns', 'leech', 'giants', 'home', 'full'], greed: 0.5 },
  { word: 'Deep water',     tip: 'At their best at high tide.',     face: 'eel',     cards: ['nipper', 'eel', 'mantis', 'turtle', 'fiddler'],     buffs: ['legs', 'feet', 'shells', 'bolt', 'flood', 'combo'], greed: 0.4 },
  { word: 'Spike club',     tip: 'They punish small crowds.',     face: 'urchin',  cards: ['boxer', 'urchin', 'star', 'limpet', 'oldclaw'],    buffs: ['thorns', 'gasp', 'shells', 'spout', 'king', 'bowl'], greed: 0.5 },
  { word: 'Big and slow',   tip: 'Few creatures, but huge ones.',   face: 'turtle',  cards: ['limpet', 'squirt', 'turtle', 'oldclaw', 'star'],    buffs: ['shells', 'leech', 'barrel', 'king', 'giants'], greed: 0.7 }
];
const BOSSES = [
  { kind: 'mudge', name: 'Mudge',         deck: 3, buffs: ['shells'] },
  { kind: 'brack', name: 'Captain Brack', deck: 1, buffs: ['claws', 'barrel'] },
  { kind: 'gale',  name: 'Auntie Gale',   deck: 4, buffs: ['feet', 'drum'] },
  { kind: 'octa',  name: 'Queen Octavia', deck: 6, buffs: ['shells', 'leech'] }
];
/* Beating the queen on this level wins the run. It can go on after that, for as long as the castle stands. */
const CROWN = 12;

/* What a tougher opponent pays when beaten. */
const PRIZES = { storm: 'a storm charm', unit: 'a second creature pick', mend: 'most of your castle mended', stall: 'a stop at the beach stall' };
/* Sand dollars are spent at the stall, which waits after some levels: once between bosses, or as a tougher opponent's prize. */
const PAY = { thrift: 3, win: 3, tough: 5, boss: 8, skip: 2 }, PRICE = { unit: 4, rank: 6, bigRank: 9, charm: [0, 5, 8, 13], mend: 4 }, STALL_EVERY = 4, STALL_AT = 3, BRACE = 25;
/* Runs are livelier than ordinary matches: both sides earn this much faster. */
const PACE = 1.25;
/* From this level on, a castle that loses a third of its health in a fight calls three free creatures, once. Works for both sides. */
const RALLY_FROM = 3;

/* ---------- castles in bottles ----------
   A finished run's castle, small enough to send as text: CRAB1~name~levels~beach~captain~creatures and ranks~charms~check.
   Creatures and charms go by their place in these lists, so only ever add to the end of them. */
const UNIT_KEYS = ['nipper', 'squirt', 'limpet', 'runner', 'hermit', 'urchin', 'eel', 'star', 'oldclaw', 'fiddler', 'turtle', 'sponge', 'boxer', 'mantis', 'decor'];
const CHARM_KEYS = ['shells', 'claws', 'feet', 'magnet', 'patch', 'sale', 'drum', 'spout', 'pail', 'buddy', 'twin', 'thorns', 'sticky', 'legs', 'leech', 'shock', 'gasp', 'barrel', 'glass', 'brigade', 'ice', 'king', 'never', 'bolt', 'cannon', 'flood', 'golden', 'giants', 'gull', 'crew', 'tight', 'destiny', 'pairs', 'brink', 'combo', 'bowl', 'vanish', 'full', 'home', 'surf', 'shower', 'nest'];
const BEACH_KEYS = ['pail', 'gull'], CAPTAIN_KEYS = ['pip', 'bea', 'shelly', 'mo', 'gus'], SIGNS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', sign = i => SIGNS[i];
const sum = t => { let h = 7; for (const c of t) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return (h % 1296).toString(36).padStart(2, '0'); };
const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
/* Bottles come from other people's phones: only known creatures and charms in fair amounts get through, and only names our own generator makes. */
function bottle(b) {
  if (!b || !Array.isArray(b.hand) || !whole(b.levels, 1, 999)) return null; const hand = [...new Set(b.hand)].filter(k => UNIT_KEYS.includes(k)).slice(0, DECK), ranks = {}, mods = {}; if (hand.length < 2) return null;
  for (const k of hand) ranks[k] = whole(b.ranks && b.ranks[k], 1, RANKS) ? b.ranks[k] : 1; for (const k of CHARM_KEYS) if (b.mods && whole(b.mods[k], 1, CHARMS[k].max)) mods[k] = b.mods[k];
  return { name: madeUp(b.name) ? b.name : 'someone', levels: b.levels, beach: BEACH_KEYS.includes(b.beach) ? b.beach : 'pail', captain: CAPTAIN_KEYS.includes(b.captain) ? b.captain : null, hand, ranks, mods };
}
function pack(raw) {
  const b = bottle(raw); if (!b) return ''; const t = ['CRAB1', b.name, b.levels, BEACH_KEYS.indexOf(b.beach), b.captain ? CAPTAIN_KEYS.indexOf(b.captain) : '-', b.hand.map(k => sign(UNIT_KEYS.indexOf(k)) + b.ranks[k]).join(''), CHARM_KEYS.filter(k => b.mods[k]).map(k => sign(CHARM_KEYS.indexOf(k)) + b.mods[k]).join('') || '-'].join('~'); return t + '~' + sum(t);
}
/* Finds a bottle anywhere in pasted text. */
function unpack(text) {
  const m = /CRAB1(?:~[\w.-]+){7}/.exec(String(text)); if (!m) return null; const p = m[0].split('~'), end = p.pop(); if (sum(p.join('~')) !== end.slice(0, 2)) return null;
  const pairs = (t, keys) => (t === '-' ? [] : (t.match(/../g) || []).map(x => [keys[SIGNS.indexOf(x[0])], +x[1]])), units = pairs(p[5], UNIT_KEYS);
  return bottle({ name: p[1], levels: +p[2], beach: BEACH_KEYS[p[3]], captain: CAPTAIN_KEYS[p[4]], hand: units.map(x => x[0]), ranks: Object.fromEntries(units), mods: Object.fromEntries(pairs(p[6], CHARM_KEYS)) });
}

function make(S) {
  const U = S.UNITS, DT = S.DT, all = S.GROW.flatMap(g => g.pick).concat('squirt');
  const has = (s, side, id) => (s.run ? s.run.mods[side][id] || 0 : 0);
  const any = (s, list) => list[Math.floor(S.rnd(s) * list.length)];

  const fused = (s, side, id) => FUSIONS[id].parts.every(k => has(s, side, k)), fusions = mods => Object.keys(FUSIONS).filter(id => FUSIONS[id].parts.every(k => mods[k]));
  const led = (s, side, id) => side === 0 && !!s.run && s.run.captain === id;
  const mutant = (s, id) => MUTATIONS.findIndex(m => m.id === id) < (s.run.heat || 0);
  const barred = (s, k) => k === 'nipper' && s.run.captain === 'shelly';

  /* A charm for one creature is only worth offering to a side that has it, and some don't go with a captain or another charm. */
  const heir = (s, i) => (i === 0 && s.run.captain === 'shelly' ? 'hermit' : 'nipper');
  const powerOf = (s, i) => (i === 0 && POWERS[s.run.power] ? s.run.power : 'bucket');
  function suits(s, i, k, hand, mods) {
    if (k === 'destiny') return hand.includes(heir(s, i));
    if (k === 'home' && mods.never) return true;
    if (k === 'surf') return !mods.legs && !mods.flood;
    if (k === 'nest') return i === 0 && s.run.captain !== 'bea';
    if (k === 'shower') return i === 0 && powerOf(s, i) === 'bucket'; // opponents never aim at their own
    if (k === 'ice') return powerOf(s, i) !== 'whistle';
    return !CHARMS[k].needs || CHARMS[k].needs.some(n => hand.includes(n));
  }
  /* A player's very first run is a guided one: it starts with one pick and one power, and the rest arrives a level at a time. */
  const GUIDE = { wall: 2, chest: 3, paths: 3 }, shows = (s, what) => !s.run || !s.run.guide || s.run.level >= GUIDE[what];
  /* Its first two castles are smaller, so that a first win doesn't take four minutes (tools/newcomer.js). */
  const FIRST = [0.7, 0.8];
  function create(seed, beach, captain, heat, power, guide) {
    const s = S.create(seed); heat = whole(heat, 0, MUTATIONS.length) ? heat : 0;
    captain = CAPTAINS[captain] ? captain : null; const first = captain === 'shelly' ? 'hermit' : 'nipper', full = captain === 'gus' ? 310 : 620;
    s.run = { beach: S.beachOf(beach).id, captain, heat, power: Object.hasOwn(POWERS, power) ? power : 'bucket', bought: 0, cash: 0, cuts: 0, stall: false, stock: null, level: 1, phase: 'pick', guide: !!guide, picks: guide ? ['unit'] : captain === 'gus' ? ['storm', 'unit', 'charm'] : ['unit', 'charm'], offer: null, rerolls: captain === 'pip' ? 4 : 2, chest: false, foe: null, mods: [{}, {}], ranks: [{ [first]: 1 }, {}], hand: [first], hp: full, max: full, tier: 0, time: 0, kills: 0, sent: [0, 0], cannon: [8, 8], gulls: [] };
    s.run.rivals = [opponent(s, 1)]; s.run.path = 0; s.run.foe = s.run.rivals[0]; setup(s); deal(s); return s;
  }
  /* ---------- the Daily Tide ----------
     A short run worked out from the date alone: four castles, starting where a run gets interesting, with a captain, a power and a deck
     that are the same for everyone. Whatever a fight uses up never reaches the next deal: opponents, offers and the stall's wares each
     have dice of their own, so two people are only ever offered different cards when one of them cannot take one. */
  const DAY = { from: 5, castles: 4, cash: 3, hand: 4, charms: 3, grit: 0.82 };
  const DAYNAMES = [['Salty', 'Windy', 'Drowsy', 'Golden', 'Crooked', 'Lucky', 'Pebbly', 'Foamy', 'Quiet', 'Rusty', 'Sunken'], ['Cove', 'Spit', 'Strand', 'Shallows', 'Bank', 'Point', 'Sands', 'Inlet', 'Bar']];
  /* Days the test players found too hard as first dealt, and how often to shuffle again. Written by tools/days.js, through 1 July 2028. */
  const AGAIN = { '2027-01-16': 1, '2027-02-01': 1, '2027-02-02': 1, '2027-02-04': 1, '2027-02-15': 1, '2027-02-17': 1, '2027-02-19': 1, '2027-03-06': 1, '2027-03-16': 2, '2027-04-05': 1, '2027-04-12': 1, '2027-04-24': 1, '2027-04-30': 1, '2027-05-02': 1, '2027-05-07': 1, '2027-05-19': 1, '2027-05-20': 1, '2027-05-21': 1, '2027-05-25': 1, '2027-05-30': 2, '2027-05-31': 2, '2027-06-19': 1, '2027-06-20': 2, '2027-06-23': 1, '2027-07-04': 1, '2027-07-09': 1, '2027-07-20': 3, '2027-07-21': 1, '2027-07-25': 1, '2027-07-30': 2, '2027-08-04': 2, '2027-08-06': 1, '2027-08-19': 1, '2027-08-22': 1, '2027-08-23': 1, '2027-08-26': 1, '2027-08-28': 1, '2027-09-04': 1, '2027-09-16': 1, '2027-09-20': 2, '2027-10-03': 1, '2027-10-07': 1, '2027-10-26': 2, '2027-11-04': 1, '2027-11-07': 1, '2027-11-08': 2, '2027-11-11': 1, '2027-11-23': 1, '2027-12-10': 1, '2027-12-17': 1, '2027-12-28': 1, '2028-01-01': 1, '2028-01-11': 1, '2028-01-14': 1, '2028-01-17': 1, '2028-01-27': 1, '2028-02-08': 1, '2028-02-10': 1, '2028-02-11': 1, '2028-02-12': 1, '2028-02-14': 1, '2028-02-16': 2, '2028-02-17': 1, '2028-02-19': 1, '2028-02-24': 1, '2028-02-25': 1, '2028-02-27': 1, '2028-03-08': 3, '2028-03-11': 2, '2028-03-13': 1, '2028-03-21': 1, '2028-03-30': 2, '2028-04-07': 1, '2028-04-16': 1, '2028-04-17': 1, '2028-05-01': 1, '2028-05-17': 2, '2028-05-26': 1, '2028-05-29': 2, '2028-06-02': 2, '2028-06-03': 1, '2028-06-17': 2, '2028-06-25': 1, '2028-07-01': 1 };
  const dice = text => { let h = 7; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); const g = { rng: h | 0 }; S.rnd(g); S.rnd(g); return g; };
  const mixed = (g, list) => { const l = list.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(S.rnd(g) * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const dayDice = (s, what) => dice(`${s.run.dealt}/${s.run.level}/${what}`);
  function daily(key, again = AGAIN[key] || 0) {
    const dealt = key + '#'.repeat(again), g = dice(dealt), one = l => l[Math.floor(S.rnd(g) * l.length)], beach = one(S.BEACHES).id, twist = one(S.twistsFor(beach)).id, name = DAYNAMES.map(one).join(' ');
    const s = create(1, beach, one(Object.keys(CAPTAINS)), 0, one(Object.keys(POWERS))), r = s.run; r.daily = key; r.dealt = dealt; r.name = name; r.level = DAY.from;
    // the deck: a pair of charms that join, the creatures they need, and a few more of both
    const fits = k => !(k === 'buddy' && r.captain === 'shelly') && !(k === 'golden' || k === 'patch'), pair = FUSIONS[one(Object.keys(FUSIONS).filter(id => FUSIONS[id].parts.every(k => fits(k) && suits(s, 0, k, UNIT_KEYS.filter(u => !barred(s, u)), {}))))].parts;
    for (const k of pair) if (CHARMS[k].needs && !CHARMS[k].needs.some(u => r.hand.includes(u))) r.hand.push(CHARMS[k].needs.find(u => !barred(s, u)));
    if (pair.includes('buddy') && !r.hand.includes('nipper')) r.hand.push('nipper');
    for (const k of mixed(g, all)) if (r.hand.length < DAY.hand && !r.hand.includes(k) && !barred(s, k)) r.hand.push(k);
    r.hand.sort((a, b) => U[a].cost - U[b].cost); r.ranks[0] = Object.fromEntries(r.hand.map(k => [k, 1])); r.ranks[0][one(r.hand)] = 2;
    r.mods[0] = Object.fromEntries(pair.map(k => [k, 1])); for (const k of mixed(g, Object.keys(CHARMS).filter(k => CHARMS[k].tier < 3))) if (Object.keys(r.mods[0]).length < DAY.charms && fits(k) && !r.mods[0][k] && suits(s, 0, k, r.hand, r.mods[0]) && k !== 'tight') r.mods[0][k] = 1;
    if (!r.picks.includes('storm') && !pair.some(k => CHARMS[k].tier > 2)) r.picks.unshift('storm'); // a gentler pair comes with a wild card to choose
    r.tier = 1; r.max += 80 + BRACE * (r.hand.length - 1); r.hp = r.max; r.cash = DAY.cash; r.foe = null; r.foes = [];
    for (let i = 0; i < DAY.castles; i++) { s.rng = dice(`${dealt}/foe${i}`).rng; const f = opponent(s, DAY.from + i); if (!f.boss) f.twist = twist; f.grit = +(f.grit * DAY.grit).toFixed(2); r.foes.push(f); r.foe = f; }
    r.twist = twist; r.foe = r.foes[0]; r.rivals = [r.foe]; s.rng = dayDice(s, 'fight').rng; setup(s); deal(s); return s;
  }
  const castles = s => (s.run.daily ? DAY.from - 1 : 0), swept = s => !!s.run.daily && !!s.over && s.over.winner === 0 && s.run.level === DAY.from + DAY.castles - 1;
  /* Every mutation puts opponents a quarter of a level further up this climb.
     Opponents get few charms, so that joining them up stays the player's trick. Instead their creatures' health and damage climb: gently at first,
     then steeply from level 7, where a good run starts to stack. The opponent's card shows it. */
  const boost = level => +(1 + (level - 1) * 0.06 + Math.pow(Math.max(0, level - 6), 1.5) * 0.16).toFixed(2);
  /* ---------- the next opponent: a deck, some charms, a beach, and every fourth one a boss ---------- */
  /* Mudge comes first, Brack or Gale second, and the queen third. Past her, all four take turns. */
  const bossAt = (s, level) => { const n = level / BOSS_EVERY - 1; return n === 0 ? BOSSES[0] : n === 1 ? BOSSES[S.rnd(s) < 0.5 ? 1 : 2] : n === 2 ? BOSSES[3] : BOSSES[(n + 1) % 4]; };
  function opponent(s, level, hard) {
    const boss = level % BOSS_EVERY === 0 ? bossAt(s, level) : null, last = hard || s.run.foe;
    const deck = boss ? DECKS[boss.deck] : any(s, DECKS.filter(d => !last || d.word !== last.style)), skill = Math.min(1, 0.15 + level / 11);
    const mods = {}, want = Math.floor(level / 2) + Math.floor(Math.max(0, level - 6) / 3) + (level > 4 && boss ? 1 : 0) + (hard ? 2 : 0), give = id => { mods[id] = (mods[id] || 0) + 1; };
    const hand = deck.cards.slice(0, Math.min(HAND, 2 + Math.floor(level / 3))), ranks = {}; hand.forEach(k => { ranks[k] = 1; });
    // word gets around: against someone who slings pebbles, most opponents bring a Sponge Crab
    if (level > 3 && !s.run.daily && s.run.hand.includes('fiddler') && !hand.includes('sponge') && S.rnd(s) < 0.75) { hand[1] = 'sponge'; delete ranks[deck.cards[1]]; ranks.sponge = 1; }
    // and against a crowd of raised Nippers, an Urchin
    if (level > 3 && !s.run.daily && s.run.ranks[0].nipper > 1 && !hand.includes('urchin') && S.rnd(s) < 0.75) { const i = Math.min(hand.length - 1, hand[1] === 'sponge' ? 2 : 1); delete ranks[hand[i]]; hand[i] = 'urchin'; ranks.urchin = 1; }
    if (boss) boss.buffs.forEach(give);
    const open = level < 6 ? 2 : 3;                              // storm charms only turn up later
    for (let i = boss ? 2 : 0; i < want; i++) {
      const left = l => l.filter(k => suits(s, 1, k, hand, mods) && CHARMS[k].tier <= open && (mods[k] || 0) < CHARMS[k].max), mine = left(deck.buffs), rest = left(Object.keys(CHARMS)).filter(k => !['patch', 'crew', 'tight'].includes(k));
      if (mine.length + rest.length) give(any(s, mine.length && (i < 3 || !rest.length) ? mine : rest));
    }
    for (let i = 0; i < Math.floor((level - 2) / 2); i++) { const l = hand.filter(k => ranks[k] < RANKS); if (l.length) ranks[any(s, l)]++; }
    const twist = !boss && level > 1 && S.rnd(s) < 0.65 ? any(s, S.twistsFor(s.run.beach).filter(t => !last || t.id !== last.twist)).id : null;
    return { prize: hard ? any(s, Object.keys(PRIZES).filter(k => k !== 'mend' || s.run.hp < s.run.max * 0.75)) : null, name: boss ? boss.name : handle(() => S.rnd(s)), boss: boss && boss.kind, style: deck.word, face: boss ? 'b' + boss.kind : deck.face, hand, ranks, mods, twist,
      hp: Math.round((250 + level * 42) * (boss && level > 8 ? 1.2 : hard ? 1.2 : 1) * (mods.golden ? 0.75 : 1)), mult: +Math.min(2.2, 0.5 + level * 0.05 + (hard ? 0.06 : 0)).toFixed(2), grit: boost(level + (s.run.heat || 0) * 0.25),
      think: +(2 - skill * 1.45).toFixed(2), smart: +skill.toFixed(2), greed: deck.greed };
  }
  /* A castle from a bottle takes the tougher opponent's place. It keeps its creatures and charms as far as this level allows, so it is a fair fight at any height. */
  const FROM_LEVEL = 3;
  function uncork(s, foe, b) {
    const level = s.run.level, best = b.hand.slice().sort((x, y) => b.ranks[y] - b.ranks[x] || U[x].cost - U[y].cost), hand = best.slice(0, Math.max(2, foe.hand.length)).sort((x, y) => U[x].cost - U[y].cost), ranks = Object.fromEntries(hand.map(k => [k, 1])), mods = {};
    let up = Object.values(foe.ranks).reduce((a, r) => a + r - 1, 0); for (let go = true; up > 0 && go;) { go = false; for (const k of best) if (up > 0 && ranks[k] < b.ranks[k]) { ranks[k]++; up--; go = true; } }
    let room = Object.values(foe.mods).reduce((a, n) => a + n, 0); const list = Object.keys(b.mods).filter(k => k !== 'patch' && (level > 5 || CHARMS[k].tier < 3)).sort((x, y) => CHARMS[y].tier - CHARMS[x].tier || CHARM_KEYS.indexOf(x) - CHARM_KEYS.indexOf(y));
    for (let go = true; room > 0 && go;) { go = false; for (const k of list) if (room > 0 && (mods[k] || 0) < b.mods[k]) { mods[k] = (mods[k] || 0) + 1; room--; go = true; } }
    return Object.assign(foe, { name: b.name, bottle: { levels: b.levels, captain: b.captain, own: !!b.own, friend: !!b.friend }, style: 'Castle in a bottle', face: best[0], hand, ranks, hp: Math.round(foe.hp / (foe.mods.golden ? 0.75 : 1) * (mods.golden ? 0.75 : 1)), mods, greed: 0.35 });
  }
  /* Clears the sand and puts both sides back at their castles. The run itself carries on. */
  function setup(s) {
    const r = s.run, f = r.foe, twist = S.TWISTS.find(t => t.id === f.twist), rules = Object.assign({ king: 4 }, S.beachOf(r.beach).rules, twist && twist.rules);
    if (mutant(s, 'tide')) { rules.low = Math.min(rules.low || 99, 15); rules.first = Math.min(rules.first || 99, 16); }
    if (has(s, 0, 'flood') || has(s, 1, 'flood')) rules.low = rules.first = 12;
    delete s.boss; Object.assign(s, S.create(s.rng, { rules, boss: f.boss, mult1: f.mult }));
    const [p, q] = s.sides; r.mods[1] = f.mods; r.ranks[1] = f.ranks;
    p.shells = q.shells = Math.max(p.shells, 85); deck(s, p); p.tier = r.tier; p.hp = r.hp; p.max = r.max; q.hand = f.hand.slice(); q.tier = Math.min(3, Math.floor(r.level / 3)); q.hp = q.max = Math.round(f.hp * (r.guide && FIRST[r.level - 1] || 1));
    if (r.fate) r.fate[1] = 0; r.chest = false; r.guard = r.level < RALLY_FROM ? null : [p.hp - p.max / 3, q.hp - q.max / 3]; r.sent = [0, 0]; r.cannon = [8, 8]; r.gulls = [0, 1].map(() => ({ wait: 9, hover: 0, x: 0, y: 0, to: 0 }));
  }
  /* Five cards show at a time. In a bigger deck, a card that was just sent goes to the back of the line. */
  function deck(s, p) { const l = s.run.hand.slice(); if (l.length > HAND) for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(S.rnd(s) * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } p.hand = l.slice(0, HAND); p.line = l.slice(HAND); }
  /* Runs saved by an older version lack whatever was added since. */
  function adopt(s) {
    const r = s.run, [p, q] = s.sides; r.beach = S.beachOf(r.beach).id; r.captain = r.captain || null; r.power = powerOf(s, 0); r.cash = r.cash || 0; r.cuts = r.cuts || 0; r.rivals = r.rivals || [r.foe]; r.path = r.path || 0;
    for (const x of s.sides) { x.bucket = x.bucket || 0; x.line = x.line || []; }
    if (r.guard === undefined) r.guard = r.level < RALLY_FROM ? null : [p.hp - p.max / 3, q.hp - q.max / 3];
  }
  /* Between bosses there are two opponents to choose from: the second is tougher and pays a prize. */
  function path(s, i) { const r = s.run; if (r.phase !== 'vs' || !r.rivals[i]) return false; r.path = i; r.foe = r.rivals[i]; setup(s); return true; }
  /* Going without the mid-fight charm pays a few sand dollars, so holding back a win just to buy one is not the obvious thing to do. */
  const saved = s => (shows(s, 'chest') && !s.run.chest ? PAY.thrift : 0);
  /* The run is won the moment the queen's castle falls. */
  const crowned = s => !s.run.daily && !!s.over && s.over.winner === 0 && s.run.level === CROWN;
  /* A guided first run forgives one lost fight: the same opponent again, with a mended castle. */
  const canRetry = s => !!s.over && s.over.winner === 1 && !!s.run.guide && !s.run.again;
  function retry(s) { if (!canRetry(s)) return false; const r = s.run; r.again = true; r.time += s.t; r.max = s.sides[0].max; r.hp = r.max; r.picks = []; r.offer = null; setup(s); r.phase = 'vs'; return true; }
  /* Call once a level is won and its castle has finished falling. */
  function advance(s, bottles) {
    const r = s.run; if (!s.over || s.over.winner !== 0 || swept(s)) return false; const p = s.sides[0], boss = r.foe.boss, prize = r.foe.prize;
    r.time += s.t; r.max = p.max; r.cash += (boss ? PAY.boss : prize ? PAY.tough : PAY.win) + saved(s); if (r.captain === 'pip') r.rerolls++;
    if (boss) { r.max += 80; r.tier = Math.min(3, r.tier + 1); r.rerolls++; } r.hp = Math.min(r.max, Math.round(Math.max(1, p.hp) + r.max * (boss ? 0.6 : prize === 'mend' ? 0.85 : 0.35) * (mutant(s, 'masons') ? 0.5 : 1)));
    if (r.fate) r.fate[0] = Math.floor(r.fate[0] / 2);
    r.level++; r.stock = null; r.stall = prize === 'stall' || r.level % STALL_EVERY === STALL_AT; r.foe = r.daily ? r.foes[r.level - DAY.from] : opponent(s, r.level); if (r.daily) s.rng = dayDice(s, 'fight').rng; r.rivals = r.daily || r.foe.boss || !shows(s, 'paths') ? [r.foe] : [r.foe, opponent(s, r.level, r.foe)];
    // a friend's bottle always washes up at the next chance; others about every second level, and never twice in one run
    const seen = r.met || (r.met = []), sea = (bottles || []).filter(b => !seen.includes(pack(b))), mail = sea.filter(b => b.friend); if (r.rivals.length > 1 && r.level >= FROM_LEVEL && sea.length && (mail.length || S.rnd(s) < 0.55)) { const b = any(s, mail.length ? mail : sea); seen.push(pack(b)); uncork(s, r.rivals[1], b); }
    r.path = 0; r.picks = ['unit', boss ? 'storm' : 'charm']; if (prize === 'storm' || prize === 'unit') r.picks.push(prize); setup(s); deal(s); return true;
  }
  function ready(s) {
    if (s.run.phase !== 'vs') return false; s.run.phase = 'fight';
    if (s.run.captain === 'shelly') { const u = S.add(s, 0, 'turtle', S.LANE.cx, S.frontY(0) - 8); outfit(s, u); }
    if (mutant(s, 'early')) s.run.foe.hand.slice(-2).forEach((k, i) => onSend(s, S.add(s, 1, k, S.LANE.cx + (i ? 16 : -16), S.frontY(1) + 26)));
    return true;
  }
  /* ---------- picks ---------- */
  function deal(s) {
    const r = s.run, mid = r.chest === 'open'; const size = mutant(s, 'slim') ? 2 : 3; let cards = [], tier = 0, kind = 'unit';
    for (; r.picks.length && !cards.length; cards.length || r.picks.shift()) {
      kind = r.picks[0];
      if (r.daily) { // the same cards in the same order for everyone, less the ones that cannot be taken
        const g = dayDice(s, `${mid ? 'chest' : kind + r.picks.length}/${r.swaps || 0}`); tier = kind === 'unit' ? 0 : kind === 'storm' ? 3 : S.rnd(g) < 0.28 + r.level * 0.02 ? 2 : 1;
        if (kind === 'unit') cards = mixed(g, ['nipper', ...all]).filter(k => (r.hand.includes(k) ? r.ranks[0][k] < RANKS : r.hand.length < DECK && !barred(s, k))).slice(0, size);
        else for (let t = tier; cards.length < size && t > 0; t--) cards.push(...mixed(g, Object.keys(CHARMS).filter(k => CHARMS[k].tier === t)).filter(k => free(s, k)).slice(0, size - cards.length));
      } else if (kind === 'unit') {
        const own = r.level === 1 && r.hand.length < 2 ? [] : r.hand.filter(k => r.ranks[0][k] < RANKS), fresh = r.hand.length < DECK ? all.filter(k => !r.hand.includes(k) && !barred(s, k) && (r.level > 1 || (k !== 'star' && U[k].cost < 100))) : [];
        while (cards.length < size && own.length + fresh.length) { const list = fresh.length && (!own.length || S.rnd(s) < 0.65) ? fresh : own; cards.push(list.splice(Math.floor(S.rnd(s) * list.length), 1)[0]); }
      } else {
        tier = kind === 'storm' ? 3 : S.rnd(s) < 0.28 + r.level * 0.02 ? 2 : 1;
        for (let t = tier; cards.length < size && t > 0;) { const l = Object.keys(CHARMS).filter(k => CHARMS[k].tier === t && free(s, k) && !cards.includes(k)); if (l.length) cards.push(any(s, l)); else t--; }
      }
    }
    if (!cards.length && r.stall && !mid) { r.offer = null; r.phase = 'stall'; if (!r.stock) stock(s); } else if (cards.length) { r.phase = 'pick'; r.offer = { kind: kind === 'unit' ? 'unit' : 'charm', tier, cards }; } else { r.offer = null; r.phase = mid ? 'fight' : 'vs'; if (mid) r.chest = true; }
  }
  const free = (s, k) => has(s, 0, k) < CHARMS[k].max && suits(s, 0, k, s.run.hand, s.run.mods[0]) && !(k === 'buddy' && s.run.captain === 'shelly');
  function reroll(s) { const r = s.run; if (r.phase !== 'pick' || r.rerolls < 1) return false; r.rerolls--; if (r.daily) r.swaps = (r.swaps || 0) + 1; deal(s); return true; }
  function choose(s, i) {
    const r = s.run, p = s.sides[0]; if (r.phase !== 'pick') return false; const k = r.offer.cards[i]; if (!k) return false;
    if (r.offer.kind === 'unit') gainUnit(s, k); else gainCharm(s, k);
    r.picks.shift(); r.swaps = 0; deal(s); s.ev.push({ k: 'chosen', what: k }); return true;
  }
  /* A small deck can be a plan, so a creature may be turned down for a few sand dollars. */
  const canSkip = s => s.run.phase === 'pick' && s.run.offer.kind === 'unit' && s.run.hand.length > 1;
  function skip(s) { if (!canSkip(s)) return false; s.run.cash += PAY.skip; s.run.picks.shift(); s.run.swaps = 0; deal(s); return true; }
  /* Every creature in the deck also shores up the castle, so a big deck is worth something too. */
  function brace(s, n) { const r = s.run, p = s.sides[0]; r.max = p.max += n; r.hp = p.hp = Math.max(1, Math.min(p.max, p.hp + n)); }
  function gainUnit(s, k) { const r = s.run; if (r.hand.includes(k)) r.ranks[0][k]++; else { r.hand.push(k); r.ranks[0][k] = 1; brace(s, BRACE); } deck(s, s.sides[0]); for (const u of s.units) if (u.side === 0) outfit(s, u); }
  function gainCharm(s, k) {
    const r = s.run, p = s.sides[0], m = r.mods[0];
    m[k] = (m[k] || 0) + 1;
    if (k === 'patch') { p.max += 40; p.hp = Math.min(p.max, p.hp + 220); }
    if (k === 'golden') { p.max = Math.round(p.max * 0.75); p.hp = Math.min(p.hp, p.max); }
    if (k === 'flood') { s.rules.low = 12; if (s.tide.phase === 'low') s.tide.left = Math.min(s.tide.left, 12); }
    r.hp = p.hp; r.max = p.max;
    for (const u of s.units) if (u.side === 0) outfit(s, u);
  }
  /* ---------- the beach stall ---------- */
  function stock(s) {
    const r = s.run, g = r.daily ? dayDice(s, 'stall') : s, order = l => (r.daily ? mixed(g, l) : l), take = l => (r.daily ? l.shift() : l.splice(Math.floor(S.rnd(s) * l.length), 1)[0]), cards = [], fresh = order(all).filter(k => !r.hand.includes(k) && !barred(s, k)), own = (r.daily ? order(['nipper', ...all]) : r.hand).filter(k => r.hand.includes(k)).filter(k => r.ranks[0][k] < RANKS);
    for (let i = 0; i < 2 && fresh.length && r.hand.length < DECK; i++) cards.push({ kind: 'unit', id: take(fresh), price: PRICE.unit });
    if (own.length) { const id = take(own); cards.push({ kind: 'unit', id, price: U[id].cost > 100 ? PRICE.bigRank : PRICE.rank }); }
    const tier = S.rnd(g) < 0.25 ? 3 : S.rnd(g) < 0.6 ? 2 : 1, half = r.daily ? [] : Object.values(FUSIONS).flatMap(f => (f.parts.some(k => has(s, 0, k)) ? f.parts : [])).filter(k => free(s, k) && !has(s, 0, k)), l = half.length && S.rnd(s) < 0.5 ? half : order(Object.keys(CHARMS)).filter(k => CHARMS[k].tier === tier && k !== 'patch' && free(s, k));
    if (l.length) { const id = r.daily ? l[0] : any(s, l); cards.push({ kind: 'charm', id, price: PRICE.charm[CHARMS[id].tier] }); }
    cards.push({ kind: 'mend', id: 'mend', price: PRICE.mend }); r.stock = cards;
  }
  const canBuy = (s, i) => { const r = s.run, c = r.phase === 'stall' && r.stock[i]; return !!c && !c.sold && r.cash >= c.price && !(c.kind === 'mend' && r.hp >= r.max) && !(c.kind === 'unit' && !r.hand.includes(c.id) && r.hand.length >= DECK) && !(c.kind === 'unit' && r.ranks[0][c.id] >= RANKS); };
  function buy(s, i) {
    if (!canBuy(s, i)) return false; const r = s.run, p = s.sides[0], c = r.stock[i]; r.cash -= c.price; c.sold = true;
    if (c.kind === 'unit') gainUnit(s, c.id); else if (c.kind === 'charm') gainCharm(s, c.id); else { r.hp = p.hp = Math.min(r.max, Math.round(r.hp + r.max * 0.35)); }
    return true;
  }
  /* Letting a card go costs a little more each time, and its ranks go with it. */
  const cutCost = s => 2 + s.run.cuts * 2, canCut = s => s.run.phase === 'stall' && s.run.hand.length > 2 && s.run.cash >= cutCost(s);
  function cut(s, k) { const r = s.run; if (!canCut(s) || !r.hand.includes(k)) return false; r.cash -= cutCost(s); r.cuts++; r.hand.splice(r.hand.indexOf(k), 1); delete r.ranks[0][k]; brace(s, -BRACE); deck(s, s.sides[0]); return true; }
  function leave(s) { const r = s.run; if (r.phase !== 'stall') return false; r.stall = false; r.stock = null; setup(s); r.phase = 'vs'; return true; }
  /* Once a level, shells can buy a charm in the middle of the fight. */
  /* The price climbs with the level and with every charm bought before, so buying one is a choice and not a habit. */
  const chestCost = s => 50 + s.run.level * 10 + (s.run.bought || 0) * 30;
  const canChest = s => shows(s, 'chest') && !s.over && s.run.phase === 'fight' && !s.run.chest && s.sides[0].shells >= chestCost(s);
  function chest(s) { if (!canChest(s)) return false; s.sides[0].shells -= chestCost(s); s.run.bought = (s.run.bought || 0) + 1; s.run.chest = 'open'; s.run.picks = ['charm']; deal(s); return true; }

  /* ---------- what a creature is worth right now ---------- */
  function outfit(s, u) {
    if (u.type === 'breakwater') return; const i = u.side, old = u.hp / u.max, rank = (s.run.ranks[i][u.type] || 1) - 1, n = id => has(s, i, id), grit = i ? s.run.foe.grit : 1;
    let hp = grit * (1 + rank * 0.4 + n('shells') * 0.18), pw = grit * (1 + rank * 0.3 + n('claws') * 0.18), sp = 1 + n('feet') * 0.15;
    if (n('crew')) { const c = 1 + 0.05 * (i ? s.sides[1] : s.run).hand.length; hp *= c; pw *= c; }
    if (n('legs') && U[u.type].tide === 'swept') hp *= 1.15; if (n('glass')) { pw *= 1.5; hp *= 0.75; } if (n('giants')) { hp *= 1.5; pw *= 1.3; } if (u.giant) { hp *= 2.4; pw *= 1.9; sp *= 0.85; } if (u.fate) { hp *= 1 + u.fate * 0.28; pw *= 1 + u.fate * 0.13; }
    u.max = Math.round(U[u.type].hp * hp); u.hp = Math.min(u.max, old * u.max); u.pw = pw; u.sp = sp; u.rt = 1 - n('feet') * 0.09; u.big = u.giant ? 1.5 : n('giants') ? 1.25 : 1;
    if (u.fate) u.big = +Math.min(2.6, u.big * (1 + u.fate * 0.1)).toFixed(2);
  }
  /* ---------- the Crab of Destiny ----------
     u.fate is its size, from 2 to 12. One at a time: when it falls, the next one sent starts small again. */
  const SMALL = 2, GRAND = 12;
  const fates = s => s.run.fate || (s.run.fate = [0, 0]);
  function anoint(s, u) { const i = u.side; if (!has(s, i, 'destiny') || u.type !== heir(s, i) || s.units.some(e => e.side === i && e.fate)) return; u.fate = Math.max(SMALL, fates(s)[i]); fates(s)[i] = u.fate; s.ev.push({ k: 'chosen1', x: u.x, y: u.y, side: i }); }
  function swell(s, x, y, side) { const u = s.units.find(e => e.side === side && e.fate && e.hp > 0); if (!u || u.fate >= GRAND || Math.hypot(u.x - x, u.y - y) > 46) return; u.fate++; fates(s)[side] = u.fate; const was = u.max; outfit(s, u); u.hp = Math.min(u.max, u.hp + was * 0.06); s.ev.push({ k: 'bigger', x: u.x, y: u.y, side }); }
  function onSend(s, u, paid) {
    const i = u.side, p = s.sides[i], royal = fused(s, i, 'royal'); anoint(s, u); if (has(s, i, 'king') && ++s.run.sent[i] % (royal ? 3 : 4) === 0) u.giant = true; outfit(s, u);
    if (p.line && p.line.length && p.hand.includes(u.type)) { p.hand[p.hand.indexOf(u.type)] = p.line.shift(); p.line.push(u.type); }
    if (tight(s, i)) p.cds[u.type] *= 0.75;
    if (royal && u.giant) for (const d of [-14, 14]) outfit(s, S.add(s, i, 'nipper', u.x + d, u.y + S.home(i) * 4));
    if (paid && has(s, i, 'pairs')) outfit(s, S.add(s, i, u.type, u.x > S.LANE.cx ? u.x - 12 : u.x + 12, u.y + S.home(i) * 5));
    if (has(s, i, 'buddy') && u.type === 'nipper') outfit(s, S.add(s, i, 'nipper', u.x > S.LANE.cx ? u.x - 14 : u.x + 14, u.y + S.home(i) * 4));
  }
  const tight = (s, i) => has(s, i, 'tight') && (i ? s.sides[1] : s.run).hand.length < 5;
  /* Ranks cost nothing extra to send, except for Nippers: at 20 shells apiece, a crowd of raised ones ran over everything. */
  const NIP = 0.2, costMult = (s, i, type) => (type === 'nipper' ? 1 + NIP * ((s.run.ranks[i].nipper || 1) - 1) : 1) * Math.pow(0.9, has(s, i, 'sale')) * (tight(s, i) ? 0.85 : 1) * (has(s, i, 'giants') ? 1.15 : 1) * (has(s, i, 'pairs') ? 1.8 : 1);
  const income = (s, i) => (S.INCOME.base + S.INCOME.tier * s.sides[i].tier + has(s, i, 'magnet')) * (has(s, i, 'golden') ? 1.7 : 1) * (led(s, i, 'mo') ? 2 / 3 : 1) * PACE;
  const lootMult = (s, i) => (led(s, i, 'mo') ? 3 : 1), noWall = (s, i) => led(s, i, 'bea'), spare = (s, i) => (led(s, i, 'bea') ? S.rest(s, i) : 0);
  const bucket = (s, i) => ({ dmg: (1 + s.run.level * 0.06) * (1 + has(s, i, 'pail') * 0.35) * (has(s, i, 'ice') ? 1.5 : 1), r: 1 + has(s, i, 'pail') * 0.18, cd: (has(s, i, 'brigade') ? 0.5 : 1) * (i && mutant(s, 'pails') ? 0.5 : 1), chill: has(s, i, 'ice') ? 4 : 0, wake: has(s, i, 'shower') ? 5 : 0, heal: fused(s, i, 'spa'), freeze: fused(s, i, 'flash'), storm: fused(s, i, 'storm') });
  const tideOf = (s, u) => { const t = U[u.type].tide; return s.tide.called && !u.side ? 'swims' : t !== 'swept' ? t : has(s, u.side, 'legs') ? 'swims' : has(s, u.side, 'flood') || (u.side && mutant(s, 'tide')) ? 'holds' : t; };

  function rally(s, i) {
    const cheap = s.sides[i].hand.filter(k => U[k].cost <= 80); s.run.guard[i] = null;
    for (const x of [-18, 0, 18]) onSend(s, S.add(s, i, cheap.length ? any(s, cheap) : 'nipper', S.LANE.cx + x, S.frontY(i) - S.home(i) * 8));
    s.ev.push({ k: 'rally', side: i, y: S.frontY(i) });
  }
  /* ---------- charms that act by themselves ---------- */
  function step(s) {
    const r = s.run;
    for (const i of [0, 1]) {
      if (r.guard && r.guard[i] !== null && !s.over && s.sides[i].hp <= r.guard[i]) rally(s, i);
      if (has(s, i, 'cannon') && (r.cannon[i] -= DT) <= 0) {
        let foes = s.units.filter(u => u.side !== i && u.type !== 'breakwater'); r.cannon[i] = foes.length ? 8 : 1;
        for (let k = fused(s, i, 'salvo') ? 2 : 1, best, bn; k > 0 && foes.length; k--) {
          best = null; bn = 0; for (const a of foes) { const n = foes.filter(b => Math.hypot(a.x - b.x, a.y - b.y) < 26).length; if (n > bn) { bn = n; best = a; } }
          foes = foes.filter(b => Math.hypot(best.x - b.x, best.y - b.y) >= 26); s.shots.push({ kind: 'pebble', side: i, type: 'fiddler', dmg: 40 + r.level * 5, x: S.LANE.cx, y: S.frontY(i), sx: S.LANE.cx, sy: S.frontY(i) + S.home(i) * 6, tx: best.x, ty: best.y, to: best.id, k: 0, dur: 0.9 });
        }
      }
      if (!has(s, i, 'gull')) continue; const q = r.gulls[i];
      if (q.hover <= 0) { if ((q.wait -= DT) > 0) continue; const prey = s.units.filter(u => u.side !== i && !u.giant && !U[u.type].boss && u.type !== 'breakwater').sort((a, b) => Math.abs(a.y - S.frontY(i)) - Math.abs(b.y - S.frontY(i)) || a.id - b.id)[0]; if (!prey) { q.wait = 1; continue; } q.to = prey.id; q.x = prey.x; q.y = prey.y; q.hover = 1.5; s.ev.push({ k: 'gull' }); }
      else { const u = s.units.find(e => e.id === q.to); if (u) { q.x = u.x; q.y = u.y; } if ((q.hover -= DT) > 0) continue; q.wait = 14; if (u) { s.units.splice(s.units.indexOf(u), 1); s.sides[u.side].stats.lost++; if (!i) r.kills++; } s.ev.push({ k: 'snatch', x: q.x, y: q.y, type: u && u.type, side: 1 - i }); }
    }
  }
  /* How hard a side hits while its castle crumbles. */
  const nerve = (s, i) => (has(s, i, 'brink') ? 1 + 0.8 * (1 - Math.max(0, s.sides[i].hp) / s.sides[i].max) : 1);
  /* A bite or punch by u has just felled someone. */
  function onFell(s, u) { if (u.type === 'mantis' && has(s, u.side, 'combo')) u.cd = 0.3; if (u.type === 'decor' && has(s, u.side, 'vanish')) { u.seen = 0; u.hp = Math.min(u.max, u.hp + u.max * 0.4); } }
  /* A Boxer Crab's target, already shoved, crashes into whoever is around it. */
  function crash(s, u, e, dmg) {
    const far = fused(s, u.side, 'strike'); if (!has(s, u.side, 'bowl')) return; let n = 0;
    for (const o of s.units) if (o !== e && o.side === e.side && o.type !== 'breakwater' && Math.hypot(o.x - e.x, o.y - e.y) < (far ? 30 : 20)) { o.hp -= dmg * 0.6; o.hurt = 0.14; n++; const lim = S.frontY(o.side) - S.home(o.side) * 2, h = S.home(o.side); o.y += h * 5; if ((o.y - lim) * h > 0) o.y = lim; s.ev.push({ k: 'hit', x: o.x, y: o.y, type: 'boxer' }); }
    if (n) { e.hp -= dmg * 0.4; e.hurt = 0.14; }
  }
  const knock = (s, i) => (fused(s, i, 'strike') ? 2 : 1);
  /* A Bare Hermit on a shell moves in. True when the shell is taken. */
  function moveIn(s, u) { if (u.type !== 'bare' || !has(s, u.side, 'home')) return false; u.type = 'hermit'; if (fused(s, u.side, 'manor')) u.giant = true; outfit(s, u); u.hp = u.max; s.ev.push({ k: 'house', x: u.x, y: u.y, side: u.side }); return true; }
  /* What a Breakwater does with a lookout on top. */
  function lookout(s, b) {
    if (!has(s, b.side, 'nest') || b.cd > 0) return; let best = null, bd = 58; for (const e of s.units) if (e.side !== b.side && e.type !== 'breakwater' && e.hp > 0 && !S.hidden(e)) { const k = Math.hypot(e.x - b.x, e.y - b.y); if (k < bd) { bd = k; best = e; } }
    if (!best) return; b.cd = fused(s, b.side, 'fort') ? 0.55 : 1.1; s.shots.push({ kind: 'drop', side: b.side, type: 'squirt', dmg: 12 + s.run.level * 2, x: b.x, y: b.y - 8, sx: b.x, sy: b.y - 8, tx: best.x, ty: best.y, to: best.id, k: 0, dur: 0.4 });
  }
  const lasting = (s, i) => (fused(s, i, 'fort') ? 0.5 : 1);
  /* What a Sponge Crab may hold: enough to matter, never enough to clear the beach. */
  const soaked = (s, u, dmg) => { if (has(s, u.side, 'full')) u.held = Math.min(40 + s.run.level * 8, (u.held || 0) + dmg); };
  const zap = (s, u, dmg) => { u.hp -= dmg; u.hurt = 0.14; s.ev.push({ k: 'zap', x: u.x, y: u.y }); };
  function onHigh(s) {
    if (s.tide.called) for (const u of s.units) if (u.side && u.type !== 'breakwater' && S.flooded(s, u.y)) { if (has(s, 0, 'ice')) u.chill = 4; if (fused(s, 0, 'storm')) { u.hp -= 24 + s.run.level * 4; u.hurt = 0.14; s.ev.push({ k: 'num', x: u.x, y: u.y, val: 24 + s.run.level * 4 }); } }
    for (const u of s.units) if (has(s, 1 - u.side, 'bolt') && u.type !== 'breakwater' && S.flooded(s, u.y)) { zap(s, u, 26 + s.run.level * 3 + u.max * 0.12); if (fused(s, 1 - u.side, 'flash')) u.froze = 3; } }
  function onPick(s, i, l) { const n = has(s, i, 'shock'); if (!n) return; const far = u => Math.hypot(u.x - l.x, u.y - l.y); for (const u of s.units.filter(u => u.side !== i && u.type !== 'breakwater' && far(u) < 90).sort((a, b) => far(a) - far(b) || a.id - b.id).slice(0, fused(s, i, 'chain') ? 3 : 1)) zap(s, u, (15 + s.run.level * 2) * n); }
  /* Returns true when the creature stays on the beach as something else. */
  function onDeath(s, u) {
    const r = s.run, i = u.side; if (u.type === 'breakwater') return false; if (i) r.kills++; swell(s, u.x, u.y, 1 - i);
    if (u.held > 8) { for (const e of s.units) if (e.side !== i && Math.hypot(e.x - u.x, e.y - u.y) < 30 + U[e.type].r * 0.5) { e.hp -= u.held; e.hurt = 0.14; } s.ev.push({ k: 'soak', x: u.x, y: u.y, side: i, n: 3, big: 1.2 }); u.held = 0; }
    if (u.fate > SMALL && fused(s, i, 'prophecy')) { u.fate = Math.max(SMALL, Math.floor(u.fate / 2)); fates(s)[i] = u.fate; outfit(s, u); u.hp = u.max; s.ev.push({ k: 'crack', x: u.x, y: u.y, side: i }); return true; }
    const n = has(s, i, 'gasp'); if (n) { for (const e of s.units) if (e.side !== i && Math.hypot(e.x - u.x, e.y - u.y) < 22 + U[e.type].r) { e.hp -= (13 + r.level * 2) * n; e.hurt = 0.14; } s.ev.push({ k: 'boom', x: u.x, y: u.y, type: 'urchin' }); }
    if (has(s, i, 'never') && u.type !== 'bare' && (S.rnd(s) < 0.5 || fused(s, i, 'endless'))) { u.giant = false; u.type = 'bare'; u.hp = u.max = 1; outfit(s, u); u.hp = u.max; s.ev.push({ k: 'crack', x: u.x, y: u.y, side: i }); return true; }
    if (u.fate) fates(s)[i] = 0; return false;
  }
  /* Levels first, then the quicker run. One number, so runs sort simply. */
  const beaten = s => s.run.level - castles(s) - (s.over && s.over.winner === 0 ? 0 : 1);
  /* A mutation is worth 15% more. */
  const score = s => Math.round(beaten(s) * (1 + (s.run.heat || 0) * 0.15) * 10000) + Math.max(0, 9999 - Math.floor(s.run.time + s.t));
  /* ---------- the powers other than the bucket ---------- */
  function act(s, i, id, x, y) {
    const n = has(s, i, 'pail'), storm = fused(s, i, 'storm'), ice = has(s, i, 'ice');
    if (id === 'ball') for (const [off, k] of storm ? [[0, 1], [-36, 0.6], [36, 0.6]] : [[0, 1]]) s.balls.push({ side: i, x: x + off, y: S.frontY(i) - S.home(i) * 6, dmg: 24 * k * bucket(s, i).dmg, r: 17 * (1 + n * 0.18), ice, freeze: fused(s, i, 'flash'), hit: [] });
    if (id === 'whistle') { for (const u of s.units) if (u.side === i && u.type !== 'breakwater') u.pep = (u.pep || 0) + 6 + n * 2;
      if (storm) { const cheap = s.sides[i].hand.filter(k => U[k].cost <= 80); for (const d of [-14, 14]) { const u = S.add(s, i, cheap.length ? any(s, cheap) : 'nipper', S.LANE.cx + d, S.frontY(i) - S.home(i) * 8); onSend(s, u); u.pep = 6; } } }
    if (id === 'snack') { const secs = (4 + n) * (storm ? 2 : 1); s.snacks.push({ side: i, x, y, left: secs, all: secs, r: 50 * (1 + n * 0.18), ice }); }
    if (id === 'moon') { const t = s.tide; t.called = 1; t.phase = 'rise'; t.left = S.TIDE.rise; t.reach = Math.min(S.TIDE.kingReach, Math.max(t.reach, 60) + n * 14); s.ev.push({ k: 'rise', king: false }); }
  }
  return { DAY, daily, swept, castles, crowned, canRetry, retry, saved, shows, tipOf: f => (DECKS.find(d => d.word === f.style) || {}).tip || '', POWERS, powerOf, act, heir, suits, nerve, onFell, crash, knock, moveIn, lookout, lasting, soaked, MUTATIONS, mutant, boost, DECK, BRACE, FUSIONS, CAPTAINS, PAY, adopt, fused, fusions, barred, skip, canSkip, canBuy, buy, canCut, cut, cutCost, leave, lootMult, noWall, spare, PRIZES, path, CHARMS, TIERS, DECKS, RANKS, HAND, has, create, opponent, advance, ready, choose, reroll, chest, canChest, chestCost, outfit, onSend, costMult, income, bucket, tideOf, step, onHigh, onPick, onDeath, score, beaten };
}

/* Is this a name our generator could have made? */
const madeUp = n => typeof n === 'string' && n.length <= 16 && NAME.test(n);
/* ---------- quick match players ----------
   Made-up handles and made-up habits. They are bots, and the game says so. */
const A = ['salty', 'tiny', 'grumpy', 'sleepy', 'turbo', 'soggy', 'lil', 'big', 'sandy', 'captain', 'sneaky', 'cosmic', 'crispy', 'lazy', 'mega', 'brave', 'wavy', 'dizzy', 'spicy', 'quiet'];
const B = ['crab', 'clam', 'gull', 'kelp', 'shrimp', 'otter', 'bucket', 'puffin', 'dune', 'barnacle', 'noodle', 'pebble', 'squid', 'walrus', 'seal', 'cockle', 'anchor', 'flounder', 'mango', 'pickle'];
const words = A.concat(B).join('|'), NAME = new RegExp(`^(${words})?[_.]?(${words})\\d{0,2}$`, 'i');
function handle(rand) {
  const p = l => l[Math.floor(rand() * l.length)], a = p(A), b = p(B), n = Math.floor(rand() * 99) + 1, cap = w => w[0].toUpperCase() + w.slice(1);
  return [() => a + b, () => `${a}_${b}`, () => cap(a) + cap(b), () => b + n, () => `${a}${b}${n}`, () => cap(b) + cap(p(B)), () => `${b}.${a}`][Math.floor(rand() * 7)]().slice(0, 16);
}
const STYLES = [
  { word: 'Rushes early', greed: 0.05, picks: ['runner', 'eel', 'oldclaw'], face: 'nipper' }, { word: 'Saves up for big creatures', greed: 0.75, picks: ['limpet', 'urchin', 'oldclaw'], face: 'oldclaw' },
  { word: 'Loves the water', greed: 0.45, picks: ['runner', 'eel', 'turtle'], face: 'eel' }, { word: 'Hides behind walls', greed: 0.5, picks: ['sponge', 'star', 'turtle'], face: 'sponge' },
  { word: 'Attacks from afar', greed: 0.5, picks: ['hermit', 'star', 'fiddler'], face: 'fiddler' }, { word: 'Never does the same thing twice', greed: 0.4, picks: [], face: 'star' }
];
/* level 0 to 1: most land in the middle, a few are easy and a few are sharp. */
function player(rand, avoid) {
  const level = Math.max(0, Math.min(1, (rand() + rand()) / 2 + (rand() - 0.5) * 0.3)); let name; do name = handle(rand); while (name === avoid);
  const st = STYLES[Math.floor(rand() * STYLES.length)];
  return { id: 'bot', name, style: st.word, face: st.face, level, mult: +(0.68 + level * 0.46).toFixed(2), think: +(2 - level * 1.45).toFixed(2), smart: +Math.min(1, level * 1.15).toFixed(2), greed: st.greed, picks: st.picks };
}
root.Run = { CROWN, POWERS, MUTATIONS, opens, bottle, pack, unpack, UNIT_KEYS, CHARM_KEYS, FUSIONS, CAPTAINS, PRIZES, CHARMS, TIERS, DECKS, make, handle, player, STYLES };
if (typeof module !== 'undefined') module.exports = root.Run;
})(typeof window !== 'undefined' ? window : globalThis);
