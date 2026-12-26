import {drawArena,drawObstacles} from './arena-art.js';
import {drawWorldEnemy,drawEnemyStatus,drawMarkedCrosshair,drawHazards,drawHomeArrival} from './world-art.js';
import {drawGameplayOtto,drawPlayerProjectile,drawWeaponEffects} from './character-art.js';
import {roomLoot} from './minimap.js';
import {worldAt} from './worlds.js';
const TAU=Math.PI*2;
const ink='#39352f';
const circle=(c,x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill();};
const ellipse=(c,x,y,rx,ry,color)=>{c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=color;c.fill();};
const line=(c,pts,color,w=3)=>{c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.stroke();};
export function iconSVG(id){
 const shapes={
  chill:'<path d="M32 8v48M11 20l42 24M11 44l42-24M25 12l7 7 7-7M25 52l7-7 7 7M13 28l10-2-3-10M44 48l-3-10 10-2M13 36l10 2-3 10M44 16l-3 10 10 2" fill="none" stroke="#bcecf1" stroke-width="4" stroke-linecap="round"/>',
  shatter:'<path d="M14 44l4-24 12-9 2 25-8 15zM35 34l8-24 10 18-5 24-13-9z" fill="#dac5f5" stroke="#806a9e" stroke-width="3"/><path d="M18 20l9 17-3 14M43 10l1 25 4 17" fill="none" stroke="#fff0d7" stroke-width="3"/><path d="M5 35l7-3M31 3l1 6M55 52l5 4" stroke="#e9def7" stroke-width="3"/>',
  magnet:'<path d="M15 13v22a17 17 0 0034 0V13H37v22a5 5 0 01-10 0V13Z" fill="#efaaaa" stroke="#9c656e" stroke-width="3"/><path d="M15 12h12v10H15zM37 12h12v10H37z" fill="#d4e3d4"/><path d="M31 4v8M4 22l7 3M60 22l-7 3" stroke="#f2d8ad" stroke-width="3"/>',
  echo:'<path d="M12 28h11l13-12v32L23 36H12Z" fill="#d4bce9" stroke="#7a668f" stroke-width="3"/><path d="M43 23q10 9 0 18M50 15q19 17 0 34" fill="none" stroke="#e6d0f3" stroke-width="4" stroke-linecap="round"/>',
  venom:'<path d="M25 10q19-7 21 11l-6 26q-5 13-22 6T16 34Z" fill="#9bba73" stroke="#617b53" stroke-width="3"/><path d="M26 16l-6 26q-1 8 8 9" fill="none" stroke="#d1df99" stroke-width="4"/><circle cx="36" cy="27" r="5" fill="#bbaaeb"/><circle cx="31" cy="43" r="4" fill="#bbaaeb"/><circle cx="30" cy="7" r="3" fill="#dec8ef"/>',
  ghost:'<path d="M15 51V29q0-21 17-21t17 21v22l-9-7-8 9-8-9Z" fill="#c6eeeb" stroke="#699c9a" stroke-width="3"/><ellipse cx="26" cy="29" rx="4" ry="7" fill="#537879"/><ellipse cx="39" cy="29" rx="4" ry="7" fill="#537879"/><ellipse cx="32" cy="42" rx="5" ry="4" fill="#93bdb7"/>',
  trail:'<path d="M10 45q4-14 15-8t10-11q-3-13 10-12t10 15q-9 7-4 16T35 56q-13-9-25-2Z" fill="#c1d887" stroke="#7d945a" stroke-width="3"/><circle cx="42" cy="25" r="6" fill="#e4ecb3"/><circle cx="23" cy="45" r="5" fill="#e4ecb3"/><circle cx="11" cy="28" r="3" fill="#d7e6a4"/>',
  boots:'<path d="M13 12h18v23l18 5q9 3 6 14H12V35Z" fill="#96d6c8" stroke="#4d8b7e" stroke-width="3"/><path d="M14 48h39M19 26h12M19 33h12M35 39l-3 8M44 42l-3 5" stroke="#e5efba" stroke-width="4"/><path d="M7 20l-5 3M7 31l-5 3" stroke="#c8dea3" stroke-width="3"/>',
  needle:'<path d="M9 53L43 13q8-9 12-4t-4 12Z" fill="#ede2af" stroke="#9a9269" stroke-width="3"/><path d="M46 15l4-4" stroke="#4b6b5a" stroke-width="3"/><path d="M11 14q23 1 15 17t26 16" fill="none" stroke="#a3c986" stroke-width="4"/>',
  backfire:'<path d="M45 14v12H29V15L8 33l21 17V38h19q9-1 7-12Z" fill="#e9b28d" stroke="#996c56" stroke-width="3"/><path d="M55 10l5-5M55 52l5 5" stroke="#f3d29f" stroke-width="3"/>',
  coil:'<path d="M14 49q-8-5 1-11l30-16q10-6 1-9t-11 5v31q0 10-9 7t-1-10l25-15q9-5 3-11" fill="none" stroke="#edb3cf" stroke-width="7" stroke-linecap="round"/><path d="M9 9l9 7M54 49l6 5" stroke="#dacbf0" stroke-width="3"/>',
  honey:'<path d="M20 14h25l7 17-7 24H18l-6-24Z" fill="#e7bc72" stroke="#9d7948" stroke-width="3"/><path d="M19 10h27v8H19z" fill="#ede0ad"/><path d="M16 29q8 9 14 0t18 0" fill="none" stroke="#f8dfa0" stroke-width="5"/><path d="M28 36h10l5 8-5 8H28l-5-8Z" fill="#f2d798" stroke="#bb9656" stroke-width="2"/>',
  balloon:'<ellipse cx="32" cy="25" rx="19" ry="22" fill="#eca8a1" stroke="#9c6e6d" stroke-width="3"/><path d="M32 46l-5 7h10z" fill="#df938e"/><path d="M32 52q-8 5 1 10" fill="none" stroke="#e4d4b0" stroke-width="2"/><path d="M22 24q-1-9 7-12" fill="none" stroke="#ffe2be" stroke-width="4" stroke-linecap="round"/>',
  panic:'<path d="M31 6l6 14 15-6-5 16 13 7-17 5-1 17-12-12-14 10 1-17-15-7 15-8-3-16 14 7Z" fill="#eeb0c0" stroke="#a36781" stroke-width="3"/><circle cx="31" cy="31" r="12" fill="#f7dfb1"/><path d="M31 24v10M31 39v2" stroke="#975e68" stroke-width="4"/>',
  shell:'<path d="M32 7l22 10-4 24-18 17-18-17-4-24Z" fill="#89c0ad" stroke="#4d8c7e" stroke-width="3"/><path d="M32 13v37M17 24l15 8 15-8M19 38l13-6 13 6" fill="none" stroke="#cae4b9" stroke-width="3"/>',
  reserve:'<path d="M18 20h28l5 34H13Z" fill="#edb580" stroke="#ab7c50" stroke-width="3"/><path d="M23 8h18v13H23z" fill="#d0d6a8" stroke="#7a8e64" stroke-width="3"/><path d="M23 37h18M32 28v18" stroke="#f9e6ad" stroke-width="6"/>',
  comet:'<path d="M10 49L35 9l-4 18L58 6 45 31l12-5-16 24Z" fill="#c3a9e6" stroke="#7e6a9b" stroke-width="3"/><circle cx="24" cy="43" r="14" fill="#ded3f2" stroke="#9582b0" stroke-width="3"/><circle cx="21" cy="40" r="4" fill="#a58fc6"/>',
  siphon:'<path d="M12 20q3-8 12-6l6-4 8 5 14 4-2 32-13 4-10-3-13 2Z" fill="#c7d992" stroke="#8b9a62" stroke-width="3"/><circle cx="22" cy="28" r="5" fill="#95b177"/><circle cx="39" cy="25" r="4" fill="#95b177"/><circle cx="35" cy="42" r="6" fill="#95b177"/><circle cx="19" cy="45" r="3" fill="#95b177"/><path d="M6 6l-4 7q5 5 8 0Z" fill="#a4d5c0"/>',
  fork:'<path d="M32 48V29M32 30L16 19M32 30L48 19" fill="none" stroke="#d1ed89" stroke-width="8" stroke-linecap="round"/><circle cx="16" cy="17" r="7" fill="#e7ffb0"/><circle cx="32" cy="13" r="7" fill="#e7ffb0"/><circle cx="48" cy="17" r="7" fill="#e7ffb0"/>',
  soda:'<path d="M22 12h20l5 39Q32 57 17 51z" fill="#72d3d1" stroke="#1d646a" stroke-width="3"/><path d="M24 10h16M22 17h20" stroke="#e9f2c6" stroke-width="5"/><path d="M35 23l-9 14h9l-5 10 13-17h-10z" fill="#f8f5b0"/>',
  hot:'<path d="M41 15Q56 38 31 49Q15 57 13 48Q34 41 31 19Z" fill="#ff9171" stroke="#964837" stroke-width="3"/><path d="M31 20l11-4M35 15Q32 7 41 7" fill="none" stroke="#b5da7c" stroke-width="5" stroke-linecap="round"/>',
  rubber:'<path d="M13 44Q37 47 44 22M31 25l14-7 5 16" fill="none" stroke="#dcacee" stroke-width="7" stroke-linecap="round"/><path d="M13 11v43h40" fill="none" stroke="#a7c4bd" stroke-width="3"/>',
  seek:'<path d="M13 43Q20 14 37 18Q57 23 46 41Q34 58 13 43Z" fill="#90dacc" stroke="#306d66" stroke-width="3"/><circle cx="33" cy="32" r="11" fill="#fff4c3"/><circle cx="37" cy="32" r="6" fill="#315948"/>',
  split:'<path d="M12 44Q10 15 26 16L30 45Z" fill="#b4da67" stroke="#466b46" stroke-width="3"/><path d="M35 45L38 16Q55 15 53 44Z" fill="#d3ee8a" stroke="#466b46" stroke-width="3"/><path d="M26 8l5 6M43 7l-5 7" stroke="#f9e7ac" stroke-width="3"/>',
  thunder:'<path d="M35 7L14 34h16l-7 23 28-33H35Z" fill="#f7da7e" stroke="#af8449" stroke-width="3"/>',
  static:'<circle cx="32" cy="32" r="17" fill="#c6adf0" stroke="#766194" stroke-width="3"/><path d="M32 3v8M32 53v8M3 32h8M53 32h8M11 11l6 6M47 47l6 6M11 53l6-6M47 17l6-6" stroke="#f4dfa7" stroke-width="4"/><path d="M22 33h20M32 23v20" stroke="#fff4c3" stroke-width="4"/>',
  pepper:'<path d="M17 43l8-18 12 13-11 13zM35 15l11-5 5 16-14 2zM41 42l11-5 3 12-10 5z" fill="#f28f60" stroke="#954d3e" stroke-width="3"/><path d="M18 15l7 3M13 32l-5 4M32 57l4 4" stroke="#f6d493" stroke-width="3"/>',
  giant:'<path d="M15 17h34l-4 34Q32 58 19 51Z" fill="#9bcda6" stroke="#426f5c" stroke-width="3"/><ellipse cx="32" cy="17" rx="17" ry="7" fill="#cfec85"/><path d="M38 17l5-12h10" fill="none" stroke="#f0bb82" stroke-width="5"/><path d="M26 31h12M32 25v12" stroke="#f7ecc0" stroke-width="5"/>',
  orbit:'<ellipse cx="32" cy="32" rx="27" ry="13" transform="rotate(-30 32 32)" fill="none" stroke="#abc7d9" stroke-width="3"/><path d="M37 14Q21 28 41 47Q15 50 17 28Q19 15 37 14Z" fill="#d1bbea"/><circle cx="54" cy="21" r="6" fill="#d9f2a0"/>',
  leech:'<path d="M32 51L13 32Q3 17 17 12Q26 8 32 19Q40 8 49 13Q61 20 50 34Z" fill="#ee9d9a" stroke="#9b5d60" stroke-width="3"/><path d="M19 30h9l4-9 5 18 5-9h9" fill="none" stroke="#ddf29d" stroke-width="4"/>'
 };
 return '<svg viewBox="0 0 64 64" aria-hidden="true">'+(shapes[id]||'<circle cx="32" cy="32" r="18" fill="#c8e98c"/><path d="M32 18v28M18 32h28" stroke="#385949" stroke-width="5"/>')+'</svg>';
}
export class Renderer {
 constructor(canvas){this.c=canvas.getContext('2d',{alpha:false});this.canvas=canvas;this.ready=Promise.resolve();this.scale=1;this.shakeEnabled=true;this.iconImages=new Map();this.resize();}
 resize(){
  const rect=this.canvas.getBoundingClientRect();
  const scale=Math.min(2,Math.max(1,rect.width*window.devicePixelRatio/1920));
  this.canvas.width=Math.round(1920*scale);this.canvas.height=Math.round(1080*scale);this.scale=scale;
 }
 draw(g,t,scene='playing',inputMode='keyboard'){
  const c=this.c;c.setTransform(this.scale,0,0,this.scale,0,0);c.clearRect(0,0,1920,1080);
  if(g.journeyComplete&&scene!=='title'){
   drawHomeArrival(c,t);const arriving=g.presentation?.kind==='arrival',q=arriving?g.presentation.progress:1;
   this.drawOtto(c,{...g.player,x:805+78*q,y:918-124*q,vx:arriving?90:0,vy:arriving?-140:0,step:t*8,lookX:0,lookY:-1,aimX:0,aimY:-1,recoil:0,invuln:0,dashTime:0,dashCD:1},t);
   if(arriving){c.fillStyle='#fff0c1';c.globalAlpha=Math.max(0,.35-q);c.fillRect(0,0,1920,1080);c.globalAlpha=1;}return;
  }
  c.save();
  const shake=scene==='playing'&&this.shakeEnabled?g.shake:0;c.translate(Math.sin(t*113)*shake,Math.cos(t*89)*shake*.7);
  const bossDefeat=g.presentation?.kind==='boss-defeat';
  drawArena(c,t,g.room,bossDefeat);
  drawObstacles(c,g.room,t);
  this.drawSplats(c,g.splats||[]);
  for(const pool of g.pools){c.globalAlpha=Math.min(.27,pool.life*.07);ellipse(c,pool.x,pool.y,pool.r,pool.r*.36,'#718b34');ellipse(c,pool.x-9,pool.y-3,pool.r*.38,pool.r*.15,'#b1c568');}c.globalAlpha=1;
  drawHazards(c,g.hazards,t);
  if(scene==='title'){this.drawEnemy(c,{type:'spitter',x:1540,y:440,wobble:2,phase:'move',hit:0,hp:6,maxHp:6},t);c.restore();return;}
  for(const e of g.enemies){
   if(e.spawn>0){
    c.save();c.globalAlpha=.4+Math.sin(t*10)*.12;c.strokeStyle='#b08a58';c.lineWidth=3;c.beginPath();c.ellipse(e.x,e.y,36,13,0,0,TAU);c.stroke();for(let i=0;i<4;i++)circle(c,e.x+Math.cos(i*1.8+t)*27,e.y+Math.sin(i*1.8+t)*9,3,'#d6b981');c.restore();drawMarkedCrosshair(c,e,t);
   }
  }
  if(g.exit&&!bossDefeat)this.drawExit(c,g.exit,t);
  for(const h of g.pickups||[])h.type==='coin'?this.drawCoin(c,h,t):this.drawHeart(c,h.x,h.y,t);
  if(g.reward&&!bossDefeat)this.drawReward(c,g.reward,t);
  const sorted=[...g.enemies.filter(e=>e.spawn<=0),...(g.machine?[{...g.machine,type:'machine'}]:[]),...(bossDefeat&&g.presentation.boss?[{...g.presentation.boss,type:'defeatingBoss'}]:[]),{...g.player,type:'player',shield:g.shieldCharges,deathProgress:g.presentation?.kind==='death'?g.presentation.progress:g.player.hp<=0?1:0}].sort((a,b)=>a.y-b.y);
  for(const e of sorted)e.type==='player'?this.drawOtto(c,e,t):e.type==='machine'?this.drawMachine(c,e,t,g.nearMachine(),inputMode):e.type==='defeatingBoss'?this.drawBossDefeat(c,e,g.presentation.progress,t):this.drawEnemy(c,e,t);
  for(const s of g.shots){
   if(drawPlayerProjectile(c,s,t))continue;
   c.save();c.translate(s.x,s.y);c.rotate(Math.atan2(s.vy,s.vx));ellipse(c,-9,0,s.fragment?14:21,s.r*.75,'#64833c88');ellipse(c,0,0,s.r*1.3,s.r,'#425732');ellipse(c,1,-1,s.r*1.12,s.r*.78,s.color||(s.fragment?'#d4f57a':'#bae45c'));ellipse(c,3,-3,s.r*.45,s.r*.25,'#f0ffc4');c.restore();
  }
  drawWeaponEffects(c,g.weaponEffects||[],t);
  for(const s of g.hostile){const r=s.r||11;ellipse(c,s.x,s.y+10,r+3,6,'#6b594342');circle(c,s.x,s.y,r+4,'#603f43');circle(c,s.x,s.y,r,s.color||'#f88d8f');circle(c,s.x-3,s.y-4,r*.35,'#ffe4b5');}
  for(const o of g.orbitals||[]){ellipse(c,o.x,o.y+15,13,5,'#5d566b33');circle(c,o.x,o.y,o.r||12,'#6f6293');circle(c,o.x,o.y,(o.r||12)-3,'#d6c1f1');circle(c,o.x-3,o.y-3,3,'#fff5cf');}
  for(const bolt of g.lightnings||[]){const pts=bolt.points.map(p=>Array.isArray(p)?p:[p.x,p.y]);c.globalAlpha=Math.min(1,bolt.life*5);line(c,pts,'#8f85e755',13);line(c,pts,'#e8c4ff',5);line(c,pts,'#fff3cc',2);}c.globalAlpha=1;
  for(const p of g.particles){c.globalAlpha=Math.min(1,p.life*3);circle(c,p.x,p.y-p.z,p.r,p.color);}c.globalAlpha=1;
  for(const ring of g.rings){c.globalAlpha=Math.max(0,ring.life*3);c.lineWidth=8;c.strokeStyle=ring.color;c.beginPath();c.arc(ring.x,ring.y,ring.r,0,TAU);c.stroke();}c.globalAlpha=1;
  if(scene==='playing'){
   const p=g.player,x=p.x+p.aimX*112,y=p.y-36+p.aimY*112;c.strokeStyle='#304f40aa';c.lineWidth=2.5;c.beginPath();c.arc(x,y,9,0,TAU);c.stroke();line(c,[[x-15,y],[x-8,y]],'#e5efb7',2);line(c,[[x+8,y],[x+15,y]],'#e5efb7',2);line(c,[[x,y-15],[x,y-8]],'#e5efb7',2);line(c,[[x,y+8],[x,y+15]],'#e5efb7',2);
  }
  if(g.player.hp<=2&&scene==='playing'){const grad=c.createRadialGradient(960,540,340,960,540,1000);grad.addColorStop(0,'#e4675500');grad.addColorStop(1,'#a6243540');c.fillStyle=grad;c.fillRect(0,0,1920,1080);}
  c.restore();
  if(g.presentation?.kind==='death'){const q=g.presentation.progress;c.save();const shade=c.createRadialGradient(g.player.x,g.player.y-25,70,g.player.x,g.player.y-25,1050);shade.addColorStop(0,'#502d2800');shade.addColorStop(1,'#3e171de8');c.globalAlpha=q*.85;c.fillStyle=shade;c.fillRect(0,0,1920,1080);c.restore();}
  if(scene!=='title'){this.drawMap(c,g);const boss=g.enemies.find(e=>e.type==='boss'&&e.hp>0);if(boss)this.drawBossHealth(c,boss);}
 }
 drawSplats(c,splats){
  for(const s of splats){c.save();c.globalAlpha=Math.min(.8,s.life/.65);c.translate(s.x,s.y);c.rotate(Math.atan2(s.ny||0,s.nx||1));const r=s.r||16;
   ellipse(c,0,0,r*.6,r,s.color||'#b9d86d');ellipse(c,-r*.1,-r*.14,r*.27,r*.45,'#f4f2bd77');
   for(let i=0;i<5;i++){const a=i*2.4+s.x*.013;ellipse(c,Math.sin(a)*r*.7,Math.cos(a)*r*1.4,2+i%2,3+i%3,s.color||'#b9d86d');}
   line(c,[[0,r*.5],[-r*.1,r*1.55]],s.color||'#b9d86d',3);c.restore();
  }
 }
 drawBossDefeat(c,boss,q,t){
  c.save();c.translate(boss.x,boss.y);c.rotate(Math.sin(q*36)*.08*q);c.scale(1-q*.65,1-q*.75);c.globalAlpha=Math.max(0,1-q*1.15);this.drawEnemy(c,{...boss,type:'boss',x:0,y:0,phase:'recover',marked:false,hit:Math.sin(q*45)>.2?1:0},t);c.restore();
  c.save();const burst=Math.min(1,q*1.8);c.globalAlpha=Math.sin(q*Math.PI)*.85;
  for(let i=0;i<24;i++){const a=i*TAU/24,r=30+burst*(90+(i%3)*24);circle(c,boss.x+Math.cos(a)*r,boss.y-42+Math.sin(a)*r*.7,4+(i%4),i%2?'#e9cfa0':'#a0d3b4');}
  c.strokeStyle='#f2e3ad';c.lineWidth=5*(1-q);c.beginPath();c.ellipse(boss.x,boss.y-20,40+q*125,20+q*65,0,0,TAU);c.stroke();c.restore();
 }
 drawCoin(c,coin,t){
  const y=coin.y-10+Math.sin(t*4+coin.x)*3,rx=10+Math.abs(Math.cos(t*2+coin.y)) *5;
  ellipse(c,coin.x,coin.y+8,17,6,'#6b574940');c.save();c.lineWidth=3;c.strokeStyle='#9c6a2c';c.fillStyle='#f1c65d';c.beginPath();c.ellipse(coin.x,y,rx,17,0,0,TAU);c.fill();c.stroke();
  c.strokeStyle='#fff0aa';c.lineWidth=2;c.beginPath();c.ellipse(coin.x,y,Math.max(4,rx-4),12,0,0,TAU);c.stroke();
  c.fillStyle='#946427';c.font='bold 17px Trebuchet MS';c.textAlign='center';c.fillText(String(coin.value||1),coin.x,y+6);c.restore();
 }
 drawMachine(c,m,t,near,inputMode){
  c.save();c.translate(m.x,m.y);ellipse(c,4,10,74,20,'#253b3740');
  const box=(x,y,w,h,r,fill,stroke='#354947')=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=3;c.stroke();}};
  box(-64,-170,128,174,12,'#ca8968');box(-58,-166,108,162,9,'#e1a783');
  box(-54,-158,101,30,5,'#304d49');c.fillStyle='#e5edac';c.font='900 17px Trebuchet MS';c.textAlign='center';c.fillText('SNACK STOP',-3,-137);
  box(-50,-121,75,83,5,'#314e52');box(-44,-115,63,66,3,'#456b6b',null);
  for(const [i,color]of ['#e6a192','#b6d981','#97cdd8'].entries()){const x=-35+i*20;box(x,-98,14,31,3,color,'#284c4e');line(c,[[x+3,-94],[x+11,-94]],'#f8e1ba',2);}
  line(c,[[-39,-107],[6,-107]],'#9ec7ba55',3);line(c,[[-39,-102],[-17,-102]],'#c9e0c755',2);
  box(32,-117,16,38,4,'#f0cc7c');line(c,[[36,-105],[44,-105]],'#5c5940',3);circle(c,40,-89,3,'#798c63');
  for(let i=0;i<3;i++)circle(c,39,-69+i*15,5,['#d9e9a2','#abcdd8','#efb685'][i]);
  box(-46,-30,87,20,4,'#2b4647');line(c,[[-38,-24],[32,-24]],'#72928b',3);box(-52,3,22,9,2,'#314547');box(28,3,22,9,2,'#314547');
  if(near){c.strokeStyle='#d4ed99';c.lineWidth=3;c.beginPath();c.ellipse(0,12,80+Math.sin(t*4)*2,24,0,0,TAU);c.stroke();box(-50,-205,100,27,6,'#233d39');c.fillStyle='#e9efb5';c.font='bold 14px Trebuchet MS';c.fillText((inputMode==='gamepad'?'A':'E')+' · OPEN',0,-186);}
  c.restore();
 }
 drawOtto(c,p,t){drawGameplayOtto(c,p,t,{deathProgress:p.deathProgress||0});}

 drawEnemy(c,e,t){
  if(drawWorldEnemy(c,e,t)){drawEnemyStatus(c,e,t);if(e.type!=='boss')this.drawEnemyHealth(c,e);return;}
  drawEnemyStatus(c,{...e,burn:e.type==='boss'?e.burn:0,marked:false},t);
  if(e.type==='boss'){this.drawBoss(c,e,t);return;}
  const wave=Math.sin(t*5+e.wobble),warn=e.phase==='warn',charge=e.phase==='charge';
  ellipse(c,e.x,e.y+4,35,13,'#72564250');c.save();c.translate(e.x,e.y);c.rotate(charge?Math.sin(t*30)*.08:wave*.025);
  if(warn){c.translate((e.dx||0)*-5,3);c.scale(e.type==='charger'?1.13:1.08,.9);c.rotate((e.dx||0)*-.11);}
  if(e.burn>0){for(let i=0;i<3;i++)ellipse(c,-19+i*18,-8-Math.sin(t*15+i)*6,4,8,'#f2aa6555');}
  if(e.type==='charger'){
   for(const side of [-1,1])for(let i=0;i<3;i++){const x=side*(20+i%2*4),y=-4-i*9;line(c,[[x,y],[x+side*17,y+7+Math.sin(t*11+i)*3]],'#58483a',7);line(c,[[x,y-1],[x+side*16,y+5+Math.sin(t*11+i)*3]],'#cd935e',3);}
   c.beginPath();c.ellipse(0,-24,33+(warn?3:0),34+wave*2,0,0,TAU);c.fillStyle=e.hit>0?'#fff0be':'#de986d';c.fill();c.strokeStyle=ink;c.lineWidth=4;c.stroke();
   ellipse(c,-8,-31,19,24,e.hit>0?'#fffbd9':'#efb47e');
   for(let i=0;i<3;i++)line(c,[[-23,-36+i*13],[0,-31+i*13],[22,-37+i*13]],'#be7853',3);
   c.beginPath();c.ellipse(0,-11,26,20,0,0,TAU);c.fillStyle='#f4c68a';c.fill();c.strokeStyle=ink;c.stroke();
   for(const side of [-1,1]){circle(c,side*13,-18,8,'#fff4d8');circle(c,side*13+(charge?e.dx*2:0),-17,4,'#383a31');line(c,[[side*5,-28],[side*21,-24]],'#6b4738',4);}
   c.fillStyle='#563d35';c.beginPath();c.ellipse(0,-2,9,warn?8:4,0,0,TAU);c.fill();line(c,[[-5,-4],[-5,2]],'#fff5d6',3);
   line(c,[[-15,-54],[-24,-65]],'#544637',4);line(c,[[15,-54],[24,-65]],'#544637',4);circle(c,-24,-66,4,'#f1c992');circle(c,24,-66,4,'#f1c992');
  }else{
   for(const side of [-1,1]){line(c,[[side*23,-21],[side*43,-28],[side*44,-43-wave*4]],ink,16);line(c,[[side*23,-23],[side*42,-29],[side*43,-44-wave*4]],'#83a96e',10);}
   c.beginPath();c.ellipse(0,-28,33+(warn?Math.sin(t*20)*2:0),38+wave*2,0,0,TAU);c.fillStyle=e.hit>0?'#edffc5':'#80ae81';c.fill();c.strokeStyle=ink;c.lineWidth=4;c.stroke();
   ellipse(c,-9,-34,13,25,'#a8c68e');line(c,[[14,-54],[18,-13]],'#548c71',3);
   for(const [x,y] of [[-25,-40],[27,-47],[-22,-17],[24,-12]])line(c,[[x,y],[x+Math.sign(x)*8,y-5]],'#f6d9a0',2.5);
   for(const side of [-1,1]){ellipse(c,side*12,-37,8,10,'#f8f1cc');circle(c,side*12,-35,4,'#314f44');line(c,[[side*6,-49],[side*20,-52]],'#385e4e',3);}
   ellipse(c,0,-17,warn?17:12,warn?13:10,'#3b6558');ellipse(c,0,-17,warn?11:7,warn?9:6,'#243c36');ellipse(c,-4,-23,6,3,'#b5d394');
   for(let i=0;i<5;i++){const a=i*TAU/5;ellipse(c,Math.cos(a)*10,-69+Math.sin(a)*7,8,6,'#ea958f');}circle(c,0,-69,5,'#f9d68e');
   ellipse(c,-17,1,11,6,'#527d5e');ellipse(c,17,1,11,6,'#527d5e');
  }
  if(warn){for(const side of [-1,1])ellipse(c,side*23,-20,5,7,e.type==='charger'?'#e78050aa':'#f7b2a4aa');}
  c.restore();
  this.drawEnemyHealth(c,e);drawMarkedCrosshair(c,e,t);
 }
 drawEnemyHealth(c,e){if(e.hp<e.maxHp){c.fillStyle='#604d3c';c.fillRect(e.x-23,e.y+20,46,5);c.fillStyle='#dcdf93';c.fillRect(e.x-22,e.y+21,44*Math.max(0,e.hp)/e.maxHp,3);}}
 drawBoss(c,e,t){
  const warn=e.phase==='warn',charging=e.phase==='charge',wave=Math.sin(t*3.5+(e.wobble||0)),low=e.hp<e.maxHp*.5;
  ellipse(c,e.x,e.y+8,70,23,'#594b4059');
  c.save();c.translate(e.x,e.y);c.rotate(charging?Math.sin(t*25)*.045:wave*.025);
  if(warn){c.scale(1.08,.92);c.rotate(e.attack==='charge'?(e.dx||0)*-.10:0);}
  for(const side of [-1,1]){
    ellipse(c,side*43,-1,28,15,'#345c4e');ellipse(c,side*46,-5,23,12,'#79a57c');
    line(c,[[side*47,-49],[side*78,-62],[side*83,-89]],ink,24);line(c,[[side*47,-51],[side*77,-64],[side*81,-91]],'#74a375',17);
    line(c,[[side*82,-99],[side*82,-112]],'#405d43',6);line(c,[[side*88,-90],[side*100,-96]],'#e7d0a0',3);
  }
  c.beginPath();c.ellipse(0,-48,63,61+wave*2,0,0,TAU);c.fillStyle=e.hit>0?'#fbf8c2':'#639674';c.fill();c.strokeStyle=ink;c.lineWidth=5;c.stroke();
  ellipse(c,-15,-53,35,47,'#94b786');ellipse(c,4,-29,44,29,e.hit>0?'#fff4be':'#b2c591');
  for(const [x,y] of [[-49,-67],[48,-69],[-54,-35],[53,-36]]){ellipse(c,x,y,8,7,low?'#b99876':'#548267');line(c,[[x,y-2],[x+Math.sign(x)*11,y-10]],'#e8d49b',3);}
  for(const side of [-1,1]){
    ellipse(c,side*(warn?45:42),-31,warn?19:14,warn?21:17,warn?'#e7ae86':'#afba83');
    ellipse(c,side*28,-75,20,23,'#4e7158');ellipse(c,side*28,-78,15,18,'#fcf0bc');
    circle(c,side*28+(e.dx||0)*4,-75+(e.dy||0)*3,7,low?'#884635':'#334f3d');circle(c,side*28-2,-81,3,'#fffbe4');
    line(c,[[side*12,-95],[side*42,-96]],'#3e654e',6);
  }
  ellipse(c,0,-28,warn?26:22,warn?20:12,'#3e5143');ellipse(c,0,-25,warn?20:17,warn?14:8,'#263f39');
  ellipse(c,0,-20,11,4,'#dd9c81');line(c,[[-13,-34],[-13,-27]],'#fff0c0',5);line(c,[[13,-34],[13,-27]],'#fff0c0',5);
  ellipse(c,-7,-49,4,3,'#4d7052');ellipse(c,7,-49,4,3,'#4d7052');
  // Staghorn cactus crown, with a crooked sandstone circlet.
  for(const side of [-1,1]){
    line(c,[[side*23,-103],[side*29,-129],[side*40,-143]],'#344e3a',14);line(c,[[side*23,-105],[side*29,-130],[side*40,-144]],'#9cbd78',8);
    line(c,[[side*30,-129],[side*14,-140],[side*15,-149]],'#466745',8);line(c,[[side*30,-129],[side*14,-140],[side*15,-149]],'#9cbd78',4);
  }
  c.beginPath();c.moveTo(-38,-112);c.lineTo(-40,-132);c.lineTo(-19,-119);c.lineTo(0,-141);c.lineTo(19,-119);c.lineTo(40,-130);c.lineTo(36,-109);c.closePath();c.fillStyle='#dfb76a';c.fill();c.strokeStyle='#786041';c.lineWidth=3;c.stroke();
  line(c,[[-34,-110],[0,-106],[33,-109]],'#f4d98c',6);circle(c,0,-121,5,low?'#f4a780':'#73d7b3');
  c.restore();drawMarkedCrosshair(c,e,t);
 }
 drawBossHealth(c,e){
  c.save();c.fillStyle='#263931ee';c.beginPath();c.roundRect(637,119,646,38,12);c.fill();
  c.textAlign='center';c.fillStyle='#ebd6a2';c.font='900 12px Trebuchet MS';c.fillText((e.name||'The Cactus King').toUpperCase(),960,133);
  c.fillStyle='#574f3f';c.beginPath();c.roundRect(652,140,616,7,4);c.fill();
  c.fillStyle=e.hp<e.maxHp*.5?'#eba383':'#b9d788';c.beginPath();c.roundRect(652,140,Math.max(0,616*e.hp/e.maxHp),7,4);c.fill();c.restore();
 }
 drawMap(c,g){
  if(!g.floor?.rooms?.length)return;
  const rooms=g.floor.rooms,known=new Set();
  for(const r of rooms)if(r.visited||r.id===g.roomId){known.add(r.id);Object.values(r.doors).forEach(id=>known.add(id));}
  const minX=Math.min(...rooms.map(r=>r.gx)),maxX=Math.max(...rooms.map(r=>r.gx)),minY=Math.min(...rooms.map(r=>r.gy)),maxY=Math.max(...rooms.map(r=>r.gy));
  const step=Math.min(23,177/(maxX-minX+1),95/(maxY-minY+1)),cell=Math.max(5,step*.64),cx=1636,cy=74;
  const point=r=>[cx+(r.gx-(minX+maxX)/2)*step,cy+(r.gy-(minY+maxY)/2)*step];
  c.save();c.fillStyle='#22382df2';c.strokeStyle='#a7b48544';c.lineWidth=1;c.beginPath();c.roundRect(1522,10,228,128,12);c.fill();c.stroke();
  for(const r of rooms){if(!known.has(r.id))continue;const [x,y]=point(r);for(const id of Object.values(r.doors)){const end=rooms.find(q=>q.id===id);if(end&&known.has(id)&&id>r.id){const [xx,yy]=point(end);line(c,[[x,y],[xx,yy]],r.visited||end.visited?'#809676':'#59674e',2);}}}
  for(const r of rooms){
    if(!known.has(r.id))continue;const [x,y]=point(r),current=r.id===g.roomId;
    c.fillStyle=r.type==='treasure'?'#d9ba73':r.type==='boss'?'#dd937d':r.cleared?'#769777':r.visited?'#a1ab87':'#475b49';
    c.fillRect(x-cell/2,y-cell/2,cell,cell);
    if(!r.visited){c.strokeStyle=r.type==='treasure'?'#f0d798':r.type==='boss'?'#f6b299':'#96a588';c.lineWidth=1;c.strokeRect(x-cell/2,y-cell/2,cell,cell);}
    if(current){c.strokeStyle='#e9f8ae';c.lineWidth=2;c.strokeRect(x-cell/2-2,y-cell/2-2,cell+4,cell+4);circle(c,x,y,2.3,'#f5ffcd');}
    else if(r.cleared)circle(c,x,y,1.5,'#d0deb0');
    const loot=roomLoot(r);
    if(loot.heart)this.drawMapLoot(c,x+(loot.upgrade?-3:0),y-2,'heart');
    if(loot.upgrade)this.drawMapLoot(c,x+(loot.heart?4:0),y-2,'upgrade');
  }
  c.restore();
 }
 drawMapLoot(c,x,y,type){
  c.save();c.translate(x,y);c.strokeStyle='#23352d';c.lineWidth=2;
  if(type==='heart'){c.beginPath();c.moveTo(0,4);c.bezierCurveTo(-10,-2,-4,-9,0,-4);c.bezierCurveTo(4,-9,10,-2,0,4);c.fillStyle='#ffc0b4';}
  else{c.beginPath();c.moveTo(0,-6);for(const [xx,yy]of [[2,-2],[6,0],[2,2],[0,6],[-2,2],[-6,0],[-2,-2]])c.lineTo(xx,yy);c.closePath();c.fillStyle='#ffe899';}
  c.stroke();c.fill();c.restore();
 }
 drawHeart(c,x,y,t){
  ellipse(c,x,y+12,20,7,'#8c765b44');c.save();c.translate(x,y-3+Math.sin(t*3)*3);c.beginPath();c.moveTo(0,15);c.bezierCurveTo(-34,-4,-12,-27,0,-11);c.bezierCurveTo(12,-27,34,-4,0,15);c.fillStyle='#f39689';c.fill();c.strokeStyle='#875546';c.lineWidth=3;c.stroke();line(c,[[-11,-8],[-7,-11]],'#ffe2b4',3);c.restore();
 }
 drawExit(c,p,t){
  c.save();c.translate(p.x,p.y);ellipse(c,0,5,69,28,'#766047');ellipse(c,0,0,66,26,'#b59d65');ellipse(c,0,0,57,21,'#335f55');
  for(let i=0;i<3;i++){c.globalAlpha=.55-i*.12;c.strokeStyle='#a1f0c8';c.lineWidth=3;c.beginPath();c.ellipse(0,-3,22+i*13+Math.sin(t*2+i)*4,8+i*4,0,0,TAU);c.stroke();}c.globalAlpha=1;
  for(let i=0;i<5;i++)circle(c,Math.sin(i*7+t)*38,-15-(t*17+i*19)%70,2,'#e6f8b2');
  c.font='900 15px Trebuchet MS';c.textAlign='center';c.fillStyle='#385747';c.fillText(p.label||'CONTINUE THE JOURNEY',0,48);c.restore();
 }
 drawReward(c,r,t){
  const y=r.y+Math.sin(t*3)*6;
  const gradient=c.createRadialGradient(r.x,r.y,5,r.x,r.y,140);gradient.addColorStop(0,'#d4f2a44d');gradient.addColorStop(1,'#c8ee8500');c.fillStyle=gradient;c.fillRect(r.x-140,r.y-140,280,280);
  ellipse(c,r.x,r.y+18,50,20,'#826d4d');ellipse(c,r.x,r.y+12,50,20,'#d5b887');ellipse(c,r.x,r.y+8,42,16,'#efcf96');
  c.save();c.translate(r.x,y-31);c.rotate(Math.sin(t*2)*.08);c.fillStyle='#355a4b';c.strokeStyle='#d5eb9f';c.lineWidth=3;c.beginPath();c.roundRect(-31,-31,62,62,13);c.fill();c.stroke();
  if(!this.iconImages.has(r.id)){const image=new Image();image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(iconSVG(r.id).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '));this.iconImages.set(r.id,image);}
  const image=this.iconImages.get(r.id);if(image.complete&&image.naturalWidth)c.drawImage(image,-29,-29,58,58);else{circle(c,0,0,17,'#cfed91');line(c,[[-9,0],[9,0]],'#42634b',4);line(c,[[0,-9],[0,9]],'#42634b',4);}c.restore();
 }
}
