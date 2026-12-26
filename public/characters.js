// Character choice changes the starting weapon and body stats, never the item pool.
export const CHARACTERS=Object.freeze([
 {id:'otto',name:'Otto',weapon:'acid',description:'The original acid-puking adventurer.',trait:'Quick, reliable acid streams.',hp:6,speed:355,fireInterval:.235,damage:2,shotSpeed:790,shotRadius:10,shotLife:2.1,color:'#cbe87e'},
 {id:'idaho',name:'OTTO-BOT',weapon:'electric',description:'Robot Otto crackles with electric shocks.',trait:'Hand-fired electric bolts arc to one nearby foe.',hp:6,speed:340,fireInterval:.27,damage:2.4,shotSpeed:860,shotRadius:9,shotLife:.66,color:'#a9edff'},
 {id:'dax',name:'Dax',weapon:'sword',description:'Blond hair, blue glasses, and a huge sword.',trait:'Broad, powerful sword sweeps cut through groups at close range.',hp:7,speed:365,fireInterval:.46,damage:5.2,shotSpeed:760,shotRadius:38,shotLife:.27,pierces:3,color:'#d8e6f6'},
 {id:'kieran',name:'Ciaran',weapon:'magic',description:'Long curls, a dark complexion, and a bright magic wand.',trait:'Gently guided spells; every third spell bursts on impact.',hp:5,speed:355,fireInterval:.31,damage:2.6,shotSpeed:690,shotRadius:12,shotLife:2.2,color:'#d3adff'},
 {id:'roland',name:'Roland',weapon:'dagger',description:'Round cheeks, dark hair, and a ready supply of throwing daggers.',trait:'Fast, precise throwing daggers pierce through one foe.',hp:6,speed:375,fireInterval:.27,damage:2.6,shotSpeed:940,shotRadius:9,shotLife:1.2,pierces:1,color:'#e1c499'},
 {id:'billy',name:"Billy's Turtle",weapon:'shell',description:'A ferocious pet turtle with a ranged shell attack.',trait:'Heavy shell shots bounce once; a sturdy shell grants an extra heart.',hp:7,speed:320,fireInterval:.36,damage:3.4,shotSpeed:650,shotRadius:15,shotLife:2.4,bounces:1,color:'#afd577'},
].map(character=>Object.freeze(character)));

export function getCharacter(id='otto'){return CHARACTERS.find(character=>character.id===id)||CHARACTERS[0];}

export function characterCosmetics(value={}){
 const cosmetics=value&&typeof value==='object'?value:{};
 // Unlock validation belongs to the collection UI; unknown appearance IDs reset.
 const allowed={hat:['default','sunhat','starcap','crown'],outfit:['default','trail','midnight','fiesta'],trail:['none','dust','sparkle','confetti']};
 const id=(key,fallback)=>allowed[key].includes(cosmetics[key])?cosmetics[key]:fallback;
 return {hat:id('hat','default'),outfit:id('outfit','default'),trail:id('trail','none')};
}
