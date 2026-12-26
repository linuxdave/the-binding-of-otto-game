import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,ARENA,PROJECTILE_TOP} from '../public/model.js';
import {BOSS_ROSTERS,BOSS_DEFINITIONS,selectBoss,WORLDS} from '../public/worlds.js';
import {updateEnemyAI} from '../public/enemies.js';
import {isFree} from '../public/floor.js';
const DT=1/60;
function advance(g,seconds,input={}){for(let i=0;i<Math.round(seconds/DT);i++)g.update(DT,input);}
function clear(g){for(const e of [...g.enemies]){e.spawn=0;g.hitEnemy(e,100000);}g.update(DT);}
function collect(g){assert.ok(g.reward);Object.assign(g.player,{x:g.reward.x,y:g.reward.y,vx:0,vy:0});g.update(DT);}
function shop(g,world=1,seed=8931){g.createWorld(world,seed);g.enterRoom(g.floor.startId);Object.assign(g.player,{x:g.machine.x,y:g.machine.y+75});g.coins=100;return g;}
function quiet(seed=18){const g=new Game(seed);g.room.obstacles=[];g.room.doors={};g.player.invuln=100000;return g;}

test('each world selects all three bosses across seeds and keeps the same boss through play and revisits',()=>{
 for(let world=0;world<3;world++){
  const seen=new Set();for(let seed=1;seed<=120;seed++){
   const g=new Game(seed*7919);if(world)g.createWorld(world,seed*15427);const kind=g.floor.bossKind;seen.add(kind);
   assert.equal(kind,selectBoss(g.floor.seed,world));for(let i=0;i<20;i++)g.random();assert.equal(g.floor.bossKind,kind);
   g.enterRoom(g.floor.bossId);assert.equal(g.enemies[0].bossKind,kind);assert.equal(g.enemies[0].name,BOSS_DEFINITIONS[kind].name);assert.equal(g.events.findLast(e=>e.type==='boss').name,g.enemies[0].name);
   const boss=g.enemies[0];g.enterRoom(g.floor.startId);g.enterRoom(g.floor.bossId);assert.equal(g.enemies[0],boss);
  }
  assert.deepEqual(seen,new Set(BOSS_ROSTERS[world]));
  const explicit=new Game(31);if(world)explicit.createWorld(world,9127);assert.equal(explicit.spawnEnemy('boss',960,470,0).bossKind,WORLDS[world].boss,'explicit spawning retains the original default');
 }
});

test('all nine boss cycles produce live distinct attacks, finite phases, and varied shot patterns',()=>{
 const fingerprints=new Set();
 for(const [kind,definition] of Object.entries(BOSS_DEFINITIONS)){
  const g=quiet(),e=g.spawnEnemy('boss',700,585,0,kind);Object.assign(g.player,{x:1200,y:585});const shots=[],counts=[];
  g.shootHostile=(enemy,angle,speed,options={})=>shots.push({angle,speed,...options});
  for(let attack=0;attack<3;attack++){
   Object.assign(e,{x:700,y:585,phase:'move',timer:0,attackCount:attack,navCD:0,kx:0,ky:0,dashesLeft:null});g.hazards=[];const before=shots.length;
   updateEnemyAI(g,e,DT);assert.equal(e.attack,definition.attacks[attack]);assert.equal(e.phase,'warn');assert.ok(e.timer>0&&e.timer<=.7);
   const phases=new Set();for(let frame=0;frame<180;frame++){g.time+=DT;updateEnemyAI(g,e,DT);phases.add(e.phase);if(e.phase==='recover')break;}
   assert.ok(phases.has('recover'),kind+' '+e.attack+' finishes');counts.push(shots.length-before);
  }
  const signature=JSON.stringify({counts,shots:shots.map(s=>[s.speed,s.r||0,s.turnRate||0])});fingerprints.add(signature);
  e.hp=e.maxHp*.25;e.phase='move';e.timer=0;updateEnemyAI(g,e,DT);assert.equal(e.bossStage,definition.world===0?2:3);assert.ok(Number.isFinite(e.timer));
 }
 assert.equal(fingerprints.size,9,'bosses differ in their delivered patterns, not just names');
});

test('new bosses remain collision-safe and within attack budgets in actual layouts',()=>{
 for(const [kind,definition] of Object.entries(BOSS_DEFINITIONS)){
  const g=new Game(41777);g.createWorld(definition.world,11777);g.enterRoom(g.floor.bossId);g.enemies=[];const e=g.spawnEnemy('boss',960,470,0,kind);g.player.invuln=100000;
  for(let frame=0;frame<720;frame++){g.update(DT);assert.ok(isFree(e.x,e.y,e.r,g.obstacles),kind);assert.ok(g.hostile.length<=160);assert.ok(g.hazards.length<=32);}
 }
});

test('machine upgrade stock is seeded, unique, reserved separately, and sold only once for ten coins',()=>{
 for(let seed=1;seed<=100;seed++){
  const a=shop(new Game(seed*71),1,seed*829),b=shop(new Game(seed*71),1,seed*829),stock=a.machine.upgradeId;
  assert.equal(stock,b.machine.upgradeId);assert.ok(!a.upgrades.has(stock));assert.notEqual(stock,a.starterId);assert.ok(a.floor.rooms.every(room=>room.rewardId!==stock));
  const item=a.shopItems.find(i=>i.id==='upgrade');assert.equal(item.price,10);assert.equal(item.upgradeId,stock);assert.equal(item.permanent,true);
  const before=a.coins;assert.equal(a.buySnack('upgrade').ok,true);assert.equal(a.coins,before-10);assert.ok(a.upgrades.has(stock));assert.equal(a.machine.upgradeSold,true);assert.equal(a.buySnack('upgrade').ok,false);assert.equal(a.coins,before-10);
  assert.deepEqual(a.upgradeSources[stock],{source:'shop',worldIndex:1});assert.deepEqual(a.shopAcquired,[{id:stock,worldIndex:1}]);assert.equal(a.metrics.shopCollected,1);
  const start=a.room,machine=a.machine;a.enterRoom(a.floor.treasureId);a.enterRoom(start.id);assert.equal(a.machine,machine);assert.equal(a.shopItems.find(i=>i.id==='upgrade').upgradeId,stock);assert.equal(a.snackStatus('upgrade').ok,false);
 }
});

test('both machine upgrades coexist with starter and all six earned rewards without losing a boss exit',()=>{
 for(let seed=1;seed<=30;seed++){
  const g=new Game(seed*1133);g.player.invuln=100000;collect(g);
  for(let world=0;world<3;world++){
   if(world){Object.assign(g.player,{x:g.machine.x,y:g.machine.y+75,vx:0,vy:0});g.coins=20;assert.equal(g.buySnack('upgrade').ok,true);}
   g.enterRoom(g.floor.treasureId);collect(g);g.enterRoom(g.floor.bossId);clear(g);collect(g);
   assert.equal(g.upgrades.size,1+(world+1)*2+world);Object.assign(g.player,g.exit,{vx:0,vy:0});g.update(DT);
  }
  assert.equal(g.mode,'won');assert.equal(g.upgrades.size,9);assert.equal(g.metrics.earnedCollected,6);assert.equal(g.metrics.starterCollected,1);assert.equal(g.metrics.shopCollected,2);assert.equal(g.shopAcquired.length,2);
  g.reset(0,18);assert.equal(g.shopAcquired.length,0);assert.deepEqual(g.upgradeSources,{});
 }
});

test('upgrade purchases reject duplicates and insufficient funds without marking stock sold or consuming coins',()=>{
 const g=shop(quiet());g.coins=9;const stock=g.machine.upgradeId;assert.equal(g.buySnack('upgrade').ok,false);assert.equal(g.coins,9);assert.equal(g.machine.upgradeSold,false);assert.ok(!g.upgrades.has(stock));
 g.coins=20;g.upgrades.add(stock);assert.equal(g.buySnack('upgrade').ok,false);assert.equal(g.coins,20);assert.equal(g.machine.upgradeSold,false);
});

test('both sides leave colored splats on four walls and solid cover; water and ghost shots pass through',()=>{
 for(const hostile of [false,true]){
  for(const [x,y,angle,nx,ny] of [[ARENA.left+1,600,Math.PI,1,0],[ARENA.right-1,600,0,-1,0],[960,PROJECTILE_TOP+1,-Math.PI/2,0,1],[960,ARENA.bottom-1,Math.PI/2,0,-1]]){
   const g=quiet(),s=hostile?{x,y,vx:Math.cos(angle)*790,vy:Math.sin(angle)*790,r:11,life:2,color:'#123456'}:g.addShot(x,y,angle);g.updateShot(s,DT,hostile);assert.equal(g.splats.length,1);assert.equal(g.splats[0].nx,nx);assert.equal(g.splats[0].ny,ny);assert.equal(s.dead,true);if(hostile)assert.equal(g.splats[0].color,'#123456');
  }
  for(const type of ['rock','breakable','water']){
   const g=quiet();g.room.obstacles=[{type,x:1100,y:400,w:80,h:300,hp:4,broken:false}];const s=hostile?{x:1080,y:550,vx:790,vy:0,r:11,life:2}:g.addShot(1080,550,0);g.updateShot(s,.05,hostile);assert.equal(g.splats.length,type==='water'?0:1);if(type==='water')assert.ok(s.x>1100);
  }
 }
 const ghost=quiet();ghost.upgrades.add('ghost');ghost.room.obstacles=[{type:'rock',x:1100,y:400,w:80,h:300}];const shot=ghost.addShot(1080,550,0);ghost.updateShot(shot,.1);assert.equal(ghost.splats.length,0);assert.ok(shot.x>1100);
});

test('ricochets still splat and bounce, expiration never splats, and marks age and stay bounded',()=>{
 const g=quiet();g.upgrades.add('rubber');const shot=g.addShot(ARENA.right-1,550,0);g.updateShot(shot,DT);assert.ok(shot.vx<0);assert.equal(shot.bounces,1);assert.equal(g.splats.length,1);assert.equal(shot.dead,false);
 const expiring=g.addShot(ARENA.right-1,550,0);expiring.life=.001;g.updateShot(expiring,DT);assert.equal(g.splats.length,1);assert.equal(expiring.dead,true);
 for(let i=0;i<400;i++)g.addSplat({r:10},900,500,1,0);assert.equal(g.splats.length,100);g.shots=[];advance(g,4.6);assert.equal(g.splats.length,0);
 g.addSplat({r:10},900,500,1,0);g.enterRoom(g.floor.treasureId);assert.equal(g.splats.length,0);
});

test('boss defeat snapshot and room entry flags support presentation without delaying model rules',()=>{
 const g=quiet(),room=g.floor.rooms.find(r=>r.type==='combat');g.enterRoom(room.id);assert.equal(g.events.findLast(e=>e.type==='room').freshEncounter,true);clear(g);g.enterRoom(g.floor.startId);g.enterRoom(room.id);assert.equal(g.events.findLast(e=>e.type==='room').freshEncounter,false);
 g.enterRoom(g.floor.bossId);g.room.obstacles=[];Object.assign(g.player,{x:960,y:580});const boss=g.enemies[0];Object.assign(boss,{x:1250,y:600,spawn:0,hp:1,phase:'recover',timer:100});const shot=g.addShot(boss.x,boss.y-15,0);shot.vx=shot.vy=0;g.update(DT);
 const event=g.events.findLast(e=>e.type==='bossDefeated');assert.ok(event.enemy);assert.notEqual(event.enemy,boss);assert.equal(event.enemy.bossKind,boss.bossKind);assert.equal(event.enemy.x,1250);assert.equal(g.room.bossDefeated,true);assert.ok(g.reward,'reward waits through the defeat update');assert.equal(g.room.rewardClaimed,false);
 g.update(DT);assert.equal(g.room.rewardClaimed,true,'headless play can collect on the following update');
});

test('direction follows firing then movement, keeps physical size, and dash particles begin brown',()=>{
 const g=quiet();advance(g,.1,{moveX:-1});assert.ok(g.player.lookX<-.99);g.update(DT,{moveX:-1,aimX:1,aimY:0,fire:true});assert.equal(g.player.lookX,1);assert.equal(g.player.lastFireTime,g.time);
 advance(g,.4,{moveX:-1});assert.ok(g.player.lookX<-.99);assert.equal(g.player.r,23);g.particles=[];g.update(DT,{moveY:1,dash:true});assert.ok(g.particles.some(p=>p.color==='#9c724f'));
});
