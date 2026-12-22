// PIXEL 3x3 COMBAT test: swing damage, guard/parry, knight death -> boss after 2s, boss combat, R reset.
// Run with page_eval {path:"scratch/test-pix3-combat.js", reload:true}
const R = {};
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const key=(code,type)=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true,cancelable:true}));
const P0 = await window.__ensurePix3();
if(!P0) throw new Error("load failed");
const P = P0;
P.open(); P.setView("iso"); P.reset();
await sleep(300);

// A. swing damages knight: stage hero left of knight facing right (+x world), swing repeatedly
async function botKillKnight(maxTries){
  for(let t=0;t<maxTries;t++){
    const s=P.state();
    if(s.knight.dead) return true;
    if(s.hero.dead) return false;
    // hero just west of knight, facing +x (screen right-ish)
    P.pose("player","right", Math.max(0.35,s.knight.x-0.55), s.knight.y, 0);
    P.swing();
    await sleep(520);
  }
  return P.state().knight.dead;
}
const hpBefore=P.state().knight.hp;
P.pose("player","right", Math.max(0.35,P.state().knight.x-0.55), P.state().knight.y, 0);
P.swing(); await sleep(600);
R.swingDmg = { before:hpBefore, after:P.state().knight.hp };
if(!(R.swingDmg.after<R.swingDmg.before)) throw new Error("A: swing did not damage knight: "+JSON.stringify(R.swingDmg));

// B. parry knight: stand in front, press Space when windup remaining <=0.25; hero must not lose HP from that strike
// (do this on a fresh knight via reset, then re-stage)
P.reset(); await sleep(250);
P.pose("player","up", P.state().knight.x, P.state().knight.y+0.62, 0);
let parryOk=false, guardTried=0;
for(let i=0;i<140&&!parryOk;i++){
  const s=P.state();
  if(s.hero.dead) break;
  // keep hero glued in front of knight while it winds up
  if(s.knight.state==="windup"&&s.knight.windupRem!==null&&s.knight.windupRem<=0.24&&guardTried===0){
    const hpB=s.hero.hp;
    P.guard(); guardTried++;
    await sleep(450);
    const s2=P.state();
    R.parryTrial={hpBefore:hpB,hpAfter:s2.hero.hp,knightState:s2.knight.state,parries:s2.parries};
    if(s2.hero.hp===hpB&&(s2.knight.state==="stunned"||s2.knight.state==="recover"||s2.parries>0)) parryOk=true;
    break;
  }
  await sleep(30);
}
R.parry={ok:parryOk,tried:guardTried,...(R.parryTrial||{})};
if(!parryOk) throw new Error("B: guard/parry trial failed: "+JSON.stringify(R.parry));

// C. kill knight -> boss must appear ~2s later (not instantly)
P.reset(); await sleep(250);
const killed=await botKillKnight(24);
R.knightDead={killed, bossActiveImmediately:P.state().boss.active, bossSpawnT:P.state().bossSpawnT, heroHp:P.state().hero.hp};
if(!killed) throw new Error("C: bot could not kill knight: "+JSON.stringify(R.knightDead));
if(R.knightDead.bossActiveImmediately) throw new Error("C: boss active instantly (should delay ~2s)");
if(!(R.knightDead.bossSpawnT>0&&R.knightDead.bossSpawnT<=2.05)) throw new Error("C: boss spawn timer not ~2s: "+R.knightDead.bossSpawnT);

// D. wait for boss arrival
let bossArrived=false;
for(let i=0;i<50;i++){ if(P.state().boss.active){ bossArrived=true; break; } await sleep(120); }
R.bossArrival={arrived:bossArrived, hp:P.state().boss.hp, state:P.state().boss.state, heroDead:P.state().hero.dead};
if(!bossArrived) throw new Error("D: boss never arrived after knight death");

// E. boss engages: hero near boss, boss should chase/windup within a few seconds (hero may take a hit; top up via reset if dead is not possible mid-test -> if hero died, reset and re-stage boss via knight kill is long; instead assert boss moved toward hero)
{
  const s0=P.state();
  P.teleportHero(s0.boss.x+0.9, s0.boss.y+0.4);
  const bx0=s0.boss.x, by0=s0.boss.y;
  let engaged=false;
  for(let i=0;i<40;i++){
    const s=P.state();
    if(["chase","windup","strike"].includes(s.boss.state)){ engaged=true; break; }
    await sleep(120);
  }
  const s1=P.state();
  R.bossCombat={engaged, bossFrom:{x:bx0,y:by0}, bossTo:{x:s1.boss.x,y:s1.boss.y,state:s1.boss.state}, heroHp:s1.hero.hp};
  if(!engaged) throw new Error("E: boss never engaged: "+JSON.stringify(R.bossCombat));
}

// F. R resets the encounter
key("KeyR","keydown"); await sleep(200); key("KeyR","keyup");
const rs=P.state();
R.reset={knightHp:rs.knight.hp,knightDead:rs.knight.dead,bossActive:rs.boss.active,heroHp:rs.hero.hp};
if(!(rs.knight.hp===4&&!rs.knight.dead&&!rs.boss.active&&rs.hero.hp===5)) throw new Error("F: R did not reset encounter: "+JSON.stringify(R.reset));

return { PASS:true, ...R };
