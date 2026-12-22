// Batch27: L3 wagons/shieldstands/big campfires; L4+L5 table sets placed off the fighting lanes; furniture damageable.
const G = window.__game || root.__game;
const fails = [], notes = {};
const ok = (cond, name) => { if (!cond) fails.push(name); };
try {
  G.startGame && G.startGame("regular");
  await new Promise(r => setTimeout(r, 400));

  // --- L3 camp ---
  G.buildLevel && G.buildLevel(3);
  await new Promise(r => setTimeout(r, 400));
  if (G.player) { G.player.hp = 99; G.player.maxHp = 99; }
  const wagons = G.props.filter(p => p.kind === "wagon");
  const stands = G.props.filter(p => p.kind === "shieldstand");
  const fires = G.props.filter(p => p.kind === "campfire" && !p.brazier);
  notes.L3 = { wagons: wagons.map(w => [w.x, w.y, w.alive, w.hp]), stands: stands.length, fires: fires.map(f => [f.x, f.y, !!f.big, f.col && f.col.w]) };
  ok(wagons.length === 2 && wagons.every(w => w.alive && w.hp === 8), "L3 two loaded wagons alive hp8");
  ok(stands.length === 2, "L3 two shield stands");
  ok(fires.length === 2 && fires.every(f => f.big && f.col && f.col.w === 24), "L3 campfires big with r24 colliders");
  // wagon props are solid: their colliders exist and are registered live
  ok(wagons.every(w => w.col && !w.col.dead), "L3 wagon colliders live");

  // --- L4 keep interior ---
  G.buildLevel && G.buildLevel(4);
  await new Promise(r => setTimeout(r, 400));
  if (G.player) { G.player.hp = 99; G.player.maxHp = 99; }
  const t4 = G.props.filter(p => p.kind === "table");
  const c4 = G.props.filter(p => p.kind === "chair");
  notes.L4 = { tables: t4.map(p => [p.x, p.y, p.hp]), chairs: c4.map(p => [p.x, p.y, p.face]) };
  ok(t4.length === 1 && t4[0].x === 1340 && t4[0].y === 420 && t4[0].hp === 6, "L4 one table at NE (1340,420) hp6");
  ok(c4.length === 4 && c4.every(c => c.x > 620 && c.x < 1500 && c.y > 250 && c.y < 950), "L4 four chairs inside castle walls");
  ok(c4.every(c => Math.hypot(c.x - 760, c.y - 820) > 300), "L4 chairs clear of the SW boss arena (760,820)");
  // furniture takes damage and breaks (collider dies with it)
  const tbl = t4[0];
  G.damageProp && G.damageProp(tbl, 99, 0);
  notes.L4.tableAfterHit = { alive: tbl.alive, colDead: !!(tbl.col && tbl.col.dead) };
  ok(tbl.alive === false && tbl.col && tbl.col.dead === true, "L4 table breaks under damageProp, collider dead");

  // --- L5 keep ---
  G.buildLevel && G.buildLevel(5);
  await new Promise(r => setTimeout(r, 400));
  if (G.player) { G.player.hp = 99; G.player.maxHp = 99; }
  const t5 = G.props.filter(p => p.kind === "table");
  const c5 = G.props.filter(p => p.kind === "chair");
  notes.L5 = { tables: t5.map(p => [p.x, p.y]), chairs: c5.length };
  ok(t5.length === 1 && t5[0].x === 360 && t5[0].y === 1020 && t5[0].vert === true, "L5 one table SW corner vertical (360,1020)");
  ok(c5.filter(p => !p.ceremonial).length === 4 && c5.length === 16, "L5 four table chairs + 12 ceremonial = 16 chairs");
  ok(!G.props.some(p => p.kind === "table" && p.x > 760 && p.x < 920) && !G.props.some(p => p.kind === "chair" && !p.ceremonial && p.x > 760 && p.x < 920), "L5 carpet strip (x760-920) clear of table/plain chairs (ceremonial rows flank it at x698/982 by design)");
} catch (e) { fails.push("EXC: " + (e && e.stack || e)); }
return { pass: fails.length === 0, fails, notes };