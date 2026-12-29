// Solo road recipes. Geometry, the rider, free flight and replay address the
// same section by distance. Decorations never advance the route's random stream.
const UTraverse=(()=>{
  const cfg=U_JOURNEY.route,rows=U_JOURNEY.regions;
  const span=ROUTE_SECTION,station=UBlood.block(8);
  function enable(r){
    r.expedition={parts:new Map(),rev:-1};
    return r;
  }
  // The title and matching solo ride share a seeded route, but the ride
  // needs a fresh progress plan. Preserve section identity only when their
  // entire initial rotations agree. Later revisions check the affected extent.
  function reuseTrailhead(r){
    const map=r.expedition,plan=r.biome,first=plan?.epochs[0];
    if(!map||!first||map.rev!==0||plan.rev!==0||r.depth||r.biomeOffset||
       (map.plan&&map.origin!==map.plan.epochs[0])||first.start||plan.epochs.length!==1)return;
    const before=map.origin?.order??[0],after=first.order;
    if(before.length!==after.length||!before.every((id,i)=>id===after[i]))return;
    map.plan=plan;map.origin=first;map.epochs=plan.epochs.slice();return true;
  }
  // Trimming can run before or after a section lookup on an unlock tick.
  // Keep the previous epoch references because trim shifts the live array.
  function revise(map,r,plan,rev){
    const old=map.epochs,now=plan?.epochs;
    if(!now?.length||!old?.length||map.plan!==plan||map.origin!==old[0])return map.parts.clear();
    const trim=old.indexOf(now[0]),changed=rev===map.rev+1&&Number.isFinite(plan.changedAt);
    if(trim<0||(!changed&&rev!==map.rev))return map.parts.clear();
    // A schedule can replace the tail at its exact mark. The intervening
    // epochs must be the same objects in the same order, including a pure trim.
    const mark=changed?plan.changedAt:Infinity;
    const kept=old.slice(trim).filter(e=>e.start<mark);
    const count=kept.length+(changed&&now.at(-1).start===mark?1:0);
    if(!kept.length||count!==now.length||kept.some((e,i)=>e!==now[i]))return map.parts.clear();
    const start=trim?now[0].start+BIOME_SEAM:-Infinity,end=mark-BIOME_SEAM;
    for(const [i,q] of map.parts){
      const z=q.z+(r.biomeOffset||0),reach=120*Math.max(1,q.shape?.length||1);
      if(z-reach<=start||z+reach>=end)map.parts.delete(i);
    }
  }
  function section(r,n){
    const map=r.expedition;
    if(!map||n<0)return null;
    const plan=r.biome,rev=plan?.rev||0;
    if(map.rev!==rev||map.plan!==plan||map.origin!==plan?.epochs?.[0]){
      revise(map,r,plan,rev);
      map.rev=rev;map.plan=plan;map.origin=plan?.epochs?.[0];
      map.epochs=plan?.epochs?.slice();
    }
    const hit=map.parts.get(n);
    if(hit)return hit;
    const u=station,c=URecipe;
    UBlood.check(UBlood.e.ub_station(u.p,u.n,c.p,c.n,r.seed,r.depth,n));
    const z=u.view()[1],id=biomeId(r,z),region=rows[id];
    const solid=biomeId(r,z-38)===id&&biomeId(r,z+38)===id;
    UBlood.check(UBlood.e.ub_layout(u.p,u.n,c.p,c.n,id,r.depth,n,+solid,region.sites.length));
    const a=u.view(),seed=a[0]|0,side=a[2],v=a[6],flags=a[7];
    const site=!!(flags&8),split=!!(flags&1),secret=!!(flags&2),jump=!!(flags&4),open=!!(flags&16);
    const part={id,region,n,z,seed,side,site,split,secret,v,open,jump,
      lip:z+25,shape:site?region.sites[v]:null};
    if(map.parts.size>=32)map.parts.delete(map.parts.keys().next().value);
    map.parts.set(n,part);
    return part;
  }
  function at(r,z){return section(r,Math.floor(z/span))}
  function split(q,z){return q?.split?UBlood.e.ub_split(cfg.splitLength,z,q.z):0}
  function widen(q,strength,x){
    return strength?UBlood.e.ub_widen(x,q.side,strength,cfg.cut,cfg.detour):x;
  }
  function channel(q,z,x){return UBlood.e.ub_channel(split(q,z),q.side,z,x)}
  function rise(r,z,x){
    const q=at(r,z);
    if(!q)return 0;
    const d=z-q.z;
    return UBlood.e.ub_rise(q.split?channel(q,z,x):0,d,x,q.side,z-q.lip,q.jump?cfg.jumpHeight:0,
      cfg.bank*q.region.course.bank,d>-43&&d<55?bankAt(r,z):0);
  }
  // The same inputs as rise(), once per station for the entire cross-section.
  // A stencil can straddle the start of a different expedition section.
  function riseRow(r,z,slot){
    for(let i=0;i<21;i+=7){
      const sample=i===0?z:i===7?z+.18:z-.18,q=at(r,sample);
      if(!q){slot.view().fill(0,i,i+7);continue;}
      const d=sample-q.z,turn=d>-43&&d<55?bankAt(r,sample):0;
      const a=slot.view();
      a[i]=split(q,sample);a[i+1]=d;a[i+2]=q.side;a[i+3]=sample-q.lip;
      a[i+4]=q.jump?cfg.jumpHeight:0;a[i+5]=cfg.bank*q.region.course.bank;a[i+6]=turn;
    }
  }
  const bends=new Float64Array(64),stops=new Float64Array(64).fill(NaN);
  let prev,revision;
  function bankAt(r,z){
    const key=(z*4|0)&63;
    if(prev!==r||revision!==r.biome?.rev){stops.fill(NaN);prev=r;revision=r.biome?.rev}
    if(stops[key]!==z){
      stops[key]=z;
      bends[key]=clamp((slopeX(z+6)-slopeX(z-6))*4.1,-1,1);
    }
    return bends[key];
  }
  function banks(r,z,x,y){
    const q=at(r,z),ax=Math.abs(x);
    if(!q)return y;
    const d=z-q.z;
    if(q.split)y+=channel(q,z,x)*(1-smooth(5,10,ax));
    if(q.site&&q.shape.form===8&&q.shape.variant===0){
      const lip=smooth(4.85,7.05,ax)*(1-smooth(15,35,ax))*(1-smooth(13,25,Math.abs(d)));
      y-=lip*(9.6+.5*Math.cos(z*.44));
    }
    if(q.open||z%span<53){
      // A saddle gives a genuinely open reveal after a narrow formation.
      const o=q.open?q:section(r,q.n-1),t=o?.open?z-o.z:-1;
      if(t>0)y-=14*smooth(7,28,t)*(1-smooth(cfg.viewLength,cfg.viewLength+31,t))
        *smooth(5.8,20,ax)*(1-smooth(36,51,ax));
    }
    return y;
  }
  function reserve(r,z){
    const q=at(r,z);
    if(!q)return false;
    if(q.site&&Math.abs(z-q.z)<25)return true;
    if(q.open&&z>q.z+20&&z<q.z+cfg.viewLength)return true;
    if(z%span<48){
      const prev=section(r,q.n-1);
      if(prev?.open&&z-prev.z<cfg.viewLength)return true;
    }
    return false;
  }
  return {enable,reuseTrailhead,section,at,split,widen,rise,riseRow,banks,reserve,bankAt};
})();

// One contiguous material table, built from the same workshop data as the art.
// All riders and section generators read this immutable recipe.
const URecipe=(()=>{
  const cfg=U_JOURNEY.route,rows=U_JOURNEY.regions;
  const data=[cfg.fastWidth,cfg.shortcutGain,cfg.splitLength,cfg.landmarkSpacing,cfg.station,
    cfg.jitter,cfg.jumpEvery,cfg.secretEvery,cfg.jumpHeight,cfg.cut,cfg.detour,cfg.bank];
  for(const {handling:h,surface:s,course:c} of rows){
    data.push(h.grip,h.current,h.drag,h.spring,h.gravity,h.bounce,s.dirt,s.water,c.launch,c.frequency,c.split,c.bank);
  }
  if(data.length!==216||!data.every(Number.isFinite))throw Error('Invalid expedition recipe');
  const slot=UBlood.block(data.length);
  slot.view().set(data);
  return slot;
})();

class UEndlessMotion extends UBlood.Rider {
  constructor(){super(true)}
  event(kind){
    const s=this.slot,id=biomeId(activeRoute,s.view()[0]);
    UBlood.check(UBlood.e.ub_material(s.p,s.n,URecipe.p,URecipe.n,id,kind));
  }
  step(dt,axis,gas){
    const s=this.slot,z=s.view()[0],q=UTraverse.at(activeRoute,z),f=biomeField(activeRoute,z);
    const flags=+q.split|(+q.secret<<1)|(+q.jump<<2);
    const airborne=UBlood.check(UBlood.e.ub_explore(s.p,s.n,URecipe.p,URecipe.n,dt,axis,gas,
      f[0],f[1],f[2],q.id,q.n,q.z,q.side,flags));
    if(airborne){
      // Sample the mesh at the new lateral coordinate on both sides of the step.
      const a=s.view(),x=a[1],h=uTreadHeight(a[0],x);
      UBlood.check(UBlood.e.ub_settle(s.p,s.n,uTreadHeight(z,x),h));
    }
  }
}
