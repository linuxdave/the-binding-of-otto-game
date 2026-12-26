import {CHARACTERS} from './characters.js';
import {Persistence} from './persistence.js';

// Runs only from the opt-in panel and inherits its separate save-key adapter.
export function installRevisionVerification(ctx){
 const {game,start,act,getScene,persistence,panel,buttons,run,check,frames,wait,choose,press,key,neutral,getPad}=ctx;
 const add=(id,label,fn)=>{const b=document.createElement('button');b.id='verification-'+id;b.textContent=label;b.style.cssText=buttons[0].style.cssText;panel.querySelector('div').append(b);buttons.push(b);b.addEventListener('click',()=>run(id,fn));};
 const unlock=()=>{persistence.recordRun({runId:'revision-fixture-otto',characterId:'otto'});persistence.recordRun({runId:'revision-fixture-robot',characterId:'idaho'});persistence.recordRun({runId:'revision-fixture-otto',characterId:'otto',complete:true,upgrades:3,coinsCollected:12,kills:50,metrics:{hits:100,dashes:15}});persistence.recordRun({runId:'revision-fixture-robot',characterId:'idaho',complete:true});};
 const focused=()=>document.activeElement?.dataset.action;
 const direction=async(button,expected,label)=>{await press(button);check(label,focused()===expected,focused());};
 const quiet=id=>{neutral();start(0,9291,{characterId:id});game.room.obstacles=[];game.room.doors={};game.enemies=[];game.room.enemies=game.enemies;game.room.cleared=true;game.reward=null;game.room.reward=null;game.events=[];game.shots=[];Object.assign(game.player,{x:650,y:630,vx:0,vy:0,invuln:100000});};
 const target=(x,y=609)=>{const e=game.spawnEnemy('charger',x,y,0);Object.assign(e,{hp:10000,maxHp:10000,phase:'recover',timer:10000,kx:0,ky:0});return e;};
 add('revisions','Check names, four-way menus, daggers and Ghost Pepper',async()=>{
  unlock();persistence.selectCharacter('otto');act('title');await choose('characters');await choose('character-otto');
  check('Roster uses all corrected display names',CHARACTERS.map(c=>c.name).join('|')==="Otto|OTTO-BOT|Dax|Ciaran|Roland|Billy's Turtle"&&[...document.querySelectorAll('.character-card strong')].map(n=>n.textContent).join('|')===CHARACTERS.map(c=>c.name).join('|'));
  await direction(15,'character-idaho','Roster Right moves from Otto to OTTO-BOT');
  await direction(15,'character-dax','Roster Right continues across the row');
  await direction(13,'character-billy','Roster Down stays in the third column');
  await direction(14,'character-roland','Roster Left reaches Roland');
  await direction(14,'character-kieran','Roster Left reaches Ciaran');
  await direction(12,'character-otto','Roster Up returns to Otto');
  const original=persistence.selectedCharacter;check('Directional preview focus alone does not change selected character',original==='otto');
  await key('ArrowRight');check('Keyboard Right follows the visual row',focused()==='character-idaho');
  await key('KeyS');check('Keyboard S follows the visual column',focused()==='character-roland');
  await key('KeyA');check('Keyboard A moves left',focused()==='character-kieran');
  await key('ArrowUp');check('Keyboard Up returns to the row above',focused()==='character-otto');
  getPad().axes=[1,0,0,0];await frames(2);neutral();await frames(2);check('Left stick horizontal moves across roster',focused()==='character-idaho');
  await choose('character-otto');await choose('wardrobe');
  await direction(15,'cosmetic-outfit-default','Wardrobe Right moves from Hats to Outfits');
  await direction(15,'cosmetic-trail-none','Wardrobe Right reaches Effects');
  await direction(13,'cosmetic-trail-dust','Wardrobe Down stays in Effects');
  await direction(14,'cosmetic-outfit-trail','Wardrobe Left reaches the matching outfit row');
  await direction(14,'cosmetic-hat-sunhat','Wardrobe Left reaches the matching hat row');
  await direction(12,'cosmetic-hat-default','Wardrobe Up returns to the default hat');
  await choose('cosmetic-trail-confetti');check('All wardrobe rows remain reachable with controller',persistence.getCosmetics('otto').trail==='confetti');
  await press(1);await choose('back');await choose('combo');
  await direction(15,'lab-2','Lab Right reaches second pair');
  await direction(13,'lab-4','Lab Down reaches fourth pair');
  await direction(14,'lab-3','Lab Left reaches third pair');
  await direction(12,'lab-1','Lab Up returns to first pair');
  await choose('back');document.querySelector('[data-action="controls"]').focus();await frames(2);
  await direction(15,'settings','Title links move right to Settings');
  await direction(14,'controls','Title links move left to How to play');
  const reader=new Persistence(persistence.storageProvider);
  check('Renaming retains existing internal character IDs and saved unlocks',reader.availableCharacters().length===6&&reader.availableCharacters().includes('idaho')&&reader.availableCharacters().includes('kieran')&&reader.availableCharacters().includes('billy'));
  quiet('roland');const enemy=target(1190);getPad().axes=[0,0,1,0];await wait(.24);neutral();
  check('Roland fires ranged throwing daggers with controller aim',game.shots.some(s=>s.weaponId==='dagger'&&s.x>game.player.x+150)&&document.querySelector('#character-label').textContent==='ROLAND');
  await wait(.6);check('Roland hits distant foes without pulling them closer',enemy.hp<enemy.maxHp&&enemy.x>=1190&&(game.metrics.hookPulls||0)===0&&!game.weaponEffects.some(e=>e.kind==='tether'));
  const crateEvidence=[];
  for(const c of CHARACTERS){
   quiet(c.id);game.upgrades=new Set(['ghost']);const crate={type:'breakable',x:770,y:500,w:32,h:200,hp:4,coinValue:2};game.room.obstacles=[{type:'rock',x:710,y:500,w:15,h:200},crate];getPad().axes=[0,0,1,0];await wait(1.1);neutral();
   const coins=game.pickups.filter(p=>p.type==='coin').reduce((n,p)=>n+p.value,0);
   check(c.name+' Ghost Pepper shots break crates beyond solid cover',crate.broken===true&&coins===2);
   await wait(.12);crateEvidence.push({id:c.id,broken:crate.broken,coins});
  }
  quiet('idaho');getPad().axes=[0,0,1,0];await wait(.1);neutral();
  check('OTTO-BOT emits hand-connected lightning through the production renderer',game.weaponEffects.some(e=>e.kind==='hand-lightning')&&document.querySelector('#character-label').textContent==='OTTO-BOT');
  return {crateEvidence,note:'Controller events are simulated; combat uses the production update loop. Enemy health and crate placement are staged.'};
 });
 add('revision-roland','Review Roland throwing daggers (temporary)',async()=>{
  quiet('roland');for(const [x,y]of [[1200,610],[1400,610],[1450,780]])target(x,y);game.player.cosmetics={hat:'default',outfit:'default',trail:'none'};
  getPad().axes=[0,0,1,0];await wait(30);neutral();return {review:'Roland ranged weapon; invulnerable fixture. The normal game and actual collection are unchanged.'};
 });
 add('revision-lightning','Review OTTO-BOT hand lightning (temporary)',async()=>{
  quiet('idaho');target(1110);getPad().axes=[0,0,1,0];await wait(30);neutral();return {review:'OTTO-BOT hand-connected lightning; invulnerable fixture.'};
 });
}
