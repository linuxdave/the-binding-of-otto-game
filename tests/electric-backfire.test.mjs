import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../public/model.js';
import {robotHandAnchors} from '../public/weapon-anchors.js';

const DT=1/120;
function quiet(upgrades=[]){
 const g=new Game(9103);g.reset(0,9103,{characterId:'idaho'});g.room.obstacles=[];g.room.doors={};g.reward=null;g.room.reward=null;g.upgrades=new Set(upgrades);
 Object.assign(g.player,{x:960,y:650,aimX:1,aimY:0,invuln:10000,fireCD:0});return g;
}
function advance(g,seconds,input={}){for(let frame=0;frame<Math.round(seconds/DT);frame++)g.update(DT,input);}
const beams=g=>g.weaponEffects.filter(e=>e.kind==='hand-lightning');
const branches=g=>beams(g).map(e=>e.side+':'+e.branch).sort();
const four=['-1:forward','-1:rear','1:forward','1:rear'];
function foe(g,x){const e=g.spawnEnemy('charger',x,638,0);Object.assign(e,{x,y:638,hp:100,maxHp:100,phase:'recover',timer:1000});return e;}

test('sustained Rear-View Burp keeps two forward and two rear hand connections without doubling base volleys',()=>{
 const base=quiet(),rear=quiet(['backfire']);
 for(let frame=0;frame<144;frame++){
  base.update(DT,{fire:true});rear.update(DT,{fire:true});
  assert.equal(rear.weaponState.volley,base.weaponState.volley);
  assert.equal(rear.metrics.shots,base.metrics.shots*2,'only the existing rear bolt is added');
  assert.equal(rear.player.fireCD,base.player.fireCD);
  if(frame>35){
   assert.deepEqual(branches(base),['-1:forward','1:forward']);assert.deepEqual(branches(rear),four);
   for(const beam of beams(rear)){
    const hand=robotHandAnchors(rear.player).find(h=>h.side===beam.side),shot=rear.shots.find(s=>s.id===beam.shotId);
    assert.equal(beam.x,hand.x);assert.equal(beam.y,hand.y);assert.equal(beam.x2,shot.x);assert.equal(beam.y2,shot.y);
    assert.equal(shot.damage,2.4);assert.equal(shot.handBranch,beam.branch);
    assert.equal(Math.sign(shot.vx),beam.branch==='rear'?-1:1);
    assert.equal(Math.sign(beam.x2-beam.x),beam.branch==='rear'?-1:1);
   }
  }
 }
 assert.ok(base.metrics.shots>=4);assert.ok(base.metrics.shots<=5);
});

test('forward and rear bolts originate at alternating fists in every aim direction and deal actual equal damage',()=>{
 for(let direction=0;direction<8;direction++){
  const g=quiet(['fork','backfire']),angle=direction*Math.PI/4;Object.assign(g.player,{aimX:Math.cos(angle),aimY:Math.sin(angle)});
  for(const side of [1,-1]){
   g.shots=[];g.shoot();const hand=robotHandAnchors(g.player).find(h=>h.side===side);assert.equal(g.shots.length,6);
   assert.equal(g.shots.filter(s=>s.handBranch==='forward').length,3);assert.equal(g.shots.filter(s=>s.handBranch==='rear').length,3);
   for(const shot of g.shots){assert.equal(shot.handSide,side);assert.equal(shot.x,hand.x);assert.equal(shot.y,hand.y);assert.equal(Math.sign(shot.vx*g.player.aimX+shot.vy*g.player.aimY),shot.handBranch==='rear'?-1:1);}
  }
 }
 const base=quiet(),rear=quiet(['backfire']),baseFront=foe(base,1270),baseBack=foe(base,720),rearFront=foe(rear,1270),rearBack=foe(rear,720);
 for(const g of [base,rear]){g.shoot();g.shoot();advance(g,.6);}
 assert.ok(Math.abs((100-baseFront.hp)-4.8)<1e-9);assert.equal(baseBack.hp,100);
 assert.equal(rearFront.hp,baseFront.hp,'forward damage is unchanged');assert.equal(rearBack.hp,rearFront.hp,'rear bolts actually hit at full normal damage');
});

test('a rear wall impact keeps its own short connection while both forward connections remain live',()=>{
 const g=quiet(['backfire']);g.room.obstacles=[{type:'rock',x:790,y:400,w:45,h:350}];g.shoot();g.shoot();advance(g,.2);
 assert.deepEqual(branches(g),four);assert.equal(g.splats.length,2);
 for(const beam of beams(g)){
  if(beam.branch==='rear'){assert.equal(beam.impact,true);assert.ok(beam.x2>=841);}
  else{assert.equal(beam.impact,false);assert.ok(beam.x2>1100);}
 }
 advance(g,.1);assert.deepEqual(branches(g),['-1:forward','1:forward'],'expired rear impacts never replace or erase forward beams');
});

test('Ghost Pepper rear and forward shots pass cover and break crates while all four visible beams stop at cover',()=>{
 const g=quiet(['backfire','ghost']);
 const crate=(x)=>({type:'breakable',x,y:400,w:45,h:350,hp:1,maxHp:1,coinValue:1,coinsReleased:false});
 const front=crate(1060),rear=crate(870);g.room.obstacles=[front,rear,{type:'rock',x:1150,y:400,w:45,h:350},{type:'rock',x:760,y:400,w:45,h:350}];
 g.shoot();g.shoot();advance(g,.3);assert.equal(front.broken,true);assert.equal(rear.broken,true);assert.equal(g.pickups.length,2);assert.equal(g.metrics.breakables,2);assert.equal(g.splats.length,0);
 assert.deepEqual(branches(g),four);
 for(const beam of beams(g)){
  const shot=g.shots.find(s=>s.id===beam.shotId);
  if(beam.branch==='forward'){assert.ok(shot.x>1195);assert.ok(beam.x2<=1144);}
  else{assert.ok(shot.x<760);assert.ok(beam.x2>=811);}
 }
 advance(g,.08);assert.equal(g.pickups.length,2,'continued ghost overlap never releases the same stash again');
});

test('rear shots respect closed walls and genuine open doorways without stealing the forward beams',()=>{
 for(const open of [false,true]){
  const g=quiet(['backfire']);Object.assign(g.player,{x:450,y:585});g.room.doors=open?{W:g.floor.treasureId}:{};g.shoot();g.shoot();advance(g,.4);
  assert.equal(g.splats.length,open?0:2);
  if(open){assert.equal(g.shots.filter(s=>s.handBranch==='rear'&&s.escapedRoom==='W').length,2);assert.deepEqual(branches(g),['-1:forward','1:forward']);}
  else{assert.deepEqual(branches(g),four);assert.ok(beams(g).filter(e=>e.branch==='rear').every(e=>e.impact&&e.x2>=186));}
 }
});

test('forks, rapid fire, echoes, charge, piercing and ricochets retain branch identity and bounded hand effects',()=>{
 const g=quiet(['backfire','fork','hot','ghost','giant','rubber','needle','echo','coil']);advance(g,1.5);g.shoot();
 assert.equal(g.shots.length,6);assert.ok(g.shots.every(s=>s.damage>4&&s.pierces===3&&s.bounces===2));
 for(let frame=0;frame<600;frame++){
  g.update(DT,{fire:true,aimX:Math.cos(frame*.008),aimY:Math.sin(frame*.008)});
  assert.ok(beams(g).length<=4);assert.equal(new Set(branches(g)).size,beams(g).length);assert.ok(g.weaponEffects.length<=48);assert.ok(g.shots.length<=300);
  for(const effect of beams(g))assert.ok([effect.x,effect.y,effect.x2,effect.y2,effect.life].every(Number.isFinite));
  assert.ok(g.shots.filter(s=>s.fragment).every(s=>s.handSide===undefined&&s.handBranch===undefined));
 }
 assert.ok(g.metrics.echoShots>0);assert.ok(g.metrics.ricochets>0);
 const bounce=quiet(['backfire','rubber']);bounce.room.obstacles=[{type:'rock',x:1110,y:400,w:45,h:350}];bounce.shoot();bounce.shoot();advance(bounce,.2);
 assert.deepEqual(branches(bounce),four);assert.ok(bounce.shots.every(s=>s.vx<0),'both launch branches can temporarily travel backward after a bounce');
 assert.equal(bounce.shots.filter(s=>s.handBranch==='forward').length,2,'ricochets retain their original branch');
 bounce.enterRoom(bounce.floor.treasureId);assert.equal(beams(bounce).length,0);assert.equal(bounce.shots.length,0);
});
