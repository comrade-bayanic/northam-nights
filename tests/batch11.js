const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
if (!G.state().started) G.startGame();
await sleep(500);

function stage(){
  G.buildLevel(1); G.enemies.length = 0; G.heads.length = 0; G.corpses.length = 0;
  G.teleport(840,648); G.player.facing = 0; G.player.vx=0; G.player.vy=0; G.player.invulnT=9999; G.player.hp=G.player.maxHp;
}
async function swingUntilExec(timeout){
  const t0 = Date.now();
  while (Date.now()-t0 < timeout){
    if (G.execution()) return true;
    if (G.state().swingCd<=0) G.swing(0);
    await sleep(100);
  }
  return !!G.execution();
}

// ---- A. spear: 3 rapid stabs (beats before the kill), kill on the third ----
{
  stage(); await sleep(350);
  const h = G.spawnEnemyNear(912,648,'spear');
  h.hp=1; h.state='stunned'; h.stunT=60; h.atkCd=999; h.speed=0; h.moveA=Math.PI;
  const swingBase = (G.soundStats().spearSwing||0);
  if (!await swingUntilExec(30000)) throw new Error('A: spear execution never started');
  R.spear = { style:G.execution().style, dur:G.execution().dur };
  const normA=(x)=>{ while(x>Math.PI)x-=Math.PI*2; while(x<-Math.PI)x+=Math.PI*2; return x; };
  let windupSeen=false, swingSeen=false, deadAtT=null, maxT=0;
  const t0=Date.now();
  while (Date.now()-t0 < 45000){
    const ex = G.execution();
    if (!ex) break;
    maxT = Math.max(maxT, ex.t);
    const off = normA(G.swordAngleNow()-G.player.facing);
    if (!h.dead && off>=1.75) windupSeen=true; // telegraphed coil: blade way back while he lives
    if (off<=-0.9) swingSeen=true; // the whip followed through across
    if (h.dead && deadAtT===null) deadAtT=ex.t;
    await sleep(60);
  }
  const sc = G.corpses.find(x=>x.miki);
  R.spear = { ...R.spear, windupSeen, swingSeen, deadAtT: deadAtT&&+deadAtT.toFixed(2), maxT:+maxT.toFixed(2), swingSound:(G.soundStats().spearSwing||0)-swingBase, spinCorpse: !!(sc&&sc.spinFly), spinDist: sc&&sc.spinFly?Math.round(sc.spinFly.dist):null };
  if (!(R.spear.windupSeen && R.spear.swingSeen)) throw new Error('A: windup/swing not seen while alive '+JSON.stringify(R.spear));
  if (!(R.spear.deadAtT>=0.9 && R.spear.deadAtT<=1.15)) throw new Error('A: kill t off '+R.spear.deadAtT);
  if (!sc || !sc.spinFly || !(sc.spinFly.dist>=140)) throw new Error('A: no spin-fly corpse '+JSON.stringify(R.spear));
}

// ---- B. archer: bisect corpse has a tossed torso (offset + distance) ----
{
  stage(); await sleep(350);
  const h = G.spawnEnemyNear(912,648,'archer');
  h.hp=1; h.state='stunned'; h.stunT=60; h.atkCd=999; h.speed=0; h.moveA=Math.PI;
  if (!await swingUntilExec(30000)) throw new Error('B: archer execution never started');
  const t0=Date.now();
  while (Date.now()-t0 < 45000 && G.execution()) await sleep(100);
  await sleep(700);
  const c = G.corpses.find(x=>x.bisect);
  R.archer = { corpseFound: !!c, torsoToss: c?c.torsoToss:null };
  if (!c) throw new Error('B: no bisect corpse');
  if (!c.torsoToss || !(c.torsoToss.dist>=54)) throw new Error('B: torsoToss missing/small '+JSON.stringify(c.torsoToss));
}

// ---- C. boss: decapitation (head + death at slash), then exactly 2 more strikes, exec ends ~1.25 ----
{
  stage(); await sleep(350);
  const b = G.spawnEnemy({boss:true,bossStyle:1});
  b.x=912; b.y=648; b.moveA=Math.PI; b.speed=0; b.atkCd=999; b.rollCdT=999;
  b.hp=4; b.state='stunned'; b.stunT=60; // <=30% of 20 and lethal to a x4 riposte
  if (!await swingUntilExec(30000)) throw new Error('C: boss execution never started');
  R.boss = { style:G.execution().style, dur:G.execution().dur };
  let headAtT=null, deadAtT=null, maxT=0;
  const t0=Date.now();
  while (Date.now()-t0 < 45000){
    const ex = G.execution();
    if (!ex) break;
    maxT = Math.max(maxT, ex.t);
    if (headAtT===null && G.heads.length>0) headAtT=ex.t;
    if (deadAtT===null && b.dead) deadAtT=ex.t;
    await sleep(80);
  }
  R.boss = { ...R.boss, headAtT:headAtT&&+headAtT.toFixed(2), deadAtT:deadAtT&&+deadAtT.toFixed(2), maxT:+maxT.toFixed(2), strikes:G.soundStats().bossStrike||0 };
  if (!(R.boss.headAtT>=0.55 && R.boss.headAtT<=0.85)) throw new Error('C: decap head t off '+R.boss.headAtT);
  if (!(R.boss.deadAtT>=0.55 && R.boss.deadAtT<=0.85)) throw new Error('C: boss death t off '+R.boss.deadAtT);
  if (R.boss.strikes !== 2) throw new Error('C: bossStrike count '+R.boss.strikes);
  if (!(R.boss.maxT>=1.1 && R.boss.maxT<=1.45)) throw new Error('C: boss exec maxT off '+R.boss.maxT);
}

// ---- D. audio: live path counts cues; WAV fallback renders + plays when invoked ----
{
  stage(); await sleep(350);
  const before = G.audioState();
  const k = G.spawnEnemyNear(912,648,'knight');
  k.hp=99; k.atkCd=999; k.speed=0; k.state='idle'; k.moveA=Math.PI;
  const hitBase = (G.soundStats().hit||0);
  const t0=Date.now();
  while (Date.now()-t0<30000 && (G.soundStats().hit||0)<hitBase+1){ if (G.state().swingCd<=0) G.swing(0); await sleep(120); }
  R.audioLive = { before, after:G.audioState(), hitDelta:(G.soundStats().hit||0)-hitBase, knightHp:k.hp };
  if (R.audioLive.hitDelta<1) throw new Error('D: live hit cue never counted');
  // fallback path: render blip + noise cues to cached WAVs and play them
  const fb0 = G.audioState().fallbackCues;
  G.fallbackBlip(880,440,0.15,"sine",0.2);
  G.fallbackNoise(0.15,"bandpass",1800,700,0.2);
  G.fallbackBlip(880,440,0.15,"sine",0.2); // cache hit on repeat
  await sleep(1200);
  R.audioFallback = G.audioState();
  R.audioFallbackDelta = R.audioFallback.fallbackCues - fb0;
  if (R.audioFallbackDelta<2) throw new Error('D: fallback never played, delta='+R.audioFallbackDelta);
  if (!(R.audioFallback.fallbackCached>=2)) throw new Error('D: fallback not cached '+JSON.stringify(R.audioFallback));
}
return R;
