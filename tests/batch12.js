const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
if (!G.state().started) G.startGame();
await sleep(500);

function stage(layout){
  G.setPlaythrough(1);
  G.enemies.length = 0; G.heads.length = 0; G.corpses.length = 0;
  if (layout) G.buildLevel(layout);
  G.teleport(840,648); G.player.facing = 0; G.player.vx=0; G.player.vy=0; G.player.invulnT=9999; G.player.hp=G.player.maxHp; G.player.dead=false;
}
function armStrike(e){
  e.speed=0; e.atkCd=999; e.x=G.player.x+46; e.y=G.player.y; e.moveA=Math.PI; e.facing=Math.PI;
  e.state='strike'; e.strikeT=0.07; e.struck=false; e.windupT=0; e.recoverT=0;
}
// ---- A. deflect clang counters: perfect parry -> parry, late guard -> block ----
{
  stage(1); await sleep(400);
  const e = G.spawnEnemyNear(G.player.x+80, G.player.y, 'knight');
  const p0 = G.soundStats().parry||0, b0 = G.soundStats().block||0;
  armStrike(e); G.tryDeflect(); // fresh guard = perfect window
  await sleep(900);
  const p1 = G.soundStats().parry||0;
  // block: raise guard, wait out the perfect window (game time), then strike
  e.dead=false; if(!G.enemies.includes(e)) { /* enemy may have been pulsed away; still in list unless killed */ }
  e.hp = Math.max(e.hp, 3); e.state='recover'; e.recoverT=999; e.speed=0; e.atkCd=999; e.strikeT=0;
  { const t0=Date.now(); while (Date.now()-t0 < 30000){ const gs=G.guardState(); if (gs.guardCd<=0 && gs.guardT<=0) break; await sleep(80); } }
  G.tryDeflect();
  const t0=Date.now();
  while (Date.now()-t0 < 30000){
    const gs = G.guardState();
    if (gs.guardT>0 && !gs.perfect) break;
    await sleep(80);
  }
  armStrike(e);
  await sleep(900);
  const b1 = G.soundStats().block||0;
  R.clang = { parryDelta: p1-p0, blockDelta: b1-b0 };
  if (!(R.clang.parryDelta>=1)) throw new Error('A: perfect parry clang counter did not increment '+JSON.stringify(R.clang));
  if (!(R.clang.blockDelta>=1)) throw new Error('A: deflect clang counter did not increment '+JSON.stringify(R.clang));
}

// ---- B. post-execution i-frames: 0.5s at completion, hurts blocked inside the window ----
{
  stage(1); await sleep(400);
  const h = G.spawnEnemyNear(912,648,'knight');
  h.hp=1; h.state='stunned'; h.stunT=60; h.atkCd=999; h.speed=0; h.moveA=Math.PI;
  G.player.invulnT = 0; // so the post-exec grant is observable
  let started=false; const t0=Date.now();
  while (Date.now()-t0 < 30000){ if (G.execution()) { started=true; break; } if (G.state().swingCd<=0) G.swing(0); await sleep(90); }
  if (!started) throw new Error('B: execution never started');
  let maxInvulnAfter=0, hpBefore=null, hpAfter=null; const t1=Date.now();
  while (Date.now()-t1 < 45000 && G.execution()) await sleep(40);
  // strike IMMEDIATELY at completion, while the fresh window is up
  maxInvulnAfter = G.player.invulnT||0; hpBefore = G.player.hp;
  G.hurtPlayer(1, 0);
  hpAfter = G.player.hp;
  R.postExec = { maxInvulnAfter:+maxInvulnAfter.toFixed(2), hpBefore, hpAfter };
  if (!(maxInvulnAfter>=0.45)) throw new Error('B: post-exec i-frames <0.45: '+maxInvulnAfter);
  if (hpAfter!==hpBefore) throw new Error('B: hurt landed inside post-exec window hp '+hpBefore+'->'+hpAfter);
}

// ---- D. NG+: playthrough 1 queues the boss primary gift; playthrough 2 does not; spoil backstop gated ----
{
  stage(1); await sleep(400);
  G.setPlaythrough(1);
  let b = G.spawnBoss(1); b.x=G.player.x+120; b.y=G.player.y; b.speed=0; b.atkCd=999;
  const armorBefore = G.powerupState().armor;
  G.damageEnemy(b, 999, 0);
  const gifts1 = G.powerupState().pendingGifts, armorAfter1Gifts = G.powerupState().armor;
  R.ng1 = { armorBefore, giftsQueued: gifts1, armorGrantedYet: armorAfter1Gifts };
  if (!(gifts1>=1)) throw new Error('D: playthrough1 boss kill queued no primary gift');
  // playthrough 2: no gift queued
  stage(1); await sleep(400);
  G.setPlaythrough(2);
  b = G.spawnBoss(1); b.x=G.player.x+120; b.y=G.player.y; b.speed=0; b.atkCd=999;
  G.damageEnemy(b, 999, 0);
  const gifts2 = G.powerupState().pendingGifts;
  R.ng2 = { giftsQueued: gifts2, playthrough: G.powerupState().playthrough };
  if (gifts2!==0) throw new Error('D: playthrough2 boss kill queued a primary gift: '+gifts2);
  // spoil backstop: ram unowned on this fresh run; presentPowerup must NOT grant it on NG+
  const ramBefore = G.powerupState().ram;
  G.presentPowerup('ram');
  await sleep(300);
  const desc = document.getElementById('powerupDesc').textContent;
  const ramAfter = G.powerupState().ram;
  R.ngBackstop = { ramBefore, ramAfter, descHasNoPrimaryNote: desc.includes('no primary boosts') };
  if (ramAfter!==ramBefore) throw new Error('D: NG+ spoil backstop granted ram');
  if (!desc.includes('Already earned — no boost this playthrough')) throw new Error('D: spoil desc lacks NG+ note: '+desc);
  G.applyPowerupChoice('health'); // close the spoil screen
  await sleep(300);
}

// ---- C. victory screen: exact text, stats, RESTART keeps stat boosts + bumps playthrough, MENU path ----
// setup: distinctive retained stat boosts
stage(1); await sleep(400);
G.setPlaythrough(1);
G.setRollMods(1.25, 0.75);
G.player.maxHp = 6; G.player.hp = 6;
G.buildLevel(5); // campaign final level
await sleep(500);
G.startNextLevel(); // curLayout 5 -> victory screen (not a loop)
await sleep(500);
let vs = G.victoryState();
R.victory = { open: vs.open, textOk: vs.text === "The Norman defenders at Devon have been laid waste by your efforts. The bards will forever sing of your heroic deeds.", stats: vs.stats };
if (!vs.open) throw new Error('C: victory screen did not open on final-boss level advance');
if (!R.victory.textOk) throw new Error('C: victory text mismatch: '+vs.text);
if (!/EXECUTIONS/.test(vs.stats||'') || !/PERFECT PARRIES/.test(vs.stats||'') || !/BEST CHAIN/.test(vs.stats||'') || !/PLAYTHROUGH 1/.test(vs.stats||'') || /SCORE/.test(vs.stats||'')) throw new Error('C: victory stats missing fields: '+vs.stats);
// RESTART path: keeps stat boosts, playthrough 2, back to Level 1
document.getElementById('victoryRestartBtn').click();
await sleep(700);
R.restart = { playthrough: G.powerupState().playthrough, layout: G.bossRushState().layout, rollDistMul: G.powerupState().rollDistMul, rollCdMul: G.powerupState().rollCdMul, maxHp: G.player.maxHp, kills: G.kills, victoryOpen: G.victoryState().open, started: G.state().started };
if (R.restart.playthrough!==2) throw new Error('C: restart did not bump playthrough to 2: '+JSON.stringify(R.restart));
if (R.restart.layout!==1) throw new Error('C: restart layout not 1: '+R.restart.layout);
if (R.restart.rollDistMul!==1.25 || R.restart.rollCdMul!==0.75) throw new Error('C: stat boosts not retained: '+JSON.stringify(R.restart));
if (R.restart.maxHp!==6) throw new Error('C: maxHp boost not retained: '+R.restart.maxHp);
if (R.restart.victoryOpen) throw new Error('C: victory still open after restart');
if (!R.restart.started) throw new Error('C: not started after restart');
// MENU path (leave victory OPEN at the end for a screenshot capture by the caller)
G.setPlaythrough(2);
G.buildLevel(5); G.player.invulnT=9999; G.player.dead=false; G.player.hp=G.player.maxHp;
await sleep(500);
G.startNextLevel();
await sleep(500);
vs = G.victoryState();
R.victory2 = { open: vs.open, stats: vs.stats, ngNoteShown: document.getElementById('victoryNgNote').style.display==='block' };
if (!vs.open) throw new Error('C2: victory did not reopen');
if (!R.victory2.ngNoteShown) throw new Error('C2: NG+ note not shown on playthrough 2');
return R;
