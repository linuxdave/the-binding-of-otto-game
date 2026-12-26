import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../public/model.js';
import {encounterTypes} from '../public/enemies.js';
import {generateFloor} from '../public/floor.js';
import {WORLDS} from '../public/worlds.js';

function selection(floor){
 let seed=913;
 return {floor,worldIndex:floor.worldIndex,world:WORLDS[floor.worldIndex],random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}};
}
function sizes(g,rooms){return Object.fromEntries(rooms.map(room=>{g.room=room;return [room.id,encounterTypes(g).length];}));}

test('every sampled world includes one-enemy relief, fifteen-enemy pressure, and intermediate fights',()=>{
 const signatures=new Set();
 for(let world=0;world<3;world++)for(let seed=1;seed<=100;seed++){
  const floor=generateFloor(seed*7919,world),rooms=floor.rooms.filter(r=>r.type==='combat'),counts=Object.values(sizes(selection(floor),rooms));
  assert.equal(Math.min(...counts),1);assert.equal(Math.max(...counts),15);
  assert.ok(counts.some(n=>n>=4&&n<=9));assert.ok(new Set(counts).size>=5);
  assert.ok(counts.every(n=>Number.isInteger(n)&&n>=1&&n<=15));signatures.add(counts.join(','));
 }
 assert.ok(signatures.size>90,'pressure placement changes between generated floor seeds');
});

test('room population is seeded and remains the same regardless of exploration order or other random draws',()=>{
 for(let world=0;world<3;world++)for(let seed=1;seed<=20;seed++){
  const first=generateFloor(seed*811,world),second=generateFloor(seed*811,world);
  const g=selection(first),h=selection(second),rooms=first.rooms.filter(r=>r.type==='combat');
  const expected=sizes(g,rooms);for(let i=0;i<75;i++)h.random();
  assert.deepEqual(sizes(h,second.rooms.filter(r=>r.type==='combat').reverse()),expected);
  assert.deepEqual(sizes(g,[...rooms].reverse()),expected);
 }
});

test('actual small and crowded encounters seal doors, clear once, and offer no ordinary upgrade',()=>{
 for(let world=0;world<3;world++)for(let seed=1;seed<=5;seed++){
  const g=new Game(seed*101);if(world)g.createWorld(world,seed*101+world);g.player.invuln=100000;
  const floor=g.floor,rooms=floor.rooms.filter(r=>r.type==='combat'),counts=sizes(selection(floor),rooms);
  for(const count of [1,15]){
   const room=rooms.find(r=>counts[r.id]===count);g.enterRoom(room.id);
   assert.equal(g.enemies.length,count);assert.equal(room.cleared,false);assert.equal(g.travel(Object.keys(room.doors)[0]),false);
   for(const e of [...g.enemies]){e.spawn=0;g.hitEnemy(e,99999);}g.update(1/60);
   assert.equal(room.cleared,true);assert.equal(g.reward,null);assert.equal(g.upgrades.size,0);
   g.enterRoom(floor.startId);g.enterRoom(room.id);assert.equal(g.enemies.length,0);assert.equal(g.reward,null);
  }
 }
});
