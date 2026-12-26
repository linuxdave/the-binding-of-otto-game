import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,CHARACTERS} from '../public/model.js';
import {MARKED_DAMAGE_MULTIPLIER} from '../public/upgrades.js';

function quiet(items=['static'],characterId='otto'){
 const g=new Game(9951);g.reset(0,9951,{characterId});g.room.obstacles=[];g.room.doors={};g.reward=null;g.room.reward=null;g.upgrades=new Set(items);g.player.invuln=10000;return g;
}
function enemy(g,x=1100,y=600,hp=100){
 const e=g.spawnEnemy('spitter',x,y,0);Object.assign(e,{x,y,hp,maxHp:hp,frozen:1000,kx:0,ky:0});return e;
}
const marked=g=>g.enemies.filter(e=>e.marked);
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);

test('room entry assigns exactly one crosshair before spawning enemies can take damage',()=>{
 const g=quiet();g.enterRoom(g.floor.rooms.find(r=>r.type==='combat').id);
 assert.ok(g.enemies.length>0);assert.equal(marked(g).length,1);const target=marked(g)[0];assert.ok(target.spawn>0);
 const hp=target.hp;assert.equal(g.hitEnemy(target,10),false);assert.equal(target.hp,hp);
 for(let i=0;i<120;i++)g.update(1/120);assert.equal(marked(g)[0],target);
});

test('attacking other foes or spawning reinforcements cannot move or multiply the mark',()=>{
 const g=quiet(),a=enemy(g),b=enemy(g,1300);const s=g.addShot(1200,585,0,false,4);
 g.shotHit(s,b);assert.equal(b.hp,96);assert.deepEqual(marked(g),[a]);
 const c=enemy(g,1500);g.hitEnemy(c,4);assert.equal(c.hp,96);assert.deepEqual(marked(g),[a]);
 g.kill(b);assert.deepEqual(marked(g),[a]);
});

test('all six weapons apply exactly 50 percent extra damage only to the selected foe',()=>{
 assert.equal(MARKED_DAMAGE_MULTIPLIER,1.5);
 for(const character of CHARACTERS){
  const g=quiet(['static'],character.id),a=enemy(g,1100,400),b=enemy(g,1500,760);
  const s=g.addShot(a.x-60,a.y-15,0);g.shotHit(s,a);close(100-a.hp,character.damage*1.5);
  g.shotHit(g.addShot(b.x-60,b.y-15,0),b);close(100-b.hp,character.damage);
  assert.deepEqual(marked(g),[a]);
 }
});

test('the mark transfers immediately after a kill, including multiple kills in one volley',()=>{
 const g=quiet(),a=enemy(g),b=enemy(g,1300),c=enemy(g,1500);
 g.hitEnemy(a,100);assert.equal(a.marked,false);assert.deepEqual(marked(g),[b]);
 g.hitEnemy(b,4);assert.equal(b.hp,94);g.kill(b);assert.deepEqual(marked(g),[c]);
 g.kill(c);assert.deepEqual(marked(g),[]);const d=enemy(g);assert.deepEqual(marked(g),[d]);
});

test('collecting Static Cling mid-room assigns a target immediately and removing it clears the bonus',()=>{
 const g=quiet([]),a=enemy(g),b=enemy(g,1300);g.hitEnemy(a,4);assert.equal(a.hp,96);assert.deepEqual(marked(g),[]);
 g.reward={id:'static',x:960,y:480,source:'starter'};g.room.rewardClaimed=false;
 assert.equal(g.collectReward(),true);assert.deepEqual(marked(g),[a]);
 g.upgrades.delete('static');g.hitEnemy(a,4);assert.equal(a.hp,92);assert.deepEqual(marked(g),[]);assert.equal(b.marked,false);
});

test('enhanced Thunder arcs keep their synergy without marking their secondary targets',()=>{
 const g=quiet(['static','thunder']),targets=Array.from({length:6},(_,i)=>enemy(g,650+i*160,500));
 g.shotHit(g.addShot(targets[0].x,485,0,false,4),targets[0]);
 assert.equal(g.metrics.lightningHits,5);assert.equal(targets[0].hp,94);
 for(const target of targets.slice(1))close(100-target.hp,2.6);
 assert.deepEqual(marked(g),[targets[0]]);
});

test('burn, poison and player hazards boost only the marked foe through their actual update paths',()=>{
 for(const kind of ['burn','poison','hazard']){
  const g=quiet(),a=enemy(g,1100,450),b=enemy(g,1400,730);let base;
  if(kind==='burn'){for(const e of [a,b])Object.assign(e,{burn:2,burnTime:1,burnTick:0});base=.44;}
  if(kind==='poison'){for(const e of [a,b])Object.assign(e,{venom:2,venomTime:1,venomTick:0});base=.64;}
  if(kind==='hazard'){g.hazards=[a,b].map(e=>({owner:'player',kind:'gas',x:e.x,y:e.y,r:40,damage:2,life:1,warmup:0,tick:0}));base=2;}
  g.update(1/120);close(100-a.hp,base*1.5);close(100-b.hp,base);assert.deepEqual(marked(g),[a]);
 }
});

test('Soda Stomach cascades transfer the crosshair before explosion damage',()=>{
 const g=quiet(['static','soda']),a=enemy(g,1100,500,1),b=enemy(g,1180,500,4),c=enemy(g,1260,500,4);
 g.hitEnemy(a,1);assert.ok(a.killed&&b.killed&&c.killed);assert.equal(g.kills,3);assert.equal(g.metrics.bursts,3);assert.deepEqual(marked(g),[]);
});

test('room revisits, boss adds and a new world each retain one local live target',()=>{
 const g=quiet(),room=g.floor.rooms.find(r=>r.type==='combat');g.enterRoom(room.id);const original=marked(g)[0];
 g.enterRoom(g.floor.treasureId);assert.deepEqual(marked(g),[]);g.enterRoom(room.id);assert.deepEqual(marked(g),[original]);
 g.enterRoom(g.floor.bossId);const boss=g.enemies[0];assert.deepEqual(marked(g),[boss]);const add=enemy(g,600,700);assert.deepEqual(marked(g),[boss]);
 boss.spawn=0;g.bossBoost=true;const hp=boss.hp;g.hitEnemy(boss,4);close(hp-boss.hp,4*1.15*1.5);assert.deepEqual(marked(g),[boss]);
 g.kill(boss);assert.deepEqual(marked(g),[add]);g.createWorld(1,9952);g.enterRoom(g.floor.startId);assert.deepEqual(marked(g),[]);
 g.enterRoom(g.floor.rooms.find(r=>r.type==='combat').id);assert.equal(marked(g).length,1);assert.ok(!marked(g).includes(original));
});
