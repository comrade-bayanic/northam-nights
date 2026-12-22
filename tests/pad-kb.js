// Xbox pad (stubbed navigator.getGamepads) + keybind screen + L3/L4 music routing.
// Verifies: stick move, D-pad move, right-stick aim, A swing-hold, X deflect, B roll,
// disconnect, rebind via UI click+key press, saved binds drive actions, defaults reset,
// level3/level4 music routing + L3 gain target.
const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
window.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
document.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));

// ---- stub pad ----
const fake = { connected:true, id:"Xbox 360 Controller (test stub)", axes:[0,0,0,0], buttons:Array.from({length:17},()=>({pressed:false})) };
Object.defineProperty(navigator, "getGamepads", { value:()=> [fake], configurable:true });
window.dispatchEvent(new Event("gamepadconnected"));
if (!G.state().started) G.startGame();
await sleep(500);
R.padConnected = G.gamepadState().connected;

// left stick right -> player moves +x
let x0 = G.player.x;
fake.axes[0] = 1;
await sleep(700);
R.stickMoveDx = Math.round(G.player.x - x0);
fake.axes[0] = 0;
await sleep(400);

// D-pad right (button 15) -> moves +x
x0 = G.player.x;
fake.buttons[15].pressed = true;
await sleep(600);
R.dpadMoveDx = Math.round(G.player.x - x0);
fake.buttons[15].pressed = false;
await sleep(400);

// right stick east -> aimActive + facing ~0
fake.axes[2] = 1;
await sleep(350);
let ps = G.gamepadState();
let f = G.player.facing; while (f > Math.PI) f -= Math.PI*2; while (f < -Math.PI) f += Math.PI*2;
R.stickAim = { aimActive: ps.aimActive, rx: ps.rx, facingEast: Math.abs(f) < 0.35 };
fake.axes[2] = 0;
await sleep(300);

// X (button 2) edge -> deflect guard raised
for (let i=0;i<40;i++){ if (G.guardState().guardCd<=0 && G.guardState().guardT<=0) break; await sleep(100); }
fake.buttons[2].pressed = true;
let guardSeen = false;
for (let i=0;i<20;i++){ const gs = G.guardState(); if (gs.guardT>0.03 || gs.pose>0.05){ guardSeen = true; break; } await sleep(40); }
R.padDeflect = guardSeen;
fake.buttons[2].pressed = false;
await sleep(300);

// B (button 1) edge -> roll
for (let i=0;i<40;i++){ if (G.rollState().ready) break; await sleep(100); }
fake.buttons[1].pressed = true;
let rollSeen = false;
for (let i=0;i<25;i++){ const rs = G.rollState(); if (rs.rollT>0 || rs.rollCdT>0){ rollSeen = true; break; } await sleep(40); }
R.padRoll = rollSeen;
fake.buttons[1].pressed = false;
await sleep(300);

// A (button 0) hold -> swing starts
for (let i=0;i<40;i++){ if (G.state().swingCd<=0.01 && G.state().swingT<=0) break; await sleep(100); }
fake.buttons[0].pressed = true;
let swingSeen = false;
for (let i=0;i<20;i++){ const st = G.state(); if (st.swingT>0 || st.swingCd>0.05){ swingSeen = true; break; } await sleep(40); }
R.padSwingHold = swingSeen;
fake.buttons[0].pressed = false;
await sleep(300);

// disconnect
fake.connected = false;
await sleep(300);
R.padDisconnected = G.gamepadState().connected === false;
Object.defineProperty(navigator, "getGamepads", { value:()=>[], configurable:true });

// ---- keybinds via debug setBinding ----
G.setBinding("deflect", "KeyK");
R.bindSet = G.keybinds().deflect === "KeyK";
R.bindSaved = (localStorage.getItem("northam-keybinds-v1") || "").includes("KeyK");
R.hintShowsK = document.getElementById("hint").innerHTML.includes(">K<");
// K raises guard
for (let i=0;i<40;i++){ if (G.guardState().guardCd<=0 && G.guardState().guardT<=0) break; await sleep(100); }
window.dispatchEvent(new KeyboardEvent("keydown", {code:"KeyK", bubbles:true}));
let kGuard = false;
for (let i=0;i<20;i++){ if (G.guardState().guardT>0.03){ kGuard = true; break; } await sleep(40); }
R.kRaisesGuard = kGuard;
// Space no longer deflects
for (let i=0;i<50;i++){ if (G.guardState().guardCd<=0 && G.guardState().guardT<=0) break; await sleep(100); }
window.dispatchEvent(new KeyboardEvent("keydown", {code:"Space", bubbles:true}));
await sleep(250);
R.spaceNoLongerDeflects = G.guardState().guardT <= 0.001;
window.dispatchEvent(new KeyboardEvent("keyup", {code:"Space", bubbles:true}));
window.dispatchEvent(new KeyboardEvent("keyup", {code:"KeyK", bubbles:true}));

// ---- keybinds via UI: open screen, click Deflect, press J ----
G.openKeybinds();
await sleep(150);
R.kbScreenOpen = !document.getElementById("keybindScreen").hidden;
document.getElementById("kbDeflect").click();
await sleep(100);
window.dispatchEvent(new KeyboardEvent("keydown", {code:"KeyJ", bubbles:true}));
await sleep(150);
R.uiRebindToJ = G.keybinds().deflect === "KeyJ";
document.getElementById("kbCloseBtn").click();
await sleep(100);
R.kbScreenClosed = document.getElementById("keybindScreen").hidden;
// reset defaults via UI
G.openKeybinds();
document.getElementById("kbResetBtn").click();
await sleep(120);
const kbNow = G.keybinds();
R.defaultsRestored = kbNow.deflect === "Space" && kbNow.roll === "ShiftLeft" && kbNow.axe === "KeyE";
G.closeKeybinds();

// ---- music routing L3 / L4 + L3 gain ----
async function waitMusic(want, ms){
  for (let t=0;t<ms;t+=200){ const m = G.musicState(); if (m.current === want && m.desired === want) return m; await sleep(200); }
  return G.musicState();
}
G.setLevel(3); G.startGame();
await sleep(400);
let m3 = await waitMusic("level3", 4000);
R.level3Music = { current:m3.current, desired:m3.desired, vol3:+(G.musicEl("level3")?.volume||0).toFixed(3) }; // expect vol ~0.345 (0.5*0.69)
G.setLevel(4); G.startGame();
await sleep(400);
let m4 = await waitMusic("level4", 4000);
R.level4Music = { current:m4.current, desired:m4.desired };
R.tracksLoaded = ["level3","level4","level5"].map(n=>{ const a=G.musicEl(n); return a ? {n, dur:a.duration?+a.duration.toFixed(1):null, ready:a.readyState} : {n, missing:true}; });

return R;
