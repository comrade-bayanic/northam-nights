// Cat pet interaction: parry button pets the L1 village cat when no foe is
// in "chase" and the player is within parry proximity (60px). ~3.6s timeline:
// cat heart at 0.9s, player heart at 2.0s, player frozen throughout.
// Run: page_eval {path:"scratch/test-cat-pet.js", reload:true}
const lines = [];
const ok = (name, cond, extra) => lines.push((cond ? "PASS " : "FAIL ") + name + (extra !== undefined ? " :: " + JSON.stringify(extra) : ""));
const G = window.__game;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function waitFor(fn, timeoutMs){
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs){ const v = fn(); if (v) return v; await sleep(80); }
  return null;
}
window.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
if (!G.state().started) G.startGame();
await sleep(400);
G.buildLevel(1);
await sleep(250);
G.enemies.length = 0;
const p = G.player;
p.hp = p.maxHp; p.invulnT = 5;
const cat = G.cat();
ok("cat exists on L1", !!cat && G.state().layout === 1);
G.teleportCat(p.x + 42, p.y);
ok("available near cat, no chase", G.pet().available === true, G.pet());
// far gate
G.teleportCat(p.x + 320, p.y);
ok("unavailable when far from cat", G.pet().available === false);
G.teleportCat(p.x + 42, p.y);
// chase gate: a chasing foe blocks petting; parry button guards instead
const e = G.spawnEnemyNear(p.x + 110, p.y, 'knight');
if (e){ e.state = "chase"; e.x = p.x + 110; e.y = p.y; }
ok("unavailable while a foe is chasing", G.pet().available === false);
G.tryDeflect();
ok("chase active: button guards, does not pet", !G.pet().active && G.guardState().guardT > 0, G.guardState());
if (e){ e.dead = true; e.state = "idle"; }
p.invulnT = 5; p.hp = p.maxHp;
await sleep(700); // let the guard expire
ok("available again once foe down", G.pet().available === true);
// proximity gate: 7 character widths (224px) — a near foe blocks petting even when not chasing; a far foe does not
const eFar = G.spawnEnemyNear(p.x + 300, p.y, 'knight');
if (eFar){ eFar.state = "idle"; eFar.speed = 0; eFar.moveA = 0; eFar.x = p.x + 300; eFar.y = p.y; }
ok("foe beyond 7-char range: pet available", G.pet().available === true && G.pet().enemyRange === 224 && G.pet().enemyNear === false, G.pet());
const eNear = G.spawnEnemyNear(p.x + 180, p.y, 'knight');
if (eNear){ eNear.state = "idle"; eNear.speed = 0; eNear.moveA = 0; eNear.x = p.x + 180; eNear.y = p.y; }
ok("foe within 7-char range (not chasing): pet disabled", G.pet().available === false && G.pet().enemyNear === true && eNear.state !== "chase", G.pet());
if (eFar) eFar.dead = true;
if (eNear) eNear.dead = true;
p.invulnT = 5; p.hp = p.maxHp;
// start the pet
const px0 = p.x, py0 = p.y;
const r = G.tryDeflect();
ok("tryDeflect pets (not guard) near calm cat", r === true && G.pet().active && G.guardState().guardT <= 0.01, G.pet());
ok("player faces the cat", Math.abs(Math.atan2(G.cat().y - p.y, G.cat().x - p.x) - p.facing) < 0.05);
// frozen with no input (fresh presses interrupt — tested below)
await sleep(450);
ok("player frozen during pet (no input)", Math.hypot(p.x - px0, p.y - py0) < 3, { dx: p.x - px0, dy: p.y - py0, t: G.pet().t });
ok("no heart before 0.9s", G.pet().t < 0.9 && G.pet().hearts.length === 0, G.pet());
// cat heart then player heart
const catHeart = await waitFor(() => G.pet().hearts.find(h => h.from === "cat"), 5000);
ok("cat heart rises first (~0.9s)", !!catHeart, G.pet());
const playerHeart = await waitFor(() => G.pet().hearts.find(h => h.from === "player"), 5000);
ok("player heart follows (~2.0s)", !!playerHeart, G.pet());
ok("cat stays sitting while petted", G.cat().state === "idle" && G.cat().sitting === true);
// runs to ~3.6s then releases
let maxT = 0;
const ended = await waitFor(() => { const pt = G.pet(); if (pt.active) maxT = Math.max(maxT, pt.t); return !pt.active; }, 9000);
ok("interaction ends after ~3.6s", !!ended && maxT >= 3.3, { maxT });
ok("hearts cleared at end", G.pet().hearts.length === 0);
// re-pet works; level rebuild resets an ongoing pet
G.teleportCat(p.x + 42, p.y);
ok("can pet again after first interaction", G.tryDeflect() === true && G.pet().active);
G.buildLevel(1);
ok("buildLevel resets pet state", !G.pet().active && G.pet().hearts.length === 0);
// real keyboard path: Space keydown near the cat
G.enemies.length = 0;
G.teleportCat(p.x + 42, p.y);
window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", bubbles: true }));
await sleep(250);
ok("Space keydown pets the cat", G.pet().active === true, G.pet());
// arm reach cap: drawn shoulder->hand distance <= 60% of the full cat-head stretch
const reachInfo = await waitFor(() => { const r = G.pet().reach; return r && r.target > 20 ? r : null; }, 4000);
ok("pet hand reach capped ~40% short of full stretch", !!reachInfo && reachInfo.reach <= reachInfo.target * 0.62, reachInfo);
// --- interruption: any fresh input cancels the pet, then performs its normal action ---
async function freshPet(){
  if (G.pet().active) G.cancelPet();
  G.enemies.forEach(e => { e.dead = true; e.state = "idle"; });
  p.invulnT = 5; p.hp = p.maxHp;
  await sleep(1300); // outlast any guard cooldown from a previous interrupt
  G.teleportCat(p.x + 42, p.y);
  const r = G.tryDeflect();
  return r === true && G.pet().active;
}
ok("fresh pet for movement interrupt", await freshPet());
const ch = await waitFor(() => G.pet().hearts.find(h => h.from === "cat"), 4000);
ok("cat heart spawned before interrupt", !!ch, G.pet().hearts);
const ix0 = p.x;
window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD", bubbles: true }));
ok("fresh movement key interrupts pet", !!(await waitFor(() => !G.pet().active, 2500)));
ok("heart keeps floating after interrupt", G.pet().hearts.some(h => h.from === "cat"), G.pet().hearts);
await sleep(450);
ok("player moves after interrupt (D held)", Math.abs(p.x - ix0) > 25, { dx: p.x - ix0 });
window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyD", bubbles: true }));
ok("heart finishes floating out after interrupt", !!(await waitFor(() => G.pet().hearts.length === 0, 3000)));
ok("fresh pet for guard interrupt", await freshPet());
await sleep(150);
const gr = G.tryDeflect();
ok("parry press interrupts + guards (no re-pet)", gr === true && !G.pet().active && G.guardState().guardT > 0, G.guardState());
ok("fresh pet for swing interrupt", await freshPet());
const sr = G.swing();
ok("swing interrupts pet + swings", sr === true && !G.pet().active && G.state().swingT > 0, { sr, swingT: G.state().swingT });
ok("fresh pet for roll interrupt", await freshPet());
const rr = G.tryRoll();
ok("roll interrupts pet + rolls", rr === true && !G.pet().active && G.rollState().rollT > 0, G.rollState());
await sleep(1200); // roll finishes, cooldowns settle
// proximity cancel: a foe closing within 7-char range auto-cancels an ongoing pet (parry priority)
ok("fresh pet for proximity cancel", await freshPet());
const eIn = G.spawnEnemyNear(p.x + 150, p.y, 'knight');
if (eIn){ eIn.state = "idle"; eIn.speed = 0; eIn.moveA = 0; eIn.x = p.x + 150; eIn.y = p.y; }
ok("foe entering 7-char range cancels ongoing pet", !!(await waitFor(() => !G.pet().active, 2500)));
ok("proximity cancel does not auto-guard", G.guardState().guardT <= 0.01, G.guardState());
if (eIn) eIn.dead = true;
await sleep(900);
// a movement key already held when the pet starts must NOT insta-cancel (snapshot semantics)
window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD", bubbles: true }));
G.teleportCat(p.x + 42, p.y);
const hr = G.tryDeflect(); // same tick: D is in the start snapshot
await sleep(450);
ok("key held from before pet start does not insta-cancel", hr === true && G.pet().active, G.pet());
window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyD", bubbles: true }));
ok("cancelPet ends pet on demand", G.cancelPet() === true && !G.pet().active);
ok("all pass", lines.every(l => l.startsWith("PASS ")));
return lines.join("\n");
