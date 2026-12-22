// Pause + volume sliders (50% = reference mix) + score removed + hint only on L1 + overhead HP/stamina bars present (visual)
const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
const $ = (id)=>document.getElementById(id);
G.setVolumes(50,50);
if (!G.state().started) G.startGame();
await sleep(500);
G.player.invulnT = 9999;

// A. score/HUD meters gone
R.a = { killsRow: !!$("killsRow"), hpBar: !!$("hpBar"), hpText: !!$("hpText"), rollBar: !!$("rollBar"), killsGetter: G.kills };
if (R.a.killsRow || R.a.hpBar || R.a.hpText || R.a.rollBar) throw new Error('A: removed HUD elements still present '+JSON.stringify(R.a));

// B. volume sliders: 50% == reference (SFX_GAIN 1.2); scale pct/50; music track follows
{
  R.b = {};
  let a = G.audioState();
  R.b.at50 = { sfxGain:a.sfxGain, musicVolPct:a.musicVolPct, sfxVolPct:a.sfxVolPct };
  if (a.sfxGain !== 1.2) throw new Error('B: sfxGain at 50% should be 1.2, got '+a.sfxGain);
  let r = G.setVolumes(100,100);
  R.b.at100 = r;
  if (r.sfxGain !== 2.4) throw new Error('B: sfxGain at 100% should be 2.4, got '+r.sfxGain);
  r = G.setVolumes(0,25);
  R.b.at0_25 = r;
  if (r.sfxGain !== 0.6) throw new Error('B: sfxGain at 25% should be 0.6, got '+r.sfxGain);
  // music track silences at 0%
  const t0 = Date.now(); let v = null;
  while (Date.now()-t0 < 25000){ const ms = G.musicState(); const cur = ms.tracks[ms.current]; if (cur && cur.volume < 0.02){ v = cur.volume; break; } await sleep(200); }
  R.b.musicAt0 = v;
  if (v === null) throw new Error('B: music track never faded to silence at 0%');
  G.setVolumes(50,50);
  const t1 = Date.now(); v = null;
  while (Date.now()-t1 < 25000){ const ms = G.musicState(); const cur = ms.tracks[ms.current]; if (cur && cur.volume > 0.05){ v = cur.volume; break; } await sleep(200); }
  R.b.musicBackAt50 = v;
  if (v === null) throw new Error('B: music track never faded back at 50%');
  const saved = JSON.parse(localStorage.getItem("northam-volumes-v1")||"null");
  R.b.persisted = saved;
  if (!saved || saved.music !== 50 || saved.sfx !== 50) throw new Error('B: volumes not persisted '+JSON.stringify(saved));
}

// C. pause: world + enemy frozen, swing blocked, music ducks, resume works
{
  G.buildLevel(1); G.enemies.length = 0;
  G.teleport(840,648); G.player.vx=0; G.player.vy=0; G.player.hp=G.player.maxHp; G.player.invulnT=9999;
  await sleep(350);
  const k = G.spawnEnemyNear(1040,648,'knight');
  if (!k) throw new Error('C: spawn failed');
  await sleep(500);
  const xBefore = k.x;
  const wasPaused = G.pauseState().paused;
  if (wasPaused) G.togglePause(false);
  G.togglePause(true);
  const p1 = G.pauseState().paused, ov1 = !$("pauseOverlay").hidden, btnIcon = $("pauseBtn").textContent;
  await sleep(400);
  const xPaused1 = k.x;
  await sleep(700);
  const xPaused2 = k.x;
  const swingWhilePaused = G.swing(0);
  // music ducks while paused
  const t0 = Date.now(); let mv = null;
  while (Date.now()-t0 < 25000){ const ms = G.musicState(); const cur = ms.tracks[ms.current]; if (cur && cur.volume < 0.02){ mv = cur.volume; break; } await sleep(200); }
  G.togglePause(false);
  await sleep(700);
  const xAfter = k.x;
  R.c = { p1, ov1, btnIcon, xBefore:+xBefore.toFixed(1), xPaused1:+xPaused1.toFixed(1), xPaused2:+xPaused2.toFixed(1), swingWhilePaused, musicVolPaused:mv, xAfter:+xAfter.toFixed(1), pausedAfter:G.pauseState().paused, overlayAfterHidden:$("pauseOverlay").hidden };
  if (!p1 || !ov1) throw new Error('C: pause did not engage '+JSON.stringify(R.c));
  if (Math.abs(xPaused2-xPaused1) > 0.01) throw new Error('C: enemy moved while paused '+xPaused1+'->'+xPaused2);
  if (swingWhilePaused !== false) throw new Error('C: swing not blocked while paused');
  if (mv === null) throw new Error('C: music never ducked while paused');
  if (R.c.pausedAfter || !R.c.overlayAfterHidden) throw new Error('C: resume failed');
  if (!(xAfter < xPaused2 - 3)) throw new Error('C: enemy did not resume moving '+xPaused2+'->'+xAfter);
  // pause button toggles too
  $("pauseBtn").click(); await sleep(150);
  const viaBtn = G.pauseState().paused;
  $("pauseBtn").click(); await sleep(150);
  R.c.viaBtn = viaBtn; R.c.afterBtnClicks = G.pauseState().paused;
  if (!viaBtn || R.c.afterBtnClicks) throw new Error('C: pause button toggle broken');
}

// D. control guide (hint) only on Level 1
{
  G.buildLevel(2); await sleep(200);
  const onL2 = $("hint").hidden;
  G.buildLevel(1); await sleep(200);
  const onL1 = $("hint").hidden;
  G.goMainMenu(); await sleep(200);
  const onTitle = $("hint").hidden;
  if (!G.state().started) G.startGame();
  await sleep(300);
  const backInGame = $("hint").hidden;
  R.d = { onL2, onL1, onTitle, backInGame };
  if (onL2 !== true) throw new Error('D: hint should be hidden on L2');
  if (onL1 !== false) throw new Error('D: hint should show on L1');
  if (onTitle !== true) throw new Error('D: hint should hide on title');
  if (backInGame !== false) throw new Error('D: hint should show again after startGame on L1');
}

// E. victory stats no longer mention SCORE
{
  G.showVictoryScreen();
  await sleep(150);
  const stats = G.victoryState().stats;
  R.e = { stats };
  if (!stats || /SCORE/.test(stats)) throw new Error('E: victory stats still mention SCORE: '+stats);
  if (!/EXECUTIONS/.test(stats)) throw new Error('E: victory stats missing EXECUTIONS: '+stats);
  $("victoryMenuBtn").click();
  await sleep(300);
}
G.setVolumes(50,50);
if (!G.state().started) G.startGame();
return R;
