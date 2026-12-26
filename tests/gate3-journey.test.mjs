import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,UPGRADES,COMBINATIONS,ARENA} from '../public/model.js';
import {WORLDS} from '../public/worlds.js';
import {DIRECTIONS,isFree} from '../public/floor.js';
const DT=1/60;
function clear(g){for(const e of [...g.enemies]){e.spawn=0;g.hitEnemy(e,100000);}g.update(DT);}
function collect(g){assert.ok(g.reward);Object.assign(g.player,{x:g.reward.x,y:g.reward.y,vx:0,vy:0});g.update(DT);}
function walk(g,direction){const d=DIRECTIONS[direction],target=g.room.doors[direction],point={N:[960,ARENA.top+23],S:[960,ARENA.bottom-23],E:[ARENA.right-23,585],W:[ARENA.left+23,585]}[direction];g.transitionCD=0;Object.assign(g.player,{x:point[0],y:point[1],vx:0,vy:0});g.update(DT,{moveX:d.dx,moveY:d.dy});assert.equal(g.roomId,target);}

test('complete three-world journey traverses every doorway, retains seven unique upgrades and ends at home exactly once',()=>{
 const g=new Game(170773);g.player.invuln=100000;const unique=new Set(),completed=[];
 for(let world=0;world<3;world++){
  assert.equal(g.world.id,WORLDS[world].id);assert.equal(g.worldIndex,world);assert.equal(g.room.type,'start');const floor=g.floor,visited=new Set();
  assert.ok(floor.rooms.length>=12&&floor.rooms.length<=16);assert.equal(floor.rooms.filter(r=>r.rewardId).length,world===0?3:2);
  function explore(){const room=g.room;visited.add(room.id);clear(g);if(g.reward){unique.add(g.reward.id);collect(g);}for(const [direction,id]of Object.entries(room.doors))if(!visited.has(id)){walk(g,direction);explore();walk(g,DIRECTIONS[direction].opposite);assert.equal(g.room,room);assert.equal(g.enemies.length,0);}}
  explore();assert.equal(visited.size,floor.rooms.length);assert.equal(g.upgrades.size,1+(world+1)*2);assert.equal(unique.size,g.upgrades.size);assert.equal(floor.rooms.filter(r=>r.rewardClaimed).length,world===0?3:2);
  g.enterRoom(floor.bossId);assert.equal(g.enemies.length,0);assert.equal(g.reward,null);assert.ok(isFree(g.exit.x,g.exit.y,32,g.obstacles));Object.assign(g.player,{x:g.exit.x,y:g.exit.y,vx:0,vy:0});g.update(DT);completed.push(floor);
  assert.equal(g.completedWorlds.length,world+1);assert.equal(g.metrics.worldsCleared,world+1);assert.equal(g.floor.completed,world===2?true:undefined);
  if(world<2){assert.equal(g.mode,'playing');assert.equal(g.journeyComplete,false);assert.equal(g.upgrades.size,1+(world+1)*2);assert.equal(g.room.type,'start');}
 }
 assert.equal(g.mode,'won');assert.equal(g.journeyComplete,true);assert.equal(g.metrics.collected,7);assert.equal(g.events.filter(e=>e.type==='worldComplete').length,3);assert.equal(g.events.filter(e=>e.type==='win').length,1);
 const time=g.time;g.update(1);assert.equal(g.time,time);assert.equal(g.finishWorld(),false);assert.deepEqual(g.floors,completed);
 g.reset(0,123);assert.equal(g.worldIndex,0);assert.equal(g.upgrades.size,0);assert.equal(g.player.maxHp,6);assert.equal(g.completedWorlds.length,0);assert.equal(g.journeyComplete,false);
});

test('thirty distinct journeys offer unique rewards without farming and carry damage/recovery between worlds',()=>{
 for(let seed=1;seed<=30;seed++){
  const g=new Game(seed*17077);g.player.invuln=100000;const items=new Set();
  for(let world=0;world<3;world++){
   const floor=g.floor;g.enterRoom(floor.treasureId);const id=g.reward.id;assert.ok(!items.has(id));items.add(id);collect(g);
   g.enterRoom(floor.startId);g.enterRoom(floor.treasureId);assert.equal(g.reward,null);assert.equal(g.collectReward(),false);
   g.enterRoom(floor.bossId);clear(g);assert.ok(!items.has(g.reward.id));items.add(g.reward.id);collect(g);
   const maxHp=g.player.maxHp;g.player.hp=2;Object.assign(g.player,g.exit,{vx:0,vy:0});g.update(DT);
   assert.equal(g.player.hp,world<2?Math.min(4,maxHp):2);assert.equal(g.upgrades.size,(world+1)*2);
  }
  assert.equal(items.size,6);assert.equal(g.mode,'won');
 }
});

test('optional treasure remains optional: three bosses can finish the journey with only three earned snacks',()=>{
 const g=new Game(92);g.player.invuln=100000;
 for(let i=0;i<3;i++){g.enterRoom(g.floor.bossId);clear(g);collect(g);Object.assign(g.player,g.exit,{vx:0,vy:0});g.update(DT);}
 assert.equal(g.mode,'won');assert.equal(g.upgrades.size,3);assert.equal(g.completedWorlds.every(w=>w.rewards===1),true);
});

test('world transitions clear old hostile shots, hazards and delayed attacks but keep collected effects',()=>{
 const g=new Game(331);g.player.invuln=1000;g.upgrades.add('echo');g.upgrades.add('giant');g.enterRoom(g.floor.bossId);clear(g);collect(g);
 g.shoot();g.shoot();g.shoot();g.hazards.push({x:900,y:600,r:60,life:9,owner:'enemy',warmup:0});g.hostile.push({x:900,y:600,vx:0,vy:0,r:10,life:9});
 Object.assign(g.player,g.exit,{vx:0,vy:0});g.update(DT);assert.equal(g.worldIndex,1);assert.equal(g.hostile.length,0);assert.equal(g.hazards.length,0);assert.equal(g.shots.length,0);
 for(let i=0;i<60;i++)g.update(DT);assert.equal(g.shots.length,0,'no old echo appears in the new world');assert.ok(g.upgrades.has('echo')&&g.upgrades.has('giant'));
});

test('hazards respect cover, player hazards damage enemies, and hostile steering stays bounded',()=>{
 const g=new Game(1);g.room.obstacles=[{type:'rock',x:850,y:400,w:80,h:250}];g.room.doors={};Object.assign(g.player,{x:980,y:540,invuln:0});
 g.hazards.push({x:810,y:540,r:180,life:2,owner:'enemy',warmup:0,damage:1});g.update(DT);assert.equal(g.player.hp,6);
 g.hazards=[];g.room.obstacles=[];const e=g.spawnEnemy('charger',1200,500,0);e.phase='recover';e.timer=100;const hp=e.hp;g.hazards.push({x:e.x,y:e.y,r:40,life:2,owner:'player',damage:2});g.update(DT);assert.equal(e.hp,hp-2);
 const b=g.shootHostile(e,Math.PI,270,{turnRate:.5});g.update(DT);assert.ok(Number.isFinite(b.vx)&&Number.isFinite(b.vy));assert.ok(Math.abs(Math.hypot(b.vx,b.vy)-270)<.001);
});


test('projectile death takes precedence over a simultaneous final enemy kill and cannot collect a reward',()=>{
 const g=new Game(15);g.reset(1,15);g.room.obstacles=[];g.enemies=[];g.player.hp=1;g.player.invuln=0;
 const e=g.spawnEnemy('charger',1200,600,0);Object.assign(e,{x:1200,y:600,hp:1,phase:'recover',timer:100});
 const shot=g.addShot(1200,585,0);shot.vx=shot.vy=0;g.hostile.push({x:g.player.x,y:g.player.y-10,r:11,life:2,vx:0,vy:0});g.update(DT);
 assert.equal(g.mode,'dead');assert.equal(g.player.hp,0);assert.equal(g.events.filter(e=>e.type==='win').length,0);assert.equal(g.events.filter(e=>e.type==='death').length,1);
 const reward=new Game(17);reward.enterRoom(reward.floor.treasureId);reward.mode='dead';assert.equal(reward.collectReward(),false);assert.equal(reward.upgrades.size,0);
});

test('honey status and hazard damage both stop at solid cover',()=>{
 const g=new Game(16);g.room.obstacles=[{type:'rock',x:827,y:400,w:10,h:300}];g.room.doors={};g.upgrades.add('honey');
 const e=g.spawnEnemy('spitter',870,540,0);Object.assign(e,{x:870,y:540,phase:'recover',timer:100});const hp=e.hp;
 g.hazards.push({x:800,y:540,r:55,owner:'player',kind:'honey',life:2,damage:1});g.update(DT);assert.equal(e.hp,hp);assert.equal(e.slow,0);
});
