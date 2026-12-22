const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
window.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
document.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
async function poll(fn,timeout,label){ const t0=Date.now(); while(Date.now()-t0<timeout){ const v=fn(); if(v) return v; await sleep(120);} throw new Error('TIMEOUT '+label); }
function bossNow(){ return G.enemies.find(e=>e.isBoss); }
function keepAlive(){ G.player.invulnT = Math.max(G.player.invulnT||0, 30); const b=bossNow(); if(b) b.atkCd = 999; }

// ---- pristine ----
{ const s=G.state(); R.pristine={layout:s.layout, started:s.started, rolls:G.powerupState()}; }
if (!G.state().started) G.startGame();
await sleep(350);
G.enemies.length = 0;
const dummy = G.spawnEnemyNear(180,180,'knight');

// ---- roll distance base (+40%: rd 0.42) + travel ----
G.teleport(840,648); G.player.facing = 0; G.player.vx=0; G.player.vy=0;
await poll(()=>G.rollState().rollCdT<=0, 6000, 'roll ready base');
const rx0 = G.state().px;
G.tryRoll();
R.rollBase = {rollT:+G.rollState().rollT.toFixed(3), cdTotal:+G.rollState().rollCdT.toFixed(3)};
let rollTravel = 0;
for(let i=0;i<60;i++){ if(G.rollState().rollT<=0) break; rollTravel = Math.max(rollTravel, Math.abs(G.state().px-rx0)); await sleep(50); }
R.rollBase.travelDuringRoll = Math.round(Math.abs(G.state().px-rx0));

// ---- ram boosted distance (grant ram via choice screen) ----
G.presentPowerup('ram'); await sleep(150);
R.screenAfterPresent = G.powerupState();
G.applyPowerupChoice('boss');
R.afterBossChoice = G.powerupState();
await sleep(200);
G.teleport(840,648); G.player.facing = 0; G.player.vx=0; G.player.vy=0;
await poll(()=>G.rollState().rollCdT<=0, 8000, 'roll ready ram');
G.tryRoll();
R.rollRam = {rollT:+G.rollState().rollT.toFixed(3)};

// ---- spoil stacks: rolldist +25%, rollcd -25% ----
await poll(()=>G.rollState().rollCdT<=0, 8000, 'roll ready mods');
G.presentPowerup('axe'); G.applyPowerupChoice('rolldist');
R.afterRollDistPick = G.powerupState();
G.setRollMods(1.25, 1); // cd mul still 1 for clean rd measure (pick counted above; reset mods only)
G.teleport(840,648); G.player.facing = 0;
G.tryRoll();
R.rollModded = {rollT:+G.rollState().rollT.toFixed(3)}; // expect 0.42*1.25=0.525
G.setRollMods(1, 0.75);
await poll(()=>G.rollState().rollCdT<=0, 8000, 'roll ready cdmod');
// NOTE: rollCdT is still counting from the modded roll above with old mul; just measure next roll
G.tryRoll();
R.rollCdModded = {rollT:+G.rollState().rollT.toFixed(3), cdTotal:+G.rollState().rollCdT.toFixed(3)}; // expect rd 0.42 + 0.75 = 1.17
G.setRollMods(1,1);
await poll(()=>G.rollState().rollCdT<=0, 8000, 'roll ready reset');

// ---- roll-through disruption (plain roll, no damage) ----
G.enemies.length = 0;
const d2 = G.spawnEnemyNear(180,180,'knight');
G.teleport(840,648); G.player.facing = 0; G.player.vx=0; G.player.vy=0;
const rk = G.spawnEnemyNear(874,648,'knight');
rk.state = 'windup'; rk.windupT = 5; rk.windupDur = 5;
const rkX0 = rk.x, rkState0 = rk.state;
G.tryRoll();
let rkMaxPush = 0, rkMinHp = rk.hp, rkSawRecover = false;
for(let i=0;i<50;i++){
  rkMaxPush = Math.max(rkMaxPush, Math.hypot(rk.x-rkX0, rk.y-648));
  rkMinHp = Math.min(rkMinHp, rk.hp);
  if (rk.state==='recover') rkSawRecover = true;
  if (G.rollState().rollT<=0 && i>3) break;
  await sleep(40);
}
R.rollThrough = {push:Math.round(rkMaxPush), hpLost: rk.maxHp-rkMinHp, sawRecover: rkSawRecover, finalState: rk.state};

// ---- boss shape capture (style3 bulky) ----
G.enemies.length = 0;
const d3 = G.spawnEnemyNear(180,180,'knight');
G.teleport(840,648); G.player.facing = 0; G.player.invulnT = 60;
const bb = G.spawnEnemy({boss:true,bossStyle:3});
bb.x = 930; bb.y = 648; bb.moveA = Math.PI; bb.state='idle'; bb.atkCd = 999;
await sleep(450);
const cv = document.getElementById('game');
window.__bossShapeShot = cv.toDataURL('image/png');
R.bossShape = {spawned: !!bb, r: bb.r};

// ---- boss kill slow-mo + kurosawa (plain lethal, then health spoil pick) ----
G.enemies.length = 0;
const d4 = G.spawnEnemyNear(180,180,'knight');
const b1 = G.spawnEnemy({boss:true,bossStyle:1});
b1.x = 940; b1.y = 648; b1.moveA = Math.PI; b1.hp = 1; b1.state='idle'; b1.atkCd=999;
G.teleport(840,648); G.player.facing = 0; G.player.invulnT = 60;
const bk0 = (G.soundStats().bossKill||0), maxHpB = G.state().maxHp;
G.damageEnemy(b1, 5, 0);
await sleep(400);
window.__bossKillShot = cv.toDataURL('image/png');
const bossSlowmoEarly = +G.bossRushState().slowmoT.toFixed(2), screenEarly = G.powerupState().screenOpen, spoilTearly = G.powerupState().spoilPendingT, spoilDropsEarly = G.powerupState().spoilDrops, dropsEarly = G.drops.length;
await poll(()=>{ G.player.invulnT = Math.max(G.player.invulnT||0, 30); return G.powerupState().screenOpen; }, 180000, 'spoil screen after 3s boss-kill buffer');
R.bossKill = {slowmoT:bossSlowmoEarly, bossKillCueDelta:(G.soundStats().bossKill||0)-bk0,
  screenOpenEarly:screenEarly, spoilPendingTAt400ms:spoilTearly, spoilDropsQueued:spoilDropsEarly, dropsBeforeBuffer:dropsEarly, dropsAfterBuffer:G.drops.length,
  screenOpen:G.powerupState().screenOpen, corpseBoss: G.corpses.some(c=>c.boss), pendingStyle:G.powerupState().pendingStyle};
G.applyPowerupChoice('health');
R.afterHealthPick = {maxHp:G.state().maxHp, maxHpBefore:maxHpB, screenOpen:G.powerupState().screenOpen, picks:G.powerupState().rollPicks};
await sleep(300);

// ---- BOSS RUSH playthrough ----
G.startBossRush();
await sleep(400);
R.rushStart = G.bossRushState();
{ const b=bossNow(); R.rushStart.boss = b?{style:b.bossStyle,x:Math.round(b.x),y:Math.round(b.y)}:null; R.rushStart.player={x:G.state().px,y:G.state().py}; }
await poll(()=>!G.bossIntroState().active, 20000, 'intro boss1 done');
async function killBoss(label){
  keepAlive();
  const b = bossNow(); if(!b) throw new Error('no boss for '+label);
  b.state='idle'; b.atkCd=999; b.hp=1;
  const st0 = G.state();
  G.damageEnemy(b, 5, 0);
  keepAlive();
  return {style:b.bossStyle, slowmo:+G.bossRushState().slowmoT.toFixed(2)};
}
async function waitNextBoss(style, timeout){
  const t0=Date.now();
  while(Date.now()-t0<timeout){
    keepAlive();
    const b=G.enemies.find(e=>e.isBoss&&e.bossStyle===style&&!e.dead);
    if(b && !G.bossIntroState().active) return b;
    await sleep(200);
  }
  throw new Error('TIMEOUT waiting boss style '+style);
}
R.rushKill1 = await killBoss('rush1');
R.rushAfterKill1 = {...G.bossRushState()};
await sleep(350);
window.__rushKillShot = cv.toDataURL('image/png');
const b2 = await waitNextBoss(2, 40000);
R.rushBoss2 = {idx:G.bossRushState().idx, style:b2.bossStyle};
R.rushKill2 = await killBoss('rush2');
const b3 = await waitNextBoss(3, 40000);
R.rushBoss3 = {idx:G.bossRushState().idx, style:b3.bossStyle};
R.rushKill3 = await killBoss('rush3');
const b4 = await waitNextBoss(4, 40000);
keepAlive();
R.rushBoss4 = {idx:G.bossRushState().idx, style:b4.bossStyle, x:Math.round(b4.x), y:Math.round(b4.y),
  archers: G.enemies.filter(e=>e.eliteArcher).map(e=>({x:Math.round(e.x),y:Math.round(e.y),inside: e.x>=360&&e.x<=1320&&e.y>=260&&e.y<=1040}))};
R.rushKill4 = await killBoss('rush4');
await sleep(500);
R.rushAfterKill4 = {pendingAdds: G.pendingAdds(), rush:G.bossRushState()};
// clear the elite bowmen -> adds gate releases -> style5 queued
for (const ea of [...G.enemies.filter(e=>e.eliteArcher)]){ ea.hp=1; G.damageEnemy(ea,5,0); keepAlive(); }
await sleep(400);
R.rushAfterAdds = {pendingAdds: G.pendingAdds(), rush:G.bossRushState()};
const b5 = await waitNextBoss(5, 40000);
R.rushBoss5 = {idx:G.bossRushState().idx, style:b5.bossStyle, phase2: !!b5.phase2};
R.rushKill5p1 = await killBoss('rush5p1');
await sleep(600); keepAlive();
{ const b=bossNow(); R.rushAfterP1 = b?{alive:!b.dead, phase2:!!b.phase2, hp:b.hp}:null; }
await poll(()=>!G.bossIntroState().active, 20000, 'intro phase2 done');
R.rushKill5p2 = await killBoss('rush5p2');
await sleep(600);
// his phase-2 spearmen gate the pit-clear spoil: cut them down, THEN the 3s buffer runs
for (const sp of [...G.enemies.filter(e=>e.guardBoss && !e.dead)]){ sp.hp=1; G.damageEnemy(sp,5,0); keepAlive(); }
await sleep(400);
const rushScreenEarly = G.powerupState().screenOpen, rushPendingAfterAdds = G.pendingAdds();
await poll(()=>{ keepAlive(); return G.powerupState().screenOpen; }, 180000, 'rush-clear spoil after 3s buffer');
R.rushClear = {rush:G.bossRushState(), pendingAfterAdds:rushPendingAfterAdds, screenOpenEarly:rushScreenEarly, screenOpen:G.powerupState().screenOpen, pendingStyle:G.powerupState().pendingStyle};
G.applyPowerupChoice('rollcd');
await sleep(600);
R.afterRushClearPick = {started:G.state().started, layout:G.state().layout, rush:G.bossRushState(), picks:G.powerupState().rollPicks, rollCdMul:G.powerupState().rollCdMul};
R.soundStats = G.soundStats();
return R;
