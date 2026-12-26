import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../public/model.js';
import {ROOM_BOUNDS,isFree,moveBody,movementObstacles,findPathDirection} from '../public/floor.js';
import {updateEnemyAI} from '../public/enemies.js';

const DT=1/60;
const barrier=type=>({id:'barrier',type,x:880,y:245,w:100,h:680,hp:type==='breakable'?4:Infinity,broken:false});
function gameWith(obstacles){
 const g=new Game(52331);g.room.obstacles=obstacles;g.enemies=[];
 Object.assign(g.player,{x:1250,y:585,vx:0,vy:0,invuln:100});
 return g;
}

test('bats swoop across a continuous pool while ground chargers remain on dry ground',()=>{
 const water=barrier('water'),g=gameWith([water]),bat=g.spawnEnemy('bat',810,585,0);
 bat.timer=0;updateEnemyAI(g,bat,DT);assert.equal(bat.phase,'warn');assert.equal(bat.attack,'swoop');
 let overWater=false;
 for(let frame=0;frame<58;frame++){
  g.time+=DT;updateEnemyAI(g,bat,DT);
  if(bat.x>water.x&&bat.x<water.x+water.w)overWater=true;
  assert.ok(isFree(bat.x,bat.y,bat.r,movementObstacles(g.obstacles,bat)));
 }
 assert.ok(overWater,'the bat actually passes over the pool');
 assert.ok(bat.x>water.x+water.w+bat.r,'the bat reaches the opposite bank');
 const ground=gameWith([barrier('water')]),charger=ground.spawnEnemy('charger',810,585,0);Object.assign(charger,{x:810,y:585,timer:0});
 for(let frame=0;frame<58;frame++){ground.time+=DT;updateEnemyAI(ground,charger,DT);assert.ok(isFree(charger.x,charger.y,charger.r,ground.obstacles));}
 assert.ok(charger.x<=880-charger.r);assert.notEqual(charger.phase,'charge');
});

test('bat movement, swoops and knockback still stop at stone, intact crates and room walls',()=>{
 for(const type of ['rock','breakable']){
  const g=gameWith([barrier(type)]),bat=g.spawnEnemy('bat',820,585,0);
  Object.assign(bat,{x:820,y:585,phase:'charge',attack:'swoop',timer:1,dx:1,dy:0,kx:2000});
  for(let frame=0;frame<50;frame++){
   g.time+=DT;updateEnemyAI(g,bat,DT);
   assert.ok(isFree(bat.x,bat.y,bat.r,g.obstacles));
  }
  assert.ok(bat.x<=880-bat.r+.001,`${type} still blocks the bat`);
 }
 const bat={type:'bat',x:960,y:585,r:24};
 moveBody(bat,10000,-10000,movementObstacles([barrier('water')],bat));
 assert.equal(bat.x,ROOM_BOUNDS.right-bat.r);assert.equal(bat.y,ROOM_BOUNDS.top+bat.r);
});

test('bat spawning, model separation and model knockback use flight collision consistently',()=>{
 const g=gameWith([barrier('water')]),bat=g.spawnEnemy('bat',930,585,0);
 assert.equal(bat.x,930);assert.equal(bat.y,585,'a bat may spawn above water');
 assert.equal(isFree(bat.x,bat.y,bat.r,g.obstacles),false);
 const ground=g.spawnEnemy('charger',930,585,0);
 assert.ok(isFree(ground.x,ground.y,ground.r,g.obstacles),'ground spawns still avoid water');
 g.enemies=[bat];Object.assign(bat,{phase:'warn',timer:10,kx:1800,ky:0});
 for(let frame=0;frame<12;frame++)g.update(DT,{});
 assert.ok(bat.x>1004,'knockback can carry a bat onto the far bank');
 const separation=gameWith([barrier('water')]),left=separation.spawnEnemy('rat',833,585,0),right=separation.spawnEnemy('bat',856,585,0);
 Object.assign(left,{x:833,y:585});Object.assign(right,{x:856,y:585});
 for(const e of [left,right])Object.assign(e,{phase:'warn',timer:10});
 separation.update(DT,{});
 assert.ok(right.x>856,'enemy separation can push the bat over the pool edge');
 assert.ok(isFree(left.x,left.y,left.r,separation.obstacles),'the ground neighbor remains on dry floor');
});

test('bat path cache retains obstacle views and sees broken or replaced solid cover',()=>{
 const water=barrier('water'),crate={...barrier('breakable'),x:1080,y:365,w:80,h:440},obstacles=[water,crate],bat={type:'bat'},ground={type:'charger'};
 const flight=movementObstacles(obstacles,bat);
 assert.deepEqual(flight,[crate]);assert.equal(movementObstacles(obstacles,ground),obstacles);
 const blocked=findPathDirection(1000,585,1250,585,24,flight);
 assert.ok(Math.abs(blocked.y)>.1,'the crate forces flight to route around solid cover');
 for(let frame=0;frame<120;frame++)assert.equal(movementObstacles(obstacles,bat),flight,'ordinary frames reuse one navigation array');
 crate.broken=true;
 assert.equal(movementObstacles(obstacles,bat),flight,'breaking cover keeps the shared array identity');
 const opened=findPathDirection(1000,585,1250,585,24,flight);assert.ok(opened.x>.99);assert.ok(Math.abs(opened.y)<.01);
 const newRock={...crate,type:'rock',broken:false};obstacles[1]=newRock;
 const replaced=movementObstacles(obstacles,bat);assert.notEqual(replaced,flight);assert.equal(replaced[0],newRock);
 water.type='rock';assert.equal(movementObstacles(obstacles,bat),obstacles,'changing a pool into solid cover restores its collision');
});
