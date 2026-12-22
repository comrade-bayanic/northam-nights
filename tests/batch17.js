// Stuck-behind-breakable-terrain: enemy chasing player, blocked >2s by a destructible prop -> chops it down
const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
if (!G.state().started) G.startGame();
await sleep(500);

// ---- A. knight south of L3 palisade fence, player north: expect chop trigger, 3 enemy prop hits, break, then crossing ----
{
  G.buildLevel(3); G.enemies.length=0; G.corpses.length=0;
  const fence = G.props.find(p=>p.kind==="fence" && p.w>=1000 && p.alive);
  if (!fence) throw new Error('A: palisade fence not found');
  const fx = fence.x + fence.w/2, fy = fence.y;
  G.teleport(fx, fy-110); G.player.invulnT=9999; G.player.hp=G.player.maxHp; G.player.dead=false;
  const k = G.spawnEnemyNear(fx, fy+34, 'knight');
  k.atkCd=0; k.state='idle';
  const chop0 = G.soundStats().stuckChop||0, hit0 = G.soundStats().propHitEnemy||0, brk0 = G.soundStats().propBreakEnemy||0;
  const t0 = Date.now(); let tChop=null, hitsAtChop=null, maxBlockT=0, sawBlock=false;
  while (Date.now()-t0<70000){
    G.player.invulnT=9999;
    maxBlockT = Math.max(maxBlockT, k._blockT||0);
    if ((k._blockT||0)>0.05) sawBlock=true;
    if (tChop===null && (G.soundStats().stuckChop||0)>chop0){ tChop=Date.now()-t0; hitsAtChop=(G.soundStats().propHitEnemy||0)-hit0; }
    if (!fence.alive) break;
    await sleep(120);
  }
  const tBreak = Date.now()-t0;
  const hitsAfter = (G.soundStats().propHitEnemy||0)-hit0;
  const brkAfter = (G.soundStats().propBreakEnemy||0)-brk0;
  // enemy should now proceed north through the gap toward the player
  let crossed=false; const t1=Date.now();
  while (Date.now()-t1<40000){ G.player.invulnT=9999; if (k.y < fy-6){ crossed=true; break; } await sleep(150); }
  R.A = { fenceFound:true, sawBlock, maxBlockT:+maxBlockT.toFixed(2), tChopMs:tChop, hitsAtChop, hitsAfter, brkAfter, fenceAlive:fence.alive, fenceHp:fence.hp, tBreakMs:tBreak, crossed, enemyY:Math.round(k.y), fenceY:fy };
  if (tChop===null) throw new Error('A: stuckChop never fired: '+JSON.stringify(R.A));
  if (!(hitsAtChop===0)) throw new Error('A: prop damaged before/at chop trigger: '+hitsAtChop);
  if (!(hitsAfter>=3)) throw new Error('A: expected >=3 enemy prop hits (hp3 fence): '+hitsAfter);
  if (fence.alive) throw new Error('A: fence never broke: '+JSON.stringify(R.A));
  if (!(brkAfter>=1)) throw new Error('A: propBreakEnemy never fired');
  if (!crossed) throw new Error('A: enemy never crossed the broken fence line: '+JSON.stringify(R.A));
}

// ---- B. indestructible control: knight vs L4 castle wall: no chopping, ever ----
{
  G.buildLevel(4); G.enemies.length=0; G.corpses.length=0;
  const wall = G.props.find(p=>p.kind==="castleWall" && p.alive);
  if (!wall) throw new Error('B: castle wall not found');
  // west wall segment x=620 vertical: player east inside, knight west outside, same latitude
  G.teleport(320+440, 600); G.player.invulnT=9999; G.player.hp=G.player.maxHp; G.player.dead=false;
  const k = G.spawnEnemyNear(620-70, 600, 'knight');
  k.atkCd=0; k.state='idle';
  const chop0 = G.soundStats().stuckChop||0, hit0 = G.soundStats().propHitEnemy||0, wallHp0=wall.hp;
  const t0=Date.now(); let maxBlockT=0;
  while (Date.now()-t0<15000){ G.player.invulnT=9999; maxBlockT=Math.max(maxBlockT,k._blockT||0); await sleep(200); }
  R.B = { chopDelta:(G.soundStats().stuckChop||0)-chop0, hitDelta:(G.soundStats().propHitEnemy||0)-hit0, wallHp:wall.hp, wallHp0, maxBlockT:+maxBlockT.toFixed(2), enemyX:Math.round(k.x), hasChopProp:!!k._chopProp };
  if (R.B.chopDelta!==0) throw new Error('B: chopped against indestructible wall!');
  if (R.B.hitDelta!==0) throw new Error('B: damaged something against indestructible wall: '+R.B.hitDelta);
  if (wall.hp!==wallHp0) throw new Error('B: castle wall took damage');
}

// ---- C. open-field control: knight closes on player, no chop ----
{
  G.buildLevel(1); G.enemies.length=0; G.corpses.length=0;
  G.teleport(840,648); G.player.invulnT=9999; G.player.hp=G.player.maxHp; G.player.dead=false;
  const k = G.spawnEnemyNear(840-220, 648, 'knight');
  k.atkCd=999; k.state='idle'; // atkCd high so he just walks (no windup at player)
  const chop0 = G.soundStats().stuckChop||0;
  const d0 = Math.hypot(G.player.x-k.x, G.player.y-k.y);
  const t0=Date.now(); let dMin=d0;
  while (Date.now()-t0<12000){ G.player.invulnT=9999; dMin=Math.min(dMin, Math.hypot(G.player.x-k.x,G.player.y-k.y)); await sleep(200); }
  R.C = { chopDelta:(G.soundStats().stuckChop||0)-chop0, d0:Math.round(d0), dMin:Math.round(dMin) };
  if (R.C.chopDelta!==0) throw new Error('C: chopped in open field!');
  if (!(dMin < d0-60)) throw new Error('C: knight did not close distance in open field: '+JSON.stringify(R.C));
}
return R;
