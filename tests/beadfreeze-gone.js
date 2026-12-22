// bead-freeze test aid removal check: pressing deflect on a winding foe must NOT stamp
// _beadFrozenPrW/_beadFreezeUntil, and the telegraph pass must run clean in windup + after.
const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = { pass: true };
function chk(name, cond, extra){ R[name] = cond; if(!cond){ R.pass = false; if(extra!==undefined) R[name+"_x"] = extra; } }
window.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
document.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
if (!G.state().started) G.startGame();
await sleep(500);
G.enemies.length = 0;
G.setChain(0,0);
const st = G.state();
const e = G.spawnEnemyNear(st.px+120, st.py, 'knight');
chk('spawned', !!e);
if (e){
  e.state = 'windup'; e.windupDur = 0.4; e.windupT = 0.2; e.strikeDur = 0.16;
  e.x = st.px+120; e.y = st.py;
  const ok = G.tryDeflect();
  chk('deflectFired', ok === true || G.guardState().guardT > 0, JSON.stringify(G.guardState()));
  chk('noFrozenPrW', e._beadFrozenPrW === undefined, String(e._beadFrozenPrW));
  chk('noFreezeUntil', e._beadFreezeUntil === undefined, String(e._beadFreezeUntil));
  // let the windup play out fully (state leaves windup -> strike -> recover); fields must stay absent,
  // and the render loop keeps running (no throws) throughout.
  const t0 = Date.now(); let leftWindup = false;
  while (Date.now()-t0 < 6000){
    if (e.state !== 'windup') leftWindup = true;
    if (leftWindup && e.state !== 'strike') break;
    await sleep(60);
  }
  chk('leftWindup', leftWindup, e.state);
  chk('stillNoFrozenPrW', e._beadFrozenPrW === undefined, String(e._beadFrozenPrW));
  chk('stillNoFreezeUntil', e._beadFreezeUntil === undefined, String(e._beadFreezeUntil));
}
G.enemies.length = 0;
return R;
