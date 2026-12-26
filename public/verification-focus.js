import {HOT_TIP_INTERVAL,parseHotTips} from './hot-tips.js';
import {robotHandAnchors} from './weapon-anchors.js';

// Explicit local fixtures inherit the runner's separate save key and cleanup.
export function installFocusVerification(ctx){
 const {game,start,act,getScene,panel,buttons,run,check,frames,wait,neutral,getPad}=ctx;
 const add=(id,label,fn)=>{const b=document.createElement('button');b.id='verification-'+id;b.textContent=label;b.style.cssText=buttons[0].style.cssText;panel.querySelector('div').append(b);buttons.push(b);b.addEventListener('click',()=>run(id,fn));};
 const quiet=(id='otto',items=[])=>{neutral();start(0,9959,{characterId:id});game.room.obstacles=[];game.room.doors={};game.reward=null;game.room.reward=null;game.enemies=[];game.room.enemies=game.enemies;game.upgrades=new Set(items);Object.assign(game.player,{x:960,y:650,aimX:1,aimY:0,invuln:100000,fireCD:0});};
 const target=(x,y=629,hp=100)=>{const e=game.spawnEnemy('spitter',x,y,0);Object.assign(e,{x,y,hp,maxHp:hp,frozen:100000,kx:0,ky:0});return e;};
 const marks=()=>game.enemies.filter(e=>e.marked),beams=()=>game.weaponEffects.filter(e=>e.kind==='hand-lightning');
 add('focus','Check rear electricity, focused marks and rotating tips',async()=>{
  act('title');await frames(3);
  const response=await fetch(new URL('./hot-tips.txt',import.meta.url),{cache:'no-store'}),tips=parseHotTips(await response.text());
  check('Editable tip file loads as a nonempty plain-text list',response.ok&&tips.length>1);
  const text=document.querySelector('#hot-tip-text'),first=text.textContent,hero=document.querySelector('.hero-otto'),focus=document.querySelector('[data-action="characters"]'),seed=game.seed;
  check('Title shows HOT TIP and a line from the editable list',document.querySelector('.hot-tip-label')?.textContent==='HOT TIP'&&tips.includes(first)&&!document.querySelector('.title-layout').textContent.includes('WHAT COULD GO WRONG'));
  focus.focus({preventScroll:true});await wait(HOT_TIP_INTERVAL+.3);
  check('Title tip rotates to a different authored line',text.textContent!==first&&tips.includes(text.textContent));
  check('Rotation preserves button focus, portrait and seeded gameplay state',document.activeElement===focus&&document.querySelector('.hero-otto')===hero&&document.querySelector('#hot-tip-text')===text&&game.seed===seed);
  const second=text.textContent;act('settings');await wait(HOT_TIP_INTERVAL+.3);act('back');
  check('Tips stop rotating while another menu is open',getScene()==='title'&&document.querySelector('#hot-tip-text').textContent===second);
  const currentText=document.querySelector('#hot-tip-text'),savedTip=currentText.textContent;
  currentText.textContent='<img src="missing.png"> '+('Keep moving and watch for the crosshair. '.repeat(4));
  const card=document.querySelector('.hot-tip'),frame=document.querySelector('#game-frame').getBoundingClientRect(),rect=card.getBoundingClientRect();
  check('Long plain-text tips wrap inside the title without HTML injection',!currentText.querySelector('img')&&card.scrollWidth<=card.clientWidth+1&&rect.right<=frame.right&&rect.bottom<=frame.bottom&&rect.left>=frame.left);currentText.textContent=savedTip;
  quiet('idaho',['backfire']);getPad().axes=[0,0,1,0];await wait(.45);
  check('Sustained controller fire draws both front and rear connections from each hand',beams().map(e=>e.side+':'+e.branch).sort().join()==='-1:forward,-1:rear,1:forward,1:rear');
  check('All four visible connections begin at the real hands and point along their shots',beams().every(e=>{const hand=robotHandAnchors(game.player).find(h=>h.side===e.side),shot=game.shots.find(s=>s.id===e.shotId);return hand&&shot&&Math.hypot(e.x-hand.x,e.y-hand.y)<.01&&(e.x2-e.x)*(e.branch==='rear'?-1:1)>0;}));
  neutral();quiet('idaho',['backfire']);const front=target(1270),rear=target(710);getPad().axes=[0,0,1,0];await wait(.8);neutral();
  check('Front and rear controller-fired electricity both damage real enemies',front.hp<100&&rear.hp<100);
  quiet('otto',['static']);game.enterRoom(game.floor.rooms.find(r=>r.type==='combat').id);const entryTarget=marks()[0];
  check('Entering an uncleared room immediately chooses one spawning marked enemy',marks().length===1&&entryTarget.spawn>0);
  await frames(2);check('The same mark remains through the entrance animation',marks().length===1&&marks()[0]===entryTarget);
  quiet('otto',['static']);const a=target(1200,629,3),b=target(1350,440),c=target(1410,780);
  game.hitEnemy(b,4);check('An unmarked hit deals base damage without stealing the crosshair',b.hp===96&&marks().length===1&&marks()[0]===a);
  getPad().axes=[0,0,1,0];await wait(.5);neutral();
  check('The marked foe dies to the boosted first shot and the crosshair transfers immediately',a.killed&&marks().length===1&&marks()[0]===b);
  game.hitEnemy(b,4);check('The new marked target takes 50 percent more damage',b.hp===90&&c.hp===100);game.kill(b);check('The crosshair transfers again to the last remaining foe',marks().length===1&&marks()[0]===c);game.kill(c);check('No crosshair remains after the last enemy dies',marks().length===0);
  return {tipCount:tips.length,tipIntervalSeconds:HOT_TIP_INTERVAL,markedDamageMultiplier:1.5,note:'Only enemy positions/health, upgrades and room entry are staged; controller attacks, beam drawing, damage and target transfer use production code.'};
 });
 add('focus-electric','Review four electricity streams (temporary)',async()=>{quiet('idaho',['backfire']);getPad().axes=[0,0,1,0];await wait(30);neutral();return {review:'Two forward and two rear electricity connections during real continuous fire.'};});
 add('focus-mark','Review one marked target (temporary)',async()=>{quiet('otto',['static']);target(1190,620);target(1390,470);target(1420,765);await wait(30);return {review:'Exactly one crosshair; frozen enemies and an invulnerable hero for inspection.'};});
}
