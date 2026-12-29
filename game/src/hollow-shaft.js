// Fixed-step ballistics in the same world coordinates as both trail meshes.
const DROP_DEPTH=9.6, SHAFT_DEPTH=5.45, BALL_RADIUS=.66;
// Scratch only. Warm catch ramps, the live shaft and Freecam retain their
// own JS vectors and never share mutable storage between calls.
const UShaftBlock=UBlood.block(28);
const mix3=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const move3=(a,b)=>a.map((v,i)=>v+b[i]);
function shaftDrop(mouth,state,lip,upperOffset,route){
  const at=(z,x)=>move3(uPoint(z,x,uTreadHeight(z,x)+BALL_RADIUS),upperOffset);
  const position=at(lip.z,lip.x),center=at(mouth.z,mouth.x);
  const yaw=Math.atan(slopeX(mouth.z)),c=Math.cos(yaw),n=Math.sin(yaw);
  const underSeed=UBlood.e.ub_lower_seed(route.seed,mouth.i+1,route.depth+1)>>>0;
  const lower=makeRoute(underSeed,route.depth+1,Infinity,route.edition);
  const u=UShaftBlock,a=u.view();
  a.set(center,6);a[9]=c;a[10]=n;
  UBlood.check(UBlood.e.ub_drop(u.p,u.n,state.speed,state.vx));
  const b=u.view();
  return {position,center,yaw,c,n,rot:state.rot,age:0,mouth,shortAxis:mouth.r,longAxis:mouth.length??2.9,
    upper:route,lower,below:[b[14],b[15],b[16]],targetSpeed:b[13],velocity:[b[3],b[4],b[5]],bounces:0};
}
function shaftLanding(drop){
  const z=drop.position[2]-drop.below[2],x=drop.position[0]-drop.below[0];
  return {z,x,y:drop.below[1]+withRoute(drop.lower,()=>altitude(z)+uTreadHeight(z,x))+BALL_RADIUS};
}
function stepShaft(drop,dt,steer,throttle){
  const u=UShaftBlock,a=u.view(),p=drop.position,v=drop.velocity;
  a.set(p,0);a.set(v,3);a.set(drop.center,6);
  a[9]=drop.c;a[10]=drop.n;a[11]=drop.shortAxis;a[12]=drop.longAxis;a[13]=drop.targetSpeed;
  a.set(drop.below,14);a[17]=drop.age;a[18]=drop.rot;a[19]=drop.bounces;a[20]=drop.wallHit?.age??-1;
  UBlood.check(UBlood.e.ub_fall(u.p,u.n,dt,steer,throttle));
  const b=u.view();
  for(let i=0;i<3;i++){p[i]=b[i];v[i]=b[i+3]}
  drop.age=b[17];drop.rot=b[18];drop.bounces=b[19];
  if(b[21]>0)drop.wallHit={age:b[20],speed:b[21],normal:[b[22],0,b[23]],p:p.slice()};
  const ground=shaftLanding(drop);
  if(!UBlood.check(UBlood.e.ub_catch(u.p,u.n,ground.y)))return null;
  const c=u.view();
  p[1]=c[1];
  return {z:c[24],x:c[25],rot:c[18],vx:c[3],speed:c[26],impact:c[27]};
}
