// Actor factory. Actors are plain data objects (no classes) so worlds are
// trivially serializable, clonable for tests, and inspectable from devtools.
//
// Common fields:
//   kind, name        — content identity (free-form strings, game-defined)
//   x,y,vx,vy,kbx,kby — position/velocity in world-tile units; kb = knockback
//   fx,fy,face        — facing vector (unit) + snapped sprite facing
//   r                 — collision radius (tiles)
//   hp,maxHp,dead     — health
//   team              — faction string ('hero','enemy','bot','neutral',...)
//   speed,accel       — movement tuning (tiles/s, tiles/s^2)
//   state,t           — game-defined state machine + its timer (seconds)
//   cd,attackCd       — generic cooldowns (seconds)
//   guardAge          — seconds since guard press (999 = not guarding)
//   guardWindow,perfectWindow,stunDur — guard tuning (0 disables guarding)
//   rollT,rollCd,rollDx,rollDy,rollDur,rollSpeed — dodge-roll state
//   invulnT,flashT    — i-frames / white-flash timer
//   weaponDef         — active weapon data object (see weapons.js)
//   ctrl              — fn(world, actor, dt) -> command {mx,my,attackHeld,
//                       attackPressed,guardPressed,rollPressed,interactPressed,aimX,aimY}
//   meta              — free-form per-actor game data (AI sub-state, quest, ...)
//   sprite            — {set, pose} render binding, game-assigned
let nextId = 1;
export function makeActor(o = {}){
  const a = {
    id: nextId++,
    kind: o.kind || "actor",
    name: o.name || "",
    x: o.x || 0, y: o.y || 0,
    vx: 0, vy: 0, kbx: 0, kby: 0,
    fx: 0, fy: 1, face: "down",
    r: o.r !== undefined ? o.r : 0.16,
    hp: o.hp !== undefined ? o.hp : 3,
    maxHp: o.maxHp !== undefined ? o.maxHp : (o.hp !== undefined ? o.hp : 3),
    team: o.team || "neutral",
    speed: o.speed || 3,
    accel: o.accel || 34,
    state: o.state || "idle",
    t: 0, cd: 0, attackCd: 0, reloadT: 0, ammo: -1,
    guardAge: 999, guardWindow: 0, perfectWindow: 0, stunDur: 2,
    rollT: 0, rollCd: 0, rollDx: 0, rollDy: 1, rollDur: 0.42, rollSpeed: 7.5,
    invulnT: 0, flashT: 0,
    swingT: 0, swingDef: null, swingHitDone: false,
    dead: false, moving: false, animT: 0,
    weaponDef: o.weaponDef || null,
    ctrl: o.ctrl || null,
    cmd: null,
    sprite: o.sprite || null,
    meta: o.meta || {},
  };
  if (o.fx !== undefined || o.fy !== undefined){
    a.fx = o.fx || 0; a.fy = o.fy !== undefined ? o.fy : 1;
  }
  if (o.face) a.face = o.face;
  return a;
}
export function alive(a){ return !!a && !a.dead && a.hp > 0; }
// Hostility is purely team-based: different non-neutral teams are hostile.
export function isHostile(a, b){
  if (!alive(a) || !alive(b) || a === b) return false;
  return a.team !== b.team && a.team !== "neutral" && b.team !== "neutral";
}
