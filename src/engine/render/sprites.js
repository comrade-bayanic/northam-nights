// Pixel-sprite baking helpers. Sprites are authored pixel-block by
// pixel-block onto offscreen canvases at load, then blitted at integer
// scale with smoothing off — the same approach as the main game/prototype.
export function makeSprite(w, h, draw){
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  const px = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, Math.round(ww), Math.round(hh)); };
  draw(px, g);
  return c;
}
export function flipSprite(src){
  const c = document.createElement("canvas");
  c.width = src.width; c.height = src.height;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.translate(src.width, 0); g.scale(-1, 1); g.drawImage(src, 0, 0);
  return c;
}
export function rot90(src, times){
  let cur = src;
  for (let i = 0; i < times; i++){
    const c = document.createElement("canvas");
    c.width = cur.height; c.height = cur.width;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.translate(cur.height, 0); g.rotate(Math.PI / 2); g.drawImage(cur, 0, 0);
    cur = c;
  }
  return cur;
}
const flashCache = new Map();
export function flashOf(img){
  if (flashCache.has(img)) return flashCache.get(img);
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, c.width, c.height);
  flashCache.set(img, c);
  return c;
}
// Stepped-ellipse block shadow/pool sprite (no smooth ellipses).
export function makeShadowSprite(wPx, hPx, col){
  const c = document.createElement("canvas");
  c.width = wPx; c.height = hPx;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  const rows = [0.45, 0.75, 0.95, 1, 1, 0.95, 0.7, 0.4];
  g.fillStyle = col || "rgba(10,8,5,.38)";
  for (let r = 0; r < hPx; r++){
    const f = rows[Math.min(rows.length - 1, Math.floor((r / hPx) * rows.length))];
    const ww = Math.max(2, Math.round(wPx * f));
    g.fillRect(Math.round((wPx - ww) / 2), r, ww, 1);
  }
  return c;
}
// Blit a sprite anchored bottom-center at (sx, sy), snapped outward to the
// scale grid for crunchy pixels. Returns [w,h] drawn.
export function blit(g, img, sx, sy, S = 3){
  const w = img.width * S, h = img.height * S;
  const x = Math.round((sx - w / 2) / S) * S;
  const y = Math.round(sy / S) * S - h;
  g.drawImage(img, x, y, w, h);
  return [w, h];
}
