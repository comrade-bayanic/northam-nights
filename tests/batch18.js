// Spearman execution: twice as bloody + corpse flies 30% slower (743ms) + spins 20% faster (7.2π total)
const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
if (!G.state().started) G.startGame();
await sleep(400);

// ---- pure pose math ----
{
  const sf = {ang:0, spin:1, dist:170};
  const end = G.spearSpinPose(sf, 99999);
  const at520 = G.spearSpinPose(sf, 520); // old flight duration
  const at743 = G.spearSpinPose(sf, 743);
  const at742 = G.spearSpinPose(sf, 742);
  const neg = G.spearSpinPose({ang:0, spin:-1, dist:170}, 99999);
  const flyRatio = (170/743)/(170/520); // average flight speed vs old
  const spinRatio = (end.rot/743)/((4.2*Math.PI)/520); // angular speed vs old
  R.pose = { endP:end.p, endDx:Math.round(end.dx), endRot:+end.rot.toFixed(2), turns:+(end.rot/(2*Math.PI)).toFixed(2),
    pAt520:+at520.p.toFixed(3), pAt742:+at742.p.toFixed(4), pAt743:at743.p, negRot:+neg.rot.toFixed(2),
    flyRatio:+flyRatio.toFixed(3), spinRatio:+spinRatio.toFixed(3) };
  if (!(end.p===1 && Math.round(end.dx)===170)) throw new Error('pose end wrong: '+JSON.stringify(R.pose));
  if (!(Math.abs(end.rot-7.2*Math.PI)<0.05)) throw new Error('pose total spin not 7.2π: '+end.rot);
  if (!(at743.p===1 && at742.p<1)) throw new Error('pose duration not 743ms: '+JSON.stringify(R.pose));
  if (!(Math.abs(at520.p-0.70)<0.01)) throw new Error('pose at old 520ms should be ~0.70 (30% slower flight): '+at520.p);
  if (!(Math.abs(flyRatio-0.70)<0.01)) throw new Error('fly speed ratio off: '+flyRatio);
  if (!(Math.abs(spinRatio-1.20)<0.01)) throw new Error('spin rate ratio off (want 1.20x): '+spinRatio);
  if (!(Math.abs(neg.rot+7.2*Math.PI)<0.05)) throw new Error('negative spin mirror wrong: '+neg.rot);
}

// ---- spiral blood count + shape preserved ----
{
  const n0 = G.particles.length;
  G.spawnSpiralBlood(500, 500, 0.7, 1);
  const added = G.particles.slice(n0);
  let maxR = 0; for (const p of added) maxR = Math.max(maxR, Math.hypot(p.x-500, p.y-500));
  const n1 = G.particles.length;
  G.spawnSpiralBlood(500, 500, 0.7, -1);
  R.spiral = { count1:added.length, maxR:+maxR.toFixed(1), count2:G.particles.length-n1 };
  if (!(added.length===52)) throw new Error('spiral count not 52 (twice 26): '+added.length);
  if (!(G.particles.length-n1===52)) throw new Error('spiral count2 not 52');
  if (!(maxR<62)) throw new Error('spiral arm grew beyond old shape: maxR='+maxR);
}

// ---- live execution: blood census + second stain + corpse launch ----
{
  G.buildLevel(1); G.enemies.length = 0; G.corpses.length = 0;
  G.teleport(840,648); G.player.facing = 0; G.player.vx=0; G.player.vy=0; G.player.invulnT=9999; G.player.hp=G.player.maxHp;
  await sleep(300);
  const stains0 = G.bloodStains.length;
  const h = G.spawnEnemyNear(912,648,'spear');
  h.hp=1; h.state='stunned'; h.stunT=60; h.atkCd=999; h.speed=0; h.moveA=Math.PI;
  const t0=Date.now();
  while (Date.now()-t0<30000 && !G.execution()){ if (G.state().swingCd<=0) G.swing(0); await sleep(100); }
  if (!G.execution()) throw new Error('live: spear execution never started');
  let peak = G.particles.length, deadSeen=false, stainsAtKill=null;
  const t1=Date.now();
  while (Date.now()-t1<45000){
    const ex = G.execution();
    peak = Math.max(peak, G.particles.length);
    if (h.dead && !deadSeen){ deadSeen=true; stainsAtKill = G.bloodStains.length - stains0; }
    if (!ex) break;
    await sleep(30);
  }
  await sleep(600);
  const c = G.corpses.find(x=>x.miki&&x.spinFly);
  R.live = { peakParticles:peak, stainsAtKill, stainsTotal:G.bloodStains.length-stains0, corpse:!!c, dist:c?Math.round(c.spinFly.dist):null };
  if (!deadSeen) throw new Error('live: spear never died in execution');
  if (!(peak>=240)) throw new Error('live: blood census low (want >=240 peak particles, old mix ~150): '+peak);
  if (!(stainsAtKill>=2)) throw new Error('live: expected 2 blood stains from spear kill (base + launch-line): '+stainsAtKill);
  if (!c) throw new Error('live: no spin-fly corpse');
  if (!(c.spinFly.dist>=145)) throw new Error('live: spin dist small '+c.spinFly.dist);
}
return R;
