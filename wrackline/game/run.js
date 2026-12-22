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
  drum:    { tier: 1, max: 3, pic: 'icon:drum',    name: 'Loud Drum',     text: 'Creatures are ready again 20% sooner.' },
  spout:   { tier: 1, max: 3, pic: 'icon:spout',   name: 'Strong Spout',  text: 'The castle sprays 10 harder and reaches further.' },
  pail:    { tier: 1, max: 3, pic: 'icon:mend',    name: 'Bigger Bucket', text: 'The bucket soaks a wider circle and hits 35% harder.' },
  buddy:   { tier: 2, max: 1, pic: 'unit:nipper',  name: 'Buddy System',  text: 'Every Nipper brings a free friend.' },
  twin:    { tier: 2, max: 1, pic: 'unit:squirt',  name: 'Double Spit',   text: 'Squirts and Fiddlers fire two shots at a time.' },
  thorns:  { tier: 2, max: 2, pic: 'unit:urchin',  name: 'Spiky Coats',   text: 'Anything that bites these creatures takes 6 damage back.' },
  sticky:  { tier: 2, max: 1, pic: 'icon:cork',    name: 'Sticky Sand',   text: 'Enemies are 30% slower on this side of the beach.' },
  legs:    { tier: 2, max: 1, pic: 'unit:eel',     name: 'Sea Legs',      text: 'Small creatures can swim. Water makes them faster and fiercer.' },
  leech:   { tier: 2, max: 1, pic: 'unit:limpet',  name: 'Hungry Barnacles', text: 'Creatures heal for a quarter of the damage they deal.' },
  shock:   { tier: 2, max: 2, pic: 'bit:shell1',   name: 'Shell Shock',   text: 'Every shell picked up zaps the nearest enemy.' },
  gasp:    { tier: 2, max: 2, pic: 'unit:bare',    name: 'Last Laugh',    text: 'Creatures burst when they fall and hurt enemies around them.' },
  barrel:  { tier: 2, max: 1, pic: 'icon:castle',  name: 'Double Barrel', text: 'The castle sprays two enemies at once.' },
  glass:   { tier: 2, max: 1, pic: 'unit:oldclaw', name: 'Glass Claws',   text: 'Hit 50% harder, with 25% less health.' },
  brigade: { tier: 2, max: 1, pic: 'icon:mend',    name: 'Bucket Brigade', text: 'The bucket is ready again in half the time.' },
  ice:     { tier: 3, max: 1, pic: 'bit:drop',     name: 'Ice Bucket',    text: 'Whoever the bucket soaks crawls for 4 seconds, and it hits 50% harder.' },
  king:    { tier: 3, max: 1, pic: 'icon:crown',   name: 'Crab King',     text: 'Every fourth creature sent is a giant.' },
  never:   { tier: 3, max: 1, pic: 'unit:hermit',  name: 'Never Say Die', text: 'Half of the fallen come back as Bare Hermits.' },
  bolt:    { tier: 3, max: 1, pic: 'icon:wave',    name: 'Lightning Tide', text: 'High water shocks every enemy standing in it.' },
  cannon:  { tier: 3, max: 1, pic: 'bit:pebble',   name: 'Pebble Cannon', text: 'The castle bombs the biggest crowd every 8 seconds.' },
  flood:   { tier: 3, max: 1, pic: 'unit:turtle',  name: 'Flood Party',   text: 'Tides come twice as often. No creature here gets swept, and all hit 30% harder in water.' },
  golden:  { tier: 3, max: 1, pic: 'bit:pearl',    name: 'Golden Beach',  text: 'Earn 70% more shells, but the castle loses a quarter of its strength.' },
  giants:  { tier: 3, max: 1, pic: 'unit:turtle',  name: 'Big Friends',   text: 'Huge creatures: 50% more health, 30% more damage, 15% dearer.' },
  gull:    { tier: 3, max: 1, pic: 'unit:gull',    name: 'Tame Gull',     text: 'A gull carries off an enemy every 9 seconds. Giants are too heavy.' }
};
const TIERS = ['', 'Shell charm', 'Pearl charm', 'Storm charm'];
const HAND = 5, RANKS = 3, BOSS_EVERY = 4;
/* Opponents' decks. Each draws its creatures from one of these, cheapest first, so it plays its own way. */
const DECKS = [
  { word: 'Crab crowd',     face: 'nipper',  cards: ['nipper', 'squirt', 'sponge', 'runner', 'oldclaw'],  buffs: ['buddy', 'claws', 'sale', 'drum', 'never'], greed: 0.1 },
  { word: 'Spitters',       face: 'squirt',  cards: ['squirt', 'limpet', 'star', 'fiddler', 'hermit'],    buffs: ['twin', 'claws', 'drum', 'spout', 'cannon'], greed: 0.5 },
  { word: 'Fast feet',      face: 'runner',  cards: ['runner', 'nipper', 'eel', 'squirt', 'oldclaw'],     buffs: ['feet', 'magnet', 'glass', 'legs', 'golden'], greed: 0.1 },
  { word: 'Shell wall',     face: 'limpet',  cards: ['hermit', 'sponge', 'squirt', 'limpet', 'turtle'],     buffs: ['shells', 'sticky', 'thorns', 'leech', 'giants'], greed: 0.5 },
  { word: 'Deep water',     face: 'eel',     cards: ['nipper', 'eel', 'squirt', 'turtle', 'fiddler'],     buffs: ['legs', 'feet', 'shells', 'bolt', 'flood'], greed: 0.4 },
  { word: 'Spike club',     face: 'urchin',  cards: ['hermit', 'urchin', 'star', 'limpet', 'oldclaw'],    buffs: ['thorns', 'gasp', 'shells', 'spout', 'king'], greed: 0.5 },
  { word: 'Big and slow',   face: 'turtle',  cards: ['limpet', 'squirt', 'turtle', 'oldclaw', 'star'],    buffs: ['shells', 'leech', 'barrel', 'king', 'giants'], greed: 0.7 }
];
const BOSSES = [
  { kind: 'mudge', name: 'Mudge',         deck: 3, buffs: ['shells'] },
  { kind: 'brack', name: 'Captain Brack', deck: 1, buffs: ['claws', 'barrel'] },
  { kind: 'gale',  name: 'Auntie Gale',   deck: 4, buffs: ['feet', 'drum'] }
];

/* What a tougher opponent pays when beaten. */
const PRIZES = { storm: 'a storm charm', unit: 'a second creature pick', mend: 'most of your castle mended' };
/* Runs are livelier than ordinary matches: both sides earn this much faster. */
const PACE = 1.25;
/* From this level on, a castle that loses a third of its health in a fight calls three free creatures, once. Works for both sides. */
const RALLY_FROM = 3;

function make(S) {
  const U = S.UNITS, DT = S.DT, all = S.GROW.flatMap(g => g.pick).concat('squirt');
  const has = (s, side, id) => (s.run ? s.run.mods[side][id] || 0 : 0);
  const any = (s, list) => list[Math.floor(S.rnd(s) * list.length)];

  function create(seed, beach) {
    const s = S.create(seed);
    s.run = { beach: S.beachOf(beach).id, level: 1, phase: 'pick', picks: ['unit', 'charm'], offer: null, rerolls: 2, chest: false, foe: null, mods: [{}, {}], ranks: [{ nipper: 1 }, {}], hand: ['nipper'], hp: 620, max: 620, tier: 0, time: 0, kills: 0, sent: [0, 0], cannon: [8, 8], gulls: [] };
    s.run.rivals = [opponent(s, 1)]; s.run.path = 0; s.run.foe = s.run.rivals[0]; setup(s); deal(s); return s;
  }
  /* ---------- the next opponent: a deck, some charms, a beach, and every fourth one a boss ---------- */
  function opponent(s, level, hard) {
    const boss = level % BOSS_EVERY === 0 ? BOSSES[(level / BOSS_EVERY - 1) % 3] : null, last = hard || s.run.foe;
    // grit steps up after the second boss: by then a good run has stacked enough charms to walk through anything milder
    const deck = boss ? DECKS[boss.deck] : any(s, DECKS.filter(d => !last || d.word !== last.style)), skill = Math.min(1, 0.15 + level / 11);
    const mods = {}, want = Math.floor(level / 2) + Math.floor(Math.max(0, level - 6) / 3) + (level > 4 && boss ? 1 : 0) + (hard ? 2 : 0), give = id => { mods[id] = (mods[id] || 0) + 1; };
    if (boss) boss.buffs.forEach(give);
    const open = level < 6 ? 2 : 3;                              // storm charms only turn up later
    for (let i = boss ? 2 : 0; i < want; i++) {
      const left = l => l.filter(k => CHARMS[k].tier <= open && (mods[k] || 0) < CHARMS[k].max), mine = left(deck.buffs), rest = left(Object.keys(CHARMS)).filter(k => k !== 'patch');
      if (mine.length + rest.length) give(any(s, mine.length && (i < 3 || !rest.length) ? mine : rest));
    }
    const hand = deck.cards.slice(0, Math.min(HAND, 2 + Math.floor(level / 3))), ranks = {}; hand.forEach(k => { ranks[k] = 1; });
    // word gets around: against someone who slings pebbles, most opponents bring a Sponge Crab
    if (level > 3 && s.run.hand.includes('fiddler') && !hand.includes('sponge') && S.rnd(s) < 0.75) { hand[1] = 'sponge'; delete ranks[deck.cards[1]]; ranks.sponge = 1; }
    for (let i = 0; i < Math.floor((level - 2) / 2); i++) { const l = hand.filter(k => ranks[k] < RANKS); if (l.length) ranks[any(s, l)]++; }
    const twist = !boss && level > 1 && S.rnd(s) < 0.65 ? any(s, S.twistsFor(s.run.beach).filter(t => !last || t.id !== last.twist)).id : null;
    return { prize: hard ? any(s, Object.keys(PRIZES)) : null, name: boss ? boss.name : handle(() => S.rnd(s)), boss: boss && boss.kind, style: deck.word, face: boss ? 'b' + boss.kind : deck.face, hand, ranks, mods, twist,
      hp: Math.round((250 + level * 42) * (boss && level > 8 ? 1.2 : hard ? 1.2 : 1) * (mods.golden ? 0.75 : 1)), mult: +Math.min(2.2, 0.5 + level * 0.05 + (hard ? 0.06 : 0)).toFixed(2), grit: +(1 + Math.pow(Math.max(0, level - 3), 1.6) * 0.03 + (level > 8 ? 0.3 + (level - 8) * 0.06 : 0)).toFixed(3),
      think: +(2 - skill * 1.45).toFixed(2), smart: +skill.toFixed(2), greed: deck.greed };
  }
  /* Clears the sand and puts both sides back at their castles. The run itself carries on. */
  function setup(s) {
    const r = s.run, f = r.foe, twist = S.TWISTS.find(t => t.id === f.twist), rules = Object.assign({ king: 4 }, S.beachOf(r.beach).rules, twist && twist.rules);
    if (has(s, 0, 'flood') || has(s, 1, 'flood')) rules.low = rules.first = 12;
    delete s.boss; Object.assign(s, S.create(s.rng, { rules, boss: f.boss, mult1: f.mult }));
    const [p, q] = s.sides; r.mods[1] = f.mods; r.ranks[1] = f.ranks;
    p.shells = q.shells = Math.max(p.shells, 85); p.hand = r.hand.slice(); p.tier = r.tier; p.hp = r.hp; p.max = r.max; q.hand = f.hand.slice(); q.tier = Math.min(3, Math.floor(r.level / 3)); q.hp = q.max = f.hp;
    r.chest = false; r.guard = r.level < RALLY_FROM ? null : [p.hp - p.max / 3, q.hp - q.max / 3]; r.sent = [0, 0]; r.cannon = [8, 8]; r.gulls = [0, 1].map(() => ({ wait: 9, hover: 0, x: 0, y: 0, to: 0 }));
  }
  /* Between bosses there are two opponents to choose from: the second is tougher and pays a prize. */
  function path(s, i) { const r = s.run; if (r.phase !== 'vs' || !r.rivals[i]) return false; r.path = i; r.foe = r.rivals[i]; setup(s); return true; }
  /* Call once a level is won and its castle has finished falling. */
  function advance(s) {
    const r = s.run; if (!s.over || s.over.winner !== 0) return false; const p = s.sides[0], boss = r.foe.boss, prize = r.foe.prize;
    r.time += s.t; r.max = p.max; if (boss) { r.max += 80; r.tier = Math.min(3, r.tier + 1); r.rerolls++; } r.hp = Math.min(r.max, Math.round(Math.max(1, p.hp) + r.max * (boss ? 0.6 : prize === 'mend' ? 0.85 : 0.35)));
    r.level++; r.foe = opponent(s, r.level); r.rivals = r.foe.boss ? [r.foe] : [r.foe, opponent(s, r.level, r.foe)]; r.path = 0; r.picks = ['unit', boss ? 'storm' : 'charm']; if (prize === 'storm' || prize === 'unit') r.picks.push(prize); setup(s); deal(s); return true;
  }
  const ready = s => { if (s.run.phase !== 'vs') return false; s.run.phase = 'fight'; return true; };
  /* ---------- picks ---------- */
  function deal(s) {
    const r = s.run, mid = r.chest === 'open'; let cards = [], tier = 0, kind = 'unit';
    for (; r.picks.length && !cards.length; cards.length || r.picks.shift()) {
      kind = r.picks[0];
      if (kind === 'unit') {
        const own = r.level === 1 && r.hand.length < 2 ? [] : r.hand.filter(k => r.ranks[0][k] < RANKS), fresh = r.hand.length < HAND ? all.filter(k => !r.hand.includes(k) && (r.level > 1 || (k !== 'star' && U[k].cost < 100))) : [];
        while (cards.length < 3 && own.length + fresh.length) { const list = fresh.length && (!own.length || S.rnd(s) < 0.65) ? fresh : own; cards.push(list.splice(Math.floor(S.rnd(s) * list.length), 1)[0]); }
      } else {
        tier = kind === 'storm' ? 3 : S.rnd(s) < 0.28 + r.level * 0.02 ? 2 : 1;
        for (let t = tier; cards.length < 3 && t > 0;) { const l = Object.keys(CHARMS).filter(k => CHARMS[k].tier === t && has(s, 0, k) < CHARMS[k].max && !cards.includes(k)); if (l.length) cards.push(any(s, l)); else t--; }
      }
    }
    if (cards.length) { r.phase = 'pick'; r.offer = { kind: kind === 'unit' ? 'unit' : 'charm', tier, cards }; } else { r.offer = null; r.phase = mid ? 'fight' : 'vs'; if (mid) r.chest = true; }
  }
  function reroll(s) { const r = s.run; if (r.phase !== 'pick' || r.rerolls < 1) return false; r.rerolls--; deal(s); return true; }
  function choose(s, i) {
    const r = s.run, p = s.sides[0]; if (r.phase !== 'pick') return false; const k = r.offer.cards[i], m = r.mods[0]; if (!k) return false;
    if (r.offer.kind === 'unit') { if (r.hand.includes(k)) r.ranks[0][k]++; else { r.hand.push(k); p.hand.push(k); r.ranks[0][k] = 1; } }
    else {
      m[k] = (m[k] || 0) + 1;
      if (k === 'patch') { p.max += 40; p.hp = Math.min(p.max, p.hp + 220); }
      if (k === 'golden') { p.max = Math.round(p.max * 0.75); p.hp = Math.min(p.hp, p.max); }
      if (k === 'flood') { s.rules.low = 12; if (s.tide.phase === 'low') s.tide.left = Math.min(s.tide.left, 12); }
      r.hp = p.hp; r.max = p.max;
    }
    for (const u of s.units) if (u.side === 0) outfit(s, u);
    r.picks.shift(); deal(s); s.ev.push({ k: 'chosen', what: k }); return true;
  }
  /* Once a level, shells can buy a charm in the middle of the fight. */
  const chestCost = s => 50 + s.run.level * 10;
  const canChest = s => !s.over && s.run.phase === 'fight' && !s.run.chest && s.sides[0].shells >= chestCost(s);
  function chest(s) { if (!canChest(s)) return false; s.sides[0].shells -= chestCost(s); s.run.chest = 'open'; s.run.picks = ['charm']; deal(s); return true; }

  /* ---------- what a creature is worth right now ---------- */
  function outfit(s, u) {
    if (u.type === 'breakwater') return; const i = u.side, old = u.hp / u.max, rank = (s.run.ranks[i][u.type] || 1) - 1, n = id => has(s, i, id), grit = i ? s.run.foe.grit : 1;
    let hp = grit * (1 + rank * 0.4 + n('shells') * 0.18), pw = grit * (1 + rank * 0.3 + n('claws') * 0.18), sp = 1 + n('feet') * 0.15;
    if (n('glass')) { pw *= 1.5; hp *= 0.75; } if (n('giants')) { hp *= 1.5; pw *= 1.3; } if (u.giant) { hp *= 2.4; pw *= 1.9; sp *= 0.85; }
    u.max = Math.round(U[u.type].hp * hp); u.hp = Math.min(u.max, old * u.max); u.pw = pw; u.sp = sp; u.rt = 1 - n('feet') * 0.09; u.big = u.giant ? 1.5 : n('giants') ? 1.25 : 1;
  }
  function onSend(s, u) {
    const i = u.side; if (has(s, i, 'king') && ++s.run.sent[i] % 4 === 0) u.giant = true; outfit(s, u);
    if (has(s, i, 'buddy') && u.type === 'nipper') outfit(s, S.add(s, i, 'nipper', u.x > S.LANE.cx ? u.x - 14 : u.x + 14, u.y + S.home(i) * 4));
  }
  const costMult = (s, i) => Math.pow(0.9, has(s, i, 'sale')) * (has(s, i, 'giants') ? 1.15 : 1);
  const income = (s, i) => (S.INCOME.base + S.INCOME.tier * s.sides[i].tier + has(s, i, 'magnet')) * (has(s, i, 'golden') ? 1.7 : 1) * PACE;
  const bucket = (s, i) => ({ dmg: (1 + s.run.level * 0.06) * (1 + has(s, i, 'pail') * 0.35) * (has(s, i, 'ice') ? 1.5 : 1), r: 1 + has(s, i, 'pail') * 0.18, cd: has(s, i, 'brigade') ? 0.5 : 1, chill: has(s, i, 'ice') ? 4 : 0 });
  const tideOf = (s, u) => { const t = U[u.type].tide; return t !== 'swept' ? t : has(s, u.side, 'legs') ? 'swims' : has(s, u.side, 'flood') ? 'holds' : t; };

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
        let best = null, bn = 0; const foes = s.units.filter(u => u.side !== i && u.type !== 'breakwater'); for (const a of foes) { const n = foes.filter(b => Math.hypot(a.x - b.x, a.y - b.y) < 26).length; if (n > bn) { bn = n; best = a; } }
        r.cannon[i] = best ? 8 : 1; if (best) s.shots.push({ kind: 'pebble', side: i, type: 'fiddler', dmg: 40 + r.level * 5, x: S.LANE.cx, y: S.frontY(i), sx: S.LANE.cx, sy: S.frontY(i) + S.home(i) * 6, tx: best.x, ty: best.y, to: best.id, k: 0, dur: 0.9 });
      }
      if (!has(s, i, 'gull')) continue; const q = r.gulls[i];
      if (q.hover <= 0) { if ((q.wait -= DT) > 0) continue; const prey = s.units.filter(u => u.side !== i && !u.giant && u.type !== 'breakwater').sort((a, b) => U[b.type].cost - U[a.type].cost || a.id - b.id)[0]; if (!prey) { q.wait = 1; continue; } q.to = prey.id; q.x = prey.x; q.y = prey.y; q.hover = 1.5; s.ev.push({ k: 'gull' }); }
      else { const u = s.units.find(e => e.id === q.to); if (u) { q.x = u.x; q.y = u.y; } if ((q.hover -= DT) > 0) continue; q.wait = 9; if (u) { s.units.splice(s.units.indexOf(u), 1); s.sides[u.side].stats.lost++; if (!i) r.kills++; } s.ev.push({ k: 'snatch', x: q.x, y: q.y, type: u && u.type, side: 1 - i }); }
    }
  }
  const zap = (s, u, dmg) => { u.hp -= dmg; u.hurt = 0.14; s.ev.push({ k: 'zap', x: u.x, y: u.y }); };
  function onHigh(s) { for (const u of s.units) if (has(s, 1 - u.side, 'bolt') && u.type !== 'breakwater' && S.flooded(s, u.y)) zap(s, u, 26 + s.run.level * 3 + u.max * 0.12); }
  function onPick(s, i, l) { const n = has(s, i, 'shock'); if (!n) return; let best = null, bd = 90; for (const u of s.units) if (u.side !== i && u.type !== 'breakwater') { const k = Math.hypot(u.x - l.x, u.y - l.y); if (k < bd) { bd = k; best = u; } } if (best) zap(s, best, (15 + s.run.level * 2) * n); }
  /* Returns true when the creature stays on the beach as something else. */
  function onDeath(s, u) {
    const r = s.run, i = u.side; if (u.type === 'breakwater') return false; if (i) r.kills++;
    const n = has(s, i, 'gasp'); if (n) { for (const e of s.units) if (e.side !== i && Math.hypot(e.x - u.x, e.y - u.y) < 22 + U[e.type].r) { e.hp -= (13 + r.level * 2) * n; e.hurt = 0.14; } s.ev.push({ k: 'boom', x: u.x, y: u.y, type: 'urchin' }); }
    if (has(s, i, 'never') && u.type !== 'bare' && S.rnd(s) < 0.5) { u.giant = false; u.type = 'bare'; u.hp = u.max = 1; outfit(s, u); u.hp = u.max; s.ev.push({ k: 'crack', x: u.x, y: u.y, side: i }); return true; }
    return false;
  }
  /* Levels first, then the quicker run. One number, so runs sort simply. */
  const beaten = s => s.run.level - (s.over && s.over.winner === 0 ? 0 : 1);
  const score = s => beaten(s) * 10000 + Math.max(0, 9999 - Math.floor(s.run.time + s.t));
  return { PRIZES, path, CHARMS, TIERS, DECKS, RANKS, HAND, has, create, opponent, advance, ready, choose, reroll, chest, canChest, chestCost, outfit, onSend, costMult, income, bucket, tideOf, step, onHigh, onPick, onDeath, score, beaten };
}

/* ---------- quick match players ----------
   Made-up handles and made-up habits. They are bots, and the game says so. */
const A = ['salty', 'tiny', 'grumpy', 'sleepy', 'turbo', 'soggy', 'lil', 'big', 'sandy', 'captain', 'sneaky', 'cosmic', 'crispy', 'lazy', 'mega', 'brave', 'wavy', 'dizzy', 'spicy', 'quiet'];
const B = ['crab', 'clam', 'gull', 'kelp', 'shrimp', 'otter', 'bucket', 'puffin', 'dune', 'barnacle', 'noodle', 'pebble', 'squid', 'walrus', 'seal', 'cockle', 'anchor', 'flounder', 'mango', 'pickle'];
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
root.Run = { PRIZES, CHARMS, TIERS, DECKS, make, handle, player, STYLES };
if (typeof module !== 'undefined') module.exports = root.Run;
})(typeof window !== 'undefined' ? window : globalThis);
