import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,ARENA} from '../public/model.js';
import {DIRECTIONS,isFree,safePosition,movementObstacles} from '../public/floor.js';
const DT=1/120;
function advance(game,seconds,input={}){for(let i=0;i<Math.round(seconds/DT);i++)game.update(DT,typeof input==='function'?input(i):input);}
function quiet(seed=37){const g=new Game(seed);g.room.obstacles=[];g.room.doors={};g.player.fireCD=0;g.player.invuln=100;return g;}
function stationary(g,type,x,y,hp=100){const e=g.spawnEnemy(type,x,y,0);Object.assign(e,{x,y,hp,maxHp:hp,phase:'recover',timer:1000});return e;}
function clear(g){for(const e of [...g.enemies]){e.spawn=0;g.hitEnemy(e,9999);}g.update(DT);}
function collect(g){assert.ok(g.reward);Object.assign(g.player,{x:g.reward.x,y:g.reward.y,vx:0,vy:0});g.update(DT);}
function obstacle(type,x=800,y=400,w=80,h=300){return {id:'fixture',type,x,y,w,h,hp:type==='breakable'?4:Infinity,broken:false};}

test('a normal start is clear and remains quiet without repeated waves',()=>{
 const g=new Game(4401),start=g.room;assert.equal(start.type,'start');assert.equal(start.cleared,true);
 advance(g,30);assert.equal(g.room,start);assert.equal(g.enemies.length,0);assert.equal(g.reward?.source,'starter');assert.equal(g.upgrades.size,0);
});

test('all four doorway directions respond to movement input and place Otto safely inside the destination',()=>{
 const seen=new Set();
 for(let seed=1;seed<30&&seen.size<4;seed++){
  const g=new Game(seed*17077),start=g.room;
  for(const [direction,target] of Object.entries(start.doors)){
   g.enterRoom(start.id);g.transitionCD=0;
   const point={N:[960,ARENA.top+23],S:[960,ARENA.bottom-23],E:[ARENA.right-23,585],W:[ARENA.left+23,585]}[direction];
   Object.assign(g.player,{x:point[0],y:point[1],vx:0,vy:0});const d=DIRECTIONS[direction];g.update(DT,{moveX:d.dx,moveY:d.dy});
   assert.equal(g.roomId,target);assert.ok(isFree(g.player.x,g.player.y,g.player.r,g.obstacles));assert.ok(g.transitionCD>0);
   assert.ok(g.enemies.length>0);assert.equal(g.travel(d.opposite),false,'combat locks the return doorway');seen.add(direction);
  }
 }
 assert.equal(seen.size,4);
});

test('every room encounter starts once and cleared revisits remain clear',()=>{
 const g=new Game(921),combat=g.floor.rooms.filter(r=>r.type==='combat');g.player.invuln=10000;
 for(const room of combat){
  g.enterRoom(room.id);assert.ok(g.enemies.length>=1&&g.enemies.length<=15);const ids=g.enemies.map(e=>e.id);
  g.enterRoom(g.floor.startId);g.enterRoom(room.id);assert.deepEqual(g.enemies.map(e=>e.id),ids,'even an interrupted encounter retains its enemies');
  clear(g);assert.equal(room.cleared,true);assert.equal(g.reward,null);const kills=g.kills;
  g.enterRoom(g.floor.startId);g.enterRoom(room.id);advance(g,3);
  assert.equal(g.enemies.length,0);assert.equal(g.kills,kills);assert.equal(room.rewardClaimed,false);
 }
 assert.equal(g.metrics.roomsCleared,combat.length);
});

test('a full branching floor can be explored and backtracked through its actual doorways',()=>{
 const g=new Game(170773),visited=new Set();g.player.invuln=100000;
 function walk(direction){
  const target=g.room.doors[direction],d=DIRECTIONS[direction];assert.ok(target);g.transitionCD=0;
  const point={N:[960,ARENA.top+23],S:[960,ARENA.bottom-23],E:[ARENA.right-23,585],W:[ARENA.left+23,585]}[direction];
  Object.assign(g.player,{x:point[0],y:point[1],vx:0,vy:0});g.update(DT,{moveX:d.dx,moveY:d.dy});assert.equal(g.roomId,target);
 }
 function explore(){
  const room=g.room;visited.add(room.id);clear(g);if(g.reward)collect(g);
  for(const [direction,id] of Object.entries(room.doors))if(!visited.has(id)){walk(direction);explore();walk(DIRECTIONS[direction].opposite);assert.equal(g.room,room);assert.equal(g.enemies.length,0);}
 }
 explore();assert.equal(visited.size,g.floor.rooms.length);assert.equal(g.roomId,g.floor.startId);
 assert.equal(g.metrics.transitions,(g.floor.rooms.length-1)*2);assert.equal(g.metrics.collected,3);assert.equal(g.metrics.starterCollected,1);assert.equal(g.metrics.earnedCollected,2);assert.equal(g.mode,'playing');
});

test('100 floors award earned upgrades only once in treasure and boss rooms, never on ordinary clears or revisits',()=>{
 for(let seed=1;seed<=100;seed++){
  const g=new Game(seed*13331);g.player.invuln=100000;
  for(const room of g.floor.rooms.filter(r=>r.type==='combat')){g.enterRoom(room.id);for(const enemy of g.enemies)assert.ok(isFree(enemy.x,enemy.y,enemy.r,movementObstacles(g.obstacles,enemy)),'encounter spawn is outside obstacles');clear(g);assert.equal(g.reward,null);assert.equal(g.metrics.collected,0);}
  g.enterRoom(g.floor.treasureId);assert.equal(g.reward.source,'treasure');collect(g);assert.equal(g.metrics.collected,1);
  g.enterRoom(g.floor.startId);g.enterRoom(g.floor.treasureId);assert.equal(g.reward,null);assert.equal(g.collectReward(),false);
  g.enterRoom(g.floor.bossId);assert.equal(g.enemies.length,1);assert.equal(g.enemies[0].type,'boss');assert.ok(isFree(g.enemies[0].x,g.enemies[0].y,56,g.obstacles));assert.equal(g.reward,null);
  clear(g);assert.equal(g.reward.source,'boss');assert.ok(isFree(g.exit.x,g.exit.y,32,g.obstacles),'boss exit appears on dry open floor');collect(g);assert.equal(g.metrics.collected,2);assert.equal(g.upgrades.size,2);
  assert.ok(isFree(g.exit.x,g.exit.y,32,g.obstacles),'collecting the boss reward preserves safe exit placement');
  g.enterRoom(g.floor.startId);g.enterRoom(g.floor.bossId);assert.equal(g.reward,null);assert.equal(g.enemies.length,0);assert.equal(g.collectReward(),false);assert.ok(isFree(g.exit.x,g.exit.y,32,g.obstacles),'revisiting preserves safe exit placement');
  assert.equal(g.floor.rooms.filter(r=>r.rewardClaimed).length,2);assert.equal(g.metrics.collected,2);
 }
});

test('breakable cover takes shots, opens space permanently for that run, and drops no upgrades',()=>{
 const g=new Game(8181),room=g.floor.rooms.find(r=>r.obstacles.some(o=>o.type==='breakable'));
 g.enterRoom(room.id);clear(g);const pot=g.obstacles.find(o=>o.type==='breakable'),rewardBefore=g.reward;
 g.damageObstacle(pot,2);assert.equal(pot.hp,2);assert.equal(pot.broken,false);g.damageObstacle(pot,2);
 assert.equal(pot.broken,true);assert.equal(g.metrics.breakables,1);assert.equal(g.reward,rewardBefore);
 g.enterRoom(g.floor.startId);g.enterRoom(room.id);assert.equal(g.obstacles.find(o=>o.id===pot.id).broken,true);
 g.reset(0,8181);assert.equal(g.floor.rooms.find(r=>r.id===room.id).obstacles.find(o=>o.id===pot.id).broken,false);assert.equal(g.upgrades.size,0);
 const hit=quiet(),existingReward=hit.reward;hit.room.obstacles=[obstacle('breakable')];hit.addShot(740,500,0);advance(hit,.12);assert.equal(hit.obstacles[0].hp,2);
 hit.addShot(740,500,0);advance(hit,.12);assert.equal(hit.obstacles[0].broken,true);assert.equal(hit.reward,existingReward,'breaking a crate does not change the existing entrance snack');
});

test('player dashes cannot cross stone, water, or intact pots; shots cross water only',()=>{
 for(const type of ['rock','water','breakable']){
  const g=quiet();g.room.obstacles=[obstacle(type)];Object.assign(g.player,{x:730,y:550,vx:0,vy:0});advance(g,.3,{moveX:1,dash:true});
  assert.ok(g.player.x<=777.01);assert.ok(isFree(g.player.x,g.player.y,g.player.r,g.obstacles));
  const shot=quiet();shot.room.obstacles=[obstacle(type)];shot.addShot(700,550,0);advance(shot,.4);
  assert.equal(shot.shots.length,type==='water'?1:0);if(type==='water')assert.ok(shot.shots[0].x>1000);
 }
});

test('stone also blocks hostile spit while pools preserve enemy firing lanes',()=>{
 for(const type of ['rock','water']){
  const g=quiet();g.room.obstacles=[obstacle(type)];Object.assign(g.player,{x:1100,y:560,invuln:0});
  g.hostile.push({x:700,y:550,vx:320,vy:0,r:11,life:3});advance(g,1.4);
  assert.equal(g.player.hp,type==='rock'?6:5);assert.equal(g.hostile.length,0);
 }
});

test('live charging, navigation, knockback, and enemy separation preserve obstacle clearance in every combat pattern',()=>{
 const g=new Game(934927),rooms=g.floor.rooms.filter(r=>r.type==='combat');g.player.invuln=100000;
 for(const room of rooms){
  g.enterRoom(room.id);
  for(let frame=0;frame<720;frame++){
   if(frame%120===0)Object.assign(g.player,safePosition(960+Math.cos(frame/120)*610,585+Math.sin(frame/120)*240,g.player.r,g.obstacles));
   if(frame%90===0)for(const e of g.enemies){e.kx+=220;e.ky-=130;}
   g.update(1/60);
   for(const e of g.enemies)assert.ok(isFree(e.x,e.y,e.r,movementObstacles(g.obstacles,e)),`${room.pattern}: ${e.type} stays outside obstacles`);
  }
 }
 assert.ok(new Set(rooms.map(r=>r.pattern)).size>=8);
});

test('Rubber Gut reflects from interior stone and pierces one enemy only',()=>{
 const bounce=quiet();bounce.room.obstacles=[obstacle('rock')];bounce.upgrades.add('rubber');bounce.addShot(750,550,0);advance(bounce,.1);
 assert.equal(bounce.metrics.ricochets,1);assert.ok(bounce.shots[0].vx<0);
 const g=quiet();g.upgrades.add('rubber');const targets=[1110,1220,1330].map(x=>stationary(g,'spitter',x,629,10));
 g.shoot();advance(g,.7);assert.deepEqual(targets.map(e=>e.hp),[8,8,10]);assert.equal(g.shots.length,0);
});

test('boss uses charge, fan, and ring attacks with a faster second phase',()=>{
 const g=quiet();Object.assign(g.player,{x:1400,y:600});const boss=stationary(g,'boss',750,580,190);boss.phase='move';boss.timer=0;
 g.update(DT);assert.equal(boss.attack,'charge');const calm=boss.timer;
 boss.phase='move';boss.timer=0;g.update(DT);assert.equal(boss.attack,'fan');advance(g,.75);assert.equal(g.hostile.length,5);
 g.hostile=[];boss.phase='move';boss.timer=0;g.update(DT);assert.equal(boss.attack,'ring');advance(g,.75);assert.equal(g.hostile.length,14);
 boss.hp=80;boss.phase='move';boss.timer=0;g.update(DT);assert.ok(boss.timer<calm);assert.equal(boss.attack,'charge');
});

test('cave boss defeat requires reward collection and exit entry before a single transition into Desert',()=>{
 const g=new Game(381);g.enterRoom(g.floor.bossId);g.player.invuln=1000;clear(g);
 assert.equal(g.mode,'playing');assert.ok(g.exit);const exit={...g.exit};Object.assign(g.player,exit);g.update(DT);assert.equal(g.mode,'playing');
 collect(g);assert.equal(g.mode,'playing');const carried=[...g.upgrades];Object.assign(g.player,g.exit);g.update(DT);assert.equal(g.mode,'playing');
 assert.equal(g.worldIndex,1);assert.equal(g.world.id,'desert');assert.equal(g.room.type,'start');assert.deepEqual([...g.upgrades],carried);
 advance(g,2);assert.equal(g.events.filter(e=>e.type==='worldComplete').length,1);assert.equal(g.events.filter(e=>e.type==='win').length,0);assert.equal(g.completedWorlds.length,1);
 g.reset(0,592);assert.equal(g.mode,'playing');assert.equal(g.upgrades.size,0);assert.equal(g.metrics.collected,0);assert.equal(g.room.type,'start');
 assert.equal(g.floor.rooms.filter(r=>r.rewardClaimed).length,0);assert.equal(g.floor.rooms.filter(r=>r.visited).length,1);
});

test('Forked Tongue multiplies streams and Hot Sauce increases sustained firing about 55 percent',()=>{
 const fork=quiet();fork.upgrades.add('fork');fork.shoot();assert.equal(fork.shots.length,3);
 assert.ok(fork.shots[0].vy<0&&fork.shots[1].vy===0&&fork.shots[2].vy>0);
 const baseline=quiet(),hot=quiet();hot.upgrades.add('hot');advance(baseline,3,{fire:true});advance(hot,3,{fire:true});
 assert.ok(hot.metrics.shots/baseline.metrics.shots>1.45&&hot.metrics.shots/baseline.metrics.shots<1.65);
});

test('Forked Tongue and Soda Stomach turn a few shots into a room-clearing acid cascade',()=>{
 function encounter(ids){const g=quiet(55);g.upgrades=new Set(ids);for(let row=-1;row<=1;row++)for(let col=0;col<4;col++)stationary(g,'charger',1110+col*75,629+row*70,4);
  advance(g,1,i=>({fire:i<45,aimX:1,aimY:0}));return g;}
 const baseline=encounter([]),combo=encounter(['fork','soda']);assert.ok(combo.kills>=10&&combo.kills>baseline.kills*5);
 assert.equal(combo.metrics.bursts,combo.kills);assert.ok(combo.metrics.shots>baseline.metrics.shots*15);assert.ok(combo.shots.length<=300&&combo.particles.length<=650);
});

test('Seeking Slime turns off-axis shots; Split Pea fragments inherit seeking and hit additional targets',()=>{
 function volley(ids){const g=quiet(47);g.upgrades=new Set(ids);const targets=[[1170,629],[1295,485],[1325,785],[1490,650]].map(([x,y])=>stationary(g,'spitter',x,y,40));
  g.shoot();advance(g,1.7);return {g,damage:targets.reduce((sum,e)=>sum+40-e.hp,0),hurt:targets.filter(e=>e.hp<40).length};}
 const baseline=volley([]),split=volley(['split']),combo=volley(['split','seek']);
 assert.equal(combo.g.metrics.splitShots,2);assert.ok(combo.hurt>baseline.hurt);assert.ok(combo.damage>split.damage*1.25);
 const seek=quiet();seek.upgrades.add('seek');stationary(seek,'spitter',1280,730,40);const s=seek.addShot(1010,600,0);advance(seek,.12);assert.ok(s.vy>100);
});

test('Thunder Burp plus Static Cling doubles arc damage and reaches a longer chain',()=>{
 function lightning(ids){const g=quiet();g.upgrades=new Set(ids);const targets=[1120,1310,1500,1550,1370,1190].map((x,i)=>stationary(g,'spitter',x,500+(i%2)*140,30));
  g.shotHit(g.addShot(targets[0].x,targets[0].y-15,0),targets[0]);return {g,damage:targets.reduce((sum,e)=>sum+30-e.hp,0)};}
 const thunder=lightning(['thunder']),combo=lightning(['thunder','static']);assert.equal(thunder.g.metrics.lightningHits,2);assert.equal(combo.g.metrics.lightningHits,5);
 assert.ok(combo.damage>thunder.damage*2.5);assert.equal(combo.g.enemies.filter(e=>e.marked).length,1);
});

test('Hot Sauce builds Pepper Flakes burn stacks faster and leaves meaningful damage after firing stops',()=>{
 function scorch(ids){const g=quiet();g.upgrades=new Set(ids);const target=stationary(g,'boss',1300,629,1000);advance(g,.9,{fire:true,aimX:1,aimY:0});
  const afterFire=target.hp;g.shots=[];advance(g,1);return {g,damage:1000-target.hp,lingering:afterFire-target.hp};}
 const pepper=scorch(['pepper']),combo=scorch(['hot','pepper']);assert.ok(combo.g.metrics.burnDamage>pepper.g.metrics.burnDamage*1.1);assert.ok(combo.damage>pepper.damage*1.2);assert.ok(combo.lingering>3);
});

test('Big Gulp increases real hit damage and size; Static Cling boosts the chosen target from its first hit',()=>{
 const base=quiet(),big=quiet();big.upgrades.add('giant');const a=base.addShot(1000,600,0),b=big.addShot(1000,600,0);
 assert.equal(b.r,a.r*1.5);const ea=stationary(base,'spitter',1200,615,20),eb=stationary(big,'spitter',1200,615,20);advance(base,.4);advance(big,.4);assert.ok((20-eb.hp)/(20-ea.hp)>1.69);
 const marked=quiet();marked.upgrades.add('static');const e=stationary(marked,'spitter',1200,629,20);marked.shotHit(marked.addShot(1100,614,0),e);assert.equal(e.marked,true);assert.equal(e.hp,17);
});

test('Moon Mucus both damages nearby enemies and intercepts incoming spit',()=>{
 const g=quiet();g.upgrades.add('orbit');g.update(DT);const orb=g.orbitals[0],e=stationary(g,'spitter',orb.x,orb.y+15,20);
 g.hostile.push({x:orb.x,y:orb.y,vx:0,vy:0,r:11,life:2});g.update(DT);assert.ok(e.hp<20);assert.equal(g.hostile.length,0);assert.equal(g.player.hp,6);
});

test('Sour Heart heals every six kills and respects maximum health',()=>{
 const g=quiet();g.upgrades.add('leech');g.player.hp=3;
 for(let i=0;i<5;i++)g.hitEnemy(stationary(g,'charger',1200,600,4),9);assert.equal(g.player.hp,3);
 g.hitEnemy(stationary(g,'charger',1200,600,4),9);assert.equal(g.player.hp,4);
 for(let i=0;i<24;i++)g.hitEnemy(stationary(g,'charger',1200,600,4),9);assert.equal(g.player.hp,6);assert.equal(g.metrics.healed,3);
});
