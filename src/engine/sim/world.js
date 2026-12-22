// World: owns actors/projectiles/particles/events and the fixed-step
// pipeline. Games supply actor controllers (brains); the world integrates
// movement, enforces roll/guard timers, runs weapons, and emits events.
// Deterministic given the same seed + command stream (no Math.random here).
import { mulberry32 } from "../core/rng.js";
import { Grid } from "./grid.js";
import { accelMove, integrate, faceDir } from "./steering.js";
import { tryAttack, stepWeapons, stepProjectiles } from "./weapons.js";
import { alive } from "./actor.js";

let seq = 0;
export class World {
  constructor(o = {}){
    this.w = o.w || 16;
    this.h = o.h || 10;
    this.rng = mulberry32(o.seed !== undefined ? o.seed : 1);
    this.actors = [];
    this.projectiles = [];
    this.particles = [];
    this.solids = []; // {x,y,w,h} in tile units
    this.events = [];
    this.grid = new Grid(1);
    this.time = 0;
    this.meta = {}; // game-owned state (quest flags, score, ...)
  }
  add(a){ a.id = ++seq; this.actors.push(a); return a; }
  addSolid(x, y, w, h){ const s = { x, y, w, h }; this.solids.push(s); return s; }
  burst(x, y, n, col, speed = 1.6, life = 0.5, size = 3){
    for (let i = 0; i < n; i++){
      const ang = this.rng() * Math.PI * 2, sp = speed * (0.3 + this.rng() * 0.7);
      this.particles.push({
        x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        t: 0, life: life * (0.6 + this.rng() * 0.6), col, size,
      });
    }
  }
  drainEvents(){
    const e = this.events;
    this.events = [];
    return e;
  }
  step(dt){
    this.events.length = 0;
    this.time += dt;
    this.grid.clear();
    for (const a of this.actors) if (alive(a)) this.grid.insert(a);
    // Controllers decide commands; world owns timers, roll, movement.
    for (const a of this.actors){
      if (a.dead) continue;
      if (a.cd > 0) a.cd -= dt;
      if (a.invulnT > 0) a.invulnT -= dt;
      if (a.flashT > 0) a.flashT -= dt;
      if (a.rollCd > 0) a.rollCd -= dt;
      a.guardAge += dt;
      let cmd = { mx: 0, my: 0 };
      if (a.ctrl) cmd = a.ctrl(this, a, dt) || cmd;
      a.cmd = cmd;
      if (cmd.aimX !== undefined && cmd.aimY !== undefined) faceDir(a, cmd.aimX - a.x, cmd.aimY - a.y);
      // Roll start (generic): direction = input dir, else facing.
      if (cmd.rollPressed && a.rollCd <= 0 && a.rollT <= 0 && !a.dead){
        a.rollT = a.rollDur || 0.42;
        a.rollCd = (a.rollDur || 0.42) + 0.55;
        a.swingT = 0; a.swingDef = null;
        if (Math.hypot(cmd.mx || 0, cmd.my || 0) > 0.01) faceDir(a, cmd.mx, cmd.my);
        a.rollDx = a.fx; a.rollDy = a.fy;
        this.events.push({ type: "roll", actor: a });
      }
      tryAttack(this, a, cmd, dt);
      if (a.rollT > 0){
        a.rollT -= dt;
        const dur = a.rollDur || 0.42;
        const sp = (a.rollSpeed || 7.5) * (0.45 + 0.55 * Math.max(0, a.rollT / dur));
        a.vx = a.rollDx * sp; a.vy = a.rollDy * sp;
        a.moving = true; a.animT += dt;
        faceDir(a, a.rollDx, a.rollDy);
      } else {
        accelMove(a, dt, cmd.mx || 0, cmd.my || 0);
      }
      integrate(this, a, dt);
    }
    // Positional separation via grid (keeps large battles near-linear).
    for (const a of this.actors){
      if (!alive(a)) continue;
      this.grid.forNeighbors(a.x, a.y, a.r * 2 + 0.06, (b) => {
        if (b === a || !alive(b) || b.id < a.id) return;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy), min = a.r + b.r + 0.02;
        if (d < min && d > 1e-4){
          const push = (min - d) / 2, nx = dx / d, ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
          const padA = a.r + 0.02, padB = b.r + 0.02;
          a.x = Math.max(padA, Math.min(this.w - padA, a.x));
          a.y = Math.max(padA, Math.min(this.h - padA, a.y));
          b.x = Math.max(padB, Math.min(this.w - padB, b.x));
          b.y = Math.max(padB, Math.min(this.h - padB, b.y));
        }
      });
    }
    stepWeapons(this, dt);
    stepProjectiles(this, dt);
    for (let i = this.particles.length - 1; i >= 0; i--){
      const p = this.particles[i];
      p.t += dt;
      if (p.t > p.life){ this.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      const dec = Math.exp(-4 * dt); p.vx *= dec; p.vy *= dec;
    }
    // Rebuild grid so post-step queries this frame see fresh positions.
    this.grid.clear();
    for (const a of this.actors) if (alive(a)) this.grid.insert(a);
  }
}
