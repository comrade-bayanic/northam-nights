// Demo game 3 — VILLAGE (RPG): same engine, no combat. NPCs with dialogue
// trees, an interaction prompt, quest flags, and an allied companion who
// follows the player — the shapes an RPG ruleset needs, reusing the exact
// same movement/steering/rendering as the melee and shooter demos.
import { World } from "../engine/sim/world.js";
import { makeActor, alive } from "../engine/sim/actor.js";
import { faceToward } from "../engine/sim/steering.js";
import { dist2d, clamp } from "../engine/core/math.js";
import { makeHumanoidSet, humanoidSprite } from "../engine/render/humanoid.js";
import { rot90 } from "../engine/render/sprites.js";
import * as DK from "../engine/render/drawkit.js";

const TILE = 50, WW = 18, WH = 11;
export default function mount(api){
  const view = {
    ox: (api.W - WW * TILE) / 2, oy: (api.H - WH * TILE) / 2, tile: TILE,
    toScreen: (x, y) => [api.W / 2 + (x - WW / 2) * TILE, api.H / 2 + (y - WH / 2) * TILE],
    toWorld: (sx, sy) => [WW / 2 + (sx - api.W / 2) / TILE, WH / 2 + (sy - api.H / 2) / TILE],
  };
  const heroSet = makeHumanoidSet({ cloth:"#b8b0a0", clothShade:"#8a8272", trim:"#c9a227", helm:"none", beard:true, weapon:"none", shield:false });
  const elderSet = makeHumanoidSet({ cloth:"#5f4390", clothShade:"#4c3272", trim:"#e3b94e", helm:"hood", cape:"#4c3272", weapon:"staff", shield:false, beard:true });
  const miraSet = makeHumanoidSet({ cloth:"#c9803a", clothShade:"#a35f24", trim:"#f2ede2", hair:"#3a2a18", helm:"none", weapon:"none", shield:false, beard:false });
  const tomasSet = makeHumanoidSet({ cloth:"#3f6d4e", clothShade:"#2c4f38", trim:"#d8c27a", helm:"cap", weapon:"none", shield:false });
  const pipSet = makeHumanoidSet({ cloth:"#b5332b", clothShade:"#7e231c", trim:"#ffd76a", helm:"band", weapon:"sword", shield:false });
  const st = {};

  // Dialogue content is pure data (+ tiny do() hooks). A line may carry
  // choices: [{label, reply, do}] — picking one applies do() and queues reply.
  function elderLines(){
    const m = st.world.meta;
    if (m.stage === 0) return [
      { text: "Ah, a traveler! The trampling last night has everyone on edge." },
      { text: "Would you check on Mira at the east plots, and Tomas by the well?",
        choices: [
          { label: "Of course.", reply: "Bless you. Mira keeps to the east fields; Tomas never leaves the well.", do(){ m.stage = 1; api.sfx.play("quest"); } },
          { label: "Why me?", reply: "Because you have legs and a asking face. Go on.", do(){ m.stage = 1; } },
        ] },
    ];
    if (m.stage === 1) return [{ text: "Well? Have you seen to both of them yet?" }];
    if (m.stage === 2) return [
      { text: "Mira and Tomas both alright? ...Good. The village owes you one." },
      { text: "Take this lantern charm. It will keep the dark polite.",
        do(){ m.stage = 3; st.celebrate = true; api.sfx.play("quest"); } },
    ];
    return [{ text: "The lantern charm suits you. Safe roads, traveler." }];
  }
  function villagerLines(who){
    const m = st.world.meta;
    if (who === "Mira"){
      if (m.metMira) return [{ text: "The east plots are doing fine, honest." }];
      return [
        { text: "Watch the well path, there's mud after the trampling." },
        { text: "Tell June I'm alright, would you? She's been worrying all morning.",
          do(){ m.metMira = true; api.sfx.play("blip"); if (m.metTomas && m.stage === 1) m.stage = 2; } },
      ];
    }
    if (m.metTomas) return [{ text: "Bucket's full if you need water." }];
    return [
      { text: "Something big came through here in the night. Broke the fence clean." },
      { text: "June sent you? Tell her Tomas is unhurt, just tired.",
        do(){ m.metTomas = true; api.sfx.play("blip"); if (m.metMira && m.stage === 1) m.stage = 2; } },
    ];
  }
  function init(){
    const world = new World({ w: WW, h: WH, seed: 41 });
    world.meta = { stage: 0, metMira: false, metTomas: false };
    // houses + well as solids (also drawn)
    world.addSolid(1.2, 1.0, 3.0, 2.2);
    world.addSolid(13.8, 1.0, 3.0, 2.2);
    world.addSolid(1.2, 7.8, 3.0, 2.2);
    world.addSolid(13.8, 7.8, 3.0, 2.2);
    world.addSolid(8.6, 4.9, 0.9, 0.9);
    const player = makeActor({ kind:"hero", name:"You", team:"hero", x:9, y:7.5, hp:5, speed:3.4 });
    player.sprite = heroSet;
    player.ctrl = (w, a) => {
      if (st.dlg) return { mx: 0, my: 0 };
      const cmd = st.cmd || { mx:0, my:0 };
      return { mx: cmd.mx || 0, my: cmd.my || 0 };
    };
    const elder = makeActor({ kind:"npc", name:"Elder June", team:"neutral", x:9, y:3.4, hp:99, speed:0 });
    elder.sprite = elderSet;
    elder.meta.talk = () => elderLines();
    elder.ctrl = (w, a) => { const p = st.player; if (p && dist2d(a.x, a.y, p.x, p.y) < 3) faceToward(a, p.x, p.y); return { mx:0, my:0 }; };
    const mira = makeActor({ kind:"npc", name:"Mira", team:"neutral", x:15.5, y:5.2, hp:99, speed:1.5 });
    mira.sprite = miraSet;
    mira.meta.talk = () => villagerLines("Mira");
    mira.meta.wp = { x: 15.5, y: 5.2 }; mira.meta.wpT = 2;
    mira.ctrl = (w, a, dt) => {
      if (st.dlg) return { mx:0, my:0 };
      a.meta.wpT -= dt;
      if (a.meta.wpT <= 0){
        a.meta.wpT = 2 + w.rng() * 2.5;
        a.meta.wp = { x: 13.5 + w.rng() * 3.4, y: 3.6 + w.rng() * 3.4 };
      }
      const d = dist2d(a.x, a.y, a.meta.wp.x, a.meta.wp.y);
      if (d < 0.15) return { mx:0, my:0 };
      return { mx: (a.meta.wp.x - a.x) / d, my: (a.meta.wp.y - a.y) / d };
    };
    const tomas = makeActor({ kind:"npc", name:"Tomas", team:"neutral", x:8.1, y:6.2, hp:99, speed:0 });
    tomas.sprite = tomasSet;
    tomas.meta.talk = () => villagerLines("Tomas");
    tomas.ctrl = elder.ctrl;
    const pip = makeActor({ kind:"ally", name:"Pip", team:"hero", x:8.2, y:8.1, hp:99, speed:3.9 });
    pip.sprite = pipSet;
    pip.ctrl = (w, a) => {
      const p = st.player;
      const d = dist2d(a.x, a.y, p.x, p.y);
      if (d > 7){ a.x = p.x - p.fx * 0.8; a.y = p.y - p.fy * 0.8; return { mx:0, my:0 }; }
      if (d < 0.85) return { mx:0, my:0 };
      const tx = p.x - p.fx * 0.75, ty = p.y - p.fy * 0.75;
      const dd = dist2d(a.x, a.y, tx, ty) || 1;
      return { mx: (tx - a.x) / dd, my: (ty - a.y) / dd };
    };
    world.add(player); world.add(elder); world.add(mira); world.add(tomas); world.add(pip);
    Object.assign(st, { world, player, elder, mira, tomas, pip, npcs: [elder, mira, tomas], dlg: null, floaters: [], cmd: null, celebrate: false });
  }
  function nearestNpc(){
    let best = null, bestD = 1.35;
    for (const n of st.npcs){
      const d = dist2d(st.player.x, st.player.y, n.x, n.y);
      if (d < bestD){ bestD = d; best = n; }
    }
    return best;
  }
  function openDialogue(npc){
    const lines = npc.meta.talk();
    st.dlg = { npc, lines, idx: 0, phase: "line", sel: 0 };
    api.sfx.play("talk");
  }
  function advanceDialogue(){
    const dlg = st.dlg;
    if (!dlg) return;
    const line = dlg.lines[dlg.idx];
    if (line && line.choices && dlg.phase === "line"){ dlg.phase = "choice"; dlg.sel = 0; return; }
    if (dlg.phase === "choice" && line && line.choices){
      const ch = line.choices[dlg.sel];
      if (ch.do) ch.do();
      if (ch.reply) dlg.lines = dlg.lines.slice(0, dlg.idx + 1).concat([{ text: ch.reply }]);
      dlg.phase = "line";
    }
    if (line && line.do && dlg.phase === "line"){ /* terminal do() fires on close below */ }
    dlg.idx++;
    api.sfx.play("talk");
    if (dlg.idx >= dlg.lines.length){
      if (line && line.do) line.do();
      st.dlg = null;
      if (st.celebrate){
        st.celebrate = false;
        st.world.burst(st.elder.x, st.elder.y - 0.3, 22, "#ffd76a", 1.6, 0.8, 4);
        st.floaters.push({ x: st.elder.x, y: st.elder.y, h: 130, t: 0, text: "QUEST COMPLETE!", col: "#ffd76a" });
      }
    }
  }
  init();

  function drawHouse(g, sx, sy, w, h, roofCol){
    g.fillStyle = "#171208"; g.fillRect(sx - 3, sy - 3, w + 6, h + 6);
    g.fillStyle = "#c9b896"; g.fillRect(sx, sy, w, h);
    g.fillStyle = roofCol; g.fillRect(sx - 4, sy - 10, w + 8, 12);
    g.fillStyle = "#77602f"; g.fillRect(sx - 4, sy + 1, w + 8, 3);
    g.fillStyle = "#3a2a18"; g.fillRect(sx + w / 2 - 9, sy + h - 22, 18, 22);
    g.fillStyle = "#ffd76a"; g.fillRect(sx + 8, sy + 10, 10, 10); g.fillRect(sx + w - 18, sy + 10, 10, 10);
  }

  return {
    hint: "VILLAGE DEMO (RPG) — WASD move · E talk (W/S choose) · Pip follows you · Quest: see Elder June, check on Mira & Tomas, report back · R restart · 1/2/3/4 switch demo · ESC exit",
    debug(){ return { world: st.world, player: st.player, elder: st.elder, mira: st.mira, tomas: st.tomas, pip: st.pip, quest: st.world.meta, dlg: st.dlg }; },
    update(dt, cmd){
      st.cmd = cmd;
      if (cmd.restartPressed){ init(); return; }
      if (st.dlg){
        if (cmd.upPressed && st.dlg.phase === "choice"){ st.dlg.sel = Math.max(0, st.dlg.sel - 1); api.sfx.play("blip"); }
        if (cmd.downPressed && st.dlg.phase === "choice"){
          const line = st.dlg.lines[st.dlg.idx];
          st.dlg.sel = Math.min((line.choices ? line.choices.length : 1) - 1, st.dlg.sel + 1);
          api.sfx.play("blip");
        }
        if (cmd.interactPressed) advanceDialogue();
      } else if (cmd.interactPressed){
        const n = nearestNpc();
        if (n) openDialogue(n);
      }
      st.world.step(dt);
      for (const e of st.world.drainEvents()){
        if (e.type === "roll") api.sfx.play("roll");
      }
      for (let i = st.floaters.length - 1; i >= 0; i--){ st.floaters[i].t += dt; if (st.floaters[i].t > 1.4) st.floaters.splice(i, 1); }
    },
    drawWorld(g){
      const { world, player } = st;
      DK.drawRoom(g, { ox: view.ox, oy: view.oy, tile: TILE }, world, { floorA:"#6d7a5a", floorB:"#657350", wall:"#4c4438", wallTop:"#77603f" });
      // dirt paths (painted rects, world space)
      g.fillStyle = "#8a7350";
      const path = (x, y, w, h) => { const [sx, sy] = view.toScreen(x, y); g.fillRect(sx, sy, w * TILE, h * TILE); };
      path(8.4, 1.2, 1.2, 8.2);
      path(3.0, 5.2, 12, 1.1);
      // houses
      drawHouse(g, ...view.toScreen(1.2, 1.0), 3.0 * TILE, 2.2 * TILE, "#8a6f3c");
      drawHouse(g, ...view.toScreen(13.8, 1.0), 3.0 * TILE, 2.2 * TILE, "#77602f");
      drawHouse(g, ...view.toScreen(1.2, 7.8), 3.0 * TILE, 2.2 * TILE, "#84703f");
      drawHouse(g, ...view.toScreen(13.8, 7.8), 3.0 * TILE, 2.2 * TILE, "#8a6f3c");
      // well
      {
        const [sx, sy] = view.toScreen(8.6, 4.9);
        DK.drawShadow(g, sx + 22, sy + 44, 52, 10);
        g.fillStyle = "#171208"; g.fillRect(sx - 2, sy - 2, 49, 49);
        g.fillStyle = "#8b95a3"; g.fillRect(sx, sy, 45, 45);
        g.fillStyle = "#2c343d"; g.fillRect(sx + 8, sy + 8, 29, 29);
        g.fillStyle = "#6e5130"; g.fillRect(sx + 4, sy - 14, 6, 22); g.fillRect(sx + 35, sy - 14, 6, 22);
        g.fillStyle = "#8a6f3c"; g.fillRect(sx - 2, sy - 20, 49, 8);
      }
      // trees (canopy blocks)
      const tree = (x, y) => {
        const [sx, sy] = view.toScreen(x, y);
        g.fillStyle = "#171208"; g.fillRect(sx - 12, sy + 8, 24, 22);
        g.fillStyle = "#3f5a2e"; g.fillRect(sx - 9, sy + 10, 18, 18);
        g.fillStyle = "#4f6d3a"; g.fillRect(sx - 16, sy - 8, 32, 22);
        g.fillStyle = "#5d7d45"; g.fillRect(sx - 10, sy - 16, 20, 12);
      };
      tree(6.2, 2.2); tree(11.8, 2.4); tree(6.0, 8.8); tree(11.6, 8.6); tree(16.8, 5.2); tree(1.0, 5.2);
      const cast = world.actors.filter((a) => alive(a)).sort((a, b) => a.y - b.y);
      for (const a of cast){
        const [sx, sy] = view.toScreen(a.x, a.y);
        DK.drawShadow(g, sx, sy + 3, a.r * 60, 10);
        const img = humanoidSprite(a.sprite, a);
        DK.drawActorSprite(g, img, sx, sy, 3, a.flashT > 0);
      }
      DK.drawParticles(g, world, view.toScreen);
    },
    drawCrisp(g){
      const { player } = st;
      DK.drawHearts(g, Math.max(0, player.hp), player.maxHp, api.W - 16, 14);
      // quest tracker
      const m = st.world.meta;
      const q = m.stage === 0 ? "Quest: speak with Elder June"
        : m.stage === 1 ? "Quest: Mira " + (m.metMira ? "✓" : "…") + " · Tomas " + (m.metTomas ? "✓" : "…")
        : m.stage === 2 ? "Quest: report back to Elder June"
        : "Quest complete — thank you!";
      g.textAlign = "left";
      g.font = "12px 'Press Start 2P',monospace";
      g.fillStyle = "#171208"; g.fillText(q, 17, 31);
      g.fillStyle = "#ffd76a"; g.fillText(q, 16, 30);
      // interact prompt + nameplates
      const near = !st.dlg ? nearestNpc() : null;
      for (const n of st.npcs){
        const [sx, sy] = view.toScreen(n.x, n.y);
        DK.drawNameplate(g, sx, sy - 104, n.name);
        if (near === n){
          g.textAlign = "center";
          g.font = "11px 'Press Start 2P',monospace";
          g.lineWidth = 4; g.strokeStyle = "#171208";
          const bob = Math.round(Math.sin(st.world.time * 6) * 2);
          g.strokeText("[E] Talk", sx, sy - 122 + bob);
          g.fillStyle = "#ffd76a";
          g.fillText("[E] Talk", sx, sy - 122 + bob);
        }
      }
      DK.drawFloaters(g, st.floaters, view.toScreen);
      if (st.dlg){
        const line = st.dlg.lines[st.dlg.idx] || { text: "" };
        DK.drawDialogueBox(g, api.W, api.H, {
          speaker: st.dlg.npc.name,
          text: line.text || "",
          choices: st.dlg.phase === "choice" ? line.choices : null,
          sel: st.dlg.sel,
        });
      }
    },
  };
}
