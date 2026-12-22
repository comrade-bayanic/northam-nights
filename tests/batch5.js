const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
const cv = document.getElementById('game');
window.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
document.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
async function poll(fn,timeout,label){ const t0=Date.now(); while(Date.now()-t0<timeout){ const v=fn(); if(v) return v; await sleep(100);} throw new Error('TIMEOUT '+label); }
if (!G.state().started) G.startGame();
await sleep(500);

// ---- A. roll-through shoulder-check: disruption WITHOUT the scared emoji ----
{
  G.enemies.length = 0;
  G.teleport(840,648); G.player.facing = 0; G.player.vx=0; G.player.vy=0; G.player.invulnT=60;
  const k = G.spawnEnemyNear(912,648,'knight'); // 72px east, in the roll path
  k.state='windup'; k.windupT=9; k.atkCd=999; k.steerVx=0; k.steerVy=0;
  if (G.rollState().rollCdT>0) await poll(()=>G.rollState().rollCdT<=0, 15000, 'roll ready A');
  G.tryRoll();
  let sawShock=false, sawIcon=false, maxIcon=0, sawCancel=false;
  const t0=Date.now();
  while(Date.now()-t0<9000){
    if ((k.shockT||0)>0) sawShock=true;
    if ((k.shockIconT||0)>0){ sawIcon=true; maxIcon=Math.max(maxIcon,k.shockIconT); }
    if (k.state==='recover' && sawShock) sawCancel=true;
    if (sawCancel && !sawIcon && Date.now()-t0>2500) break;
    await sleep(30);
  }
  R.rollThrough = { sawShock, sawIcon, maxIcon:+maxIcon.toFixed(3), sawCancel, state:k.state, dist:Math.round(Math.hypot(k.x-G.player.x,k.y-G.player.y)) };
  if (!sawShock) throw new Error('A: roll-through never shocked the knight');
  if (sawIcon) throw new Error('A: roll-through WRONGLY set the scared-emoji timer');
  G.enemies.length = 0;
}

// ---- B. execution shockwave STILL sets the scared emoji on bystanders ----
{
  G.teleport(840,648); G.player.facing = 0; G.player.invulnT=60;
  const victim = G.spawnEnemyNear(880,648,'knight');
  victim.hp=1; victim.state='stunned'; victim.stunT=9; victim.atkCd=999;
  const bys = G.spawnEnemyNear(840,528,'knight'); // 120px north of victim
  bys.state='windup'; bys.windupT=9; bys.atkCd=999; bys.steerVx=0; bys.steerVy=0;
  G.swing(0);
  let sawIcon=false; const t0=Date.now();
  while(Date.now()-t0<20000){
    if ((bys.shockIconT||0)>0){ sawIcon=true; break; }
    if (!G.execution() && Date.now()-t0>4000) break;
    await sleep(30);
  }
  R.execShockIcon = { sawIcon, victimDead:!!victim.dead, bystanderState:bys.state, bystanderShockT:+((bys.shockT||0)).toFixed(2) };
  if (!sawIcon) throw new Error('B: execution shockwave did not set the scared-emoji timer on a bystander');
  // let the execution finish behind us (spoil/loot is regular-enemy only, no screen)
  for(let i=0;i<100;i++){ if(!G.execution()) break; await sleep(150); }
  G.enemies.length = 0;
}

// ---- C. boss kill: 3s buffer before loot + spoil window; spoil pick is MANDATORY ----
{
  G.teleport(840,648); G.player.facing=0; G.player.invulnT=999;
  const b = G.spawnEnemy({boss:true,bossStyle:1});
  b.x=940; b.y=648; b.moveA=Math.PI; b.hp=1; b.state='idle'; b.atkCd=999;
  const drops0 = G.drops.length, maxHp0 = G.state().maxHp;
  G.damageEnemy(b, 5, 0); // non-stunned lethal: instant boss death (no execution), slow-mo fires
  await sleep(350);
  R.bossBufferEarly = { screenOpen:G.powerupState().screenOpen, spoilT:+G.powerupState().spoilPendingT.toFixed(2),
    spoilHas:G.powerupState().spoilHas, spoilDrops:G.powerupState().spoilDrops, drops:G.drops.length, dropsWas:drops0,
    corpseBoss:G.corpses.some(c=>c.boss) };
  if (R.bossBufferEarly.screenOpen) throw new Error('C: spoil screen opened without the 3s buffer');
  if (R.bossBufferEarly.drops > drops0) throw new Error('C: boss loot appeared without the 3s buffer');
  if (R.bossBufferEarly.spoilDrops < 1) throw new Error('C: boss loot was not queued');
  const t0=Date.now(); let openedAt=null;
  while(Date.now()-t0<180000){
    G.player.invulnT=999;
    if (G.powerupState().screenOpen){ openedAt=Date.now()-t0; break; }
    await sleep(120);
  }
  if (openedAt===null) throw new Error('C: spoil screen never opened after the buffer');
  R.bossBuffer = { openedAfterMs:openedAt, dropsAfter:G.drops.length, dropsWas:drops0, pendingStyle:G.powerupState().pendingStyle };
  if (!(G.drops.length > drops0)) throw new Error('C: queued boss loot never landed');
  // mandatory pick: neither dismissPowerup() nor Enter nor the (hidden) CONTINUE button may skip it
  G.dismissPowerup();
  const afterDismiss = G.powerupState().screenOpen;
  window.dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',bubbles:true}));
  document.dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',bubbles:true}));
  await sleep(200);
  const afterEnter = G.powerupState().screenOpen;
  const btnHidden = document.getElementById('powerupBtn').hidden;
  document.getElementById('powerupBtn').click();
  await sleep(150);
  const afterBtn = G.powerupState().screenOpen;
  R.mandatory = { afterDismiss, afterEnter, btnHidden, afterBtn };
  if (!afterDismiss || !afterEnter || !afterBtn) throw new Error('C: spoil screen was skippable without picking');
  if (!btnHidden) throw new Error('C: CONTINUE button is visible');
  G.applyPowerupChoice('health');
  await sleep(250);
  R.mandatory.afterPick = { screenOpen:G.powerupState().screenOpen, maxHp:G.state().maxHp, maxHpWas:maxHp0 };
  if (G.powerupState().screenOpen) throw new Error('C: spoil screen did not close after a pick');
  if (G.state().maxHp !== maxHp0+1) throw new Error('C: health pick did not apply (+1 maxHp) got '+G.state().maxHp+' was '+maxHp0);
  G.enemies.length = 0;
}

// ---- D. player death: visceral FX + 3s buffer before the death card ----
{
  G.buildLevel(1);
  await sleep(400);
  G.enemies.length = 0; // calm stage: the death plays out undisturbed
  G.teleport(840,648); G.player.invulnT=0; G.player.hp=5;
  G.hurtPlayer(1, 0); // spend the Looted Armor granted in C (auto-grant) so the next blow is lethal
  G.teleport(840,648); G.player.invulnT=0; G.player.hp=1;
  const stains0 = G.bloodStains.length, corpses0 = G.corpses.length;
  G.hurtPlayer(1, 0); // lethal, blow heading east
  await sleep(120);
  R.deathEarly = { hp:G.player.hp, dead:G.player.dead, ...G.deathState(),
    stains:G.bloodStains.length, stainsWas:stains0, corpses:G.corpses.length, corpsesWas:corpses0, particles:G.__particlesCount ?? null };
  if (G.deathState().overlayShown) throw new Error('D: death card showed without the 3s buffer');
  if (!(G.deathState().overlayT>1)) throw new Error('D: death overlay timer not running: '+G.deathState().overlayT);
  if (!G.deathState().corpse || !G.deathState().corpse.born) throw new Error('D: player corpse has no born stamp for the crumple animation');
  if (!(G.bloodStains.length>stains0)) throw new Error('D: no blood pool spawned on death');
  // capture the death mid-animation (crumple + trickle), before the card lands
  let shot=null; const t0=Date.now();
  while(Date.now()-t0<180000){
    const ds=G.deathState();
    if (!shot && ds.overlayT<2.6) shot = cv.toDataURL('image/png');
    if (ds.overlayShown) break;
    await sleep(80);
  }
  window.__deathShot = shot;
  R.deathLate = G.deathState();
  if (!G.deathState().overlayShown) throw new Error('D: death card never appeared after the buffer');
  G.restartAt75();
  await sleep(300);
  R.afterRestart = { overlayShown:G.deathState().overlayShown, overlayT:G.deathState().overlayT, hp:G.player.hp, maxHp:G.player.maxHp, dead:G.player.dead };
  if (G.deathState().overlayShown) throw new Error('D: restart did not hide the death card');
}

// ---- E. debug presentPowerup shim still opens instantly, pick still mandatory ----
{
  G.presentPowerup('axe');
  await sleep(150);
  const opened = G.powerupState().screenOpen;
  G.dismissPowerup();
  const stillOpen = G.powerupState().screenOpen;
  G.applyPowerupChoice('boss');
  await sleep(200);
  R.shimPresent = { opened, stillOpenAfterDismiss:stillOpen, axeOwned:G.powerupState().axeOwned, screenOpen:G.powerupState().screenOpen };
  if (!opened || !stillOpen || !G.powerupState().axeOwned || G.powerupState().screenOpen) throw new Error('E: presentPowerup shim / mandatory pick broken');
}
return R;
