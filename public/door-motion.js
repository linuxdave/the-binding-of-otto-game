// Visual only: collision and encounter locks remain authoritative in the model.
const motions=new WeakMap();
const ease=t=>t*t*(3-2*t);
export function gateClosure(room,time,holdClosed=false){
 if(!room)return 0;
 const target=room.cleared&&!holdClosed?0:1;
 let motion=motions.get(room);
 if(!motion){motion={from:0,to:target,start:time};motions.set(room,motion);}
 const value=()=>motion.from+(motion.to-motion.from)*ease(Math.max(0,Math.min(1,(time-motion.start)/.65)));
 if(motion.to!==target){const from=value();motion={from,to:target,start:time};motions.set(room,motion);}
 return value();
}
