const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
window.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
document.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
if (!G.state().started) G.startGame();
await sleep(400);
G.enemies.length = 0;
G.setChain(0,0);
const P0 = G.state();
const dummy1 = G.spawnEnemyNear(180,180,'knight');
const dummy2 = G.spawnEnemyNear(220,180,'knight');
R.pristine = {started:P0.started, chain:P0.chain, hp:P0.hp};
function nearPlayer(dx,dy,type,hp){ const st=G.state(); const e=G.spawnEnemyNear(st.px+dx, st.py+dy, type); if(e&&hp) e.hp=e.maxHp=hp; return e; }
async function waitSwingReady(){ for(let i=0;i<60;i++){ if(G.state().swingCd<=0.01) return true; await sleep(100);} return false; }
async function waitExecEnd(enemy){ for(let i=0;i<120;i++){ if(!G.execution()) return true; await sleep(100);} return false; }

// --- base swing cd (chain 0) ---
await waitSwingReady();
G.swing(0); R.baseSwingCd = +G.state().swingCd.toFixed(3);
await waitSwingReady();

// --- riposte: stunned knight, dmg 1 -> x3 = -3, riposte cue ---
const rip0 = (G.soundStats().riposte||0), hit0 = (G.soundStats().hit||0);
const rk = nearPlayer(80,0,'knight',10); rk.state='stunned'; rk.stunT=9;
G.damageEnemy(rk,1,0);
R.riposte = {hpAfter:rk.hp, riposteCueDelta:(G.soundStats().riposte||0)-rip0, hitCueDelta:(G.soundStats().hit||0)-hit0};

// --- plain (non-execution) hit tone counter ---
const hitB = (G.soundStats().hit||0);
const pk = nearPlayer(-80,0,'knight',10);
G.damageEnemy(pk,1,Math.PI);
R.hitToneDelta = (G.soundStats().hit||0)-hitB;
pk.hp = 1; // leave for later? kill plainly below after chain tests instead: keep alive now

// --- knight execution #1 -> chain 1, swing -25% ---
const k1 = nearPlayer(80,40,'knight',3); k1.state='stunned'; k1.stunT=9;
G.damageEnemy(k1,1,0);
R.exec1Start = G.execution();
await waitExecEnd(k1); await sleep(200);
R.afterExec1 = G.chainState();
await waitSwingReady(); G.swing(0); R.swingCdChain1 = +G.state().swingCd.toFixed(3);
await waitSwingReady();

// --- plain kill must NOT feed chain ---
const pl = nearPlayer(-80,40,'knight',1);
G.damageEnemy(pl,5,Math.PI);
await sleep(200);
R.afterPlainKill = G.chainState();

// --- knight execution #2 -> chain 2 (-44%) ---
const k2 = nearPlayer(80,-40,'knight',3); k2.state='stunned'; k2.stunT=9;
G.damageEnemy(k2,1,0);
await waitExecEnd(k2); await sleep(200);
R.afterExec2 = G.chainState();
await waitSwingReady(); G.swing(0); R.swingCdChain2 = +G.state().swingCd.toFixed(3);
await waitSwingReady();

// --- cap at 4 stacks ---
G.setChain(4); await waitSwingReady(); G.swing(0); R.swingCdChain4 = +G.state().swingCd.toFixed(3);
R.chain4Hud = G.chainState();

// --- expiry ---
G.setChain(1,0.05); await sleep(900);
R.afterExpiry = G.chainState();
G.setChain(0,0);

// --- MIKI long execution + pin capture ---
const mikiSamples = [];
const sp = nearPlayer(85,0,'spear',4); sp.state='stunned'; sp.stunT=9;
G.damageEnemy(sp,2,0);
R.mikiStart = G.execution();
let mikiAliveAt09 = false, captured = false;
for(let i=0;i<80;i++){
  const ex = G.execution(); if(!ex) break;
  if(i%5===0) mikiSamples.push(+ex.t.toFixed(2));
  if(ex.t>=0.9) mikiAliveAt09 = true;
  if(!captured && ex.t>=0.60 && ex.t<=0.90){
    const cv = document.getElementById('game');
    if(cv) window.__mikiShot = cv.toDataURL('image/png');
    captured = true;
  }
  await sleep(60);
}
await waitExecEnd(sp); await sleep(300);
R.miki = {start:R.mikiStart, aliveAtT09:mikiAliveAt09, captured, samples:mikiSamples.join(','),
  corpseMiki: G.corpses.some(c=>c.miki), chainAfter: G.chainState().chain};

// --- hurt tone distinct counter ---
G.player.invulnT = 0;
const hurt0 = (G.soundStats().hurt||0), hpB = G.state().hp;
G.hurtPlayer(1,0);
R.hurtTone = {delta:(G.soundStats().hurt||0)-hurt0, hpBefore:hpB, hpAfter:G.state().hp};
G.player.hp = G.state().maxHp; G.player.invulnT = 0;
G.setChain(0,0);

// --- chase: knight spotted at 240 (old sight 165), spear at 320 (old 215) ---
G.enemies.length = 0;
G.teleport(840,648); await sleep(300);
const ck = G.spawnEnemyNear(840+240,648,'knight');
const d0 = Math.hypot(ck.x-840, ck.y-648);
await sleep(1800);
R.knightChase = {chase:ck.chase, d0:Math.round(d0), d1:Math.round(Math.hypot(ck.x-G.state().px, ck.y-G.state().py))};
G.enemies.length = 0; G.teleport(840,648); await sleep(200);
const cs = G.spawnEnemyNear(840+320,648,'spear');
const sd0 = Math.hypot(cs.x-840, cs.y-648);
await sleep(1800);
R.spearChase = {chase:cs.chase, d0:Math.round(sd0), d1:Math.round(Math.hypot(cs.x-G.state().px, cs.y-G.state().py))};

// --- natural spawns: chase fields + archer min dist on L2 ---
G.buildLevel(2); await sleep(300);
const st = G.state();
R.l2spawn = {types:st.types, archers: G.enemies.filter(e=>e.etype==='archer').map(e=>({chase:e.chase, d:Math.round(Math.hypot(e.x-st.px,e.y-st.py))})),
  knightChase:(G.enemies.find(e=>e.etype==='knight')||{}).chase};
G.buildLevel(1);
R.soundStats = G.soundStats();
return R;
