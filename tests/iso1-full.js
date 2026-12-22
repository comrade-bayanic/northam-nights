// Full Level 1 iso prototype mechanics test.
// Covers: movement, swing kill, parry->stun->execution (knight decap + spear Miki),
// chain bonus, archer arrow perfect-parry RETURN, axe instakill, roll i-frames,
// wave-clear -> boss intro -> Champion parry/exec -> spoils -> victory, death->retry, cat flee.
// Iso demos are lazy-loaded now: trigger the loader, then wait for __iso1 to appear.
if (!window.__iso1 && window.__ensureIsoDemo) window.__ensureIsoDemo("src/iso-level1.js", "__iso1");
for (let i = 0; i < 100 && !window.__iso1; i++) await new Promise(r=>setTimeout(r,150));
const I = window.__iso1;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
const cv = document.getElementById("iso1Canvas");
function shot(name){ window[name] = cv.toDataURL("image/png"); }
async function poll(fn, ms, label){
  const t0 = Date.now();
  while (Date.now() - t0 < ms){ const v = fn(); if (v) return v; await sleep(30); }
  throw new Error("timeout: " + label);
}
function st(){ return I.state(); }
function foe(id){ return st().enemies.find(e => e.id === id); }
async function swingUntilExec(e, label){ // retry swings (a swing fired during guard/cooldown is swallowed; preview dilation makes single-shot timing flaky)
  const t0 = Date.now();
  while (Date.now() - t0 < 8000){
    if (st().exec) return st().exec;
    const f = foe(e.id);
    if (f) I.setAim(f.x, f.y);
    I.pressSwing();
    await sleep(120);
  }
  throw new Error("timeout: " + label);
}
async function stageEnemy(type, hx, hy, ex, ey){
  const ph0 = st().phase;
  if (ph0 !== "wave") I.reset(); // clearEnemies() in wave phase would trigger boss intro; reset first, stage synchronously
  I.clearEnemies();
  I.setHeroHp(5);
  I.teleportPlayer(hx, hy);
  I.setAim(ex, ey);
  const e = I.spawnEnemyAt(type, ex, ey);
  await sleep(150);
  return e;
}
// --- open + begin ---
I.open();
await sleep(500);
if (st().phase === "title") I.begin();
await sleep(400);
R.begun = { phase: st().phase, foes: st().enemies.length };

// --- movement (hold D) ---
I.setHeroHp(5);
I.teleportPlayer(840, 648); I.setAim(840, 400);
await sleep(200);
const mx0 = st().hero.x, my0 = st().hero.y;
I.holdKey("KeyD", true);
await sleep(700);
I.holdKey("KeyD", false);
const mh = st().hero;
R.movement = { dx: Math.round(mh.x - mx0), dy: Math.round(mh.y - my0), speedSnap: mh.speed };

// --- swing kill (soften then swing) ---
{
  const e = await stageEnemy("knight", 840, 648, 895, 648);
  I.damageEnemyAt(e.id, 3); // hp 1 (knockback flings him east)
  e.x = 895; e.y = 648; e.kvx = 0; e.kvy = 0;
  I.setAim(895, 648);
  I.pressSwing();
  const killed = await poll(()=> foe(e.id) && foe(e.id).dead, 4000, "swing kill");
  R.swingKill = { dead: killed.dead, kills: st().kills };
}

// --- knight parry -> execution ---
{
  const e = await stageEnemy("knight", 840, 648, 840, 593); // 55px north (open lane)
  await poll(()=>{ const f = foe(e.id); return f && f.state === "windup" && f.windupT !== null && f.windupT <= 0.12; }, 6000, "knight windup late");
  I.setAim(840, 593);
  I.pressGuard();
  await poll(()=>{ const f = foe(e.id); return f && f.state === "stunned"; }, 3000, "knight stunned by parry");
  R.knightParryStun = true;
  const exec = await swingUntilExec(e, "knight execution starts");
  R.knightExecStyle = exec.style;
  await poll(()=> st().exec && st().exec.t > 0.35 && st().exec.t < 0.6, 3000, "knight exec mid");
  shot("__shotExec");
  const dead = await poll(()=> foe(e.id) && foe(e.id).dead, 5000, "knight exec kill");
  await sleep(300);
  R.knightExec = { dead: dead.dead, chain: st().chain, execSound: st().soundStats.execution || 0 };
}

// --- spear Miki execution ---
{
  const e = await stageEnemy("spear", 840, 648, 840, 578); // 70px north
  await poll(()=>{ const f = foe(e.id); return f && f.state === "windup" && f.windupT !== null && f.windupT <= 0.10; }, 6000, "spear windup late");
  I.setAim(840, 578);
  I.pressGuard();
  await poll(()=>{ const f = foe(e.id); return f && f.state === "stunned"; }, 3000, "spear stunned");
  const exec = await swingUntilExec(e, "spear execution starts");
  R.spearExecStyle = exec.style;
  await poll(()=> st().exec && st().exec.t > 0.6 && st().exec.t < 0.95, 4000, "spear pin phase");
  shot("__shotMiki");
  await poll(()=> foe(e.id) && foe(e.id).dead, 6000, "spear exec kill");
  R.spearExec = { dead: true, mikiStamp: st().soundStats.mikiStamp || 0, chain: st().chain };
}

// --- archer arrow return ---
{
  let returned = false;
  const clang0 = st().soundStats.clang || 0;
  let endHp = null, endDead = null;
  for (let attempt = 0; attempt < 4 && !returned; attempt++){
    I.clearEnemies();
    I.setHeroHp(5);
    I.teleportPlayer(450, 640);
    const e = I.spawnEnemyAt("archer", 450, 335);
    await sleep(200);
    let wasWindup = false, loosed = false, looseDist = 305;
    const t0 = Date.now();
    while (Date.now() - t0 < 12000 && !loosed){
      const s = st(); const f = s.enemies.find(x => x.id === e.id);
      if (!f || f.dead) break;
      I.setAim(f.x, f.y);
      if (f.state === "windup") wasWindup = true;
      else if (wasWindup && f.state === "recover") { loosed = true; looseDist = Math.hypot(f.x - 450, f.y - 640); }
      await sleep(30);
    }
    if (!loosed) continue;
    const delayMs = Math.max(30, (looseDist / 520 - 0.15) * 1150);
    await sleep(delayMs);
    const f2 = st().enemies.find(x => x.id === e.id);
    if (f2) I.setAim(f2.x, f2.y);
    I.pressGuard();
    const hp0 = f2 ? f2.hp : 3;
    const t1 = Date.now();
    while (Date.now() - t1 < 3000){
      const s2 = st(); const f3 = s2.enemies.find(x => x.id === e.id);
      if ((s2.soundStats.clang || 0) > clang0 && f3 && (f3.hp < hp0 || f3.dead)){ returned = true; endHp = f3.hp; endDead = f3.dead; break; }
      await sleep(30);
    }
  }
  R.arrowReturn = { returned, archerHp: endHp, archerDead: endDead, clangDelta: (st().soundStats.clang || 0) - clang0 };
}

// --- axe instakill ---
{
  const e = await stageEnemy("knight", 840, 648, 990, 648); // 150px east, in axe range
  I.setAim(990, 648);
  const axes0 = st().hero.axes;
  I.pressAxe();
  await poll(()=> foe(e.id) && foe(e.id).dead, 4000, "axe kill");
  R.axeKill = { dead: true, axesSpent: axes0 - st().hero.axes };
}

// --- roll i-frames ---
{
  const e = await stageEnemy("knight", 840, 648, 840, 593);
  await poll(()=>{ const f = foe(e.id); return f && f.state === "windup" && f.windupT !== null && f.windupT <= 0.20; }, 6000, "roll-test windup");
  I.setAim(770, 648); // roll away (west) via facing... roll uses velocity/facing; set aim west
  I.pressRoll();
  const rolling = await poll(()=> st().hero.rollT > 0, 1500, "roll active");
  R.rollActive = rolling;
  await sleep(1300);
  R.rollNoDamage = st().hero.hp === 5;
}

// --- wave clear -> boss intro -> boss fight -> spoils -> victory ---
{
  I.clearEnemies();
  await poll(()=> st().phase === "bossIntro", 4000, "boss intro phase");
  R.bossIntroPhase = true;
  await sleep(3200);
  shot("__shotBossIntro");
  I.skipIntro();
  await poll(()=> st().phase === "boss", 5000, "boss phase");
  const bs = st().boss;
  R.bossSpawned = bs ? { hp: bs.hp, state: bs.state } : null;
  const bossId = st().enemies.find(e => e.type === "boss").id;
  const bpos = st().enemies.find(e => e.id === bossId);
  I.teleportPlayer(bpos.x, bpos.y + 55);
  I.setAim(bpos.x, bpos.y);
  await poll(()=>{ const f = foe(bossId); return f && f.state === "windup" && f.windupT !== null && f.windupT <= 0.11; }, 8000, "boss windup late");
  I.setAim(bpos.x, bpos.y);
  I.pressGuard();
  await poll(()=>{ const f = foe(bossId); return f && f.state === "stunned"; }, 4000, "boss stunned");
  R.bossParryStun = true;
  const bp = st().enemies.find(e => e.id === bossId);
  I.setAim(bp.x, bp.y);
  I.pressSwing();
  const exec = await poll(()=> st().exec, 4000, "boss execution starts");
  R.bossExecStyle = exec.style;
  await poll(()=> st().phase === "spoils", 16000, "spoils phase");
  shot("__shotSpoils");
  R.spoilsPhase = { phase: st().phase, bossDead: st().boss.dead };
  I.spoilPick(0);
  await sleep(300);
  R.victory = { phase: st().phase, maxHp: st().hero.maxHp, hp: st().hero.hp };
}

// --- death -> retry ---
{
  I.reset();
  await sleep(400);
  const e = await stageEnemy("knight", 840, 648, 840, 593);
  I.setHeroHp(1);
  await poll(()=> st().phase === "dead", 8000, "death phase");
  R.deathPhase = true;
  window.dispatchEvent(new KeyboardEvent("keydown", {code:"KeyR", bubbles:true}));
  await poll(()=> st().phase === "wave" && st().hero.hp === 5, 5000, "retry to wave");
  R.retryWorks = true;
}

// --- cat flees hero ---
{
  const c0 = st().cat;
  I.teleportPlayer(c0.x + 20, c0.y);
  await sleep(1200);
  const c1 = st().cat;
  R.catFlee = { from: c0, to: c1, moved: Math.round(Math.hypot(c1.x - c0.x, c1.y - c0.y)) };
}

return R;
