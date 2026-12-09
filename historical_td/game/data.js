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
 jarl:{name:'Jarl',hp:360,dmg:28,cd:1.1,sc:0.36,resp:12,atk:'bigsweep',spin:1}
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
  blurb:'Axe sweeps that hit hard. At rank 3 the gold-helm jarl joins and spins into crowds.'}
};
const WARBAND_ORDER = ['levy','archery','privateer','comanche','norman','landsknecht','aztec','viking'];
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
  tint:{'#c56d3e':'#6e6a7a','#93492a':'#4a4656','#e7a56b':'#9a96a8','#ffc24a':'#ff6a3a'}}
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
  ]}
];
// Unlocks come only from war chests. PITY: a new warband is guaranteed after this many draws without one.
const PITY = 6;

const THEMES = {
 grass:{ground:'#97b356',blobs:['#a6c163','#8aa64c','#a3bd5e'],tuft:'#6f8c3a',flowers:['#f3ead2','#f2c84b','#e0736b'],decor:['cypress','cypress_s','olive','bush','bush','rock'],edge:'#5f7d30'},
 dry:{ground:'#cdb57a',blobs:['#d8c28a','#bfa66a','#d2bb80'],tuft:'#9a8a4a',flowers:['#f3ead2','#e0736b'],decor:['olive','olive','rock','rock','cactus','bush'],edge:'#8f7d3e'},
 clay:{ground:'#c79a6a',blobs:['#d2a878','#b88758','#cf9f6e'],tuft:'#8f6a3a',flowers:['#f3ead2'],decor:['redrock','redrock','rock','cactus','olive'],edge:'#8a5e34'},
 ruins:{ground:'#9fb35e',blobs:['#adc06c','#8fa452','#a7ba66'],tuft:'#6f8c3a',flowers:['#f3ead2','#f2c84b'],decor:['column','column_b','cypress','olive','rock','bush'],edge:'#5f7d30'}
};

const DATA = {ATK,UNITS,TIERS,WARBANDS,WARBAND_ORDER,STARTER,RANKS,CARD,ENEMIES,POWERS,LEVELS,PITY,THEMES};
if (typeof module !== 'undefined') module.exports = DATA; else root.DATA = DATA;
})(this);
