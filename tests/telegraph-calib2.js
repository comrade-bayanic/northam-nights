// Telegraph calibration sweep v2 (post-fix): every melee class incl bosses + enraged.
// Predicted (continuous theory): PARRY iff remHit<=0.22, DEFLECT iff remHit<=0.40, else HIT.
// Run after page_refresh: page_eval {path:"scratch/test-telegraph-calib2.js", reload:true}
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

async function trial(cls, remHitTarget){
  const hd = cls.strikeDur-0.08;
  const remW = remHitTarget-hd;
  if (remW<0 || remW>cls.windupDur) return {cls:cls.name, remHit:remHitTarget, outcome:"UNREACHABLE (remW "+remW.toFixed(3)+" outside windup)"};
  await poll(()=>G.guardState().guardCd<=0 && G.guardState().guardT<=0, 20000, "cd ready");
  G.enemies.length = 0;
  G.player.hp = G.player.maxHp; G.player.dead = false; G.player.invulnT = 0;
  G.teleport(840, 648);
  G.player.facing = 0;
  await sleep(30);
  const e = G.spawnEnemyNear(G.player.x+52, G.player.y, "knight");
  e.speed = 0; e.atkCd = 99; e.state = "windup";
  e.windupDur = cls.windupDur; e.windupT = remW; e.strikeDur = cls.strikeDur;
  if (cls.boss){ e.isBoss = true; e.bossStyle = cls.bossStyle; e.r = 23; e.hp = e.maxHp = 99; }
  if (cls.enraged) e.enraged = true;
  const hpBefore = G.player.hp;
  const ok = G.tryDeflect(); // SAME tick as staging
  const t0 = Date.now(); let outcome = "TIMEOUT";
  while (Date.now()-t0 < 15000){
    if (e.state==="stunned"){ outcome = "PARRY"; break; }
    if (e.struck && (e.state==="recover" || e.state==="idle")){ outcome = (G.player.hp<hpBefore) ? "HIT" : "DEFLECT"; break; }
    if (G.player.hp<hpBefore){ outcome = "HIT"; break; }
    await sleep(25);
  }
  const pred = remHitTarget<=0.22 ? "PARRY" : remHitTarget<=0.40 ? "DEFLECT" : "HIT";
  return {cls:cls.name, windupDur:cls.windupDur, strikeDur:+cls.strikeDur.toFixed(4), hitDelay:+hd.toFixed(4), remHit:remHitTarget, remW:+remW.toFixed(3), raiseOk:ok, outcome, pred, match:outcome===pred};
}

const CLASSES = [
  {name:"knight", windupDur:0.4, strikeDur:0.16},
  {name:"spear", windupDur:0.55, strikeDur:0.22},
  {name:"heavy", windupDur:0.5, strikeDur:0.18},
  {name:"boss3-normal", windupDur:0.40, strikeDur:0.12, boss:true, bossStyle:3},
  {name:"boss5-normal", windupDur:0.33, strikeDur:0.10, boss:true, bossStyle:5},
  {name:"boss1-enraged", windupDur:0.42/1.2, strikeDur:0.16/1.2, boss:true, enraged:true, bossStyle:1},
  {name:"boss5-enraged", windupDur:0.42/1.8, strikeDur:0.16/1.8, boss:true, enraged:true, bossStyle:5},
];
const TARGETS = [0.14,0.19,0.21,0.22,0.23,0.28,0.37,0.39,0.40,0.41,0.43];
for (const cls of CLASSES){
  const trials = [];
  for (const t of TARGETS) trials.push(await trial(cls, t));
  log.push({cls:cls.name, windupDur:cls.windupDur, strikeDur:cls.strikeDur, trials});
}
return log;
