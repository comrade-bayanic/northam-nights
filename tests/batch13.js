// OBSOLETE (superseded by test-batch15.js): measured the old spearman SAWING execution, replaced by the wild telegraphed swing + spinning launch. Kept for history; do not run.
const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
if (!G.state().started) G.startGame();
await sleep(500);
G.buildLevel(1); G.enemies.length = 0; G.heads.length = 0; G.corpses.length = 0;
G.teleport(840,648); G.player.facing = 0; G.player.vx=0; G.player.vy=0; G.player.invulnT=9999; G.player.hp=G.player.maxHp;
await sleep(350);
const h = G.spawnEnemyNear(912,648,'spear');
h.hp=1; h.state='stunned'; h.stunT=60; h.atkCd=999; h.speed=0; h.moveA=Math.PI;
const stabBase = (G.soundStats().spearStab||0);
let started=false; const t0=Date.now();
while (Date.now()-t0 < 30000){ if (G.execution()) { started=true; break; } if (G.state().swingCd<=0) G.swing(0); await sleep(90); }
if (!started) throw new Error('spear execution never started');
const wrap=(a)=>{ while(a>Math.PI)a-=Math.PI*2; while(a<-Math.PI)a+=Math.PI*2; return a; };
let minOff=99, maxOff=-99, prev=null, prevDir=0, reversals=0, lowCross=0, highCross=0, wasLow=false, wasHigh=false, deadAtT=null;
const t1=Date.now();
while (Date.now()-t1 < 45000){
  const ex = G.execution(); if (!ex) break;
  if (ex.t>=0.3 && ex.t<=1.05){
    const ang = Math.atan2(h.y-G.player.y, h.x-G.player.x);
    const off = wrap(G.swordAngleNow()-ang);
    minOff=Math.min(minOff,off); maxOff=Math.max(maxOff,off);
    if (prev!==null){ const d=off-prev; if (Math.abs(d)>0.04){ const dir=Math.sign(d); if (prevDir!==0 && dir!==prevDir) reversals++; prevDir=dir; } }
    prev=off;
    if (off<0.1 && !wasLow){ lowCross++; wasLow=true; } if (off>0.3) wasLow=false;
    if (off>0.8 && !wasHigh){ highCross++; wasHigh=true; } if (off<0.7) wasHigh=false;
  }
  if (h.dead && deadAtT===null) deadAtT=ex.t;
  await sleep(45);
}
R.saw = { minOff:+minOff.toFixed(2), maxOff:+maxOff.toFixed(2), range:+(maxOff-minOff).toFixed(2), reversals, lowCross, highCross, deadAtT: deadAtT&&+deadAtT.toFixed(2), totalStabBeats:(G.soundStats().spearStab||0)-stabBase, mikiCorpse:G.corpses.some(c=>c.miki) };
if (!(R.saw.range>=0.85)) throw new Error('sawing range too small (old thrust pulse?): '+JSON.stringify(R.saw));
if (!(R.saw.minOff<0.05 && R.saw.maxOff>0.8)) throw new Error('blade does not whip across both extremes: '+JSON.stringify(R.saw));
if (!(R.saw.reversals>=5)) throw new Error('not enough back-and-forth reversals: '+JSON.stringify(R.saw));
if (!(R.saw.lowCross>=3 && R.saw.highCross>=2)) throw new Error('blade does not repeatedly cross both extremes: '+JSON.stringify(R.saw));
if (!(R.saw.deadAtT>=0.95 && R.saw.deadAtT<=1.3)) throw new Error('kill timing moved: '+R.saw.deadAtT);
if (R.saw.totalStabBeats!==3) throw new Error('beat sounds changed: '+R.saw.totalStabBeats);
if (!R.saw.mikiCorpse) throw new Error('no miki corpse');
return R;
