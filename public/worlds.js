// Boss identities are shared by the model, renderer and menus. Original kinds
// remain defaults for explicit fixtures; normal floors choose from their roster.
export const BOSS_ROSTERS=Object.freeze([
 Object.freeze(['cactus','mold','crystal']),
 Object.freeze(['devil','scorpion','tortoise']),
 Object.freeze(['traffic','drone','ratking']),
]);
export const BOSS_DEFINITIONS=Object.freeze({
 cactus:{name:'The Cactus King',world:0,r:56,hp:230,speed:98,color:'#b8cf86',attacks:['charge','fan','ring']},
 mold:{name:'Queen Mold',world:0,r:56,hp:260,speed:72,color:'#b6cc81',attacks:['moldSpore','moldCrawl','moldBloom']},
 crystal:{name:'The Geode Gobbler',world:0,r:56,hp:240,speed:87,color:'#c4a6e7',attacks:['prism','crystalRoll','shardCross']},
 devil:{name:'The Dust Devil',world:1,r:56,hp:450,speed:128,color:'#dbaf77',attacks:['spiral','twister','dust']},
 scorpion:{name:'Emperor Sting',world:1,r:56,hp:475,speed:108,color:'#c58b6a',attacks:['emperorSting','emperorPincer','emperorCrown']},
 tortoise:{name:'Sun Shell',world:1,r:56,hp:510,speed:68,color:'#cebf85',attacks:['shellVolley','shellRoll','shellBurst']},
 traffic:{name:'Rush Hour',world:2,r:56,hp:720,speed:115,color:'#e1aa71',attacks:['red','green','junction']},
 drone:{name:'Parcel Prime',world:2,r:56,hp:690,speed:150,color:'#afc6e8',attacks:['parcelRain','parcelDash','parcelOrbit']},
 ratking:{name:'The Alley King',world:2,r:56,hp:650,speed:182,color:'#bd9aab',attacks:['kingFan','kingPounce','kingScatter']},
});
export function selectBoss(seed,worldIndex=0){
 const roster=BOSS_ROSTERS[Math.max(0,Math.min(2,worldIndex))];
 let value=((Number(seed)||0)^0x51ed270b^Math.imul(worldIndex+1,0x9e3779b9))>>>0;
 value=Math.imul(value^(value>>>16),0x7feb352d);value=Math.imul(value^(value>>>15),0x846ca68b);value=(value^(value>>>16))>>>0;
 return roster[value%roster.length];
}
// Shared journey data; adding worlds does not change movement or audio playback.
export const WORLDS = [
 {id:'cave',name:'The Sunken Cave',short:'CAVE',subtitle:'Find daylight through the ick.',bosses:BOSS_ROSTERS[0],boss:'cactus',bossName:'The Cactus King',enemies:['charger','spitter','bat','ooze'],exitLabel:'INTO THE DESERT',color:'#bcd995'},
 {id:'desert',name:'Sonoran Desert',short:'DESERT',subtitle:'Follow the sunset toward Tucson.',bosses:BOSS_ROSTERS[1],boss:'devil',bossName:'The Dust Devil',enemies:['scarab','scorpion','thorn','burrower'],exitLabel:'ON TO TUCSON',color:'#edb77f'},
 {id:'city',name:'Tucson City',short:'TUCSON',subtitle:'One last strange neighborhood before home.',bosses:BOSS_ROSTERS[2],boss:'traffic',bossName:'Rush Hour',enemies:['rat','drone','skater','turret'],exitLabel:'GO HOME',color:'#96d8e2'},
];
export const worldAt=index=>WORLDS[Math.max(0,Math.min(WORLDS.length-1,Number(index)||0))];
