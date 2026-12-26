// Six original boss silhouettes complement the Cactus King, Dust Devil and Rush Hour.
const TAU=Math.PI*2,INK='#3e4140';
const oval=(c,x,y,rx,ry,fill,stroke=null,w=3)=>{c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke();}};
const line=(c,p,color,w=4)=>{c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.stroke();};
const poly=(c,p,color,stroke=INK)=>{c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=3;c.stroke();}};
const box=(c,x,y,w,h,color,r=6)=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();c.strokeStyle=INK;c.lineWidth=3;c.stroke();};
function eyes(c,x,y,sep=18,lookX=0,lookY=0,color='#fff1bb'){
 for(const side of [-1,1]){oval(c,x+side*sep,y,11,14,color,INK,2);oval(c,x+side*sep+lookX*3,y+lookY*3,5,7,'#493c48');oval(c,x+side*sep-2,y-4,2,3,'#fff');line(c,[[x+side*(sep-8),y-16],[x+side*(sep+10),y-21]],INK,4);}
}
export function drawAlternateBoss(c,e,t){
 if(!['mold','crystal','scorpion','tortoise','drone','ratking'].includes(e.bossKind))return false;
 const wave=Math.sin(t*4+(e.wobble||0)),warn=e.phase==='warn',flash=e.hit>0;
 oval(c,e.x,e.y+8,65,20,'#384e484a');c.save();c.translate(e.x,e.y);c.rotate(wave*.025);
 if(warn)c.scale(1.08,.93);if(e.phase==='charge')c.rotate(Math.sin(t*23)*.05);
 if(e.bossKind==='mold'){
  for(const side of [-1,1]){line(c,[[side*29,-33],[side*65,-26],[side*73,-44]],'#537a70',16);oval(c,side*71,-49,19,11,'#b0bb7c',INK);oval(c,side*71,-55,27,15,'#bc8299',INK);oval(c,side*75,-59,7,4,'#ead0a5');}
  oval(c,0,-28,40,35,flash?'#fff0c4':'#9bb99a',INK,4);oval(c,-10,-31,20,24,'#c6d4a8');
  for(let i=0;i<5;i++)oval(c,-31+i*15,0,11,8,'#71978c',INK,2);
  oval(c,0,-75,61,24,'#5f6571',INK,4);
  c.beginPath();c.moveTo(-69,-80);c.bezierCurveTo(-59,-154,54,-156,70,-79);c.quadraticCurveTo(0,-60,-69,-80);c.fillStyle=flash?'#fff0c4':'#b57e99';c.fill();c.strokeStyle=INK;c.lineWidth=4;c.stroke();
  for(const [x,y,rx,ry]of [[-40,-97,12,8],[-15,-118,13,9],[19,-123,10,7],[43,-95,15,9],[0,-89,10,7]])oval(c,x,y,rx,ry,'#e8d4a6');
  eyes(c,0,-46,17,e.dx,e.dy);oval(c,0,-21,warn?19:12,warn?15:9,'#50655e',INK);oval(c,-3,-23,6,3,'#cedfa8');
  for(let i=0;i<4;i++){const a=t+i*TAU/4;oval(c,Math.cos(a)*70,-83+Math.sin(a)*24,4,5,'#d7e6a1');}
 }else if(e.bossKind==='crystal'){
  const float=Math.sin(t*3)*5;c.translate(0,float);
  for(let i=0;i<7;i++){const a=i*TAU/7,r=67;poly(c,[[Math.cos(a)*r,-54+Math.sin(a)*r*.7],[Math.cos(a+.17)*(r+22),-54+Math.sin(a+.17)*(r+22)*.7],[Math.cos(a+.31)*r,-54+Math.sin(a+.31)*r*.7]],i%2?'#b3bddf':'#d2a7cf');}
  poly(c,[[-49,-10],[-65,-52],[-35,-108],[12,-126],[56,-86],[62,-35],[34,2],[-15,8]],flash?'#fff0d7':'#8b7cae');
  poly(c,[[-35,-108],[12,-126],[8,-74],[-33,-51]],'#d2b8e0');poly(c,[[12,-126],[56,-86],[30,-46],[8,-74]],'#ae95cf');
  poly(c,[[-65,-52],[-33,-51],[-16,-7],[-49,-10]],'#a495c4');poly(c,[[62,-35],[30,-46],[14,6],[34,2]],'#6c6f99');
  oval(c,0,-38,37,29,'#393f57',INK);eyes(c,0,-72,19,e.dx,e.dy,'#f7e0a0');
  for(const side of [-1,1])for(let i=0;i<3;i++)poly(c,[[side*(8+i*10),-58],[side*(11+i*10),-39],[side*(17+i*10),-55]],'#e6d9ee');
  oval(c,0,-27,warn?16:10,warn?9:5,'#c398c3');
 }else if(e.bossKind==='scorpion'){
  line(c,[[18,-38],[57,-67],[63,-110],[29,-137],[-3,-121]],INK,23);line(c,[[18,-38],[57,-67],[63,-110],[29,-137],[-3,-121]],flash?'#ffe6b1':'#c79a59',16);
  for(const [x,y]of [[54,-80],[58,-107],[29,-130]])line(c,[[x-5,y-5],[x+7,y+2]],'#7a6550',4);
  poly(c,[[-11,-126],[-17,-106],[5,-118]],'#f0ce91');
  for(const side of [-1,1])for(let i=0;i<3;i++)line(c,[[side*27,-7-i*12],[side*62,1-i*10],[side*70,9-i*10+wave*3]],'#79664f',7);
  oval(c,0,-29,39,39,flash?'#ffe8b8':'#bf875f',INK,4);oval(c,-9,-30,20,29,'#dfb879');
  for(const side of [-1,1]){line(c,[[side*27,-37],[side*61,-49],[side*75,-70]],'#9c774f',14);oval(c,side*78,-73,23,warn?30:23,'#d4aa6c',INK,4);line(c,[[side*78,-76],[side*82,-99]],INK,4);}
  eyes(c,0,-38,17,e.dx,e.dy);oval(c,0,-17,12,6,'#775a47');poly(c,[[-24,-68],[-29,-89],[-11,-79],[0,-99],[14,-80],[28,-91],[25,-66]],'#f0cc7c');oval(c,0,-79,5,6,'#d08f76');
 }else if(e.bossKind==='tortoise'){
  for(const side of [-1,1])for(const y of [-61,-4]){oval(c,side*45,y,22,13,'#83a082',INK);line(c,[[side*53,y-3],[side*55,y+3]],'#d8d5a3',3);}
  oval(c,0,-53,61,58,flash?'#fff1c2':'#bc8657',INK,5);oval(c,0,-58,51,47,'#e1b276',INK,3);
  poly(c,[[-17,-91],[17,-91],[35,-59],[16,-29],[-18,-29],[-34,-59]],'#c98d5d');
  for(let i=0;i<6;i++){const a=i*TAU/6;line(c,[[Math.cos(a)*31,-59+Math.sin(a)*31],[Math.cos(a)*50,-59+Math.sin(a)*45]],'#805f49',3);}
  oval(c,0,-58,17,17,'#f3d797');for(let i=0;i<8;i++){const a=i*TAU/8;line(c,[[Math.cos(a)*21,-58+Math.sin(a)*21],[Math.cos(a)*26,-58+Math.sin(a)*26]],'#f7dca0',3);}
  oval(c,0,-5,35,25,flash?'#ffefc6':'#8ca78b',INK,4);eyes(c,0,-15,16,e.dx,e.dy);oval(c,0,1,warn?14:10,warn?10:5,'#4f6658');poly(c,[[-8,12],[0,20],[8,12]],'#d5c68e');
 }else if(e.bossKind==='drone'){
  for(const side of [-1,1])for(const y of [-96,-26]){line(c,[[side*32,y],[side*78,y-12]],'#5b7b7a',11);oval(c,side*80,y-15,28,8,'#3f5b60',INK);oval(c,side*80,y-17,37,2+Math.abs(Math.sin(t*35))*3,'#d7e1be99');box(c,side*80-9,y-14,18,12,'#9fbcb1');}
  box(c,-49,-100,98,90,flash?'#fff1bc':'#ba9b79',10);box(c,-47,-100,94,17,'#e2c193',4);box(c,-12,-101,24,92,'#d2b68a',2);
  box(c,-40,-73,80,39,'#3b5c67',8);eyes(c,0,-52,21,e.dx,e.dy,warn?'#ffc893':'#c0edb7');
  line(c,[[-20,-29],[20,-29]],'#5f7472',4);poly(c,[[-12,-17],[0,-9],[12,-17]],'#536869');
  line(c,[[0,-103],[0,-126]],INK,5);oval(c,0,-132,8,8,warn?'#f4a392':'#aee1bc',INK,2);
  box(c,-24,-4,48,20,'#759e92',4);line(c,[[-14,3],[14,3]],'#dce0b9',4);
 }else{
  for(const side of [-1,1]){line(c,[[side*27,-2],[side*60,13],[side*90,-2],[side*83,-28]],INK,10);line(c,[[side*27,-2],[side*60,13],[side*90,-2],[side*83,-28]],'#c39d90',5);}
  oval(c,0,-29,53,37,flash?'#f6e8bf':'#758e85',INK,4);
  for(const [x,y,s]of [[-42,-41,.73],[42,-41,.73],[0,-65,1]]){
   c.save();c.translate(x,y);c.scale(s,s);
   for(const side of [-1,1]){oval(c,side*24,-30,15,15,'#839e94',INK);oval(c,side*24,-30,9,9,'#d7ac9e');}
   oval(c,0,-5,31,32,flash?'#fff0c5':'#a2b3a0',INK,3);eyes(c,0,-12,13,e.dx,e.dy);oval(c,0,10,21,13,'#dad7b3');oval(c,0,3,8,6,'#907574');
   for(const side of [-1,1]){line(c,[[side*12,9],[side*37,4]],'#eee2bc',2);line(c,[[side*13,14],[side*38,19]],'#eee2bc',2);line(c,[[side*4,17],[side*4,24]],'#fff7d8',4);}
   c.restore();
  }
  poly(c,[[-24,-100],[-30,-126],[-13,-116],[0,-138],[13,-116],[31,-127],[25,-100]],'#dcc07c');oval(c,0,-113,5,6,'#a78ac0');
  for(const side of [-1,1])oval(c,side*29,1,19,9,'#71857e',INK);
 }
 c.restore();return true;
}
