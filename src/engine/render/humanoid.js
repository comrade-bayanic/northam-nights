// Parameterized pixel humanoid painter (26x28, 3/4-view like the main game
// and prototype). One painter serves heroes, enemies, NPCs and allies —
// variety comes from palette/gear options, not per-character code.
//   makeHumanoidSet({skin, cloth, clothShade, trim, hair, beard,
//                    helm:'band'|'cap'|'hood'|'none', cape:color|null,
//                    shield:bool, weapon:'sword'|'gun'|'staff'|'none'})
// Returns {down,up,right,left} each {idle:[f0,f1,f2], raise:[f0,f1,f2]}.
// 'raise' = attack-ready pose (sword up / gun aimed / staff lifted).
import { makeSprite, flipSprite } from "./sprites.js";

const INK = "#211a12";
function legs(px, frame, trouser, ts){
  const K = "#2b2013";
  if (frame === 0){ px(8,19,4,6,trouser); px(15,19,4,6,ts); px(7,25,5,2,K); px(15,25,5,2,K); px(7,27,2,1,K); }
  else if (frame === 1){ px(7,19,4,7,trouser); px(6,26,6,2,K); px(15,19,4,4,ts); px(16,23,5,2,K); px(20,24,2,1,K); }
  else { px(8,19,4,4,trouser); px(7,23,5,2,K); px(5,24,2,1,K); px(15,19,4,7,ts); px(15,26,6,2,K); }
}
function weaponFront(px, o, pose){
  const brass = o.trim, blade = "#e8eff6", bs = "#a9bccd";
  if (o.weapon === "sword"){
    if (pose === 1){ px(18,10,3,4,o.clothShade); px(20,8,3,2,o.skin); px(19,10,5,1,brass); px(21,8,2,2,blade); px(22,6,2,2,blade); px(23,4,2,2,blade); px(24,2,1,2,bs); }
    else { px(18,13,3,4,o.clothShade); px(20,17,3,2,o.skin); px(21,19,2,2,"#3a2a18"); px(20,21,5,1,brass); px(21,22,2,3,blade); px(22,25,2,2,blade); px(23,23,1,3,bs); }
  } else if (o.weapon === "gun"){
    px(18,13,4,3,o.clothShade); px(21,15,3,2,o.skin);
    px(22,14,4,2,"#23272d"); px(25,14,1,1,"#565e69");
  } else if (o.weapon === "staff"){
    px(18,13,3,4,o.clothShade); px(20,16,3,2,o.skin);
    px(22,5,2,17,"#6e5130"); px(21,3,4,3,brass); px(22,4,2,1,"#bfe3ff");
  }
}
function weaponSide(px, o, pose){
  const brass = o.trim, blade = "#e8eff6", bs = "#a9bccd";
  if (o.weapon === "sword"){
    if (pose === 1){ px(15,11,4,3,o.cloth); px(9,9,3,2,o.skin); px(8,10,5,1,brass); px(6,8,2,2,blade); px(4,6,2,2,blade); px(3,4,1,2,bs); }
    else { px(14,16,4,3,o.cloth); px(17,19,3,2,o.skin); px(20,21,2,2,"#3a2a18"); px(19,23,4,1,brass); px(20,24,2,2,blade); px(21,26,2,2,blade); px(22,27,1,1,bs); }
  } else if (o.weapon === "gun"){
    px(15,13,5,3,o.cloth); px(19,14,3,2,o.skin);
    px(21,13,5,2,"#23272d"); px(25,13,1,1,"#565e69"); px(22,15,2,1,"#3a2a18");
  } else if (o.weapon === "staff"){
    px(14,16,4,3,o.cloth); px(17,19,3,2,o.skin);
    px(21,6,2,19,"#6e5130"); px(20,4,4,3,brass); px(21,5,2,1,"#bfe3ff");
  }
}
function headFront(px, o, frame, back){
  const skin = o.skin, ss = o.skinShade, hair = o.hair || "#5a4632";
  px(12,9,3,2,ss);
  px(10,2,7,1,skin); px(8,3,11,1,skin); px(8,4,11,5, back ? ss : skin);
  px(7,6,1,2,skin); px(19,6,1,2,skin);
  if (o.helm === "band"){ px(9,3,9,1,o.trim); px(7,4,13,2,o.trim); px(20,4,2,3,o.cloth); if (frame===2){ px(21,7,2,2,o.clothShade); } }
  else if (o.helm === "cap"){ px(8,2,11,3,o.cloth); px(7,5,13,1,o.clothShade); }
  else if (o.helm === "hood"){ px(7,2,13,4,o.cloth); px(6,4,2,6,o.cloth); px(19,4,2,6,o.clothShade); px(8,5,11,1,o.clothShade); }
  else { px(9,2,9,2,hair); px(7,4,3,3,hair); px(17,4,3,3,hair); }
  if (!back){
    if (o.beard){ px(8,7,2,2,hair); px(17,7,2,2,hair); px(9,8,9,2,hair); px(10,10,7,1,hair); }
    px(10,6,1,1,INK); px(16,6,1,1,INK);
  }
}
function front(px, frame, pose, o){
  legs(px, frame, o.clothShade, INK);
  if (o.cape){ px(5,11,3,13,o.cape); px(19,11,3,13,o.cape); }
  px(5,12,3,4,o.clothShade); // shield arm sleeve
  px(7,10,13,10,INK); px(8,11,11,8,o.cloth); px(17,11,2,8,o.clothShade);
  px(7,11,3,7,o.clothShade); px(17,11,3,7,o.clothShade);
  px(12,13,1,1,INK); px(12,15,1,1,INK); px(12,13,1,1,o.trim);
  px(5,10,4,2,o.clothShade); px(18,10,4,2,o.clothShade);
  px(7,18,13,3,"#3a2a18"); px(12,18,3,2,o.trim);
  if (o.shield){ px(2,13,4,1,"#b9c1cc"); px(1,14,6,3,"#b9c1cc"); px(2,17,4,1,"#828c99"); px(6,14,1,3,"#828c99"); px(3,15,2,2,o.trim); }
  weaponFront(px, o, pose);
  headFront(px, o, frame, false);
}
function back(px, frame, pose, o){
  legs(px, frame, o.clothShade, INK);
  px(5,12,3,4,o.clothShade);
  px(7,10,13,10,INK); px(8,11,11,8,o.clothShade); px(8,11,3,8,o.cloth);
  if (o.cape){ px(8,11,11,11,o.cape); px(13,12,2,10,o.cape); }
  px(10,13,1,1,INK); px(11,14,1,1,INK); px(12,15,1,1,INK); px(13,16,1,1,INK);
  px(5,10,4,2,o.clothShade); px(18,10,4,2,o.clothShade);
  px(7,18,13,3,"#3a2a18"); px(12,18,3,2,o.trim);
  if (o.cape){ px(10,11,7,1,o.trim); }
  if (o.shield){ px(2,14,3,4,"#b9c1cc"); px(2,14,1,4,"#828c99"); px(3,15,1,2,o.trim); }
  weaponFront(px, o, pose);
  headFront(px, o, frame, true);
}
function side(px, frame, pose, o){ // facing right
  if (frame === 0){ px(10,19,3,6,o.clothShade); px(14,19,3,6,INK); px(9,25,5,2,"#2b2013"); px(14,25,5,2,"#2b2013"); }
  else if (frame === 1){ px(13,19,3,5,o.clothShade); px(16,24,5,2,"#2b2013"); px(8,19,3,6,INK); px(5,25,5,2,"#2b2013"); }
  else { px(9,19,3,6,o.clothShade); px(8,24,5,2,"#2b2013"); px(13,19,3,5,INK); px(14,24,5,2,"#2b2013"); }
  if (o.cape){ px(6,12,3,12,o.cape); }
  px(7,13,3,4,o.clothShade);
  px(8,10,9,10,INK); px(9,11,7,8,o.cloth); px(9,11,2,8,o.clothShade); px(14,11,2,8,o.clothShade);
  px(8,18,9,3,"#3a2a18"); px(11,18,3,2,o.trim);
  px(9,10,7,2,o.clothShade); px(10,12,6,2,o.clothShade);
  if (o.shield){ px(16,12,4,2,o.clothShade); px(19,13,5,1,"#b9c1cc"); px(18,14,7,3,"#b9c1cc"); px(19,17,5,1,"#828c99"); px(20,15,2,2,o.trim); }
  weaponSide(px, o, pose);
  // head profile
  px(11,2,6,2,o.skin); px(10,4,7,5,o.skin); px(16,6,2,2,o.skin);
  if (o.beard){ px(15,8,3,3,o.hair || "#5a4632"); }
  px(8,7,2,2,o.skinShade);
  px(14,5,1,2,INK);
  if (o.helm === "band"){ px(10,3,8,2,o.trim); }
  else if (o.helm === "cap"){ px(10,2,8,3,o.cloth); }
  else if (o.helm === "hood"){ px(9,2,9,4,o.cloth); px(8,4,2,5,o.cloth); }
  else { px(10,2,8,2,o.hair || "#5a4632"); }
}
export function makeHumanoidSet(opts = {}){
  const o = Object.assign({
    skin:"#eec39a", skinShade:"#cf9a68", cloth:"#c9a227", clothShade:"#97751a",
    trim:"#e3b94e", hair:"#6b4a2b", beard:true, helm:"band",
    cape:null, shield:true, weapon:"sword",
  }, opts);
  function bake(fn){
    const idle = [0,1,2].map(f => makeSprite(26, 28, (px) => fn(px, f, 0, o)));
    const raise = (o.weapon === "none") ? idle : [0,1,2].map(f => makeSprite(26, 28, (px) => fn(px, f, 1, o)));
    return { idle, raise };
  }
  const F = bake(front), B = bake(back), R = bake(side);
  const flipDir = (d) => ({ idle: d.idle.map(flipSprite), raise: d.raise.map(flipSprite) });
  return { down: F, up: B, right: R, left: flipDir(R) };
}
// Pick the sheet for an actor: set[face][pose][frame].
export function humanoidSprite(set, actor){
  const poseSet = set[actor.face || "down"];
  let pose = "idle";
  if (actor.swingT > 0) pose = "raise";
  else if (actor.meta && actor.meta.aiming) pose = "raise";
  const sheet = poseSet[pose] || poseSet.idle;
  let idx = 0;
  if (actor.moving) idx = (Math.floor((actor.animT || 0) * 7) % 2 === 0) ? 1 : 2;
  return sheet[Math.min(idx, sheet.length - 1)];
}
