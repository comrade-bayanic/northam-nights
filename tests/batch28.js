// Batch28: L5 Keep is fully indoors — all stone tiles, no vegetation props, thick perimeter wall + corner towers.
// L1 sanity: outdoor dressing still generates there.
const G = window.__game || root.__game;
const fails = [], notes = {};
const ok = (cond, name) => { if (!cond) fails.push(name); };
try {
  G.startGame && G.startGame("regular");
  await new Promise(r => setTimeout(r, 400));

  // --- L5 ---
  G.buildLevel && G.buildLevel(5);
  await new Promise(r => setTimeout(r, 450));
  if (G.player) { G.player.hp = 99; G.player.maxHp = 99; }
  let nonStone = 0, sampled = 0;
  for (let ty = 0; ty < 27; ty++) for (let tx = 0; tx < 35; tx++) { sampled++; if (G.tileAt(tx * 48 + 24, ty * 48 + 24) !== 4) nonStone++; }
  const kindCount = {};
  for (const p of G.props) kindCount[p.kind] = (kindCount[p.kind] || 0) + 1;
  const walls = G.props.filter(p => p.kind === "castleWall");
  const towers = G.props.filter(p => p.kind === "tower");
  notes.L5 = { sampled, nonStone, kindCount, walls: walls.map(w => [w.x, w.y, w.w, w.h]), towers: towers.map(t => [t.x, t.y]) };
  ok(nonStone === 0, "L5 every sampled tile is stone (4)");
  for (const green of ["tree", "bush", "haystack", "sunflower", "well", "stump"]) ok(!kindCount[green], "L5 no " + green + " props");
  ok(walls.length >= 4, "L5 perimeter curtain wall present (>=4 segments)");
  ok(walls.some(w => w.y === 38 && w.w > 1500) && walls.some(w => w.y === 1258 && w.w > 1500), "L5 north+south walls span the map");
  ok(walls.some(w => w.x === 38 && w.h > 1100) && walls.some(w => w.x === 1642 && w.h > 1100), "L5 west+east walls span the map");
  ok(towers.length >= 4, "L5 corner towers present");
  ok(G.props.some(p => p.kind === "table" && p.x === 360 && p.y === 1020), "L5 dining table still placed (SW corner)");
  ok(G.props.some(p => p.kind === "throne"), "L5 throne still placed");

  // --- L1 sanity (the L5 gate must not have broken outdoor levels) ---
  G.buildLevel && G.buildLevel(1);
  await new Promise(r => setTimeout(r, 450));
  if (G.player) { G.player.hp = 99; G.player.maxHp = 99; }
  const kc1 = {};
  for (const p of G.props) kc1[p.kind] = (kc1[p.kind] || 0) + 1;
  notes.L1 = { trees: kc1.tree || 0, bushes: kc1.bush || 0, wells: kc1.well || 0, grassTilesSampled: (() => { let g0 = 0; for (let ty = 0; ty < 27; ty += 3) for (let tx = 0; tx < 35; tx += 3) if (G.tileAt(tx * 48 + 24, ty * 48 + 24) === 0) g0++; return g0; })() };
  ok((kc1.tree || 0) >= 40, "L1 trees still generate");
  ok((kc1.well || 0) >= 1, "L1 well still generates");
  ok(notes.L1.grassTilesSampled > 20, "L1 still has grass tiles");
} catch (e) { fails.push("EXC: " + (e && e.stack || e)); }
return { pass: fails.length === 0, fails, notes };