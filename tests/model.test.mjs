import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,ARENA,UPGRADES,COMBINATIONS} from '../public/model.js';
import {isFree} from '../public/floor.js';
const DT=1/120;
function quiet(seed=37){const game=new Game(seed);game.room.obstacles=[];game.room.doors={};game.player.fireCD=0;return game;}
function advance(game,seconds,input={}){for(let i=0;i<Math.round(seconds/DT);i++)game.update(DT,typeof input==='function'?input(i):input);}
function stationary(game,type,x,y,hp=100){const e=game.spawnEnemy(type,x,y,0);Object.assign(e,{x,y,hp,maxHp:hp,phase:'recover',timer:1000});return e;}

test('movement reaches full speed promptly, stops smoothly, and diagonals have no advantage',()=>{
 const straight=quiet(),diagonal=quiet();advance(straight,.2,{moveX:1});advance(diagonal,.2,{moveX:1,moveY:1});
 assert.ok(straight.player.vx>345);
 assert.ok(Math.abs(Math.hypot(diagonal.player.vx,diagonal.player.vy)-straight.player.vx)<.001);
 assert.ok(Math.abs((straight.player.x-960)-Math.hypot(diagonal.player.x-960,diagonal.player.y-650))<.001);
 advance(straight,.2);assert.ok(straight.player.vx<4);
});

test('movement and diagonal dashes cannot leave the playable room',()=>{
 for(const [moveX,moveY] of [[1,1],[-1,1],[-1,-1],[1,-1]]){
  const game=quiet();advance(game,5,i=>({moveX,moveY,dash:i%180===0}));
  assert.ok(isFree(game.player.x,game.player.y,game.player.r,[]));assert.ok(game.metrics.dashes>=3);
 }
});

test('aim is normalized, mouth firing follows it, and cooldown limits shots',()=>{
 const game=quiet();game.update(DT,{aimX:0,aimY:-9,fire:true});
 assert.equal(game.shots.length,1);assert.ok(Math.abs(game.shots[0].vx)<1e-6&&game.shots[0].vy<-780);
 advance(game,.1,{fire:true});assert.equal(game.metrics.shots,1);
 advance(game,.2,{fire:true});assert.equal(game.metrics.shots,2);assert.equal(game.player.aimY,-1);
 const upper=quiet();upper.player.y=ARENA.top+upper.player.r;upper.update(DT,{aimX:1,aimY:0,fire:true});
 assert.equal(upper.shots.length,1,'the mouth shot survives at the upper movement boundary');
});

test('charger gives a brief warning and commits to its original charge direction',()=>{
 const game=quiet();Object.assign(game.player,{x:1200,y:650,invuln:100});
 const e=stationary(game,'charger',650,650);e.phase='move';e.timer=0;game.update(DT);
 assert.equal(e.phase,'warn');assert.ok(e.timer>=.35&&e.timer<.5);
 const x=e.x;Object.assign(game.player,{x:400,y:350});advance(game,.3);assert.equal(e.phase,'warn');assert.equal(e.x,x);
 advance(game,.15);assert.equal(e.phase,'charge');assert.ok(e.x>x+25);
 advance(game,.6);assert.equal(e.phase,'recover');
});

test('spitter retreats nearby and releases three shots only after its short warning',()=>{
 const game=quiet();game.player.invuln=100;const e=stationary(game,'spitter',760,650);e.phase='move';e.timer=10;
 game.update(DT);assert.ok(e.x<760);e.timer=0;game.update(DT);assert.equal(e.phase,'warn');
 advance(game,.45);assert.equal(game.hostile.length,0);advance(game,.14);
 assert.equal(e.phase,'recover');assert.equal(game.hostile.length,3);
 assert.ok(game.hostile[0].vy<game.hostile[1].vy&&game.hostile[1].vy<game.hostile[2].vy);
});

test('enemy arrival protection and hit reactions remain distinct',()=>{
 const game=quiet(),e=game.spawnEnemy('charger',600,600,.5),hp=e.hp;
 game.hitEnemy(e,2);assert.equal(e.hp,hp);advance(game,.6);game.hitEnemy(e,2);
 assert.equal(e.hp,hp-2);assert.ok(e.hit>0);
});

test('contact and hostile spit respect invulnerability; death freezes until immediate reset',()=>{
 const game=quiet();game.player.invuln=0;stationary(game,'charger',game.player.x,game.player.y);
 game.update(DT);assert.equal(game.player.hp,5);advance(game,.5);assert.equal(game.player.hp,5);
 game.enemies=[];advance(game,1);game.hostile.push({x:game.player.x,y:game.player.y-10,vx:0,vy:0,r:12,life:2});
 game.update(DT);assert.equal(game.player.hp,4);assert.equal(game.hostile.length,0);
 game.player.invuln=0;assert.equal(game.hurt(4),true);assert.equal(game.mode,'dead');
 const time=game.time,x=game.player.x;advance(game,1,{moveX:1,fire:true});assert.equal(game.time,time);assert.equal(game.player.x,x);
 assert.equal(game.events.filter(e=>e.type==='death').length,1);game.reset(0,321);
 assert.equal(game.mode,'playing');assert.equal(game.player.hp,6);assert.equal(game.kills,0);assert.equal(game.upgrades.size,0);
 assert.equal(game.hostile.length,0);assert.equal(game.metrics.damageTaken,0);assert.equal(game.shots.length,0);
});

test('dash protects briefly, enforces a cooldown, and returns to regular movement',()=>{
 const game=quiet();game.player.invuln=0;game.update(DT,{moveX:1,dash:true});
 assert.ok(game.player.vx>1000);assert.equal(game.hurt(),false);game.update(DT,{moveX:1,dash:true});assert.equal(game.metrics.dashes,1);
 advance(game,.5,{moveX:1});assert.ok(game.player.vx<357);assert.equal(game.hurt(),true);
});

test('paused model remains unchanged until resumed',()=>{
 const game=quiet();stationary(game,'charger',1250,650);game.shoot();game.mode='paused';
 const state=JSON.stringify({player:game.player,enemies:game.enemies,shots:game.shots,time:game.time});
 advance(game,2,{moveX:1,fire:true,dash:true});assert.equal(JSON.stringify({player:game.player,enemies:game.enemies,shots:game.shots,time:game.time}),state);
 game.mode='playing';advance(game,.2,{moveX:1});assert.ok(game.player.x>960);
});

test('upgrade catalog retains the original dozen and has thirty distinct entries with ten practice pairs',()=>{
 assert.equal(UPGRADES.length,30);assert.equal(new Set(UPGRADES.map(u=>u.id)).size,30);
 for(const id of ['fork','soda','hot','rubber','seek','split','thunder','static','pepper','giant','orbit','leech'])assert.ok(UPGRADES.some(u=>u.id===id));
 assert.equal(COMBINATIONS.length,10);for(const c of COMBINATIONS)for(const id of c.ids)assert.ok(UPGRADES.some(u=>u.id===id));
 for(let trial=1;trial<=10;trial++){
  const game=quiet();game.reset(trial,55);assert.deepEqual([...game.upgrades],COMBINATIONS[trial-1].ids);
  assert.equal(game.floor.rooms.length,1);assert.equal(game.floor.bossId,null);assert.equal(game.floor.treasureId,null);
  assert.equal(game.enemies.length,18);assert.equal(game.reward,null);assert.equal(Object.keys(game.room.doors).length,0);
 }
});
