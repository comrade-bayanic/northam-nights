// EASY MODE behavioral confirmation: same staged press-to-impact intervals on Regular vs Easy.
// Regular: parry <=0.22, deflect <=0.40. Easy (x1.5): parry <=0.33, deflect <=0.60.
// Run after page_refresh: page_eval {path:"scratch/test-easy-confirm.js", reload:true}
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

async function trial(diff, windupDur, strikeDur, remHitTarget){
  G.setDifficulty(diff);
  const hd = strikeDur-0.08;
  const remW = remHitTarget-hd;
  if (remW<0 || remW>windupDur) return {diff, remHit:remHitTarget, outcome:"UNREACHABLE"};
  await poll(()=>G.guardState().guardCd<=0 && G.guardState().guardT<=0, 25000, "cd ready");
  G.enemies.length = 0;
  G.player.hp = G.player.maxHp; G.player.dead = false; G.player.invulnT = 0;
  G.teleport(840, 648);
  G.player.facing = 0;
  await sleep(30);
  const e = G.spawnEnemyNear(G.player.x+52, G.player.y, "knight");
  e.speed = 0; e.atkCd = 99; e.state = "windup";
  e.windupDur = windupDur; e.windupT = remW; e.strikeDur = strikeDur;
  const hpBefore = G.player.hp;
  const ok = G.tryDeflect(); // SAME tick as staging
  const t0 = Date.now(); let outcome = "TIMEOUT";
  while (Date.now()-t0 < 15000){
    if (e.state==="stunned"){ outcome = "PARRY"; break; }
    if (e.struck && (e.state==="recover" || e.state==="idle")){ outcome = (G.player.hp<hpBefore) ? "HIT" : "DEFLECT"; break; }
    if (G.player.hp<hpBefore){ outcome = "HIT"; break; }
    await sleep(25);
  }
  const ds = G.difficultyState();
  return {diff, guardDur:ds.guardDur, perfectWin:ds.perfectWin, remHit:remHitTarget, raiseOk:ok, outcome};
}

// Knight (windup .40, hd .08): remHit .28 = Regular deflect / Easy parry; .44 = Regular hit / Easy deflect
log.push({section:"knight parry-theft (.28)", regular: await trial("regular",0.4,0.16,0.28), easy: await trial("easy",0.4,0.16,0.28)});
log.push({section:"knight deflect-salvage (.44)", regular: await trial("regular",0.4,0.16,0.44), easy: await trial("easy",0.4,0.16,0.44)});
// Easy boundaries: .33 parry / .34 deflect (knight)
log.push({section:"easy parry edge .33", easy: await trial("easy",0.4,0.16,0.33)});
log.push({section:"easy past parry .34", easy: await trial("easy",0.4,0.16,0.34)});
// Spear (windup .55, hd .14): remHit .30 deflect->parry; .55 hit->deflect; .59 hit->deflect
log.push({section:"spear parry-theft (.30)", regular: await trial("regular",0.55,0.22,0.30), easy: await trial("easy",0.55,0.22,0.30)});
log.push({section:"spear deflect-salvage (.55)", regular: await trial("regular",0.55,0.22,0.55), easy: await trial("easy",0.55,0.22,0.55)});
log.push({section:"spear easy deflect edge (.59)", easy: await trial("easy",0.55,0.22,0.59)});
log.push({section:"spear easy past deflect (.61)", easy: await trial("easy",0.55,0.22,0.61)});
// controls: Regular still parries at .20; Easy still gets hit past .60 (spear .65)
log.push({section:"control regular parry .20", regular: await trial("regular",0.4,0.16,0.20)});
log.push({section:"control easy too-early .65 spear", easy: await trial("easy",0.55,0.22,0.65)});
G.setDifficulty("regular");
return log;
