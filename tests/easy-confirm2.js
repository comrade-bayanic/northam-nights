// Easy edge re-check after refund fix + Regular boundary regression spot-checks.
// Run after page_refresh: page_eval {path:"scratch/test-easy-confirm2.js", reload:true}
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
  const remW = remHitTarget-(strikeDur-0.08);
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
  G.tryDeflect();
  const t0 = Date.now(); let outcome = "TIMEOUT";
  while (Date.now()-t0 < 15000){
    if (e.state==="stunned"){ outcome = "PARRY"; break; }
    if (e.struck && (e.state==="recover" || e.state==="idle")){ outcome = (G.player.hp<hpBefore) ? "HIT" : "DEFLECT"; break; }
    if (G.player.hp<hpBefore){ outcome = "HIT"; break; }
    await sleep(25);
  }
  return {diff, remHit:remHitTarget, outcome};
}
log.push({section:"easy spear deflect edge .59 (was HIT)", easy: await trial("easy",0.55,0.22,0.59)});
log.push({section:"easy spear deflect .57", easy: await trial("easy",0.55,0.22,0.57)});
log.push({section:"easy knight parry edge .33 (was DEFLECT)", easy: await trial("easy",0.4,0.16,0.33)});
log.push({section:"regular knight deflect edge .39", regular: await trial("regular",0.4,0.16,0.39)});
log.push({section:"regular knight past deflect .41", regular: await trial("regular",0.4,0.16,0.41)});
log.push({section:"regular spear deflect edge .39", regular: await trial("regular",0.55,0.22,0.39)});
log.push({section:"regular spear past deflect .41", regular: await trial("regular",0.55,0.22,0.41)});
G.setDifficulty("regular");
return log;
