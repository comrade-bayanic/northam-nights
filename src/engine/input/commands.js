// Unified input -> commands. Games never read devices directly; each fixed
// step they receive one command object:
//   {mx,my,           // desired move direction (world axes, top-down)
//    aimSX,aimSY,     // aim point in canvas pixels (mouse), or null
//    attackHeld,attackPressed,guardPressed,rollPressed,
//    interactPressed,restartPressed,upPressed,downPressed}
// Edge flags (*Pressed) fire for exactly one poll — poll once per sim step.
// Keyboard+mouse always; first connected gamepad mirrors sticks/buttons.
export class Input {
  constructor(canvas){
    this.canvas = canvas;
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false, has: false };
    this.edges = { attack: false, guard: false, roll: false, interact: false, restart: false, up: false, down: false };
    this.padPrev = [];
    this._onKeyDown = (e) => {
      if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space"].includes(e.code)) e.preventDefault();
      if (!e.repeat){
        if (e.code === "Space") this.edges.guard = true;
        if (e.code === "ShiftLeft" || e.code === "ShiftRight") this.edges.roll = true;
        if (e.code === "KeyE") this.edges.interact = true;
        if (e.code === "KeyR") this.edges.restart = true;
        if (e.code === "ArrowUp" || e.code === "KeyW") this.edges.up = true;
        if (e.code === "ArrowDown" || e.code === "KeyS") this.edges.down = true;
      }
      this.keys.add(e.code);
    };
    this._onKeyUp = (e) => { this.keys.delete(e.code); };
    this._onPointerMove = (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (this.canvas.width / Math.max(1, r.width));
      this.mouse.y = (e.clientY - r.top) * (this.canvas.height / Math.max(1, r.height));
      this.mouse.has = true;
    };
    this._onPointerDown = (e) => { this._onPointerMove(e); this.mouse.down = true; this.edges.attack = true; };
    this._onPointerUp = () => { this.mouse.down = false; };
    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);
    canvas.addEventListener("pointermove", this._onPointerMove);
    canvas.addEventListener("pointerdown", this._onPointerDown);
    window.addEventListener("pointerup", this._onPointerUp);
  }
  dispose(){
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
    this.canvas.removeEventListener("pointermove", this._onPointerMove);
    this.canvas.removeEventListener("pointerdown", this._onPointerDown);
    window.removeEventListener("pointerup", this._onPointerUp);
  }
  poll(){
    const k = this.keys;
    let mx = ((k.has("KeyD") || k.has("ArrowRight")) ? 1 : 0) - ((k.has("KeyA") || k.has("ArrowLeft")) ? 1 : 0);
    let my = ((k.has("KeyS") || k.has("ArrowDown")) ? 1 : 0) - ((k.has("KeyW") || k.has("ArrowUp")) ? 1 : 0);
    let attackHeld = this.mouse.down;
    const edges = this.edges;
    this.edges = { attack: false, guard: false, roll: false, interact: false, restart: false, up: false, down: false };
    // Gamepad (first connected): left stick move, RT(7) attack, X(2) guard,
    // B(1) roll, A(0) interact.
    try {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const gp = pads && [...pads].find(Boolean);
      if (gp){
        const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
        if (Math.hypot(ax, ay) > 0.25){ mx = ax; my = ay; }
        const btn = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
        const edge = (i) => btn(i) && !this.padPrev[i];
        if (edge(2)) edges.guard = true;
        if (edge(1)) edges.roll = true;
        if (edge(0)) edges.interact = true;
        if (btn(7)) attackHeld = true;
        if (edge(7)) edges.attack = true;
        this.padPrev = gp.buttons.map((b) => !!b.pressed);
      }
    } catch (e){ /* no gamepad: fine */ }
    return {
      mx, my,
      aimSX: this.mouse.has ? this.mouse.x : null,
      aimSY: this.mouse.has ? this.mouse.y : null,
      attackHeld,
      attackPressed: edges.attack,
      guardPressed: edges.guard,
      rollPressed: edges.roll,
      interactPressed: edges.interact,
      restartPressed: edges.restart,
      upPressed: edges.up,
      downPressed: edges.down,
    };
  }
}
export function emptyCmd(){
  return { mx: 0, my: 0, aimSX: null, aimSY: null, attackHeld: false, attackPressed: false,
    guardPressed: false, rollPressed: false, interactPressed: false, restartPressed: false, upPressed: false, downPressed: false };
}
