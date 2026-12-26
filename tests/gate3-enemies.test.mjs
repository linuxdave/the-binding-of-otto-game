import test from 'node:test';
import assert from 'node:assert/strict';
import {ENEMIES,spawnDefinition,encounterTypes,updateEnemyAI} from '../public/enemies.js';
import {WORLDS} from '../public/worlds.js';
import {generateFloor,isFree,safePosition,movementObstacles} from '../public/floor.js';

const DT=1/60;
function fixture(worldIndex=0,obstacles=[]){
 let seed=7919;
 const game={worldIndex,world:WORLDS[worldIndex],room:{type:'combat',depth:4},obstacles,time:0,hostile:[],hazards:[],enemies:[],events:[],fired:[],damage:0,shake:0,
  player:{x:1100,y:585,r:23,vx:0,vy:0},random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;},
  emit(type,data={}){this.events.push({type,time:this.time,...data});},burst(){},hurt(){this.damage++;},
  shootHostile(e,angle,speed,options={}){const shot={x:e.x,y:e.y,angle,speed,time:this.time,...options};this.hostile.push(shot);this.fired.push(shot);},
 };
 return game;
}
function creature(game,type,bossKind){
 const definition=spawnDefinition(type,game.worldIndex,bossKind);
 const e={...definition,type,id:game.enemies.length+1,x:750,y:585,maxHp:definition.hp,phase:'move',timer:0,dx:0,dy:0,attackCount:0,navCD:0,kx:0,ky:0,wobble:0};
 Object.assign(e,safePosition(e.x,e.y,e.r,movementObstacles(game.obstacles,e)));game.enemies.push(e);return e;
}
function tick(game,e,seconds,visit=()=>{}){
 for(let i=0;i<Math.round(seconds/DT);i++){
  game.time+=DT;updateEnemyAI(game,e,DT);visit(e);
  for(const h of game.hazards){h.life-=DT;h.warmup-=DT;}game.hazards=game.hazards.filter(h=>h.life>0);
 }
}
function warn(game,e){updateEnemyAI(game,e,DT);assert.equal(e.phase,'warn');return e.timer;}
function launch(game,e){const duration=warn(game,e);tick(game,e,duration+DT);return duration;}

// Assertions check the observable differences between attacks, rather than
// duplicating the AI state transitions in a second implementation.
test('three worlds have four distinct enemies each, with 12 unique identities and attack roles',()=>{
 assert.equal(Object.keys(ENEMIES).length,12);assert.equal(new Set(Object.values(ENEMIES).map(e=>e.attack)).size,12);
 assert.equal(new Set(Object.values(ENEMIES).map(e=>e.name)).size,12);
 assert.deepEqual(new Set(WORLDS.flatMap(w=>w.enemies)),new Set(Object.keys(ENEMIES)));
 for(const [worldIndex,world] of WORLDS.entries())for(const type of world.enemies){const e=spawnDefinition(type,worldIndex);assert.ok(e.r>=24&&e.r<=35);assert.ok(e.hp>=7&&e.hp<=24);assert.ok(e.description.length>20);}
 assert.ok(spawnDefinition('charger',2).hp>spawnDefinition('charger',0).hp);
 assert.deepEqual(['cactus','devil','traffic'].map(kind=>spawnDefinition('boss',0,kind).hp),[230,450,720]);
});

test('encounters vary from one to fifteen enemies, mix the world roster, and cap stationary enemies',()=>{
 for(let worldIndex=0;worldIndex<3;worldIndex++){
  const g=fixture(worldIndex),compositions=new Set();
  for(let sample=0;sample<100;sample++){
   g.room.depth=1+sample%9;const types=encounterTypes(g);assert.ok(types.length>=1&&types.length<=15);assert.equal(new Set(types).size,Math.min(types.length,4));
   assert.ok(types.every(type=>g.world.enemies.includes(type)));assert.ok(types.filter(t=>t==='thorn'||t==='turret').length<=2);
   compositions.add([...types].sort().join(','));
  }
  assert.ok(compositions.size>=8);
  g.comboTrial=1;assert.equal(encounterTypes(g).length,18);g.room.type='boss';assert.deepEqual(encounterTypes(g),['boss']);
 }
});

test('every regular enemy gives a brief body windup before its first active attack',()=>{
 for(const type of Object.keys(ENEMIES)){
  const g=fixture(ENEMIES[type].world),e=creature(g,type),duration=warn(g,e);
  assert.ok(duration>=.3&&duration<=.62,`${type} windup`);assert.equal(g.fired.length,0);
  tick(g,e,.2);assert.equal(e.phase,'warn',`${type} does not attack immediately`);assert.equal(g.fired.length,0);
 }
});

test('cave roles deliver a straight rush, fan, curved swoop, and temporary damaging slime',()=>{
 const charge=fixture(),charger=creature(charge,'charger');launch(charge,charger);const start={x:charger.x,y:charger.y};tick(charge,charger,.2);
 assert.ok(charger.x-start.x>120);assert.ok(Math.abs(charger.y-start.y)<1);assert.equal(charge.fired.length,0);
 const spit=fixture(),spitter=creature(spit,'spitter');launch(spit,spitter);assert.equal(spit.fired.length,3);assert.ok(spit.fired[0].angle<spit.fired[1].angle&&spit.fired[1].angle<spit.fired[2].angle);
 const batGame=fixture(),bat=creature(batGame,'bat');launch(batGame,bat);const y=bat.y;tick(batGame,bat,.35);assert.ok(Math.abs(bat.y-y)>25);assert.equal(batGame.fired.length,0);
 const slime=fixture(),ooze=creature(slime,'ooze');launch(slime,ooze);assert.equal(slime.fired.length,3);assert.equal(slime.hazards.length,1);
 assert.equal(slime.hazards[0].owner,'enemy');assert.equal(slime.hazards[0].kind,'slime');assert.ok(slime.hazards[0].warmup>0);assert.ok(slime.hazards[0].life<=3.2);
});

test('desert roles double rush, stagger accurate stings, fire a ring, and burrow through dry routes',()=>{
 const scarabGame=fixture(1),scarab=creature(scarabGame,'scarab');launch(scarabGame,scarab);tick(scarabGame,scarab,.7);
 assert.equal(scarabGame.events.filter(e=>e.type==='warning'&&e.attack==='pincer').length,2);assert.equal(scarab.phase,'charge');assert.equal(scarab.dashesLeft,1);
 const stingGame=fixture(1),scorpion=creature(stingGame,'scorpion');launch(stingGame,scorpion);tick(stingGame,scorpion,.6);
 assert.equal(stingGame.fired.length,3);assert.ok(stingGame.fired[1].time-stingGame.fired[0].time>=.2);assert.ok(stingGame.fired.every(s=>s.speed===455&&s.r===8));
 const thornGame=fixture(1),thorn=creature(thornGame,'thorn');launch(thornGame,thorn);assert.equal(thornGame.fired.length,8);assert.ok(Math.abs(thornGame.fired.reduce((n,s)=>n+Math.cos(s.angle),0))<1e-6);
 const digGame=fixture(1),digger=creature(digGame,'burrower');launch(digGame,digger);assert.equal(digger.phase,'burrow');const start=digger.x;tick(digGame,digger,.9);
 assert.ok(digger.x>start+200);assert.equal(digGame.fired.length,6);assert.equal(digger.burrowDepth,0);
});

test('city roles lead a pounce, steer parcels, shoot during a skating pass, and sweep five directions',()=>{
 const ratGame=fixture(2),rat=creature(ratGame,'rat');ratGame.player.vy=250;warn(ratGame,rat);assert.ok(rat.dy>.1,'rat leads motion rather than aiming only at current position');assert.equal(rat.attack,'pounce');
 const droneGame=fixture(2),drone=creature(droneGame,'drone');launch(droneGame,drone);tick(droneGame,drone,.65);
 assert.equal(droneGame.fired.length,3);assert.ok(droneGame.fired.every(s=>s.turnRate===.5&&s.life===3.2));
 const skateGame=fixture(2),skater=creature(skateGame,'skater');launch(skateGame,skater);const start={x:skater.x,y:skater.y};tick(skateGame,skater,.7);
 assert.ok(Math.abs(skater.y-start.y)>250);assert.ok(skateGame.fired.length>=3);assert.ok(Math.abs(skater.y-start.y)>Math.abs(skater.x-start.x)*2);
 const turretGame=fixture(2),turret=creature(turretGame,'turret');launch(turretGame,turret);tick(turretGame,turret,.7);
 assert.equal(turretGame.fired.length,5);assert.ok(turretGame.fired.every((s,i,a)=>i===0||s.angle>a[i-1].angle));assert.ok(turretGame.fired[4].time-turretGame.fired[0].time>.4);
});

test('three bosses have different cycles and increasingly urgent health phases without health resets',()=>{
 const expected={cactus:['charge','fan','ring'],devil:['spiral','twister','dust'],traffic:['red','green','junction']};
 for(const kind of Object.keys(expected)){
  const g=fixture(),e=creature(g,'boss',kind),attacks=[];
  for(let i=0;i<3;i++){e.phase='move';e.timer=0;warn(g,e);attacks.push(e.attack);}
  assert.deepEqual(attacks,expected[kind]);assert.equal(e.bossStage,1);const slow=e.warningDuration;
  e.hp=e.maxHp*.45;e.phase='move';e.timer=0;warn(g,e);assert.equal(e.bossStage,2);assert.ok(e.warningDuration<slow);assert.equal(e.hp,e.maxHp*.45);
  e.hp=e.maxHp*.25;e.phase='move';e.timer=0;warn(g,e);assert.equal(e.bossStage,kind==='cactus'?2:3);assert.ok(e.warningDuration>=.4);
 }
 const cactus=fixture(),king=creature(cactus,'boss','cactus');king.attackCount=1;launch(cactus,king);assert.equal(cactus.fired.length,5);
 cactus.hostile=[];cactus.fired=[];king.attackCount=2;king.phase='move';king.timer=0;launch(cactus,king);assert.equal(cactus.fired.length,14);
 const dust=fixture(1),devil=creature(dust,'boss','devil');launch(dust,devil);tick(dust,devil,1);assert.equal(dust.fired.length,24);assert.ok(new Set(dust.fired.map(s=>s.time)).size===3);
 const city=fixture(2),traffic=creature(city,'boss','traffic');traffic.attackCount=2;launch(city,traffic);tick(city,traffic,.7);assert.equal(city.fired.length,16);
});

test('ranged enemies route around blocked sightlines and ground melee cannot charge across water',()=>{
 const rock={type:'rock',x:890,y:400,w:95,h:360,broken:false};
 for(const type of ['spitter','thorn','turret','scorpion','drone']){
  const g=fixture(ENEMIES[type].world,[rock]),e=creature(g,type),start={x:e.x,y:e.y};tick(g,e,1.5);
  assert.ok(Math.hypot(e.x-start.x,e.y-start.y)>35,`${type} pursues a clear line of fire`);assert.ok(isFree(e.x,e.y,e.r,g.obstacles));
 }
 for(const type of ['charger','scarab','rat']){
  const g=fixture(ENEMIES[type].world,[{...rock,type:'water'}]),e=creature(g,type);updateEnemyAI(g,e,DT);assert.equal(e.phase,'move');assert.equal(g.events.length,0);
 }
});

test('every enemy and all bosses respect live geometry during navigation, attacks, and knockback',()=>{
 for(let worldIndex=0;worldIndex<3;worldIndex++){
  const floor=generateFloor(4177+worldIndex,worldIndex),rooms=floor.rooms.filter(r=>r.type==='combat').slice(0,5);
  for(const room of rooms)for(const type of [...WORLDS[worldIndex].enemies,'boss']){
   const g=fixture(worldIndex,room.obstacles),e=creature(g,type,WORLDS[worldIndex].boss);Object.assign(g.player,safePosition(1410,770,23,g.obstacles));
   let frame=0;tick(g,e,5,()=>{
    if(frame++%70===0){e.kx+=220;e.ky-=130;}
    assert.ok(isFree(e.x,e.y,e.r,movementObstacles(g.obstacles,e)),`${worldIndex} ${room.pattern} ${type}`);
    for(const h of g.hazards)assert.ok(isFree(h.x,h.y,h.r,g.obstacles),'hazard cannot extend through cover or water');
   });
  }
 }
});

test('bosses and slime cannot exceed projectile or hazard budgets and never create endless summons',()=>{
 const g=fixture(2);for(let i=0;i<45;i++){const e=creature(g,'ooze');e.x=450+i%9*115;e.y=375+Math.floor(i/9)*85;}
 for(const kind of ['cactus','devil','traffic']){const e=creature(g,'boss',kind);e.hp=e.maxHp*.25;}
 for(let frame=0;frame<1200;frame++){
  g.time+=DT;for(const e of g.enemies)updateEnemyAI(g,e,DT);
  assert.ok(g.hostile.length<=160);assert.ok(g.hazards.length<=32);assert.equal(g.enemies.length,48);
 }
 assert.equal(g.hostile.length,160);assert.ok(g.hazards.length>0);
});
