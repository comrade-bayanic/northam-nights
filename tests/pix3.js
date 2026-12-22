// PIXEL 3x3 PROTOTYPE test (combat version): lazy load, movement, swing, knight hostile/boss inactive, view toggle, pristine main game.
// Run with page_eval {path:"scratch/test-pix3.js", reload:true}
const R = {};
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const key=(code,type)=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true,cancelable:true}));

// A. lazy: not loaded at page load, button present, iso demos still gone
R.before = { pix3: typeof window.__pix3, btn: !!document.getElementById("pix3Btn"), titleM: !!document.getElementById("titleM"), titleMText: document.getElementById("titleM")?.textContent, titleMClass: document.getElementById("titleM")?.className, ensure: typeof window.__ensurePix3,
  iso: typeof window.__iso, isoOv: !!document.getElementById("isoOverlay") };
if (R.before.pix3 !== "undefined") throw new Error("A: __pix3 loaded eagerly");
if (R.before.btn) throw new Error("A: visible #pix3Btn should be gone (prototype hidden in title M)");
if (!R.before.titleM || R.before.titleMText !== "M" || !/titleHot/.test(R.before.titleMClass||"")) throw new Error("A: #titleM hot-spot missing/wrong: "+JSON.stringify(R.before));
if (R.before.iso !== "undefined" || R.before.isoOv) throw new Error("A: old iso demo resurrected");

// B. open via the hidden M hot-spot in the NORTHAM title
document.getElementById("titleM").click();
for(let i=0;i<40 && !window.__pix3;i++) await sleep(150);
if(!window.__pix3) throw new Error("B: __pix3 never loaded");
const P = window.__pix3;
for(let i=0;i<40 && !P.isOpen();i++) await sleep(100);
if(!P.isOpen()) throw new Error("B: overlay did not open");
if(!window.__pix3Open) throw new Error("B: __pix3Open flag not set (main loop pause)");
P.reset();
await sleep(200);
R.open = P.state();
if (R.open.boss.active) throw new Error("B: boss should be inactive until knight slain");
if (!R.open.knight.active || R.open.knight.hp!==4) throw new Error("B: knight should start active hp4");

// C. hero movement: hold D (screen right => iso world +x,-y) 700ms
const h0 = P.state().hero;
key("KeyD","keydown"); await sleep(700); key("KeyD","keyup");
const h1 = P.state().hero;
R.move = { dx: +(h1.x-h0.x).toFixed(2), dy: +(h1.y-h0.y).toFixed(2), faceD: h1.face };
if (!(h1.x > h0.x+0.3 && h1.y < h0.y-0.15)) throw new Error("C: D did not move hero screen-right (world +x,-y): "+JSON.stringify(R.move));

// D. swing via API (click path), and guard via Space
P.swing();
let sawSwing=false;
for(let i=0;i<20;i++){ if(P.state().hero.swingT>0){ sawSwing=true; break; } await sleep(40); }
R.swing = sawSwing;
if(!sawSwing) throw new Error("D: swing() did not swing");
await sleep(600);
key("Space","keydown");
let sawGuard=false;
for(let i=0;i<15;i++){ if(P.state().hero.guardAge<0.39){ sawGuard=true; break; } await sleep(30); }
key("Space","keyup");
R.guard = sawGuard;
if(!sawGuard) throw new Error("D: Space did not guard");

// E. knight is hostile: walks up close and engages; boss stays inactive; bounds hold
const k0=P.state();
P.teleportHero(k0.knight.x+0.25, k0.knight.y+0.55);
let sawEngage=false, sawWindup=false, boundsOk=true;
for(let i=0;i<30;i++){
  const s=P.state();
  if(["chase","windup","strike","recover"].includes(s.knight.state)) sawEngage=true;
  if(s.knight.state==="windup") sawWindup=true;
  if(s.boss.active) throw new Error("E: boss activated before knight died");
  for(const a of [s.hero,s.knight]) if(a.x<0.2||a.x>2.8||a.y<0.2||a.y>2.8) boundsOk=false;
  await sleep(130);
}
R.hostile = { sawEngage, sawWindup, boundsOk, heroHp:P.state().hero.hp };
if(!sawEngage) throw new Error("E: knight never engaged");
if(!boundsOk) throw new Error("E: actor escaped the 3x3 room");

// F. view toggle T: iso -> top -> iso
key("KeyT","keydown"); await sleep(150); key("KeyT","keyup");
R.viewTop = P.state().view;
if(R.viewTop!=="top") throw new Error("F: T did not switch to top-down");
key("KeyT","keydown"); await sleep(150); key("KeyT","keyup");
R.viewIso = P.state().view;
if(R.viewIso!=="iso") throw new Error("F: T did not switch back to iso");

// G. ESC closes; main game pristine
key("Escape","keydown"); await sleep(250);
R.closed = { open:P.isOpen(), flag:!!window.__pix3Open, overlayHidden: document.getElementById("pix3Overlay").hidden };
if(R.closed.open || R.closed.flag || !R.closed.overlayHidden) throw new Error("G: ESC did not close cleanly");
const g = window.__game.state();
R.main = { started:g.started, hp:g.hp, layout:g.layout, enemies:g.enemyCount };
if(g.started!==false || g.hp!==5 || g.layout!==1) throw new Error("G: main game not pristine: "+JSON.stringify(R.main));

return { PASS:true, ...R };
