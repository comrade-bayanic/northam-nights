const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
async function poll(fn,timeout,label){ const t0=Date.now(); while(Date.now()-t0<timeout){ const v=fn(); if(v) return v; await sleep(100);} throw new Error('TIMEOUT '+label); }

// ---- A. iso demos fully removed from the shipped page ----
{
  R.iso = {
    iso: typeof window.__iso, iso1: typeof window.__iso1, loader: typeof window.__ensureIsoDemo,
    btnProto: document.getElementById('isoProtoBtn'), btn1: document.getElementById('iso1Btn'),
    ovProto: document.getElementById('isoOverlay'), ov1: document.getElementById('iso1Overlay'),
    cvProto: document.getElementById('isoCanvas'), cv1: document.getElementById('iso1Canvas'),
  };
  if (R.iso.iso !== 'undefined' || R.iso.iso1 !== 'undefined' || R.iso.loader !== 'undefined') throw new Error('A: iso globals still present');
  if (R.iso.btnProto || R.iso.btn1 || R.iso.ovProto || R.iso.ov1 || R.iso.cvProto || R.iso.cv1) throw new Error('A: iso DOM still present');
}
if (!G.state().started) G.startGame();
await sleep(400);

// ---- B. execution shockwave = forced BACKSTEP (gradual, same distance, facing kept, emoji kept) ----
async function backstepTrial(label, makeBystander, expectForce){
  G.buildLevel(1); await sleep(350);
  G.enemies.length = 0;
  G.teleport(840,648); G.player.facing = 0; G.player.invulnT = 999; G.player.vx=0; G.player.vy=0;
  const victim = G.spawnEnemyNear(880,648,'knight');
  victim.hp=1; victim.state='stunned'; victim.stunT=9; victim.atkCd=999;
  const bys = makeBystander();
  bys.state='windup'; bys.windupT=9; bys.atkCd=999; bys.steerVx=0; bys.steerVy=0;
  const faceBefore = Math.atan2(648-bys.y, 840-bys.x);
  bys.moveA = faceBefore;
  const cx = 880, cy = 648; // shockwave center (victim spot)
  const d0 = Math.hypot(bys.x-cx, bys.y-cy);
  G.swing(0);
  const samples = []; let sawIcon=false, sawRecover=false;
  const t0 = Date.now();
  while(Date.now()-t0 < 45000){
    const ex = G.execution();
    if ((bys.shockIconT||0)>0) sawIcon = true;
    if (bys.state==='recover') sawRecover = true;
    samples.push({ d: Math.hypot(bys.x-cx, bys.y-cy), remain: bys._bsRemain||0 });
    if (!ex && sawIcon && Date.now()-t0>1500) break;
    await sleep(20);
  }
  const maxD = Math.max(...samples.map(s=>s.d));
  const total = maxD - d0;
  let maxJump = 0;
  for (let i=1;i<samples.length;i++) maxJump = Math.max(maxJump, samples[i].d - samples[i-1].d);
  const movingSamples = samples.filter(s=>s.remain>0).length;
  const faceAfter = bys.moveA;
  let dang = Math.abs(faceAfter-faceBefore); while(dang>Math.PI) dang = Math.abs(dang-2*Math.PI);
  const out = { label, d0:+d0.toFixed(1), expectForce:+expectForce.toFixed(1), total:+total.toFixed(1), maxJump:+maxJump.toFixed(1),
    movingSamples, sawIcon, sawRecover, dang:+dang.toFixed(2), victimDead:!!victim.dead };
  if (!out.victimDead) throw new Error(label+': victim not executed');
  if (!sawIcon) throw new Error(label+': scared emoji timer gone');
  if (!sawRecover) throw new Error(label+': windup was not cancelled to recover');
  if (Math.abs(total-expectForce) > Math.max(16, expectForce*0.45)) throw new Error(label+': backstep distance '+total+' vs expected ~'+expectForce);
  if (movingSamples < 3) throw new Error(label+': backstep not gradual (movingSamples='+movingSamples+') — knockback teleport?');
  if (total>1 && maxJump > total*0.7) throw new Error(label+': displacement arrived in one jump (knockback-like)');
  if (dang > 0.9) throw new Error(label+': facing swung during backstep (dang '+dang+')');
  return out;
}
{
  // bystander 120px from victim: fall=0.25 -> force = 34+62*0.25 = 49.5px (regular), boss x0.35 = 17.3px
  R.backstepKnight = await backstepTrial('knight', ()=>G.spawnEnemyNear(880,528,'knight'), 49.5);
  R.backstepBoss = await backstepTrial('boss', ()=>{ const b=G.spawnEnemy({boss:true,bossStyle:1}); b.x=880; b.y=528; b.rollCdT=999; return b; }, 17.3);
}

// ---- C. roll-through still shocks WITHOUT icon/backstep (unchanged) ----
{
  G.buildLevel(1); await sleep(350);
  G.enemies.length = 0;
  G.teleport(840,648); G.player.facing = 0; G.player.vx=0; G.player.vy=0; G.player.invulnT = 999;
  const k = G.spawnEnemyNear(912,648,'knight');
  k.state='windup'; k.windupT=9; k.atkCd=999; k.steerVx=0; k.steerVy=0;
  if (G.rollState().rollCdT>0) await poll(()=>G.rollState().rollCdT<=0, 15000, 'roll ready C');
  G.tryRoll();
  let sawShock=false, sawIcon=false, sawBs=false;
  const t0=Date.now();
  while(Date.now()-t0<9000){
    if ((k.shockT||0)>0) sawShock=true;
    if ((k.shockIconT||0)>0) sawIcon=true;
    if ((k._bsRemain||0)>0) sawBs=true;
    if (sawShock && Date.now()-t0>2500) break;
    await sleep(30);
  }
  R.rollUnchanged = { sawShock, sawIcon, sawBackstep:sawBs };
  if (!sawShock) throw new Error('C: roll-through shock gone');
  if (sawIcon || sawBs) throw new Error('C: roll-through gained emoji/backstep');
}
return R;
