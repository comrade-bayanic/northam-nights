// Demo game 1 — MELEE (Northam-lite): longsword hero vs shield knight, then
// the Champion. Guard/parry windows, executions, dodge-roll — all running on
// the shared engine (weapons data, steering, events). If you can tune this
// game by editing numbers, the engine is doing its job.
import { World } from "../engine/sim/world.js";
import { makeActor, alive } from "../engine/sim/actor.js";
import { WEAPONS, equip, resolveMeleeNow } from "../engine/sim/weapons.js";
import { faceToward, faceDir } from "../engine/sim/steering.js";
import { dist2d, clamp } from "../engine/core/math.js";
import { makeHumanoidSet, humanoidSprite } from "../engine/render/humanoid.js";
import { rot90, makeShadowSprite, flashOf } from "../engine/render/sprites.js";
import * as DK from "../engine/render/drawkit.js";

const TILE = 62, WW = 14, WH = 9;
export default function mount(api){
  const view = {
    ox: (api.W - WW * TILE) / 2, oy: (api.H - WH * TILE) / 2, tile: TILE,
    toScreen: (x, y) => [api.W / 2 + (x - WW / 2) * TILE, api.H / 2 + (y - WH / 2) * TILE],
    toWorld: (sx, sy) => [WW / 2 + (sx - api.W / 2) / TILE, WH / 2 + (sy - api.H / 2) / TILE],
  };
  const heroSet = makeHumanoidSet({ cloth:"#c9a227", clothShade:"#97751a", trim:"#e3b94e", helm:"band", weapon:"sword" });
  const knightSet = makeHumanoidSet({ cloth:"#8b95a3", clothShade:"#565e69", trim:"#e3b94e", hair:"#8a6fc0", helm:"cap", cape:"#6d4f9e", weapon:"sword", beard:false });
  const bossSet = makeHumanoidSet({ cloth:"#b9c1cc", clothShade:"#828c99", trim:"#e3b94e", helm:"cap", cape:"#7e2a35", weapon:"sword", beard:false });
  const poolSprite = makeShadowSprite(18, 6, "rgba(110,24,18,.85)");
  const st = {};

  function foeCtrl(e){
    return (world, a, dt) => {
      const p = st.player;
      const cmd = { mx: 0, my: 0 };
      if (!alive(p) || !alive(a)) return cmd;
      const d = dist2d(a.x, a.y, p.x, p.y);
      if (a.state === "stunned"){ a.t -= dt; a.moving = false; if (a.t <= 0){ a.state = "chase"; a.cd = 0.25; } return cmd; }
      if (a.state === "recover"){ a.t -= dt; a.moving = false; if (a.t <= 0) a.state = "chase"; return cmd; }
      if (a.state === "windup"){
        a.t -= dt;
        if (a.t > 0.15) faceToward(a, p.x, p.y);
        if (a.t <= 0){
          faceDir(a, a.meta.lockX, a.meta.lockY);
          api.sfx.play("swing");
          resolveMeleeNow(world, a, a.weaponDef);
          a.kbx += a.fx * 2.0; a.kby += a.fy * 2.0;
          if (a.state === "windup"){ a.state = "recover"; a.t = 0.45; a.cd = a.kind === "boss" ? 0.7 : 0.8; }
        }
        return cmd;
      }
      // chase / idle
      faceToward(a, p.x, p.y);
      const trig = a.kind === "boss" ? 0.95 : 0.8;
      if (d > trig){
        const m = d || 1;
        cmd.mx = (p.x - a.x) / m; cmd.my = (p.y - a.y) / m;
        a.state = "chase";
      } else {
        a.state = "chase";
        if (a.cd <= 0){
          a.state = "windup";
          a.t = a.meta.windupDur = (a.kind === "boss" && a.meta.enraged) ? 0.30 : a.meta.baseWindup;
          const m = d || 1;
          a.meta.lockX = (p.x - a.x) / m; a.meta.lockY = (p.y - a.y) / m;
        }
      }
      return cmd;
    };
  }
  function init(){
    const world = new World({ w: WW, h: WH, seed: 11 });
    const player = makeActor({ kind:"hero", name:"You", team:"hero", x:2, y:7.4, hp:5, speed:3.4 });
    equip(player, WEAPONS.longsword);
    player.sprite = heroSet;
    player.ctrl = (w, a, dt) => {
      const cmd = st.cmd || { mx:0, my:0 };
      if (cmd.guardPressed){ a.guardAge = 0; api.sfx.play("guard"); }
      if (cmd.aimSX !== null && cmd.aimSX !== undefined){
        const [wx, wy] = view.toWorld(cmd.aimSX, cmd.aimSY);
        if (Math.hypot(wx - a.x, wy - a.y) > 0.3) faceToward(a, wx, wy);
      }
      return { mx: cmd.mx || 0, my: cmd.my || 0, attackPressed: !!cmd.attackPressed, rollPressed: !!cmd.rollPressed };
    };
    const knight = makeActor({ kind:"knight", name:"Knight", team:"enemy", x:11.5, y:1.6, hp:4, speed:2.15 });
    equip(knight, WEAPONS.knightSword);
    knight.sprite = knightSet;
    knight.meta.baseWindup = 0.5;
    knight.ctrl = foeCtrl(knight);
    const boss = makeActor({ kind:"boss", name:"Champion", team:"enemy", x:1.3, y:1.4, hp:12, speed:2.3, r:0.22 });
    equip(boss, WEAPONS.knightSword);
    boss.weaponDef = Object.assign({}, boss.weaponDef, { reach: 1.3 });
    boss.sprite = bossSet;
    boss.meta.baseWindup = 0.42; boss.meta.spawned = false; boss.meta.enraged = false;
    boss.ctrl = (w, a, dt) => boss.meta.spawned ? foeCtrl(boss)(w, a, dt) : { mx:0, my:0 };
    world.add(player); world.add(knight); world.add(boss);
    Object.assign(st, { world, player, knight, boss, floaters: [], corpses: [], banner: null, bossSpawnT: -1, cmd: null, over: false });
  }
  function addFloater(a, text, col){ st.floaters.push({ x: a.x, y: a.y, h: a.kind === "boss" ? 150 : 100, t: 0, text, col }); }
  function spawnCorpse(a){
    const set = a.sprite;
    const img = rot90(set.down.idle[0], Math.random() < 0.5 ? 1 : 3);
    st.corpses.push({ x: a.x, y: a.y, img });
  }
  init();

  return {
    hint: "MELEE DEMO — WASD move · Click swing · SPACE guard (tap as they strike = parry) · SHIFT roll · R restart · 1/2/3/4 switch demo · ESC exit — slay the knight, the Champion comes 2s later",
    debug(){ return { world: st.world, player: st.player, knight: st.knight, boss: st.boss, corpses: st.corpses }; },
    update(dt, cmd){
      st.cmd = cmd;
      if (cmd.restartPressed){ init(); return; }
      const { world, player, knight, boss } = st;
      if (st.bossSpawnT > 0){
        st.bossSpawnT -= dt;
        if (st.bossSpawnT <= 0){
          st.bossSpawnT = -1;
          boss.meta.spawned = true;
          st.banner = { text: "THE CHAMPION", sub: "comes for you", t: 0, col: "#ff9a3d" };
          world.burst(boss.x, boss.y, 14, "#9a8a72", 1.4, 0.5, 3);
          api.sfx.play("die");
        }
      }
      if (boss.meta.spawned && !boss.meta.enraged && alive(boss) && boss.hp <= boss.maxHp / 2){
        boss.meta.enraged = true;
        addFloater(boss, "ENRAGED!", "#ff6a5e");
        st.banner = { text: "THE CHAMPION ENRAGES", sub: "", t: 0, col: "#ff6a5e" };
        api.sfx.play("die");
      }
      world.step(dt);
      for (const e of world.drainEvents()){
        if (e.type === "swing" && e.actor === player) api.sfx.play("swing");
        else if (e.type === "parried"){ addFloater(player, "PARRIED!", "#ffd76a"); api.sfx.play("parry"); world.burst((e.attacker.x + player.x) / 2, (e.attacker.y + player.y) / 2, 10, "#ffd76a", 1.6, 0.35, 3); }
        else if (e.type === "deflected"){ addFloater(player, "DEFLECTED!", "#f7dc6f"); api.sfx.play("clang"); }
        else if (e.type === "dodged"){ addFloater(player, "DODGED!", "#bfe3ff"); }
        else if (e.type === "hit"){
          if (e.target === player){ addFloater(player, "HIT!", "#ff6a5e"); api.sfx.play("hurt"); }
          else api.sfx.play("hit");
          world.burst(e.target.x, e.target.y - 0.2, 7, "#8e1f16", 1.3, 0.45, 3);
        }
        else if (e.type === "roll" && e.actor === player) api.sfx.play("roll");
        else if (e.type === "kill"){
          const t = e.target;
          world.burst(t.x, t.y - 0.2, e.stunned ? 24 : 14, "#a8231a", e.stunned ? 2.2 : 1.5, 0.6, 4);
          spawnCorpse(t);
          if (e.stunned){ addFloater(t, "EXECUTED!", "#ffd76a"); api.sfx.play("exec"); }
          else api.sfx.play("die");
          if (t === knight && st.bossSpawnT < 0){
            st.bossSpawnT = 2.0;
            st.banner = { text: "THE KNIGHT FALLS", sub: "something massive stirs...", t: 0, col: "#e8dcc0" };
          }
          if (t === boss){
            st.over = true;
            st.banner = { text: e.stunned ? "CHAMPION EXECUTED" : "CHAMPION FELLED", sub: "press R to run it back", t: 0, col: "#ffd76a" };
          }
          if (t === player){
            st.banner = { text: "YOU DIED", sub: "press R to try again", t: 0, col: "#ff6a5e" };
          }
        } else if (e.type === "kill" && e.target === player){ /* handled above */ }
      }
      for (let i = st.floaters.length - 1; i >= 0; i--){ st.floaters[i].t += dt; if (st.floaters[i].t > 0.9) st.floaters.splice(i, 1); }
      if (st.banner){ st.banner.t += dt; if (st.banner.t > 2.6) st.banner = null; }
    },
    drawWorld(g){
      const { world, player, knight, boss } = st;
      DK.drawRoom(g, { ox: view.ox, oy: view.oy, tile: TILE }, world, {});
      // corpses lying horizontal over blood pools
      for (const c of st.corpses){
        const [sx, sy] = view.toScreen(c.x, c.y);
        const pw = poolSprite.width * 4.5;
        g.globalAlpha = 0.85;
        g.drawImage(poolSprite, sx - pw / 2, sy - poolSprite.height * 4.5 + 4, pw, poolSprite.height * 4.5);
        g.globalAlpha = 1;
        g.drawImage(c.img, sx - (c.img.width * 3) / 2, sy - (c.img.height * 3) / 2 + 6, c.img.width * 3, c.img.height * 3);
      }
      // telegraphs under actors
      for (const e of [knight, boss]){
        if (!alive(e) || e.state !== "windup") continue;
        if (e === boss && !e.meta.spawned) continue;
        const [sx, sy] = view.toScreen(e.x, e.y);
        const dur = e.meta.windupDur || e.meta.baseWindup;
        const pr = clamp(1 - Math.max(0, e.t) / dur, 0, 1);
        const remHit = Math.max(0, e.t) + 0.1;
        DK.drawTelegraph(g, sx, sy, (e.weaponDef.reach) * TILE * (1.15 - 0.15 * pr), pr, remHit, player.perfectWindow, player.guardWindow);
      }
      const cast = [player, knight, boss].filter((a) => alive(a) && !(a === boss && !a.meta.spawned));
      cast.sort((a, b) => a.y - b.y);
      for (const a of cast){
        const [sx, sy] = view.toScreen(a.x, a.y);
        DK.drawShadow(g, sx, sy + 3, a.r * TILE * 2.4, 10);
        const img = humanoidSprite(a.sprite, a);
        const S = a.kind === "boss" ? 4 : 3;
        let rollAng = 0;
        if (a === player && a.rollT > 0){
          const prog = 1 - Math.max(0, a.rollT) / (a.rollDur || 0.42);
          rollAng = Math.round(prog * Math.PI * 2 / (Math.PI / 4)) * (Math.PI / 4) * (a.rollDx < 0 ? -1 : 1);
        }
        if (rollAng){
          g.save();
          g.translate(sx, sy - (img.height * S) / 2);
          g.rotate(rollAng);
          g.drawImage(a.flashT > 0 ? flashOf(img) : img, (-img.width * S) / 2, (-img.height * S) / 2, img.width * S, img.height * S);
          g.restore();
        } else {
          DK.drawActorSprite(g, img, sx, sy + (a.state === "stunned" ? 8 : 0), S, a.flashT > 0);
        }
        if (a === boss && a.meta.enraged){
          g.save(); g.globalAlpha = 0.22;
          DK.drawActorSprite(g, humanoidSprite(a.sprite, a), sx, sy, S, true);
          g.restore();
        }
        if (a.state === "stunned"){
          g.fillStyle = "#ffd76a";
          for (let i = 0; i < 3; i++){
            const ang = world.time * 5 + (i * Math.PI * 2) / 3;
            const bx = Math.round((sx + Math.cos(ang) * 24) / 3) * 3;
            const by = Math.round((sy - img.height * S - 8 + Math.sin(ang) * 7) / 3) * 3;
            g.fillRect(bx - 3, by - 3, 6, 6);
          }
        }
      }
      // hero slash swoosh (pixel blocks at long-sword radius)
      if (alive(player) && player.swingT > 0 && player.swingDef){
        const def = player.swingDef;
        const p = 1 - Math.max(0, player.swingT) / def.swingDur;
        if (p >= 0.36){
          const [hx, hy] = view.toScreen(player.x, player.y);
          const ang0 = Math.atan2(player.fy, player.fx);
          const sweep = p < 0.82 ? (p - 0.36) / 0.46 : 1;
          const ease = sweep * sweep * (3 - 2 * sweep);
          const NB = 12;
          for (let i = 0; i < NB; i++){
            const f = i / (NB - 1);
            if (f > ease + 0.08) continue;
            const ang = ang0 + (-1.0 + 2.2 * f);
            const r = def.reach * TILE * (0.62 + 0.3 * Math.sin(f * Math.PI));
            const bx = Math.round((hx + Math.cos(ang) * r) / 3) * 3;
            const by = Math.round((hy - 34 + Math.sin(ang) * r * 0.8) / 3) * 3;
            const head = 1 - Math.abs(f - ease);
            const sz = Math.max(4, Math.round((5 + 8 * head) / 3) * 3);
            g.globalAlpha = 0.95 * (0.35 + 0.65 * head);
            g.fillStyle = (f > ease - 0.18 && sweep < 1) ? "#ffd76a" : "#f4f7fa";
            g.fillRect(bx - sz / 2, by - sz / 2, sz, sz);
          }
          g.globalAlpha = 1;
        }
      }
      DK.drawParticles(g, world, view.toScreen);
    },
    drawCrisp(g){
      const { player, knight, boss } = st;
      DK.drawHearts(g, Math.max(0, player.hp), player.maxHp, api.W - 16, 14);
      if (boss.meta.spawned && alive(boss)) DK.drawHpBar(g, api.W / 2, 16, 260, boss.hp, boss.maxHp, boss.meta.enraged ? "#ff7a1a" : "#d8483c");
      else if (alive(knight)) DK.drawHpBar(g, api.W / 2, 16, 180, knight.hp, knight.maxHp);
      if (st.bossSpawnT > 0){
        g.textAlign = "center";
        g.font = "13px 'Press Start 2P',monospace";
        g.fillStyle = "rgba(255,154,61,.95)";
        g.fillText("SOMETHING APPROACHES...", api.W / 2, 48);
      }
      DK.drawFloaters(g, st.floaters, view.toScreen);
      if (st.banner){
        const b = st.banner;
        const al = Math.min(clamp(b.t / 0.25, 0, 1), clamp((2.6 - b.t) / 0.4, 0, 1));
        g.save(); g.globalAlpha = al;
        DK.drawBanner(g, api.W, b.text, b.sub, b.col);
        g.restore();
      }
    },
  };
}
