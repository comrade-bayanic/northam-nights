// Beheaded corpses: execution decapitations (boss/knight) leave a bloody neck stump (beheaded flag); plain kills keep heads
const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
if (!G.state().started) G.startGame();
await sleep(400);

async function stageExec(make){
  G.buildLevel(1); G.enemies.length=0; G.corpses.length=0; G.heads.length=0;
  G.teleport(840,648); G.player.facing=0; G.player.vx=0; G.player.vy=0; G.player.invulnT=9999; G.player.hp=G.player.maxHp;
  await sleep(300);
  const e = make();
  const t0=Date.now();
  while (Date.now()-t0<45000 && !G.execution()){ if (G.state().swingCd<=0) G.swing(0); await sleep(100); }
  if (!G.execution()) throw new Error('execution never started');
  const t1=Date.now(); let dead=false;
  while (Date.now()-t1<90000){ if (e.dead){ dead=true; break; } await sleep(80); }
  await sleep(400);
  return { e, dead };
}

// ---- A. boss execution -> beheaded boss corpse + severed head prop ----
{
  const {e, dead} = await stageExec(()=>{
    const b=G.spawnEnemy({boss:true, bossStyle:1});
    b.x=912; b.y=648; b.hp=2; b.maxHp=20; b.state='stunned'; b.stunT=120; b.atkCd=999; b.speed=0; b.rollCdT=999; b.moveA=Math.PI;
    return b;
  });
  const c = G.corpses.find(x=>x.boss);
  R.A = { dead, corpse: c?{bossStyle:c.bossStyle, beheaded:!!c.beheaded, r:c.r}:null, heads:G.heads.length };
  if (!dead) throw new Error('A: boss never died in execution');
  if (!c) throw new Error('A: no boss corpse');
  if (!c.beheaded) throw new Error('A: boss exec corpse not beheaded: '+JSON.stringify(R.A));
  if (!(G.heads.length>=1)) throw new Error('A: no severed head prop spawned');
}

// ---- B. plain (non-execution) boss kill -> head retained ----
{
  G.buildLevel(1); G.enemies.length=0; G.corpses.length=0;
  G.teleport(840,300); G.player.invulnT=9999; G.player.hp=G.player.maxHp;
  const b = G.spawnEnemy({boss:true, bossStyle:2});
  b.x=840; b.y=648; b.hp=5;
  G.damageEnemy(b, 9999, 0);
  await sleep(200);
  const c = G.corpses.find(x=>x.boss);
  R.B = c ? { bossStyle:c.bossStyle, beheaded:!!c.beheaded } : null;
  if (!c) throw new Error('B: no boss corpse');
  if (c.beheaded) throw new Error('B: plain-kill boss corpse wrongly beheaded');
}

// ---- C. knight execution -> beheaded regular corpse ----
{
  const {e, dead} = await stageExec(()=>{
    const k=G.spawnEnemyNear(912,648,'knight');
    k.hp=1; k.state='stunned'; k.stunT=120; k.atkCd=999; k.speed=0; k.moveA=Math.PI;
    return k;
  });
  const c = G.corpses.find(x=>!x.boss && !x.miki && !x.bisect);
  R.C = { dead, corpse: c?{etype:c.etype, beheaded:!!c.beheaded}:null };
  if (!dead) throw new Error('C: knight never died in execution');
  if (!c) throw new Error('C: no generic knight corpse');
  if (!c.beheaded) throw new Error('C: knight exec corpse not beheaded: '+JSON.stringify(R.C));
}
return R;
