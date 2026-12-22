// Cloud shadows world-anchored? Frame a cloud blob's center in view, sample its luminance,
// pan the camera 250px, and check the same WORLD point has the same luminance
// (screen-anchored clouds would leave that world point bright after the pan).
// Blob centers drift at 38px/s in world space; the poll waits until a blob is frameable
// (player invulnerable + foes cleared each poll so the camera staging is never disturbed).
const G = window.__game || root.__game;
const out = { steps: [] };
try {
  G.startGame && G.startGame("regular");
  await new Promise(r => setTimeout(r, 400));
  G.buildLevel && G.buildLevel(4);
  await new Promise(r => setTimeout(r, 400));

  const cv = document.querySelector("canvas");
  const cx2 = cv.getContext("2d");
  const vs = G.viewState ? G.viewState() : {};
  const zoom = vs.zoom || 1;
  const viewW = vs.viewW || cv.width;
  const CW3 = 820, PERIOD3 = 1680 + CW3, WH = 1296, CAMMAX = 1680 - (vs.worldW || viewW);
  function blobWX(i, t) { return ((t * 38 + i * 7919) % PERIOD3) - CW3 / 2; }
  function blobWY(i, t) { return WH * (0.20 + 0.28 * i) + Math.sin(t * 0.05 + i * 2.1) * 26; }
  function sampleLum(wx, wy) {
    const px = Math.round((wx - G.cam.x) * zoom), py = Math.round((wy - G.cam.y) * zoom);
    if (px < 2 || py < 2 || px >= cv.width - 2 || py >= cv.height - 2) return null;
    const d = cx2.getImageData(px, py, 1, 1).data;
    return { lum: Math.round(0.299 * d[0] + 0.587 * d[1] + 0.114 * d[2]), px, py, camx: Math.round(G.cam.x), camy: Math.round(G.cam.y) };
  }
  function stage(px, py) {
    if (G.player) { G.player.hp = 99; G.player.maxHp = 99; G.player.invulnT = 999; }
    if (G.enemies) G.enemies.length = 0;
    G.teleport && G.teleport(px, py);
  }

  // Find a frameable blob: choose pan direction (+250 east / -250 west) and camera clamp window
  // so the blob center stays on-screen before AND after the pan.
  let plan = null;
  const t0 = Date.now();
  while (!plan && Date.now() - t0 < 240000){
    stage(840, 300);
    const t = performance.now() / 1000;
    for (let i = 0; i < 2 && !plan; i++){ // wy bands 259/622 stay on-screen at cam.y=0 (player y=300)
      const wx = blobWX(i, t);
      if (wx >= 500 && wx <= 969) plan = { i, dir: 250, camX: wx - 500 };        // pan east: px 500 -> 250
      else if (wx >= 510 && wx <= 979) plan = { i, dir: -250, camX: wx - 260 };  // pan west: px 260 -> 510
    }
    if (!plan) await new Promise(r => setTimeout(r, 300));
  }
  if (!plan) return { error: "no frameable blob within 240s", vs };

  // Frame it, settle, verify the center is actually dark vs 620px east of the blob.
  stage(plan.camX + (vs.worldW || viewW) / 2, 300);
  await new Promise(r => setTimeout(r, 350));
  if (G.player) { G.player.hp = 99; G.player.invulnT = 999; }
  const wNow = blobWX(plan.i, performance.now() / 1000), wyNow = blobWY(plan.i, performance.now() / 1000);
  const sBefore = sampleLum(wNow, wyNow);
  const sOutside = sampleLum(wNow + 620, wyNow);
  out.steps.push({ phase: "before", blob: plan.i, world: { x: Math.round(wNow), y: Math.round(wyNow) }, sBefore, sOutside });
  if (!sBefore) return { error: "blob center off-screen after framing", out, vs };

  // Pan the camera, re-sample the SAME world point.
  stage(plan.camX + plan.dir + (vs.worldW || viewW) / 2, 300); // player.x such that cam.x = plan.camX + dir
  await new Promise(r => setTimeout(r, 300));
  if (G.player) { G.player.hp = 99; G.player.invulnT = 999; }
  const sAfter = sampleLum(wNow, wyNow);
  out.steps.push({ phase: "after-pan", atOriginalPoint: sAfter, plan });
  const camShift = sAfter ? (sAfter.camx - sBefore.camx) : null;
  out.camShift = camShift;
  const darkOk = !sOutside || sBefore.lum <= sOutside.lum - 8;
  out.pass = darkOk && sAfter != null && Math.abs(sAfter.lum - sBefore.lum) <= 22 && Math.abs(camShift || 0) > 200;
  out.note = "world point under blob stays dark after pan (lum before=" + sBefore.lum + " after=" + (sAfter ? sAfter.lum : null) + ", outside=" + (sOutside ? sOutside.lum : null) + ", camShift=" + camShift + ")";
} catch (e) { out.error = String(e && e.stack || e); }
return out;
