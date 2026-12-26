import {Game,UPGRADES,COMBINATIONS} from './model.js';
import {Renderer,iconSVG} from './render.js';
import {Input} from './input.js';
import {findMenuTarget} from './menu-navigation.js';
import {getCharacter} from './characters.js';
import {characterMenu,wardrobeMenu,paintCharacterMenus} from './character-menu.js';
import {portraitAsset} from './portrait-assets.js';
import {menuIcon} from './menu-icons.js';
import {OttoAudio} from './audio.js';
import {Persistence} from './persistence.js';
import {WORLDS} from './worlds.js';
import {MUSIC_CREDITS} from './soundtrack.js';
import {PresentationTimeline,upgradeSlots,eventSound} from './presentation.js';
import {creditsOffset,creditsProgress,creditsReadingPosition} from './credits-position.js';
import {HotTips,loadHotTips} from './hot-tips.js';
import {StorySequence,storyMarkup,INTRO_STORY,ENDING_STORY} from './story.js';
const $=id=>document.getElementById(id);
const canvas=$('game'),renderer=new Renderer(canvas),input=new Input(canvas),audio=new OttoAudio(),game=new Game(),persistence=new Persistence();
let scene='title',returnScene='title',selected=0,muted=persistence.settings.muted,last=performance.now(),clock=0,announcementTime=0,toastTime=0,padToastTime=0,hudKey='',lastDashReady=true,runId='';
let frameTimes=[],drawTimes=[],metricTimer=0,labPage=0;
let shopMessage='',rewardPromptRoom=null,announcementRoom=null,rosterId=persistence.selectedCharacter;
const runUnlocks=new Map();
const presentation=new PresentationTimeline();
const hotTips=new HotTips();
let story=null,storyReturnScene=null;
const storyImages=new Map();
function warmStory(frames){for(const frame of frames){if(storyImages.has(frame.src))continue;const image=new Image();image.src=frame.src;storyImages.set(frame.src,image);}}
let deferredEvents=[],presentationFocused=true,journeyRecorded=false,creditsPaused=false;
const overlay=$('overlay'),menu=$('menu-content');
const LABS=COMBINATIONS.map(c=>({...c,pair:c.ids.map(id=>UPGRADES.find(u=>u.id===id).name).join(' + ')}));
const actionIcons={start:'play',resume:'play',restart:'restart',back:'back',title:'back',settings:'settings',mute:'sound',music:'music',shake:'shake',controls:'controls',inventory:'snack',combo:'beaker',credits:'credits','story-replay':'credits','credits-skip':'next','credits-replay':'restart','shop-close':'back','lab-prev':'back','lab-next':'next'};
function buttonArt(action){
 if(action==='characters'){const portrait=portraitAsset(persistence.selectedCharacter);return '<span class="menu-icon menu-portrait" aria-hidden="true"><img src="'+escapeText(portrait.src)+'" alt=""></span>';}
 const pair=/^lab-(\d+)$/.exec(action);
 if(pair){const lab=LABS[Number(pair[1])-1];return '<span class="menu-icon lab-snack-icons" aria-hidden="true">'+lab.ids.map(id=>'<span>'+iconSVG(id)+'</span>').join('<b>+</b>')+'</span>';}
 const name=action==='credits-pause'?(creditsPaused?'play':'pause'):actionIcons[action]||'snack';
 return menuIcon(name,{off:action==='mute'?muted:action==='music'?!persistence.settings.musicEnabled:action==='shake'?!renderer.shakeEnabled:false});
}
const buttonContent=(action,label)=>buttonArt(action)+'<span class="menu-button-copy">'+label+'</span>';
const button=(action,label,kind='secondary')=>'<button class="'+kind+' illustrated-button" data-action="'+action+'">'+buttonContent(action,label)+'</button>';
const soundLabel=()=>muted?'SOUND OFF':'SOUND ON';
const musicLabel=()=>persistence.settings.musicEnabled?'MUSIC ON':'MUSIC OFF';
const escapeText=value=>String(value).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const shakeLabel=()=>renderer.shakeEnabled?'SCREEN SHAKE ON':'SCREEN SHAKE OFF';
const timeLabel=seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
const parentMenu=()=>['controls','settings','lab','inventory','characters','wardrobe'].includes(scene);
const reducedMotion=()=>!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
const dramaticScene=()=>['dying','boss-defeated','arriving','celebrating'].includes(scene);
const canvasScene=()=>scene==='intro'?'title':scene==='ending'?'arriving':scene==='shop'?'paused':parentMenu()?returnScene:scene;
const progressLabel=()=>!persistence.available?'Progress unavailable in this browser':persistence.progress.journeys?`${persistence.progress.journeys} ${persistence.progress.journeys===1?'JOURNEY':'JOURNEYS'} HOME · BEST ${timeLabel(persistence.progress.bestJourneyTime||0)}`:persistence.progress.completions?`${persistence.progress.completions} FLOORS CLEARED · HOME IS STILL AHEAD`:'CAVE → DESERT → TUCSON → HOME';
const titleProgressLabel=()=>persistence.available?'':'Progress unavailable in this browser';
audio.setMuted(muted);audio.setMusicEnabled(persistence.settings.musicEnabled);audio.setMusicState('menu');audio.setPaused(false);renderer.shakeEnabled=persistence.settings.shakeEnabled;
$('pause-button').innerHTML=menuIcon('pause')+'<small>PAUSE</small>';
function menuButtons(){return [...menu.querySelectorAll('button:not(:disabled)')].filter(b=>b.getClientRects().length&&getComputedStyle(b).visibility!=='hidden');}
function focusMenu(moved=false){
 const buttons=menuButtons();if(!buttons.length)return;selected=Math.max(0,Math.min(selected,buttons.length-1));
 const navigating=moved||input.mode==='gamepad';
 buttons.forEach((b,i)=>b.classList.toggle('pad-focus',navigating&&i===selected));
 if(navigating){buttons[selected].focus({preventScroll:true});if(buttons[selected].closest('.panel'))buttons[selected].scrollIntoView({block:'nearest'});}
}
function moveMenu(x,y){
 const buttons=menuButtons();
 selected=findMenuTarget(buttons.map(b=>b.getBoundingClientRect()),selected,{x,y});
 focusMenu(true);
}
function panel(kicker,title,body,buttons,wide=false){
 return '<div class="panel '+(wide?'wide ':'')+(scene==='shop'?'shop-panel':'')+'"><div class="kicker">'+kicker+'</div><h1>'+title+'</h1>'+body+'<div class="menu-stack">'+buttons+'</div></div>';
}
function paintHotTip(){
 const text=$('hot-tip-text');if(text)text.textContent=hotTips.current;
}
function creditReadingOffset(){
 const roll=$('credits-roll'),viewport=roll?.parentElement;
 return roll&&viewport?roll.getBoundingClientRect().top-viewport.getBoundingClientRect().top:null;
}
function positionCredits(offset=null){
 const roll=$('credits-roll'),viewport=roll?.parentElement,current=presentation.current;
 if(!roll||!viewport||current?.kind!=='credits')return;
 if(creditsPaused){
  const reading=creditsReadingPosition(offset??0,viewport.clientHeight);
  roll.style.marginTop=reading.marginTop+'px';roll.style.marginBottom=reading.marginBottom+'px';
  viewport.scrollTop=reading.scrollTop;
 }else{
  if(offset!==null){current.progress=creditsProgress(offset,viewport.clientHeight,roll.scrollHeight);current.elapsed=current.progress*current.duration;}
  roll.style.transform='translateY('+creditsOffset(current.progress,viewport.clientHeight,roll.scrollHeight)+'px)';
 }
}
function renderMenu(preferredAction=null,{resetCredits=false}={}){
 const creditOffset=scene==='credits'&&!resetCredits?creditReadingOffset():null;
 overlay.hidden=scene==='playing'||dramaticScene();overlay.className=canvasScene()==='title'?'title-overlay':story?'story-overlay':scene==='credits'?'credits-overlay':scene==='won'&&game.journeyComplete?'home-overlay':'';
 $('hud').hidden=canvasScene()==='title'||['arriving','ending','credits'].includes(scene)||(canvasScene()==='won'&&game.journeyComplete);$('bottom-hud').hidden=$('hud').hidden;
 if(dramaticScene()){menu.innerHTML='';return;}
 if(story){
  menu.innerHTML=storyMarkup(story,{animate:menu.querySelector('.story-screen')?.dataset.frame!==story.current.id});
  const image=menu.querySelector('.story-screen img');
  if(image){image.addEventListener('error',()=>{image.hidden=true;});if(image.complete&&!image.naturalWidth)image.hidden=true;}
 }else if(scene==='title'){
  const portrait=portraitAsset(persistence.selectedCharacter);
  menu.innerHTML='<div class="title-layout"><img class="hero-otto" data-character="'+persistence.selectedCharacter+'" src="'+escapeText(portrait.src)+'" alt="'+escapeText(portrait.alt)+'"><div class="eyebrow">A LITTLE ADVENTURER. A BIG STOMACHACHE.</div><h1 class="wordmark" aria-label="The Binding of Otto"><span>The Binding of </span><strong>Otto</strong></h1><p class="tagline">A strange cactus. A very bad snack.<br>A wonderfully disgusting adventure.</p><div class="title-actions">'+button('start','ENTER THE CAVE','primary')+button('characters','<strong>Characters &amp; wardrobe</strong><small>'+escapeText(getCharacter(persistence.selectedCharacter).name)+'</small>','secondary character-link')+button('combo','<strong>Combination lab</strong><small>Practice</small>')+'</div><div class="title-links">'+button('controls','HOW TO PLAY','text-button')+button('settings','SETTINGS','text-button')+button('mute',soundLabel(),'text-button')+'</div><div class="title-note" data-title-progress>'+titleProgressLabel()+'</div><div class="title-credit">Made with ❤️ by LinuxDave and family</div><aside class="hero-sticker hot-tip"><strong class="hot-tip-label">HOT TIP</strong><span id="hot-tip-text"></span></aside></div>';
 }else if(scene==='characters'){
  menu.innerHTML=characterMenu(persistence,rosterId);
 }else if(scene==='wardrobe'){
  menu.innerHTML=wardrobeMenu(persistence,rosterId);
 }else if(scene==='paused'){
  menu.innerHTML=panel(game.comboTrial?'COMBINATION LAB · PRACTICE':'TAKE A BREATHER','Puke, paused.','<p>The cave can wait. Your stomach probably can’t.</p>',button('resume','BACK TO THE ICK','primary')+button('restart',game.comboTrial?'Restart this practice':'Restart the whole journey')+button('inventory','Your snacks')+button('controls','How to play')+button('settings','Settings')+button('title','Back to title'));
 }else if(scene==='shop'){
  const items=game.shopItems.map(item=>{const status=game.snackStatus(item.id),art=item.upgradeId?iconSVG(item.upgradeId):menuIcon(({heal:'juice',shield:'shield',boost:'sauce'})[item.id]);return '<button class="shop-item'+(status.ok?'':' unavailable')+(item.permanent?' permanent-item':'')+'" data-action="buy-'+item.id+'" aria-disabled="'+!status.ok+'"><span class="shop-item-art" aria-hidden="true">'+art+'</span><span class="shop-item-heading">'+(item.permanent?'<span class="shop-item-tag">FOR THIS RUN</span>':'')+'<strong>'+escapeText(item.title)+'</strong><span class="shop-price">'+menuIcon('coin')+'<b>'+item.price+'</b><span>COINS</span></span></span><span class="shop-item-detail">'+escapeText(item.detail)+'</span><small>'+escapeText(status.ok?'READY TO BUY':status.reason)+'</small></button>';}).join('');
  menu.innerHTML=panel('SNACK MACHINE · SAFE ENTRANCE','Snack break.','<div class="shop-wallet">'+menuIcon('coin')+'<span>YOUR COINS</span><strong>'+game.coins+'</strong></div><div id="shop-feedback" role="status" aria-live="polite">'+escapeText(shopMessage||'Pick a snack for the road.')+'</div>','<div class="shop-grid">'+items+'</div>'+button('shop-close','BACK TO THE JOURNEY','primary'));
 }else if(scene==='controls'){
  menu.innerHTML=panel('FIELD GUIDE','Small hero. Big ick.','<div class="control-grid"><div class="control-card"><h3>KEYBOARD + MOUSE</h3><div><b>W A S D</b> &nbsp; Move<br><b>Mouse + hold left click</b> &nbsp; Aim + attack<br><b>Arrow keys</b> &nbsp; Aim + attack, too<br><b>Space</b> &nbsp; Fart dash<br><b>E / Enter</b> &nbsp; Use snack machine<br><b>Esc / P</b> &nbsp; Pause<br><b>R</b> &nbsp; Restart journey<br><b>M</b> &nbsp; Sound on / off<br><b>Tab / ↑ ↓ ← → / Enter</b> &nbsp; Menus</div></div><div class="control-card"><h3>XBOX CONTROLLER</h3><div><b>Left stick</b> &nbsp; Move<br><b>Right stick</b> &nbsp; Aim + auto-attack<br><b>RT</b> &nbsp; Attack in last direction<br><b>LT / LB</b> &nbsp; Fart dash<br><b>A</b> &nbsp; Use snack machine<br><b>Menu ☰</b> &nbsp; Pause<br><b>View ⧉</b> &nbsp; Restart journey<br><b>D-pad / left stick</b> &nbsp; Menus<br><b>A / B</b> &nbsp; Confirm / back</div></div></div><p class="control-foot"><b>Find your way home.</b> Clear a room to open its doors, then walk through a doorway. Follow the minimap through the Cave, Desert, and Tucson. Cleared rooms stay safe.</p><p class="control-foot"><b>Grab a snack for the road.</b> A random upgrade waits in the first Cave room. Walk into it to collect it, or leave it behind. Treasure and boss rooms offer more snacks. Later snack machines sell upgrades for 10 coins. Upgrades last for this run. Carry your snacks to the next world. Defeat each boss, collect its snack, and use the exit. The third exit leads home.</p><p class="control-foot"><b>Use the room.</b> Rocks stop movement and shots. Water stops movement, but shots fly across. Shoot cracked crates to make space; a few hide coins. Spend coins at snack machines in the safe Desert and Tucson entrances for healing, a one-hit shield, extra damage against that world’s boss, or an upgrade for this run. Dash dodges attacks, but cannot cross walls or water. Watch for brief enemy wind-ups.</p><p class="control-foot">The combination lab demonstrates ten powerful pairs without saving progress. Pause to read your collected snacks.<br>Sound begins after a click, key press, or controller button when your browser allows it.</p>',button('story-replay',"Otto’s story")+button('back','GOT IT','primary'),true);
 }else if(scene==='settings'){
  menu.innerHTML=panel('MAKE YOURSELF COMFORTABLE','A little less rumble.','<p>Preferences are saved on this browser.<br>Music can be turned off while sound effects stay on.</p><p class="saved-progress" data-progress>'+progressLabel()+'</p><div class="music-credits"><b>Current music</b>'+MUSIC_CREDITS.map(credit=>'<p>'+escapeText(credit)+'</p>').join('')+'</div>',button('mute',soundLabel())+button('music',musicLabel())+button('shake',shakeLabel())+button('back','DONE','primary'));
 }else if(scene==='inventory'){
  const owned=[...game.upgrades].map(id=>UPGRADES.find(u=>u.id===id));
  menu.innerHTML=panel('YOUR QUESTIONABLE SNACKS','A growing stomachache.','<p>'+(game.comboTrial?'Practice grants this pair only.':'Collect snacks from treasure, bosses, and snack machines. Their effects combine and last for this journey.<br>'+(game.starterClaimed?'Starting snack collected.':game.worldIndex===0?'Waiting at the entrance: '+UPGRADES.find(u=>u.id===game.starterId).name+'.':'Starting snack was left in the Cave.'))+'</p><div class="inventory-grid">'+(owned.length?owned.map(u=>'<article><div>'+iconSVG(u.id)+'</div><h3>'+u.name+'</h3><small class="snack-origin">'+(game.comboTrial?'PRACTICE':u.id===game.starterId?'STARTING SNACK':game.upgradeSources?.[u.id]?.source==='shop'?'MACHINE SNACK':'EARNED SNACK')+'</small><p>'+u.detail+'</p></article>').join(''):'<p>No snacks collected. Walk into the glowing item to take it.</p>')+'</div>',button('back','BACK','primary'),true);
 }else if(scene==='lab'){
  const pages=Math.ceil(LABS.length/4);labPage=Math.max(0,Math.min(pages-1,labPage));
  const items=LABS.slice(labPage*4,labPage*4+4).map((lab,i)=>button('lab-'+(labPage*4+i+1),'<strong>'+lab.title+'</strong><small>'+lab.pair+'</small><em>'+lab.detail+'</em>','lab-button')).join('');
  menu.innerHTML=panel('COMBINATION LAB · PRACTICE','Two snacks. Big trouble.','<p>Try ten supported combinations. Practice does not save journey progress.<br>Page '+(labPage+1)+' / '+pages+'</p>','<div class="lab-grid">'+items+'</div>'+(labPage>0?button('lab-prev','← Previous pairs'):'')+(labPage<pages-1?button('lab-next','More pairs →'):'')+button('back','Back'),true);
 }else if(scene==='credits'){
  menu.innerHTML='<div class="credits-screen'+(creditsPaused?' reading-mode':'')+'"><div class="credits-window" tabindex="0" aria-label="End credits. Scroll to read while paused."><div id="credits-roll"><p class="kicker">'+escapeText((game.character?.name||'Otto').toUpperCase())+' MADE IT HOME</p><h1>The Binding of Otto</h1><p class="credits-dedication">Made with ❤️ by LinuxDave and family</p><p>One little adventurer.<br>Three strange worlds.<br>A very questionable lunch.</p><h2>Inspiration</h2><p class="credits-inspiration">Inspired by the greatest game of all time, <strong>The Binding of Isaac</strong>, by Edmund McMillen and Florian Himsl.</p><h2>Art &amp; sound</h2><p>Original game artwork and sound effects<br>created for The Binding of Otto.</p><h2>Music</h2>'+MUSIC_CREDITS.map(credit=>'<p class="credit-music">'+escapeText(credit)+'</p>').join('')+'<h2>Thanks for playing.</h2><p>There’s no place like home.</p><p class="credits-end">THE END</p></div></div><div class="credits-actions">'+button('credits-skip','SKIP CREDITS','primary')+button('credits-replay','Replay credits')+button('credits-pause',creditsPaused?'Continue credits':'Pause credits')+'<small>'+(creditsPaused?'Credits paused. Left stick / mouse wheel / Page Down to read.<br>':'')+'↑ ↓ ← → / D-pad · Choose &nbsp; Enter / A · Confirm &nbsp; Esc / B · Skip</small></div></div>';
 }else if(scene==='dead'||scene==='won'){
  const won=scene==='won',practice=!!game.comboTrial;
  menu.innerHTML=panel(practice?'COMBINATION LAB · PRACTICE':won?'CAVE → DESERT → TUCSON → HOME':'THE LONG WAY HOME',won?(practice?'Well, that was gross.':'Home. At last.'):'Out of stomach.','<p>'+(won?(practice?'A spectacularly questionable combination.<br>Try another pair, or venture into the cave.':'Three strange worlds. Three very bad stomachaches.<br>'+escapeText(game.character?.name||'Otto')+' made it back home.'):'A brave effort. A questionable lunch.<br>One button and you’re back in.')+'</p><div class="run-stats"><span><strong>'+game.kills+'</strong>POPPED</span><span><strong>'+timeLabel(game.time)+'</strong>TIME</span><span><strong>'+game.upgrades.size+'</strong>UPGRADES</span></div>'+(!practice&&won?'<p class="saved-progress" data-progress>'+progressLabel()+'</p>':'')+(!practice&&runUnlocks.size?'<div class="new-unlocks"><strong>NEW IN YOUR COLLECTION</strong>'+[...runUnlocks.values()].map(u=>escapeText(u.name)).join(' · ')+'</div>':''),button('restart',won?(practice?'TRY THIS PAIR AGAIN':'START A NEW JOURNEY'):'TRY AGAIN','primary')+button('characters','Characters &amp; wardrobe')+button('combo','Combination lab · Practice')+(!practice&&won?button('credits','Replay credits'):'')+button('settings','Settings')+button('title','Back to title'));
 }
 if(scene==='characters'||scene==='wardrobe')paintCharacterMenus(menu);
 if(scene==='title')paintHotTip();
 if(scene==='credits')positionCredits(creditOffset);
 selected=Math.max(0,menuButtons().findIndex(b=>b.dataset.action===preferredAction));
 for(const b of menuButtons()){b.addEventListener('click',()=>act(b.dataset.action));b.addEventListener('focus',()=>{selected=menuButtons().indexOf(b);for(const item of menuButtons())item.classList.toggle('pad-focus',input.mode==='gamepad'&&item===b);});}
 if(preferredAction||scene==='credits')menuButtons()[selected]?.focus({preventScroll:true});focusMenu();
}
function say(title,sub='',duration=3.5,room=null){announcementRoom=room;$('announcement').innerHTML=title+(sub?'<small>'+sub+'</small>':'');announcementTime=duration;$('announcement').style.opacity='1';}
function toast(title,sub='',duration=4){rewardPromptRoom=null;$('toast').innerHTML=title+(sub?'<small>'+sub+'</small>':'');toastTime=duration;$('toast').style.opacity='1';}
function start(combo=0,seed,options){
 saveRunProgress();
 story=null;storyReturnScene=null;presentation.clear();game.presentation=null;deferredEvents=[];journeyRecorded=false;creditsPaused=false;
 const characterId=options?.characterId||persistence.selectedCharacter;
 game.reset(combo,seed,options||{characterId,cosmetics:persistence.getCosmetics(characterId)});runUnlocks.clear();runId=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`;saveRunProgress();
 scene='playing';shopMessage='';rewardPromptRoom=null;announcementRoom=null;input.clear();audio.setMusicState('explore',game.worldIndex);audio.setPaused(false);audio.unlock();audio.play('start');hudKey='';announcementTime=0;toastTime=0;lastDashReady=!game.player.dashCD;
 $('announcement').style.opacity='0';$('toast').style.opacity='0';$('dash-status').classList.remove('cooldown');$('dash-status').querySelector('b').textContent='FART DASH';
 renderMenu();updateHUD();
 if(combo){const lab=LABS[Math.max(0,Number(combo)-1)]||LABS[0];toast(lab.title.toUpperCase(),lab.pair+' · Practice only',5);}

}
function beginStory(kind='intro',returnTo=null){
 saveRunProgress();presentation.clear();game.presentation=null;deferredEvents=[];
 warmStory(kind==='intro'?INTRO_STORY:ENDING_STORY);story=new StorySequence(kind);storyReturnScene=returnTo;if(reducedMotion())story.pause();
 scene=kind;input.clear();audio.unlock();audio.setMusicState(kind==='ending'?'credits':'menu',kind==='ending'?game.worldIndex:0);audio.setPaused(false);
 announcementTime=toastTime=0;$('announcement').style.opacity='0';$('toast').style.opacity='0';
 renderMenu(kind==='ending'?'story-skip':'story-next');
}
function finishStory(){
 const kind=story.kind||story.state.kind,back=storyReturnScene;story=null;storyReturnScene=null;input.clear();
 if(kind==='ending'){game.presentation=presentation.begin('credits');finishPresentation('credits');}
 else if(back){scene=back;audio.setMusicState(returnScene==='title'?'menu':game.room?.type==='boss'&&!game.room.bossDefeated?'boss':'explore',game.worldIndex);audio.setPaused(returnScene!=='title');renderMenu('story-replay');}
 else start(0);
}
function updateStory(preferredAction=null){
 if(story.complete){finishStory();return;}
 renderMenu(preferredAction||document.activeElement?.dataset.action||'story-next');
}
function setPause(){if(scene!=='playing')return;saveRunProgress();scene='paused';input.clear();audio.setPaused(true);renderMenu();}
function beginPresentation(kind,details={}){
 game.presentation=presentation.begin(kind,details);scene=game.presentation.scene;input.clear();audio.setPaused(true);
 announcementTime=toastTime=0;rewardPromptRoom=null;announcementRoom=null;$('announcement').style.opacity='0';$('toast').style.opacity='0';renderMenu();
}
function finishPresentation(next){
 scene=next;game.presentation=presentation.current;input.clear();hudKey='';
 if(next==='ending'){beginStory('ending');return;}
 if(next==='credits'){creditsPaused=reducedMotion();audio.setMusicState('credits',game.worldIndex);audio.setPaused(false);renderMenu();}
 else if(next==='playing'){audio.setMusicState('explore',game.worldIndex);audio.setPaused(false);renderMenu();const events=deferredEvents;deferredEvents=[];handleEvents(events);}
 else {deferredEvents=[];audio.setPaused(true);renderMenu();}
}
function updateSettingsLabels(){
 for(const b of menu.querySelectorAll('[data-action="mute"]'))b.innerHTML=buttonContent('mute',soundLabel());
 for(const b of menu.querySelectorAll('[data-action="music"]'))b.innerHTML=buttonContent('music',musicLabel());
 for(const b of menu.querySelectorAll('[data-action="shake"]'))b.innerHTML=buttonContent('shake',shakeLabel());
 for(const label of menu.querySelectorAll('[data-progress]'))label.textContent=progressLabel();
 for(const label of menu.querySelectorAll('[data-title-progress]'))label.textContent=titleProgressLabel();
}
function act(action){
 if(story&&action.startsWith('story-')){
  if(action==='story-skip')story.skip();
  else if(action==='story-next')story.next();
  else if(action==='story-previous')story.previous();
  else if(action==='story-pause'){if(story.state.paused)story.resume();else story.pause();}
  updateStory(action);return;
 }
 if(story&&action!=='mute'&&action!=='title')return;
 if(action==='story-replay'&&scene==='controls'){beginStory('intro','controls');return;}
 if(dramaticScene()&&action!=='mute')return;
 if(scene==='credits'){
  if(action==='credits-skip'){finishPresentation(presentation.skipCredits());return;}
  if(action==='credits-pause'){creditsPaused=!creditsPaused;renderMenu('credits-pause');return;}
  if(action==='credits-replay'){creditsPaused=reducedMotion();game.presentation=presentation.begin('credits');input.clear();renderMenu('credits-replay',{resetCredits:true});return;}
  if(action!=='mute')return;
 }
 if(action==='music'){const enabled=!persistence.settings.musicEnabled;persistence.setSetting('musicEnabled',enabled);audio.setMusicEnabled(enabled);audio.unlock();updateSettingsLabels();return;}
 if(action==='lab-prev'||action==='lab-next'){labPage+=action==='lab-next'?1:-1;renderMenu();return;}
 if(action==='mute'){muted=!muted;audio.setMuted(muted);audio.setMusicEnabled(persistence.settings.musicEnabled);audio.unlock();persistence.setSetting('muted',muted);updateSettingsLabels();return;}
 if(action==='shake'){renderer.shakeEnabled=!renderer.shakeEnabled;persistence.setSetting('shakeEnabled',renderer.shakeEnabled);updateSettingsLabels();return;}
 if(action==='characters'){returnScene=scene;rosterId=persistence.selectedCharacter;scene='characters';input.clear();renderMenu('character-'+rosterId);return;}
 if(action.startsWith('character-')&&scene==='characters'){
  if(action==='character-start'){if(persistence.selectCharacter(rosterId))beginStory('intro');}
  else {rosterId=getCharacter(action.slice(10)).id;persistence.selectCharacter(rosterId);renderMenu(action);}
  return;
 }
 if(action==='wardrobe'&&scene==='characters'&&persistence.availableCharacters().includes(rosterId)){scene='wardrobe';input.clear();renderMenu('cosmetic-hat-'+persistence.getCosmetics(rosterId).hat);return;}
 if(action.startsWith('cosmetic-')&&scene==='wardrobe'){const [,slot,...parts]=action.split('-');persistence.setCosmetic(rosterId,slot,parts.join('-'));renderMenu(action);return;}
 if(action==='start')beginStory('intro');
 else if(action.startsWith('lab-'))start(Number(action.slice(4)));
 else if(action==='restart')start(game.comboTrial||0,undefined,{characterId:game.characterId,cosmetics:persistence.getCosmetics(game.characterId)});
 else if(action==='credits'&&scene==='won'&&!game.comboTrial){creditsPaused=reducedMotion();game.presentation=presentation.begin('credits');scene='credits';input.clear();audio.setMusicState('credits',game.worldIndex);audio.setPaused(false);renderMenu();}
 else if(action==='shop'&&scene==='playing'&&game.nearMachine()){scene='shop';shopMessage='';input.clear();audio.setPaused(true);renderMenu();}
 else if(action==='shop-close'&&scene==='shop'){scene='playing';input.clear();audio.setPaused(false);renderMenu();}
 else if(action.startsWith('buy-')&&scene==='shop'){
  const result=game.buySnack(action.slice(4));
  shopMessage=result.ok?result.item.title+' purchased. '+game.coins+' coins left.':result.reason;
  handleEvents();hudKey='';renderMenu(action);updateHUD();
 }
 else if(action==='resume'){scene='playing';audio.setPaused(false);input.clear();renderMenu();}
 else if(['controls','settings','combo','inventory'].includes(action)){returnScene=scene;scene=action==='combo'?'lab':action;if(action==='combo')labPage=0;input.clear();renderMenu();}
 else if(action==='back'){const previous=scene;scene=previous==='wardrobe'?'characters':returnScene;input.clear();renderMenu(previous==='wardrobe'?'wardrobe':previous==='characters'?'characters':null);}
 else if(action==='title'){saveRunProgress();story=null;storyReturnScene=null;presentation.clear();game.presentation=null;deferredEvents=[];scene='title';input.clear();audio.setMusicState('menu');audio.setPaused(false);$('announcement').style.opacity='0';$('toast').style.opacity='0';renderMenu();}
}
function saveRunProgress(){
 if(!runId||game.comboTrial)return;
 const result=persistence.recordRun({runId,characterId:game.characterId,worldIndex:game.worldIndex,worldsCleared:game.completedWorlds.length,metrics:game.metrics,upgrades:game.upgrades.size,kills:game.kills,coinsCollected:game.metrics.coinsCollected,complete:game.journeyComplete,dead:game.mode==='dead'});
 for(const unlock of result.unlocks)runUnlocks.set(unlock.kind+':'+unlock.id,unlock);
}
function handleEvents(events=game.events.splice(0)){
 if(events.some(e=>['death','win','worldComplete','world','pickup','coin'].includes(e.type)))saveRunProgress();
 const terminal=events.find(event=>event.type==='death'||event.type==='win');
 const bossDefeat=events.find(event=>event.type==='bossDefeated');
 if(terminal){
  if(terminal.type==='win'&&!game.comboTrial&&game.journeyComplete&&!journeyRecorded){persistence.recordJourney({runId,time:game.time,practice:false,characterId:game.characterId});journeyRecorded=true;}
  beginPresentation(terminal.type==='death'?'death':game.comboTrial?'practice-victory':'arrival');
 }else if(bossDefeat)beginPresentation('boss-defeat',{boss:bossDefeat.enemy});
 for(const event of events){
  if(terminal&&!['death','win','worldComplete'].includes(event.type))continue;
  const pan=event.x?Math.max(-.7,Math.min(.7,(event.x-960)/960)):0;
  if(presentation.current&&['cleared','reward','pickup','combo'].includes(event.type)){if(!terminal)deferredEvents.push(event);continue;}
  const cue=eventSound(event);if(cue&&!(game.comboTrial&&['gateClose','gateOpen'].includes(cue)))audio.play(cue,{pan,ui:event.type==='purchase'});
  if(event.type==='coin'||event.type==='purchase')hudKey='';
  if(event.type==='heal'&&event.source==='pickup'){toast('A LITTLE RELIEF','One heart restored.',2);hudKey='';}
  if(event.type==='shield'){audio.play('pickup',{pan});toast('SHIELD POPPED','That hit is on the house.',2);hudKey='';}
  if(event.type==='room'){
   const room=event.room||game.room;hudKey='';audio.setMusicState(room?.type==='boss'&&!room.bossDefeated?'boss':'explore',game.worldIndex);
   if(rewardPromptRoom!==null&&rewardPromptRoom!==room){rewardPromptRoom=null;toastTime=0;$('toast').style.opacity='0';}
   if(announcementRoom!==null&&announcementRoom!==room){announcementRoom=null;announcementTime=0;$('announcement').style.opacity='0';}
  }

  if(event.type==='cleared')hudKey='';
  if(event.type==='reward')hudKey='';
  if(event.type==='pickup'){if(event.upgrade)toast((event.source==='starter'?'STARTING SNACK · ':'')+event.upgrade.name.toUpperCase(),event.upgrade.detail,5);else toast('A LITTLE RELIEF','One heart restored.',2);hudKey='';announcementTime=0;}
  if(event.type==='combo')toast('✦ '+(event.title||'A VERY BAD COMBINATION').toUpperCase(),event.detail||'Your snacks work together. Let it rip!',6);
  if(event.type==='boss')say((event.name||game.world.bossName).toUpperCase(),'',3);
  if(event.type==='worldComplete')persistence.recordCompletion({runId:runId+':'+event.worldIndex,time:event.time,seed:event.seed,worldIndex:event.worldIndex,characterId:game.characterId});
  if(event.type==='world'){input.clear();hudKey='';say((event.index+1)+' / 3 · '+event.world.name.toUpperCase(),event.world.subtitle,4);toast('A LITTLE BREATHER','Two hearts restored. Your snacks come with you.',4);}
 }
}
function updateHUD(){
 const p=game.player,room=game.room;
 const nearMachine=game.nearMachine();
 const key=[scene,game.characterId,p.hp,game.worldIndex,game.roomId,room?.cleared,game.kills,[...game.upgrades].join(),game.reward?.id,!!game.exit,input.mode,game.coins,game.shieldCharges,game.bossBoost,nearMachine].join('|');
 if(key!==hudKey){
  hudKey=key;$('hearts').innerHTML=Array.from({length:p.maxHp||6},(_,i)=>'<i class="heart '+(i>=p.hp?'empty':'')+'"></i>').join('');$('hearts').setAttribute('aria-label',p.hp+' of '+(p.maxHp||6)+' health');
  $('character-label').textContent=game.character.name.toUpperCase();
  $('health-caption').textContent=p.hp>4?'FEELING MOSTLY FINE':p.hp>2?'A LITTLE QUEASY':'BAD TUMMY DAY';
  $('coin-value').textContent=game.coins;$('coin-count').setAttribute('aria-label',game.coins+' coins');$('shield-status').hidden=!game.shieldCharges;$('boss-boost-status').hidden=!game.bossBoost;
  $('floor-label').textContent=game.comboTrial?'COMBINATION LAB · PRACTICE':(game.worldIndex+1)+' / 3 · '+game.world.short;
  const slots=upgradeSlots(game,UPGRADES);
  $('loadout').innerHTML=slots.map(({item:u})=>'<div class="held-upgrade" title="'+escapeText(u.name+': '+u.detail)+'" role="img" aria-label="'+escapeText(u.name)+'">'+iconSVG(u.id)+'</div>').join('');
  $('hint').textContent=scene==='playing'&&nearMachine?(input.mode==='gamepad'?'A · USE SNACK MACHINE':'E / ENTER · USE SNACK MACHINE'):'';
  $('dash-status').querySelector('small').textContent=input.mode==='gamepad'?'LT / LB':'SPACE';
 }
 const ready=p.dashCD<=0;if(ready!==lastDashReady){$('dash-status').classList.toggle('cooldown',!ready);$('dash-status').querySelector('b').textContent=ready?'FART DASH':'CATCHING BREATH';lastDashReady=ready;}
}
$('pause-button').addEventListener('click',setPause);
document.addEventListener('pointerdown',()=>audio.unlock(),{passive:true});
document.addEventListener('keydown',()=>audio.unlock(),{passive:true});
window.addEventListener('blur',()=>{presentationFocused=false;setPause();audio.setPaused(true);});
window.addEventListener('focus',()=>{presentationFocused=true;last=performance.now();if(!document.hidden&&(scene==='playing'||scene==='credits'||!!story||canvasScene()==='title'))audio.setPaused(false);});
document.addEventListener('visibilitychange',()=>{last=performance.now();if(document.hidden){setPause();audio.setPaused(true);}else if(presentationFocused&&(scene==='playing'||scene==='credits'||!!story||canvasScene()==='title'))audio.setPaused(false);});
window.addEventListener('resize',()=>renderer.resize());
function tick(now){
 const elapsed=Math.max(0,(now-last)/1000);last=now;const dt=Math.min(elapsed,1/30);clock+=dt;
 const actions=input.update(game.player,dt);
 if(actions.connected||actions.disconnected){$('controller-toast').textContent=actions.connected?'Controller connected · A to confirm · B to go back':(presentation.current?'Controller disconnected · Keyboard still works':'Controller disconnected · Game paused · Keyboard still works');padToastTime=4;$('controller-toast').style.opacity='1';if(actions.disconnected){setPause();if(story){story.pause();renderMenu('story-pause');}}focusMenu();}
 if(input.mode==='gamepad'&&(actions.confirm||actions.pause||actions.fire))audio.unlock();
 $('input-label').textContent=(input.mode==='gamepad'?'XBOX CONTROLLER':'KEYBOARD + MOUSE')+(!audio.unlocked?' · PRESS A KEY / CLICK FOR SOUND':audio.getStats().musicErrors?.length?' · MUSIC COULD NOT LOAD':'');
 if(actions.mute)act('mute');
 if(story){
  if(!document.hidden&&presentationFocused&&!actions.connected){
   if(actions.menuX||actions.menuY)moveMenu(actions.menuX,actions.menuY);
   if(actions.back)act('story-skip');
   else if(actions.pause)act('story-pause');
   else if(actions.confirm)menuButtons()[selected]?.click();
  }
  if(story&&story.advance(dt,{suspended:document.hidden||!presentationFocused}))updateStory();
 }else if(presentation.current){
  const suspended=document.hidden||!presentationFocused||creditsPaused;
  const next=presentation.advance(dt,suspended);game.presentation=presentation.current;
  if(next)finishPresentation(next);
  else if(scene==='credits'&&!document.hidden&&presentationFocused&&!actions.connected){
   if(creditsPaused&&Math.abs(actions.moveY)>.2){const viewport=$('credits-roll')?.parentElement;if(viewport)viewport.scrollTop+=actions.moveY*dt*520;}
   else if(actions.menuX||actions.menuY)moveMenu(actions.menuX,actions.menuY);
   if(actions.confirm)menuButtons()[selected]?.click();
   if(actions.back)act('credits-skip');
   else if(actions.pause)act('credits-pause');
  }
  if(scene==='credits'&&!creditsPaused)positionCredits();
 }else if(scene==='playing'){
  if(actions.pause)setPause();
  else if(actions.restart)start(game.comboTrial||0,undefined,{characterId:game.characterId,cosmetics:persistence.getCosmetics(game.characterId)});
  else if(actions.interact&&game.nearMachine())act('shop');
  else {game.update(dt,actions);handleEvents();}
 }else{
  if(actions.menuX||actions.menuY)moveMenu(actions.menuX,actions.menuY);
  if(actions.confirm&&!(actions.connected&&['shop','dead','won'].includes(scene)))menuButtons()[selected]?.click();
  if(actions.back){if(scene==='shop')act('shop-close');else if(parentMenu())act('back');else if(scene==='paused')act('resume');else if(scene==='dead'||scene==='won')act('title');}
  else if(actions.pause&&scene==='shop')act('shop-close');
  else if(actions.pause&&scene==='paused')act('resume');
  if(actions.restart&&['paused','dead','won'].includes(canvasScene()))start(game.comboTrial||0,undefined,{characterId:game.characterId,cosmetics:persistence.getCosmetics(game.characterId)});
 }
 if(hotTips.advance(elapsed,scene==='title'&&!document.hidden&&presentationFocused))paintHotTip();
 audio.update(dt);updateHUD();
 if(scene==='playing'){announcementTime-=dt;toastTime-=dt;$('announcement').style.opacity=announcementTime>0?'1':'0';$('toast').style.opacity=toastTime>0?'1':'0';}
 if(padToastTime>0){padToastTime-=dt;if(padToastTime<=0)$('controller-toast').style.opacity='0';}
 const before=performance.now();renderer.draw(game,clock,canvasScene(),input.mode);const drawMs=performance.now()-before;
 if(elapsed>0&&!document.hidden){frameTimes.push(elapsed*1000);drawTimes.push(drawMs);if(frameTimes.length>600){frameTimes.shift();drawTimes.shift();}}
 metricTimer+=dt;if(metricTimer>1){
  metricTimer=0;if(scene==='playing')saveRunProgress();const mean=frameTimes.reduce((a,b)=>a+b,0)/(frameTimes.length||1),sorted=[...frameTimes].sort((a,b)=>a-b),drawMean=drawTimes.reduce((a,b)=>a+b,0)/(drawTimes.length||1),rooms=game.floor?.rooms||[];
  canvas.dataset.performance=JSON.stringify({fps:Math.round(1000/mean),frames:frameTimes.length,p95FrameMs:+(sorted[Math.floor(sorted.length*.95)]||0).toFixed(2),meanDrawMs:+drawMean.toFixed(2),resolution:canvas.width+'x'+canvas.height});
  canvas.dataset.audio=JSON.stringify(audio.getStats());
  canvas.dataset.state=JSON.stringify({scene,story:story?.state||null,characterId:game.characterId,cosmetics:game.player.cosmetics,unlockedCharacters:persistence.availableCharacters(),presentation:game.presentation?{kind:game.presentation.kind,progress:+game.presentation.progress.toFixed(3),paused:document.hidden||!presentationFocused||creditsPaused}:null,world:game.world.id,worldIndex:game.worldIndex,worldsCleared:game.completedWorlds.length,journeyComplete:game.journeyComplete,practice:game.comboTrial||0,floor:game.floor?.seed,room:game.roomId,roomName:game.room?.name,roomType:game.room?.type,pattern:game.room?.pattern,totalRooms:rooms.length,visited:rooms.filter(r=>r.visited).length,cleared:rooms.filter(r=>r.cleared).length,rewardsClaimed:rooms.filter(r=>r.rewardClaimed).length,starterId:game.starterId,starterClaimed:game.starterClaimed,rewardSource:game.reward?.source||null,reward:game.reward?.id||null,exit:!!game.exit,coins:game.coins,shieldCharges:game.shieldCharges,bossBoost:game.bossBoost,machine:!!game.machine,nearMachine:game.nearMachine(),enemies:game.enemies.length,hp:game.player.hp,kills:game.kills,upgrades:[...game.upgrades],x:Math.round(game.player.x),y:Math.round(game.player.y),time:+game.time.toFixed(2),shots:game.shots.length,metrics:game.metrics});
 }
 requestAnimationFrame(tick);
}
warmStory([INTRO_STORY[0],ENDING_STORY[0]]);renderMenu();loadHotTips().then(tips=>{hotTips.setTips(tips);if(scene==='title')paintHotTip();});renderer.ready.then(()=>requestAnimationFrame(tick));
if(new URLSearchParams(location.search).has('verify'))import('./verification.js').then(({installVerification})=>installVerification({game,input,audio,start,act,getScene:()=>scene,canvas,persistence,renderer,endVerification:()=>{runId='';runUnlocks.clear();renderMenu();}}));
