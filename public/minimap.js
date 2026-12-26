export function roomLoot(room){
 if(!room?.visited||!room.cleared)return {heart:false,upgrade:false};
 return {heart:(room.pickups||[]).some(item=>item.type==='heart'),upgrade:!!room.reward&&!room.rewardClaimed};
}
