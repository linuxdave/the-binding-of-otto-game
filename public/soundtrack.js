// Original provisional loops; replace any local URL/title/credit independently.
// Scores and synthesis are reproducible with tools/render-world-music.py.
export const MUSIC_TRACKS = {
 cave: {url:'assets/music/cave-driplight.mp3',title:'Driplight — Cave',loopFade:0,level:.9},
 'cave-boss': {url:'assets/music/cave-understone.mp3',title:'Understone — Cave Boss',loopFade:0,level:.94},
 desert: {url:'assets/music/desert-dry-footsteps.mp3',title:'Dry Footsteps — Desert',loopFade:0,level:.9},
 'desert-boss': {url:'assets/music/desert-sun-chase.mp3',title:'Sun Chase — Desert Boss',loopFade:0,level:.94},
 tucson: {url:'assets/music/tucson-porchlight.mp3',title:'Porchlight Neon — Tucson',loopFade:0,level:.9},
 'tucson-boss': {url:'assets/music/tucson-last-crossing.mp3',title:'Last Crossing — Tucson Boss',loopFade:0,level:.94},
};
export const MUSIC_STATES = Object.freeze(['menu','explore','boss','credits']);
export const MUSIC_WORLDS = Object.freeze(['cave','desert','tucson']);
export const normalizeMusicWorld = value => Number.isInteger(value)&&value>=0&&value<MUSIC_WORLDS.length?value:0;
export function musicTrackFor(state,worldIndex=0){
 if(state==='menu')return 'cave';
 if(state==='credits')return 'tucson';
 const world=MUSIC_WORLDS[normalizeMusicWorld(worldIndex)];
 return state==='boss'?world+'-boss':world;
}
export const MUSIC_CREDITS = [
 'Driplight / Understone · Dry Footsteps / Sun Chase · Porchlight Neon / Last Crossing',
 'Original music created for The Binding of Otto.',
];
