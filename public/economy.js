import {safePosition} from './floor.js';
import {UPGRADES} from './upgrades.js';

export const SHOP_ITEMS=Object.freeze([
 Object.freeze({id:'heal',title:'Heart Juice',price:4,detail:'Restore up to two missing hearts.'}),
 Object.freeze({id:'shield',title:'Bubble Wrap',price:6,detail:'Block one hit. Carry one shield at a time.'}),
 Object.freeze({id:'boost',title:'Boss Sauce',price:8,detail:'Deal 15% more damage to this world’s boss. One per world.'}),
]);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const metric=(game,key,value=1)=>{game.metrics[key]=(game.metrics[key]||0)+value;};

export function resetEconomy(game){
 game.coins=0;game.shieldCharges=0;game.bossBoost=false;
}
export function prepareWorldEconomy(game){
 const floor=game.floor;
 if(floor.economyAssigned)return;
 game.bossBoost=false;
 floor.economyAssigned=true;floor.boostPurchased=false;
 const crates=floor.rooms.flatMap(room=>room.obstacles.filter(o=>o.type==='breakable'));
 for(const crate of crates){crate.coinValue=0;crate.coinsReleased=false;}
 for(const room of floor.rooms)room.machine=null;
 if(game.comboTrial)return;
 // Use a separate seeded stream so firing, enemy AI, and exploration order
 // cannot change which crates hide a stash or its value.
 let seed=((Number(floor.seed)||0)^0xc01dcafe)>>>0;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const shuffled=[...crates];
 for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
 const count=crates.length?Math.max(1,Math.round(crates.length*.2)):0;
 for(const crate of shuffled.slice(0,count))crate.coinValue=1+Math.floor(random()*3);
 if(game.worldIndex>=1){
  const room=floor.rooms.find(r=>r.id===floor.startId);
  const reserved=new Set([game.starterId,...floor.rooms.map(r=>r.rewardId)]),available=UPGRADES.filter(u=>!game.upgrades.has(u.id)&&!reserved.has(u.id));
  const upgradeId=available.length?available[Math.floor(random()*available.length)].id:null;
  room.machine={id:'snack-machine',...safePosition(960,485,48,room.obstacles),r:48,worldIndex:game.worldIndex,upgradeId,upgradeSold:false};
 }
}
export function currentMachine(game){
 return !game.comboTrial&&game.worldIndex>=1&&game.room?.type==='start'?game.room.machine||null:null;
}
export function nearMachine(game){
 const machine=currentMachine(game);return Boolean(machine&&distance(game.player,machine)<125);
}
export function shopItems(game){
 const machine=currentMachine(game),upgrade=UPGRADES.find(u=>u.id===machine?.upgradeId);
 return upgrade?[...SHOP_ITEMS,{id:'upgrade',title:upgrade.name,price:10,detail:upgrade.detail,upgradeId:upgrade.id,permanent:true}]:[...SHOP_ITEMS];
}
export function snackStatus(game,id){
 const item=shopItems(game).find(item=>item.id===id);
 if(!item)return {ok:false,reason:'Unknown snack.'};
 if(game.mode!=='playing')return {ok:false,reason:'Resume the journey first.',item};
 if(!currentMachine(game))return {ok:false,reason:'No snack machine in this room.',item};
 if(!nearMachine(game))return {ok:false,reason:'Move closer to the snack machine.',item};
 if(id==='heal'&&game.player.hp>=game.player.maxHp)return {ok:false,reason:'Your hearts are already full.',item};
 if(id==='shield'&&game.shieldCharges>=1)return {ok:false,reason:'You already have a shield.',item};
 if(id==='upgrade'){
  if(game.machine.upgradeSold)return {ok:false,reason:'This machine’s upgrade is sold.',item};
  if(game.upgrades.has(item.upgradeId))return {ok:false,reason:'You already have this upgrade.',item};
  if(game.upgrades.size>=9)return {ok:false,reason:'Your upgrade slots are full.',item};
 }
 if(id==='boost'){
  const bossRoom=game.floor.rooms.find(room=>room.id===game.floor.bossId);
  if(bossRoom?.bossDefeated)return {ok:false,reason:'This world’s boss is already defeated.',item};
  if(game.floor.boostPurchased||game.bossBoost)return {ok:false,reason:'Boss Sauce already bought for this world.',item};
 }
 if(game.coins<item.price)return {ok:false,reason:`Need ${item.price-game.coins} more coin${item.price-game.coins===1?'':'s'}.`,item};
 return {ok:true,reason:'',item};
}
export function buySnack(game,id){
 const status=snackStatus(game,id);if(!status.ok)return status;
 const {item}=status;let upgrade=null;
 if(id==='upgrade'){if(!game.grantShopUpgrade(item.upgradeId))return {ok:false,reason:'This upgrade is unavailable.',item};game.machine.upgradeSold=true;upgrade=UPGRADES.find(u=>u.id===item.upgradeId);}
 game.coins-=item.price;
 if(id==='heal')game.heal(2);
 else if(id==='shield')game.shieldCharges=1;
 else if(id==='boost'){game.bossBoost=true;game.floor.boostPurchased=true;}
 metric(game,'coinsSpent',item.price);metric(game,'snacksBought');
 game.burst(game.machine.x,game.machine.y-15,'#f4d88d',18,160);
 game.emit('purchase',{id,item,upgrade,price:item.price,coins:game.coins});
 return {ok:true,reason:'',item};
}
export function releaseCrateCoins(game,crate){
 if(game.comboTrial||!crate.broken||crate.coinsReleased||!crate.coinValue)return null;
 const position=safePosition(crate.x+crate.w/2,crate.y+crate.h/2,25,game.obstacles);
 const pickup={type:'coin',value:crate.coinValue,...position,r:14};
 crate.coinsReleased=true;game.pickups.push(pickup);game.room.pickups=game.pickups;
 metric(game,'coinStashesOpened');return pickup;
}
export function collectCoin(game,pickup){
 if(game.comboTrial||game.mode!=='playing'||pickup.type!=='coin')return false;
 game.coins+=pickup.value;metric(game,'coinsCollected',pickup.value);
 game.burst(pickup.x,pickup.y,'#f5d36f',10,135);
 game.emit('coin',{value:pickup.value,total:game.coins,x:pickup.x,y:pickup.y});return true;
}
export function absorbHit(game){
 if(game.shieldCharges<=0)return false;
 game.shieldCharges=0;game.player.invuln=1.05;metric(game,'shieldBlocks');
 game.burst(game.player.x,game.player.y-25,'#a9e6ec',26,245);
 game.rings.push({x:game.player.x,y:game.player.y-20,r:0,max:90,life:.3,color:'#a9e6ec'});
 game.emit('shield',{x:game.player.x,y:game.player.y});return true;
}
export function bossDamage(game,enemy,amount){
 return game.bossBoost&&game.room?.type==='boss'&&enemy.type==='boss'?amount*1.15:amount;
}
