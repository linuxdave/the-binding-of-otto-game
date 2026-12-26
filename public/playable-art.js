// Five original companions, directional weapons and projectile silhouettes.
// World-space x/y remains the same 23px foot anchor used by gameplay Otto.
import {cosmeticPalette,drawCosmeticHat,drawOutfitLayer,drawCharacterGround,drawReadyFootprint} from './cosmetics-art.js';
import {robotArmPose} from './weapon-anchors.js';
const TAU=Math.PI*2,INK='#39423f';
const oval=(c,x,y,rx,ry,fill,stroke=null,w=2.3)=>{c.beginPath();c.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),0,0,TAU);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke();}};
const line=(c,points,color,w=2.5)=>{c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.stroke();};
const poly=(c,points,color,stroke=INK,w=2.3)=>{c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke();}};
const box=(c,x,y,w,h,color,r=5,stroke=INK)=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=2.3;c.stroke();}};
const diamond=(c,x,y,r,color)=>poly(c,[[x,y-r],[x+r*.58,y],[x,y+r],[x-r*.58,y]],color,null);
const PALETTES={
 idaho:{skin:'#aac7b5',skinLight:'#d6e6ce',hair:'#e6c171',hairDark:'#a0864e',eyes:'#7fe7f5',shirt:'#597f7d',shirtDark:'#345b5e',shorts:'#82969b',shortsDark:'#415761',shoes:'#547581'},
 dax:{skin:'#f0c49d',skinLight:'#ffdfb6',hair:'#edc86d',hairDark:'#b78d48',eyes:'#56ace3',shirt:'#b96d6a',shirtDark:'#784a55',shorts:'#547488',shortsDark:'#344d63',shoes:'#987857'},
 kieran:{skin:'#956047',skinLight:'#be8460',hair:'#372f37',hairDark:'#211f2a',eyes:'#c5a75c',shirt:'#8972a8',shirtDark:'#514d7b',shorts:'#587779',shortsDark:'#365359',shoes:'#ce9a60'},
 roland:{skin:'#eab491',skinLight:'#ffd0a8',hair:'#3b3037',hairDark:'#242832',eyes:'#748e8b',shirt:'#65857b',shirtDark:'#3a5b59',shorts:'#8d7760',shortsDark:'#4e524e',shoes:'#704e48'},
 billy:{skin:'#8ea976',skinLight:'#b9c788',hair:'#719170',hairDark:'#476755',eyes:'#d9b16a',shirt:'#638b6a',shirtDark:'#3c6654',shorts:'#8f9c68',shortsDark:'#4d6d51',shoes:'#e2d2a2'},
};

function vector(x,y){const length=Math.hypot(x||0,y||0);return length?{x:x/length,y:y/length}:{x:0,y:1};}
function eye(c,x,y,rx,ry,color,dx,dy,dead,robot=false){
 if(robot){box(c,x-rx,y-ry,rx*2,ry*2,dead?'#577879':'#6cd5e4',3,null);if(dead){line(c,[[x-rx+2,y],[x+rx-2,y]],'#263b47',2);}else{box(c,x-2+dx*2,y-ry+2,4,ry*2-4,'#e4fcdb',1,null);}return;}
 oval(c,x,y,rx,ry,'#fff0d5',INK,1.6);
 if(dead){line(c,[[x-4,y-3],[x+4,y+3]],INK,2.1);line(c,[[x+4,y-3],[x-4,y+3]],INK,2.1);}
 else{oval(c,x+dx*2,y+dy*2,3.7,4.8,color);oval(c,x+dx*2+.3,y+dy*2,1.8,3.2,INK);oval(c,x-1+dx*2,y-2+dy*2,1.3,1.4,'#fffdf0');}
}

function curls(c,a,t,back=false){
 // Long separated locks leave the face readable even under an optional hat.
 for(const side of [-1,1])for(let i=0;i<5;i++){
  const x=side*(21+Math.sin(i*1.8)*2),y=-51+i*9;
  oval(c,x,y,8,9,i%2?a.hair:a.hairDark,a.hairDark,1.5);
  line(c,[[x-3,y-4],[x+2,y-3],[x+3,y+1]],'#63505a',1.1);
 }
 if(back){oval(c,0,-36,24,27,a.hair,a.hairDark,2);for(let i=0;i<7;i++){const x=-19+i*6.3;line(c,[[x,-51],[x+Math.sin(i)*3,-34],[x,-13]],i%2?'#55404c':a.hairDark,2.7);}}
}

function humanHead(c,p,a,look,death,t,id){
 const side=Math.abs(look.x)>.65,back=look.y<-.55,sign=look.x<0?-1:1;
 c.save();c.scale(sign,1);
 if(id==='kieran')curls(c,a,t);
 for(const x of [-24,24])oval(c,x,-33,4.5,6.5,a.skin,INK,1.8);
 oval(c,0,-35,id==='roland'?26:24,id==='roland'?23:24,a.skin,INK,2.7);
 oval(c,-7,-35,14,18,a.skinLight);
 if(back){
  if(id==='kieran')curls(c,a,t,true);
  else{oval(c,0,-39,24,22,a.hair,a.hairDark,2);for(let i=-2;i<=2;i++)line(c,[[i*7,-49],[i*7+3,-36],[i*7,-25]],id==='dax'?'#f7d991':'#52424c',1.8);}
 }else{
  if(id==='dax'){
   poly(c,[[-24,-41],[-28,-52],[-15,-56],[-20,-66],[-3,-63],[9,-73],[12,-61],[27,-65],[24,-48],[17,-43],[12,-54],[-7,-47],[-15,-51]],a.hair,a.hairDark,2.3);
   line(c,[[-11,-57],[0,-59],[7,-65]],'#ffe7a3',2.2);
  }else if(id==='roland'){
   poly(c,[[-24,-35],[-27,-48],[-18,-57],[-5,-62],[9,-66],[5,-57],[19,-60],[25,-49],[23,-34],[17,-47],[9,-46],[1,-52],[-9,-47],[-17,-46]],a.hair,a.hairDark,2.1);
   line(c,[[-13,-54],[-4,-56],[4,-59]],'#68515a',2);
  }else{
   for(let i=0;i<7;i++){const x=-21+i*7,y=-53-Math.sin(i/6*Math.PI)*7;oval(c,x,y,7.5,8,a.hair,a.hairDark,1.5);line(c,[[x-3,y-3],[x+2,y-4],[x+4,y]],'#66505c',1.1);}
  }
  const eyeY=-36+(look.y>.5?2:-1),far=side?-3:-10,near=side?14:10;
  eye(c,far,eyeY,side?4.7:7.1,8.2,a.eyes,Math.abs(look.x),look.y,death>.12);
  eye(c,near,eyeY,7.2,8.2,a.eyes,Math.abs(look.x),look.y,death>.12);
  if(id==='dax'){
   for(const [x,rx]of [[far,side?6.5:9.5],[near,9.5]]){c.beginPath();c.ellipse(x,eyeY,rx,10,0,0,TAU);c.strokeStyle='#397dac';c.lineWidth=3.3;c.stroke();line(c,[[x-rx*.45,eyeY-5],[x,eyeY-7]],'#bfe7ec',1.5);}
   line(c,[[far+5,eyeY-1],[near-6,eyeY-1]],'#397dac',2.8);line(c,[[near+9,eyeY-2],[24,-39]],'#397dac',2.5);
  }
  if(id==='roland'){oval(c,-16,-24,7,5,'#efac93');oval(c,16,-24,7,5,'#efac93');}
  if(side)oval(c,24,-27,4.5,3.5,a.skinLight,INK,1.3);
  const mouthX=side?16:Math.abs(look.x)*3,mouthY=-20;
  if(death>.12)oval(c,mouthX,mouthY,5,4,'#65483f');
  else if(p.recoil>.25){oval(c,mouthX,mouthY,5,3.5,'#65483f');line(c,[[mouthX-3,mouthY-2],[mouthX+3,mouthY-2]],'#fff0d5',1.6);}
  else line(c,[[mouthX-4,mouthY],[mouthX,mouthY+2],[mouthX+4,mouthY]],'#845648',1.8);
 }
 drawCosmeticHat(c,p.cosmetics?.hat,{y:-55,back,side});
 c.restore();
}

function heldWeapon(c,id,aim,recoil,t){
 c.save();c.translate(aim.x*19,-33+aim.y*11);c.rotate(Math.atan2(aim.y,aim.x));
 if(id==='dax'){
  c.rotate(-.24+recoil*.65);
  line(c,[[-10,0],[9,0]],INK,9);line(c,[[-9,0],[9,0]],'#986c63',5);
  poly(c,[[11,-9],[49,-11],[64,0],[49,11],[11,9]],'#b7ced0',INK,2.5);
  poly(c,[[14,-6],[48,-8],[59,-1],[15,-1]],'#ecf0df',null);line(c,[[14,1],[50,1]],'#77969e',2);
  line(c,[[8,-15],[12,-11],[12,11],[8,15]],'#d3b276',6);line(c,[[9,-13],[12,-10],[12,10]],'#f5d593',2);
  diamond(c,13,0,5,'#6a9d9e');oval(c,-10,0,4,5,'#d9b477',INK,1.6);
 }else if(id==='kieran'){
  line(c,[[-9,0],[29,0]],INK,6);line(c,[[-9,0],[29,0]],'#c7955e',3.2);
  line(c,[[5,-2],[5,2]],'#e6c287',2.5);line(c,[[12,-2],[12,2]],'#e6c287',2.5);
  oval(c,30,0,8+recoil*3,8+recoil*3,'#a893c965');diamond(c,30,0,8,'#e4c784');oval(c,30,0,4.5,4.5,'#bca2db',INK,1.5);oval(c,31,-1.5,1.7,1.7,'#fff2c7');
  if(recoil>.2){diamond(c,41,-6,3,'#ead697');diamond(c,40,7,2.5,'#c9bce9');}
 }else if(id==='roland'){
  c.rotate(-.16+recoil*.3);
  line(c,[[-10,0],[9,0]],INK,7);line(c,[[-10,0],[9,0]],'#ad7959',4);line(c,[[8,-7],[8,7]],'#d6b377',4);
  poly(c,[[11,-4],[29,-5],[40,0],[28,5],[11,4]],'#b9d0cc',INK,2.2);
  poly(c,[[13,-2],[28,-3],[36,0],[13,0]],'#f0eed8',null);line(c,[[14,1],[29,1]],'#759697',1.5);
  oval(c,-10,0,3,3,'#d6b377',INK,1.3);
 }
 c.restore();
}

function humanoid(c,p,a,look,aim,walk,step,recoil,death,t,id){
 if(id==='kieran')curls(c,a,t);
 const stride=Math.sin(step)*4*walk;
 for(const side of [-1,1]){line(c,[[side*8,-6],[side*9,3+side*stride]],INK,7);oval(c,side*9,4+side*stride,7,4,a.shoes,INK,2);line(c,[[side*9-4,6+side*stride],[side*9+4,6+side*stride]],'#e7d7ac',1.3);}
 oval(c,0,-7,13,11,a.shorts,INK,2.2);
 if(id==='kieran')poly(c,[[-12,-23],[12,-23],[17,-1],[-17,-1]],a.shirt,INK,2.2);
 else oval(c,0,-16,16,12,a.shirt,INK,2.3);
 line(c,[[-13,-8],[13,-8]],a.shirtDark,3);
 if(id==='roland'){line(c,[[-12,-20],[8,-10]],'#e3be85',2.2);oval(c,9,-9,2,2,'#edcf9a');}
 if(id==='dax')poly(c,[[-8,-25],[0,-15],[8,-25],[3,-10],[-5,-10]],'#dba986',null);
 drawOutfitLayer(c,p.cosmetics?.outfit);
 for(const side of [-1,1]){const swing=Math.cos(step)*3*walk*side;line(c,[[side*12,-20],[side*19,-9+swing]],INK,7);line(c,[[side*12,-20],[side*19,-9+swing]],a.skin,4.3);}
 c.save();c.translate(-look.x*recoil*1.8,-recoil);humanHead(c,p,a,look,death,t,id);c.restore();
}

function robot(c,p,a,look,walk,step,recoil,death,t){
 const stride=Math.sin(step)*3*walk,back=look.y<-.55,side=Math.abs(look.x)>.65,sign=look.x<0?-1:1;
 const hands=robotArmPose(p).hands;
 for(const s of [-1,1]){line(c,[[s*9,-7],[s*11,3+s*stride]],INK,8);box(c,s*11-7,1+s*stride,15,7,a.shoes,3);line(c,[[s*11-3,3+s*stride],[s*11+3,3+s*stride]],'#aec1b4',1.5);}
 box(c,-16,-28,32,27,a.shirt,7);line(c,[[-12,-23],[12,-23]],a.skinLight,2);
 box(c,-8,-19,16,13,'#314e55',3);poly(c,[[-2,-17],[4,-17],[0,-12],[5,-12],[-3,-5],[-1,-11],[-6,-11]],'#c6e999',null);
 for(const hand of hands){
  const shoulderX=hand.side*18,elbowX=shoulderX*.55+hand.x*.45,elbowY=-13+(hand.y+13)*.4;
  oval(c,shoulderX,-22,5,5,a.skinLight,INK,2);
  line(c,[[shoulderX,-22],[elbowX,elbowY],[hand.x,hand.y]],INK,8);
  line(c,[[shoulderX,-22],[elbowX,elbowY],[hand.x,hand.y]],a.shirtDark,4.5);
  oval(c,elbowX,elbowY,3.4,3.4,'#b8cec0',INK,1.5);
 }
 drawOutfitLayer(c,p.cosmetics?.outfit,{scale:.94});
 c.save();c.translate(-look.x*recoil*1.6,-recoil);c.scale(sign,1);
 line(c,[[0,-62],[0,-76]],INK,3);oval(c,0,-77,4,4,death?'#8b797a':'#d7df8c',INK,1.5);
 for(const s of [-1,1])box(c,s*26-4,-51,8,15,'#738f8a',3);
 box(c,-24,-65,48,42,a.skin,9);box(c,-20,-63,40,8,a.skinLight,5,null);
 for(const x of [-18,18])oval(c,x,-58,1.4,1.4,'#547870');
 if(back){box(c,-16,-52,32,21,'#577777',4);for(let i=0;i<4;i++)line(c,[[-11,-47+i*4],[11,-47+i*4]],'#adc7b5',1.7);box(c,-8,-29,16,4,'#d3b97c',1,null);}
 else{
  box(c,-21,-54,43,22,'#284952',6);eye(c,side?-4:-10,-43,side?4:6,6,a.eyes,Math.abs(look.x),look.y,death>.12,true);eye(c,side?13:10,-43,6,6,a.eyes,Math.abs(look.x),look.y,death>.12,true);
  line(c,[[-8,-27],[11,-27]],'#496868',3);for(const x of [-4,2,8])line(c,[[x,-29],[x,-25]],'#d1dec5',1.5);
  line(c,[[-17,-61],[-8,-61]],'#f0cc78',3);
 }
 drawCosmeticHat(c,p.cosmetics?.hat,{y:-61,back,side});c.restore();
 // Fists are outside the head silhouette in every aim direction. Their centers
 // exactly match robotHandAnchors, including the shared walking bob and lean.
 for(const hand of hands){
  c.save();c.translate(hand.x,hand.y);c.rotate(Math.atan2(p.aimY||0,p.aimX||0));
  oval(c,0,0,7,7,a.skin,INK,2);line(c,[[-2,-4],[-2,4]],a.skinLight,2);
  oval(c,2,0,3.5,4.5,death?'#68888a':'#a9eff0',INK,1.3);
  if(recoil>.12&&!death){line(c,[[4,-4],[7,-1],[5,2],[9,4]],'#e1ffd2',1.7);oval(c,3,0,6,7,'#bdf3d926');}
  c.restore();
 }
}

function turtleHead(c,p,a,look,recoil,death){
 const hx=look.x*18,hy=-22+look.y*19,side=Math.abs(look.x)>.6,back=look.y<-.6;
 c.save();c.translate(hx,hy);c.scale(look.x<0?-1:1,1);
 oval(c,0,0,17,14,a.skin,INK,2.5);oval(c,side?8:0,4,side?14:16,9,a.skinLight,INK,2);
 if(!back){
  const left=side?0:-8,right=side?12:8;
  for(const x of [left,right]){eye(c,x,-5,side&&x===left?4.5:6,6,a.eyes,Math.abs(look.x),look.y,death>.12);line(c,[[x-5,-12],[x+5,-9]],'#4b5d40',2.6);}
  if(recoil>.1||death>.12){oval(c,side?7:0,6,10,4+recoil*2,'#4b4e37',INK,1.8);for(const x of [-5,0,5])poly(c,[[x+(side?7:0)-2,3],[x+(side?7:0),7],[x+(side?7:0)+2,3]],'#eee2b4',null);}
  else line(c,[[side?0:-10,6],[side?9:0,8],[side?16:10,5]],'#5d6845',2);
  oval(c,side?17:5,0,1.3,1.1,'#647047');oval(c,side?11:-5,0,1.3,1.1,'#647047');
 }else{oval(c,-5,-5,3,2,'#b8ca91');oval(c,5,-6,2.5,2,'#b8ca91');}
 drawCosmeticHat(c,p.cosmetics?.hat,{y:-11,scale:.68,back,side});c.restore();
}

function turtle(c,p,a,look,walk,step,recoil,death,t){
 const behind=look.y<0;
 poly(c,[[-look.x*17,-17-look.y*17],[-look.x*32-look.y*4,-17-look.y*32+look.x*4],[-look.x*23+look.y*6,-17-look.y*23-look.x*6]],a.skin,INK,1.8);
 for(const side of [-1,1])for(const end of [-1,1]){
  const x=side*22,y=-16+end*15+Math.sin(step+side+end)*2.5*walk;oval(c,x,y,8,6,a.skin,INK,2);
  for(let i=0;i<3;i++)line(c,[[x-3+i*3,y+3],[x-3+i*3,y+6]],'#e4d3a1',1.5);
 }
 if(behind)turtleHead(c,p,a,look,recoil,death);
 oval(c,0,-18,27,25,'#b5b77d',INK,2.6);oval(c,0,-21,24,22,a.shirt,INK,2.3);
 poly(c,[[-9,-36],[9,-36],[16,-22],[9,-8],[-9,-8],[-16,-22]],a.shirtDark,INK,1.8);
 poly(c,[[-6,-32],[7,-32],[12,-22],[6,-12],[-6,-12],[-12,-22]],'#8eb38a',null);
 for(let i=0;i<6;i++){const q=i*Math.PI/3;line(c,[[Math.cos(q)*15,-22+Math.sin(q)*15],[Math.cos(q)*24,-22+Math.sin(q)*21]],INK,1.6);}
 oval(c,-8,-34,7,3,'#c5d2a1');drawOutfitLayer(c,p.cosmetics?.outfit,{x:0,y:-21,turtle:true});
 if(!behind)turtleHead(c,p,a,look,recoil,death);
}

export function drawAlternatePlayable(c,p,t,{appearance={},deathProgress=0}={}){
 const id=p.characterId;if(!Object.hasOwn(PALETTES,id))return false;
 const a=cosmeticPalette({...PALETTES[id],...appearance},p.cosmetics),speed=Math.hypot(p.vx||0,p.vy||0),walk=Math.min(1,speed/355),step=p.step||0;
 const look=vector(p.lookX??p.aimX,p.lookY??p.aimY),aim=vector(p.aimX??look.x,p.aimY??look.y),death=Math.max(0,Math.min(1,deathProgress)),fall=death?Math.min(1,death/.6):0,recoil=Math.max(0,Math.min(1.5,p.recoil||0));
 drawCharacterGround(c,p,t,{turtle:id==='billy'});
 c.save();c.translate(p.x,p.y-Math.abs(Math.sin(step))*2*walk+fall*9);c.rotate(Math.sin(step)*.035*walk+fall*(id==='billy'?Math.PI:1.45));
 if(death>.65)c.globalAlpha=Math.max(.25,1-(death-.65)*1.6);else if(!death&&p.invuln>0&&Math.sin(t*35)>.65)c.globalAlpha=.58;
 if(id!=='billy'&&aim.y<-.2)heldWeapon(c,id,aim,recoil,t);
 if(id==='idaho')robot(c,p,a,look,walk,step,recoil,death,t);
 else if(id==='billy')turtle(c,p,a,look,walk,step,recoil,death,t);
 else humanoid(c,p,a,look,aim,walk,step,recoil,death,t,id);
 if(id!=='billy'&&aim.y>=-.2)heldWeapon(c,id,aim,recoil,t);
 c.restore();drawReadyFootprint(c,p,death);return true;
}

export function drawPlayerProjectile(c,s,t){
 const id=s.weaponId;if(!['electric','sword','magic','dagger','shell'].includes(id))return false;
 const r=Math.max(2,Number.isFinite(s.r)?s.r:10),fragment=s.fragment||s.attackKind==='fragment';
 c.save();c.translate(s.x,s.y);c.rotate(Math.atan2(s.vy||0,s.vx||0));
 if(s.ghost)c.globalAlpha=.55;
 if(id==='electric'){
  line(c,[[-r*1.8,0],[-r*.5,-r*.35],[-r*.85,r*.5],[r*.6,-r*.35],[r*1.45,0]],'#67cad460',Math.max(6,r*1.2));
  line(c,[[-r*1.8,0],[-r*.5,-r*.35],[-r*.85,r*.5],[r*.6,-r*.35],[r*1.45,0]],s.color||'#b4f6d2',Math.max(2,r*.42));
  line(c,[[-r*.8,0],[r*.15,-r*.1],[r*.9,0]],'#fbffd5',1.8);diamond(c,r*.7,0,r*.42,'#efffd9');
 }else if(id==='sword'){
  if(!fragment){c.beginPath();c.arc(-r*.2,0,r*.96,-1.15,1.15);c.strokeStyle='#d7eff28c';c.lineWidth=Math.max(3,r*.28);c.stroke();}
  poly(c,[[-r*.8,-r*.25],[r*.55,-r*.31],[r*1.15,0],[r*.55,r*.31],[-r*.8,r*.25]],'#b7d4dc',INK,2);
  poly(c,[[-r*.6,-r*.16],[r*.5,-r*.2],[r*.95,0],[-r*.6,0]],'#f0f5de',null);line(c,[[-r*.78,-r*.5],[-r*.78,r*.5]],'#d4b978',Math.max(2,r*.14));
 }else if(id==='magic'){
  oval(c,0,0,r*1.45,r*1.45,s.arcaneBurst?'#e6c77735':'#bca4df35');
  for(let i=0;i<3;i++){const q=t*6+i*TAU/3;diamond(c,Math.cos(q)*r,Math.sin(q)*r,r*.3,'#e5cf9a');}
  diamond(c,0,0,r,s.color||'#b5a3db');oval(c,0,0,r*.48,r*.48,'#eee0f1',INK,1.4);oval(c,r*.12,-r*.16,r*.18,r*.18,'#fff7c8');
 }else if(id==='dagger'){
  line(c,[[-r*1.6,0],[-r*.7,0]],'#e6d5af55',Math.max(2,r*.45));
  line(c,[[-r*1.25,0],[-r*.48,0]],INK,Math.max(3,r*.46));line(c,[[-r*1.25,0],[-r*.48,0]],'#b7865e',Math.max(1.5,r*.25));
  poly(c,[[-r*.42,-r*.28],[r*.7,-r*.29],[r*1.4,0],[r*.7,r*.29],[-r*.42,r*.28]],'#bfd3d0',INK,Math.max(1,r*.14));
  poly(c,[[-r*.2,-r*.15],[r*.65,-r*.15],[r*1.13,0],[-r*.2,0]],'#f2f0da',null);line(c,[[-r*.46,-r*.53],[-r*.46,r*.53]],'#d7ba7d',Math.max(1.7,r*.24));
 }else{
  c.rotate(t*8);oval(c,0,0,r,r*.9,'#c3c18e',INK,2);oval(c,0,-r*.08,r*.82,r*.74,s.color||'#87ad80',INK,1.5);
  const pts=[];for(let i=0;i<6;i++){const q=i*Math.PI/3;pts.push([Math.cos(q)*r*.48,Math.sin(q)*r*.48-r*.08]);}poly(c,pts,'#55846b',INK,1.2);
  for(let i=0;i<6;i++){const q=i*Math.PI/3;line(c,[[Math.cos(q)*r*.48,Math.sin(q)*r*.48-r*.08],[Math.cos(q)*r*.79,Math.sin(q)*r*.71-r*.08]],INK,1.1);}
  oval(c,-r*.24,-r*.45,r*.25,r*.12,'#d9dfaa');
 }
 c.restore();return true;
}

export function drawWeaponEffects(c,effects=[],t=0){
 for(const effect of effects){
  const fraction=Math.max(0,Math.min(1,effect.life/(effect.maxLife||.2))),progress=1-fraction;
  if(!fraction)continue;
  c.save();c.globalAlpha=fraction*.85;
  if(effect.kind==='hand-lightning'){
   const dx=effect.x2-effect.x,dy=effect.y2-effect.y,distance=Math.hypot(dx,dy);
   if(distance>.1){
    const nx=-dy/distance,ny=dx/distance,segments=Math.max(2,Math.min(28,Math.ceil(distance/19))),amplitude=Math.min(3,distance*.025),points=[];
    for(let i=0;i<=segments;i++){
     const q=i/segments,jitter=i===0||i===segments?0:Math.sin(i*2.7+Math.floor(t*24)*1.9+(effect.side||0))*amplitude;
     points.push([effect.x+dx*q+nx*jitter,effect.y+dy*q+ny*jitter]);
    }
    line(c,points,'#74cbd347',6);line(c,points,effect.color||'#a9edff',3);line(c,points,'#f0ffe1',1.35);
   }
  }else if(effect.kind==='swing'){
   c.translate(effect.x,effect.y);c.rotate(effect.angle||0);const radius=effect.r||100,a=-.85+progress*.8,b=a+.72;
   c.beginPath();c.arc(0,0,radius*.88,a,b);c.strokeStyle='#bfdbdc45';c.lineWidth=12;c.stroke();c.strokeStyle=effect.color||'#e5ecdf';c.lineWidth=3;c.stroke();
   line(c,[[Math.cos(b)*radius*.72,Math.sin(b)*radius*.72],[Math.cos(b)*radius,Math.sin(b)*radius]],'#fff4ce',2.5);
  }else if(effect.kind==='magic-burst'){
   c.translate(effect.x,effect.y);const radius=(effect.r||92)*(.35+progress*.65);
   for(let i=0;i<6;i++){const a=i*TAU/6+progress*.2;c.beginPath();c.arc(0,0,radius,a,a+.6);c.strokeStyle=effect.color||'#d3adff';c.lineWidth=3;c.stroke();diamond(c,Math.cos(a)*radius,Math.sin(a)*radius,3.5+fraction*3,'#f1d99c');}
   oval(c,0,0,Math.max(.1,9*fraction),Math.max(.1,9*fraction),'#eee0f3');
  }
  c.restore();
 }
}
