import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../public/model.js';
import {CHARACTERS} from '../public/characters.js';
import {isFree,findPathDirection,lineClear} from '../public/floor.js';
import {BOSS_DEFINITIONS} from '../public/worlds.js';

function quiet(characterId,items=[]){const g=new Game(739);g.reset(0,739,{characterId});g.room.obstacles=[];g.room.doors={};g.reward=null;g.upgrades=new Set(items);g.player.invuln=10000;return g;}
function foe(g,x,y){const e=g.spawnEnemy('charger',x,y,0);Object.assign(e,{x,y,hp:100,maxHp:100,phase:'recover',timer:1000});return e;}
function fly(g,s,seconds=.35){for(let i=0;i<seconds*120&&!s.dead;i++)g.updateShot(s,1/120);}

test('sword and throwing dagger cannot clip targets behind the muzzle; Backfire explicitly reaches backward',()=>{
 for(const [id,x,y] of [['dax',930,595],['roland',948,615]]){
  const g=quiet(id,['giant']),e=foe(g,x,y);g.shoot();fly(g,g.shots[0],.05);assert.equal(e.hp,100,id+' backward overlap');
  const back=quiet(id,['giant','backfire']),rear=foe(back,x,y);back.shoot();for(const s of back.shots)fly(back,s,.05);assert.ok(rear.hp<100,id+' intentional Backfire');
 }
});

test('a broad sword cannot reach a legal enemy across a thin cover strip unless Ghost Pepper is equipped',()=>{
 for(const ghost of [false,true]){
  const g=quiet('dax',ghost?['ghost']:[]);g.room.obstacles=[{type:'rock',x:1040,y:646,w:120,h:8}];const e=foe(g,1100,687);assert.ok(isFree(e.x,e.y,e.r,g.obstacles));g.shoot();fly(g,g.shots[0]);assert.equal(e.hp<100,ghost);
 }
});

test('swept melee hits a foe before nearby cover and never hits the same foe twice on a bounce',()=>{
 const g=quiet('dax',['rubber']);g.room.obstacles=[{type:'rock',x:1040,y:400,w:40,h:200}];const e=foe(g,1008,515);assert.ok(isFree(e.x,e.y,e.r,g.obstacles));
 const s=g.addShot(1000,500,0);g.updateShot(s,1/30);assert.ok(e.hp<100,'enemy contact precedes wall contact within the step');assert.equal(s.bounces,1);const hp=e.hp;fly(g,s,.2);assert.equal(e.hp,hp,'bounce preserves per-shot hit IDs');
});

test('shell ricochets work with Ghost Pepper, and doorway escape cannot leak damage or shots into another room',()=>{
 const g=quiet('billy',['ghost','rubber']);g.room.obstacles=[{type:'rock',x:1100,y:500,w:40,h:180}];const s=g.addShot(1080,580,0);fly(g,s,.2);assert.ok(s.x>1140);assert.equal(g.metrics.ricochets,0);
 s.x=1739;s.y=500;g.updateShot(s,.02);assert.ok(s.vx<0);assert.equal(g.metrics.ricochets,1,'Ghost Pepper still hits the outer wall');
 for(const character of CHARACTERS){
  const game=quiet(character.id),direction=Object.keys(game.floor.rooms.find(r=>r.id===game.floor.startId).doors)[0]||'E';game.room.doors[direction]=game.floor.treasureId;
  const escaped=game.addShot(1739,585,0);game.room.doors.E=game.floor.treasureId;game.updateShot(escaped,.03);assert.equal(escaped.escapedRoom,'E');
  game.hostile.push({x:1745,y:585,vx:500,vy:0,r:10,life:3,escapedRoom:'E'});game.weaponEffects.push({kind:'tether',life:.2});game.enterRoom(game.floor.treasureId);
  assert.equal(game.shots.length,0);assert.equal(game.hostile.length,0);assert.equal(game.weaponEffects.length,0);assert.equal(game.splats.length,0);assert.equal(game.characterId,character.id);
 }
});

test('every unupgraded character can reach and finish all nine live boss patterns and take the world exit',()=>{
 // Invulnerability isolates reach and softlocks. This is not a survival,
 // human-pacing or hardware-controller measurement.
 for(const character of CHARACTERS)for(const [kind,definition] of Object.entries(BOSS_DEFINITIONS)){
  const g=new Game(521);g.reset(0,521,{characterId:character.id});if(definition.world)g.createWorld(definition.world,721+definition.world);
  g.floor.bossKind=kind;g.enterRoom(g.floor.bossId);g.player.invuln=10000;const boss=g.enemies[0];let move={x:0,y:0};
  for(let frame=0;frame<60*180&&!boss.killed;frame++){
   const p=g.player,dx=boss.x-p.x,dy=boss.y-p.y,d=Math.hypot(dx,dy),desired=character.id==='dax'?135:300;
   if(frame%10===0){const visible=lineClear(p.x,p.y-30,boss.x,boss.y-15,g.obstacles,10,true);move=d>desired||!visible?findPathDirection(p.x,p.y,boss.x,boss.y,p.r,g.obstacles):{x:0,y:0};}
   g.update(1/60,{moveX:move.x,moveY:move.y,aimX:dx,aimY:dy+21,fire:true});g.events=[];
   assert.ok(isFree(g.player.x,g.player.y,g.player.r,g.obstacles));assert.ok(g.hostile.length<=160);assert.ok(g.shots.length<=300);
  }
  assert.equal(boss.killed,true,character.id+' reaches '+kind);assert.ok(g.reward);assert.equal(g.collectReward(),true);assert.equal(g.finishWorld(),true);
  assert.equal(g.characterId,character.id);assert.equal(g.shots.length,0,character.id+' transition discards attacks');
  if(definition.world===2)assert.equal(g.mode,'won');else assert.equal(g.worldIndex,definition.world+1);
 }
});
