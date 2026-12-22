// Prop sounds (player vs enemy) + difficulty select verification.
// Run AFTER page_refresh: page_eval {path:"scratch/test-prop-diff.js", reload:true}
const G = window.__game;
const log = [];
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
async function poll(fn, timeoutMs, label){
  const t0 = Date.now();
  while (Date.now()-t0 < timeoutMs){ const v = fn(); if (v) return v; await sleep(60); }
  throw new Error("timeout: "+label);
}
const stats = ()=>G.soundStats();
const diffOf = (a,b)=>{ const o={}; for (const k of new Set([...Object.keys(a),...Object.keys(b)])){ const d=(b[k]||0)-(a[k]||0); if (d) o[k]=d; } return o; };
function findProp(kind){ const p = G.props.find(p=>p.alive&&p.kind===kind); if (!p) throw new Error("no alive prop "+kind); return p; }

// ---- 0. pristine + default difficulty BEFORE start ----
const ds0 = G.difficultyState();
log.push({step:"pristine", ds0, state:{started:G.state().started, layout:G.layout, hp:G.state().hp, diff:G.state().difficulty}});
if (ds0.difficulty!=="regular" || ds0.select!=="regular" || Math.abs(ds0.guardDur-0.40)>1e-9 || Math.abs(ds0.perfectWin-0.22)>1e-9) throw new Error("default difficulty wrong: "+JSON.stringify(ds0));

// ---- 1. start regular, clear foes, measure guard windows behaviorally ----
G.startGame(); // reads select (regular)
await sleep(150);
G.enemies.length = 0;
async function measureGuard(label){
  // wait for cooldown, raise guard, read exact fresh guardT, then poll until perfect flips off + guard expires
  await poll(()=>G.guardState().guardCd<=0 && G.guardState().guardT<=0, 6000, label+" cd ready");
  const ok = G.tryDeflect();
  const fresh = G.guardState(); // synchronous read right after raise (before next frame decay)
  let flipGuardT = null, expired = false; const t0 = Date.now();
  while (Date.now()-t0 < 4000){
    const g = G.guardState();
    if (flipGuardT===null && !g.perfect) flipGuardT = g.guardT;
    if (g.guardT<=0){ expired = true; break; }
    await sleep(40);
  }
  return {raiseOk:ok, freshGuardT:fresh.guardT, freshPerfect:fresh.perfect, flipGuardT, expired, ds:G.difficultyState()};
}
const reg = await measureGuard("regular");
log.push({step:"guard-regular", ...reg});
// regular: fresh guard 0.40, perfect flips off when guardT drops to <=0.18 (first non-perfect sample <0.18+frame step)
if (!reg.raiseOk || Math.abs(reg.freshGuardT-0.40)>0.001 || reg.flipGuardT===null || reg.flipGuardT>0.185 || !reg.expired) throw new Error("regular guard wrong: "+JSON.stringify(reg));

// ---- 2. EASY via select + setDifficulty, measure again ----
document.getElementById("difficultySelect").value = "easy";
document.getElementById("difficultySelect").dispatchEvent(new Event("change",{bubbles:true}));
const dsEasySel = G.difficultyState();
G.setDifficulty("easy");
const easy = await measureGuard("easy");
log.push({step:"guard-easy", dsEasySel, ...easy});
// easy: fresh guard 0.60 (~0.40*1.5), perfect flips off at guardT <= 0.60-0.33=0.27
if (!dsEasySel || dsEasySel.difficulty!=="easy") throw new Error("select live-change failed: "+JSON.stringify(dsEasySel));
if (!easy.raiseOk || Math.abs(easy.freshGuardT-0.60)>0.001 || easy.flipGuardT===null || easy.flipGuardT>0.32 || easy.flipGuardT<0.22 || !easy.expired) throw new Error("easy guard wrong: "+JSON.stringify(easy));
// back to regular for the rest of the run
G.setDifficulty("regular");

// ---- 3. PLAYER sword hits + destroys a crate (player cues) ----
const crateP = findProp("crate");
G.teleport(crateP.x-62, crateP.y);
// face east and swing: hold facing by re-setting each attempt (mouse aim may override in update; swing angle param sets facing at swing)
async function playerSwingAt(tx, ty){
  const ang = Math.atan2(ty-G.player.y, tx-G.player.x);
  G.player.facing = ang;
  const ok = G.swing(ang);
  return ok;
}
let before = stats();
let okSwing = await playerSwingAt(crateP.x, crateP.y);
await poll(()=>crateP.hp<2, 4000, "player swing hits crate");
const afterHitP = stats();
log.push({step:"player-sword-hit", okSwing, crateHp:crateP.hp, delta:diffOf(before, afterHitP)});
// wait out swing cooldown (0.68 game-s ~ dilation) then strike the killing blow
await poll(()=>G.state().swingCd<=0, 6000, "swing cd");
before = stats();
const okSwing2 = await playerSwingAt(crateP.x, crateP.y);
await poll(()=>!crateP.alive, 4000, "player destroys crate");
const afterBreakP = stats();
log.push({step:"player-sword-break", okSwing2, delta:diffOf(before, afterBreakP)});
// NOTE: killing blow plays hit cue then break cue in same frame; L1 has crate pairs 28px apart ([392,213] & [364,213]) so one swing can clip a neighbour too — assert >=1
if (!((afterBreakP.propBreak||0)-(before.propBreak||0)>=1)) throw new Error("player break cue missing: "+JSON.stringify(diffOf(before,afterBreakP)));

// ---- 4. ENEMY arrows chip + destroy a crate (enemy cues) ----
const crateE = findProp("crate");
async function enemyArrowInto(crate){
  // stage the arrow just inside the crate's collider radius (18px out, centre-height): some L1 crates hug house walls,
  // so a longer lane gets eaten by houseAt interception first. src:null — a live archer token would loose stray arrows and muddy the counters.
  G.arrows.push({x:crate.x-18, y:crate.y-4, vx:432, vy:0, ang:0, life:1.3, src:null});
}
before = stats();
await enemyArrowInto(crateE);
await poll(()=>crateE.hp<2, 5000, "enemy arrow hits crate");
const afterHitE = stats();
log.push({step:"enemy-arrow-hit", crateHp:crateE.hp, delta:diffOf(before, afterHitE)});
if (!((afterHitE.propHitEnemy||0)-(before.propHitEnemy||0)===1)) throw new Error("enemy hit cue missing: "+JSON.stringify(diffOf(before,afterHitE)));
if (((afterHitE.propHit||0)-(before.propHit||0))!==0) throw new Error("enemy arrow used PLAYER cue: "+JSON.stringify(diffOf(before,afterHitE)));
before = stats();
await enemyArrowInto(crateE);
await poll(()=>!crateE.alive, 5000, "enemy arrow destroys crate");
const afterBreakE = stats();
log.push({step:"enemy-arrow-break", delta:diffOf(before, afterBreakE)});
if (!((afterBreakE.propBreakEnemy||0)-(before.propBreakEnemy||0)===1)) throw new Error("enemy break cue missing: "+JSON.stringify(diffOf(before,afterBreakE)));
if (((afterBreakE.propHitEnemy||0)-(before.propHitEnemy||0))!==1) throw new Error("enemy killing arrow should also thud (hit+break): "+JSON.stringify(diffOf(before,afterBreakE)));

// ---- 5. ENEMY melee weapon tip catches a prop (enemy cues) ----
const crateM = findProp("crate");
// park the player far away so resolveImpact is a pure whiff; knight lunges east, tip = e.r+30 = 45px ahead
G.teleport(200, 200);
const knight = G.spawnEnemyNear(crateM.x-45, crateM.y, "knight");
knight.state = "strike"; knight.moveA = 0; knight.lungeSpeed = 210; knight.strikeDur = 0.16; knight.strikeT = 0.09; knight.struck = false; knight.speed = 0;
before = stats();
await poll(()=>crateM.hp<2, 5000, "enemy melee tip hits crate");
const afterHitM = stats();
log.push({step:"enemy-melee-hit", crateHp:crateM.hp, delta:diffOf(before, afterHitM)});
if (!((afterHitM.propHitEnemy||0)-(before.propHitEnemy||0)>=1)) throw new Error("enemy melee prop cue missing: "+JSON.stringify(diffOf(before,afterHitM)));

// ---- 6. PLAYER axe chops a prop (player cues) ----
// grant axe the way level-select does: rebuild at level 3 keeps props; simpler: setLevel+buildLevel then re-grant flags via startGame path is heavy.
// Use current run: axeOwned may be false at L1 -> use debug startGame with levelSelect=3, then re-find a crate.
document.getElementById("levelSelect").value = "3";
G.startGame();
await sleep(200);
G.enemies.length = 0;
const pw = G.powerupState();
const crateA = G.props.filter(p=>p.alive&&p.kind==="crate").sort((a,b)=>a.x-b.x)[0]; // westernmost: the axe meets it first (392 sits behind 364)
G.teleport(crateA.x-150, crateA.y);
G.player.facing = 0; // east
before = stats();
const axeOk = G.tryThrowAxe(0);
await poll(()=>crateA.hp<2, 5000, "player axe hits crate");
const afterAxe = stats();
log.push({step:"player-axe-hit", axeOwned:pw.axeOwned, axeOk, crateHp:crateA.hp, delta:diffOf(before, afterAxe)});
if (!pw.axeOwned || !axeOk) throw new Error("axe not available/thrown: "+JSON.stringify({pw,axeOk}));
if (!((afterAxe.propHit||0)-(before.propHit||0)>=1)) throw new Error("player axe prop cue missing: "+JSON.stringify(diffOf(before,afterAxe)));

// ---- 7. parry still works on EASY (wider window functional, not just numbers) ----
G.setDifficulty("easy");
G.enemies.length = 0;
const pk = G.spawnEnemyNear(G.player.x+120, G.player.y, "knight");
pk.speed = 0;
// raise guard, fine-sample until perfect flips off, record guardT at the flip:
// regular flips at <=0.18, easy must flip at ~0.27 (0.60-0.33) — i.e. perfect persists deeper into the countdown's tail than regular's cutoff... in guardT terms it flips HIGHER because the guard started higher.
await poll(()=>G.guardState().guardCd<=0, 6000, "easy guard cd");
G.tryDeflect();
let flipG = null; const t0 = Date.now();
while (Date.now()-t0 < 6000){
  const g = G.guardState();
  if (g.guardT>0 && !g.perfect){ flipG = g; break; }
  if (g.guardT<=0) break;
  await sleep(15);
}
const late = flipG;
log.push({step:"easy-late-perfect", ds:G.difficultyState(), late});
if (!late || late.guardT<=0.22 || late.guardT>0.32) throw new Error("easy perfect flip should land ~0.27 (regular: ~0.18): "+JSON.stringify(late));
G.setDifficulty("regular");

log.push({step:"done", stats:stats(), ds:G.difficultyState(), state:{difficulty:G.state().difficulty, hp:G.state().hp}});
return log;
