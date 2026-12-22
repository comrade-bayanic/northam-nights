// swing 4:5:2 retime + crescent arc: numeric profile at phase boundaries + hit registration still lands 3/3
const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = { pass: true };
function chk(name, cond, extra){ R[name] = cond; if(!cond){ R.pass = false; if(extra!==undefined) R[name+"_x"] = extra; } }
const f = G.swingOffsetAt;
const WU = 4/11, SL = 9/11;
chk('start', Math.abs(f(0)-0.55) < 1e-9, f(0));
chk('cockAtWindupEnd', Math.abs(f(WU)-(-1.55)) < 1e-9, f(WU));
chk('slashEnd', Math.abs(f(SL)-1.45) < 1e-9, f(SL));
chk('settleEnd', Math.abs(f(1)-1.25) < 1e-9, f(1));
// continuity across boundaries (no jumps)
chk('contWU', Math.abs(f(WU-1e-4)-f(WU+1e-4)) < 0.01, [f(WU-1e-4), f(WU+1e-4)]);
chk('contSL', Math.abs(f(SL-1e-4)-f(SL+1e-4)) < 0.01, [f(SL-1e-4), f(SL+1e-4)]);
// monotonic within windup (pullback), slash (sweep), settle (mild retreat)
let monoW=true, monoS=true, monoT=true;
for (let i=0;i<20;i++){
  if (f(WU*i/20) < f(WU*(i+1)/20)-1e-9) monoW=false;
  const a=WU+(SL-WU)*i/20, b=WU+(SL-WU)*(i+1)/20; if (f(b) < f(a)-1e-9) monoS=false;
  const c=SL+(1-SL)*i/20, d=SL+(1-SL)*(i+1)/20; if (f(d) > f(c)+1e-9) monoT=false;
}
chk('monoWindupDown', monoW); chk('monoSlashUp', monoS); chk('monoSettleRetreat', monoT);
R.profile = [0, .25, .5, .75, 1].map(q=>+(f(q)).toFixed(3));
// phase frame counts at 60fps over SWING_DUR=11/60
R.frames = { windup: +(WU*11).toFixed(2), slash: +((SL-WU)*11).toFixed(2), settle: +((1-SL)*11).toFixed(2) };

// --- hit registration: fresh knight in front, swing at it, hp must drop ---
window.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
document.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
if (!G.state().started) G.startGame();
await sleep(500);
G.enemies.length = 0; G.setChain(0,0);
let hits = 0;
for (let trial=0; trial<3; trial++){
  for (let i=0;i<60;i++){ if (G.state().swingCd<=0.01 && G.state().swingT<=0) break; await sleep(80); }
  const st = G.state();
  const e = G.spawnEnemyNear(st.px+55, st.py, 'knight');
  if (!e) continue;
  e.hp = e.maxHp = 50; e.state = 'chase'; // keep it standing in front, too tough to die
  e.x = st.px+55; e.y = st.py;
  const hp0 = e.hp;
  const ok = G.swing(0); // face east, swing at the knight (dir alternates by time parity)
  for (let i=0;i<40;i++){ await sleep(40); if (G.state().swingT<=0) break; }
  if (e.hp < hp0) hits++;
  G.enemies.splice(G.enemies.indexOf(e),1);
}
chk('hits3of3', hits===3, hits);
G.enemies.length = 0;
return R;
