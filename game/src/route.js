// Course coordinates are metres. Positive z follows the grain downhill.
const ROUTE_END = 1100;
const TRACK_HALF = 5.3;
const SCENE_CHUNK = 16;
const RIDE_MIN_SPEED = 8;
const clamp = (v,lo,hi) => Math.min(hi,Math.max(lo,v));
const smooth = (lo,hi,v) => {const a=clamp((v-lo)/(hi-lo),0,1); return a*a*(3-2*a);};
function stream(seed) {
  let s=seed|0;
  return () => {s=UBlood.e.ub_decor(s);return (s>>>0)/4294967296};
}
const ROUTE_SECTION=180, ROUTE_EDITION=3;
// Small immutable recipes are copied out of a shared scratch area immediately.
// Decorative streams stay local to the renderer and never consume game draws.
const URouteData=UBlood.block(14),UHazardData=UBlood.block(24);
const UHazardNames=['','branch','hole','leaf','puddle'];
const UHazardKinds=Object.freeze({branch:1,hole:2,leaf:3,puddle:4});
function makeRoute(seed,depth=0,limit=Infinity,edition=ROUTE_EDITION){
  const u=URouteData;
  UBlood.check(UBlood.e.ub_route(u.p,u.n,seed));
  const a=u.view(),waves=[[a[0],a[1],a[2]],[a[3],a[4],a[5]],[a[6],a[7],a[8]]];
  const r={seed,depth,limit,edition,waves,base:waves.reduce((p,[a,_,f])=>p+a*Math.sin(f),0),
    pitch:a[9],period:a[10],step:a[11],gradePhase:a[12],weather:a[13],window:null,contacts:[]};
  refreshContacts(r,0);
  return r;
}
function generatedContacts(route,section,flavor){
  const u=UHazardData;
  const n=UBlood.check(UBlood.e.ub_hazards(u.p,u.n,route.seed,route.depth,route.edition,
    section,route.limit??Infinity,flavor));
  const a=u.view(),result=[];
  for(let i=0;i<n;i++){
    const k=i*6;
    result.push({z:a[k+2],kind:UHazardNames[a[k]],x:a[k+3],r:a[k+4],length:a[k+5]||undefined,i:section*8+a[k+1]});
  }
  return result;
}
function rareHollow(route,section){return generatedContacts(route,section,2)[0]??null}
function sectionContacts(route,section){return generatedContacts(route,section,0)}
function legacySectionContacts(route,section){return generatedContacts(route,section,1)}
function refreshContacts(route,z){
  const key=Math.floor(z/ROUTE_SECTION);
  if(route.window===key)return;
  route.window=key;
  // A bounded moving window. Sections are regenerated deterministically, never retained.
  route.contacts=[];
  for(let i=key-1;i<=key+3;i++)route.contacts.push(...sectionContacts(route,i));
  if(route===activeRoute)contacts=route.contacts;
}
let activeRoute=null,contacts=[];
function setRoute(route){activeRoute=route;contacts=route.contacts;return route;}
function withRoute(route,read){
  const old=activeRoute;setRoute(route);
  try{return read();}finally{setRoute(old);}
}
setRoute(makeRoute(18101));
// One immutable profile per active layer. Nearby samples and the lower
// entry can temporarily switch layers without owning a Wasm allocation.
const UProfile=UBlood.block(15),UBanks=UBlood.block(2);
let profileOwner,turnLand;
function routeProfile(r,u=UProfile){
  const a=u.view();
  for(let i=0;i<3;i++)a.set(r.waves[i],i*3);
  a[9]=r.base;a[10]=r.pitch;a[11]=r.period;a[12]=r.step;a[13]=r.gradePhase;a[14]=r.depth;
  if(u===UProfile)profileOwner=r;
  return u;
}
function routeSample(z,axis){
  const r=activeRoute,u=profileOwner===r?UProfile:routeProfile(r);
  return UBlood.e.ub_profile(u.p,u.n,z,r.biome?biomeWarp(r,z,axis):0,axis);
}
// Four longitudinal samples per physics slice. Pass the same world recipe
// to Blood once without adding transient wheel positions to the art cache.
function routeSteering(state,axis){
  const r=activeRoute,p=r.biome,u=profileOwner===r?UProfile:routeProfile(r);
  if(!p)return UBlood.e.ub_route_steer(u.p,u.n,u.p,0,u.p,0,state.z,0,0,0,0,axis,state.speed,state.hop);
  if(!turnLand){
    turnLand=UBlood.block(BIOMES.length);
    turnLand.view().set(BIOMES.map(b=>b.land[0]));
  }
  return UBlood.e.ub_route_steer(u.p,u.n,UEpochs.load(p),p.epochs.length*19,turnLand.p,turnLand.n,
    state.z,r.biomeOffset,(r.seed%3199)*.0203,BIOME_SPAN,BIOME_SEAM,axis,state.speed,state.hop);
}
function center(z){return routeSample(z,0)}
function slopeX(z){return (center(z+.08)-center(z-.08))/.16}
function altitude(z){return routeSample(z,1)}
function creekOpening(z){return UBlood.e.ub_creek(z)}
function creekEdges(z){
  const u=UBanks;
  UBlood.check(UBlood.e.ub_banks(u.p,u.n,z,activeRoute.biome?biomeWater(activeRoute,z):0));
  return Array.from(u.view());
}
function terrainFloor(z,x){
  const r=activeRoute;
  return UBlood.e.ub_terrain(z,x,x>0&&r.biome?biomeWater(r,z):0,r.biome?biomeMass(r,z,x):0);
}
function leafBankWidth(z){return UBlood.e.ub_litter(z)}
function leafBankSide(z){return z<170?-1:1;}
function onLeafBank(z,x){
  return !!UBlood.e.ub_leaf_bank(z,x,leafBankWidth(z));
}
// Fixed ground moisture for baked prop color; independent of live rain.
function groveDampness(z) {
  const t=((z+activeRoute.weather)%760+760)%760;
  return .88*smooth(265,344,t)*(1-smooth(574,648,t));
}
// Weather set-pieces use total run distance so a hollow cannot restart the sky.
const RAIN_CYCLE=222,USkyFrame=UBlood.block(19),UStorm=UBlood.block(3);
function trailLight(distance,wet=0){
  const u=USkyFrame;
  UBlood.check(UBlood.e.ub_moisture(u.p,u.n,0,distance||0,0,wet));
  const a=u.view();
  return {opening:a[2],clouds:a[3]};
}
function rainSpell(rootSeed,cycle){
  const u=UStorm;
  UBlood.check(UBlood.e.ub_storm(u.p,u.n,rootSeed,cycle));
  const a=u.view();
  return {start:a[0],end:a[1],strength:a[2]};
}
function trailRain(seconds,rootSeed){return UBlood.e.ub_rain(seconds,rootSeed)}
// Earliest point where a grounded segment enters the playable aperture. Keep
// the contact ellipse a little inside the irregular decorative rim.
function hollowContact(o,z0,x0,z1,x1){
  const t=UBlood.e.ub_intersect(2,o.z,o.x,o.r,o.length??2.9,z0,x0,z1,x1);
  return t<0?null:t;
}
const BRANCH_Z=[-2.20,-.94,0,1.34,2.22],BRANCH_BAND=.48;
function branchZ(o,x){return UBlood.e.ub_branch(o.z,o.x,o.r,x)}
function crossesBranch(o,z0,x0,z1,x1){
  return UBlood.e.ub_intersect(1,o.z,o.x,o.r,BRANCH_Z.at(-1)+BRANCH_BAND,z0,x0,z1,x1)>=0;
}

// A rolling window is packed only when the section changes. The same records
// drive rider and bot sweeps. Record offsets are documented in contacts.blood.
class UContactWindow {
  constructor(){this.slot=UBlood.block(121)}
  update(list){
    if(this.current===list)return this.slot;
    if(list.length>20)throw RangeError('Course contact window exceeds five sections');
    const a=this.slot.view();
    let k=0;
    for(const o of list){
      const kind=UHazardKinds[o.kind];
      if(!kind)throw Error('Unknown course contact');
      a[k++]=kind;a[k++]=o.i;a[k++]=o.z;a[k++]=o.x;a[k++]=o.r;
      a[k++]=o.length??(kind===1?BRANCH_Z.at(-1)+BRANCH_BAND:kind===4?2:kind===2?2.9:1.55);
    }
    this.current=list;
    return this.slot;
  }
  next(list,cursor,oldZ,oldX,state,landed){
    const u=this.update(list);
    return UBlood.check(UBlood.e.ub_scan(u.p,u.n,list.length,cursor,oldZ,oldX,state.z,state.x,+landed));
  }
  fraction(){return this.slot.view()[120]}
  dispose(){this.slot.dispose();this.current=null}
}

// A trail cross-section, its ridges and its props repeatedly evaluate the
// very same longitudinal coordinate. Reuse its exact double-precision basis,
// never a rounded or interpolated point. Just 64 rows, shared by every layer.
const treadRows=Array.from({length:64},()=>({z:NaN,x:0,y:0,slope:0,normalX:1}));
let treadRoute,treadPlan,treadRevision,treadOffset,treadFirst;
function uPoint(z,lateral,heightAboveTrack=0){
  const plan=activeRoute.biome;
  if(treadRoute!==activeRoute||treadPlan!==plan||treadRevision!==plan?.rev||
     treadOffset!==activeRoute.biomeOffset||treadFirst!==plan?.epochs?.[0]){
    for(const row of treadRows)row.z=NaN;
    treadRoute=activeRoute;treadPlan=plan;treadRevision=plan?.rev;
    treadOffset=activeRoute.biomeOffset;treadFirst=plan?.epochs?.[0];
  }
  // The slot is only a lookup hint: nearby coordinates must not share a basis.
  const row=treadRows[(z*4|0)&63];
  if(row.z!==z){
    row.z=z;row.slope=slopeX(z);row.normalX=1/Math.sqrt(1+row.slope*row.slope);
    row.x=center(z);row.y=altitude(z);
    row.part=activeRoute.expedition?UTraverse.at(activeRoute,z):null;
    row.split=row.part?.split?UTraverse.split(row.part,z):0;
  }
  const {slope,normalX}=row;
  // Keep the drivable tread in the route's normal frame. On broad banks,
  // ease toward world-X offsets so adjacent rows don't fold across themselves
  // at sharp bends (a rigid 24 m normal can extend past the curvature radius).
  if(row.split)lateral=UTraverse.widen(row.part,row.split,lateral);
  const distance=Math.abs(lateral),edge=6;
  const near=distance<=edge?lateral:Math.sign(lateral)*(edge+2*(1-Math.exp((edge-distance)/2)));
  return [row.x+near*normalX+(lateral-near),row.y+heightAboveTrack,z-near*slope*normalX];
}
