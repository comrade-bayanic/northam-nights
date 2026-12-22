// Battering Ram: roll contact hurls the foe back 1.5 body lengths (3r incl. the hit's own knockback)
const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
if (!G.state().started) G.startGame();
await sleep(500);
// grant Ram via level-select 5 (startGame grants earlier primaries), then re-stage Level 1
{ const sel=document.getElementById("levelSelect"); if (sel) sel.value="5"; G.startGame(); }
await sleep(400);
R.ramOwned = G.powerupState().ram;
if (!R.ramOwned) throw new Error('ram not owned after lvl5 start');

async function ramRollEast(){
  const t0=Date.now();
  while (Date.now()-t0<30000){ G.player.facing=0; if (G.tryRoll()) return true; await sleep(120); }
  return false;
}
function stage(){
  G.buildLevel(1); G.enemies.length=0; G.corpses.length=0;
  G.teleport(840,648); G.player.facing=0; G.player.vx=0; G.player.vy=0; G.player.invulnT=9999; G.player.hp=G.player.maxHp;
}

// ---- A. regular knight: hurl distance ~3r ----
{
  stage(); await sleep(350);
  const k=G.spawnEnemyNear(902,648,'knight');
  k.hp=99; k.atkCd=999; k.speed=0; k.state='idle'; k.moveA=Math.PI;
  const x0=k.x, hp0=k.hp, kn0=G.soundStats().ramKnock||0;
  if (!await ramRollEast()) throw new Error('A: roll never fired');
  let dxFirst=null; const t0=Date.now();
  while (Date.now()-t0<20000){ if ((G.soundStats().ramKnock||0)>kn0){ dxFirst=k.x-x0; break; } await sleep(30); }
  await sleep(500);
  R.knight = { r:k.r, dxAtContact:dxFirst!==null?Math.round(dxFirst):null, dxLater:Math.round(k.x-x0), dy:Math.round(k.y-648), hpLost:hp0-k.hp, knockCount:(G.soundStats().ramKnock||0)-kn0 };
  if (!(R.knight.knockCount>=1)) throw new Error('A: ramKnock never fired');
  if (!(dxFirst >= 3*k.r-14 && dxFirst <= 3*k.r+34)) throw new Error('A: knight contact hurl off spec (~3r): '+dxFirst);
  if (!(Math.abs(R.knight.dy)<=6)) throw new Error('A: knight hurled sideways dy='+R.knight.dy);
  if (!(R.knight.hpLost===1)) throw new Error('A: ram damage changed: '+R.knight.hpLost);
}

// ---- B. boss: also hurled ~3r ----
{
  stage(); await sleep(350);
  const b=G.spawnEnemy({boss:true,bossStyle:1});
  b.x=902; b.y=648; b.moveA=Math.PI; b.speed=0; b.atkCd=999; b.rollCdT=999;
  b.hp=99;
  const x0=b.x, kn0=G.soundStats().ramKnock||0;
  if (!await ramRollEast()) throw new Error('B: roll never fired');
  let dxFirst=null; const t0=Date.now();
  while (Date.now()-t0<20000){ if ((G.soundStats().ramKnock||0)>kn0){ dxFirst=b.x-x0; break; } await sleep(30); }
  await sleep(500);
  R.boss = { r:b.r, dxAtContact:dxFirst!==null?Math.round(dxFirst):null, dxLater:Math.round(b.x-x0), knockCount:(G.soundStats().ramKnock||0)-kn0 };
  if (!(dxFirst >= 3*b.r-16 && dxFirst <= 3*b.r+36)) throw new Error('B: boss contact hurl off spec (~3r): '+dxFirst);
}
return R;
