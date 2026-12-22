const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
window.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
document.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
if (!G.state().started) G.startGame();
await sleep(500);
G.enemies.length = 0;
G.teleport(840,648);

// --- boss CLASH: healthy boss (hp20 > 30%) stunned-swing -> riposte dmg + both hurled apart, no execution ---
{
  const clash0 = (G.soundStats().bossClash||0);
  const b = G.spawnEnemy({boss:true,bossStyle:1});
  b.x=960; b.y=648; b.hp=20; b.state='stunned'; b.stunT=9;
  const d0 = Math.hypot(b.x-G.player.x, b.y-G.player.y);
  G.damageEnemy(b,1,0);
  const d1 = Math.hypot(b.x-G.player.x, b.y-G.player.y); // synchronous: stepped pushes already applied
  R.clashHealthy = { hpAfter:b.hp, distBefore:Math.round(d0), distAfter:Math.round(d1), gained:Math.round(d1-d0),
    bossClashDelta:(G.soundStats().bossClash||0)-clash0, bossState:b.state, execStarted:!!G.execution() };
  G.enemies.length = 0;
}
// --- below threshold, non-lethal: plain riposte, NO clash, no execution ---
{
  const clash0 = (G.soundStats().bossClash||0);
  G.teleport(840,648);
  const b = G.spawnEnemy({boss:true,bossStyle:1});
  b.x=960; b.y=648; b.hp=5; b.state='stunned'; b.stunT=9; // 5/20 = 25% <= 30%
  const d0 = Math.hypot(b.x-G.player.x, b.y-G.player.y);
  G.damageEnemy(b,1,0);
  const d1 = Math.hypot(b.x-G.player.x, b.y-G.player.y);
  R.belowNoClash = { hpAfter:b.hp, gained:Math.round(d1-d0), bossClashDelta:(G.soundStats().bossClash||0)-clash0,
    bossState:b.state, execStarted:!!G.execution() };
  G.enemies.length = 0;
}
// --- below threshold, lethal: execution as before ---
{
  G.teleport(840,648);
  const b = G.spawnEnemy({boss:true,bossStyle:1});
  b.x=960; b.y=648; b.hp=4; b.state='stunned'; b.stunT=9;
  G.damageEnemy(b,1,0);
  const ex0 = G.execution();
  R.belowExecutes = { style: ex0?ex0.style:null };
  for(let i=0;i<80;i++){ if(!G.execution()) break; await sleep(150); }
  if (G.powerupState().screenOpen) G.dismissPowerup(true); // force-close (spoils are now a mandatory pick; delayed spoil also cleared by buildLevel next)
  await sleep(300);
  R.belowExecutes.dead = !!b.dead;
  G.enemies.length = 0;
}
// --- L5 guard pair stagger ---
{
  G.buildLevel(5);
  const guards = G.enemies.filter(e=>e.keepGuard);
  R.guardStagger = guards.map(g=>({atkCd:+g.atkCd.toFixed(2), hp:g.hp, bossStyle:g.bossStyle}));
}
// --- L4 elite bowmen spawn healthy after band change ---
{
  G.buildLevel(4);
  G.enemies.length = 0;
  const b4 = G.spawnBoss(4);
  const elites = G.enemies.filter(e=>e.eliteArcher);
  await sleep(600);
  R.elites = { bossSpawned: !!b4, eliteCount: elites.length, speeds: elites.map(e=>e.speed) };
  if (G.bossIntroState().active) { /* intro freezes world; elites just need to exist */ }
  G.enemies.length = 0;
}
// --- ground cache: rebuild same layout -> identical minimap ground, cached build faster than a fresh repaint ---
{
  const miniHash = ()=>{ const s=document.getElementById('minimap').toDataURL(); let h=0; for(let i=0;i<s.length;i+=613) h=(h*31+s.charCodeAt(i))|0; return h+':'+s.length; };
  G.buildLevel(2); G.enemies.length=0; G.teleport(840,648); await sleep(500);
  const h1 = miniHash();
  const t0 = performance.now(); G.buildLevel(2); const tCached = performance.now()-t0;
  G.enemies.length=0; G.teleport(840,648); await sleep(500);
  const h2 = miniHash();
  const t1 = performance.now(); G.buildLevel(3); const tFresh = performance.now()-t1;
  R.groundCache = { identicalAfterRebuild: h1===h2, cachedMs: Math.round(tCached), freshRepaintMs: Math.round(tFresh) };
}
return R;
