// Scaffold host: owns the overlay canvas, fixed-timestep loop, input and
// audio services, and the demo registry. Demo games are plain modules
// exporting mount(api) -> {hint, update(dt,cmd), drawWorld(g), drawCrisp(g),
// debug()} — see src/engine/README.md for how to add one.
//
// Testability: __scaffold.stepCmd(cmd, n) advances the current demo
// synchronously with synthetic commands (no rAF involved), and each demo's
// debug() returns live refs — together they make engine tests fast and
// deterministic instead of frame-timed page staging.
import { Pixbuf } from "../engine/render/pixbuf.js";
import { Input, emptyCmd } from "../engine/input/commands.js";
import { Sfx } from "../engine/audio/sfx.js";

export const DEMOS = [
  { id: "melee", label: "⚔ MELEE", file: "../games/melee.js" },
  { id: "shooter", label: "🔫 SHOOTER", file: "../games/shooter.js" },
  { id: "village", label: "🏡 VILLAGE RPG", file: "../games/village.js" },
  { id: "stylelab", label: "🎨 STYLE LAB", file: "../games/stylelab.js" },
];
const W = 960, H = 620, STEP = 1 / 60;
let canvas = null, ctx = null, overlay = null, hudEl = null, btnsEl = null;
let pixbuf = null, input = null, sfx = null;
let openFlag = false, raf = 0, lastTs = 0, acc = 0;
let inst = null, currentId = null, mountSeq = 0;
const btnById = new Map();

function renderOnce(){
  if (!inst || !pixbuf) return;
  pixbuf.run(ctx, (g) => inst.drawWorld(g), (g) => { if (inst.drawCrisp) inst.drawCrisp(g); });
}
function markButtons(){
  for (const [id, btn] of btnById) btn.classList.toggle("active", id === currentId);
}
async function mountDemo(id){
  if (!ensureDom()) return null;
  const def = DEMOS.find((d) => d.id === id) || DEMOS[0];
  const seq = ++mountSeq;
  const mod = await import(def.file);
  if (seq !== mountSeq) return inst; // superseded by a newer mountDemo call (e.g. open()'s default melee racing a switch)
  const api = { canvas, ctx, W, H, input, sfx };
  const next = mod.default(api);
  if (inst && inst.dispose) try { inst.dispose(); } catch (e){}
  inst = next; currentId = def.id; acc = 0;
  if (hudEl) hudEl.textContent = next.hint || "";
  markButtons();
  renderOnce();
  return inst;
}
function ensureDom(){
  if (canvas) return true;
  canvas = document.getElementById("scaffoldCanvas");
  overlay = document.getElementById("scaffoldOverlay");
  hudEl = document.getElementById("scaffoldHud");
  btnsEl = document.getElementById("scaffoldBtns");
  if (!canvas || !overlay) return false;
  ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  pixbuf = new Pixbuf(W, H, 3);
  input = new Input(canvas);
  sfx = new Sfx();
  const unlock = () => sfx.unlock();
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
  for (const d of DEMOS){
    if (!btnsEl) break;
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = d.label;
    b.className = "scaffoldDemoBtn";
    b.addEventListener("click", () => { sfx.unlock(); mountDemo(d.id); });
    btnsEl.appendChild(b);
    btnById.set(d.id, b);
  }
  const exitBtn = document.getElementById("scaffoldExitBtn");
  if (exitBtn) exitBtn.addEventListener("click", () => Scaffold.close());
  window.addEventListener("keydown", (e) => {
    if (!openFlag) return;
    if (e.code === "Escape"){ Scaffold.close(); return; }
    if (e.code === "Digit1") mountDemo("melee");
    else if (e.code === "Digit2") mountDemo("shooter");
    else if (e.code === "Digit3") mountDemo("village");
    else if (e.code === "Digit4") mountDemo("stylelab");
  });
  return true;
}
function frame(ts){
  if (!openFlag) return;
  raf = requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (ts - lastTs) / 1000));
  lastTs = ts;
  acc += dt;
  let n = 0;
  while (acc >= STEP && n < 4){
    const cmd = input.poll();
    if (inst) inst.update(STEP, cmd);
    acc -= STEP; n++;
  }
  if (n >= 4) acc = 0;
  renderOnce();
}
function summarize(dbg){
  if (!dbg) return null;
  const out = {};
  if (dbg.world) out.actors = dbg.world.actors.length;
  if (dbg.player) out.player = { x: +dbg.player.x.toFixed(2), y: +dbg.player.y.toFixed(2), hp: dbg.player.hp, face: dbg.player.face };
  if (dbg.quest) out.quest = Object.assign({}, dbg.quest);
  if (dbg.score !== undefined) out.score = dbg.score;
  if (dbg.style) out.style = { name: dbg.style.name, helm: dbg.style.helm, weapon: dbg.style.weapon, cloth: dbg.style.cloth };
  return out;
}
export const Scaffold = {
  open(){
    if (!ensureDom()) return;
    overlay.hidden = false;
    openFlag = true;
    window.__scaffoldOpen = true;
    lastTs = performance.now();
    acc = 0;
    if (!inst) mountDemo("melee");
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
    return this;
  },
  close(){
    openFlag = false;
    window.__scaffoldOpen = false;
    if (overlay) overlay.hidden = true;
    cancelAnimationFrame(raf);
  },
  isOpen: () => openFlag,
  list: () => DEMOS.map((d) => ({ id: d.id, label: d.label })),
  demo(id){ return mountDemo(id); },
  current: () => inst,
  currentId: () => currentId,
  state: () => ({ open: openFlag, demo: currentId, summary: inst && inst.debug ? summarize(inst.debug()) : null }),
  // Synchronous fixed-step advance with a synthetic command (for tests).
  stepCmd(cmd, n = 1){
    if (!inst) return;
    const c = Object.assign(emptyCmd(), cmd || {});
    for (let i = 0; i < n; i++) inst.update(STEP, c);
    renderOnce();
  },
};
