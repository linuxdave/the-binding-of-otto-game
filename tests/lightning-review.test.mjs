import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../public/model.js';
import {robotHandAnchors} from '../public/weapon-anchors.js';

function wallTurn({x,y,aimX,aimY,direction},open=false){
 const g=new Game(8831);g.reset(0,8831,{characterId:'idaho'});
 g.room.obstacles=[];g.room.doors=open?{[direction]:'review-neighbor'}:{};g.room.cleared=true;g.reward=null;g.enemies=[];
 Object.assign(g.player,{x,y,vx:0,vy:0,step:0,aimX:-aimX,aimY:-aimY,invuln:1000});
 g.shoot();g.update(1/30,{aimX:-aimX,aimY:-aimY});
 const shot=g.shots[0];assert.ok(shot&&!shot.dead,'an older inward bolt remains alive');
 g.update(1/60,{aimX,aimY});
 const beam=g.weaponEffects.find(effect=>effect.kind==='hand-lightning'&&effect.side===shot.handSide);
 return {g,shot,beam};
}

test('turning a legal robot pose beyond a closed outer wall cannot reconnect an inward bolt through that wall',()=>{
 const failures=[];
 for(const fixture of [
  {direction:'W',x:203,y:500,aimX:-1,aimY:0},
  {direction:'E',x:1717,y:500,aimX:1,aimY:0},
  {direction:'N',x:700,y:268,aimX:0,aimY:-1},
 ]){
  const {beam}=wallTurn(fixture);
  if(beam&&Math.hypot(beam.x2-beam.x,beam.y2-beam.y)>.1)failures.push(fixture.direction);
 }
 assert.deepEqual(failures,[],'an outside hand must terminate its connection at a closed wall instead of drawing inward through it');
});

test('the same turning-hand connection remains available through a genuinely open doorway',()=>{
 for(const fixture of [
  {direction:'W',x:203,y:585,aimX:-1,aimY:0},
  {direction:'E',x:1717,y:585,aimX:1,aimY:0},
  {direction:'N',x:960,y:268,aimX:0,aimY:-1},
 ]){
  const {g,shot,beam}=wallTurn(fixture,true);assert.ok(beam,fixture.direction);
  const hand=robotHandAnchors(g.player).find(hand=>hand.side===shot.handSide);
  assert.ok(Math.hypot(beam.x-hand.x,beam.y-hand.y)<1e-9,'the line begins at the current hand');
  assert.ok(Math.hypot(beam.x2-shot.x,beam.y2-shot.y)<1e-9,'an open passage does not shorten the clear connection');
 }
});
