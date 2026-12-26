// Original layered playable roster. Title artwork is deliberately independent.
import {drawAlternatePlayable} from './playable-art.js';
import {cosmeticPalette,drawCosmeticHat,drawOutfitLayer,drawCharacterGround,drawReadyFootprint} from './cosmetics-art.js';
export {drawPlayerProjectile,drawWeaponEffects} from './playable-art.js';
export const OTTO_APPEARANCE=Object.freeze({
 skin:'#efbb8e',skinLight:'#ffdbac',hair:'#edc86d',hairDark:'#bd9348',eyes:'#4aa8ef',
 hat:'#92bd58',hatDark:'#426b41',shirt:'#34557b',shirtDark:'#253c54',
 shorts:'#eee6ce',shortsDark:'#374448',shoes:'#67b7a5',ink:'#3c4037',
});
const TAU=Math.PI*2;
const oval=(c,x,y,rx,ry,fill,stroke=null,w=2.5)=>{c.beginPath();c.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),0,0,TAU);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke();}};
const line=(c,pts,color,w=3)=>{c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.stroke();};
function cap(c,a,back,side){
 c.beginPath();c.moveTo(-23,-50);c.bezierCurveTo(-23,-70,18,-72,23,-52);c.quadraticCurveTo(0,-44,-23,-50);c.fillStyle=a.hat;c.fill();c.strokeStyle=a.ink;c.lineWidth=2.5;c.stroke();
 line(c,[[-16,-55],[-12,-62],[-2,-65]],'#d5e892',2);
 if(back){line(c,[[-7,-50],[7,-50]],a.hatDark,5);line(c,[[-4,-50],[4,-50]],'#dccb96',2);}
 else{
  const hx=side?9:0;c.save();c.translate(hx,-59);
  line(c,[[0,5],[0,-5]],a.hatDark,3);line(c,[[-1,1],[-5,1],[-5,-3]],a.hatDark,2.4);line(c,[[1,-1],[5,-1],[5,-4]],a.hatDark,2.4);c.restore();
 }
 c.beginPath();c.moveTo(-22,-51);c.quadraticCurveTo(5,-48,side?31:23,-49);c.quadraticCurveTo(side?28:12,-42,-18,-45);c.closePath();c.fillStyle=a.hatDark;c.fill();c.strokeStyle=a.ink;c.lineWidth=2;c.stroke();
}
function head(c,p,a,lookX,lookY,death){
 const side=Math.abs(lookX)>.65,back=lookY<-.55,sign=lookX<0?-1:1;
 c.save();c.scale(sign,1);
 for(const x of [-24,24])oval(c,x,-32,5,7,a.skin,a.ink,2);
 oval(c,0,-35,24,24,a.skin,a.ink,3);oval(c,-6,-34,13,17,a.skinLight);
 if(back){
  oval(c,0,-39,23,20,a.hair,a.hairDark,2);
  for(let i=0;i<7;i++){const q=i*Math.PI/6;oval(c,Math.cos(q)*19,-30+Math.sin(q)*8,5,5,i%2?a.hair:a.hairDark);}
 }else{
  for(const [x,y,r]of [[-21,-48,7],[-14,-54,7],[-5,-55,7],[5,-56,7],[15,-53,7],[22,-47,6]])oval(c,x,y,r,r,a.hair,a.hairDark,1.5);
  const eyeY=-37+(lookY>0?2:-1),nearX=side?14:10,farX=side?-3:-10;
  for(const [x,rx]of [[farX,side?4.5:7.4],[nearX,7.4]]){
   if(death>.12){line(c,[[x-4,eyeY-3],[x+4,eyeY+3]],a.ink,2.6);line(c,[[x+4,eyeY-3],[x-4,eyeY+3]],a.ink,2.6);}
   else{oval(c,x,eyeY,rx,9,'#fff4d9',a.ink,1.8);const gaze=side?2.2:Math.abs(lookX)*2;oval(c,x+gaze,eyeY+lookY*2,3.6,4.8,a.eyes);oval(c,x+gaze+.5,eyeY+lookY*2,1.9,3.2,a.ink);oval(c,x+gaze-1,eyeY-2+lookY*2,1.2,1.4,'#fff');}
  }
  if(side)oval(c,23,-28,5.5,4,a.skinLight,a.ink,1.6);
  else{oval(c,-15,-23,5,2.5,'#e69980');oval(c,15,-23,5,2.5,'#e69980');}
  const mx=side?16:Math.abs(lookX)*5,my=lookY>.55?-18:-22;
  if(p.recoil>.08||death>.12){oval(c,mx,my,side?5:6,3+p.recoil*4,'#493f39',a.ink,1.5);if(!death)oval(c,mx,my+2,3,1.4,'#bcd776');}
  else line(c,[[mx-4,my],[mx,my+2],[mx+4,my]],'#8b5b42',2);
 }
 if(!drawCosmeticHat(c,p.cosmetics?.hat,{y:-53,back,side}))cap(c,a,back,side);c.restore();
}
export function drawGameplayOtto(c,p,t,{appearance,deathProgress=0}={}){
 if(drawAlternatePlayable(c,p,t,{appearance,deathProgress}))return;
 const a=cosmeticPalette({...OTTO_APPEARANCE,...appearance},p.cosmetics),speed=Math.hypot(p.vx||0,p.vy||0),walk=Math.min(1,speed/355);
 const step=p.step||0,bob=Math.abs(Math.sin(step))*2*walk;
 const lookX=p.lookX??p.aimX??0,lookY=p.lookY??p.aimY??1,death=Math.max(0,Math.min(1,deathProgress));
 const fall=death?Math.min(1,death/.6):0;
 drawCharacterGround(c,p,t);
 c.save();c.translate(p.x,p.y-bob+fall*9);c.rotate(Math.sin(step)*.035*walk+fall*1.45);
 if(death>.65)c.globalAlpha=Math.max(.25,1-(death-.65)*1.6);
 else if(!death&&p.invuln>0&&Math.sin(t*35)>.65)c.globalAlpha=.58;
 // Feet, checked shorts and a tiny navy shirt fit the collision footprint.
 const stride=Math.sin(step)*4*walk;
 for(const side of [-1,1]){line(c,[[side*8,-3],[side*9,4+side*stride]],a.ink,7);oval(c,side*9,5+side*stride,7,4,a.shoes,a.ink,2);line(c,[[side*9-4,6+side*stride],[side*9+4,6+side*stride]],'#dce5b9',1.6);}
  oval(c,0,-7,13,12,a.shorts,a.ink,2.5);
 c.save();c.beginPath();c.ellipse(0,-7,12,11,0,0,TAU);c.clip();c.fillStyle=a.shortsDark;
 for(let yy=-16;yy<5;yy+=5)for(let xx=-15;xx<15;xx+=5)if((Math.round(xx/5)+Math.round(yy/5))%2===0)c.fillRect(xx,yy,5,5);c.restore();
  oval(c,0,-14,15,11,a.shirt,a.ink,2.5);
 oval(c,0,-12,4,4,'#c6df73');oval(c,-1,-13,.8,1,a.shirtDark);oval(c,2,-13,.8,1,a.shirtDark);
 drawOutfitLayer(c,p.cosmetics?.outfit);
 for(const side of [-1,1]){const swing=Math.cos(step)*3*walk*side;line(c,[[side*12,-17],[side*18,-7+swing]],a.ink,7);line(c,[[side*12,-17],[side*18,-7+swing]],a.skin,4);}
 c.save();c.translate(-lookX*(p.recoil||0)*1.8,-(p.recoil||0));head(c,p,a,lookX,lookY,death);c.restore();
 c.restore();
 // A quiet footprint makes the collision scale readable without a debug circle.
 drawReadyFootprint(c,p,death);
}

// Draw directly into a roster/wardrobe canvas without changing the live player.
export function drawCharacterPortrait(c,characterId,x,y,size,cosmetics={}){
 c.save();c.translate(x+size*.5,y+size*.86);c.scale(size*.0082,size*.0082);
 drawGameplayOtto(c,{characterId,cosmetics,x:0,y:0,r:23,vx:cosmetics?.trail&&cosmetics.trail!=='none'?100:0,vy:0,lookX:0,lookY:1,aimX:.92,aimY:-.4,step:0,recoil:0,invuln:0,dashTime:0,dashCD:1},1.2);
 c.restore();
}
