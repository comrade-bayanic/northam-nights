// Shockwave +50% emoji/flee timing AND front-arc sight (20deg total, +-10deg, x1.3 range).
// Part A: bystander fields (icon/shock 0.3, budget 1.5x, pace unchanged), emoji alive at 0.25 game-s,
//         backstep budget reaches zero at ~0.3 game-s, displacement ~106.8px.
// Part B: stationary knight (speed 0, facing east): chase-branch facing snap (moveA->player angle)
//         appears only when player is within effective sight range for that direction.
const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const nextFrame = ()=>new Promise(r=>requestAnimationFrame(r));
const R = { pass: true };
function chk(name, cond, extra){ R[name] = cond; if(!cond){ R.pass = false; if(extra!==undefined) R[name+"_x"] = extra; } }
const wrap = (a)=>{ while(a>Math.PI)a-=2*Math.PI; while(a<-Math.PI)a+=2*Math.PI; return a; };
window.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
document.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
if (!G.state().started) G.startGame();
await sleep(500);
G.enemies.length = 0; G.setChain(0,0);
let st = G.state();
const EX = st.px, EY = st.py; // foe staging origin (player spawn)

// ---------- Part A: execution shockwave timing ----------
const b = G.spawnEnemyNear(EX+64, EY, 'knight');
chk('bystanderSpawned', !!b);
if (b){
  b.x = EX+64; b.y = EY; b.state = 'idle';
  const x0 = b.x, y0 = b.y;
  G.executionShockwave(EX, EY);
  const d = 64, fall = 1 - d/160, expectBudget = (34 + 62*fall) * 1.5;
  chk('iconInit03', Math.abs((b.shockIconT||0) - 0.3) < 0.002, b.shockIconT);
  chk('shockInit03', Math.abs((b.shockT||0) - 0.3) < 0.002, b.shockT);
  chk('budget15x', Math.abs((b._bsRemain||0) - expectBudget) < 0.6, [b._bsRemain, expectBudget]);
  chk('paceWalkSpeed', Math.abs((b._bsSpeed||0) - b.speed) < 0.01, [b._bsSpeed, b.speed]);
  let elapsed = 0, prev = b.shockIconT, iconAt025 = null, remainZeroAt = null, frames = 0;
  while (frames++ < 600){
    await nextFrame();
    const cur = b.shockIconT||0;
    if (cur > 0){ if (prev > cur) elapsed += prev - cur; prev = cur; }
    else if (prev > 0){ elapsed += prev; prev = 0; }
    if (iconAt025 === null && elapsed >= 0.25) iconAt025 = cur > 0;
    if (remainZeroAt === null && (b._bsRemain||0) <= 0 && elapsed > 0.05) remainZeroAt = elapsed;
    if (cur <= 0 && (b._bsRemain||0) <= 0 && elapsed > 0.05) break;
  }
  R.timing = { clearAt: +elapsed.toFixed(3), remainZeroAt: remainZeroAt===null?null:+remainZeroAt.toFixed(3), disp: +Math.hypot(b.x-x0, b.y-y0).toFixed(1) };
  chk('iconAliveAt025', iconAt025 === true, iconAt025);
  chk('clearAt03', elapsed >= 0.28 && elapsed <= 0.38, elapsed);
  chk('fleeLasts03', remainZeroAt !== null && remainZeroAt >= 0.24 && remainZeroAt <= 0.37, remainZeroAt);
  chk('fleeDistance', Math.hypot(b.x-x0, b.y-y0) > 25 && Math.hypot(b.x-x0, b.y-y0) < 55, Math.hypot(b.x-x0,b.y-y0)); // walk pace 128px/s x 0.3s ~= 38px (was 104.5 at scramble pace)
}

// ---------- Part B: front-arc sight ----------
// knight chase = 260 (base), cone range = 338. Foe faces east (moveA 0), frozen (speed 0).
const e = G.spawnEnemyNear(EX+400, EY, 'knight');
chk('coneSpawned', !!e && e.chase === 260, e && e.chase);
async function sightTrial(label, angDeg, dist, expectSeen){
  G.enemies.length = 0; G.enemies.push(e);
  e.x = EX; e.y = EY; e.state = 'idle'; e.speed = 0; e.moveA = 0; e.wanderA = 0; e.wanderT = 99;
  e.homeX = EX; e.homeY = EY; e.steerVx = 0; e.steerVy = 0; e.atkCd = 9; e.shockT = 0; e.shockIconT = 0; e._bsRemain = 0;
  e.dead = false; e.hp = e.maxHp = 99;
  const a = angDeg*Math.PI/180;
  G.teleport(EX + Math.cos(a)*dist, EY + Math.sin(a)*dist);
  await sleep(700);
  const pAng = Math.atan2(G.player.y-e.y, G.player.x-e.x);
  const seen = Math.abs(wrap((e.moveA||0) - pAng)) < 0.03;
  const stayedEast = Math.abs(wrap(e.moveA||0)) < 0.03;
  chk(label, expectSeen ? seen : stayedEast, { moveA: +(e.moveA||0).toFixed(3), pAng: +pAng.toFixed(3), seen, stayedEast });
}
if (e){
  await sightTrial('coneIn9deg299',    9, 299, true);
  await sightTrial('coneOut11deg299', 11, 299, false);
  await sightTrial('coneInNeg9deg299', -9, 299, true);
  await sightTrial('coneOut9deg351',   9, 351, false);
  await sightTrial('behindBase234',  180, 234, true);
  await sightTrial('behindOut299',   180, 299, false);
  await sightTrial('coneEdge5deg325',  5, 325, true);
}
G.enemies.length = 0;
G.teleport(EX, EY);
return R;
