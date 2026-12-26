import test from 'node:test';
import assert from 'node:assert/strict';
import {gateClosure} from '../public/door-motion.js';
import {roomLoot} from '../public/minimap.js';

test('first encounter gates close over time and cleared gates reopen once',()=>{
 const room={cleared:false};
 assert.equal(gateClosure(room,10),0);
 assert.ok(gateClosure(room,10.3)>0&&gateClosure(room,10.3)<1);
 assert.equal(gateClosure(room,11),1);
 room.cleared=true;assert.equal(gateClosure(room,11),1);
 assert.ok(gateClosure(room,11.3)>0&&gateClosure(room,11.3)<1);
 assert.equal(gateClosure(room,12),0);assert.equal(gateClosure(room,50),0);
 const entrance={cleared:true};assert.equal(gateClosure(entrance,50),0);
 const boss={cleared:false};gateClosure(boss,0);assert.equal(gateClosure(boss,1),1);
 boss.cleared=true;assert.equal(gateClosure(boss,2,true),1);assert.equal(gateClosure(boss,3,true),1);
 assert.equal(gateClosure(boss,4),1);assert.equal(gateClosure(boss,5),0);
});
test('minimap loot follows remaining hearts and physical upgrades only in cleared visited rooms',()=>{
 const room={visited:true,cleared:true,pickups:[{type:'heart'},{type:'coin'}],reward:{id:'fork'},rewardClaimed:false};
 assert.deepEqual(roomLoot(room),{heart:true,upgrade:true});
 room.pickups=room.pickups.filter(p=>p.type!=='heart');assert.deepEqual(roomLoot(room),{heart:false,upgrade:true});
 room.reward=null;room.rewardClaimed=true;assert.deepEqual(roomLoot(room),{heart:false,upgrade:false});
 room.pickups.push({type:'heart'});room.visited=false;assert.deepEqual(roomLoot(room),{heart:false,upgrade:false});
 room.visited=true;room.cleared=false;assert.deepEqual(roomLoot(room),{heart:false,upgrade:false});
});
