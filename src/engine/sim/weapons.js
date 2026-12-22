// Weapons: data-driven defs + melee swings + projectiles + damage/guard.
// A weapon def is the single source of truth for reach, damage, timing,
// visuals, and telegraphs — games tune by editing data, never by hunting
// mirrored constants across sim and render code.
//
// Melee def: {type:'melee', reach, dmg, stunDmg, swingDur, hitAt (0..1),
//             cd, arcDot, kb, guardWindow, perfectWindow, stunDur}
// Gun def:   {type:'gun', dmg, fireRate, projSpeed, spread, ammo (-1=inf),
//             reload, auto (hold to fire), kb, life}
// Guard tuning on a def is copied onto its wielder by equip() and enforced
// in applyDamage(): perfect parry stuns the attacker, deflect puts the
// attacker into recover. Set guardWindow 0 to disable guarding entirely.
import { dist2d, norm2 } from "../core/math.js";
import { alive, isHostile } from "./actor.js";

export const WEAPONS = {
  sword:       { id:"sword", type:"melee", reach:1.35, dmg:1, stunDmg:3, swingDur:0.32, hitAt:0.5, cd:0.5, arcDot:0.12,
                 kb:1.2, guardWindow:0.40, perfectWindow:0.22, stunDur:2.2 },
  longsword:   { id:"longsword", type:"melee", reach:1.9, dmg:1, stunDmg:3, swingDur:0.34, hitAt:0.5, cd:0.5, arcDot:0.12,
                 kb:1.4, guardWindow:0.40, perfectWindow:0.22, stunDur:2.4 },
  knightSword: { id:"knightSword", type:"melee", reach:1.1, dmg:1, stunDmg:2, swingDur:0.30, hitAt:0.55, cd:0.7, arcDot:0.10, kb:1.0 },
  pistol:      { id:"pistol", type:"gun", dmg:1, fireRate:5, projSpeed:11, spread:0.035, ammo:-1, reload:0, auto:true, kb:0.6, life:1.6 },
  rifle:       { id:"rifle", type:"gun", dmg:1, fireRate:7, projSpeed:15, spread:0.025, ammo:12, reload:0.8, auto:true, kb:0.8, life:1.4 },
  botPistol:   { id:"botPistol", type:"gun", dmg:1, fireRate:2.6, projSpeed:9.5, spread:0.10, ammo:-1, reload:0, auto:true, kb:0.5, life:1.8 },
};
export function equip(actor, weaponDef){
  actor.weaponDef = weaponDef;
  if (weaponDef){
    actor.guardWindow = weaponDef.guardWindow || 0;
    actor.perfectWindow = weaponDef.perfectWindow || 0;
    if (weaponDef.stunDur) actor.stunDur = weaponDef.stunDur;
    actor.ammo = weaponDef.ammo !== undefined ? weaponDef.ammo : -1;
  }
  return actor;
}
function ev(world, type, data){ world.events.push(Object.assign({ type }, data)); }

// Central damage pipeline. Returns an outcome string:
// 'dodged' (roll i-frames) | 'immune' (invuln) | 'parried' | 'deflected' | 'hit' | 'dead'
export function applyDamage(world, attacker, defender, baseDmg, opts = {}){
  if (!alive(defender)) return "dead";
  if (!opts.ignoreRoll && defender.rollT > 0){ ev(world, "dodged", { attacker, target: defender }); return "dodged"; }
  if (!opts.ignoreInvuln && defender.invulnT > 0) return "immune";
  const stunned = defender.state === "stunned";
  // Guard check: defender must roughly face the attacker.
  if (attacker && defender.guardWindow > 0 && defender.guardAge <= defender.guardWindow){
    const dx = defender.x - attacker.x, dy = defender.y - attacker.y;
    const d = Math.hypot(dx, dy) || 1;
    // dx,dy points attacker->defender; defender faces attacker when its facing
    // vector points along -(dx,dy), hence the negation (matches proto/main game).
    const facingDot = -(dx / d) * defender.fx - (dy / d) * defender.fy;
    if (facingDot > -0.35){
      const perfect = defender.guardAge <= defender.perfectWindow;
      defender.guardAge = 999; // guard consumed
      if (perfect){
        attacker.state = "stunned"; attacker.t = attacker.stunDur || 2; attacker.moving = false;
        attacker.swingT = 0;
        ev(world, "parried", { attacker, target: defender });
        return "parried";
      }
      attacker.state = "recover"; attacker.t = 0.5; attacker.moving = false;
      const [nx, ny] = norm2(attacker.x - defender.x, attacker.y - defender.y);
      attacker.kbx += nx * 1.4; attacker.kby += ny * 1.4;
      ev(world, "deflected", { attacker, target: defender });
      return "deflected";
    }
  }
  const dmg = stunned ? (attacker && attacker.weaponDef && attacker.weaponDef.stunDmg !== undefined ? attacker.weaponDef.stunDmg : baseDmg * 3) : baseDmg;
  defender.hp -= dmg;
  defender.flashT = 0.12;
  if (attacker){
    const [nx, ny] = norm2(defender.x - attacker.x, defender.y - attacker.y);
    const kb = opts.kb !== undefined ? opts.kb : 1.15;
    defender.kbx += nx * kb; defender.kby += ny * kb;
  }
  ev(world, "hit", { attacker, target: defender, dmg, stunned });
  if (defender.hp <= 0){
    defender.dead = true; defender.state = "dead"; defender.moving = false;
    ev(world, "kill", { attacker, target: defender, stunned });
    return "dead";
  }
  // A clean hit interrupts most non-committed states (games override freely).
  if (!stunned && defender.state !== "windup" && defender.state !== "strike" && defender.state !== "stunned"){
    if (defender.state === "chase" || defender.state === "idle" || defender.state === "advance"){ defender.state = "recover"; defender.t = 0.3; }
  }
  return "hit";
}
// Instant melee arc resolve (enemy strikes, tests). Facing = attacker fx/fy.
export function resolveMeleeNow(world, attacker, def){
  if (!attacker || !def) return [];
  const outcomes = [];
  for (const t of world.actors){
    if (!isHostile(attacker, t)) continue;
    const d = dist2d(attacker.x, attacker.y, t.x, t.y);
    if (d > def.reach) continue;
    const dot = d > 1e-4 ? ((t.x - attacker.x) / d) * attacker.fx + ((t.y - attacker.y) / d) * attacker.fy : 1;
    if (dot < (def.arcDot !== undefined ? def.arcDot : 0.1)) continue;
    outcomes.push({ target: t, outcome: applyDamage(world, attacker, t, def.dmg, { kb: def.kb }) });
  }
  return outcomes;
}
// Per-step weapon handling driven by actor.cmd (set by world controllers).
export function tryAttack(world, a, cmd, dt){
  const def = a.weaponDef;
  if (!def || a.dead) return;
  if (def.type === "melee"){
    if (a.swingT > 0) return;
    if (cmd.attackPressed && a.attackCd <= 0 && a.rollT <= 0){ startSwing(world, a, def); }
  } else if (def.type === "gun"){
    const want = def.auto ? cmd.attackHeld : cmd.attackPressed;
    if (want && a.attackCd <= 0 && a.reloadT <= 0 && a.rollT <= 0){
      if (a.ammo === 0){ a.reloadT = def.reload || 0.8; ev(world, "dryfire", { actor: a }); return; }
      fireGun(world, a, def);
    }
  }
}
export function startSwing(world, a, def){
  a.swingT = def.swingDur; a.swingDef = def; a.swingHitDone = false;
  a.attackCd = def.cd || 0.5;
  ev(world, "swing", { actor: a });
}
export function fireGun(world, a, def){
  a.attackCd = 1 / (def.fireRate || 4);
  if (a.ammo > 0) a.ammo--;
  if (a.ammo === 0 && def.reload > 0) a.reloadT = def.reload;
  const spread = (def.spread || 0) * (world.rng() * 2 - 1);
  const ang = Math.atan2(a.fy, a.fx) + spread;
  const p = {
    x: a.x + Math.cos(ang) * (a.r + 0.12), y: a.y + Math.sin(ang) * (a.r + 0.12),
    vx: Math.cos(ang) * def.projSpeed, vy: Math.sin(ang) * def.projSpeed,
    team: a.team, source: a, dmg: def.dmg, kb: def.kb, life: def.life || 1.5, t: 0, dead: false,
  };
  world.projectiles.push(p);
  ev(world, "shot", { actor: a, projectile: p });
}
export function stepWeapons(world, dt){
  for (const a of world.actors){
    if (a.attackCd > 0) a.attackCd -= dt;
    if (a.reloadT > 0){
      a.reloadT -= dt;
      if (a.reloadT <= 0 && a.weaponDef){ a.ammo = a.weaponDef.ammo; ev(world, "reloaded", { actor: a }); }
    }
    if (a.swingT > 0 && a.swingDef){
      a.swingT -= dt;
      const def = a.swingDef;
      const p = 1 - Math.max(0, a.swingT) / def.swingDur;
      if (!a.swingHitDone && p >= (def.hitAt !== undefined ? def.hitAt : 0.5)){
        a.swingHitDone = true;
        resolveMeleeNow(world, a, def);
      }
      if (a.swingT <= 0){ a.swingT = 0; a.swingDef = null; }
    }
  }
}
export function stepProjectiles(world, dt){
  for (const p of world.projectiles){
    if (p.dead) continue;
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.t >= p.life){ p.dead = true; continue; }
    if (p.x < 0.05 || p.y < 0.05 || p.x > world.w - 0.05 || p.y > world.h - 0.05){ p.dead = true; ev(world, "spark", { x: p.x, y: p.y }); continue; }
    let blocked = false;
    for (const s of world.solids){
      if (p.x >= s.x && p.x <= s.x + s.w && p.y >= s.y && p.y <= s.y + s.h){ blocked = true; break; }
    }
    if (blocked){ p.dead = true; ev(world, "spark", { x: p.x, y: p.y }); continue; }
    for (const t of world.actors){
      if (t === p.source || !alive(t)) continue;
      if (t.team === p.team || t.team === "neutral") continue;
      const d = dist2d(p.x, p.y, t.x, t.y);
      if (d < t.r + 0.07){
        p.dead = true;
        applyDamage(world, p.source, t, p.dmg, { kb: p.kb });
        break;
      }
    }
  }
  world.projectiles = world.projectiles.filter((p) => !p.dead);
}
