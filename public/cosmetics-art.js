// Original cosmetic layers. Drawing never changes a character's stats or collision.
const TAU=Math.PI*2,INK='#394540';
const oval=(c,x,y,rx,ry,fill,stroke=null,w=2)=>{c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke();}};
const line=(c,points,color,w=2)=>{c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.stroke();};
const poly=(c,points,color,stroke=INK,w=2)=>{c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke();}};
const star=(c,x,y,r,color)=>{const points=[];for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.44:r;points.push([x+Math.cos(a)*q,y+Math.sin(a)*q]);}poly(c,points,color,null);};

export function cosmeticPalette(base,cosmetics={}){
 const outfit={trail:{shirt:'#b49e6b',shirtDark:'#685b42',shorts:'#68856a',shortsDark:'#3d584c',shoes:'#996d47'},midnight:{shirt:'#47466e',shirtDark:'#292e4d',shorts:'#3c4964',shortsDark:'#222e43',shoes:'#9682b6'},fiesta:{shirt:'#d77872',shirtDark:'#874e63',shorts:'#56a69c',shortsDark:'#366c68',shoes:'#e6ba67'}}[cosmetics?.outfit];
 return outfit?{...base,...outfit}:base;
}

// The hat anchor is at the hairline; turtle portraits use a smaller scale.
export function drawCosmeticHat(c,id,{x=0,y=-53,scale=1,back=false,side=false}={}){
 if(!['sunhat','starcap','crown'].includes(id))return false;
 c.save();c.translate(x,y);c.scale(scale,scale);
 if(id==='sunhat'){
  oval(c,0,3,32,7,'#ca9e5b',INK,2.3);
  c.beginPath();c.moveTo(-19,1);c.lineTo(-15,-18);c.quadraticCurveTo(0,-27,15,-18);c.lineTo(19,1);c.closePath();c.fillStyle='#ead096';c.fill();c.strokeStyle=INK;c.lineWidth=2.3;c.stroke();
  line(c,[[-18,-1],[0,2],[18,-1]],'#658c78',6);line(c,[[-12,-16],[-8,-19],[6,-20]],'#fff0bd',2);
  for(let i=-20;i<=20;i+=10)line(c,[[i,6],[i+4,7]],'#a17d4d',1.2);
 }else if(id==='starcap'){
  c.beginPath();c.moveTo(-22,2);c.bezierCurveTo(-25,-24,19,-30,22,1);c.quadraticCurveTo(0,11,-22,2);c.fillStyle='#4778a6';c.fill();c.strokeStyle=INK;c.lineWidth=2.5;c.stroke();
  line(c,[[-15,-10],[-9,-19],[-1,-21]],'#82b9d1',2);
  poly(c,[[-22,2],[side?31:22,0],[side?27:12,9],[-19,8]],'#294d78');
  if(back)line(c,[[-6,0],[6,0]],'#d7db9f',3);else star(c,side?8:0,-10,8,'#f7d47b');
 }else{
  poly(c,[[-23,4],[-26,-18],[-13,-10],[-6,-27],[3,-12],[16,-24],[18,-8],[27,-16],[22,4]],'#e7bb5e',INK,2.4);
  line(c,[[-20,0],[19,0]],'#fff0ae',4);line(c,[[-20,7],[20,7]],'#b6804a',3);
  oval(c,-12,-1,3,3,'#67afa7');oval(c,3,-1,3,4,back?'#b48850':'#bc647d');oval(c,16,-2,2.5,3,'#78aacf');
 }
 c.restore();return true;
}

export function drawOutfitLayer(c,id,{x=0,y=-16,scale=1,turtle=false}={}){
 if(!['trail','midnight','fiesta'].includes(id))return;
 c.save();c.translate(x,y);c.scale(scale,scale);
 if(turtle){
  c.beginPath();c.ellipse(0,0,23,17,0,0,TAU);c.clip();
  line(c,[[-25,-7],[24,8]],id==='fiesta'?'#e8ac73':id==='midnight'?'#918ab5':'#d9bb81',8);
  line(c,[[-25,-7],[24,8]],id==='fiesta'?'#a05c77':id==='midnight'?'#d6c2df':'#657f70',2);
 }else if(id==='trail'){
  poly(c,[[-13,-7],[-18,7],[0,15],[18,7],[13,-7],[0,-3]],'#c2a672');
  line(c,[[-13,5],[0,10],[13,5]],'#587f70',4);line(c,[[-7,9],[-6,14],[0,12],[1,17],[7,10],[8,14]],'#876b49',1.5);
 }else if(id==='fiesta'){
  poly(c,[[-13,-7],[-19,7],[0,15],[19,7],[13,-7],[0,-2]],'#dd8274');
  line(c,[[-15,3],[0,9],[15,3]],'#ecd080',4);line(c,[[-12,-2],[0,3],[12,-2]],'#75b3a0',3);
  for(const x of [-12,-6,0,6,12])line(c,[[x,11-Math.abs(x)*.25],[x,15-Math.abs(x)*.25]],'#944f6b',1.5);
 }else{
  poly(c,[[-12,-7],[-16,9],[0,13],[16,9],[12,-7],[0,-4]],'#414265');
  oval(c,2,1,6,6,'#e6cf94');oval(c,5,-1,5,5,'#414265');star(c,-8,5,2,'#afadd4');
 }
 if(turtle){if(id==='midnight'){oval(c,0,0,5,5,'#e6cf94');oval(c,2,-2,4,4,'#484d65');}else star(c,0,0,5,id==='fiesta'?'#f8dd92':'#dce1b6');}
 c.restore();
}

export function drawCharacterGround(c,p,t,{turtle=false}={}){
 const radius=Number.isFinite(p.r)?p.r:23;
 oval(c,p.x,p.y+3,radius,8,'#51473865');
 if(p.shield){c.save();c.strokeStyle='#b5f3e0';c.lineWidth=2.4;c.fillStyle='#8ee8d414';c.beginPath();c.ellipse(p.x,p.y-(turtle?14:23),31,turtle?30:46,0,0,TAU);c.fill();c.stroke();c.restore();}
 if(p.dashTime>0){for(let i=4;i>0;i--){c.save();c.globalAlpha=.12+(4-i)*.035;oval(c,p.x-(p.ddx||0)*i*18,p.y-(p.ddy||0)*i*18-6,12+i*3,9+i*2,['#8e6244','#a77c54','#97704a'][i%3]);c.restore();}}
 const trail=p.cosmetics?.trail,speed=Math.hypot(p.vx||0,p.vy||0),dashing=p.dashTime>0;
 if(!['dust','sparkle','confetti'].includes(trail)||(!dashing&&speed<35))return;
 const dx=dashing?(p.ddx||0):(p.vx||0)/speed,dy=dashing?(p.ddy||0):(p.vy||0)/speed;
 c.save();
 for(let i=1;i<=5;i++){
  const phase=t*5+i*2.1,wobble=Math.sin(phase)*7,x=p.x-dx*i*11-dy*wobble,y=p.y-dy*i*11+dx*wobble;
  c.globalAlpha=(1-i/6)*.54;
  if(trail==='dust')oval(c,x,y+2,3+i*.8,2+i*.45,i%2?'#dcb986':'#bea278');
  else if(trail==='sparkle'){line(c,[[x-4,y],[x+4,y]],'#e9d99b',1.8);line(c,[[x,y-4],[x,y+4]],'#b8e5d5',1.8);}
  else{c.save();c.translate(x,y);c.rotate(phase);c.fillStyle=['#e89882','#b4d282','#88bacb','#d2a4c8'][i%4];c.fillRect(-2,-3,4,6);c.restore();}
 }
 c.restore();
}

export function drawReadyFootprint(c,p,death){
 if(p.dashCD<=0&&!death){c.save();c.strokeStyle='#b7d28b66';c.lineWidth=2;c.beginPath();c.ellipse(p.x,p.y+3,(p.r||23)+3,10,0,0,TAU);c.stroke();c.restore();}
}
