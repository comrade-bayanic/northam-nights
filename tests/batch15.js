// Spearman execution: wild telegraphed swing -> spinning launch (replaces the old sawing; test-batch13 is obsolete)
const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
if (!G.state().started) G.startGame();
await sleep(500);

// pure timeline shape: coil to >=+1.95, hold-ish, then ONE monotonic whip to <=-1.2 (no sawing reversals)
{
  const offs = [];
  for (let t=0; t<=1.55; t+=0.02) offs.push(G.spearSwingOff(t));
  const wind = offs.slice(0, 27); // t < 0.54
  const swing = offs.slice(26, 51); // 0.52..1.00
  let reversals = 0;
  for (let i=2;i<swing.length;i++){ const d1=swing[i-1]-swing[i-2], d2=swing[i]-swing[i-1]; if ((d1>0.001&&d2<-0.001)||(d1<-0.001&&d2>0.001)) reversals++; }
  const poseEnd = G.spearSpinPose({ang:0, spin:1, dist:170}, 9999);
  const poseMid = G.spearSpinPose({ang:0, spin:1, dist:170}, 260);
  R.timeline = { windMax:+Math.max(...wind).toFixed(2), swingMin:+Math.min(...swing).toFixed(2), swingReversals:reversals, spinEndDx:Math.round(poseEnd.dx), spinEndRot:+poseEnd.rot.toFixed(2), spinMidDx:Math.round(poseMid.dx) };
  if (!(R.timeline.windMax>=1.9)) throw new Error('timeline: windup coil too small '+R.timeline.windMax);
  if (!(R.timeline.swingMin<=-1.2)) throw new Error('timeline: whip follow-through too small '+R.timeline.swingMin);
  if (reversals>1) throw new Error('timeline: swing not monotonic (sawing?) reversals='+reversals);
  if (!(poseEnd.dx>=165 && poseEnd.rot>Math.PI*4)) throw new Error('spin pose: end wrong '+JSON.stringify(R.timeline));
}

G.buildLevel(1); G.enemies.length = 0; G.corpses.length = 0;
G.teleport(840,648); G.player.facing = 0; G.player.vx=0; G.player.vy=0; G.player.invulnT=9999; G.player.hp=G.player.maxHp;
await sleep(350);
const h = G.spawnEnemyNear(912,648,'spear');
h.hp=1; h.state='stunned'; h.stunT=60; h.atkCd=999; h.speed=0; h.moveA=Math.PI;
const windBase=(G.soundStats().spearWind||0), swingBase=(G.soundStats().spearSwing||0);
const t0=Date.now();
while (Date.now()-t0<30000 && !G.execution()){ if (G.state().swingCd<=0) G.swing(0); await sleep(100); }
if (!G.execution()) throw new Error('spear execution never started');
const normA=(x)=>{ while(x>Math.PI)x-=Math.PI*2; while(x<-Math.PI)x+=Math.PI*2; return x; };
let windupSeen=false, deadAtT=null, killAng=null;
const t1=Date.now();
while (Date.now()-t1<45000){
  const ex=G.execution();
  if (!ex) break;
  const off=normA(G.swordAngleNow()-G.player.facing);
  if (!h.dead && off>=1.75) windupSeen=true;
  if (h.dead && deadAtT===null){ deadAtT=ex.t; killAng=Math.atan2(h.y-G.player.y,h.x-G.player.x); }
  await sleep(50);
}
await sleep(800);
const c=G.corpses.find(x=>x.miki&&x.spinFly);
R.live = { windupSeen, deadAtT:deadAtT!==null?+deadAtT.toFixed(2):null, windSound:(G.soundStats().spearWind||0)-windBase, swingSound:(G.soundStats().spearSwing||0)-swingBase,
  corpse: c?{ang:+c.spinFly.ang.toFixed(2), killAng:killAng!==null?+killAng.toFixed(2):null, spin:c.spinFly.spin, dist:Math.round(c.spinFly.dist)}:null };
if (!windupSeen) throw new Error('live: telegraphed coil never seen');
if (!(deadAtT>=0.9&&deadAtT<=1.15)) throw new Error('live: kill t off '+deadAtT);
if (!c) throw new Error('live: no spin-fly corpse');
if (!(c.spinFly.dist>=145)) throw new Error('live: spin dist small '+c.spinFly.dist);
// launch direction must point AWAY from the player (player->enemy axis at kill)
let dAng = Math.abs(((c.spinFly.ang-killAng+Math.PI*3)%(Math.PI*2))-Math.PI);
if (!(dAng<0.6)) throw new Error('live: spin launch not away from player, dAng='+dAng.toFixed(2));
return R;
