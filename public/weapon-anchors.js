// Shared by combat and art: electrical shots start at the robot's drawn fists.
// Pose uses simulation fields only, so render/audio clocks cannot separate them.
export function robotArmPose(p){
 const length=Math.hypot(p.aimX||0,p.aimY||0),dx=length?(p.aimX||0)/length:0,dy=length?(p.aimY||0)/length:1;
 const walk=Math.min(1,Math.hypot(p.vx||0,p.vy||0)/355),step=p.step||0;
 const reach=34+Math.max(0,-dy)*14;
 return {bob:Math.abs(Math.sin(step))*2*walk,lean:Math.sin(step)*.035*walk,
  hands:[-1,1].map(side=>({x:dx*reach-dy*side*15,y:-27+dy*reach+dx*side*15,side}))};
}

export function robotHandAnchors(p){
 const pose=robotArmPose(p),cos=Math.cos(pose.lean),sin=Math.sin(pose.lean);
 return pose.hands.map(hand=>({x:p.x+hand.x*cos-hand.y*sin,y:p.y-pose.bob+hand.x*sin+hand.y*cos,side:hand.side}));
}
