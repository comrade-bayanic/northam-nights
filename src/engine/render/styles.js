// Character style vocabulary for the parameterized humanoid painter
// (render/humanoid.js). A "style" is pure data: a palette + gear combo
// that makeHumanoidSet() bakes into a sprite set. Presets below mirror
// the specs the demo games already use (melee/shooter/village), so a
// style you like in the Style Lab can be pasted into any game file (or
// added here) verbatim — see STYLES.md for the derivation + workflow.
//
//   spec = { name, skin, skinShade, cloth, clothShade, trim, hair,
//            beard:bool, helm:'band'|'cap'|'hood'|'none',
//            cape:color|null, shield:bool,
//            weapon:'sword'|'gun'|'staff'|'none' }
import { makeHumanoidSet } from "./humanoid.js";
import { pick } from "../core/rng.js";

export const STYLE_HELMS = ["band", "cap", "hood", "none"];
export const STYLE_WEAPONS = ["sword", "gun", "staff", "none"];
export const STYLE_CAPES = [null, "#7e2a35", "#6d4f9e", "#2c4f38", "#8a6f3c", "#20242c", "#b9c1cc"];
export const STYLE_SKINS = [
  { skin: "#eec39a", skinShade: "#cf9a68" },
  { skin: "#f4d7b8", skinShade: "#dfb183" },
  { skin: "#b87a4e", skinShade: "#8f5a34" },
  { skin: "#6e4a2f", skinShade: "#4f331f" },
  { skin: "#9db38f", skinShade: "#748a63" }, // goblin-green, for variety testing
];
export const STYLE_HAIRS = ["#6b4a2b", "#2e2013", "#c9a86a", "#8a8a8a", "#b5332b", "#3a2a18", "#8a6fc0"];
// Curated cloth palettes: base / shade / trim is the painter's 3-value
// costume system (trim = belt buckle, shield boss, helm band/officer trim).
export const STYLE_CLOTHS = [
  { cloth: "#c9a227", clothShade: "#97751a", trim: "#e3b94e" }, // gambeson gold
  { cloth: "#8b95a3", clothShade: "#565e69", trim: "#e3b94e" }, // steel grey
  { cloth: "#b9c1cc", clothShade: "#828c99", trim: "#7e2a35" }, // bright steel
  { cloth: "#7e2a35", clothShade: "#571b24", trim: "#c9a227" }, // burgundy
  { cloth: "#3f6d4e", clothShade: "#2c4f38", trim: "#d8c27a" }, // forest
  { cloth: "#5f4390", clothShade: "#4c3272", trim: "#e3b94e" }, // violet
  { cloth: "#b8b0a0", clothShade: "#8a8272", trim: "#c9a227" }, // peasant tan
  { cloth: "#b5332b", clothShade: "#7e231c", trim: "#ffd76a" }, // squire red
  { cloth: "#2f5f6e", clothShade: "#1f4450", trim: "#b9c1cc" }, // deep teal
  { cloth: "#4a5568", clothShade: "#323b47", trim: "#b9c1cc" }, // slate
  { cloth: "#c9803a", clothShade: "#a35f24", trim: "#f2ede2" }, // ochre
  { cloth: "#20242c", clothShade: "#14171d", trim: "#8a6f3c" }, // charcoal
];

const BASE = {
  skin: "#eec39a", skinShade: "#cf9a68", cloth: "#c9a227", clothShade: "#97751a",
  trim: "#e3b94e", hair: "#6b4a2b", beard: true, helm: "band", cape: null,
  shield: true, weapon: "sword",
};
function preset(name, over){ return Object.assign({ name }, BASE, over); }

// Mirrors the live specs in src/games/{melee,shooter,village}.js.
export const STYLE_PRESETS = [
  preset("Northam Hero", {}),
  preset("Grey Knight", { cloth: "#8b95a3", clothShade: "#565e69", hair: "#8a6fc0", helm: "cap", cape: "#6d4f9e", beard: false }),
  preset("Champion", { cloth: "#b9c1cc", clothShade: "#828c99", trim: "#e3b94e", helm: "cap", cape: "#7e2a35", beard: false }),
  preset("Ranger", { cloth: "#3f6d4e", clothShade: "#2c4f38", trim: "#d8c27a", helm: "cap", weapon: "gun", shield: false, beard: false }),
  preset("Raider", { cloth: "#7e2a35", clothShade: "#571b24", trim: "#c9a227", helm: "hood", weapon: "gun", shield: false, beard: false }),
  preset("Elder Mage", { cloth: "#5f4390", clothShade: "#4c3272", helm: "hood", cape: "#4c3272", weapon: "staff", shield: false }),
  preset("Villager", { cloth: "#b8b0a0", clothShade: "#8a8272", helm: "none", weapon: "none", shield: false }),
  preset("Pip the Squire", { cloth: "#b5332b", clothShade: "#7e231c", trim: "#ffd76a", weapon: "sword", shield: false }),
];

export function cloneStyle(spec){ return Object.assign({}, spec); }

// Bake a spec into a sprite set (name is metadata, ignored by the painter).
export function makeStyleSet(spec){
  const { name, ...opts } = spec || {};
  return makeHumanoidSet(opts);
}

// A spec changes the baked pixels iff any painter-read field differs;
// handy for tests/debug. (name intentionally excluded.)
export function styleFingerprint(spec){
  return JSON.stringify([spec.skin, spec.skinShade, spec.cloth, spec.clothShade, spec.trim,
    spec.hair, spec.beard, spec.helm, spec.cape, spec.shield, spec.weapon]);
}

function cycleIn(list, val, dir){
  let i = list.indexOf(val);
  if (i < 0) i = 0;
  return list[(i + dir + list.length) % list.length];
}
// Mutates spec[key] to the next/prev entry of list; returns the new value.
export function cycleStyleValue(spec, key, list, dir = 1){
  spec[key] = (key === "skin" || key === "hair" || key === "cape" || key === "helm" || key === "weapon")
    ? cycleIn(list, spec[key], dir)
    : spec[key];
  return spec[key];
}

// Roll a random-but-curated style: palettes/skins come from the curated
// tables above (not arbitrary RGB, which reads as noise at 26x28), gear
// combos follow light rules (shield mostly with sword, beard rarely
// under a hood shows anyway, cape ~40%).
export function randomStyle(rng, name = "Random"){
  const skin = pick(rng, STYLE_SKINS);
  const cloth = pick(rng, STYLE_CLOTHS);
  const weapon = pick(rng, STYLE_WEAPONS);
  const helm = pick(rng, STYLE_HELMS);
  return {
    name,
    skin: skin.skin, skinShade: skin.skinShade,
    cloth: cloth.cloth, clothShade: cloth.clothShade, trim: cloth.trim,
    hair: pick(rng, STYLE_HAIRS),
    beard: rng() < 0.5,
    helm,
    cape: rng() < 0.4 ? pick(rng, STYLE_CAPES.slice(1)) : null,
    shield: weapon === "sword" ? rng() < 0.6 : rng() < 0.15,
    weapon,
  };
}

// Paste-ready JS for dropping a tried style into a game file.
export function styleToCode(spec){
  const q = (v) => JSON.stringify(v);
  const lines = [
    `makeHumanoidSet({ // ${spec.name || "Custom"}`,
    `  skin:${q(spec.skin)}, skinShade:${q(spec.skinShade)},`,
    `  cloth:${q(spec.cloth)}, clothShade:${q(spec.clothShade)}, trim:${q(spec.trim)},`,
    `  hair:${q(spec.hair)}, beard:${spec.beard},`,
    `  helm:${q(spec.helm)}, cape:${spec.cape ? q(spec.cape) : "null"}, shield:${spec.shield}, weapon:${q(spec.weapon)},`,
    `})`,
  ];
  return lines.join("\n");
}
