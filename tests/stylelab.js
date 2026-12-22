// Style Lab test: presets, live tweaks change baked pixels, seeded
// random reproducibility, export code, keyboard path, movement.
// Run: page_eval {path:"scratch/test-stylelab.js", reload:true}
const lines = [];
const ok = (name, cond) => lines.push((cond ? "PASS " : "FAIL ") + name);
if (!window.__scaffold && window.__ensureScaffold) await window.__ensureScaffold();
const S = window.__scaffold;
ok("scaffold api present", !!S);
S.open();
await S.demo("stylelab");
const dbg = () => S.current().debug();
function pixHash(img){
  try {
    const d = img.getContext("2d").getImageData(0, 0, img.width, img.height).data;
    let h = 0;
    for (let i = 0; i < d.length; i += 37) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7) >>> 0;
    return h;
  } catch (e){ return -1; }
}
let d = dbg();
ok("demo is stylelab", S.currentId() === "stylelab");
ok("default preset Northam Hero", d.style.name === "Northam Hero" && d.style.helm === "band" && d.style.weapon === "sword");
const hashHero = pixHash(d.set.down.idle[0]);
d.act("presetNext");
d = dbg();
ok("presetNext -> Grey Knight", d.style.name === "Grey Knight" && d.presetIndex === 1);
ok("preset changes pixels", pixHash(d.set.down.idle[0]) !== hashHero);
const hashKnight = pixHash(d.set.down.idle[0]);
d.act("helmNext");
d = dbg();
ok("helmNext advances + Custom + pixels change", d.style.helm === "hood" && d.style.name === "Custom" && pixHash(d.set.down.idle[0]) !== hashKnight);
d.act("weaponNext"); d.act("shieldToggle"); d.act("beardToggle"); d.act("capeNext"); d.act("hairNext"); d.act("skinNext");
d = dbg();
ok("gear toggles applied", d.style.weapon === "gun" && d.style.shield === false && d.style.beard === true && d.style.skin !== "#eec39a" && d.style.hair === "#6b4a2b"); // knight hair #8a6fc0 is last in STYLE_HAIRS -> wraps to first
const code = d.act("export");
ok("export returns paste-ready code + window stash", typeof code === "string" && code.includes("makeHumanoidSet({") && code.includes('weapon:"gun"') && window.__styleExport === code);
ok("export healthy specs in debug().exportCode", d.exportCode() === code);
// pose + facing toggles
d.act("poseToggle");
ok("poseToggle sets aiming (raise sheet)", dbg().player.meta.aiming === true);
d.act("poseToggle");
// seeded random reproducibility: remount resets rng sequence
dbg().act("random");
const r1 = JSON.stringify(dbg().style);
await S.demo("stylelab");
dbg().act("random");
const r2 = JSON.stringify(dbg().style);
ok("random style reproducible after remount (seeded)", r1 === r2 && dbg().style.name === "Random");
// keyboard path (real DOM event -> lab listener)
const before = dbg().style.helm;
window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyQ", bubbles: true }));
ok("Q key cycles helm via listener", dbg().style.helm !== before);
// movement + facing via synthetic cmd
const p = dbg().player, x0 = p.x, y0 = p.y;
S.stepCmd({ mx: 1, my: 0 }, 30);
ok("model walks +x and faces right", dbg().player.x > x0 + 0.2 && dbg().player.face === "right");
ok("state() summary carries style", S.state().summary.style && S.state().summary.style.helm === dbg().style.helm);
// regression: other demos still mount
await S.demo("melee");
ok("melee still mounts after lab", S.currentId() === "melee");
S.close();
ok("all pass", lines.every((l) => l.startsWith("PASS ")));
return lines.join("\n");
