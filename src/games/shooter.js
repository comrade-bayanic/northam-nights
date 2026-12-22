// Demo game 2 — SHOOTER: same engine, same top-down pixel look, zero melee.
// WASD + mouse aim, projectiles, cover solids, dash-roll i-frames, ammo +
// reload, enemy bots with aim telegraphs and strafe bursts. Swapping the
// weapon def is the only difference from the melee demo's combat.
import { World } from "../engine/sim/world.js";
import { makeActor, alive } from "../engine/sim/actor.js";
import { WEAPONS, equip } from "../engine/sim/weapons.js";
import { faceToward } from "../engine/sim/steering.js";
import { dist2d, clamp } from "../engine/core/math.js";
import { makeHumanoidSet, humanoidSprite } from "../engine/render/humanoid.js";
import { makeShadowSprite } from "../engine/render/sprites.js";
import * as DK from "../engine/render/drawkit.js";

const TILE = 56, WW = 16, WH = 10;
export default function mount(api){
  const view = {
    ox: (api.W - WW * TILE) / 2, oy: (api.H - WH * TILE) / 2, tile: TILE,
    toScreen: (x, y) => [api.W / 2 + (x - WW / 2) * TILE, api.H / 2 + (y - WH / 2) * TILE],
    toWorld: (sx, sy) => [WW / 2 + (sx - api.W / 2) / TILE, WH / 2 + (sy - api.H / 2) / TILE],
  };
  const heroSet = makeHumanoidSet({ cloth:"#3f6d4e", clothShade:"#2c4f38", trim:"#d8c27a", helm:"cap", weapon:"gun", shield:false, beard:false });
  const botSet = makeHumanoidSet({ cloth:"#7e2a35", clothShade:"#571b24", trim:"#c9a227", helm:"hood", weapon:"gun", shield:false, beard:false });
  const botSet2 = makeHumanoidSet({ cloth:"#4a5568", clothShade:"#323b47", trim:"#b9c1cc", helm:"cap", weapon:"gun", shield:false });
  const crateSprite = makeShadowSprite(10, 4);
  const st = {};

  function botCtrl(bot){
    return (world, a, dt) => {
      const p = st.player;
      const cmd = { mx: 0, my: 0 };
      if (!alive(p) || !alive(a)) return cmd;
      const d = dist2d(a.x, a.y, p.x, p.y);
      a.meta.aiming = false;
      if (a.state === "stunned"){ a.t -= dt; if (a.t <= 0) a.state = "strafe"; return cmd; }
      if (a.state === "recover"){ a.t -= dt; if (a.t <= 0){ a.state = "strafe"; a.t = 0.7 + world.rng() * 0.7; } return cmd; }
      if (a.state === "aim"){
        faceToward(a, p.x, p.y);
        a.meta.aiming = true;
        a.t -= dt;
        if (a.t <= 0){ a.state = "burst"; a.t = 0.36; a.meta.burstJitter = (world.rng() * 2 - 1) * 0.07; }
        return cmd;
      }
      if (a.state === "burst"){
        faceToward(a, p.x, p.y);
        a.fx = Math.cos(Math.atan2(a.fy, a.fx) + a.meta.burstJitter);
        const ang = Math.atan2(a.fy, a.fx);
        a.fx = Math.cos(ang); a.fy = Math.sin(ang);
        cmd.attackHeld = true;
        a.meta.aiming = true;
        a.t -= dt;
        if (a.t <= 0){ a.state = "recover"; a.t = 0.55 + world.rng() * 0.4; }
        return cmd;
      }
      // strafe / advance: keep a firing band, sidestep periodically
      faceToward(a, p.x, p.y);
      if (a.state !== "strafe"){ a.state = "strafe"; a.t = 0.8 + world.rng() * 0.8; a.meta.side = world.rng() < 0.5 ? -1 : 1; }
      const m = d || 1;
      const tx = (p.x - a.x) / m, ty = (p.y - a.y) / m;
      let mx = 0, my = 0;
      if (d > 6.2){ mx = tx; my = ty; }
      else if (d < 3.0){ mx = -tx; my = -ty; }
      mx += -ty * a.meta.side * 0.7; my += tx * a.meta.side * 0.7;
      cmd.mx = mx; cmd.my = my;
      a.t -= dt;
      if (a.t <= 0 && d < 7.5){ a.state = "aim"; a.t = 0.35; }
      else if (a.t <= 0){ a.meta.side *= -1; a.t = 0.8 + world.rng() * 0.8; }
      return cmd;
    };
  }
  function spawnBot(world){
    const edge = Math.floor(world.rng() * 4);
    let x = 1, y = 1;
    if (edge === 0){ x = world.rng() * (WW - 2) + 1; y = 0.7; }
    else if (edge === 1){ x = world.rng() * (WW - 2) + 1; y = WH - 0.7; }
    else if (edge === 2){ x = 0.7; y = world.rng() * (WH - 2) + 1; }
    else { x = WW - 0.7; y = world.rng() * (WH - 2) + 1; }
    const b = makeActor({ kind:"bot", name:"Raider", team:"bot", x, y, hp:3, speed:2.3 + world.rng() * 0.5 });
    equip(b, WEAPONS.botPistol);
    b.sprite = world.rng() < 0.5 ? botSet : botSet2;
    b.state = "strafe"; b.t = 0.6;
    b.meta.side = 1;
    b.ctrl = botCtrl(b);
    world.add(b);
    return b;
  }
  function init(){
    const world = new World({ w: WW, h: WH, seed: 23 });
    // cover: crates + two low walls (block movement AND projectiles)
    world.addSolid(5.4, 2.6, 1.3, 1.3);
    world.addSolid(10.2, 6.2, 1.3, 1.3);
    world.addSolid(7.2, 4.4, 2.2, 0.55);
    world.addSolid(3.2, 7.2, 0.55, 2.0);
    world.addSolid(12.4, 1.6, 0.55, 2.0);
    const player = makeActor({ kind:"hero", name:"Gunner", team:"player", x:8, y:8.2, hp:5, speed:3.6 });
    equip(player, WEAPONS.rifle);
    player.sprite = heroSet;
    player.ctrl = (w, a, dt) => {
      const cmd = st.cmd || { mx:0, my:0 };
      if (cmd.aimSX !== null && cmd.aimSX !== undefined){
        const [wx, wy] = view.toWorld(cmd.aimSX, cmd.aimSY);
        if (Math.hypot(wx - a.x, wy - a.y) > 0.25) faceToward(a, wx, wy);
      }
      return {
        mx: cmd.mx || 0, my: cmd.my || 0,
        attackHeld: !!cmd.attackHeld, attackPressed: !!cmd.attackPressed,
        rollPressed: !!cmd.rollPressed,
      };
    };
    world.add(player);
    const bots = [];
    for (let i = 0; i < 4; i++) bots.push(spawnBot(world));
    Object.assign(st, { world, player, bots, floaters: [], banner: null, cmd: null, score: 0, spawnT: 2.5, over: false });
  }
  function addFloater(a, text, col){ st.floaters.push({ x: a.x, y: a.y, h: 100, t: 0, text, col }); }
  init();

  return {
    hint: "SHOOTER DEMO — WASD move · Mouse aim · Click/hold fire (auto-reload at 0 ammo) · SHIFT dash-roll · R restart · 1/2/3/4 switch demo · ESC exit — clear raiders to score",
    debug(){ return { world: st.world, player: st.player, bots: st.world.actors.filter((a) => a.kind === "bot"), score: st.score }; },
    update(dt, cmd){
      st.cmd = cmd;
      const { world, player } = st;
      if (cmd.restartPressed){ init(); return; }
      if (!st.over){
        st.spawnT -= dt;
        const live = world.actors.filter((a) => a.kind === "bot" && alive(a)).length;
        if (st.spawnT <= 0 && live < 5){ spawnBot(world); st.spawnT = 3.5; }
      }
      world.step(dt);
      for (const e of world.drainEvents()){
        if (e.type === "shot"){
          api.sfx.play("shot");
          const a = e.actor;
          world.burst(a.x + a.fx * 0.4, a.y + a.fy * 0.4, 2, "#ffd76a", 0.7, 0.12, 4);
        }
        else if (e.type === "hit"){
          world.burst(e.target.x, e.target.y - 0.15, 6, "#8e1f16", 1.3, 0.45, 3);
          if (e.target === player){ addFloater(player, "HIT!", "#ff6a5e"); api.sfx.play("hurt"); }
          else api.sfx.play("hit");
        }
        else if (e.type === "spark") world.burst(e.x, e.y, 3, "#ffd76a", 1.0, 0.2, 3);
        else if (e.type === "dodged"){ addFloater(player, "DODGED!", "#bfe3ff"); }
        else if (e.type === "reload" && e.actor === player) api.sfx.play("reload");
        else if (e.type === "dryfire" && e.actor === player) api.sfx.play("reload");
        else if (e.type === "kill"){
          world.burst(e.target.x, e.target.y - 0.15, 16, "#a8231a", 1.8, 0.6, 4);
          if (e.target === player){
            st.over = true;
            st.banner = { text: "YOU DIED", sub: "score " + st.score + " — press R to retry", t: 0, col: "#ff6a5e" };
            api.sfx.play("die");
          } else {
            if (e.attacker === player) st.score++;
            addFloater(e.target, e.attacker === player ? "+1" : "DOWN", e.attacker === player ? "#ffd76a" : "#f2ede2");
            api.sfx.play("die");
          }
        }
      }
      for (let i = st.floaters.length - 1; i >= 0; i--){ st.floaters[i].t += dt; if (st.floaters[i].t > 0.9) st.floaters.splice(i, 1); }
      if (st.banner){ st.banner.t += dt; if (st.banner.t > 3) st.banner = null; }
    },
    drawWorld(g){
      const { world, player } = st;
      DK.drawRoom(g, { ox: view.ox, oy: view.oy, tile: TILE }, world, { floorA:"#6d7a68", floorB:"#636f5f", wall:"#4c4438", wallTop:"#77603f" });
      // cover props
      for (const s of world.solids){
        const [sx, sy] = view.toScreen(s.x, s.y);
        const w = s.w * TILE, h = s.h * TILE;
        DK.drawShadow(g, sx + w / 2, sy + h + 2, w * 0.9, 8);
        g.fillStyle = "#171208"; g.fillRect(sx - 2, sy - 3, w + 4, h + 4);
        g.fillStyle = "#8a6f4d"; g.fillRect(sx, sy, w, h);
        g.fillStyle = "#a8895e"; g.fillRect(sx, sy, w, 5);
        g.strokeStyle = "#4c3a22"; g.lineWidth = 2;
        g.strokeRect(sx + 3, sy + 3, w - 6, h - 6);
        g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + w, sy + h); g.moveTo(sx + w, sy); g.lineTo(sx, sy + h); g.stroke();
      }
      // bot aim telegraphs
      for (const b of world.actors){
        if (b.kind !== "bot" || !alive(b) || !b.meta.aiming) continue;
        const [sx, sy] = view.toScreen(b.x, b.y);
        const ex = sx + b.fx * 6 * TILE, ey = sy - 30 + b.fy * 6 * TILE;
        g.save();
        g.strokeStyle = "rgba(224,72,60,.55)"; g.lineWidth = 2; g.setLineDash([6, 6]);
        g.beginPath(); g.moveTo(sx, sy - 30); g.lineTo(ex, ey); g.stroke();
        g.restore();
      }
      // corpses of bots (simple lying dark shapes via shadow sprite tinted)
      const cast = world.actors.filter((a) => alive(a)).sort((a, b) => a.y - b.y);
      for (const a of cast){
        const [sx, sy] = view.toScreen(a.x, a.y);
        DK.drawShadow(g, sx, sy + 3, a.r * TILE * 2.4, 10);
        const img = humanoidSprite(a.sprite, a);
        if (a === player && a.rollT > 0){
          const prog = 1 - Math.max(0, a.rollT) / (a.rollDur || 0.42);
          const ang = Math.round(prog * Math.PI * 2 / (Math.PI / 4)) * (Math.PI / 4);
          g.save(); g.translate(sx, sy - 42); g.rotate(ang);
          g.drawImage(a.flashT > 0 ? img : img, -39, -42, 78, 84);
          g.restore();
        } else {
          DK.drawActorSprite(g, img, sx, sy, 3, a.flashT > 0);
        }
      }
      // projectiles as tracer blocks
      for (const p of world.projectiles){
        const [sx, sy] = view.toScreen(p.x, p.y);
        g.fillStyle = p.team === "player" ? "#ffd76a" : "#ff9a3d";
        g.fillRect(Math.round(sx) - 3, Math.round(sy) - 3, 6, 6);
        g.fillStyle = "rgba(255,255,255,.7)";
        g.fillRect(Math.round(sx - p.vx * 1.2) - 2, Math.round(sy - p.vy * 1.2) - 2, 4, 4);
      }
      DK.drawParticles(g, world, view.toScreen);
    },
    drawCrisp(g){
      const { player } = st;
      DK.drawHearts(g, Math.max(0, player.hp), player.maxHp, api.W - 16, 14);
      g.textAlign = "left";
      g.font = "13px 'Press Start 2P',monospace";
      g.fillStyle = "#171208"; g.fillText("SCORE " + st.score, 17, 31);
      g.fillStyle = "#ffd76a"; g.fillText("SCORE " + st.score, 16, 30);
      const ammoTxt = player.reloadT > 0 ? "RELOADING..." : ("AMMO " + (player.ammo < 0 ? "∞" : player.ammo));
      g.fillStyle = "#171208"; g.fillText(ammoTxt, 17, api.H - 15);
      g.fillStyle = player.ammo === 0 || player.reloadT > 0 ? "#ff6a5e" : "#f2ede2";
      g.fillText(ammoTxt, 16, api.H - 16);
      DK.drawFloaters(g, st.floaters, view.toScreen);
      if (st.banner){
        const b = st.banner;
        const al = Math.min(clamp(b.t / 0.25, 0, 1), clamp((3 - b.t) / 0.4, 0, 1));
        g.save(); g.globalAlpha = al;
        DK.drawBanner(g, api.W, b.text, b.sub, b.col);
        g.restore();
      }
    },
  };
}
