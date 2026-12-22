// Four fixes: (1) heal/maxhp drops persist until retrieved, (2) brazier + rock destructible,
// (3) knockback/pushes slide along walls instead of tunneling through thin pit walls,
// (4) detour pathfinding engages after 3s stuck on indestructible cover (house trigger + L4 corner organic).
const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const nextFrame = ()=>new Promise(r=>requestAnimationFrame(r));
const R = { pass: true };
function chk(name, cond, extra){ R[name] = cond; if(!cond){ R.pass = false; if(extra!==undefined) R[name+"_x"] = extra; } }
window.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
document.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
if (!G.state().started) G.startGame();
await sleep(500);
async function waitSwingReady(){ for (let i=0;i<200;i++){ const s=G.state(); if (s.swingCd<=0.01 && s.swingT<=0) return; await sleep(70); } }
function smashProp(p, dx, maxSwings){
  return (async ()=>{
    let swings = 0;
    while (p.alive && swings < maxSwings){
      await waitSwingReady();
      G.teleport(p.x+dx, p.y); G.player.facing = 0; G.player.invulnT = 999;
      G.swing(0); swings++;
      await sleep(450);
    }
    return swings;
  })();
}

// ---- Part 1: pickups persist ----
{
  G.enemies.length = 0; G.drops.length = 0;
  const st = G.state();
  G.drops.push({kind:"heal", x:st.px+300, y:st.py, life:0.05, maxLife:25});
  G.drops.push({kind:"maxhp", x:st.px+340, y:st.py, life:0.05, maxLife:25});
  G.drops.push({kind:"junk", x:st.px+380, y:st.py, life:0.05, maxLife:25});
  await sleep(2500);
  chk('healPersists', G.drops.some(d=>d.kind==="heal"), G.drops.map(d=>d.kind).join(","));
  chk('maxhpPersists', G.drops.some(d=>d.kind==="maxhp"), G.drops.map(d=>d.kind).join(","));
  chk('junkExpires', !G.drops.some(d=>d.kind==="junk"), G.drops.map(d=>d.kind).join(","));
  G.drops.length = 0;
}

// ---- Part 2a: pit brazier destructible (L6) ----
{
  G.buildLevel(6); await sleep(400);
  G.enemies.length = 0;
  const p = G.props.find(q=>q.kind==="campfire" && q.brazier && q.alive);
  chk('brazierFound', !!p && p.maxHp===4, p && p.maxHp);
  if (p){
    const sw = await smashProp(p, -48, 10);
    chk('brazierBreaks', !p.alive && p.col && p.col.dead===true, {swings:sw, hp:p.hp});
  }
}

// ---- Part 2b: rock destructible (L1) ----
{
  G.buildLevel(1); await sleep(400);
  G.enemies.length = 0;
  const p = G.props.find(q=>q.kind==="rock" && q.alive);
  chk('rockFound', !!p && p.maxHp===5 && !!p.col, p && p.maxHp);
  if (p){
    const sw = await smashProp(p, -52, 14);
    chk('rockBreaks', !p.alive && p.col && p.col.dead===true, {swings:sw, hp:p.hp});
  }
}

// ---- Part 3: no tunneling through pit walls (slide instead) ----
{
  G.buildLevel(6); await sleep(400);
  G.enemies.length = 0;
  G.teleport(840, 990); G.player.vx = 0; G.player.vy = 0; G.player.invulnT = 999;
  G.pushAway(G.player, Math.PI/2, 96); // due south into the 20px-thick south wall (rect y1030..1050)
  const y1 = G.player.y;
  chk('pushAwayNoTunnel', y1 > 900 && y1 <= 1018, y1);
  G.teleport(840, 990);
  G.moveCircle(G.player, 70, 110); // diagonal SE: slides east along the wall
  chk('moveCircleSlides', G.player.y <= 1018 && G.player.x > 870, {x:Math.round(G.player.x), y:Math.round(G.player.y)});
  G.teleport(840, 990);
  G.pushAway(G.player, Math.PI/4, 120);
  chk('pushAwayDiagSlides', G.player.y <= 1018 && G.player.x > 880, {x:Math.round(G.player.x), y:Math.round(G.player.y)});
}

// ---- Part 4a: detour trigger vs house (deterministic stuck state) ----
{
  G.buildLevel(1); await sleep(400);
  G.enemies.length = 0;
  const house = G.props.find(q=>q.kind==="house" && q.col && q.col.rect && q.col.w>=120);
  chk('houseFound', !!house, house && house.col && house.col.w);
  if (house){
    const cx = house.col.x, cy = house.col.y + house.col.h/2;
    const e = G.spawnEnemyNear(cx-33, cy, 'knight');
    e.x = cx-33; e.y = cy; e.hp = e.maxHp = 999; e.atkCd = 999; e.chase = 500;
    e.moveA = 0; e.wanderA = 0; e.wanderT = 99; e.homeX = e.x; e.homeY = e.y;
    e.steerVx = 0; e.steerVy = 0; e._detour = null; e._detourCdT = 0; e._chopProp = null;
    e._stkX = e.x; e._stkY = e.y; e._stuckT = 3.05; // pre-aged stuck timer: next frames must engage the detour
    G.teleport(cx + house.col.w + 33, cy);
    G.player.invulnT = 999;
    let detourSeen = null, frames = 0;
    while (frames++ < 400 && !detourSeen){
      await nextFrame();
      if (e._detour) detourSeen = { frame: frames, x: e._detour.x, y: e._detour.y, kx: e.x, ky: e.y };
    }
    chk('detourEngagesHouse', !!detourSeen, detourSeen);
    if (detourSeen){
      chk('detourWaypointSideways', Math.abs(detourSeen.y - detourSeen.ky) > 30, detourSeen);
      const sx = e.x, sy = e.y;
      for (let i=0;i<90;i++) await nextFrame();
      chk('detourMovesFoe', Math.hypot(e.x-sx, e.y-sy) > 12, {from:[Math.round(sx),Math.round(sy)], to:[Math.round(e.x),Math.round(e.y)]});
    }
  }
}

// ---- Part 4b: detour gating — fresh stuck timer does NOT engage early; cooldown blocks re-trigger ----
{
  G.buildLevel(1); await sleep(400);
  G.enemies.length = 0;
  const house = G.props.find(q=>q.kind==="house" && q.col && q.col.rect && q.col.w>=120);
  const cx = house.col.x, cy = house.col.y + house.col.h/2;
  function stageKnight(stuckT, cdT){
    G.enemies.length = 0;
    const e = G.spawnEnemyNear(cx-33, cy, 'knight');
    e.x = cx-33; e.y = cy; e.hp = e.maxHp = 999; e.atkCd = 999; e.chase = 500;
    e.moveA = 0; e.wanderA = 0; e.wanderT = 99; e.homeX = e.x; e.homeY = e.y;
    e.steerVx = 0; e.steerVy = 0; e._detour = null; e._detourCdT = cdT; e._chopProp = null;
    e._stkX = e.x; e._stkY = e.y; e._stuckT = stuckT;
    G.teleport(cx + house.col.w + 33, cy);
    G.player.invulnT = 999;
    return e;
  }
  let e = stageKnight(0, 0); // fresh: whisker routing handles it, detour must NOT engage before 3s stuck
  const sx0 = e.x, sy0 = e.y;
  for (let i=0;i<90;i++) await nextFrame();
  chk('detourNotEarly', !e._detour, e._detour);
  chk('freshKnightChases', Math.hypot(e.x-sx0, e.y-sy0) > 8, {from:[Math.round(sx0),Math.round(sy0)], to:[Math.round(e.x),Math.round(e.y)]});
  e = stageKnight(3.05, 5); // stuck 3s but cooldown running: detour must NOT engage
  for (let i=0;i<90;i++) await nextFrame();
  chk('detourCooldownGates', !e._detour, e._detour);
}

G.enemies.length = 0;
return R;
