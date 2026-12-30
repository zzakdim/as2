/* A test player who plays like Lin: holds the sand, saves for the mid-fight charm in every fight, then sends everything.
   The other tools' players rarely buy it, and so missed how strong it was. Run this after any change to charms or opponents.
     node tools/spender.js now 24 lin                      picks the best charms
     BUILD=nipper node tools/spender.js crabs 24 lin       raises and spams Nippers
     CAP=shelly BUILD=squirt,mantis node tools/spender.js shelly 24 lin
     node tools/spender.js average 24 avg                  an average player
     GIVE=destiny node tools/spender.js one 24 lin       starts with that charm, to weigh it
     POWER=ball node tools/spender.js ball 24 lin       with another power than the bucket
     DAILY=1 node tools/spender.js day 120 lin          the Daily Tide, one try on each of 120 days: castles beaten, and wins by captain and power
     DAILY=1 LIST=1 TRY=2 ...                         also lists every day, with the test player's other choices of try 2
     K='{"heat":3}' node tools/spender.js hard 24 lin      with three mutations
   Prints levels beaten (tenth, half, nine tenths of runs, and the mean with its error), then per band of levels: wins, wins with under 5% castle lost ("walk"),
   castle lost, fights with a bought charm and when, seconds, charms (own v theirs), shells at the start, and the lead on the sand. */
const DY={},ALL=[];const [,,label,N0,who]=process.argv,S=require('../game/sim.js');const R=S.run,N=+N0;
const BEST=['destiny','king','giants','golden','cannon','never','pairs','flood','leech','buddy','combo','home','bowl','full','vanish','glass','twin','sticky','shower','shells','claws','magnet','sale','feet','drum','gasp','brink','surf','nest','thorns','barrel','legs','bolt','gull','brigade','ice','shock','spout','pail','crew','patch','tight'];
const avg=who==='avg',m=avg?{think:1,smart:.6,greed:.3}:{think:.2,smart:1,greed:.2},L={},got=[],lin=who.startsWith('lin'),noc=who==='lin-nochest'||who==='lin-nocharm',none=who==='lin-nocharm';
const PREF=(process.env.BUILD||'').split(',').filter(Boolean),IDLE=process.env.IDLE,MAXL=+process.env.MAXL||30;const KN=JSON.parse(process.env.K||'{}');const val=u=>S.UNITS[u.type].cost*(.4+.6*u.hp/u.max);
for(let i=0;i<N;i++){const s=process.env.DAYS?R.daily(...process.env.DAYS.split(',')[i].split(':').map((x,j)=>j?+x:x)):process.env.DAILY?R.daily(new Date(Date.UTC(2026,11,31+i)).toISOString().slice(0,10)):R.create(i*211+77,process.env.BEACH,process.env.CAP,+KN.heat||0,process.env.POWER),d={rng:i*7+1+(+process.env.TRY||0)*1e5};let me=S.brain(m),foe=null,a=null;for(const k of (process.env.GIVE||'').split(',').filter(Boolean))s.run.mods[0][k]=1;
 const close=w=>{const l=L[s.run.level]=L[s.run.level]||{n:0,w:0,lost:0,easy:0,t:0,buy:0,ch:0,fch:0,lead:0,at:0,atn:0};l.n++;l.w+=w;const lost=Math.max(0,(a.hp-s.sides[0].hp)/s.sides[0].max);l.lost+=lost;l.sh=(l.sh||0)+a.sh;if(w&&lost<.05)l.easy++;l.t+=s.t;l.buy+=a.buy;if(a.buy){l.at+=a.at;l.atn++}l.ch+=a.ch;l.fch+=a.fch;l.lead+=a.lead/a.tk};
 while(s.run.level<=MAXL){
  if(s.over){if(a){close(s.over.winner===0?1:0);a=null}if(s.over.winner||R.swept(s))break;R.advance(s,[]);continue}
  if(s.run.phase==='pick'){const o=s.run.offer;let k=0;
   if(o.kind==='charm'){if(none){s.run.picks.shift();s.run.offer=null;const pk=s.run.picks;if(pk.length&&pk[0]==='unit'){s.run.picks=['unit'];}else s.run.picks=[];/* deal again without a charm */ s.run.rerolls++;s.run.phase='pick';R.reroll(s);continue}
     if(avg){R.choose(s,Math.floor(S.rnd(d)*o.cards.length));continue}const c=s.sides[0].hp<s.sides[0].max*.35&&o.cards.includes('patch')?'patch':o.cards.slice().sort((x,y)=>BEST.indexOf(x)-BEST.indexOf(y))[0];k=o.cards.indexOf(c);if(s.run.rerolls>0&&BEST.indexOf(c)>15){R.reroll(s);continue}}
   else if(PREF.length){const h=s.run.hand;let j=o.cards.findIndex(c=>PREF.includes(c));if(j<0&&s.run.rerolls>0&&s.run.level<4){R.reroll(s);continue}if(j<0&&h.length>=4)j=o.cards.findIndex(c=>h.includes(c));if(j<0&&h.length>=4&&R.canSkip(s)){R.skip(s);continue}k=Math.max(0,j)}
   else{const j=o.cards.findIndex(c=>s.run.hand.includes(c));if(s.run.hand.length>3&&j>=0)k=j}R.choose(s,k);continue}
  if(s.run.phase==='stall'){const r=s.run;let done=0;while(!done){done=1;const o=r.stock.map((c,j)=>[c,j]).filter(([c,j])=>R.canBuy(s,j)&&!(none&&c.kind==='charm')).map(([c,j])=>[c.kind==='mend'?(r.hp<r.max*.45?9:0):c.kind==='charm'?7-BEST.indexOf(c.id)/10:r.hand.includes(c.id)?6:(r.hand.length<5?5:0),j]).sort((x,y)=>y[0]-x[0]);if(o.length&&o[0][0]>1){R.buy(s,o[0][1]);done=0}}R.leave(s);continue}
  if(s.run.phase==='vs'){R.path(s,avg?0:1);foe=S.brain(s.run.foe);me=S.brain(m);R.ready(s)}
  if(!a){const c=o=>Object.values(o).reduce((x,y)=>x+y,0);a={sh:s.sides[0].shells,hp:s.sides[0].hp,buy:0,at:0,tk:0,lead:0,ch:c(s.run.mods[0]),fch:c(s.run.mods[1])}}
  let mine=0,theirs=0,danger=0;for(const u of s.units)if(u.type!=='breakwater'){const v=val(u);if(u.side)theirs+=v;else mine+=v;if(u.side&&Math.abs(u.y-S.frontY(0))<110)danger+=v}
  a.tk++;a.lead+=(mine+20)/(theirs+20);
  if(!noc&&R.canChest(s)&&(lin?1:S.count(s,0)>2&&S.rnd(d)<.03)){a.buy=1;a.at=s.t;R.chest(s);continue}
  // Lin's way: hold a lead first, save the shells for the charm, then pour everything out
  const save=lin&&!noc&&!s.run.chest&&s.run.level%(JSON.parse(process.env.K||'{}').chestEvery||1)===0&&!JSON.parse(process.env.K||'{}').nochest&&danger<20&&mine>=theirs*1.1&&mine>50;
  if(save){const p=s.sides[0];if(S.powerOf(s,0)!=='bucket'){const a=S.aim(s,0);if(a&&a.n>1)S.power(s,0,a.x,a.y)}else if(!(p.bucket>0)){let b=null,mx=1;for(const u of s.units)if(u.side&&u.type!=='breakwater'&&!S.noBucket(s,0,u.y)){let n=0;for(const e of s.units)if(e.side&&e.type!=='breakwater'&&Math.hypot(e.x-u.x,e.y-u.y)<S.BUCKET.r)n++;if(n>mx){mx=n;b=u}}if(b)S.splash(s,0,b.x,b.y)}}else if(IDLE){}else{if(PREF.length&&me.wait<=.05&&S.rnd(d)<.6){const ok=PREF.filter(k=>s.sides[0].hand.includes(k)&&!S.whyNot(s,0,k));if(ok.length)S.send(s,0,ok[Math.floor(S.rnd(d)*ok.length)])}S.think(s,0,me)}
  if(KN.foechest&&!a.fb&&s.t>8&&s.run.phase==='fight'){const q=s.sides[1],c=50+s.run.level*10,f=s.run.foe;a.fsave=(a.fsave||0);if(s.t>KN.foechest){const L0=Object.keys(R.CHARMS).filter(k=>!['patch','crew','tight','golden'].includes(k)&&R.CHARMS[k].tier<=(s.run.level<6?2:3)&&(f.mods[k]||0)<R.CHARMS[k].max);const k=L0[Math.floor(S.rnd(d)*L0.length)];f.mods[k]=(f.mods[k]||0)+1;q.shells=Math.max(0,q.shells-c*.5);a.fb=1;a.fch++;for(const u of s.units)if(u.side)R.outfit(s,u)}}
  S.think(s,1,foe);S.step(s);s.ev.length=0;if(s.t>900)break}
 got.push(R.beaten(s));if(process.env.LIST)console.log(s.run.daily,R.beaten(s));for(const k of [s.run.captain,s.run.power,s.run.twist]){const y=DY[k]=DY[k]||[0,0,0];y[0]++;y[1]+=R.beaten(s);y[2]+=R.swept(s)}ALL.push(R.swept(s)?[s.sides[0].hp/s.sides[0].max,s.run.time+s.t]:null)}
got.sort((x,y)=>x-y);const q=f=>got[Math.min(N-1,Math.floor(N*f))],band=(lo,hi)=>{const z={n:0};for(const k in L)if(k>=lo&&k<=hi)for(const j in L[k])z[j]=(z[j]||0)+L[k][j];return z.n?`win ${(100*z.w/z.n).toFixed(0)} walk ${(100*z.easy/z.n).toFixed(0)} lost ${(100*z.lost/z.n).toFixed(0)} buy ${(100*z.buy/z.n).toFixed(0)}@${z.atn?(z.at/z.atn).toFixed(0):'-'}s ${(z.t/z.n).toFixed(0)}s ch ${(z.ch/z.n).toFixed(1)}v${(z.fch/z.n).toFixed(1)} purse ${(z.sh/z.n).toFixed(0)} lead ${(z.lead/z.n).toFixed(1)}`:'-'};
const avgL=got.reduce((x,y)=>x+y,0)/N,dev=Math.sqrt(got.reduce((x,y)=>x+(y-avgL)**2,0)/N/N);
console.log(`${label} [${who}] ${q(.1)}/${q(.5)}/${q(.9)} mean ${avgL.toFixed(1)}+-${dev.toFixed(1)} | L1-4 ${band(1,4)} | L5-8 ${band(5,8)} | L9-12 ${band(9,12)} | L13+ ${band(13,40)}`);
if(process.env.DAILY&&!process.env.DAYS){const w=ALL.filter(Boolean),mid=j=>w.map(x=>x[j]).sort((a,b)=>a-b)[w.length>>1];console.log('  castles beaten '+[0,1,2,3,4].map(n=>`${n}: ${(100*got.filter(x=>x===n).length/N).toFixed(0)}%`).join('  ')+`  | all four: half have ${(100*mid(0)).toFixed(0)}% castle left, after ${mid(1).toFixed(0)}s`);
 console.log('  per castle '+Object.keys(L).map(k=>`${(100*L[k].w/L[k].n).toFixed(0)}%`).join(' ')+'  | mean castles '+Object.entries(DY).map(([k,y])=>`${k} ${(y[1]/y[0]).toFixed(1)}`).join('  '))}
