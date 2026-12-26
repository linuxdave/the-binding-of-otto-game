import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../public/model.js';
import {CHARACTERS,getCharacter} from '../public/characters.js';
import {robotHandAnchors} from '../public/weapon-anchors.js';
import {isFree} from '../public/floor.js';

function quiet(id='otto',upgrades=[]){const g=new Game(157);g.reset(0,157,{characterId:id});g.room.obstacles=[];g.room.doors={};g.reward=g.room.reward=null;g.player.invuln=10000;g.upgrades=new Set(upgrades);return g;}
function crate(g,x=1000,hp=100,coins=0){const o={type:'breakable',x,y:550,w:58,h:58,hp,maxHp:hp,coinValue:coins,coinsReleased:false,broken:false};g.room.obstacles.push(o);return o;}
function enemy(g,x,y=595){const e=g.spawnEnemy('charger',x,y,0);Object.assign(e,{x,y,hp:100,maxHp:100,phase:'recover',timer:100});return e;}
const advance=(g,s,n=30,dt=1/120)=>{for(let i=0;i<n&&!s.dead;i++)g.updateShot(s,dt);};

test('revised display names preserve stable saved character IDs and Roland has one ranged weapon profile',()=>{
 for(const [id,name] of [['idaho','OTTO-BOT'],['kieran','Ciaran'],['billy',"Billy's Turtle"]])assert.equal(getCharacter(id).name,name);
 const roland=getCharacter('roland');assert.equal(roland.weapon,'dagger');assert.equal(roland.pierces,1);assert.equal(roland.damage,2.6);assert.equal(roland.fireInterval,.27);
});

test('every ghost weapon damages a crossed crate once, including across many overlapping frames and a return pass',()=>{
 for(const c of CHARACTERS){
  const g=quiet(c.id,['ghost','rubber']),o=crate(g),s=g.addShot(990,580,0);g.updateShot(s,.02);
  assert.equal(o.hp,100-s.damage,c.id);assert.equal(s.dead,false);assert.equal(s.bounces,(c.bounces||0)+2);assert.equal(g.splats.length,0);
  s.x=1020;s.vx=0;s.vy=0;for(let i=0;i<8;i++)g.updateShot(s,.01);assert.equal(o.hp,100-s.damage,c.id+' parked overlap');
  s.x=1080;s.vx=-940;s.life=1;advance(g,s,15);assert.equal(o.hp,100-s.damage,c.id+' return pass');assert.equal(s.hitObstacles.size,1);
  const second=g.addShot(1010,580,0);g.updateShot(second,.01);assert.equal(o.hp,100-s.damage-second.damage,c.id+' separate projectile');
 }
});

test('ghost crate destruction releases a stash once, persists on revisits, and lets shots continue through other cover',()=>{
 for(const c of CHARACTERS){
  const g=quiet(c.id,['ghost']),roomId=g.roomId,o=crate(g,1000,1,3);g.room.obstacles.push({type:'rock',x:1080,y:530,w:30,h:100},{type:'water',x:1160,y:530,w:80,h:100});
  const shot=g.addShot(990,580,0);advance(g,shot,24);assert.equal(o.broken,true,c.id);assert.equal(o.coinsReleased,true);assert.equal(g.metrics.breakables,1);assert.equal(g.pickups.length,1);assert.equal(g.pickups[0].value,3);assert.ok(isFree(g.pickups[0].x,g.pickups[0].y,25,g.obstacles));assert.equal(g.splats.length,0);assert.ok(shot.x>1110);
  for(let i=0;i<4;i++){const extra=g.addShot(990,580,0);advance(g,extra,24);}assert.equal(g.pickups.length,1);assert.equal(g.metrics.breakables,1);
  g.enterRoom(g.floor.treasureId);g.enterRoom(roomId);assert.equal(g.pickups.length,1);assert.equal(o.broken,true);Object.assign(g.player,{x:g.pickups[0].x,y:g.pickups[0].y});g.update(.01);assert.equal(g.coins,3);assert.equal(g.pickups.length,0);
  g.damageObstacle(o,100);assert.equal(g.coins,3);assert.equal(g.pickups.length,0);
 }
});

test('ghost contacts resolve in travel order and cannot damage a crate beyond a stopping enemy hit',()=>{
 for(const c of CHARACTERS){
  const g=quiet(c.id,['ghost']),before=crate(g,1000),after=crate(g,1220);enemy(g,1130);
  const shot=g.addShot(960,580,0);shot.vx=2400;shot.life=1;shot.pierces=0;g.updateShot(shot,.15);
  assert.equal(before.hp,100-shot.damage,c.id);assert.equal(after.hp,100,c.id+' beyond impact');assert.equal(shot.dead,true);
 }
 const g=quiet('otto',['ghost']),o=crate(g);const expired=g.addShot(1010,580,0);expired.life=.001;g.updateShot(expired,.01);assert.equal(o.hp,100,'lifetime expiration causes no crate damage');
 const hostile={x:990,y:580,vx:790,vy:0,r:11,life:1,ghost:true};g.updateShot(hostile,.02,true);assert.equal(o.hp,99,'hostile shots retain their normal one-point collision');assert.equal(hostile.dead,true);
});

test('electrical primary volleys alternate between exact drawn hand anchors; fragments do not attach',()=>{
 for(let direction=0;direction<8;direction++){
  const g=quiet('idaho',['fork','backfire']);Object.assign(g.player,{aimX:Math.cos(direction*Math.PI/4),aimY:Math.sin(direction*Math.PI/4),vx:130,vy:-90,step:1.4});
  for(const side of [1,-1]){
   g.shots=[];g.shoot();const hand=robotHandAnchors(g.player).find(h=>h.side===side);assert.equal(g.shots.length,6);
   for(const s of g.shots){assert.equal(s.handSide,side);assert.equal(s.x,hand.x);assert.equal(s.y,hand.y);assert.equal(s.damage,2.4);assert.equal(s.weaponId,'electric');}
  }
  const fragment=g.addShot(1000,580,0,true);assert.equal(fragment.handSide,undefined);
 }
});

test('hand lightning follows moving hands, clips solid cover with clearance, and remains bounded',()=>{
 const g=quiet('idaho',['ghost','fork']);g.shoot();g.shoot();for(const s of g.shots){s.x=1280;s.y=620;s.vx=30;s.vy=0;}
 g.room.obstacles=[{type:'rock',x:1110,y:400,w:45,h:350}];g.update(.01,{moveY:-1});
 let beams=g.weaponEffects.filter(e=>e.kind==='hand-lightning');assert.equal(beams.length,2);
 for(const beam of beams){const hand=robotHandAnchors(g.player).find(h=>h.side===beam.side);assert.equal(beam.x,hand.x);assert.equal(beam.y,hand.y);assert.ok(beam.x2<=1104);}
 const oldY=beams[0].y;g.update(.02,{moveY:-1});beams=g.weaponEffects.filter(e=>e.kind==='hand-lightning');assert.ok(beams[0].y<oldY);assert.equal(beams.length,2);
 for(let i=0;i<100;i++){g.shoot();g.update(.01);}assert.ok(g.weaponEffects.length<=48);assert.ok(g.weaponEffects.filter(e=>e.kind==='hand-lightning').length<=2);
 g.shots=[];g.weaponEffects=[];g.addShot(1000,580,0,true);g.update(.01);assert.ok(!g.weaponEffects.some(e=>e.kind==='hand-lightning'));
});

test('a hand beyond thin cover cannot spawn electrical damage behind it, while ghost still passes',()=>{
 for(const ghost of [false,true]){
  const g=quiet('idaho',ghost?['ghost']:[]);g.room.obstacles=[{type:'rock',x:985,y:600,w:4,h:70}];assert.ok(isFree(g.player.x,g.player.y,g.player.r,g.obstacles));const e=enemy(g,1100,653);g.shoot();const shot=g.shots[0];assert.ok(shot.x>989);
  advance(g,shot);assert.equal(e.hp<100,ghost);assert.equal(g.splats.length,ghost?0:1);
 }
});

test('electrical hand effects disappear on death, boss presentation and room changes',()=>{
 const death=quiet('idaho');death.shoot();death.update(.01);assert.ok(death.weaponEffects.some(e=>e.kind==='hand-lightning'));death.player.invuln=0;death.hurt(999);assert.ok(!death.weaponEffects.some(e=>e.kind==='hand-lightning'));
 const boss=quiet('idaho');boss.enterRoom(boss.floor.bossId);boss.room.obstacles=[];boss.shoot();boss.update(.01);const target=boss.enemies[0];target.spawn=0;boss.hitEnemy(target,100000);assert.ok(!boss.weaponEffects.some(e=>e.kind==='hand-lightning'));boss.presentation={kind:'boss-defeat'};boss.update(.01);assert.ok(!boss.weaponEffects.some(e=>e.kind==='hand-lightning'));
 const travel=quiet('idaho');travel.shoot();travel.update(.01);travel.enterRoom(travel.floor.treasureId);travel.update(.01);assert.ok(!travel.weaponEffects.some(e=>e.kind==='hand-lightning'));
});
