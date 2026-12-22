const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
const held = new Set();
function setKeys(codes){
  for (const c of [...held]) if (!codes.includes(c)){ window.dispatchEvent(new KeyboardEvent("keyup",{code:c,bubbles:true})); held.delete(c); }
  for (const c of codes) if (!held.has(c)){ window.dispatchEvent(new KeyboardEvent("keydown",{code:c,bubbles:true})); held.add(c); }
}
async function holdUntil(codes, fn, timeout){
  setKeys(codes); const t0 = Date.now(); let last = null;
  while (Date.now()-t0 < timeout){ last = fn(); if (last) break; await sleep(200); }
  setKeys([]); return last;
}
function stage(){
  G.buildLevel(4);
  G.enemies.length = 0;
  const hog = G.spawnEnemyNear(1600,1200,'knight'); // keep regularRemaining>=1 so the boss trigger never fires mid-trial
  hog.atkCd = 999; hog.speed = 0;
  G.player.vx = 0; G.player.vy = 0; G.player.invulnT = 9999; G.player.hp = G.player.maxHp;
}

if (!G.state().started) G.startGame();
await sleep(500);
// ---- A. castle geometry: east-half rectangle, north gate gap, pillars inside, west meadow open ----
{
  stage(); await sleep(300);
  const walls = G.props.filter(p=>p.kind==="castleWall" && p.alive).map(p=>({x:p.x,y:p.y,w:p.w,h:p.h}));
  const westWalls = walls.filter(w=>w.w===0 && w.x<620);
  const covers = (x,y)=>walls.some(w=> w.w>0 ? (x>=w.x&&x<=w.x+w.w&&y>=w.y-10&&y<=w.y+10) : (x>=w.x-10&&x<=w.x+10&&y>=w.y&&y<=w.y+w.h));
  const pillars = G.props.filter(p=>p.kind==="pillar" && p.big).map(p=>({x:p.x,y:p.y}));
  R.geom = {
    bounds: G.castleBounds().bounds,
    walls,
    westWallLeftOf620: westWalls.length,
    gatePointCovered: covers(1000,250),       // north-gate centre must be OPEN
    northWallWestCovered: covers(720,250),    // north wall west segment must be SOLID
    northWallEastCovered: covers(1300,250),   // north wall east segment must be SOLID
    westWallCovered: covers(620,600),         // west wall solid
    eastWallCovered: covers(1500,600),        // east wall solid
    southWallCovered: covers(1000,950),       // south wall solid (no south gate)
    pillars,
    tileWestMeadow: G.tileAt(300,600),        // old castle-interior spot: now open meadow/dirt (not stone 4)
    tileCourt: G.tileAt(1000,600),            // courtyard stone
    tileGateApproach: G.tileAt(1000,150),     // dirt north of gate
    spawn: { x: G.SPAWN.x, y: G.SPAWN.y },
  };
  if (JSON.stringify(R.geom.bounds) !== JSON.stringify({minX:630,maxX:1490,minY:260,maxY:940})) throw new Error('A: bounds '+JSON.stringify(R.geom.bounds));
  if (R.geom.westWallLeftOf620 !== 0) throw new Error('A: a vertical wall still sits left of x620');
  if (R.geom.gatePointCovered) throw new Error('A: north gate centre covered by a wall');
  if (!R.geom.northWallWestCovered || !R.geom.northWallEastCovered || !R.geom.westWallCovered || !R.geom.eastWallCovered || !R.geom.southWallCovered) throw new Error('A: a perimeter segment is missing');
  if (pillars.length !== 6 || pillars.some(p=>p.x<620||p.x>1500||p.y<250||p.y>950)) throw new Error('A: pillars '+JSON.stringify(pillars));
  if (R.geom.tileWestMeadow === 4) throw new Error('A: west meadow still stone');
  if (R.geom.tileCourt !== 4) throw new Error('A: courtyard not stone');
}

// ---- B. north gate is passable southbound ----
{
  stage(); await sleep(300);
  G.teleport(1000,150);
  const ok = await holdUntil(["KeyS"], ()=>G.player.y>330, 45000);
  R.gatePass = { passed: !!ok, y: Math.round(G.player.y), x: Math.round(G.player.x) };
  if (!ok) throw new Error('B: player could not pass south through the north gate, y='+G.player.y);
}

// ---- C. north wall (west segment) blocks southbound movement ----
{
  stage(); await sleep(300);
  G.teleport(720,150);
  await holdUntil(["KeyS"], ()=>G.player.y>230, 12000); // runs into the wall and settles against it
  await sleep(600);
  R.northWallBlock = { y: Math.round(G.player.y), x: Math.round(G.player.x) };
  if (G.player.y >= 250) throw new Error('C: player crossed the north wall at x720, y='+G.player.y);
}

// ---- D. west meadow is open: from the old castle spot (300,600) the player walks east until the new west wall ----
{
  stage(); await sleep(300);
  G.teleport(300,600);
  const reached = await holdUntil(["KeyD"], ()=>G.player.x>560, 45000);
  await sleep(400);
  R.westMeadow = { reachedNearWall: !!reached, x: Math.round(G.player.x), y: Math.round(G.player.y) };
  if (!reached) throw new Error('D: player could not walk east across the west meadow, x='+G.player.x);
  if (G.player.x >= 640) throw new Error('D: player crossed the west wall x620, x='+G.player.x);
}
setKeys([]);

// ---- E. Wallwarden spawns in the new SW arena inside the new bounds; confinement clamps to the new rect ----
{
  G.buildLevel(4); await sleep(300);
  G.enemies.length = 0;
  const b = G.spawnBoss(4);
  const elites = G.enemies.filter(e=>e.eliteArcher).map(e=>({x:Math.round(e.x),y:Math.round(e.y)}));
  R.boss = { pos: b?{x:Math.round(b.x),y:Math.round(b.y)}:null, elites, boundsCheck: G.castleBounds() };
  if (!b || b.x!==760 || b.y!==820) throw new Error('E: boss pos '+(b?b.x+','+b.y:'null'));
  if (elites.length !== 3) throw new Error('E: elite count '+elites.length);
  if (elites.some(e=>e.x<630||e.x>1490||e.y<260||e.y>940)) throw new Error('E: elite outside new castle '+JSON.stringify(elites));
  b.x = 300; b.y = 100; G.confineWallwarden(b);
  R.boss.clamped = { x: Math.round(b.x), y: Math.round(b.y) };
  if (b.x !== 630+b.r || b.y !== 260+b.r) throw new Error('E: clamp wrong '+b.x+','+b.y);
  G.enemies.length = 0;
}
return R;
