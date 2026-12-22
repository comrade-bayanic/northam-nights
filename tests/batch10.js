const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
if (!G.state().started) G.startGame();
await sleep(500);

async function swingUntil(cond, timeout, label){
  const t0 = Date.now(); let swings = 0;
  while (Date.now()-t0 < timeout){
    if (G.state().swingCd<=0 && !G.execution()){ if (G.swing(0)) swings++; }
    if (cond()) return swings;
    await sleep(120);
  }
  throw new Error('TIMEOUT '+label+' swings='+swings);
}
function stageHeavy(){
  G.buildLevel(1); G.enemies.length = 0;
  G.teleport(840,648); G.player.facing = 0; G.player.vx=0; G.player.vy=0; G.player.invulnT=9999; G.player.hp=G.player.maxHp;
}

// ---- A. wave composition: heavies debut in Level 3 (2 of 8), absent in L1/L2 ----
{
  G.buildLevel(3); await sleep(300);
  R.waveL3 = G.state().types;
  G.buildLevel(2); await sleep(300);
  R.waveL2 = G.state().types;
  G.buildLevel(1); await sleep(300);
  R.waveL1 = G.state().types;
  if (!(R.waveL3.heavy===2 && R.waveL3.knight===2 && R.waveL3.spear===2 && R.waveL3.archer===2)) throw new Error('A: L3 wave '+JSON.stringify(R.waveL3));
  if (R.waveL2.heavy!==0 || R.waveL1.heavy!==0) throw new Error('A: heavies leaked outside L3 '+JSON.stringify([R.waveL1,R.waveL2]));
}

// ---- B. sword block: swings clang off the shield, zero damage, BLOCKED! floater ----
{
  stageHeavy(); await sleep(350);
  const h = G.spawnEnemyNear(912,648,'heavy');
  h.speed=0; h.atkCd=999; h.state='idle'; h.moveA=Math.PI;
  R.heavyStats = { hp:h.hp, maxHp:h.maxHp, r:h.r, speed:h.speed, shielded: G.heavyShielded(h) };
  const baseBlocks = (G.soundStats().shieldBlock||0);
  let sawBlocked=false;
  const swings = await swingUntil(()=>{ if (G.floaters.some(f=>f.text==="BLOCKED!")) sawBlocked=true; return (G.soundStats().shieldBlock||0) >= baseBlocks+2; }, 45000, 'B shield blocks');
  await sleep(300);
  R.swordBlock = { swings, blocks:(G.soundStats().shieldBlock||0)-baseBlocks, hp:h.hp, sawBlocked, shieldedAfter: G.heavyShielded(h) };
  if (h.hp !== 5) throw new Error('B: heavy took sword damage while shielded, hp='+h.hp);
  if (!sawBlocked) throw new Error('B: no BLOCKED! floater seen');
}

// ---- C. stunned heavy: shield drops — riposte damage lands, lethal stunned blow executes ----
{
  stageHeavy(); await sleep(350);
  const h = G.spawnEnemyNear(912,648,'heavy');
  h.speed=0; h.atkCd=999; h.state='stunned'; h.stunT=60; h.moveA=Math.PI;
  const blocksBefore = (G.soundStats().shieldBlock||0);
  R.stunnedShielded = G.heavyShielded(h);
  if (R.stunnedShielded !== false) throw new Error('C: stunned heavy still shielded');
  await swingUntil(()=> h.hp<5 || !!G.execution() || h.dead, 45000, 'C riposte');
  R.riposteHp = h.hp;
  if (!(h.hp===2 || h.hp<=0 || G.execution())) throw new Error('C: expected riposte to 2hp (5-3x1), got '+h.hp);
  await swingUntil(()=> !!G.execution() || h.dead || !G.enemies.includes(h), 45000, 'C execution');
  R.stunnedExec = { exec: G.execution(), dead: !!h.dead, blocksDelta:(G.soundStats().shieldBlock||0)-blocksBefore };
}

// ---- D. thrown axe: blocked while shielded, executes when stunned ----
{
  stageHeavy(); await sleep(350);
  const h = G.spawnEnemyNear(980,648,'heavy');
  h.speed=0; h.atkCd=999; h.state='idle'; h.moveA=Math.PI;
  const baseBlocks = (G.soundStats().shieldBlock||0);
  G.axes.push({x:G.player.x+34, y:G.player.y-6, vx:640, vy:0, ang:0, spin:0, life:1.2});
  const t0 = Date.now();
  while (Date.now()-t0 < 20000 && (G.soundStats().shieldBlock||0) < baseBlocks+1) await sleep(120);
  R.axeBlock = { blocked:(G.soundStats().shieldBlock||0)-baseBlocks, hp:h.hp };
  if (R.axeBlock.blocked < 1 || h.hp !== 5) throw new Error('D: axe not blocked / heavy damaged: '+JSON.stringify(R.axeBlock));
  h.state='stunned'; h.stunT=60;
  G.axes.push({x:G.player.x+34, y:G.player.y-6, vx:640, vy:0, ang:0, spin:0, life:1.2});
  const t1 = Date.now();
  while (Date.now()-t1 < 25000 && !G.execution() && !h.dead && G.enemies.includes(h)) await sleep(120);
  R.axeStunned = { exec: !!G.execution(), dead: !!h.dead, hp:h.hp };
  if (!G.execution() && !h.dead) throw new Error('D: stunned axe did not execute/kill heavy, hp='+h.hp);
}

// ---- E. boss signature weapons mapping + regular knight is a sword ----
{
  R.weapons = {};
  for (const n of [1,2,3,4,5]){
    G.buildLevel(1); await sleep(250);
    G.enemies.length = 0;
    const b = G.spawnEnemy({boss:true, bossStyle:n});
    R.weapons[n] = b ? G.bossWeaponKindOf(b) : null;
    G.enemies.length = 0;
  }
  G.buildLevel(1); await sleep(250); G.enemies.length = 0;
  const k = G.spawnEnemyNear(900,648,'knight');
  R.weapons.regularKnight = G.bossWeaponKindOf(k);
  const expect = {1:"sword",2:"warhammer",3:"axe",4:"warhammer",5:"sword",regularKnight:"sword"};
  if (JSON.stringify(R.weapons)!==JSON.stringify(expect)) throw new Error('E: weapons '+JSON.stringify(R.weapons));
}
return R;
