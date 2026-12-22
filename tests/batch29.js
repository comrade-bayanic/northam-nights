// Batch29: L5 ceremonial chair rows (12, facing each other across the carpet) + bigger throne collider.
const G = window.__game || root.__game;
const fails = [], notes = {};
const ok = (cond, name) => { if (!cond) fails.push(name); };
try {
  G.startGame && G.startGame("regular");
  await new Promise(r => setTimeout(r, 400));
  G.buildLevel && G.buildLevel(5);
  await new Promise(r => setTimeout(r, 450));
  if (G.player) { G.player.hp = 99; G.player.maxHp = 99; }
  const chairs = G.props.filter(p => p.kind === "chair");
  const cer = chairs.filter(p => p.ceremonial);
  const west = cer.filter(p => p.x < 760), east = cer.filter(p => p.x > 920);
  const th = G.props.find(p => p.kind === "throne");
  notes.ceremonial = cer.map(p => [p.x, p.y, p.face]);
  notes.throneCol = th && th.col ? { x: th.col.x, y: th.col.y, w: th.col.w, h: th.col.h } : null;
  notes.totalChairs = chairs.length;
  ok(cer.length === 12, "12 ceremonial chairs");
  ok(west.length === 6 && west.every(p => p.face === "E"), "west row: 6 chairs facing E (across the carpet)");
  ok(east.length === 6 && east.every(p => p.face === "W"), "east row: 6 chairs facing W (across the carpet)");
  ok(west.every(p => p.x >= 660 && p.x <= 740) && east.every(p => p.x >= 940 && p.x <= 1020), "rows flank the carpet (x804-876) without standing on it");
  const ys = west.map(p => p.y).sort((a, b) => a - b);
  ok(ys.every((y, i) => i === 0 || y - ys[i - 1] >= 80), "west row chairs spaced >=80px apart");
  ok(chairs.length === 16, "16 chairs total in L5 (4 table + 12 ceremonial)");
  ok(cer.every(p => p.col && p.col.w === 18), "ceremonial colliders scaled to r18 (1.3x drawing)");
  ok(th && th.col && th.col.w >= 160 && th.col.h >= 88, "throne collider enlarged (w>=160,h>=88)");
  ok(th.col.x === 840 - th.col.w / 2, "throne collider centred on x840");
  const stands5 = G.props.filter(p => p.kind === "shieldstand");
  notes.shieldstandsL5 = stands5.map(p => [p.x, p.y]);
  ok(stands5.length >= 3 && stands5.every(p => p.x > 1400), "L5 shield+spear piles along the east wall (>=3, x>1400)");
} catch (e) { fails.push("EXC: " + (e && e.stack || e)); }
return { pass: fails.length === 0, fails, notes };