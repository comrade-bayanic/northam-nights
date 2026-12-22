// Small math helpers shared by sim and render. Pure functions only.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export function smoothstep(t){ t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
export function approach(v, target, maxDelta){
  if (v < target) return Math.min(target, v + maxDelta);
  return Math.max(target, v - maxDelta);
}
export function dist2d(ax, ay, bx, by){ return Math.hypot(bx - ax, by - ay); }
export function len2(x, y){ return Math.hypot(x, y); }
// Returns [nx, ny] unit vector, or [0,0] for near-zero input.
export function norm2(x, y){
  const m = Math.hypot(x, y);
  return m < 1e-6 ? [0, 0] : [x / m, y / m];
}
export function angleWrap(a){
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}
export function angleDiff(a, b){ return angleWrap(a - b); }
// Screen-facing bucket for top-down sprites from a facing vector.
export function facingFromVec(fx, fy){
  if (Math.abs(fy) >= Math.abs(fx)) return fy >= 0 ? "down" : "up";
  return fx >= 0 ? "right" : "left";
}
export function frameOf(a, rate = 7){
  if (!a.moving) return 0;
  return (Math.floor((a.animT || 0) * rate) % 2 === 0) ? 1 : 2;
}
