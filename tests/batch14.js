const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
if (!G.state().started) G.startGame();
await sleep(500);
if (G.setVolumes) G.setVolumes(50, 50); // reference mix (persisted slider prefs in this origin must not skew the steady-level check)

// ---- A. music steady level at the halved mix (level1 target 1.22*0.0875 ~= 0.107) ----
{
  let maxVol = 0; const t0 = Date.now();
  while (Date.now()-t0 < 15000){ const ms = G.musicState(); const tr = ms.tracks[ms.current]; if (tr) maxVol = Math.max(maxVol, tr.volume); if (maxVol > 0.10) break; await sleep(250); }
  R.music = { current: G.musicState().current, maxVol: +maxVol.toFixed(3) };
  if (!(maxVol > 0.09 && maxVol < 0.13)) throw new Error('A: level1 steady vol off: '+maxVol);
}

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

// exec-timeline advance per GAME-second over N rAF frames (dilation-invariant: preview rAF throttling varies wildly between sections)
async function slopeFrames(sampleFn, frames){
  let first=null, last=null, n=0;
  for (let i=0;i<frames;i++){
    await new Promise(r=>requestAnimationFrame(r));
    const v = sampleFn();
    if (v===null || v===undefined) break;
    if (first===null) first=v;
    last=v; n++;
  }
  if (n<3) return null;
  const dgt = last.gt-first.gt;
  return dgt>0.01 ? (last.t-first.t)/dgt : null;
}

// ---- B. control: regular knight execution timeline slope (no cinematic), same-session baseline ----
let knightSlope = null;
{
  stage(); await sleep(350);
  const h = G.spawnEnemyNear(912,648,'knight');
  h.hp=1; h.state='stunned'; h.stunT=60; h.atkCd=999; h.speed=0; h.moveA=Math.PI;
  if (!await swingUntilExec(30000)) throw new Error('B: knight execution never started');
  knightSlope = await slopeFrames(()=>{ const ex=G.execution(); return ex?{t:ex.t, gt:G.bossCineState().gameTime}:null; }, 25);
  const t0 = Date.now();
  let sawCine = false;
  while (Date.now()-t0 < 45000 && G.execution()){ if (G.bossCineState().active) sawCine = true; await sleep(80); }
  R.knight = { slopePerGameSec: knightSlope!==null?+knightSlope.toFixed(3):null, cineDuring: sawCine };
  if (sawCine) throw new Error('B: cinematic fired on a regular execution');
  if (!(knightSlope > 0.8 && knightSlope < 1.9)) throw new Error('B: knight slope implausible (expect ~1.3): '+knightSlope);
}

// ---- C. boss execution cinematic: pause+zoom-in, drawn-out slow exec, zoom-out, resume ----
{
  stage(); await sleep(350);
  const b = G.spawnEnemy({boss:true,bossStyle:1});
  b.x=912; b.y=648; b.moveA=Math.PI; b.speed=0; b.atkCd=999; b.rollCdT=999;
  b.hp=4; b.state='stunned'; b.stunT=60;
  if (!await swingUntilExec(30000)) throw new Error('C: boss execution never started');
  // wait for the zoom-in to finish, recording execT at that moment (must be ~0: world was paused)
  const phases = new Set(); let maxScale = 1;
  let execTatExecPhase = null; const tw0 = Date.now();
  while (Date.now()-tw0 < 30000){ const c = G.bossCineState(); if (c.active){ phases.add(c.phase); maxScale = Math.max(maxScale, c.scale); } if (c.phase==="exec"){ execTatExecPhase = c.execT; break; } if (!c.active) break; await sleep(60); }
  const bossSlope = await slopeFrames(()=>{ const c=G.bossCineState(); return c.phase==="exec" ? {t:c.execT, gt:c.gameTime} : null; }, 25);
  const t0 = Date.now();
  let maxSlowmoDuringCine = 0;
  while (Date.now()-t0 < 90000){
    const c = G.bossCineState();
    if (c.active){ phases.add(c.phase); maxScale = Math.max(maxScale, c.scale); if (b.dead) maxSlowmoDuringCine = Math.max(maxSlowmoDuringCine, G.bossRushState().slowmoT); }
    if (!c.active && !G.execution() && Date.now()-t0 > 800) break;
    await sleep(80);
  }
  const totalMs = Date.now()-t0;
  // let any trailing buffer settle, then confirm fully back to normal framing
  await sleep(600);
  const after = G.bossCineState();
  R.boss = { phases:[...phases], maxScale:+maxScale.toFixed(2), execTatExecPhase, bossSlopePerGameSec: bossSlope!==null?+bossSlope.toFixed(3):null, knightSlopePerGameSec: knightSlope!==null?+knightSlope.toFixed(3):null, maxSlowmoDuringCine:+maxSlowmoDuringCine.toFixed(2), totalMs, bossDead: !!b.dead, strikes:G.soundStats().bossStrike||0, after };
  if (!phases.has("in") || !phases.has("exec") || !phases.has("out")) throw new Error('C: phases missing '+JSON.stringify(R.boss));
  if (!(maxScale >= 1.70)) throw new Error('C: zoom never reached 1.75x: '+maxScale);
  if (!(execTatExecPhase !== null && execTatExecPhase <= 0.08)) throw new Error('C: world not paused during zoom-in, execT='+execTatExecPhase);
  if (!(bossSlope > 0.1 && bossSlope < knightSlope*0.45)) throw new Error('C: boss exec not slowed vs knight (expect ~0.325 vs ~1.3): bossSlope='+bossSlope+' knightSlope='+knightSlope);
  if (maxSlowmoDuringCine > 0) throw new Error('C: boss-kill slowmo stacked on cinematic: '+maxSlowmoDuringCine);
  if (!b.dead) throw new Error('C: boss not dead at end');
  if (!(R.boss.strikes >= 2)) throw new Error('C: boss strikes missing: '+R.boss.strikes);
  if (after.active || after.scale !== 1) throw new Error('C: did not return to normal framing '+JSON.stringify(after));
}

return R;
