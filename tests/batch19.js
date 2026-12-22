// Boss corpses commensurate with animated body size (uni factor from r×bs; wide trapezoid torso)
const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
if (!G.state().started) G.startGame();
await sleep(400);

// ---- pure factors per boss style ----
{
  const defs = {1:22, 2:22, 3:23, 4:24, 5:25};
  const wantUni = {1:1.715, 2:1.715, 3:1.975, 4:2.061, 5:2.147};
  R.styles = {};
  for (const st of [1,2,3,4,5]){
    const s = G.bossCorpseScale({boss:true, bossStyle:st, r:defs[st]});
    R.styles[st] = { uni:+s.uni.toFixed(3), torsoRxPre:+s.torsoRx.toFixed(1), torsoRyPre:+s.torsoRy.toFixed(1),
      finalRx:+(s.torsoRx*s.uni).toFixed(1), finalRy:+(s.torsoRy*s.uni).toFixed(1) };
    if (Math.abs(s.uni-wantUni[st])>0.02) throw new Error(`style ${st} uni off: ${s.uni} want ${wantUni[st]}`);
    if (!(s.torsoRy*s.uni>=24)) throw new Error(`style ${st} final torso lateral too small: ${s.torsoRy*s.uni}`);
  }
  if (!(R.styles[4].finalRy > R.styles[2].finalRy)) throw new Error('Wallwarden torso should sprawl wider laterally than Bridgewarden (style scales)');
  if (!(R.styles[1].finalRx>=26 && R.styles[1].finalRx<=34)) throw new Error('Champion final torsoRx off: '+R.styles[1].finalRx);
  R.regular = G.bossCorpseScale({boss:false, bossStyle:0, r:15});
  if (R.regular!==null) throw new Error('regular corpse must have null scale (uni=1 path)');
}

// ---- live: real boss death leaves a stored-r boss corpse; real regular death stores r15/no-scale ----
{
  G.buildLevel(1); G.enemies.length=0; G.corpses.length=0;
  G.teleport(840,300); G.player.invulnT=9999; G.player.hp=G.player.maxHp;
  const b = G.spawnEnemy({boss:true, bossStyle:1});
  b.x=840; b.y=648; b.hp=5;
  G.damageEnemy(b, 9999, 0);
  await sleep(150);
  const bc = G.corpses.find(c=>c.boss);
  const bs = bc ? G.bossCorpseScale(bc) : null;
  R.liveBoss = bc ? { r:bc.r, bossStyle:bc.bossStyle, uni:bs?+bs.uni.toFixed(3):null } : null;
  if (!bc) throw new Error('live: no boss corpse after lethal damage');
  if (bc.r!==22) throw new Error('live: boss corpse r not stored (want 22): '+bc.r);
  if (!bs || Math.abs(bs.uni-1.715)>0.02) throw new Error('live: boss corpse uni off: '+JSON.stringify(R.liveBoss));

  const k = G.spawnEnemyNear(840,500,'knight');
  G.damageEnemy(k, 9999, 0);
  await sleep(150);
  const kc = G.corpses.find(c=>!c.boss);
  R.liveRegular = kc ? { r:kc.r, boss:!!kc.boss } : null;
  if (!kc) throw new Error('live: no regular corpse');
  if (kc.r!==15) throw new Error('live: regular corpse r not 15: '+kc.r);
}
return R;
