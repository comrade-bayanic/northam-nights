// Archer execution rework: free-hand grab + lift by the throat, 0.2s throttle, release, bisect.
// Stages a lethal stunned blow on an archer (batch3 pattern) and samples G.execution() per rAF.
const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const nextFrame = ()=>new Promise(r=>requestAnimationFrame(r));
const R = { pass:true };
function chk(name, cond, extra){ R[name]=cond; if(!cond){ R.pass=false; if(extra!==undefined) R[name+"_x"]=extra; } }
window.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
document.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
if (!G.state().started) G.startGame();
await sleep(500);
G.enemies.length = 0;
G.setChain(0,0);
const before = G.soundStats();
const st = G.state();
const e = G.spawnEnemyNear(st.px-80, st.py+40, 'archer');
e.hp = e.maxHp = 3;
e.state = 'stunned'; e.stunT = 9;
G.damageEnemy(e, 1, 0); // stunned x3 = lethal -> execution
const ex0 = G.execution();
chk('execStarted', !!ex0 && ex0.style==="archer", ex0);
// sample every frame until the execution ends
let sawGrabFull=false, sawThrottle=false, sawLiftWhileThrottle=false, sawRelease=false, frames=0, maxT=0;
while (frames++ < 900){
  const ex = G.execution();
  if (!ex) break;
  maxT = Math.max(maxT, ex.t);
  if (ex.archerGrab){
    const g = ex.archerGrab;
    if (g.grab>=0.99 && ex.t < ex.slash) sawGrabFull = true;
    if (g.throttle>0.5) sawThrottle = true;
    if (g.throttle>0.3 && g.lift>=14) sawLiftWhileThrottle = true;
    if (g.release>0.5 && ex.t < ex.slash) sawRelease = true;
  }
  await nextFrame();
}
const ended = !G.execution();
await sleep(300);
const after = G.soundStats();
chk('sawGrabFull', sawGrabFull, {frames, maxT});
chk('sawThrottle', sawThrottle);
chk('sawLiftWhileThrottle', sawLiftWhileThrottle);
chk('sawReleaseBeforeSlash', sawRelease);
chk('ended', ended);
chk('victimDead', !!e.dead);
chk('bisectCorpse', G.corpses.some(c=>c.bisect));
chk('archerGrabSnd', (after.archerGrab||0)-(before.archerGrab||0) >= 1, after.archerGrab);
chk('archerThrottleSnd', (after.archerThrottle||0)-(before.archerThrottle||0) >= 2, after.archerThrottle);
chk('archerReleaseSnd', (after.archerRelease||0)-(before.archerRelease||0) >= 1, after.archerRelease);
chk('execStyleSnd', (after["exec_archer"]||0)-(before["exec_archer"]||0) >= 1, after["exec_archer"]);
R.frames = frames; R.maxT = +maxT.toFixed(2);
G.enemies.length = 0;
return R;
