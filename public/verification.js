// Opt-in local review only. Fixtures are deliberately exposed as UI actions.
import {DIRECTIONS,isFree,safePosition,movementObstacles} from './floor.js';
import {encounterTypes} from './enemies.js';
import {WORLDS,BOSS_ROSTERS,BOSS_DEFINITIONS} from './worlds.js';
import {drawGameplayOtto} from './character-art.js';
import {roomLoot} from './minimap.js';
import {UPGRADES,COMBINATIONS,ARENA} from './model.js';
import {SAVE_KEY,Persistence} from './persistence.js';
import {OttoAudio} from './audio.js';
import {installGateFourVerification} from './verification-gate4.js';
import {installRevisionVerification} from './verification-revisions.js';
import {installMenuArtVerification} from './verification-menu-art.js';
import {installFocusVerification} from './verification-focus.js';
import {installStoryVerification} from './verification-story.js';
import {findMenuTarget} from './menu-navigation.js';
export function installVerification({game,input,audio,start,act,getScene,canvas,persistence,renderer,endVerification}){
 const verificationSaveKey='binding-of-otto.local-verification.v2';
 const fixtureStorage={getItem:()=>localStorage.getItem(verificationSaveKey),setItem:(_key,value)=>localStorage.setItem(verificationSaveKey,value)};
 const panel=document.createElement('section');panel.id='verification-panel';
 panel.style.cssText='width:min(1100px,96vw);margin:24px auto;padding:20px;border:2px solid #d0b779;border-radius:12px;background:#18232a;color:#edf2dc;font:14px/1.5 monospace';
 panel.innerHTML='<h2>GATE FIVE · LOCAL VERIFICATION</h2><p>Simulated controller and deterministic game fixtures. This does not test physical Xbox hardware. Stress and review scenes grant invulnerability. Tests use a separate save key. Your actual preferences, collection and completion records are never written by these fixtures.</p><div style="display:flex;gap:10px;flex-wrap:wrap"><button id="verification-controls">Run controller and floor checks</button><button id="verification-music">Check music transitions</button><button id="verification-stress">Run 30-second stress</button><button id="verification-room">Review cover room</button><button id="verification-desert">Review desert</button><button id="verification-city">Review Tucson</button><button id="verification-boss">Review cave boss</button><button id="verification-desert-boss">Review desert boss</button><button id="verification-city-boss">Review city boss</button><button id="verification-home">Review arrival home</button><button id="verification-treasure">Review treasure</button><button id="verification-stop" disabled>Stop checks</button></div><pre id="verification-report" style="white-space:pre-wrap;overflow-wrap:anywhere" aria-live="polite">Ready. Keep this page visible during checks.</pre>';
 document.body.append(panel);for(const b of panel.querySelectorAll('button'))b.style.cssText='padding:10px 14px;border:1px solid #a4bf7f;border-radius:6px;background:#cadf99;color:#20302b;font:700 13px sans-serif';
 const output=panel.querySelector('pre'),buttons=[...panel.querySelectorAll('button')],stop=panel.querySelector('#verification-stop');
 for(const [id,label]of [['flight','Check bat flight'],['quiet','Review one-monster room'],['crowded','Review fifteen-monster room'],['economy','Check crate coins and machines'],['machine','Review snack machine'],['playtest','Run playtest revision checks'],['character','Review character room'],['character-sheet','Review eight character directions'],['boss-lineup','Review all nine bosses'],['next-boss','Review next boss'],['death','Review death animation'],['credits','Review end credits'],['fx-coin','Hear coin pickup'],['fx-heal','Hear heart gulp'],['fx-dash','Hear fart dash'],['fx-gateClose','Hear gates close'],['fx-gateOpen','Hear gates open']]){const b=document.createElement('button');b.id='verification-'+id;b.textContent=label;b.style.cssText=buttons[0].style.cssText;panel.querySelector('div').append(b);buttons.push(b);}
 let busy=false,cancelled=false,pad=null,assertions=[],originalProvider,originalUpdate,originalMuted,originalData,originalStored,originalStorageProvider,originalPlayerStored;
 const frame=()=>new Promise((resolve,reject)=>requestAnimationFrame(t=>cancelled?reject(Error('Stopped by user.')):document.hidden?reject(Error('Page hidden; rerun in foreground.')):resolve(t)));
 const frames=async(n=2)=>{for(let i=0;i<n;i++)await frame();};
 const wait=async(seconds)=>{const end=performance.now()+seconds*1000;while(performance.now()<end)await frame();};
 const check=(name,passed,detail='')=>{assertions.push({name,passed:!!passed,...(detail?{detail}:{})});output.textContent=assertions.map(a=>(a.passed?'PASS ':'FAIL ')+a.name).join('\n');};
 const click=action=>{const b=document.querySelector('#menu-content [data-action="'+action+'"]');if(!b)throw Error('Missing menu action '+action);b.click();};
 const makePad=()=>({index:0,id:'Simulated Xbox standard controller; NOT hardware',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0,touched:false}))});
 const neutral=()=>{if(pad){pad.axes=[0,0,0,0];for(const b of pad.buttons){b.pressed=false;b.value=0;}}};
 const hold=(i,value)=>{pad.buttons[i].pressed=value;pad.buttons[i].value=value?1:0;};
 const press=async i=>{hold(i,true);await frames();hold(i,false);await frames();};
 const key=async code=>{window.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}));await frames();window.dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true}));await frames();};
 const choose=async action=>{
  while(/^lab-\d+$/.test(action)&&!document.querySelector('#menu-content [data-action="'+action+'"]')){if(!document.querySelector('[data-action="lab-next"]'))throw Error('Missing practice page');await choose('lab-next');}
  for(let step=0;step<40;step++){
   if(document.activeElement?.dataset.action===action){await press(0);return;}
   const elements=[...document.querySelectorAll('#menu-content button:not(:disabled)')].filter(b=>b.getClientRects().length&&getComputedStyle(b).visibility!=='hidden');
   const current=elements.indexOf(document.activeElement),target=elements.findIndex(b=>b.dataset.action===action);
   if(target<0)throw Error('Missing enabled action '+action);
   if(current<0){await press(13);continue;}
   const records=elements.map(b=>b.getBoundingClientRect()),queue=[[current,[]]],seen=new Set([current]);let path;
   for(let index=0;index<queue.length;index++){
    const [at,route]=queue[index];if(at===target){path=route;break;}
    for(const [button,x,y] of [[15,1,0],[13,0,1],[14,-1,0],[12,0,-1]]){const next=findMenuTarget(records,at,{x,y});if(!seen.has(next)){seen.add(next);queue.push([next,[...route,button]]);}}
   }
   if(!path?.length)throw Error('No spatial controller route to '+action);
   await press(path[0]);
  }
  throw Error('Controller cannot focus '+action);
 };
 const snapshot=()=>({game:{scene:getScene(),world:game.world.id,worldIndex:game.worldIndex,completedWorlds:game.completedWorlds,journeyComplete:game.journeyComplete,floor:game.floor.seed,rooms:game.floor.rooms.length,visited:game.floor.rooms.filter(r=>r.visited).length,cleared:game.floor.rooms.filter(r=>r.cleared).length,upgrades:[...game.upgrades],metrics:{...game.metrics}},audio:audio.getStats(),performance:JSON.parse(canvas.dataset.performance||'{}'),platform:{userAgent:navigator.userAgent,hardwareConcurrency:navigator.hardwareConcurrency,devicePixelRatio,viewport:{width:innerWidth,height:innerHeight},canvas:{width:canvas.width,height:canvas.height,cssWidth:canvas.clientWidth,cssHeight:canvas.clientHeight}}});
 const run=async(kind,fn,{liveInput=false}={})=>{
  if(busy)return;busy=true;cancelled=false;assertions=[];buttons.forEach(b=>b.disabled=b!==stop);panel.dataset.running='true';panel.dataset.result='running';
  originalProvider=input.getGamepads;originalUpdate=game.update;originalMuted=audio.getStats().muted;originalData=JSON.stringify(persistence.data);originalPlayerStored=localStorage.getItem(SAVE_KEY);originalStorageProvider=persistence.storageProvider;originalStored=localStorage.getItem(verificationSaveKey);persistence.data=JSON.parse(originalData);persistence.storageProvider=()=>fixtureStorage;
  pad=makePad();input.getGamepads=liveInput?originalProvider:()=>pad?[pad]:[];persistence.selectCharacter('otto');start(0,90708);act('title');audio.unlock();document.getElementById('shell').scrollIntoView({block:'start'});
  try{await frames(4);const evidence=await fn();const report={kind,status:assertions.every(a=>a.passed)?'PASS':'FAIL',physicalXboxTested:false,fixtureNote:'Opt-in production-model fixtures; '+(liveInput?'normal keyboard and connected controller input remains available.':'controller input is simulated.')+' All save writes use an isolated local verification key; actual player storage is untouched.',assertions,...evidence,...snapshot()};output.textContent=JSON.stringify(report,null,2);output.setAttribute('data-'+kind,JSON.stringify(report));panel.dataset.result=report.status;}
  catch(error){const report={kind,status:'ERROR',error:error.message,assertions,...snapshot()};output.textContent=JSON.stringify(report,null,2);output.setAttribute('data-'+kind,JSON.stringify(report));panel.dataset.result='ERROR';}
  finally{game.update=originalUpdate;neutral();input.getGamepads=originalProvider;input.clear();start(0,90708);act('title');if(audio.getStats().muted!==originalMuted)act('mute');persistence.data=JSON.parse(originalData);renderer.shakeEnabled=persistence.settings.shakeEnabled;audio.setMusicEnabled(persistence.settings.musicEnabled);if(originalStored===null)localStorage.removeItem(verificationSaveKey);else localStorage.setItem(verificationSaveKey,originalStored);persistence.storageProvider=originalStorageProvider;endVerification();pad=null;busy=false;buttons.forEach(b=>b.disabled=b===stop);panel.dataset.running='false';const report=JSON.parse(output.getAttribute('data-'+kind)||'{}');const untouched=localStorage.getItem(SAVE_KEY)===originalPlayerStored&&JSON.stringify(persistence.data)===originalData;report.assertions??=[];report.assertions.push({name:'Actual player save and in-memory collection remain unchanged',passed:untouched});report.playerSaveUntouched=untouched;if(!untouched)report.status='FAIL';output.textContent=JSON.stringify(report,null,2);output.setAttribute('data-'+kind,JSON.stringify(report));panel.dataset.result=report.status;}
 };
 const settle=async({skipCredits=false,skipEnding=true}={})=>{await frames(2);const deadline=performance.now()+7000;while(['dying','boss-defeated','arriving','celebrating'].includes(getScene())){if(performance.now()>deadline)throw Error('Presentation did not finish in seven seconds: '+getScene());await frame();}if(skipEnding&&getScene()==='ending'){act('story-skip');await frames(2);}if(skipCredits&&getScene()==='credits'){act('credits-skip');await frames(2);}};
 const clear=()=>{for(const e of [...game.enemies]){e.spawn=0;game.hitEnemy(e,9999);}};
 const collect=async()=>{await settle();const reward=game.reward;if(!reward)throw Error('Expected room reward');Object.assign(game.player,{x:reward.x,y:reward.y,vx:0,vy:0});await frames(3);};
 const walk=async direction=>{await settle();const target=game.room.doors[direction],d=DIRECTIONS[direction],point={N:[960,268],S:[960,902],E:[1717,585],W:[203,585]}[direction];Object.assign(game.player,{x:point[0],y:point[1],vx:0,vy:0});game.transitionCD=0;pad.axes=[d.dx,d.dy,0,0];await frames(3);neutral();check('Door '+direction+' enters '+target,game.roomId===target);};
 async function controls(){
  check('Simulated standard controller connects',input.connected);await press(0);check('Title A opens the illustrated intro',getScene()==='intro');await press(1);check('Skipping the intro starts a normal floor',getScene()==='playing'&&!game.comboTrial);
  const x=game.player.x;pad.axes=[1,0,0,-1];await wait(.25);check('Left stick moves and right stick fires upward',game.player.x>x+35&&game.player.aimY<-.95&&game.metrics.shots>0);neutral();
  const shots=game.metrics.shots;hold(7,true);await wait(.3);hold(7,false);check('RT fires in last direction',game.metrics.shots>shots&&game.player.aimY<-.95);await press(6);check('LT dashes',game.metrics.dashes>0);
  await press(9);const t=game.time;await wait(.1);check('Menu pauses simulation',getScene()==='paused'&&game.time===t);await press(1);check('B resumes',getScene()==='playing');
  await press(9);await choose('controls');check('D-pad and A open controls',getScene()==='controls');await press(1);check('B returns from controls',getScene()==='paused');
  await choose('inventory');check('Controller opens readable inventory',getScene()==='inventory');await press(1);await choose('settings');check('Controller opens settings',getScene()==='settings');const muted=audio.getStats().muted;await choose('mute');check('Controller toggles sound',audio.getStats().muted!==muted);await choose('mute');const musicEnabled=audio.getStats().musicEnabled;await choose('music');check('Music switches independently of effects',audio.getStats().musicEnabled!==musicEnabled&&audio.getStats().muted===muted);await choose('music');const shake=renderer.shakeEnabled;await choose('shake');check('Controller toggles shake',renderer.shakeEnabled!==shake);check('Settings survive a new persistence reader',new Persistence(fixtureStorage).settings.shakeEnabled===!shake);await choose('shake');await press(1);await press(1);
  pad=null;await frames(3);check('Disconnect pauses active play',getScene()==='paused'&&!input.connected);pad=makePad();await frames(3);await press(0);check('Reconnect A resumes',getScene()==='playing');
  await key('KeyP');check('P pauses',getScene()==='paused');await key('Escape');check('Escape resumes',getScene()==='playing');await key('KeyR');check('R restarts fresh',game.time<.3&&game.upgrades.size===0&&game.player.hp===6);
  const kx=game.player.x;window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyD'}));window.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowRight'}));await wait(.25);window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyD'}));window.dispatchEvent(new KeyboardEvent('keyup',{code:'ArrowRight'}));check('Keyboard movement and arrow firing work',game.player.x>kx+35&&game.metrics.shots>0);
  start(0,170773);await frames(3);game.player.invuln=100000;check('Normal graph contains 12–16 rooms',game.floor.rooms.length>=12&&game.floor.rooms.length<=16);check('Starter is a reachable pickup before any upgrade is equipped',game.upgrades.size===0&&game.reward?.source==='starter'&&isFree(game.reward.x,game.reward.y,32,game.obstacles));check('Starting floor adds one starter to treasure and boss rewards',game.floor.rooms.filter(r=>r.rewardId).length===3);await collect();check('Walking into starter equips one upgrade',game.upgrades.size===1&&game.starterClaimed&&!game.reward);
  const root=game.room,dir=Object.keys(root.doors)[0];await walk(dir);const first=game.room,firstPopulation=game.enemies.length;check('Encounter locks door travel',!game.travel(DIRECTIONS[dir].opposite)&&firstPopulation>=1&&firstPopulation<=15);clear();await frames(3);check('Ordinary clear awards no upgrade',first.cleared&&!game.reward&&game.upgrades.size===1);await walk(DIRECTIONS[dir].opposite);check('Starter cannot be collected twice on revisit',!game.reward&&game.upgrades.size===1);await walk(dir);check('Cleared revisit stays empty',game.enemies.length===0&&game.room.cleared);
  const completed=persistence.progress.completions,journeys=persistence.progress.journeys,journeyEvidence=[];
  for(let world=0;world<3;world++){
   check('World '+world+' has the right identity',game.world.id===WORLDS[world].id);const seen=new Set(),populations=world===0?{[first.id]:firstPopulation}:{};
   async function explore(){const room=game.room;seen.add(room.id);if(room.type==='combat'&&game.enemies.length)populations[room.id]=game.enemies.length;clear();await frames(2);if(game.reward)await collect();for(const [d,id]of Object.entries(room.doors))if(!seen.has(id)){await walk(d);await explore();await walk(DIRECTIONS[d].opposite);}}
   await explore();check('Every '+game.world.short+' room supports travel and backtracking',seen.size===game.floor.rooms.length);
   check('One-monster relief and fifteen-monster pressure exist on world '+world,Math.min(...Object.values(populations))===1&&Math.max(...Object.values(populations))===15);
   check('Exactly two earned snacks on world '+world,game.floor.rooms.filter(r=>r.type!=='start'&&r.rewardClaimed).length===2&&game.upgrades.size===1+(world+1)*2);
   const worldFloor=game.floor;journeyEvidence.push({world:game.world.id,rooms:seen.size,seed:worldFloor.seed,populations,starterClaimed:game.starterClaimed,upgrades:[...game.upgrades]});game.enterRoom(worldFloor.bossId);await frames(2);
   check('Boss revisit cannot be farmed in world '+world,game.enemies.length===0&&!game.reward);check('World '+world+' exit is safely placed',isFree(game.exit.x,game.exit.y,32,game.obstacles));Object.assign(game.player,{x:game.exit.x,y:game.exit.y,vx:0,vy:0});await frames(4);await settle({skipCredits:true});
   check('World '+world+' completion saved once',persistence.progress.completions===completed+world+1);
   if(world<2)check('Exit carries health and upgrades to next world without another starter',getScene()==='playing'&&game.worldIndex===world+1&&game.upgrades.size===1+(world+1)*2&&game.room.type==='start'&&!game.reward);
  }
  check('Final Tucson exit reaches home and victory',getScene()==='won'&&game.journeyComplete);check('Only whole journey records arrival home',persistence.progress.journeys===journeys+1&&new Persistence(fixtureStorage).progress.journeys===journeys+1);
  await press(0);check('Victory A restarts in cave with no snacks',getScene()==='playing'&&game.worldIndex===0&&game.upgrades.size===0);
  game.player.invuln=0;game.hurt(10);await settle();check('Lethal damage opens death menu',getScene()==='dead');await press(0);check('Death A restarts',getScene()==='playing'&&game.player.hp===6);await press(8);check('View immediately restarts',game.time<.3);
  await press(9);await choose('title');await choose('combo');check('Controller opens practice pair selector',getScene()==='lab');for(let pair=1;pair<=COMBINATIONS.length;pair++){await choose('lab-'+pair);check('Practice pair '+pair+' equips exactly two upgrades',game.comboTrial===pair&&game.upgrades.size===2);game.player.invuln=1000;clear();await settle();check('Practice '+pair+' victory saves no floor',getScene()==='won'&&persistence.progress.completions===completed+3&&persistence.progress.journeys===journeys+1);await choose('combo');}
  await press(1);check('B leaves practice selector',getScene()==='won');
  check('Music and effects subsystem unlocked',audio.getStats().state==='running'&&audio.getStats().effectsPlayed>0);check('Canvas draws with a 1080p backing store',canvas.width>=1920&&canvas.height>=1080);
  return {journeyEvidence,catalogSize:UPGRADES.length,practicePairs:COMBINATIONS.length};
 }
 async function music(){
  if(audio.getStats().muted)act('mute');if(!audio.getStats().musicEnabled)act('music');start(0,1901);
  const ready=async id=>{const until=performance.now()+20000;while(performance.now()<until&&(audio.getStats().musicLoading||audio.getStats().currentTrack!==id))await frame();await wait(.3);return audio.getStats();};
  const musicEvidence=[];
  for(const [index,id]of ['cave','desert','tucson'].entries()){
   if(index){game.createWorld(index,1901+index);game.enterRoom(game.floor.startId);}await frames(3);game.player.invuln=100000;
   let a=await ready(id);check(id+' exploration plays its own decoded music',a.currentTrack===id&&a.musicWorldIndex===index&&!a.musicErrors.length);
   const position=a.musicPosition;game.enterRoom(game.floor.rooms.find(r=>r.type==='combat').id);await wait(.3);a=audio.getStats();check(id+' room travel preserves the music position',a.currentTrack===id&&a.musicPosition>=position);
   game.enterRoom(game.floor.bossId);await frames(3);a=await ready(id+'-boss');check(id+' boss plays its distinct boss theme',a.currentTrack===id+'-boss'&&a.musicState==='boss');musicEvidence.push({world:id,explore:id,boss:a.currentTrack});
   clear();await settle();a=await ready(id);check(id+' boss defeat returns to exploration',a.currentTrack===id&&a.musicState==='explore');check(id+' exploration resumes instead of restarting',a.musicPosition>=position);
  }
  await press(9);check('Pause quiets music and stops active effects',audio.getStats().paused);await press(1);act('mute');check('Mute reaches audio master',audio.getStats().muted);act('mute');
  act('music');check('Music-only switch preserves sound effects',!audio.getStats().musicEnabled&&!audio.getStats().muted);act('music');
  game.journeyComplete=true;game.mode='won';game.emit('win');await settle({skipEnding:false});let a=await ready('tucson');check('Homecoming uses the warm Tucson theme',getScene()==='ending'&&a.musicState==='credits'&&a.currentTrack==='tucson');act('story-skip');await frames(3);check('Credits keep homecoming music continuous',audio.getStats().currentTrack==='tucson');act('credits-skip');act('title');await ready('cave');
  check('Title returns to the quiet cave theme',audio.getStats().musicState==='menu'&&audio.getStats().currentTrack==='cave');
  check('All six music files decode without errors',Object.keys(audio.getStats().musicTracks).length===6&&Object.values(audio.getStats().musicTracks).every(t=>t.status==='ready')&&!audio.getStats().musicErrors.length);
  return {musicEvidence,audio:audio.getStats(),audibleQualityReviewedByHuman:false};
 }
 async function economy(){
  start(0,41871);await frames(3);game.player.invuln=100000;check('Cave begins with zero coins and no machine',game.coins===0&&!game.machine);
  const cave=game.floor,crates=cave.rooms.flatMap(r=>r.obstacles.filter(o=>o.type==='breakable')),stashes=crates.filter(o=>o.coinValue>0);
  check('Only a small share of crates hides coins',stashes.length>0&&stashes.length<=Math.ceil(crates.length*.25));
  const emptyRoom=cave.rooms.find(r=>r.obstacles.some(o=>o.type==='breakable'&&!o.coinValue));game.enterRoom(emptyRoom.id);clear();await frames(2);check('Clearing a room does not award coins',game.coins===0&&!game.pickups.some(p=>p.type==='coin'));
  game.damageObstacle(game.obstacles.find(o=>o.type==='breakable'&&!o.coinValue),999);await frames(2);check('An empty crate awards no coins',game.coins===0&&!game.pickups.some(p=>p.type==='coin'));
  const stashRoom=cave.rooms.find(r=>r.obstacles.some(o=>o.coinValue>0));game.enterRoom(stashRoom.id);clear();await frames(2);const crate=game.obstacles.find(o=>o.coinValue>0),stashValue=crate.coinValue;game.damageObstacle(crate,999);await frames(2);
  check('Breaking a hidden stash creates a reachable coin pickup',game.pickups.some(p=>p.type==='coin'&&p.value===stashValue&&isFree(p.x,p.y,25,game.obstacles))&&game.coins===0);
  game.enterRoom(cave.startId);game.enterRoom(stashRoom.id);await frames(2);const coin=game.pickups.find(p=>p.type==='coin');check('Loose coins persist on revisit',!!coin);Object.assign(game.player,{x:coin.x,y:coin.y,vx:0,vy:0});await frames(3);
  check('Walking into coins adds their value once',game.coins===stashValue&&!game.pickups.some(p=>p.type==='coin'));game.damageObstacle(crate,999);await frames(2);check('Broken crates cannot be farmed',game.coins===stashValue&&!game.pickups.some(p=>p.type==='coin'));
  game.enterRoom(cave.bossId);clear();await frames(2);await collect();Object.assign(game.player,game.exit,{vx:0,vy:0});await frames(4);
  check('Coins carry to the Desert entrance machine',game.worldIndex===1&&!!game.machine&&game.coins===stashValue);await key('KeyE');check('Machine cannot open out of range',getScene()==='playing');
  Object.assign(game.player,{x:game.machine.x,y:game.machine.y+95,vx:0,vy:0});game.coins=24;game.player.hp=game.player.maxHp-2;await frames(2);await key('KeyE');check('E opens the nearby snack machine',getScene()==='shop');const stopped=game.time;await wait(.15);check('Shopping pauses gameplay',game.time===stopped&&audio.getStats().paused);
  await choose('buy-heal');check('Healing purchase charges four coins and restores two hearts',game.coins===20&&game.player.hp===game.player.maxHp);await choose('buy-heal');check('Full-health purchase is rejected without spending',game.coins===20);
  await choose('buy-shield');check('Shield purchase charges six coins',game.coins===14&&game.shieldCharges===1);await choose('buy-shield');check('Shields cannot stack or charge twice',game.coins===14&&game.shieldCharges===1);
  await choose('buy-boost');check('Boss boost purchase charges eight coins',game.coins===6&&game.bossBoost);await choose('buy-boost');check('Boss boost cannot stack',game.coins===6&&game.bossBoost);
  await press(1);check('B closes the shop and resumes play',getScene()==='playing'&&!audio.getStats().paused);hold(0,true);await wait(.25);check('Held A opens without buying',getScene()==='shop'&&game.coins===6);hold(0,false);await frames(2);await press(1);
  const hp=game.player.hp;game.player.invuln=0;game.hurt(1);await frames(2);check('Purchased shield absorbs one hit',game.player.hp===hp&&game.shieldCharges===0);
  game.enterRoom(game.floor.bossId);const boss=game.enemies.find(e=>e.type==='boss');boss.spawn=0;const before=boss.hp;game.hitEnemy(boss,10);check('Boss Sauce adds fifteen percent damage',Math.abs(before-boss.hp-11.5)<.001);clear();await frames(2);check('Boss boost is consumed on defeat',!game.bossBoost);await collect();Object.assign(game.player,game.exit,{vx:0,vy:0});await frames(4);
  check('Unspent coins carry to the Tucson entrance machine',game.worldIndex===2&&game.coins===6&&!!game.machine);start(0,41871);await frames(2);check('New run resets coins and consumables',game.coins===0&&game.shieldCharges===0&&!game.bossBoost&&!game.machine);
  start(1,41871);await frames(2);check('Practice has no coins or machines',game.coins===0&&!game.machine&&game.obstacles.every(o=>!o.coinValue));
  return {economy:{stashValue,crates:crates.length,hiddenStashes:stashes.length,shopFixtureCredit:24,note:'Crate collection uses actual release and pickup behavior; shop checks then grant 24 fixture coins to exercise every purchase. Progress/settings restored afterward.'}};
 }
 async function playtest(){
  const calls=[],originalPlay=audio.play;
  audio.play=function(name,options){calls.push({name,options});return originalPlay.call(this,name,options);};
  const count=name=>calls.filter(c=>c.name===name).length;
  try{
   check('Document and title screen use The Binding of Otto',document.title==='The Binding of Otto'&&document.querySelector('.wordmark')?.textContent==='The Binding of Otto');
   check('Title includes the exact Tucson creator credit',document.querySelector('.title-credit')?.textContent==='Made with ❤️ by LinuxDave and family');
   check('Approved title sprite still uses its original asset',document.querySelector('.hero-otto')?.getAttribute('src')==='assets/otto-sprite.png');
   if(audio.getStats().muted)act('mute');start(0,90841);await frames(3);game.room.obstacles=[];game.player.invuln=100000;
   const coinCount=count('coin');game.pickups.push({type:'coin',value:2,x:game.player.x,y:game.player.y});await frames(3);
   check('Actual coin collection dispatches the coin cue',game.coins===2&&count('coin')===coinCount+1);
   game.player.hp=4;const healCount=count('heal');game.pickups.push({type:'heart',x:game.player.x,y:game.player.y});await frames(3);
   check('Consuming a loose heart dispatches one gulp',game.player.hp===5&&count('heal')===healCount+1);
   game.heal(1);await frames(2);check('Incidental healing does not dispatch a gulp',count('heal')===healCount+1);
   const dashCount=count('dash');await press(6);check('A real dash dispatches the fart cue',count('dash')===dashCount+1&&document.querySelector('#dash-status b').textContent!=='BURP DASH');await wait(.3);
   pad.axes=[-1,0,0,0];await wait(.2);check('Walking turns the gameplay character toward movement',game.player.lookX<-.95);
   pad.axes=[-1,0,1,0];await wait(.15);check('Firing turns the character toward aim while moving',game.player.lookX>.95&&game.metrics.shots>0);
   pad.axes=[-1,0,0,0];await wait(.45);neutral();check('After firing stops the character follows movement again',game.player.lookX<-.95&&game.player.r===23);
   game.shots=[];Object.assign(game.player,{x:ARENA.left+85,y:700,vx:0,vy:0});pad.axes=[0,0,-1,0];await wait(.35);neutral();
   const splat=game.splats.find(s=>s.x===ARENA.left);check('Real shots hitting the cave wall leave a colored splat',!!splat&&typeof splat.color==='string');const life=splat?.life;await wait(.2);check('Wall splats fade with gameplay time',!!splat&&splat.life<life);
   const startRoom=game.floor.rooms.find(r=>r.type==='start'),combat=game.floor.rooms.find(r=>r.type==='combat'),closeBefore=count('gateClose');game.enterRoom(combat.id);await frames(3);
   check('A fresh combat encounter dispatches gates closing once',count('gateClose')===closeBefore+1);const openBefore=count('gateOpen');clear();await frames(3);check('Clearing combat dispatches gates opening once',count('gateOpen')===openBefore+1);
   game.enterRoom(startRoom.id);game.enterRoom(combat.id);await frames(3);check('Cleared revisits do not dispatch an ominous gate close',count('gateClose')===closeBefore+1);
   game.enterRoom(startRoom.id);await frames(3);game.pickups.push({type:'heart',x:850,y:485});game.room.pickups=game.pickups;
   check('Cleared visited rooms flag loose hearts and unclaimed upgrades',roomLoot(game.room).heart&&roomLoot(game.room).upgrade&&!roomLoot({...game.room,visited:false}).heart);
   game.player.hp=game.player.maxHp-1;Object.assign(game.player,{x:850,y:485,vx:0,vy:0});await frames(3);check('Collecting the heart removes only its minimap flag',!roomLoot(game.room).heart&&roomLoot(game.room).upgrade);await collect();check('Collecting the upgrade clears its minimap flag',!roomLoot(game.room).upgrade);
   game.enterRoom(game.floor.bossId);Object.assign(game.player,{x:600,y:740,invuln:100000});await frames(3);const defeated=game.enemies.find(e=>e.type==='boss'),bossStart=performance.now(),bossGate=count('gateOpen');clear();await frames(3);
   check('Boss defeat keeps a snapshot during the dramatic pause',getScene()==='boss-defeated'&&game.presentation?.boss?.id===defeated.id&&game.presentation.boss.bossKind===defeated.bossKind);
   const frozenTime=game.time;hold(0,true);await wait(.25);check('Boss pause freezes combat and delays gate and reward continuation',game.time===frozenTime&&getScene()==='boss-defeated'&&!!game.reward&&!game.room.rewardClaimed&&count('gateOpen')===bossGate);
   await settle();neutral();check('Boss reward continuation resumes after the dramatic delay',getScene()==='playing'&&performance.now()-bossStart>=1600&&count('gateOpen')===bossGate+1&&count('bossDefeat')>0);await collect();
   start(0,90842);await frames(3);game.player.invuln=0;const deathStart=performance.now();game.hurt(99);await frames(3);check('Death immediately stops model combat before opening a menu',game.mode==='dead'&&getScene()==='dying'&&!document.querySelector('[data-action="restart"]'));
   const deadTime=game.time;hold(0,true);await wait(.25);check('Held A cannot skip the death presentation',getScene()==='dying'&&game.time===deadTime);await settle();check('Death menu waits about 1.7 seconds and held A cannot restart it',getScene()==='dead'&&performance.now()-deathStart>=1500&&game.player.hp===0&&count('death')>0);neutral();await frames(2);
   const priorJourneys=persistence.progress.journeys;start(0,170773);await frames(3);game.player.invuln=100000;await collect();const purchased=[];
   for(let world=0;world<3;world++){
    if(world){
     game.coins=20;Object.assign(game.player,{x:game.machine.x,y:game.machine.y+80,vx:0,vy:0});await key('KeyE');const item=game.shopItems.find(i=>i.id==='upgrade');
     if(world===1)check('The machine shows one named upgrade for this run priced at ten coins',getScene()==='shop'&&item?.price===10&&item.permanent&&document.querySelector('[data-action="buy-upgrade"]')?.textContent.includes(item.title));
     await choose('buy-upgrade');const after=game.coins;await choose('buy-upgrade');purchased.push(item.upgradeId);
     if(world===1){check('The run upgrade costs ten coins and cannot be bought twice',after===10&&game.coins===10&&game.upgrades.has(item.upgradeId)&&game.machine.upgradeSold);check('Purchased upgrades carry an explicit shop source',game.upgradeSources[item.upgradeId]?.source==='shop'&&game.shopAcquired.some(u=>u.id===item.upgradeId));}
     await press(1);
    }
    game.enterRoom(game.floor.treasureId);await frames(2);await collect();game.enterRoom(game.floor.bossId);clear();await collect();Object.assign(game.player,game.exit,{vx:0,vy:0});await frames(3);
   }
   check('Starter, six earned rewards and two machine upgrades all fit the HUD',game.upgrades.size===9&&game.metrics.earnedCollected===6&&game.shopAcquired.length===2&&document.querySelectorAll('#loadout .held-upgrade').length===9&&purchased.every(id=>game.upgrades.has(id)));
   check('Home arrival begins before credits and keeps the model terminal',getScene()==='arriving'&&game.mode==='won'&&game.journeyComplete);const arrivalStart=performance.now();await settle();check('Home arrival lasts about two seconds before the skippable ending and credits',getScene()==='credits'&&performance.now()-arrivalStart>=1700);
   const roll=document.getElementById('credits-roll'),beforeTransform=roll?.style.transform,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;await wait(.3);
   check('Credits roll visibly, or remain static for reduced motion',!!roll&&(reduced?getComputedStyle(roll).transform==='none':roll.style.transform!==beforeTransform));
   if(document.querySelector('[data-action="credits-pause"]')?.textContent==='Pause credits')click('credits-pause');const creditTime=game.presentation.elapsed;await wait(.2);check('Pause credits freezes the reading position',game.presentation.elapsed===creditTime);
   click('credits-replay');await frames(2);check('Replay resets the credits without restarting the journey',getScene()==='credits'&&game.presentation.progress<.03&&game.upgrades.size===9);
   await press(1);check('B skips credits to the home completion menu',getScene()==='won');click('credits');await frames(2);check('Completed journeys offer replayable credits with the creator credit',getScene()==='credits'&&document.getElementById('credits-roll').textContent.includes('Made with ❤️ by LinuxDave and family'));await press(0);
   check('Credits replay and skip do not duplicate saved completion',getScene()==='won'&&persistence.progress.journeys===priorJourneys+1&&count('win')>0);
   start(0,170773);await frames(2);check('Restart clears presentation and shop upgrade inventory',getScene()==='playing'&&!game.presentation&&game.upgrades.size===0&&game.shopAcquired.length===0);
   return {playtest:{soundDispatches:calls.map(c=>c.name),purchased,checks:assertions.length,fixtureNote:'Loose coin/heart fixtures and 20 coins at each later machine are explicit review credits. Movement, shots, collisions, room transitions, purchases, bosses and ending presentations use live production code.'}};
  }finally{audio.play=originalPlay;}
 }
 async function flight(){
  start(0,1773);await frames(3);game.room.obstacles=[{id:'flight-pool',type:'water',x:900,y:340,w:150,h:490}];game.enemies=[];game.reward=null;game.room.reward=null;Object.assign(game.player,{x:1240,y:585,invuln:100000});
  const bat=game.spawnEnemy('bat',750,585,0),ground=game.spawnEnemy('charger',750,760,0);bat.timer=0;let overWater=false,crossed=false,groundDry=true,solidSafe=true;const end=performance.now()+4500;
  while(performance.now()<end){await frame();overWater||=!isFree(bat.x,bat.y,bat.r,game.obstacles);crossed||=bat.x>1074;groundDry&&=isFree(ground.x,ground.y,ground.r,game.obstacles);solidSafe&&=isFree(bat.x,bat.y,bat.r,movementObstacles(game.obstacles,bat));}
  check('Bat flies over the pool in actual animation frames',overWater);check('Bat reaches the other side of the pool',crossed);check('Ground charger continues to respect water',groundDry);check('Bat remains within its solid collision bounds',solidSafe);
  return {flight:{overWater,crossed,groundDry,solidSafe,fixture:'One explicit water rectangle; production enemy AI, model movement and renderer.'}};
 }
 async function stress(){
  start(1,404);game.createWorld(2,404);game.enterRoom(game.floor.rooms.find(r=>r.type==='combat').id);game.upgrades=new Set(['fork','soda','seek','split','thunder','static','orbit','echo','giant']);await frames(3);game.player.invuln=100000;
  game.update=function(dt,actions){originalUpdate.call(this,dt,actions);this.hostile=this.hostile.slice(-80);this.shots=this.shots.slice(-(250-this.hostile.length));};
  const replenish=()=>{if(game.enemies.length<45)for(let i=game.enemies.length;i<48;i++){const a=i*Math.PI*2/48;const e=game.spawnEnemy(game.world.enemies[i%4],960+Math.cos(a)*630,585+Math.sin(a)*230,0);e.hp=e.maxHp=80;}const missing=250-game.shots.length-game.hostile.length;for(let i=0;i<missing;i++){const p=safePosition(300+game.random()*1320,300+game.random()*550,8,game.obstacles);game.addShot(p.x,p.y,game.random()*Math.PI*2,true);}game.shots=game.shots.slice(-(250-game.hostile.length));};
  replenish();const begin=performance.now();let prev=begin,reportAt=begin,peakEnemies=0,peakProjectiles=0,peakParticles=0;const intervals=[];hold(7,true);
  while(performance.now()-begin<30000){const now=await frame(),s=(now-begin)/1000;intervals.push(now-prev);prev=now;replenish();pad.axes=[Math.cos(s*.8),Math.sin(s*.8),Math.cos(s*1.3),Math.sin(s*1.3)];hold(6,s%1.5<.06);peakEnemies=Math.max(peakEnemies,game.enemies.length);peakProjectiles=Math.max(peakProjectiles,game.shots.length+game.hostile.length);peakParticles=Math.max(peakParticles,game.particles.length);if(now>reportAt){reportAt=now+1000;output.textContent='RUNNING '+s.toFixed(1)+' / 30 seconds · 48 enemies / 250 projectiles\n'+canvas.dataset.performance;}}
  neutral();const sorted=[...intervals].sort((a,b)=>a-b),elapsed=intervals.reduce((a,b)=>a+b,0);check('Thirty seconds of rendered combat completed',getScene()==='playing'&&elapsed>=29900);check('Demand fixture reached 48 enemies and 250 projectiles',peakEnemies===48&&peakProjectiles===250);check('Combined attack and dashes ran under load',game.metrics.shots>300&&game.metrics.dashes>5);check('No audio errors under load',audio.getStats().state==='running'&&!audio.getStats().musicErrors.length);
  return {stress:{durationSeconds:+(elapsed/1000).toFixed(2),sampledFrames:intervals.length,meanFps:+(intervals.length*1000/elapsed).toFixed(1),p95FrameMs:+sorted[Math.floor(sorted.length*.95)].toFixed(2),p99FrameMs:+sorted[Math.floor(sorted.length*.99)].toFixed(2),peakEnemies,peakProjectiles,peakParticles,invulnerable:true,note:'Artificial demand fixture using actual movement, obstacles, enemies, projectile collisions, nine cumulative upgrades, Tucson art, music and effects. A normal journey offers one starter, two earned upgrades per world, and up to two machine upgrades for that run.'}};
 }
 panel.querySelector('#verification-controls').onclick=()=>run('controller',controls);panel.querySelector('#verification-music').onclick=()=>run('music',music);panel.querySelector('#verification-stress').onclick=()=>run('stress',stress);stop.onclick=()=>cancelled=true;
 panel.querySelector('#verification-flight').onclick=()=>run('flight',flight);
 panel.querySelector('#verification-playtest').onclick=()=>run('playtest',playtest);
 panel.querySelector('#verification-economy').onclick=()=>run('economy',economy);
 const reviewFor=(kind,setup)=>run(kind,async()=>{
  check('Playable preview uses the isolated verification save',persistence.storageProvider()===fixtureStorage);
  setup();output.textContent+='\nTemporary 30-second preview. Stop checks ends it early. Your saved game is unchanged.';
  await wait(30);return {review:kind,durationSeconds:30};
 },{liveInput:true});
 panel.querySelector('#verification-machine').onclick=()=>reviewFor('machinereview',()=>{start(0,41871);game.createWorld(1,41872);game.enterRoom(game.floor.startId);game.coins=24;Object.assign(game.player,{x:game.machine.x,y:game.machine.y+95,hp:4,invuln:100000});document.getElementById('shell').scrollIntoView({block:'start'});output.textContent='Snack-machine review: Desert entrance, 24 fixture coins and 4 hearts. Positioned nearby; press E or Xbox A.';});
 const reviewPopulation=count=>reviewFor('populationreview-'+count,()=>{start(0,170773);const room=game.floor.rooms.find(room=>room.type==='combat'&&encounterTypes({floor:game.floor,room,world:game.world,worldIndex:0,random:()=>game.random()}).length===count);game.enterRoom(room.id);game.player.invuln=100000;document.getElementById('shell').scrollIntoView({block:'start'});output.textContent='Review fixture: '+count+' monsters in '+room.name+'. Actual encounter selection; invulnerability enabled.';});
 panel.querySelector('#verification-quiet').onclick=()=>reviewPopulation(1);panel.querySelector('#verification-crowded').onclick=()=>reviewPopulation(15);
 const review=(world,type)=>reviewFor('worldreview-'+world+'-'+type,()=>{start(0,170773);if(world)game.createWorld(world,(170773+Math.imul(world,0x9e3779b9))>>>0);const room=type==='combat'?game.floor.rooms.find(r=>r.type==='combat'&&r.obstacles.some(o=>o.type==='water')):game.floor.rooms.find(r=>r.type===type);game.enterRoom(room.id);game.player.invuln=100000;document.getElementById('shell').scrollIntoView({block:'start'});output.textContent='Review fixture: '+game.world.name+' · '+room.name+'. Invulnerability enabled for capture.';});
 for(const [id,world,type]of [['room',0,'combat'],['desert',1,'combat'],['city',2,'combat'],['boss',0,'boss'],['desert-boss',1,'boss'],['city-boss',2,'boss'],['treasure',0,'treasure']])panel.querySelector('#verification-'+id).onclick=()=>review(world,type);
 const reviewHome=()=>run('home',async()=>{start(0,170773);await frames(2);game.player.invuln=100000;await collect();for(let i=0;i<3;i++){game.enterRoom(game.floor.treasureId);await frames(2);await collect();game.enterRoom(game.floor.bossId);clear();await collect();Object.assign(game.player,game.exit,{vx:0,vy:0});await frames(3);}check('Home arrival precedes the credits',getScene()==='arriving'&&game.journeyComplete);await settle();check('End credits follow arrival home',getScene()==='credits');output.textContent='Live end-credits review. Use Pause / Replay / Skip. Saved completion is restored when the 30-second review ends.';await wait(30);return {};});
 panel.querySelector('#verification-home').onclick=reviewHome;
 panel.querySelector('#verification-credits').onclick=reviewHome;
 panel.querySelector('#verification-death').onclick=()=>run('deathreview',async()=>{start(0,170773);await frames(3);game.player.invuln=0;game.hurt(99);await frames(2);check('Death animation is visible before the menu',getScene()==='dying');await settle();check('Death menu follows the animation',getScene()==='dead');await wait(7);return {};});
 panel.querySelector('#verification-character').onclick=()=>reviewFor('characterreview',()=>{
  start(0,170773);game.floor.completed=true;game.room.obstacles=[];game.upgrades.add('static');const enemy=game.spawnEnemy('spitter',1450,430,0);Object.assign(enemy,{frozen:100000,hp:100000,maxHp:100000});game.pickups.push({type:'heart',x:850,y:485});game.room.pickups=game.pickups;Object.assign(game.player,{x:960,y:700,vx:0,vy:0,invuln:0,lookX:0,lookY:1,lastFireTime:-1000});
  document.getElementById('shell').scrollIntoView({block:'start'});output.textContent='Character review only: safe Cave entrance, real starter and a fixture heart left for the minimap, distant frozen marked enemy. Otto is not blinking. Move and fire normally. World completion is disabled in this review floor.';
 });
 let bossReviewIndex=0;
 panel.querySelector('#verification-next-boss').onclick=()=>reviewFor('bossreview',()=>{
  const kind=BOSS_ROSTERS.flat()[bossReviewIndex++%9],definition=BOSS_DEFINITIONS[kind];start(0,90871);game.createWorld(definition.world,90872);game.floor.bossKind=kind;game.floor.bossName=definition.name;game.floor.completed=true;game.enterRoom(game.floor.bossId);const boss=game.enemies.find(e=>e.type==='boss');Object.assign(boss,{frozen:100000,spawn:0});game.player.invuln=0;
  document.getElementById('shell').scrollIntoView({block:'start'});output.textContent='Boss review '+((bossReviewIndex-1)%9+1)+' / 9: '+definition.name+' — '+WORLDS[definition.world].short+'. Frozen for visual inspection; world completion disabled. End this preview, then click Review next boss to cycle.';
 });
 function reviewSheet(id,title,width,height){
  let section=document.getElementById(id+'-section');if(!section){section=document.createElement('section');section.id=id+'-section';section.style.cssText='margin:24px 0;padding:16px;border:1px solid #94b88f;border-radius:10px;background:#14242b';const heading=document.createElement('h3');heading.textContent=title;section.append(heading);const caption=document.createElement('p');caption.textContent='Verification only. These samples call the production drawing functions; they do not equip items, complete rooms, or save progress.';section.append(caption);const picture=document.createElement('canvas');picture.id=id;picture.width=width;picture.height=height;picture.style.cssText='display:block;width:100%;height:auto;border-radius:8px';picture.setAttribute('aria-label',title);section.append(picture);const close=document.createElement('button');close.textContent='Hide review sheet';close.style.cssText=buttons[0].style.cssText;close.onclick=()=>section.hidden=true;section.append(close);buttons.push(close);panel.append(section);}
  section.hidden=false;section.scrollIntoView({block:'start'});return section.querySelector('canvas').getContext('2d');
 }
 panel.querySelector('#verification-character-sheet').onclick=()=>{
  const c=reviewSheet('character-review-sheet','Gameplay Otto · eight directions · walking and firing',1600,900);c.fillStyle='#243931';c.fillRect(0,0,1600,900);c.textAlign='center';
  const directions=[['N',0,-1],['NE',Math.SQRT1_2,-Math.SQRT1_2],['E',1,0],['SE',Math.SQRT1_2,Math.SQRT1_2],['S',0,1],['SW',-Math.SQRT1_2,Math.SQRT1_2],['W',-1,0],['NW',-Math.SQRT1_2,-Math.SQRT1_2]];
  directions.forEach(([label,dx,dy],i)=>{const x=(i%4)*400,y=Math.floor(i/4)*450;c.fillStyle=i%2?'#2b4238':'#30473b';c.fillRect(x+8,y+8,384,434);c.fillStyle='#efdfb0';c.font='900 25px Trebuchet MS';c.fillText(label,x+200,y+50);
   for(const [offset,shooting]of [[110,false],[290,true]]){c.save();c.translate(x+offset,y+278);c.scale(2.3,2.3);drawGameplayOtto(c,{x:0,y:0,r:23,vx:dx*260,vy:dy*260,aimX:dx,aimY:dy,lookX:dx,lookY:dy,step:.9,recoil:shooting?.8:0,invuln:0,dashTime:0,dashCD:1},1);c.strokeStyle='#f1db9680';c.lineWidth=1;c.setLineDash([3,3]);c.beginPath();c.arc(0,0,23,0,Math.PI*2);c.stroke();c.restore();c.fillStyle='#d4dfbe';c.font='18px Trebuchet MS';c.fillText(shooting?'FIRING':'WALKING',x+offset,y+355);}
   c.fillStyle='#a6bfaa';c.font='16px Trebuchet MS';c.fillText('Dashed circle = actual 23px collision radius',x+200,y+405);
  });output.textContent='Eight-direction character sheet rendered below from drawGameplayOtto. Title artwork remains unchanged.';
 };
 panel.querySelector('#verification-boss-lineup').onclick=()=>{
  const c=reviewSheet('boss-review-sheet','Nine original bosses · three per world',1600,1080);c.fillStyle='#233632';c.fillRect(0,0,1600,1080);c.textAlign='center';
  BOSS_ROSTERS.flat().forEach((kind,i)=>{const definition=BOSS_DEFINITIONS[kind],x=(i%3)*533.333,y=Math.floor(i/3)*360;c.fillStyle=['#3d4937','#66503c','#354c51'][definition.world];c.fillRect(x+8,y+8,517,344);c.fillStyle='#e8ddaf';c.font='900 23px Trebuchet MS';c.fillText(definition.name,x+266,y+49);c.fillStyle='#bed1b6';c.font='16px Trebuchet MS';c.fillText(WORLDS[definition.world].short,x+266,y+78);c.save();c.translate(x+266,y+267);c.scale(1.1,1.1);renderer.drawEnemy(c,{...definition,type:'boss',bossKind:kind,x:0,y:0,maxHp:definition.hp,phase:'move',timer:10,spawn:0,wobble:.4,hit:0,marked:false,burn:0,slow:0,frozen:0,dx:1,dy:0,bossStage:1,attackCount:0},1);c.restore();c.fillStyle='#cdd5b8';c.font='16px Trebuchet MS';c.fillText(definition.attacks.join(' · '),x+266,y+320);});output.textContent='Nine-boss visual sheet rendered below with the production enemy renderer. Names and world roster come from the production catalogue.';
 };
 const soundFilesButton=document.createElement('button');soundFilesButton.id='verification-soundfiles';soundFilesButton.textContent='Check replacement sound files';soundFilesButton.style.cssText=buttons[0].style.cssText;panel.querySelector('div').append(soundFilesButton);buttons.push(soundFilesButton);
 soundFilesButton.onclick=async()=>{
  if(busy)return;
  // An in-memory PCM WAV exercises the real browser decoder without adding an asset.
  const rate=24000,length=Math.round(rate*.18),bytes=new ArrayBuffer(44+length*2),view=new DataView(bytes);
  const tag=(offset,text)=>{for(let i=0;i<text.length;i++)view.setUint8(offset+i,text.charCodeAt(i));};
  tag(0,'RIFF');view.setUint32(4,36+length*2,true);tag(8,'WAVE');tag(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);tag(36,'data');view.setUint32(40,length*2,true);
  for(let i=0;i<length;i++){const u=i/length,envelope=Math.min(1,i/100)*(1-u)**2;view.setInt16(44+i*2,Math.round(Math.sin(i/rate*Math.PI*2*660)*envelope*.22*32767),true);}
  const requests=[];let finish;
  const pending=new Promise(resolve=>finish=resolve),originalSoundMuted=audio.getStats().muted;
  const probe=new OttoAudio({effectFiles:{coin:{url:'assets/sounds/review.wav',level:.35},dash:{url:'assets/sounds/review.wav',level:.35},gateOpen:{url:'assets/sounds/review.wav',level:.35},win:{url:'assets/sounds/review.wav',level:.35},heal:{url:'assets/sounds/missing-review.wav'}},fetcher:async url=>{requests.push(url);return url.includes('missing')?{ok:false,status:404}:pending;}});
  const constructedLocked=probe.getStats().state==='locked'&&requests.length===0;
  // This isolated effects fixture does not start a second copy of the soundtrack.
  const buildGraph=probe._buildGraph;probe._buildGraph=function(){buildGraph.call(this);this.recordedMusic.start=()=>{};if(originalSoundMuted)this.compressor.disconnect();};
  const activation=probe.unlock(); // Keep browser activation within this button gesture.
  try{await run('soundfiles',async()=>{
   let evidence;
   try{
    check('Constructing optional sound playback does not activate audio or fetch',constructedLocked);
    check('The isolated browser audio context activates from this click',await activation);
    check('Loading optional files does not schedule a cue',probe.getStats().effectsPlayed===0&&probe.getStats().activeEffectVoices===0);
    check('A pending sound uses the built-in cue immediately',probe.play('coin')&&probe.getStats().fileEffectsPlayed===0&&probe.getStats().activeEffectVoices===4);
    await wait(.3);const playedBefore=probe.getStats().effectsPlayed;
    finish({ok:true,arrayBuffer:async()=>bytes.slice(0)});await probe.effectLoading;
    check('The browser decodes the in-memory WAV',probe.getStats().effectFiles.coin.status==='ready'&&Math.abs(probe.getStats().effectFiles.coin.duration-.18)<.003);
    check('Decode completion does not replay the pending cue',probe.getStats().effectsPlayed===playedBefore&&probe.getStats().fileEffectsPlayed===0&&probe.getStats().activeEffectVoices===0);
    check('A replacement plays as one effect voice',probe.play('coin')&&probe.getStats().fileEffectsPlayed===1&&probe.getStats().activeEffectVoices===1);
    check('Replacement cues keep their rate limit',!probe.play('coin'));
    await wait(.3);check('The real buffer ending releases its voice',probe.getStats().activeEffectVoices===0);
    check('A missing file reports its failure and uses synthesis',probe.getStats().effectFileErrors.length===1&&probe.getStats().effectFiles.heal.status==='error'&&probe.play('heal')&&probe.getStats().fileEffectsPlayed===1);
    await wait(.4);probe.play('dash');probe.setPaused(true);
    check('Pause stops a playing file and blocks gameplay cues',probe.getStats().activeEffectVoices===0&&!probe.play('coin'));
    check('A file-backed gate cue can play during presentation pause',probe.play('gateOpen'));
    probe.setMuted(true);check('Master mute blocks a file-backed ending',!probe.play('win')&&probe.getStats().muted);
    probe.setMuted(false);probe.setPaused(false);await wait(.4);
    check('A file-backed ending resumes after mute is lifted',probe.play('victory'));
    await wait(.3);await probe.unlock();
    check('Shared paths and repeated activation load each file only once',requests.length===2&&requests.filter(url=>url==='assets/sounds/review.wav').length===1);
    check('The original game mute preference remains unchanged',audio.getStats().muted===originalSoundMuted);
    evidence={soundFiles:{...probe.getStats(),requests,originalSoundMuted,testOutputMuted:originalSoundMuted,fixture:'Isolated production OttoAudio instance; original generated PCM WAV provided in memory to the real browser decoder. Expected missing-file response is simulated. No new recording or configuration is installed.',audibleQualityReviewedByHuman:false}};
   }finally{if(probe.ctx&&probe.ctx.state!=='closed')await probe.ctx.close();}
   check('The temporary audio context is closed',probe.ctx?.state==='closed');evidence.soundFiles.contextClosed=true;return evidence;
  });}finally{
   finish({ok:false,status:499});
   if(probe.ctx&&probe.ctx.state!=='closed')await probe.ctx.close();
  }
 };
 let auditionGeneration=0;
 for(const cue of ['coin','heal','dash','gateClose','gateOpen'])panel.querySelector('#verification-fx-'+cue).onclick=async()=>{const generation=++auditionGeneration,scene=getScene(),paused=audio.getStats().paused;await audio.unlock();audio.setPaused(false);audio.play(cue);output.textContent='Sound audition: '+cue+(audio.getStats().muted?' · Sound is currently muted. Enable sound in the game to hear it.':' · Played once.');setTimeout(()=>{if(generation===auditionGeneration&&getScene()===scene)audio.setPaused(paused);},1400);};
 const verificationContext={game,input,audio,start,act,getScene,canvas,persistence,renderer,panel,buttons,run,check,frames,wait,key,click,choose,press,neutral,hold,collect,settle,clear,getPad:()=>pad};
 installGateFourVerification(verificationContext);
 installRevisionVerification(verificationContext);
 installMenuArtVerification(verificationContext);
 installFocusVerification(verificationContext);
 installStoryVerification(verificationContext);

}
