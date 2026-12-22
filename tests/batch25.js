// test-batch25: (A) period houses still spawn per layout (footprints/colliders intact via props);
// (B) Boss 1 (Rival Champion) can NOT dodge-roll any more (bossTryRoll gate), bosses 2+ still can;
// (C) the boss-HUD roll bar is hidden for boss 1 and shown for boss 2.
const fails = []; const notes = {};
const ok = (cond, label) => { if (!cond) fails.push(label); };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function poll(fn, label, tries = 60, ms = 250) {
  for (let i = 0; i < tries; i++) { const v = fn(); if (v) return v; await wait(ms); }
  fails.push("timeout: " + label); return null;
}

// --- boot into Level 1 ---
document.querySelector("#startBtn").click();
await poll(() => __game.state().started, "started");

// --- A: house props per layout (visuals only changed; counts/colliders intact) ---
const houseCounts = {};
for (const L of [1, 2, 3, 4]) {
  __game.buildLevel(L);
  await wait(150);
  houseCounts[L] = __game.props.filter(p => p.kind === "house").length;
}
notes.houseCounts = houseCounts;
ok(houseCounts[1] === 6, "L1 houses=6 got " + houseCounts[1]);
ok(houseCounts[2] === 4, "L2 houses=4 got " + houseCounts[2]);
ok(houseCounts[3] === 3, "L3 houses=3 got " + houseCounts[3]);
ok(houseCounts[4] === 2, "L4 houses=2 got " + houseCounts[4]);
ok(__game.props.filter(p => p.kind === "house").every(p => p.h && p.h.w > 0 && p.h.h > 0), "house footprints intact");

// --- back on L1, player alive (buildLevel resets) ---
__game.buildLevel(1);
await wait(200);
ok(__game.state().started, "still started after buildLevel(1)");

// --- B: bossTryRoll gate ---
function freshBoss(style) {
  const b = __game.spawnEnemy({ boss: true, bossStyle: style });
  b.rollCdT = 0; b.rollT = 0; b.rollInvulnT = 0; b.state = "idle"; b.parryPunishT = 0;
  return b;
}
const b1 = freshBoss(1);
notes.b1style = b1.bossStyle;
const r1 = __game.bossTryRoll(b1);
notes.b1rollResult = r1; notes.b1stateAfter = b1.state;
ok(r1 === false, "boss1 bossTryRoll must be false");
ok(b1.state === "idle", "boss1 state unchanged (idle) got " + b1.state);
ok((b1.rollCdT||0) === 0, "boss1 rollCdT untouched");

// boss 2 (Bridgewarden) still rolls
const b2 = freshBoss(2);
const r2 = __game.bossTryRoll(b2);
notes.b2rollResult = r2; notes.b2stateAfter = b2.state;
ok(r2 === true, "boss2 bossTryRoll must be true");
ok(b2.state === "roll", "boss2 entered roll state got " + b2.state);
// clean up unit bosses (plain kills; style1 boss via spawnEnemy is not bossRef)
__game.damageEnemy(b1, 9999, 0);
__game.damageEnemy(b2, 9999, 0);
await wait(300);

// --- C: HUD roll bar visibility per boss (spawnBoss path) ---
const barOuter = document.querySelector("#bossRollOuter");
ok(!!barOuter, "#bossRollOuter exists");
const bb1 = __game.spawnBoss(1);
ok(!!bb1, "spawnBoss(1) returned a boss");
if (bb1) {
  await wait(300);
  notes.b1barHidden = barOuter.hidden;
  ok(barOuter.hidden === true, "roll bar hidden for boss1");
  __game.damageEnemy(bb1, 9999, 0);
  const dead = await poll(() => { const s = __game.bossState(); return s && !s.bossAlive; }, "boss1 dead", 40, 250);
  notes.b1deadSeen = !!dead;
  const bb2 = __game.spawnBoss(2);
  notes.b2spawned = !!bb2;
  if (bb2) {
    await wait(300);
    notes.b2barHidden = barOuter.hidden;
    ok(barOuter.hidden === false, "roll bar shown for boss2");
  }
}
return { pass: fails.length === 0, fails, notes };
