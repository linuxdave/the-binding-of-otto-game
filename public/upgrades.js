import {lineClear} from './floor.js';

// Keep upgrade IDs stable for saved collections and combinations.
export const MARKED_DAMAGE_MULTIPLIER=1.5;
export const UPGRADES=[
 ['fork','Forked Tongue','THREE TIMES THE ICK','Fire three acid streams with every splat.','#cce98b'],
 ['soda','Soda Stomach','SHAKE WELL. EXPLODE.','Defeated enemies burst into acid and can start a chain.','#7ad9dc'],
 ['hot','Hot Sauce','A LITTLE TOO SPICY','Puke 55% faster.','#ff9d75'],
 ['rubber','Rubber Gut','IT COMES BACK UP','Acid bounces twice from stone and pierces one enemy.','#d9b2ef'],
 ['seek','Seeking Slime','IT HAS A NOSE FOR TROUBLE','Acid bends toward nearby enemies in sight.','#a9edaa'],
 ['split','Split Pea','SMALLER. ANGRIER.','Each main shot splits into two strong little shots on a hit.','#e2dd8b'],
 ['thunder','Thunder Burp','INDOOR VOICE, PLEASE','Main hits arc electricity to two nearby enemies.','#96dfff'],
 ['static','Static Cling','A SHOCKING PERSONALITY','One marked foe takes 50% more damage. Defeat it to move the mark. Thunder arcs further and harder.','#deb2ee'],
 ['pepper','Pepper Flakes','THE AFTERTASTE FIGHTS BACK','Hits stack a lingering burn. Fast shots build it quickly.','#ffa168'],
 ['giant','Big Gulp','THAT WAS A LARGE SIP','Much larger acid shots deal 70% more damage.','#d5e997'],
 ['orbit','Moon Mucus','TWO VERY LOYAL BOOGERS','Two orbiting blobs hit enemies and block incoming spit.','#89ded4'],
 ['leech','Sour Heart','FEEL BETTER. GET GROSSER.','Every six defeated enemies restore one heart.','#f1a1a9'],
 ['chill','Frosty Pop','BRAIN FREEZE FOR EVERYONE','Hits slow foes; three hits briefly freeze them. Bosses thaw quickly.','#a1e7fa'],
 ['shatter','Crystal Crunch','CRUNCHY ON THE INSIDE','Every fourth main hit bursts into crystals. Chilled foes shatter on every main hit.','#d4baff'],
 ['magnet','Belly Magnet','COME A LITTLE CLOSER','Pull nearby foes toward your aim. Moon Mucus becomes a wider, stronger shield.','#f394b2'],
 ['echo','Echo Chamber','DID SOMEBODY SAY BURP?','Every third attack repeats after a short delay. Big Gulp makes the echo nearly full strength.','#bbadf2'],
 ['venom','Toxic Pickle','DO NOT REFRIGERATE','Hits stack poison. Poisoned foes leave damaging clouds when popped. Forked Tongue spreads bigger clouds.','#bce35d'],
 ['ghost','Ghost Pepper','STRAIGHT THROUGH THE STONE','Acid passes through interior cover. Seeking Slime can follow foes behind it.','#b2f0df'],
 ['trail','Swamp Gas','LEAVE A BAD IMPRESSION','Fart dashes leave damaging gas. Cactus Sneakers make the trail wider and longer lasting.','#b8db69'],
 ['boots','Cactus Sneakers','QUICK ON YOUR FEET','Move 15% faster. Dash cooldown is 35% shorter.','#80d9c8'],
 ['needle','Needle Noodles','A SHARP AFTERTASTE','Narrower acid pierces two more enemies.','#ead89d'],
 ['backfire','Rear-View Burp','WATCH BOTH ENDS','Every attack also fires backward. Extra streams work in both directions.','#f3ad77'],
 ['coil','Coiled Colon','HOLD THAT THOUGHT','Waiting between attacks charges a larger, stronger next volley.','#e4a3c6'],
 ['honey','Honey Hiccup','STICKY SITUATION','Main hits leave sticky honey that slows and stings foes. Fire 10% more slowly.','#efc56c'],
 ['balloon','Balloon Belly','ROOM FOR SECONDS','Gain two heart containers and fill them. Move 6% more slowly.','#f2a89d'],
 ['panic','Panic Pop','SURPRISE FROM EVERY SIDE','Taking damage sprays twelve acid shots around you.','#f199c7'],
 ['shell','Second Skin','A LITTLE EXTRA COVER','After taking damage, stay protected for nearly two seconds.','#83cdb5'],
 ['reserve','Emergency Juice','SAVE IT FOR A BAD DAY','Once per world, reaching one or two hearts restores two. Cannot rescue a fatal hit.','#f8b879'],
 ['comet','Meteor Mint','ONE VERY BIG SPLAT','Every fifth attack fires fast, oversized acid that pierces and hits much harder.','#b7acf7'],
 ['siphon','Spit Sponge','RETURN TO SENDER','Every 1.25 seconds, absorb nearby enemy spit and fire acid back.','#d8e995'],
].map(([id,name,short,detail,color])=>({id,name,short,detail,color,glyph:id}));

export const COMBINATIONS=[
 {title:'The Gross Multiplier',detail:'Three streams set off cascading acid bursts.',ids:['fork','soda']},
 {title:'Pea-Seeking Missiles',detail:'Split shots steer into the next enemy.',ids:['seek','split']},
 {title:'Storm in a Stomach',detail:'One marked foe takes extra damage while stronger lightning chains reach farther.',ids:['thunder','static']},
 {title:'The Long Aftertaste',detail:'Rapid fire stacks a fierce lingering burn.',ids:['hot','pepper']},
 {title:'Deep-Freeze Crunch',detail:'Chill foes, then smash them into a storm of piercing crystals.',ids:['chill','shatter']},
 {title:'The Mucus Moon',detail:'Draw foes into a wider ring of protective, orbiting mucus.',ids:['magnet','orbit']},
 {title:'An Echo Too Big',detail:'Oversized acid volleys return at almost full strength.',ids:['echo','giant']},
 {title:'Pickle Plague',detail:'Three poison streams leave enormous clouds that finish nearby foes.',ids:['venom','fork']},
 {title:'Haunted Stomach',detail:'Seeking acid follows foes straight through stone cover.',ids:['ghost','seek']},
 {title:'The Gas Express',detail:'Faster dashes paint wider, longer-lasting trails of dangerous gas.',ids:['trail','boots']},
];

const states=new WeakMap(),TAU=Math.PI*2;
const has=(g,id)=>g.upgrades.has(id),alive=e=>!e.killed&&e.hp>0&&e.spawn<=0;
const metric=(g,key,n=1)=>{if(g.metrics)g.metrics[key]=(g.metrics[key]||0)+n;};
function state(g){
 let s=states.get(g);
 if(!s||s.player!==g.player){s={player:g.player,roomId:g.roomId,volley:0,charge:0,volleyCharge:0,echoes:[],crystalHits:0,trailCD:0,siphonCD:0,magnetCD:0,collected:new Set(),rescues:new Set()};states.set(g,s);}
 if(s.roomId!==g.roomId){s.roomId=g.roomId;s.echoes=[];s.trailCD=0;}
 return s;
}
function addHazard(g,kind,x,y,r,life,damage,color){
 if(!g.hazards)g.hazards=[];
 if(g.hazards.length>=32)return null;
 const h={x,y,r,life,warmup:0,kind,color,damage,owner:'player',tick:0};g.hazards.push(h);metric(g,'upgradeHazards');return h;
}
function addFragment(g,x,y,angle,damage,kind,sourceId){
 if(g.shots.length>=300)return null;
 const s=g.addShot(x,y,angle,true,damage,kind);
 if(s){s.secondary=true;if(sourceId!==undefined)s.hitIds.add(sourceId);}
 return s;
}

export function movementMultiplier(g){return(has(g,'boots')?1.15:1)*(has(g,'balloon')?.94:1);}
export function dashCooldownMultiplier(g){return has(g,'boots')?.65:1;}
export function fireRateMultiplier(g){return has(g,'honey')?.90:1;}
export function shotOffsets(g,baseOffsets){return has(g,'backfire')?[...baseOffsets,...baseOffsets.map(a=>a+Math.PI)]:baseOffsets;}

export function onShoot(g){
 const s=state(g);s.volley++;s.volleyCharge=s.charge;s.charge=0;g.player.coilCharge=0;
}
export function configureShot(g,shot){
 const s=state(g);
 if(has(g,'ghost')){shot.ghost=true;shot.color='#b2f0df';}
 if(has(g,'needle')){shot.r*=.70;shot.pierces+=2;}
 if(has(g,'chill'))shot.color='#a1e7fa';
 if(has(g,'venom'))shot.color='#bce35d';
 if(!shot.fragment){
  if(has(g,'coil')&&s.volleyCharge>0){shot.damage*=1+s.volleyCharge*1.25;shot.r*=1+s.volleyCharge*.6;if(s.volleyCharge>.5)shot.color='#edb6d8';}
  if(has(g,'comet')&&s.volley>0&&s.volley%5===0){shot.damage*=1.9;shot.r*=1.65;shot.vx*=1.3;shot.vy*=1.3;shot.pierces+=2;shot.kind='comet';shot.color='#c1b7ff';metric(g,'meteorShots');}
  if(has(g,'echo')&&s.volley>0&&s.volley%3===0&&s.echoes.length<48){
   s.echoes.push({at:g.time+.16,roomId:g.roomId,x:shot.x,y:shot.y,angle:Math.atan2(shot.vy,shot.vx),damage:shot.damage*(has(g,'giant')?.95:.70),r:shot.r});
  }
 }
}

export function onShotHit(g,shot,e){
 const s=state(g);
 if(has(g,'chill')&&!e.killed){
  e.slow=Math.max(e.slow||0,1.6);e.coldStacks=(e.coldStacks||0)+1;e.coldTime=2;
  if(e.coldStacks>=3){e.frozen=Math.max(e.frozen||0,e.type==='boss'?.14:.7);e.coldStacks=0;metric(g,'freezes');g.burst(e.x,e.y-15,'#c2f4ff',8,110);}
 }
 if(has(g,'shatter')&&!shot.fragment){
  s.crystalHits++;const chilled=(e.slow||0)>0||(e.frozen||0)>0;
  if(chilled||s.crystalHits%4===0){
   const n=chilled?6:2;metric(g,'shatters');
   if(chilled&&!e.killed)g.hitEnemy(e,3.5);
   for(let i=0;i<n;i++){const crystal=addFragment(g,e.x,e.y-15,i*TAU/n,shot.damage*(chilled?.72:.55),'crystal',e.id);if(crystal){crystal.color='#d4baff';crystal.pierces++;}}
   g.burst(e.x,e.y-15,'#d4baff',12,210);
  }
 }
 if(has(g,'venom')&&!e.killed){e.venom=Math.min(3,(e.venom||0)+1);e.venomTime=2.4;e.venomTick=Math.min(e.venomTick||0,.4);}
 if(has(g,'honey')&&!shot.fragment){
  const last=e.honeyAt??-100;
  if(g.time-last>=.6){e.honeyAt=g.time;addHazard(g,'honey',e.x,e.y,55,2.6,.24,'#e8be63');}
 }
}

export function onKill(g,e){
 if(has(g,'venom')&&(e.venomTime||0)>0&&!e.venomCloudMade){
  e.venomCloudMade=true;const spread=has(g,'fork');
  if(addHazard(g,'venom',e.x,e.y,spread?145:92,3.2,spread?.85:.55,'#b0d863')){g.burst(e.x,e.y-10,'#b0d863',14,150);metric(g,'poisonClouds');}
 }
}
function rescue(g,s){
 const world=g.worldIndex||0,p=g.player;
 if(has(g,'reserve')&&p.hp>0&&p.hp<=2&&!s.rescues.has(world)){s.rescues.add(world);g.heal(2);g.burst(p.x,p.y-20,'#ffc48c',18,150);metric(g,'emergencyHeals');}
}
export function onHurt(g){
 const s=state(g),p=g.player;
 if(has(g,'shell'))p.invuln=Math.max(p.invuln,1.9);
 if(has(g,'panic')&&p.hp>0){
  for(let i=0;i<12;i++)addFragment(g,p.x,p.y-25,i*TAU/12,2,'panic');
  g.burst(p.x,p.y-25,'#f199c7',20,220);metric(g,'panicPops');
 }
 rescue(g,s);
}
export function onCollect(g,id){
 const s=state(g);if(s.collected.has(id))return;s.collected.add(id);
 if(id==='static')g.syncMarkedEnemy?.();
 if(id==='balloon'){g.player.maxHp+=2;g.heal(2);}
 if(id==='reserve')rescue(g,s);
}

export function updateUpgrades(g,dt){
 const s=state(g),p=g.player;dt=Math.max(0,Math.min(dt,1/30));
 if(has(g,'coil')){if(p.fireCD<=0)s.charge=Math.min(1,s.charge+dt*.72);p.coilCharge=s.charge;}
 if(s.echoes.length){
  const pending=[];
  for(const echo of s.echoes){
   if(echo.roomId!==g.roomId)continue;
   if(echo.at>g.time){pending.push(echo);continue;}
   const shot=addFragment(g,echo.x,echo.y,echo.angle,echo.damage,'echo');
   if(shot){shot.r=echo.r;shot.color='#cbbdf7';metric(g,'echoShots');}
  }
  s.echoes=pending;
 }
 s.trailCD-=dt;
 if(has(g,'trail')&&p.dashTime>0&&s.trailCD<=0){
  s.trailCD=.065;const fast=has(g,'boots');
  addHazard(g,'gas',p.x,p.y,fast?74:51,fast?3.4:2.2,.8,'#bddb74');
  g.burst(p.x,p.y,'#bddb74',3,55);
 }
 if(has(g,'magnet')){
  const orbit=has(g,'orbit'),center={x:p.x+(orbit?0:p.aimX*145),y:p.y+(orbit?0:p.aimY*145)};
  for(const e of g.enemies){
   const d=Math.hypot(e.x-p.x,e.y-p.y);if(!alive(e)||d>330)continue;
   if(!lineClear(p.x,p.y-15,e.x,e.y-15,g.obstacles||[],0,true))continue;
   const dx=center.x-e.x,dy=center.y-e.y,n=Math.hypot(dx,dy)||1;if(n<28)continue;
   const force=(e.type==='boss'?300:orbit?1700:1200)*dt;
   e.kx=Math.max(-240,Math.min(240,(e.kx||0)+dx/n*force));e.ky=Math.max(-240,Math.min(240,(e.ky||0)+dy/n*force));
  }
  if(orbit)for(const o of g.orbitals||[]){const a=Math.atan2(o.y-(p.y-24),o.x-p.x);o.x=p.x+Math.cos(a)*122;o.y=p.y-24+Math.sin(a)*122;o.r=17;}
  s.magnetCD-=dt;if(s.magnetCD<=0){s.magnetCD=.24;g.burst(center.x,center.y-12,'#edacc7',2,38);}
 }
 for(const e of g.enemies){
  if(e.killed)continue;
  if((e.coldTime||0)>0){e.coldTime-=dt;if(e.coldTime<=0)e.coldStacks=0;}
  if((e.venomTime||0)>0){
   e.venomTime-=dt;e.venomTick=(e.venomTick||0)-dt;
   if(e.venomTick<=0){e.venomTick=.4;const damage=(e.venom||1)*.32;g.hitEnemy(e,damage);metric(g,'poisonDamage',damage);}
  }else e.venom=0;
  if(has(g,'honey')&&(g.hazards||[]).some(h=>h.kind==='honey'&&h.owner==='player'&&h.life>0&&Math.hypot(h.x-e.x,h.y-e.y)<h.r+e.r*.5&&lineClear(h.x,h.y,e.x,e.y,g.obstacles||[],0,true)))e.slow=Math.max(e.slow||0,.55);
 }
 s.siphonCD-=dt;
 if(has(g,'siphon')&&s.siphonCD<=0){
  const spit=(g.hostile||[]).filter(b=>!b.dead&&Math.hypot(b.x-p.x,b.y-(p.y-20))<165&&lineClear(p.x,p.y-20,b.x,b.y,g.obstacles||[],0,true)).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
  if(spit){
   spit.dead=true;s.siphonCD=1.25;const target=g.enemies.filter(alive).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
   const angle=target?Math.atan2(target.y-15-(p.y-30),target.x-p.x):Math.atan2(p.aimY,p.aimX);
   const shot=addFragment(g,p.x,p.y-30,angle,3.2,'siphon');if(shot)shot.color='#e0eba4';
   g.burst(spit.x,spit.y,'#e0eba4',9,100);metric(g,'spitReturned');
  }
 }
}
