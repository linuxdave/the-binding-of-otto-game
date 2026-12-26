const size=value=>Number.isFinite(value)?Math.max(0,value):0;
const clamp=value=>Math.max(0,Math.min(1,value));

// Both animation and native scrolling use the roll's top relative to its window.
export function creditsOffset(progress,viewportHeight,rollHeight){
 const lead=size(viewportHeight)*.8;
 return lead-clamp(Number.isFinite(progress)?progress:0)*(size(rollHeight)+lead);
}

export function creditsProgress(offset,viewportHeight,rollHeight){
 const lead=size(viewportHeight)*.8,travel=size(rollHeight)+lead;
 return travel?clamp((lead-(Number.isFinite(offset)?offset:0))/travel):0;
}

export function creditsReadingPosition(offset,viewportHeight){
 const top=Number.isFinite(offset)?offset:0;
 return {marginTop:Math.max(0,top),marginBottom:size(viewportHeight),scrollTop:Math.max(0,-top)};
}
