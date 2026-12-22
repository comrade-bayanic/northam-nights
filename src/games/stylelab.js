// Demo game 4 — STYLE LAB: live playground for the parameterized humanoid
// painter (engine/render/humanoid.js + styles.js). Walk a model around a
// stage room while tweaking palette/gear with keys; the contact sheet
// (4 facings x idle/raise) updates instantly. Press T to export the
// current spec as paste-ready makeHumanoidSet({...}) code
// (window.__styleExport). See src/engine/STYLES.md for the workflow.
import { World } from "../engine/sim/world.js";
import { makeActor } from "../engine/sim/actor.js";
import { faceDir } from "../engine/sim/steering.js";
import { mulberry32 } from "../engine/core/rng.js";
import { humanoidSprite } from "../engine/render/humanoid.js";
import { blit } from "../engine/render/sprites.js";
import {
  STYLE_PRESETS, STYLE_HELMS, STYLE_WEAPONS, STYLE_CAPES, STYLE_SKINS, STYLE_HAIRS,
  cloneStyle, makeStyleSet, cycleStyleValue, randomStyle, styleToCode,
} from "../engine/render/styles.js";
import * as DK from "../engine/render/drawkit.js";

const TILE = 62, WW = 14, WH = 9;
const FACES = ["down", "right", "up", "left"];

export default function mount(api){
  const view = {
    ox: (api.W - WW * TILE) / 2, oy: (api.H - WH * TILE) / 2, tile: TILE,
    toScreen: (x, y) => [api.W / 2 + (x - WW / 2) * TILE, api.H / 2 + (y - WH / 2) * TILE],
  };
  const st = {
    cmd: null, msg: null, presetIdx: 0, autoFace: true, faceT: 0, faceIdx: 0,
    rng: mulberry32(20240), // fixed seed: first R press is reproducible (tests rely on it)
  };

  function rebake(){
    st.set = makeStyleSet(st.spec);
    st.player.sprite = st.set;
  }
  function changed(label, keepName){
    if (!keepName) st.spec.name = "Custom";
    rebake();
    st.msg = { text: label.toUpperCase(), sub: st.spec.name, t: 1.6 };
  }
  function applyPreset(i){
    st.presetIdx = ((i % STYLE_PRESETS.length) + STYLE_PRESETS.length) % STYLE_PRESETS.length;
    st.spec = cloneStyle(STYLE_PRESETS[st.presetIdx]);
    st.msg = { text: "PRESET", sub: st.spec.name, t: 1.6 };
    rebake();
  }
  function act(action){
    const s = st.spec;
    switch (action){
      case "helmNext": cycleStyleValue(s, "helm", STYLE_HELMS, 1); break;
      case "helmPrev": cycleStyleValue(s, "helm", STYLE_HELMS, -1); break;
      case "weaponNext": cycleStyleValue(s, "weapon", STYLE_WEAPONS, 1); break;
      case "weaponPrev": cycleStyleValue(s, "weapon", STYLE_WEAPONS, -1); break;
      case "capeNext": cycleStyleValue(s, "cape", STYLE_CAPES, 1); break;
      case "hairNext": cycleStyleValue(s, "hair", STYLE_HAIRS, 1); break;
      case "skinNext": {
        const i = Math.max(0, STYLE_SKINS.findIndex((p) => p.skin === s.skin));
        const p = STYLE_SKINS[(i + 1) % STYLE_SKINS.length];
        s.skin = p.skin; s.skinShade = p.skinShade;
        break;
      }
      case "shieldToggle": s.shield = !s.shield; break;
      case "beardToggle": s.beard = !s.beard; break;
      case "presetNext": applyPreset(st.presetIdx + 1); return;
      case "presetPrev": applyPreset(st.presetIdx - 1); return;
      case "random":
        st.spec = randomStyle(st.rng);
        st.presetIdx = -1;
        changed("random", true);
        return;
      case "poseToggle":
        st.player.meta.aiming = !st.player.meta.aiming;
        st.msg = { text: st.player.meta.aiming ? "RAISE POSE" : "IDLE POSE", sub: st.spec.name, t: 1.2 };
        return;
      case "faceToggle":
        st.autoFace = !st.autoFace;
        st.msg = { text: st.autoFace ? "AUTO-FACE ON" : "AUTO-FACE OFF", sub: "", t: 1.2 };
        return;
      case "export": {
        const code = styleToCode(st.spec);
        window.__styleExport = code;
        try { if (navigator.clipboard) navigator.clipboard.writeText(code).catch(() => {}); } catch (e){}
        st.msg = { text: "STYLE EXPORTED", sub: "window.__styleExport / clipboard", t: 2.2 };
        return code;
      }
      default: return;
    }
    st.presetIdx = -1;
    changed(action.replace(/Next|Prev|Toggle/g, "").replace(/([a-z])([A-Z])/g, "$1 $2") + " → " +
      (action.startsWith("shield") ? (s.shield ? "on" : "off") :
       action.startsWith("beard") ? (s.beard ? "on" : "off") :
       String(s[action.split(/Next|Prev/)[0]] ?? "")));
  }

  const KEYMAP = {
    KeyQ: "helmPrev", KeyE: "helmNext", KeyZ: "weaponPrev", KeyX: "weaponNext",
    KeyC: "capeNext", KeyV: "shieldToggle", KeyB: "beardToggle", KeyH: "hairNext",
    KeyN: "skinNext", Comma: "presetPrev", Period: "presetNext", KeyR: "random",
    KeyF: "faceToggle", Space: "poseToggle", KeyT: "export",
  };
  const onKey = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const a = KEYMAP[e.code];
    if (!a) return;
    if (e.code === "Space") e.preventDefault();
    if (!e.repeat) act(a);
  };
  window.addEventListener("keydown", onKey);

  function init(){
    const world = new World({ w: WW, h: WH, seed: 7 });
    const player = makeActor({ kind: "model", name: "Model", team: "hero", x: 4.2, y: 4.5, hp: 5, speed: 3.2 });
    player.ctrl = (w, a, dt) => {
      const c = st.cmd || {};
      if (c.mx || c.my) faceDir(a, c.mx, c.my);
      return { mx: c.mx || 0, my: c.my || 0 };
    };
    world.add(player);
    st.world = world; st.player = player;
    st.spec = cloneStyle(STYLE_PRESETS[0]);
    st.presetIdx = 0;
    rebake();
  }
  init();

  function panel(g, x, y, w, h){
    g.fillStyle = "rgba(23,16,8,.93)";
    g.fillRect(x, y, w, h);
    g.strokeStyle = "#8a6f3c"; g.lineWidth = 3;
    g.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }
  function text(g, s, x, y, col, size, align){
    g.font = (size || 11) + "px 'Press Start 2P',monospace";
    g.textAlign = align || "left";
    g.lineWidth = 4; g.strokeStyle = "#171208";
    g.strokeText(s, x, y);
    g.fillStyle = col || "#f2ede2";
    g.fillText(s, x, y);
    g.textAlign = "left";
  }

  return {
    hint: "STYLE LAB — WASD walk · Q/E helm · Z/X weapon · C cape · V shield · B beard · H hair · N skin · ,/. preset · R random · F auto-face · SPACE pose · T export code · 1-4 demos · ESC exit",
    debug(){
      return {
        world: st.world, player: st.player, style: cloneStyle(st.spec),
        presetIndex: st.presetIdx, set: st.set, act,
        exportCode: () => styleToCode(st.spec),
      };
    },
    dispose(){ window.removeEventListener("keydown", onKey); },
    update(dt, cmd){
      st.cmd = cmd;
      if (st.msg && st.msg.t > 0) st.msg.t -= dt;
      const moving = cmd && (cmd.mx || cmd.my);
      if (st.autoFace && !moving){
        st.faceT += dt;
        if (st.faceT >= 1.4){
          st.faceT = 0;
          st.faceIdx = (st.faceIdx + 1) % FACES.length;
          st.player.face = FACES[st.faceIdx];
        }
      } else st.faceT = 0;
      st.world.step(dt);
    },
    drawWorld(g){
      const { world, player, spec } = st;
      DK.drawRoom(g, { ox: view.ox, oy: view.oy, tile: TILE }, world,
        { floorA: "#8a7a5c", floorB: "#7d6e52", wall: "#4a3826", wallTop: "#5d4a32" });
      const [sx, sy] = view.toScreen(player.x, player.y);
      DK.drawActorSprite(g, humanoidSprite(st.set, player), sx, sy, 3, false);
      DK.drawNameplate(g, sx, sy - 100, spec.name || "Custom");
    },
    drawCrisp(g){
      const s = st.spec;
      // Contact sheet: every facing, idle + raise, frame 0.
      const px = 612, py = 34, pw = 334, ph = 258;
      panel(g, px, py, pw, ph);
      text(g, "CONTACT SHEET", px + 14, py + 26, "#ffd76a", 12);
      text(g, "top: IDLE · bottom: RAISE", px + 14, py + 46, "#cbbd97", 8);
      const cols = ["down", "right", "up", "left"];
      cols.forEach((f, i) => {
        const cx = px + 52 + i * 80;
        blit(g, st.set[f].idle[0], cx, py + 136, 3);
        blit(g, st.set[f].raise[0], cx, py + 230, 3);
        text(g, f.toUpperCase(), cx, py + 154, "#cbbd97", 8, "center");
      });
      // Current spec panel (bottom-left) + palette swatches.
      const bx = 16, by = 446, bw = 580, bh = 158;
      panel(g, bx, by, bw, bh);
      text(g, (s.name || "Custom").toUpperCase(), bx + 14, by + 28, "#ffd76a", 13);
      text(g, `helm ${s.helm} · weapon ${s.weapon} · cape ${s.cape || "—"}`, bx + 14, by + 62, "#f2ede2", 10);
      text(g, `shield ${s.shield ? "on" : "off"} · beard ${s.beard ? "on" : "off"} · hair ${s.hair}`, bx + 14, by + 88, "#f2ede2", 10);
      text(g, `cloth ${s.cloth} · shade ${s.clothShade} · trim ${s.trim}`, bx + 14, by + 114, "#f2ede2", 10);
      text(g, ",/. preset · R random · T export", bx + 14, by + 140, "#9fd08a", 10);
      const sw = [
        ["CLOTH", s.cloth], ["SHADE", s.clothShade], ["TRIM", s.trim],
        ["SKIN", s.skin], ["HAIR", s.hair], ["CAPE", s.cape || "#00000000"],
      ];
      sw.forEach(([label, col], i) => {
        const x = bx + bw - 6 - sw.length * 44 + i * 44;
        g.fillStyle = col; g.fillRect(x, by + 12, 34, 22);
        g.strokeStyle = "#8a6f3c"; g.lineWidth = 2; g.strokeRect(x + 1, by + 13, 32, 20);
        text(g, label, x + 17, by + 48, "#cbbd97", 7, "center");
      });
      if (st.msg && st.msg.t > 0) DK.drawBanner(g, api.W, st.msg.text, st.msg.sub || "", "#ffd76a");
    },
  };
}
