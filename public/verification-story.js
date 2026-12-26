// Story checks use the common isolated-save runner and production menu actions.
export function installStoryVerification(ctx){
 const {game,input,start,act,getScene,persistence,panel,buttons,run,check,frames,wait,choose,press,hold,neutral,settle}=ctx;
 const add=(id,label,fn)=>{const b=document.createElement('button');b.id='verification-'+id;b.textContent=label;b.style.cssText=buttons[0].style.cssText;panel.querySelector('div').append(b);buttons.push(b);b.addEventListener('click',()=>run(id,fn));};
 const frameId=()=>document.querySelector('.story-screen')?.dataset.frame;
 const picture=async()=>{const img=document.querySelector('.story-screen img');if(img)await img.decode();await frames(2);return img;};
 const fit=()=>{const screen=document.querySelector('.story-screen'),caption=document.querySelector('.story-caption'),actions=document.querySelector('.story-actions');if(!screen||!caption||!actions)return false;const box=screen.getBoundingClientRect(),a=actions.getBoundingClientRect(),c=caption.getBoundingClientRect();return screen.scrollWidth<=screen.clientWidth+1&&a.bottom<=box.bottom+1&&a.left>=box.left-1&&a.right<=box.right+1&&c.bottom<=a.top+1;};
 add('story','Check illustrated story, controller controls and homecoming',async()=>{
  const originalMatchMedia=globalThis.matchMedia;globalThis.matchMedia=query=>query==='(prefers-reduced-motion: reduce)'?{matches:false}:originalMatchMedia.call(globalThis,query);
  try{
  const priorTime=game.time,priorKills=game.kills,selected=persistence.selectedCharacter;
  await choose('start');check('Title starts Otto’s illustrated origin before gameplay',getScene()==='intro'&&frameId()==='pool');
  let img=await picture();check('Opening illustration decodes as a wide landscape',img?.naturalWidth>img?.naturalHeight&&img?.naturalWidth>=1000);check('Story caption and controls fit the game frame',fit());
  check('Story hides the gameplay HUD',document.querySelector('#hud').hidden&&document.querySelector('#bottom-hud').hidden);
  await choose('story-pause');const pool=frameId();await wait(4.2);check('Pause keeps the first illustrated beat',frameId()===pool&&document.querySelector('[data-action="story-pause"]').textContent.toLowerCase().includes('resume'));
  await choose('story-next');check('Controller Continue advances while paused',frameId()==='cactus');await picture();check('Second story frame has working art and layout',fit());
  await choose('story-previous');check('Controller Previous returns to the pool',frameId()==='pool');
  await choose('story-pause');await wait(4.2);check('Resumed story advances automatically',frameId()==='cactus');
  window.dispatchEvent(new Event('blur'));try{await wait(4.2);check('Focus loss freezes the story and gameplay',frameId()==='cactus'&&game.time===priorTime&&game.kills===priorKills);}finally{window.dispatchEvent(new Event('focus'));}await frames(2);
  await press(1);check('Controller B skips the story into the selected character’s fresh run',getScene()==='playing'&&game.characterId===selected&&game.upgrades.size===0&&game.reward?.source==='starter');
  await press(9);await choose('restart');check('Retry starts immediately without replaying the intro',getScene()==='playing');
  await press(9);await choose('controls');await choose('story-replay');await choose('story-pause');const sequence=[];
  for(const id of ['pool','cactus','fruit','tummy','launch','cave']){img=await picture();sequence.push({id:frameId(),src:img?.getAttribute('src'),width:img?.naturalWidth,height:img?.naturalHeight});check('Illustrated beat '+id+' loads and fits',frameId()===id&&img?.naturalWidth>=1000&&fit());if(id==='cave'){await choose('story-pause');await wait(4.2);}else await choose('story-next');}
  check('Replaying Otto’s story returns to the field guide',getScene()==='controls');
  await press(1);await choose('title');await choose('combo');await choose('lab-1');check('Combination Lab bypasses the story',getScene()==='playing'&&game.comboTrial===1);
  start(0,9591);game.journeyComplete=true;game.mode='won';game.emit('win');await frames(3);check('A completed journey first shows the existing arrival animation',getScene()==='arriving');await settle({skipEnding:false});
  img=await picture();check('Arrival reaches the new home illustration before credits',getScene()==='ending'&&frameId()==='home'&&img?.naturalWidth>=1000&&!document.querySelector('#credits-roll'));check('Homecoming controls and caption fit',fit());
  await choose('story-pause');const homeTime=game.time;await wait(.2);check('Homecoming can pause without advancing the completed run',getScene()==='ending'&&game.time===homeTime);await choose('story-pause');await wait(6.2);
  check('Homecoming automatically opens the credits',getScene()==='credits'&&!!document.querySelector('.credits-inspiration'));await press(1);check('B skips credits to the final victory menu',getScene()==='won');
  await choose('credits');check('Credits replay begins directly without repeating the homecoming',getScene()==='credits');await press(1);await choose('title');
  return {storyFrames:sequence,ending:{src:img?.getAttribute('src'),width:img?.naturalWidth,height:img?.naturalHeight},fixtureNote:'Real story menus, simulated Xbox button presses, isolated save storage; final victory is staged only to exercise the ending.'};
  }finally{globalThis.matchMedia=originalMatchMedia;window.dispatchEvent(new Event('focus'));}
 });
 add('story-access','Check reduced-motion story and controller disconnect',async()=>{
  const originalMatchMedia=globalThis.matchMedia,provider=input.getGamepads;
  globalThis.matchMedia=query=>query==='(prefers-reduced-motion: reduce)'?{matches:true}:originalMatchMedia.call(globalThis,query);
  try{
   await choose('start');await picture();await wait(4.2);check('Reduced-motion story starts paused for manual reading',frameId()==='pool'&&document.querySelector('[data-action="story-pause"]').textContent.toLowerCase().includes('resume'));
   hold(0,true);await frames(3);const first=frameId();await wait(.2);check('Holding A advances one beat only',first==='cactus'&&frameId()===first);neutral();await frames(2);
   await choose('story-pause');input.getGamepads=()=>[];await frames(3);check('Controller disconnect pauses the story',document.querySelector('[data-action="story-pause"]').textContent.toLowerCase().includes('resume'));input.getGamepads=provider;await frames(3);
   await press(1);check('Reconnected controller can skip to gameplay',getScene()==='playing');
   game.journeyComplete=true;game.mode='won';game.emit('win');await settle({skipEnding:false});check('Reduced-motion homecoming also starts paused',getScene()==='ending'&&document.querySelector('[data-action="story-pause"]').textContent.toLowerCase().includes('resume'));await press(1);
   check('Skipping homecoming opens readable reduced-motion credits',getScene()==='credits'&&!!document.querySelector('.credits-screen.reading-mode'));await press(1);
  }finally{globalThis.matchMedia=originalMatchMedia;input.getGamepads=provider;neutral();window.dispatchEvent(new Event('focus'));}
  return {reducedMotionStaged:true};
 });
 for(const [id,label,action] of [['story-preview','Review illustrated opening (temporary)','start'],['ending-preview','Review illustrated homecoming (temporary)',null]])add(id,label,async()=>{
  if(action)act(action);else{start(0,9592);game.journeyComplete=true;game.mode='won';game.emit('win');await settle({skipEnding:false});}
  if(!document.querySelector('.story-screen.is-paused'))act('story-pause');await picture();await wait(30);return {preview:id};
 });
}
