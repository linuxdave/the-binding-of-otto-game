import {CHARACTERS} from './characters.js';
import {Persistence} from './persistence.js';
import {ARENA} from './model.js';
import {isFree,safePosition,movementObstacles} from './floor.js';

// Visible, opt-in fixtures use the production menu, input, renderer and save path.
// The runner routes all persistence writes to a separate verification save key.
export function installGateFourVerification(ctx){
 const {game,start,act,getScene,canvas,persistence,renderer,panel,buttons,run,check,frames,wait,choose,press,neutral,getPad,collect}=ctx;
 const add=(id,label,fn)=>{const b=document.createElement('button');b.id='verification-'+id;b.textContent=label;b.style.cssText=buttons[0].style.cssText;panel.querySelector('div').append(b);buttons.push(b);b.addEventListener('click',()=>run(id,fn));};
 const fresh=()=>{persistence.data=new Persistence({getItem:()=>null,setItem(){}}).data;persistence.save();};
 const unlockAll=()=>{persistence.recordRun({runId:'fixture-gate4-otto',characterId:'otto'});persistence.recordRun({runId:'fixture-gate4-idaho',characterId:'idaho'});persistence.recordRun({runId:'fixture-gate4-otto',characterId:'otto',complete:true,upgrades:3,coinsCollected:12,kills:50,metrics:{hits:100,dashes:15}});persistence.recordRun({runId:'fixture-gate4-idaho',characterId:'idaho',complete:true});};
 const quiet=()=>{game.player.invuln=100000;game.room.obstacles=[];game.enemies=[];game.room.enemies=game.enemies;game.room.cleared=true;game.events=[];};
 add('gate4','Run Gate Four roster, save and controller checks',async()=>{
  fresh();act('title');await frames(2);await choose('characters');
  check('Controller opens all six character cards',getScene()==='characters'&&document.querySelectorAll('.character-card').length===6);
  check('A fresh profile starts with Otto alone',persistence.availableCharacters().join()==='otto');
  await choose('character-idaho');check('Locked characters can be previewed but cannot start',document.querySelector('[data-action="character-start"]').disabled&&persistence.selectedCharacter==='otto');
  await choose('back');await choose('start');await press(1);await frames(2);
  check('Fresh Otto has no empty HUD slots or collection counter',game.characterId==='otto'&&document.querySelector('#loadout').children.length===0&&!document.querySelector('#loadout-label'));
  check('Safe entrance has no movement or door instruction',document.querySelector('#hint').textContent===''&&document.querySelector('#announcement').style.opacity==='0'&&document.querySelector('#toast').style.opacity==='0');
  await collect();check('Collecting a real starter shows only one floating item',document.querySelectorAll('.held-upgrade').length===1&&!document.querySelector('#loadout .slot')&&document.querySelector('#loadout').textContent==='');
  check('Floating item retains its accessible name',!!document.querySelector('.held-upgrade')?.getAttribute('aria-label'));
  game.metrics.dashes=15;
  await press(9);check('Pausing immediately flushes new dash milestones',getScene()==='paused'&&persistence.getUnlockProgress().cosmetics.outfit.find(i=>i.id==='trail').unlocked);await press(1);
  const hero=game.player;Object.assign(game.metrics,{hits:100,dashes:15});game.kills=50;
  game.pickups.push({type:'coin',value:12,x:hero.x,y:hero.y});await frames(3);await wait(1.2);
  check('Real pickup and periodic run snapshot unlock coin, hit and dash milestones',persistence.availableCharacters().includes('roland')&&persistence.availableCharacters().includes('billy')&&persistence.getUnlockProgress().cosmetics.outfit.find(i=>i.id==='trail').unlocked);
  check('Combat kill total unlocks Midnight Clothes',persistence.getUnlockProgress().cosmetics.outfit.find(i=>i.id==='midnight').unlocked);
  const before=JSON.stringify(persistence.data.progression.best);await wait(1.2);check('Repeated snapshots do not multiply run totals',JSON.stringify(persistence.data.progression.best)===before);
  unlockAll();act('title');await choose('characters');await choose('character-billy');await choose('wardrobe');
  check('Wardrobe entry focuses the equipped hat',document.activeElement?.dataset.action==='cosmetic-hat-default');
  check('Controller enters the selected character wardrobe',getScene()==='wardrobe'&&document.querySelectorAll('.cosmetic-choice').length===12);
  await choose('cosmetic-hat-sunhat');await choose('cosmetic-outfit-fiesta');await choose('cosmetic-trail-confetti');
  check('Controller equips all three cosmetic layers',JSON.stringify(persistence.getCosmetics('billy'))===JSON.stringify({hat:'sunhat',outfit:'fiesta',trail:'confetti'}));
  const reloaded=new Persistence(persistence.storageProvider);check('Character and wardrobe survive a fresh save reader',reloaded.selectedCharacter==='billy'&&reloaded.getCosmetics('billy').trail==='confetti');
  check('Wardrobe choices remain separate for Otto',persistence.getCosmetics('otto').hat==='default'&&persistence.getCosmetics('otto').trail==='none');
  await press(1);check('B returns from wardrobe to roster',getScene()==='characters');check('Wardrobe return restores its menu focus',document.activeElement?.dataset.action==='wardrobe');await choose('character-start');await press(1);await frames(2);
  check('Selected Billy’s Turtle starts with ranged shells and saved cosmetics',game.characterId==='billy'&&game.player.cosmetics.hat==='sunhat'&&game.player.maxHp===7);
  quiet();Object.assign(game.player,{x:650,y:620});const pad=getPad();pad.axes=[0,0,1,0];await wait(.18);neutral();check('Controller fires Billy’s Turtle shells beyond melee reach',game.shots.some(s=>s.weaponId==='shell'&&s.x>game.player.x+85));
  await press(9);await choose('restart');check('Restart retains character and outfit but removes temporary items',game.characterId==='billy'&&game.player.cosmetics.outfit==='fiesta'&&game.upgrades.size===0);
  game.player.invuln=0;game.hurt(999);await ctx.settle();await choose('characters');await choose('character-billy');await choose('wardrobe');await choose('cosmetic-hat-crown');await press(1);await choose('back');await choose('restart');check('Retry uses wardrobe changes made after death',game.characterId==='billy'&&game.player.cosmetics.hat==='crown');
  const evidence=[];
  for(const c of CHARACTERS){
   act('title');await choose('characters');await choose('character-'+c.id);await choose('character-start');await press(1);await frames(2);quiet();Object.assign(game.player,{x:750,y:620});
   pad.axes=[.5,0,1,0];await wait(.14);neutral();
   const shots=game.shots.filter(s=>s.weaponId===c.weapon);check(c.name+' starts with its own health, movement and attack',game.characterId===c.id&&document.querySelector('#character-label').textContent===c.name.toUpperCase()&&game.player.maxHp===c.hp&&game.player.x>752&&shots.length>0&&game.player.lookX>.95);
   check(c.name+' has no empty item allocations',document.querySelector('#loadout').children.length===0);
   evidence.push({id:c.id,hp:game.player.maxHp,weapon:c.weapon,projectiles:shots.length});
  }
  const saved=JSON.stringify(persistence.data);start(1,9201);await frames(2);game.metrics.hits=1000;game.metrics.coinsCollected=1000;game.kills=1000;await wait(1.2);
  check('Practice always restores base Otto and its designated pair',game.characterId==='otto'&&game.upgrades.size===2&&game.player.cosmetics.hat==='default');
  check('Practice cannot change saved unlocks or equipped wardrobe',JSON.stringify(persistence.data)===saved);
  return {characters:evidence,artificialMilestones:true,note:'Milestone counters and one coin pickup are staged to exercise the actual UI save path; native combat and unlock conditions have separate model tests.'};
 });
 add('gate4-roster','Review fully unlocked roster (temporary)',async()=>{unlockAll();act('title');act('characters');await frames(3);await wait(30);return {review:'Unlocked roster shown temporarily; saved collection restored.'};});
 add('gate4-wardrobe','Review wardrobe and effects (temporary)',async()=>{unlockAll();persistence.selectCharacter('otto');persistence.setCosmetic('otto','hat','sunhat');persistence.setCosmetic('otto','outfit','fiesta');persistence.setCosmetic('otto','trail','sparkle');act('title');act('characters');act('wardrobe');await frames(3);await wait(30);return {review:'Wardrobe shown temporarily; saved collection restored.'};});
 let reviewIndex=0;
 add('gate4-stress','Run six-character combat stress (30 seconds)',async()=>{
  const upgrades=['fork','hot','giant','split','thunder','static','echo','chill','shatter'];
  const caps={enemies:48,shots:300,hostile:160,particles:650,hazards:32,splats:100,weaponEffects:48,pools:60,orbitals:2};
  const tracked=[...Object.keys(caps),'rings','lightnings','pickups','events'];
  const lengths=()=>Object.fromEntries(tracked.map(key=>[key,game[key]?.length||0]));
  const heap=()=>Number.isFinite(performance.memory?.usedJSHeapSize)?performance.memory.usedJSHeapSize:null;
  const percentile=(samples,fraction)=>{const sorted=[...samples].sort((a,b)=>a-b);return +(sorted[Math.min(sorted.length-1,Math.floor(sorted.length*fraction))]||0).toFixed(3);};
  const characters=[],originalDraw=renderer.draw;let active=null;
  renderer.draw=function(...args){
   const begin=performance.now();
   try{return originalDraw.apply(this,args);}
   finally{if(active&&args[0]===game){const elapsed=performance.now()-begin;active.drawCount++;active.drawTotal+=elapsed;active.drawMax=Math.max(active.drawMax,elapsed);if(active.draws.length<2048)active.draws.push(elapsed);}}
  };
  try{
   for(const character of CHARACTERS){
    neutral();start(0,9241,{characterId:character.id,cosmetics:{hat:'default',outfit:'default',trail:'none'}});
    game.createWorld(2,9241);game.enterRoom(game.floor.rooms.find(room=>room.type==='combat').id);
    game.enemies=[];game.room.enemies=game.enemies;game.room.cleared=false;game.room.encounterStarted=true;game.reward=null;game.room.reward=null;
    game.upgrades=new Set(upgrades);Object.assign(game.player,safePosition(960,620,game.player.r,game.obstacles),{vx:0,vy:0,invuln:100000});
    for(let i=0;i<18;i++){
     const angle=i*Math.PI*2/18,e=game.spawnEnemy(game.world.enemies[i%game.world.enemies.length],960+Math.cos(angle)*460,585+Math.sin(angle)*215,0);
     e.hp=e.maxHp=1000000;e.timer=.12+(i%6)*.06;
    }
    await frames(3);
    const peaks=lengths(),violations=new Set(),sample={draws:[],drawCount:0,drawTotal:0,drawMax:0},intervals=[];
    const heapStart=heap(),timeStart=game.time,shotsStart=game.metrics.shots,begin=performance.now();let previous=begin,sampledFrames=0,finite=true,collisionSafe=true;
    active=sample;
    while(performance.now()-begin<5000){
     const elapsed=(performance.now()-begin)/1000,p=game.player;
     const target=game.enemies.reduce((best,e)=>!best||Math.hypot(e.x-p.x,e.y-p.y)<Math.hypot(best.x-p.x,best.y-p.y)?e:best,null);
     const ax=(target?.x??p.x+100)-p.x,ay=(target?.y??p.y)-p.y+21,n=Math.hypot(ax,ay)||1;
     getPad().axes=[Math.cos(elapsed*.9)*.5,Math.sin(elapsed*.9)*.5,ax/n,ay/n];
     await frames(1);const now=performance.now();sampledFrames++;if(intervals.length<2048)intervals.push(now-previous);previous=now;
     const current=lengths();for(const key of tracked)peaks[key]=Math.max(peaks[key],current[key]);
     for(const [key,cap] of Object.entries(caps))if(current[key]>cap)violations.add(key+' exceeded '+cap);
     if(game.enemies.length!==18)violations.add('18-enemy population changed');
     for(const body of [game.player,...game.enemies,...game.shots,...game.hostile,...game.particles,...game.hazards,...game.splats,...game.weaponEffects,...game.pools,...game.rings,...game.orbitals,...game.lightnings.flatMap(lightning=>lightning.points)]){
      if(!Number.isFinite(body.x)||!Number.isFinite(body.y)||Object.values(body).some(value=>typeof value==='number'&&!Number.isFinite(value)))finite=false;
     }
     collisionSafe&&=isFree(p.x,p.y,p.r,game.obstacles)&&game.enemies.every(e=>isFree(e.x,e.y,e.r,movementObstacles(game.obstacles,e)));
    }
    active=null;neutral();const duration=(performance.now()-begin)/1000,atEnd=lengths(),producedShots=game.metrics.shots-shotsStart;
    check(character.name+' completed five seconds of rendered live AI combat',getScene()==='playing'&&game.characterId===character.id&&duration>=5&&game.time-timeStart>1&&sample.drawCount>30&&producedShots>10&&game.metrics.hits>0);
    check(character.name+' kept player, enemies, projectiles and effects finite',finite);
    check(character.name+' respected cover, water and room collision',collisionSafe);
    check(character.name+' stayed inside every entity and effect budget',violations.size===0,[...violations].join('; '));
    characters.push({id:character.id,weapon:character.weapon,world:game.world.id,seed:game.floor.seed,durationSeconds:+duration.toFixed(3),simulatedSeconds:+(game.time-timeStart).toFixed(3),sampledFrames,renderedFrames:sample.drawCount,meanFps:+(sampledFrames/duration).toFixed(2),p95FrameMs:percentile(intervals,.95),p99FrameMs:percentile(intervals,.99),meanDrawMs:+(sample.drawTotal/Math.max(1,sample.drawCount)).toFixed(3),p95DrawMs:percentile(sample.draws,.95),maxDrawMs:+sample.drawMax.toFixed(3),producedShots,hits:game.metrics.hits,finite,collisionSafe,peaks,lengthsAtEnd:atEnd,heapBytes:{start:heapStart,end:heap()},violations:[...violations]});
   }
  }finally{active=null;neutral();renderer.draw=originalDraw;}
  return {stress:{secondsPerCharacter:5,characters,upgrades,enemyCount:18,enemyHealth:1000000,invulnerable:true,entityCaps:caps,note:'Artificial six-character fixture with actual AI, movement, controller input, projectile collisions, Tucson rendering and sound. Nine upgrades are granted directly; none require collection-time stat changes. No update, AI or entity-capping override is used. Draw timings measure the production renderer; frame intervals include per-frame verification overhead. Heap figures are optional browser-wide observations, not a leak diagnosis. The outer runner isolates and restores all player save state.'}};
 });
 add('gate4-character','Review next playable character',async()=>{unlockAll();const c=CHARACTERS[reviewIndex++%CHARACTERS.length];start(0,9210,{characterId:c.id,cosmetics:{hat:'default',outfit:'default',trail:'none'}});quiet();game.upgrades=new Set(['fork','rubber','hot']);game.reward=null;game.room.reward=null;game.room.rewardClaimed=true;Object.assign(game.player,{x:800,y:640});const pad=getPad();pad.axes=[0,0,1,0];await wait(20);neutral();return {review:c.name,fixture:'Invulnerable, three granted upgrades, held controller fire.'};});
 add('gate4-doors','Check shots through open doorways',async()=>{
  start(0,9220,{characterId:'otto'});await frames(2);quiet();game.reward=null;
  for(const dir of ['N','E','S','W']){
   game.enterRoom(game.floor.rooms.find(room=>room.doors[dir]).id);quiet();game.reward=null;
   game.splats=[];game.shots=[];Object.assign(game.player,{x:dir==='W'?ARENA.left+90:dir==='E'?ARENA.right-90:960,y:dir==='N'?330:dir==='S'?ARENA.bottom-85:609});
   getPad().axes=[0,0,dir==='W'?-1:dir==='E'?1:0,dir==='N'?-1:dir==='S'?1:0];await wait(.28);neutral();
   check('Open '+dir+' passage lets actual controller shots escape without splats',game.shots.some(s=>s.escapedRoom===dir)&&game.splats.length===0);
  }
  return {directions:['N','E','S','W']};
 });
}
