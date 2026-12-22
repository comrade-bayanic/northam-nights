// Steering + perception helpers. Controllers (game code) express intent as a
// desired direction (mx,my); the engine turns it into acceleration-limited
// velocity, integrates, then resolves solids/bounds. Separation between
// actors is positional and handled in world.step via the spatial grid.
import { approach, dist2d, norm2, facingFromVec } from "../core/math.js";
import { alive, isHostile } from "./actor.js";

export function faceDir(a, mx, my){
  const m = Math.hypot(mx, my);
  if (m < 0.01) return;
  a.fx = mx / m; a.fy = my / m;
  a.face = facingFromVec(a.fx, a.fy);
}
export function faceToward(a, tx, ty){ faceDir(a, tx - a.x, ty - a.y); }

// Accelerate toward desired direction*speed. (mx,my) need not be normalized.
export function accelMove(a, dt, mx, my){
  const [nx, ny] = norm2(mx, my);
  const has = Math.hypot(mx, my) > 0.01;
  const dvx = has ? nx * a.speed : 0;
  const dvy = has ? ny * a.speed : 0;
  const rate = (a.accel || 34) * dt;
  a.vx = approach(a.vx, dvx, rate);
  a.vy = approach(a.vy, dvy, rate);
  a.moving = Math.hypot(a.vx, a.vy) > 0.08;
  if (has) faceDir(a, mx, my);
}
// Seek a point; returns remaining distance. stopDist = arrive radius.
export function seek(a, dt, tx, ty, stopDist = 0.06){
  const d = dist2d(a.x, a.y, tx, ty);
  if (d <= stopDist){ accelMove(a, dt, 0, 0); return d; }
  accelMove(a, dt, tx - a.x, ty - a.y);
  return d;
}
// Integrate velocity + knockback, then push out of solid rects and bounds.
export function integrate(world, a, dt){
  a.x += (a.vx + a.kbx) * dt;
  a.y += (a.vy + a.kby) * dt;
  const dec = Math.exp(-6 * dt);
  a.kbx *= dec; a.kby *= dec;
  for (const s of world.solids){
    const cx = Math.max(s.x, Math.min(a.x, s.x + s.w));
    const cy = Math.max(s.y, Math.min(a.y, s.y + s.h));
    const dx = a.x - cx, dy = a.y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 < a.r * a.r){
      if (d2 > 1e-8){
        const d = Math.sqrt(d2), push = (a.r - d) / d;
        a.x += dx * push; a.y += dy * push;
      } else {
        a.y = s.y - a.r; // center inside rect: pop to nearest edge (top)
      }
    }
  }
  const pad = a.r + 0.02;
  a.x = Math.max(pad, Math.min(world.w - pad, a.x));
  a.y = Math.max(pad, Math.min(world.h - pad, a.y));
  if (a.moving) a.animT += dt;
}
// Nearest living actor matching pred within range (uses grid when available).
export function nearestActor(world, a, range, pred){
  let best = null, bestD = range;
  const consider = (o) => {
    if (o === a || !alive(o) || !pred(o)) return;
    const d = dist2d(a.x, a.y, o.x, o.y);
    if (d < bestD){ bestD = d; best = o; }
  };
  if (world.grid) world.grid.forNeighbors(a.x, a.y, range, consider);
  else for (const o of world.actors) consider(o);
  return best;
}
export function nearestHostile(world, a, range){
  return nearestActor(world, a, range, (o) => isHostile(a, o));
}
export function pointInSolids(world, x, y, pad = 0){
  for (const s of world.solids){
    if (x >= s.x - pad && x <= s.x + s.w + pad && y >= s.y - pad && y <= s.y + s.h + pad) return true;
  }
  return false;
}
