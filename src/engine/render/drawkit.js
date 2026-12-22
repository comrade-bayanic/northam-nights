// Shared top-down drawing helpers (all screen-space; games convert world ->
// screen with their view transform). Text drawn with a pixel font lives in
// the crisp pass; blocks/shadows/rings live in the low-res pass.
import { clamp } from "../core/math.js";
import { blit, flashOf } from "./sprites.js";

export function drawShadow(g, sx, sy, w, h, col){
  g.save();
  g.fillStyle = col || "rgba(10,8,5,.38)";
  const rows = [0.5, 0.8, 1, 0.85, 0.55];
  for (let i = 0; i < rows.length; i++){
    const ww = Math.max(3, Math.round(w * rows[i]));
    g.fillRect(Math.round((sx - ww / 2) / 3) * 3, Math.round(sy + (i / rows.length) * h), ww, Math.max(2, h / rows.length));
  }
  g.restore();
}
export function drawActorSprite(g, img, sx, sy, S = 3, flash = false){
  return blit(g, flash ? flashOf(img) : img, sx, sy, S);
}
// Telegraph ring: caliber from remaining seconds vs the same windows the
// mechanics use (defender guardWindow/perfectWindow). bead sweeps as the
// attack approaches; colors: orange = perfect window, pale = deflect, red = early.
export function drawTelegraph(g, sx, sy, radiusPx, progress, remHit, perfectWin, guardWin){
  const col = remHit <= perfectWin ? "#ff7a1a" : remHit <= guardWin ? "#f7dc6f" : "#e0483c";
  g.fillStyle = col;
  const N = 36;
  for (let i = 0; i < N; i++){
    const ang = (i / N) * Math.PI * 2;
    const bx = Math.round((sx + Math.cos(ang) * radiusPx) / 3) * 3;
    const by = Math.round((sy + Math.sin(ang) * radiusPx) / 3) * 3;
    g.globalAlpha = 0.75;
    g.fillRect(bx - 3, by - 3, 6, 6);
  }
  g.globalAlpha = 1;
  const ba = Math.PI / 2 + clamp(progress, 0, 1) * Math.PI * 2;
  const bx = Math.round((sx + Math.cos(ba) * radiusPx) / 3) * 3;
  const by = Math.round((sy + Math.sin(ba) * radiusPx) / 3) * 3;
  g.fillStyle = "#fff3b0"; g.fillRect(bx - 5, by - 5, 10, 10);
  g.fillStyle = col; g.fillRect(bx - 3, by - 3, 6, 6);
}
export function drawHpBar(g, sx, sy, w, hp, maxHp, col){
  const segW = Math.max(4, Math.floor(w / Math.max(1, maxHp))) - 1;
  const total = maxHp * (segW + 1) - 1;
  let x = Math.round(sx - total / 2);
  g.fillStyle = "#171208"; g.fillRect(x - 2, sy - 2, total + 4, 9);
  for (let i = 0; i < maxHp; i++){
    g.fillStyle = i < hp ? (col || "#d8483c") : "#4a3520";
    g.fillRect(x, sy, segW, 5);
    x += segW + 1;
  }
}
export function drawHearts(g, hp, maxHp, x, y, bs = 4){
  const pat = ["..XX..", ".XXXX.", "XXXXXX", "XXXXXX", ".XXXX.", "..XX.."];
  for (let i = 0; i < maxHp; i++){
    const bx = x - (maxHp - i) * (6 * bs + 6);
    for (let r = 0; r < pat.length; r++) for (let c = 0; c < pat[r].length; c++){
      if (pat[r][c] !== "X") continue;
      g.fillStyle = i < hp ? "#d8483c" : "#4a3520";
      g.fillRect(bx + c * bs, y + r * bs, bs, bs);
    }
  }
}
// Top-down room: checker stone floor + border wall. view = {ox, oy, tile}.
export function drawRoom(g, view, world, opts = {}){
  const { ox, oy, tile } = view;
  const floorA = opts.floorA || "#71808f", floorB = opts.floorB || "#677584";
  const wall = opts.wall || "#5b4a34";
  g.fillStyle = wall;
  g.fillRect(ox - 12, oy - 12, world.w * tile + 24, world.h * tile + 24);
  g.fillStyle = opts.wallTop || "#77603f";
  g.fillRect(ox - 12, oy - 12, world.w * tile + 24, 8);
  for (let j = 0; j < world.h; j++) for (let i = 0; i < world.w; i++){
    g.fillStyle = ((i + j) % 2 === 0) ? floorA : floorB;
    g.fillRect(ox + i * tile, oy + j * tile, tile - 2, tile - 2);
  }
  g.strokeStyle = "rgba(30,38,48,.55)";
  g.lineWidth = 2;
  g.beginPath(); g.rect(ox, oy, world.w * tile, world.h * tile); g.stroke();
}
export function drawParticles(g, world, toScreen){
  for (const p of world.particles){
    const [sx, sy] = toScreen(p.x, p.y);
    g.globalAlpha = clamp(1 - p.t / p.life, 0, 1);
    g.fillStyle = p.col;
    const s = p.size;
    g.fillRect(Math.round(sx / 3) * 3 - s / 2, Math.round(sy / 3) * 3 - s / 2, s, s);
  }
  g.globalAlpha = 1;
}
export function drawNameplate(g, sx, sy, text){
  g.font = "11px 'Press Start 2P',monospace";
  g.textAlign = "center";
  g.lineWidth = 4; g.strokeStyle = "#171208";
  g.strokeText(text, sx, sy);
  g.fillStyle = "#f2ede2";
  g.fillText(text, sx, sy);
}
export function drawFloaters(g, floaters, toScreen){
  g.font = "13px 'Press Start 2P',monospace";
  g.textAlign = "center";
  for (const f of floaters){
    const [sx, sy] = toScreen(f.x, f.y);
    const yy = sy - (f.h || 90) - f.t * 34;
    g.globalAlpha = clamp(1 - f.t / 0.9, 0, 1);
    g.lineWidth = 5; g.strokeStyle = "#171208";
    g.strokeText(f.text, sx, yy);
    g.fillStyle = f.col || "#f2ede2";
    g.fillText(f.text, sx, yy);
  }
  g.globalAlpha = 1;
}
// RPG dialogue box (crisp pass): speaker, wrapped-ish line, optional choices.
export function drawDialogueBox(g, W, H, dlg){
  const bw = Math.min(W - 40, 760), bh = 118;
  const x = W / 2 - bw / 2, y = H - bh - 18;
  g.fillStyle = "rgba(18,12,8,.92)";
  g.fillRect(x, y, bw, bh);
  g.strokeStyle = "#c9a227"; g.lineWidth = 2;
  g.strokeRect(x, y, bw, bh);
  g.textAlign = "left";
  g.font = "13px 'Press Start 2P',monospace";
  g.fillStyle = "#ffd76a";
  g.fillText(dlg.speaker || "", x + 16, y + 26);
  g.font = "12px 'Press Start 2P',monospace";
  g.fillStyle = "#f2ede2";
  const words = String(dlg.text || "").split(" ");
  let line = "", ly = y + 52;
  for (const w of words){
    if (g.measureText(line + " " + w).width > bw - 32 && line){ g.fillText(line, x + 16, ly); ly += 20; line = w; }
    else line = line ? line + " " + w : w;
  }
  if (line) g.fillText(line, x + 16, ly);
  if (dlg.choices){
    let cy = y + 58;
    dlg.choices.forEach((c, i) => {
      g.fillStyle = i === dlg.sel ? "#ffd76a" : "#9a8a72";
      g.fillText((i === dlg.sel ? "▸ " : "  ") + c.label, x + 24, cy + i * 22);
    });
    g.fillStyle = "#9a8a72";
    g.fillText("[W/S] choose · [E] confirm", x + 16, y + bh - 8);
  } else {
    g.fillStyle = "#9a8a72";
    g.fillText("[E] continue", x + 16, y + bh - 8);
  }
}
export function drawBanner(g, W, text, sub, col){
  g.textAlign = "center";
  g.font = "26px 'Press Start 2P',monospace";
  const wdt = g.measureText(text).width + 56;
  g.fillStyle = "rgba(18,10,8,.85)";
  g.fillRect(W / 2 - wdt / 2, 120, wdt, 64);
  g.strokeStyle = col || "#ffd76a"; g.lineWidth = 2;
  g.strokeRect(W / 2 - wdt / 2, 120, wdt, 64);
  g.lineWidth = 6; g.strokeStyle = "#171208";
  g.strokeText(text, W / 2, 160);
  g.fillStyle = col || "#ffd76a";
  g.fillText(text, W / 2, 160);
  if (sub){
    g.font = "12px 'Press Start 2P',monospace";
    g.lineWidth = 4; g.strokeText(sub, W / 2, 176);
    g.fillStyle = "#e8dcc0"; g.fillText(sub, W / 2, 176);
  }
}
