import {generateFloor,ROOM_BOUNDS,DIRECTIONS,moveBody,lineClear,findPathDirection,safePosition,movementObstacles} from './floor.js';
export const ARENA=ROOM_BOUNDS,PROJECTILE_TOP=215;
import {WORLDS,worldAt,selectBoss,BOSS_DEFINITIONS} from './worlds.js';
import {spawnDefinition,encounterTypes,updateEnemyAI} from './enemies.js';
import * as extras from './upgrades.js';
import * as economy from './economy.js';
import {getCharacter,characterCosmetics} from './characters.js';
import * as characterCombat from './character-combat.js';
export {CHARACTERS,getCharacter} from './characters.js';
export {SHOP_ITEMS} from './economy.js';
export const {UPGRADES,COMBINATIONS}=extras;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),TAU=Math.PI*2;
const norm=(x,y)=>{const d=Math.hypot(x,y)||1;return {x:x/d,y:y/d};};
export function traceBox(x,y,dx,dy,o,pad=0){
 let near=0,far=1,nx=0,ny=0;
 for(const [p,d,min,max,axis] of [[x,dx,o.x-pad,o.x+o.w+pad,'x'],[y,dy,o.y-pad,o.y+o.h+pad,'y']]){
  if(Math.abs(d)<1e-9){if(p<min||p>max)return null;continue;}
  let a=(min-p)/d,b=(max-p)/d,n=-Math.sign(d);if(a>b)[a,b]=[b,a];
  if(a>=near){near=a;nx=axis==='x'?n:0;ny=axis==='y'?n:0;}far=Math.min(far,b);if(near>far)return null;
 }
 return far<0||near>1?null:{t:Math.max(0,near),nx,ny};
}
function traceCircle(x,y,dx,dy,cx,cy,r){
 const ox=x-cx,oy=y-cy,c=ox*ox+oy*oy-r*r;if(c<=0)return 0;
 const a=dx*dx+dy*dy;if(a<1e-12)return null;const b=2*(ox*dx+oy*dy),disc=b*b-4*a*c;if(disc<0)return null;
 const t=(-b-Math.sqrt(disc))/(2*a);return t>=0&&t<=1?t:null;
}
export class Game{
 constructor(seed=17){this.seed=seed>>>0;this.reset(0,seed);}
 random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
 emit(type,data={}){this.events.push({type,...data});}
 get world(){return worldAt(this.worldIndex);}
 get room(){return this.floor.rooms.find(r=>r.id===this.roomId);}
 get obstacles(){return this.room?.obstacles||[];}
 get machine(){return economy.currentMachine(this);}
 get shopItems(){return economy.shopItems(this);}
 nearMachine(){return economy.nearMachine(this);}
 snackStatus(id){return economy.snackStatus(this,id);}
 buySnack(id){return economy.buySnack(this,id);}
 reset(combo=0,seed,options={}){
  this.seed=(seed??((Date.now()+this.random()*1e9)>>>0))>>>0;this.runSeed=this.seed;
  this.worldIndex=0;this.floorStartedAt=0;this.completedWorlds=[];this.floors=[];this.journeyComplete=false;
  this.comboTrial=combo===true?1:Number(combo)||0;
  this.character=getCharacter(this.comboTrial?'otto':options?.characterId);this.characterId=this.character.id;
  this.player={x:960,y:650,vx:0,vy:0,r:23,hp:this.character.hp,maxHp:this.character.hp,characterId:this.characterId,cosmetics:characterCosmetics(this.comboTrial?{}:options?.cosmetics),aimX:1,aimY:0,fireCD:0,dashCD:0,dashTime:0,invuln:1,step:0,recoil:0,lookX:1,lookY:0,lastFireTime:-1000};
  this.weaponState={volley:0};this.presentation=null;this.bossDefeatedThisStep=false;
  for(const key of ['enemies','shots','hostile','particles','pools','rings','texts','lightnings','orbitals','events','pickups','hazards','splats','weaponEffects'])this[key]=[];
  this.upgrades=new Set(this.comboTrial?COMBINATIONS[(this.comboTrial-1)%COMBINATIONS.length].ids:[]);
  this.time=0;this.kills=0;this.mode='playing';this.reward=null;this.exit=null;this.shake=0;this.id=0;this.transitionCD=0;this.roomId=null;this.leechKills=0;
  this.metrics={shots:0,hits:0,bursts:0,ricochets:0,collected:0,starterCollected:0,earnedCollected:0,dashes:0,damageTaken:0,maxProjectiles:0,maxEnemies:0,roomsCleared:0,transitions:0,breakables:0,lightningHits:0,splitShots:0,burnDamage:0,healed:0,worldsCleared:0,hazardHits:0};
  this.upgradeState={};this.upgradeSources={};this.shopAcquired=[];economy.resetEconomy(this);
  for(const id of this.upgrades)this.upgradeSources[id]={source:'practice',worldIndex:0};
  this.starterId=this.comboTrial?null:UPGRADES[Math.floor(this.random()*UPGRADES.length)].id;this.starterClaimed=false;
  this.createWorld(0,this.runSeed);
  if(this.comboTrial){
   const sample=this.floor.rooms.find(r=>r.type==='combat'),lab={...sample,id:'lab',gx:0,gy:0,type:'combat',name:COMBINATIONS[(this.comboTrial-1)%COMBINATIONS.length].title,depth:4,doors:{},visited:false,cleared:false,rewardId:null,rewardClaimed:false,reward:null,pickups:[],enemies:[],encounterStarted:false};
   this.floor={seed:this.runSeed,worldIndex:0,worldId:'cave',rooms:[lab],startId:'lab',treasureId:null,bossId:null};this.floors=[this.floor];
   for(const id of this.upgrades)extras.onCollect?.(this,id);
  }
  this.enterRoom(this.floor.startId);
 }
 createWorld(index,seed){
  this.worldIndex=index;this.floor=generateFloor(seed,index);this.floorStartedAt=this.time;this.floors.push(this.floor);this.roomId=null;
  this.floor.bossKind=selectBoss(seed,index);this.floor.bossName=BOSS_DEFINITIONS[this.floor.bossKind].name;
  const available=UPGRADES.filter(u=>!this.upgrades.has(u.id)&&u.id!==this.starterId);
  const treasureItem=available[Math.floor(this.random()*available.length)].id;
  const candidates=available.filter(u=>u.id!==treasureItem),pair=COMBINATIONS.find(c=>c.ids.includes(treasureItem)&&c.ids.some(id=>id!==treasureItem&&!this.upgrades.has(id)&&id!==this.starterId));
  const bossItem=pair&&this.random()<.7?pair.ids.find(id=>id!==treasureItem):candidates[Math.floor(this.random()*candidates.length)].id;
  for(const room of this.floor.rooms)Object.assign(room,{worldIndex:index,worldId:this.world.id,rewardId:index===0&&room.type==='start'?this.starterId:room.type==='treasure'?treasureItem:room.type==='boss'?bossItem:null,reward:null,pickups:[],encounterStarted:false,enemies:[],bossDefeated:false});
  economy.prepareWorldEconomy(this);
 }
 finishWorld(){
  if(this.comboTrial||this.mode!=='playing'||!this.room.bossDefeated||!this.room.rewardClaimed||this.floor.completed)return false;
  this.floor.completed=true;const result={worldIndex:this.worldIndex,id:this.world.id,name:this.world.name,seed:this.floor.seed,time:this.time-this.floorStartedAt,rooms:this.floor.rooms.length,visited:this.floor.rooms.filter(r=>r.visited).length,rewards:this.floor.rooms.filter(r=>r.rewardClaimed&&r.type!=='start').length,starterCollected:this.floor.rooms.some(r=>r.type==='start'&&r.rewardClaimed)?1:0};
  this.completedWorlds.push(result);this.metrics.worldsCleared++;this.emit('worldComplete',result);
  if(this.worldIndex===WORLDS.length-1){for(const key of ['shots','hostile','hazards','weaponEffects','orbitals'])this[key]=[];this.journeyComplete=true;this.mode='won';this.emit('win',{practice:false,seed:this.runSeed,journey:true});}
  else {const next=this.worldIndex+1;this.heal(2);this.createWorld(next,(this.runSeed+Math.imul(next,0x9e3779b9))>>>0);this.enterRoom(this.floor.startId);this.emit('world',{world:this.world,index:next});}
  return true;
 }
 makeExit(){return {...safePosition(960,380,32,this.obstacles),label:this.world.exitLabel};}
 enterRoom(id,from=null){
  const next=this.floor.rooms.find(r=>r.id===id);if(!next)return false;const revisit=next.visited;
  if(this.room){this.room.enemies=this.enemies;this.room.pickups=this.pickups;this.room.reward=this.reward;}
  this.roomId=id;next.visited=true;this.enemies=next.enemies||[];this.reward=next.reward||null;this.pickups=next.pickups||[];
  for(const key of ['shots','hostile','particles','pools','rings','lightnings','orbitals','hazards','splats','weaponEffects'])this[key]=[];
  this.exit=next.bossDefeated?this.makeExit():null;
  const point=({N:{x:960,y:337},S:{x:960,y:830},E:{x:1640,y:585},W:{x:280,y:585}})[from]||{x:960,y:650};
  Object.assign(this.player,safePosition(point.x,point.y,this.player.r,this.obstacles),{vx:0,vy:0,dashTime:0,fireCD:.1,invuln:Math.max(this.player.invuln,.85)});this.transitionCD=.5;
  if(next.type==='start'){next.cleared=true;next.encounterStarted=true;if(next.rewardId&&!next.rewardClaimed&&!this.reward)this.createReward(next);}
  else if(next.type==='treasure'){next.cleared=true;next.encounterStarted=true;if(!next.rewardClaimed&&!this.reward)this.createReward(next);}
  else if(!next.cleared&&!next.encounterStarted){this.spawnEncounter();next.encounterStarted=true;}
  this.syncMarkedEnemy();this.emit('room',{room:next,revisit,freshEncounter:!revisit&&!next.cleared});return true;
 }
 travel(direction){
  const target=this.room?.doors[direction];if(!target||!this.room.cleared||this.transitionCD>0||this.mode!=='playing')return false;
  this.metrics.transitions++;return this.enterRoom(target,DIRECTIONS[direction].opposite);
 }
 spawnEncounter(){
  if(this.room.type==='boss'){const boss=this.spawnEnemy('boss',960,470,1.2,this.floor.bossKind);this.emit('boss',{name:boss.name,bossKind:boss.bossKind});return;}
  const types=encounterTypes(this);
  for(let i=0;i<types.length;i++){const a=i/types.length*TAU+this.random()*.3;this.spawnEnemy(types[i],960+Math.cos(a)*610,585+Math.sin(a)*235,.7+i*.04);}
 }
 spawnEnemy(type,x,y,spawn=.7,bossKind=this.world.boss){
  if(this.enemies.filter(e=>!e.killed).length>=48)return null;
  const definition=spawnDefinition(type,this.worldIndex,bossKind),r=definition.r,depth=this.room?.depth||0,obstacles=movementObstacles(this.obstacles,{type});let safe=safePosition(x,y,r,obstacles);
  if(dist(safe,this.player)<200){let best=safe,bestD=dist(safe,this.player);for(let i=0;i<16;i++){const a=i*TAU/16,p=safePosition(960+Math.cos(a)*620,585+Math.sin(a)*230,r,obstacles),d=dist(p,this.player);if(d>bestD){best=p;bestD=d;}}safe=best;}
  const hp=definition.hp+(type==='boss'?0:Math.floor(depth/4));
  const e={id:++this.id,type,...definition,...safe,r,hp,maxHp:hp,spawn,phase:'move',timer:.65+this.random()*.75,dx:0,dy:0,hit:0,kx:0,ky:0,wobble:this.random()*TAU,navCD:0,steer:{x:0,y:0},burn:0,burnTime:0,burnTick:0,slow:0,frozen:0,marked:false,attack:'charge',attackCount:0};this.enemies.push(e);this.syncMarkedEnemy();return e;
 }
 syncMarkedEnemy(){
  // Spawning foes can carry the crosshair; their normal damage immunity remains.
  const alive=e=>!e.killed&&e.hp>0;
  const target=this.upgrades.has('static')?(this.enemies.find(e=>e.marked&&alive(e))||this.enemies.find(alive)):null;
  for(const e of this.enemies)e.marked=e===target;
  return target||null;
 }
 burst(x,y,color,n=12,force=190){
  for(let i=0;i<n&&this.particles.length<650;i++){const a=this.random()*TAU,s=force*(.2+this.random());this.particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,z:4+this.random()*15,vz:45+this.random()*150,r:3+this.random()*5,life:.35+this.random()*.45,max:.8,color});}
 }
 addShot(x,y,angle,fragment=false,damage=null,kind='acid'){
  if(this.shots.length>=300)return null;const profile=characterCombat.shotProfile(this,fragment),big=this.upgrades.has('giant'),speed=profile.speed*(big?.9:1),r=profile.r*(big?1.5:1);
  const s={id:++this.id,x,y,px:x,py:y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,r,life:profile.life,damage:damage??profile.damage*(big?1.7:1),bounces:profile.bounces+(this.upgrades.has('rubber')?2:0),pierces:profile.pierces+(this.upgrades.has('rubber')?1:0),hitIds:new Set(),fragment,kind,dead:false,color:this.upgrades.has('pepper')?'#e9da6d':this.upgrades.has('thunder')?'#bfeefa':null};
  characterCombat.configureCharacterShot(this,s,profile);
  extras.configureShot?.(this,s);this.shots.push(s);this.metrics.shots++;return s;
 }
 shoot(){
  const p=this.player,a=Math.atan2(p.aimY,p.aimX);p.lastFireTime=this.time;p.lookX=p.aimX;p.lookY=p.aimY;characterCombat.beginAttack(this);extras.onShoot?.(this);const origin=characterCombat.attackOrigin(this);
  for(const offset of extras.shotOffsets?.(this,this.upgrades.has('fork')?[-.19,0,.19]:[0])||(this.upgrades.has('fork')?[-.19,0,.19]:[0]))characterCombat.tagHandShot(this,this.addShot(origin.x,origin.y,a+offset),origin);
  p.fireCD=this.character.fireInterval/((this.upgrades.has('hot')?1.55:1)*(extras.fireRateMultiplier?.(this)||1));p.recoil=1;this.emit('shoot',{x:p.x,weaponId:this.character.weapon,characterId:this.characterId});
 }
 heal(amount=1){const p=this.player,n=Math.min(amount,p.maxHp-p.hp);p.hp+=n;this.metrics.healed+=n;return n;}
 hurt(amount=1){
  const p=this.player;if(p.invuln>0||p.dashTime>0||this.mode!=='playing')return false;
  if(economy.absorbHit(this))return true;
  p.hp=Math.max(0,p.hp-amount);p.invuln=1.05;extras.onHurt?.(this);this.shake=10;this.metrics.damageTaken+=amount;this.burst(p.x,p.y-30,'#ffb58c',18,260);this.emit('hurt');
  if(p.hp<=0){this.weaponEffects=this.weaponEffects.filter(effect=>effect.kind!=='hand-lightning');this.mode='dead';this.emit('death');}return true;
 }
 hitEnemy(e,amount,vx=0,vy=0){
  if(e.killed||e.hp<=0||e.spawn>0)return false;this.syncMarkedEnemy();amount=economy.bossDamage(this,e,amount)*(e.marked?extras.MARKED_DAMAGE_MULTIPLIER:1);e.hp-=amount;e.hit=.12;e.kx+=vx*(e.type==='boss'?.008:.055);e.ky+=vy*(e.type==='boss'?.008:.055);this.metrics.hits++;
  this.burst(e.x,e.y-14,'#dafa80',4,100);this.emit('hit',{x:e.x});if(e.hp<=0)this.kill(e);return true;
 }
 kill(e){
  if(e.killed)return;e.killed=true;e.hp=0;this.syncMarkedEnemy();this.kills++;this.leechKills++;this.shake=Math.max(this.shake,e.type==='boss'?12:3);
  this.burst(e.x,e.y-8,e.type==='charger'?'#eeb182':'#8ce2cd',e.type==='boss'?80:16,230);this.pools.push({x:e.x,y:e.y,r:24+this.random()*17,life:9});this.emit('kill',{x:e.x});
  if(this.upgrades.has('leech')&&this.leechKills%6===0)this.heal();
  if(this.upgrades.has('soda')){
   this.metrics.bursts++;this.shake=Math.max(this.shake,5);this.rings.push({x:e.x,y:e.y-12,r:0,max:130,life:.32,color:'#d5f780'});
   for(let i=0;i<8;i++)this.addShot(e.x,e.y-10,i*TAU/8+this.random()*.1,true);
   for(const other of this.enemies)if(!other.killed&&dist(e,other)<135&&lineClear(e.x,e.y-15,other.x,other.y-15,this.obstacles,0,true))this.hitEnemy(other,3);
  }
  extras.onKill?.(this,e);
  if(e.type==='boss'){this.weaponEffects=this.weaponEffects.filter(effect=>effect.kind!=='hand-lightning');this.room.bossDefeated=true;this.bossBoost=false;this.bossDefeatedThisStep=true;this.emit('bossDefeated',{enemy:{...e}});}
 }
 chainLightning(first){
  const enhanced=this.upgrades.has('static'),visited=new Set([first.id]),points=[{x:first.x,y:first.y-20}];let previous=first;
  for(let i=0;i<(enhanced?5:2);i++){
   const target=this.enemies.filter(e=>!e.killed&&e.spawn<=0&&!visited.has(e.id)&&dist(e,previous)<(enhanced?310:235)&&lineClear(previous.x,previous.y-20,e.x,e.y-20,this.obstacles,0,true)).sort((a,b)=>dist(a,previous)-dist(b,previous))[0];
   if(!target)break;visited.add(target.id);this.hitEnemy(target,enhanced?2.6:1.3);this.metrics.lightningHits++;points.push({x:target.x,y:target.y-20});previous=target;
  }
  if(points.length>1)this.lightnings.push({points,life:.16});
 }
 shotHit(s,e){
  this.hitEnemy(e,s.damage,s.vx,s.vy);
  characterCombat.onCharacterHit(this,s,e);
  if(this.upgrades.has('pepper')&&!e.killed){e.burn=Math.min(5,e.burn+1);e.burnTime=2.5;}
  if(this.upgrades.has('thunder')&&!s.fragment)this.chainLightning(e);
  extras.onShotHit?.(this,s,e);
  if(this.upgrades.has('split')&&!s.fragment){const a=Math.atan2(s.vy,s.vx);for(const side of [-1,1]){const shot=this.addShot(s.x,s.y,a+side*.5,true,s.damage*.85,'split');if(shot){shot.hitIds.add(e.id);this.metrics.splitShots++;}}}
 }
 damageObstacle(o,amount){
  if(o.type!=='breakable'||o.broken)return;o.hp-=amount;o.hit=.12;
  if(o.hp<=0){o.broken=true;economy.releaseCrateCoins(this,o);this.metrics.breakables++;this.burst(o.x+o.w/2,o.y+o.h/2,'#d9ae70',16,210);this.emit('break');}
 }
 createReward(room){
  if(room.rewardClaimed||!room.rewardId||this.comboTrial)return;const source=room.type==='start'?'starter':room.type;room.reward={id:room.rewardId,...safePosition(960,source==='starter'?485:580,32,room.obstacles),source};this.reward=room.reward;this.emit('reward',{upgrade:UPGRADES.find(u=>u.id===room.rewardId),source});
 }
 collectReward(){
  const room=this.room;if(this.mode!=='playing'||!this.reward||room.rewardClaimed||this.comboTrial||this.upgrades.size>=9)return false;const upgrade=UPGRADES.find(u=>u.id===this.reward.id);if(!upgrade||this.upgrades.has(upgrade.id))return false;const source=this.reward.source;
  room.rewardClaimed=true;this.upgrades.add(upgrade.id);this.upgradeSources[upgrade.id]={source,worldIndex:this.worldIndex};extras.onCollect?.(this,upgrade.id);this.metrics.collected++;if(source==='starter'){this.starterClaimed=true;this.metrics.starterCollected++;}else this.metrics.earnedCollected++;this.heal();this.burst(this.reward.x,this.reward.y,'#d8f5a0',45,350);room.reward=null;this.reward=null;this.emit('pickup',{upgrade,source});
  for(const combo of COMBINATIONS.filter(c=>c.ids.includes(upgrade.id)&&c.ids.every(id=>this.upgrades.has(id))))this.emit('combo',combo);if(room.type==='boss')this.exit=this.makeExit();return true;
 }
 grantShopUpgrade(id){
  const upgrade=UPGRADES.find(u=>u.id===id);if(this.mode!=='playing'||this.comboTrial||!upgrade||this.upgrades.has(id)||this.upgrades.size>=9)return false;
  this.upgrades.add(id);this.upgradeSources[id]={source:'shop',worldIndex:this.worldIndex};this.shopAcquired.push({id,worldIndex:this.worldIndex});extras.onCollect?.(this,id);this.metrics.collected++;this.metrics.shopCollected=(this.metrics.shopCollected||0)+1;
  this.emit('pickup',{upgrade,source:'shop'});for(const combo of COMBINATIONS.filter(c=>c.ids.includes(id)&&c.ids.every(i=>this.upgrades.has(i))))this.emit('combo',combo);return true;
 }
 addSplat(s,x,y,nx,ny,hostile=false){
  const color=s.color||(hostile?'#c693b6':'#cbe87e'),life=4.5;
  this.splats.push({x,y,nx,ny,r:clamp(s.r*1.4,8,25),color,life,maxLife:life});if(this.splats.length>100)this.splats.shift();
  this.burst(x,y,color,4,95);
 }
 clearRoom(){
  const room=this.room;if(this.mode!=='playing'||room.cleared)return;room.cleared=true;room.enemies=[];this.metrics.roomsCleared++;this.hostile=[];this.hazards=[];this.emit('cleared',{room});
  if(this.comboTrial){this.mode='won';this.emit('win',{practice:true});return;}
  if(room.type==='boss'){this.createReward(room);this.exit=this.makeExit();}
  else if(room.type==='combat'&&(room.depth%3===0||this.random()<.22)){this.pickups.push({type:'heart',...safePosition(960,580,25,this.obstacles)});room.pickups=this.pickups;}
 }
 shootHostile(e,angle,speed=320,options={}){
  if(this.hostile.length>=160)return null;const s={x:e.x+Math.cos(angle)*(e.r+14),y:e.y-15+Math.sin(angle)*(e.r+14),vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,r:e.type==='boss'?13:11,life:5,...options};this.hostile.push(s);return s;
 }
 updateEnemy(e,dt){
  e.hit=Math.max(0,e.hit-dt);if(e.killed)return;e.spawn=Math.max(0,e.spawn-dt);if(e.spawn>0)return;
  if(e.burnTime>0){e.burnTime-=dt;e.burnTick-=dt;if(e.burnTick<=0){e.burnTick=.25;const dmg=e.burn*.22;this.metrics.burnDamage+=dmg;this.hitEnemy(e,dmg);}}else e.burn=0;if(e.killed)return;
  const slowed=(e.slow||0)>0;
  if((e.frozen||0)>0){e.frozen=Math.max(0,e.frozen-dt);return;}
  e.slow=Math.max(0,(e.slow||0)-dt);updateEnemyAI(this,e,dt*(slowed?.62:1));
 }
 updateHazards(dt){
  for(const h of this.hazards){h.life-=dt;h.warmup=Math.max(0,(h.warmup||0)-dt);if(h.life<=0||h.warmup>0)continue;h.tick=(h.tick||0)-dt;if(h.tick>0)continue;h.tick=.4;
   if(h.owner==='player'){for(const e of this.enemies)if(!e.killed&&e.spawn<=0&&dist(e,h)<e.r+h.r&&lineClear(h.x,h.y,e.x,e.y,this.obstacles,0,true)){this.hitEnemy(e,h.damage||1);this.metrics.hazardHits++;}}
   else if(dist(this.player,h)<this.player.r+h.r&&lineClear(h.x,h.y,this.player.x,this.player.y,this.obstacles,0,true))this.hurt(h.damage||1);
  }
  this.hazards=this.hazards.filter(h=>h.life>0).slice(-32);
 }

 updateShot(s,dt,hostile=false){
  s.px=s.x;s.py=s.y;s.life-=dt;if(s.life<=0){s.dead=true;return;}
  if(s.handObstruction){
   const hit=s.handObstruction;delete s.handObstruction;s.x=hit.x;s.y=hit.y;this.addSplat(s,s.x,s.y,hit.nx,hit.ny);if(hit.obstacle)this.damageObstacle(hit.obstacle,s.damage);characterCombat.recordHandImpact(this,s);
   if(s.bounces>0&&(hit.nx||hit.ny)&&!hit.obstacle?.broken){if(hit.nx)s.vx*=-1;if(hit.ny)s.vy*=-1;s.x+=hit.nx*(s.r+2);s.y+=hit.ny*(s.r+2);s.bounces--;this.metrics.ricochets++;characterCombat.characterRicochet(s);}else s.dead=true;return;
  }
  // A shot that passed through a real doorway keeps flying outside the room.
  if(s.escapedRoom){s.x+=s.vx*dt;s.y+=s.vy*dt;if(s.x<-40||s.x>1960||s.y<-40||s.y>1120)s.dead=true;return;}
  if(hostile&&s.turnRate){const a=Math.atan2(s.vy,s.vx),target=Math.atan2(this.player.y-10-s.y,this.player.x-s.x),delta=Math.atan2(Math.sin(target-a),Math.cos(target-a)),turn=a+clamp(delta,-s.turnRate*dt,s.turnRate*dt),speed=Math.hypot(s.vx,s.vy);s.vx=Math.cos(turn)*speed;s.vy=Math.sin(turn)*speed;}
  extras.updateShot?.(this,s,dt,hostile);
  characterCombat.updateCharacterShot(this,s,dt,hostile);
  if(!hostile&&this.upgrades.has('seek')){
   const target=this.enemies.filter(e=>!e.killed&&e.spawn<=0&&!s.hitIds.has(e.id)&&Math.hypot(s.x-e.x,s.y-e.y)<500&&(s.ghost||lineClear(s.x,s.y,e.x,e.y-15,this.obstacles,2,true))).sort((a,b)=>Math.hypot(s.x-a.x,s.y-a.y)-Math.hypot(s.x-b.x,s.y-b.y))[0];
   if(target){const speed=Math.hypot(s.vx,s.vy),a=Math.atan2(s.vy,s.vx),wanted=Math.atan2(target.y-15-s.y,target.x-s.x),delta=Math.atan2(Math.sin(wanted-a),Math.cos(wanted-a)),newA=a+clamp(delta,-dt*4.6,dt*4.6);s.vx=Math.cos(newA)*speed;s.vy=Math.sin(newA)*speed;}
  }
  const dx=s.vx*dt,dy=s.vy*dt;let obstacle=null,hit=null;const contacts=[];
  for(const o of this.obstacles){
   if(o.broken||o.type==='water')continue;
   const h=traceBox(s.x,s.y,dx,dy,o,s.r*.6);if(!h)continue;
   if(!hostile&&s.ghost){if(o.type==='breakable'&&!s.hitObstacles?.has(o))contacts.push({obstacle:o,t:h.t});continue;}
   if(!hit||h.t<hit.t){hit=h;obstacle=o;}
  }
  if(!hostile&&(s.ghost||(s.weaponId&&s.weaponId!=='acid'))){
   for(const e of this.enemies){
    if(e.killed||e.spawn>0||s.hitIds.has(e.id))continue;
    const t=traceCircle(s.x,s.y,dx,dy,e.x,e.y-15,e.r+s.r);
    if(t!==null&&t<=(hit?.t??1)&&characterCombat.canHitCharacterTarget(this,s,e,s.x+dx*t,s.y+dy*t))contacts.push({e,t});
   }
   contacts.sort((a,b)=>a.t-b.t);
   for(const {e,obstacle:crate,t} of contacts){
    if(crate){
     if(crate.broken)continue;(s.hitObstacles??=new Set()).add(crate);this.damageObstacle(crate,s.damage);continue;
    }
    if(e.killed)continue;s.x=s.px+dx*t;s.y=s.py+dy*t;s.hitIds.add(e.id);this.shotHit(s,e);
    if(s.pierces>0)s.pierces--;else{characterCombat.recordHandImpact(this,s);s.dead=true;return;}
   }
   s.x=s.px;s.y=s.py;s.distanceTravelled+=Math.hypot(dx,dy)*(hit?.t??1);
  }
  if(hit){s.x+=dx*hit.t;s.y+=dy*hit.t;this.addSplat(s,s.x-hit.nx*s.r*.6,s.y-hit.ny*s.r*.6,hit.nx,hit.ny,hostile);this.damageObstacle(obstacle,hostile?1:s.damage);characterCombat.recordHandImpact(this,s);
   if(!hostile&&s.bounces>0&&!obstacle.broken){if(hit.nx)s.vx*=-1;if(hit.ny)s.vy*=-1;if(!hit.nx&&!hit.ny){s.dead=true;return;}s.x+=hit.nx*2;s.y+=hit.ny*2;s.bounces--;characterCombat.characterRicochet(s);this.metrics.ricochets++;this.burst(s.x,s.y,'#cce989',3,90);}else s.dead=true;return;}
  s.x+=dx;s.y+=dy;
  if(s.x<ARENA.left||s.x>ARENA.right||s.y<PROJECTILE_TOP||s.y>ARENA.bottom){
   const crossings=[];
   for(const [direction,value,bound,delta] of [['W',s.x,ARENA.left,dx],['E',s.x,ARENA.right,dx],['N',s.y,PROJECTILE_TOP,dy],['S',s.y,ARENA.bottom,dy]]){
    const outside=direction==='W'||direction==='N'?value<bound:value>bound;
    if(outside&&delta){const t=(bound-(direction==='W'||direction==='E'?s.px:s.py))/delta;crossings.push({direction,t:clamp(t,0,1),cross:direction==='W'||direction==='E'?s.py+dy*clamp(t,0,1):s.px+dx*clamp(t,0,1)});}
   }
   crossings.sort((a,b)=>a.t-b.t);const first=crossings[0];
   const open=first&&this.room?.doors[first.direction]&&this.room.cleared&&!this.bossDefeatedThisStep&&this.presentation?.kind!=='boss-defeat';
   if(open&&Math.abs(first.cross-(first.direction==='W'||first.direction==='E'?585:960))+s.r*.6<=62){s.escapedRoom=first.direction;if(s.x<-40||s.x>1960||s.y<-40||s.y>1120)s.dead=true;return;}
   this.addSplat(s,clamp(s.x,ARENA.left,ARENA.right),clamp(s.y,PROJECTILE_TOP,ARENA.bottom),s.x<ARENA.left?1:s.x>ARENA.right?-1:0,s.y<PROJECTILE_TOP?1:s.y>ARENA.bottom?-1:0,hostile);
   characterCombat.recordHandImpact(this,s);
   if(!hostile&&s.bounces>0){if(s.x<ARENA.left||s.x>ARENA.right)s.vx*=-1;if(s.y<PROJECTILE_TOP||s.y>ARENA.bottom)s.vy*=-1;s.x=clamp(s.x,ARENA.left+1,ARENA.right-1);s.y=clamp(s.y,PROJECTILE_TOP+1,ARENA.bottom-1);s.bounces--;characterCombat.characterRicochet(s);this.metrics.ricochets++;}else{s.dead=true;return;}
  }
  if(hostile){
   if(this.orbitals.some(o=>Math.hypot(o.x-s.x,o.y-s.y)<o.r+s.r)){s.dead=true;this.burst(s.x,s.y,'#a5ebd4',4,110);return;}
   if(Math.hypot(s.x-this.player.x,s.y-(this.player.y-10))<this.player.r+s.r&&this.hurt())s.dead=true;
  }else if(!s.ghost&&(!s.weaponId||s.weaponId==='acid'))for(const e of this.enemies){if(e.killed||e.spawn>0||s.hitIds.has(e.id))continue;if(Math.hypot(s.x-e.x,s.y-(e.y-15))<e.r+s.r){s.hitIds.add(e.id);this.shotHit(s,e);if(s.pierces>0)s.pierces--;else{s.dead=true;break;}}}
 }
 update(dt,input={}){
  if(this.mode!=='playing')return;this.bossDefeatedThisStep=false;this.syncMarkedEnemy();dt=clamp(dt,0,1/30);this.time+=dt;this.transitionCD=Math.max(0,this.transitionCD-dt);const p=this.player;
  for(const key of ['invuln','fireCD','dashCD','dashTime'])p[key]=Math.max(0,p[key]-dt);p.recoil=Math.max(0,p.recoil-dt*9);
  if(Number.isFinite(input.aimX)&&Number.isFinite(input.aimY)&&Math.hypot(input.aimX,input.aimY)>.1){const a=norm(input.aimX,input.aimY);p.aimX=a.x;p.aimY=a.y;}
  let mx=input.moveX||0,my=input.moveY||0;const mag=Math.hypot(mx,my);if(mag>1){mx/=mag;my/=mag;}
  if(input.dash&&p.dashCD<=0){p.dashTime=.16;p.dashCD=1.15*(extras.dashCooldownMultiplier?.(this)||1);p.ddx=mag>.1?mx:p.aimX;p.ddy=mag>.1?my:p.aimY;this.metrics.dashes++;extras.onDash?.(this);this.emit('dash');this.burst(p.x,p.y,'#9c724f',20,135);}
  if(p.dashTime>0){p.vx=p.ddx*1050;p.vy=p.ddy*1050;}else{const accel=1-Math.exp(-dt*23);const speed=this.character.speed*(extras.movementMultiplier?.(this)||1);p.vx+=(mx*speed-p.vx)*accel;p.vy+=(my*speed-p.vy)*accel;}
  const moved=moveBody(p,p.vx*dt,p.vy*dt,this.obstacles);if(moved.hitX)p.vx=0;if(moved.hitY)p.vy=0;p.step+=Math.hypot(p.vx,p.vy)*dt*.024;if(input.fire&&p.fireCD<=0)this.shoot();
  if(this.time-p.lastFireTime<.32){p.lookX=p.aimX;p.lookY=p.aimY;}else if(Math.hypot(p.vx,p.vy)>12){const look=norm(p.vx,p.vy);p.lookX=look.x;p.lookY=look.y;}
  this.orbitals=this.upgrades.has('orbit')?[0,Math.PI].map(a=>({x:p.x+Math.cos(this.time*3+a)*76,y:p.y-24+Math.sin(this.time*3+a)*76,r:12})):[];
  extras.updateUpgrades?.(this,dt);this.updateHazards(dt);if(this.mode!=='playing')return;
  for(const e of this.enemies)this.updateEnemy(e,dt);if(this.mode!=='playing')return;
  for(let i=0;i<this.enemies.length;i++)for(let j=i+1;j<this.enemies.length;j++){const a=this.enemies[i],b=this.enemies[j];if(a.killed||b.killed||a.spawn>0||b.spawn>0)continue;const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1,over=a.r+b.r-d;if(over>0){const f=over*.5*dt*7;moveBody(a,-dx/d*f,-dy/d*f,movementObstacles(this.obstacles,a));moveBody(b,dx/d*f,dy/d*f,movementObstacles(this.obstacles,b));}}
  if(this.orbitals.length)for(const e of this.enemies){e.orbitCD=Math.max(0,(e.orbitCD||0)-dt);if(e.orbitCD<=0&&this.orbitals.some(o=>Math.hypot(o.x-e.x,o.y-(e.y-15))<o.r+e.r&&lineClear(p.x,p.y-24,o.x,o.y,this.obstacles,0,true))){this.hitEnemy(e,1.7);e.orbitCD=.23;}}
  for(const s of this.shots)if(!s.dead)this.updateShot(s,dt);for(const s of this.hostile)if(!s.dead)this.updateShot(s,dt,true);
  this.shots=this.shots.filter(s=>!s.dead&&s.life>0);this.hostile=this.hostile.filter(s=>!s.dead&&s.life>0);this.enemies=this.enemies.filter(e=>!e.killed);this.room.enemies=this.enemies;
  if(this.mode!=='playing')return;
  if(!this.room.cleared&&this.room.encounterStarted&&this.enemies.length===0)this.clearRoom();
  if(!this.bossDefeatedThisStep&&this.reward&&dist(p,this.reward)<56)this.collectReward();
  this.pickups=this.pickups.filter(item=>{if(dist(item,p)>=43)return true;if(item.type==='coin')return !economy.collectCoin(this,item);if(item.type==='heart'&&p.hp<p.maxHp){this.heal();this.burst(item.x,item.y,'#f8b3a0',12,150);this.emit('heal',{source:'pickup'});return false;}return true;});this.room.pickups=this.pickups;
  if(this.exit&&this.room.rewardClaimed&&dist(p,this.exit)<45){this.finishWorld();return;}
  if(this.room.cleared&&this.transitionCD<=0){let direction=null;if(p.x<=ARENA.left+p.r+8&&Math.abs(p.y-585)<72&&mx<-.2)direction='W';if(p.x>=ARENA.right-p.r-8&&Math.abs(p.y-585)<72&&mx>.2)direction='E';if(p.y<=ARENA.top+p.r+8&&Math.abs(p.x-960)<72&&my<-.2)direction='N';if(p.y>=ARENA.bottom-p.r-8&&Math.abs(p.x-960)<72&&my>.2)direction='S';if(direction&&this.travel(direction))return;}
  characterCombat.updateCharacterEffects(this,dt);for(const splat of this.splats)splat.life-=dt;this.splats=this.splats.filter(splat=>splat.life>0);
  for(const part of this.particles){part.x+=part.vx*dt;part.y+=part.vy*dt;part.z+=part.vz*dt;part.vz-=600*dt;part.vx*=1-dt*2;part.vy*=1-dt*2;part.life-=dt;if(part.z<0){part.z=0;part.vz=Math.abs(part.vz)*.25;}}
  this.particles=this.particles.filter(e=>e.life>0);for(const pool of this.pools)pool.life-=dt;this.pools=this.pools.filter(e=>e.life>0).slice(-60);
  for(const ring of this.rings){ring.life-=dt;ring.r+=ring.max*dt*3.2;}this.rings=this.rings.filter(e=>e.life>0);for(const l of this.lightnings)l.life-=dt;this.lightnings=this.lightnings.filter(l=>l.life>0);
  for(const o of this.obstacles)o.hit=Math.max(0,(o.hit||0)-dt);this.shake=Math.max(0,this.shake-dt*36);
  this.metrics.maxProjectiles=Math.max(this.metrics.maxProjectiles,this.shots.length+this.hostile.length);this.metrics.maxEnemies=Math.max(this.metrics.maxEnemies,this.enemies.length);
 }
}
