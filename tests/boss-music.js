// Boss fight soundtrack verification: stings per boss + fight loops take over after intro, hand back on death.
// Run: page_eval {path:"scratch/test-boss-music.js", reload:true, timeoutMs:300000}
const G = window.__game;
const log = [];
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
async function poll(fn, timeoutMs, label){
  const t0 = Date.now();
  while (Date.now()-t0 < timeoutMs){ const v = fn(); if (v) return v; await sleep(120); }
  throw new Error("timeout: "+label);
}
const ms = ()=>G.musicState();
const track = (n)=>ms().tracks[n];
// ---- tracks preloaded (blob fetch) with right durations ----
await poll(()=>{ const t = ms().tracks; return t.boss && t.boss1 && t.boss4 && t.boss5 && t.menu && t.level2 && t.boss.readyState>=3 && t.boss1.readyState>=3; }, 30000, "boss tracks loaded");
log.push({step:"loaded", boss:track("boss"), boss4:track("boss4"), boss5:track("boss5")});
for (const n of ["boss","boss4","boss5"]){
  const d = track(n).duration;
  if (!d || Math.abs(d-30)>0.6) throw new Error(n+" duration wrong: "+d);
}
{ const d1 = track("boss1").duration; if (!d1 || d1 < 60 || d1 > 600) throw new Error("boss1 duration wrong: "+d1); } // Champion's dedicated loop is a full-length track, not a 30s loop
G.startGame();
await sleep(600);
log.push({step:"started", desired:ms().desired, bossStyle:ms().bossStyle});
if (ms().desired!=="level1" || ms().bossStyle!==0) throw new Error("expected level1/no boss style at start");

async function waitIntroEnd(label){
  await poll(()=>!G.bossIntroState().active, 20000, label+" intro end");
}
async function assertFightTrack(name, label){
  await poll(()=>ms().desired===name && ms().current===name, 8000, label+" desired/current "+name);
  await poll(()=>{ const t=track(name); return t && !t.paused && t.volume>0.04; }, 8000, label+" "+name+" playing loud");
  const t1 = track(name);
  await sleep(700);
  const t2 = track(name);
  log.push({step:label, track:name, sting:ms().sting, bossStyle:ms().bossStyle, t1, t2});
  if (!(t2.currentTime > t1.currentTime)) throw new Error(label+": "+name+" currentTime not advancing");
}
function killBoss(style){
  const b = G.enemies.find(e=>e.isBoss && e.bossStyle===style && !e.dead);
  if (!b) throw new Error("no live boss style "+style);
  G.damageEnemy(b, 9999, 0);
  return b;
}

// ---- Boss 1: shared sting, boss-fight loop, hand back on death ----
let b = G.spawnBoss(1);
if (!b) throw new Error("spawnBoss(1) failed");
await sleep(400);
log.push({step:"boss1-intro", sting:ms().sting, desired:ms().desired, intro:G.bossIntroState()});
if (ms().sting!=="boss-intro.wav") throw new Error("boss1 sting wrong: "+ms().sting);
if (!G.bossIntroState().audio || G.bossIntroState().audio.paused) throw new Error("boss1 sting not playing");
await waitIntroEnd("boss1");
await assertFightTrack("boss1", "boss1-fight");
killBoss(1);
await poll(()=>ms().bossStyle===0 && ms().desired==="level1", 6000, "boss1 death handback");
await poll(()=>track("level1") && track("level1").volume>0.07, 8000, "level1 music back");
log.push({step:"boss1-dead", desired:ms().desired, bossVol:track("boss") ? track("boss").volume : null});
G.dismissPowerup(true); // force-close (mandatory-pick spoils; pending delayed spoil cleared by buildLevel)

// ---- Boss 4 (Wallwarden): own sting + fight loop; death with adds alive hands back ----
G.buildLevel(4);
await sleep(400);
const b4 = G.spawnBoss(4);
if (!b4) throw new Error("spawnBoss(4) failed");
await sleep(400);
log.push({step:"boss4-intro", sting:ms().sting, desired:ms().desired});
if (ms().sting!=="boss4-sting.wav") throw new Error("boss4 sting wrong: "+ms().sting);
await waitIntroEnd("boss4");
await assertFightTrack("boss4", "boss4-fight");
killBoss(4);
await poll(()=>ms().bossStyle===0 && ms().desired==="level4", 6000, "boss4 death handback (adds alive)");
log.push({step:"boss4-dead-adds-alive", desired:ms().desired, pending:G.pendingAdds()});
for (const ea of G.enemies.filter(e=>e.eliteArcher && !e.dead)) G.damageEnemy(ea, 9999, 0);
await sleep(300);
G.dismissPowerup(true); // force-close (mandatory-pick spoils; pending delayed spoil cleared by buildLevel)

// ---- Level 5: keep guards under bosses1-3 track, then Maelrec own sting/loop, phase 2 ----
G.buildLevel(5);
await sleep(500);
log.push({step:"keepguards", desired:ms().desired, bossStyle:ms().bossStyle});
if (ms().desired!=="boss" || ms().bossStyle!==3) throw new Error("keep guards should run boss track, style 3: "+JSON.stringify(ms()));
await poll(()=>track("boss") && !track("boss").paused && track("boss").volume>0.05, 8000, "boss track up for keep guards");
const guards = G.enemies.filter(e=>e.keepGuard);
if (guards.length!==2) throw new Error("expected 2 keep guards, got "+guards.length);
G.damageEnemy(guards[0], 9999, 0);
await sleep(300);
log.push({step:"guard1-down", bossStyle:ms().bossStyle});
if (ms().bossStyle!==3) throw new Error("boss track should persist while mate alive");
G.damageEnemy(guards[1], 9999, 0); // -> spawnFinalBoss + intro
await sleep(400);
log.push({step:"maelrec-intro", sting:ms().sting, desired:ms().desired, introActive:G.bossIntroState().active});
if (ms().sting!=="boss5-sting.wav") throw new Error("boss5 sting wrong: "+ms().sting);
await waitIntroEnd("maelrec-p1");
await assertFightTrack("boss5", "maelrec-fight-p1");
const mae = killBoss(5); // phase 1 -> revive + secondary intro
await sleep(400);
log.push({step:"maelrec-revive", phase2:mae.phase2, hp:mae.hp, sting:ms().sting, bossStyle:ms().bossStyle, introActive:G.bossIntroState().active});
if (!mae.phase2 || mae.dead) throw new Error("maelrec did not revive");
if (ms().bossStyle!==5) throw new Error("boss5 track ownership lost at revive");
await waitIntroEnd("maelrec-p2");
await assertFightTrack("boss5", "maelrec-fight-p2");
killBoss(5); // phase 2 final death (spearman adds gate the ending)
await poll(()=>ms().bossStyle===0 && ms().desired==="level5", 6000, "maelrec final death handback");
for (const sp of G.enemies.filter(e=>e.guardBoss && !e.dead)) G.damageEnemy(sp, 9999, 0);
await sleep(300);
G.dismissPowerup(true); // force-close (mandatory-pick spoils; pending delayed spoil cleared by buildLevel)

// ---- Boss Rush: boss track persists through the 2.2s gap, next boss intro re-stings ----
G.startBossRush();
await sleep(400);
log.push({step:"rush-start", sting:ms().sting, desired:ms().desired, rush:G.bossRushState()});
if (ms().sting!=="boss-intro.wav") throw new Error("rush boss1 sting wrong: "+ms().sting);
await waitIntroEnd("rush-boss1");
await assertFightTrack("boss1", "rush-boss1-fight");
killBoss(1); // rushAdvance queues boss 2
await sleep(1000);
log.push({step:"rush-gap", bossStyle:ms().bossStyle, desired:ms().desired, rush:G.bossRushState()});
if (ms().bossStyle!==1) throw new Error("rush gap: last boss track should keep rolling, bossStyle="+ms().bossStyle);
await poll(()=>G.bossRushState().idx===1, 10000, "rush boss2 spawned");
await sleep(400);
log.push({step:"rush-boss2", sting:ms().sting, desired:ms().desired, intro:G.bossIntroState().style});
if (ms().sting!=="boss-intro.wav") throw new Error("rush boss2 sting wrong: "+ms().sting);

// ---- sound toggle silences everything, toggle back resumes ----
document.getElementById("soundBtn").click();
await sleep(900);
const offV = track("boss") ? track("boss").volume : null;
log.push({step:"sound-off", bossVol:offV, desired:ms().desired});
await poll(()=>!track("boss") || track("boss").volume<0.05, 6000, "boss track silent when sound off");
document.getElementById("soundBtn").click();
await sleep(300);

log.push({step:"done", music:ms()});
return log;
