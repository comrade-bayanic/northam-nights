// ============================================================
// PIXEL 3x3 PROTOTYPE — true pixel sprites, NO PIX buffer filter.
// Iso 3x3 stone room (like the old iso prototype) with a full
// mini combat encounter: pixel-sprite mercenary vs a knight
// (shield-bash), then the Champion boss spawns 2s after the
// knight falls. Pixel-art shadows, swing poses + pixel slash,
// telegraph rings, guard/parry, roll, executions/clashes.
// Press T (or the VIEW button) for a top-down room instead.
// Sprites are drawn pixel-block by pixel-block onto offscreen
// canvases at load, then blitted at integer scale (x3) with
// smoothing off. Self-contained; only active while open.
// Debug: window.__pix3 {open,close,isOpen,state,toggleView,setView,swing,guard,roll,reset,teleportHero,pose}
// ============================================================
(function(){
"use strict";
const cv = document.getElementById("pix3Canvas");
const overlay = document.getElementById("pix3Overlay");
if (!cv || !overlay) return;
const ctx = cv.getContext("2d");
ctx.imageSmoothingEnabled = false;
const W = 960, H = 620, S = 3; // canvas + sprite integer scale
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const lerp = (a,b,t)=>a+(b-a)*t;
const dist2 = (ax,ay,bx,by)=>{ const dx=ax-bx, dy=ay-by; return Math.hypot(dx,dy); };

// ---------------- sprite authoring (pixel blocks) ----------------
function makeSprite(w,h,draw){
  const c=document.createElement("canvas"); c.width=w; c.height=h;
  const g=c.getContext("2d"); g.imageSmoothingEnabled=false;
  const px=(x,y,ww,hh,col)=>{ g.fillStyle=col; g.fillRect(x|0,y|0,Math.round(ww),Math.round(hh)); };
  draw(px,g);
  return c;
}
function flipSprite(src){
  const c=document.createElement("canvas"); c.width=src.width; c.height=src.height;
  const g=c.getContext("2d"); g.imageSmoothingEnabled=false;
  g.translate(src.width,0); g.scale(-1,1); g.drawImage(src,0,0);
  return c;
}
const INK="#211a12";
// ---- PLAYER (32x30 canvas, painters authored 26x28 + shifted +3,+2): red headband, beard, gold gambeson + leather jerkin, buckler, LONG sword; poses 0 idle,1 windup,2 slash,3 settle,4 guard,5 parry
function playerLegs(px,frame){
  const T="#6e5a3c", Ts="#4e3f2a", K="#2b2013";
  if(frame===0){ // idle: both boots grounded
    px(8,19,4,6,T); px(15,19,4,6,Ts); px(7,25,5,2,K); px(15,25,5,2,K); px(7,27,2,1,K);
  } else if(frame===1){ // stride A: left grounded fwd, right lifted
    px(7,19,4,7,T); px(6,26,6,2,K); px(15,19,4,4,Ts); px(16,23,5,2,K); px(20,24,2,1,K);
  } else { // stride B
    px(8,19,4,4,T); px(7,23,5,2,K); px(5,24,2,1,K); px(15,19,4,7,Ts); px(15,26,6,2,K);
  }
}
function playerFront(px,frame,pose){
  const skin="#eec39a", ss="#cf9a68", beard="#6b4a2b", bd="#46301a", red="#b5332b", rd="#7e231c";
  const G="#c9a227", Gs="#97751a", L="#7d5636", Ld="#553a20", brass="#e3b94e", eye="#17130f";
  const Wc="#b9c1cc", Ws="#828c99", blade="#e8eff6", bs="#a9bccd";
  playerLegs(px,frame);
  // buckler arm sleeve
  px(5,12,3,4,L);
  // torso outline + gambeson
  px(7,10,13,10,INK); px(8,11,11,8,G); px(17,11,2,8,Gs);
  // leather jerkin side panels + lacing
  px(7,11,3,7,L); px(17,11,3,7,L); px(7,17,3,1,Ld); px(17,17,3,1,Ld);
  px(12,12,1,1,INK); px(11,13,1,1,INK); px(12,14,1,1,INK); px(11,15,1,1,INK); px(12,16,1,1,INK);
  px(11,12,1,1,brass); px(12,14,1,1,brass); px(11,16,1,1,brass);
  // pauldrons: left leather, right steel (overlapping torso)
  px(5,10,4,2,L); px(4,12,4,2,Ld); px(5,14,3,1,L);
  px(17,10,5,2,Wc); px(18,12,4,2,Ws); px(18,14,3,1,Ws);
  // belt + buckle
  px(7,18,13,3,"#3a2a18"); px(12,18,3,2,brass);
  // buckler disc (viewer left): wider, shaded rim bottom-right
  px(2,13,4,1,Wc); px(1,14,6,3,Wc); px(2,17,4,1,Ws); px(6,14,1,3,Ws); px(1,15,1,2,Ws); px(3,15,2,2,brass); px(3,15,1,1,"#f6dc8a");
  // sword arm + blade by pose: 0 idle (down, LONG blade, hilt 3px up the arm), 1 windup (cocked up-back), 2 slash (across front), 3 settle (lowered), 4 guard (buckler centre-front + blade down), 5 parry (blade flicked out right)
  if(pose===1){
    px(18,10,3,4,Gs); px(20,8,3,2,skin);
    px(19,10,5,1,brass); px(21,8,2,2,blade); px(22,6,2,2,blade); px(23,4,2,2,blade); px(24,2,1,2,blade); px(25,0,1,2,bs);
  } else if(pose===2){
    px(16,13,4,3,Gs); px(19,14,3,2,skin);
    px(17,14,2,2,"#3a2a18"); px(17,13,1,3,brass);
    px(11,13,6,2,blade); px(7,13,4,2,blade); px(6,13,1,2,bs); px(11,15,5,1,bs); px(8,15,3,1,bs);
  } else if(pose===3){
    px(18,14,3,4,Gs); px(19,18,3,2,skin);
    px(18,20,2,2,"#3a2a18"); px(16,22,4,1,brass);
    px(15,23,2,2,blade); px(13,25,2,2,blade); px(11,26,2,2,blade); px(9,26,2,2,blade); px(7,27,2,1,bs);
  } else if(pose===4){
    px(18,13,3,4,Gs); px(20,15,3,2,skin);
    px(21,13,2,2,"#3a2a18"); px(21,12,2,1,brass); px(20,15,5,1,brass);
    px(21,16,2,3,blade); px(22,19,2,2,blade); px(23,21,1,2,bs); px(24,23,1,2,blade); px(25,25,1,1,bs);
    px(6,13,3,3,L);
    px(9,12,8,1,Wc); px(8,13,10,3,Wc); px(9,16,8,1,Ws); px(8,13,1,3,Ws); px(16,13,1,3,Ws); px(12,13,2,2,brass); px(12,13,1,1,"#f6dc8a");
  } else if(pose===5){
    px(19,13,4,3,Gs); px(22,14,2,2,skin);
    px(21,14,2,2,"#3a2a18"); px(23,13,1,3,brass);
    px(24,13,4,2,blade); px(24,15,3,1,bs); px(28,13,1,2,bs);
  } else {
    px(18,13,3,4,Gs); px(20,17,3,2,skin);
    px(21,16,2,2,"#3a2a18"); px(21,18,2,1,brass); px(20,19,5,1,brass);
    px(21,20,2,2,blade); px(22,21,1,3,bs); px(23,22,2,2,blade); px(24,24,2,2,blade); px(26,26,2,2,blade); px(28,27,1,1,bs);
  }
  // neck + head
  px(12,9,3,2,ss);
  px(10,2,7,1,skin); px(8,3,11,1,skin); px(8,4,11,5,skin); px(7,6,1,2,skin); px(19,6,1,2,skin);
  px(8,6,2,1,ss); px(17,6,2,1,ss);
  // beard: sideburns + jaw (skin row y7 keeps eyes separate), moustache + mouth
  px(8,7,2,2,beard); px(17,7,2,2,beard);
  px(9,8,9,2,beard); px(11,8,5,1,bd); px(12,9,3,1,"#2b1c10"); px(10,10,7,1,bd);
  // eyes (single pixels, well above the beard)
  px(10,6,1,1,eye); px(16,6,1,1,eye);
  // headband across the top of the head + knot + tails (flutter swaps with frame)
  px(9,3,9,1,red); px(7,4,13,2,red); px(7,5,13,1,rd);
  px(20,4,2,3,red);
  if(frame===2){ px(21,7,2,2,rd); px(22,8,1,2,red); } else { px(20,7,2,2,rd); }
}
function playerBack(px,frame,pose){
  const skin="#eec39a", ss="#cf9a68", red="#b5332b", rd="#7e231c";
  const G="#c9a227", Gs="#97751a", L="#7d5636", Ld="#553a20", brass="#e3b94e";
  const Wc="#b9c1cc", Ws="#828c99", blade="#e8eff6", bs="#a9bccd";
  playerLegs(px,frame);
  px(5,12,3,4,L);
  px(7,10,13,10,INK); px(8,11,11,8,Gs); px(8,11,3,8,G);
  // jerkin back X straps
  px(10,12,1,1,Ld); px(11,13,1,1,Ld); px(12,14,1,1,Ld); px(13,15,1,1,Ld); px(14,16,1,1,Ld);
  px(10,16,1,1,Ld); px(11,15,1,1,Ld); px(12,14,1,1,Ld); px(13,13,1,1,Ld); px(14,12,1,1,Ld);
  px(7,11,3,7,L); px(17,11,3,7,L);
  px(5,10,4,2,L); px(4,12,4,2,Ld); px(5,14,3,1,L);
  px(17,10,5,2,Wc); px(18,12,4,2,Ws); px(18,14,3,1,Ws);
  px(7,18,13,3,"#3a2a18"); px(12,18,3,2,brass);
  // buckler rim peeking left
  px(2,14,3,4,Wc); px(2,14,1,4,Ws); px(3,15,1,2,brass);
  // sword arm + blade by pose (mirror of front; pose 4 guard = blade across back low, pose 5 parry = flick right)
  if(pose===1){
    px(18,10,3,4,Gs); px(20,8,3,2,ss);
    px(19,10,5,1,brass); px(21,8,2,2,blade); px(22,6,2,2,blade); px(23,4,2,2,blade); px(24,2,1,2,blade); px(25,0,1,2,bs);
  } else if(pose===2){
    px(16,13,4,3,Gs); px(19,14,3,2,ss);
    px(17,14,2,2,"#3a2a18"); px(17,13,1,3,brass);
    px(11,13,6,2,blade); px(7,13,4,2,blade); px(6,13,1,2,bs); px(11,15,5,1,bs); px(8,15,3,1,bs);
  } else if(pose===3){
    px(18,14,3,4,Gs); px(19,18,3,2,ss);
    px(18,20,2,2,"#3a2a18"); px(16,22,4,1,brass);
    px(15,23,2,2,blade); px(13,25,2,2,blade); px(11,26,2,2,blade); px(9,26,2,2,blade); px(7,27,2,1,bs);
  } else if(pose===4){
    px(18,13,3,4,Gs); px(20,16,3,2,ss);
    px(20,18,2,2,"#3a2a18"); px(18,20,3,1,brass);
    px(12,20,6,2,blade); px(12,22,5,1,bs); px(10,20,2,2,bs);
    px(1,13,5,6,Wc); px(1,13,1,6,Ws); px(2,15,2,2,brass);
  } else if(pose===5){
    px(19,13,4,3,Gs); px(22,14,2,2,ss);
    px(21,14,2,2,"#3a2a18"); px(23,13,1,3,brass);
    px(24,13,4,2,blade); px(24,15,3,1,bs); px(28,13,1,2,bs);
  } else {
    px(18,13,3,4,Gs); px(20,17,3,2,ss);
    px(21,16,2,2,"#3a2a18"); px(21,18,2,1,brass); px(20,19,5,1,brass);
    px(21,20,2,2,blade); px(22,21,1,3,bs); px(23,22,2,2,blade); px(24,24,2,2,blade); px(26,26,2,2,blade); px(28,27,1,1,bs);
  }
  // head back: bald skin, band across the top + knot tails
  px(12,9,3,2,ss);
  px(10,2,7,1,skin); px(8,3,11,2,skin); px(8,5,11,4,ss);
  px(9,3,9,1,red); px(7,4,13,2,red); px(7,5,13,1,rd);
  px(20,4,2,3,red);
  if(frame===2){ px(21,7,2,2,rd); px(22,8,1,2,red); } else { px(20,7,2,2,rd); }
}
function playerSide(px,frame,pose){ // facing right
  const skin="#eec39a", ss="#cf9a68", beard="#6b4a2b", bd="#46301a", red="#b5332b", rd="#7e231c";
  const G="#c9a227", Gs="#97751a", L="#7d5636", Ld="#553a20", brass="#e3b94e", eye="#17130f";
  const Wc="#b9c1cc", Ws="#828c99", blade="#e8eff6", bs="#a9bccd";
  const T="#6e5a3c", Ts="#4e3f2a", K="#2b2013";
  // legs: side stride
  if(frame===0){ px(10,19,3,6,T); px(14,19,3,6,Ts); px(9,25,5,2,K); px(14,25,5,2,K); }
  else if(frame===1){ px(13,19,3,5,T); px(16,24,5,2,K); px(8,19,3,6,Ts); px(5,25,5,2,K); }
  else { px(9,19,3,6,T); px(8,24,5,2,K); px(13,19,3,5,Ts); px(14,24,5,2,K); }
  // trailing sword arm (back hand)
  px(7,13,3,4,Gs);
  // torso
  px(8,10,9,10,INK); px(9,11,7,8,G); px(9,11,2,8,L); px(14,11,2,8,Gs);
  px(8,18,9,3,"#3a2a18"); px(11,18,3,2,brass);
  // one pauldron (steel) + buckler hanging front
  px(9,10,7,2,Wc); px(10,12,6,2,Ws);
  // buckler hanging front (disc, raised clear of the sword arm); sword arm poses (1 cocked up-back, 2 thrust-slash fwd-up, 3 settle, 0 idle)
  px(16,11,4,2,L);
  px(19,12,5,1,Wc); px(18,13,7,3,Wc); px(19,16,5,1,Ws); px(24,13,1,3,Ws); px(20,14,2,2,brass); px(20,14,1,1,"#f6dc8a");
  if(pose===1){
    px(8,11,4,3,G); px(7,9,3,2,skin);
    px(6,9,4,1,brass); px(4,7,2,2,blade); px(3,5,2,2,blade); px(2,3,1,2,blade); px(1,1,1,2,bs); px(5,6,1,2,bs);
  } else if(pose===2){
    px(15,16,5,2,G); px(19,17,3,2,skin);
    px(21,17,2,2,"#3a2a18"); px(22,15,2,4,brass);
    px(23,14,2,2,blade); px(24,12,2,2,blade); px(25,10,2,2,blade); px(26,8,2,2,blade); px(27,6,1,2,bs); px(24,14,1,2,bs);
  } else if(pose===3){
    px(14,16,4,3,G); px(17,19,3,2,skin);
    px(20,21,2,2,"#3a2a18"); px(19,23,4,1,brass);
    px(20,24,2,2,blade); px(21,26,2,2,blade); px(22,27,1,1,blade); px(24,26,2,2,blade); px(26,27,1,1,bs);
  } else if(pose===4){
    px(14,16,4,3,G); px(17,18,3,2,skin);
    px(19,16,2,2,"#3a2a18"); px(18,18,4,1,brass);
    px(19,12,2,4,blade); px(20,9,2,3,blade); px(19,12,1,4,bs); px(20,7,1,2,bs);
  } else if(pose===5){
    px(15,15,5,2,G); px(19,14,3,2,skin);
    px(21,14,2,2,"#3a2a18"); px(22,12,1,4,brass);
    px(23,13,5,2,blade); px(23,15,4,1,bs); px(28,13,1,2,bs);
  } else {
    px(14,16,4,3,G); px(17,19,3,2,skin);
    px(20,19,2,2,"#3a2a18"); px(20,21,2,1,brass); px(19,22,5,1,brass);
    px(21,23,2,2,blade); px(22,24,1,3,bs); px(23,25,2,2,blade); px(24,26,2,1,blade); px(26,26,2,2,blade); px(28,26,1,2,bs);
  }
  // head profile
  px(11,2,6,2,skin); px(10,4,7,5,skin); px(16,6,2,2,skin); // nose
  px(15,8,3,3,beard); px(14,10,3,1,bd); // beard front-bottom
  px(8,7,2,2,ss); // back ear/jaw shade
  px(14,5,1,2,eye);
  px(10,3,8,2,red); px(10,5,8,1,rd);
  if(frame===2){ px(6,4,3,2,rd); px(5,6,2,2,red); } else { px(7,5,3,2,rd); }
}
// ---- KNIGHT (30x30): greathelm + plume, star breastplate, kite shield, WHITE FLAG (pacifist)
function knightLegs(px,frame){
  const S="#8b95a3", Sd="#565e69", K="#2c3138";
  if(frame===0){ px(10,22,4,5,S); px(16,22,4,5,Sd); px(9,27,5,2,K); px(16,27,5,2,K); px(13,28,2,1,K); px(20,28,2,1,K); }
  else if(frame===1){ px(9,22,4,6,S); px(8,28,6,2,K); px(16,22,4,4,Sd); px(17,26,5,2,K); px(21,27,2,1,K); }
  else { px(10,22,4,4,S); px(9,26,5,2,K); px(16,22,4,6,Sd); px(16,28,6,2,K); }
}
function knightFlag(px,frame){
  const pole="#6e5130", white="#f2ede2", sh="#cfc8b4", brass="#e3b94e";
  px(24,3,2,24,pole); px(24,1,2,2,brass);
  // bigger pennant with a wavy tapered fly end (wave swaps with frame)
  if(frame===2){ px(26,4,5,3,white); px(26,7,4,3,white); px(26,9,5,1,sh); px(29,10,2,1,white); }
  else { px(26,4,5,2,white); px(26,6,4,3,white); px(26,9,3,1,sh); px(29,7,2,2,white); px(26,10,4,1,sh); }
}
function knightFront(px,frame,pose){
  const helm="#c3cad4", hl="#e6ecf3", hs="#8b95a3", hd="#565e69", eye="#bfe3ff";
  const plume="#8a6fc0", pd="#5f4390", cape="#6d4f9e", cd="#4c3272", gold="#e3b94e";
  // cape behind (flutter offsets by frame)
  const fl = frame===2?1:0;
  px(5+fl,14,3,11,cd); px(21-fl,14,3,11,cd); px(5+fl,25,2,3,cd); px(22-fl,25,2,2,cd); px(8+fl,26,2,2,cape);
  knightLegs(px,frame);
  // torso
  px(7,13,15,10,INK); px(8,14,13,8,helm); px(14,14,2,8,hl); px(18,14,3,8,hs);
  // gold star emblem
  px(14,16,2,4,gold); px(13,17,4,2,gold); px(14,17,1,1,"#f6dc8a");
  // fauld bands
  px(7,21,15,1,hs); px(8,22,13,1,hd); px(9,23,11,1,hs);
  px(10,12,9,2,hd); // gorget
  // pauldrons
  px(4,13,5,2,helm); px(3,15,5,2,hs); px(4,17,4,1,hd);
  px(20,13,5,2,helm); px(21,15,5,2,hs); px(21,17,4,1,hd);
  // shield: idle kite at left; pose>0 = shield thrust centre-front (bash)
  if(pose>0){
    px(7,16,4,3,hs);
    px(10,15,9,2,hd); px(11,16,8,9,helm); px(18,17,1,7,hs); px(13,25,4,2,hs);
    px(11,16,8,2,cape); px(14,19,3,3,gold); px(15,20,1,1,"#f6dc8a");
  } else {
    px(1,15,5,2,hd); px(2,16,4,8,helm); px(5,17,1,6,hs); px(3,24,2,2,hs);
    px(2,16,4,2,cape); px(3,19,2,2,gold);
  }
  // right arm to flag pole
  px(20,15,4,3,hs); px(23,17,2,3,hd);
  knightFlag(px,frame);
  // helm dome + faceplate + visor (grey shade patches either side of the ridge)
  px(10,5,9,1,hl); px(9,6,11,5,helm); px(8,11,13,3,hs); px(8,13,13,1,hd);
  px(9,11,2,3,hs); px(18,11,2,3,hs);
  px(14,8,2,6,hl); // ridge
  px(9,9,11,2,INK); px(11,9,2,1,eye); px(16,9,2,1,eye);
  px(10,8,3,1,hd); px(16,8,3,1,hd); // brows
  px(17,12,1,1,hd); px(15,13,1,1,hd); // breaths
  // plume crest
  px(13,1,3,4,plume); px(12,2,1,3,plume); px(16,2,1,3,pd); px(15,1,1,4,pd); px(14,0,1,2,plume);
}
function knightBack(px,frame,pose){
  const helm="#c3cad4", hl="#e6ecf3", hs="#8b95a3", hd="#565e69";
  const plume="#8a6fc0", pd="#5f4390", cape="#6d4f9e", cl="#8468bd";
  knightLegs(px,frame);
  // cape back panel (toothed hem)
  const fl = frame===2?1:0;
  px(6,14,17,11,cape); px(13,15,2,9,cl);
  px(6+fl,25,3,3,cape); px(10-fl,25,3,2,cape); px(14,25,3,3,cape); px(18+fl,25,3,2,cape);
  px(10,14,9,1,"#e3b94e"); // clasp chain
  px(4,13,5,2,helm); px(3,15,5,2,hs); px(21,13,5,2,helm); px(22,15,5,2,hs);
  // shield rim peeking left (bigger in bash pose), arm+flag right
  if(pose>0){ px(0,15,6,2,hd); px(1,16,5,10,helm); px(5,17,1,8,hs); px(1,16,5,2,cape); px(2,20,2,2,"#e3b94e"); }
  else { px(1,16,3,8,helm); px(1,16,1,8,hs); }
  px(21,15,3,3,hs); px(23,17,2,3,hd);
  knightFlag(px,frame);
  // helm back
  px(10,5,9,2,hl); px(9,7,11,6,helm); px(8,13,13,2,hs); px(14,7,2,6,hl);
  px(13,1,3,4,plume); px(12,2,1,3,plume); px(16,2,1,3,pd); px(15,1,1,4,pd); px(14,0,1,2,plume);
}
function knightSide(px,frame,pose){ // facing right; flag pole in front hand
  const helm="#c3cad4", hl="#e6ecf3", hs="#8b95a3", hd="#565e69", eye="#bfe3ff";
  const plume="#8a6fc0", pd="#5f4390", cape="#6d4f9e", cd="#4c3272", gold="#e3b94e";
  const S="#8b95a3", Sd="#565e69", K="#2c3138";
  const fl = frame===2?1:0;
  // cape trailing back
  px(6-fl,15,4,11,cd); px(5-fl,25,3,2,cape);
  // legs stride
  if(frame===0){ px(11,22,4,5,S); px(16,22,4,5,Sd); px(10,27,5,2,K); px(16,27,5,2,K); px(14,28,2,1,K); px(20,28,2,1,K); }
  else if(frame===1){ px(13,22,4,5,S); px(17,27,6,2,K); px(13,28,2,1,K); px(10,22,4,5,Sd); px(8,27,5,2,K); }
  else { px(10,22,4,5,S); px(8,27,5,2,K); px(15,22,4,5,Sd); px(16,27,6,2,K); }
  // torso
  px(10,14,10,9,INK); px(11,15,8,7,helm); px(11,15,2,7,hs); px(17,15,2,7,hl);
  px(10,22,10,1,hs); px(11,23,8,1,hd);
  px(11,13,8,2,hd);
  // pauldron (near side)
  px(11,13,6,2,helm); px(12,15,5,2,hs);
  // shield hanging front (thrust +2px forward in bash pose)
  if(pose>0){ px(21,16,6,2,hd); px(22,17,5,8,helm); px(26,18,1,6,hs); px(23,25,3,2,hs); px(22,17,5,2,cape); px(23,20,2,2,gold); }
  else { px(19,16,6,2,hd); px(20,17,5,8,helm); px(24,18,1,6,hs); px(21,25,3,2,hs); px(20,17,5,2,cape); px(21,20,2,2,gold); }
  // arm forward to pole
  px(17,15,4,3,hs); px(21,17,2,3,hd);
  // flag pole ahead of shield
  px(25,3,2,24,"#6e5130"); px(25,1,2,2,gold);
  if(frame===2){ px(27,4,3,6,"#f2ede2"); px(27,9,2,2,"#cfc8b4"); } else { px(27,4,3,5,"#f2ede2"); px(27,8,3,2,"#f2ede2"); px(27,10,2,1,"#cfc8b4"); }
  // helm profile
  px(12,5,8,2,hl); px(11,7,10,4,helm); px(11,11,11,3,hs);
  px(20,9,2,6,hl); // nose ridge front
  px(16,9,5,2,INK); px(19,9,1,1,eye); // visor slit + eye
  px(16,8,3,1,hd);
  // plume swept back
  px(9,2,6,3,plume); px(7,4,4,2,plume); px(6,6,3,2,pd); px(12,1,3,2,pd);
}
// ---- BOSS Champion (36x40): crown, burgundy cape, huge pauldrons, greatsword planted
function bossLegs(px,frame){
  const S="#8b95a3", Sd="#565e69", K="#23272d";
  if(frame===0){ px(11,29,5,8,S); px(20,29,5,8,Sd); px(10,37,7,3,K); px(19,37,7,3,K); px(16,38,2,1,K); px(25,38,2,1,K); }
  else if(frame===1){ px(10,29,5,9,S); px(9,38,8,2,K); px(20,29,5,6,Sd); px(21,35,7,3,K); px(27,37,2,1,K); }
  else { px(11,29,5,6,S); px(10,35,7,3,K); px(20,29,5,9,Sd); px(19,38,8,2,K); }
}
function bossFront(px,frame,pose){
  const helm="#b9c1cc", hl="#e6ecf3", hs="#828c99", hd="#4d545e";
  const cape="#7e2a35", cd="#571b24", cl="#9c3a46", gold="#e3b94e", gd="#a87f24";
  const blade="#e8eff6", bs="#a9bccd";
  const fl = frame===2?1:0;
  // cape behind torso (wide), tattered hem flutters
  px(3,14,30,18,cd); px(3,14,30,2,cape);
  px(3+fl,32,4,3,cape); px(10-fl,33,3,2,cd); px(16,32,4,3,cape); px(23+fl,33,3,2,cd); px(29-fl,32,4,3,cape);
  bossLegs(px,frame);
  // greatsword by pose: 0 planted blade-down, 1 raised beside helm (windup), 2 diagonal slash fwd-down
  if(pose===1){
    px(29,5,3,9,blade); px(31,5,1,9,bs); px(30,5,1,8,hd); px(29,3,3,2,blade);
    px(27,14,7,2,gold); px(29,16,3,3,"#3a2a18"); px(28,19,3,2,gold);
  } else if(pose===2){
    px(28,20,3,3,blade); px(30,23,3,3,blade); px(32,26,3,3,blade); px(33,29,2,3,blade); px(34,32,1,3,bs);
    px(31,21,1,3,bs); px(33,24,1,3,bs);
    px(26,18,6,2,gold); px(27,16,3,3,"#3a2a18");
  } else {
    px(29,20,3,17,blade); px(31,20,1,17,bs); px(30,20,1,16,hd); px(29,37,3,2,bs);
    px(27,18,7,2,gold); px(29,15,3,3,"#3a2a18"); px(29,13,3,2,gold);
  }
  // torso massive
  px(8,14,20,14,INK); px(9,15,18,11,helm); px(9,15,18,1,gold); px(17,16,2,10,hl); px(23,15,4,11,hs);
  // burgundy surcoat panel + gold star
  px(14,17,8,9,cape); px(17,17,2,9,cl); px(17,19,2,5,gold); px(16,20,4,2,gold); px(17,20,1,1,"#f6dc8a");
  // fauld
  px(8,26,20,2,hs); px(9,28,18,1,hd); px(10,29,16,1,hs);
  px(12,13,12,2,hd); // gorget
  // huge pauldrons gold-trimmed
  px(4,12,8,3,helm); px(3,15,8,2,hs); px(4,17,6,2,hd); px(4,12,8,1,gold);
  px(24,12,8,3,helm); px(25,15,8,2,hs); px(26,17,6,2,hd); px(24,12,8,1,gold);
  // right gauntlet gripping sword (position follows pose)
  if(pose===1){ px(27,18,5,3,hd); px(28,18,3,2,hs); }
  else if(pose===2){ px(25,15,5,3,hd); px(26,16,3,2,hs); }
  else { px(27,14,5,4,hd); px(28,15,3,2,hs); }
  // big shield (viewer left)
  px(0,17,6,2,hd); px(1,18,5,9,cape); px(5,19,1,7,cd); px(2,27,3,2,cd);
  px(1,18,5,2,gold); px(2,21,2,2,gold); px(3,21,1,1,"#f6dc8a");
  // helm
  px(11,6,14,2,hl); px(10,8,16,4,helm); px(9,12,18,3,hs); px(9,14,18,1,hd);
  px(17,9,2,6,hl);
  px(11,10,14,2,INK); px(13,10,2,1,"#ffd76a"); px(20,10,2,1,"#ffd76a");
  px(12,9,3,1,hd); px(20,9,3,1,hd);
  px(21,13,1,1,hd); px(19,14,1,1,hd); px(23,12,1,1,hd);
  // crown: band, spikes, gem
  px(10,3,16,3,gold); px(10,5,16,1,gd);
  px(11,0,2,3,gold); px(15,0,2,3,gold); px(19,0,2,3,gold); px(23,0,2,3,gold);
  px(17,4,3,2,"#c62f3b"); px(17,4,1,1,"#ff8a94");
  px(12,4,1,1,gd); px(21,4,1,1,gd);
}
function bossBack(px,frame,pose){
  const helm="#b9c1cc", hl="#e6ecf3", hs="#828c99", hd="#4d545e";
  const cape="#7e2a35", cd="#571b24", cl="#9c3a46", gold="#e3b94e", gd="#a87f24";
  const fl = frame===2?1:0;
  bossLegs(px,frame);
  // full cape back
  px(6,15,24,18,cape); px(17,16,2,17,cl); px(6,15,24,2,cd);
  px(6+fl,33,4,3,cd); px(13-fl,34,3,2,cape); px(20+fl,33,4,3,cd); px(27,32,3,3,cape);
  px(12,15,12,1,gold); px(17,16,2,2,gold); // clasp chain + pendant
  // pauldrons tops
  px(4,12,8,3,helm); px(4,12,8,1,gold); px(24,12,8,3,helm); px(24,12,8,1,gold);
  px(3,15,8,2,hs); px(25,15,8,2,hs);
  // shield rim left, sword by pose (edge visible right; raised in windup, diagonal in slash)
  px(2,18,3,10,helm); px(2,18,1,10,hs);
  if(pose===1){ px(30,5,2,11,"#e8eff6"); px(27,16,6,2,gold); }
  else if(pose===2){ px(29,20,2,3,"#e8eff6"); px(31,23,2,3,"#e8eff6"); px(32,26,1,5,"#e8eff6"); px(27,18,5,2,gold); }
  else { px(30,20,2,16,"#e8eff6"); px(27,18,5,2,gold); }
  // helm back + crown
  px(11,6,14,2,hl); px(10,8,16,4,helm); px(9,12,18,3,hs); px(17,8,2,6,hl);
  px(10,3,16,3,gold); px(10,5,16,1,gd);
  px(11,0,2,3,gold); px(15,0,2,3,gold); px(19,0,2,3,gold); px(23,0,2,3,gold);
  px(17,4,3,2,"#c62f3b");
}
function bossSide(px,frame,pose){ // facing right; greatsword
  const helm="#b9c1cc", hl="#e6ecf3", hs="#828c99", hd="#4d545e";
  const cape="#7e2a35", cd="#571b24", cl="#9c3a46", gold="#e3b94e", gd="#a87f24";
  const blade="#e8eff6", bs="#a9bccd";
  const fl = frame===2?1:0;
  // cape trailing back (overlaps torso rear edge — no gap)
  px(7-fl,16,6,17,cd); px(6-fl,32,4,3,cape); px(10,33,3,2,cape);
  // legs stride (thick)
  const S="#8b95a3", Sd="#565e69", K="#23272d";
  if(frame===0){ px(13,29,5,8,S); px(20,29,5,8,Sd); px(12,37,7,3,K); px(20,37,7,3,K); }
  else if(frame===1){ px(16,29,5,8,S); px(22,37,7,3,K); px(12,29,5,8,Sd); px(9,37,7,3,K); }
  else { px(12,29,5,8,S); px(9,37,7,3,K); px(19,29,5,8,Sd); px(21,37,7,3,K); }
  // torso
  px(12,15,16,13,INK); px(13,16,14,11,helm); px(13,16,3,11,hs); px(25,16,2,11,hl);
  px(14,18,8,8,cape); px(16,20,2,4,gold); px(15,21,4,2,gold); // surcoat edge + star hint
  px(12,27,16,2,hs); px(13,29,14,1,hd);
  px(14,14,10,2,hd);
  // pauldron (near)
  px(13,13,9,3,helm); px(13,13,9,1,gold); px(14,16,8,2,hs);
  // shield front hanging
  px(24,18,7,2,hd); px(25,19,6,9,cape); px(30,20,1,7,cd); px(26,28,3,2,cd); px(25,19,6,2,gold); px(27,22,2,2,gold);
  // greatsword by pose: 0 held fwd-down, 1 raised vertical (windup), 2 bigger diagonal slash
  if(pose===1){
    px(27,17,4,3,hd);
    px(28,5,3,11,blade); px(30,5,1,11,bs); px(28,3,3,2,blade);
    px(26,16,6,2,gold); px(28,18,3,3,"#3a2a18");
  } else if(pose===2){
    px(25,17,4,3,hd);
    px(28,20,2,5,gold); px(27,22,3,3,blade); px(29,25,3,3,blade); px(31,28,3,3,blade); px(33,31,2,3,blade); px(34,33,1,3,bs); px(32,25,1,3,bs);
  } else {
    px(25,17,4,3,hd);
    px(28,20,2,5,gold); px(27,22,3,3,blade); px(29,25,3,3,blade); px(31,28,3,2,blade); px(32,30,2,3,blade); px(33,33,1,3,bs); px(33,28,1,3,bs);
  }
  // helm profile + crown
  px(13,6,13,2,hl); px(12,8,15,4,helm); px(12,12,16,3,hs);
  px(25,10,2,6,hl);
  px(19,10,7,2,INK); px(23,10,1,1,"#ffd76a");
  px(12,3,15,3,gold); px(12,5,15,1,gd);
  px(13,0,2,3,gold); px(18,0,2,3,gold); px(23,0,2,3,gold);
  px(24,4,2,2,"#c62f3b");
}
function buildSet(w,h,front,back,side,poseLegs){
  // poseLegs: {windup:[legFrames], slash:[legFrames], settle:[legFrames]|"idle", guard, parry}
  const POSE_ID={windup:1,slash:2,settle:3,guard:4,parry:5};
  function bakeDir(fn){
    const out={ idle:[0,1,2].map(f=>makeSprite(w,h,p=>fn(p,f,0))) };
    for(const name of ["windup","slash","settle","guard","parry"]){
      const legs=poseLegs[name];
      if(legs==="idle"||!legs) out[name]=out.idle;
      else out[name]=legs.map(f=>makeSprite(w,h,p=>fn(p,f,POSE_ID[name])));
    }
    return out;
  }
  function flipDir(dir){
    const out={};
    for(const k of Object.keys(dir)) out[k]=dir[k].map(flipSprite);
    return out;
  }
  const F=bakeDir(front), B=bakeDir(back), R=bakeDir(side);
  return { down:F, up:B, right:R, left:flipDir(R) };
}
// player painters authored on a 26x28 grid; bake at 32x30 shifted +3,+2 so the long blade fits
function shiftPainter(fn,dx,dy){ return (px,frame,pose)=>fn((x,y,w,h,c)=>px(x+dx,y+dy,w,h,c),frame,pose); }
const SPRITES = {
  player: buildSet(32,30,shiftPainter(playerFront,3,2),shiftPainter(playerBack,3,2),shiftPainter(playerSide,3,2),{windup:[0,1,2],slash:[0,1,2],settle:[0,1,2],guard:[0,1,2],parry:[0,1,2]}),
  knight: buildSet(30,30,knightFront,knightBack,knightSide,{windup:[0],slash:[0],settle:"idle",guard:"idle",parry:"idle"}),
  boss:   buildSet(36,40,bossFront,bossBack,bossSide,{windup:[0],slash:[0],settle:"idle",guard:"idle",parry:"idle"}),
};
// pixel shadows: stepped-ellipse block sprites (no smooth ellipses)
function makeShadowSprite(wPx,hPx,col){
  const c=document.createElement("canvas"); c.width=wPx; c.height=hPx;
  const g=c.getContext("2d"); g.imageSmoothingEnabled=false;
  const rows=[0.45,0.75,0.95,1,1,0.95,0.7,0.4];
  g.fillStyle=col||"rgba(10,8,5,.38)";
  for(let r=0;r<hPx;r++){
    const f=rows[Math.min(rows.length-1,Math.floor(r/hPx*rows.length))];
    const ww=Math.max(2,Math.round(wPx*f));
    g.fillRect(Math.round((wPx-ww)/2),r,ww,1);
  }
  return c;
}
const SHADOWS={ player:makeShadowSprite(15,5), knight:makeShadowSprite(16,5), boss:makeShadowSprite(22,7) };
// white flash variants (pre-rendered silhouettes, cached on demand)
const flashCache=new Map();
function flashOf(img){
  if(flashCache.has(img)) return flashCache.get(img);
  const c=document.createElement("canvas"); c.width=img.width; c.height=img.height;
  const g=c.getContext("2d"); g.imageSmoothingEnabled=false;
  g.drawImage(img,0,0);
  g.globalCompositeOperation="source-in"; g.fillStyle="#ffffff"; g.fillRect(0,0,c.width,c.height);
  flashCache.set(img,c);
  return c;
}
// corpse variants: 90-degree rotations of the idle front sprite (lossless pixel rotation)
function rot90(src,times){
  let cur=src;
  for(let i=0;i<times;i++){
    const c=document.createElement("canvas"); c.width=cur.height; c.height=cur.width;
    const g=c.getContext("2d"); g.imageSmoothingEnabled=false;
    g.translate(cur.height,0); g.rotate(Math.PI/2); g.drawImage(cur,0,0);
    cur=c;
  }
  return cur;
}
const CORPSES={};
for(const kind of ["player","knight","boss"]){
  const base=SPRITES[kind].down.idle[0];
  CORPSES[kind]=[0,1,2,3].map(t=>rot90(base,t));
}

// ---------------- room geometry ----------------
const TW=220, TH=110, OX=480, OY=170, WALL_H=140;
const iso=(x,y)=>[OX+(x-y)*(TW/2), OY+(x+y)*(TH/2)];
// seeded speckles per floor tile (iso + topdown share seeds)
function mulberry(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const tileSpeck=[];
for(let j=0;j<3;j++) for(let i=0;i<3;i++){ const r=mulberry(i*7+j*13+3); const sp=[]; for(let k=0;k<16;k++) sp.push([r(),r(),r()]); tileSpeck.push(sp); }

function poly(pts,fill,stroke,lw){
  ctx.beginPath(); pts.forEach((p,i)=> i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.closePath();
  if(fill){ ctx.fillStyle=fill; ctx.fill(); }
  if(stroke){ ctx.strokeStyle=stroke; ctx.lineWidth=lw||2; ctx.stroke(); }
}
const up2=(p,h)=>[p[0],p[1]-h];

function drawIsoRoom(t){
  // backdrop
  const bg=ctx.createRadialGradient(W/2,H/2,80,W/2,H/2,560);
  bg.addColorStop(0,"#2a2013"); bg.addColorStop(1,"#120d07");
  ctx.fillStyle=bg; ctx.fillRect(0,0,W,H);
  // back walls (left x=0 edge, right y=0 edge)
  const c000=iso(0,0), c300=iso(3,0), c003=iso(0,3), c333=iso(3,3);
  // right wall (lighter)
  poly([c000,up2(c000,WALL_H),up2(c300,WALL_H),c300],"#7f93ab");
  // left wall (shade)
  poly([c000,up2(c000,WALL_H),up2(c003,WALL_H),c003],"#6d7f95");
  // wall caps
  poly([up2(c000,WALL_H),up2(c000,WALL_H+9),up2(c300,WALL_H+9),up2(c300,WALL_H)],"#93a7bd");
  poly([up2(c000,WALL_H),up2(c000,WALL_H+9),up2(c003,WALL_H+9),up2(c003,WALL_H)],"#8296ad");
  // brick lines on back walls
  ctx.strokeStyle="rgba(40,50,66,.35)"; ctx.lineWidth=1.5;
  for(let r2=1;r2<5;r2++){
    const f=r2/5;
    ctx.beginPath(); const a=up2(c000,WALL_H*f), b=up2(c300,WALL_H*f); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke();
    ctx.beginPath(); const a2=up2(c000,WALL_H*f), b2=up2(c003,WALL_H*f); ctx.moveTo(a2[0],a2[1]); ctx.lineTo(b2[0],b2[1]); ctx.stroke();
  }
  for(let i2=1;i2<3;i2++){
    const a=iso(i2,0), b=up2(a,WALL_H); ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.stroke();
    const a3=iso(0,i2), b3=up2(a3,WALL_H); ctx.beginPath(); ctx.moveTo(a3[0],a3[1]); ctx.lineTo(b3[0],b3[1]); ctx.stroke();
  }
  // torches on back walls
  drawTorch(iso(1.9,0),92,t); drawTorch(iso(0,1.9),92,t+2.1);
  // floor tiles
  for(let j=0;j<3;j++) for(let i=0;i<3;i++){
    const a=iso(i,j), b=iso(i+1,j), c=iso(i+1,j+1), d=iso(i,j+1);
    const base=((i+j)%2===0)?"#71808f":"#677584";
    poly([a,b,c,d],base,"#2c343d",3);
    const sp=tileSpeck[j*3+i];
    ctx.fillStyle="rgba(30,38,48,.5)";
    for(const s of sp){
      const px2=lerp(lerp(a[0],b[0],s[0]),lerp(d[0],c[0],s[0]),s[1]);
      const py2=lerp(lerp(a[1],b[1],s[0]),lerp(d[1],c[1],s[0]),s[1]);
      ctx.fillRect(px2,py2,s[2]>0.6?3:2,2);
    }
  }
  // slab sides (front edges extruded down)
  poly([c300,c333,[c333[0],c333[1]+24],[c300[0],c300[1]+24]],"#4c4438");
  poly([c003,c333,[c333[0],c333[1]+24],[c003[0],c003[1]+24]],"#413a30");
  // front corner posts (little stubs like the old screenshot)
  for(const c of [c300,c003,c333]){
    ctx.fillStyle="#5a4a34"; ctx.fillRect(c[0]-5,c[1]-16,10,20);
    ctx.fillStyle="#77603f"; ctx.fillRect(c[0]-5,c[1]-16,10,4);
    ctx.strokeStyle="#171208"; ctx.lineWidth=2; ctx.strokeRect(c[0]-5,c[1]-16,10,20);
  }
  // tall corner post at back apex
  ctx.fillStyle="#5a4a34"; ctx.fillRect(c000[0]-6,c000[1]-WALL_H-14,12,WALL_H+14);
  ctx.fillStyle="#77603f"; ctx.fillRect(c000[0]-6,c000[1]-WALL_H-14,12,5);
}
function drawTorch(base,hgt,t){
  const x=base[0], y=base[1]-hgt;
  const gl=ctx.createRadialGradient(x,y-8,2,x,y-8,60);
  gl.addColorStop(0,"rgba(255,170,60,.30)"); gl.addColorStop(1,"rgba(255,170,60,0)");
  ctx.fillStyle=gl; ctx.fillRect(x-60,y-68,120,120);
  ctx.fillStyle="#241812"; ctx.fillRect(x-2,y,4,16);
  ctx.fillStyle="#3a2a18"; ctx.fillRect(x-4,y-4,8,6);
  const fl=Math.sin(t*13+base[0])*0.5+Math.sin(t*29+base[1])*0.5;
  const fh=11+fl*2.5;
  ctx.fillStyle="#d8542e"; ctx.fillRect(x-4,y-fh-4,8,fh);
  ctx.fillStyle="#f2913a"; ctx.fillRect(x-3,y-fh-1,6,fh-2);
  ctx.fillStyle="#ffd76a"; ctx.fillRect(x-2,y-fh+3,4,6);
  ctx.fillStyle="#fff3b0"; ctx.fillRect(x-1,y-fh+5,2,3);
}
const TROOM={x:225,y:55,tile:170};
function drawTopRoom(t){
  const bg=ctx.createRadialGradient(W/2,H/2,80,W/2,H/2,560);
  bg.addColorStop(0,"#2a2013"); bg.addColorStop(1,"#120d07");
  ctx.fillStyle=bg; ctx.fillRect(0,0,W,H);
  const {x,y,tile}=TROOM, sz=tile*3;
  // parapet shadow + slab
  ctx.fillStyle="#171208"; ctx.fillRect(x-14,y-6,sz+28,sz+22);
  ctx.fillStyle="#4c4438"; ctx.fillRect(x-14,y-14,sz+28,sz+28);
  // tiles
  for(let j=0;j<3;j++) for(let i=0;i<3;i++){
    ctx.fillStyle=((i+j)%2===0)?"#71808f":"#677584";
    ctx.fillRect(x+i*tile,y+j*tile,tile,tile);
    const sp=tileSpeck[j*3+i]; ctx.fillStyle="rgba(30,38,48,.5)";
    for(const s of sp) ctx.fillRect(x+i*tile+s[0]*(tile-6),y+j*tile+s[1]*(tile-6),s[2]>0.6?4:3,3);
    ctx.strokeStyle="#2c343d"; ctx.lineWidth=3; ctx.strokeRect(x+i*tile+1,y+j*tile+1,tile-2,tile-2);
  }
  // parapet cap (top-down wall ring) with post corners
  ctx.strokeStyle="#6e6252"; ctx.lineWidth=12; ctx.strokeRect(x-8,y-8,sz+16,sz+16);
  ctx.strokeStyle="#3a342a"; ctx.lineWidth=2; ctx.strokeRect(x-14,y-14,sz+28,sz+28);
  for(const [cx,cy] of [[x-14,y-14],[x+sz+2,y-14],[x-14,y+sz+2],[x+sz+2,y+sz+2]]){
    ctx.fillStyle="#5a4a34"; ctx.fillRect(cx,cy,14,14);
    ctx.fillStyle="#77603f"; ctx.fillRect(cx,cy,14,4);
    ctx.strokeStyle="#171208"; ctx.lineWidth=2; ctx.strokeRect(cx,cy,14,14);
  }
  // braziers in top corners (pixel flames)
  drawBrazier(x+40,y+44,t); drawBrazier(x+sz-40,y+44,t+1.7);
}
function drawBrazier(x,y,t){
  const gl=ctx.createRadialGradient(x,y-10,2,x,y-10,64);
  gl.addColorStop(0,"rgba(255,170,60,.32)"); gl.addColorStop(1,"rgba(255,170,60,0)");
  ctx.fillStyle=gl; ctx.fillRect(x-64,y-74,128,128);
  ctx.fillStyle="#241812"; ctx.fillRect(x-14,y+2,28,8); ctx.fillRect(x-4,y+10,8,10); // bowl + stem
  const fl=Math.sin(t*13+x)*0.5+Math.sin(t*29+y)*0.5, fh=13+fl*3;
  ctx.fillStyle="#d8542e"; ctx.fillRect(x-9,y-fh,18,fh);
  ctx.fillStyle="#f2913a"; ctx.fillRect(x-7,y-fh+2,14,fh-3);
  ctx.fillStyle="#ffd76a"; ctx.fillRect(x-4,y-fh+5,8,7);
  ctx.fillStyle="#fff3b0"; ctx.fillRect(x-2,y-fh+8,4,4);
}
function proj(x,y){
  if(view==="iso") return iso(x,y);
  return [TROOM.x+x*TROOM.tile, TROOM.y+y*TROOM.tile];
}
function screenDir(fx,fy){ // world facing vector -> screen vector (for swing arc)
  if(view==="iso"){ const vx=(fx-fy), vy=(fx+fy)*0.5; const m=Math.hypot(vx,vy)||1; return [vx/m,vy/m]; }
  const m=Math.hypot(fx,fy)||1; return [fx/m,fy/m];
}

// ---------------- entities + combat ----------------
let view="iso";
const SWING_DUR=0.32, GUARD_DUR=0.40, PERFECT_WIN=0.22, ROLL_DUR=0.42;
function mkFoe(kind,x,y,hp){
  return {kind,x,y,r:kind==="boss"?0.24:0.16,face:"down",fx:0,fy:1,moving:false,animT:0,
    hp,maxHp:hp,state:"idle",t:0,cd:0,flashT:0,kbx:0,kby:0,dead:false,corpseRot:0,
    lockX:0,lockY:1,struck:false,enraged:false,active:kind!=="boss",windupDur:kind==="boss"?0.42:0.50,strikeDur:0.18};
}
const hero={kind:"player",x:0.65,y:2.35,r:0.16,face:"down",fx:0,fy:1,moving:false,animT:0,swingT:0,swingCd:0,swingHitDone:false,
  hp:5,maxHp:5,guardAge:9,parryAnimT:0,rollT:0,rollCd:0,rollDx:0,rollDy:1,invulnT:0,flashT:0,kbx:0,kby:0,dead:false,corpseRot:1};
const knight=mkFoe("knight",2.4,0.6,4);
const boss=mkFoe("boss",0.6,0.6,12);
const foes=[knight,boss];
let bossSpawnT=-1, bossSpawned=false, encounterOver=false;
let execAnim=null; // {t,foe,struck,killed,hx0,hy0,tx,ty} staged execution timeline (0.9s)
let parries=0, open=false, rafId=0, lastTs=0, elapsed=0, hitstopT=0, slowT=0, shakeT=0;
const floaters=[];   // {x,y(world),h(px head offset),t,text,col}
const particles=[];  // {x,y,vx,vy,t,life,col,size} world-tile positions, blocky
const banners=[];    // {text,sub,t,col}
const keys={};
let mouseDown=false;

// tiny synth SFX (own ctx, created on first gesture while open)
let actx=null;
function ensureAudio(){
  if(actx) { if(actx.state==="suspended") actx.resume().catch(()=>{}); return; }
  try{ actx=new (window.AudioContext||window.webkitAudioContext)(); }catch(e){ actx=null; }
}
function tone(f0,f1,dur,type,vol){
  if(!actx) return;
  const t0=actx.currentTime, o=actx.createOscillator(), g=actx.createGain();
  o.type=type; o.frequency.setValueAtTime(f0,t0); o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t0+dur);
  g.gain.setValueAtTime(vol,t0); g.gain.exponentialRampToValueAtTime(0.001,t0+dur);
  o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0+dur+0.02);
}
function noiseBurst(dur,vol,fc){
  if(!actx) return;
  const t0=actx.currentTime, len=Math.max(1,(dur*actx.sampleRate)|0);
  const buf=actx.createBuffer(1,len,actx.sampleRate), d=buf.getChannelData(0);
  for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*(1-i/len);
  const src=actx.createBufferSource(); src.buffer=buf;
  const f=actx.createBiquadFilter(); f.type="bandpass"; f.frequency.value=fc; f.Q.value=0.8;
  const g=actx.createGain(); g.gain.setValueAtTime(vol,t0); g.gain.exponentialRampToValueAtTime(0.001,t0+dur);
  src.connect(f).connect(g).connect(actx.destination); src.start(t0);
}
function snd(name){
  if(!actx) return;
  if(name==="swing"){ noiseBurst(0.13,0.14,1600); }
  else if(name==="hit"){ noiseBurst(0.08,0.22,700); tone(160,70,0.09,"triangle",0.16); }
  else if(name==="clang"){ tone(2100,1700,0.16,"square",0.06); tone(3200,2600,0.10,"square",0.04); noiseBurst(0.06,0.14,3200); }
  else if(name==="parry"){ tone(2600,2200,0.22,"square",0.07); tone(3900,3400,0.16,"square",0.05); noiseBurst(0.07,0.16,3600); }
  else if(name==="hurt"){ tone(220,80,0.18,"sawtooth",0.14); noiseBurst(0.1,0.16,500); }
  else if(name==="die"){ tone(180,40,0.4,"sawtooth",0.16); noiseBurst(0.25,0.2,300); }
  else if(name==="exec"){ noiseBurst(0.2,0.26,900); tone(120,35,0.35,"triangle",0.2); tone(2400,1800,0.12,"square",0.05); }
  else if(name==="roll"){ noiseBurst(0.16,0.1,900); }
  else if(name==="guard"){ tone(700,500,0.05,"square",0.04); }
  else if(name==="bossSpawn"){ tone(65,55,0.7,"sawtooth",0.16); tone(98,82,0.7,"sawtooth",0.12); noiseBurst(0.4,0.08,200); }
}

function faceFromVec(a,vx,vy){
  if(Math.hypot(vx,vy)<1e-4) return;
  a.fx=vx; a.fy=vy;
  const [sx,sy]=screenDir(vx,vy);
  if(Math.abs(sy)>=Math.abs(sx)) a.face = sy>0?"down":"up";
  else a.face = sx>0?"right":"left";
}
function frameOf(a){
  if(!a.moving) return 0;
  return (Math.floor(a.animT*7)%2===0)?1:2;
}
function moveActor(a,dt,speed,tx,ty){
  const dx=tx-a.x, dy=ty-a.y, d=Math.hypot(dx,dy);
  if(d<0.03){ a.moving=false; return true; }
  const step=Math.min(d,speed*dt);
  a.x+=dx/d*step; a.y+=dy/d*step;
  a.moving=true; a.animT+=dt;
  faceFromVec(a,dx/d,dy/d);
  return d<0.06;
}
function separate(list){
  for(let i=0;i<list.length;i++) for(let j=i+1;j<list.length;j++){
    const a=list[i], b=list[j];
    let dx=b.x-a.x, dy=b.y-a.y, d=Math.hypot(dx,dy), min=a.r+b.r+0.04;
    if(d<min&&d>1e-4){ const push=(min-d)/2; dx/=d; dy/=d;
      a.x=clamp(a.x-dx*push,0.3,2.7); a.y=clamp(a.y-dy*push,0.3,2.7);
      b.x=clamp(b.x+dx*push,0.3,2.7); b.y=clamp(b.y+dy*push,0.3,2.7);
    }
  }
}
function headH(a){ return a.kind==="boss"?135 : a.kind==="knight"?105 : 95; }
function addFloater(a,text,col){ floaters.push({x:a.x,y:a.y,h:headH(a),t:0,text,col:col||"#f2ede2"}); }
function addBanner(text,sub,col){ banners.length=0; banners.push({text,sub:sub||"",t:0,col:col||"#ffd76a"}); }
function burst(x,y,n,col,speed,life,size){
  for(let i=0;i<n;i++){
    const ang=Math.random()*Math.PI*2, sp=speed*(0.3+Math.random()*0.7);
    particles.push({x,y,vx:Math.cos(ang)*sp,vy:Math.sin(ang)*sp,t:0,life:life*(0.6+Math.random()*0.6),col,size:size||3});
  }
}
function sparks(x,y){
  for(let i=0;i<10;i++){
    const ang=Math.random()*Math.PI*2, sp=1.4*(0.4+Math.random()*0.8);
    particles.push({x,y,vx:Math.cos(ang)*sp,vy:Math.sin(ang)*sp,t:0,life:0.35,col:Math.random()<0.5?"#ffd76a":"#fff3b0",size:3});
  }
}
function windupDurOf(e){ return (e.kind==="boss"&&e.enraged)?0.30:e.windupDur; }
function resetEncounter(){
  hero.x=0.65; hero.y=2.35; hero.hp=hero.maxHp; hero.dead=false; hero.swingT=0; hero.swingCd=0;
  hero.rollT=0; hero.rollCd=0; hero.guardAge=9; hero.invulnT=0; hero.flashT=0; hero.kbx=0; hero.kby=0; hero.face="down"; hero.fx=0; hero.fy=1;
  const k=mkFoe("knight",2.4,0.6,4); Object.assign(knight,k);
  const b=mkFoe("boss",0.6,0.6,12); Object.assign(boss,b);
  bossSpawnT=-1; bossSpawned=false; encounterOver=false;
  execAnim=null; hero.parryAnimT=0;
  floaters.length=0; particles.length=0; banners.length=0;
  hitstopT=0; slowT=0; shakeT=0; parries=0;
}
function spawnBoss(){
  boss.active=true; bossSpawned=true;
  boss.x=0.6; boss.y=0.6; boss.state="idle"; boss.t=0;
  addBanner("THE CHAMPION","comes for you","#ff9a3d");
  burst(boss.x,boss.y,16,"#9a8a72",1.4,0.5,3);
  shakeT=0.3; snd("bossSpawn");
}
function killFoe(e,exec){
  e.dead=true; e.state="dead"; e.moving=false;
  e.corpseRot=Math.random()<0.5?1:3; // always lying horizontal (90/270), never upright
  burst(e.x,e.y-0.15,exec?22:14,"#8e1f16",exec?2.0:1.3,0.6,4);
  snd("die");
  if(e.kind==="knight"&&!bossSpawned&&bossSpawnT<0){
    bossSpawnT=2.0; // boss arrives 2s after the knight falls
    addBanner("THE KNIGHT FALLS","something massive stirs...","#e8dcc0");
  }
  if(e.kind==="boss"){
    encounterOver=true;
    addBanner(exec?"CHAMPION EXECUTED":"CHAMPION FELLED","press R to run it back","#ffd76a");
  }
}
function damageFoe(e,dmg,stunned){
  e.hp-=dmg; e.flashT=0.12;
  const dx=e.x-hero.x, dy=e.y-hero.y, d=Math.hypot(dx,dy)||1;
  const ks=e.kind==="boss"?0.4:1.0;
  e.kbx+=dx/d*1.15*ks; e.kby+=dy/d*1.15*ks;
  burst(e.x,e.y-0.2,e.kind==="boss"?10:7,"#8e1f16",1.25,0.45,3);
  addFloater(e,""+dmg,stunned?"#ffd76a":"#f2ede2");
  snd(stunned?"parry":"hit");
  hitstopT=Math.max(hitstopT,stunned?0.09:0.045);
}
// staged execution: hero steps in (0-0.3s), foe kneels stunned, hero winds up (0.3-0.55),
// slash lands at 0.55 (blood + slow-mo + EXECUTED floater), corpse at 0.62, done 0.9
function startExec(e){
  const dx=e.x-hero.x, dy=e.y-hero.y, d=Math.hypot(dx,dy)||1;
  execAnim={t:0,foe:e,struck:false,killed:false,
    hx0:hero.x,hy0:hero.y,
    tx:clamp(e.x-dx/d*0.52,0.28,2.72), ty:clamp(e.y-dy/d*0.52,0.28,2.72)};
  hero.swingT=0; hero.swingCd=Math.max(hero.swingCd,0.9);
  hitstopT=0; slowT=0;
  faceFromVec(hero,dx,dy);
  snd("guard");
}
function tickExec(dtRaw){
  if(!execAnim) return;
  const e=execAnim.foe, t=execAnim.t+=dtRaw;
  if(t<0.3){
    const q=t/0.3, s=q*q*(3-2*q);
    hero.x=lerp(execAnim.hx0,execAnim.tx,s); hero.y=lerp(execAnim.hy0,execAnim.ty,s);
    hero.moving=true; hero.animT+=dtRaw;
  } else hero.moving=false;
  faceFromVec(hero,e.x-hero.x,e.y-hero.y);
  if(!execAnim.struck&&t>=0.55){
    execAnim.struck=true; e.hp=0; e.flashT=0.15;
    burst(e.x,e.y-0.25,26,"#a8231a",2.4,0.7,4);
    sparks(e.x,e.y-0.25);
    slowT=0.5; shakeT=Math.max(shakeT,0.3);
    addFloater(e,"EXECUTED!","#ffd76a");
    snd("exec");
  }
  if(!execAnim.killed&&t>=0.62){ execAnim.killed=true; killFoe(e,true); }
  if(t>=0.9){ execAnim=null; hero.moving=false; hero.invulnT=Math.max(hero.invulnT,0.5); }
}
function resolveSwingHit(e){
  const stunned=e.state==="stunned";
  const dmg=3;
  if(stunned&&dmg>=e.hp){
    if(e.kind==="boss"&&e.hp>e.maxHp*0.3){
      // CLASH: healthy boss shrugs off the execution — both hurled apart
      e.hp=Math.max(1,e.hp-dmg); e.flashT=0.12;
      e.state="recover"; e.t=0.45; e.cd=0.7;
      const dx=e.x-hero.x, dy=e.y-hero.y, d=Math.hypot(dx,dy)||1;
      e.kbx+=dx/d*2.2; e.kby+=dy/d*2.2;
      hero.kbx-=dx/d*1.6; hero.kby-=dy/d*1.6;
      addFloater(e,"CLASHED APART!","#ff9a3d");
      sparks(e.x-dx/d*0.3,e.y-dy/d*0.3);
      hitstopT=Math.max(hitstopT,0.12); shakeT=Math.max(shakeT,0.2);
      snd("clang");
      return;
    }
    startExec(e); return;
  }
  damageFoe(e,stunned?dmg:1,stunned);
  if(e.hp<=0){ killFoe(e,false); return; }
  if(!stunned&&e.state!=="windup"&&e.state!=="strike"){ e.state="recover"; e.t=0.3; }
}
function resolveSwing(){
  if(hero.dead) return;
  for(const e of foes){
    if(!e.active||e.dead) continue;
    const dx=e.x-hero.x, dy=e.y-hero.y, d=Math.hypot(dx,dy);
    const reach=e.kind==="boss"?1.95:1.75; // hero long sword: ~2x swing range
    if(d>reach) continue;
    const dot=(dx/(d||1))*hero.fx+(dy/(d||1))*hero.fy;
    if(dot<0.12) continue;
    resolveSwingHit(e);
  }
}
function resolveFoeStrike(e){
  if(hero.dead||hero.invulnT>0) return;
  const dx=hero.x-e.x, dy=hero.y-e.y, d=Math.hypot(dx,dy)||1;
  const reach=e.kind==="boss"?0.95:0.82;
  const facingDot=(dx/d)*e.lockX+(dy/d)*e.lockY;
  if(d>reach||facingDot<0.1) return;
  if(hero.rollT>0){ addFloater(hero,"DODGED!","#bfe3ff"); return; }
  // guard only works roughly facing the attacker
  const heroFaceDot=-(dx/d)*hero.fx-(dy/d)*hero.fy;
  if(hero.guardAge<=GUARD_DUR&&heroFaceDot>-0.35){
    hero.guardAge=9;
    hero.parryAnimT=hero._lastGuardPerfect?0.30:0.24; // guard->parry/deflect flourish pose
    const mx=e.x+(dx/d)*0.3, my=e.y+(dy/d)*0.3;
    sparks(mx,my);
    if(hero._lastGuardPerfect){
      e.state="stunned"; e.t=e.kind==="boss"?1.6:2.5; e.flashT=0.06; e.moving=false;
      parries++;
      addFloater(hero,"PARRIED!","#ffd76a");
      snd("parry"); hitstopT=Math.max(hitstopT,0.1); slowT=Math.max(slowT,0.22);
    } else {
      e.state="recover"; e.t=0.55; e.cd=0.7;
      e.kbx-=dx/d*0.9; e.kby-=dy/d*0.9;
      addFloater(hero,"DEFLECTED!","#f7dc6f");
      snd("clang"); hitstopT=Math.max(hitstopT,0.05);
    }
    return;
  }
  hero.hp-=1; hero.flashT=0.15; hero.invulnT=0.6; shakeT=Math.max(shakeT,0.2);
  hero.kbx+=dx/d*1.5; hero.kby+=dy/d*1.5;
  burst(hero.x,hero.y-0.2,12,"#8e1f16",1.6,0.5,3);
  addFloater(hero,"HIT!","#ff6a5e");
  snd("hurt");
  if(hero.hp<=0){
    hero.dead=true; hero.corpseRot=Math.random()<0.5?1:3; // lying horizontal, never upright
    burst(hero.x,hero.y-0.15,24,"#a8231a",2.0,0.7,4);
    addBanner("YOU DIED","press R to try again","#ff6a5e");
    snd("die");
  }
}
function trySwing(){
  if(!open||hero.dead||execAnim||hero.rollT>0||hero.swingCd>0) return;
  hero.swingT=SWING_DUR; hero.swingCd=0.5; hero.swingHitDone=false;
  snd("swing");
}
function tryGuard(){
  if(!open||hero.dead||execAnim||hero.rollT>0) return;
  hero.guardAge=0; hero._lastGuardPerfect=true; // refined by age at impact via _guardAgeAtPress timing below
  hero._guardPressT=elapsed;
  snd("guard");
}
function tryRoll(){
  if(!open||hero.dead||execAnim||hero.rollCd>0) return;
  hero.rollT=ROLL_DUR; hero.rollCd=ROLL_DUR+0.6;
  // roll in current input direction if held, else facing
  let ix=0,iy=0;
  if(keys.KeyA||keys.ArrowLeft) ix-=1;
  if(keys.KeyD||keys.ArrowRight) ix+=1;
  if(keys.KeyW||keys.ArrowUp) iy-=1;
  if(keys.KeyS||keys.ArrowDown) iy+=1;
  let wx=hero.fx, wy=hero.fy;
  if(ix||iy){
    const m=Math.hypot(ix,iy); ix/=m; iy/=m;
    if(view==="iso"){ wx=(ix/1+iy/0.5)/2; wy=(iy/0.5-ix/1)/2; const wm=Math.hypot(wx,wy)||1; wx/=wm; wy/=wm; }
    else { wx=ix; wy=iy; }
  }
  hero.rollDx=wx; hero.rollDy=wy;
  hero.swingT=0;
  snd("roll");
}
function updateFoe(e,dt){
  if(!e.active||e.dead) return;
  if(e.flashT>0) e.flashT-=dt;
  if(e.cd>0) e.cd-=dt;
  // knockback slide (decaying)
  if(Math.abs(e.kbx)>0.001||Math.abs(e.kby)>0.001){
    e.x=clamp(e.x+e.kbx*dt,0.28,2.72); e.y=clamp(e.y+e.kby*dt,0.28,2.72);
    const dec=Math.exp(-6*dt); e.kbx*=dec; e.kby*=dec;
  }
  if(e.kind==="boss"&&!e.enraged&&e.hp>0&&e.hp<=e.maxHp/2){
    e.enraged=true;
    addFloater(e,"ENRAGED!","#ff6a5e");
    addBanner("THE CHAMPION ENRAGES","","#ff6a5e");
    snd("bossSpawn");
  }
  const d=dist2(e.x,e.y,hero.x,hero.y);
  const sight=e.kind==="boss"?3.2:2.3;
  if(hero.dead){ e.moving=false; if(e.state!=="dead") e.state="idle"; return; }
  if(e.state==="idle"){
    e.moving=false;
    if(d<sight){ faceFromVec(e,hero.x-e.x,hero.y-e.y); e.state="chase"; }
  } else if(e.state==="chase"){
    const sp=e.kind==="boss"?(e.enraged?1.18:0.98):0.92;
    const trig=e.kind==="boss"?0.62:0.55;
    faceFromVec(e,hero.x-e.x,hero.y-e.y);
    if(d>trig) moveActor(e,dt,sp,hero.x,hero.y);
    else {
      e.moving=false;
      if(e.cd<=0){
        e.state="windup"; e.t=windupDurOf(e);
        e.lockX=hero.fx; e.lockY=hero.fy;
        const dx=hero.x-e.x, dy=hero.y-e.y, m=Math.hypot(dx,dy)||1;
        e.lockX=dx/m; e.lockY=dy/m;
      }
    }
    if(d>sight+0.9&&e.kind==="knight") e.state="idle";
  } else if(e.state==="windup"){
    e.t-=dt; e.moving=false;
    if(e.t>0.15) faceFromVec(e,hero.x-e.x,hero.y-e.y);
    if(e.t<=0){
      e.state="strike"; e.t=e.strikeDur; e.struck=false;
      const m=Math.hypot(e.fx,e.fy)||1; e.lockX=e.fx/m; e.lockY=e.fy/m;
    }
  } else if(e.state==="strike"){
    e.t-=dt;
    const lungeSp=e.t>e.strikeDur*0.45?2.6:0.7;
    e.x=clamp(e.x+e.lockX*lungeSp*dt,0.28,2.72);
    e.y=clamp(e.y+e.lockY*lungeSp*dt,0.28,2.72);
    e.moving=true; e.animT+=dt;
    if(!e.struck&&e.t<=0.08){ e.struck=true; resolveFoeStrike(e); }
    if(e.t<=0){ e.state="recover"; e.t=0.45; e.cd=e.kind==="boss"?0.7:0.8; e.moving=false; }
  } else if(e.state==="recover"){
    e.t-=dt; e.moving=false;
    if(e.t<=0) e.state="chase";
  } else if(e.state==="stunned"){
    e.t-=dt; e.moving=false;
    if(e.t<=0){ e.state="chase"; e.cd=0.25; }
  }
}
function update(dtRaw){
  let dt=dtRaw;
  if(hitstopT>0){ hitstopT-=dtRaw; dt*=0.15; }
  else if(slowT>0){ slowT-=dtRaw; dt*=0.3; }
  if(shakeT>0) shakeT=Math.max(0,shakeT-dtRaw);
  elapsed+=dt;
  // boss arrival timer (2s after knight falls)
  if(bossSpawnT>0){
    bossSpawnT-=dtRaw;
    if(bossSpawnT<=0){ bossSpawnT=-1; spawnBoss(); }
  }
  // guard perfect flag: perfect iff impact lands within PERFECT_WIN of the press
  hero.guardAge+=dt;
  hero._lastGuardPerfect = (elapsed-(hero._guardPressT||-99))<=PERFECT_WIN;
  if(hero.invulnT>0) hero.invulnT-=dt;
  if(hero.parryAnimT>0) hero.parryAnimT-=dt;
  if(hero.flashT>0) hero.flashT-=dt;
  if(hero.swingCd>0) hero.swingCd-=dt;
  if(hero.rollCd>0) hero.rollCd-=dt;
  // hero movement (frozen during a staged execution)
  if(execAnim){ tickExec(dtRaw); }
  else if(!hero.dead){
    let ix=0, iy=0;
    if(keys.KeyA||keys.ArrowLeft) ix-=1;
    if(keys.KeyD||keys.ArrowRight) ix+=1;
    if(keys.KeyW||keys.ArrowUp) iy-=1;
    if(keys.KeyS||keys.ArrowDown) iy+=1;
    let wx=0, wy=0, hasInput=(ix!==0||iy!==0);
    if(hasInput){
      const m=Math.hypot(ix,iy); ix/=m; iy/=m;
      if(view==="iso"){ wx=(ix/1+iy/0.5)/2; wy=(iy/0.5-ix/1)/2; const wm=Math.hypot(wx,wy)||1; wx/=wm; wy/=wm; }
      else { wx=ix; wy=iy; }
    }
    if(hero.rollT>0){
      hero.rollT-=dt;
      const rs=3.1*(0.45+0.55*Math.max(0,hero.rollT/ROLL_DUR));
      hero.x=clamp(hero.x+hero.rollDx*rs*dt,0.28,2.72);
      hero.y=clamp(hero.y+hero.rollDy*rs*dt,0.28,2.72);
      hero.moving=true; hero.animT+=dt;
      faceFromVec(hero,hero.rollDx,hero.rollDy);
      if(Math.random()<0.5) particles.push({x:hero.x,y:hero.y,vx:0,vy:0,t:0,life:0.3,col:"#9a8a72",size:3});
    } else if(hasInput){
      const HS=1.75;
      hero.x=clamp(hero.x+wx*HS*dt,0.28,2.72);
      hero.y=clamp(hero.y+wy*HS*dt,0.28,2.72);
      hero.moving=true; hero.animT+=dt;
      faceFromVec(hero,wx,wy);
    } else hero.moving=false;
    // knockback slide
    if(Math.abs(hero.kbx)>0.001||Math.abs(hero.kby)>0.001){
      hero.x=clamp(hero.x+hero.kbx*dt,0.28,2.72); hero.y=clamp(hero.y+hero.kby*dt,0.28,2.72);
      const dec=Math.exp(-6*dt); hero.kbx*=dec; hero.kby*=dec;
    }
    // hold-to-swing
    if(mouseDown&&hero.swingCd<=0&&hero.rollT<=0) trySwing();
    // swing timeline + hit resolution at p=0.5
    if(hero.swingT>0){
      hero.swingT-=dt;
      const p=1-Math.max(0,hero.swingT)/SWING_DUR;
      if(!hero.swingHitDone&&p>=0.5){ hero.swingHitDone=true; resolveSwing(); }
      if(hero.swingT<=0) hero.swingT=0;
    }
  }
  if(!execAnim) for(const e of foes) updateFoe(e,dt); // foes frozen during execution
  const solids=[hero,...foes.filter(e=>e.active&&!e.dead)].filter(a=>!a.dead);
  separate(solids);
  for(let i=particles.length-1;i>=0;i--){
    const p=particles[i]; p.t+=dt;
    if(p.t>p.life){ particles.splice(i,1); continue; }
    p.x+=p.vx*dt; p.y+=p.vy*dt;
    const dec=Math.exp(-4*dt); p.vx*=dec; p.vy*=dec;
  }
  for(let i=floaters.length-1;i>=0;i--){ floaters[i].t+=dt; if(floaters[i].t>0.85) floaters.splice(i,1); }
  for(let i=banners.length-1;i>=0;i--){ banners[i].t+=dtRaw; if(banners[i].t>2.4) banners.splice(i,1); }
}
function spriteFor(a){
  const set=SPRITES[a.kind][a.face];
  let poseName="idle";
  if(a.kind==="player"){
    if(hero.rollT<=0&&hero.swingT>0){
      const p=1-Math.max(0,hero.swingT)/SWING_DUR;
      poseName=p<0.36?"windup":p<0.82?"slash":"settle";
    } else if(execAnim){
      const t=execAnim.t;
      poseName=t<0.30?"idle":t<0.55?"windup":t<0.78?"slash":"settle";
    } else if(hero.parryAnimT>0) poseName="parry";
    else if(hero.guardAge<=GUARD_DUR) poseName="guard";
  } else {
    if(a.state==="windup") poseName="windup";
    else if(a.state==="strike") poseName="slash";
  }
  const sheet=set[poseName];
  const idx=poseName==="idle"?frameOf(a):Math.min(frameOf(a),sheet.length-1);
  return sheet[idx];
}
function drawPixelShadow(a,sx,sy){
  const sh=SHADOWS[a.kind];
  const w=sh.width*S, h=sh.height*S;
  ctx.drawImage(sh,sx-w/2,sy+2-h,w,h);
}
const POOLS={};
for(const kind of ["player","knight","boss"]){
  const wPx=kind==="boss"?24:17, hPx=kind==="boss"?8:6;
  POOLS[kind]=makeShadowSprite(wPx,hPx,"rgba(110,24,18,.85)");
}
function drawPool(a,sx,sy){
  const pool=POOLS[a.kind];
  const w=pool.width*S*1.5, h=pool.height*S*1.5;
  ctx.save();
  ctx.globalAlpha=0.85;
  ctx.drawImage(pool,sx-w/2,sy+3-h,w,h);
  ctx.restore();
}
function drawCorpse(a){
  const [sx,sy]=proj(a.x,a.y);
  drawPool(a,sx,sy);
  const img=CORPSES[a.kind][a.corpseRot];
  // corpseRot is always 1 or 3: body lies horizontal, centred on the spot it fell
  ctx.drawImage(img,sx-img.width*S/2,sy-img.height*S/2+6,img.width*S,img.height*S);
}
function drawActor(a){
  const [sx,sy]=proj(a.x,a.y);
  drawPixelShadow(a,sx,sy);
  let img=spriteFor(a);
  if(a.flashT>0) img=flashOf(img);
  const bob=a.moving?(frameOf(a)===2?-2:0):Math.round(Math.sin(elapsed*2+a.x*7)*1);
  // windup/strike lean (few px along facing, snapped)
  let leanX=0, leanY=0;
  if(a.kind!=="player"){
    const [dx2,dy2]=screenDir(a.fx,a.fy);
    if(a.state==="windup"){ const pr=1-Math.max(0,a.t)/Math.max(0.01,windupDurOf(a)); leanX=-dx2*4*pr; leanY=-dy2*4*pr; }
    else if(a.state==="strike"){ leanX=dx2*5; leanY=dy2*5; }
  }
  const cx=Math.round((sx-img.width*S/2+leanX)/3)*3;
  let cy=Math.round((sy-img.height*S+bob+leanY)/3)*3;
  if(execAnim&&a===execAnim.foe&&!a.dead) cy+=9; // victim kneels during the execution
  const dw=img.width*S, dh=img.height*S;
  if(a.kind==="player"&&hero.rollT>0){
    // pixel-tumble: rotation snapped to 45-degree steps, smoothing off = crunchy pixels
    const prog=1-Math.max(0,hero.rollT)/ROLL_DUR;
    const ang=Math.round(prog*Math.PI*2/(Math.PI/4))*(Math.PI/4)*(screenDir(hero.rollDx,hero.rollDy)[0]<0?-1:1);
    ctx.save();
    ctx.translate(sx,sy-dh/2);
    ctx.rotate(ang);
    ctx.drawImage(img,-dw/2,-dh/2,dw,dh);
    ctx.restore();
  } else {
    ctx.drawImage(img,cx,cy,dw,dh);
  }
  // parry/deflect glint blocks at the blade while the flourish plays
  if(a.kind==="player"&&hero.parryAnimT>0){
    const [dx2,dy2]=screenDir(hero.fx,hero.fy);
    ctx.fillStyle="#ffd76a";
    for(let i=0;i<3;i++){
      const off=26+i*12;
      const gx=Math.round((sx+dx2*off+(i-1)*9)/3)*3, gy=Math.round((sy-dh*0.55+dy2*off+(i%2)*8-6)/3)*3;
      ctx.fillRect(gx-3,gy-3,6,6);
    }
  }
  if(a.kind==="boss"&&a.enraged&&!a.dead){
    ctx.save(); ctx.globalAlpha=0.25;
    const ri=flashOf(spriteFor(a));
    ctx.drawImage(ri,cx,cy,dw,dh);
    ctx.restore();
  }
  // stunned stars: gold pixel blocks orbiting the head
  if(a.kind!=="player"&&a.state==="stunned"){
    const hx=sx, hy=sy-dh-10;
    ctx.fillStyle="#ffd76a";
    for(let i=0;i<3;i++){
      const ang=elapsed*5+i*Math.PI*2/3;
      const bx=Math.round((hx+Math.cos(ang)*26)/3)*3, by=Math.round((hy+Math.sin(ang)*8)/3)*3;
      ctx.fillRect(bx-3,by-3,6,6);
    }
  }
  // windup "!" marker (pixel font)
  if(a.kind!=="player"&&a.state==="windup"){
    const hx=sx, hy=sy-dh-36;
    ctx.font="20px 'Press Start 2P',monospace"; ctx.textAlign="center";
    ctx.lineWidth=5; ctx.strokeStyle="#171208"; ctx.strokeText("!",hx,hy);
    ctx.fillStyle="#ff5252"; ctx.fillText("!",hx,hy);
  }
  return [sx,sy-dh+bob];
}
function drawTelegraph(e){
  const pr=clamp(1-Math.max(0,e.t)/Math.max(0.01,windupDurOf(e)),0,1);
  const remHit=e.t+(e.strikeDur-0.08);
  const col=remHit<=PERFECT_WIN?"#ff7a1a":remHit<=GUARD_DUR?"#f7dc6f":"#e0483c";
  const R0=e.kind==="boss"?0.95:0.82;
  const Rw=R0*(1.3-0.3*pr);
  const [cx,cy]=proj(e.x,e.y);
  let rx,ry;
  if(view==="iso"){ rx=Rw*98; ry=Rw*50; } else { rx=Rw*150; ry=Rw*150; }
  ctx.fillStyle=col;
  const N=72;
  for(let i=0;i<N;i++){
    const ang=i/N*Math.PI*2;
    const bx=Math.round((cx+Math.cos(ang)*rx)/3)*3, by=Math.round((cy+Math.sin(ang)*ry)/3)*3;
    ctx.globalAlpha=0.75;
    ctx.fillRect(bx-3,by-3,6,6);
  }
  ctx.globalAlpha=1;
  // bead sweeps from the front-bottom (visible in iso) around the ring
  const ba=Math.PI/2+pr*Math.PI*2;
  const bx=Math.round((cx+Math.cos(ba)*rx)/3)*3, by=Math.round((cy+Math.sin(ba)*ry)/3)*3;
  ctx.fillStyle="#fff3b0"; ctx.fillRect(bx-5,by-5,10,10);
  ctx.fillStyle=col; ctx.fillRect(bx-3,by-3,6,6);
}
function drawPixelSlash(){
  if(hero.dead||hero.rollT>0||hero.swingT<=0) return;
  const p=1-Math.max(0,hero.swingT)/SWING_DUR;
  if(p<0.36) return; // windup pose only, no trail
  const [hx,hy]=proj(hero.x,hero.y);
  const [dx2,dy2]=screenDir(hero.fx,hero.fy);
  const ang0=Math.atan2(dy2,dx2);
  const cy=hy-50;
  let sweep, alpha;
  if(p<0.82){ sweep=(p-0.36)/0.46; alpha=0.95; }
  else { sweep=1; alpha=0.95*(1-(p-0.82)/0.18); }
  if(alpha<=0) return;
  const ease=sweep*sweep*(3-2*sweep);
  const NB=14;
  for(let i=0;i<NB;i++){
    const f=i/(NB-1);
    if(f>ease+0.08) continue;
    const ang=ang0+(-1.0+2.2*f);
    const r=78+26*Math.sin(f*Math.PI); // long-sword reach swoosh
    const bx=Math.round((hx+Math.cos(ang)*r)/3)*3;
    const by=Math.round((cy+Math.sin(ang)*r*0.82)/3)*3;
    const headness=1-Math.abs(f-ease);
    const sz=Math.max(4,Math.round((6+9*headness)/3)*3);
    ctx.globalAlpha=alpha*(0.35+0.65*headness);
    ctx.fillStyle=(f>ease-0.18&&sweep<1)?"#ffd76a":"#f4f7fa";
    ctx.fillRect(bx-sz/2,by-sz/2,sz,sz);
  }
  ctx.globalAlpha=1;
}
function drawExecSlash(){ // big execution slash blocks from hero toward the victim
  if(!execAnim||execAnim.t<0.55||execAnim.t>=0.82) return;
  const p=(execAnim.t-0.55)/0.27;
  const [hx,hy]=proj(hero.x,hero.y), [fx2,fy2]=proj(execAnim.foe.x,execAnim.foe.y);
  const ang0=Math.atan2(fy2-hy,fx2-hx), cy=hy-50;
  const ease=p*p*(3-2*p), alpha=0.95*(1-Math.max(0,p-0.6)/0.4);
  const NB=14;
  for(let i=0;i<NB;i++){
    const f=i/(NB-1);
    if(f>ease+0.08) continue;
    const ang=ang0+(-1.1+2.4*f);
    const r=82+28*Math.sin(f*Math.PI);
    const bx=Math.round((hx+Math.cos(ang)*r)/3)*3;
    const by=Math.round((cy+Math.sin(ang)*r*0.82)/3)*3;
    const headness=1-Math.abs(f-ease);
    const sz=Math.max(4,Math.round((7+10*headness)/3)*3);
    ctx.globalAlpha=alpha*(0.35+0.65*headness);
    ctx.fillStyle=(f>ease-0.18&&p<1)?"#ffd76a":"#f4f7fa";
    ctx.fillRect(bx-sz/2,by-sz/2,sz,sz);
  }
  ctx.globalAlpha=1;
}
function drawHpBar(a){
  if(a.kind==="player"||a.dead||!a.active) return;
  if(a.hp>=a.maxHp&&a.state==="idle") return;
  const [sx,sy]=proj(a.x,a.y);
  const dh=SPRITES[a.kind].down.idle[0].height*S;
  const segW=a.kind==="boss"?7:11, segH=7, gap=2;
  const total=a.maxHp*(segW+gap)-gap;
  let x=Math.round(sx-total/2), y=sy-dh-20;
  ctx.fillStyle="#171208"; ctx.fillRect(x-3,y-3,total+6,segH+6);
  for(let i=0;i<a.maxHp;i++){
    ctx.fillStyle=i<a.hp?(a.enraged?"#ff7a1a":"#d8483c"):"#4a3520";
    ctx.fillRect(x,y,segW,segH);
    x+=segW+gap;
  }
}
function drawHearts(){
  const pat=["..XX..",".XXXX.","XXXXXX","XXXXXX",".XXXX.","..XX.."];
  const bs=4;
  for(let i=0;i<hero.maxHp;i++){
    const bx=W-24-(hero.maxHp-i)*34, by=16;
    for(let r=0;r<pat.length;r++) for(let c=0;c<pat[r].length;c++){
      if(pat[r][c]!=="X") continue;
      ctx.fillStyle=i<hero.hp?"#d8483c":"#4a3520";
      ctx.fillRect(bx+c*bs,by+r*bs,bs,bs);
    }
  }
  // roll readiness pip under hearts
  const rw=110, rh=8, rx=W-24-rw, ry=48;
  ctx.fillStyle="#171208"; ctx.fillRect(rx-3,ry-3,rw+6,rh+6);
  const frac=clamp(1-Math.max(0,hero.rollCd)/(ROLL_DUR+0.6),0,1);
  ctx.fillStyle=frac>=1?"#ffd76a":"#97751a";
  ctx.fillRect(rx,ry,Math.max(0,Math.round(rw*frac)),rh);
}
function render(){
  ctx.clearRect(0,0,W,H);
  ctx.save();
  if(shakeT>0){
    const m=5*clamp(shakeT/0.3,0,1);
    ctx.translate(Math.round((Math.random()-0.5)*2*m),Math.round((Math.random()-0.5)*2*m));
  }
  if(view==="iso") drawIsoRoom(elapsed); else drawTopRoom(elapsed);
  // corpses + pools on the ground first
  const deadHero=hero.dead;
  if(deadHero) drawCorpse(hero);
  for(const e of foes) if(e.dead) drawCorpse(e);
  // telegraphs on the ground
  for(const e of foes) if(e.active&&!e.dead&&e.state==="windup") drawTelegraph(e);
  // actors depth-sorted (hero hidden when dead -> corpse drawn above)
  const live=[hero,...foes].filter(a=>!a.dead&&!(a.kind!=="player"&&!a.active));
  const sorted=live.sort((a,b)=> view==="iso" ? (a.x+a.y)-(b.x+b.y) : a.y-b.y);
  for(const a of sorted) drawActor(a);
  drawPixelSlash();
  drawExecSlash();
  // blood/dust pixel particles
  for(const p of particles){
    const [sx,sy]=proj(p.x,p.y);
    ctx.globalAlpha=clamp(1-p.t/p.life,0,1);
    ctx.fillStyle=p.col;
    const s=p.size;
    ctx.fillRect(Math.round(sx/3)*3-s/2,Math.round( sy/3)*3-s/2,s,s);
  }
  ctx.globalAlpha=1;
  for(const e of foes) drawHpBar(e);
  drawHearts();
  // floaters
  ctx.font="15px 'Press Start 2P',monospace"; ctx.textAlign="center";
  for(const f of floaters){
    const [sx,sy]=proj(f.x,f.y);
    const yy=sy-f.h-f.t*30;
    ctx.globalAlpha=clamp(1-f.t/0.85,0,1);
    ctx.lineWidth=5; ctx.strokeStyle="#171208"; ctx.strokeText(f.text,sx,yy);
    ctx.fillStyle=f.col; ctx.fillText(f.text,sx,yy);
    ctx.globalAlpha=1;
  }
  // banners (boss arrival / death / execution)
  for(const b of banners){
    const aIn=clamp(b.t/0.25,0,1), aOut=clamp((2.4-b.t)/0.4,0,1), al=Math.min(aIn,aOut);
    ctx.globalAlpha=al;
    ctx.textAlign="center";
    ctx.font="30px 'Press Start 2P',monospace";
    const wdt=ctx.measureText(b.text).width+60;
    ctx.fillStyle="rgba(18,10,8,.82)";
    ctx.fillRect(W/2-wdt/2,H*0.30-42,wdt,72);
    ctx.strokeStyle=b.col; ctx.lineWidth=2; ctx.strokeRect(W/2-wdt/2,H*0.30-42,wdt,72);
    ctx.lineWidth=6; ctx.strokeStyle="#171208"; ctx.strokeText(b.text,W/2,H*0.30+8);
    ctx.fillStyle=b.col; ctx.fillText(b.text,W/2,H*0.30+8);
    if(b.sub){
      ctx.font="13px 'Press Start 2P',monospace";
      ctx.lineWidth=4; ctx.strokeText(b.sub,W/2,H*0.30+24);
      ctx.fillStyle="#e8dcc0"; ctx.fillText(b.sub,W/2,H*0.30+24);
    }
    ctx.globalAlpha=1;
  }
  ctx.restore();
  // view label
  ctx.font="11px 'Press Start 2P',monospace"; ctx.textAlign="left";
  ctx.fillStyle="rgba(232,220,192,.85)";
  ctx.fillText(view==="iso"?"VIEW: ISO 3x3":"VIEW: TOP-DOWN",14,H-12);
  if(bossSpawnT>0){
    ctx.textAlign="center";
    ctx.fillStyle="rgba(255,154,61,.9)";
    ctx.fillText("SOMETHING APPROACHES...",W/2,24);
  }
}

// ---------------- loop / open-close ----------------
function frame(ts){
  if(!open) return;
  rafId=requestAnimationFrame(frame);
  const dt=clamp((ts-lastTs)/1000,0,0.05); lastTs=ts;
  update(dt); render();
}
function openProto(){
  if(open) return;
  open=true; overlay.hidden=false; window.__pix3Open=true;
  lastTs=performance.now();
  rafId=requestAnimationFrame(frame);
}
function closeProto(){
  if(!open) return;
  open=false; overlay.hidden=true; window.__pix3Open=false;
  cancelAnimationFrame(rafId);
}
function setView(v){
  if(v!=="iso"&&v!=="top") return;
  view=v; render();
}
function toggleView(){ setView(view==="iso"?"top":"iso"); }

const exitBtn=document.getElementById("pix3ExitBtn");
const viewBtn=document.getElementById("pix3ViewBtn");
if(exitBtn) exitBtn.addEventListener("click",closeProto);
if(viewBtn) viewBtn.addEventListener("click",()=>{toggleView(); viewBtn.textContent = view==="iso"?"VIEW: TOP-DOWN":"VIEW: ISO 3x3";});
cv.addEventListener("pointerdown",()=>{ ensureAudio(); mouseDown=true; trySwing(); });
window.addEventListener("pointerup",()=>{ mouseDown=false; });

window.addEventListener("keydown",(e)=>{
  if(!open) return;
  ensureAudio();
  if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space"].includes(e.code)) e.preventDefault();
  keys[e.code]=true;
  if(e.code==="Space"&&!e.repeat) tryGuard();
  if((e.code==="ShiftLeft"||e.code==="ShiftRight")&&!e.repeat) tryRoll();
  if(e.code==="KeyR"&&!e.repeat) resetEncounter();
  if(e.code==="KeyT"&&!e.repeat){ toggleView(); if(viewBtn) viewBtn.textContent = view==="iso"?"VIEW: TOP-DOWN":"VIEW: ISO 3x3"; }
  if(e.code==="Escape") closeProto();
});
window.addEventListener("keyup",(e)=>{ keys[e.code]=false; });

window.__pix3={
  open:openProto, close:closeProto, toggleView, setView,
  swing:()=>{ ensureAudio(); trySwing(); }, guard:tryGuard, roll:tryRoll, reset:resetEncounter,
  isOpen:()=>open,
  teleportHero:(x,y)=>{ hero.x=clamp(x,0.28,2.72); hero.y=clamp(y,0.28,2.72); },
  // staging hook for captures: pose(kind, face, x, y[, movingFrame]) — 0 idle, 1 walkA, 2 walkB
  pose:(kind,face,x,y,mf)=>{
    const a = kind==="player"?hero : kind==="knight"?knight : boss;
    if(!a) return;
    a.x=clamp(x,0.28,2.72); a.y=clamp(y,0.28,2.72); a.face=face;
    const fvec={down:[0,1],up:[0,-1],right:[1,0],left:[-1,0]}[face]||[0,1];
    a.fx=fvec[0]; a.fy=fvec[1];
    if(mf){ a.moving=true; a.animT = mf===2?0.2:0.0; } else { a.moving=false; a.animT=0; }
    if(a===knight){ knight.active=true; knight.state="idle"; knight.t=0; knight.dead=false; }
    if(a===boss){ boss.active=true; bossSpawned=true; boss.state="idle"; boss.t=0; boss.dead=false; }
    if(a===hero){ hero.dead=false; execAnim=null; hero.parryAnimT=0; }
    render();
  },
  state:()=>({
    open, view, bossSpawnT:+(bossSpawnT||0).toFixed(2), bossSpawned, encounterOver, parries,
    exec:execAnim?{t:+execAnim.t.toFixed(2),struck:execAnim.struck,killed:execAnim.killed,foe:execAnim.foe.kind}:null,
    hero:{x:+hero.x.toFixed(2),y:+hero.y.toFixed(2),face:hero.face,moving:hero.moving,swingT:+hero.swingT.toFixed(2),hp:hero.hp,guardAge:+hero.guardAge.toFixed(2),guarding:hero.guardAge<=0.40,parryAnimT:+(hero.parryAnimT||0).toFixed(2),rollT:+hero.rollT.toFixed(2),rollCd:+hero.rollCd.toFixed(2),dead:hero.dead,corpseRot:hero.corpseRot},
    knight:{x:+knight.x.toFixed(2),y:+knight.y.toFixed(2),face:knight.face,state:knight.state,moving:knight.moving,hp:knight.hp,active:knight.active,dead:knight.dead,corpseRot:knight.corpseRot,windupRem:knight.state==="windup"?+knight.t.toFixed(2):null},
    boss:{x:+boss.x.toFixed(2),y:+boss.y.toFixed(2),face:boss.face,moving:boss.moving,state:boss.state,hp:boss.hp,active:boss.active,dead:boss.dead,enraged:boss.enraged,corpseRot:boss.corpseRot,windupRem:boss.state==="windup"?+boss.t.toFixed(2):null},
    startles:parries,
  }),
};
render(); // paint once behind overlay for first-frame captures
})();
