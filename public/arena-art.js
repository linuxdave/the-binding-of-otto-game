import {drawWorldArena,drawWorldObstacles} from './world-art.js';
import {gateClosure} from './door-motion.js';
// Original canvas illustration for The Binding of Otto. Coordinates are 1920 × 1080.
// Cached stonework keeps per-frame drawing to a handful of translucent accents.
export const BOUNDS = Object.freeze({ left: 180, right: 1740, top: 245, bottom: 925 });
let backing;
const TAU = Math.PI * 2;
const crystals = [
  { x: 104, y: 394, s: 1.12, phase: 0 },
  { x: 1811, y: 698, s: 1.2, phase: 1.8 },
  { x: 1442, y: 156, s: .7, phase: 3.6 },
  { x: 537, y: 1006, s: .74, phase: 5.1 },
];
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function path(c, pts, fill, stroke, lw = 3) {
  c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(); }
}
function line(c, pts, color, width = 3) {
  c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
}
function ellipse(c, x, y, rx, ry, color) { c.fillStyle = color; c.beginPath(); c.ellipse(x,y,rx,ry,0,0,TAU); c.fill(); }
function glow(c, x, y, radius, color) {
  const g=c.createRadialGradient(x,y,0,x,y,radius); g.addColorStop(0,color); g.addColorStop(1,'rgba(70,230,201,0)'); c.fillStyle=g; c.fillRect(x-radius,y-radius,radius*2,radius*2);
}
function stone(c, x, y, w, h, seed, shade = 0) {
  const r = rng(seed); const n = () => r()*9;
  const pts = [[x+n()+8,y+7+n()],[x+w*.35,y+n()],[x+w-13-n(),y+4+n()],[x+w-n(),y+h*.39],[x+w-5-n(),y+h-9-n()],[x+w*.57,y+h-n()],[x+13+n(),y+h-4-n()],[x+n(),y+h*.48]];
  const palette = shade ? ['#956043','#a97049','#ae764d','#9b6644'] : ['#bc8a57','#c9955d','#c28d59','#d19e65','#b48151'];
  path(c,pts,palette[(r()*palette.length)|0],'#674330',3.2);
  path(c,[pts[0],pts[1],pts[2],[pts[2][0]-8,pts[2][1]+12],[pts[1][0],pts[1][1]+10],[pts[0][0]+8,pts[0][1]+9]],shade?'#c18b59':'#e5b779');
  path(c,[pts[4],pts[5],pts[6],[pts[6][0]+8,pts[6][1]-10],[pts[5][0],pts[5][1]-8],[pts[4][0]-7,pts[4][1]-8]],'#80543b');
  if(r()>.25) line(c,[[x+w*.24,y+h*.28],[x+w*.4,y+h*.24],[x+w*.52,y+h*.32]],shade?'#956543':'#ae7c4b',2);
  if(r()>.4) line(c,[[x+w*.8,y+h*.53],[x+w*.75,y+h*.67],[x+w*.81,y+h*.72]],'#8a5c3d',2);
  for(let i=0;i<3;i++) ellipse(c,x+20+r()*(w-40),y+15+r()*(h-30),1+r()*2,.7+r(), '#976940');
}
function cactus(c,x,y,s,flip=1) {
  c.save(); c.translate(x,y); c.scale(s*flip,s);
  ellipse(c,0,9,40,13,'#664d37');
  c.lineCap='round'; c.lineJoin='round';
  const arms = (color,w,offset=0)=>{
    line(c,[[0,0],[0,-84]],color,w);
    line(c,[[-3,-39],[-29,-39],[-32,-45],[-32,-63]],color,w*.58);
    line(c,[[3,-53],[28,-53],[31,-62],[31,-80]],color,w*.55);
  };
  arms('#354d38',30); arms('#659454',22);
  line(c,[[-5,-5],[-5,-84]],'#a6bd72',5);
  line(c,[[6,-10],[6,-76]],'#477747',3);
  line(c,[[-32,-47],[-32,-61]],'#a6bd72',3);
  line(c,[[29,-60],[29,-76]],'#a6bd72',3);
  for(let i=0;i<6;i++){const y=-13-i*13; line(c,[[12,y],[18,y-3]],'#d6d39b',1.6); line(c,[[-12,y-5],[-17,y-8]],'#d6d39b',1.6);}
  ellipse(c,0,-99,9,5,'#d86572'); ellipse(c,-4,-103,4,6,'#f2958b'); ellipse(c,4,-103,4,6,'#ef8381'); ellipse(c,0,-104,3,5,'#ffdd9e');
  c.restore();
}
function crystal(c,x,y,s) {
  c.save(); c.translate(x,y); c.scale(s,s);
  ellipse(c,0,24,42,14,'#344e48');
  const shard=(dx,dy,rotate,scale)=>{
    c.save();c.translate(dx,dy);c.rotate(rotate);c.scale(scale,scale);
    path(c,[[-14,21],[-19,-29],[-1,-67],[17,-34],[13,23]],'#2fae9f','#285c54',3.5);
    path(c,[[-1,-67],[-3,7],[-14,21],[-19,-29]],'#88e7c8');
    path(c,[[-1,-67],[17,-34],[13,23],[-3,7]],'#39bda8');
    path(c,[[-1,-67],[-3,7],[-8,-24]],'#ccffe1');
    path(c,[[-14,21],[-3,7],[13,23],[0,29]],'#1c8e88');
    line(c,[[-14,-26],[-3,-51]],'#e1ffe5',2.5);
    c.restore();
  };
  shard(-19,8,-.43,.75); shard(22,12,.48,.7); shard(0,0,.07,1);
  path(c,[[-48,30],[-30,13],[-19,20],[-11,13],[3,20],[14,14],[25,22],[34,17],[49,33],[14,37],[-23,37]],'#8a7950','#5d6244',3);
  line(c,[[-36,28],[-26,22],[-16,27]],'#b9ab70',3);
  c.restore();
}
function pebble(c,x,y,s,color='#bea374') {
  path(c,[[x-s,y],[x-s*.55,y-s*.42],[x+s*.34,y-s*.47],[x+s,y],[x+s*.56,y+s*.33],[x-s*.59,y+s*.3]],color,'#aa8b61',1.4);
  line(c,[[x-s*.52,y-s*.23],[x+s*.24,y-s*.28]],'#e3cca0',1.6);
}
function bones(c,x,y,s,rot) {
  c.save(); c.translate(x,y);c.rotate(rot);c.scale(s,s);
  line(c,[[-27,-5],[25,6]],'#806c4d',9);line(c,[[-27,-8],[25,3]],'#d4bd8a',6);
  for(const [px,py] of [[-29,-10],[-28,-4],[26,0],[24,6]]) ellipse(c,px,py,4.7,4.7,'#dfc996');
  c.restore();
}
function wallCrack(c,x,y,s=1,rot=0) {
  c.save();c.translate(x,y);c.scale(s,s);c.rotate(rot);
  line(c,[[0,0],[13,7],[8,22],[24,30],[16,47]],'#79533b',2.8);
  line(c,[[8,22],[-3,29],[-1,37]],'#79533b',2);
  c.restore();
}
function makeArena() {
  const canvas = document.createElement('canvas');canvas.width=1920;canvas.height=1080;
  const c = canvas.getContext('2d'); c.lineJoin='round'; const r=rng(74116);
  const outer=c.createLinearGradient(0,0,0,1080);outer.addColorStop(0,'#443c32');outer.addColorStop(.6,'#66503b');outer.addColorStop(1,'#453f31');c.fillStyle=outer;c.fillRect(0,0,1920,1080);
  // A chunky outer cavern rim, with a second shadow layer beneath its stones.
  path(c,[[92,141],[348,107],[586,123],[779,108],[1049,111],[1267,101],[1554,115],[1818,144],[1849,376],[1835,584],[1855,770],[1834,972],[1590,1013],[1335,1000],[1144,1023],[883,1009],[645,1020],[355,1004],[89,977],[65,741],[78,510],[62,296]],'#473a2e','#332f29',8);
  // Warm parchment-like playable ground; each room adds its own physical interior.
  const floor=c.createRadialGradient(905,502,90,950,556,1050);floor.addColorStop(0,'#ddc59a');floor.addColorStop(.58,'#cbb087');floor.addColorStop(1,'#b28c61');
  path(c,[[174,208],[1736,208],[1751,225],[1751,914],[1731,934],[184,934],[167,911],[167,231]],floor,'#6d543b',12);
  // Long pools of fine sand, painted without hard-edged combat distractions.
  c.save();c.beginPath();c.rect(181,216,1558,708);c.clip();
  for(let i=0;i<30;i++){
    const x=180+r()*1560,y=200+r()*740,rx=30+r()*150;
    c.globalAlpha=.075;ellipse(c,x,y,rx,12+r()*43,i%2?'#f4dfae':'#916f48');
  }
  c.globalAlpha=1;
  // Barely visible fossil rings and a playful ancient desert sun etched in the sand.
  c.save();c.translate(960,560);c.strokeStyle='rgba(131,105,70,.085)';c.lineWidth=6;
  c.beginPath();c.ellipse(0,0,248,198,0,0,TAU);c.stroke();c.beginPath();c.ellipse(0,0,224,179,0,0,TAU);c.stroke();
  for(let i=0;i<16;i++){const a=i*TAU/16;line(c,[[Math.cos(a)*254,Math.sin(a)*204],[Math.cos(a)*270,Math.sin(a)*219]],'rgba(131,105,70,.08)',5);}
  c.beginPath();for(let i=0;i<120;i++){const a=i*.074,rr=8+i*.69;const x=Math.cos(a)*rr,y=Math.sin(a)*rr*.8;i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();c.restore();
  for(let i=0;i<510;i++){
    const x=187+r()*1546,y=220+r()*698;
    if(i%4===0)line(c,[[x,y],[x+3+r()*10,y-1+r()*3]],'rgba(127,101,67,.13)',1.2);
    else ellipse(c,x,y,.6+r()*1.5,.5+r()*.9,i%2?'rgba(133,103,65,.18)':'rgba(255,235,191,.24)');
  }
  for(const [x,y,a] of [[370,332,.2],[1514,795,-.2],[350,807,-.2],[1480,364,.3]]){
    c.save();c.translate(x,y);c.rotate(a);line(c,[[-25,0],[-4,-5],[16,1],[34,-3]],'rgba(137,109,72,.20)',2.2);line(c,[[-16,8],[6,6],[21,10]],'rgba(237,214,170,.45)',2);c.restore();
  }
  c.restore();
  // Perimeter shadows are strong enough to define the play area without muddying it.
  const edge=(x,y,w,h,x1,y1,x2,y2)=>{const g=c.createLinearGradient(x1,y1,x2,y2);g.addColorStop(0,'rgba(72,56,35,.34)');g.addColorStop(1,'rgba(72,56,35,0)');c.fillStyle=g;c.fillRect(x,y,w,h);};
  edge(180,215,1560,67,0,215,0,282);edge(180,858,1560,67,0,925,0,858);edge(180,215,65,710,180,0,245,0);edge(1675,215,65,710,1740,0,1675,0);
  // Tiny scattered fossils at the edges, clear of the main encounter space.
  bones(c,252,872,.56,-.4);bones(c,1594,276,.48,.5);
  for(const [x,y,s] of [[230,262,9],[268,255,6],[1665,870,9],[1648,885,5],[1430,883,6],[204,686,7],[1689,462,8],[1270,250,6]])pebble(c,x,y,s);
  // Main rock wall courses.
  for(let i=0;i<14;i++) stone(c,85+i*125,111+r()*8,134,66,200+i,true);
  for(let i=0;i<14;i++){
    const x=92+i*125;
    stone(c,x,167+r()*4,133,48,300+i);
  }
  for(let i=0;i<14;i++)stone(c,180+i*111.45,211,118,35,1300+i);
  for(let i=0;i<7;i++){
    stone(c,73+(i%2)*5,201+i*110,57,121,400+i,true);
    stone(c,122+(i%2)*3,207+i*107,59,116,500+i);
    stone(c,1790+(i%2)*3,204+i*110,57,121,600+i,true);
    stone(c,1739+(i%2)*2,210+i*107,60,116,700+i);
  }
  for(let i=0;i<14;i++){
    stone(c,91+i*125,926+r()*5,133,54,800+i);
    stone(c,88+i*125,970+r()*6,137,57,900+i,true);
  }
  // Mottled little front stones and corner strata anchor the room.
  for(const [x,y,w,h,seed] of [[66,160,130,76,121],[65,909,133,93,122],[1720,907,135,89,123],[1718,147,135,83,124]])stone(c,x,y,w,h,seed);
  wallCrack(c,397,148,.65,.3);wallCrack(c,1278,955,.6,-1.5);wallCrack(c,1770,348,.68,0);wallCrack(c,129,768,.56,.1);
  // Original desert plants live on the outer ledge, never in the playable floor.
  cactus(c,282,1019,.94);cactus(c,337,1029,.52,-1);cactus(c,1619,1025,.88,-1);cactus(c,1697,1018,.48);
  cactus(c,1842,300,.58,-1);cactus(c,74,717,.54);
  // Crystal blooms, with their light baked into the stone underneath.
  for(const k of crystals) {glow(c,k.x,k.y-24,110*k.s,'rgba(53,231,192,.19)');crystal(c,k.x,k.y,k.s);}
  // Cave roots, smooth little stones and lichen decorate the far border.
  for(let i=0;i<23;i++){
    const x=100+r()*1720,y=i%2?1042+r()*20:111+r()*17;
    ellipse(c,x,y,3+r()*9,2+r()*4,'#76794c');ellipse(c,x+6,y-2,2+r()*6,2+r()*3,'#879257');
  }
  for(const [x,y,s] of [[400,1015,11],[1472,1010,16],[1438,1018,8],[834,1018,9],[1816,847,12],[109,559,10]])pebble(c,x,y,s,'#9c8055');
  // A happy ancient cave doodle: a sun with a very questionable tummy.
  c.save();c.translate(676,157);c.strokeStyle='#966c44';c.lineWidth=2.5;c.beginPath();c.arc(0,0,15,0,TAU);c.stroke();
  ellipse(c,-5,-3,2,2,'#876443');ellipse(c,5,-3,2,2,'#876443');line(c,[[-6,4],[0,7],[6,4]],'#876443',2);
  for(let i=0;i<8;i++){const a=i*TAU/8;line(c,[[Math.cos(a)*20,Math.sin(a)*20],[Math.cos(a)*25,Math.sin(a)*25]],'#966c44',2);}c.restore();
  // Thin rim light makes the boundaries legible at smaller display sizes.
  line(c,[[189,246],[861,246]],'rgba(239,201,143,.42)',2);
  line(c,[[1061,246],[1730,246]],'rgba(239,201,143,.42)',2);
  line(c,[[186,920],[1735,920]],'rgba(241,211,161,.27)',2);
  return canvas;
}
function drawDoors(c, room, t,holdClosed=false) {
  const closure=gateClosure(room,t,holdClosed);
  // The passage extends through the painted wall; its landing matches the collision exit.
  const positions={N:[960,245,0],S:[960,925,Math.PI],W:[180,585,-Math.PI/2],E:[1740,585,Math.PI/2]};
  for(const dir of Object.keys(room.doors||{})){
    if(!positions[dir])continue;
    const [x,y,angle]=positions[dir],open=!!room.cleared&&!holdClosed;
    c.save();c.translate(x,y);c.rotate(angle);
    c.fillStyle='#4c3c30';c.fillRect(-88,-104,176,115);
    path(c,[[-74,10],[-74,-82],[-52,-101],[53,-101],[75,-80],[75,10]],'#34443d','#403a2d',5);
    c.fillStyle=open?'#507365':'#4d5144';c.fillRect(-62,-87,124,111);
    for(let i=0;i<4;i++){
      c.fillStyle=open?['#517866','#68967b','#84b290','#a7c7a0'][i]:'#726d50';c.fillRect(-63,-69+i*23,126,17);
      line(c,[[-61,-68+i*23],[61,-68+i*23]],open?'#a8deba66':'#baa67355',2);
    }
    stone(c,-97,-94,34,111,1601);stone(c,64,-94,34,111,1602);
    path(c,[[-87,-99],[-59,-116],[62,-116],[88,-98],[70,-84],[-68,-84]],'#d2a76d','#694c34',4);
    path(c,[[-13,-112],[12,-112],[20,-97],[0,-87],[-20,-97]],open?'#6dd8b6':'#b58a57','#65744e',3);
    if(open){
      c.globalAlpha=.50+Math.sin(t*2.4)*.12;line(c,[[-10,-34],[0,-44],[10,-34]],'#d6ffcf',4);line(c,[[-10,-14],[0,-24],[10,-14]],'#d6ffcf',4);c.globalAlpha=1;
      line(c,[[-62,13],[62,13]],'#b7eab5',3);
    }
    if(closure>0){
      c.save();c.beginPath();c.rect(-70,-82,140,92);c.clip();c.translate(0,-(1-closure)*100);
      for(const px of [-44,-15,15,44]){line(c,[[px,-77],[px,4]],'#2d4239',11);line(c,[[px-2,-76],[px-2,3]],'#809d75',3);}
      line(c,[[-64,-48],[64,-48]],'#2e4339',13);line(c,[[-64,-50],[64,-50]],'#adc592',3);
      ellipse(c,0,-44,13,14,'#d1ad66');ellipse(c,0,-45,4,5,'#4d4936');c.restore();
    }
    c.restore();
  }
}

export function drawObstacles(c, room, time=0) {
  if(drawWorldObstacles(c,room,time))return;
  for(const o of room?.obstacles||[]){
    if(o.broken)continue;
    const {x,y,w,h}=o;
    if(o.type==='water'){
      // The hard rectangular bank is the actual movement boundary. Ripples stay inside it.
      c.save();c.beginPath();c.roundRect(x,y,w,h,4);c.fillStyle='#685e42';c.fill();
      c.lineWidth=3;c.strokeStyle='#958754';c.stroke();
      c.beginPath();c.rect(x+5,y+5,w-10,h-10);c.clip();
      c.fillStyle='#438a86';c.fillRect(x,y,w,h);c.fillStyle='#58a99c';c.fillRect(x+9,y+12,w-18,h-21);
      c.fillStyle='#73bfa6';c.fillRect(x+12,y+h-17,w-24,8);
      for(let i=0;i<4;i++){
        const px=x+w*(.16+i*.21),py=y+h*(.22+(i%2)*.45)+Math.sin(time*1.4+i)*3;
        line(c,[[px-12,py],[px+Math.min(27,w*.13),py]],i%2?'#b1e1ba77':'#2d777f66',2);
      }
      c.restore();line(c,[[x+5,y+5],[x+w-5,y+5]],'#344f4d',5);line(c,[[x+4,y+h-3],[x+w-4,y+h-3]],'#e2cfa0',3);
      for(const [px,py] of [[x+8,y+8],[x+w-9,y+h-8]]){ellipse(c,px,py,4,3,'#b9b579');}
    }else if(o.type==='breakable'){
      c.save();c.fillStyle='#66594338';c.fillRect(x+5,y+8,w,h);
      c.fillStyle=o.hit>0?'#fff4c5':'#a96643';c.strokeStyle='#594430';c.lineWidth=3;c.beginPath();c.roundRect(x,y,w,h,4);c.fill();c.stroke();
      c.fillStyle=o.hit>0?'#fffbe1':'#d2945b';c.fillRect(x+5,y+5,w-10,h-13);
      c.fillStyle='#754f37';c.fillRect(x+7,y+h-11,w-14,5);
      line(c,[[x+7,y+9],[x+w-7,y+9]],'#efbc79',3);
      line(c,[[x+w*.25,y+14],[x+w*.25,y+h-14]],'#a66d46',2);
      line(c,[[x+w*.74,y+14],[x+w*.74,y+h-14]],'#a66d46',2);
      line(c,[[x+8,y+h-14],[x+w-8,y+14]],'#6d5039',9);line(c,[[x+8,y+h-15],[x+w-8,y+13]],'#e3b578',5);
      for(const [px,py] of [[x+10,y+h-15],[x+w-10,y+15]])ellipse(c,px,py,2,2,'#63593e');
      if(o.hp<o.maxHp||o.hp===1)line(c,[[x+w*.49,y+2],[x+w*.38,y+h*.32],[x+w*.56,y+h*.48],[x+w*.43,y+h*.71]],'#5b4433',3);
      c.restore();
    }else{
      c.fillStyle='#65503c38';c.fillRect(x+7,y+9,w,h);
      c.fillStyle='#8b6848';c.fillRect(x,y,w,h);
      path(c,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],'#aa8053','#674c35',3);
      path(c,[[x+2,y+2],[x+w-2,y+2],[x+w-13,y+15],[x+13,y+15]],'#e3bb7e');
      path(c,[[x+2,y+2],[x+13,y+15],[x+13,y+h-19],[x+2,y+h-2]],'#c39a64');
      path(c,[[x+w-2,y+2],[x+w-13,y+15],[x+w-13,y+h-19],[x+w-2,y+h-2]],'#896442');
      path(c,[[x+2,y+h-2],[x+13,y+h-19],[x+w-13,y+h-19],[x+w-2,y+h-2]],'#76583d');
      c.fillStyle='#c99e69';c.fillRect(x+13,y+15,Math.max(0,w-26),Math.max(0,h-34));
      const count=Math.max(1,Math.floor(w/95));
      for(let i=1;i<count;i++)line(c,[[x+i*w/count,y+15],[x+i*w/count-5,y+h*.42],[x+i*w/count+4,y+h-19]],'#a17a50',2);
      line(c,[[x+22,y+26],[x+Math.min(w*.48,85),y+24]],'#e9c88b',3);
      if(w>75&&h>65)line(c,[[x+w-27,y+28],[x+w-39,y+42],[x+w-32,y+56]],'#926f4a',2);
      if(h>110)line(c,[[x+14,y+h*.55],[x+w*.40,y+h*.52],[x+w*.64,y+h*.58],[x+w-14,y+h*.54]],'#a47d51',2);
    }
  }
}

export function drawArena(ctx, time = 0, room = null,holdClosed=false) {
  if(drawWorldArena(ctx,time,room,holdClosed))return;
  if(!backing) backing = makeArena();
  ctx.save();ctx.drawImage(backing,0,0);
  if(room) drawDoors(ctx,room,time,holdClosed);
  // Very restrained animation: four breathing crystal halos and drifting cave motes.
  for(const k of crystals) {
    const pulse=.075+Math.sin(time*1.45+k.phase)*.026;
    glow(ctx,k.x,k.y-26*k.s,108*k.s,`rgba(72,242,208,${pulse})`);
    const twinkle=Math.max(0,Math.sin(time*1.6+k.phase));
    if(twinkle>.76){
      const a=(twinkle-.76)*2.0,x=k.x+10*k.s,y=k.y-49*k.s;
      line(ctx,[[x-5*k.s,y],[x+5*k.s,y]],`rgba(220,255,229,${a})`,1.5);
      line(ctx,[[x,y-7*k.s],[x,y+7*k.s]],`rgba(220,255,229,${a})`,1.5);
    }
  }
  for(let i=0;i<16;i++) {
    const x=200+((i*181.17+time*(2.3+i%3))%1510);
    const y=250+((i*127.31-time*(1.5+i%4)+10000)%630);
    const a=.10+.08*Math.sin(time*.7+i*1.7);
    ellipse(ctx,x,y,1.2+i%2,1+i%2,`rgba(255,235,181,${a})`);
  }
  ctx.restore();
}
