import {moveBody,lineClear,findPathDirection,isFree,movementObstacles} from './floor.js';
import {worldAt,BOSS_DEFINITIONS} from './worlds.js';
export {BOSS_ROSTERS,BOSS_DEFINITIONS} from './worlds.js';

const TAU=Math.PI*2;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const norm=(x,y)=>{const length=Math.hypot(x,y)||1;return {x:x/length,y:y/length};};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

// Health is tuned around aimed acid hits, with lower health on evasive enemies.
// Every creature respects solid cover. Bats fly over water; ground actors do not.
export const ENEMIES=Object.freeze({
 charger:{name:'Cave Chomper',r:29,hp:8,speed:118,world:0,attack:'charge',description:'Commits to one straight rush, then catches its breath.'},
 spitter:{name:'Spit Toad',r:31,hp:11,speed:79,world:0,attack:'fan',description:'Keeps its distance and coughs a three-shot fan.'},
 bat:{name:'Echo Bat',r:24,hp:7,speed:154,world:0,attack:'swoop',description:'Flies over water, circles, then curves into a fast swoop.'},
 ooze:{name:'Puddle Slug',r:35,hp:16,speed:69,world:0,attack:'seep',description:'Leaves small, short-lived slime pools and spits at close range.'},
 scarab:{name:'Copper Scarab',r:29,hp:13,speed:128,world:1,attack:'pincer',description:'Makes two short rushes with a visible turn between them.'},
 scorpion:{name:'Sunset Scorpion',r:32,hp:15,speed:103,world:1,attack:'sting',description:'Backs away and aims three fast, staggered tail stings.'},
 thorn:{name:'Thornback',r:32,hp:18,speed:65,world:1,attack:'spines',description:'Plants its feet and sends a ring of spines through open space.'},
 burrower:{name:'Dust Digger',r:28,hp:14,speed:101,world:1,attack:'burrow',description:'Ducks low, tunnels along dry routes, then pops out in a short burst.'},
 rat:{name:'Alley Rat',r:24,hp:14,speed:184,world:2,attack:'pounce',description:'Cuts across your path and pounces toward where you are headed.'},
 drone:{name:'Lost Delivery',r:27,hp:16,speed:142,world:2,attack:'tracking',description:'Orbits at range and launches three gently steering parcels.'},
 skater:{name:'Curb Crawler',r:29,hp:18,speed:165,world:2,attack:'skate',description:'Carves sideways while scattering shots across its path.'},
 turret:{name:'Meter Maid',r:34,hp:24,speed:58,world:2,attack:'sweep',description:'Braces for a five-shot sweep, moving only to recover its view.'},
});

export function spawnDefinition(type,worldIndex=0,bossKind='cactus'){
 if(type==='boss'){
  const kind=BOSS_DEFINITIONS[bossKind]?bossKind:'cactus';
  return {...BOSS_DEFINITIONS[kind],bossKind:kind};
 }
 const definition=ENEMIES[type]||ENEMIES.charger;
 return {...definition,hp:definition.hp+Math.max(0,worldIndex-definition.world)*3};
}

const encounterPlans=new WeakMap();
function encounterCount(game){
 if(game.comboTrial)return 18;
 const floor=game.floor,rooms=floor?.rooms?.filter(room=>room.type==='combat');
 if(!rooms?.length)return 1+Math.floor(game.random()*15);
 let plan=encounterPlans.get(floor);
 if(!plan){
  // Each floor includes a breather and a packed fight. Shuffle the pressure
  // across branches instead of steadily raising counts with room depth.
  let seed=((floor.seed||0)^0x7f4a7c15)>>>0;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const counts=rooms.map((room,i)=>i===0?1:i===1?15:i%3===0?1+Math.floor(random()*3):i%3===1?4+Math.floor(random()*6):10+Math.floor(random()*5));
  for(let i=counts.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[counts[i],counts[j]]=[counts[j],counts[i]];}
  plan=new Map(rooms.map((room,i)=>[room.id,counts[i]]));encounterPlans.set(floor,plan);
 }
 return plan.get(game.room.id)??1+Math.floor(game.random()*15);
}

export function encounterTypes(game){
 if(game.room?.type==='boss')return ['boss'];
 const world=game.world?.enemies?game.world:worldAt(game.worldIndex||0),roster=[...world.enemies];
 for(let i=roster.length-1;i>0;i--){const j=Math.floor(game.random()*(i+1));[roster[i],roster[j]]=[roster[j],roster[i]];}
 const count=encounterCount(game);
 const result=roster.slice(0,count),emphasis=Math.floor(game.random()*3);
 // Small rooms use a subset of the roster; crowded rooms mix all four roles
 // and emphasize pursuit, spacing, or mixed pressure.
 const bags=emphasis===0?[0,0,1,2]:emphasis===1?[1,2,2,3]:[0,1,2,3];
 while(result.length<count){
  let type=roster[bags[Math.floor(game.random()*bags.length)]];
  if((type==='turret'||type==='thorn')&&result.filter(t=>t===type).length>=2)type=roster.find(t=>t!==type&&t!=='turret'&&t!=='thorn');
  result.push(type);
 }
 return result;
}

function beginWarning(game,e,attack,seconds,dir){
 e.phase='warn';e.attack=attack;e.timer=seconds;e.dx=dir.x;e.dy=dir.y;e.warningDuration=seconds;
 game.emit('warning',{enemy:e.type,attack,bossStage:e.bossStage||1});
}
function recover(e,seconds=.48){e.phase='recover';e.timer=seconds;e.burrowDepth=0;}
function fire(game,e,angle,speed=340,options={}){
 if(game.hostile.length<160)game.shootHostile(e,angle,speed,options);
}
function fan(game,e,angle,count,spread,speed,options={}){
 for(let i=0;i<count;i++)fire(game,e,angle+(i-(count-1)/2)*spread,speed,options);
}
function ring(game,e,count,offset,speed,options={}){
 for(let i=0;i<count;i++)fire(game,e,offset+i*TAU/count,speed,options);
}
function hazard(game,e,r=47,kind='slime',life=2.8){
 const hazards=game.hazards||(game.hazards=[]);
 // A damaging pool must fit entirely on reachable dry floor. It never extends
 // across cover or occupies a doorway, and enemies cannot fill the room forever.
 if(hazards.length>=32||!isFree(e.x,e.y,r,game.obstacles))return;
 hazards.push({x:e.x,y:e.y,r,life,maxLife:life,warmup:.28,kind,color:kind==='sand'?'#daab72':'#a7c990',damage:1,owner:'enemy'});
}
function path(game,e,dt){
 e.navCD=(e.navCD||0)-dt;
 if(e.navCD<=0){e.navCD=.2+game.random()*.035;e.steer=findPathDirection(e.x,e.y,game.player.x,game.player.y,e.r,movementObstacles(game.obstacles,e));}
 return e.steer||{x:0,y:0};
}
function nextBossAttack(e,groundClear){
 const order=(BOSS_DEFINITIONS[e.bossKind]||BOSS_DEFINITIONS.cactus).attacks;
 let attack=order[e.attackCount++%order.length];
 if(!groundClear&&['charge','green','crystalRoll','emperorPincer','kingPounce'].includes(attack))attack=order.find(a=>!['charge','green','crystalRoll','emperorPincer','kingPounce'].includes(a));
 return attack;
}
function bossStage(e){
 const fraction=e.hp/e.maxHp;
 return (BOSS_DEFINITIONS[e.bossKind]?.world??0)===0?(fraction<.5?2:1):fraction<.34?3:fraction<.68?2:1;
}
function startBurst(e,count,interval){e.phase='burst';e.volley=count;e.salvoCD=0;e.salvoInterval=interval;e.timer=count*interval+.05;e.salvoIndex=0;}
function fireBurst(game,e,dir){
 const angle=Math.atan2(e.dy,e.dx),stage=e.bossStage||1;
 if(e.attack==='sting')fire(game,e,Math.atan2(dir.y,dir.x),455,{r:8,kind:'sting',color:'#f5b07c'});
 else if(e.attack==='tracking')fire(game,e,angle+(e.salvoIndex-1)*.16,270,{r:10,life:3.2,kind:'parcel',color:'#c9b8f0',turnRate:.5});
 else if(e.attack==='sweep')fire(game,e,angle+(e.salvoIndex-2)*.16,400,{r:9,kind:'ticket',color:'#f0c676'});
 else if(e.attack==='spiral')ring(game,e,7+stage,angle+e.salvoIndex*.31,245+stage*18,{r:10,life:4.2,kind:'sand',color:'#e9bb8a'});
 else if(e.attack==='red')fan(game,e,angle+(e.salvoIndex%2?-.1:.1),3+stage,.13,355+stage*15,{r:10,kind:'signal',color:'#ee9e99'});
 else if(e.attack==='junction'){
  // Four short streams rotate between volleys, leaving broad diagonal gaps.
  for(let side=0;side<4;side++)fan(game,e,side*Math.PI/2+e.salvoIndex*.16,2,.15,320+stage*15,{r:10,kind:'signal',color:'#f1cb77'});
 }
 if(e.attack==='moldSpore')fan(game,e,Math.atan2(dir.y,dir.x),2+stage,.32,225,{r:14,life:4,kind:'slime',color:'#b7ce8a'});
 else if(e.attack==='prism')fan(game,e,angle+(e.salvoIndex%2?.3:-.3),3,.16,335+stage*15,{r:8,kind:'crystal',color:'#c7b7f2'});
 else if(e.attack==='shardCross')for(let side=0;side<4;side++)fire(game,e,Math.PI/4+side*Math.PI/2+e.salvoIndex*.22,365,{r:8,kind:'crystal',color:'#c7b7f2'});
 else if(e.attack==='emperorSting')fan(game,e,Math.atan2(dir.y,dir.x),3,.10,420+stage*12,{r:8,kind:'sting',color:'#efae83'});
 else if(e.attack==='shellVolley')fan(game,e,angle+(e.salvoIndex%2?Math.PI:0),5,.24,215+e.salvoIndex*25,{r:15,life:4.5,kind:'shell',color:'#e2c58d'});
 else if(e.attack==='parcelRain')fan(game,e,angle,3,.4,230+stage*15,{r:11,life:3.6,kind:'parcel',color:'#bfb7f0',turnRate:.65});
 else if(e.attack==='parcelOrbit')for(let side=0;side<3;side++)fire(game,e,angle+side*TAU/3+e.salvoIndex*.7,310,{r:10,kind:'parcel',color:'#b7d1ec'});
 else if(e.attack==='kingFan')fan(game,e,Math.atan2(dir.y,dir.x)+(e.salvoIndex%2?-.2:.2),5+stage,.12,370,{r:8,kind:'scrap',color:'#dcacb5'});
 else if(e.attack==='kingScatter')ring(game,e,6,angle+e.salvoIndex*Math.PI/6,280+e.salvoIndex*45,{r:11,kind:'scrap',color:'#dcacb5'});
 game.emit('spit');e.volley--;e.salvoIndex++;
}

export function updateEnemyAI(game,e,dt){
 const p=game.player,dir=norm(p.x-e.x,p.y-e.y),d=distance(p,e),boss=e.type==='boss';
 const visible=lineClear(e.x,e.y-15,p.x,p.y-15,game.obstacles,12,true);
 const obstacles=movementObstacles(game.obstacles,e),groundClear=lineClear(e.x,e.y,p.x,p.y,obstacles,e.r);
 const steer=path(game,e,dt),definition=boss?spawnDefinition('boss',game.worldIndex,e.bossKind):ENEMIES[e.type]||ENEMIES.charger;
 e.timer=(e.timer||0)-dt;e.attackCount=e.attackCount||0;e.kx=e.kx||0;e.ky=e.ky||0;
 let mx=0,my=0;
 if(boss){
  const stage=bossStage(e);
  if(stage!==e.bossStage){e.bossStage=stage;if(stage>1){game.emit('bossPhase',{stage,name:e.name});game.burst(e.x,e.y-20,e.bossKind==='traffic'?'#f1bd7b':'#e4c27e',26,230);}}
 }
 const stage=e.bossStage||1,side=e.id%2?1:-1;
 if(e.phase==='move'){
  let toward=1,strafe=0,speed=definition.speed;
  if(boss){
   if(['devil','drone'].includes(e.bossKind)&&visible&&d<520){toward=d<285?-.55:.25;strafe=.8*side;}
   else if(['traffic','scorpion'].includes(e.bossKind)&&visible&&d<370){toward=-.35;strafe=.5*side;}
  }else if(visible){
   if(e.type==='spitter'){toward=d<300?-.9:d<470?0:1;strafe=d<470?.42*side:0;}
   if(e.type==='bat'){strafe=groundClear?.8*side:0;toward=d<200?.15:.65;}
   if(e.type==='scorpion'){toward=d<310?-1:d<530?.08:1;strafe=d<530?.5*side:0;}
   if(e.type==='thorn'||e.type==='turret')toward=d<690?0:1;
   if(e.type==='drone'){toward=d<290?-.75:d<490?.15:1;strafe=d<540?.85*side:0;}
   if(e.type==='rat'){strafe=groundClear?Math.sin((game.time||0)*3+e.wobble)*.7:0;toward=.9;}
   if(e.type==='skater'){toward=d<250?-.3:d>490?.8:.1;strafe=groundClear?side:0;}
  }
  const base=visible&&groundClear?dir:steer;
  // When cover interrupts a lateral path, the next navigation update pursues
  // its edge. Bat flight crosses water, while solid cover stops every creature.
  mx=(base.x*toward-dir.y*strafe)*speed;my=(base.y*toward+dir.x*strafe)*speed;
  if(!boss&&e.type==='ooze'){
   e.trailCD=(e.trailCD??1.3)-dt;
   if(e.trailCD<=0){hazard(game,e,43,'slime',2.7);e.trailCD=1.65;}
  }
  if(e.timer<=0&&visible){
   let attack=boss?nextBossAttack(e,groundClear):definition.attack;
   const melee=['charge','swoop','pincer','pounce','crystalRoll','emperorPincer','kingPounce'].includes(attack);
   if((!melee||groundClear&&d<720)&&(!['seep','pounce'].includes(attack)||d<360)){
    const aim=['pounce','kingPounce'].includes(attack)?norm(p.x+(p.vx||0)*.26-e.x,p.y+(p.vy||0)*.26-e.y):dir;
    const warning=boss?(e.bossKind==='cactus'?(stage===1?.7:.5):Math.max(.42,.7-(stage-1)*.1)):({charge:.38,fan:.55,swoop:.34,seep:.5,pincer:.36,sting:.46,spines:.62,burrow:.45,pounce:.3,tracking:.58,skate:.42,sweep:.6}[attack]);
    beginWarning(game,e,attack,warning,aim);e.attackCount+=boss?0:1;
   }
  }
 }else if(e.phase==='warn'){
  if(e.timer<=0){
   const angle=Math.atan2(e.dy,e.dx);
   if(['charge','swoop','pincer','pounce','skate','green','twister','moldCrawl','crystalRoll','emperorPincer','shellRoll','parcelDash','kingPounce'].includes(e.attack)){
    e.phase='charge';e.timer=({charge:boss?.62:.5,swoop:.48,pincer:.29,pounce:.23,skate:.75,green:.43,twister:1.25,moldCrawl:1.4,crystalRoll:.65,emperorPincer:.30,shellRoll:1.05,parcelDash:.8,kingPounce:.27}[e.attack]);e.chargeTime=e.timer;e.chargeElapsed=0;
    if(['pincer','green','emperorPincer','kingPounce'].includes(e.attack))e.dashesLeft=e.dashesLeft??(e.attack==='emperorPincer'||e.attack==='green'&&stage===3?3:2);
    if(['skate','parcelDash'].includes(e.attack)){const tangent=norm(-e.dy*side+.3*e.dx,e.dx*side+.3*e.dy);e.dx=tangent.x;e.dy=tangent.y;e.trailShotCD=0;}
    if(['twister','moldCrawl','shellRoll','crystalRoll'].includes(e.attack))e.trailCD=0;
   }else if(e.attack==='burrow'){
    e.phase='burrow';e.timer=.85;e.burrowDepth=1;e.navCD=0;
   }else if(e.attack==='fan'){
    fan(game,e,angle,boss?(stage>1?7:5):3,.2,boss?340:320);recover(e,boss?.5:.42);game.emit('spit');
   }else if(e.attack==='ring'){
    ring(game,e,stage>1?18:14,e.attackCount*.24,stage>1?330:295);recover(e,.55);game.emit('spit');
   }else if(e.attack==='seep'){
    hazard(game,e,58,'slime',3.1);fan(game,e,angle,3,.34,235,{r:12,life:2.2,kind:'slime',color:'#b3d999'});recover(e,.65);game.emit('spit');
   }else if(e.attack==='spines'){
    ring(game,e,8,e.attackCount*.22,305,{r:8,kind:'thorn',color:'#e4b372'});recover(e,.7);game.emit('spit');
   }else if(e.attack==='moldBloom'){
    hazard(game,e,66,'slime',3.2);ring(game,e,6+stage*2,angle,195,{r:17,life:4.5,kind:'slime',color:'#b7ce8a'});recover(e,.8);game.emit('spit');
   }else if(e.attack==='emperorCrown'){
    ring(game,e,12,angle,285,{r:10,kind:'sting',color:'#efae83'});ring(game,e,6,angle+Math.PI/6,400,{r:8,kind:'sting',color:'#efae83'});recover(e,.7);game.emit('spit');
   }else if(e.attack==='shellBurst'){
    ring(game,e,12,angle,210,{r:15,life:4.5,kind:'shell',color:'#e2c58d'});ring(game,e,6,angle+Math.PI/6,365,{r:9,kind:'shell',color:'#e2c58d'});recover(e,.9);game.emit('spit');
   }else if(e.attack==='sting')startBurst(e,3,.22);
   else if(e.attack==='tracking')startBurst(e,3,.2);
   else if(e.attack==='sweep')startBurst(e,5,.12);
   else if(e.attack==='spiral')startBurst(e,stage+2,.3);
   else if(e.attack==='red')startBurst(e,stage+2,.23);
   else if(e.attack==='junction')startBurst(e,stage+1,.27);
   else if(e.attack==='moldSpore')startBurst(e,3+stage,.32);
   else if(e.attack==='prism')startBurst(e,3+stage,.2);
   else if(e.attack==='shardCross')startBurst(e,3,.3);
   else if(e.attack==='emperorSting')startBurst(e,3+stage,.22);
   else if(e.attack==='shellVolley')startBurst(e,2+stage,.35);
   else if(e.attack==='parcelRain')startBurst(e,2+stage,.3);
   else if(e.attack==='parcelOrbit')startBurst(e,3+stage,.22);
   else if(e.attack==='kingFan')startBurst(e,2+stage,.22);
   else if(e.attack==='kingScatter')startBurst(e,3,.25);
   else if(e.attack==='dust'){
    hazard(game,e,66,'sand',3.2);ring(game,e,10+stage*2,angle,275+stage*20,{r:12,kind:'sand',color:'#e7b784'});recover(e,.6);game.emit('spit');
   }
  }
 }else if(e.phase==='burst'){
  e.salvoCD-=dt;
  if(e.salvoCD<=0&&e.volley>0){fireBurst(game,e,dir);e.salvoCD=e.salvoInterval;}
  if(e.volley<=0)recover(e,boss?.55:.5);
 }else if(e.phase==='burrow'){
  mx=steer.x*320;my=steer.y*320;e.burrowDepth=clamp(e.timer/.25,0,1);
  if(e.timer<=0){e.burrowDepth=0;ring(game,e,6,e.attackCount*.3,270,{r:9,kind:'sand',color:'#e8bb83'});recover(e,.6);game.emit('spit');}
 }else if(e.phase==='charge'){
  e.chargeElapsed=(e.chargeElapsed||0)+dt;
  const speed=({charge:boss?(stage>1?770:675):685,swoop:600,pincer:630,pounce:730,skate:465,green:690+stage*35,twister:325+stage*25,moldCrawl:230,crystalRoll:540,emperorPincer:675,shellRoll:420,parcelDash:490,kingPounce:765}[e.attack])||600;
  if(e.attack==='swoop'){
   const angle=Math.atan2(e.dy,e.dx)+side*.9*dt;e.dx=Math.cos(angle);e.dy=Math.sin(angle);
  }else if(['twister','moldCrawl','shellRoll'].includes(e.attack)){
   const desired=Math.atan2(steer.y,steer.x),angle=Math.atan2(e.dy,e.dx),delta=Math.atan2(Math.sin(desired-angle),Math.cos(desired-angle)),next=angle+clamp(delta,-dt*3,dt*3);
   e.dx=Math.cos(next);e.dy=Math.sin(next);e.trailCD-=dt;
   if(e.trailCD<=0){if(e.attack==='shellRoll')fan(game,e,Math.atan2(e.dy,e.dx)+Math.PI,3,.3,255,{r:12,kind:'shell',color:'#e2c58d'});else hazard(game,e,49,e.attack==='moldCrawl'?'slime':'sand',2.5);e.trailCD=.42;}
  }else if(['skate','parcelDash'].includes(e.attack)){
   e.trailShotCD-=dt;if(e.trailShotCD<=0){fire(game,e,Math.atan2(dir.y,dir.x),315,{r:8,life:3,kind:'wheel',color:'#b3dddb'});e.trailShotCD=.24;}
  }
  if(e.attack==='crystalRoll'){e.trailCD-=dt;if(e.trailCD<=0){const a=Math.atan2(e.dy,e.dx);for(const side of [-1,1])fire(game,e,a+side*Math.PI/2,310,{r:9,kind:'crystal',color:'#c7b7f2'});e.trailCD=.2;}}
  mx=e.dx*speed;my=e.dy*speed;
  if(e.timer<=0)finishCharge(game,e,dir);
 }else if(e.phase==='recover'&&e.timer<=0){
  e.phase='move';e.timer=boss?(stage===1?.82:stage===2?.57:.42):({ooze:1.2,thorn:1.05,turret:1,rat:.55}[e.type]??(.65+game.random()*.7));
 }
 const moved=moveBody(e,(mx+e.kx)*dt,(my+e.ky)*dt,obstacles);
 if(e.phase==='charge'&&(moved.hitX||moved.hitY)){
  if(['skate','parcelDash'].includes(e.attack)){
   // A skater visibly banks off cover, never crossing it.
   if(moved.hitX)e.dx*=-1;if(moved.hitY)e.dy*=-1;
  }else if(['twister','moldCrawl','shellRoll'].includes(e.attack)){e.navCD=0;e.dx=steer.x;e.dy=steer.y;}
  else{finishCharge(game,e,dir);if(boss){game.shake=Math.max(game.shake||0,5);game.burst(e.x,e.y,'#d9b780',22,210);}}
 }
 e.kx*=Math.exp(-dt*12);e.ky*=Math.exp(-dt*12);
 if(distance(e,p)<e.r+p.r-5)game.hurt();
}
function finishCharge(game,e,dir){
 if(['pincer','green','emperorPincer','kingPounce'].includes(e.attack)&&e.dashesLeft>1){
  e.dashesLeft--;beginWarning(game,e,e.attack,e.attack==='green'?.34:.3,dir);
 }else{e.dashesLeft=null;recover(e,e.type==='boss'?.72:e.attack==='pounce'?.65:.5);}
}
