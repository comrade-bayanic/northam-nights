// Deflect animation verification: sword held horizontally, sweeping in an arc.
// Run AFTER page_refresh: page_eval {path:"scratch/test-deflect-anim.js", resultPath:"scratch/shots/deflect-anim.png"}
const G = window.__game;
const log = [];
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
async function poll(fn, timeoutMs, label){
  const t0 = Date.now();
  while (Date.now()-t0 < timeoutMs){ const v = fn(); if (v) return v; await sleep(50); }
  throw new Error("timeout: "+label);
}
const dc = document.getElementById("game");
function aimEast(){
  const r = dc.getBoundingClientRect();
  const pyCss = G.player.y - G.cam.y; // world->css px 1:1 (viewW = innerWidth)
  dc.dispatchEvent(new PointerEvent("pointermove",{clientX:r.left + r.width*0.62, clientY:r.top + pyCss, bubbles:true}));
}
function cropInto(target, tx, ty){
  const scaleF = dc.width / dc.clientWidth;
  const W = 200, H = 150;
  const sx = Math.max(0,(G.player.x-G.cam.x-W/2)) * scaleF, sy = Math.max(0,(G.player.y-G.cam.y-H/2)) * scaleF;
  target.drawImage(dc, sx, sy, W*scaleF, H*scaleF, tx, ty, 600, 450);
}
G.startGame();
await sleep(200);
G.enemies.length = 0;
G.teleport(G.cam.x + dc.clientWidth/2, G.cam.y + dc.clientHeight/2);
aimEast(); await sleep(120);
G.player.facing = 0;
//-stage a knight east of the player, standing facing us (speed 0: present for context, never winds up at 150px)
const foe = G.spawnEnemyNear(G.player.x+150, G.player.y, "knight");
foe.speed = 0; foe.moveA = Math.PI;
aimEast(); await sleep(150);
G.player.facing = 0;

async function sampleDeflect(label){
  await poll(()=>G.guardState().guardCd<=0 && G.guardState().guardT<=0, 8000, label+" cd");
  aimEast(); G.player.facing = 0;
  const ok = G.tryDeflect();
  const samples = []; const t0 = Date.now();
  while (Date.now()-t0 < 5000){
    aimEast(); // keep mouse-aim east so facing stays ~0 while guard runs
    const g = G.guardState();
    samples.push(g);
    if (samples.length>1 && g.guardT<=0) break;
    await sleep(18);
  }
  return {ok, dir:samples[0] ? samples[0].dir : null, samples};
}
const run1 = await sampleDeflect("first");
const dir1 = run1.dir;
const s1 = run1.samples;
const maxAbsBlade = Math.max(...s1.map(s=>Math.abs(s.bladeRel)));
const horiz = s1.find(s=>Math.abs(Math.abs(s.bladeRel)-Math.PI/2)<0.28 && Math.sign(s.bladeRel)===dir1);
const lateS = [...s1].reverse().find(s=>s.guardT>0.02 && s.guardT<0.10);
const handNow = s1.find(s=>s.pose>=0.99);
log.push({step:"deflect1", ok:run1.ok, dir:dir1, n:s1.length,
  first:s1[0], maxAbsBlade:+maxAbsBlade.toFixed(2), horizPass:horiz||null, late:lateS||null, handAtFullPose:handNow||null});
if (!run1.ok) throw new Error("tryDeflect failed");
if (!(maxAbsBlade>1.9)) throw new Error("blade never cocked back past 1.9rad: max="+maxAbsBlade);
if (!horiz) throw new Error("blade never passed through horizontal (PI/2): "+JSON.stringify(s1.map(s=>s.bladeRel)));
if (!lateS || Math.abs(Math.abs(lateS.bladeRel)-0.75)>0.35) throw new Error("late blade not flicked to ~0.75rel: "+JSON.stringify(lateS));
if (!handNow || Math.abs(handNow.handRel - dir1*0.22)>0.3) throw new Error("hand not front-center at full pose: "+JSON.stringify(handNow));

// second deflect: side must flip
const run2 = await sampleDeflect("second");
log.push({step:"deflect2", ok:run2.ok, dir:run2.dir, first:run2.samples[0]});
if (run2.dir !== -dir1) throw new Error("guardDir did not flip: "+dir1+" -> "+run2.dir);

// ---- composite capture of the sweep stages (third deflect) ----
await poll(()=>G.guardState().guardCd<=0 && G.guardState().guardT<=0, 8000, "capture cd");
aimEast(); G.player.facing = 0;
const foe2 = G.enemies[0]; if (foe2){ foe2.x = G.player.x+150; foe2.y = G.player.y; foe2.speed = 0; foe2.moveA = Math.PI; }
if (foe2){ foe2.x = G.player.x+420; foe2.y = G.player.y-200; } // out of the capture crop: player alone reads cleaner
G.tryDeflect();
const stages = [
  {below:0.36, label:"EARLY cocked back"},
  {below:0.27, label:"MID horizontal"},
  {below:0.13, label:"LATE flicked out"},
];
const comp = document.createElement("canvas"); comp.width = 600; comp.height = 450*3 + 28*2;
const cx2 = comp.getContext("2d");
cx2.fillStyle = "#111"; cx2.fillRect(0,0,comp.width,comp.height);
let stageLog = [];
for (let i=0;i<stages.length;i++){
  const st = stages[i];
  const t0 = Date.now();
  let shot = null;
  while (Date.now()-t0 < 4000){
    aimEast();
    const g = G.guardState();
    if (g.guardT>0 && g.guardT<st.below){ shot = g; break; }
    if (g.guardT<=0 && i>0) break;
    await sleep(12);
  }
  stageLog.push({label:st.label, g:shot});
  cropInto(cx2, 0, i*(450+28));
  cx2.fillStyle = "#ffd76a"; cx2.font = "bold 20px monospace";
  cx2.fillText(st.label+"  (guardT="+(shot?shot.guardT:"?")+" bladeRel="+(shot?shot.bladeRel:"?")+")", 10, i*(450+28)+24);
}
log.push({step:"captures", stages:stageLog});
// capture assertions: early blade more cocked than late blade
const e0 = stageLog[0].g, e2 = stageLog[2].g;
if (!e0 || !e2) throw new Error("capture stages missed: "+JSON.stringify(stageLog.map(s=>s.g)));
if (!(Math.abs(e0.bladeRel) > Math.abs(e2.bladeRel)+0.4)) throw new Error("blade did not swing from cocked to flicked: "+JSON.stringify([e0.bladeRel,e2.bladeRel]));

// easy mode spot-check: horizontal pass still occurs (sweep stretches with guard)
G.setDifficulty("easy");
const run3 = await sampleDeflect("easy");
const horiz3 = run3.samples.find(s=>Math.abs(Math.abs(s.bladeRel)-Math.PI/2)<0.28);
log.push({step:"easy", ok:run3.ok, dir:run3.dir, horizPass:horiz3||null, ds:G.difficultyState()});
if (!horiz3) throw new Error("easy deflect never horizontal");
G.setDifficulty("regular");

log.push({step:"done", stats:G.soundStats()});
return {log, png: comp.toDataURL("image/png")};
