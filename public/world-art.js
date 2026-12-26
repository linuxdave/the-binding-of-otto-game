// Original Canvas illustrations for Sonoran Desert, Tucson City and Otto's home.
// Paint stays inside the same physical obstacle rectangles used by movement.
import {gateClosure} from './door-motion.js';
import {drawAlternateBoss} from './boss-art.js';
const TAU=Math.PI*2,INK='#443e35',backs=new Map();
const ellipse=(c,x,y,rx,ry,color)=>{c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,TAU);c.fillStyle=color;c.fill();};
const line=(c,pts,color,w=3)=>{c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.stroke();};
const poly=(c,pts,fill,stroke=INK,w=3)=>{c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.lineJoin='round';c.stroke();}};
const box=(c,x,y,w,h,fill,stroke=null,r=5)=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=3;c.stroke();}};
const circle=(c,x,y,r,color)=>ellipse(c,x,y,r,r,color);
function random(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function cactus(c,x,y,s=1){
 c.save();c.translate(x,y);c.scale(s,s);ellipse(c,0,7,31,10,'#72594855');
 for(const [color,w] of [[INK,22],['#658b65',16]]){line(c,[[0,0],[0,-80]],color,w);line(c,[[-3,-29],[-25,-29],[-25,-54]],color,w*.63);line(c,[[4,-49],[24,-49],[24,-70]],color,w*.61);}
 line(c,[[-4,-7],[-4,-78]],'#a6b678',3);line(c,[[5,-10],[5,-67]],'#476c55',2);
 for(let i=0;i<5;i++){const yy=-12-i*14;line(c,[[9,yy],[14,yy-4]],'#e5d9a7',1.5);line(c,[[-9,yy-5],[-14,yy-8]],'#e5d9a7',1.5);}
 ellipse(c,-3,-93,6,5,'#e28b8a');ellipse(c,4,-93,6,5,'#f5b6a0');circle(c,0,-95,3,'#ffe5a5');c.restore();
}
function agave(c,x,y,s=1){c.save();c.translate(x,y);c.scale(s,s);for(const [dx,dy] of [[-34,-19],[-21,-42],[-5,-49],[17,-41],[32,-24]])poly(c,[[0,6],[dx,dy],[dx*.55,2]],'#809c84','#496b5b',2);c.restore();}
function lamp(c,x,y){line(c,[[x,y],[x,y-101],[x+22,y-115]],'#414c4b',8);box(c,x+7,y-124,41,17,'#335352','#253d3f');ellipse(c,x+28,y-108,15,4,'#f9d991');}
function muralSun(c,x,y,s,color='#e0a469'){c.save();c.translate(x,y);c.scale(s,s);circle(c,0,0,21,color);for(let i=0;i<12;i++){const a=i*TAU/12;line(c,[[Math.cos(a)*29,Math.sin(a)*29],[Math.cos(a)*38,Math.sin(a)*38]],color,5);}ellipse(c,-7,-3,2,3,'#7a654a');ellipse(c,7,-3,2,3,'#7a654a');line(c,[[-7,8],[0,11],[7,8]],'#7a654a',2);c.restore();}
function makeDesert(){
 const out=document.createElement('canvas');out.width=1920;out.height=1080;const c=out.getContext('2d'),r=random(92851);
 const sky=c.createLinearGradient(0,0,0,1080);sky.addColorStop(0,'#977580');sky.addColorStop(.22,'#e4ac88');sky.addColorStop(1,'#c17d57');c.fillStyle=sky;c.fillRect(0,0,1920,1080);
 circle(c,1501,117,66,'#f6d398');poly(c,[[0,199],[105,145],[199,159],[307,88],[423,171],[549,114],[685,184],[795,122],[958,193],[1123,141],[1277,185],[1390,154],[1540,193],[1692,103],[1807,143],[1920,190],[1920,290],[0,290]],'#9b7775',null);
 poly(c,[[0,227],[175,166],[328,214],[497,163],[687,228],[883,183],[1087,219],[1253,171],[1458,225],[1611,174],[1777,213],[1920,174],[1920,306],[0,306]],'#ba896f',null);
 box(c,148,218,1624,729,'#7e6048','#704f3e',15);box(c,178,244,1564,685,'#e3bb84','#916448',6);
 const sand=c.createRadialGradient(950,540,100,960,550,900);sand.addColorStop(0,'#efcf99');sand.addColorStop(1,'#d4a26f');box(c,182,247,1556,675,sand,null,2);
 // Broad, lightly worn trails lead to the four doorways. They are ground marks.
 line(c,[[195,585],[540,600],[890,578],[1300,596],[1725,585]],'#e9c58e',86);line(c,[[960,250],[941,420],[977,636],[953,910]],'#e9c58e',78);
 c.save();c.beginPath();c.rect(184,247,1552,675);c.clip();
 for(let i=0;i<360;i++){const x=188+r()*1544,y=250+r()*664;ellipse(c,x,y,1+r()*2,.7+r(),'#ab85522d');if(i%12===0)line(c,[[x,y],[x+24,y-3],[x+39,y]],'#b98c5730',2);}
 for(let i=0;i<18;i++){const x=240+r()*1450,y=270+r()*610;line(c,[[x-20,y],[x,y-5],[x+21,y]],'#fae1ad55',2);}
 c.restore();
 // Sun-dried masonry is low and irregular, with cactus stands beyond the wall.
 for(let x=165,i=0;x<1750;x+=111,i++){box(c,x,215,116,32,i%3?'#c59163':'#c8996c','#906644',3);line(c,[[x+7,220],[x+106,220]],'#ebbb83',3);box(c,x,925,116,36,i%3?'#b47c56':'#c48d60','#875e42',3);line(c,[[x+5,929],[x+107,929]],'#e4b079',3);}
 for(let y=249,i=0;y<922;y+=92,i++){box(c,148,y,32,96,i%2?'#c38b5f':'#bc8259','#895d41',3);box(c,1740,y,33,96,i%2?'#c38b5f':'#bc8259','#895d41',3);}
 for(const [x,y,s] of [[96,478,1.4],[1814,837,1.35],[318,1012,1],[1595,1024,1.15],[90,920,.75],[1829,393,.8],[528,211,.72]])cactus(c,x,y,s);
 for(const [x,y,s] of [[420,1021,1.1],[174,1029,.9],[1771,1015,.9],[1809,604,1.3],[88,666,1.25],[1288,991,.6]])agave(c,x,y,s);
 for(let i=0;i<32;i++){const x=160+r()*1580,y=973+r()*85;ellipse(c,x,y,5+r()*13,2+r()*4,'#a2735055');}
 // The southwest identity comes through a hand-painted trail sign and petroglyph.
 line(c,[[1427,1030],[1427,966]],'#675344',7);poly(c,[[1356,953],[1488,953],[1504,971],[1488,988],[1356,988]],'#94a58a','#576c57');c.textAlign='center';c.font='900 16px Trebuchet MS';c.fillStyle='#fff0c4';c.fillText('TUCSON →',1426,977);
 muralSun(c,667,977,.53,'#ebc68b');return out;
}
function building(c,x,y,w,h,color,name,accent){
 box(c,x+5,y+7,w,h,'#263f4755',null,5);box(c,x,y,w,h,color,'#505652',4);box(c,x-7,y-8,w+14,17,'#e5ca9d','#686953',2);
 box(c,x+12,y+19,w-24,29,'#315954',null,3);c.fillStyle='#f4dba6';c.textAlign='center';c.font='900 13px Trebuchet MS';c.fillText(name,x+w/2,y+39);
 for(let xx=x+19;xx<x+w-20;xx+=48){box(c,xx,y+62,31,30,'#315966','#68756b',2);line(c,[[xx+15,y+63],[xx+15,y+90]],'#abc5b2',2);line(c,[[xx+1,y+76],[xx+29,y+76]],'#8da89d',2);}
 box(c,x-4,y+h-19,w+8,21,accent,'#626b60',2);for(let i=0;i<w/23;i++)if(i%2===0)box(c,x+i*23,y+h-18,12,19,'#e6d7ae',null,1);
}
function aircraft(c,x,y,s=1,angle=0){
 // A generic twin-engine aircraft, drawn for the game rather than copied from a photograph.
 c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);c.lineJoin='round';
 ellipse(c,5,10,83,25,'#314e552c');
 poly(c,[[-26,-5],[-5,-62],[13,-62],[9,-5],[37,9],[7,12],[12,57],[-2,62],[-24,7]],'#d9d4b9','#4d686c',3);
 for(const yy of [-31,31]){box(c,-15,yy-7,43,14,'#95afb0','#536e70',6);ellipse(c,27,yy,4,6,'#36565f');line(c,[[-12,yy-4],[22,yy-4]],'#e7e5c9',2);}
 poly(c,[[-72,-6],[-24,-14],[60,-10],[86,-3],[91,1],[82,7],[60,12],[-27,11],[-74,5]],'#e9e3c8','#45666a',3);
 poly(c,[[-65,-5],[-74,-31],[-56,-31],[-42,-7]],'#76a9a4','#466e6d',2);
 line(c,[[-58,2],[70,2]],'#99bdae',4);poly(c,[[60,-8],[70,-6],[76,-2],[59,-2]],'#527a85',null);
 for(let xx=-10;xx<52;xx+=10)box(c,xx,-8,5,4,'#6a9097',null,1);
 circle(c,-5,-59,2.6,'#d8a091');circle(c,3,59,2.6,'#cae4aa');c.restore();
}
function airportBackdrop(c){
 // One shared city scene mixes the neighborhood with the airport edge.
 // Aircraft and runway markings stay outside the playable curb.
 box(c,182,136,531,104,'#7c918c','#4c686b',2);
 line(c,[[189,144],[706,144]],'#c4cab0',2);line(c,[[190,233],[706,233]],'#bac6b0',2);
 c.setLineDash([36,32]);line(c,[[235,189],[697,189]],'#dcdcc0',4);c.setLineDash([]);
 for(let i=0;i<5;i++){box(c,205+i*12,155,6,25,'#d4d6bb',null,0);box(c,205+i*12,200,6,25,'#d4d6bb',null,0);}
 for(let x=285;x<704;x+=83){circle(c,x,142,2.7,'#d1dab0');circle(c,x,235,2.7,'#9ec5c4');}
 poly(c,[[568,156],[581,132],[698,132],[711,156]],'#b9b9a3','#6d8178',3);box(c,568,156,143,77,'#b1b29a','#677d73',3);
 box(c,581,164,117,67,'#526f71','#6e8a80',2);for(let x=589;x<698;x+=17)line(c,[[x,168],[x,225]],'#698885',2);
 aircraft(c,428,188,.80,0);
 box(c,1778,241,131,236,'#81938a','#526e6d',3);line(c,[[1784,248],[1784,470]],'#d3c894',2);line(c,[[1902,248],[1902,470]],'#d3c894',2);
 c.setLineDash([24,21]);line(c,[[1844,250],[1844,465]],'#d7d8b477',3);c.setLineDash([]);
 aircraft(c,1844,353,.82,-Math.PI/2);
}
function airportTower(c){
 // Original cartoon study of the 1958 tower, after viewing the Airport
 // Authority photograph: broad vertical sign, narrow window strip, dark cab.
 c.save();
 ellipse(c,90,471,74,13,'#40555345');
 // Low executive-terminal base and a separate square shaft in three-quarter view.
 poly(c,[[20,449],[104,444],[162,454],[162,481],[20,480]],'#a49579','#576d62',3);
 box(c,31,454,119,22,'#4d6b6b','#5d7468',2);
 for(let x=40;x<145;x+=18){box(c,x,457,12,15,'#90b2a7',null,1);line(c,[[x+5,457],[x+5,472]],'#ced7b9',1.5);}
 poly(c,[[41,189],[78,177],[140,191],[140,451],[78,445],[41,453]],'#bca484','#526c63',3);
 poly(c,[[41,189],[78,177],[78,445],[41,453]],'#9c9278','#6a7967',2);
 poly(c,[[78,177],[140,191],[140,451],[78,445]],'#c5ab86',null);
 for(let y=209;y<439;y+=32){
  box(c,51,y,6,9,'#536e6b','#7e8972',1);box(c,64,y-3,6,9,'#536e6b','#7e8972',1);
  box(c,124,y+5,7,10,'#537d82','#8c987e',1);line(c,[[125,y+6],[125,y+12]],'#bfd2b6',1);
 }
 // Warm corner tubing and a blue-white face preserve the tower's neon identity.
 line(c,[[79,190],[79,441]],'#c9787180',6);line(c,[[79,190],[79,441]],'#f0b09b',2);
 line(c,[[138,197],[138,446]],'#d7988066',5);line(c,[[138,197],[138,446]],'#efc195',1.6);
 c.textAlign='center';c.textBaseline='middle';c.font='900 29px Trebuchet MS';c.lineJoin='round';
 for(const [i,letter] of [...'TUCSON'].entries()){
  const x=100,y=218+i*39;
  c.lineWidth=6;c.strokeStyle='#c98bb954';c.strokeText(letter,x,y);
  c.lineWidth=2.6;c.strokeStyle='#765e81';c.strokeText(letter,x,y);
  c.fillStyle='#d0e6eb';c.fillText(letter,x,y);
  c.lineWidth=.8;c.strokeStyle='#fce1e9';c.strokeText(letter,x,y);
 }
 // A wide glazed observation cab and flat roof, not a fantasy turret.
 poly(c,[[30,157],[78,144],[151,159],[151,186],[78,181],[30,194]],'#3d565c','#465e5b',3);
 poly(c,[[30,157],[78,144],[78,169],[34,182]],'#476871',null);
 poly(c,[[81,149],[146,161],[146,180],[81,174]],'#608086',null);
 for(const [x,y,xx,yy] of [[49,153,49,185],[69,148,69,180],[97,153,97,178],[120,157,120,181],[144,162,144,184]])line(c,[[x,y],[xx,yy]],'#b1bba0',2.8);
 poly(c,[[26,153],[77,136],[155,153],[149,161],[77,145],[31,161]],'#bab89a','#5b7266',3);
 poly(c,[[30,191],[78,178],[151,184],[151,193],[79,187],[31,201]],'#b4a286','#637467',2);
 // Guardrail, aerials and a small beacon sit below the health HUD's baseline.
 line(c,[[39,146],[39,131],[78,119],[143,132],[143,145]],'#7f9c98',2);
 line(c,[[42,137],[78,126],[139,139]],'#94ada6',1.6);
 for(const [x,y,h] of [[51,130,17],[73,124,16],[116,135,20],[135,141,16]])line(c,[[x,y],[x,y-h]],'#799b9a',2);
 line(c,[[93,136],[93,112]],'#809c90',3);circle(c,93,111,3,'#e7ae86');
 c.restore();
}
function makeCity(){
 const out=document.createElement('canvas');out.width=1920;out.height=1080;const c=out.getContext('2d'),r=random(687135);
 const sky=c.createLinearGradient(0,0,0,1080);sky.addColorStop(0,'#687f90');sky.addColorStop(.6,'#9ba6a0');sky.addColorStop(1,'#6a8684');c.fillStyle=sky;c.fillRect(0,0,1920,1080);
 poly(c,[[0,153],[110,101],[192,119],[310,53],[388,111],[524,76],[691,145],[815,101],[1007,143],[1215,58],[1411,140],[1615,91],[1799,144],[1920,92],[1920,220],[0,220]],'#8b9696',null);
 airportBackdrop(c);
 building(c,737,117,180,121,'#cfa780','SONORAN SODA','#d29a69');building(c,1026,117,204,121,'#b0a6ac','MERCADO','#8e90ac');building(c,1271,115,239,123,'#c79779','CAFÉ DEL SOL','#77a49b');building(c,1543,118,175,120,'#b7ada1','CASA','#a29b72');
 box(c,145,241,1630,714,'#b7b5a1','#526665',9);box(c,180,245,1560,680,'#667d7c','#445c5b',2);
 const road=c.createLinearGradient(0,245,0,925);road.addColorStop(0,'#738b85');road.addColorStop(1,'#607977');box(c,184,249,1552,672,road,null,0);
 // Lane markings and a restrained tram track give the city a real street plan.
 c.setLineDash([28,27]);line(c,[[214,585],[1699,585]],'#d4cfa65c',4);c.setLineDash([]);
 for(const y of [546,622])line(c,[[192,y],[1728,y]],'#395e5e50',3);
 for(const x of [905,1015])line(c,[[x,264],[x,907]],'#d8d8b038',3);
 for(const x of [205,1701])for(let y=510;y<665;y+=22)box(c,x,y,17,13,'#d6d4ae88',null,1);
 for(const y of [265,894])for(let x=886;x<1045;x+=22)box(c,x,y,13,17,'#d6d4ae88',null,1);
 for(let i=0;i<310;i++){const x=192+r()*1529,y=255+r()*659;ellipse(c,x,y,.8+r()*1.5,.6+r(),i%2?'#bbccba22':'#385b5c22');}
 for(const [x,y] of [[313,321],[1570,829]]){ellipse(c,x,y,22,15,'#536f6e');c.strokeStyle='#9cae9a';c.lineWidth=2;c.beginPath();c.ellipse(x,y,21,14,0,0,TAU);c.stroke();for(let i=-2;i<3;i++)line(c,[[x-13,y+i*4],[x+13,y+i*4]],'#304f5355',2);}
 // Pale raised curb precisely traces the physical arena limit.
 for(let x=151;x<1750;x+=84){box(c,x,925,88,28,'#b4b6a3','#73877e',2);line(c,[[x+3,928],[x+82,928]],'#e1d9b7',3);}
 for(let y=249;y<918;y+=75){box(c,149,y,31,79,'#b5b7a5','#74877d',2);box(c,1741,y,31,79,'#b5b7a5','#74877d',2);}
 for(const [x,y] of [[1819,737],[452,1054],[1585,1052]])lamp(c,x,y);
 for(const [x,y,s] of [[95,769,.8],[1819,900,.95],[232,1045,.8],[1714,1040,.9]]){box(c,x-31,y-16,62,33,'#b48d74','#5b6e60',3);cactus(c,x,y-13,s);}
 // Foreground stucco garden walls and a neighborhood mural.
 box(c,609,970,661,110,'#bcae91','#6f7b69',4);box(c,602,961,675,15,'#e1caa0','#859078',2);
 muralSun(c,691,1017,.68,'#d18d69');line(c,[[774,1044],[791,1015],[812,1030],[840,995],[866,1037],[901,1014],[924,1041]],'#7f9d88',10);for(const [x,y,s] of [[1018,1027,.39],[1110,1036,.3],[1200,1028,.35]])agave(c,x,y,s);
 airportTower(c);
 return out;
}
function worldDoors(c,room,t,holdClosed=false){
 const closure=gateClosure(room,t,holdClosed),city=room.worldId==='city',positions={N:[960,245,0],S:[960,925,Math.PI],W:[180,585,-Math.PI/2],E:[1740,585,Math.PI/2]};
 for(const dir of Object.keys(room.doors||{})){const [x,y,a]=positions[dir]||[];if(x===undefined)continue;const open=!!room.cleared&&!holdClosed;c.save();c.translate(x,y);c.rotate(a);
  box(c,-74,-109,148,126,city?'#5d7777':'#d3aa74',null,0);line(c,[[-68,15],[-68,-107]],city?'#c5c7ac':'#efd4a0',4);line(c,[[68,15],[68,-107]],city?'#c5c7ac':'#efd4a0',4);
  if(city){
   for(const xx of [-80,80]){box(c,xx-10,-86,20,105,'#425f5b','#354d49',3);box(c,xx-7,-82,14,18,open?'#a5dab5':'#e69a7c',null,2);}
   box(c,-62,-102,124,20,'#325851','#263f3e',2);c.textAlign='center';c.font='900 10px Trebuchet MS';c.fillStyle='#f0e5bf';c.fillText(open?'STREET OPEN':'BLOCK CLOSED',0,-87);
  }else{
   for(const xx of [-80,80]){box(c,xx-9,-99,18,114,'#8b694b','#664f3c',2);line(c,[[xx-4,-94],[xx-4,10]],'#d1a973',3);}
   poly(c,[[-92,-103],[78,-110],[93,-89],[-77,-84]],'#b2875e','#6a533d');
   circle(c,0,-97,8,open?'#9fc39c':'#d79b77');
  }
  if(open){for(let i=0;i<3;i++){c.globalAlpha=.5+Math.sin(t*2+i)*.12;line(c,[[-10,-13-i*24],[0,-24-i*24],[10,-13-i*24]],city?'#d0f1c6':'#fff0b4',4);}c.globalAlpha=1;}
  if(closure>0){c.save();c.beginPath();c.rect(-72,-78,144,86);c.clip();c.translate(-(1-closure)*148,0);box(c,-70,-44,140,23,city?'#ddac75':'#947451',INK,3);for(let xx=-57;xx<69;xx+=26)line(c,[[xx,-42],[xx-12,-23]],city?'#795d48':'#d1af7b',7);ellipse(c,0,-30,12,14,'#e3c17e');box(c,-3,-33,6,10,'#715e45',null,2);c.restore();}
  c.restore();
 }
}
export function drawWorldArena(c,time,room,holdClosed=false){
 const id=room?.worldId;if(id!=='desert'&&id!=='city')return false;
 if(!backs.has(id))backs.set(id,id==='desert'?makeDesert():makeCity());c.drawImage(backs.get(id),0,0);worldDoors(c,room,time,holdClosed);
 if(id==='desert')for(let i=0;i<9;i++){const x=205+(i*177+time*12)%1510,y=274+(i*97+Math.sin(time*.3+i)*13)%630;ellipse(c,x,y,1.7,1,'#fff0c13b');}
 return true;
}
export function drawWorldObstacles(c,room,time){
 const city=room?.worldId==='city';if(!city&&room?.worldId!=='desert')return false;
 for(const o of room.obstacles||[]){if(o.broken)continue;const {x,y,w,h}=o;const index=Number(o.id?.split(':').at(-1))||0;
  if(o.type==='water'){
   box(c,x+5,y+7,w,h,'#3b595038',null,4);box(c,x,y,w,h,city?'#ccd0b4':'#a89362',city?'#596f61':'#756746',4);box(c,x+6,y+6,w-12,h-12,city?'#568f95':'#678f82',null,2);box(c,x+11,y+11,w-22,h-22,city?'#72aaa9':'#8eae91',null,2);
   for(let i=0;i<4;i++){const px=x+w*(.18+i*.2),py=y+h*(.26+(i%2)*.45)+Math.sin(time*1.4+i)*3;line(c,[[px-12,py],[px+18,py]],'#d0e9bd88',2);}
   line(c,[[x+6,y+5],[x+w-6,y+5]],city?'#e8e5c6':'#cfbf8a',3);line(c,[[x+6,y+h-5],[x+w-6,y+h-5]],'#425f5b',3);
   if(city){for(const xx of [x+15,x+w-15])circle(c,xx,y+15,3,'#e5d8ad');}else{for(const xx of [x+13,x+w-18])line(c,[[xx,y+h-8],[xx-2,y+h-21],[xx+4,y+h-13]],'#627b55',2);}
  }else if(o.type==='breakable'){
   box(c,x+5,y+7,w,h,'#4b5b4539',null,4);box(c,x,y,w,h,o.hit>0?'#fff3ba':city?'#719e91':'#c39966',INK,4);box(c,x+5,y+5,w-10,h-14,city?'#92b7a1':'#deb883',null,2);
   if(city){box(c,x+3,y+2,w-6,9,'#517e70',INK,2);line(c,[[x+19,y+23],[x+29,y+18],[x+37,y+31],[x+32,y+43],[x+18,y+40],[x+15,y+31]],'#edf0bc',4);}
   else{line(c,[[x+7,y+10],[x+w-7,y+h-12]],'#826547',9);line(c,[[x+7,y+10],[x+w-7,y+h-12]],'#e7c793',4);line(c,[[x+7,y+h-12],[x+w-7,y+10]],'#95734e',4);}
   if(o.hp<=2)line(c,[[x+w*.55,y+2],[x+w*.4,y+h*.35],[x+w*.6,y+h*.62],[x+w*.42,y+h-3]],INK,3);
  }else if(city){
   box(c,x+6,y+8,w,h,'#2f53513d',null,3);box(c,x,y,w,h,'#899f91','#405e56',3);box(c,x+5,y+5,w-10,h-10,'#c5c6a6',null,2);line(c,[[x+5,y+h-7],[x+w-5,y+h-7]],'#708b77',6);
   if(index%3===0&&w>110){
    // Low garden wall/raised planter; its top remains within the collision face.
    box(c,x+12,y+12,w-24,h-27,'#7f8c68',null,2);for(let xx=x+32;xx<x+w-20;xx+=47){ellipse(c,xx,y+h*.47,20,Math.min(17,h*.2),'#708d69');ellipse(c,xx-5,y+h*.42,13,Math.min(12,h*.15),'#9aae78');circle(c,xx+5,y+h*.40,4,'#efb68f');}
   }else{
    const horizontal=w>=h;box(c,x+12,y+12,w-24,h-27,index%2?'#ab9080':'#679698','#516d62',4);
    if(horizontal){box(c,x+w*.30,y+19,w*.31,h-40,'#446c71',null,3);line(c,[[x+w*.45,y+20],[x+w*.45,y+h-22]],'#adc9ba',2);line(c,[[x+20,y+19],[x+w*.23,y+19]],'#d6ddd0',3);}
    else{box(c,x+19,y+h*.28,w-38,h*.36,'#496e72',null,3);line(c,[[x+20,y+h*.45],[x+w-20,y+h*.45]],'#bad0ba',2);}
    for(const xx of [x+13,x+w-13]){circle(c,xx,y+13,3,'#f1dfaa');circle(c,xx,y+h-17,3,'#d49376');}
   }
  }else{
   box(c,x+6,y+8,w,h,'#765a4438',null,2);box(c,x,y,w,h,'#bd8961','#78553e',3);box(c,x+5,y+5,w-10,h-13,'#dca975',null,2);line(c,[[x+5,y+7],[x+w-5,y+7]],'#f3cc94',4);line(c,[[x+5,y+h-8],[x+w-5,y+h-8]],'#9c704d',6);
   if(index%3===0&&h>100){box(c,x+12,y+15,w-24,h-37,'#af8d59',null,2);for(let xx=x+31;xx<x+w-17;xx+=43)cactus(c,xx,y+h-23,Math.min(.52,(h-35)/110));}
   else{for(let xx=x+45;xx<x+w-13;xx+=74)line(c,[[xx,y+7],[xx-3,y+h*.47],[xx+4,y+h-10]],'#bd8a59',2);if(h>80)line(c,[[x+6,y+h*.51],[x+w-7,y+h*.51]],'#bd8a59',2);if(w>125)muralSun(c,x+w*.5,y+h*.49,.4,'#c48e5c');}
  }
 }
 return true;
}
function eyes(c,x,y,separation=12,color='#fff0cc',lookX=0,lookY=0,angry=true){for(const side of [-1,1]){ellipse(c,x+side*separation,y,8,10,color);circle(c,x+side*separation+lookX*2,y+2+lookY*2,4,'#304942');if(angry)line(c,[[x+side*(separation-6),y-11],[x+side*(separation+7),y-13]],INK,3);}}
function wing(c,side,wave){poly(c,[[side*16,-36],[side*41,-58-wave*11],[side*65,-31-wave*8],[side*49,-32],[side*40,-17],[side*29,-25],[side*17,-12]],'#827ca7','#4f4e6b',3);line(c,[[side*18,-31],[side*41,-44-wave*6],[side*42,-20]],'#b8a8c5',2);}
export function drawWorldEnemy(c,e,t){
 if(e.type==='boss'&&drawAlternateBoss(c,e,t))return true;
 if(['charger','spitter'].includes(e.type)||e.type==='boss'&&(!e.bossKind||e.bossKind==='cactus'))return false;
 const boss=e.type==='boss',warn=e.phase==='warn',charging=e.phase==='charge',wave=Math.sin(t*6+(e.wobble||0));
 ellipse(c,e.x,e.y+5,boss?69:Math.max(25,e.r||29),boss?22:11,'#3f535445');c.save();c.translate(e.x,e.y);c.rotate(charging?Math.sin(t*24)*.055:wave*.025);
 if(warn){c.scale(1.11,.89);c.rotate((e.dx||0)*-.08);}if(e.phase==='burst')c.translate(-Math.cos(e.aimAngle||0)*Math.sin(t*28)*3,Math.sin(t*24)*2);
 const flash=e.hit>0;
 if(e.type==='bat'){
  wing(c,-1,warn?-1:wave);wing(c,1,warn?-1:wave);poly(c,[[-20,-21],[-24,-65],[-8,-52],[9,-54],[25,-67],[21,-19]],flash?'#fff2d0':'#71658f','#44465e',3);ellipse(c,0,-26,23,22,'#9482ad');eyes(c,0,-36,10,'#f4d79d',e.dx,e.dy);ellipse(c,0,-16,8,warn?9:5,'#3d3e50');line(c,[[-5,-20],[-3,-14]],'#fff2ce',3);line(c,[[5,-20],[3,-14]],'#fff2ce',3);line(c,[[-7,-6],[-12,2]],'#504854',3);line(c,[[7,-6],[12,2]],'#504854',3);
 }else if(e.type==='ooze'){
  poly(c,[[-37,-4],[-31,-25],[-26,-46],[-9,-56],[11,-54],[28,-41],[29,-20],[40,-2],[21,3],[8,-1],[-10,4]],flash?'#f2ffc8':'#77a8aa','#416a71',4);ellipse(c,-8,-29,21,23,'#9fc9be');eyes(c,0,-30,12,'#f4efc8',e.dx,e.dy,false);ellipse(c,0,-13,warn?15:9,warn?10:5,'#416e70');for(const [x,y,r] of [[-22,-15,5],[19,-22,4],[4,-48,4]])circle(c,x,y,r,'#c1ddc1');
 }else if(e.type==='scarab'){
  for(const side of [-1,1])for(let i=0;i<3;i++)line(c,[[side*21,-4-i*11],[side*42,-2-i*11+wave*3],[side*48,5-i*11]],'#655d46',5);
  ellipse(c,0,-25,34,36,INK);ellipse(c,0,-28,30,31,flash?'#fff3be':'#779d86');ellipse(c,-10,-34,13,24,'#9fbea0');line(c,[[0,-54],[0,-3]],'#3e6e64',4);for(let i=0;i<3;i++)line(c,[[-25,-43+i*13],[0,-35+i*13],[25,-43+i*13]],'#487b6c',3);ellipse(c,0,-7,25,18,'#baac79');eyes(c,0,-12,11,'#fff1c9',e.dx,e.dy);for(const side of [-1,1])poly(c,[[side*17,-49],[side*(warn?31:24),-67],[side*9,-60]],'#d1b981',INK,2);
 }else if(e.type==='scorpion'){
  const curl=warn?10:0;line(c,[[5,-14],[28,-42],[29,-68-curl],[10,-83-curl],[-3,-71-curl]],INK,15);line(c,[[5,-14],[28,-42],[29,-68-curl],[10,-83-curl],[-3,-71-curl]],'#b77e6e',9);poly(c,[[-7,-77-curl],[-12,-62-curl],[2,-68-curl]],'#eac18b',INK,2);
  for(const side of [-1,1])for(let i=0;i<3;i++)line(c,[[side*15,-4-i*8],[side*35,1-i*8+Math.sin(t*10+i)*3]],'#67564a',4);
  ellipse(c,0,-19,24,25,INK);ellipse(c,-2,-22,21,22,flash?'#ffe2b8':'#d18f77');for(const side of [-1,1]){line(c,[[side*15,-20],[side*40,-26],[side*46,-40]],'#986357',8);ellipse(c,side*43,-44,13,warn?17:13,'#c18979');line(c,[[side*43,-45],[side*46,-57]],'#684c47',3);}eyes(c,0,-24,10,'#fae2b5',e.dx,e.dy);line(c,[[-6,-9],[6,-9]],'#6d4f47',3);
 }else if(e.type==='thorn'){
  for(let i=0;i<12;i++){const a=i*TAU/12,x=Math.cos(a)*29,y=-28+Math.sin(a)*31;poly(c,[[x-5,y-3],[x+Math.cos(a)*(warn?18:13),y+Math.sin(a)*(warn?18:13)],[x+4,y+5]],'#e4cfa1','#756c4f',2);}
  ellipse(c,0,-28,31,33,flash?'#f4ffd0':'#8da36c');for(const x of [-15,0,15])line(c,[[x,-55],[x,-3]],'#647f56',3);ellipse(c,-10,-30,7,20,'#bbca88');eyes(c,0,-34,12,'#f8edba',e.dx,e.dy);ellipse(c,0,-16,warn?14:8,warn?9:5,'#5a7151');for(let i=0;i<5;i++)ellipse(c,Math.cos(i*TAU/5)*7,-65+Math.sin(i*TAU/5)*4,6,4,'#e7a097');circle(c,0,-65,4,'#f4d892');
 }else if(e.type==='burrower'){
  const under=e.phase==='burrow';ellipse(c,0,0,38,12,'#b99160');line(c,[[-32,0],[-13,-5],[10,0],[30,-4]],'#e1bc81',4);c.save();if(under){c.beginPath();c.rect(-80,-150,160,157);c.clip();c.translate(0,26);c.globalAlpha=.7;}
  ellipse(c,0,-23,29,31,INK);ellipse(c,0,-25,26,28,flash?'#fce4ba':'#bd9e7c');ellipse(c,-8,-30,14,22,'#dec398');poly(c,[[-21,-40],[-29,-58],[-11,-49]],'#b49678',INK,2);poly(c,[[21,-40],[29,-58],[11,-49]],'#b49678',INK,2);eyes(c,0,-33,11,'#fbe9c3',e.dx,e.dy);ellipse(c,0,-20,12,8,'#dbb59a');circle(c,-3,-20,2,'#665d4f');circle(c,3,-20,2,'#665d4f');line(c,[[-4,-11],[-4,-5]],'#fff3ce',4);line(c,[[4,-11],[4,-5]],'#fff3ce',4);for(const side of [-1,1]){ellipse(c,side*27,-6,12,7,'#9a8063');for(let i=0;i<3;i++)line(c,[[side*(22+i*4),-9],[side*(24+i*4),-2]],'#e9d5ac',2);}c.restore();
 }else if(e.type==='rat'){
  line(c,[[21,-4],[40,4],[55,-2],[61,-13]],'#8f7b77',7);line(c,[[21,-5],[40,3],[55,-3],[61,-14]],'#d4ac9b',3);ellipse(c,0,-23,28,29,INK);ellipse(c,-2,-24,25,26,flash?'#fff0ce':'#99a499');circle(c,-22,-48,14,'#73877e');circle(c,22,-48,14,'#73877e');circle(c,-22,-48,9,'#d4aa9c');circle(c,22,-48,9,'#d4aa9c');eyes(c,0,-31,11,'#f5ecd0',e.dx,e.dy);ellipse(c,0,-12,18,12,'#c6c4a6');ellipse(c,0,-18,7,5,'#836b69');for(const side of [-1,1]){line(c,[[side*10,-13],[side*31,-18]],'#e8debf',2);line(c,[[side*11,-10],[side*34,-6]],'#e8debf',2);}line(c,[[-3,-6],[-3,0]],'#fff4d0',4);line(c,[[3,-6],[3,0]],'#fff4d0',4);
 }else if(e.type==='drone'){
  for(const side of [-1,1]){line(c,[[side*18,-32],[side*40,-43]],'#4a6367',8);ellipse(c,side*44,-49,22,6,'#344f5e');ellipse(c,side*44,-50,27,2+Math.abs(wave)*2,'#b8d8c188');box(c,side*44-8,-48,16,10,'#acbdaf','#4b6564',3);}
  box(c,-27,-46,54,38,flash?'#f1ffd1':'#96bdb4',INK,9);box(c,-22,-38,44,22,'#3e6270',null,5);for(const side of [-1,1])ellipse(c,side*11,-27,6,warn?3:6,warn?'#f4c48f':'#cdf1b4');box(c,-10,-8,20,11,'#d1b797','#4d625e',3);line(c,[[0,-4],[0,5]],'#3f6265',5);circle(c,0,-53,4,warn?'#f5a58b':'#c9e2a2');
 }else if(e.type==='skater'){
  for(const side of [-1,1])circle(c,side*23,7,7,'#444e51');line(c,[[-34,0],[28,0],[37,-8]],'#d6aa82',10);line(c,[[-34,-3],[28,-3],[37,-11]],'#7ba997',5);line(c,[[-14,-22],[-16,-6]],'#526f69',9);line(c,[[12,-22],[18,-6]],'#526f69',9);
  box(c,-22,-50,44,32,flash?'#f7efc0':'#c18e7d',INK,9);line(c,[[-20,-43],[-36,-31]],'#526f69',9);line(c,[[20,-44],[34,-51]],'#526f69',9);ellipse(c,0,-57,25,20,'#bcc7a9');poly(c,[[-25,-59],[-21,-73],[0,-80],[24,-71],[26,-57]],'#7898aa',INK,3);box(c,-23,-63,47,12,'#3b5b65',null,3);line(c,[[-16,-59],[-5,-59]],'#b9e2d0',3);line(c,[[6,-59],[17,-59]],'#b9e2d0',3);ellipse(c,0,-44,7,4,'#5b6258');
 }else if(e.type==='turret'){
  for(const side of [-1,1])line(c,[[side*10,-14],[side*27,6]],'#526967',9);box(c,-29,-22,58,24,'#718d84',INK,6);box(c,-23,-60,46,40,flash?'#fff2c7':'#c5ae8b',INK,7);box(c,-18,-53,36,21,'#425f66',null,5);eyes(c,0,-45,9,warn?'#ffd59c':'#d3e5bb',e.dx,e.dy,false);line(c,[[0,-25],[(e.dx||0)*20,-25+(e.dy||0)*15]],'#5a7678',15);circle(c,(e.dx||0)*20,-25+(e.dy||0)*15,7,'#354e56');line(c,[[-15,-65],[15,-65]],'#dca679',5);circle(c,0,-68,4,warn?'#fbb496':'#a3c59b');
 }else if(e.bossKind==='devil'){
  const low=(e.bossStage||1)>1;for(let i=0;i<5;i++){const yy=-4-i*23,width=25+i*12;ellipse(c,Math.sin(t*4+i)*5,yy,width,10+i*2,i%2?'#bd936e':'#d5ac7a');line(c,[[-width*.85,yy-2],[0,yy-7],[width*.8,yy]],'#edc995',3);}
  for(const side of [-1,1]){poly(c,[[side*31,-93],[side*57,-127],[side*48,-99],[side*71,-111],[side*55,-80]],'#d8b886',INK,3);line(c,[[side*48,-61],[side*79,-75],[side*91,-56]],'#ba8b66',14);line(c,[[side*49,-64],[side*77,-77],[side*89,-60]],'#ecc18a',7);}
  ellipse(c,0,-73,48,35,flash?'#fff3cd':'#c99d71');eyes(c,0,-85,22,'#ffe4a9',e.dx,e.dy);for(const side of [-1,1])line(c,[[side*7,-101],[side*35,-108]],'#845f4c',6);ellipse(c,0,-56,warn?23:16,warn?16:9,'#6f5c4b');line(c,[[-9,-63],[-6,-53]],'#fff0c5',4);line(c,[[9,-63],[6,-53]],'#fff0c5',4);
  for(let i=0;i<5;i++){const a=t*(low?5:3)+i*TAU/5;ellipse(c,Math.cos(a)*70,-47+Math.sin(a)*18,5,3,'#8d795a');}
 }else if(e.bossKind==='traffic'){
  for(const side of [-1,1]){box(c,side*46-18,-12,36,30,'#3d545a',INK,7);box(c,side*46-12,-9,24,18,'#86a494',null,4);line(c,[[side*41,-80],[side*78,-61],[side*84,-25]],'#4b6b6b',19);line(c,[[side*42,-82],[side*77,-65],[side*83,-29]],'#aec0a4',10);box(c,side*84-12,-35,24,20,'#d0b890',INK,4);}
  box(c,-51,-115,102,111,flash?'#fff3c4':'#dfb875',INK,13);box(c,-40,-108,80,88,'#425a5b','#756b53',9);box(c,-61,-126,122,20,'#b3b79c',INK,5);
  const traffic=e.attack==='red'?0:e.attack==='junction'?1:2;for(let i=0;i<3;i++){const cy=-90+i*27;ellipse(c,0,cy,20,12,'#2f494e');ellipse(c,0,cy,15,10,i===traffic?['#ef9f88','#f6d59a','#b6dfa0'][i]:['#845f59','#8b8059','#5b7d62'][i]);if(i===traffic)ellipse(c,-4,cy-3,6,3,'#fff4c6');}
  for(const side of [-1,1]){box(c,side*22-10,-107,20,8,'#d7dac1',null,2);line(c,[[side*10,-110],[side*33,-115]],'#3b5354',5);}line(c,[[-21,-8],[0,0],[21,-8]],'#506560',6);box(c,-14,-143,28,17,'#809d94',INK,3);circle(c,0,-145,7,warn?'#f6c093':'#abcdb2');
 }
 c.restore();return true;
}
export function drawEnemyStatus(c,e,t){
 if(e.slow>0||e.frozen>0){c.save();c.globalAlpha=e.frozen>0?.66:.45;c.strokeStyle='#bdeff3';c.lineWidth=e.frozen>0?3:2;const rr=(e.r||30)+5;c.beginPath();c.ellipse(e.x,e.y,rr,rr*.4,0,0,TAU);c.stroke();for(let i=0;i<3;i++){const a=i*TAU/3+t*.3,x=e.x+Math.cos(a)*rr,y=e.y-20+Math.sin(a)*rr*.5;line(c,[[x-4,y],[x+4,y]],'#d7fbef',2);line(c,[[x,y-5],[x,y+5]],'#d7fbef',2);}c.restore();}
 if(e.burn>0){for(let i=0;i<3;i++)ellipse(c,e.x-17+i*17,e.y-8-Math.sin(t*15+i)*6,4,8,'#f2aa6577');}
 drawMarkedCrosshair(c,e,t);
}
export function drawMarkedCrosshair(c,e,t){
 if(!e.marked)return;
 const height=e.type==='boss'?176:({scorpion:112,skater:104,spitter:100,bat:96}[e.type]||88),x=e.x,y=e.y-height;
 c.save();c.translate(x,y);c.lineWidth=5;c.strokeStyle='#393246';c.beginPath();c.arc(0,0,9,0,TAU);c.stroke();
 c.lineWidth=2.5;c.strokeStyle='#fff3dc';c.beginPath();c.arc(0,0,9,0,TAU);c.stroke();
 for(const points of [[[-15,0],[-5,0]],[[5,0],[15,0]],[[0,-15],[0,-5]],[[0,5],[0,15]]]){line(c,points,'#393246',6);line(c,points,'#f1baff',3);}
 circle(c,0,0,2.5,'#fff1ab');c.restore();
}
export function drawHazards(c,hazards,t){
 for(const h of hazards||[]){if(h.life<=0)continue;const warm=h.warmup>0,fade=Math.min(1,h.life/.5),color=h.color||(h.kind==='sand'?'#d5a56c':'#75aa87');c.save();c.globalAlpha=(warm?.15:.36)*fade;ellipse(c,h.x,h.y,h.r,h.r,color);c.globalAlpha=.5*fade;c.strokeStyle=color;c.lineWidth=warm?2:3;c.setLineDash(warm?[5,7]:[]);c.beginPath();c.arc(h.x,h.y,h.r-2,0,TAU);c.stroke();c.setLineDash([]);for(let i=0;i<3;i++){const a=i*TAU/3+t;ellipse(c,h.x+Math.cos(a)*h.r*.48,h.y+Math.sin(a)*h.r*.48,4,2,color);}c.restore();}
}
function makeHome(){
 const out=document.createElement('canvas');out.width=1920;out.height=1080;const c=out.getContext('2d'),r=random(5743);
 const sky=c.createLinearGradient(0,0,0,1080);sky.addColorStop(0,'#657b8e');sky.addColorStop(.48,'#deb292');sky.addColorStop(1,'#d5aa7c');c.fillStyle=sky;c.fillRect(0,0,1920,1080);
 circle(c,1510,288,87,'#f7d8a2');poly(c,[[0,546],[145,412],[289,480],[436,350],[664,515],[789,441],[996,537],[1220,419],[1461,501],[1620,406],[1830,478],[1920,420],[1920,700],[0,700]],'#a48e88',null);
 box(c,0,626,1920,454,'#c6a279',null,0);box(c,306,505,1200,288,'#be9878','#6d705c',8);box(c,289,485,1235,36,'#e2bd8c','#86745b',5);box(c,590,452,587,342,'#d2af89','#7f7960',5);box(c,575,435,618,27,'#f0ce9e','#837c62',4);
 for(const x of [362,1263]){box(c,x,567,175,116,'#477d82','#788974',5);line(c,[[x+87,571],[x+87,679]],'#b0c5a4',7);line(c,[[x+5,624],[x+169,624]],'#b0c5a4',7);box(c,x-10,683,195,15,'#a48b69','#71806a',3);}
 box(c,812,550,144,243,'#557e69','#797a58',10);box(c,825,563,118,196,'#6a967c',null,7);circle(c,930,666,7,'#edd4a0');box(c,768,793,233,20,'#e1c397','#978563',5);box(c,751,813,269,21,'#cdb089','#927f62',4);muralSun(c,1067,577,.8,'#e2c292');
 box(c,628,531,92,39,'#9fa37d','#7d805c',6);c.textAlign='center';c.font='900 21px Trebuchet MS';c.fillStyle='#f7e3b5';c.fillText('OTTO',674,558);
 // An in-ground pool and stepping stones gently recall where the journey began.
 box(c,185,824,468,169,'#e7ceaa','#a08c70',31);box(c,204,843,430,129,'#518e96','#60998f',22);box(c,216,850,406,110,'#7ab4b5',null,19);for(let i=0;i<8;i++)line(c,[[236+i*48,874+i%2*41],[267+i*47,874+i%2*41]],'#c5e0c699',3);
 for(let i=0;i<4;i++)ellipse(c,850+i*31,863+i*42,39,13,'#e1c69c');
 for(const [x,y,s] of [[225,774,1.35],[1585,790,1.55],[1715,980,1.1],[111,1000,.9]])cactus(c,x,y,s);for(const [x,y,s] of [[1190,838,1.3],[1505,898,1.2],[733,970,.8]])agave(c,x,y,s);
 for(let i=0;i<60;i++)ellipse(c,80+r()*1760,833+r()*210,2+r()*4,1+r()*2,'#9e82563b');
 // Porch lights and a welcoming doormat, with no additional story machinery.
 for(const x of [789,980]){box(c,x,605,15,32,'#536c5a','#465b4d',3);box(c,x+3,610,9,19,'#f5d9a2',null,2);}box(c,826,793,117,13,'#9ca37a',null,3);
 return out;
}
export function drawHomeArrival(c,t){if(!backs.has('home'))backs.set('home',makeHome());c.drawImage(backs.get('home'),0,0);for(let i=0;i<10;i++){const x=1080+i*65,y=470+Math.sin(t*.8+i)*50;ellipse(c,x,y,1.5,1.5,'#f5e6ad77');}}
