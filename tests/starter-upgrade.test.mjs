import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,UPGRADES,COMBINATIONS} from '../public/model.js';
import {isFree,findPathDirection} from '../public/floor.js';
const DT=1/60;
function take(g){assert.ok(g.reward);Object.assign(g.player,{x:g.reward.x,y:g.reward.y,vx:0,vy:0});g.update(DT);}
function clear(g){for(const e of [...g.enemies]){e.spawn=0;g.hitEnemy(e,100000);}g.update(DT);}

const seedFor=new Map();
for(let i=1;i<=500&&seedFor.size<UPGRADES.length;i++){const seed=i*7919,g=new Game(seed);seedFor.set(g.starterId,seed);}

test('a normal journey begins unequipped beside one seeded optional physical starter',()=>{
 assert.equal(seedFor.size,30,'all thirty items are eligible starting snacks');
 for(const [id,seed]of seedFor){
  const g=new Game(seed),same=new Game(seed);assert.equal(g.starterId,id);assert.equal(same.starterId,id);
  assert.equal(g.upgrades.size,0);assert.equal(g.starterClaimed,false);assert.equal(g.player.maxHp,6);assert.equal(g.player.hp,6);
  assert.equal(g.room.type,'start');assert.equal(g.room.cleared,true);assert.equal(g.enemies.length,0);assert.equal(g.reward.id,id);assert.equal(g.reward.source,'starter');
  assert.ok(isFree(g.reward.x,g.reward.y,32,g.obstacles));assert.ok(Math.hypot(g.reward.x-g.player.x,g.reward.y-g.player.y)>56);
  for(let frame=0;frame<120;frame++)g.update(DT);assert.equal(g.upgrades.size,0,'standing still does not auto-equip it');assert.equal(g.metrics.collected,0);
 }
});

test('normal movement reaches the starter and collecting it applies its item hook exactly once',()=>{
 for(const [id,seed]of seedFor){
  const g=new Game(seed),roomId=g.roomId;
  for(let frame=0;frame<300&&g.reward;frame++){const d=findPathDirection(g.player.x,g.player.y,g.reward.x,g.reward.y,g.player.r,g.obstacles);g.update(DT,{moveX:d.x,moveY:d.y});}
  assert.equal(g.upgrades.size,1,id+' can be collected by walking');assert.ok(g.upgrades.has(id));assert.equal(g.starterClaimed,true);assert.equal(g.metrics.starterCollected,1);assert.equal(g.metrics.earnedCollected,0);assert.equal(g.metrics.collected,1);
  assert.equal(g.player.maxHp,id==='balloon'?8:6);assert.equal(g.player.hp,g.player.maxHp);
  const next=Object.values(g.room.doors)[0];g.enterRoom(next);g.enterRoom(roomId);assert.equal(g.reward,null);assert.equal(g.collectReward(),false);assert.equal(g.upgrades.size,1);
  assert.equal(g.metrics.starterCollected,1);assert.equal(g.player.maxHp,id==='balloon'?8:6,'revisit cannot add health containers again');
 }
});

test('an unclaimed starter survives Cave revisits at the same location and can be left behind',()=>{
 const g=new Game(61977),entrance=g.roomId,drop={...g.reward};g.enterRoom(Object.values(g.room.doors)[0]);g.enterRoom(entrance);
 assert.deepEqual(g.reward,drop);assert.equal(g.upgrades.size,0);assert.equal(g.starterClaimed,false);
 g.enterRoom(g.floor.bossId);clear(g);take(g);Object.assign(g.player,g.exit,{vx:0,vy:0});g.update(DT);
 assert.equal(g.worldIndex,1);assert.equal(g.room.type,'start');assert.equal(g.reward,null);assert.equal(g.room.rewardId,null);assert.equal(g.starterClaimed,false);assert.equal(g.upgrades.size,1);
 assert.equal(g.completedWorlds[0].rewards,1);assert.equal(g.completedWorlds[0].starterCollected,0);
});

test('starter plus six earned rewards remain unique through fifty full journeys; later entrances are empty',()=>{
 for(let i=1;i<=50;i++){
  const g=new Game(i*13007),takeStarter=i%2===0,all=new Set([g.starterId]);g.player.invuln=100000;
  if(takeStarter)take(g);
  for(let world=0;world<3;world++){
   assert.equal(g.floor.rooms.filter(r=>r.rewardId).length,world===0?3:2);
   if(world>0){assert.equal(g.reward,null);assert.equal(g.room.rewardId,null);}
   for(const roomId of [g.floor.treasureId,g.floor.bossId]){
    g.enterRoom(roomId);if(g.room.type==='boss')clear(g);assert.ok(g.reward);assert.ok(!all.has(g.reward.id),'earned rewards exclude the reserved starter even when skipped');all.add(g.reward.id);take(g);
   }
   assert.equal(g.upgrades.size,(world+1)*2+(takeStarter?1:0));Object.assign(g.player,g.exit,{vx:0,vy:0});g.update(DT);
   assert.equal(g.completedWorlds[world].rewards,2);assert.equal(g.completedWorlds[world].starterCollected,world===0&&takeStarter?1:0);
  }
  assert.equal(all.size,7);assert.equal(g.mode,'won');assert.equal(g.metrics.earnedCollected,6);assert.equal(g.metrics.starterCollected,takeStarter?1:0);assert.equal(g.metrics.collected,takeStarter?7:6);
 }
});

test('reset replaces the physical starter and clears previous health bonuses and pickup counts',()=>{
 const g=new Game(seedFor.get('balloon'));take(g);assert.equal(g.player.maxHp,8);
 g.reset(0,seedFor.get('hot'));assert.equal(g.upgrades.size,0);assert.equal(g.player.maxHp,6);assert.equal(g.player.hp,6);assert.equal(g.starterId,'hot');assert.equal(g.reward.id,'hot');assert.equal(g.starterClaimed,false);
 assert.equal(g.metrics.collected,0);assert.equal(g.metrics.starterCollected,0);assert.equal(g.metrics.earnedCollected,0);take(g);g.shoot();assert.ok(g.player.fireCD<.16);assert.equal(g.player.maxHp,6);
});

test('practice keeps only its designated pair and has no starting drop',()=>{
 for(let i=1;i<=COMBINATIONS.length;i++){const g=new Game(301+i);g.reset(i,301+i);assert.deepEqual([...g.upgrades],COMBINATIONS[i-1].ids);assert.equal(g.starterId,null);assert.equal(g.starterClaimed,false);assert.equal(g.reward,null);assert.equal(g.floor.rooms.filter(r=>r.rewardId).length,0);assert.equal(g.metrics.starterCollected,0);}
});

test('nine unique items are the normal cap and a duplicate cannot consume a reward',()=>{
 const g=new Game(618);g.upgrades=new Set(UPGRADES.slice(0,9).map(u=>u.id));g.room.rewardClaimed=false;g.reward={id:UPGRADES[10].id,x:960,y:485,source:'starter'};
 assert.equal(g.collectReward(),false);assert.equal(g.upgrades.size,9);assert.equal(g.metrics.collected,0);
 g.upgrades=new Set([g.starterId]);g.reward={id:g.starterId,x:960,y:485,source:'starter'};assert.equal(g.collectReward(),false);assert.equal(g.room.rewardClaimed,false);assert.equal(g.metrics.collected,0);
});
