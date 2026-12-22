// test-batch26: boss rolls are REACTIVE only + bosses never block the thrown axe.
// A: crowding a roll-ready boss face-to-face (no attack) never makes him roll (proactive triggers gone),
//    while a direct bossTryRoll() call still works (only the triggers were removed).
// B: a thrown axe bearing down on a roll-ready boss2 still dodges him (reactive axe roll kept).
// C: with the roll unavailable (cooldown), the axe lands for exactly 1 on boss2 AND boss1 — never BLOCKED.
const fails = []; const notes = {};
const ok = (cond, label) => { if (!cond) fails.push(label); };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function poll(fn, label, tries = 80, ms = 250) {
  for (let i = 0; i < tries; i++) { const v = fn(); if (v) return v; await wait(ms); }
  fails.push("timeout: " + label); return null;
}
const G = __game;
const discard = e => { const ix = G.enemies.indexOf(e); if (ix >= 0) G.enemies.splice(ix, 1); }; // remove without a boss death (no spoil screen freeze)

document.querySelector("#startBtn").click();
await poll(() => G.state().started, "started");
G.buildLevel(1); await wait(250);
G.enemies.length = 0;
G.player.invulnT = 999;

// ---------- A: no proactive crowding roll ----------
{
  const b = G.spawnEnemy({ boss: true, bossStyle: 2 });
  b.x = 900; b.y = 648; b.steerVx = 0; b.steerVy = 0;
  b.rollCdT = 0; b.rollT = 0; b.rollInvulnT = 0; b.state = "idle"; b.parryPunishT = 0; b.stunT = 0;
  G.teleport(b.x - 92, b.y);            // inside the old 118px crowd-dodge range
  G.player.facing = 0;                  // facing the boss (east) — the old trigger's second condition
  G.player.invulnT = 999;
  let sawRoll = false, sawCrowd = false, frames = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < 6000) {
    frames++;
    if (b.state === "roll") sawRoll = true;
    if (Math.hypot(b.x - G.player.x, b.y - G.player.y) < 118) sawCrowd = true;
    await wait(90);
  }
  notes.proactive = { sawRoll, sawCrowd, frames, bossState: b.state, rollCdT: b.rollCdT };
  ok(sawCrowd, "A: player actually crowded the boss (<118px) during the window");
  ok(!sawRoll, "A: boss must never roll without an attack (proactive triggers removed)");
  // the roll itself still exists when invoked directly (reactive paths call this same function)
  b.rollCdT = 0; b.rollT = 0; b.rollInvulnT = 0; b.state = "idle"; b.parryPunishT = 0;
  const direct = G.bossTryRoll(b);
  notes.proactive.directCall = direct;
  ok(direct === true && b.state === "roll", "A: direct bossTryRoll still works for boss2");
  discard(b); await wait(150);
}

// ---------- B/C: axe vs bosses ----------
function stageBoss(style, rollCdT) {
  const b = G.spawnEnemy({ boss: true, bossStyle: style });
  b.x = 1000; b.y = 648; b.steerVx = 0; b.steerVy = 0; b.moveA = Math.PI;
  b.state = "idle"; b.stunT = 0; b.windupT = 0; b.atkCd = 999;
  b.rollCdT = rollCdT; b.rollT = 0; b.rollInvulnT = 0; b.parryPunishT = 0;
  G.player.x = 700; G.player.y = 648; G.player.invulnT = 999;
  return b;
}
function fireAxeAt(b) {
  G.axes.push({ x: b.x - 260, y: b.y, vx: 620, vy: 0, ang: 0, life: 2.5, spin: 0 });
}
{
  const blockedBefore = (G.soundStats().axeBlocked || 0);

  // B: roll-ready boss2 dodges the incoming axe (early-dodge at <120px)
  const b2 = stageBoss(2, 0);
  const hp2 = b2.hp;
  fireAxeAt(b2);
  let sawRollB = false;
  await poll(() => { if (b2.state === "roll") sawRollB = true; return sawRollB || !G.axes.length; }, "B axe resolved", 60, 120);
  notes.axeDodge = { sawRoll: sawRollB, hpLost: hp2 - b2.hp, axesLeft: G.axes.length };
  ok(sawRollB, "B: roll-ready boss2 rolls clear of the incoming axe");
  ok(b2.hp === hp2, "B: dodged axe deals no damage");
  discard(b2); await wait(150);

  // C1: boss2 with roll on cooldown — axe lands for exactly 1, never blocked
  const b2c = stageBoss(2, 999);
  const hp2c = b2c.hp;
  fireAxeAt(b2c);
  await poll(() => b2c.hp < hp2c || !G.axes.length, "C1 axe resolves", 60, 120);
  notes.axeBoss2NoRoll = { hpLost: hp2c - b2c.hp };
  ok(hp2c - b2c.hp === 1, "C1: boss2 takes exactly 1 axe damage when it cannot roll");
  discard(b2c); await wait(150);

  // C2: boss1 (never rolls) — axe lands for exactly 1
  const b1 = stageBoss(1, 0);
  const hp1 = b1.hp;
  fireAxeAt(b1);
  await poll(() => b1.hp < hp1 || !G.axes.length, "C2 axe resolves", 60, 120);
  notes.axeBoss1 = { hpLost: hp1 - b1.hp };
  ok(hp1 - b1.hp === 1, "C2: boss1 takes exactly 1 axe damage");
  discard(b1); await wait(150);

  const blockedDelta = (G.soundStats().axeBlocked || 0) - blockedBefore;
  notes.blockedDelta = blockedDelta;
  ok(blockedDelta === 0, "C: axeBlocked counter never fired");
}
return { pass: fails.length === 0, fails, notes };
