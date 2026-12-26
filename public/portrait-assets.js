import {CHARACTERS,getCharacter} from './characters.js';

// Menu illustrations only. Gameplay and wardrobe use the existing live drawing.
const sources=Object.freeze({
 otto:'assets/otto-sprite.png',
 idaho:'assets/portraits/otto-bot.png',
 dax:'assets/portraits/dax.png',
 kieran:'assets/portraits/ciaran.png',
 roland:'assets/portraits/roland.png',
 billy:'assets/portraits/billys-turtle.png',
});
const portraits=Object.freeze(Object.fromEntries(CHARACTERS.map(character=>[character.id,Object.freeze({src:sources[character.id],alt:character.name+' character portrait'})])));

export function portraitAsset(id='otto'){return portraits[getCharacter(id).id];}
