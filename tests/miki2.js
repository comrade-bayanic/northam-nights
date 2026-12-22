const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
if (!G.state().started) G.startGame();
await sleep(300);
G.enemies.length = 0; G.setChain(0,0);
G.player.hp = G.state().maxHp; G.player.invulnT = 0;
G.teleport(840,648); await sleep(300);
const sp = G.spawnEnemyNear(840+150,648,'spear');
await sleep(700); // let AI face + approach the player
R.preMoveA = sp.moveA; R.preDist = Math.round(Math.hypot(sp.x-840, sp.y-648));
sp.state='stunned'; sp.stunT=9; sp.hp=sp.maxHp=4;
G.damageEnemy(sp,2,0);
R.start = G.execution();
let pinShot=false, stabShot=false;
const cv = document.getElementById('game');
for(let i=0;i<100;i++){
  const ex = G.execution(); if(!ex) break;
  if(!pinShot && ex.t>=0.62 && ex.t<=0.85){ window.__mikiPinShot = cv.toDataURL('image/png'); pinShot=true; }
  if(!stabShot && ex.t>=1.08 && ex.t<=1.22){ window.__mikiStabShot = cv.toDataURL('image/png'); stabShot=true; }
  await sleep(40);
}
for(let i=0;i<40 && G.execution();i++) await sleep(100);
R.pinShot=pinShot; R.stabShot=stabShot;
R.corpseMiki = G.corpses.some(c=>c.miki);
R.chainAfter = G.chainState().chain;
return R;
