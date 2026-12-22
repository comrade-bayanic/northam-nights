const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
window.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
document.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
async function poll(fn,timeout,label){ const t0=Date.now(); while(Date.now()-t0<timeout){ const v=fn(); if(v) return v; await sleep(100);} throw new Error('TIMEOUT '+label); }
if (!G.state().started) G.startGame();
await sleep(400);

async function collectTextsWhile(fn, timeoutMs){
  const seen = new Set(); const t0 = Date.now();
  while(Date.now()-t0 < timeoutMs){
    for (const f of G.floaters) seen.add(f.text);
    if (!fn()) break;
    await sleep(25);
  }
  for (const f of G.floaters) seen.add(f.text);
  return [...seen];
}
function stageVictim(v, hp){ v.hp = hp; v.state='stunned'; v.stunT=9; v.atkCd=999; v.steerVx=0; v.steerVy=0; }
async function execTexts(label, makeVictim, vhpx){
  G.buildLevel(1); await sleep(350);
  G.enemies.length = 0;
  G.teleport(840,648); G.player.facing = 0; G.player.invulnT = 999; G.player.vx=0; G.player.vy=0;
  const v = makeVictim();
  stageVictim(v, vhpx);
  G.damageEnemy(v, 1, 0); // stunned lethal -> execution
  const ex0 = G.execution();
  const texts = await collectTextsWhile(()=>!!G.execution(), 60000);
  return { style: ex0?ex0.style:null, texts, dead: !!v.dead };
}

// ---- A. EXECUTED! for normal enemies + Champion; other bosses unchanged ----
{
  R.execKnight = await execTexts('knight', ()=>G.spawnEnemyNear(880,648,'knight'), 1);
  R.execSpear  = await execTexts('spear',  ()=>G.spawnEnemyNear(880,648,'spear'), 1);
  R.execArcher = await execTexts('archer', ()=>G.spawnEnemyNear(880,648,'archer'), 1);
  R.execBoss1  = await execTexts('boss1',  ()=>{ const b=G.spawnEnemy({boss:true,bossStyle:1}); b.x=880; b.y=648; b.moveA=Math.PI; return b; }, 4);
  R.execBoss2  = await execTexts('boss2',  ()=>{ const b=G.spawnEnemy({boss:true,bossStyle:2}); b.x=880; b.y=648; b.moveA=Math.PI; return b; }, 4);
  const has=(r,t)=>r.texts.includes(t);
  if (!has(R.execKnight,'EXECUTED!') || !R.execKnight.dead) throw new Error('A knight: '+JSON.stringify(R.execKnight));
  if (!has(R.execSpear,'EXECUTED!')) throw new Error('A spear: '+JSON.stringify(R.execSpear));
  if (!has(R.execArcher,'EXECUTED!')) throw new Error('A archer: '+JSON.stringify(R.execArcher));
  if (!has(R.execBoss1,'EXECUTED!')) throw new Error('A boss1: '+JSON.stringify(R.execBoss1));
  if (has(R.execBoss1,'CROWN FALLS!')) throw new Error('A boss1 still says CROWN FALLS!');
  if (!has(R.execBoss2,'SENT TO THE DEEP!')) throw new Error('A boss2 text changed unexpectedly: '+JSON.stringify(R.execBoss2));
}

// ---- B. CLASHED APART and Down! removed ----
{
  G.buildLevel(1); await sleep(350);
  G.enemies.length = 0;
  G.teleport(840,648); G.player.invulnT=999;
  const b = G.spawnEnemy({boss:true,bossStyle:1}); b.x=960; b.y=648; b.hp=20; b.state='stunned'; b.stunT=9; b.atkCd=999;
  G.damageEnemy(b,1,0); // healthy-boss clash
  const clashTexts = await collectTextsWhile(()=>Date.now()<1e15, 1200);
  const k = G.spawnEnemyNear(880,648,'knight'); k.hp=1; k.state='idle'; k.atkCd=999;
  G.damageEnemy(k,5,0); // plain non-exec kill
  const downTexts = await collectTextsWhile(()=>Date.now()<1e15, 1200);
  R.removedTexts = { clashTexts, downTexts };
  if (clashTexts.some(t=>t.includes('CLASHED'))) throw new Error('B: CLASHED APART still shown');
  if (downTexts.some(t=>t==='Down!')) throw new Error('B: Down! still shown');
  G.enemies.length = 0;
}

// ---- C. single axe + 15s ready cooldown ----
{
  G.buildLevel(1); await sleep(350);
  G.enemies.length = 0;
  G.presentPowerup('axe'); await sleep(200); // backstop auto-grant
  const granted = { axeOwned:G.powerupState().axeOwned, axeCount:G.powerupState().axeCount, axeCdT:G.powerupState().axeCdT,
    desc:document.getElementById('powerupDesc').textContent };
  G.applyPowerupChoice('health'); await sleep(200);
  G.teleport(840,648); G.player.facing = 0; G.player.invulnT = 999;
  const threw1 = G.tryThrowAxe();
  const afterThrow = { threw1, axeCount:G.powerupState().axeCount, axeCdT:G.powerupState().axeCdT };
  const threw2 = G.tryThrowAxe(); // must refuse: the one axe is away
  await sleep(600);
  const tagMid = { axeCount:G.powerupState().axeCount, axeCdT:+G.powerupState().axeCdT.toFixed(2) }; // HUD axe text chip removed: readiness is the overhead axe icon now — assert state instead
  R.axeSingle = { granted, afterThrow, threw2, tagMid };
  if (!granted.axeOwned || granted.axeCount!==1 || granted.axeCdT!==0) throw new Error('C grant: '+JSON.stringify(granted));
  if (!granted.desc.startsWith('Throw (E): kills regular foes; bosses take 1 damage. 15s recharge.')) throw new Error('C desc: '+granted.desc);
  if (!threw1 || afterThrow.axeCount!==0 || !(afterThrow.axeCdT>14)) throw new Error('C throw: '+JSON.stringify(afterThrow));
  if (threw2) throw new Error('C: second throw allowed while axe away');
  const t0 = Date.now();
  await poll(()=>{ G.player.invulnT=999; return G.powerupState().axeCount===1 && G.powerupState().axeCdT<=0.05; }, 300000, 'axe ready again after 15s');
  R.axeSingle.readyAgainAfterMs = Date.now()-t0;
}

// ---- D. bosses NEVER block axes (50% block removed): the axe always lands for 1 unless the boss rolls clear ----
{
  G.buildLevel(1); await sleep(350);
  G.enemies.length = 0;
  G.teleport(840,648); G.player.facing = 0; G.player.invulnT = 999;
  const boss = G.spawnEnemy({boss:true,bossStyle:1});
  let hits=0, blocks=0, other=0; const trials=[];
  const blockedBefore = (G.soundStats().axeBlocked||0);
  for (let i=0;i<14;i++){
    boss.dead=false; boss.hp=20; boss.enraged=false; boss.state='idle'; boss.stunT=0; boss.windupT=0; boss.atkCd=999;
    boss.rollCdT=999; boss.rollT=0; boss.rollInvulnT=0; boss.x=1050; boss.y=648; boss.moveA=Math.PI; boss.steerVx=0; boss.steerVy=0;
    G.player.x=840; G.player.y=648; G.player.facing=0; G.player.invulnT=999;
    G.setAxe(1,0);
    const thrown = G.tryThrowAxe();
    if (!thrown){ trials.push('NOTHROW'); continue; }
    let sawBlocked=false; const t0=Date.now();
    while(Date.now()-t0<12000){
      if (G.floaters.some(f=>f.text==='BLOCKED!')) sawBlocked=true;
      if (boss.hp<20 || !G.axes.length) break;
      await sleep(30);
    }
    if (boss.hp<20){ hits++; trials.push('hit'); }
    else if (sawBlocked){ blocks++; trials.push('blocked'); }
    else { other++; trials.push('miss/other'); }
  }
  const blockedAfter = (G.soundStats().axeBlocked||0);
  R.axeBossNoBlock = { hits, blocks, other, trials, blockedDelta: blockedAfter-blockedBefore };
  if (hits!==14 || blocks!==0 || other!==0 || blockedAfter!==blockedBefore) throw new Error('D: every axe must land for 1 (14 hits, 0 blocks): '+JSON.stringify(R.axeBossNoBlock));
}
return R;
