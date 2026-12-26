import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,SHOP_ITEMS} from '../public/model.js';
import {prepareWorldEconomy} from '../public/economy.js';
import {isFree} from '../public/floor.js';

const DT=1/60;
function crates(g){return g.floor.rooms.flatMap(room=>room.obstacles.filter(o=>o.type==='breakable').map(crate=>({room,crate})));}
function enterWorld(g,world=1){g.createWorld(world,71111+world);g.enterRoom(g.floor.startId);g.player.invuln=1000;return g;}
function atMachine(g){assert.ok(g.machine);Object.assign(g.player,{x:g.machine.x,y:g.machine.y+80,vx:0,vy:0});return g;}
function clear(g){for(const e of [...g.enemies]){e.spawn=0;g.hitEnemy(e,100000);}g.update(DT);}
function stationary(g,type='charger',x=1250,y=580){const e=g.spawnEnemy(type,x,y,0);Object.assign(e,{phase:'recover',timer:100});return e;}

test('every seeded world hides one-to-three coins in a fixed twenty-percent subset of crates',()=>{
 for(let world=0;world<3;world++)for(let seed=1;seed<=80;seed++){
  const a=new Game(seed*7919),b=new Game(seed*7919);if(world){a.createWorld(world,seed*15427);b.createWorld(world,seed*15427);}
  const all=crates(a),filled=all.filter(({crate})=>crate.coinValue>0);
  assert.equal(filled.length,Math.max(1,Math.round(all.length*.2)));assert.ok(filled.every(({crate})=>crate.coinValue>=1&&crate.coinValue<=3));
  const signature=g=>crates(g).map(({crate})=>[crate.id,crate.coinValue]);assert.deepEqual(signature(a),signature(b));
  const before=signature(a),randomBefore=a.seed;for(let i=0;i<20;i++)a.random();prepareWorldEconomy(a);assert.deepEqual(signature(a),before);assert.notEqual(a.seed,randomBefore);
  assert.equal(a.pickups.filter(item=>item.type==='coin').length,0);assert.equal(a.coins,0);
 }
});

test('coins appear only after a stash crate breaks, stay on safe dry floor, and cannot be farmed on revisits',()=>{
 const g=new Game(47171),{room,crate}=crates(g).find(({crate})=>crate.coinValue>0),amount=crate.coinValue;g.enterRoom(room.id);g.player.invuln=1000;
 g.damageObstacle(crate,2);assert.equal(g.pickups.filter(item=>item.type==='coin').length,0);g.damageObstacle(crate,2);
 const coin=g.pickups.find(item=>item.type==='coin');assert.ok(coin);assert.equal(coin.value,amount);assert.equal(crate.coinsReleased,true);assert.ok(isFree(coin.x,coin.y,25,g.obstacles));assert.equal(g.coins,0);
 g.damageObstacle(crate,100);assert.equal(g.pickups.filter(item=>item.type==='coin').length,1);
 const other=g.floor.rooms.find(r=>r.id!==room.id);g.enterRoom(other.id);g.enterRoom(room.id);assert.ok(g.pickups.includes(coin));
 clear(g);assert.ok(g.pickups.includes(coin),'clearing preserves existing coins');Object.assign(g.player,{x:coin.x,y:coin.y,vx:0,vy:0});const hp=g.player.hp;g.update(DT);
 assert.equal(g.coins,amount);assert.equal(g.player.hp,hp,'coins collect at full health and do not heal');assert.equal(g.metrics.coinsCollected,amount);assert.equal(g.events.filter(e=>e.type==='coin').length,1);
 g.enterRoom(other.id);g.enterRoom(room.id);g.damageObstacle(crate,100);g.update(DT);assert.equal(g.coins,amount);assert.equal(g.pickups.filter(item=>item.type==='coin').length,0);
});

test('empty crates and room clears add no coins, while a real acid shot releases a hidden stash',()=>{
 const g=new Game(7357),{room,crate}=crates(g).find(({crate})=>crate.coinValue===0);g.enterRoom(room.id);g.player.invuln=10000;
 g.damageObstacle(crate,100);assert.equal(g.pickups.filter(p=>p.type==='coin').length,0);clear(g);assert.equal(g.coins,0);assert.equal(g.pickups.filter(p=>p.type==='coin').length,0);
 g.room.obstacles=[{type:'breakable',id:'shot-fixture',x:1000,y:500,w:58,h:58,hp:4,broken:false,coinValue:2,coinsReleased:false}];g.pickups=[];g.room.pickups=g.pickups;Object.assign(g.player,{x:760,y:580,vx:0,vy:0});
 for(let volley=0;volley<2;volley++){g.addShot(965,530,0);for(let frame=0;frame<5;frame++)g.update(DT);}
 assert.equal(g.obstacles[0].broken,true);assert.equal(g.pickups.filter(p=>p.type==='coin').length,1);assert.equal(g.pickups.find(p=>p.type==='coin').value,2);
});

test('coin collection leaves hearts on the floor at full health and terminal states collect neither',()=>{
 const g=new Game(83);g.room.obstacles=[];g.pickups=[{type:'coin',x:g.player.x,y:g.player.y,value:3},{type:'heart',x:g.player.x,y:g.player.y}];g.update(DT);
 assert.equal(g.coins,3);assert.equal(g.pickups.length,1);assert.equal(g.pickups[0].type,'heart');g.player.hp=4;g.update(DT);assert.equal(g.player.hp,5);assert.equal(g.pickups.length,0);
 g.pickups=[{type:'coin',x:g.player.x,y:g.player.y,value:3}];g.mode='dead';g.update(DT);assert.equal(g.coins,3);assert.equal(g.pickups.length,1);
});

test('machines exist only in Desert and Tucson starting rooms, preserve the Cave starter, and require proximity',()=>{
 const g=new Game(91),starter=g.reward;assert.equal(starter.source,'starter');assert.equal(g.machine,null);assert.equal(g.nearMachine(),false);g.coins=100;
 assert.equal(g.buySnack('shield').ok,false);assert.equal(g.reward,starter);
 for(let world=1;world<=2;world++){
  enterWorld(g,world);const machine=g.machine;assert.ok(machine);assert.equal(machine.worldIndex,world);assert.ok(isFree(machine.x,machine.y,machine.r,g.obstacles));assert.equal(g.nearMachine(),false);
  assert.equal(g.buySnack('shield').ok,false);atMachine(g);assert.equal(g.nearMachine(),true);assert.equal(g.snackStatus('shield').ok,true);
  const start=g.room;g.enterRoom(g.floor.rooms.find(r=>r.type==='combat').id);assert.equal(g.machine,null);assert.equal(g.buySnack('shield').ok,false);g.enterRoom(start.id);assert.equal(g.machine,machine);
 }
});

test('purchases use exact prices, reject unavailable items atomically, and leave the permanent upgrade roster alone',()=>{
 assert.deepEqual(SHOP_ITEMS.map(({id,price})=>[id,price]),[['heal',4],['shield',6],['boost',8]]);
 const g=atMachine(enterWorld(new Game(337))),owned=[...g.upgrades];g.coins=20;
 assert.equal(g.buySnack('heal').ok,false);assert.equal(g.coins,20);g.player.hp=2;assert.equal(g.buySnack('heal').ok,true);assert.equal(g.player.hp,4);assert.equal(g.coins,16);
 assert.equal(g.buySnack('shield').ok,true);assert.equal(g.shieldCharges,1);assert.equal(g.coins,10);assert.equal(g.buySnack('shield').ok,false);assert.equal(g.coins,10);
 assert.equal(g.buySnack('boost').ok,true);assert.equal(g.bossBoost,true);assert.equal(g.coins,2);assert.equal(g.buySnack('boost').ok,false);assert.equal(g.coins,2);
 const hp=g.player.hp;assert.equal(g.buySnack('heal').ok,false);assert.equal(g.player.hp,hp);assert.equal(g.coins,2);assert.equal(g.buySnack('missing').ok,false);
 assert.deepEqual([...g.upgrades],owned);assert.equal(g.metrics.coinsSpent,18);assert.equal(g.metrics.snacksBought,3);assert.equal(g.events.filter(e=>e.type==='purchase').length,3);
 g.coins=50;g.mode='paused';assert.equal(g.buySnack('heal').ok,false);assert.equal(g.coins,50);g.mode='dead';assert.equal(g.buySnack('heal').ok,false);g.mode='won';assert.equal(g.buySnack('heal').ok,false);
});

test('one shield blocks one real hit, consumes the projectile, and preserves later damage behavior',()=>{
 const g=atMachine(enterWorld(new Game(53)));g.coins=20;g.buySnack('shield');g.room.obstacles=[];g.player.invuln=0;g.events=[];
 g.hostile.push({x:g.player.x,y:g.player.y-10,vx:0,vy:0,r:10,life:2});g.update(DT);
 assert.equal(g.shieldCharges,0);assert.equal(g.player.hp,6);assert.equal(g.metrics.damageTaken,0);assert.equal(g.hostile.length,0);assert.ok(g.player.invuln>=1);
 assert.equal(g.events.filter(e=>e.type==='shield').length,1);assert.equal(g.events.some(e=>e.type==='hurt'||e.type==='death'),false);assert.equal(g.metrics.shieldBlocks,1);
 assert.equal(g.hurt(),false);g.player.invuln=0;assert.equal(g.hurt(),true);assert.equal(g.player.hp,5);assert.equal(g.metrics.damageTaken,1);
 assert.equal(g.buySnack('shield').ok,true);assert.equal(g.shieldCharges,1);g.player.dashTime=.1;g.player.invuln=0;assert.equal(g.hurt(),false);assert.equal(g.shieldCharges,1,'dodged hits do not waste the shield');
});

test('Boss Sauce boosts only this world boss by fifteen percent, cannot stack, and expires on defeat or world change',()=>{
 const g=atMachine(enterWorld(new Game(91)));g.coins=100;assert.equal(g.buySnack('boost').ok,true);
 const start=g.room;g.enterRoom(g.floor.rooms.find(r=>r.type==='combat').id);const regular=stationary(g);regular.hp=100;g.hitEnemy(regular,10);assert.equal(regular.hp,90);
 g.enterRoom(g.floor.bossId);const boss=g.enemies[0];boss.spawn=0;const hp=boss.hp;g.hitEnemy(boss,10);assert.ok(Math.abs(boss.hp-(hp-11.5))<1e-8);
 g.enterRoom(start.id);atMachine(g);assert.equal(g.buySnack('boost').ok,false);assert.equal(g.coins,92);g.enterRoom(g.floor.bossId);g.hitEnemy(boss,100000);assert.equal(g.bossBoost,false);
 g.enterRoom(start.id);atMachine(g);assert.equal(g.buySnack('boost').ok,false);assert.equal(g.coins,92);
 enterWorld(g,2);atMachine(g);assert.equal(g.buySnack('boost').ok,true);assert.equal(g.bossBoost,true);g.createWorld(2,99999);assert.equal(g.bossBoost,false);
});

test('currency and an unused shield survive actual world transitions, while a new run or practice resets all economy state',()=>{
 const g=new Game(611);g.player.invuln=100000;g.coins=17;g.enterRoom(g.floor.bossId);clear(g);Object.assign(g.player,{x:g.reward.x,y:g.reward.y,vx:0,vy:0});g.update(DT);Object.assign(g.player,g.exit);g.update(DT);
 assert.equal(g.worldIndex,1);assert.equal(g.coins,17);assert.ok(g.machine);atMachine(g);g.buySnack('shield');assert.equal(g.coins,11);
 g.enterRoom(g.floor.bossId);clear(g);Object.assign(g.player,{x:g.reward.x,y:g.reward.y,vx:0,vy:0});g.update(DT);Object.assign(g.player,g.exit);g.update(DT);assert.equal(g.worldIndex,2);assert.equal(g.coins,11);assert.equal(g.shieldCharges,1);
 g.reset(0,611);assert.equal(g.coins,0);assert.equal(g.shieldCharges,0);assert.equal(g.bossBoost,false);assert.equal(g.machine,null);assert.equal(g.reward.source,'starter');
 for(let trial=1;trial<=10;trial++){
  g.reset(trial,611);assert.equal(g.coins,0);assert.equal(g.machine,null);assert.equal(g.shieldCharges,0);assert.equal(g.bossBoost,false);
  for(const crate of g.obstacles.filter(o=>o.type==='breakable'))g.damageObstacle(crate,1000);
  assert.equal(g.pickups.filter(item=>item.type==='coin').length,0);assert.equal(g.buySnack('shield').ok,false);
 }
});
