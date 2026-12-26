import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,ARENA,PROJECTILE_TOP,UPGRADES,COMBINATIONS} from '../public/model.js';
import {CHARACTERS,getCharacter} from '../public/characters.js';
import {onCollect} from '../public/upgrades.js';
import {isFree} from '../public/floor.js';

const DT=1/120;
const ids=CHARACTERS.map(c=>c.id);
function quiet(characterId='otto',items=[]){
 const g=new Game(451);g.reset(0,451,{characterId});g.room.obstacles=[];g.room.doors={};g.room.cleared=true;g.reward=null;g.player.invuln=10000;g.player.fireCD=0;g.upgrades=new Set(items);
 for(const id of items)onCollect(g,id);return g;
}
function enemy(g,x=1085,y=629,hp=1000){const e=g.spawnEnemy('charger',x,y,0);Object.assign(e,{x,y,hp,maxHp:hp,phase:'recover',timer:1000,kx:0,ky:0});return e;}
function step(g,seconds,input={}){for(let i=0;i<Math.round(seconds/DT);i++)g.update(DT,input);}
function strike(g,e){g.shoot();const s=g.shots.findLast(s=>!s.fragment);s.x=e.x;s.y=e.y-15;g.shotHit(s,e);return s;}

test('six character choices preserve Otto, copy cosmetics, and never change the seeded floor/item pool',()=>{
 assert.deepEqual(ids,['otto','idaho','dax','kieran','roland','billy']);assert.equal(new Set(CHARACTERS.map(c=>c.weapon)).size,6);
 const otto=quiet();assert.equal(otto.player.hp,6);assert.equal(otto.character.speed,355);otto.shoot();assert.equal(otto.shots[0].damage,2);assert.equal(otto.shots[0].vx,790);assert.equal(otto.player.fireCD,.235);
 for(const character of CHARACTERS){
  const cosmetics={hat:'crown',outfit:'fiesta',trail:'confetti'},g=new Game(451);g.reset(0,451,{characterId:character.id,cosmetics});
  assert.equal(g.character,getCharacter(character.id));assert.equal(g.player.characterId,character.id);assert.equal(g.player.hp,character.hp);assert.equal(g.player.r,23);assert.deepEqual(g.player.cosmetics,cosmetics);assert.notEqual(g.player.cosmetics,cosmetics);
  assert.equal(g.starterId,otto.starterId);assert.equal(g.floor.bossKind,otto.floor.bossKind);assert.deepEqual(g.floor.rooms.map(r=>[r.id,r.rewardId]),otto.floor.rooms.map(r=>[r.id,r.rewardId]));
  step(g,.3,{moveX:1});assert.ok(Math.abs(g.player.vx-character.speed)<1);
  g.createWorld(1,123);assert.equal(g.characterId,character.id);assert.equal(g.player.hp,character.hp);
 }
 const fallback=quiet('unknown');assert.equal(fallback.characterId,'otto');fallback.reset(0,451,{cosmetics:{hat:'not-real',outfit:7,trail:'confetti'}});assert.deepEqual(fallback.player.cosmetics,{hat:'default',outfit:'default',trail:'confetti'});
});

test('every practice pair forces uncustomized Otto and resets character effects and bonuses',()=>{
 const g=quiet('billy',['balloon']);g.weaponEffects.push({life:1});g.presentation={kind:'boss-defeat'};
 for(let trial=1;trial<=COMBINATIONS.length;trial++){
  g.reset(trial,991,{characterId:'dax',cosmetics:{hat:'crown',outfit:'fiesta',trail:'confetti'}});
  assert.equal(g.characterId,'otto');assert.equal(g.player.maxHp,6);assert.deepEqual([...g.upgrades],COMBINATIONS[trial-1].ids);assert.deepEqual(g.player.cosmetics,{hat:'default',outfit:'default',trail:'none'});assert.equal(g.weaponEffects.length,0);assert.equal(g.presentation,null);
 }
 g.reset(0,991);assert.equal(g.characterId,'otto');assert.equal(g.upgrades.size,0);
});

test('all four real open passages let both sides fly beyond the room with no splat or ricochet',()=>{
 for(const hostile of [false,true])for(const [direction,x,y,angle] of [['W',181,585,Math.PI],['E',1739,585,0],['N',960,216,-Math.PI/2],['S',960,924,Math.PI/2]]){
  const g=quiet('billy',['rubber']);g.room.doors[direction]='neighbor';
  const s=hostile?{x,y,vx:Math.cos(angle)*790,vy:Math.sin(angle)*790,r:11,life:4}:g.addShot(x,y,angle);
  g.updateShot(s,.05,hostile);assert.equal(s.escapedRoom,direction);assert.equal(s.dead||false,false);assert.equal(g.splats.length,0);assert.equal(g.metrics.ricochets,0);
  const before={x:s.x,y:s.y};g.updateShot(s,.05,hostile);assert.ok(Math.hypot(s.x-before.x,s.y-before.y)>30);assert.equal(g.splats.length,0);
  for(let i=0;i<100&&!s.dead;i++)g.updateShot(s,.05,hostile);assert.equal(s.dead,true);assert.equal(g.splats.length,0);
 }
});

test('sealed, absent, narrow-edge and boss-presentation passages still block shots',()=>{
 for(const hostile of [false,true])for(const state of ['sealed','absent','edge','presentation','same-step']){
  const g=quiet();g.room.doors={E:'neighbor'};if(state==='sealed')g.room.cleared=false;if(state==='absent')g.room.doors={};if(state==='presentation')g.presentation={kind:'boss-defeat'};if(state==='same-step')g.bossDefeatedThisStep=true;
  const x=1739,y=state==='edge'?643:585,s=hostile?{x,y,vx:790,vy:0,r:11,life:4}:g.addShot(x,y,0);
  g.updateShot(s,.05,hostile);assert.equal(s.dead,true,state);assert.equal(g.splats.length,1,state);assert.equal(s.escapedRoom,undefined);
 }
 const g=quiet();g.room.doors={E:'neighbor'};const diagonal=g.addShot(1720,530,Math.PI/4);g.updateShot(diagonal,.1);assert.equal(diagonal.escapedRoom,'E','uses crossing position inside the opening, not the later endpoint');
 const miss=g.addShot(1720,505,Math.PI/4);g.updateShot(miss,.1);assert.equal(miss.dead,true,'cannot enter a doorway only after crossing solid wall');
 const hold=quiet();hold.room.doors={N:'neighbor'};hold.presentation={kind:'boss-defeat'};hold.presentation=null;const open=hold.addShot(960,PROJECTILE_TOP+1,-Math.PI/2);hold.updateShot(open,.03);assert.equal(open.escapedRoom,'N');
});

test('OTTO-BOT bolts arc once to a nearby foe without crossing stone or creating recursive chains',()=>{
 const g=quiet('idaho'),a=enemy(g),b=enemy(g,1200,640),c=enemy(g,1300,640);strike(g,a);
 assert.ok(b.hp<1000);assert.equal(c.hp,1000);assert.equal(g.metrics.electricArcs,1);assert.equal(g.lightnings.length,1);
 const wall=quiet('idaho'),first=enemy(wall),behind=enemy(wall,1200,640);wall.room.obstacles=[{type:'rock',x:1130,y:540,w:30,h:170}];strike(wall,first);assert.equal(behind.hp,1000);
 const shot=g.addShot(960,500,0);assert.ok(shot.life*shot.vx<600,'electric weapon has a distinct shorter reach');
});

test('Dax sweeps cut through nearby groups, end at short range, and respect cover',()=>{
 const g=quiet('dax');const a=enemy(g,1060,635),b=enemy(g,1150,635),far=enemy(g,1390,635);g.shoot();step(g,.35);
 assert.ok(a.hp<1000);assert.ok(b.hp<1000);assert.equal(far.hp,1000);assert.equal(g.shots.length,0);assert.ok(g.metrics.hits>=2);
 const wall=quiet('dax');wall.room.obstacles=[{type:'rock',x:1030,y:530,w:45,h:190}];const behind=enemy(wall,1130,635);wall.shoot();step(wall,.35);assert.equal(behind.hp,1000);assert.ok(wall.splats.length);
 const ghost=quiet('dax',['ghost']);ghost.room.obstacles=wall.room.obstacles;const target=enemy(ghost,1130,635);ghost.shoot();step(ghost,.35);assert.ok(target.hp<1000);
});

test('Ciaran guides wand spells and every third volley bursts on impact without recursive explosions',()=>{
 const g=quiet('kieran');enemy(g,1150,680);g.shoot();const guided=g.shots[0];g.updateShot(guided,.05);assert.ok(guided.vy>0);
 const a=enemy(g,1220,600),b=enemy(g,1260,635);g.shoot();g.shoot();const shot=g.shots.findLast(s=>!s.fragment);assert.equal(shot.arcaneBurst,true);shot.x=a.x;shot.y=a.y-15;g.shotHit(shot,a);assert.ok(b.hp<1000);assert.equal(g.metrics.magicBursts,1);
 g.shotHit(shot,a);assert.equal(g.metrics.magicBursts,1);assert.ok(g.weaponEffects.some(e=>e.kind==='magic-burst'));
});

test('Roland throws the same precise piercing dagger at close and long range without pulling',()=>{
 const g=quiet('roland'),near=enemy(g,1065,635),far=enemy(g,1450,635),third=enemy(g,1590,635);g.shoot();const shot=g.shots[0];
 assert.equal(shot.weaponId,'dagger');assert.equal(shot.attackKind,'dagger');assert.equal(shot.r,9);assert.equal(shot.vx,940);assert.equal(shot.life,1.2);assert.equal(shot.damage,2.6);assert.equal(g.player.fireCD,.27);
 const beforeX=near.x;g.shotHit(shot,near);assert.equal(near.x,beforeX,'impact does not pull');near.hp=1000;shot.hitIds.clear();step(g,.8);
 assert.ok(near.hp<1000);assert.ok(far.hp<1000);assert.equal(third.hp,1000);assert.equal(g.metrics.hookPulls||0,0);assert.ok(!g.weaponEffects.some(f=>f.kind==='tether'||f.kind==='swing'));
 const ranged=quiet('roland');enemy(ranged,1400,635);ranged.shoot();assert.equal(ranged.shots[0].damage,shot.damage);assert.equal(ranged.shots[0].life,1.2);
 const water=quiet('roland');water.room.obstacles=[{type:'water',x:1110,y:550,w:70,h:200}];const target=enemy(water,1310,635);water.shoot();step(water,.5);assert.ok(target.hp<1000);
 const wall=quiet('roland'),behind=enemy(wall,1280,650);wall.room.obstacles=[{type:'rock',x:1130,y:540,w:40,h:200}];const blocked=wall.addShot(1080,635,0);wall.updateShot(blocked,.2);assert.equal(behind.hp,1000);
});

test("Billy's Turtle fires ranged shells with one native bounce and Rubber Gut adds two more",()=>{
 const g=quiet('billy'),e=enemy(g,1390,635);g.shoot();step(g,.7);assert.ok(e.hp<1000,'pet turtle really has a ranged attack');
 const shot=g.addShot(ARENA.right-1,500,0);g.updateShot(shot,.02);assert.ok(shot.vx<0);assert.equal(shot.bounces,0);assert.equal(shot.dead,false);
 const rubber=quiet('billy',['rubber']);rubber.shoot();assert.equal(rubber.shots[0].bounces,3);assert.equal(rubber.shots[0].pierces,1);
});

test('every weapon shares extra streams, attack speed, size, piercing, echoes and charged meteor hooks',()=>{
 for(const id of ids){
  const base=quiet(id);base.shoot();const original=base.shots[0];
  const streams=quiet(id,['fork','backfire','hot','giant','needle','rubber']);streams.shoot();assert.equal(streams.shots.length,6,id);assert.ok(streams.player.fireCD<base.player.fireCD);assert.ok(streams.shots[0].damage>original.damage);assert.ok(streams.shots[0].pierces>=original.pierces+3);assert.ok(streams.shots[0].bounces>=original.bounces+2);
  const echo=quiet(id,['echo','coil','comet']);step(echo,1.5);echo.shoot();assert.ok(echo.shots[0].damage>original.damage,id+' charge');echo.shoot();echo.shoot();step(echo,.18);assert.ok(echo.metrics.echoShots>0,id+' echo');echo.shoot();echo.shoot();assert.ok(echo.shots.some(s=>s.kind==='comet'),id+' meteor');
 }
});

test('all weapons deliver status, splitting, thunder, shatter, poison and honey through shared hit hooks',()=>{
 for(const id of ids){
  const g=quiet(id,['static','pepper','split','thunder','chill','shatter','venom','honey']),a=enemy(g),b=enemy(g,1190,650);
  for(let i=0;i<3;i++)strike(g,a);
  assert.equal(a.marked,true,id);assert.ok(a.burn>0);assert.ok(a.frozen>0);assert.ok(a.venom>0);assert.ok(g.metrics.splitShots>=6);assert.ok(g.metrics.lightningHits>0);assert.ok(g.metrics.shatters>0);assert.ok(g.hazards.some(h=>h.kind==='honey'));assert.ok(b.hp<1000);
  step(g,.5);assert.ok(g.metrics.burnDamage>0);assert.ok(g.metrics.poisonDamage>0);g.hitEnemy(a,100000);assert.ok(g.hazards.some(h=>h.kind==='venom'));
 }
});

test('Seeking Slime improves steering and Ghost Pepper passes cover for all six weapons',()=>{
 for(const id of ids){
  const baseline=quiet(id),seeking=quiet(id,['seek']);enemy(baseline,1230,715);enemy(seeking,1230,715);baseline.shoot();seeking.shoot();baseline.updateShot(baseline.shots[0],.06);seeking.updateShot(seeking.shots[0],.06);
  assert.ok(Math.atan2(seeking.shots[0].vy,seeking.shots[0].vx)>Math.atan2(baseline.shots[0].vy,baseline.shots[0].vx)+.1,id+' stronger steering');
  const g=quiet(id,['ghost']);g.room.obstacles=[{type:'rock',x:1030,y:530,w:45,h:190}];const target=enemy(g,1130,635);g.shoot();step(g,.35);assert.ok(target.hp<1000,id+' passes cover');assert.equal(g.splats.length,0);
 }
});

test('every character retains movement, health, defensive, orbit and gas upgrades without changing its weapon',()=>{
 for(const id of ids){
  const g=quiet(id,['boots','balloon','trail','orbit','magnet','leech','soda','panic','shell','reserve','siphon']),maxHp=g.character.hp+2;
  assert.equal(g.player.maxHp,maxHp);step(g,.25,{moveX:1});assert.ok(g.player.vx>g.character.speed);
  g.player.hp=3;for(let i=0;i<6;i++)g.hitEnemy(enemy(g,1300,650,1),5);assert.equal(g.player.hp,4);assert.ok(g.metrics.bursts>=6);
  g.player.hp=maxHp;g.player.invuln=0;g.hurt(1);assert.ok(g.player.invuln>=1.9);assert.ok(g.metrics.panicPops>0);
  g.player.invuln=0;g.player.hp=3;g.hurt(1);assert.equal(g.player.hp,4);assert.equal(g.metrics.emergencyHeals,1);
  g.hostile.push({x:g.player.x+90,y:g.player.y-20,vx:0,vy:0,r:10,life:2});g.update(DT,{dash:true,moveY:-1});assert.ok(g.hazards.some(h=>h.kind==='gas'));assert.ok(g.metrics.spitReturned>0);assert.ok(g.orbitals.some(o=>o.r===17));assert.ok(g.player.dashCD<.8);assert.ok(g.shots.every(s=>s.weaponId===g.character.weapon));
 }
});

test('weapon effects, projectiles and combination fragments stay finite and clear with room travel/reset',()=>{
 for(const id of ids){
  const g=quiet(id,UPGRADES.map(u=>u.id));for(let i=0;i<15;i++)enemy(g,1080+i*24,610+(i%3)*35,100000);
  step(g,8,{fire:true,dash:true,aimX:1,aimY:0});
  assert.ok(g.shots.length<=300,id);assert.ok(g.weaponEffects.length<=48);assert.ok(g.hazards.length<=32);assert.ok(g.particles.length<=650);
  for(const s of g.shots)for(const key of ['x','y','vx','vy','r','life','damage'])assert.ok(Number.isFinite(s[key]),id+' '+key);
  g.enterRoom(g.floor.treasureId);assert.equal(g.weaponEffects.length,0);assert.equal(g.shots.length,0);g.reset();assert.equal(g.weaponEffects.length,0);assert.equal(g.characterId,'otto');
 }
});
