const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
async function poll(fn,timeout,label){ const t0=Date.now(); while(Date.now()-t0<timeout){ const v=fn(); if(v) return v; await sleep(100);} throw new Error('TIMEOUT '+label); }

// ---- A. audio unlock probe: no ctx at load; BEGIN click creates it; cues count ----
{
  R.audioBeforeGesture = G.audioState();
  document.getElementById('startBtn').click(); // untrusted synthetic click (harness env) — records state transitions
  await sleep(300);
  R.audioAfterBeginClick = { ...G.audioState(), started:G.state().started };
  window.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
  document.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
  await sleep(200);
  R.audioAfterPointer = G.audioState();
  const sw0 = (G.soundStats().swing||0);
  G.enemies.length = 0;
  G.teleport(840,648); G.player.facing = 0;
  G.swing(0);
  await sleep(150);
  R.audioSwing = { swingDelta:(G.soundStats().swing||0)-sw0, state:G.audioState() };
}

// ---- B. boss kill: power-up AUTO-GRANTED (not selectable); boost pick still mandatory; succinct desc ----
{
  G.enemies.length = 0;
  G.teleport(840,648); G.player.facing = 0; G.player.invulnT = 999;
  const b = G.spawnEnemy({boss:true,bossStyle:1});
  b.x=940; b.y=648; b.moveA=Math.PI; b.hp=1; b.state='idle'; b.atkCd=999;
  G.damageEnemy(b, 5, 0);
  await sleep(350);
  R.autoGrantEarly = { armor:G.powerupState().armor, screenOpen:G.powerupState().screenOpen };
  if (R.autoGrantEarly.armor) throw new Error('B: armor granted before the 3s buffer');
  await poll(()=>{ G.player.invulnT=999; return G.powerupState().screenOpen; }, 180000, 'spoil screen after buffer');
  R.autoGrant = {
    armorBeforeAnyPick: G.powerupState().armor, // granted automatically — no choice made yet
    bossBtnHidden: document.getElementById('choiceBossBtn').hidden,
    name: document.getElementById('powerupName').textContent,
    desc: document.getElementById('powerupDesc').textContent,
  };
  if (!R.autoGrant.armorBeforeAnyPick) throw new Error('B: boss power-up was NOT auto-granted by spoil-screen time');
  if (!R.autoGrant.bossBtnHidden) throw new Error('B: CLAIM button visible — power-up still selectable');
  if (!R.autoGrant.desc.startsWith('Absorbs one hit every 15 seconds.')) throw new Error('B: desc not succinct/mechanical: '+R.autoGrant.desc);
  G.dismissPowerup(); // no-force: must not close (mandatory boost pick remains)
  const stillOpen = G.powerupState().screenOpen;
  G.applyPowerupChoice('rolldist');
  await sleep(250);
  R.autoGrant.afterPick = { stillOpenAfterDismiss:stillOpen, screenOpen:G.powerupState().screenOpen, picks:G.powerupState().rollPicks };
  if (!stillOpen || G.powerupState().screenOpen) throw new Error('B: mandatory boost pick broken');
  G.enemies.length = 0;
}

// ---- C. low-HP tint: 5% red overlay exactly at 1 HP ----
{
  G.buildLevel(1);
  await sleep(350);
  G.enemies.length = 0;
  const tint = ()=>document.getElementById('lowHpTint').style.opacity;
  G.player.hp = 2; G.player.invulnT = 0;
  G.hurtPlayer(0, 0); // triggers updateHud
  const at2 = tint();
  G.player.hp = 1; G.player.invulnT = 0; G.player.armorCdT = 0;
  G.hurtPlayer(0, 0);
  const at1 = tint();
  G.drops.push({kind:'heal',x:G.player.x,y:G.player.y,life:25,maxLife:25});
  await poll(()=>G.player.hp===2, 30000, 'heal pickup 1->2');
  const backTo2 = tint();
  R.lowHpTint = { at2, at1, backTo2 };
  if (at1 !== '0.05') throw new Error('C: tint at 1HP is '+at1+' (want 0.05)');
  if (at2 !== '0' || backTo2 !== '0') throw new Error('C: tint not cleared off 1HP: '+at2+' / '+backTo2);
}

// ---- D. execution 30% faster + 0.4s i-frames after ----
{
  G.buildLevel(1);
  await sleep(350);
  G.enemies.length = 0;
  G.teleport(840,648); G.player.facing = 0; G.player.vx=0; G.player.vy=0; G.player.invulnT = 0;
  G.setChain(2, 12); // reference clock: chainT counts down at plain dt in the same frames the exec clock runs
  const v = G.spawnEnemyNear(880,648,'knight');
  v.hp=1; v.state='stunned'; v.stunT=9; v.atkCd=999;
  G.swing(0);
  await poll(()=>!!G.execution(), 10000, 'execution starts');
  const exInfo = G.execution();
  const samples = [];
  let endReal = null, invulnAtEnd = null;
  const t0 = Date.now();
  while(Date.now()-t0 < 90000){
    const ex = G.execution();
    if (!ex){ endReal = Date.now(); invulnAtEnd = G.player.invulnT; break; }
    if (!v.dead) samples.push({t:ex.t, c:G.state().chainT}); // pre-kill window: chainT untouched by the kill refresh
    await sleep(30);
  }
  if (endReal===null) throw new Error('D: execution never ended');
  const s0 = samples[0], s1 = samples[samples.length-1];
  const execSlope = (s1.t-s0.t), refSlope = (s0.c-s1.c); // both accumulate the same dilated dt stream; exec runs dt*1.3
  const slopeRatio = +(execSlope/Math.max(0.001,refSlope)).toFixed(2);
  const hpBefore = G.player.hp;
  G.hurtPlayer(1, 0); // should be eaten by the post-execution i-frames if still active
  R.execSpeed = { internalDur: exInfo.dur, slopeRatio, samples: samples.length, execAdvance:+execSlope.toFixed(3), refAdvance:+refSlope.toFixed(3),
    invulnAtEnd:+invulnAtEnd.toFixed(3),
    hpBefore, hpAfterHurtAttempt: G.player.hp, victimDead: !!v.dead };
  if (!(invulnAtEnd>0.15)) throw new Error('D: no post-execution i-frames (invulnT='+invulnAtEnd+')');
  if (G.player.hp !== hpBefore) throw new Error('D: hurtPlayer landed during post-exec i-frames');
  if (!(slopeRatio>1.12 && slopeRatio<1.5)) throw new Error('D: execution clock not 1.3x (slopeRatio '+slopeRatio+')');
  G.enemies.length = 0;
}

// ---- E. shim present: backstop auto-grant + succinct desc for another power-up ----
{
  G.presentPowerup('strongarm');
  await sleep(200);
  R.shim = { screenOpen:G.powerupState().screenOpen, strongarm:G.powerupState().strongarm,
    desc: document.getElementById('powerupDesc').textContent,
    bossBtnHidden: document.getElementById('choiceBossBtn').hidden };
  if (!R.shim.screenOpen || !R.shim.strongarm) throw new Error('E: shim present did not open/auto-grant');
  if (!R.shim.desc.startsWith('A perfect parry stuns every foe within 64px.')) throw new Error('E: strongarm desc not succinct: '+R.shim.desc);
  G.dismissPowerup();
  const stillOpen = G.powerupState().screenOpen;
  G.applyPowerupChoice('rollcd');
  await sleep(200);
  R.shim.afterPick = { stillOpenAfterDismiss:stillOpen, screenOpen:G.powerupState().screenOpen, picks:G.powerupState().rollPicks };
  if (!stillOpen || G.powerupState().screenOpen) throw new Error('E: mandatory pick broken on shim path');
}
return R;
