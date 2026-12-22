// Telegraph calibration sweep: for each remHit trial, stage a foe at exact windupT,
// press deflect in the SAME tick, classify outcome (parry/deflect/hit/whiff).
// Run after page_refresh: page_eval {path:"scratch/test-telegraph-calib.js", reload:true}
const G = window.__game;
const log = [];
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
async function poll(fn, timeoutMs, label){
  const t0 = Date.now();
  while (Date.now()-t0 < timeoutMs){ const v = fn(); if (v) return v; await sleep(50); }
  throw new Error("timeout: "+label);
}
G.startGame();
await sleep(200);
G.setDifficulty("regular");

async function trial(type, windupDur, strikeDur, remW){
  await poll(()=>G.guardState().guardCd<=0 && G.guardState().guardT<=0, 15000, "cd ready");
  G.enemies.length = 0;
  G.player.hp = G.player.maxHp; G.player.dead = false;
  G.teleport(840, 648);
  G.player.facing = 0; // east
  await sleep(30);
  const d = type==="spear" ? 55 : 52;
  const e = G.spawnEnemyNear(G.player.x+d, G.player.y, type);
  e.speed = 0; e.atkCd = 99; e.state = "windup";
  e.windupDur = windupDur; e.windupT = remW; e.strikeDur = strikeDur;
  const hpBefore = G.player.hp;
  const ok = G.tryDeflect(); // SAME tick as staging: no frame elapses
  const stamp = e._beadFrozenPrW;
  // poll outcome: stunned=parry, struck+recover=deflect/hit, hp tells which
  const t0 = Date.now(); let outcome = "timeout";
  while (Date.now()-t0 < 12000){
    if (e.state==="stunned"){ outcome = "PARRY"; break; }
    if (e.struck && (e.state==="recover" || e.state==="idle")){ outcome = (G.player.hp<hpBefore) ? "HIT" : "DEFLECT"; break; }
    if (G.player.hp<hpBefore){ outcome = "HIT"; break; }
    await sleep(25);
  }
  const hitDelay = strikeDur-0.08;
  return { type, remW:+remW.toFixed(3), remHit:+(remW+hitDelay).toFixed(3), raiseOk:ok, stamp:(stamp==null?null:+stamp.toFixed(4)), outcome, hp:G.player.hp, foeState:e.state };
}

// knight: windupDur .4 strikeDur .16 hitDelay .08; predicted parry iff remHit<=0.22 (remW<=0.14), deflect iff remHit<=0.40
const knightRems = [0.02,0.04,0.06,0.08,0.10,0.11,0.12,0.13,0.14,0.15,0.16,0.18,0.20,0.24,0.28,0.30,0.32,0.36];
log.push({section:"knight", theoryFlipRemHit:0.22, trials:[]});
for (const r of knightRems){ const t = await trial("knight", 0.4, 0.16, r); log[log.length-1].trials.push(t); }
// spear: windupDur .55 strikeDur .22 hitDelay .14; predicted parry remW<=0.08
const spearRems = [0.00,0.02,0.04,0.06,0.08,0.10,0.12,0.14,0.18,0.24];
log.push({section:"spear", theoryFlipRemHit:0.22, trials:[]});
for (const r of spearRems){ const t = await trial("spear", 0.55, 0.22, r); log[log.length-1].trials.push(t); }
return log;
