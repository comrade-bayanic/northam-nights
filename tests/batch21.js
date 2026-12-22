// Corpse surcoats: corpseColors mirrors each foe's living palette; brightGuard/eliteArcher flags persist to corpses
const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
if (!G.state().started) G.startGame();
await sleep(400);

// ---- pure palette mapping ----
{
  const P = (c)=>{ const k=G.corpseColors(c); return k?{armor:k.armor, surcoat:k.surcoat, trim:k.trim}:null; };
  R.palettes = {
    knight: P({etype:'knight'}),
    boss1: P({boss:true, bossStyle:1, etype:'knight'}),
    boss2: P({boss:true, bossStyle:2, etype:'knight'}),
    boss3: P({boss:true, bossStyle:3, etype:'knight'}),
    boss4: P({boss:true, bossStyle:4, etype:'knight'}),
    boss5: P({boss:true, bossStyle:5, etype:'knight'}),
    heavy: P({etype:'heavy'}),
    spear: P({etype:'spear'}),
    spearGuard: P({etype:'spear', brightGuard:true}),
    archer: P({etype:'archer'}),
    archerElite: P({etype:'archer', eliteArcher:true}),
  };
  const want = {
    knight:{armor:"#6a5a9e", surcoat:"#3d2680", trim:"#ff5252"},
    boss1:{armor:"#6a5a9e", surcoat:"#c01430", trim:"#ffd23e"},
    boss2:{armor:"#5a6390", surcoat:"#2e1a5e", trim:"#67e8f9"},
    boss3:{armor:"#7a4a30", surcoat:"#6e2f16", trim:"#ff9f43"},
    boss4:{armor:"#5a6a7a", surcoat:"#2c3e50", trim:"#b8c9d9"},
    boss5:{armor:"#2b2b33", surcoat:"#23232b", trim:"#ffd23e"},
    heavy:{armor:"#5d6a76", surcoat:"#4a2430", trim:"#c96a32"},
    spear:{armor:"#8a6c38", surcoat:"#6b6428", trim:"#b8a888"},
    spearGuard:{armor:"#e8b45a", surcoat:"#b3a83e", trim:"#e6dbc0"},
    archer:{armor:"#856a3d", surcoat:"#5d7038", trim:"#c9a227"},
    archerElite:{armor:"#856a3d", surcoat:"#4a2d63", trim:"#c9a227"},
  };
  for (const k of Object.keys(want)){
    const a=R.palettes[k], w=want[k];
    if (!a || a.armor!==w.armor || a.surcoat!==w.surcoat || a.trim!==w.trim)
      throw new Error(`palette ${k} off: ${JSON.stringify(a)} want ${JSON.stringify(w)}`);
  }
}

// ---- live: flags persist from the living foe to its corpse ----
{
  G.buildLevel(1); G.enemies.length=0; G.corpses.length=0;
  G.teleport(840,300); G.player.invulnT=9999; G.player.hp=G.player.maxHp;

  const sg = G.spawnEnemyNear(700,600,'spear'); sg.brightGuard=true;
  G.damageEnemy(sg, 9999, 0);
  const sc = G.corpses.find(c=>c.etype==='spear');
  R.liveGuard = sc ? { brightGuard:!!sc.brightGuard, surcoat:G.corpseColors(sc).surcoat } : null;
  if (!sc || !sc.brightGuard) throw new Error('live: brightGuard not stored on spear corpse');
  if (G.corpseColors(sc).surcoat!=="#b3a83e") throw new Error('live: guard corpse not in bright livery');

  const ea = G.spawnEnemyNear(840,600,'archer'); ea.eliteArcher=true;
  G.damageEnemy(ea, 9999, 0);
  const ac = G.corpses.find(c=>c.etype==='archer');
  R.liveElite = ac ? { eliteArcher:!!ac.eliteArcher, surcoat:G.corpseColors(ac).surcoat } : null;
  if (!ac || !ac.eliteArcher) throw new Error('live: eliteArcher not stored on archer corpse');
  if (G.corpseColors(ac).surcoat!=="#4a2d63") throw new Error('live: elite corpse not violet');

  const b5 = G.spawnEnemy({boss:true, bossStyle:5});
  b5.x=980; b5.y=600; b5.hp=5; b5.phase2=true; // skip the phase-1 revive: a real final death leaves the corpse
  G.damageEnemy(b5, 9999, 0);
  await sleep(150);
  const bc = G.corpses.find(c=>c.boss);
  R.liveBoss5 = bc ? G.corpseColors(bc) : null;
  if (!bc || bc.bossStyle!==5) throw new Error('live: no Maelrec corpse');
  if (G.corpseColors(bc).trim!=="#ffd23e") throw new Error('live: Maelrec corpse trim not gold');
}
return R;
