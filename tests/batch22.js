// Mobile zoom-out (30% more visible world on coarse pointers); touch icons REVERTED to original sizes per user (supersedes the 0.7x shrink)
const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
const near = (a,b,tol)=>Math.abs(a-b)<=tol;
if (!G.state().started) G.startGame();
await sleep(400);

// A. view math: default follows the coarse rule; override forces the mobile zoom anywhere
{
  const d = G.viewState();
  const expectZoom = d.coarse ? 1/1.3 : 1;
  R.default = d;
  if (!near(d.zoom, expectZoom, 0.002)) throw new Error('A: default zoom wrong '+JSON.stringify(d));
  if (!near(d.worldW/d.viewW, 1.3, 0.02) && d.coarse) throw new Error('A: coarse worldW not viewW*1.3');
  if (!d.coarse && !near(d.worldW, d.viewW, 2)) throw new Error('A: desktop worldW should equal viewW');
  const ov = G.setZoomOverride(1/1.3);
  R.override = ov;
  if (!near(ov.worldW/ov.viewW, 1.3, 0.01) || !near(ov.worldH/ov.viewH, 1.3, 0.01)) throw new Error('A: override extent not 1.3x '+JSON.stringify(ov));
  if (!near(ov.zoom, 0.7692, 0.001)) throw new Error('A: override zoom wrong '+ov.zoom);
}

// B. shipped coarse-pointer CSS: touch controls at ORIGINAL sizes (user reverted the 0.7x shrink; zoom-out kept)
{
  const findRule = (mediaSub, sel)=>{
    for (const sh of document.styleSheets){
      let rules; try{ rules = sh.cssRules; }catch(e){ continue; }
      for (const r of rules){
        if (r.conditionText && r.conditionText.includes(mediaSub)){
          for (const ir of r.cssRules) if (ir.selectorText === sel) return ir.style;
        }
      }
    }
    return null;
  };
  const sz = (sel)=>{ const s = findRule("pointer: coarse", sel); if (!s) throw new Error('B: no coarse rule for '+sel); return {w:parseFloat(s.width), h:parseFloat(s.height), right:parseFloat(s.right), bottom:parseFloat(s.bottom)}; };
  R.css = { joyBase:sz("#joyBase"), joyKnob:sz("#joyKnob"), atk:sz("#atkBtn"), parry:sz("#parryBtn"), roll:sz("#rollBtn"), axe:sz("#axeBtn"), music:sz("#musicBtn") };
  const orig = { joyBase:120, joyKnob:52, atk:92, parry:88, roll:76, axe:76 };
  for (const k of Object.keys(orig)){
    if (R.css[k].w !== orig[k]) throw new Error('B: '+k+' width '+R.css[k].w+' !== original '+orig[k]);
  }
  if (R.css.parry.h!==62 || R.css.atk.h!==92 || R.css.joyBase.h!==120) throw new Error('B: heights not original '+JSON.stringify(R.css));
  // cluster x-order (from right edge): axe leftmost, then roll, then atk; parry stacked above atk
  const left = (b)=>b.right+b.w;
  if (!(left(R.css.axe) > left(R.css.roll) && left(R.css.roll) > left(R.css.atk))) throw new Error('B: touch cluster x-overlap '+JSON.stringify(R.css));
  if (!(R.css.parry.bottom >= R.css.atk.bottom+R.css.atk.h)) throw new Error('B: parry overlaps atk vertically');
  // NOTE: original layout has known minor grazes (coarse musicBtn shares PARRY's band on wide coarse screens; small-screen corner music grazes ATK's corner) — pre-existing, user chose the original layout.
}

// C. gameplay renders at the override zoom: full-view crop, enemy reaches windup on screen
{
  G.buildLevel(1); G.enemies.length = 0; G.corpses.length = 0;
  G.teleport(840,648); G.player.facing = 0; G.player.vx=0; G.player.vy=0; G.player.invulnT=9999; G.player.hp=G.player.maxHp;
  await sleep(350);
  const k = G.spawnEnemyNear(898,648,'knight');
  if (!k) throw new Error('C: knight spawn failed');
  const t0 = Date.now(); let windup = false;
  while (Date.now()-t0 < 25000){ if (k.state==='windup' || k.state==='strike'){ windup = true; break; } await sleep(80); }
  R.gameplay = { windupSeen: windup, view: G.viewState(), crop: G.viewState().crop };
  if (!windup) throw new Error('C: knight never wound up at mobile zoom');
  const c = R.gameplay.crop;
  if (!c || c.x!==0 || c.y!==0 || !near(c.w, R.gameplay.view.viewW, 2) || !near(c.h, R.gameplay.view.viewH, 2)) throw new Error('C: crop should be full view '+JSON.stringify(c));
}

// D. boss-execution cinematic still works under the zoom-out (crop stays clamped on-screen)
{
  G.buildLevel(1); G.enemies.length = 0; G.corpses.length = 0;
  G.teleport(840,648); G.player.facing = 0; G.player.vx=0; G.player.vy=0; G.player.invulnT=9999; G.player.hp=G.player.maxHp;
  await sleep(350);
  const b = G.spawnEnemy({boss:true,bossStyle:1});
  b.x=912; b.y=648; b.moveA=Math.PI; b.speed=0; b.atkCd=999; b.rollCdT=999;
  b.hp=4; b.state='stunned'; b.stunT=60;
  const t0 = Date.now();
  while (Date.now()-t0 < 30000 && !G.execution()){ if (G.state().swingCd<=0) G.swing(0); await sleep(100); }
  if (!G.execution()) throw new Error('D: boss execution never started');
  let execCrop = null, sawExec = false, maxScale = 1;
  const t1 = Date.now();
  while (Date.now()-t1 < 60000){
    const c = G.bossCineState(), v = G.viewState();
    if (c.active) maxScale = Math.max(maxScale, c.scale);
    if (c.phase==='exec' && v.crop){ sawExec = true; execCrop = v.crop; break; }
    if (!c.active) break;
    await sleep(60);
  }
  R.bossCine = { sawExec, maxScale:+maxScale.toFixed(2), execCrop, view:{viewW:G.viewState().viewW, viewH:G.viewState().viewH} };
  if (!sawExec) throw new Error('D: cine exec phase never seen');
  const v = R.bossCine.view;
  if (!(execCrop.w <= v.viewW*0.62 && execCrop.w >= v.viewW*0.5)) throw new Error('D: exec crop width not ~view/1.75 '+JSON.stringify(execCrop));
  if (!(execCrop.x >= -1 && execCrop.x+execCrop.w <= v.viewW+1 && execCrop.y >= -1 && execCrop.y+execCrop.h <= v.viewH+1)) throw new Error('D: exec crop off-screen '+JSON.stringify(execCrop));
  // let the cinematic finish, confirm framing restored
  const t2 = Date.now();
  while (Date.now()-t2 < 60000){ if (!G.bossCineState().active && !G.execution()) break; await sleep(100); }
  await sleep(500);
  R.bossCine.afterCrop = G.viewState().crop;
  R.bossCine.bossDead = !!b.dead;
  if (!R.bossCine.bossDead) throw new Error('D: boss did not die');
  if (!near(R.bossCine.afterCrop.w, v.viewW, 2)) throw new Error('D: crop not restored after cine '+JSON.stringify(R.bossCine.afterCrop));
}

G.setZoomOverride(null);
R.restored = G.viewState();
return R;
