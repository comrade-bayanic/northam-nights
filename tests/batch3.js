const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
window.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
document.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
if (!G.state().started) G.startGame();
await sleep(500);
G.enemies.length = 0;
G.setChain(0,0);
async function waitExecEnd(maxMs=20000){ const t0=Date.now(); while(Date.now()-t0<maxMs){ if(!G.execution()) return true; await sleep(120);} return false; }
async function execTest(label, make){
  try{
  const before = G.soundStats();
  const stainsBefore = G.bloodStains.length;
  const e = make();
  if(!e) return {error:'make returned undefined', enemies:G.enemies.map(x=>x.etype+':'+(x.isBoss?'boss'+x.bossStyle:''))};
  e.state='stunned'; e.stunT=9;
  G.damageEnemy(e,1,0);
  const ex0 = G.execution();
  const ended = await waitExecEnd();
  await sleep(250);
  const after = G.soundStats();
  return { style: ex0?ex0.style:null, ended, dead: !!e.dead,
    executionDelta: (after.execution||0)-(before.execution||0),
    styleDelta: (after["exec_"+(ex0?ex0.style:"")]||0)-(before["exec_"+(ex0?ex0.style:"")]||0),
    stainsDelta: G.bloodStains.length-stainsBefore, chain: G.state().chain };
  }catch(err){ return {error:String(err)}; }
}
function near(dx,dy,type,hp){ const st=G.state(); const e=G.spawnEnemyNear(st.px+dx, st.py+dy, type); if(e&&hp) e.hp=e.maxHp=hp; return e; }

// knight decapitation
R.knight = await execTest('knight', ()=>near(80,30,'knight',3));
// spear Miki counter
R.spear = await execTest('spear', ()=>near(80,-30,'spear',3));
// archer bisect
R.archer = await execTest('archer', ()=>near(-80,40,'archer',3));
// boss1 crown execution
R.boss1 = await execTest('boss1', ()=>{ G.enemies.length=0; const e=G.spawnEnemy({boss:true,bossStyle:1}); if(e){ e.hp=3; e.x=G.state().px+90; e.y=G.state().py+20; } return e; });

// roll animation state: tumble runs the full duration and clears
G.enemies.length=0;
G.player.facing = 0;
const rollOk = G.tryRoll();
let sawRoll=false, sawMid=false;
for(let i=0;i<40;i++){ const rs=G.rollState(); if(rs.rollT>0) sawRoll=true; if(rs.rollT>0.08 && rs.rollT<0.34) sawMid=true; if(sawRoll && rs.rollT<=0) break; await sleep(60); }
R.roll = {started: rollOk, sawRoll, sawMid, after: G.rollState(), hp: G.state().hp};

// minimap radii: stage 2 regulars + player, read pixel at expected enlarged-icon locations is fragile;
// instead verify the minimap canvas has non-background pixels near a staged enemy's projected spot.
return R;
