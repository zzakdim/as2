// Game data: units, warbands (barracks), enemies, powers and the campaign.
// Pure data. Balance numbers live here.
(function (root) {
'use strict';

// Attack library (from the battle test). Local sprite units; forward is -x; positive weapon angle = pulled back.
// Each track is [time 0..1, value] keys; hits are the frames that deal damage.
const ATK = {
 thrust:{dur:0.8,hits:[0.45],len:100,smear:[{k:'thrust',t0:0.4,t1:0.58}],
  wa:[[0,0],[0.2,-1.3],[0.8,-1.3],[1,0]],wx:[[0,0],[0.2,4],[0.36,12],[0.45,-22],[0.6,-17],[0.85,0]],
  lean:[[0,0],[0.36,0.1],[0.45,-0.14],[0.7,-0.05],[1,0]],bx:[[0,0],[0.36,3],[0.45,-8],[0.8,0]],sy:[[0,1],[0.36,1.05],[0.45,0.92],[0.6,1]]},
 jab:{dur:0.6,hits:[0.42],len:76,smear:[{k:'thrust',t0:0.36,t1:0.55}],
  wa:[[0,0],[0.2,-1.2],[0.8,-1.2],[1,0]],wx:[[0,0],[0.32,8],[0.42,-16],[0.6,-10],[0.9,0]],
  lean:[[0,0],[0.32,0.08],[0.42,-0.12],[1,0]],bx:[[0,0],[0.32,2],[0.42,-6],[0.9,0]],sy:[[0,1],[0.42,0.94],[0.6,1]]},
 spin:{dur:1.15,hits:[0.38,0.62,0.86],len:78,aoe:1,smear:[{k:'ring',t0:0.25,t1:0.95}],
  wa:[[0,0],[0.18,-1.4],[0.9,-1.4],[1,0]],th:[[0,0],[0.25,3],[0.95,3+4*Math.PI],[1,4*Math.PI]],spin:[[0,0],[0.25,0],[0.95,2],[1,2]],
  lean:[[0,0],[0.18,0.12],[0.28,-0.1],[0.95,-0.1],[1,0]],sy:[[0,1],[0.18,0.9],[0.3,1.05],[0.95,1],[1,1]]},
 sweep:{dur:0.85,hits:[0.5],len:62,smear:[{k:'h',t0:0.42,t1:0.6}],
  wa:[[0,0],[0.22,-1.4],[0.85,-1.4],[1,0]],th:[[0,0],[0.25,3.0],[0.4,3.1],[0.5,0],[0.62,-0.9],[0.8,-0.9],[1,0]],
  lean:[[0,0],[0.4,0.12],[0.5,-0.16],[0.7,-0.1],[1,0]],bx:[[0,0],[0.4,3],[0.5,-8],[0.8,-4],[1,0]],sy:[[0,1],[0.4,1.04],[0.5,0.93],[0.65,1]],tw:[[0,1],[0.4,0.88],[0.5,1.1],[0.7,1]]},
 bigsweep:{dur:1.0,hits:[0.55],len:80,heavy:1,smear:[{k:'h',t0:0.46,t1:0.66}],
  wa:[[0,0],[0.25,-1.4],[0.9,-1.4],[1,0]],th:[[0,0],[0.3,3.1],[0.46,3.3],[0.55,0],[0.7,-1.1],[0.88,-1.1],[1,0]],
  lean:[[0,0],[0.46,0.16],[0.55,-0.2],[0.75,-0.12],[1,0]],bx:[[0,0],[0.46,4],[0.55,-9],[0.8,-5],[1,0]],sy:[[0,1],[0.46,1.06],[0.55,0.9],[0.7,1]],tw:[[0,1],[0.46,0.85],[0.55,1.12],[0.75,1]]},
 slash2:{dur:0.9,hits:[0.32,0.7],len:60,smear:[{k:'h',t0:0.24,t1:0.38},{k:'h',t0:0.6,t1:0.74}],
  wa:[[0,0],[0.14,-1.4],[0.88,-1.4],[1,0]],th:[[0,0],[0.18,2.8],[0.32,-0.4],[0.45,-0.5],[0.56,-0.5],[0.7,2.7],[0.84,2.7],[1,0]],
  lean:[[0,0],[0.18,0.08],[0.32,-0.12],[0.56,-0.05],[0.7,0.06],[1,0]],bx:[[0,0],[0.18,2],[0.32,-6],[0.56,-4],[0.7,-2],[1,0]],tw:[[0,1],[0.18,0.9],[0.32,1.08],[0.56,1],[0.7,0.92],[1,1]]},
 bashsweep:{dur:1.1,hits:[0.28,0.66],len:66,bash:0.28,smear:[{k:'h',t0:0.58,t1:0.76}],
  sh:[[0,0],[0.18,5],[0.28,-14],[0.42,-4],[1,0]],wa:[[0,0],[0.4,-1.4],[0.9,-1.4],[1,0]],
  th:[[0,0],[0.45,2.9],[0.56,3.0],[0.66,0],[0.78,-0.8],[0.9,-0.8],[1,0]],
  bx:[[0,0],[0.18,3],[0.28,-9],[0.42,-4],[0.56,2],[0.66,-8],[0.85,0]],lean:[[0,0],[0.28,-0.14],[0.42,0],[0.56,0.1],[0.66,-0.15],[1,0]],
  sy:[[0,1],[0.28,0.92],[0.4,1],[0.66,0.93],[0.8,1]],tw:[[0,1],[0.56,0.88],[0.66,1.1],[0.8,1]]},
 pike:{dur:0.95,hits:[0.5],len:150,smear:[{k:'thrust',t0:0.44,t1:0.64}],
  wa:[[0,0],[0.25,-1.5],[0.85,-1.5],[1,0]],wx:[[0,0],[0.25,6],[0.4,16],[0.5,-26],[0.66,-20],[0.9,0]],
  lean:[[0,0],[0.4,0.1],[0.5,-0.16],[0.75,-0.06],[1,0]],bx:[[0,0],[0.4,4],[0.5,-9],[0.85,0]],sy:[[0,1],[0.4,1.05],[0.5,0.9],[0.65,1]]},
 lance:{dur:0.6,hits:[0.18],len:150,heavy:1,smear:[{k:'thrust',t0:0.1,t1:0.32}],
  wa:[[0,-1.5],[0.6,-1.5],[1,0]],wx:[[0,-20],[0.18,-30],[0.45,-12],[0.9,0]],
  lean:[[0,-0.18],[0.2,-0.2],[0.6,-0.04],[1,0]],bx:[[0,-8],[0.2,-12],[0.7,0]],sy:[[0,0.92],[0.3,1],[1,1]]},
 shoot:{dur:1.05,hits:[0.62],len:0,shot:1,
  pull:[[0,0],[0.15,0],[0.55,1],[0.6,1],[0.63,0],[1,0]],wa:[[0,0],[0.15,-0.28],[0.85,-0.28],[1,0]],
  lean:[[0,0],[0.55,0.07],[0.63,-0.05],[0.8,0],[1,0]],sy:[[0,1],[0.55,1.03],[0.63,0.97],[0.8,1]]},
 slam:{dur:1.4,hits:[0.62],len:0,heavy:2,aoe:1,aoeR:30,
  lean:[[0,0],[0.5,0.28],[0.62,-0.34],[0.85,-0.25],[1,0]],sy:[[0,1],[0.5,1.1],[0.62,0.8],[0.75,0.96],[0.9,1]],bx:[[0,0],[0.5,6],[0.62,-8],[1,0]]}
};

// Soldiers. sc = draw scale. resp = respawn seconds.
const UNITS = {
 peasant:{name:'Peasant',hp:75,dmg:7,cd:1.0,sc:0.29,resp:8,atk:'thrust'},
 militia:{name:'Man-at-arms',hp:120,dmg:12,cd:1.0,sc:0.31,resp:8,atk:'sweep'},
 longbow:{name:'Longbowman',hp:60,dmg:11,cd:1.1,sc:0.29,resp:8,atk:'shoot',ranged:190},
 privateer:{name:'Privateer',hp:80,dmg:6,cd:1.1,sc:0.30,resp:8,atk:'slash2',arc:2,arcMul:0.4},
 comanche:{name:'Comanche lancer',hp:110,dmg:48,cd:3.4,sc:0.30,resp:7,atk:'lance',reach:6,spd:75,charge:230},
 norman:{name:'Norman knight',hp:180,dmg:17,cd:1.15,sc:0.30,resp:10,atk:'bashsweep',armor:0.2},
 manatarms:{name:'Plate man-at-arms',hp:280,dmg:20,cd:1.2,sc:0.33,resp:10,atk:'bigsweep',armor:0.35},
 eagle:{name:'Eagle warrior',hp:130,dmg:21,cd:0.85,sc:0.30,resp:9,atk:'thrust'},
 jaguar:{name:'Jaguar warrior',hp:200,dmg:24,cd:1.1,sc:0.32,resp:9,atk:'bigsweep'},
 landsknecht:{name:'Landsknecht',hp:140,dmg:20,cd:1.2,sc:0.31,resp:10,atk:'pike',reach:14,cleave:2},
 huscarl:{name:'Huscarl',hp:160,dmg:22,cd:1.05,sc:0.30,resp:10,atk:'sweep',arc:1,arcMul:0.6},
 jarl:{name:'Jarl',hp:360,dmg:28,cd:1.1,sc:0.36,resp:12,atk:'bigsweep',spin:1},
 crossbow:{name:'Crossbowman',hp:70,dmg:26,cd:2.0,sc:0.29,resp:8,atk:'shoot',ranged:175,pierce:1},
 legionary:{name:'Legionary',hp:190,dmg:14,cd:0.9,sc:0.30,resp:10,atk:'jab',armor:0.35},
 centurion:{name:'Centurion',hp:330,dmg:24,cd:1.1,sc:0.33,resp:10,atk:'bashsweep',armor:0.35},
 immortal:{name:'Immortal',hp:130,dmg:15,cd:0.9,sc:0.30,resp:3,atk:'thrust',reach:8},
 varangian:{name:'Varangian guard',hp:210,dmg:28,cd:1.2,sc:0.31,resp:10,atk:'bigsweep',arc:2,arcMul:0.7},
 varangian_gold:{name:'Akolouthos',hp:380,dmg:36,cd:1.15,sc:0.35,resp:12,atk:'bigsweep',arc:2,arcMul:0.7,spin:1},
 crusader:{name:'Templar knight',hp:190,dmg:18,cd:1.1,sc:0.30,resp:10,atk:'bashsweep',armor:0.25,regen:5},
 paladin:{name:'Templar commander',hp:330,dmg:30,cd:1.2,sc:0.34,resp:12,atk:'bigsweep',armor:0.3,regen:8},
 samurai:{name:'Samurai',hp:170,dmg:30,cd:0.95,sc:0.31,resp:10,atk:'sweep',iai:3},
 // heroes: grow with each level they reach in a battle
 marshal:{name:'The Marshal',hp:520,dmg:30,cd:1.1,sc:0.36,resp:18,atk:'bigsweep',armor:0.3,hero:1,spd:62},
 yeoman:{name:'The Yeoman',hp:280,dmg:24,cd:0.8,sc:0.33,resp:18,atk:'shoot',ranged:215,hero:1,spd:70,multi:2},
 shieldmaiden:{name:'The Shieldmaiden',hp:430,dmg:24,cd:0.8,sc:0.34,resp:18,atk:'bashsweep',armor:0.2,hero:1,spd:72,spin:1},
 chieftain:{name:'The Chieftain',hp:440,dmg:26,cd:1.0,sc:0.35,resp:18,atk:'pike',reach:10,cleave:2,hero:1,spd:68}
};

// Warbands: the barracks the player builds. Tier drives the collection colours and chest odds.
const TIERS = {
 Common:{col:'#8f8a80',w:50},Uncommon:{col:'#4f8a3a',w:28},Rare:{col:'#2f63ad',w:14},Epic:{col:'#7a3fb0',w:6},Legendary:{col:'#c98a12',w:2}
};
const WARBANDS = {
 levy:{name:'Peasant Levy',tier:'Common',bld:'b_levy',unit:'peasant',elite:'militia',cost:60,kind:'melee',
  blurb:'Cheap and plentiful. At rank 3 a man-at-arms leads them.'},
 archery:{name:'Longbowmen',tier:'Common',bld:'b_archery',unit:'longbow',cost:70,kind:'ranged',
  blurb:'Arrows over the road. The only way to thin a crowd early.'},
 privateer:{name:'Privateers',tier:'Uncommon',bld:'b_privateer',unit:'privateer',cost:75,kind:'melee',perk:'plunder',
  blurb:'Wide cutlass slashes that hit up to three foes at once. Kills pay +1 gold.'},
 comanche:{name:'Comanche Lancers',tier:'Rare',bld:'b_comanche',unit:'comanche',cost:85,kind:'melee',
  blurb:'Riders who only charge: they pull back, then crash into one foe for a huge hit. Slow to recover.'},
 norman:{name:'Norman Knights',tier:'Rare',bld:'b_norman',unit:'norman',elite:'manatarms',cost:105,kind:'melee',
  blurb:'Shield bash, then the sword. Armored. At rank 3 a plate man-at-arms joins.'},
 landsknecht:{name:'Landsknechts',tier:'Epic',bld:'b_landsknecht',unit:'landsknecht',cost:115,kind:'melee',
  blurb:'Pikes strike from behind the line and pierce two foes at once.'},
 aztec:{name:'Aztec Warriors',tier:'Epic',bld:'b_aztec',unit:'eagle',elite:'jaguar',cost:110,kind:'melee',
  blurb:'Eagle warriors strike fast. At rank 3 a jaguar warrior takes the lead.'},
 viking:{name:'Viking Huscarls',tier:'Legendary',bld:'b_viking',unit:'huscarl',elite:'jarl',cost:120,kind:'melee',
  blurb:'Axe sweeps that hit hard. At rank 3 the gold-helm jarl joins and spins into crowds.'},
 crossbow:{name:'Genoese Crossbowmen',tier:'Uncommon',bld:'b_crossbow',unit:'crossbow',cost:80,kind:'ranged',
  blurb:'Slow to reload, but every bolt punches straight through armor.'},
 immortals:{name:'Persian Immortals',tier:'Rare',bld:'b_immortal',unit:'immortal',cost:90,kind:'melee',
  blurb:'Spearmen who never stay down: a fallen Immortal is replaced in three seconds.'},
 legion:{name:'Roman Legion',tier:'Rare',bld:'b_legion',unit:'legionary',elite:'centurion',cost:100,kind:'melee',
  blurb:'Heavy shields and short stabs. Hard to kill. At rank 3 a centurion takes command.'},
 siege:{name:'Trebuchet',tier:'Rare',bld:'b_siege',cost:125,kind:'siege',
  blurb:'Lobs boulders that crush whole packs on the road. Slow, and it cannot hit flyers.'},
 templar:{name:'Knights Templar',tier:'Epic',bld:'b_templar',unit:'crusader',elite:'paladin',cost:115,kind:'melee',
  blurb:'Armored knights who heal their wounds even mid-fight. At rank 3 a commander leads.'},
 varangian:{name:'Varangian Guard',tier:'Epic',bld:'b_varangian',unit:'varangian',elite:'varangian_gold',cost:120,kind:'melee',
  blurb:'The emperor\'s axemen. Each swing cuts three foes. At rank 3 a gilded officer joins.'},
 samurai:{name:'Samurai',tier:'Legendary',bld:'b_samurai',unit:'samurai',cost:125,kind:'melee',
  blurb:'The first cut on each new foe lands for triple damage.'}
};
const WARBAND_ORDER = ['levy','archery','crossbow','privateer','immortals','legion','comanche','norman','siege','landsknecht','aztec','templar','varangian','viking','samurai'];

// Veteran skills: bought on a rank-3 warband, two per warband, one level each (the genre's
// fourth-level abilities). fx keys are read by the engine; see Battle.skillFx.
const SKILLS = {
 levy:[{id:'drill',name:'Pitchfork Drill',cost:90,fx:{dmg:0.3},blurb:'+30% damage.'},{id:'fourth',name:'Fourth Man',cost:110,fx:{extra:1},blurb:'A fourth soldier joins.'}],
 archery:[{id:'bodkin',name:'Bodkin Points',cost:110,fx:{pierce:1},blurb:'Arrows ignore armor.'},{id:'flight',name:'Flight Arrows',cost:90,fx:{range:0.18},blurb:'+18% range.'}],
 crossbow:[{id:'windlass',name:'Windlass',cost:120,fx:{cdMul:0.7},blurb:'Reload 30% faster.'},{id:'pavise',name:'Pavise Line',cost:90,fx:{extra:1},blurb:'A third crossbowman.'}],
 privateer:[{id:'grape',name:'Boarding Rush',cost:100,fx:{arc:1},blurb:'Slashes reach one more foe.'},{id:'prize',name:'Prize Money',cost:90,fx:{gold:1},blurb:'Kills pay +1 more gold.'}],
 immortals:[{id:'tenk',name:'Ten Thousand',cost:120,fx:{extra:1},blurb:'A fourth Immortal joins.'},{id:'undying',name:'Undying',cost:90,fx:{respMul:0.35},blurb:'Fallen Immortals return in one second.'}],
 legion:[{id:'testudo',name:'Testudo',cost:110,fx:{armor:0.15},blurb:'+15% armor.'},{id:'pila',name:'Pila',cost:120,fx:{pila:45},blurb:'Throw javelins at foes walking in.'}],
 comanche:[{id:'wind',name:'Second Wind',cost:110,fx:{cdMul:0.65},blurb:'Charge again 35% sooner.'},{id:'coup',name:'Counting Coup',cost:100,fx:{stun:1.2},blurb:'Charges stun the target.'}],
 norman:[{id:'hauberk',name:'Long Hauberk',cost:100,fx:{hp:0.3},blurb:'+30% health.'},{id:'bash',name:'Heavy Shield',cost:110,fx:{stun:0.8},blurb:'Shield bashes stun.'}],
 siege:[{id:'stones',name:'Heavier Stones',cost:130,fx:{dmg:0.4,aoe:0.2},blurb:'+40% damage, wider impact.'},{id:'crew',name:'Drilled Crew',cost:120,fx:{cdMul:0.75},blurb:'Throws 25% faster.'}],
 landsknecht:[{id:'double',name:'Doppelsoldner',cost:120,fx:{dmg:0.4},blurb:'+40% damage.'},{id:'square',name:'Pike Square',cost:110,fx:{cleave:1},blurb:'Pikes run through one more foe.'}],
 aztec:[{id:'obsidian',name:'Obsidian Edge',cost:110,fx:{dmg:0.3},blurb:'+30% damage.'},{id:'flower',name:'Flower War',cost:110,fx:{stun:0.7},blurb:'Heavy blows stun.'}],
 templar:[{id:'vow',name:'Iron Vow',cost:110,fx:{armor:0.15},blurb:'+15% armor.'},{id:'mercy',name:'Hospitallers',cost:110,fx:{regen:1},blurb:'Heal twice as fast.'}],
 varangian:[{id:'axe',name:'Dane Axe',cost:130,fx:{dmg:0.3},blurb:'+30% damage.'},{id:'pay',name:'Imperial Pay',cost:100,fx:{gold:1},blurb:'Kills pay +1 gold.'}],
 viking:[{id:'berserk',name:'Berserkers',cost:130,fx:{cdMul:0.75},blurb:'Swing 25% faster.'},{id:'wall',name:'Shield Wall',cost:110,fx:{hp:0.3},blurb:'+30% health.'}],
 samurai:[{id:'iai',name:'Iaijutsu',cost:130,fx:{iai:2},blurb:'First cut deals five times damage.'},{id:'bushido',name:'Bushido',cost:110,fx:{hp:0.35},blurb:'+35% health.'}]
};

// Heroes: one per battle, picked at the muster. XP comes from kills near the hero.
const HEROES = {
 marshal:{unit:'marshal',name:'The Marshal',blurb:'A heavy knight who holds a choke point. Every 10 s his war cry heals nearby soldiers.',aura:{every:10,r:100,heal:60},free:1,
  skill:{id:'slam',name:'Shield Slam',blurb:'Slams his shield down: hurts and stuns every foe on the ground around him.',cd:30,first:6,r:85,dmg:90,stun:2.5}},
 yeoman:{unit:'yeoman',name:'The Yeoman',blurb:'A master archer who looses two arrows at once, from anywhere you send him. He does not block.',stars:6,
  skill:{id:'deadeye',name:'Deadeye',blurb:'For 7 s he shoots twice as fast and looses four arrows at once.',cd:28,first:6,dur:7,cdMul:0.5,multi:4}},
 shieldmaiden:{unit:'shieldmaiden',name:'The Shieldmaiden',blurb:'Fast on her feet; every third blow is a spin that hits everything around her.',stars:15,
  skill:{id:'whirl',name:'Whirlwind',blurb:'Spins nonstop for 4 s, cutting everything around her and shrugging off blows.',cd:26,first:6,dur:4,dmgMul:2.2,armor:0.4}},
 chieftain:{unit:'chieftain',name:'The Chieftain',blurb:'A war-leader with a long spear that runs through two foes. Soldiers fighting near her hit 20% harder.',stars:30,rally:{r:110,dmg:0.2},
  skill:{id:'horn',name:'War Horn',blurb:'Every soldier on the field heals a quarter of their health and hits 50% harder for 6 s.',cd:32,first:8,dur:6,dmg:0.5,heal:0.25}}
};
const HERO_XP = [0,30,80,150,250,380,540,740,1000,1300]; // xp to reach level n+1
const HERO_GROW = 0.09;                                  // +hp and +dmg per hero level

// Weekly Orders: one shared challenge a week. Same map, warbands and orders for everyone.
// maps: level indexes in the rotation. hp: health factor per map (later maps are tuned for a stronger council).
// Warbands are lent at card level 3, so players also get to try ones they have not found yet.
const WEEKLY = {
 hp: {1:1.8,2:1.75,3:1.6,4:1.4,5:1.3,6:0.85,7:0.8,8:0.75,9:0.7}, cardLv: 3, draws: 2, starDraws: 1, maps: [1,2,3,4,5,6,7,8,9],
 mods: {
  swift:{name:'Forced march',blurb:'Foes move 12% faster.',spd:1.12},
  armored:{name:'Iron shields',blurb:'Every foe has +10% armor.',armor:0.1},
  lean:{name:'Lean coffers',blurb:'Start with 30% less gold, but every kill pays +1.',gold:0.7,killGold:1},
  heroic:{name:'Heroic age',blurb:'Your hero skill recharges twice as fast.',skillCd:0.5},
  nopower:{name:'No volley, no levy',blurb:'Your arrow volley and the levy stay home.',nopower:1},
  thick:{name:'Thick hides',blurb:'Foes have 15% more health.',hp:1.15},
  rich:{name:'Spoils of war',blurb:'Start with 150 more gold.',bonus:150},
  quick:{name:'Short fuse',blurb:'Powers recharge 40% faster.',powerCd:0.6}
 }
};

// The orders for a given week number (weeks since 1970, starting Monday). Pure function of the week.
function weeklyFor(week) {
  let x = (week * 2654435761 + 97) >>> 0;
  const r = () => { x = (x + 0x6D2B79F5) >>> 0; let t = Math.imul(x ^ x >>> 15, 1 | x); t = (t + Math.imul(t ^ t >>> 7, 61 | t)) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = a => a[Math.floor(r() * a.length)];
  const level = pick(WEEKLY.maps);
  const ranged = WARBAND_ORDER.filter(k => WARBANDS[k].kind === 'ranged'), melee = WARBAND_ORDER.filter(k => WARBANDS[k].kind === 'melee');
  const bands = [pick(ranged), pick(melee)];
  while (bands.length < 4) { const k = pick(WARBAND_ORDER); if (!bands.includes(k)) bands.push(k); }
  const clash = [['lean', 'rich'], ['nopower', 'quick'], ['thick', 'armored']];
  const keys = Object.keys(WEEKLY.mods), mods = [];
  while (mods.length < 2) { const k = pick(keys); if (!mods.includes(k) && !clash.some(c => c.includes(k) && c.some(o => mods.includes(o)))) mods.push(k); }
  return {week, level, bands, mods, seed: (week * 7919 + 13) >>> 0};
}
const weekNow = (ms = Date.now()) => Math.floor((ms / 86400000 + 3) / 7); // 1970-01-01 was a Thursday

// Difficulty: enemy health multiplier. Iron: one life, unlocked by three stars on a level.
const DIFF = {casual:{name:'Casual',hp:0.7},normal:{name:'Normal',hp:1},veteran:{name:'Veteran',hp:1.35}};

// War Council: spend earned stars on permanent upgrades. Each track has three ranks costing 1, 2, 3 stars.
const COUNCIL = {
 bows:{name:'Fletchers',ranks:['+10% archer range','+15% archer damage','Arrows ignore half of armor']},
 foot:{name:'Drill Yard',ranks:['+10% melee health','+20% melee health','+30% melee health']},
 volley:{name:'Volley',ranks:['+20% volley radius','+40% volley damage','Volley ready 25% sooner']},
 levy:{name:'Muster Roll',ranks:['Call one more peasant','Called men stay 8 s longer','Call men-at-arms instead']},
 coffers:{name:'War Chest',ranks:['+30 starting gold','+60 starting gold','+100 starting gold']},
 heroes:{name:'Heralds',ranks:['+30% hero XP','+60% hero XP','Heroes start at level 2']}
};
const STARTER = ['levy','archery','privateer'];

// Building ranks (1..3): stat multipliers and upgrade cost as a share of the base cost.
const RANKS = {hp:[1,1.4,1.85],dmg:[1,1.35,1.75],upCost:[0,0.85,1.25],archers:[2,2,3],sell:0.6};
// Card level from duplicates: copies needed to reach level n+1, and the bonus per level.
const CARD = {need:[0,2,4,8,16],bonus:0.08,max:5};

// Enemies. tint = colour swaps on the base sprite.
const ENEMIES = {
 jackal:{name:'Jackal raider',spr:'jackal',hp:60,spd:32,dmg:6,cd:1.1,sc:0.30,gold:5,lives:1,atk:'jab'},
 runner:{name:'Jackal runner',spr:'jackal',hp:38,spd:56,dmg:4,cd:1.0,sc:0.27,gold:4,lives:1,atk:'jab',
  tint:{'#8d7558':'#c9a873','#6a553d':'#a3814f','#b79466':'#e6c793','#a88d6c':'#d6b585','#b8342c':'#2f63ad'}},
 brute:{name:'Jackal brute',spr:'jackal',hp:240,spd:24,dmg:15,cd:1.3,sc:0.36,gold:14,lives:2,atk:'jab',armor:0.3,
  tint:{'#8d7558':'#4f453c','#6a553d':'#362e28','#b79466':'#6d6052','#a88d6c':'#5e5246','#7f8a8f':'#c0c8cc','#b8342c':'#6b1f1a'}},
 slinger:{name:'Jackal slinger',spr:'jackal',hp:50,spd:30,dmg:6,cd:1.7,sc:0.28,gold:6,lives:1,atk:'jab',sling:110,
  tint:{'#8d7558':'#9a8a5e','#6a553d':'#75653f','#b8342c':'#3f7a3a','#f6c431':'#d9d2c0'}},
 imp:{name:'Clay imp',spr:'golem',hp:90,spd:30,dmg:8,cd:1.2,sc:0.21,gold:6,lives:1,atk:'slam',
  tint:{'#c56d3e':'#d98a52','#93492a':'#a85a32'}},
 colossus:{name:'Clay colossus',spr:'golem',hp:950,spd:14,dmg:30,cd:1.9,sc:0.37,gold:45,lives:3,atk:'slam',big:1},
 titan:{name:'Basalt titan',spr:'golem',hp:5500,spd:10,dmg:70,cd:2.1,sc:0.56,gold:300,lives:20,atk:'slam',big:2,armor:0.2,
  tint:{'#c56d3e':'#6e6a7a','#93492a':'#4a4656','#e7a56b':'#9a96a8','#ffc24a':'#ff6a3a'}},
 harpy:{name:'Carrion harpy',spr:'harpy',hp:75,spd:42,dmg:0,cd:1,sc:0.30,gold:7,lives:1,atk:'jab',fly:1},
 scarab:{name:'Bronze scarab',spr:'scarab',hp:420,spd:17,dmg:14,cd:1.4,sc:0.34,gold:18,lives:2,atk:'jab',armor:0.6},
 shaman:{name:'Jackal shaman',spr:'jackal',hp:120,spd:27,dmg:6,cd:1.3,sc:0.29,gold:10,lives:1,atk:'jab',heal:{every:4,r:70,amt:35},
  tint:{'#8d7558':'#7d6a58','#7b3f26':'#2f6a4a','#5d3a22':'#1f4a34','#b8342c':'#7bd36a','#b79466':'#c8b48a'}},
 warlord:{name:'The Jackal Khan',spr:'jackal',hp:9000,spd:11,dmg:60,cd:1.6,sc:0.52,gold:400,lives:20,atk:'jab',big:2,armor:0.3,summon:{every:9,type:'jackal',n:3},
  tint:{'#8d7558':'#3a2e28','#6a553d':'#241c18','#7b3f26':'#d9a838','#5d3a22':'#8a6514','#b8342c':'#e04a2a','#b79466':'#5a4a40','#a88d6c':'#4a3c34','#f6c431':'#ff6a3a'}},
 // Act III: the southern marches
 beetle:{name:'Dune beetle',spr:'scarab',hp:150,spd:26,dmg:9,cd:1.3,sc:0.26,gold:9,lives:1,atk:'jab',armor:0.25,burrow:{first:3,every:7,dur:2.6,spd:1.8},
  tint:{'#b0782c':'#d4b06a','#8a5a1e':'#a8854a','#3fa6a0':'#c0452a','#5e3e16':'#7a5a30','#6a4414':'#7a5a30','#f1d28a':'#f6e2b0'}},
 bearer:{name:'Jackal standard-bearer',spr:'jackal',hp:150,spd:27,dmg:6,cd:1.3,sc:0.31,gold:12,lives:1,atk:'jab',ward:{r:85,armor:0.3},
  tint:{'#b8342c':'#6d2f86','#f6c431':'#f2c84b','#8d7558':'#9a7a52','#6a553d':'#745a3a'}},
 brood:{name:'The Brood Mother',spr:'scarab',hp:8000,spd:10,dmg:55,cd:1.8,sc:0.6,gold:400,lives:20,atk:'jab',big:2,armor:0.45,
  summon:{every:8,type:'beetle',n:3},burrow:{first:16,every:24,dur:3,spd:1.4},
  tint:{'#b0782c':'#5a3f6e','#8a5a1e':'#3e2a4e','#3fa6a0':'#f2c84b','#5e3e16':'#2e2038','#c9963c':'#d9a838','#f1d28a':'#b8a0d0','#6a4414':'#2e2038'}}
};
// Short notes shown the first time a foe appears.
const FOE_TIPS = {
 jackal:'Spear-carrying raiders. Block them with soldiers.',runner:'Fast and frail. Arrows catch them.',
 brute:'Armored jackals. Crossbows and pikes cut through.',slinger:'Throws stones at your soldiers from range.',
 imp:'Small clay things. Their slams hit everyone nearby.',colossus:'Huge and slow. Three soldiers can hold one.',
 titan:'The basalt titan. Everything you have.',harpy:'Flies over your soldiers. Only arrows, bolts, heroes and the volley reach it.',
 scarab:'Thick bronze shell: most blows glance off. Crossbows, trebuchets and the volley ignore armor.',
 shaman:'Heals the pack around it. Kill it first.',warlord:'The Jackal Khan. Calls raiders to his side as he walks.',
 beetle:'Dives under the road and slips past your soldiers. Catch it when it surfaces.',
 bearer:'Its banner hardens every foe nearby. Bring it down first; bolts and boulders ignore the banner.',
 brood:'The Brood Mother. Burrows, and hatches dune beetles as she crawls.'
};

const POWERS = {
 volley:{name:'Arrow Volley',cd:32,first:6,r:62,dmg:55},
 levy:{name:'Call the Levy',cd:24,first:3,n:3,life:16}
};

// ---------------------------------------------------------------- campaign
// Waves: each group is [type, count, gap seconds, start offset seconds, path index].
function G(type, n, gap, at, path) { return [type, n, gap, at || 0, path || 0]; }

const LEVELS = [
 {id:1,name:'The Old Road',blurb:'Jackal raiders are coming down the old road. Hold it.',theme:'grass',gold:240,
  paths:['M1320,160 C1160,140 1040,130 990,200 C940,280 905,352 780,370 C660,388 560,362 470,300 C385,242 300,232 240,300 C190,360 140,425 -30,432'],
  plots:[[1010,300],[1105,215],[860,265],[640,300],[560,445],[375,350],[330,170],[250,425]],
  waves:[
   [G('jackal',6,1.6)],
   [G('jackal',9,1.2)],
   [G('jackal',8,1.0),G('runner',4,0.8,9)],
   [G('jackal',12,0.9),G('brute',1,0,8)],
   [G('runner',8,0.6),G('jackal',10,0.9,4),G('brute',2,3,10)],
   [G('jackal',14,0.7),G('brute',3,2.5,6),G('colossus',1,0,16)]
  ]},
 {id:2,name:'River Crossing',blurb:'The raiders want the bridge. Clay things walk with them now.',theme:'grass',river:'M700,-20 C680,120 600,200 620,300 C640,400 700,480 660,620',gold:260,
  paths:['M1320,470 C1120,470 1060,380 960,300 C860,220 760,150 640,170 C520,190 480,330 380,380 C280,430 200,330 -30,300'],
  plots:[[336,314],[674,245],[1173,365],[785,273],[567,308],[883,339],[114,413],[1083,303]],
  waves:[
   [G('jackal',8,1.2)],
   [G('jackal',8,1.0),G('imp',3,1.5,6)],
   [G('runner',10,0.6),G('slinger',5,1.2,5)],
   [G('imp',8,1.0),G('brute',2,3,5)],
   [G('jackal',14,0.7),G('runner',6,0.5,10)],
   [G('brute',4,2.2),G('imp',8,0.8,3)],
   [G('jackal',16,0.6),G('colossus',1,0,10)],
   [G('runner',12,0.5),G('brute',4,2,6),G('colossus',2,8,14)]
  ]},
 {id:3,name:'Twin Fords',blurb:'Two roads, one gate. Watch both fords.',theme:'grass',gold:300,
  paths:['M1320,120 C1150,110 1000,160 900,250 C820,320 760,300 640,300 C520,300 420,220 300,240 C190,258 150,360 -30,380',
         'M1320,520 C1150,530 1000,470 900,380 C840,326 760,300 640,300 C520,300 420,220 300,240 C190,258 150,360 -30,380'],
  plots:[[313,317],[593,217],[1000,330],[418,328],[748,381],[758,231],[215,367],[489,187],[640,378]],
  waves:[
   [G('jackal',6,1.4,0,0),G('jackal',6,1.4,3,1)],
   [G('runner',8,0.7,0,1),G('slinger',6,1.0,2,0)],
   [G('imp',6,1.0,0,0),G('brute',2,3,4,1)],
   [G('jackal',12,0.7,0,0),G('runner',10,0.5,6,1)],
   [G('brute',3,2.5,0,0),G('brute',3,2.5,1,1),G('imp',8,0.8,6,0)],
   [G('colossus',1,0,0,1),G('jackal',14,0.6,2,0)],
   [G('runner',14,0.4,0,0),G('runner',14,0.4,0,1),G('brute',4,2,8,0)],
   [G('jackal',16,0.6,0,0),G('imp',10,0.8,0,1),G('brute',3,3,10,1)],
   [G('colossus',2,10,0,0),G('colossus',1,0,6,1),G('jackal',18,0.6,2,1),G('brute',4,2,12,0)]
  ]},
 {id:4,name:'Dry Hills',blurb:'A long dusty switchback. Make every bend count.',theme:'dry',gold:320,
  paths:['M1320,95 C1050,80 760,60 640,130 C520,200 700,250 900,280 C1080,310 1150,420 1000,480 C850,540 620,500 520,430 C420,360 300,330 200,400 C130,450 100,520 -30,530'],
  plots:[[954,389],[740,169],[853,179],[968,172],[293,442],[409,457],[616,393],[854,431],[748,426],[92,390]],
  waves:[
   [G('jackal',10,1.0)],
   [G('runner',12,0.6),G('slinger',6,1,4)],
   [G('brute',4,2.0),G('jackal',10,0.8,3)],
   [G('imp',12,0.8),G('runner',8,0.5,5)],
   [G('jackal',20,0.5),G('brute',3,2,8)],
   [G('colossus',1,0),G('brute',4,2,4),G('runner',10,0.5,10)],
   [G('imp',16,0.6),G('jackal',14,0.6,6)],
   [G('brute',8,1.5),G('runner',16,0.4,6)],
   [G('colossus',2,6),G('jackal',20,0.5,3)],
   [G('brute',8,1.2),G('colossus',2,8,6),G('runner',20,0.35,12)]
  ]},
 {id:5,name:'The Clay Pits',blurb:'The colossi are dug from these pits. They come from the north and the east.',theme:'clay',gold:360,
  paths:['M760,-30 C760,100 640,160 560,220 C480,280 380,260 300,300 C200,350 150,420 -30,440',
         'M1320,380 C1150,380 1060,460 940,440 C820,420 640,300 560,220 C480,280 380,260 300,300 C200,350 150,420 -30,440'],
  plots:[[544,311],[352,363],[460,182],[900,330],[680,230],[190,274],[254,418],[350,202],[160,471]],
  waves:[
   [G('imp',8,1.0,0,0),G('jackal',6,1.2,2,1)],
   [G('imp',10,0.8,0,1),G('slinger',8,0.8,4,0)],
   [G('colossus',1,0,0,0),G('jackal',10,0.8,4,1)],
   [G('brute',4,2,0,1),G('imp',12,0.7,2,0)],
   [G('runner',16,0.4,0,0),G('runner',16,0.4,2,1)],
   [G('colossus',2,8,0,1),G('imp',14,0.6,3,0)],
   [G('brute',6,1.5,0,0),G('brute',6,1.5,0,1),G('jackal',16,0.5,6,0)],
   [G('colossus',2,6,0,0),G('colossus',2,6,3,1),G('runner',18,0.4,8,1)],
   [G('imp',24,0.4,0,0),G('brute',6,1.5,4,1),G('jackal',16,0.5,8,1)],
   [G('colossus',3,5,0,0),G('colossus',3,5,2,1),G('brute',8,1.2,6,0),G('runner',20,0.35,10,1)]
  ]},
 {id:6,name:'Gate of Kings',blurb:'The basalt titan leads the last march on the city. Everything you have.',theme:'ruins',gold:480,
  paths:['M1320,140 C1100,130 1000,60 860,120 C720,180 820,300 700,330 C580,360 500,260 380,280 C260,300 220,380 -30,390',
         'M1320,500 C1120,520 1000,440 900,430 C800,420 780,350 700,330 C580,360 500,260 380,280 C260,300 220,380 -30,390'],
  plots:[[654,258],[403,356],[1000,300],[689,408],[297,391],[510,381],[228,251],[544,227],[117,452],[834,317]],
  waves:[
   [G('jackal',10,0.9,0,0),G('jackal',10,0.9,2,1)],
   [G('runner',14,0.5,0,1),G('slinger',10,0.8,3,0)],
   [G('brute',5,1.8,0,0),G('brute',5,1.8,2,1)],
   [G('colossus',1,0,0,0),G('colossus',1,0,6,1),G('jackal',16,0.5,2,0)],
   [G('imp',20,0.5,0,1),G('runner',16,0.4,4,0)],
   [G('brute',8,1.3,0,0),G('colossus',2,8,4,1)],
   [G('jackal',24,0.4,0,0),G('runner',20,0.35,4,1),G('brute',4,2,10,0)],
   [G('colossus',3,6,0,0),G('colossus',2,8,4,1),G('imp',20,0.5,2,1)],
   [G('brute',10,1.0,0,0),G('brute',10,1.0,0,1),G('runner',20,0.35,8,0)],
   [G('colossus',3,5,0,1),G('jackal',24,0.4,0,0),G('brute',6,1.5,10,0)],
   [G('imp',24,0.4,0,0),G('runner',20,0.4,4,1),G('colossus',2,7,8,0)],
   [G('titan',1,0,0,0),G('brute',8,1.5,6,1),G('colossus',2,10,12,1),G('jackal',20,0.6,20,0)]
  ]},
 {id:7,name:'Frozen Ford',blurb:'Winter in the north. Carrion harpies fly over the river: your soldiers cannot reach them.',theme:'snow',gold:420,
  river:'M560,-20 C540,140 580,280 540,400 C510,500 560,560 540,620',
  paths:['M1320,300 C1150,300 1100,140 940,140 C780,140 760,300 620,330 C480,360 420,200 300,200 C180,200 160,420 -30,420'],
  plots:[[295,279],[615,251],[930,218],[1031,248],[507,220],[835,271],[91,273],[1187,168],[394,329],[707,180]],
  waves:[
   [G('jackal',10,1.0)],
   [G('harpy',6,1.4),G('jackal',8,0.9,3)],
   [G('runner',12,0.5),G('harpy',6,1.0,4)],
   [G('brute',4,2),G('jackal',12,0.7,3)],
   [G('harpy',12,0.8),G('slinger',8,0.9,2)],
   [G('colossus',1,0),G('jackal',16,0.6,3),G('harpy',8,0.9,8)],
   [G('brute',6,1.6),G('runner',16,0.4,5)],
   [G('harpy',18,0.6),G('brute',4,2,6)],
   [G('colossus',2,7),G('jackal',20,0.5,2),G('harpy',12,0.7,10)]
  ]},
 {id:8,name:'Salt Shore',blurb:'Two landings on the shore. Jackal shamans walk with the packs and heal them: kill them first.',theme:'coast',gold:440,
  sea:'M-40,640 L-40,500 C120,470 300,520 460,490 C640,456 760,520 920,500 C1080,480 1200,520 1320,500 L1320,640 Z',
  paths:['M1320,110 C1100,130 1000,230 860,250 C700,272 620,190 480,220 C340,250 260,350 -30,350',
         'M1320,420 C1180,430 1020,340 860,250 C700,272 620,190 480,220 C340,250 260,350 -30,350'],
  plots:[[540,291],[762,173],[833,324],[220,236],[431,317],[116,261],[1050,270],[651,309],[324,193],[880,175]],
  waves:[
   [G('jackal',8,1.0,0,0),G('jackal',8,1.0,2,1)],
   [G('shaman',2,4,0,0),G('jackal',12,0.8,1,0)],
   [G('runner',12,0.5,0,1),G('harpy',6,1.0,4,0)],
   [G('brute',4,2,0,0),G('shaman',3,3,2,0),G('jackal',10,0.7,4,1)],
   [G('imp',14,0.6,0,1),G('shaman',2,4,3,1)],
   [G('brute',6,1.6,0,1),G('shaman',3,3,4,1),G('runner',14,0.4,6,0)],
   [G('colossus',1,0,0,0),G('colossus',1,0,4,1),G('shaman',4,3,6,0)],
   [G('harpy',14,0.6,0,0),G('jackal',20,0.5,2,1),G('shaman',3,3,4,1)],
   [G('brute',8,1.2,0,0),G('brute',8,1.2,0,1),G('shaman',6,2,6,0),G('colossus',2,8,10,1)]
  ]},
 {id:9,hp:0.85,name:'Wolf Pass',blurb:'A mountain pass and a goat track. Bronze scarabs shrug off swords: bring bolts or stones.',theme:'snow',gold:470,
  paths:['M700,-30 C700,100 820,170 760,250 C700,330 540,300 420,330 C300,360 220,290 -30,290',
         'M1320,500 C1120,520 980,430 900,360 C850,310 820,280 760,250 C700,330 540,300 420,330 C300,360 220,290 -30,290'],
  plots:[[672,219],[763,342],[346,259],[514,394],[140,381],[562,235],[238,240],[254,403],[126,221],[623,386],[398,413]],
  waves:[
   [G('jackal',10,0.9,0,0),G('runner',8,0.6,2,1)],
   [G('scarab',2,5,0,1),G('jackal',10,0.8,2,0)],
   [G('harpy',10,0.8,0,0),G('scarab',3,4,3,1)],
   [G('brute',6,1.6,0,0),G('shaman',3,3,2,0),G('runner',14,0.4,5,1)],
   [G('scarab',5,3,0,1),G('imp',12,0.6,2,0)],
   [G('colossus',2,8,0,0),G('harpy',12,0.7,4,1)],
   [G('scarab',6,2.5,0,0),G('scarab',4,3,2,1),G('shaman',4,3,4,0)],
   [G('runner',20,0.35,0,0),G('runner',20,0.35,0,1),G('brute',6,1.5,6,1)],
   [G('colossus',2,7,0,1),G('scarab',8,2,2,0),G('harpy',16,0.6,6,0)],
   [G('brute',10,1.1,0,0),G('scarab',8,2,0,1),G('shaman',6,2,6,0),G('colossus',2,9,12,1)]
  ]},
 {id:10,name:'Aqueduct Road',blurb:'One long road that doubles back on itself under the old aqueduct. Every bend is a second chance.',theme:'ruins',gold:500,
  paths:['M1320,520 C1100,540 1000,430 1070,330 C1150,220 1000,120 860,160 C720,200 760,380 600,400 C440,420 420,170 280,170 C150,170 180,430 -30,440'],
  plots:[[299,272],[976,253],[1160,409],[596,322],[870,239],[505,260],[675,239],[93,251],[802,333],[379,351],[220,346]],
  waves:[
   [G('jackal',14,0.8)],
   [G('runner',16,0.45),G('harpy',8,0.9,4)],
   [G('scarab',4,3),G('shaman',3,3,3)],
   [G('brute',8,1.4),G('imp',12,0.6,4)],
   [G('colossus',2,8),G('runner',18,0.4,4)],
   [G('harpy',20,0.5),G('scarab',4,3,6)],
   [G('brute',10,1.1),G('shaman',5,2.5,3),G('jackal',20,0.5,8)],
   [G('colossus',3,6),G('scarab',6,2.5,4)],
   [G('runner',30,0.3),G('harpy',16,0.6,4),G('brute',6,1.5,10)],
   [G('titan',1,0),G('scarab',8,2,6),G('shaman',6,2.5,10)]
  ]},
 {id:11,hp:0.78,name:'Harbor Walls',blurb:'They come up from the docks and down from the cliffs at once. Three roads, one gate.',theme:'coast',gold:540,
  sea:'M1320,640 L1320,430 C1180,420 1100,480 980,520 C880,552 760,560 700,640 Z',
  paths:['M1320,100 C1150,90 1050,210 900,210 C760,210 700,120 560,140 C430,160 420,320 300,330 C170,340 130,250 -30,250',
         'M760,-30 C740,60 640,90 560,140 C430,160 420,320 300,330 C170,340 130,250 -30,250',
         'M1320,360 C1160,360 1080,300 940,330 C800,360 720,420 560,420 C430,420 420,330 300,330 C170,340 130,250 -30,250'],
  plots:[[279,253],[93,355],[173,220],[470,309],[328,405],[195,397],[547,226],[368,186],[1062,246],[829,281],[769,102],[441,109]],
  waves:[
   [G('jackal',10,0.9,0,0),G('jackal',10,0.9,3,2)],
   [G('harpy',10,0.8,0,1),G('runner',12,0.5,2,0)],
   [G('scarab',4,3,0,2),G('shaman',3,3,2,0)],
   [G('brute',6,1.5,0,0),G('brute',6,1.5,2,2),G('harpy',10,0.7,4,1)],
   [G('colossus',2,8,0,2),G('jackal',20,0.5,2,0)],
   [G('scarab',6,2.5,0,0),G('shaman',4,3,2,2),G('runner',20,0.35,6,1)],
   [G('imp',20,0.5,0,1),G('brute',8,1.3,2,2),G('harpy',14,0.6,6,0)],
   [G('colossus',3,6,0,0),G('scarab',6,2.5,2,2),G('shaman',5,2.5,6,0)],
   [G('runner',24,0.3,0,0),G('runner',24,0.3,0,2),G('harpy',20,0.5,4,1)],
   [G('titan',1,0,0,2),G('colossus',2,8,4,0),G('scarab',8,2,8,2),G('shaman',6,2.5,10,0)]
  ]},
 {id:12,hp:0.85,name:'The Ash Gate',blurb:'The Jackal Khan rides out of the ash fields for the city. End it here.',theme:'clay',gold:620,
  paths:['M1320,180 C1140,160 1080,300 940,300 C800,300 780,150 640,150 C500,150 520,330 380,350 C240,370 220,300 -30,310',
         'M1320,470 C1160,490 1060,420 940,300 C800,300 780,150 640,150 C500,150 520,330 380,350 C240,370 220,300 -30,310'],
  plots:[[642,228],[394,264],[906,216],[287,271],[142,397],[736,281],[1093,332],[916,375],[565,302],[824,150],[182,246],[248,422]],
  waves:[
   [G('jackal',14,0.7,0,0),G('runner',10,0.5,2,1)],
   [G('harpy',12,0.7,0,0),G('scarab',3,4,2,1)],
   [G('brute',8,1.3,0,1),G('shaman',4,3,2,0)],
   [G('colossus',2,7,0,0),G('runner',20,0.35,3,1)],
   [G('scarab',6,2.5,0,0),G('scarab',6,2.5,2,1),G('harpy',12,0.7,6,0)],
   [G('brute',10,1.1,0,0),G('shaman',6,2.5,2,1),G('imp',20,0.5,6,1)],
   [G('colossus',3,6,0,1),G('harpy',18,0.5,4,0),G('jackal',24,0.4,8,0)],
   [G('titan',1,0,0,0),G('scarab',8,2,4,1),G('shaman',6,2.5,8,1)],
   [G('runner',30,0.3,0,0),G('runner',30,0.3,0,1),G('brute',10,1,8,0),G('harpy',20,0.5,6,1)],
   [G('colossus',3,6,0,0),G('colossus',3,6,2,1),G('scarab',10,1.8,6,0),G('shaman',8,2,8,1)],
   [G('warlord',1,0,0,0),G('brute',10,1.2,10,1),G('harpy',20,0.6,14,0),G('colossus',2,10,20,1)]
  ]},
 // ---------------------------------------------------------------- Act III: the southern marches
 {id:13,hp:1.2,name:'The Landing',blurb:'Across the Ember Sea, the jackals have new friends: beetles that dive under the road. Hit them when they come up.',theme:'coast',gold:560,act:3,
  sea:'M1320,640 L1320,400 C1200,410 1130,470 1020,500 C920,528 840,560 800,640 Z',
  paths:['M1320,120 C1150,110 1080,220 960,250 C840,280 760,200 640,220 C520,240 500,380 380,400 C260,420 200,330 -30,330'],
  plots:[[380,320],[654,297],[934,176],[1187,224],[98,420],[265,307],[827,165],[1030,133],[763,310],[566,365]],
  waves:[
   [G('jackal',14,0.7),G('beetle',3,2.5,4)],
   [G('beetle',8,1.6),G('runner',12,0.45,4)],
   [G('brute',6,1.4),G('beetle',6,1.6,3)],
   [G('harpy',12,0.7),G('beetle',8,1.4,3)],
   [G('scarab',4,3),G('shaman',3,3,2),G('beetle',8,1.2,6)],
   [G('colossus',2,7),G('beetle',12,1,3)],
   [G('runner',24,0.35),G('brute',8,1.3,6),G('beetle',10,1,8)],
   [G('beetle',20,0.7),G('shaman',5,2.5,4),G('colossus',2,8,10)],
   [G('titan',1,0),G('beetle',14,1,4),G('harpy',16,0.6,8)]
  ]},
 {id:14,hp:0.9,name:'Salt Flats',blurb:'Standard-bearers march with the packs. Their banners harden every foe nearby: cut them down first.',theme:'sand',gold:580,act:3,
  paths:['M1320,90 C1180,100 1120,190 1000,210 C860,232 800,300 680,310 C540,322 480,250 360,260 C230,270 180,360 -30,360',
         'M1320,520 C1160,520 1080,440 960,420 C820,396 760,330 680,310 C540,322 480,250 360,260 C230,270 180,360 -30,360'],
  plots:[[363,338],[603,229],[95,267],[885,318],[471,354],[679,388],[262,369],[198,227],[496,199],[125,420],[714,226]],
  waves:[
   [G('jackal',12,0.8,0,0),G('bearer',1,0,5,0),G('jackal',10,0.8,2,1)],
   [G('brute',5,1.6,0,1),G('bearer',2,4,2,1),G('runner',14,0.45,3,0)],
   [G('beetle',8,1.4,0,0),G('beetle',8,1.4,2,1)],
   [G('scarab',4,3,0,0),G('bearer',2,4,1,0),G('harpy',12,0.7,4,1)],
   [G('jackal',24,0.45,0,1),G('bearer',3,3,2,1),G('shaman',4,3,6,0)],
   [G('colossus',2,7,0,0),G('bearer',2,5,2,0),G('beetle',12,1,3,1)],
   [G('brute',10,1.1,0,1),G('bearer',3,3,2,1),G('runner',20,0.35,6,0)],
   [G('harpy',20,0.5,0,0),G('scarab',6,2.5,2,1),G('bearer',3,3,4,1)],
   [G('titan',1,0,0,0),G('bearer',4,3,3,0),G('beetle',16,0.8,6,1)],
   [G('colossus',3,6,0,1),G('brute',12,1,2,0),G('bearer',4,3,4,0),G('shaman',6,2.5,8,1)]
  ]},
 {id:15,name:'Palm Oasis',blurb:'Two caravan roads meet at the only water for days. Both bring trouble.',theme:'sand',gold:600,act:3,
  river:'M560,-20 C600,120 520,220 560,320 C600,420 540,520 580,640',
  paths:['M1320,200 C1150,180 1050,120 900,150 C760,180 700,300 560,300 C420,300 380,160 240,180 C120,198 100,280 -30,290',
         'M1320,450 C1140,470 1020,520 880,480 C760,446 700,300 560,300 C420,300 380,160 240,180 C120,198 100,280 -30,290'],
  plots:[[270,256],[500,206],[170,291],[367,305],[611,213],[760,303],[96,153],[409,144],[519,375],[630,401],[210,106]],
  waves:[
   [G('runner',16,0.45,0,0),G('beetle',6,1.5,2,1)],
   [G('harpy',10,0.8,0,1),G('bearer',2,4,2,0),G('jackal',14,0.6,3,0)],
   [G('scarab',5,2.8,0,0),G('shaman',4,3,2,1)],
   [G('beetle',12,1.1,0,0),G('beetle',12,1.1,0,1)],
   [G('brute',8,1.3,0,1),G('bearer',3,3,2,1),G('imp',16,0.5,4,0)],
   [G('colossus',2,8,0,0),G('colossus',2,8,4,1),G('harpy',11,0.8,6,0)],
   [G('runner',26,0.3,0,0),G('beetle',14,0.9,3,1),G('bearer',3,3,6,0)],
   [G('scarab',8,2.2,0,1),G('shaman',6,2.5,3,1),G('bearer',3,3,4,0)],
   [G('titan',1,0,0,1),G('brute',8,1.2,3,0),G('harpy',10,0.8,6,1)],
   [G('colossus',2,7,0,0),G('beetle',14,0.9,2,1),G('bearer',3,3,4,0),G('shaman',4,3,8,1)]
  ]},
 {id:16,hp:0.9,name:'The Sunken Temple',blurb:'One road coils through the drowned temple. Long, slow, and every bend is yours.',theme:'ruins',gold:620,act:3,
  paths:['M1320,500 C1150,520 1100,400 1180,300 C1250,200 1120,90 980,120 C840,150 880,330 740,360 C600,390 560,140 420,150 C280,160 340,420 200,430 C100,438 60,340 -30,330'],
  plots:[[444,248],[1089,224],[193,339],[722,270],[979,202],[633,203],[798,190],[525,319],[922,291],[242,246],[377,338],[92,298]],
  waves:[
   [G('jackal',20,0.6),G('bearer',2,5,3)],
   [G('beetle',14,1)],
   [G('harpy',18,0.55),G('runner',16,0.4,4)],
   [G('scarab',6,2.6),G('bearer',2,5,2),G('shaman',4,3,4)],
   [G('brute',12,1.1),G('imp',20,0.45,3)],
   [G('colossus',3,6),G('beetle',14,0.9,4)],
   [G('runner',34,0.28),G('harpy',16,0.6,4),G('bearer',3,3,6)],
   [G('scarab',8,2.2),G('shaman',6,2.5,2),G('beetle',16,0.8,6)],
   [G('brute',14,0.9),G('bearer',4,3,2),G('colossus',2,8,8)],
   [G('titan',1,0),G('titan',1,0,14),G('beetle',20,0.7,4),G('harpy',20,0.5,8)]
  ]},
 {id:17,hp:0.92,name:'Glass Desert',blurb:'Lightning turned the sand to glass. Three roads cross it, and all of them lead to you.',theme:'sand',gold:660,act:3,
  paths:['M1320,110 C1150,100 1060,180 930,200 C800,220 720,260 600,270 C460,282 400,200 280,220 C160,240 120,320 -30,320',
         'M760,-30 C740,80 680,200 600,270 C460,282 400,200 280,220 C160,240 120,320 -30,320',
         'M1320,470 C1160,480 1060,400 920,390 C780,380 700,320 600,270 C460,282 400,200 280,220 C160,240 120,320 -30,320'],
  plots:[[543,197],[307,295],[97,210],[203,331],[415,318],[571,343],[443,163],[193,163],[104,377],[310,139],[835,300],[772,155]],
  waves:[
   [G('jackal',12,0.7,0,0),G('runner',12,0.45,2,1),G('jackal',12,0.7,3,2)],
   [G('beetle',10,1.2,0,0),G('harpy',8,0.9,2,1),G('beetle',10,1.2,3,2)],
   [G('brute',8,1.3,0,2),G('bearer',3,3,2,2),G('scarab',4,3,3,0)],
   [G('shaman',5,2.5,0,0),G('imp',20,0.45,2,1),G('runner',20,0.35,4,2)],
   [G('colossus',2,7,0,0),G('colossus',2,7,3,2),G('harpy',10,0.8,4,1)],
   [G('beetle',16,0.8,0,1),G('bearer',4,3,2,0),G('brute',10,1.1,4,0)],
   [G('scarab',8,2.2,0,2),G('shaman',6,2.5,2,2),G('runner',26,0.3,6,1)],
   [G('titan',1,0,0,0),G('bearer',4,3,4,0),G('beetle',18,0.8,6,2)],
   [G('harpy',12,0.7,0,1),G('brute',9,1.2,3,0),G('brute',9,1.2,3,2)],
   [G('colossus',2,7,0,0),G('colossus',2,7,2,2),G('bearer',4,3,4,1),G('shaman',5,2.5,8,0)],
   [G('titan',1,0,0,2),G('beetle',18,0.7,3,0),G('scarab',6,2.4,6,1),G('harpy',10,0.8,10,2)]
  ]},
 {id:18,hp:0.95,name:'The Brood Pit',blurb:'The beetles come from one place. The Brood Mother waits at the bottom of it.',theme:'clay',gold:720,act:3,
  paths:['M1320,170 C1150,150 1080,280 940,290 C800,300 760,170 620,170 C480,170 500,350 360,370 C230,388 200,300 -30,300',
         'M1320,480 C1170,500 1060,440 940,290 C800,300 760,170 620,170 C480,170 500,350 360,370 C230,388 200,300 -30,300'],
  plots:[[612,248],[361,290],[895,209],[712,281],[101,392],[255,278],[912,368],[1083,328],[432,209],[803,155],[539,330],[206,426]],
  waves:[
   [G('beetle',16,0.8,0,0),G('jackal',16,0.6,2,1)],
   [G('harpy',16,0.6,0,1),G('bearer',3,3,2,0),G('brute',8,1.3,3,0)],
   [G('scarab',6,2.5,0,0),G('scarab',6,2.5,2,1),G('shaman',5,2.5,4,0)],
   [G('runner',30,0.3,0,0),G('beetle',16,0.8,2,1)],
   [G('colossus',3,6,0,1),G('bearer',4,3,2,1),G('imp',24,0.4,6,0)],
   [G('brute',14,0.9,0,0),G('harpy',20,0.5,3,1),G('shaman',6,2.5,6,0)],
   [G('titan',1,0,0,0),G('beetle',20,0.7,4,1),G('bearer',4,3,6,0)],
   [G('scarab',10,1.8,0,1),G('colossus',3,6,3,0),G('runner',30,0.3,6,1)],
   [G('harpy',26,0.45,0,0),G('brute',14,0.9,2,1),G('bearer',5,2.5,4,1),G('shaman',8,2,8,0)],
   [G('titan',1,0,0,1),G('colossus',3,6,4,0),G('beetle',24,0.6,6,0)],
   [G('brood',1,0,0,0),G('bearer',4,4,8,1),G('harpy',20,0.6,12,1),G('colossus',2,10,18,0)]
  ]}
];
// Unlocks come only from war chests. PITY: a new warband is guaranteed after this many draws without one.
const PITY = 6;

const THEMES = {
 grass:{ground:'#97b356',blobs:['#a6c163','#8aa64c','#a3bd5e'],tuft:'#6f8c3a',flowers:['#f3ead2','#f2c84b','#e0736b'],decor:['cypress','cypress_s','olive','bush','bush','rock'],edge:'#5f7d30'},
 dry:{ground:'#cdb57a',blobs:['#d8c28a','#bfa66a','#d2bb80'],tuft:'#9a8a4a',flowers:['#f3ead2','#e0736b'],decor:['olive','olive','rock','rock','cactus','bush'],edge:'#8f7d3e'},
 clay:{ground:'#c79a6a',blobs:['#d2a878','#b88758','#cf9f6e'],tuft:'#8f6a3a',flowers:['#f3ead2'],decor:['redrock','redrock','rock','cactus','olive'],edge:'#8a5e34'},
 ruins:{ground:'#9fb35e',blobs:['#adc06c','#8fa452','#a7ba66'],tuft:'#6f8c3a',flowers:['#f3ead2','#f2c84b'],decor:['column','column_b','cypress','olive','rock','bush'],edge:'#5f7d30'},
 snow:{ground:'#e6ecee',blobs:['#f4f7f8','#d3dde2','#dde5e8'],tuft:'#8aa0a8',flowers:['#ffffff','#b8cad2'],decor:['pine_snow','pine_snow','pine_snow','snowrock','rock'],edge:'#9fb2ba',road:['#a99a84','#c8bba4','#d9cfbd'],snow:1},
 sand:{ground:'#dcc38a',blobs:['#e6d09a','#cfb377','#e2ca92'],tuft:'#a89458',flowers:['#f3ead2','#e0736b'],decor:['palm','palm','dune','dune','rock','cactus','redrock'],edge:'#a8894a'},
 coast:{ground:'#b9c27a',blobs:['#c8cf8c','#a9b26a','#d8d2a0'],tuft:'#7f8c4a',flowers:['#f3ead2','#e0736b','#9fc4e0'],decor:['cypress','olive','rock','bush','bush'],edge:'#6f7d3a'}
};

const DATA = {ATK,UNITS,TIERS,WARBANDS,WARBAND_ORDER,STARTER,RANKS,CARD,ENEMIES,POWERS,LEVELS,PITY,THEMES,SKILLS,HEROES,HERO_XP,HERO_GROW,DIFF,COUNCIL,FOE_TIPS,WEEKLY,weeklyFor,weekNow};
if (typeof module !== 'undefined') module.exports = DATA; else root.DATA = DATA;
})(this);
