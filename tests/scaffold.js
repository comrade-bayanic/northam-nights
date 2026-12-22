// ENGINE SCAFFOLD test: fast synchronous sim tests (no rAF waits) + demo
// smoke tests via __scaffold.stepCmd. Run with page_eval {path:"scratch/test-scaffold.js", reload:true}
const R = {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function assert(cond, msg){ if (!cond) throw new Error(msg); }

// A. lazy: scaffold not loaded at page load, ENGINE button present
R.before = { scaffold: typeof window.__scaffold, btn: !!document.getElementById("scaffoldBtn"), ensure: typeof window.__ensureScaffold };
assert(R.before.scaffold === "undefined", "A: scaffold loaded eagerly");
assert(R.before.btn, "A: #scaffoldBtn missing");
assert(R.before.ensure === "function", "A: __ensureScaffold missing");

// B. open via ENGINE button
document.getElementById("scaffoldBtn").click();
for (let i = 0; i < 60 && !window.__scaffold; i++) await sleep(150);
assert(window.__scaffold, "B: __scaffold never loaded");
const S = window.__scaffold;
for (let i = 0; i < 40 && !S.isOpen(); i++) await sleep(100);
assert(S.isOpen() && window.__scaffoldOpen, "B: scaffold did not open");
assert(S.list().length === 4 && S.list().some(d => d.id === "stylelab"), "B: expected 4 demos incl stylelab, got " + JSON.stringify(S.list()));

// C. pure sim tests (direct module imports, synchronous stepping)
const rngM = await import("./src/engine/core/rng.js");
const actorM = await import("./src/engine/sim/actor.js");
const worldM = await import("./src/engine/sim/world.js");
const weaponsM = await import("./src/engine/sim/weapons.js");
const steeringM = await import("./src/engine/sim/steering.js");
const { World } = worldM, { makeActor, isHostile } = actorM, { WEAPONS, equip, resolveMeleeNow } = weaponsM;

// C1. seeded RNG determinism
{
  const a = rngM.mulberry32(42), b = rngM.mulberry32(42);
  for (let i = 0; i < 8; i++) assert(a() === b(), "C1: rng sequence diverged at " + i);
  R.rng = "deterministic";
}
// C2. melee arc: front hit lands, back target whiffs; guard parries, deflect consumed
{
  const w = new World({ w: 12, h: 8, seed: 5 });
  const hero = makeActor({ kind: "hero", team: "hero", x: 5, y: 4, hp: 5 });
  hero.fx = 1; hero.fy = 0;
  equip(hero, WEAPONS.sword);
  const front = makeActor({ kind: "dummy", team: "enemy", x: 6, y: 4, hp: 3 });
  const back = makeActor({ kind: "dummy", team: "enemy", x: 3.8, y: 4, hp: 3 });
  const atk = makeActor({ kind: "dummy", team: "enemy", x: 6, y: 4, hp: 3 });
  equip(atk, WEAPONS.knightSword);
  w.add(hero); w.add(front); w.add(back);
  const out = resolveMeleeNow(w, hero, hero.weaponDef);
  assert(front.hp === 2, "C2: front target should take 1 dmg, hp=" + front.hp);
  assert(back.hp === 3, "C2: back target should whiff, hp=" + back.hp);
  // parry: hero guards perfectly (age 0.1 <= 0.22) facing attacker at +x
  hero.guardAge = 0.1; hero.fx = 1; hero.fy = 0; hero.hp = 5;
  atk.fx = -1; atk.fy = 0;
  const out2 = resolveMeleeNow(w, atk, atk.weaponDef);
  const parryHit = out2.find((o) => o.target === hero);
  assert(parryHit && parryHit.outcome === "parried", "C2: expected parried, got " + JSON.stringify(out2.map((o) => o.outcome)));
  assert(hero.hp === 5, "C2: hero took damage through perfect parry");
  assert(atk.state === "stunned", "C2: attacker should be stunned after parry, state=" + atk.state);
  R.melee = { frontHp: front.hp, backHp: back.hp, parry: parryHit.outcome };
}
// C3. projectile: gun hits target in the open, solid blocks shots
{
  const w = new World({ w: 14, h: 8, seed: 9 });
  const shooter = makeActor({ kind: "hero", team: "player", x: 2, y: 4, hp: 5 });
  shooter.fx = 1; shooter.fy = 0;
  equip(shooter, WEAPONS.rifle);
  const target = makeActor({ kind: "bot", team: "bot", x: 8, y: 4, hp: 3 });
  shooter.ctrl = () => ({ mx: 0, my: 0, attackHeld: true });
  w.add(shooter); w.add(target);
  for (let i = 0; i < 150 && target.hp === 3; i++) w.step(1 / 60);
  assert(target.hp < 3, "C3: projectile never hit open target, hp=" + target.hp);
  const w2 = new World({ w: 14, h: 8, seed: 9 });
  const s2 = makeActor({ kind: "hero", team: "player", x: 2, y: 4, hp: 5 });
  s2.fx = 1; s2.fy = 0; equip(s2, WEAPONS.rifle);
  s2.ctrl = () => ({ mx: 0, my: 0, attackHeld: true });
  const t2 = makeActor({ kind: "bot", team: "bot", x: 8, y: 4, hp: 3 });
  w2.addSolid(5, 3, 0.6, 2);
  w2.add(s2); w2.add(t2);
  for (let i = 0; i < 150; i++) w2.step(1 / 60);
  assert(t2.hp === 3, "C3: shots passed through solid, hp=" + t2.hp);
  R.projectile = { openHp: target.hp, blockedHp: t2.hp };
}
// C4. separation stability + faction targeting
{
  const w = new World({ w: 10, h: 8, seed: 3 });
  const a = makeActor({ kind: "a", team: "hero", x: 5, y: 4, hp: 9, speed: 3 });
  const b = makeActor({ kind: "b", team: "hero", x: 5.1, y: 4, hp: 9, speed: 3 }); // ally = shares the player's team string
  const foe = makeActor({ kind: "f", team: "enemy", x: 5, y: 1, hp: 9 });
  w.add(a); w.add(b); w.add(foe);
  const seekCmd = (tx, ty) => (world, me) => ({ mx: tx - me.x, my: ty - me.y });
  a.ctrl = seekCmd(5, 4); b.ctrl = seekCmd(5, 4);
  for (let i = 0; i < 180; i++) w.step(1 / 60);
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  assert(Number.isFinite(d) && d > 0.26, "C4: separation unstable, d=" + d);
  assert(isHostile(a, foe) && !isHostile(a, b), "C4: faction hostility wrong");
  const nf = steeringM.nearestHostile(w, a, 10);
  assert(nf === foe, "C4: nearestHostile should find foe, got " + (nf && nf.kind));
  R.separation = { d: +d.toFixed(2) };
}

// D. demo smoke tests via stepCmd (synchronous, no rAF waits)
await S.demo("melee");
{
  S.stepCmd({}, 1);
  const dbg = S.current().debug();
  const d0 = Math.hypot(dbg.knight.x - dbg.player.x, dbg.knight.y - dbg.player.y);
  S.stepCmd({}, 170);
  const dbg2 = S.current().debug();
  const d1 = Math.hypot(dbg2.knight.x - dbg2.player.x, dbg2.knight.y - dbg2.player.y);
  assert(d1 < d0 - 1.2, "D melee: knight did not close on player (" + d0.toFixed(2) + " -> " + d1.toFixed(2) + ")");
  assert(dbg2.player.hp >= 1, "D melee: player died during idle smoke");
  R.meleeDemo = { d0: +d0.toFixed(2), d1: +d1.toFixed(2), knightState: dbg2.knight.state };
}
await S.demo("shooter");
{
  S.stepCmd({}, 10);
  const dbg = S.current().debug();
  const ammo0 = dbg.player.ammo;
  // aim up-screen and hold fire half a second
  S.stepCmd({ aimSX: 480, aimSY: 120, attackHeld: true }, 30);
  const dbg2 = S.current().debug();
  assert(dbg2.player.ammo < ammo0 || dbg2.player.reloadT > 0, "D shooter: gun never fired (ammo " + ammo0 + " -> " + dbg2.player.ammo + ")");
  // bots advance over 4 more seconds
  const botD0 = Math.min(...dbg2.bots.filter((b) => !b.dead).map((b) => Math.hypot(b.x - dbg2.player.x, b.y - dbg2.player.y)));
  S.stepCmd({}, 240);
  const dbg3 = S.current().debug();
  const live = dbg3.bots.filter((b) => !b.dead);
  assert(live.length >= 1, "D shooter: all bots dead during smoke");
  const botD1 = Math.min(...live.map((b) => Math.hypot(b.x - dbg3.player.x, b.y - dbg3.player.y)));
  assert(botD1 < 8, "D shooter: no bot closed to firing range, minDist=" + botD1.toFixed(2));
  R.shooterDemo = { ammoUsed: ammo0 - dbg2.player.ammo, botD0: +botD0.toFixed(2), botD1: +botD1.toFixed(2), liveBots: live.length };
}
await S.demo("village");
{
  const dbg = S.current().debug();
  dbg.player.x = dbg.elder.x + 0.7; dbg.player.y = dbg.elder.y + 0.4;
  // Pip (ally) should follow: teleport player away, step, Pip closes in
  S.stepCmd({}, 150);
  const dbg2 = S.current().debug();
  const pipD = Math.hypot(dbg2.pip.x - dbg2.player.x, dbg2.pip.y - dbg2.player.y);
  assert(pipD < 3, "D village: ally did not follow, pipD=" + pipD.toFixed(2));
  // dialogue: teleport back to elder and talk through the choice
  dbg2.player.x = dbg2.elder.x + 0.7; dbg2.player.y = dbg2.elder.y + 0.3;
  S.stepCmd({ interactPressed: true }, 1);
  assert(S.current().debug().dlg, "D village: dialogue did not open");
  for (let i = 0; i < 8 && S.current().debug().dlg; i++) S.stepCmd({ interactPressed: true }, 1);
  assert(!S.current().debug().dlg, "D village: dialogue never closed");
  assert(S.current().debug().quest.stage === 1, "D village: quest stage should be 1, got " + S.current().debug().quest.stage);
  R.villageDemo = { pipD: +pipD.toFixed(2), questStage: 1 };
}

// E. close via ESC + main game untouched
window.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", bubbles: true, cancelable: true }));
await sleep(60);
R.closed = { open: S.isOpen(), flag: !!window.__scaffoldOpen, overlayHidden: document.getElementById("scaffoldOverlay").hidden };
assert(!S.isOpen() && !window.__scaffoldOpen && R.closed.overlayHidden, "E: scaffold did not close cleanly");
assert(typeof window.__game === "object" && window.__game !== null, "E: main game __game missing");

return { PASS: true, ...R };
