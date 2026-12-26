import {CHARACTERS} from './characters.js';
import {portraitAsset} from './portrait-assets.js';

// Menu-only fixtures share the runner's separate save key and final cleanup.
export function installMenuArtVerification(ctx){
 const {game,start,act,getScene,persistence,panel,buttons,run,check,frames,wait,choose,press}=ctx;
 const add=(id,label,fn)=>{const b=document.createElement('button');b.id='verification-'+id;b.textContent=label;b.style.cssText=buttons[0].style.cssText;panel.querySelector('div').append(b);buttons.push(b);b.addEventListener('click',()=>run(id,fn));};
 const unlock=()=>{for(const id of ['otto','idaho']){const runId='menu-art-fixture-'+id;persistence.recordRun({runId,characterId:id});persistence.recordRun({runId,characterId:id,complete:true,upgrades:3,coinsCollected:12,kills:50,metrics:{hits:100,dashes:15}});}};
 const imagesReady=async()=>{await Promise.all([...document.querySelectorAll('#menu-content img')].map(image=>image.decode()));await frames(2);};
 const visuals=label=>{const list=[...document.querySelectorAll('#menu-content button')];check(label+' gives every button an illustration',list.length>0&&list.every(b=>b.querySelector('svg,img')));};
 const fits=label=>{const panel=document.querySelector('#menu-content .panel');check(label+' has no horizontal overflow',!panel||panel.scrollWidth<=panel.clientWidth+1);};
 const showInspiration=async()=>{
  if(document.querySelector('.credits-screen.reading-mode'))act('credits-pause');
  const deadline=performance.now()+18000;
  while(performance.now()<deadline){const credit=document.querySelector('.credits-inspiration').getBoundingClientRect(),view=document.querySelector('.credits-window').getBoundingClientRect();if(credit.top>view.top+20&&credit.bottom<view.bottom-20)return;await frames(1);}
 };
 add('menu-art','Check portraits, illustrated menus, store and credit',async()=>{
  unlock();persistence.selectCharacter('otto');act('title');await imagesReady();
  check('Title keeps the original Otto image',document.querySelector('.hero-otto').getAttribute('src')==='assets/otto-sprite.png');
  check('Title and footer no longer reveal the world route',!/[Cc][Aa][Vv][Ee]\s*[→-]/.test(document.querySelector('.title-layout').textContent+' '+document.querySelector('.page-footer').textContent)&&!document.querySelector('.title-note')?.textContent);
  visuals('Title');
  const pair=['characters','combo'].map(action=>document.querySelector('[data-action="'+action+'"]'));
  const rects=pair.map(b=>b.getBoundingClientRect()),labels=pair.map(b=>b.querySelector('.menu-button-copy').getBoundingClientRect());
  check('Characters and lab buttons share aligned edges, labels and height',Math.abs(rects[0].left-rects[1].left)<1&&Math.abs(rects[0].width-rects[1].width)<1&&Math.abs(rects[0].height-rects[1].height)<1&&Math.abs(labels[0].left-labels[1].left)<1);
  const evidence=[];
  for(const character of CHARACTERS){
   await choose('characters');await imagesReady();visuals(character.name+' roster');fits('Roster');
   check('All six roster illustrations load',document.querySelectorAll('.character-card img').length===6&&[...document.querySelectorAll('.character-card img')].every(img=>img.complete&&img.naturalWidth>500));
   await choose('character-'+character.id);await imagesReady();
   check(character.name+' detail uses its title illustration',document.querySelector('.character-detail img').getAttribute('src')===portraitAsset(character.id).src);
   await choose('back');await imagesReady();
   const hero=document.querySelector('.hero-otto'),thumb=document.querySelector('[data-action="characters"] img');
   check(character.name+' selection switches the large title and button thumbnail',hero.getAttribute('src')===portraitAsset(character.id).src&&thumb.getAttribute('src')===portraitAsset(character.id).src&&hero.naturalWidth>500&&hero.alt.includes(character.name));
   evidence.push({id:character.id,src:hero.getAttribute('src'),width:hero.naturalWidth,height:hero.naturalHeight});
  }
  await choose('characters');await choose('wardrobe');visuals('Wardrobe');fits('Wardrobe');
  check('Wardrobe retains the live gameplay cosmetic preview',!!document.querySelector('.wardrobe-preview canvas')&&!document.querySelector('.wardrobe-preview img'));
  await choose('cosmetic-hat-sunhat');check('Illustrated cosmetic choice still equips correctly',persistence.getCosmetics('billy').hat==='sunhat');await press(1);await choose('back');
  await choose('settings');visuals('Settings');for(const action of ['mute','music','shake']){await choose(action);check(action+' retains its icon when toggled',!!document.querySelector('[data-action="'+action+'"] svg'));await choose(action);}await press(1);
  await choose('controls');visuals('Controls');await press(1);await choose('combo');visuals('Combination lab');fits('Combination lab');check('Lab choices display their two real upgrade icons',[...document.querySelectorAll('.lab-button')].every(b=>b.querySelectorAll('.lab-snack-icons svg').length===2));await press(1);
  start(0,9391);game.player.invuln=100000;await press(9);visuals('Pause');await choose('inventory');visuals('Inventory');await press(1);await press(1);
  game.createWorld(1,9392);game.enterRoom(game.floor.startId);game.coins=24;Object.assign(game.player,{x:game.machine.x,y:game.machine.y+95,hp:4,invuln:100000});await frames(3);await press(0);
  check('Controller opens the illustrated machine',getScene()==='shop');visuals('Store');fits('Store');
  const cards=[...document.querySelectorAll('.shop-item')];check('All four store products show large artwork and unchanged prices',cards.length===4&&cards.every(b=>b.querySelector('.shop-item-art svg'))&&cards.map(b=>b.querySelector('.shop-price b').textContent).join()==='4,6,8,10');
  await choose('buy-heal');check('Illustrated healing card still purchases the correct effect',game.player.hp===6&&game.coins===20);await choose('shop-close');
  game.journeyComplete=true;game.mode='won';game.emit('win');await ctx.settle();
  check('End credits include the requested inspiration and creators',document.querySelector('.credits-inspiration')?.textContent==='Inspired by the greatest game of all time, The Binding of Isaac, by Edmund McMillen and Florian Himsl.');visuals('End credits');
  const paragraphTop=()=>document.querySelector('.credits-inspiration').getBoundingClientRect().top;
  await showInspiration();
  const visibleCredit=document.querySelector('.credits-inspiration').getBoundingClientRect(),creditView=document.querySelector('.credits-window').getBoundingClientRect();
  check('The complete inspiration credit rolls into the readable viewport',visibleCredit.top>=creditView.top&&visibleCredit.bottom<=creditView.bottom);
  const beforePause=paragraphTop();act('credits-pause');await frames(2);visuals('Paused credits');
  check('Pausing the credits preserves the current paragraph position',Math.abs(paragraphTop()-beforePause)<1);
  const pausedView=document.querySelector('.credits-window').getBoundingClientRect(),creditButtons=document.querySelector('.credits-actions').getBoundingClientRect();
  check('Pausing preserves the fixed credits viewport size',Math.abs(pausedView.height-creditView.height)<1&&Math.abs(pausedView.width-creditView.width)<1);
  check('Paused credits remain clipped above their action buttons',pausedView.bottom<=creditButtons.top);
  document.querySelector('.credits-window').scrollTop+=100;const afterScroll=paragraphTop();
  act('mute');check('Muting paused credits preserves the manually scrolled position',Math.abs(paragraphTop()-afterScroll)<1);act('mute');
  act('credits-pause');check('Continuing credits resumes at the manually scrolled position',Math.abs(paragraphTop()-afterScroll)<1);
  await wait(.15);check('The resumed credits continue moving forward',paragraphTop()<afterScroll-2);act('credits-skip');
  return {portraits:evidence,fixtureNote:'Character unlocks, store funds and the credit entry are staged only in the isolated fixture. Gameplay bodies and weapons are unchanged.'};
 });
 for(const character of CHARACTERS){
  add('title-'+character.id,'Review '+character.name+' title portrait (temporary)',async()=>{unlock();persistence.selectCharacter(character.id);act('title');await imagesReady();await wait(30);return {review:'Title portrait: '+character.name};});
 }
 add('menu-store','Review illustrated store (temporary)',async()=>{start(0,9391);game.createWorld(1,9392);game.enterRoom(game.floor.startId);game.coins=24;Object.assign(game.player,{x:game.machine.x,y:game.machine.y+95,hp:4,invuln:100000});await frames(3);await press(0);await wait(30);return {review:'Illustrated snack machine'};});
 add('menu-credits','Review inspiration credit (temporary)',async()=>{start(0,9393);game.journeyComplete=true;game.mode='won';game.emit('win');await ctx.settle();await showInspiration();act('credits-pause');await wait(30);return {review:'Paused inspiration credit'};});
 add('credits-reader','Check reduced-motion credits reader',async()=>{
  const originalMatchMedia=globalThis.matchMedia;
  // Stage only the preference read by the production credits controller.
  globalThis.matchMedia=query=>query==='(prefers-reduced-motion: reduce)'?{matches:true}:originalMatchMedia.call(globalThis,query);
  const offset=()=>document.querySelector('#credits-roll').getBoundingClientRect().top-document.querySelector('.credits-window').getBoundingClientRect().top;
  try{
   start(0,9394);game.journeyComplete=true;game.mode='won';game.emit('win');await ctx.settle();await frames(2);
   check('Reduced-motion credits start paused with the opening text at the top',!!document.querySelector('.credits-screen.reading-mode')&&Math.abs(offset())<1&&document.querySelector('.credits-window').scrollTop===0);
   document.querySelector('.credits-window').scrollTop=200;act('credits-replay');await frames(2);
   check('Reduced-motion Replay returns to the readable opening',!!document.querySelector('.credits-screen.reading-mode')&&Math.abs(offset())<1&&document.querySelector('.credits-window').scrollTop===0);
   act('credits-pause');check('Explicit Continue starts at the current text without a blank lead-in',!document.querySelector('.credits-screen.reading-mode')&&Math.abs(offset())<1);
   await wait(.15);check('Explicit Continue advances the credits',offset()<-2);act('credits-pause');
   document.querySelector('.credits-window').scrollTop=document.querySelector('.credits-window').scrollHeight;act('credits-pause');await wait(.2);
   check('Continuing from the end completes credits and shows the finished journey',getScene()==='won');
   return {preferenceFixture:'Reduced-motion preference staged for the credits controller only; native matchMedia restored in finally.'};
  }finally{globalThis.matchMedia=originalMatchMedia;}
 });
}
