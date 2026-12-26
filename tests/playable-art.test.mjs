import test from 'node:test';
import assert from 'node:assert/strict';
import {drawGameplayOtto,drawCharacterPortrait,drawPlayerProjectile,drawWeaponEffects,OTTO_APPEARANCE} from '../public/character-art.js';
import {cosmeticPalette} from '../public/cosmetics-art.js';
import {robotHandAnchors} from '../public/weapon-anchors.js';

// A bad path or leaked transform can stop/corrupt a whole rendered frame. These
// check the production drawing calls; actual appearance needs browser review.
function drawingContext(){
 const calls=[],stack=[],styles={globalAlpha:1,lineWidth:1},c={};
 for(const property of ['fillStyle','strokeStyle','lineWidth','lineCap','lineJoin','globalAlpha'])Object.defineProperty(c,property,{get:()=>styles[property],set:value=>{
  if(property==='globalAlpha')assert.ok(Number.isFinite(value)&&value>=0&&value<=1,'opacity stays valid');
  if(property==='lineWidth')assert.ok(Number.isFinite(value)&&value>0,'stroke width stays valid');
  styles[property]=value;calls.push([property,value]);
 }});
 c.save=()=>{stack.push({...styles});calls.push(['save']);};
 c.restore=()=>{assert.ok(stack.length,'restore has a matching save');Object.assign(styles,stack.pop());calls.push(['restore']);};
 for(const method of ['beginPath','closePath','moveTo','lineTo','bezierCurveTo','quadraticCurveTo','ellipse','arc','roundRect','fillRect','stroke','fill','clip','translate','rotate','scale'])c[method]=(...args)=>{
  for(const value of args)if(typeof value==='number')assert.ok(Number.isFinite(value),`${method} receives finite coordinates`);
  if(method==='ellipse')assert.ok(args[2]>0&&args[3]>0,'ellipse radii stay positive');
  if(method==='arc')assert.ok(args[2]>0,'arc radius stays positive');
  calls.push([method,...args]);
 };
 return{c,calls,assertBalanced(){assert.equal(stack.length,0,'drawing restores all canvas state');assert.equal(styles.globalAlpha,1);}};
}
const ids=['otto','idaho','dax','kieran','roland','billy'];
const player=Object.freeze({x:960,y:585,r:23,vx:200,vy:0,lookX:0,lookY:1,aimX:0,aimY:1,step:.8,recoil:.7,invuln:0,dashCD:1,dashTime:0});

test('six playable characters draw every direction, attack and death without changing the model or leaking canvas state',()=>{
 const silhouettes=new Set();
 for(const characterId of ids){
  const directions=new Set();
  for(let i=0;i<8;i++)for(const deathProgress of [0,.35,.8,1]){
   const q=i*Math.PI/4,cosmetics=Object.freeze({hat:'default',outfit:'default',trail:'none'});
   const p=Object.freeze({...player,characterId,cosmetics,lookX:Math.cos(q),lookY:Math.sin(q),aimX:Math.cos(q),aimY:Math.sin(q)});
   const {c,calls,assertBalanced}=drawingContext();drawGameplayOtto(c,p,2,{deathProgress});assertBalanced();
   assert.ok(calls.some(call=>call[0]==='ellipse'&&call[1]===p.x&&call[2]===p.y+3&&call[3]===23&&call[4]===8),'every character keeps the same collision-footprint shadow');
   if(deathProgress===0)directions.add(JSON.stringify(calls));
   if(i===2&&deathProgress===0)silhouettes.add(JSON.stringify(calls));
  }
  assert.equal(directions.size,8,`${characterId} responds to all eight facing directions`);
 }
 assert.equal(silhouettes.size,6,'the roster has six distinct procedural drawings');
});

test('all wardrobe combinations work on every character, including shields and dash trails',()=>{
 for(const characterId of ids)for(const hat of ['default','sunhat','starcap','crown'])for(const outfit of ['default','trail','midnight','fiesta'])for(const trail of ['none','dust','sparkle','confetti']){
  const {c,calls,assertBalanced}=drawingContext();
  drawGameplayOtto(c,Object.freeze({...player,characterId,shield:1,dashTime:.12,ddx:.6,ddy:.8,cosmetics:Object.freeze({hat,outfit,trail})}),2.4);
  assertBalanced();assert.ok(calls.length>50);
 }
 for(const outfit of ['default','trail','midnight','fiesta']){
  const palette=cosmeticPalette(OTTO_APPEARANCE,{outfit});
  assert.equal(palette.hair,OTTO_APPEARANCE.hair);assert.equal(palette.eyes,OTTO_APPEARANCE.eyes,'clothing preserves Otto’s blonde hair and blue eyes');
 }
});

test('unknown selections retain Otto and defaults; portraits preserve the caller canvas',()=>{
 const original=drawingContext(),fallback=drawingContext();
 drawGameplayOtto(original.c,{...player,characterId:'otto'},1);
 drawGameplayOtto(fallback.c,{...player,characterId:'unknown',cosmetics:{hat:'missing',outfit:'missing',trail:'missing'}},1);
 assert.deepEqual(fallback.calls,original.calls);
 for(const id of ids){const h=drawingContext();drawCharacterPortrait(h.c,id,20,30,100,{hat:'crown',outfit:'fiesta'});h.assertBalanced();assert.ok(h.calls.length>50);}
});

test('five weapon families draw finite distinct projectiles while acid keeps the established renderer',()=>{
 const base=drawingContext();assert.equal(drawPlayerProjectile(base.c,{weaponId:'acid'},0),false);assert.deepEqual(base.calls,[]);
 const shapes=new Set();
 for(const weaponId of ['electric','sword','magic','dagger','shell'])for(const attackKind of ['normal','sweep','dagger','fragment'])for(const r of [3,10,38]){
  const h=drawingContext();
  assert.equal(drawPlayerProjectile(h.c,Object.freeze({weaponId,attackKind,x:500,y:500,r,vx:0,vy:-280,ghost:true,arcaneBurst:true}),3),true);
  h.assertBalanced();if(attackKind==='normal'&&r===10)shapes.add(JSON.stringify(h.calls));
 }
 assert.equal(shapes.size,5,'electricity, sword, magic, throwing dagger and shell retain distinct shapes');
});

test('weapon impact effects fade cleanly and selected trails appear in static roster portraits',()=>{
 for(const life of [0,.001,.1,.2]){
  const h=drawingContext();drawWeaponEffects(h.c,['swing','hand-lightning','magic-burst'].map(kind=>Object.freeze({kind,x:300,y:400,x2:500,y2:500,angle:1.3,r:180,life,maxLife:.2})),1);h.assertBalanced();
  if(life===0)assert.equal(h.calls.length,0);
 }
 const pictures=new Set();for(const trail of ['none','dust','sparkle','confetti']){const h=drawingContext();drawCharacterPortrait(h.c,'otto',17,17,205,{trail});h.assertBalanced();pictures.add(JSON.stringify(h.calls));}
 assert.equal(pictures.size,4,'each selected trail has a representative portrait preview');
});

test('robot shot anchors coincide with both drawn fists through aim, movement bob and lean',()=>{
 for(let direction=0;direction<8;direction++)for(const speed of [0,230,900]){
  const q=direction*Math.PI/4,p=Object.freeze({...player,characterId:'idaho',aimX:Math.cos(q),aimY:Math.sin(q),vx:speed,vy:speed*.2,step:1.1});
  const h=drawingContext(),c=h.c,stack=[],fists=[];let m=[1,0,0,1,0,0];
  const save=c.save,restore=c.restore,translate=c.translate,scale=c.scale,rotate=c.rotate,ellipse=c.ellipse;
  c.save=()=>{save();stack.push(m.slice());};c.restore=()=>{restore();m=stack.pop();};
  c.translate=(x,y)=>{translate(x,y);m[4]+=m[0]*x+m[2]*y;m[5]+=m[1]*x+m[3]*y;};
  c.scale=(x,y)=>{scale(x,y);m[0]*=x;m[1]*=x;m[2]*=y;m[3]*=y;};
  c.rotate=angle=>{rotate(angle);const [a,b,d,e]=m,cos=Math.cos(angle),sin=Math.sin(angle);m[0]=a*cos+d*sin;m[1]=b*cos+e*sin;m[2]=-a*sin+d*cos;m[3]=-b*sin+e*cos;};
  c.ellipse=(x,y,rx,ry,...rest)=>{ellipse(x,y,rx,ry,...rest);if(rx===7&&ry===7)fists.push({x:m[0]*x+m[2]*y+m[4],y:m[1]*x+m[3]*y+m[5]});};
  drawGameplayOtto(c,p,15);h.assertBalanced();assert.equal(fists.length,2);
  robotHandAnchors(p).forEach((anchor,i)=>{assert.ok(Math.hypot(anchor.x-fists[i].x,anchor.y-fists[i].y)<1e-9,'current electrical source is attached to the actual rendered hand');});
 }
});

test('hand lightning retains collision endpoints and a bounded narrow jagged path',()=>{
 for(const distance of [0,.01,2,100,700]){
  const h=drawingContext(),effect={kind:'hand-lightning',x:300,y:400,x2:300+distance,y2:400,life:.06,maxLife:.06,side:1};drawWeaponEffects(h.c,[effect],1);h.assertBalanced();
  const points=h.calls.filter(call=>call[0]==='moveTo'||call[0]==='lineTo');
  if(distance<=.1){assert.equal(points.length,0);continue;}
  assert.ok(points.length<=87,'three strokes share at most29 jagged points each');
  for(const [,x,y]of points){assert.ok(x>=effect.x&&x<=effect.x2,'drawing never extends beyond the collision-clipped endpoint');assert.ok(Math.abs(y-400)<=3,'core stays within three pixels of the traced segment');}
  assert.deepEqual(points[0].slice(1),[effect.x,effect.y]);assert.deepEqual(points.at(-1).slice(1),[effect.x2,effect.y2]);
 }
});
